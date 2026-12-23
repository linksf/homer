'use strict';

// Plan coordinates identify surfaces that changed. Never use them as lengths.
function roomGeometry(record,room){
  for(const [level,f] of Object.entries(record.floorPlan?.floors||{})){
    const key=Object.keys(f.rooms).find(k=>f.rooms[k]===room);
    if(!key)continue;
    const cells=decodeCells(f),inside=(x,y)=>cells[[x,y]]===+key;
    let hash=2166136261;
    for(const c of JSON.stringify([level,Object.keys(cells).filter(k=>cells[k]===+key).sort().map(k=>[k,f.cuts[k]])]))
      hash=Math.imul(hash^c.charCodeAt(0),16777619);
    const openings=[];
    for(const [d,n,i,type,title] of f.openings){
      const a=d==='h'?inside(i,n-1):inside(n-1,i),b=d==='h'?inside(i,n):inside(n,i);
      if(a===b)continue;
      const side=d==='h'?(a?'bottom':'top'):(a?'right':'left');
      openings.push({ref:[level,d,n,i,type].join('/'),label:(title||type)+' · '+side+' wall'});
    }
    return {shape:String(hash>>>0),openings};
  }
  return {shape:'',openings:[]};
}
function validMeasures(record){
  const m=record.measures;
  const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(' ')===keys;
  const dim=n=>Number.isFinite(n)&&n>0&&n<=100000;
  return exact(m,'rooms version')&&m.version===1&&Array.isArray(m.rooms)&&m.rooms.length<=500&&m.rooms.every(r=>
    exact(r,'height openings room shape unit walls')&&typeof r.room==='string'&&record.home?.rooms.some(t=>t.id===r.room)&&
    ['ft','m'].includes(r.unit)&&typeof r.shape==='string'&&/^\d{0,10}$/.test(r.shape)&&dim(r.height)&&
    Array.isArray(r.walls)&&r.walls.length>=1&&r.walls.length<=80&&r.walls.every(dim)&&
    Array.isArray(r.openings)&&r.openings.length<=100&&r.openings.every(o=>exact(o,'height ref width')&&
      typeof o.ref==='string'&&o.ref.length<=100&&o.ref&&dim(o.width)&&dim(o.height))&&
    new Set(r.openings.map(o=>o.ref)).size===r.openings.length)&&new Set(m.rooms.map(r=>r.room)).size===m.rooms.length;
}
function measureReview(m,g){
  const old=m.openings.map(o=>o.ref),now=g.openings.map(o=>o.ref);
  return {walls:m.shape!==g.shape,missing:now.filter(k=>!old.includes(k)),
    removed:old.filter(k=>!k.startsWith('manual-')&&!now.includes(k))};
}
function estimateMaterials(kind,length,height,subtract,coats,extra,coverage){
  const paint=kind==='paint';
  if(!paint&&kind!=='caulk'||![length,height,subtract,coats,extra,coverage].every(Number.isFinite)||
     length<=0||height<=0||subtract<0||coverage<=0||!Number.isInteger(coats)||coats<1||coats>20||extra<0||extra>100)
    throw Error('Enter positive measurements and product coverage. Use 1–20 whole coats and 0–100% extra.');
  const net=paint?length*height-subtract:length;
  if(net<=0)throw Error('Openings must be smaller than the wall area.');
  const total=net*coats*(100+extra)/100;
  const packs=Math.max(1,Math.ceil(total/coverage-1e-10));
  if(!Number.isFinite(total)||packs>1e9)throw Error('Check the measurements and coverage.');
  return {net,total,packs};
}
function shoppingGap(s,required,reserve){
  const pending=Math.max(0,s.min-s.stock,s.once||0);
  const target=Math.max(0,required+(reserve?s.min:0)-s.stock);
  return {pending,add:Math.max(0,target-pending)};
}
