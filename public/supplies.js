'use strict';

// Keep quantities in thousandths. A single revision contains the completion, log and stock.
function validSupplies(list){
  const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
  const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
  const text=v=>typeof v==='string'&&v.length<=150;
  return Array.isArray(list)&&list.length<=500&&list.every(s=>s&&id(s.id)&&text(s.name)&&s.name.trim()&&
    text(s.unit)&&s.unit.trim()&&text(s.storage)&&text(s.claimed)&&typeof s.shared==='boolean'&&
    (!Object.hasOwn(s,'once')||amount(s.once))&&amount(s.stock)&&amount(s.min)&&(!s.schedule?s.schedule==='':id(s.schedule))&&
    (!s.undo||id(s.undo.log)&&amount(s.undo.used)&&['lastCompleted','firstDue'].every(k=>s.undo[k]===''||domainDate(s.undo[k]))))&&
    new Set(list.map(s=>s.id)).size===list.length;
}
function stockUnits(value){
  const raw=String(value).trim();
  if(!/^\d{1,10}(\.\d{1,3})?$/.test(raw)||Number(raw)>1e9)throw Error('Use a positive quantity or zero, with up to three decimal places.');
  return Math.round(Number(raw)*1000);
}
function supplyNeeded(s){return Math.max(s.min-s.stock,s.once||0)}
function receiveUnits(s,amount){
  const pending=Math.max(0,(s.once||0)-amount);
  applyStock(s,s.stock+amount);
  if(s.once)s.once=pending;
  if(!supplyNeeded(s))s.claimed='';
}
function applyStock(s,stock){
  if(!Number.isSafeInteger(stock)||stock<0||stock>1e12)throw Error('Check the quantity available for '+s.name+'.');
  s.stock=stock;if(!supplyNeeded(s))s.claimed='';
}
function useSupplies(record,instanceId,scheduleId,date,notes,usage){
  const instance=domainInstance(record,instanceId),schedule=instance.schedules.find(i=>i.id===scheduleId);
  const changes=usage.map(({id,value})=>{
    const s=record.supplies.find(i=>i.id===id&&i.schedule===scheduleId);
    const used=stockUnits(value);
    if(!s||s.stock<used)throw Error('Not enough stock. Adjust the amount used or recount first.');
    return {s,used};
  });
  const previous={lastCompleted:schedule.lastCompleted,firstDue:schedule.firstDue};
  completeInstanceTask(record,instanceId,scheduleId,date,notes);
  const log=instance.logs.at(-1).id;
  for(const {s,used} of changes){
    applyStock(s,s.stock-used);
    s.undo={log,used,...previous};
  }
}
function undoStockUse(record,log){
  const linked=(record.supplies||[]).filter(s=>s.undo?.log===log);
  const task=calendarEntries(record).find(t=>t.schedule.id===linked[0]?.schedule);
  if(!task||task.instance.logs.filter(l=>l.ruleId===task.rule.id).at(-1)?.id!==log||
    linked.some(s=>s.stock+s.undo.used>1e12))throw Error('A newer change prevents this undo.');
  const {schedule,instance,rule}=task;
  const previous=linked[0].undo;
  schedule.lastCompleted=previous.lastCompleted;schedule.firstDue=previous.firstDue;
  schedule.nextDue=ruleDue(rule,schedule);
  instance.logs=instance.logs.filter(l=>l.id!==log);
  for(const s of linked){applyStock(s,s.stock+s.undo.used);delete s.undo;}
}
function stockField(box,label,value){
  const el=domainInput(box,label,String(value/1000),'number',true);
  el.min=0;el.step='0.001';el.max='1000000000';return el;
}
function showSupplies(){
  const box=make('div',null,'domain-sheet household');
  const list=state.supplies||[],low=list.filter(supplyNeeded);
  box.append(homeButton('Add supply',()=>editSupply(),true),make('h3','Shopping list · '+low.length));
  if(!low.length)box.append(make('p','Nothing below minimum.'));
  const need=recordList('Supply','To buy');if(low.length)box.append(need);
  for(const s of low){
    const el=make('div',null,'record-actions');
    el.append(recordRow(make('div'),s.name+(s.once?' · One-time':'') ,s.shared?'Shared · '+(s.claimed?'Claimed':'Available to claim'):'Private',supplyNeeded(s)/1000+' '+s.unit),
      homeButton('Receive stock',()=>receiveSupply(s)));
    if(s.once)el.append(homeButton('Cancel one-time purchase',()=>{
      if(!state.supplies.includes(s)||!confirm('Remove the one-time request for '+s.name+'? Restocking minimums stay unchanged.'))return;
      s.once=0;if(!supplyNeeded(s))s.claimed='';domainCommit();showSupplies();
    }));
    need.append(el);
  }
  box.append(make('h3','Supplies · '+list.length));
  if(!list.length)box.append(make('p','Track filters, batteries and other supplies. Link a maintenance task to confirm what you use.'));
  const stock=recordList('Supply','On hand');if(list.length)box.append(stock);
  for(const s of list){
    const el=make('div',null,'record-actions');
    el.append(recordRow(make('div'),s.name,s.storage,s.stock/1000+' '+s.unit,'Minimum '+s.min/1000),homeButton('Edit or recount',()=>editSupply(s)));
    if(s.schedule){
      const task=calendarEntries(state).find(t=>t.schedule.id===s.schedule);
      if(task)el.append(homeButton(task.rule.title,()=>showInstanceDetails(task.instance.id)));
      else el.append(make('p','Task removed. Choose a new link.'));
    }
    if(s.undo)el.append(homeButton('Undo maintenance and usage',()=>{
      if(!confirm('Undo this maintenance entry and restore all supplies used for it?'))return;
      try{undoStockUse(state,s.undo.log);domainCommit();showSupplies();}catch(e){alert(e.message);}
    }));
    stock.append(el);
  }
  domainSheet('Supplies',box);
}
function receiveSupply(s){
  const snapshot=state;
  const form=domainForm(s.name,'Receive',()=>{
    if(state!==snapshot)throw Error('Records changed. Reopen supplies.');
    const n=stockUnits(q.value);if(!n)throw Error('Enter the quantity received.');
    receiveUnits(s,n);domainCommit();showSupplies();
  },showSupplies);
  const q=stockField(form.fields,'Received ('+s.unit+')',supplyNeeded(s));
  domainSheet('Receive stock',form.form);
}
function editSupply(existing=null){
  const snapshot=state;
  const s=existing||{id:domainId(),name:'',unit:'each',stock:0,min:1000,storage:'',schedule:'',claimed:'',shared:false};
  const form=domainForm('Inventory','Save supply',()=>{
    if(snapshot!==state)throw Error('Records changed. Reopen supplies.');
    const next={...s,name:name.value.trim(),unit:unit.value.trim(),stock:stockUnits(stock.value),min:stockUnits(min.value),
      storage:storage.value.trim(),schedule:task.value,shared:share.checked};
    if(s.once&&next.unit!==s.unit)throw Error('Receive or cancel the one-time purchase before changing units.');
    if(!supplyNeeded(next)||!next.shared||next.name!==s.name||next.unit!==s.unit)next.claimed='';
    if(s.undo&&(next.stock!==s.stock||next.schedule!==s.schedule||next.unit!==s.unit)){
      if(!confirm('Recounting, changing units or changing tasks ends undo for the linked completion. Continue?'))return;
      delete next.undo;
    }
    const list=(state.supplies||[]).filter(v=>v.id!==s.id).concat(next);
    if(!validSupplies(list))throw Error('Check the supply name, units and quantities.');
    if(s.undo&&!next.undo)for(const v of list)if(v.undo?.log===s.undo.log)delete v.undo;
    state.supplies=list;domainCommit();showSupplies();
  },showSupplies);
  const name=domainInput(form.fields,'Supply name',s.name,'text',true),unit=domainInput(form.fields,'Unit',s.unit,'text',true);
  const stock=stockField(form.fields,'On hand',s.stock),min=stockField(form.fields,'Minimum',s.min);
  const storage=domainInput(form.fields,'Storage location',s.storage);
  const task=field(form.fields,'Linked maintenance',make('select'));
  task.add(new Option('No linked maintenance',''));
  for(const t of calendarEntries(state))task.add(new Option(t.rule.title+' · '+instanceLabel(state,t.instance),t.schedule.id));
  task.value=s.schedule;
  const share=field(form.fields,'Share low stock on the household shopping list',make('input'));
  share.type='checkbox';share.checked=s.shared;
  form.fields.append(make('small','Only the name, unit and shortage are shared. Storage and maintenance records stay private.'));
  domainSheet(existing?'Edit supply':'New supply',form.form);
}
