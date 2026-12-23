'use strict';

// Demo frames never load a saved session or start Firebase, even if
// the example data script fails to load.
const demoMode=typeof location!=='undefined'&&new URLSearchParams(location.search).get('demo')==='1'&&window!==window.top;
const blank = () => ({property:'', selected:['paint','equipment','schedule'], rows:{}});
const storageKey = id => 'homer.record.v1.' + (id || 'guest');
let uid = null, session, callSync, running = false, timer, remote, generation = 0;
let sharedEditor = '', sharedOwner = false;
const editorKey = id => 'homer.editing.' + id;
let authReady = false, cloudChecked = false, cloudPhase = 'loading', cloudError = '';
const status = message => {
  get('status').textContent = message;
  if(typeof updatePlanStatus==='function')updatePlanStatus();
};
const authMessage = message => get('authMessage').textContent = message;

// Only encrypted, unconfirmed changes survive closing a shared editor.
// Each page owns its draft. Recovery always starts with a fresh authorized read.
let draftSource=null,draftKey=null,editGrant='',draftId='',draftSerial=0,draftSafe=false;
const draftPrefix=()=> 'homer.draft.v1.'+encodeURIComponent(uid)+':'+encodeURIComponent(sharedEditor)+':';
function resetDraft(){
  draftSource=null;draftKey=null;editGrant='';draftId='';draftSerial++;draftSafe=false;
  get('drafts').hidden=true;
}
function storedDrafts(){
  const prefix=draftPrefix();
  return Object.keys(localStorage).filter(k=>k.startsWith(prefix));
}
function forgetDrafts(){
  draftSerial++;
  try{for(const key of storedDrafts())localStorage.removeItem(key);}catch{}
  resetDraft();
}
function exitSharedEditor(){
  if(typeof closeFloorPlan==='function')closeFloorPlan(false);
  forgetDrafts();
  generation++;
  sessionStorage.removeItem(editorKey(uid));
  session.pending=false;
  history.replaceState(null,'','/#overview');
  location.reload();
}
function clearCurrentDraft(){
  ++draftSerial;draftSafe=false;
  if(draftId)localStorage.removeItem(draftId);
  if(draftSource&&localStorage.getItem(draftSource.id)===draftSource.raw)localStorage.removeItem(draftSource.id);
  draftSource=null;
  draftId='';
}
async function unlockDrafts(data){
  if(!data.draftKey||!data.editGrant||!globalThis.crypto?.subtle)return;
  const token=generation;
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(data.draftKey.match(/../g),x=>parseInt(x,16)),
    'AES-GCM',false,['encrypt','decrypt']);
  if(token!==generation)return;
  draftKey=key;editGrant=data.editGrant;
}
function toBase64(bytes){
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}
const fromBase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function saveDraft(){
  const serial=++draftSerial;
  draftSafe=false;
  if(!draftKey)return;
  try{
    if(!draftId)draftId=draftPrefix()+crypto.randomUUID();
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const aad=new TextEncoder().encode(draftId);
    const value=JSON.stringify({record:state,revision:session.revision});
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},draftKey,new TextEncoder().encode(value));
    if(serial!==draftSerial||!session.pending)return;
    localStorage.setItem(draftId,JSON.stringify({iv:toBase64(iv),body:toBase64(new Uint8Array(cipher)),at:Date.now()}));
    draftSafe=true;
    if(draftSource&&localStorage.getItem(draftSource.id)===draftSource.raw)localStorage.removeItem(draftSource.id);
    draftSource=null;
    if(!remote)status(navigator.onLine?'Encrypted draft saved · waiting to sync':'Offline · encrypted draft saved');
  }catch{
    if(serial===draftSerial)status('Draft not saved · keep this tab open until synced');
  }
}
async function readDraft(id,raw,key){
  const saved=JSON.parse(raw);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(saved.iv),
    additionalData:new TextEncoder().encode(id)},key,fromBase64(saved.body));
  const draft=JSON.parse(new TextDecoder().decode(plain));
  if(!validRecord(draft.record)||!Number.isInteger(draft.revision))throw Error('Invalid draft');
  return draft;
}
function offerDrafts(){
  const box=get('drafts');
  box.hidden=true;
  if(!draftKey||!navigator.onLine||session.pending||remote)return;
  let ids;
  try{ids=storedDrafts();}catch{return;}
  if(!ids.length)return;
  box.replaceChildren(make('h3','Unsynced shared edits'),make('p','Review a saved draft before replacing any records. If the other tab is still open, let it finish syncing.'));
  box.hidden=false;
  for(const id of ids){
    const raw=localStorage.getItem(id);
    let at;
    try{at=new Date(JSON.parse(raw).at).toLocaleString();}catch{at='Unknown date';}
    const review=homeButton('Review draft · '+at,async()=>{
      const token=generation;
      if(running||session.pending||remote||!navigator.onLine){status('Finish syncing before reviewing a draft.');return;}
      review.disabled=true;
      try{
        const {data}=await callSync({homeId:sharedEditor,recoverDrafts:true});
        if(token!==generation)return;
        if(session.pending||remote||token!==generation)return;
        if(data.editGrant!==editGrant){forgetDrafts();location.reload();return;}
        const draft=await readDraft(id,raw,draftKey);
        if(token!==generation)return;
        if(running||session.pending||remote||localStorage.getItem(id)!==raw){
          status('Draft changed · check again');return;
        }
        if(recordsEqual(data.record,draft.record)){
          localStorage.removeItem(id);offerDrafts();syncNow();return;
        }
        draftSource={id,raw};
        session={...draft,pending:true};
        state=session.record;
        draftSafe=true;
        box.hidden=true;
        showRecord();
        showSyncConflict(data);
        get('conflict').scrollIntoView({block:'start'});
      }catch(error){
        if(token!==generation)return;
        if(error.code==='functions/permission-denied'){exitSharedEditor();return;}
        status('Could not open this draft. Check access and connection or discard it.');
      }finally{review.disabled=false;}
    });
    const discard=homeButton('Discard',()=>{
      if(confirm('Discard this saved draft from this device?')&&localStorage.getItem(id)===raw)localStorage.removeItem(id);
      offerDrafts();
    });
    box.append(review,discard);
  }
}

