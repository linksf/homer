'use strict';

// The modal is same-origin. Only the current frame can save, and only while
// the record it opened is still current. Never accept arbitrary window messages.
let planSession=null;
function instanceTitle(record,i){
  const obj=domainObject(record,i.objectId);
  return obj.key==='other'?obj.fields[0]||'Other record':domainLabel(obj);
}
function closeFloorPlan(refresh=true){
  if(!planSession)return;
  if(refresh&&planSession.frame.contentWindow?.canClosePlan?.()===false)return;
  const {dialog}=planSession;
  planSession=null;
  dialog.close();
  dialog.remove();
  if(refresh)showRecord();
}
function updatePlanStatus(){
  if(!planSession)return;
  planSession.status.textContent=get('status').textContent;
}
function openFloorPlan(startRoom=null,startItem=null){
  if(!state.home||planSession)return;
  ensureDomain(state);
  const dialog=make('dialog',null,'plan-editor');
  dialog.setAttribute('aria-label','Floor plan');
  const frame=make('iframe'),bar=make('div',null,'bar'),message=make('span');
  frame.title='Floor plan editor';
  const done=homeButton('Done',()=>closeFloorPlan());
  bar.append(done,message);
  dialog.append(bar,frame);
  document.body.append(dialog);
  planSession={dialog,frame,status:message,startRoom,startItem,record:state,account:generation};
  updatePlanStatus();
  dialog.oncancel=e=>{e.preventDefault();closeFloorPlan();};
  dialog.showModal();
  frame.addEventListener('load',()=>{
    if(planSession?.frame===frame)startFeatureTour('plan');
  },{once:true});
  frame.src='/floor-plan.html';
}

function planHost(win){
  const active=planSession;
  if(!active||active.frame.contentWindow!==win)return null;
  function current(){
    return active===planSession&&active.record===state&&active.account===generation;
  }
  function apply(next){
    if(!current())throw Error('Home changed. Reopen the floor plan.');
    if(!validRecord(next))throw Error('Cannot save this layout. Check the room links and available space.');
    if(new TextEncoder().encode(JSON.stringify(next)).length>800000)throw Error('Home record full. This change was not saved.');
    state=session.record=active.record=next;
    changed();
  }
  function hydrate(record,n,p){
    const mapped=new Map();
    for(const [key,ref] of Object.entries(p.rooms)){
      if(!ref)continue;
      mapped.set(ref,+key);
      p.names[key]=record.home.rooms.find(r=>r.id===ref).name;
    }
    p.domain={instances:record.domain.instances.filter(i=>mapped.has(i.roomId)).map(i=>{
      const object=domainObject(record,i.objectId);
      return {id:i.id,roomId:mapped.get(i.roomId),title:instanceTitle(record,i),
        notes:object.key==='other'?domainValues(record,i)[2]:labels[object.key],existing:true};
    })};
    return p;
  }
  return {
    startRoom:active.startRoom,startItem:active.startItem,
    unassigned(){
      return state.domain.instances.filter(i=>!i.roomId).map(i=>({id:i.id,title:instanceTitle(state,i)}));
    },
    snapshot:()=>state,
    canExport:()=>current()&&(!sharedEditor||sharedOwner),
    escapePDF(levels,renderPage){
      if(!current()||(sharedEditor&&!sharedOwner))throw Error('Reopen the plan as the home owner to export.')
      return handoffPDF(levels,'Homer-escape-plan',renderPage)
    },
    roomMeasurements(id){
      const saved=state.measures?.rooms.find(m=>m.room===id);
      if(!saved)return null;
      return {...structuredClone(saved),stale:measureReview(saved,roomGeometry(state,id)).walls};
    },
    dimensionPDF(canvas){
      if(!current()||(sharedEditor&&!sharedOwner))throw Error('Reopen the plan as the home owner to export.');
      return handoffPDF([canvas],'Homer-dimensions');
    },
    measure(id){if(current())Materials.measure(id)},
    restore:record=>{
      const copy=structuredClone(record);
      if(state.measures)copy.measures={version:1,rooms:state.measures.rooms.filter(m=>copy.home.rooms.some(r=>r.id===m.room))};
      if(state.supplies)copy.supplies=structuredClone(state.supplies);
      apply(copy);
    },
    available(n){
      const used=new Set(Object.values(state.floorPlan?.floors||{}).flatMap(f=>Object.values(f.rooms)));
      return state.home.rooms.filter(r=>!used.has(r.id)&&(!r.floor||r.floor===planFloor(n)))
        .map(({id,name,type,floor})=>({id,name,type,floor}));
    },
    read(){
      if(!state.floorPlan)return null;
      const floors=structuredClone(state.floorPlan.floors);
      for(const [n,p] of Object.entries(floors)){
        p.cells=decodeCells(p);delete p.runs;
        p.names=Object.fromEntries(Object.keys(p.rooms).map(k=>[k,'Space '+k]));
        hydrate(state,n,p);
      }
      return floors;
    },
    details(id){
      if(!current()||!domainInstance(state,id))return;
      closeFloorPlan();
      showInstanceDetails(id);
    },
    save(next,routes=state.floorPlan?.routes){
      const copy=structuredClone(state);
      if(Object.keys(next).length===1&&!Object.keys(next[0].names).length){
        delete copy.floorPlan;
        return apply(copy);
      }
      const home=copy.home;
      const store={version:1,floors:{}};
      for(const [n,p] of Object.entries(next)){
        if(+n===-1)home.basement=true;
        else home.floors=Math.max(home.floors,+n+1);
        p.rooms??={};
        for(const [k,name] of Object.entries(p.names)){
          if(!Object.hasOwn(p.rooms,k))p.rooms[k]=null;
          if(!p.rooms[k])continue;
          let r=home.rooms.find(v=>v.id===p.rooms[k]);
          if(!r){
            if(home.rooms.length>=roomLimit)throw Error('This home has reached its room limit.');
            r={id:p.rooms[k],name,type:name.slice(0,80),direction:'',floor:planFloor(n)};
            home.rooms.push(r);
          }
          if(!r.floor)r.floor=planFloor(n);
          if(r.name!==name)r.name=name;
        }
        // A new map item is a normal Other record, with the same lifecycle
        // and backup projection as an item entered in the rest of Homer.
        for(const v of p.domain.instances.filter(i=>!i.existing)){
          const index=roomIndexFromId(copy,p.rooms[v.roomId]);
          if(index===null)throw Error('Link the space to a room first.');
          const created=saveDomainInstance(copy,'other',null,[v.title,'',v.notes,'',''],index,'');
          for(const pin of p.pins)if(pin.instanceId===v.id)pin.instanceId=created.id;
        }
        for(const pin of p.pins){
          if(!pin.instanceId)continue;
          const i=domainInstance(copy,pin.instanceId),target=p.rooms[pin.room];
          if(!i||!target)throw Error('Place this item in a linked room first.');
          if(i.roomId!==target){i.roomId=target;}
        }
        store.floors[n]=encodeFloor(p);
      }
      if(routes?.length)store.routes=routes;
      copy.floorPlan=structuredClone(store);
      projectDomain(copy);
      apply(copy);
      for(const [n,p] of Object.entries(next))hydrate(copy,n,p);
    }
  };
}
