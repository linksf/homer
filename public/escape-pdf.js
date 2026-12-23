'use strict'
// Letter-size sheets in points. Only layout, route and meeting information
// reach the canvas. Do not render the interactive map's inventory markers.
function escapeSheets(routes){
 const levels=Object.keys(floors).map(Number).sort((a,b)=>a-b)
 const stairs=[...new Set(levels.flatMap(n=>floors[n].stairs.map(t=>t.id)))]
 const stair=id=>'S'+(stairs.indexOf(id)+1)
 const page=n=>floorName(n)+' (p. '+(levels.indexOf(n)+1)+')'
 const dated=new Date().toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})
 const ink='#163732',green='#006450',rust='#a33415',gray='#455957'
 const colors=[green,'#284fa1','#902667','#754510','#4c387f','#006577']
 const meeting=r=>r.meeting.trim()||host.snapshot().safety?.plan?.[1]?.trim()||'Not set'
 const subset=routes.length!==escapeList().length
 const shared=new Set(routes.map(meeting)).size===1
 function render(n,index,canvas){
  canvas.width=1530;canvas.height=1980
  const c=canvas.getContext('2d')
  c.scale(2.5,2.5)
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function font(size,bold){c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif'}
  function text(value,x,y,size,color=ink,bold=false,align='left',width=540){
   font(size,bold);c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y,width)
  }
  function wrap(value,width,size,bold){
   font(size,bold)
   const rows=[]
   let row=''
   for(const word of value.split(/\s+/)){
    if(row&&c.measureText(row+' '+word).width>width){rows.push(row);row=''}
    if(row)row+=' '
    for(const ch of word){
     if(c.measureText(row+ch).width>width){rows.push(row);row=''}
     row+=ch
    }
   }
   return [...rows,row]
  }
  function line(points,color,width){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath()
   points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  function badge(x,y,label,color){
   const r=String(label).length>2?11:9
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
   c.strokeStyle='white';c.lineWidth=1.4;c.stroke()
   text(label,x,y+3.2,9,'white',true,'center',r*1.7)
  }
  const p=floors[n],open=exits(p),legs=[]
  for(const r of routes)r.legs.forEach((l,j)=>{
   if(l.level!==n)return
   const from=j?'From '+stair(r.legs[j-1].stair[0])+' on '+page(r.legs[j-1].level):'Start in '+p.names[p.cells[l.points[0]]]
   const end=open.find(e=>l.exit&&sameRef(l.exit,e.o))
   const opening=end&&openingName(end.o)
   const kind=end&&!opening.toLowerCase().includes(end.o[3].toLowerCase())?' ('+end.o[3]+')':''
   const to=end?'Exit '+(open.indexOf(end)+1)+' via '+opening+kind+' · '+end.label.split(' · ').at(-1)+' wall of '+p.names[p.cells[end.tiles[0]]]:
    stair(l.stair[0])+' '+(r.legs[j+1].level>n?'up':'down')+' to '+page(r.legs[j+1].level)
   const detail=from+'   →   '+to
   const title=wrap(r.name,510,12,true)
   const rows=[...title,...wrap(detail,510,10,false)]
   if(!shared)rows.push(...wrap('Meet outside · '+meeting(r),510,10,false))
   legs.push({l,end,rows,num:r.num,color:colors[(r.num-1)%colors.length],titleLines:title.length,arrival:r.legs[j-1]?.stair?.[0]})
  })
  box(0,0,612,792,'white')
  text('HOMER    /    EMERGENCY ESCAPE PLAN'+(subset?'    /    SELECTED ROUTES':''),36,42,10,green,true)
  text(dated+'    •    '+(index+1)+' / '+levels.length,576,42,10,gray,false,'right')
  text(floorName(n),36,79,29,ink,true)
  const locations=[...new Set(routes.filter(r=>r.legs.some(l=>l.level===n)).map(meeting))]
  const meet=shared?meeting(routes[0]):locations.length===1?locations[0]:legs.length?'See each route below.':'See the meeting places on the route pages.'
  const lines=wrap(meet,506,15,true)
  const top=134+lines.length*18
  box(36,94,540,top-94,'#e6f3ed');box(36,94,4,top-94,green)
  text('MEET OUTSIDE',51,112,9,green,true)
  lines.forEach((row,i)=>text(row,51,131+i*18,15,ink,true))
  const total=legs.reduce((a,k)=>a+16+k.rows.length*14,0)
  const base=735-Math.max(46,total)
  if(base-top<230)throw Error('Too many directions to print clearly on '+floorName(n)+'. Select fewer routes for this copy.')
  const bottom=base-39
  const b=bounds(cells(p)),s=Math.min(462/b.w,(bottom-top-65)/b.h)
  const X=306-(b.x+b.w/2)*s,Y=(top+bottom)/2-(b.y+b.h/2)*s
  const xy=([x,y])=>[X+x*s,Y+y*s],mid=([x,y])=>xy([x+.5,y+.5])
  const reserved=new Set([...p.stairs.flatMap(footprint),...legs.flatMap(k=>k.l.points)].map(String))
  c.save();c.translate(X,Y)
  c.fillStyle='#f4f6f4'
  c.fill(new Path2D(cells(p).map(([x,y])=>cellPath(p,x,y,s)).join('')))
  c.restore()
  c.lineCap='square'
  for(const e of walls(p))line([xy(pt(e,e.start)),xy(pt(e,e.end))],ink,e.a&&e.b?2:3.4)
  for(const [key,d] of Object.entries(p.cuts))line(cornerPoints(key,d).slice(0,2).map(xy),ink,3.4)
  for(const [dir,n,i,type] of p.openings){
   const e={dir,n},a=xy(pt(e,i)),b=xy(pt(e,i+2))
   c.lineCap='butt';line([a,b],'white',5)
   if(type==='Window'){line([a,b],gray,3);line([a,b],'white',1)}
   if(type==='Door'){
    const horizontal=dir==='h',side=p.cells[horizontal?[i,n-1]:[n-1,i]]?-1:1
    c.save();c.translate(...a);if(!horizontal)c.rotate(Math.PI/2)
    c.scale(1,horizontal?side:-side)
    const length=Math.min(s*2,38)
    line([[0,0],[0,length]],gray,1.2)
    c.beginPath();c.arc(0,0,length,0,Math.PI/2);c.lineWidth=.7;c.stroke();c.restore()
   }
  }
  for(const [id,name] of Object.entries(p.names)){
   const points=cells(p,+id),r=bounds(points)
   let best=-Infinity,label
   const clear=(x,y)=>p.cells[[x,y]]===+id&&!p.cuts[[x,y]]&&!reserved.has(String([x,y]))
   for(const [x,y] of points){
    if(!clear(x,y)||clear(x-1,y))continue
    let length=1
    while(clear(x+length,y))length++
    const score=Math.min(length*s,120)-Math.abs(y+.5-r.y-r.h/2)*2-Math.abs(x+length/2-r.x-r.w/2)
    if(score>best){best=score;label=[x+length/2,y+.5,length*s-5]}
   }
   if(label&&label[2]>15){
    const [x,y]=xy(label)
    text(name,x,y+3,Math.max(7,Math.min(11,s*.6)),gray,true,'center',label[2])
   }
  }
  for(const t of p.stairs){
   const {cx,cy}=stairBox(t),[x,y]=xy([cx,cy])
   c.save();c.translate(x,y);c.rotate(t.heading*Math.PI/2)
   box(-s,-1.5*s,2*s,3*s,'#dee7e4')
   for(let k=0;k<=8;k++)line([[-s,(k-4)*s*3/8],[s,(k-4)*s*3/8]],gray,.8)
   line([[-s,1.5*s],[-s,-1.5*s],[s,-1.5*s],[s,1.5*s]],gray,1)
   const arrival=legs.some(k=>k.arrival===t.id)
   const departure=legs.some(k=>k.l.stair?.[0]===t.id)
   if(arrival&&!departure)c.rotate(Math.PI)
   line([[0,1.2*s],[0,-1.2*s]],ink,2)
   line([[-.3*s,-.9*s],[0,-1.2*s],[.3*s,-.9*s]],ink,2)
   c.restore()
   const label=stair(t.id)+(arrival&&!departure?' LANDING':(t.rise>0?' UP':' DOWN')+(Math.abs(t.rise)>1?' '+Math.abs(t.rise):''))
   const w=Math.min(s*1.9,56)
   box(x-w/2,y-7,w,14,ink);text(label,x,y+3,8,'white',true,'center',w-2)
  }
  // Repeated sections share an alignment. Offset parallel strokes so an
  // alternate path stays visible even when it uses the same hallway.
  c.lineCap='round';c.lineJoin='round'
  const starts=new Map(),ends=new Map(),numbers=[]
  legs.forEach(({l,num,color,end},i)=>{
   const d=(i-(legs.length-1)/2)*Math.min(4,s*.45/legs.length)
   const pts=l.points.map(q=>mid(q).map(v=>v+d))
   if(end){
    const [x,y]=xy(end.end),h=end.o[0]==='h',sign=end.tiles[0][h?1:0]<end.o[1]?1:-1
    pts.push([x,y],[x+(h?0:sign*20),y+(h?sign*20:0)])
    ends.set(String(end.end),[...pts.at(-1),open.indexOf(end)+1])
   }
   line(pts,'white',5.5);line(pts,color,3.5)
   let dist=0
   for(let j=1;j<pts.length;j++){
    const [x,y]=pts[j-1],[u,v]=pts[j],len=Math.hypot(u-x,v-y)
    dist+=len
    if((dist<30&&j<pts.length-1)||len<4)continue
    c.save();c.translate((x+u)/2,(y+v)/2);c.rotate(Math.atan2(v-y,u-x))
    c.beginPath();c.moveTo(6,0);c.lineTo(-5,-5.5);c.lineTo(-5,5.5);c.closePath()
    c.fillStyle=color;c.fill();c.strokeStyle='white';c.lineWidth=1;c.stroke();c.restore()
    dist=0
   }
   const key=String(l.points[0]),offset=starts.get(key)||0
   starts.set(key,offset+1)
   const sign=pts[0][0]>306?-1:1
   numbers.push([pts[0][0]+sign*offset*17,pts[0][1],num,color])
  })
  for(const args of numbers)badge(...args)
  // Mark designated doors even if no selected route uses them.
  for(const e of open){
   if(!e.o[5]||ends.has(String(e.end)))continue
   const [x,y]=xy(e.end),h=e.o[0]==='h',sign=e.tiles[0][h?1:0]<e.o[1]?1:-1
   c.save();c.translate(x+(h?0:sign*13),y+(h?sign*13:0))
   if(!h)c.rotate(-Math.PI/2)
   text(doorNames[e.o[5]],0,3,9,gray,true,'center',Math.min(s*2,65))
   c.restore()
  }
  for(const [x,y,id] of ends.values()){
   const role=open[id-1].o[5]
   box(x-18,y-(role?11:7),36,role?22:14,rust)
   text('EXIT '+id,x,y+(role?-1:3),9,'white',true,'center')
   if(role)text(doorNames[role],x,y+8,8,'white',true,'center',33)
  }
  badge(45,base-18,legs[0]?.num||1,legs[0]?.color||green)
  text('Route start or landing',59,base-15,9,gray)
  text('→  Travel direction',192,base-15,9,gray,true)
  text('S1  Stair ID',320,base-15,9,ink,true)
  text('EXIT  Selected opening',426,base-15,9,rust,true)
  let y=base
  if(!legs.length)text('No selected route passes through this floor.',36,y+25,12,gray,true)
  for(const k of legs){
   box(36,y,540,.8,'#b5c7c1')
   badge(46,y+17,k.num,k.color)
   y+=21
   k.rows.forEach((row,i)=>{text(row,65,y,i<k.titleLines?12:10,i<k.titleLines?ink:gray,i<k.titleLines);y+=14})
   y-=5
  }
  box(36,741,540,1,ink)
  text('Planning sketch only. Check exits in person and practice together.',36,758,9,gray)
  text('NOT TO SCALE',576,758,9,gray,true,'right')
  return canvas
 }
 return {levels,render}
}