function hasHomeRecord(record) {
  return !!(record.safety || record.home || record.property.trim() || Object.values(record.rows).some(rows => rows.length));
}
function waitingForAccountHome() {
  return !authReady || (!!uid && !cloudChecked && !hasHomeRecord(state));
}
function updateCloudPhase(phase, error = '') {
  const wasWaiting = waitingForAccountHome();
  cloudPhase = phase;
  cloudError = error;
  if (wasWaiting) showHome();
}
// A new Firebase account starts at revision zero. Keep the guest record until
// the server acknowledges its copy. A changed guest record belongs to a
// different edit and must survive that acknowledgement.
function storedGuest(){
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey(null)));
    return saved?.record&&hasHomeRecord(saved.record)&&validRecord(saved.record)?saved:null;
  }catch{return null;}
}
function canClaimGuest(){
  return uid&&!sharedEditor&&cloudChecked&&cloudPhase==='ready'&&!remote&&
    !session.pending&&session.revision===0&&!hasHomeRecord(state);
}
function updateAccountOptions(){
  const guest=!uid&&hasHomeRecord(state);
  get('guestNote').hidden=!guest;
  get('guestNote').textContent=guest?'Creating a new account here saves this home to it. Signing in to an existing account opens its own home.':'';
  get('claimHome').hidden=!(canClaimGuest()&&storedGuest());
}
function startGuestTransfer(guest){
  if(!uid||sharedEditor||!guest||session.pending||session.revision||hasHomeRecord(state))return false;
  session={record:structuredClone(guest.record),revision:0,pending:true,guestTransfer:guest.guestId||true};
  state=session.record;
  persist();
  return true;
}
function finishGuestTransfer(){
  if(!session.guestTransfer||session.pending||!uid||sharedEditor)return;
  try{
    const guest=storedGuest();
    if(guest&&(guest.guestId===session.guestTransfer||(!guest.guestId&&recordsEqual(guest.record,state)))){
      localStorage.removeItem(storageKey(null));
    }
  }catch{} // The confirmed account copy is safe even if device cleanup fails.
  delete session.guestTransfer;
}
get('claimHome').onclick=()=>{
  const guest=storedGuest();
  if(!guest||!canClaimGuest()||!confirm('Save '+(guest.record.property||'this device’s guest home')+' to this empty account?'))return;
  if(startGuestTransfer(guest)){sheet.close();showRecord();syncNow();}
};
function loadAccount(id,guest=null) {
  if(demoMode)return;
  if(typeof closeFloorPlan==='function')closeFloorPlan(false);
  clearTimeout(timer);
  generation++;
  if(typeof Materials!=='undefined')document.querySelectorAll('dialog.materials[open]').forEach(d=>d.close());
  resetDraft();
  running = false;
  remote = null;
  cloudChecked = false;
  cloudPhase = 'loading';
  cloudError = '';
  get('conflict').hidden = true;
  uid = id;
  if(typeof Learning!=='undefined')Learning.activate();
  sharedOwner = false;
  sharedEditor = id && typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(editorKey(id)) || '' : '';
  get('return-home').hidden=!sharedEditor;
  if(sharedEditor)get('conflict').querySelector('p').textContent='Another editor saved changes. Load the current home or replace it with the edits in this tab.';
  get('alert-settings').hidden=!!sharedEditor;
  get('household').hidden=!uid;
  get('invite-count').hidden=true;
  get('retrySync').hidden = !uid;
  const saved = !sharedEditor && localStorage.getItem(storageKey(uid));
  session = saved ? JSON.parse(saved) : {record:blank(), revision:0, pending:false};
  state = session.record;
  if(guest)startGuestTransfer(guest);
  ensureDomain(state);
  showRecord();
  status(!authReady ? 'Checking sign-in…' : uid ? 'Checking cloud copy…' : 'Local record on this device');
}
function persist() {
  if(demoMode){refreshReminders();return true;}
  try {
    if (!sharedEditor) localStorage.setItem(storageKey(uid), JSON.stringify(session));
    else if(session.pending){get('drafts').hidden=true;void saveDraft();}
    else {clearCurrentDraft();offerDrafts();}
    if(typeof refreshReminders==="function")refreshReminders();
    return true;
  } catch {
    status(sharedEditor?'Device storage unavailable. Keep open until synced.':'Device storage unavailable. Export an HTML copy to keep your edits.');
    return false;
  }
}
function changed(immediate = false) {
  if(!uid&&!demoMode)session.guestId=crypto.randomUUID();
  ensureDomain(state);
  projectDomain(state);
  if(state.floorPlan)reconcilePlan(state);
  if(demoMode){refreshReminders();return;}
  session.pending = true;
  if (persist()) status(sharedEditor ? 'Keep open until synced' : uid ? 'Saved on device · waiting to sync' : 'Saved on this device');
  if (immediate && uid) syncNow();
  else queueSync(850);
}
function queueSync(delay) {
  clearTimeout(timer);
  if (uid && (!remote||sharedEditor)) timer = setTimeout(sync, delay);
}
function syncNow() {
  clearTimeout(timer);
  if (uid && (!remote||sharedEditor)) void sync();
}
function recordsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && recordsEqual(a[key], b[key]));
}
function describeConflict(data){
  if(!sharedEditor)return;
  const cloud=data.record||{};
  const areas={property:'Home name',home:'Rooms and home details',selected:'Visible categories',
    domain:'Equipment and maintenance',inventory:'Room links and inventory',measures:'Measurements',supplies:'Supplies',safety:'Safety',floorPlan:'Floor plan'};
  const changes=[];
  for(const [field,title] of Object.entries(areas)){
    if(!recordsEqual(state[field],cloud[field]))changes.push(title);
  }
  for(const key of new Set([...Object.keys(state.rows||{}),...Object.keys(cloud.rows||{})])){
    if(!recordsEqual(state.rows?.[key],cloud.rows?.[key]))changes.push(sections[key]?.[0]||'Other records');
  }
  const panel=get('conflict');
  panel.querySelector('p').textContent=(data.revision===session.revision?
    'Reviewing a recovered draft. ':'The cloud record changed. ')+
    'Load the cloud copy to discard these edits or keep them to replace the entire shared record.';
  let note=panel.querySelector('small');
  if(!note){note=make('small');panel.querySelector('p').after(note);}
  note.textContent='Different sections · '+([...new Set(changes)].join(', ')||'Record details');
}
function showSyncConflict(data) {
  if(typeof closeFloorPlan==='function')closeFloorPlan(false);
  describeConflict(data);
  remote = data;
  const wasWaiting = waitingForAccountHome();
  cloudChecked = true;
  if (wasWaiting) showRecord();
  get('conflict').hidden = false;
  if(sharedEditor)queueSync(45000);
  status('Cloud and device copies differ');
}
async function sync() {
  if (demoMode || !uid || running || !callSync) return;
  if(remote){
    if(!sharedEditor||!navigator.onLine)return;
    const token=generation,previous=remote;
    running=true;
    try{
      const {data}=await callSync({homeId:sharedEditor,editGrant:editGrant||undefined});
      if(token===generation&&remote===previous&&previous.revision!==data.revision){
        showSyncConflict(data);
        status('The cloud copy changed again. Review before replacing.');
      }
    }catch(error){
      if(token===generation&&error.code==='functions/permission-denied')exitSharedEditor();
    }finally{
      if(token===generation){running=false;queueSync(remote?45000:0);}
    }
    return;
  }
  if (!navigator.onLine) {
    updateCloudPhase('offline');
    status(sharedEditor&&session.pending?(draftSafe?'Offline · encrypted draft saved':'Offline · keep open until synced'):'Offline · using device copy');
    return;
  }
  running = true;
  const token = generation;
  const writing = session.pending;
  const sent = JSON.stringify(state);
  const revision = session.revision;
  let retry = 45000;
  updateCloudPhase('loading');
  status(writing ? 'Saving to cloud…' : 'Checking cloud copy…');
  try {
    const payload = writing ? {revision, schemaVersion:2, planVersion:1, layoutVersion:1, precisionVersion:1, routeVersion:1, materialsVersion:1, suppliesVersion:1, safetyVersion:1, record:JSON.parse(sent)} : {};
    if(sharedEditor){
      payload.homeId=sharedEditor;
      if(!writing&&!draftKey)payload.recoverDrafts=true;
      if(editGrant)payload.editGrant=editGrant;
    }
    const {data} = await callSync(payload);
    if (token !== generation) return;
    if (!data || !Number.isInteger(data.revision) || data.revision < 0 ||
        (!writing && !Object.hasOwn(data, 'record')) ||
        ((data.conflict || !writing) && data.record !== null && !validRecord(data.record))) {
      throw new Error('Unexpected cloud response');
    }
    // A successful first read, not an empty device cache, determines whether setup is needed.
    if(sharedEditor && !writing){
      sharedOwner=data.owner===true;
      if(!draftKey)await unlockDrafts(data).catch(()=>{});
      if(token!==generation)return;
    }
    const upgradeCloud = !writing && !session.pending && data.record && !data.record.domain;
    const wasWaiting = waitingForAccountHome();
    let loadedRecord = false;
    if (data.conflict || (!writing && session.pending && data.revision !== revision)) {
      if (!recordsEqual(data.record, state)) {
        showSyncConflict(data);
        return;
      }
      session.pending = false;
    }
    if (!writing && !session.pending) {
      if (data.record && !recordsEqual(data.record, state)) {
        if(typeof closeFloorPlan==='function')closeFloorPlan(false);
        state = session.record = data.record;
        loadedRecord = true;
      } else if (data.record === null && hasHomeRecord(state)) {
        // Never silently discard a cached home when its remote copy disappeared.
        showSyncConflict(data);
        return;
      }
    }
    if (writing && sent === JSON.stringify(state)) session.pending = false;
    session.revision = data.revision;
    cloudChecked = true;
    cloudPhase = 'ready';
    cloudError = '';
    ensureDomain(state);
    if(upgradeCloud && state.domain)session.pending=true;
    if (wasWaiting || loadedRecord) showRecord();
    finishGuestTransfer();
    if(get('accountPanel').hidden===false)updateAccountOptions();
    authMessage(sharedEditor?(draftKey?'Editing a shared home. Pending changes are encrypted on this device.':'Keep this tab open until changes sync.'):'Your account record is open.');
    if (persist()) status(session.pending ? 'Saving edits…' : 'Synced with Firebase');
    if (session.pending) retry = 200;
  } catch (error) {
    if (token === generation) {
      if(sharedEditor && error.code==='functions/permission-denied'){
        exitSharedEditor();
        return;
      }
      const message = [error.code, error.message].filter(Boolean).join(' · ') || 'Unknown error';
      updateCloudPhase('error', message);
      status(sharedEditor?(draftSafe?'Sync failed · encrypted draft saved':'Sync failed · keep this tab open'):'Cloud sync failed · device copy retained');
      authMessage('Cloud sync failed: ' + message);
      retry = 10000;
    }
  } finally {
    if (token === generation) { running = false; queueSync(retry); }
  }
}
get('retrySync').onclick = syncNow;
get('pull').onclick = () => {
  if (!confirm('Replace the device copy with the cloud record?')) return;
  delete session.guestTransfer;
  state = session.record = remote.record || blank();
  session.revision = remote.revision;
  session.pending = ensureDomain(state);
  cloudChecked = true;
  remote = null;
  get('conflict').hidden = true;
  showRecord();
  if (persist()) status('Loaded cloud copy');
  queueSync(session.pending?0:45000);
};
get('push').onclick = () => {
  if (!confirm('Use these edits to replace the cloud copy?')) return;
  session.revision = remote.revision;
  remote = null;
  get('conflict').hidden = true;
  changed();
};

