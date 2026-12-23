'use strict';

// The outer page keeps its own record, account and pending work. Closing the
// dialog destroys the entire example browsing context, including open forms.
function openExampleHome(guided=false){
  sheet.close();
  const dialog=make('dialog',null,'plan-editor demo-frame');
  dialog.setAttribute('aria-label','Example home');
  const bar=make('div',null,'bar'),intro=make('div'),frame=make('iframe');
  intro.append(make('strong','Example home'),make('span','Changes disappear on exit'));
  bar.append(intro,homeButton('Exit demo',()=>dialog.close(),true));
  frame.title='Explore example home';
  if(guided===true)frame.addEventListener('load',()=>{
    if(dialog.open)frame.contentWindow.startHomerTour();
  },{once:true});
  frame.src='/index.html?demo=1';
  dialog.append(bar,frame);
  dialog.onclose=()=>{dialog.remove();get('settings').focus();};
  document.body.append(dialog);dialog.showModal();
}

const demoOwners=new Map();
function riveraHome(){
  const rooms=[
    ['Dining room'],['Living room'],['Entryway','Front hall'],['Kitchen'],['Home office'],
    ['Laundry room'],['Garage'],['Bedroom','Maya’s room'],['Bedroom','Leo’s room'],
    ['Hall','Upstairs landing'],['Bedroom','Primary bedroom'],['Full bathroom','Family bath'],
    ['Back yard','Back garden'],['Front yard'],['Deck','Cedar deck']
  ].map(([type,name=type],i)=>({type,name,id:'room'+i,floor:i<7?'1':i<12?'2':'outside',direction:''}));
  const home={...blank(),property:'The Rivera home',home:{floors:2,basement:false,rooms}};
  const day=offset=>shiftDay(dateToday(),offset);
  const add=(key,room,row,area='')=>saveDomainInstance(home,key,null,row,room,area);
  const pins=[];
  const machines=[
    [3,'French-door refrigerator','Harbor','FR-360','Replace water filter',6,2,14,1],
    [3,'Dishwasher','Harbor','DW-24','Clean filter basket',1,0,13,4],
    [3,'Induction range','Meridian','IR-30','Inspect cooktop seal',6,48,11,1],
    [3,'Range hood','Meridian','RH-36','Wash grease screens',2,12,11,2],
    [3,'Countertop microwave','Linden','MW-900','Clean turntable',1,16,14,3],
    [5,'Front-load washer','Cascade','W-540','Clean dispenser drawer',1,5,18,2],
    [5,'Heat pump dryer','Cascade','D-540','Inspect lint screen',1,4,20,2],
    [6,'Water heater','Clearwater','H-50','Book annual service',12,34,20,10],
    [6,'Heat pump','Northstar','HP-42','Change return air filter',3,-2,17,10],
    [6,'Garage door opener','Summit','G-750','Book door inspection',12,60,19,8],
    [1,'Air purifier','Linden','Air 240','Check filter indicator',3,21,1,9],
    [11,'Bathroom exhaust fan','Breeze','B-80','Dust fan cover',6,28,13,9],
    [10,'Ceiling fan','Breeze','CF-52','Dust blades',3,17,13,3],
    [12,'Irrigation controller','Rainpath','R-6','Review watering schedule',3,42]
  ];
  const schedules=[];
  for(const [i,[room,title,brand,model,task,months,due,x,y]] of machines.entries()){
    const item=add('equipment',room,[title,brand,model,'EX-'+(4100+i),day(-780+i*27),day(220+i*19),'','Example equipment']);
    const rule=saveDomainRule(home,item.objectId,{title:task,intervalMonths:months,source:'Example schedule',notes:'Handled by '+(i%2?'Alex':'Jordan')+' Rivera'});
    const schedule=item.schedules[0],last=day(due-months*30);
    schedule.lastCompleted=last;schedule.firstDue=schedule.nextDue=day(due);
    addInstanceLog(home,item.id,last,task+' · '+(i%2?'Alex':'Jordan'),rule.id);
    schedules.push(schedule.id);demoOwners.set(schedule.id,i%2?'alex':'jordan');
    if(x!==undefined)pins.push({id:'pin'+i,room:room<7?room+1:room-6,x:x+.5,y:y+.5,instanceId:item.id,level:room<7?0:1});
  }
  const colors=[
    [0,'Walls','Juniper mist','Eggshell','JM-18'],[1,'Walls','Warm linen','Matte','WL-04'],
    [1,'Fireplace surround','Graphite','Satin','GR-62'],[1,'Ceiling','Cloud white','Flat','CW-01'],
    [2,'Trim','Cloud white','Semi-gloss','CW-01'],[2,'Front door','Deep harbor','High gloss','DH-88'],
    [3,'Cabinets','Laurel leaf','Satin','LL-34'],[3,'Walls','Warm linen','Eggshell','WL-04'],
    [4,'Accent wall','Ink blue','Matte','IB-71'],[5,'Walls','Soft mint','Satin','SM-20'],
    [7,'Walls','Apricot glow','Eggshell','AG-23'],[8,'Walls','Sky trail','Eggshell','ST-16'],
    [9,'Trim','Cloud white','Semi-gloss','CW-01'],[10,'Walls','Hazy lavender','Matte','HL-12'],
    [11,'Walls','Sea glass','Satin','SG-15'],[6,'Workbench','Graphite','Semi-gloss','GR-62']
  ];
  for(const [room,surface,color,sheen,code] of colors)
    add('paint',room,[rooms[room].name,surface,'Cedar & Co.',color,sheen,code,day(-420+room*9),'Touch-up paint in garage cabinet B']);
  for(const [room,where,material,finish] of [[1,'Floor','White oak','Honey'],[3,'Counter','Quartz','Pearl'],[11,'Floor','Porcelain','Slate'],[5,'Floor','Vinyl plank','Driftwood']])
    add('finishes',room,[where,material,'Fieldstone',finish,'','West Tile','Extra samples on garage shelf']);
  add('utilities',6,['Water shutoff','Left of utility sink','River Water','555-0104','','Blue label']);
  add('utilities',6,['Electrical panel','North wall','Valley Electric','555-0105','','Circuit list inside panel']);
  add('parts',6,['Heat pump','Return filter','16 × 25 × 1','Northstar','RF-16','Garage shelf A']);
  add('parts',3,['Refrigerator','Water filter','Twist lock','Harbor','WF-360','Kitchen drawer']);
  add('contacts',6,['Bright Line Electric','Electrical','555-0140','crew@example.test','','Panel service']);
  add('contacts',11,['Blue Brook Plumbing','Plumbing','555-0171','service@example.test','','Bath remodel']);
  add('exterior',14,['Deck','Cedar','Clear oil',day(-310),'Rivera family','Spare boards in garage']);
  add('exterior',13,['Roof','Composite shingles','Charcoal',day(-1400),'Summit Roofing','Warranty in home binder']);
  add('other',4,['Home documents','Blue binder','Receipts and appliance warranties','','Top shelf']);
  home.supplies=[
    ['Return filters','filters',1,3,'Garage shelf A','alex',8],
    ['Refrigerator filters','cartridges',0,1,'Kitchen drawer','jordan',0],
    ['Dishwasher tablets','tablets',11,20,'High cabinet','alex'],
    ['Laundry detergent','bottles',2,1,'Laundry cabinet',''],
    ['AA batteries','packs',3,2,'Office drawer',''],
    ['LED bulbs','bulbs',4,3,'Garage shelf B',''],
    ['Air purifier filters','filters',2,1,'Hall closet','',10],
    ['Paper towels','rolls',2,6,'Laundry shelf','jordan'],
    ['Compost liners','bags',25,10,'Under kitchen sink','']
  ].map(([name,unit,stock,min,storage,claimed,task],i)=>({name,unit,storage,claimed,stock:stock*1000,min:min*1000,shared:true,schedule:schedules[task]||'',id:'supply'+i}));
  const meeting='Across the street by the big oak';
  home.safety={plan:['4',meeting,'Maple Park entrance','Aunt Lee · 555-0128','Meet at the oak. Alex and Jordan are both on the school pickup list.',
    'Alex helps Maya. Jordan helps Leo and keeps the dog’s leash by the door.','Medication list in the family binder. Spare charger in the go bag.',
    'Review upstairs bookshelves and office cabinets.',day(24)],
    gear:[['Smoke alarm','Upstairs landing'],['Smoke alarm','Front hall'],['Carbon monoxide (CO) alarm','Bedroom hall'],['Fire extinguisher','Kitchen entrance'],['Smoke alarm','Maya’s room'],['Smoke alarm','Leo’s room'],['Smoke alarm','Primary bedroom']]
      .map(([type,where],i)=>[type,'',where,'Review device checklist',day(10+i),'1',day(800+i*20),day(-20+i)]),
    stock:[['Home','Water (US gal)','48','Garage',day(95),''],['Home','Shelf-stable food (person-days)','32','Pantry',day(80),''],
      ['Home','Battery or crank radio','1','Hall closet','',''],['Home','First aid kit','1','Laundry',day(65),''],
      ['Evacuation','Flashlight + spare batteries','2','Go bags','',''],['Evacuation','Warm blanket','4','Car','',''],
      ['Evacuation','Phone charger / power bank','2','Go bags','',''],['Evacuation','Other','1','Entry bench',day(100),'Dog food'] ]};
  home.floorPlan=riveraPlan(rooms,pins,meeting);
  const g=roomGeometry(home,'room1');
  home.measures={version:1,rooms:[{room:'room1',unit:'ft',height:8,walls:[16,12,16,12],shape:g.shape,
    openings:g.openings.map(({ref},i)=>({ref,width:[3,4,4][i],height:[7,4,7.75][i]}))}]};
  return home;
}
function riveraPlan(rooms,pins,meeting){
  const floors={};
  for(const n of [0,1]){
    const cells={},links={};
    for(let y=0;y<12;y++)for(let x=0;x<(n?16:22);x++){
      const id=x<6?(y<6?1:2):x<10?3:x<16?(y<6?4:5):(y<6?6:7);
      cells[[x,y]]=id;links[id]=rooms[(n?7:0)+id-1].id;
    }
    const openings=[['v',6,3,'Door'],['v',6,8,'Door'],['v',10,3,'Door'],['v',10,8,'Door'],['h',0,2,'Window'],['h',12,2,'Window'],['h',12,12,'Window']];
    if(!n)openings.push(['h',12,7,'Door','','front'],['h',0,12,'Door','','back'],['v',16,2,'Door'],['h',6,18,'Door'],['v',22,2,'Door','','side'],['h',6,2,'Passage']);
    else openings.push(['h',0,12,'Window']);
    const markers=pins.filter(p=>p.level===n).map(({level,...pin})=>pin);
    if(!n)markers.push({id:'water',room:7,x:17.5,y:7.5,title:'Water shutoff',notes:'Beside utility sink'});
    floors[n]=encodeFloor({rooms:links,cells,cuts:{},openings,pins:markers,independent:!!n,
      stairs:[{id:'mainstairs',x:7,y:2,room:3,rise:n?-1:1,heading:n?2:0}]});
  }
  const routes=[['Maya',3],['Leo',8]].map(([name,y])=>({name:name+'’s room to front door',meeting,legs:[
    {level:1,points:[...[2,3,4,5,6].map(x=>[x,y]),...Array.from({length:y-2},(_,i)=>[6,y-i-1]),[7,2]],stair:['mainstairs',7,2,2]},
    {level:0,points:Array.from({length:8},(_,i)=>[7,i+4]),exit:['h',12,7,'Door']}]}));
  routes.push({name:'Kitchen to back door',meeting,legs:[{level:0,points:[[12,4],[12,3],[12,2],[12,1],[12,0]],exit:['h',0,12,'Door']}]});
  return {version:1,floors,routes};
}

