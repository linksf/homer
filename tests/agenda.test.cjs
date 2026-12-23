const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=name=>fs.readFileSync(__dirname+'/../public/'+name+'.js','utf8');
function env(){
 const ctx=vm.createContext({crypto:require('node:crypto').webcrypto,TextEncoder});
 vm.runInContext(['domain','inventory','supplies','week'].map(source).join('\n')+'\n'+source('reminders').split("let reminderDay")[0],ctx);
 return ctx;
}
test('calendar folds long UTF-8 lines and escapes text without event injection',()=>{
 const c=env();
 const raw=c.eventFile({title:'à'.repeat(60)+';A,B\r\nBEGIN:VEVENT',date:'2028-02-29'});
 assert(raw.includes('DTEND;VALUE=DATE:20280301'));
 assert(!raw.includes('\r\nBEGIN:VEVENT\r\nBEGIN:VEVENT'));
 assert.equal(raw.split('\r\n').filter(line=>line==='BEGIN:VEVENT').length,1);
 assert(raw.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
 assert.equal(c.startOfWeek('2027-01-03'),'2026-12-28');
});
test('agenda orders overdue, today, future, then waiting',()=>{
 const c=env(), row=(title,date,extra)=>({title,date,today:'2027-01-02',...extra});
 const list=[row('review','2027-01-03',{blocked:true}),row('next','2027-01-04'),row('late','2027-01-01',{late:true}),row('now','2027-01-02')];
 assert.deepEqual(list.sort(c.compareAgenda).map(i=>i.title),['late','now','next','review']);
});
test('completion, consumption and undo stay together and invalid stock is atomic',()=>{
 const c=env();
 const record={selected:[],rows:{},home:{rooms:[{name:'Kitchen',id:'k'}]}};
 const i=c.saveDomainInstance(record,'equipment',null,['Oven'],0,'');
 c.saveDomainRule(record,i.objectId,{title:'Change filter',intervalMonths:1,notes:'',source:''});
 const s=i.schedules[0];c.setScheduleAnchor(record,i.id,s.id,'2025-01-01');
 record.supplies=[{name:'Filter',id:'one',schedule:s.id,stock:2000,min:2000,unit:'each',shared:true,claimed:'',storage:'shelf'}];
 const complete=n=>c.useSupplies(record,i.id,s.id,'2025-02-01','',[{id:'one',value:n}]);
 assert.throws(()=>complete(3));assert.equal(i.logs.length,0);
 complete(1);assert.equal(record.supplies[0].stock,1000);assert.equal(i.logs.length,1);
 const id=i.logs[0].id;
 c.undoStockUse(record,id);
 assert.equal(s.nextDue,'2025-02-01');assert.equal(record.supplies[0].stock,2000);
 assert.throws(()=>c.undoStockUse(record,id));
 assert.equal(i.logs.length,0);assert(c.validSupplies(record.supplies));
});
