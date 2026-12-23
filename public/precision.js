'use strict';
// Keep sketch topology in integer cells. Each confirmed dimension constrains
// the distance between two grid lines in metres, never the size of a tile.
const Precision=(()=>{
 const factor=unit=>unit==='ft' ? .3048 : 1;
 function extent(p,id){
  const keys=Object.keys(p.cells).filter(k=>p.cells[k]===+id).sort();
  const pts=keys.map(k=>k.split(',').map(Number));
  const lo=[0,1].map(i=>Math.min(...pts.map(v=>v[i])));
  const hi=[0,1].map(i=>1+Math.max(...pts.map(v=>v[i])));
  let hash=2166136261;
  for(const c of JSON.stringify(keys.map(k=>[k,p.cuts[k]])))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return {lo,hi,shape:String(hash>>>0),box:pts.length===(hi[0]-lo[0])*(hi[1]-lo[1])&&!keys.some(k=>p.cuts[k])};
 }
 function describe(p,id){
  const r=extent(p,id),value=p.precision?.[id];
  return {...r,value,status:!value?'Estimate':value.shape===r.shape?'Confirmed':'Check again'};
 }
 function axis(floors,levels,entries,i,base){
  const coords=new Map(),shared=new Set(),links=[];
  const key=(n,x)=>n+':'+x;
  const graph=new Map();
  const join=(a,b,d)=>{
   graph.get(a).push([b,d]);graph.get(b).push([a,-d]);
  };
  // Only exterior turns and paired stair boundaries must line up across
  // floors. An upstairs partition can move independently of one below it.
  for(const n of levels){
   const p=floors[n],positions=new Set();
   coords.set(n,positions);
   for(const k of Object.keys(p.cells)){
    const [x,y]=k.split(',').map(Number);
    for(const dx of [-1,1])for(const dy of [-1,1]){
     const a=!!p.cells[[x+dx,y]],b=!!p.cells[[x,y+dy]];
     if((!a&&!b)||(a&&b&&!p.cells[[x+dx,y+dy]])||p.cuts[k])
      shared.add(i?y+(dy>0):x+(dx>0));
    }
   }
   for(const t of p.stairs){
    const start=i?t.y:t.x,len=t.heading%2?(i?2:3):(i?3:2);
    if(levels.includes(n+t.rise))for(const v of [start,start+len]){
     positions.add(v);links.push([key(n,v),key(n+t.rise,v)]);
    }
   }
  }
  for(const e of entries){
   const a=e.lo[i],b=e.hi[i],set=coords.get(e.n);
   set.add(a);set.add(b);
   links.push([key(e.n,a),key(e.n,b),factor(e.value.unit)*(i?e.value.depth:e.value.width)]);
  }
  for(const [n,set] of coords){
   for(const x of shared)set.add(x);
   for(const x of set)graph.set(key(n,x),[]);
  }
  for(const x of shared)for(const n of levels.slice(1))join(key(levels[0],x),key(n,x),0);
  for(const [a,b,d=0] of links)join(a,b,d);
  // Within each connected component the offsets are exact. An inconsistent
  // loop means two measurements give different lengths for the same span.
  const assigned=new Map(),groups=[];
  for(const start of graph.keys()){
   if(assigned.has(start))continue;
   const group={pos:0},queue=[[start,0]],preferences=[];
   groups.push(group);
   while(queue.length){
    const [k,offset]=queue.pop(),old=assigned.get(k);
    if(old){if(Math.abs(old.offset-offset)>1e-7)return null;continue}
    assigned.set(k,{group,offset});
    preferences.push(+k.split(':')[1]*base-offset);
    for(const [next,d] of graph.get(k))queue.push([next,offset+d]);
   }
   group.pos=preferences.reduce((a,b)=>a+b,0)/preferences.length;
  }
  // Enforce strictly increasing coordinates between constrained lines.
  // A positive cycle would fold a room over a neighbor.
  const gaps=[];
  for(const [n,set] of coords){
   const xs=[...set].sort((a,b)=>a-b);
   coords.set(n,xs);
   for(let j=1;j<xs.length;j++){
    const a=assigned.get(key(n,xs[j-1])),b=assigned.get(key(n,xs[j]));
    gaps.push([a.group,b.group,a.offset-b.offset+1e-6]);
   }
  }
  const relax=()=>{
   for(let pass=0;pass<groups.length;pass++){
    let changed=false;
    for(const [a,b,d] of gaps){
     if(b.pos+1e-9>=a.pos+d)continue;
     b.pos=a.pos+d;changed=true;
    }
    if(!changed)return true;
   }
   return false;
  };
  if(!relax())return null;
  // Distribute free space proportionally between fixed boundaries instead
  // of crowding unconstrained lines at the end of a short span.
  const distance=(n,x)=>{const a=assigned.get(key(n,x));return a.group.pos+a.offset};
  for(let pass=0;pass<12;pass++){
   const targets=new Map();
   for(const [n,xs] of coords)for(let j=1;j<xs.length-1;j++){
    const a=xs[j-1],x=xs[j],b=xs[j+1],node=assigned.get(key(n,x));
    const desired=distance(n,a)+(distance(n,b)-distance(n,a))*(x-a)/(b-a);
    const g=node.group;
    if(!targets.has(g))targets.set(g,[]);
    targets.get(g).push(desired-node.offset);
   }
   for(const [g,t] of targets)g.pos=(g.pos+t.reduce((a,b)=>a+b,0)/t.length)/2;
   if(!relax())return null;
  }
  return (n,x)=>{
   const xs=coords.get(n);
   let low=0,high=xs.length-1;
   while(high-low>1){const mid=(high+low)>>1;if(xs[mid]<=x)low=mid;else high=mid}
   const a=xs[low],b=xs[high];
   return distance(n,a)+(distance(n,b)-distance(n,a))*(x-a)/(b-a);
  };
 }
 function group(floors,n){
  if(floors[n].independent)return [n];
  const connected=new Set([n]);
  for(const current of connected)for(const stair of floors[current].stairs){
   const target=current+stair.rise;
   if(floors[target])connected.add(target);
  }
  return [...connected].filter(k=>!floors[k].independent).sort((a,b)=>a-b);
 }
 function solve(floors,levels){
  const entries=[],ratios=[];
  for(const n of levels)for(const id of Object.keys(floors[n].precision||{})){
   const e=describe(floors[n],id);
   if(e.status!=='Confirmed')continue;
   entries.push({...e,n,id});
   for(const i of [0,1])ratios.push(factor(e.value.unit)*(i?e.value.depth:e.value.width)/(e.hi[i]-e.lo[i]));
  }
  if(!entries.length)return {entries,point:(n,x,y)=>[x,y]};
  ratios.sort((a,b)=>a-b);
  const base=ratios[Math.floor(ratios.length/2)];
  const axes=[0,1].map(i=>axis(floors,levels,entries,i,base));
  const conflict=axes[0]?(axes[1]?'':'depth'):'width';
  return {entries,conflict,point:conflict?(n,x,y)=>[x,y]:(n,x,y)=>[axes[0](n,x),axes[1](n,y)]};
 }
 return {describe,solve,factor,group};
})();
if(typeof module!=='undefined')module.exports=Precision;