// Serve the normal household screens from a new in-memory board on each visit.
function riveraHousehold(){
  const people={
    alex:{name:'Alex Rivera',role:'owner'},jordan:{name:'Jordan Rivera',role:'editor'},
    maya:{name:'Maya Rivera',role:'member',child:true},leo:{name:'Leo Rivera',role:'member',child:true}
  };
  const day=n=>shiftDay(dateToday(),n);
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const board={home:uid,title:'Rivera household',role:'owner',personal:true,people,zone,items:[],series:[]};
  const now=()=>Math.floor(Date.now()/1000);
  const rooms=()=>Object.fromEntries(state.home.rooms.map(r=>[r.id,r.name]));
  function log(item,note=''){
    item.updated=now();item.version++;
    item.location=rooms()[item.room]||'Whole home';
    item.assignee=people[item.assigned]?.name||'';
    item.dueAt=item.due&&item.clock?Date.parse(item.due+'T'+item.clock)/1000:0;
    item.history.push({at:item.updated,actor:people[uid].name,status:item.status,assignee:item.assignee,due:item.due,note});
  }
  function work(data){
    if(!data.series&&people[data.assigned]?.child)throw Error('Choose an adult for this task.');
    const item={id:domainId(),priority:'Normal',status:data.assigned?'Assigned':'New',kind:'Task',reporter:uid,
      version:0,history:[],notes:[],clock:'',...data};
    log(item,data.note);board.items.push(item);return item;
  }
  function turns(r){
    if(!r.order.length||!Number.isInteger(r.interval)||r.interval<1||r.interval>52)throw Error('Choose an assignee and an interval from 1 to 52.');
    if(!domainDate(r.first))throw Error('Choose a start date.');
    const result=[];
    let date=r.first;
    for(let i=0;i<3;i++){
      if(r.unit==='week'&&!r.flex){
        if(!r.days.some(n=>Number.isInteger(n)&&n>=0&&n<7))throw Error('Choose at least one weekday.');
        const weekday=d=>(new Date(d+'T12:00:00Z').getUTCDay()+6)%7;
        while(!r.days.includes(weekday(date))||Math.floor(((Date.parse(date)-Date.parse(r.first))/86400000+weekday(r.first))/7)%r.interval)date=shiftDay(date,1);
      }
      result.push({due:date,clock:r.clock,assigned:r.order[i%r.order.length]});
      date=r.unit==='month'?addMonths(date,r.interval):shiftDay(date,r.unit==='week'&&!r.flex?1:r.interval*(r.unit==='week'?7:1));
    }
    return result;
  }
  function schedule(r){
    const next=turns(r);
    board.series=board.series.filter(s=>s.id!==r.id);
    board.items=board.items.filter(i=>i.series!==r.id||i.status==='Resolved');
    board.series.push({...r,start:r.first,state:'active',version:1});
    for(const turn of next)work({...turn,kind:'Chore',series:r.id,title:r.title,room:r.room,instructions:r.instructions});
  }
  for(const [title,room,order,offset,clock,instructions,unit] of [
    ['Set the table',0,['maya','leo'],0,'17:45','Put out four napkins, plates and forks.','day'],
    ['Put away games',1,['leo'],0,'18:30','Return games to the low shelves.','day'],
    ['Water the herbs',3,['maya'],1,'08:00','Check the basil and mint by the window.','week'],
    ['Sort clean socks',5,['leo','maya'],2,'16:30','Pair socks and put them in the family baskets.','week'],
    ['Take out recycling',6,['alex','jordan'],0,'19:00','Roll the blue cart to the curb.','week'],
    ['Change bed linens',10,['jordan','alex'],3,'10:00','Put the spare set on before washing.','week']
  ]){
    const first=day(offset);
    schedule({id:domainId(),title,room:'room'+room,order,first,clock,instructions,unit,interval:1,mode:order.length>1?'rotate':'fixed',days:[(new Date(first+'T12:00').getDay()+6)%7]});
  }
  work({title:'Pick up filters and dishwasher tablets',room:'room6',assigned:'alex',due:day(1)});
  work({title:'Check the kitchen faucet drip',kind:'Repair',room:'room3',assigned:'jordan',due:day(2),note:'A few drops collect under the handle overnight.'});
  work({title:'Heat pump service visit',kind:'Appointment',room:'room6',assigned:'jordan',due:day(4),clock:'10:30'});
  const deck=work({title:'Measure deck for replacement boards',room:'room14',assigned:'alex',due:day(3)});
  const projects=[{id:'deck',version:1,title:'Refresh the cedar deck',goal:'Replace two worn boards and refresh the finish before the family picnic.',
    room:'room14',linked:['room12'],budget:65000,status:'In progress',start:day(-8),target:day(25),work:[deck.id],
    milestones:[{phase:'Plan',title:'Choose a finish',due:day(-5),done:true},{phase:'Build',title:'Fit replacement boards',due:day(10),done:false}],
    orders:[{id:'wood',vendor:'Maple Lumber',category:'Materials',amount:18200,paid:10000,refunded:0,date:day(-2)}],ledger:[]}];
  function summarize(p){
    const total=p.orders.reduce((v,o)=>v+o.amount-o.refunded,0),paid=p.orders.reduce((v,o)=>v+o.paid-o.refunded,0);
    p.totals={paid,available:p.budget-total,outstanding:total-paid};
    p.nextMilestone=p.milestones.filter(m=>!m.done).sort((a,b)=>a.due.localeCompare(b.due))[0];
    return p;
  }
  function projectAction(d){
    if(d.action==='projects')return {projects:projects.map(summarize)};
    if(d.action==='newProject')projects.push({id:d.id,work:d.item?[d.item]:[],budget:d.budget,milestones:[],orders:[],ledger:[],status:'Planning',version:0});
    const p=projects.find(p=>p.id===d.id);
    if(!p)return null;
    const order=p.orders.find(o=>o.id===d.order);
    switch(d.action){
      case 'newProject':case 'editProject':
        for(const k of ['room','title','goal','linked','start','target'])p[k]=d[k];break;
      case 'milestone':p.milestones.push({title:d.title,phase:d.phase,due:d.due,done:false});break;
      case 'toggleMilestone':p.milestones[d.index].done=!p.milestones[d.index].done;break;
      case 'linkWork':if(!p.work.includes(d.item))p.work.push(d.item);break;
      case 'projectStatus':
        p.status=d.status;
        for(const entry of d.records||[]){
          if(domainKey(entry.section))saveDomainInstance(state,entry.section,null,entry.values,roomIndexFromId(state,entry.room),'');
          else (state.rows[entry.section]??=[]).push(entry.values);
        }
        if(d.records?.length)domainCommit();
        break;
      case 'order':p.orders.push({id:d.order,vendor:d.vendor,category:d.category,date:d.date,amount:d.amount,paid:d.paid,refunded:0});break;
      case 'payment':order.paid+=d.amount;break;
      case 'refund':order.refunded+=d.amount;break;
      case 'budget':p.budget=d.budget;break;
    }
    if(['order','payment','refund','budget'].includes(d.action))p.ledger.push({...d,at:now(),actor:uid});
    return summarize(p);
  }
  function request(d){
    const {action,id}=d;
    board.rooms=rooms();
    for(const entry of [...board.series,...board.items])entry.location=board.rooms[entry.room]||'Whole home';
    const item=board.items.find(i=>i.id===id),supply=state.supplies.find(s=>s.id===id);
    const active=board.items.filter(i=>!i.paused&&i.status!=='Resolved');
    switch(action){
      case 'list':return {homes:[{home:uid,title:board.title,role:'owner',personal:true}],offers:[]};
      case 'board':return board;
      case 'day':return {...board,items:active.filter(i=>d.scope==='household'||i.assigned===(d.scope==='mine'?uid:''))};
      case 'week':return {...board,items:active,people:Object.fromEntries(Object.entries(people).map(([k,v])=>[k,v.name]))};
      case 'shopping':return {revision:1,items:state.supplies.filter(s=>s.shared&&supplyNeeded(s)).map(s=>({...s,needed:supplyNeeded(s)}))};
      case 'claim':case 'release':case 'receive':
        if(action==='receive')receiveUnits(supply,d.quantity);
        else supply.claimed=action==='claim'?uid:'';
        domainCommit();return {};
      case 'preview':return {turns:turns(d)};
      case 'schedule':schedule(d);return {};
      case 'pause':case 'resume':case 'end':
        if(action==='end')board.series=board.series.filter(r=>r.id!==id);
        else board.series.find(r=>r.id===id).state=action==='pause'?'paused':'active';
        for(const i of board.items.filter(i=>i.series===id&&i.status!=='Resolved')){
          if(action==='end')i.status='Resolved';
          i.paused=action==='pause';
        }
        return {};
      case 'create':{
        const {project,...data}=d;
        const created=work(data);
        if(project)projects.find(p=>p.id===project).work.push(created.id);
        return {};
      }
    }
    if(!item){
      const result=projectAction(d);
      if(result)return result;
      throw Error('This action is unavailable in the example home.');
    }
    switch(action){
      case 'complete':case 'skip':case 'declineRequest':case 'duplicate':
        item.status='Resolved';item.completedBy=uid;item.automatic=action==='skip';
        if(action==='duplicate')item.duplicateOf=d.target;break;
      case 'reopen':case 'undo':item.status=item.assigned?'Assigned':'New';break;
      case 'beginWork':item.status='In progress';break;
      case 'update':
        if(!item.series&&people[d.assigned]?.child)throw Error('Choose an adult for this task.');
        item.assigned=d.assigned;item.due=d.due;item.clock=d.clock||item.clock;
        item.status=d.status||(d.assigned?'Assigned':'New');break;
      case 'swap':item.swap=d.target;break;
      case 'acceptSwap':item.assigned=uid;item.swap='';break;
      case 'cancelSwap':item.swap='';break;
      case 'convertTask':item.asTask=true;break;
      case 'privateNotes':return {notes:item.notes};
      case 'addPrivateNote':item.notes.unshift({actor:people[uid].name,at:now(),text:d.note});return {};
      default:throw Error('This action is unavailable in the example home.');
    }
    log(item,d.note);return {};
  }
  return {people,owner:schedule=>demoOwners.get(schedule.id)||uid,invoke:async data=>({data:structuredClone(request(data))})};
}

if(demoMode){
  document.body.classList.add('example-home');
  state=riveraHome();
  if(!validRecord(state))throw Error('Example home did not pass validation.');
  session={record:state,revision:0,pending:false};
  uid='alex';authReady=cloudChecked=true;cloudPhase='ready';
  window.HomerDemo=riveraHousehold();
  get('maintenance-overview').querySelector('p').textContent='Changes last until you exit the demo.';
  get('household').hidden=false;
  get('account').onclick=()=>HomerHouse.demoPeople();
  get('account').title='Alex Rivera · Demo household';
  get('account').setAttribute('aria-label',get('account').title);
  get('account').textContent='AR';get('account').classList.add('signed-in');
  status('Exploring as Alex Rivera');
  showRecord();
  window.dispatchEvent(new Event('homer-account-ready'));
}else{
  get('demo-home').prepend(icon('house'));
  get('demo-home').onclick=()=>openExampleHome();
  const url=new URL(location.href);
  if(url.searchParams.get('demo')==='1'){
    const guided=url.searchParams.get('tour')==='1';
    url.searchParams.delete('demo');
    if(guided)url.searchParams.delete('tour');
    history.replaceState(null,'',url);
    openExampleHome(guided);
  }
}