function validRecord(record) {
  return record && typeof record.property === 'string' && Array.isArray(record.selected)
    && (!Object.hasOwn(record, 'home') || validHome(record.home))
    && record.selected.every(k => Object.hasOwn(sections,k))
    && record.rows && typeof record.rows === 'object' && !Array.isArray(record.rows)
    && Object.entries(record.rows).every(([key,rows]) => Object.hasOwn(sections,key)
      && Array.isArray(rows) && rows.every(row => Array.isArray(row)
        && row.length <= sections[key][2].length && row.every(v => v === null || typeof v === 'string')))
    && (!Object.hasOwn(record,'safety') || validSafety(record.safety))
    && (!Object.hasOwn(record,'measures') || validMeasures(record))
    && (!Object.hasOwn(record,'supplies') || validSupplies(record.supplies))
    && validInventory(record) && validDomain(record) && (!Object.hasOwn(record,"floorPlan") || validFloorPlan(record));
}
get('import').onclick = () => get('file').click();
get('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const token = generation;
  try {
    const doc = new DOMParser().parseFromString(await file.text(), 'text/html');
    const record = JSON.parse(doc.querySelector('script#data[type="application/json"]').textContent);
    if (!validRecord(record)) throw Error();
    if (token !== generation || !confirm('Replace this record with the contents of '+file.name+'?')) return;
    if(state.floorPlan&&!record.floorPlan&&!confirm('This backup has no floor plan. Restoring it removes the current floor plan. Continue?'))return;
    if(state.measures&&!record.measures&&!confirm('This file has no measurements. Replace your home and remove its saved dimensions?'))return;
    const previousSafety=state.safety;
    if(state.supplies&&!record.supplies)record.supplies=state.supplies;
    else if(record.supplies)for(const s of record.supplies)s.claimed='';
    if(previousSafety && !record.safety && !confirm('This file has no safety records. Keep your current safety plan and equipment with the imported home? Cancel to stop importing.'))return;
    state = session.record = {property:record.property, selected:[...new Set(record.selected)], rows:record.rows};
    if(record.measures)state.measures=record.measures;
    if(record.supplies)state.supplies=record.supplies;
    if (record.home) state.home = record.home;
    if (record.inventory) state.inventory = record.inventory;
    if (record.domain) state.domain = record.domain;
    if (record.floorPlan) state.floorPlan = record.floorPlan;
    if (record.safety) state.safety = record.safety;else if(previousSafety) state.safety = previousSafety;
    showRecord();
    changed(true);
  } catch { status('Import failed. Choose a Home Maintenance Record HTML export.'); }
};
get('save').onclick = async () => {
  try {
    const response = await fetch('/export-template.html');
    if (!response.ok) throw Error();
    const template = await response.text();
    const doc = new DOMParser().parseFromString(template,'text/html');
    projectDomain(state);
    const exported = {...state, rows: {...state.rows}};
    if(state.supplies)exported.supplies=state.supplies.map(s=>({...s,claimed:''}));
    if(state.safety){
      const snapshot=safetySection();
      snapshot.querySelectorAll('button').forEach(el=>el.remove());
      snapshot.prepend(make('p','Safety snapshot · '+displayDate(dateToday())+' · Edit in Homer'));
      doc.getElementById('records').after(snapshot);
    }
    if (state.rows.paint) exported.rows.paint = state.rows.paint.map((_, index) => entryValues(state, 'paint', index));
    doc.getElementById('data').textContent = JSON.stringify(exported).replace(/</g,'\\u003c');
    const url = URL.createObjectURL(new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = (state.property.trim().replace(/[^\p{L}\p{N} -]/gu,'').slice(0,60)||'Home')+' - maintenance record.html';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  } catch { status('Export unavailable. Reopen the app online to cache the template.'); }
};

function accountInitials(user){
  const name=user.displayName?.trim()||user.email?.split(/[+@]/)[0]||'';
  const parts=name.match(/\p{L}+/gu)||[];
  return (parts.length>1?Array.from(parts[0])[0]+Array.from(parts.at(-1))[0]:
    Array.from(parts[0]||name||'H').slice(0,2).join('')).toUpperCase();
}
async function showAvatar(user){
  const button=get('account'),photo=button.querySelector('img'),letters=button.querySelector('span');
  button.classList.toggle('signed-in',!!user);
  button.querySelector('svg').toggleAttribute('hidden',!!user);
  letters.hidden=!user;
  letters.textContent=user?accountInitials(user):'';
  photo.hidden=true;photo.removeAttribute('src');
  button.title=user?'Account · '+(user.displayName||user.email||'Signed in'):'Account · Sign in or create account';
  button.setAttribute('aria-label',button.title);
  const google=user?.providerData?.find(p=>p.providerId==='google.com');
  if(!google)return;
  const token=generation;
  try{
    const result=await user.getIdTokenResult();
    if(token!==generation||result.signInProvider!=='google.com')return;
    const url=new URL(google.photoURL||user.photoURL);
    if(url.protocol!=='https:'||!url.hostname.endsWith('.googleusercontent.com'))return;
    photo.onload=()=>{if(token===generation)photo.hidden=false;};
    photo.onerror=()=>{photo.hidden=true;};
    photo.src=url.href;
  }catch{} // Initials remain visible offline and for unavailable photos.
}

loadAccount(null);
async function connect() {
  if(demoMode)return;
  try {
    const local = ['localhost','127.0.0.1'].includes(location.hostname);
    if (local) {
      firebase.initializeApp({projectId:'demo-homer', apiKey:'demo-homer', authDomain:'localhost', appId:'1:1:web:demo'});
      firebase.auth().useEmulator('http://'+location.hostname+':9099');
      firebase.functions().useEmulator(location.hostname,5001);
    } else {
      const response = await fetch('/__/firebase/init.json');
      if (!response.ok) throw Error('Firebase configuration unavailable');
      firebase.initializeApp(await response.json());
    }
    const auth = firebase.auth();
    callSync = firebase.functions().httpsCallable('sync_record');
    // The auth observer may fire before the popup result identifies a new
    // Google user. Only the initiating tab can transfer a guest home.
    let interactive=false;
    function activate(user,guest=null){
      const id=user?.uid||null;
      const first=!authReady;
      authReady=true;
      if(id===uid&&!first)return;
      if(!first&&uid){
        sessionStorage.removeItem(editorKey(uid));
        location.reload();
        return;
      }
      if(sheet.open)sheet.close();
      loadAccount(id,guest);
      get('login').hidden=!!user;
      get('logout').hidden=!user;
      get('accountName').hidden=!user;
      get('accountName').textContent=user?.email||user?.displayName||'';
      void showAvatar(user);
      updateAccountOptions();
      authMessage(!user?'Sign in with email or continue with Google.':session.guestTransfer?
        'Saving this device’s home to your account…':'Checking your account…');
      syncNow();
      if(user?.emailVerified)window.dispatchEvent(new Event('homer-account-ready'));
    }
    auth.onAuthStateChanged(user=>{
      if(!interactive)activate(user);
    }, error => {
      authReady = true;
      showRecord();
      status('Sign-in check failed · local record only');
      authMessage(error.message);
    });
    async function authenticate(action,register=false){
      if(interactive||uid)return;
      const guest=hasHomeRecord(state)?{record:structuredClone(state),guestId:session.guestId}:null;
      interactive=true;
      const buttons=get('login').querySelectorAll('button');
      buttons.forEach(b=>b.disabled=true);
      let transfer=null,offerLearning=false;
      try{
        const result=await action();
        if(result.user.uid===auth.currentUser?.uid&&(register||result.additionalUserInfo?.isNewUser===true)){transfer=guest;offerLearning=true;}
        get('password').value='';
      }finally{
        interactive=false;
        buttons.forEach(b=>b.disabled=false);
        activate(auth.currentUser,transfer);
        if(offerLearning&&typeof Learning!=='undefined')Learning.transfer();
      }
    }
    const handle = action => async event => {
      event.preventDefault();
      try { await action(event); } catch (error) { authMessage(error.message); }
    };
    get('login').onsubmit = handle(async event => {
      const method = event.submitter?.value === 'register' ? 'createUserWithEmailAndPassword' : 'signInWithEmailAndPassword';
      await authenticate(()=>auth[method](get('email').value.trim(),get('password').value),method==='createUserWithEmailAndPassword');
    });
    get('google').onclick = handle(()=>authenticate(()=>auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())));
    get('reset').onclick = handle(async () => {
      await auth.sendPasswordResetEmail(get('email').value.trim());
      authMessage('Check your inbox for password reset instructions.');
    });
    get('logout').onclick = handle(async()=>{
      if(sharedEditor && session.pending){authMessage('Sync your shared edits before signing out.');return;}
      await stopDeviceAlerts();await updateOverdueBadge(0);await auth.signOut();});
  } catch {
    authReady = true;
    showRecord();
    status('Cloud connection unavailable · local record only');
    authMessage('Cloud connection unavailable. Your local record is available.');
  }
}
get('login').onsubmit = e => { e.preventDefault(); authMessage('Cloud connection unavailable.'); };
window.addEventListener('beforeunload',e=>{
  if(sharedEditor && session.pending&&!draftSafe){e.preventDefault();e.returnValue='';}
});
connect();
window.addEventListener('online',syncNow);
window.addEventListener('offline',()=>{if(uid&&!demoMode){updateCloudPhase('offline');status(sharedEditor&&session.pending?(draftSafe?'Offline · encrypted draft saved':'Offline · keep open until synced'):'Offline · using device copy');}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow();});
window.addEventListener('focus',()=>queueSync(0));
if (!demoMode&&'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>status('Offline installation unavailable.'));
