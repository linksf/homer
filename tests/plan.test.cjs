const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../public/plan-model.js','utf8'),context);
const {validFloorPlan,encodeFloor,decodeCells,reconcilePlan}=context;
function example(){
 const home={floors:1,basement:false,rooms:[{id:'room-1',floor:'1'},{id:'room-2',floor:'1'}]};
 const domain={instances:[{id:'washer',roomId:'room-1'}]};
 const floor={rooms:{1:'room-1'},cuts:{},openings:[['h',0,0,'Door']],stairs:[],
  pins:[{room:1,id:'a',instanceId:'washer',x:.4,y:.5},{room:1,id:'b',x:.5,y:1,title:'Water',notes:''}],
  runs:[[-1,0,4,1],[-1,1,4,1]]};
 return {home,domain,floorPlan:{version:1,floors:{0:floor}}};
}
test('geometry round trips without UI state or duplicate inventory',()=>{
 const r=example(),floor=r.floorPlan.floors[0];
 assert(validFloorPlan(r));
 const result=encodeFloor({...floor,cells:decodeCells(floor),domain:r.domain,names:{1:'Kitchen'}});
 assert.deepEqual(JSON.parse(JSON.stringify(result)),floor);
});
test('item moves and room moves preserve custom pins and geometry',()=>{
 const r=example(),floor=r.floorPlan.floors[0];
 r.domain.instances[0].roomId='room-2';
 assert(!validFloorPlan(r));reconcilePlan(r);
 assert(validFloorPlan(r));assert.equal(floor.pins.length,1);
 r.home.rooms[0].floor='outside';
 reconcilePlan(r);assert.equal(floor.rooms[1],null);assert.equal(floor.pins[0].title,'Water');
 assert(validFloorPlan(r));
});
test('reject invalid backup coordinates, duplicate links and other versions',()=>{
 for(const patch of [p=>p.pins[0].x=8,p=>p.runs.push([-1,0,1,1]),p=>p.rooms[1]='missing',
    p=>p.stairs.push({}),p=>p.openings[0][1]=1,p=>p.pins[0].instanceId='missing']){
  const r=example();patch(r.floorPlan.floors[0]);assert(!validFloorPlan(r));
 }
 const r=example();r.floorPlan.version=2;assert(!validFloorPlan(r));
 delete r.floorPlan;assert(validFloorPlan(r));
});
test('escape routes preserve exact connected steps and reject bad imports',()=>{
 const r=example();
 const leg={level:0,points:[[0,1],[0,0]],exit:['h',0,0,'Door']};
 r.floorPlan.routes=[{name:'Front',meeting:'Oak',legs:[leg]}];
 assert(validFloorPlan(r));
 leg.points[0]=[1,1];assert(!validFloorPlan(r));
 leg.points[0]=[0,1];leg.exit[3]='Fake';assert(!validFloorPlan(r));
});
test('walk only through doors and passages, never through windows or stairs',()=>{
 const c=vm.createContext({footprint:()=>[]});
 vm.runInContext(fs.readFileSync(__dirname+'/../public/escape.js','utf8'),c);
 const p={cells:{'0,0':1,'0,1':1,'1,0':2,'1,1':2},stairs:[],cuts:{},openings:[]};
 const path=()=>c.walkGrid(p).path([0,0],[[1,0]]);
 assert(!path());
 p.openings=[['v',1,0,'Window']];assert(!path());
 for(const kind of ['Door','Passage']){
  p.openings[0][3]=kind;assert.equal(path().length,2);
 }
 c.footprint=()=>[[1,0],[1,1]];p.stairs=[{}];assert(!c.walkGrid(p).free([1,0]));
});
test('independence and exterior door roles survive round trips and reject interior or duplicate front doors',()=>{
 const r=example(),p=r.floorPlan.floors[0];
 p.independent=true;p.openings[0].push('Porch','front');
 assert(validFloorPlan(r));
 assert.deepEqual(JSON.parse(JSON.stringify(encodeFloor({...p,cells:decodeCells(p)}))),p);
 p.openings.push(['h',2,0,'Door','','front']);assert(!validFloorPlan(r));
 p.openings[1][5]='back';assert(validFloorPlan(r));
 p.openings[1][3]='Window';assert(!validFloorPlan(r));
 p.openings.pop();p.rooms[2]='room-2';p.runs.push([-1,-1,4,2],[-1,-2,4,2]);
 assert(!validFloorPlan(r));
 p.openings[0].pop();assert(validFloorPlan(r));
 p.independent='true';assert(!validFloorPlan(r));
});
test('precision metadata survives encoding and rejects malformed imports',()=>{
 const r=example(),f=r.floorPlan.floors[0],dim={width:12,depth:10,unit:'ft',shape:'44'};
 f.precision={1:dim};assert(validFloorPlan(r));
 assert.deepEqual(encodeFloor({...f,cells:decodeCells(f)}).precision,f.precision);
 for(const bad of [null,{},[],{2:dim},...[{width:Infinity},{depth:0},{shape:1},{unit:'cm'},{extra:1}].map(d=>({1:{...dim,...d}}))]){
  f.precision=bad;assert(!validFloorPlan(r));
 }
});
