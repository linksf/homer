'use strict';
// Only the Apply action commits a projection. All positions stay in sketch
// coordinates so switching views never rewrites stairs, pins or route paths.
function dimensionLabel(info){
 const v=info.value;
 return v?info.status+' · '+v.width+' × '+v.depth+' '+v.unit:'Estimate';
}
function scaleSolution(data=floors){
 return Precision.solve(data,Precision.group(data,level));
}
function precisionPanel(){
 const info=Precision.describe(plan,room),sol=scaleSolution();
 const count=Object.keys(plan.names).filter(k=>Precision.describe(plan,k).status==='Confirmed').length;
 const related=linkedLevels();
 $('info').textContent=sol.conflict?'Dimensions conflict · Showing the sketch':count+' of '+Object.keys(plan.names).length+' rooms confirmed · Tap a room';
 $('panel').innerHTML='<div class="row"><span class="kicker">Precision mode</span>'+btn('precSketch','Back to sketch','back','flat push')+'</div>'+
  '<h2>'+esc(plan.names[room])+'</h2><div class="linked'+(info.status!=='Confirmed'?' blocked':'')+'">'+esc(dimensionLabel(info))+'</div>'+
  (sol.conflict?'<p class="blocked">Check the '+sol.conflict+' of these rooms before using the dimensions.</p>'+conflictRooms(sol):'')+
  btn('precEdit',info.value?'Review dimensions':'Set dimensions','edit','primary')+
  (info.status==='Confirmed'&&!sol.conflict?btn('precFocus',zoom?'Show whole floor':'Show measured spans',zoom?'fit':'zoom'):'')+
  (info.value?btn('precClear','Use sketch estimate','','flat'):'')+
  '<small>Green rooms have confirmed overall dimensions. Amber rooms are estimates. Edit shapes, openings and items in Sketch.</small>'+
  (plan.pins.length||escapeList().length?'<small>Dots show pins. Blue lines show saved routes that still fit the sketch.</small>':'')+
  (related.length?'<small>Aligned with '+related.map(floorName).join(', ')+'.</small>':'')+
  (host.canExport()?btn('precPrint','Download floor PDF','','',!!sol.conflict||!sol.entries.length):'');
 draw();
}
function conflictRooms(sol){
 return sol.entries.map(e=>btn('precVisit:'+e.n+','+e.id,esc(floors[e.n].names[e.id])+' · '+floorName(e.n)+' · '+e.value[sol.conflict]+' '+e.value.unit)).join('');
}
function dimensionChange(data,n,k,value){
 const p=data[n],precision={...p.precision};
 if(value)precision[k]=value;else delete precision[k];
 const next={...p,precision};
 if(!Object.keys(precision).length)delete next.precision;
 return {...data,[n]:next};
}
function commitDimensions(next){
 const previousZoom=zoom;
 if(!saveHouse(next,level,room))return;
 $('dialog').close();mode='precision';zoom=previousZoom;render();
}
function editDimensions(){
 const info=Precision.describe(plan,room),v=info.value;
 const saved=plan.rooms[room]&&host.roomMeasurements(plan.rooms[room]);
 const pair=saved&&info.box&&saved.walls.length===4&&saved.walls[0]===saved.walls[2]&&saved.walls[1]===saved.walls[3];
 modal('Measure '+esc(plan.names[room]),
  '<p>Enter the widest spans from wall to wall, as viewed on the map. Use decimals.</p>'+
  (!info.box?'<p class="blocked">For this shape, only the overall spans are measured. Corners and recesses remain approximate.</p>':'')+
  (info.status==='Check again'?'<p class="blocked">The outline changed. Check both spans again.</p>':'')+
  (pair?'<button id="useWalls">'+(saved.stale?'Recheck old':'Use saved')+' wall lengths · '+saved.walls[0]+' × '+saved.walls[1]+' '+saved.unit+'</button>':saved?'<small>Saved wall lengths do not identify two opposite pairs. Measure both spans directly.</small>':'')+
  '<label class="row">Units <select id="dimUnit"><option value="ft">Feet</option><option value="m">Meters</option></select></label>'+
  '<div class="grid"><label>↔ Width<input type="number" step="any" inputmode="decimal" id="dimWidth"></label><label>↕ Depth<input type="number" step="any" inputmode="decimal" id="dimDepth"></label></div>'+
  '<button id="swapDims" class="flat">Swap width and depth</button>'+
  '<small>These spans scale the drawing only. Your calculator measurements stay unchanged.</small>'+
  '<div id="dimResult" role="status" class="stack"></div><button class="primary" id="previewDims">Preview dimensions</button>');
 const unit=$('dimUnit'),w=$('dimWidth'),d=$('dimDepth'),result=$('dimResult'),preview=$('previewDims');
 let previous=unit.value=v?.unit||saved?.unit||'ft';
 w.value=v?.width??'';d.value=v?.depth??'';
 const clear=()=>{result.replaceChildren();preview.hidden=false};
 unit.onchange=()=>{
  for(const field of [w,d])if(field.value)field.value=+(+field.value*Precision.factor(previous)/Precision.factor(unit.value)).toPrecision(10);
  previous=unit.value;clear();
 };
 w.oninput=d.oninput=clear;
 $('swapDims').onclick=()=>{[w.value,d.value]=[d.value,w.value];clear()};
 if(pair)$('useWalls').onclick=()=>{
  previous=unit.value=saved.unit;[w.value,d.value]=saved.walls;clear();
  result.textContent='Check both directions against the room before applying.';
 };
 preview.onclick=()=>{
  if(![w,d].every(f=>f.valueAsNumber>=.01&&f.valueAsNumber<=100000)){
   result.textContent='Enter a width and depth between 0.01 and 100,000.';return;
  }
  const value={width:+w.value,depth:+d.value,unit:unit.value,shape:info.shape};
  let next=dimensionChange(floors,level,room,value);
  const released=[];
  function review(){
   const sol=scaleSolution(next);
   result.replaceChildren();
   if(sol.conflict){
    const axis=sol.conflict;
    result.innerHTML='<b class="blocked">The '+axis+' does not fit.</b><small>Edit your entry, or choose which confirmed '+(axis==='width'?'widths':'depths')+' to release. Nothing changes until you apply.</small>';
    // Narrow the list to rooms contributing to an incompatible span.
    let reduced=next;
    const others=sol.entries.filter(e=>e.n!==level||+e.id!==room);
    if(others.length<=40)for(const e of others){
     const fewer=dimensionChange(reduced,e.n,e.id,null);
     if(scaleSolution(fewer).conflict===axis)reduced=fewer;
    }
    for(const e of others){
     if(!reduced[e.n].precision?.[e.id])continue;
     const b=document.createElement('button');
     const label=floors[e.n].names[e.id]+' · '+floorName(e.n);
     b.textContent=label+' · '+e.value[axis]+' '+e.value.unit+' — return room to estimate';
     b.onclick=()=>{released.push(label);next=dimensionChange(next,e.n,e.id,null);review()};
     result.append(b);
    }
    preview.hidden=true;return;
   }
   result.innerHTML='<b>Preview · '+value.width+' × '+value.depth+' '+value.unit+'</b>'+
    '<svg id="dimPreview" viewBox="0 0 320 210" style="width:100%;background:#f7f7f1;border-radius:12px">'+precisionSVG(next[level],sol,320,210,false,false)+'</svg>'+
    (released.length?'<p class="blocked">Remove saved spans for '+esc(released.join(', '))+'.</p>':'')+
    (linkedLevels().length?'<small>Also aligns '+linkedLevels().map(floorName).join(', ')+'.</small>':'')+
    '<button class="primary" id="applyDims">Confirm and apply</button>';
   $('applyDims').onclick=()=>commitDimensions(next);
   result.scrollIntoView({block:'nearest'});
   preview.hidden=true;
  }
  review();result.scrollIntoView({block:'nearest'});
 };
}
function precisionAction(key,val){
 if(key==='precFocus'){zoom=!zoom;return render()}
 if(key==='precEdit')return editDimensions();
 if(key==='precPrint')return printDimensions();
 if(key==='precClear'){
  modal('Remove saved spans?','<p>'+esc(plan.names[room])+' will use estimated proportions. You can undo this while the editor is open.</p>'+btn('precRemove','Return to estimate','','destructive')+btn('close','Cancel'));
  return;
 }
 if(key==='precRemove')return commitDimensions(dimensionChange(floors,level,room,null));
 if(key==='precVisit'){
  const [n,id]=val.split(',').map(Number);
  if(n!==level)visit(n);
  room=id;
 }
 mode=key==='precSketch'?'':'precision';wall=null;render();
}
function drawPrecision(){
 const map=$('map'),W=map.clientWidth,H=map.clientHeight;
 if(!W||!H)return;
 map.setAttribute('viewBox','0 0 '+W+' '+H);
 map.innerHTML=precisionSVG(plan,scaleSolution(),W,H,zoom,true);
}

