const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('push sets or clears overdue badge without interfering with notifications',async()=>{
  const listeners={},badges=[],messages=[];
  const self={
    addEventListener:(event,fn)=>listeners[event]=fn,
    navigator:{setAppBadge:n=>badges.push(n),clearAppBadge:()=>badges.push(0)},
    registration:{showNotification:(_,options)=>messages.push(options.body)}
  };
  vm.runInNewContext(fs.readFileSync(__dirname+'/../public/sw.js','utf8'),{self});
  async function send(overdue){
    let pending;
    listeners.push({data:{json:()=>({overdue,body:'Summary'})},waitUntil:p=>pending=p});
    await pending;
  }
  for(const value of [4,0,-1,undefined])await send(value);
  self.navigator.setAppBadge=async()=>{throw Error('denied')};
  await send(2);
  self.navigator={};
  await send(1);
  assert.deepEqual(badges,[4,0]);
  assert.equal(messages.length,6);
});

test('cloud tests use a separate tag and never change the overdue badge',async()=>{
 const handlers={},sent=[],shown=[];
 const self={addEventListener:(k,v)=>handlers[k]=v,
  navigator:{clearAppBadge:()=>assert.fail('test changed the badge')},
  clients:{matchAll:async()=>[{postMessage:m=>sent.push(m)}]},
  registration:{showNotification:async(title,options)=>shown.push(options)}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../public/sw.js','utf8'),{self});
 const token='0123456789abcdef01234567';
 let wait;
 handlers.push({data:{json:()=>({test:token,body:'Test',overdue:0})},waitUntil:p=>wait=p});
 await wait;
 assert.equal(shown[0].tag,'homer-cloud-test');
 assert.equal(sent[0].test,token);
 assert.equal(sent[0].action,'cloud-test');
});

test('work notification clicks use scoped paths and reject an invalid destination',async()=>{
 const handlers={},paths=[],messages=[];
 const self={addEventListener:(k,v)=>handlers[k]=v,
   clients:{matchAll:async()=>[],openWindow:url=>paths.push(url)}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../public/sw.js','utf8'),{self,URL});
 async function click(data){
  let wait;
  handlers.notificationclick({notification:{data,close(){}},waitUntil:p=>wait=p});
  await wait;
 }
 await click({home:'demo',item:'work_1'});
 await click({home:'demo',item:'../bad'});
 assert.deepEqual(paths,['/#work/demo/work_1','/#reminders']);
 self.clients.matchAll=async()=>[{url:'https://example.org/',focus:async()=>{},postMessage:v=>messages.push(v)}];
 await click({home:'demo',item:'work_1'});
 assert.equal(messages[0].action,'open-work');
 assert.equal(messages[0].item,'work_1');
});
