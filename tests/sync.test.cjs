const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
// Evaluate the app's actual sync logic without browser/Firebase initialization.
const logic = source.slice(0, source.indexOf('loadAccount(null);'));
const domainSource=fs.readFileSync(path.join(__dirname,'../public/domain.js'),'utf8');
const inventorySource=fs.readFileSync(path.join(__dirname,'../public/inventory.js'),'utf8');
const home = { property:'Test home', selected:['paint','equipment','schedule'], rows:{},
  home:{ floors:1, basement:false, rooms:[{type:'Bedroom',name:'Bedroom 1',floor:'',direction:''}] } };

function device(cloud, saved = {}) {
  const nodes = new Map();
  const storage = new Map(Object.entries(saved));
  const ctx = vm.createContext({
    get(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)},
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
    TextEncoder,TextDecoder,atob,btoa,navigator:{onLine:true},
    setTimeout(){return 1},clearTimeout(){},
    confirm:()=>true,
    showRecord(){},showHome(){},
    sections:{paint:true,equipment:true,schedule:true},
    validHome:()=>true,validInventory:()=>true,
    cloud,home:JSON.parse(JSON.stringify(home)),crypto:require('node:crypto').webcrypto,
  });
  vm.runInContext("let state;\n"+domainSource+"\n"+inventorySource+"\n"+logic+"\ncallSync = cloud; loadAccount(null);",ctx);
  return {
    run:code=>vm.runInContext(code,ctx),
    nodes,storage,
    login:()=>vm.runInContext("authReady=true; loadAccount('same-user');",ctx),
  };
}

function server() {
  let record=null, revision=0;
  return async payload=>{
    if (!('record' in payload)) return {data:{record:record&&JSON.parse(JSON.stringify(record)),revision,conflict:false}};
    if (payload.revision!==revision) return {data:{record,revision,conflict:true}};
    record=JSON.parse(JSON.stringify(payload.record));
    return {data:{revision:++revision}};
  };
}

test('auth and initial cloud lookup gate setup; new home syncs into a second device',async()=>{
  const cloud=server();
  const phone=device(cloud);
  assert.equal(phone.run('waitingForAccountHome()'),true);
  phone.login();
  assert.equal(phone.run('waitingForAccountHome()'),true);
  await phone.run('sync()');
  assert.equal(phone.run('waitingForAccountHome()'),false);
  phone.run('state=session.record=home; changed(true)');
  await new Promise(setImmediate);
  assert.equal(phone.run('session.revision'),1);
  assert.equal(phone.run('session.pending'),false);
  const desktop=device(cloud);
  desktop.login();
  assert.equal(desktop.run('waitingForAccountHome()'),true);
  await desktop.run('sync()');
  assert.equal(desktop.run('state.home.rooms[0].name'),'Bedroom 1');
  assert.equal(desktop.run('waitingForAccountHome()'),false);
  assert.equal(desktop.run('session.revision'),1);
  assert.equal(desktop.nodes.get('status').textContent,'Synced with Firebase');
});

test('failed read stays gated and later retry loads the existing home',async()=>{
  let fail=true;
  const cloud=async()=>{if(fail)throw Object.assign(new Error('internal'),{code:'functions/internal'});return {data:{record:JSON.parse(JSON.stringify(home)),revision:2,conflict:false}}};
  const desktop=device(cloud);
  desktop.login();
  await desktop.run('sync()');
  assert.equal(desktop.run('waitingForAccountHome()'),true);
  assert.equal(desktop.run('cloudPhase'),'error');
  assert.match(desktop.run('cloudError'),/functions\/internal/);
  fail=false;
  await desktop.run('sync()');
  assert.equal(desktop.run('waitingForAccountHome()'),false);
  assert.equal(desktop.run('state.property'),'Test home');
});

test('offline device with no account copy does not offer duplicate creation',async()=>{
  const desktop=device(server());
  desktop.login();
  desktop.run('navigator.onLine=false');
  await desktop.run('sync()');
  assert.equal(desktop.run('waitingForAccountHome()'),true);
  assert.equal(desktop.run('cloudPhase'),'offline');
});