// One transform for the walls, fractional pin positions and route cell centers.
function precisionSVG(p,sol,W,H,focus,interactive,print=false){
 const guide=interactive&&guideActive();
 const b=guide&&!focus?guideBounds(p):bounds(cells(p,focus?room:0)),point=(x,y)=>sol.point(level,x,y);
 const [left,top]=point(b.x,b.y),[right,bottom]=point(b.x+b.w,b.y+b.h);
 const current=Precision.describe(p,room);
 const annotate=focus&&!sol.conflict&&current.status==='Confirmed';
 const withGrid=interactive&&gridActive();
 const margin=withGrid?(annotate?52:30):(annotate?40:18);
 const scale=Math.min((W-2*margin)/(right-left),(H-2*margin)/(bottom-top));
 const xy=([x,y])=>{
  const [u,v]=point(x,y);
  return [W/2+(u-(left+right)/2)*scale,H/2+(v-(top+bottom)/2)*scale];
 };
 const line=(a,b,color,width)=>'<path d="M'+xy(a)+'L'+xy(b)+'" stroke="'+color+'" stroke-width="'+width+'"/>';
 const size=print?15:12;
 const text=(x,y,t,color='#173e38')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-weight="650" font-size="'+size+'" fill="'+color+'" paint-order="stroke" stroke="#fffefa" stroke-width="3">'+esc(t)+'</text>';
 let body='',labels='';
 const reserved=new Set(p.stairs.flatMap(footprint).map(String));
 const routes=interactive?escapeList().filter(r=>!routeIssue(r)).flatMap(r=>r.legs.filter(l=>l.level===level)):[];
 for(const l of routes)for(const q of l.points)reserved.add(String(q));
 for(const t of p.pins)if(interactive)reserved.add(String(cellFor(t)));
 for(const [key,name] of Object.entries(p.names)){
  const id=+key,pts=cells(p,id),info=Precision.describe(p,id);
  const measured=!sol.conflict&&info.status==='Confirmed',selected=id===room&&!print;
  const color=measured?(selected?'#94d4bc':'#d7efe5'):(selected?'#ffd794':'#ffedca');
  const path=pts.map(([x,y])=>{
   const k=String([x,y]);
   const polygon=p.cuts[k]?cornerPoints(k,p.cuts[k]):[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
   return 'M'+polygon.map(xy).join('L')+'Z';
  }).join('');
  body+='<path data-r="'+id+'" fill="'+color+'" stroke="'+color+'" stroke-width=".6" d="'+path+'"/>';
  // Place labels on a clear run inside the room, including concave outlines.
  const available=(x,y)=>p.cells[[x,y]]===id&&!reserved.has(String([x,y]))&&!p.cuts[[x,y]];
  let best=null;
  const [mx,my]=xy(info.lo.map((v,i)=>(v+info.hi[i])/2));
  for(const [x,y] of pts){
   if(!available(x,y)||available(x-1,y))continue;
   let end=x+1;while(available(end,y))end++;
   const [a]=xy([x,y+.5]),[z]=xy([end,y]),cx=(a+z)/2;
   // Prefer the middle of an uninterrupted patch, clear of stairs and pins.
   const clearRow=j=>{for(let col=x;col<end;col++)if(!available(col,j))return false;return true};
   let first=y,last=y+1;
   while(clearRow(first-1))first--;
   while(clearRow(last))last++;
   const low=xy([x,first])[1],high=xy([x,last])[1],center=(low+high)/2;
   const score=z-a+Math.min(high-low,size*4)-.4*Math.hypot(mx-cx,my-center);
   if(!best||score>best.score)best={cx,cy:center,width:z-a,score,clear:high-low};
  }
  if(!best)continue;
  const {cx,cy,width}=best,cap=Math.floor((width-10)/(size*.61));
  if(cap<3)continue;
  const height=best.clear;
  const sub=measured?info.value.width+' × '+info.value.depth+' '+info.value.unit:sol.conflict?'Review':info.status;
  const two=cap>=sub.length&&height>size*3;
  const y=cy;
  labels+=text(cx,y+(two?-3:4),name.length<=cap?name:name.slice(0,cap-1)+'…');
  if(two)labels+=text(cx,y+size+1,sub,measured?'#12654a':'#854600');
 }
 if(withGrid){
  const grid=alignmentGrid(b,xy,W,H);
  body+=grid.lines;
  labels+=grid.labels;
 }
 if(guide)body+=perimeterGuide(xy);
 body+='<g pointer-events="none" stroke-linecap="square" fill="none">';
 for(const e of walls(p))body+=line(pt(e,e.start),pt(e,e.end),'#203e36',e.a&&e.b?2:3);
 for(const [k,cut] of Object.entries(p.cuts))body+=line(...cornerPoints(k,cut).slice(0,2),'#203e36',3);
 for(const [dir,n,i,type,,role] of p.openings){
  const e={dir,n},a=pt(e,i+.1),b=pt(e,i+1.9);
  body+=line(a,b,'#fffefa',4);
  if(type==='Window')body+=line(a,b,'#368ba0',2);
  if(type==='Door'){
   const [x,y]=xy(a),[u,v]=xy(b),len=Math.min(35,Math.hypot(u-x,v-y));
   const sign=(p.cells[dir==='h'?[i,n-1]:[n,i]]?-1:1)*(dir==='h'?1:-1);
   body+='<path transform="translate('+x+' '+y+') rotate('+(dir==='h'?0:90)+') scale(1 '+sign+')" d="M0 0V'+len+' A'+len+' '+len+' 0 0 0 '+len+' 0" stroke="#316a5a"/>';
   if(role){
    const cx=(x+u)/2,cy=(y+v)/2;
    labels+='<g transform="translate('+cx+' '+cy+') rotate('+(dir==='h'?0:-90)+')">'+text(0,4,doorNames[role])+'</g>';
   }
  }
 }
 for(const l of routes){
  const path=l.points.map(([x,y])=>xy([x+.5,y+.5]));
  if(l.exit){
   const exit=exits(p).find(e=>sameRef(l.exit,e.o));
   if(exit)path.push(xy(exit.end));
  }
  body+='<polyline data-precision-route="" points="'+path.join(' ')+'" stroke="#1861a8" stroke-width="3" stroke-linejoin="round"/>';
 }
 for(const st of p.stairs){
  const {w,h}=stairBox(st),[x,y]=xy([st.x,st.y]),[u,v]=xy([st.x+w,st.y+h]);
  body+='<rect x="'+x+'" y="'+y+'" width="'+(u-x)+'" height="'+(v-y)+'" fill="#e7f1ed" stroke="#1a564b"/>';
  body+='<g data-precision-stair="'+esc(st.id)+'">'+text((x+u)/2,(y+v)/2+4,(st.rise>0?'Up ':'Down ')+arrows[st.heading])+'</g>';
 }
 if(interactive)for(const pin of p.pins){
  const [x,y]=xy([pin.x,pin.y]);
  body+='<circle data-precision-pin="" cx="'+x+'" cy="'+y+'" r="5" stroke="#fff" stroke-width="2" fill="#174d44"><title>'+esc(pinTitle(p,pin))+'</title></circle>';
 }
 if(annotate){
  const [x,y]=xy(current.lo),[u,v]=xy(current.hi),d=current.value;
  const measure=(length,value)=>'<path d="M0 -4V4 M0 0H'+length+' M'+length+' -4V4" stroke="#135c48" stroke-width="1.5"/>'+text(length/2,4,value+' '+d.unit);
  labels+='<g transform="translate('+x+' '+(y-20)+')">'+measure(u-x,d.width)+'</g>'+
    '<g transform="translate('+(x-20)+' '+v+') rotate(-90)">'+measure(v-y,d.depth)+'</g>';
 }
 return '<g font-family="Arial,sans-serif">'+body+labels+'</g></g>';
}
async function printDimensions(){
 const sol=scaleSolution();
 if(!host.canExport()||sol.conflict||!sol.entries.length)return;
 const p=plan,n=level,rows=Object.entries(p.names).map(([k,name])=>[name,dimensionLabel(Precision.describe(p,k))]);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="840" viewBox="0 0 540 420">'+precisionSVG(p,sol,540,420,false,false,true)+'</svg>';
 const uri=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{
  const image=new Image();image.src=uri;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=1224;canvas.height=1584;
  const c=canvas.getContext('2d');
  c.scale(2,2);c.fillStyle='white';c.fillRect(0,0,612,792);
  c.fillStyle='#163d36';c.font='bold 11px Arial';c.fillText('HOMER     /     ROOM DIMENSIONS',36,38);
  c.font='bold 23px Arial';c.fillText(floorName(n),36,70);
  c.drawImage(image,36,80,540,420);
  c.font='bold 11px Arial';c.fillText('Overall width × depth     /     Green = confirmed     /     Amber = estimated or needs review',36,522);
  const split=rows.length>12;
  rows.forEach(([name,detail],i)=>{
   const x=36+Math.floor(i/12)*274,y=548+i%12*16;
   c.font='bold 10px Arial';c.fillText(name,x,y,split?105:250);
   c.font='10px Arial';c.fillText(detail,x+(split?111:265),y,split?153:260);
  });
  c.fillText('Proportions use confirmed spans. Interior details are approximate. Do not measure from the printout.',36,756,540);
  const file=host.dimensionPDF(canvas),link=document.createElement('a');
  link.href=URL.createObjectURL(file);link.download=file.name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 }catch(e){say(e.message)}finally{URL.revokeObjectURL(uri)}
}
