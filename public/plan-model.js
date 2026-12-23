'use strict';

// Account storage keeps geometry and stable references only. The editor uses
// numeric cell keys, so a floor can also contain spaces awaiting a room link.
function encodeFloor(p) {
  const runs=[];
  const points=Object.keys(p.cells).map(k=>k.split(',').map(Number)).sort(([x,y],[u,v])=>y-v||x-u);
  for(const [x,y] of points){
    const previous=runs.at(-1), room=p.cells[[x,y]];
    if(previous&&previous[1]===y&&previous[0]+previous[2]===x&&previous[3]===room)previous[2]++;
    else runs.push([x,y,1,room]);
  }
  return {...(p.precision?{precision:p.precision}:{}),...(p.independent?{independent:true}:{}),rooms:{...p.rooms},runs,cuts:p.cuts,openings:p.openings,pins:p.pins,stairs:p.stairs};
}
function decodeCells(floor) {
  const cells={};
  let count=0;
  for(const run of floor.runs){
    if(!Array.isArray(run)||run.length!==4||!run.every(Number.isInteger))throw Error('Invalid row');
    const [x,y,len,r]=run;
    if(len<=0||Math.abs(x)>5000||Math.abs(y)>5000||x+len>5001||!Object.hasOwn(floor.rooms,r)||(count+=len)>2400)throw Error('Invalid plan size');
    for(let i=x;i<x+len;i++){
      if(cells[[i,y]])throw Error('Overlapping rooms');
      cells[[i,y]]=r;
    }
  }
  return cells;
}
const planFloor=n=>+n===-1?'basement':String(+n+1);
function validFloorPlan(record){
  if(!Object.hasOwn(record,'floorPlan'))return true;
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const exact=(v,keys)=>object(v)&&Object.keys(v).sort().join(' ')===keys;
  const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
  const str=(v,n)=>typeof v==='string'&&v.length<=n;
  try{
    const fp=record.floorPlan;
    if(!(exact(fp,'floors version')||exact(fp,'floors routes version')&&validRoutes(fp.routes,fp.floors,exact,id,str))||fp.version!==1||!object(fp.floors)||!fp.floors[0])return false;
    let front=false;
    const rooms=new Map(record.home.rooms.map(r=>[r.id,r.floor])),linked=new Set(),pinned=new Set(),pairs=new Map();
    const instances=new Map(record.domain.instances.map(i=>[i.id,i.roomId]));
    for(const [key,p] of Object.entries(fp.floors)){
      const n=Number(key);
      if(!Number.isInteger(n)||String(n)!==key||n<Number(record.home.basement)*-1||n>=record.home.floors||
         !exact(p,'cuts '+(Object.hasOwn(p,'independent')?'independent ':'')+'openings pins '+(Object.hasOwn(p,'precision')?'precision ':'')+'rooms runs stairs')||
         (Object.hasOwn(p,'independent')&&p.independent!==true)||!object(p.rooms)||!object(p.cuts)||
         ![p.runs,p.openings,p.stairs,p.pins].every(Array.isArray))return false;
      const local=Object.keys(p.rooms);
      if(!local.length||local.length>24)return false;
      if(Object.hasOwn(p,'precision')){
        if(!object(p.precision)||!Object.keys(p.precision).length)return false;
        for(const [k,d] of Object.entries(p.precision)){
          if(!local.includes(k)||!exact(d,'depth shape unit width')||!['ft','m'].includes(d.unit)||
             ![d.width,d.depth].every(x=>Number.isFinite(x)&&x>=.01&&x<=100000)||
             typeof d.shape!=='string'||!/^\d{1,10}$/.test(d.shape))return false;
        }
      }
      const cells=decodeCells(p);
      for(const k of local){
        const ref=p.rooms[k];
        if(!/^[1-9][0-9]?$/.test(k))return false;
        if(ref!==null){
          if(!id(ref)||rooms.get(ref)!==planFloor(n)||linked.has(ref))return false;
          linked.add(ref);
        }
        const left=new Set(Object.keys(cells).filter(xy=>cells[xy]===+k));
        if(left.size<6)return false;
        const queue=[left.values().next().value];
        while(queue.length){
          const xy=queue.pop();
          if(!left.delete(xy))continue;
          const [x,y]=xy.split(',').map(Number);
          queue.push(String([x+1,y]),String([x-1,y]),String([x,y+1]),String([x,y-1]));
        }
        if(left.size)return false;
      }
      for(const [key,v] of Object.entries(p.cuts)){
        const [x,y]=key.split(',').map(Number);
        if(!cells[key]||!Array.isArray(v)||v.length!==2||!v.every(a=>a===1||a===-1)||cells[[x+v[0],y]]||cells[[x,y+v[1]]])return false;
      }
      const used=new Set();
      for(const o of p.openings){
        if(!Array.isArray(o)||![4,5,6].includes(o.length)||(o.length>=5&&!str(o[4],36)))return false;
        const [axis,line,start,type]=o,h=axis==='h';
        if(!['v','h'].includes(axis)||![line,start].every(Number.isSafeInteger)||!['Door','Window','Passage'].includes(type))return false;
        if(o.length===6){
          if(type!=='Door'||!['front','back','side'].includes(o[5]))return false;
          if(o[5]==='front'){if(front)return false;front=true;}
        }
        let prev;
        for(const i of [start,start+1]){
          const a=h?[i,line-1]:[line-1,i],b=h?[i,line]:[line,i],pos=String([axis,line,i]),pair=String([cells[a],cells[b]]);
          if((o.length===6&&cells[a]&&cells[b])||used.has(pos)||cells[a]===cells[b]||p.cuts[a]?.[+h]===1||p.cuts[b]?.[+h]===-1||(prev&&prev!==pair))return false;
          used.add(pos);prev=pair;
        }
      }
      const ids=new Set();
      for(const pin of p.pins){
        const xy=[Math.floor(pin.x),Math.floor(pin.y)];
        if(!id(pin.id)||ids.has(pin.id)||![pin.x,pin.y].every(Number.isFinite)||!cells[xy]||cells[xy]!==pin.room||p.cuts[xy])return false;
        ids.add(pin.id);
        if(Object.hasOwn(pin,'instanceId')){
          if(!exact(pin,'id instanceId room x y')||!id(pin.instanceId)||pinned.has(pin.instanceId)||!p.rooms[pin.room]||instances.get(pin.instanceId)!==p.rooms[pin.room])return false;
          pinned.add(pin.instanceId);
        }else if(!exact(pin,'id notes room title x y')||!str(pin.title,50)||!pin.title.trim()||!str(pin.notes,150))return false;
      }
      for(const st of p.stairs){
        if(!exact(st,'heading id rise room x y')||!id(st.id)||![st.x,st.y,st.heading,st.rise,st.room].every(Number.isSafeInteger)||
           Math.abs(st.x)>5000||Math.abs(st.y)>5000||!st.rise||Math.abs(st.rise)>30||st.heading<0||st.heading>3)return false;
        const w=st.heading%2?3:2;
        for(let x=st.x;x<st.x+w;x++)for(let y=st.y;y<st.y+5-w;y++){
          const xy=String([x,y]);
          if(used.has(xy)||cells[xy]!==st.room||p.cuts[xy])return false;
          used.add(xy);
        }
        if(!pairs.has(st.id))pairs.set(st.id,[]);
        pairs.get(st.id).push({...st,n});
      }
    }
    for(const ends of pairs.values()){
      if(ends.length!==2)return false;
      const [a,b]=ends;
      if(a.n+a.rise!==b.n||b.n+b.rise!==a.n||a.x!==b.x||a.y!==b.y||(a.heading+2)%4!==b.heading)return false;
    }
    return true;
  }catch{return false;}
}

