const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../public/precision');
function split(){
 const cells={};
 for(let y=0;y<6;y++)for(let x=-4;x<4;x++)cells[[x,y]]=x<0?1:2;
 return {cells,cuts:{},stairs:[],precision:{}};
}
function measure(f,id,width,depth,unit='m'){
 f.precision[id]={shape:P.describe(f,id).shape,unit,width,depth};
}
function near(actual,expected){assert(Math.abs(actual-expected)<1e-7,actual+' vs '+expected)}
test('precision converts units and preserves the shared boundary without changing the sketch',()=>{
 const f=split();measure(f,1,10,12,'ft');measure(f,2,4,3.6576);
 const original=structuredClone(f),{point,conflict}=P.solve([f],[0]);
 assert(!conflict);
 near(point(0,0,0)[0]-point(0,-4,0)[0],3.048);
 near(point(0,4,0)[0]-point(0,0,0)[0],4);
 near(point(0,-2,6)[1]-point(0,-2,0)[1],3.6576);
 near(point(0,.5,2)[0]-point(0,0,2)[0],.5);
 assert.deepEqual(f,original);
 f.precision[2].depth=4;assert.equal(P.solve([f],[0]).conflict,'depth');
});
test('a change to an angled corner invalidates only its own confirmation',()=>{
 const f=split();measure(f,1,7,10);measure(f,2,5,10);
 f.cuts['-4,0']=[-1,-1];
 assert.equal(P.describe(f,1).status,'Check again');
 assert.equal(P.describe(f,1).box,false);
 assert.equal(P.solve([f],[0]).entries.length,1);
 assert.equal(P.describe(f,2).status,'Confirmed');
});
test('linked floors align exterior spans and landings, independent outlines opt out',()=>{
 const floors=[split(),split()];
 floors[0].stairs.push({x:-3,y:1,rise:1,heading:0});
 floors[1].stairs.push({x:-3,y:1,rise:-1,heading:2});
 measure(floors[0],1,5,6);measure(floors[0],2,4,6);
 measure(floors[1],1,6,6);measure(floors[1],2,3,6);
 const solve=()=>P.solve(floors,P.group(floors,0));
 const sol=solve();assert(!sol.conflict);
 for(const [x,y] of [[-4,0],[4,6],[-3,1],[-1,4]])for(const i of [0,1])
  near(sol.point(0,x,y)[i],sol.point(1,x,y)[i]);
 floors[1].precision[1].width=7;
 assert.equal(solve().conflict,'width');
 floors[1].independent=true;
 assert.deepEqual(P.group(floors,0),[0]);assert(!solve().conflict);
 assert.deepEqual(P.group(floors,1),[1]);
});
test('a room cannot take more space than the floor or erase its neighbor',()=>{
 const f=split();
 for(const key of Object.keys(f.cells))if(+key.split(',')[1]>=3)f.cells[key]=3;
 measure(f,3,10,4);measure(f,1,10,5);
 assert.equal(P.solve([f],[0]).conflict,'width');
 f.precision[1].width=9;
 assert(!P.solve([f],[0]).conflict);
});
