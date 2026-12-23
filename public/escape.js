'use strict'
// The grid only describes the drawing. Each leg stores the actual squares
// accepted by the user so later wall changes never silently reroute a path.
const escapeList=()=>host.snapshot().floorPlan?.routes||[]
const samePoint=(a,b)=>a[0]===b[0]&&a[1]===b[1]
const stairRef=t=>[t.id,t.x,t.y,t.heading]
const sameRef=(a,b)=>a.every((v,i)=>v===b[i])
function stairEnd(t){
 const {w,h}=stairBox(t)
 return [t.x+(t.heading===3?w-1:0),t.y+(t.heading===0?h-1:0)]
}
function exits(p){
 return p.openings.flatMap(o=>{
  const [dir,n,i]=o,h=dir==='h'
  const side=(j,d)=>h?[j,n+d]:[n+d,j]
  const a=p.cells[side(i,-1)],b=p.cells[side(i,0)]
  if(!!a===!!b)return []
  return [{o,tiles:[i,i+1].map(j=>side(j,a?-1:0)),end:h?[i+1,n]:[n,i+1],
   label:openingName(o)+' · '+p.names[a||b]+' · '+(h?a?'bottom':'top':a?'right':'left')}]
 })
}
function walkGrid(p){
 const blocked=new Set(p.stairs.flatMap(footprint).map(String))
 const gaps=new Set()
 for(const [dir,n,i,type] of p.openings)if(type!=='Window'){
  gaps.add(String([dir,n,i]));gaps.add(String([dir,n,i+1]))
 }
 const free=q=>p.cells[q]&&!p.cuts[q]&&!blocked.has(String(q))
 function step([x,y],[u,v]){
  if(Math.abs(x-u)+Math.abs(y-v)!==1)return false
  return p.cells[[x,y]]===p.cells[[u,v]]||gaps.has(String(x===u?['h',Math.max(y,v),x]:['v',Math.max(x,u),y]))
 }
 function path(start,targets){
  const queue=[start],prev=new Map([[String(start),null]])
  for(const q of queue){
   if(targets.some(t=>samePoint(q,t))){
    const result=[]
    for(let k=q;k;k=prev.get(String(k)))result.push(k)
    return result.reverse()
   }
   const [x,y]=q
   for(const t of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
    if(prev.has(String(t))||!step(q,t)||!p.cells[t]||p.cuts[t])continue
    if(!free(t)&&!targets.some(k=>samePoint(k,t)))continue
    prev.set(String(t),q);queue.push(t)
   }
  }
 }
 return {free,step,path}
}
function routeIssue(r,levels=floors){
 let landing
 for(const [i,l] of r.legs.entries()){
  const p=levels[l.level],name=floorName(l.level)
  if(!p)return name+' is missing.'
  const g=walkGrid(p),points=l.points,last=points.at(-1)
  if(landing&&!samePoint(landing,points[0]))return 'Check the landing on '+name+'.'
  if(l.stair){
   const t=p.stairs.find(t=>sameRef(l.stair,stairRef(t)))
   const n=r.legs[i+1].level,other=levels[n]?.stairs.find(s=>s.id===t?.id)
   if(!t||l.level+t.rise!==n||!other||!samePoint(last,stairEnd(t)))return 'Stairs changed on '+name+'.'
   landing=stairEnd(other)
  }else if(!exits(p).some(e=>sameRef(l.exit,e.o)&&e.tiles.some(q=>samePoint(last,q))))return 'Check the exit on '+name+'.'
  if(points.some((q,j)=>(!(i&&j===0)&&!(l.stair&&j===points.length-1)&&!g.free(q))||
    (j&&!g.step(points[j-1],q))))return 'The path is blocked on '+name+'.'
 }
}
let trip=null
function routeLevel(n){
 level=n;plan=floors[n];room=+Object.keys(plan.names)[0];zoom=false;wall=null
 render()
}
function routeMenu(){
 trip=null;mode='routes';wall=null;zoom=false;render()
}
function openRoute(index,draw=false){
 const old=escapeList()[index]
 trip={index,drawing:draw,history:[],part:0,name:old?.name||'',meeting:old?.meeting??host.snapshot().safety?.plan?.[1]??'',
  legs:draw?[{level:old?.legs[0].level??level,points:[]}]:structuredClone(old.legs)}
 mode='routes';routeLevel(trip.legs[0].level)
}
function extendRoute(kind,target){
 const l=trip.legs.at(-1),g=walkGrid(plan)
 const t=kind==='stairs'?plan.stairs[target]:null,e=kind==='exit'?exits(plan)[target]:null
 if(kind==='tap'&&!g.free(target))return say('Tap a clear spot inside a room.')
 if(!l.points.length&&kind!=='tap')return say('Tap your starting point first.')
 if(t&&(trip.legs.length>=31||trip.legs.some(k=>k.stair?.[0]===t.id)))return say('Choose a different staircase or exit.')
 if(e&&e.o[3]==='Window'&&!confirm('A window may lead to a drop or be unusable. Only mark this if you have a practiced way out here. Include this window?'))return
 const goals=t?[stairEnd(t)]:e?e.tiles.filter(g.free):[target]
 const segment=l.points.length?g.path(l.points.at(-1),goals):[target]
 if(!segment)return say('No clear path on this drawing. Check doors, walls and stair access.')
 if(l.points.length&&segment.length===1&&kind==='tap')return
 if(l.points.length+segment.length>2401)return say('This path is too long. Undo a point.')
 trip.history.push({count:trip.legs.length,length:l.points.length})
 l.points.push(...segment.slice(l.points.length?1:0))
 if(t){
  l.stair=stairRef(t)
  const n=level+t.rise,other=floors[n].stairs.find(s=>s.id===t.id)
  trip.legs.push({level:n,points:[stairEnd(other)]})
  trip.part++;routeLevel(n)
  say(floorName(n)+' · Continue from the stairs.')
 }else{
  if(e)l.exit=e.o.slice(0,4)
  render()
 }
}
function routeTap(ev){
 if(!trip?.drawing||trip.legs.at(-1).exit)return
 const stair=ev.target.closest('[data-stair]')
 if(stair)return extendRoute('stairs',plan.stairs.findIndex(t=>t.id===stair.dataset.stair))
 const q=new DOMPoint(ev.clientX,ev.clientY).matrixTransform($('map').firstElementChild.getScreenCTM().inverse())
 extendRoute('tap',[Math.floor(q.x/scale),Math.floor(q.y/scale)])
}
function routeFields(){
 const l=trip.legs[0],name=trip.name||floors[l.level].names[floors[l.level].cells[l.points[0]]]+' escape'
 modal('Save escape route','<form id="escapeForm" class="stack"><label>Route name<input required maxlength="60" value="'+esc(name.slice(0,60))+'"></label><label>Outside meeting place<input maxlength="120" placeholder="e.g. Across the street by the oak" value="'+esc(trip.meeting.slice(0,120))+'"></label><small>Check each opening and practice the route together. Homer cannot verify safety.</small><button class="primary">Save route</button></form>')
 $('escapeForm').onsubmit=ev=>{
  ev.preventDefault()
  const [a,b]=ev.target.querySelectorAll('input')
  if(!a.value.trim())return a.focus()
  const all=escapeList().slice(),i=trip.index<0?all.length:trip.index
  all[i]={name:a.value.trim(),meeting:b.value.trim(),legs:trip.legs}
  $('dialog').close()
  if(saveHouse(floors,level,room,all))openRoute(i)
 }
}
function routeAction(key,val){
 switch(key){
 case 'routePDF':return previewEscapePDF()
 case 'routes':return routeMenu()
 case 'routeClose':
  if(trip?.drawing&&trip.history.length&&!confirm('Discard this route drawing?'))return
  if(trip)return routeMenu()
  mode='';return render()
 case 'routeNew':return openRoute(-1,true)
 case 'routeView':return openRoute(+val)
 case 'routeRedraw':return openRoute(trip.index,true)
 case 'routeStair':return extendRoute('stairs',+val)
 case 'routeExit':return extendRoute('exit',+val)
 case 'routeSave':return routeFields()
 case 'routePart':trip.part=+val;return routeLevel(trip.legs[trip.part].level)
 case 'routeUndo':{
  const h=trip.history.pop()
  if(!h)return
  trip.legs.length=h.count;trip.part=h.count-1
  const l=trip.legs.at(-1)
  delete l.exit;delete l.stair;l.points.length=h.length
  return routeLevel(l.level)
 }
 case 'routeDelete':{
  if(!confirm('Delete this escape route?'))return
  const all=escapeList().slice();all.splice(trip.index,1)
  if(saveHouse(floors,level,room,all))routeMenu()
 }
 }
}
function routePanel(){
 const list=escapeList(),options=exits(plan)
 const row=(a,b)=>'<div class="grid">'+a+b+'</div>'
 const back=btn('routeClose',!trip?'Back to layout':trip.drawing?'Cancel':'All routes','back')
 const note='<small>Planning only. Verify exits in person and practice together. Homer cannot check for hazards.</small>'
 let html='',hint=''
 if(!trip){
  hint='Select your starting floor above.'
  html='<h2>Escape routes</h2>'+row(back,btn('routeNew','Draw route','plus','primary',list.length>=48))
  if(host.canExport?.())html+=btn('routePDF','Export printable PDF','', 'chosen',!list.length)
  html+=list.map((r,i)=>btn('routeView:'+i,esc(r.name)+'<small class="push">'+(routeIssue(r)?'Needs review':floorName(r.legs[0].level))+'</small>','','record')).join('')
  html+='<p>Map two ways out of each room where possible. Add doors and stairs in the layout first.</p>'+note
 }else{
  const l=trip.legs[trip.part],end=options.find(e=>l.exit&&sameRef(l.exit,e.o))
  if(trip.drawing){
   hint=!l.points.length?'Tap inside a room to start.':l.exit?'Review the line before saving.':'Tap to bend the path, use stairs or choose an exit.'
   html=row(back,btn('routeUndo','Undo point','undo','',!trip.history.length))
   if(end)html+=btn('routeSave','Finish at '+esc(end.label),'','primary')
   else if(l.points.length){
    html+=plan.stairs.map((t,i)=>trip.legs.some(k=>k.stair?.[0]===t.id)?'':btn('routeStair:'+i,(t.rise>0?'Up':'Down')+' to '+floorName(level+t.rise)+' · '+esc(plan.names[t.room])+' '+arrows[t.heading],'stairs','chosen')).join('')
    html+='<b>Exterior openings</b>'+options.map((e,i)=>btn('routeExit:'+i,'Exit '+(i+1)+' · '+esc(e.label),e.o[3].toLowerCase(),'record')).join('')
    if(!options.length)html+='<small>No exterior opening here. Use stairs or return to the layout to add a door.</small>'
   }else html+='<p>Tap a starting spot, then tap along the way. The line follows the drawing through doors and passages.</p>'
  }else{
   const issue=routeIssue(trip)
   hint=issue?'Needs review · Path hidden':(trip.part+1)+' of '+trip.legs.length+' · '+(end?'Exit via '+end.label:'Take stairs to '+floorName(trip.legs[trip.part+1].level))
   html='<h2>'+esc(trip.name)+'</h2>'
   if(issue)html+='<div class="linked blocked">'+esc(issue)+' Redraw this route.</div>'
   else{
    const prev=trip.part-1,next=trip.part+1
    html+=row(prev<0?back:btn('routePart:'+prev,floorName(trip.legs[prev].level),'back'),end?btn('routeSave','Edit details','edit'):btn('routePart:'+next,floorName(trip.legs[next].level),'stairs','primary'))
    if(trip.meeting)html+='<div class="linked">Meet outside · '+esc(trip.meeting)+'</div>'
   }
   if(issue||trip.part)html+=back
   if(host.canExport?.())html+=btn('routePDF','Export printable PDF','','chosen')
   html+=row(btn('routeRedraw','Redraw','edit'),btn('routeDelete','Delete','trash','remove-room'))
  }
  html+=note
 }
 $('floor').style.opacity=trip?'1':''
 $('info').textContent=hint;$('panel').innerHTML=html
 draw()
}
function routeOverlay(s){
 if(!trip||(!trip.drawing&&routeIssue(trip)))return ''
 const l=trip.legs[trip.part],opts=exits(plan),line=l.points.map(([x,y])=>[(x+.5)*s,(y+.5)*s])
 const end=opts.find(e=>l.exit&&sameRef(l.exit,e.o))
 if(end)line.push(end.end.map(v=>v*s))
 const badge=([x,y],label,fill)=>'<g transform="translate('+x+' '+y+')"><circle r="13" fill="'+fill+'" stroke="white" stroke-width="2"/><text y="4" font-size="12" font-weight="bold" text-anchor="middle" fill="white">'+label+'</text></g>'
 let svg=''
 if(line.length){
  for(const [color,w] of [['white',9],['#006453',5]])svg+='<polyline points="'+line.join(' ')+'" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
  let distance=0
  for(let i=1;i<line.length;i++){
   const [x,y]=line[i-1],[u,v]=line[i]
   distance+=Math.hypot(x-u,y-v)
   if(distance<42)continue
   svg+='<path transform="translate('+((x+u)/2)+' '+((y+v)/2)+') rotate('+(Math.atan2(v-y,u-x)*180/Math.PI)+')" d="M-7 -8L7 0L-7 8Z" stroke="white" stroke-width="1.5" fill="#006453"/>'
   distance=0
  }
  svg+=badge(line[0],trip.part?'•':'S','#15483f')
  if(end){
   const [x,y]=line.at(-1),[u,v]=line.at(-2)
   svg+=badge([x,y],end.o[0]==='h'?(y>v?'↓':'↑'):(x>u?'→':'←'),'#a74714')
  }
  else if(line.length>1)svg+=badge(line.at(-1),l.stair?(trip.legs[trip.part+1].level>level?'↑':'↓'):'•','#006453')
 }
 let out='<g pointer-events="none">'+svg+'</g>'
 if(trip.drawing&&line.length&&!end)opts.forEach((e,i)=>{
  out+='<g data-act="routeExit:'+i+'" style="cursor:pointer">'+badge(e.end.map(v=>v*s),i+1,'#a74714')+'</g>'
 })
 return out
}