test('failed upload preserves local home and pending flag, retry writes it',async()=>{
  const real=server();let fail=false;
  const phone=device(async payload=>{if(fail)throw new Error('offline');return real(payload)});
  phone.login();await phone.run('sync()');
  fail=true;phone.run('state=session.record=home; changed(true)');
  await new Promise(setImmediate);
  assert.equal(phone.run('state.property'),'Test home');
  assert.equal(phone.run('session.pending'),true);
  assert.equal(phone.run('waitingForAccountHome()'),false);
  assert.equal(JSON.parse(phone.storage.get('homer.record.v1.same-user')).record.property,'Test home');
  fail=false;await phone.run('sync()');
  assert.equal(phone.run('session.pending'),false);
  assert.equal(phone.run('session.revision'),1);
});

test('existing unsynced device record cannot silently overwrite another cloud home',async()=>{
  const cloud=server();
  await cloud({record:{...home,property:'Other home'},revision:0});
  const phone=device(cloud,{'homer.record.v1.same-user':JSON.stringify({record:home,revision:0,pending:true})});
  phone.login();await phone.run('sync()');
  assert.equal(phone.run('state.property'),'Test home');
  assert.equal(phone.run('remote.record.property'),'Other home');
  assert.equal(phone.run('session.pending'),true);
  assert.equal(phone.nodes.get('conflict').hidden,false);
});

test('empty cached record at matching revision is repaired from cloud',async()=>{
  const desktop=device(async()=>({data:{record:JSON.parse(JSON.stringify(home)),revision:4,conflict:false}}),
    {'homer.record.v1.same-user':JSON.stringify({record:{property:'',selected:[],rows:{}},revision:4,pending:false})});
  desktop.login();await desktop.run('sync()');
  assert.equal(desktop.run('state.property'),'Test home');
});

test('existing cloud home is upgraded and uploaded on the next sync',async()=>{
  const cloud=server();
  const legacy=JSON.parse(JSON.stringify(home));
  delete legacy.domain;delete legacy.inventory;for(const room of legacy.home.rooms)delete room.id;
  await cloud({record:legacy,revision:0});
  const desktop=device(cloud);
  desktop.login();
  await desktop.run('sync()');
  assert.equal(desktop.run('state.domain.version'),2);
  assert.equal(desktop.run('session.pending'),true);
  await desktop.run('sync()');
  assert.equal(desktop.run('session.pending'),false);
  assert.equal((await cloud({})).data.record.domain.version,2);
});

test('shared drafts are authenticated, bound to one user and home, and newest edit wins',async()=>{
  const tab=device(server());
  tab.login();
  await tab.run("sharedEditor='kitchen';state=session.record=home;ensureDomain(state);session.pending=true;unlockDrafts({draftKey:'ab'.repeat(32),editGrant:'active'})");
  await tab.run("Promise.all([saveDraft(),(state.property='Changed name',saveDraft())])");
  const id=tab.run("draftId"),raw=tab.storage.get(id);
  assert.ok(raw&&!raw.includes('Changed name')&&!raw.includes('Bedroom'));
  const recovered=await tab.run("readDraft(draftId,localStorage.getItem(draftId),draftKey)");
  assert.equal(recovered.record.property,'Changed name');
  for(const changed of ['other-user','other-home']){
    await assert.rejects(tab.run("readDraft(draftId+'"+changed+"',localStorage.getItem(draftId),draftKey)"));
  }
  const corrupt=JSON.parse(raw);
  corrupt.body=(corrupt.body[0]==='A'?'B':'A')+corrupt.body.slice(1);
  tab.storage.set(id,JSON.stringify(corrupt));
  await assert.rejects(tab.run('readDraft(draftId,localStorage.getItem(draftId),draftKey)'));
  tab.storage.set(id,raw);
  await tab.run("unlockDrafts({draftKey:'cd'.repeat(32),editGrant:'rotated'})");
  await assert.rejects(tab.run('readDraft(draftId,localStorage.getItem(draftId),draftKey)'));
});

test('shared draft storage failure never reports an offline save',async()=>{
  const tab=device(server());
  tab.login();
  await tab.run("sharedEditor='home';state=session.record=home;session.pending=true;unlockDrafts({draftKey:'ab'.repeat(32),editGrant:'active'})");
  await tab.run("localStorage.setItem=()=>{throw Error('quota')};saveDraft()");
  assert.equal(tab.run('draftSafe'),false);
  assert.equal(tab.run('session.pending'),true);
  assert.match(tab.nodes.get('status').textContent,/keep this tab open/);
});