function previewEscapePDF(){
 if(!host.canExport())return
 const all=escapeList().map((r,i)=>({...r,num:i+1,issue:routeIssue(r)}))
 const selected=new Set(all.filter(r=>!r.issue))
 function choose(){
  modal('Printable escape plan','<p>One page per floor. Review room names and meeting places before sharing.</p>'+
   all.map((r,i)=>'<label class="row"><input type="checkbox" style="width:22px;height:22px;flex:none" value="'+i+'" '+(r.issue?'disabled':selected.has(r)?'checked':'')+'><span>'+r.num+' · '+esc(r.name)+(r.issue?'<br><small class="blocked">Excluded · '+esc(r.issue)+'</small>':'')+'</span></label>').join('')+
   '<small id="pdfNote" role="status"></small><button class="primary" id="previewPDF">Preview PDF</button>')
  const next=$('previewPDF')
  function update(){
   next.disabled=!selected.size
   $('pdfNote').textContent=selected.size?selected.size+' of '+all.length+' routes selected.':all.every(r=>r.issue)?'Redraw a route before exporting.':'Choose at least one route.'
  }
  $('content').querySelectorAll('input').forEach(input=>input.onchange=()=>{
   const r=all[+input.value]
   if(input.checked)selected.add(r);else selected.delete(r)
   update()
  })
  update()
  next.onclick=()=>{
   try{
    const {levels,render}=escapeSheets(all.filter(r=>selected.has(r)))
    const canvas=document.createElement('canvas')
    const file=host.escapePDF(levels,(n,i)=>render(n,i,canvas))
    let i=0
    modal('Print preview','<div id="pdfPage"></div><div class="row"><button id="prevPDF" aria-label="Previous floor">←</button><b id="pdfFloor" style="margin:auto"></b><button id="nextPDF" aria-label="Next floor">→</button></div>'+
     '<button class="primary" id="savePDF">Download PDF</button><button id="sharePDF" hidden>Share PDF</button><button id="editPDF">Choose routes</button><small id="pdfMessage" role="status"></small>')
    canvas.style.width='100%';canvas.style.display='block'
    $('pdfPage').append(canvas)
    function show(){
     render(levels[i],i,canvas)
     $('prevPDF').disabled=!i;$('nextPDF').disabled=i===levels.length-1
     $('pdfFloor').textContent=floorName(levels[i])+' · '+(i+1)+' / '+levels.length
    }
    $('prevPDF').onclick=()=>{i--;show()}
    $('nextPDF').onclick=()=>{i++;show()}
    $('editPDF').onclick=choose
    $('savePDF').onclick=()=>{
     const a=document.createElement('a')
     a.href=URL.createObjectURL(file);a.download=file.name;a.click()
     setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    }
    if(navigator.canShare?.({files:[file]})){
     $('sharePDF').hidden=false
     $('sharePDF').onclick=async()=>{
      try{await navigator.share({files:[file]})}
      catch(e){if(e.name!=='AbortError')$('pdfMessage').textContent='Sharing failed. Download the PDF instead.'}
     }
    }
    show()
   }catch(e){$('pdfNote').textContent=e.message}
  }
 }
 choose()
}
