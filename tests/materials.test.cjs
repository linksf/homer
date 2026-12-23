const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const c=vm.createContext({});
for(const name of ['materials','supplies'])vm.runInContext(require('node:fs').readFileSync(require.resolve('../public/'+name+'.js'),'utf8'),c);
test('Paint coverage, whole units, metric inputs and invalid values',()=>{
 const calc=(...args)=>c.estimateMaterials('paint',...args);
 const r=calc(56,8,68,2,10,350);
 assert.equal(r.net,380);assert.equal(r.total,836);assert.equal(r.packs,3);
 assert.equal(calc(20,2.5,5,2,0,9).packs,10);
 for(const params of [[56,8,68,2,10,0],[56,8,68,2,10,NaN],[56,8,448,2,10,350],[56,8,68,1.2,10,350],[0,8,0,1,0,350]])assert.throws(()=>calc(...params));
 assert.equal(c.estimateMaterials('caulk',60,1,0,1,0,30).packs,2);
});
test('One-time additions overlap pending minimums and optionally keep reserves',()=>{
 const s={min:2000,stock:1000,claimed:'alex'};
 assert.equal(c.shoppingGap(s,3000,false).add,1000);
 assert.equal(c.shoppingGap(s,3000,true).add,3000);
 s.once=2000;
 assert.equal(c.shoppingGap(s,3000,false).add,0);
 c.receiveUnits(s,1000);assert.equal(s.claimed,'alex');assert.equal(c.supplyNeeded(s),1000);
 c.receiveUnits(s,1000);assert.equal(s.claimed,'');assert.equal(c.supplyNeeded(s),0);assert.equal(s.min,2000);
});
test('Room dimensions require explicit units, IDs and valid openings',()=>{
 const m={room:'a',walls:[1,2,1,2],height:3,unit:'m',shape:'',openings:[{width:1,height:2,ref:'door'}]};
 const valid=change=>c.validMeasures({home:{rooms:[{id:'a'}]},measures:{version:1,rooms:[{...m,...change}]}});
 assert(valid({}));for(const v of [{unit:'yd'},{walls:[]},{height:Infinity},{room:'b'},{openings:[...m.openings,...m.openings]}])assert(!valid(v));
});
