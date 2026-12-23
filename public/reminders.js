'use strict';
function shiftDay(day,offset){
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+offset);
  return d.toISOString().slice(0,10);
}
function personalAgenda(record,today){
  const items=safetyDates(record.safety).map(({date,row},index)=>({date,title:row[0],page:'safety',kind:'Safety',key:'safety-'+index}));
  for(const [index,row] of (record.rows.schedule||[]).entries()){
    const roomIndex=record.inventory?.links?.schedule?.[index]?.room;
    items.push({date:nextDate(row),title:row[0]||row[1]||'Maintenance',index,page:'schedule',
      room:record.home?.rooms[roomIndex]?.id,kind:'Maintenance',key:'row-'+index});
  }
  for(const {instance,schedule,rule} of calendarEntries(record)){
    const place=record.home?.rooms.find(r=>r.id===instance.roomId)?.name||instance.area;
    items.push({date:schedule.nextDue,title:rule.title,place,room:instance.roomId,id:instance.id,
      ...(globalThis.HomerDemo?{assigned:HomerDemo.owner(schedule)}:{}),
      page:'schedule',kind:'Maintenance',key:'service-'+schedule.id});
  }
  return items.filter(i=>domainDate(i.date)).map(i=>({...i,today,late:i.date<today,show:()=>{
    if(sheet.open)sheet.close();
    navigateTo(i.page);
    if(i.id)showInstanceDetails(i.id);
    else if(i.index!==undefined)startEntry('schedule',i.index,assignedRoom(state,'schedule',i.index),'general');
  }}));
}
function agendaGroup(i){return i.blocked?3:i.late?0:i.date===i.today?1:2;}
function compareAgenda(a,b){
  return agendaGroup(a)-agendaGroup(b)||a.date.localeCompare(b.date)||
    (a.clock||'').localeCompare(b.clock||'')||a.title.localeCompare(b.title);
}
function upcomingItems(record,today){
  const limit=shiftDay(today,7);
  return personalAgenda(record,today).filter(item=>item.date<=limit&&(!item.assigned||item.assigned===uid)).sort(compareAgenda);
}
function recordList(left,right){
  const list=make('div',null,'record-list'),head=make('div',null,'column-titles');
  head.append(make('span',left),make('span',right));list.append(head);
  list.setAttribute('role','group');list.setAttribute('aria-label',left+' and '+right);
  return list;
}
function recordRow(button,title,description,value,extra='',late=false){
  const info=make('div'),due=make('div',null,late?'late':'');
  info.append(make('strong',title),make('small',description));
  due.append(make('strong',value),make('small',extra));
  button.classList.add('agenda-item');button.append(info,due);
  return button;
}
function agendaButton(i){
  const timing=i.blocked?'Waiting':i.late?'Overdue':i.date===i.today?'Today':i.date===shiftDay(i.today,1)?'Tomorrow':'';
  return recordRow(homeButton('',i.show),i.title,[i.kind,i.place].filter(Boolean).join(' · '),
    timing||displayDate(i.date),[timing&&i.date!==i.today?displayDate(i.date):'',i.clock].filter(Boolean).join(' · '),i.late&&!i.blocked);
}
function renderToday(items){
  const team=window.homerAgendaView?.(),mode=team?.mode||'mine';
  if(mode!=='mine')items=team.items;
  if(globalThis.HomerDemo&&mode==='household'){
    const today=dateToday(),limit=shiftDay(today,7);
    const local=personalAgenda(state,today).filter(i=>i.date<=limit);
    for(const i of local)i.place=[i.place,HomerDemo.people[i.assigned||uid].name].filter(Boolean).join(' · ');
    items=items.concat(local).sort(compareAgenda);
  }
  const box=get('my-day'),current=items.filter(i=>!i.blocked&&(i.late||i.date===i.today));
  const visible=[],seen=new Set();
  for(const item of items){
    if(item.seriesKey&&seen.has(item.seriesKey))continue;
    if(item.seriesKey)seen.add(item.seriesKey);
    visible.push(item);
    if(visible.length===3)break;
  }
  const signature=JSON.stringify([generation,!!state.home,!!team,mode,items]);
  box.hidden=document.querySelector('main').dataset.destination!=='overview'||(!items.length&&!state.home&&!team);
  if(box.agendaSignature===signature&&box.agendaState===state)return;
  box.agendaSignature=signature;box.agendaState=state;
  const bar=make('div',null,'section-head'),late=current.filter(i=>i.late).length;
  const line=make('div');
  line.append(make('h3',mode==='mine'?'My day':mode==='unassigned'?'Unassigned':'Household'),make('small',late+' overdue · '+(current.length-late)+' due today'));
  const week=homeButton('View week',()=>HomerHouse.week());
  week.prepend(icon('calendar-days'));bar.append(line,week);
  box.replaceChildren(bar);
  if(team){
    const group=make('div',null,'agenda-scope');
    group.setAttribute('role','group');group.setAttribute('aria-label','Show work');
    for(const [key,title] of [['mine','Mine'],['household','Household'],['unassigned','Unassigned']]){
      const choice=homeButton(title,()=>team.choose(key));
      choice.setAttribute('aria-pressed',String(mode===key));group.append(choice);
    }
    box.append(group);
    if(mode==='loading'||mode==='failed'){
      line.lastChild.textContent=mode==='loading'?'Loading work…':'Unavailable · select a view to retry';
      return;
    }
  }
  const list=recordList('Task','Due');
  if(visible.length)box.append(list);
  for(const item of visible)list.append(agendaButton(item));
  if(!visible.length)box.append(make('p','Nothing due in the next seven days.'));
  if(items.length>visible.length)box.append(mode==='mine'?homeButton('All reminders ('+items.length+')',openReminders):
    homeButton('Show all ('+items.length+')',()=>{
      const toggle=box.lastChild;
      const extra=items.filter(item=>!visible.includes(item)).map(agendaButton);
      list.append(...extra);toggle.textContent='Show fewer';
      toggle.onclick=()=>{box.agendaSignature=null;refreshReminders();box.scrollIntoView({block:'start'});};
    }));
}
let reminderDay='',openedReminder=false;
async function updateOverdueBadge(count){
  try{
    if(count===0&&navigator.clearAppBadge)await navigator.clearAppBadge();
    else await navigator.setAppBadge?.(count);
  }catch{ /* Device policy can disable badges independently of reminders. */ }
}
function householdDue(){
  return window.homerAssignments?.()||[];
}
function refreshReminders(){
  const bell=get('reminders'),badge=bell.querySelector('span');
  const ready=!waitingForAccountHome()&&hasHomeRecord(state);
  const shared=householdDue();
  bell.hidden=!ready&&!shared.length;
  reminderDay=dateToday();
  const items=ready?upcomingItems(state,reminderDay):[];
  const combined=items.concat(shared).sort(compareAgenda);
  const count=combined.length;
  if(typeof displayDate==='function')renderToday(combined);
  if(!globalThis.HomerDemo && authReady && !sharedEditor)updateOverdueBadge(combined.filter(item=>item.late&&!item.blocked).length);
  badge.hidden=!count;badge.textContent=count>99?'99+':count;
  bell.setAttribute('aria-label','Due date reminders, '+count+' through the next seven days');
  const note=get('offline-note');
  note.hidden=navigator.onLine||!!globalThis.HomerDemo;
  note.textContent=sharedEditor?'Offline · Check the save status before closing this shared home.':uid?'Offline · Saved edits will sync when you reconnect.':'Offline · Records stay on this device.';
  if((ready||shared.length)&&!openedReminder&&location.hash==='#reminders'&&!sheet.open){
    openedReminder=true;queueMicrotask(openReminders);
  }
}
function openReminders(){
  const items=upcomingItems(state,dateToday()).concat(householdDue()).sort(compareAgenda);
  const box=make('div',null,'domain-sheet agenda');
  if(!items.length)box.append(make('p','Nothing overdue or due in the next seven days.'));
  ['Overdue','Today','Next 7 days','Waiting for review'].forEach((name,index)=>{
    const group=items.filter(i=>agendaGroup(i)===index);
    if(group.length){const list=recordList('Task','Due');list.append(...group.map(agendaButton));box.append(make('h3',name+' · '+group.length),list);}
  });
  box.append(homeButton('Weekly calendar',()=>HomerHouse.week()));
  if(!sharedEditor&&!globalThis.HomerDemo)box.append(homeButton('Notification settings',alertSettings));
  domainSheet('Reminders',box);
}
const pushPref='homer.alerts.device';
function alertPref(){
  try{return JSON.parse(localStorage.getItem(pushPref))||{};}catch{return {};}
}
const pushCall=data=>firebase.functions().httpsCallable('reminder_device')(data);
async function stopDeviceAlerts(){
  if(alertPref().owner!==uid||!uid)return;
  const reg=await navigator.serviceWorker?.getRegistration();
  const sub=await reg?.pushManager?.getSubscription();
  if(sub){
    if(navigator.onLine)await pushCall({action:'off',subscription:sub.toJSON()}).catch(()=>{});
    await sub.unsubscribe();
  }
  localStorage.removeItem(pushPref);
}
async function boundedPush(promise){
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('timeout')),25000);
  })]);}finally{clearTimeout(timer);}
}

