'use strict';

function domainSheet(title, content) {
  if(sheet.open) {
    get('sheetTitle').textContent=title;
    get('preferences').hidden=true;
    get('accountPanel').hidden=true;
    picker.replaceChildren(content);
    sheet.scrollTop=0;
    get('sheetTitle').tabIndex=-1;get('sheetTitle').focus();
  } else openSheet(title,[content]);
}
function domainCommit() {
  projectDomain(state);
  refreshSectionChoices();
  renderEntries();
  if(!get('dashboard').hidden)renderDashboard();
  changed(true);
}
function domainForm(title,saveLabel,onSave,onCancel) {
  const form=make('form',null,'domain-form');
  const heading=make('h3',title);
  form.append(heading);
  const fields=make('div',null,'domain-fields');
  const error=make('p',null,'domain-error');
  error.setAttribute('role','alert');
  const actions=make('div',null,'tools');
  const save=make('button',saveLabel,'primary');
  save.type='submit';
  actions.append(save,homeButton('Back',onCancel));
  form.append(fields,error,actions);
  form.onsubmit=event=>{
    event.preventDefault();
    try {onSave();}catch(e){error.textContent=e.message;}
  };
  return {form,fields};
}
function domainInput(parent,label,initial='',type='text',required=false) {
  const input=field(parent,label,make('input'));
  input.type=type;input.value=initial;input.required=required;
  return input;
}
function showObjectCatalogue(key) {
  ensureDomain(state);
  const container=make('div',null,'domain-sheet');
  container.append(make('p','Shared definitions for this home. Each instance has its own location and history.'));
  container.append(homeButton('New object',()=>showObjectEditor(key,null),true));
  for(const object of (state.domain?.objects||[]).filter(o=>o.key===key)) {
    const count=(state.domain.instances||[]).filter(i=>i.objectId===object.id).length;
    const button=homeButton(domainLabel(object),()=>showObjectDetails(object.id));
    button.append(make('span',count+' instance'+(count===1?'':'s'),'domain-count'),icon('chevron-right'));
    container.append(button);
  }
  domainSheet(sections[key][0]+' catalogue',container);
}
function showObjectEditor(key,objectId) {
  const object=domainObject(state,objectId);
  const spec=domainFields[key];
  const result=domainForm(object?'Edit shared object':'New object','Save object',()=>{
    const values=Array(spec.width).fill('');
    for(const [i,input] of controls)values[i]=input.read();
    if(!values.some(Boolean))throw new Error('Enter at least one shared attribute.');
    const count=object?state.domain.instances.filter(instance=>instance.objectId===object.id).length:0;
    if(count&&!confirm('Update shared information for all '+count+' linked instance'+(count===1?'':'s')+'?'))return;
    const saved=object||makeDomainObject(state,key,values);
    if(object)updateDomainObject(state,object.id,values);
    if(!state.selected.includes(key))state.selected.push(key);
    domainCommit();
    showObjectDetails(saved.id);
  },()=>object?showObjectDetails(object.id):showObjectCatalogue(key));
  const controls=spec.shared.map(i=>[i,optionsBySection[key]?.[i]
    ?choiceField(result.fields,sections[key][2][i],optionsBySection[key][i],object?.fields[i]||'')
    :textEntryField(result.fields,sections[key][2][i],object?.fields[i]||'')]);
  domainSheet(sections[key][0],result.form);
}
function showObjectDetails(objectId) {
  const object=domainObject(state,objectId);
  if(!object)return;
  const container=make('div',null,'domain-sheet');
  const instances=state.domain.instances.filter(i=>i.objectId===objectId);
  container.append(homeButton('Back to catalogue',()=>showObjectCatalogue(object.key)));
  container.append(make('h3',domainLabel(object)));
  const actions=make('div',null,'tools');
  actions.append(homeButton('Add instance',()=>{
    sheet.close();
    navigateTo(object.key);
    startEntry(object.key,null,null,'general',object.id);
  },true),homeButton('Edit shared details',()=>showObjectEditor(object.key,object.id)));
  container.append(actions,make('h3','Maintenance rules'));
  for(const rule of object.rules) {
    const ruleCard=make('article',null,'domain-item');
    ruleCard.append(make('strong',rule.title),make('p',rule.intervalMonths?('Every '+rule.intervalMonths+' month'+(rule.intervalMonths===1?'':'s')):'One-time task'));
    if(rule.source)ruleCard.append(make('p',rule.source));
    ruleCard.append(homeButton('Edit rule',()=>showRuleEditor(object.id,rule.id)));
    ruleCard.append(homeButton('Remove rule',()=>{
      if(!confirm('Remove this rule and its future schedules from all instances? Completed logs will be retained.'))return;
      removeDomainRule(state,object.id,rule.id);domainCommit();showObjectDetails(object.id);
    }));
    container.append(ruleCard);
  }
  if(!object.rules.length)container.append(make('p','No maintenance rules yet.'));
  container.append(homeButton('Add rule',()=>showRuleEditor(object.id,null),true));
  container.append(make('h3','Instances'));
  if(!instances.length)container.append(make('p','No instances assigned yet.'));
  for(const instance of instances)container.append(homeButton(instanceLabel(state,instance),()=>showInstanceDetails(instance.id)));
  domainSheet('Shared object',container);
}
function showRuleEditor(objectId,ruleId,returnInstance=null) {
  const object=domainObject(state,objectId),old=object.rules.find(rule=>rule.id===ruleId);
  const back=()=>returnInstance?showInstanceDetails(returnInstance):showObjectDetails(objectId);
  const result=domainForm(old?'Edit maintenance rule':'New maintenance rule','Save rule',()=>{
    const months=Number(interval.value);
    if(!title.value.trim()||interval.value===''||!Number.isInteger(months)||months<0||months>1200)throw new Error('Enter a task name and an interval between 0 and 1200 months.');
    const count=state.domain.instances.filter(i=>i.objectId===objectId).length;
    if(count>1&&!confirm((old?'Update schedules':'Create this maintenance schedule')+' for all '+count+' instances of this object?'))return;
    const saved=saveDomainRule(state,objectId,{id:ruleId,title:title.value.trim(),intervalMonths:months,source:source.value.trim(),notes:notes.value.trim()});
    Learning.bind(saved.id,lesson.value);
    domainCommit();back();
  },back);
  const title=domainInput(result.fields,'Task name',old?.title||'','text',true);
  const interval=domainInput(result.fields,'Repeat every (months) · 0 for one-time',String(old?.intervalMonths??6),'number',true);
  interval.min='0';interval.max='1200';interval.step='1';
  const source=domainInput(result.fields,'Manual / source',old?.source||'');
  const notes=domainInput(result.fields,'Instructions / part notes',old?.notes||'');
  const lesson=field(result.fields,'Learn how · My lesson link',make('select'));
  lesson.add(new Option('Match automatically',''));
  for(const [id,l] of Object.entries(HomerSkills.catalog))lesson.add(new Option(l.title,id));
  lesson.value=Learning.linked(ruleId);
  domainSheet('Maintenance rule',result.form);
}
function showInstanceChooser(key,room) {
  const container=make('div',null,'domain-sheet');
  const instances=(state.domain?.instances||[]).filter(i=>room===null||roomIndexFromId(state,i.roomId)===room);
  if(!instances.length)container.append(make('p','Add an appliance, finish or other item to this room before recording its maintenance.'));
  for(const i of instances)container.append(homeButton(instanceLabel(state,i),()=>key==='services'?showLogEditor(i.id):showInstanceDetails(i.id)));
  domainSheet(key==='services'?'Select item to log work':'Select item to schedule maintenance',container);
}
function showInstanceDetails(id) {
  const instance=domainInstance(state,id);
  if(!instance)return;
  const object=domainObject(state,instance.objectId);
  const container=make('div',null,'domain-sheet');
  container.append(make('h3',instanceLabel(state,instance)));
  const actions=make('div',null,'tools');
  actions.append(homeButton('Edit / move instance',()=>{
    sheet.close();
    navigateTo(object.key);
    const index=domainInstances(state,object.key).findIndex(i=>i.id===id);
    startEntry(object.key,index,roomIndexFromId(state,instance.roomId),'general');
  }),homeButton('View shared object',()=>showObjectDetails(object.id)));
  if(instance.roomId&&state.floorPlan){
    const floor=Object.values(state.floorPlan.floors).find(p=>Object.values(p.rooms).includes(instance.roomId));
    if(floor)actions.append(homeButton(floor.pins.some(pin=>pin.instanceId===id)?'Show on floor plan':'Place on floor plan',()=>{
      sheet.close();openFloorPlan(instance.roomId,id);
    }));
  }
  container.append(actions,make('h3','Maintenance'));
  for(const schedule of instance.schedules) {
    const rule=object.rules.find(r=>r.id===schedule.ruleId);
    container.append(scheduleCard({instance,object,schedule,rule}));
  }
  if(!instance.schedules.length)container.append(make('p','No maintenance tasks yet.'));
  container.append(homeButton('Add shared rule',()=>showRuleEditor(object.id,null,id),true),make('h3','History'));
  if(!instance.logs.length)container.append(make('p','No service or repair logs yet.'));
  for(const log of [...instance.logs].sort((a,b)=>b.date.localeCompare(a.date)))container.append(logCard({instance,log},false));
  container.append(homeButton('Add log',()=>showLogEditor(id),true));
  domainSheet('Instance',container);
}
function scheduleCard({instance,object,schedule,rule}) {
  const card=make('article',null,'entry-card domain-item');
  card.append(make('h3',rule.title),make('p',instanceLabel(state,instance)));
  const due=schedule.nextDue?'Next due · '+displayDate(schedule.nextDue):schedule.lastCompleted&&rule.intervalMonths===0?'Completed · '+displayDate(schedule.lastCompleted):'Set a starting date';
  card.append(make('p',due,'next'));
  if(schedule.lastCompleted)card.append(make('p','Last completed · '+displayDate(schedule.lastCompleted)));
  if(rule.source)card.append(make("p",rule.source));
  if(rule.notes)card.append(make('p',rule.notes));
  const actions=make('div',null,'tools');
  if(!(rule.intervalMonths===0&&schedule.lastCompleted&&!schedule.firstDue)) {
    actions.append(homeButton('Complete',()=>showCompletionEditor(instance.id,schedule.id),true));
    if(!schedule.lastCompleted)actions.append(homeButton(rule.intervalMonths?'Set starting date':'Set due date',()=>showAnchorEditor(instance.id,schedule.id)));
  }
  card.dataset.learningRef=schedule.id;
  card.append(actions);
  SkillWork.ruleActions(actions,rule,object,instance,schedule);
  actions.append(homeButton('Instance',()=>showInstanceDetails(instance.id)));
  return card;
}
function showAnchorEditor(instanceId,scheduleId) {
  const instance=domainInstance(state,instanceId),schedule=instance.schedules.find(s=>s.id===scheduleId);
  const rule=domainObject(state,instance.objectId).rules.find(r=>r.id===schedule.ruleId);
  const result=domainForm(rule.title,'Save date',()=>{
    setScheduleAnchor(state,instanceId,scheduleId,date.value);domainCommit();showInstanceDetails(instanceId);
  },()=>showInstanceDetails(instanceId));
  const date=domainInput(result.fields,rule.intervalMonths?'Starting date (first due is one interval later)':'Due date',schedule.anchorDate||dateToday(),'date',true);
  domainSheet('Schedule date',result.form);
}
function showCompletionEditor(instanceId,scheduleId) {
  const instance=domainInstance(state,instanceId),schedule=instance.schedules.find(s=>s.id===scheduleId);
  const rule=domainObject(state,instance.objectId).rules.find(r=>r.id===schedule.ruleId);
  const result=domainForm(rule.title,'Complete task',()=>{
    if(snapshot!==state||finished)throw Error('This record changed. Open the task again.');
    useSupplies(state,instanceId,scheduleId,date.value,notes.value,usage.map(([id,el])=>({id,value:el.value})));
    finished=true;
    if(!state.selected.includes('services'))state.selected.push('services');
    domainCommit();showInstanceDetails(instanceId);
    SkillWork.prompt(SkillWork.match(rule.title,domainLabel(domainObject(state,instance.objectId)),rule.id),{date:date.value,id:instance.logs.at(-1).id});
  },()=>showInstanceDetails(instanceId));
  const date=domainInput(result.fields,'Completed on',dateToday(),'date',true);
  date.max=dateToday();
  const notes=domainInput(result.fields,'Notes (optional)');
  const snapshot=state;
  let finished=false;
  const usage=(state.supplies||[]).filter(s=>s.schedule===scheduleId).map(s=>{
    const el=stockField(result.fields,s.name+' used ('+s.unit+') · '+s.stock/1000+' available',0);
    el.max=s.stock/1000;
    return [s.id,el];
  });
  if(usage.length)result.fields.append(make('small','Confirm quantities used. Leave zero to keep stock unchanged.'));
  domainSheet('Complete maintenance',result.form);
}
function showLogEditor(instanceId) {
  const result=domainForm('Record work performed','Save log',()=>{
    addInstanceLog(state,instanceId,date.value,description.value);
    if(!state.selected.includes('services'))state.selected.push('services');
    domainCommit();showInstanceDetails(instanceId);
  },()=>showInstanceDetails(instanceId));
  const date=domainInput(result.fields,'Date',dateToday(),'date',true);
  const description=field(result.fields,'Work performed / repair notes',make('textarea'));
  description.required=true;description.rows=3;
  domainSheet('New log',result.form);
}
function logCard({instance,log},includeInstance=true) {
  const card=make('article',null,'entry-card domain-item');
  card.append(make('strong',displayDate(log.date)),make('p',log.description));
  if(includeInstance)card.append(make('p',instanceLabel(state,instance)),homeButton('Instance',()=>showInstanceDetails(instance.id)));
  return card;
}
function linkLegacyEntry(key,index) {
  const row=entryValues(state,key,index),container=make('div',null,'domain-sheet');
  container.append(make('p',key==='schedule'?'Convert this legacy task to a shared object rule. All instances of the selected object will receive the rule. The original details will be preserved in the selected instance’s history.':'Attach this existing service record to a specific instance.'));
  const select=field(container,'Instance',make('select'));
  const instances=state.domain.instances;
  select.add(new Option('Choose an instance',''));
  for(const instance of instances)select.add(new Option(instanceLabel(state,instance),instance.id));
  const button=homeButton('Link record',()=>{
    const instance=domainInstance(state,select.value);
    if(!instance)return;
    const error=container.querySelector('.domain-error');
    try {
      const details=sections[key][2].map((label,i)=>row[i]?label+': '+displayField(label,row[i]):'').filter(Boolean).join('\n');
      if(key==='services') {
        if(!domainDate(row[0]))throw new Error('Set a valid service date on the legacy record before linking.');
        addInstanceLog(state,instance.id,row[0],details||'Service record');
      } else {
        const months=/^\d+$/.test(row[4]||'')?Number(row[4]):0;
        if(months>1200 || (!months&&!domainDate(row[5])) || (!domainDate(row[3])&&!domainDate(row[5])))throw new Error('Set a valid interval and starting date, or an exact due date, before linking.');
        if(!confirm('Create this rule on the shared object? Other instances will also receive a schedule.'))return;
        const rule=saveDomainRule(state,instance.objectId,{id:null,title:row[0]||'Maintenance',intervalMonths:months,source:row[2]||'',notes:row[6]||''});
        const schedule=instance.schedules.find(s=>s.ruleId===rule.id);
        if(domainDate(row[3]))schedule.lastCompleted=row[3];
        if(domainDate(row[5]))schedule.firstDue=row[5];
        if(!months&&domainDate(row[5]))schedule.anchorDate=row[5];
        schedule.nextDue=ruleDue(rule,schedule);
        addInstanceLog(state,instance.id,domainDate(row[3])?row[3]:dateToday(),'Imported legacy schedule — '+details,rule.id);
      }
      state.rows[key].splice(index,1);state.inventory?.links[key]?.splice(index,1);
      domainCommit();showInstanceDetails(instance.id);
    }catch(e){error.textContent=e.message;}
  },true);
  button.disabled=true;select.onchange=()=>button.disabled=!select.value;
  container.append(make('p',null,'domain-error'),button);
  domainSheet('Link legacy record',container);
}
