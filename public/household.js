'use strict';
const HomerHouse=(()=>{
  const householdService=()=>demoMode?HomerDemo.invoke:firebase.functions().httpsCallable('household');
  const online=()=>demoMode||navigator.onLine;
  const verified=()=>demoMode||firebase.auth().currentUser?.emailVerified;
  const btn=homeButton, p=s=>make('p',s), label=s=>make('h3',s);
  const role=r=>({owner:'Owner',editor:'Editor',member:'Member'})[r];
  const roles=[['member','Member · assigned work and reports'],['editor','Editor · full home records']];
  const when=seconds=>new Date(seconds*1000).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  const options=o=>Object.entries(o);
  let page,notice,serial=0,scope=null;
  async function validateView(){
    if(demoMode||!scope||!sheet.open||document.hidden||!online())return;
    const current=scope;
    try{
      const {data}=await householdService()({action:'list'});
      if(current!==scope||!sheet.open)return;
      if(!data.homes.some(h=>h.home===current.home&&h.role===current.role)){
        summaries.delete(current.home);chooseAgenda('mine');
        scope=null;
        view('Access changed').append(p('Your access to this household has changed.'),btn('All households',directory,true));
      }
    }catch{ /* The server rechecks every action independently. */ }
  }
  setInterval(validateView,45000);
  window.addEventListener('focus',validateView);
  window.addEventListener('focus',checkInvitations);
  function view(title){
    serial++;
    page=make('div',null,'domain-sheet household');
    notice=p('');notice.setAttribute('role','status');
    page.append(notice);
    domainSheet(title,page);
    return page;
  }
  function input(parent,name,type='text',value='',max=120){
    const el=field(parent,name,make(type==='textarea'?'textarea':'input'));
    if(type!=='textarea')el.type=type;
    el.maxLength=max;el.value=value;return el;
  }
  function select(parent,name,choices,value){
    const el=field(parent,name,make('select'));
    for(const [id,title] of choices)el.add(new Option(title,id));
    if(value!=null)el.value=value;
    return el;
  }
  function card(title,detail){
    const box=make('div',null,'hh-card');
    box.append(make('strong',title),p(detail));
    return box;
  }
  function row(...buttons){
    const el=make('div',null,'hh-actions');el.append(...buttons);return el;
  }
  async function run(task,done,retry){
    if(page.getAttribute('aria-busy')==='true')return;
    const current=page,token=serial,account=generation;
    current.setAttribute('aria-busy','true');
    notice.textContent='Working…';
    const controls=[...current.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled);
    controls.forEach(el=>el.disabled=true);
    let released=false;
    function release(){
      if(released)return;
      released=true;
      controls.forEach(el=>el.disabled=false);
      current.removeAttribute('aria-busy');
    }
    try{
      if(!online())throw Error('Reconnect to update this household.');
      const result=await task();
      if(token!==serial||generation!==account||!sheet.open)return;
      notice.textContent='';
      release();
      done(result);
    }catch(e){
      if(token!==serial||generation!==account||!sheet.open)return;
      const generic=e.code==='functions/internal'||/^internal$/i.test(e.message||'');
      const unavailable=e.code==='functions/unavailable';
      const databaseDenied=e.details?.reason==='household-database-access';
      notice.textContent=databaseDenied?'Homer’s server can’t access the household database. You don’t need to change your account. Try again shortly.':
        generic?'Homer couldn’t reach the household service. Refresh the household to check what was saved before trying again.':
        unavailable?'The household service is temporarily unavailable. Try again shortly.':
        e.message||'Homer couldn’t connect. Check your connection and try again.';
      if(generic||unavailable||!online()){
        const reload=()=>scope?open(scope.home):directory();
        notice.append(btn(retry?'Try again':'Refresh household',retry||reload));
      }
      sheet.scrollTop=0;
      if(e.code==='functions/permission-denied'||e.code==='functions/aborted'){
        if(scope){summaries.delete(scope.home);chooseAgenda('mine');}
        const msg=notice.textContent;
        view('Household').append(p(msg),btn('Refresh households',directory,true));
      }
    }finally{release();}
  }
  function call(action,data,done){
    const readOnly=['list','board','history','shopping','week','projects','project','privateNotes','viewImage','preview'].includes(action);
    return run(async()=>{
      const invoke=householdService(),token=serial;
      const result=(await invoke({action,...data})).data;
      if(action==='board'||action==='week'){
        while(result.after&&sheet.open&&token===serial){
          notice.textContent='Loading household · '+result.items.length+' items';
          const {data:next}=await invoke({action,...data,after:result.after});
          if(next.grant!==result.grant||next.role!==result.role)throw Object.assign(Error('Your access changed. Refresh the household.'),{code:'functions/permission-denied'});
          result.items.push(...next.items);result.after=next.after;
        }
        result.items=[...new Map(result.items.map(i=>[JSON.stringify([i.project||'',i.id]),i])).values()];
        if(action==='board')result.items.sort((a,b)=>b.updated-a.updated);
      }
      return result;
    },done,
      readOnly?()=>call(action,data,done):null);
  }
  function switchHome(home){
    if(session.pending||remote){notice.textContent='Sync or resolve current changes before switching.';syncNow();return;}
    if(home)sessionStorage.setItem(editorKey(uid),home);
    else sessionStorage.removeItem(editorKey(uid));
    history.replaceState(null,'','/#overview');
    location.reload();
  }
  function showCount(offers){
    const badge=get('invite-count');
    badge.hidden=!offers.length;
    badge.textContent=String(offers.length);
    badge.setAttribute('aria-label',offers.length+' pending invitations');
  }
  // Only opaque references and versions survive a reload. Never store the board.
  const pendingPrefix=account=>'homer.chore.done.'+encodeURIComponent(account)+':';
  const queueNotice=get('chore-sync');
  let flushing=false;
  function syncMessage(message){
    queueNotice.textContent=message;
    queueNotice.hidden=!message;
  }
  function queueDone(b,i,action='complete'){
    const start=action==='beginWork';
    const key=pendingPrefix(uid)+encodeURIComponent(b.home)+':'+i.id+':'+i.version;
    try{
      const existing=localStorage.getItem(key);
      if(existing&&(JSON.parse(existing).action||'complete')!==action){
        notice.textContent='A different update is already pending. Reconnect before changing it.';sheet.scrollTop=0;return;
      }
      if(!existing)localStorage.setItem(key,JSON.stringify({
        action,lessons:start?[]:SkillWork.match(i.title),
        home:b.home,id:i.id,version:i.version,grant:b.grant,actionId:crypto.randomUUID()
      }));
    }catch{
      notice.textContent='Device storage unavailable. Reconnect before marking this done.';
      return;
    }
    syncMessage((start?'Start pending':'Completion pending')+' · reconnect to confirm.');
    view(start?'Pending start':'Pending completion').append(p('Saved on this device. Homer will check access and confirm when online.'),
      btn(start?'Cancel pending start':'Cancel pending completion',()=>{localStorage.removeItem(key);syncMessage('');sheet.close();}));
  }
  async function replay(){
    if(demoMode||flushing||!uid||!online()||!verified())return;
    flushing=true;
    const account=uid,token=generation;
    let failed=0,confirmed=0,pending=0;
    try{
      for(const key of Object.keys(localStorage).filter(k=>k.startsWith(pendingPrefix(account)))){
        if(account!==uid||generation!==token)return;
        let data;
        try{data=JSON.parse(localStorage.getItem(key));}
        catch{failed++;localStorage.removeItem(key);continue;}
        if(!data)continue;
        try{
          const {home,id,version,grant,actionId}=data;
          const action=data.action==='beginWork'?'beginWork':'complete';
          await householdService()({home,id,version,grant,actionId,action});
          confirmed++;
          if(action==='complete'&&token===generation&&data.lessons?.length)
            SkillWork.prompt(data.lessons.filter(k=>Object.hasOwn(HomerSkills.catalog,k)),{source:'task',id:actionId});
        }catch(error){
          if(!['functions/permission-denied','functions/aborted','functions/invalid-argument','functions/failed-precondition'].includes(error.code)){
            pending++;continue;
          }
          failed++;
        }
        if(localStorage.getItem(key)===JSON.stringify(data))localStorage.removeItem(key);
      }
      if(token!==generation||!(failed+confirmed+pending))return;
      const message=[confirmed&&confirmed+' confirmed',pending&&pending+' pending',failed&&failed+' failed · access or assignment changed'].filter(Boolean).join(' · ');
      syncMessage('Work · '+message);
      if(sheet.open&&['Pending start','Pending completion'].includes(get('sheetTitle').textContent)){
        view('Work sync').append(p(message),btn('Refresh households',directory));
      }
      if(failed||confirmed)await checkInvitations();
    }catch{syncMessage('Could not check pending work. Retry when online.');}
    finally{flushing=false;}
  }
  window.addEventListener('online',replay);
  window.addEventListener('homer-account-ready',replay);
  window.addEventListener('focus',replay);
  setInterval(()=>{if(!document.hidden&&!queueNotice.hidden)replay();},60000);
  let summaries=new Map(),daySerial=0;
  let team=new Map(),filterMode='mine',filterRequest=0;
  function managers(){
    return [...summaries].filter(([home,b])=>b.account===uid&&(!sharedEditor||sharedEditor===home)&&['owner','editor'].includes(b.role));
  }
  async function readAgenda(home,mode){
    const invoke=householdService();
    const request={action:'day',home,scope:mode};
    const {data}=await invoke(request);
    const items=new Map((data.items||[]).map(i=>[i.id,i]));
    while(data.after){
      const next=(await invoke({...request,after:data.after})).data;
      if(next.grant!==data.grant||next.role!==data.role||next.after===data.after)throw Error('Access changed.');
      for(const item of next.items)items.set(item.id,item);
      data.after=next.after;
    }
    return {...data,items:[...items.values()]};
  }
  async function chooseAgenda(mode){
    const stamp=++filterRequest,account=uid;
    team.clear();filterMode=mode;
    if(mode==='mine'){renderDay();return;}
    filterMode='loading';renderDay();
    try{
      const results=await Promise.all(managers().map(async ([home,b])=>{
        const data=await readAgenda(home,mode);
        return [home,{...data,title:b.title,account}];
      }));
      if(stamp!==filterRequest||account!==uid)return;
      team=new Map(results);filterMode=mode;
    }catch{
      if(stamp!==filterRequest||account!==uid)return;
      filterMode='failed';
    }
    renderDay();
  }
  function agendaView(){
    if(!uid||!online()||!managers().length)return null;
    return {mode:filterMode,choose:chooseAgenda,items:assignedToday(team)};
  }
  function assignedToday(source=summaries){
    if(!uid||!online())return [];
    const items=[];
    for(const [home,b] of source){
      if(b.account!==uid||sharedEditor&&home!==sharedEditor)continue;
      const today=homeDay(b.zone),end=new Date(today+'T00:00:00Z');
      end.setUTCDate(end.getUTCDate()+7);
      const limit=end.toISOString().slice(0,10);
      for(const i of b.items){
        if(!i.due||i.due>limit)continue;
        const late=i.dueAt?Date.now()>i.dueAt*1000:i.due<today;
        items.push({title:i.title,place:[b.title,i.location,i.assignee].filter(Boolean).join(' · '),date:i.due,clock:i.clock,late,today,
          kind:i.kind,blocked:i.status==='Waiting'&&i.due>today,key:home+'/'+i.id,seriesKey:i.series?home+'/'+i.series:null,
          show:()=>open(home,source===summaries?'mine':'work','','',i.id)});
      }
    }
    return items.sort(compareAgenda);
  }
  function renderDay(){refreshReminders();}
  async function fetchDay(homes){
    const stamp=++daySerial,account=uid;
    const entries=await Promise.all(homes.filter(h=>!sharedEditor||h.home===sharedEditor).map(async h=>{
      try{
        const data=await readAgenda(h.home,'mine');
        return [h.home,{...data,title:h.title,account}];
      }catch{return null;}
    }));
    if(stamp!==daySerial||uid!==account)return;
    summaries=new Map(entries.filter(Boolean));get('shared-retry').hidden=entries.every(Boolean);
    if(!managers().length)chooseAgenda('mine');
    else if(['household','unassigned'].includes(filterMode))chooseAgenda(filterMode);
    else renderDay();
  }
  window.addEventListener('offline',()=>{if(demoMode)return;daySerial++;summaries.clear();chooseAgenda('mine');});
  window.addEventListener('online',()=>{validateView();checkInvitations();});
  setInterval(()=>{if(!document.hidden&&summaries.size)renderDay();},60000);
  get('shared-retry').onclick=checkInvitations;
  let lookup=0;
  async function checkInvitations(){
    if(!uid||!online()||!verified())return;
    const token=generation,request=++lookup;
    try{
      const {data}=await householdService()({action:'list'});
      if(request===lookup&&token===generation){showCount(data.offers);await fetchDay(data.homes);}
    }catch{
      if(request!==lookup||token!==generation)return;
      daySerial++;summaries.clear();chooseAgenda('mine');
      get('shared-retry').hidden=!online();
    }
  }
  window.addEventListener('homer-account-ready',checkInvitations);
  if(uid)queueMicrotask(()=>{checkInvitations();replay();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkInvitations();});
  function directory(destination='household'){
    scope=null;
    const chores=destination==='chores';
    if(demoMode)return open(uid,chores?'chores':'work');
    const user=uid?window.firebase?.auth?.().currentUser:null;
    const box=view(chores?'Chores':'Household');
    if(!user){
      if(!online()){box.append(p('Reconnect to open your household.'),btn('Try again',()=>directory(destination)));return;}
      box.append(p('Sign in to set up a household, join an invitation or manage shared chores.'),
        btn('Sign in or create an account',()=>{
          sheet.close();get('account').click();get('email').focus();
        },true));
      return;
    }
    if(!user.emailVerified){
      box.append(p('Verify '+user.email+' to invite people or accept an invitation.'),
        btn('Send verification email',()=>run(()=>user.sendEmailVerification(),()=>notice.textContent='Check your inbox, then return here.'),true),
        btn('I verified my email',()=>run(async()=>{await user.reload();await user.getIdToken(true);},()=>{
          if(user.emailVerified)directory(destination);else notice.textContent='Verification is still pending.';
        })));
      return;
    }
    const refresh=btn('Refresh',()=>directory(destination));
    call('list',{},({homes,offers})=>{
      showCount(offers);
      const selected=sharedEditor&&homes.find(h=>h.home===sharedEditor);
      if(chores&&(selected||homes.length===1))return open((selected||homes[0]).home,'chores');
      if(chores)box.append(p(homes.length?'Choose a household to see its chores.':'Set up a household to schedule chores for yourself or share them with others.'));
      if(offers.length)box.prepend(label('Invitations'));
      for(const offer of offers){
        const args={home:offer.home,id:offer.id};
        const el=card(offer.title,offer.inviter+' invited you as '+role(offer.role)+' · Expires '+when(offer.expires));
        el.append(row(btn('Accept',()=>call('accept',args,()=>{showCount(offers.filter(o=>o.id!==offer.id));open(offer.home,chores?'chores':'work');}),true),
          btn('Decline',()=>call('decline',args,directory))));
        box.insertBefore(el,notice);
      }
      if(homes.length)box.append(label('Your households'));
      for(const h of homes)box.append(btn(h.title+' · '+role(h.role),()=>open(h.home,chores?'chores':'work')));
      if(sharedEditor)box.append(btn('Return to my home',()=>switchHome('')));
      else if(!homes.some(h=>h.role==='owner')){
        if(!state.home){
          box.append(p('Create your home first, or accept an invitation to join someone else’s household.'));
          if(!waitingForAccountHome())box.append(btn('Create home',()=>{
            sheet.close();navigateTo('overview');beginHomeSetup();
          },true));
          else box.append(btn('Retry home sync',syncNow));
        }
        else{
          box.append(label('Set up your household'),p('Choose a name. You can use chores on your own and invite people later.'));
          const title=input(box,'Household name','text',state.property.slice(0,64)||'My home',64);
          box.append(btn('Set up household',()=>{
            if(session.pending||remote){notice.textContent='Finish syncing your home first.';syncNow();return;}
            call('start',{title:title.value},result=>open(result.home,chores?'chores':'people'));
          },true));
        }
      }
      box.append(refresh);
    });
  }
  function open(home,tab='work',room='',message='',itemId=''){
    scope=null;
    const box=view('Household');
    box.append(btn('All households',directory));
    call('board',{home},b=>{
      scope={home,role:b.role};
      daySerial++;
      get('shared-retry').hidden=true;
      summaries.set(home,{title:b.title,role:b.role,account:uid,zone:b.zone,items:b.items.filter(i=>!i.paused&&i.assigned===uid&&i.status!=='Resolved')});
      chooseAgenda('mine');
      if(tab==='projects'&&b.role!=='member'){
        if(itemId)return projects.show(b,itemId);
        return projects.list(b,room);
      }
      if(itemId){
        const current=b.items.find(i=>i.id===itemId);
        if(current)return detail(b,current,tab);
        message='This assignment is no longer available.';
      }
      if(tab==='people')people(b);
      else if(tab==='chores')schedules(b,message);
      else if(tab==='report')compose(b,room);
      else board(b,tab,message);
    });
  }
  function board(b,tab,message){
    const box=view(b.title),manager=b.role!=='member';
    notice.textContent=message;
    box.append(row(...(demoMode?[]:[btn('Households',directory)]),btn('People',()=>people(b)),btn('Refresh',()=>open(b.home,tab))));
    if(b.role!=='member'&&!b.personal&&sharedEditor!==b.home)box.append(btn('Open shared home records',()=>switchHome(b.home)));
    if(sharedEditor)box.append(btn('Return to my home',()=>switchHome('')));
    if(b.transfer?.target===uid)box.append(btn('Review ownership offer',()=>people(b),true));
    const visible=b.items.filter(i=>!i.paused||i.status==='Resolved');
    const mine=visible.filter(i=>i.assigned===uid&&i.status!=='Resolved');
    const today=homeDay(b.zone);
    const overdue=i=>i.dueAt?i.dueAt*1000<Date.now():i.due&&i.due<today;
    if(manager){
      box.append(row(btn('Recurring chores',()=>schedules(b)),btn('Projects',()=>projects.list(b))));
      const unassigned=visible.filter(i=>i.series&&!i.assigned&&i.status!=='Resolved').length;
      if(unassigned)box.append(btn(unassigned+' unassigned chore turns',()=>board(b,'unassigned')));
    }
    box.append(row(btn('Weekly calendar',()=>week(b.home)),btn('Shopping list',()=>shopping(b))));
    if(!manager)box.append(p('You can see your reports, assignments and swap invitations.'));
    const lateCount=mine.filter(overdue).length;
    const dueCount=mine.filter(i=>i.due===today&&!overdue(i)).length;
    box.append(label('My day'),p(lateCount+' overdue · '+dueCount+' due today'));
    box.append(row(btn('Report a problem',()=>compose(b),true),...(manager?[btn('Add task',()=>compose(b,'',true))]:[])));
    const filter=select(box,'Show',[['work',manager?'All open work':'My open reports and assignments'],['mine','Assigned to me'],['turns','Open chores'],['tasks','Tasks'],...(manager?[['unassigned','Unassigned']]:[]),['closed','Resolved']],tab);
    filter.onchange=()=>board(b,filter.value);
    const items=(tab==='mine'?mine:visible.filter(i=>(tab!=='tasks'||i.asTask||i.kind==='Task')&&(tab!=='turns'||i.series)&&(tab!=='unassigned'||!i.assigned)&&(i.status==='Resolved')===(tab==='closed'))).slice();
    if(tab!=='closed')items.sort((a,d)=>d.priority.localeCompare(a.priority)||
      Number(!!overdue(d))-Number(!!overdue(a))||
      Number(a.status==='Waiting'&&a.due>today)-Number(d.status==='Waiting'&&d.due>today)||
      (a.due||'z').localeCompare(d.due||'z')||(a.clock||'').localeCompare(d.clock||''));
    if(items.length>10&&tab==='work'){
      const next=new Set(),later=[];
      for(const i of items){
        if(i.series&&i.due>today&&next.has(i.series))later.push(i);
        if(i.series)next.add(i.series);
      }
      if(later.length){
        box.append(btn('Show all chore turns · '+later.length+' more',()=>board(b,'turns')));
        const hidden=new Set(later);items.splice(0,items.length,...items.filter(i=>!hidden.has(i)));
      }
    }
    if(!items.length)box.append(p(tab==='closed'?'No resolved items yet.':'Nothing open in this view.'));
    const list=recordList('Work','Due');
    if(items.length)box.append(list);
    for(const i of items){
      const item=btn('',()=>detail(b,i,tab));
      item.className='hh-item';
      const late=overdue(i)&&i.status!=='Resolved';
      const description=[i.priority==='Urgent'?'Urgent':'',i.asTask?'Task · '+i.kind:i.kind,i.location,i.status,b.people[i.assigned]?.name||'Unassigned',i.swap===uid?'Swap requested':''].filter(Boolean).join(' · ');
      const date=displayDate(i.due)||'No date';
      list.append(recordRow(item,i.title,description,late?'Overdue':date,late?[date,i.clock].filter(Boolean).join(' · '):i.clock,late));
      if(i.priority==='Urgent')item.querySelector('small').classList.add('hh-urgent');
    }
  }
  function shopping(b){
    const box=view('Shopping list'),home=b.home;
    box.append(row(btn('Back to work',()=>board(b,'work')),btn('Refresh list',()=>shopping(b))));
    if((sharedEditor?home===sharedEditor:b.personal)&&b.role!=='member')box.append(btn('Manage supplies',showSupplies));
    call('shopping',{home},({items,revision})=>{
      if(!items.length)box.append(p('No shared supplies are below minimum.'));
      const shoppingRows=recordList('Supply','To buy');box.append(shoppingRows);
      for(const item of items){
        const el=make('div',null,'record-actions');
        el.append(recordRow(make('div'),item.name,'',item.needed/1000+' '+item.unit));
        const mutate=(action,extra={})=>call(action,{home,revision,id:item.id,...extra},()=>{
          if((sharedEditor?home===sharedEditor:b.personal))syncNow();
          shopping(b);
        });
        if(!item.claimed)el.append(btn('Claim item',()=>mutate('claim'),true));
        else el.append(p('Claimed by '+(b.people[item.claimed]?.name||'a household member')));
        if(item.claimed===uid||b.role!=='member'){
          if(item.claimed)el.append(btn('Release claim',()=>mutate('release')));
          const amount=stockField(el,'Quantity received',item.needed);
          el.append(btn('Receive',()=>{
            try{mutate('receive',{quantity:stockUnits(amount.value)});}
            catch(e){notice.textContent=e.message;amount.focus();}
          }));
        }
        shoppingRows.append(el);
      }
    });
  }
  function householdBackup(b){
    const box=view('Household backup'),home=b.home;
    box.append(btn('Back to people',()=>people(b)),label(b.title),
      p('Includes home records, supplies, work history, private notes, schedules, projects and images. Access, invitations and device subscriptions stay separate.'),
      p('Protect this file. It contains private information and is signed, not encrypted. Restore requires this household, the same ownership period and a connection.'));
    const save=(file,name)=>{
      const a=make('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));
      a.download='Homer-'+name+'-'+dateToday()+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    };
    const ready=()=>{
      if((sharedEditor===home||b.personal)&&(session.pending||remote)){
        notice.textContent='Sync or resolve pending edits before continuing.';syncNow();return false;
      }
      return true;
    };
    box.append(btn('Download household backup',()=>{
      if(ready())call('backup',{home},file=>save(file,'household'));
    },true),label('Restore this household'));
    const picker=field(box,'Choose a backup',make('input'));
    picker.type='file';picker.accept='.json,application/json';
    box.append(btn('Review backup',()=>{
      if(!ready())return;
      const f=picker.files[0];
      if(!f||f.size>6500000){notice.textContent='Choose a Homer backup up to 6.5 MB.';return;}
      run(async()=>{
        let file;
        try{file=JSON.parse(await f.text());}catch{throw Error('Choose an intact household backup.');}
        const {data}=await householdService()({action:'reviewRestore',home,file});
        return {file,data};
      },({file,data})=>{
        const review=view('Review restore');
        review.append(card(data.title,[data.rooms+' rooms',data.work+' work items',data.projects+' projects',data.images+' images'].join(' · ')),
          p('Restoring replaces shared records and removes changes made since this copy. Current people and roles stay. Pending transfers, shopping claims, swaps and queued chore completions are cleared or invalidated.'),
          p('Download the current household first. Keep this copy until you have checked the restored records.'));
        const restore=btn('Replace household records',()=>{
          if(ready()&&confirm('Replace records, projects, work and images for '+b.title+'?')){
            call('restore',{home,file,token:data.token},()=>{
              if(b.personal||sharedEditor===home)syncNow();
              checkInvitations();open(home,'work','','Household restored.');
            });
          }
        });
        restore.disabled=true;
        review.append(btn('Download current copy',()=>{save(data.previous,'before-restore');restore.disabled=false;},true),
          restore,btn('Cancel',()=>householdBackup(b)));
      });
    }));
  }
  function people(b){
    const box=view('People & access'),home=b.home,owner=b.role==='owner';
    const refresh=()=>open(home,'people');
    box.append(btn('Back to '+b.title,()=>open(home)));
    if(b.transfer){
      const {id,target,expires}=b.transfer;
      box.append(card('Ownership offer · '+b.people[target].name,'Expires '+when(expires)),
        p('Accepting keeps both personal records separate, gives the new owner full control and leaves the previous owner as an editor. Pending invitations expire.'));
      if(target===uid)box.append(btn('Accept ownership',()=>{
        if(confirm('Take ownership of '+b.title+'?'))call('acceptTransfer',{home,id},refresh);
      },true));
      box.append(btn(owner?'Cancel ownership offer':'Decline ownership',()=>call('cancelTransfer',{home,id},refresh)));
    }
    if(demoMode){
      box.append(label('Meet the Rivera family'),p('You’re exploring as Alex. The adults handle shopping and maintenance. Everyone helps with chores.'));
      for(const [id,person] of options(b.people)){
        const tasks=new Set(b.items.filter(i=>!i.paused&&i.assigned===id&&i.status!=='Resolved').map(i=>i.title));
        const nextService=personalAgenda(state,dateToday()).sort(compareAgenda).find(i=>i.assigned===id);
        if(nextService)tasks.add(nextService.title);
        const orders=(state.supplies||[]).filter(s=>s.claimed===id).map(s=>'Buy '+s.name);
        box.append(card(person.name+(id===uid?' (you)':'')+' · '+(person.child?'Child':'Adult'),[...tasks,...orders].join(' · ')||'No open assignments'));
      }
      box.append(row(btn('Chores',()=>schedules(b)),btn('Shopping list',()=>shopping(b))));
      return;
    }
    if(owner){
      box.append(btn('Household backup',()=>householdBackup(b)));
      box.append(p('Members can report issues and complete assigned work. Editors can view and change all home records, including private details.'));
      const address=input(box,'Invite by email','email','',254);
      const access=select(box,'Access',roles);
      box.append(btn('Create invitation',()=>call('invite',{home,email:address.value,role:access.value},refresh),true),
        p('Tell them to sign in with this address and open Household. Invitations appear in Homer for 72 hours. No email is sent.'));
      for(const i of b.invites){
        const el=card(i.email,role(i.role)+' · Expires '+when(i.expires));
        el.append(btn('Cancel invitation',()=>call('cancel',{home,email:i.email},refresh)));
        box.append(el);
      }
    }
    const away=b.people[uid]?.away;
    box.append(btn(away?'End away mode':'Mark me away',()=>call('away',{home,away:!away},refresh)),
      p('Away mode skips you when scheduling new turns. Swap or reassign existing turns separately.'),label('Household members'));
    for(const [target,person] of options(b.people)){
      const el=card(person.name+(target===uid?' (you)':''),role(person.role)+(person.away?' · Away':''));
      if(owner&&target!==uid){
        if(person.role==='editor'&&!b.transfer)el.append(btn('Offer ownership',()=>{
          if(session.pending||remote){notice.textContent='Sync the current home before offering ownership.';return;}
          if(confirm('Offer ownership to '+person.name+' for 72 hours? If accepted, your current home stays as a separate copy. You remain an editor of the shared household.'))call('offerTransfer',{home,target},refresh);
        }));
        const next=person.role==='member'?'editor':'member';
        el.append(row(btn('Make '+role(next),()=>{
          if(confirm('Change '+person.name+' to '+role(next)+'?'+(next==='editor'?' This grants full access to all home records.':'')))call('role',{home,target,role:next},refresh);
        }),btn('Remove',()=>{if(confirm('Remove access and unassign open work?'))call('remove',{home,target},refresh);})));
      }
      box.append(el);
    }
    if(!owner)box.append(btn('Leave household',()=>{
      if(sharedEditor===home&&session.pending){notice.textContent='Sync your changes first.';return;}
      if(confirm('Leave '+b.title+' and unassign your work?'))call('leave',{home},()=>sharedEditor===home?switchHome(''):directory());
    }));
  }
  function assign(box,b,i={}){
    const person=select(box,'Assign to',[['','Unassigned'],...options(b.people).filter(([,v])=>!demoMode||i.series||!v.child).map(([id,v])=>[id,v.name+(id===uid?' (you)':'')])],i.assigned);
    const due=input(box,'Due or review date','date',i.due||'');
    const clock=i.kind==='Appointment'?input(box,'Appointment time','time',i.clock||'09:00'):null;
    if(clock)box.append(p('Home time · '+b.zone));
    return ()=>({assigned:person.value,due:due.value,...(clock?{clock:clock.value}:{})});
  }
  // Normalize in memory before upload. A stale decode cannot replace a newer selection.
  function photoPicker(box,caption){
    if(demoMode)return ()=>({});
    const file=field(box,caption,make('input'));
    file.type='file';file.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';
    const preview=make('img',null,'hh-preview'),message=p('');
    preview.alt='Selected image preview';message.setAttribute('role','status');
    const clear=btn('Remove selection',()=>{
      file.value='';file.onchange();file.focus();
    });
    preview.hidden=clear.hidden=true;
    box.append(preview,message,clear);
    let result=null,revision=0;
    file.onchange=async()=>{
      const current=++revision,source=file.files[0];
      result=null;preview.removeAttribute('src');preview.hidden=true;
      clear.hidden=!source;message.textContent='';
      if(!source)return;
      message.textContent='Preparing photo…';
      try{
        const image=await scanPhoto(source);
        if(current!==revision||!file.isConnected)return;
        result={image,imageId:crypto.randomUUID()};
        preview.src=image;preview.hidden=false;
        message.textContent='Ready to upload when you save.';
      }catch{
        if(current===revision)message.textContent='Choose a readable image up to 25 MB or remove this selection.';
      }
    };
    return ()=>{
      if(file.files.length&&!result){file.focus();return null;}
      return result||{};
    };
  }
  function imagePanel(box,b,parent,order,refresh){
    if(demoMode)return;
    const receipt=!!order,images=(order||parent).images||[];
    const name=receipt?'receipt':'photo';
    const args={home:b.home,id:parent.id,version:parent.version,scope:receipt?'receipt':'request'};
    if(order)args.order=order.id;
    const panel=make('details',null,'hh-images');
    panel.append(make('summary',(receipt?'Receipts':'Photos')+' ('+images.length+')'));
    panel.append(p(receipt?'Only owners and editors can open these receipts.':'Visible to the reporter, assignee, owners and editors.'));
    box.append(panel);
    images.forEach((image,index)=>{
      const file={...args,imageId:image.id};
      const viewButton=btn('View '+name+' '+(index+1),()=>call('viewImage',file,({image:src})=>{
        const viewer=view(receipt?'Receipt':'Request photo');
        const back=()=>{refresh();};
        const frame=make('div',null,'hh-image-frame'),photo=make('img');
        photo.alt=(receipt?order.vendor:parent.title)+' · '+name+' '+(index+1);
        photo.src=src;
        frame.tabIndex=0;frame.append(photo);
        const zoom=btn('Zoom in',()=>{zoom.textContent=frame.classList.toggle('zoomed')?'Fit to width':'Zoom in';});
        viewer.append(row(btn('Back',back),zoom),frame,p(when(image.at)+' · '+(b.people[image.by]?.name||'Former member')));
        if(b.role!=='member'||image.by===uid)viewer.append(btn('Delete '+name,()=>{
          if(confirm('Permanently remove this '+name+'?'))call('removeImage',file,refresh);
        }));
      }));
      panel.append(viewButton);
    });
    if(images.length>=6){panel.append(p('Six images saved. Remove one before adding another.'));return;}
    const pick=photoPicker(panel,receipt?'Receipt image':'Request photo');
    panel.append(btn('Add '+name,()=>{
      const data=pick();
      if(!data?.image){notice.textContent='Choose a photo and wait for its preview.';sheet.scrollTop=0;return;}
      call('addImage',{...args,...data},refresh);
    }));
  }
  function compose(b,room='',task=false,project=null){
    const box=view(task?'New task':'Report a problem');
    const id=crypto.randomUUID();
    if(project)box.append(p('Assignees can see task details. Keep private project information out of this form.'));
    const title=input(box,task?'Task':'What needs attention?');
    const kind=task?null:select(box,'Type',[['Repair','Repair'],['Improvement','Improvement']]);
    const where=select(box,'Location',[['','Whole home'],...options(b.rooms)],room);
    const priority=select(box,'Priority',[['Normal','Normal'],['Urgent','Urgent']]);
    const note=input(box,'Details','textarea','',700);
    const pick=task?()=>({}):photoPicker(box,'Photo (optional)');
    if(!task)box.append(p('Photos are visible to the reporter, assignee, owners and editors.'));
    const assignment=b.role==='member'?()=>({}):assign(box,b);
    box.append(p('For urgent issues, contact someone directly. Homer does not send emergency alerts.'),
      row(btn(task?'Save task':'Send request',()=>{
        if(!title.value.trim()){title.focus();return;}
        const photo=pick();if(!photo)return;
        call('create',{home:b.home,id,title:title.value,kind:kind?.value||'Task',room:where.value,...photo,
          priority:priority.value,note:note.value,...assignment(),
          ...(project?{project:project.id,projectVersion:project.version}:{})},
          ()=>project?open(b.home,'projects','', '',project.id):open(b.home,'work','',task?'Task saved.':'Request received.'));
      },true),btn('Cancel',()=>project?projects.show(b,project.id):board(b,'work'))));
  }
  function privateNotes(b,i,tab){
    const box=view('Private notes');
    box.append(btn('Back to request',()=>detail(b,i,tab)),card(i.title,'Visible to owners and editors only.'));
    const note=input(box,'Private note','textarea','',700),noteId=crypto.randomUUID();
    const args={home:b.home,id:i.id};
    box.append(btn('Save private note',()=>{
      if(!note.value.trim()){note.focus();return;}
      call('addPrivateNote',{...args,noteId,note:note.value},()=>privateNotes(b,i,tab));
    },true));
    function load(after=''){
      call('privateNotes',{...args,after},({notes,more})=>{
        for(const n of notes)box.append(card(n.actor+' · '+when(n.at),n.text));
        if(more){
          const older=btn('Older notes',()=>{older.remove();load(notes.at(-1).sort);});
          box.append(older);
        }
      });
    }
    load();
  }
  function detail(b,i,tab){
    const box=view(i.title),manager=b.role!=='member',closed=i.status==='Resolved';
    box.append(tab==='chores'?btn('Back to chores',()=>schedules(b)):btn('Back to work',()=>board(b,tab)),card(i.location+' · '+i.kind,i.priority+' · '+i.status));
    const history=make('details');
    history.append(make('summary','Earlier updates ('+(i.history.length-1+(i.archived||0))+')'));
    for(const h of i.history.slice().reverse()){
      const el=card(h.status+' · '+h.actor,[when(h.at),h.assignee,displayDate(h.due)].filter(Boolean).join(' · '));
      if(h.note)el.append(p(h.note));
      if(h===i.history.at(-1))box.append(el);else history.append(el);
    }
    if(i.archived){
      let before;
      const older=btn('Load earlier updates',()=>call('history',{home:b.home,id:i.id,before:before||0},result=>{
        for(const h of result.events){
          const el=card(h.status+' · '+h.actor,[when(h.at),h.assignee,displayDate(h.due)].filter(Boolean).join(' · '));
          if(h.note)el.append(p(h.note));
          history.insertBefore(el,older);
        }
        before=result.before;
        if(!before)older.remove();
      }));
      history.append(older);
    }
    if(i.history.length>1||i.archived)box.append(history);
    const lessons=SkillWork.match(i.title);
    SkillWork.link(box,lessons,{manualOnly:b.role==='member'||!(sharedEditor?sharedEditor===b.home:b.personal),label:'task',go:()=>open(b.home,tab,'','',i.id)});
    const send=(action,data)=>call(action,{home:b.home,id:i.id,version:i.version,...data},()=>{
      open(b.home,tab==='chores'?'chores':'work','','Saved.');
      if(action==='complete')SkillWork.prompt(lessons,{source:'task',board:b,item:i.id,id:data.actionId});
    });
    if(i.kind==='Appointment')box.append(p([displayDate(i.due),i.clock,b.zone].filter(Boolean).join(' · ')));
    if(i.series)return choreDetail(box,b,i,send,manager);
    if(i.assigned===uid&&i.status==='Assigned'&&i.kind!=='Appointment'){
      box.append(btn('Start work',()=>online()?
        send('beginWork',{grant:b.grant,actionId:crypto.randomUUID()}):queueDone(b,i,'beginWork')));
    }
    if(['Repair','Improvement'].includes(i.kind))imagePanel(box,b,i,null,()=>open(b.home,tab,'','',i.id));
    if(manager&&!closed&&!i.asTask&&['Repair','Improvement'].includes(i.kind)){
      box.append(btn('Convert to task',()=>send('convertTask',{})));
    }
    if(manager){
      box.append(row(btn('Link to project',()=>projects.list(b,i.room,i)),
        btn('Private notes',()=>privateNotes(b,i,tab))));
      const original=i.duplicateOf&&b.items.find(x=>x.id===i.duplicateOf);
      if(original)box.append(btn('Original · '+original.title,()=>detail(b,original,tab)));
    }
    if(closed){
      if(manager||i.reporter===uid){
        const reason=input(box,'Why reopen?','textarea','',700);
        box.append(btn('Reopen request',()=>send('reopen',{note:reason.value})));
      }
      return;
    }
    if(manager){
      const assignment=assign(box,b,i);
      const status=select(box,'Progress',[['auto','New or assigned'],['In progress','In progress'],['Waiting','Waiting']],['Waiting','In progress'].includes(i.status)?i.status:'auto');
      const note=input(box,'Update or reason for waiting','textarea','',700);
      box.append(btn('Save update',()=>send('update',{...assignment(),note:note.value,...(status.value==='auto'?{}:{status:status.value})})));
    }
    if(manager&&['Repair','Improvement'].includes(i.kind)){
      const decision=make('details');
      decision.append(make('summary','Decline or mark as duplicate'));
      const reason=input(decision,'Explanation visible to reporter','textarea','',700);
      decision.append(btn('Decline request',()=>send('declineRequest',{note:reason.value})));
      const other=b.items.filter(x=>x.id!==i.id&&['Repair','Improvement'].includes(x.kind)&&x.status!=='Resolved');
      if(other.length){
        const target=select(decision,'Original request',other.map(x=>[x.id,x.location+' · '+x.title]));
        decision.append(btn('Close as duplicate',()=>send('duplicate',{target:target.value,note:reason.value})));
      }
      box.append(decision);
    }
    if(manager||i.assigned===uid){
      const note=input(box,i.kind==='Task'?'Completion note (optional)':'How was it resolved?','textarea','',700);
      box.append(btn('Mark complete',()=>{
        if(!online()&&i.kind==='Task'&&!note.value.trim())return queueDone(b,i);
        if(!online()){notice.textContent='Reconnect to save this note. Keep this form open.';sheet.scrollTop=0;return;}
        send('complete',{note:note.value,actionId:crypto.randomUUID(),grant:b.grant});
      },true));
    }
  }
  function homeDay(zone){
    if(!zone)return dateToday();
    const fields=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts();
    return ['year','month','day'].map(key=>fields.find(f=>f.type===key).value).join('-');
  }
  function schedules(b,message=''){
    const box=view('Chores · '+b.title),home=b.home;
    notice.textContent=message;
    const manager=b.role!=='member';
    const turns=b.items.filter(i=>i.series&&!i.paused&&i.status!=='Resolved')
      .sort((a,d)=>a.dueAt-d.dueAt);
    const mine=turns.filter(i=>i.assigned===uid||i.swap===uid);
    const addTurn=i=>{
      const button=btn('',()=>detail(b,i,'chores'));
      button.className='hh-item';
      button.append(make('strong',i.title),make('small',[i.swap===uid?'Swap requested':i.location,
        i.dueAt*1000<Date.now()?'Overdue':'',displayDate(i.due),i.clock].filter(Boolean).join(' · ')));
      box.append(button);
    };
    if(!manager){
      box.append(btn('Household work',()=>board(b,'work')),label('My chores'));
      mine.forEach(addTurn);
      if(!mine.length)box.append(p('No chores assigned to you. An owner or editor can set up a schedule.'));
      return;
    }
    box.append(row(btn('Back to work',()=>board(b,'work')),btn('New chore',()=>choreForm(b),true)));
    if(b.zone)box.append(p('Home time · '+b.zone));
    if(mine.length){
      box.append(label('My next chores'));mine.slice(0,3).forEach(addTurn);
    }
    if(turns.length)box.append(btn('All open chores · '+turns.length,()=>board(b,'turns')));
    if(b.series?.length)box.append(label('Schedules'));
    if(!b.series?.length)box.append(p('Set up a repeating job like taking out the bins or cleaning a shared room.'));
    for(const r of b.series||[]){
      const el=card(r.title,r.location+' · '+(r.state==='paused'?'Paused':'Every '+r.interval+' '+r.unit+(r.interval===1?'':'s'))+' · '+r.clock);
      el.append(p(r.order.map(id=>b.people[id]?.name||'Former member').join(' → ')));
      const change=action=>call(action,{home,id:r.id,version:r.version},()=>open(home,'chores'));
      el.append(row(btn('Edit schedule',()=>choreForm(b,r)),
        r.state==='active'?btn('Pause',()=>change('pause')):btn('Resume',()=>change('resume')),
        btn('End',()=>{if(confirm('Close all outstanding turns and stop this schedule?'))change('end');})));
      box.append(el);
    }
  }
  function choreForm(b,r={}){
    const box=view(r.id?'Edit chore':'New chore'),id=r.id||crypto.randomUUID();
    const back=()=>schedules(b);
    box.append(btn('Back to chores',back));
    const title=input(box,'Chore','text',r.title||'');
    title.placeholder='Take the bins out';
    const room=select(box,'Location',[['','Whole home'],...options(b.rooms)],r.room);
    box.classList.add('chore-form');
    const extra=make('details');
    extra.append(make('summary','Instructions (optional)'));
    const instructions=input(extra,'Instructions','textarea',r.instructions||'',700);
    extra.open=!!r.instructions;
    const zone=input(box,'Home time zone','text',b.zone||Intl.DateTimeFormat().resolvedOptions().timeZone,64);
    zone.readOnly=!!b.zone;
    zone.parentElement.hidden=!!b.zone;
    if(!b.zone)box.append(p('The first schedule sets the time zone for everyone in this home.'));
    const first=input(box,r.id?'Replace turns starting':'First due date','date',r.start||homeDay(zone.value));
    const clock=input(box,'Due time','time',r.clock||'19:00');
    function pair(a,b){
      const group=make('div',null,'hh-pair');
      a.parentElement.before(group);
      group.append(a.parentElement,b.parentElement);
    }
    pair(first,clock);
    const dueHint=make('small','');
    const hint=()=>{dueHint.textContent=first.value?'First turn · '+displayDate(first.value)+(b.zone?' · '+b.zone:''):'';};
    first.addEventListener('input',hint);hint();box.append(dueHint);
    const flex=select(box,'Repeat from',[['fixed','Calendar date'],['flex','Last completion']],r.flex?'flex':'fixed');
    const interval=input(box,'Every','number',r.interval||1);
    interval.min=1;interval.max=52;
    const unit=select(box,'Interval',[['day','Days'],['week','Weeks'],['month','Months']],r.unit||'week');
    pair(interval,unit);
    const weekdays=make('div',null,'hh-week');
    weekdays.setAttribute('role','group');weekdays.setAttribute('aria-label','Days of the week');
    const weekday=()=> (new Date(first.value+'T12:00').getDay()+6)%7;
    let days=new Set(r.days?.length?r.days:[weekday()]);
    function renderDays(){
      weekdays.replaceChildren();
      ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach((name,n)=>{
        const day=btn(name,()=>{if(days.has(n))days.delete(n);else days.add(n);day.setAttribute('aria-pressed',days.has(n));});
        day.setAttribute('aria-pressed',days.has(n));weekdays.append(day);
      });
    }
    renderDays();box.append(weekdays);
    first.onchange=()=>{days=new Set([weekday()]);renderDays();};
    const miss=select(box,'When missed',[['carry','Carry one open turn forward'],['skip','Close as missed next day']],r.miss);
    function timing(){
      weekdays.hidden=unit.value!=='week'||flex.value==='flex';
      miss.parentElement.hidden=flex.value==='flex';
    }
    unit.onchange=flex.onchange=timing;timing();
    const mode=select(box,'Assignment',[['fixed','Fixed person'],['rotate','Rotate in order'],['shuffle','Balanced random']],r.mode);
    const order=(r.order||[uid]).filter(u=>b.people[u]);
    const roster=make('div',null,'domain-fields');
    box.append(roster);
    function renderOrder(){
      roster.replaceChildren();
      if(mode.value==='fixed'){
        const person=select(roster,'Person',options(b.people).map(([u,v])=>[u,v.name]),order[0]);
        order.splice(0,order.length,person.value);
        person.onchange=()=>{order[0]=person.value;};
        return;
      }
      roster.append(p('Select names in turn order. Select again to remove. Away people are skipped.'));
      for(const [u,v] of options(b.people)){
        const pos=order.indexOf(u);
        const button=btn((pos<0?'Add · ':pos+1+'. ')+v.name+(v.away?' · Away':''),()=>{
          if(pos<0)order.push(u);else order.splice(pos,1);
          renderOrder();roster.querySelectorAll('button')[options(b.people).findIndex(([key])=>key===u)].focus();
        });
        button.setAttribute('aria-pressed',pos>=0);roster.append(button);
      }
    }
    mode.onchange=renderOrder;renderOrder();
    box.append(extra);
    const preview=make('div',null,'domain-fields');
    preview.setAttribute('aria-live','polite');
    const reset=()=>{preview.replaceChildren();actions.hidden=false;};
    box.addEventListener('input',reset);box.addEventListener('change',reset);roster.addEventListener('click',reset);weekdays.addEventListener('click',reset);
    const actions=row(btn('Preview next 3',()=>{
      if(!title.value.trim()){title.focus();return;}
      if(!first.value||!clock.value){notice.textContent='Choose a first date and time.';sheet.scrollTop=0;return;}
      const data={id,home:b.home,version:r.version||0,title:title.value,room:room.value,instructions:instructions.value,
        zone:zone.value,first:first.value,clock:clock.value,flex:flex.value==='flex',interval:Number(interval.value),
        unit:unit.value,days:[...days],miss:miss.value,mode:mode.value,order:[...order]};
      call('preview',data,({turns})=>{
        actions.hidden=true;
        preview.replaceChildren(label('Next three turns'));
        for(const t of turns)preview.append(card(displayDate(t.due)+' · '+t.clock,b.people[t.assigned]?.name||'Unassigned'));
        if(data.flex)preview.append(p('Dates assume each turn is completed on time.'));
        preview.append(btn('Save schedule',()=>{
          if(r.id&&!confirm('Replace future turns from this date and activate the schedule? Completed and individually changed turns stay.'))return;
          call('schedule',data,()=>open(b.home,'chores','','Schedule saved.'));
        },true));
        preview.append(btn('Edit schedule details',()=>{reset();title.focus();}));
        preview.scrollIntoView({block:'nearest'});
        preview.querySelector('button').focus({preventScroll:true});
      });
    },true),btn('Cancel',back));
    actions.classList.add('chore-actions');
    box.append(actions,preview);
  }
  function choreDetail(box,b,i,send,manager){
    box.append(p(displayDate(i.due)+' · '+i.clock+' · '+b.zone));
    if(i.instructions)box.append(p(i.instructions));
    if(i.status!=='Resolved'&&i.assigned)box.append(p('Assigned to '+(b.people[i.assigned]?.name||'Former member')));
    if(i.paused){box.append(p('This schedule is paused.'));return;}
    if(i.status==='Resolved'){
      if(!i.automatic&&(manager?b.series?.some(r=>r.id===i.series):i.completedBy===uid))
        box.append(btn('Undo completion',()=>send('undo',{})));
      return;
    }
    if(manager||i.assigned===uid)box.append(btn('Done',()=>online()?send('complete',{actionId:crypto.randomUUID(),grant:b.grant}):queueDone(b,i),true));
    if(i.swap){
      box.append(p('Swap requested with '+b.people[i.swap]?.name));
      if(i.swap===uid)box.append(btn('Accept swap',()=>send('acceptSwap',{}),true));
      box.append(btn(i.swap===uid?'Decline swap':'Cancel swap',()=>send('cancelSwap',{})));
    }else if(i.assigned===uid){
      const peers=options(b.people).filter(([u,v])=>u!==uid&&!v.away).map(([u,v])=>[u,v.name]);
      if(peers.length){
        const target=select(box,'Ask someone to take this turn',peers);
        box.append(btn('Request swap',()=>send('swap',{target:target.value})));
      }
    }
    if(manager){
      box.append(label('This turn only'));
      const change=assign(box,b,i);
      box.append(row(btn('Save this turn',()=>send('update',change())),btn('Skip turn',()=>send('skip',{}))));
      const rule=b.series.find(r=>r.id===i.series);
      if(rule)box.append(btn('Edit this and future turns',()=>choreForm(b,{...rule,start:i.due})));
    }
  }
  const projects=projectViews({view,call,btn,row,card,p,label,input,select,board,compose,detail,homeDay,photoPicker,imagePanel,
    error:message=>{notice.textContent=message;sheet.scrollTop=0;}});
  function openAlert(home,item){
    if(!uid||!verified())return directory();
    if(sheet.open||entryEditor){
      const alert=get('work-alert');
      alert.textContent='Open household notification';alert.hidden=false;
      alert.onclick=()=>{alert.hidden=true;open(home,'mine','','',item);};
      return;
    }
    open(home,'mine','','',item);
  }
  function checkAlert(){
    const match=location.hash.match(/^#work\/([a-zA-Z0-9_-]{1,128})\/([a-zA-Z0-9_-]{1,128})$/);
    if(!match||!authReady||!uid)return;
    history.replaceState(null,'','/#overview');
    openAlert(match[1],match[2]);
  }
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(!demoMode&&event.data?.action==='open-work')openAlert(event.data.home,event.data.item);
  });
  window.addEventListener('homer-account-ready',checkAlert);
  window.addEventListener('hashchange',checkAlert);
  if(uid)queueMicrotask(checkAlert);
  get('chores-link').onclick=()=>directory('chores');
  get('household').onclick=directory;
  get('household-shortcut').onclick=directory;
  get('return-home').onclick=()=>{view('Switch home');switchHome('');};
  // Drop the current view and ignore any late response after dismissal.
  sheet.addEventListener('close',()=>{if(!sheet.open){scope=null;serial++;if(page?.isConnected)page.remove();page=null;}});
  const week=weeklyCalendar({view,call,btn,row,label,p,input,select,open,homeDay,
    setScope:value=>{scope=value;}});
  return {openProject:(home,id)=>open(home,'projects','','',id),demoPeople:()=>open(uid,'people'),week,assignedToday,agendaView,openRoom:(room,tab='report')=>{
    if(!verified())return directory();
    view('Household').append(btn('All households',directory));
    call('list',{},data=>{
      const current=data.homes.find(h=>sharedEditor?h.home===sharedEditor:h.personal);
      if(current)open(current.home,tab,room);else directory();
    });
  }};
})();
window.homerAssignments=HomerHouse.assignedToday;
window.homerAgendaView=HomerHouse.agendaView;
