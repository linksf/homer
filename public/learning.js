'use strict';
function skillPassed(answers,questions){
  return !!questions?.length && answers.length===questions.length &&
    answers.filter(a=>a===true).length*5>=questions.length*4 &&
    questions.every((q,i)=>!q[5]||answers[i]===true);
}

// Each position can be superseded. Attempts and practice are immutable events.
// Keep this store independent of the household session and home export.
const Learning=(()=>{
  const key=id=>'homer.learning.v1.'+(id?'user.'+encodeURIComponent(id):'guest');
  const demo=()=>typeof demoMode!=='undefined'&&demoMode;
  const account=()=>typeof uid==='undefined'?null:uid;
  const empty=()=>({entries:{},pending:{}});
  let journal=empty(),owner,offers=[],message='',timer,serial=0,busy=null,storageFailed=false;
  const index=e=>e.type==='link'?'link:'+e.rule:e.type==='position'?'position:'+e.skill:'event:'+e.id;
  function merge(store,event){
    const name=index(event),previous=store.entries[name];
    if(previous&&(!['position','link'].includes(event.type)||previous.at>event.at||
      (previous.at===event.at&&previous.id>=event.id)))return false;
    store.entries[name]=event;
    return true;
  }
  function read(id){
    if(demo())return empty();
    try{
      const raw=JSON.parse(localStorage.getItem(key(id)));
      if(raw?.entries&&raw?.pending)return raw;
    }catch{storageFailed=true}
    return empty();
  }
  function persist(){
    if(demo())return;
    try{localStorage.setItem(key(owner),JSON.stringify(journal));storageFailed=false}
    catch{storageFailed=true}
  }
  function status(){
    if(demo())return 'Example progress disappears on exit.';
    if(storageFailed)return 'Device storage unavailable. Keep this tab open.';
    if(!owner)return 'Guest progress stays on this device.';
    if(message)return message;
    if(!navigator.onLine)return 'Offline · Updates will sync when connected.';
    return Object.keys(journal.pending).length?'Saved on device · Sync pending':busy?'Checking progress…':'Progress synced';
  }
  const notify=(refresh=false)=>window.dispatchEvent(new CustomEvent('learning-change',{detail:refresh}));
  function schedule(delay=300){
    clearTimeout(timer);
    if(owner&&!demo())timer=setTimeout(()=>sync(),delay);
  }
  function activate(){
    if(owner===account())return;
    serial++;owner=account();busy=null;storageFailed=false;offers=[];message='';
    journal=read(owner);
    clearTimeout(timer);
    notify(true);
    if(owner&&!demo())schedule(0);
  }
  function save(events){
    activate();
    for(const e of events)if(merge(journal,e)&&owner&&!demo())journal.pending[index(e)]=e;
    persist();schedule();notify();
  }
  async function sync(extra={}){
    if(!owner||demo()||!navigator.onLine)return false;
    if(busy){
      const current=serial;
      await busy;
      return current===serial&&sync(extra);
    }
    const token=serial;
    let release;
    busy=new Promise(resolve=>{release=resolve});message='';notify();
    const changes=Object.values(journal.pending).slice(0,60);
    try{
      if(firebase.auth().currentUser?.uid!==owner)throw Error('Account changed');
      const {data}=await firebase.functions().httpsCallable('sync_learning')({account:owner,changes,...extra});
      if(token!==serial||account()!==owner)return false;
      const altered=data.entries.map(e=>merge(journal,e)).some(Boolean);
      for(const e of changes)if(journal.pending[index(e)]?.id===e.id)delete journal.pending[index(e)];
      const updated=JSON.stringify(offers)!==JSON.stringify(data.offers);
      offers=data.offers;
      persist();
      if(Object.keys(journal.pending).length)schedule(0);
      notify(altered||updated);
      return true;
    }catch{
      if(token===serial){
        message='Progress sync unavailable · Retry';
        schedule(30000);
      }
      return false;
    }finally{
      release();
      if(token===serial){
        busy=null;notify();
      }
    }
  }
  function transfer(){
    if(!owner||demo())return;
    const guest=read(null),events=Object.values(guest.entries);
    if(!events.length||!confirm('Bring this device’s guest lessons, results and practice into your new account?'))return;
    save(events);
    if(!storageFailed)try{localStorage.removeItem(key(null))}catch{ /* Guest copy remains available. */ }
  }
  function history(type,skill){
    activate();
    return Object.values(journal.entries).filter(e=>e.type===type&&(!skill||e.skill===skill)).sort((a,b)=>b.at-a.at);
  }
  function position(skill){activate();return journal.entries['position:'+skill]}
  function linked(rule){
    const entry=journal.entries['link:'+rule];
    return entry&&!entry.automatic?entry.skill:'';
  }
  function bind(rule,skill){
    if(linked(rule)===skill)return;
    save([{type:'link',skill:skill||linked(rule),rule,automatic:!skill,version:1,id:crypto.randomUUID(),at:Date.now()}]);
    notify(true);
  }
  function record(skill,values,finished){
    const at=Math.max(Date.now(),(position(skill)?.at||0)+1);
    const entry={skill,at,version:1,type:'position',id:crypto.randomUUID(),...values};
    save(finished?[entry,{...entry,id:crypto.randomUUID(),type:'result'}]:[entry]);
  }
  const practice=(skill,date,source,id=crypto.randomUUID())=>({skill,date,source,id,type:'practice',version:1,at:Date.now()});
  window.addEventListener('online',()=>schedule(0));
  window.addEventListener('offline',()=>notify());
  window.addEventListener('focus',()=>schedule(0));
  window.addEventListener('storage',e=>{
    if(demo()||e.key!==key(owner)||!e.newValue)return;
    const other=read(owner);
    let changed=false;
    for(const event of Object.values(other.entries)){
      const name=index(event);
      if(merge(journal,event)){
        changed=true;
        if(other.pending[name])journal.pending[name]=event;
        else delete journal.pending[name];
      }else if(journal.pending[name]?.id===event.id&&!other.pending[name])delete journal.pending[name];
    }
    notify(changed);
  });
  return {activate,transfer,linked,bind,history,position,record,practice,save,sync,status,get offers(){return offers}};
})();