// A room or item can be moved from Homer's regular forms while the map is closed.
function reconcilePlan(record){
  const instances=new Map(record.domain.instances.map(i=>[i.id,i.roomId]));
  for(const [n,p] of Object.entries(record.floorPlan.floors)){
    for(const [k,ref] of Object.entries(p.rooms)){
      if(ref&&record.home.rooms.find(r=>r.id===ref)?.floor!==planFloor(n))p.rooms[k]=null;
    }
    p.pins=p.pins.filter(t=>!t.instanceId||(p.rooms[t.room]&&instances.get(t.instanceId)===p.rooms[t.room]));
  }
}

// Keep broken drawings editable after a layout change. The editor checks
// passability against current geometry before displaying any route.
function validRoutes(routes,floors,exact,id,str){
  const int=v=>Number.isInteger(v)&&Math.abs(v)<=5001;
  return Array.isArray(routes)&&routes.length<=48&&routes.every(r=>
    exact(r,'legs meeting name')&&str(r.name,60)&&r.name.trim()&&str(r.meeting,120)&&
    Array.isArray(r.legs)&&r.legs.length>=1&&r.legs.length<=31&&r.legs.every((l,i)=>{
      const last=i===r.legs.length-1;
      if(!exact(l,last?'exit level points':'level points stair')||!int(l.level)||!floors[l.level]||
         !Array.isArray(l.points)||!l.points.length||l.points.length>2400||
         !l.points.every((p,j)=>Array.isArray(p)&&p.length===2&&p.every(int)&&
           (!j||Math.abs(p[0]-l.points[j-1][0])+Math.abs(p[1]-l.points[j-1][1])===1)))return false;
      const a=last?l.exit:l.stair;
      if(!Array.isArray(a)||a.length!==4||!int(a[1])||!int(a[2]))return false;
      return last?['h','v'].includes(a[0])&&['Door','Passage','Window'].includes(a[3]):
        id(a[0])&&[0,1,2,3].includes(a[3])&&l.level!==r.legs[i+1].level;
    }));
}
