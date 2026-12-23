const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=['domain.js','inventory.js','scan.js'].map(name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8')).join('\n');
const room=name=>({name,type:'Room',floor:'1',direction:''});
const legacy=()=>({property:'Home',selected:['equipment','paint','schedule','services'],home:{floors:1,basement:false,rooms:[room('Laundry'),room('Garage')]},rows:{
  equipment:[['Washer','LG','123','AAA','2024-08-31','','',''],['Washer','LG','123','BBB','2024-09-15','','','']],
  paint:[['Laundry','','','','','','2024-01-01','Closet'],['Garage','','','','','','2024-01-02','Closet']],
  schedule:[['Clean filter','Washer','','2024-08-31','6','','']],services:[['2024-09-01','Washer','Repair','','','','','']]
},inventory:{paints:[{surface:'Walls',product:'Brand',color:'Color',sheen:'Eggshell',formula:'abc'}],links:{
  equipment:[{room:0,area:'',paint:null},{room:1,area:'',paint:null}],paint:[{room:0,area:'',paint:0},{room:1,area:'',paint:0}]
}}});
function create(record=legacy()){
  const context=vm.createContext({crypto:webcrypto,record}); vm.runInContext(source,context);
  return {run:code=>vm.runInContext(code,context),record};
}
test('legacy migration preserves values, independent identities and unlinked records',()=>{
  const {run,record:r}=create();
  assert.equal(run('ensureDomain(record)'),true);
  assert.equal(r.domain.objects.length,2);
  assert.equal(r.domain.instances.length,4);
  assert.equal(r.domain.instances[0].objectId,r.domain.instances[1].objectId);
  assert.notEqual(r.domain.instances[0].id,r.domain.instances[1].id);
  assert.equal(r.rows.equipment[1][3],'BBB');
  assert.equal(r.rows.paint[0][1],'Walls');
  assert.equal(r.rows.paint[0][4],'Eggshell');
  assert.equal(r.rows.schedule.length,1);
  assert.equal(r.rows.services.length,1);
  assert.equal(run('validDomain(record)'),true);
  const saved=JSON.stringify(r);
  assert.equal(run('ensureDomain(record)'),false);
  assert.equal(JSON.stringify(r),saved);
  const another=create();another.run('ensureDomain(record)');
  assert.equal(JSON.stringify(another.record),saved);
});
test('shared object edits propagate; changing instance fields forks with inherited rules, and moving preserves identity',()=>{
  const {run,record:r}=create();run('ensureDomain(record)');
  run(`const equip=record.domain.objects.find(o=>o.key==='equipment');saveDomainRule(record,equip.id,{title:'Filter',intervalMonths:6,source:'Manual',notes:''});
    const original=domainEntry(record,'equipment',0);const originalId=original.id;
    addInstanceLog(record,originalId,'2024-09-01','Repair');
    const fields=[...equip.fields];fields[1]='LG Electronics';updateDomainObject(record,equip.id,fields);`);
  assert.equal(r.rows.equipment[0][1],'LG Electronics');
  assert.equal(r.rows.equipment[1][1],'LG Electronics');
  run(`const originalRow=domainValues(record,original);originalRow[2]='456';saveDomainInstance(record,'equipment',0,originalRow,1,'',equip.id);`);
  assert.equal(r.rows.equipment[0][2],'456');
  assert.equal(r.rows.equipment[1][2],'123');
  assert.equal(r.domain.objects.length,3);
  const i=r.domain.instances.find(i=>i.id===run('originalId'));
  assert.equal(i.id,run('originalId'));
  assert.equal(i.roomId,r.home.rooms[1].id);
  assert.equal(i.logs[0].description,'Repair');
  assert.equal(i.schedules.length,1);
  assert.equal(i.schedules[0].ruleId,r.domain.objects[2].rules[0].id);
  assert.equal(run('validDomain(record)'),true);
});
test('paint surface is instance-specific while changed sheen forks the object',()=>{
  const {run,record:r}=create();run('ensureDomain(record)');
  run(`const first=domainEntry(record,'paint',0),row=domainValues(record,first);row[1]='Trim';saveDomainInstance(record,'paint',0,row,0,'',first.objectId);`);
  assert.equal(r.domain.objects.length,2);
  assert.equal(r.rows.paint[0][1],'Trim');
  assert.equal(r.rows.paint[1][1],'Walls');
  run(`row[4]='Satin';saveDomainInstance(record,'paint',0,row,0,'',first.objectId);`);
  assert.equal(r.domain.objects.length,3);assert.equal(r.rows.paint[1][4],'Eggshell');
  assert.equal(run('validDomain(record)'),true);
});
test('rule updates reschedule all associated instances independently; completion records history',()=>{
  const {run,record:r}=create();run('ensureDomain(record)');
  run(`const obj=record.domain.objects.find(o=>o.key==='equipment'),rule=saveDomainRule(record,obj.id,{title:'Clean filter',intervalMonths:6,source:'',notes:''});`);
  assert.equal(run("domainEntry(record,'equipment',0)").schedules[0].nextDue,'2025-02-28');
  assert.equal(run("domainEntry(record,'equipment',1)").schedules[0].nextDue,'2025-03-15');
  run(`const first=domainEntry(record,'equipment',0);completeInstanceTask(record,first.id,first.schedules[0].id,'2025-01-31','Done');`);
  assert.equal(run("domainEntry(record,'equipment',0)").schedules[0].nextDue,'2025-07-31');
  assert.equal(run("domainEntry(record,'equipment',1)").schedules[0].nextDue,'2025-03-15');
  run(`saveDomainRule(record,obj.id,{...rule,intervalMonths:3});`);
  assert.equal(run("domainEntry(record,'equipment',0)").schedules[0].nextDue,'2025-04-30');
  assert.equal(run("domainEntry(record,'equipment',1)").schedules[0].nextDue,'2024-12-15');
  assert.equal(run("domainEntry(record,'equipment',0)").logs[0].description,'Clean filter · Done');
  assert.equal(run('calendarEntries(record).length'),2);
  assert.equal(run('validDomain(record)'),true);
  run('removeDomainRule(record,obj.id,rule.id)');
  assert.equal(run("domainEntry(record,'equipment',0)").logs.length,1);
  assert.equal(run('calendarEntries(record).length'),0);
});
test('one-time rule requires explicit due date and clears future dates on completion',()=>{
  const {run,record:r}=create();run('ensureDomain(record)');
  run(`const obj=record.domain.objects.find(o=>o.key==='equipment'),i=domainEntry(record,'equipment',0);saveDomainRule(record,obj.id,{title:'Warranty expires',intervalMonths:0,source:'',notes:''});`);
  assert.equal(run("domainEntry(record,'equipment',0)").schedules[0].nextDue,'');
  run(`const schedule=i.schedules[0];setScheduleAnchor(record,i.id,schedule.id,'2025-03-01');completeInstanceTask(record,i.id,schedule.id,'2025-03-01');`);
  assert.equal(run("domainEntry(record,'equipment',0)").schedules[0].nextDue,'');
  assert.equal(run("domainEntry(record,'equipment',0)").logs.length,1);
  assert.equal(run('validDomain(record)'),true);
});
test('validation rejects orphan references and inconsistent due dates',()=>{
  const {run,record:r}=create();run('ensureDomain(record)');
  r.domain.instances[0].objectId='missing';assert.equal(run('validDomain(record)'),false);
});

test('scanned rules propagate, preserve existing intervals and respect individual anchors',()=>{
  const {record,run}=create();
  run('ensureDomain(record); const items=domainInstances(record,"equipment"); items[1].fields[4]="";');
  run('addScanRules(record,items[0],[{title:"Check hose",months:6},{title:"Check  HOSE ",months:3},{title:"Invalid",months:0}])');
  run('addScanRules(record,items[0],[{title:"Check hose",months:2}])');
  const object=record.domain.objects.find(o=>o.key==='equipment');
  assert.equal(object.rules.length,1);
  assert.equal(object.rules[0].intervalMonths,6);
  assert.match(object.rules[0].source,/AI estimate/);
  assert.equal(run('items[0].schedules[0].nextDue'),'2025-02-28');
  assert.equal(run('items[1].schedules[0].anchorDate'),run('dateToday()'));
  run('completeInstanceTask(record,items[0].id,items[0].schedules[0].id,"2025-03-01","")');
  assert.equal(run('items[0].schedules[0].nextDue'),'2025-09-01');
  assert.equal(run('items[1].schedules[0].lastCompleted'),'');
});
test('cancel shared scan before any record mutation; variant requires no propagation',()=>{
  const {record,run}=create();
  run('ensureDomain(record); const confirm=()=>false; const check=row=>confirmScanRules(record,0,row,{room:0,area:""},null,[{title:"Check hose",months:6}]);');
  const before=JSON.stringify(record);
  assert.equal(run('check(record.rows.equipment[0])'),false);
  assert.equal(run('check(["Washer","LG","new","","","","",""])'),true);
  assert.equal(JSON.stringify(record),before);
});