async function testCloudAlert(button,msg){
  const account=generation;
  const reports=new Set();
  const receive=event=>{if(event.data?.action==='cloud-test')reports.add(event.data.test);};
  button.disabled=true;
  navigator.serviceWorker.addEventListener('message',receive);
  try{
    msg.textContent='Checking this device’s subscription…';
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=await reg?.pushManager?.getSubscription();
    if(account!==generation)return;
    const expired='This subscription is missing or expired. Choose Update notifications to reconnect.';
    if(!sub){msg.textContent=expired;return;}
    msg.textContent='Sending a cloud test to this device…';
    const {data}=await boundedPush(pushCall({action:'test',subscription:sub.toJSON()}));
    if(account!==generation)return;
    if(data.status!=='accepted'){
      msg.textContent=data.status==='expired'?expired:data.status==='limited'?'Wait a minute before testing again.':'The push service could not accept the test. Try again later.';
      return;
    }
    msg.textContent='Test accepted. Waiting for this device…';
    for(let attempt=0;attempt<20;attempt++){
      if(account!==generation||!msg.isConnected)return;
      const shown=await reg.getNotifications?.({tag:'homer-cloud-test'}).catch(()=>[]);
      if(reports.has(data.test)||shown?.some(n=>n.data?.test===data.test)){
        msg.textContent='Cloud test received on this device.';return;
      }
      await new Promise(resolve=>setTimeout(resolve,500));
    }
    msg.textContent='Test accepted but delivery is unconfirmed. Check device permissions, Focus and connectivity.';
  }catch{msg.textContent='Could not send a cloud test. Check your connection and try again.';}
  finally{button.disabled=false;navigator.serviceWorker.removeEventListener('message',receive);}
}
function alertSettings(){
  const box=make('div',null,'domain-sheet');
  const availability=make('p','Checking offline access…');
  box.append(make('h3','Offline access'),availability,make('small','Open Homer online once on each device. Saved records, edits, reminders and HTML exports work offline. Scanning, sign-in and cloud sync require a connection.'));
  const ready='serviceWorker' in navigator;
  availability.textContent='Offline files are not ready. Reload while connected.';
  if(ready)navigator.serviceWorker.ready.then(reg=>{
    if(reg.active)availability.textContent=navigator.onLine?'Ready for offline use':'Offline · Using saved files';
  });
  box.append(make('h3','Due date notifications'),make('p','On supported devices, the app icon counts overdue tasks only. The bell lists overdue items and the next seven days. Enable a daily notification for overdue and due items, plus an optional early reminder. Only counts appear on your lock screen.'));
  const pref=alertPref(),enabled=uid&&pref.owner===uid;
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const supported=ready&&'PushManager' in window&&'Notification' in window;
  const msg=make('p');msg.setAttribute('role','status');
  if(!uid)msg.textContent='Sign in to receive notifications while Homer is closed.';
  else if(!supported)msg.textContent='Push is unavailable here. On iPhone or iPad, add Homer to the Home Screen and open it there.';
  else if(Notification.permission==='denied')msg.textContent='Allow notifications in your browser or device settings.';
  else if(!navigator.onLine)msg.textContent='Reconnect to change notifications.';
  else{
    const select=field(box,'Early reminder',make('select'));
    for(const days of [0,1,3,7])select.add(new Option(days?days+' day'+(days===1?'':'s')+' before':'No early reminder',days));
    select.value=enabled?pref.lead:1;
    const hours=(label,value)=>{
      const el=field(box,label,make('select'));
      for(let h=0;h<24;h++)el.add(new Option(String(h).padStart(2,'0')+':00',h));
      el.value=value;return el;
    };
    const hour=hours('Daily summary hour',enabled?pref.hour??9:9);
    const start=hours('Quiet hours start',enabled?pref.quietStart??21:21);
    const end=hours('Quiet hours end',enabled?pref.quietEnd??8:8);
    const shared=field(box,'Include household assignments and request updates',make('input'));
    shared.type='checkbox';shared.disabled=!firebase.auth().currentUser?.emailVerified;
    shared.checked=!shared.disabled&&enabled&&!!pref.shared;
    if(shared.disabled)box.append(make('small','Verify your email in Household to include shared work.'));
    const apply=homeButton(enabled?'Update notifications':'Enable notifications',async()=>{
      const token=generation;
      apply.disabled=true;
      try{
        if(await Notification.requestPermission()!=='granted'){msg.textContent='Notifications are off. You can still use the bell.';return;}
        refreshReminders();
        msg.textContent='Connecting this device…';
        const reg=await navigator.serviceWorker.getRegistration();
        if(!reg?.active)throw Error();
        const {data}=await boundedPush(pushCall({action:'key'}));
        if(token!==generation)return;
        const sub=await boundedPush(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:data.key}));
        if(token!==generation)return;
        const settings={lead:+select.value,zone,hour:+hour.value,quietStart:+start.value,quietEnd:+end.value,shared:shared.checked};
        await boundedPush(pushCall({action:'on',subscription:sub.toJSON(),...settings}));
        if(token!==generation)return;
        localStorage.setItem(pushPref,JSON.stringify({owner:uid,...settings}));
        alertSettings();
      }catch(e){msg.textContent=e.message==='timeout'?'Connecting timed out. Check your network and retry.':'Could not enable notifications. Check your connection and notification permissions, then try again.';}
      finally{apply.disabled=false;}
    },true);
    box.append(make('small',zone.replaceAll('_',' ')+' · A summary falling in quiet hours moves to their end. Use matching hours to disable quiet time.'),apply);
    msg.textContent=enabled?'Notifications on · '+pref.zone.replaceAll('_',' '):'Off on this device';
  }
  if(enabled&&supported&&Notification.permission==='granted'&&navigator.onLine){
    const test=homeButton('Test cloud delivery',()=>testCloudAlert(test,msg));
    box.append(test,make('small','Sends one immediate test to this device, even during quiet hours.'));
  }
  if(enabled&&supported&&Notification.permission==='granted')box.append(homeButton('Test local display',async()=>{
    try{
      const reg=await navigator.serviceWorker.getRegistration();
      await reg.showNotification('Homer · Test reminder',{body:'Notifications are visible on this device.',icon:'/icon-192.png'});
      msg.textContent='Test sent from this device. Scheduled alerts use cloud delivery.';
    }catch{msg.textContent='Check notification permissions on this device.';}
  }));
  if(enabled)box.append(homeButton('Turn off notifications',async()=>{
    try{await stopDeviceAlerts();alertSettings();}catch{msg.textContent='Could not unsubscribe. Reconnect and try again.';}
  }));
  msg.className='alert-status';box.append(msg);
  domainSheet('Notifications & offline access',box);
}
get('reminders').onclick=openReminders;
get('alert-settings').onclick=alertSettings;
function checkDay(){
  if(reminderDay!==dateToday()){
    if(!entryEditor&&!sheet.open)renderEntries();
    if(!get('dashboard').hidden)renderDashboard();
  }
  refreshReminders();
}
window.addEventListener('online',checkDay);
window.addEventListener('offline',checkDay);
window.addEventListener('focus',checkDay);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay();});
setInterval(()=>{if(!document.hidden&&reminderDay!==dateToday())checkDay();},60000);

navigator.serviceWorker?.addEventListener('message',event=>{
  if(globalThis.HomerDemo)return;
  if(event.data!=='open-reminders')return;
  if(sheet.open||entryEditor||waitingForAccountHome()||document.querySelector('#tour')){
    const button=get('work-alert');
    button.textContent='Open reminder summary';
    button.hidden=false;
    button.onclick=()=>{button.hidden=true;openReminders();};
  }else openReminders();
});
