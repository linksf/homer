'use strict';

// The account document is still the atomic sync unit. Domain entities have
// stable IDs; rows are a compatibility projection for the existing record views.
const domainFields = {
  paint: {width:8, shared:[2,3,4,5], anchor:6},
  equipment: {width:8, shared:[0,1,2], anchor:4},
  parts: {width:6, shared:[1,2,3,4]},
  utilities: {width:6, shared:[0]},
  finishes: {width:7, shared:[1,2,3,4,5]},
  exterior: {width:6, shared:[0,1,2], anchor:3},
  contacts: {width:6, shared:[0,1,3]},
  other: {width:5, shared:[0]},
};
const domainKey = key => Object.hasOwn(domainFields,key);
const domainId = () => crypto.randomUUID();
const copyDomain = value => JSON.parse(JSON.stringify(value));
const domainText = value => typeof value === 'string' ? value : '';
const domainDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0,10)===value;
};
function dateToday() {
  const now=new Date();
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
function addMonths(date,months) {
  if (!domainDate(date) || !Number.isInteger(months) || months<1 || months>1200) return '';
  const d=new Date(date+'T00:00:00Z');
  const day=d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+months+1); d.setUTCDate(0);
  if(d.getUTCFullYear()>9999)return '';
  d.setUTCDate(Math.min(day,d.getUTCDate()));
  return d.toISOString().slice(0,10);
}
function splitDomainFields(key,row) {
  const spec=domainFields[key];
  const shared=Array.from({length:spec.width},(_,i)=>spec.shared.includes(i)?domainText(row[i]):'');
  const own=Array.from({length:spec.width},(_,i)=>spec.shared.includes(i)?'':domainText(row[i]));
  return {shared,own};
}
function sameDomainFields(a,b) {return a.length===b.length && a.every((v,i)=>v===b[i]);}
function domainObject(record,id) {return record.domain?.objects.find(object=>object.id===id);}
function domainInstance(record,id) {return record.domain?.instances.find(instance=>instance.id===id);}
function domainInstances(record,key) {
  return (record.domain?.instances||[]).filter(instance=>domainObject(record,instance.objectId)?.key===key);
}
function domainEntry(record,key,index) {return domainInstances(record,key)[index];}
function roomIndexFromId(record,id) {
  const index=(record.home?.rooms||[]).findIndex(room=>room.id===id);
  return index<0?null:index;
}
function domainValues(record,instance) {
  const object=domainObject(record,instance.objectId);
  const row=instance.fields.map((value,i)=>domainFields[object.key].shared.includes(i)?object.fields[i]:value);
  if(object.key==='paint')row[0]=record.home?.rooms.find(room=>room.id===instance.roomId)?.name||instance.area||row[0];
  return row;
}
function domainLabel(object) {
  if(!object)return 'Unknown object';
  return object.fields.filter(Boolean).join(' · ')||'Unnamed '+object.key;
}
function instanceLabel(record,instance) {
  const object=domainObject(record,instance.objectId);
  const room=record.home?.rooms.find(r=>r.id===instance.roomId)?.name||instance.area||'Unassigned';
  const detail=object?.key==='paint'?instance.fields[1]:object?.key==='equipment'?instance.fields[3]:'';
  return [domainLabel(object),room,detail].filter(Boolean).join(' · ');
}
function ensureDomain(record) {
  if (!record.home && !Object.values(record.rows).some(rows=>rows.length) && !record.domain) return false;
  let migrated=false;
  for (const [i,room] of (record.home?.rooms||[]).entries()) {
    if (!room.id) {room.id='room-'+i; migrated=true;}
  }
  if (!record.domain) {
    const domain={version:2,objects:[],instances:[]};
    // Existing entries and paint references are read before the new domain is attached.
    // Keep identical shared definitions together, but never collapse individual records.
    for (const key of Object.keys(domainFields)) {
      for (const [index,row] of (record.rows[key]||[]).entries()) {
        const full=entryValues(record,key,index);
        const room=assignedRoom(record,key,index);
        const link=entryLink(record,key,index);
        const {shared,own}=splitDomainFields(key,full);
        let object=domain.objects.find(item=>item.key===key&&sameDomainFields(item.fields,shared));
        if(!object) {
          object={id:'object-'+key+'-'+index,key,fields:shared,rules:[]};
          domain.objects.push(object);
        }
        domain.instances.push({id:'instance-'+key+'-'+index,objectId:object.id,
          roomId:record.home?.rooms[room]?.id||null,area:link?.area||(!record.home?.rooms[room]&&key==='paint'?domainText(full[0]):''),
          fields:own,schedules:[],logs:[]});
      }
    }
    // Retain unused legacy paint definitions as reusable objects.
    for(const [index,paint] of (record.inventory?.paints||[]).entries()) {
      const {shared}=splitDomainFields('paint',['',paint.surface,paint.product,paint.color,paint.sheen,paint.formula,'','']);
      if(!domain.objects.some(item=>item.key==='paint'&&sameDomainFields(item.fields,shared))) {
        domain.objects.push({id:'legacy-paint-'+index,key:'paint',fields:shared,rules:[]});
      }
    }
    record.domain=domain; migrated=true;
    projectDomain(record);
  }
  return migrated;
}
function projectDomain(record) {
  if (!record.domain) return;
  const inventory=record.inventory??={paints:[],links:{}};
  // Old paint definitions were migrated above; normalized object definitions now own paint data.
  inventory.paints=[];
  for (const key of Object.keys(domainFields)) {
    const instances=domainInstances(record,key);
    if (!instances.length && !Object.hasOwn(record.rows,key)) continue;
    record.rows[key]=instances.map(instance=>domainValues(record,instance));
    inventory.links[key]=instances.map(instance=>({room:roomIndexFromId(record,instance.roomId),paint:null,area:instance.area}));
  }
}
function makeDomainObject(record,key,fields,rules=[]) {
  ensureDomain(record);
  record.domain??={version:2,objects:[],instances:[]};
  const object={id:domainId(),key,fields:[...fields],rules:copyDomain(rules)};
  record.domain.objects.push(object);
  return object;
}
function ruleDue(rule,schedule) {
  if(schedule.firstDue)return schedule.firstDue;
  if (rule.intervalMonths===0) return schedule.lastCompleted?'':schedule.anchorDate;
  return addMonths(schedule.lastCompleted||schedule.anchorDate,rule.intervalMonths);
}
function reconcileInstance(record,instance) {
  const object=domainObject(record,instance.objectId);
  const anchor=domainFields[object.key].anchor;
  const candidate=anchor===undefined?'':instance.fields[anchor];
  instance.schedules=object.rules.map(rule=>{
    const existing=instance.schedules.find(schedule=>schedule.ruleId===rule.id);
    const schedule=existing||{id:domainId(),ruleId:rule.id,anchorDate:rule.intervalMonths&&domainDate(candidate)?candidate:'',lastCompleted:'',firstDue:'',nextDue:''};
    schedule.nextDue=ruleDue(rule,schedule);
    return schedule;
  });
}
function saveDomainInstance(record,key,index,row,room,area,baseId=null) {
  ensureDomain(record);
  const {shared,own}=splitDomainFields(key,row);
  let instance=index===null?null:domainEntry(record,key,index);
  const base=domainObject(record,baseId||instance?.objectId);
  let object;
  if(base?.key===key) object=sameDomainFields(base.fields,shared)?base:makeDomainObject(record,key,shared,base.rules);
  else {
    const matches=(record.domain?.objects||[]).filter(item=>item.key===key&&sameDomainFields(item.fields,shared));
    object=matches.length===1?matches[0]:makeDomainObject(record,key,shared);
  }
  if(!instance) {
    instance={id:domainId(),objectId:object.id,roomId:null,area:'',fields:own,schedules:[],logs:[]};
    record.domain.instances.push(instance);
  }
  instance.objectId=object.id;
  instance.roomId=record.home?.rooms[room]?.id||null;
  instance.area=area||'';
  instance.fields=own;
  reconcileInstance(record,instance);
  if(!record.selected.includes(key))record.selected.push(key);
  if(object.rules.length&&!record.selected.includes('schedule'))record.selected.push('schedule');
  projectDomain(record);
  return instance;
}
function updateDomainObject(record,id,fields) {
  const object=domainObject(record,id);
  object.fields=[...fields];
  projectDomain(record);
}
function removeDomainInstance(record,id) {
  record.domain.instances=record.domain.instances.filter(instance=>instance.id!==id);
  projectDomain(record);
}
function saveDomainRule(record,objectId,rule) {
  const object=domainObject(record,objectId);
  const index=object.rules.findIndex(item=>item.id===rule.id);
  const saved={...rule,id:rule.id||domainId()};
  if(index<0)object.rules.push(saved);
  else {
    const changedInterval=object.rules[index].intervalMonths!==saved.intervalMonths;
    object.rules[index]=saved;
    if(changedInterval)for(const instance of record.domain.instances.filter(i=>i.objectId===objectId)) {
      const schedule=instance.schedules.find(s=>s.ruleId===saved.id);
      if(schedule&&(schedule.lastCompleted||schedule.anchorDate))schedule.firstDue='';
    }
  }
  for(const instance of record.domain.instances.filter(i=>i.objectId===objectId))reconcileInstance(record,instance);
  if(!record.selected.includes('schedule'))record.selected.push('schedule');
  return saved;
}
function removeDomainRule(record,objectId,ruleId) {
  const object=domainObject(record,objectId);
  object.rules=object.rules.filter(rule=>rule.id!==ruleId);
  for(const instance of record.domain.instances.filter(i=>i.objectId===objectId))reconcileInstance(record,instance);
}
function setScheduleAnchor(record,instanceId,scheduleId,date) {
  const instance=domainInstance(record,instanceId);
  const schedule=instance.schedules.find(s=>s.id===scheduleId);
  if(!domainDate(date))throw new Error('Choose a valid date.');
  schedule.anchorDate=date;
  schedule.firstDue='';
  const rule=domainObject(record,instance.objectId).rules.find(r=>r.id===schedule.ruleId);
  schedule.nextDue=ruleDue(rule,schedule);
}
function addInstanceLog(record,instanceId,date,description,ruleId=null) {
  const instance=domainInstance(record,instanceId);
  if(!domainDate(date)||!description.trim())throw new Error('Enter a date and description.');
  const log={id:domainId(),date,description:description.trim(),ruleId};
  instance.logs.push(log);
  return log;
}
function completeInstanceTask(record,instanceId,scheduleId,date,notes='') {
  const instance=domainInstance(record,instanceId);
  const schedule=instance.schedules.find(s=>s.id===scheduleId);
  const rule=domainObject(record,instance.objectId).rules.find(r=>r.id===schedule.ruleId);
  if(!domainDate(date)||date>dateToday())throw new Error('Enter a valid completion date, not in the future.');
  if(schedule.lastCompleted&&date<schedule.lastCompleted)throw new Error('Completion cannot precede the last completion.');
  if(rule.intervalMonths===0&&schedule.lastCompleted&&!schedule.firstDue)throw new Error('This one-time task is already complete.');
  addInstanceLog(record,instanceId,date,rule.title+(notes.trim()?' · '+notes.trim():''),rule.id);
  schedule.lastCompleted=date;
  schedule.firstDue='';
  schedule.nextDue=ruleDue(rule,schedule);
  return schedule;
}
function calendarEntries(record) {
  return (record.domain?.instances||[]).flatMap(instance=>{
    const object=domainObject(record,instance.objectId);
    return instance.schedules.map(schedule=>({instance,object,schedule,rule:object.rules.find(r=>r.id===schedule.ruleId)}));
  }).sort((a,b)=>(a.schedule.nextDue||'9999').localeCompare(b.schedule.nextDue||'9999'));
}
function validDomain(record) {
  if(!Object.hasOwn(record,'domain'))return true;
  const d=record.domain;
  if(!d||typeof d!=='object')return false;
  const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value);
  const text=value=>typeof value==='string';
  const date=value=>value===''||domainDate(value);
  const unique=items=>Array.isArray(items)&&items.every(item=>item&&id(item.id))&&new Set(items.map(item=>item.id)).size===items.length;
  const rooms=record.home?.rooms||[];
  if(d.version!==2||!unique(rooms)||!unique(d.objects)||!unique(d.instances))return false;
  const roomIds=new Set(rooms.map(room=>room.id));
  for(const object of d.objects) {
    if(!domainKey(object.key)||!Array.isArray(object.fields)||object.fields.length!==domainFields[object.key].width||
      !object.fields.every((v,i)=>text(v)&&(domainFields[object.key].shared.includes(i)||v===''))||!unique(object.rules))return false;
    if(object.rules.some(r=>!text(r.title)||!r.title.trim()||!Number.isInteger(r.intervalMonths)||r.intervalMonths<0||r.intervalMonths>1200||!text(r.source)||!text(r.notes)))return false;
  }
  for(const instance of d.instances) {
    const object=domainObject(record,instance.objectId);
    if(!object||!id(instance.objectId)||!(instance.roomId===null||roomIds.has(instance.roomId))||!text(instance.area)||
      !Array.isArray(instance.fields)||instance.fields.length!==domainFields[object.key].width||
      !instance.fields.every((v,i)=>text(v)&&(!domainFields[object.key].shared.includes(i)||v===''))||
      !unique(instance.schedules)||!unique(instance.logs)||instance.schedules.length!==object.rules.length||
      new Set(instance.schedules.map(s=>s.ruleId)).size!==instance.schedules.length)return false;
    for(const schedule of instance.schedules) {
      const rule=object.rules.find(r=>r.id===schedule.ruleId);
      if(!rule||!date(schedule.anchorDate)||!date(schedule.lastCompleted)||!date(schedule.firstDue)||!date(schedule.nextDue)||schedule.nextDue!==ruleDue(rule,schedule))return false;
    }
    if(instance.logs.some(log=>!domainDate(log.date)||!text(log.description)||!log.description.trim()||!(log.ruleId===null||id(log.ruleId))))return false;
  }
  return true;
}
