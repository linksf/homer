'use strict';
const planFields=['People living here','Outside meeting spot','Neighborhood backup meeting spot','Out-of-area contact and phone','Exit routes and reunification / pickup arrangements','Who helps children, pets or anyone needing assistance?','Medical needs, backup power and key documents','Furniture to anchor and hazards to address','Next drill and supply review'];
const gearTypes=['Smoke alarm','Carbon monoxide (CO) alarm','Carbon dioxide (CO₂) sensor','Fire extinguisher','Combination smoke / CO alarm','Other'];
const gearFields=['Device','Name or model','Exact location','Maintenance task','First or next due','Repeat every N months (0 for one time)','Replace by','Last completed'];
const stockFields=['Kit','Supply','Quantity','Stored at','Expires or rotate by','Notes / custom item and units'];
const kits=['Home','Evacuation'];
function kitTargets(people,kit){
  const days=kit==='Home'?14:3;
  return {'Water (US gal)':people*days,'Shelf-stable food (person-days)':people*days,
    'Flashlight + spare batteries':1,'Battery or crank radio':1,'First aid kit':1,
    'Hygiene kit':people,'Warm blanket':people,'Phone charger / power bank':1,
    'Manual can opener':1,'Other':0};
}
function validSafety(s){
  const strings=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>typeof v==='string');
  const date=v=>!v||domainDate(v);
  return !!s&&strings(s.plan,9)&&(!s.plan[0]||/^[1-9]\d{0,3}$/.test(s.plan[0]))&&date(s.plan[8])&&
    Array.isArray(s.gear)&&s.gear.every(g=>strings(g,8)&&gearTypes.includes(g[0])&&g[2]&&g[3]&&[4,6,7].every(i=>date(g[i]))&&/^\d{1,4}$/.test(g[5])&&+g[5]<=1200)&&
    Array.isArray(s.stock)&&s.stock.every(b=>strings(b,6)&&kits.includes(b[0])&&Object.hasOwn(kitTargets(1,b[0]),b[1])&&Number.isFinite(+b[2])&&+b[2]>0&&date(b[4]));
}
function kitCount(s,kit,item,today){
  return s.stock.reduce((sum,b)=>sum+(b[0]===kit&&b[1]===item&&(!b[4]||b[4]>=today)?Number(b[2]):0),0);
}
function safetyDates(s){
  if(!s)return [];
  const dates=[];
  const add=(date,title)=>{if(date)dates.push({date,row:[title],safety:true});};
  add(s.plan[8],'Drill and supply review');
  for(const g of s.gear){
    const where=(g[1]||g[0])+' · '+g[2];
    add(g[4],g[3]+' · '+where);add(g[6],'Replace '+where);
  }
  for(const b of s.stock)add(b[4],'Rotate '+(b[1]==='Other'?b[5]:b[1])+' · '+b[0]);
  return dates.sort((a,b)=>a.date.localeCompare(b.date));
}
function safetyData(){
  return state.safety||{plan:Array(9).fill(''),gear:[],stock:[]};
}
function saveSafety(s){
  if(!validSafety(s))throw Error('Check the dates and quantities.');
  state.safety=s;
  sheet.close();changed(true);renderEntries();
  if(!get('dashboard').hidden)renderDashboard();
}
// Build all rows before committing so an invalid location never saves a partial batch.
function gearInstances(gear,index,row,extra){
  const clean=value=>value.trim().replace(/\s+/g,' ').toLowerCase();
  const locations=[row[2],...extra].map(v=>v.trim());
  const used=new Set();
  const result=gear.slice();
  for(const [n,place] of locations.entries()){
    if(!place)throw Error('Enter a location for every device or remove the empty location.');
    const key=clean(place);
    if(used.has(key))throw Error('Use distinct locations, such as Hall east and Hall west.');
    used.add(key);
    const editing=n===0&&index>=0;
    const duplicate=gear.some((g,i)=>i!==index&&g[0]===row[0]&&clean(g[1])===clean(row[1])&&clean(g[2])===key&&clean(g[3])===clean(row[3]));
    if(duplicate&&(!editing||[0,1,2,3].some(j=>clean(gear[index][j])!==clean(row[j]))))
      throw Error('This device and task already exist at '+place+'. Specify a more precise location.');
    const device=[...row.slice(0,7),editing?gear[index][7]:''];
    device[2]=place;
    if(!device[4]&&(!device[7]||+device[5]))
      throw Error('Choose a due date for the new schedule.');
    if(editing)result[index]=device;
    else result.push(device);
  }
  return result;
}
function locationEditor(fields,first,extra,editing){
  const places=make('div',null,'device-places');
  const rooms=make('datalist');
  rooms.id='device-rooms';
  for(const room of state.home?.rooms||[])rooms.append(new Option(room.name,room.name));
  first.setAttribute('list',rooms.id);
  first.placeholder='Room or exact position';
  const add=homeButton('+ Add location',()=>{
    const line=make('div',null,'device-place');
    const input=domainInput(line,'Additional location','','text',true);
    input.setAttribute('list',rooms.id);
    input.placeholder='Room or exact position';
    extra.push(input);
    const remove=homeButton('Remove',()=>{
      extra.splice(extra.indexOf(input),1);
      line.remove();
      add.focus();
    });
    line.append(remove);places.append(line);input.focus();
  });
  fields.append(rooms,places,add,make('small',editing?
    'This device and new locations use the dates below. Other saved devices keep their schedules.':
    'Each location creates a separate device with the schedule below. You can edit each one later.'));
}
function safetyEdit(kind,index=-1,defaults=[]){
  const original=state, s=structuredClone(safetyData());
  const plan=kind==='plan', gear=kind==='gear';
  const values=plan?s.plan:s[kind][index]||defaults;
  const labels=plan?planFields:gear?gearFields:stockFields;
  const title=plan?'Emergency plan':gear?'Safety equipment':'Supply batch';
  const controls=[],extra=[];
  const {fields,form}=domainForm(title,'Save',()=>{
    if(original!==state)throw Error('The record changed. Reopen this form.');
    const row=controls.map(c=>c.value.trim());
    if(gear){
      if(row[0]==='Other'&&!row[1])throw Error('Name the device.');
      const instances=gearInstances(s.gear,index,row,extra.map(c=>c.value));
      return saveSafety({...s,gear:instances});
    }
    if(kind==='stock'&&row[1]==='Other'&&!row[5])throw Error('Include a name and unit in Notes.');
    if(plan)s.plan=row;
    else if(index<0)s[kind].push(row);
    else s[kind][index]=row;
    saveSafety(s);
  },()=>sheet.close());
  labels.slice(0,gear?7:labels.length).forEach((label,i)=>{
    const choices=plan?null:gear?i===0&&gearTypes:i===0?kits:i===1&&Object.keys(kitTargets(1,'Home'));
    let c;
    if(choices){
      c=field(fields,label,make('select'));
      for(const option of choices)c.add(new Option(option,option));
      c.value=values[i]||choices[0];
    }else if(plan&&i>0&&i<8){
      c=field(fields,label,make('textarea'));c.rows=2;c.value=values[i]||'';
    }else{
      const numeric=plan?i===0:gear?i===5:i===2;
      const date=plan?i===8:gear?i===4||i===6:i===4;
      c=domainInput(fields,label,values[i]||'',numeric?'number':date?'date':'text',numeric||(gear&&[2,3].includes(i)));
      if(numeric){c.min=gear?'0':plan?'1':'0.001';c.max=gear?'1200':plan?'9999':'999999';c.step=kind==='stock'?'0.001':'1';}
    }
    controls.push(c);
    if(gear&&i===2)locationEditor(fields,c,extra,index>=0);
  });
  if(gear){
    const preset=()=>{
      const smoke=[0,4].includes(controls[0].selectedIndex);
      controls[3].value=smoke?'Test alarm':'';
      controls[5].value=smoke?'1':'0';
    };
    if(index<0){preset();controls[0].onchange=preset;}
    fields.append(make('small','Use the device manual for service intervals and end of life. Add a separate entry for each task. CO₂ sensors do not detect carbon monoxide.'));
  }
  if(kind==='stock')fields.append(make('small','Enter one batch per date. A person-day is enough food for one person for a full day. Leave the date blank only when no rotation is needed.'));
  if(plan)fields.append(make('small','Practice Drop, Cover, and Hold On. Share your meeting points and keep a printed plan. Exports include these details.'));
  if(index>=0)form.append(homeButton(gear?'Delete this device':'Delete entry',()=>{
    if(original===state&&confirm(gear?'Delete only the device at '+values[2]+'?':'Delete this entry?')){s[kind].splice(index,1);saveSafety(s);}
  }));
  domainSheet(title,form);
}
function safetySection(){
  const s=safetyData(),today=dateToday(),people=Number(s.plan[0]);
  const section=make('section',null,'safety');
  section.dataset.section='safety';section.dataset.enabled=String(!!state.safety);
  section.classList.toggle('current',location.hash==='#safety');
  const heading=make('h2','Safety');heading.tabIndex=-1;section.append(heading);
  const panel=(title,button)=>{
    const card=make('article'),bar=make('div',null,'bar');
    bar.append(make('h3',title));if(button)bar.append(button);
    bar.className='section-head';section.append(bar,card);return card;
  };
  const alerts=safetyDates(s).filter(x=>x.date<=addMonths(today,1));
  if(alerts.length){
    const card=panel('Overdue or due within a month');
    const list=recordList('Safety check','Due');card.append(list);
    for(const a of alerts)list.append(recordRow(make('div'),a.row[0],'',a.date<today?'Overdue':displayDate(a.date),a.date<today?displayDate(a.date):'',a.date<today));
  }
  const plan=panel('Earthquake plan',homeButton(people?'Edit plan':'Start plan',()=>safetyEdit('plan'),true));
  plan.append(make('p','During shaking, Drop, Cover, and Hold On. Practice together and secure heavy furniture before a quake.'));
  if(!people)plan.append(make('p','Set your household size to calculate water and food. Add meeting places, contacts and a drill date as you go.'));
  else{
    plan.append(make('strong',s.plan.filter(Boolean).length+' of 9 fields filled'));
    s.plan.forEach((v,i)=>plan.append(make('p',planFields[i]+' · '+(i===8?displayDate(v):v||'Still needed'))));
  }
  const devices=panel('Safety equipment',homeButton('Add device',()=>safetyEdit('gear')));
  if(!s.gear.length)devices.append(make('p','Track smoke alarms, CO alarms, CO₂ sensors, extinguishers and other equipment by location.'));
  const models=new Map();
  s.gear.forEach((g,i)=>{
    const key=JSON.stringify([g[0],g[1].trim().toLowerCase()]);
    if(!models.has(key))models.set(key,[]);
    models.get(key).push(i);
  });
  for(const indices of models.values()){
    const first=s.gear[indices[0]];
    devices.append(make('h4',[first[0],first[1]].filter(Boolean).join(' · '),'device-model'));
    for(const i of indices){
      const g=s.gear[i];
      const row=make('div',null,'safety-row');
      row.append(make('strong',g[2]),
        make('p',g[3]+' · '+(g[4]?'Due '+displayDate(g[4]):'Complete')+(+g[5]?' · Every '+g[5]+' mo':'')));
      if(g[7])row.append(make('p','Last completed · '+displayDate(g[7])));
      if(g[6])row.append(make('p','Replace by · '+displayDate(g[6])));
      const actions=make('div',null,'tools');
      actions.append(homeButton('Edit',()=>safetyEdit('gear',i)));
      if(g[4])actions.append(homeButton('Done today',()=>{
        if(s!==state.safety||!confirm('Mark “'+g[3]+'” at '+g[2]+' completed today?'))return;
        const copy=structuredClone(s),item=copy.gear[i];
        item[7]=dateToday();item[4]=+g[5]?addMonths(item[7],+g[5]):'';saveSafety(copy);
      }));
      row.append(actions);devices.append(row);
    }
  }
  const supplies=panel('Emergency supplies',homeButton('Add batch',()=>safetyEdit('stock')));
  supplies.append(make('p','Plan for 1 US gallon per person daily and enough easy-to-prepare food for each day. Allow extra for pets, heat and individual needs. Rotate self-filled water every six months. Follow sealed bottle dates.'),
    make('p','Pack a seven-day supply of regular medications where possible. Use Other for each medication, pet food, infant supplies and accessibility needs. Homer suggests starter quantities for equipment. Adjust what you pack for your household.'),
    make('small','Keep the kits separate. Past-date batches are excluded. Undated batches count toward stock.'));
  for(const kit of kits){
    const card=panel(kit+(kit==='Home'?' · 14 days':' · 3 days'),homeButton('Add',()=>safetyEdit('stock',-1,[kit])));
    if(people)for(const [name,target] of Object.entries(kitTargets(people,kit))){
      if(!target)continue;
      const count=kitCount(s,kit,name,today);
      const row=make('div',null,'kit-line');
      const bar=make('progress');bar.max=target;bar.value=Math.min(target,count);bar.setAttribute('aria-label',name);
      row.append(make('span',name),make('strong',+count.toFixed(3)+' / '+target),bar);
      if(count<target)row.append(make('small','Need '+ +(target-count).toFixed(3)));
      card.append(row);
    }
    card.append(make('h4','Stored batches'));
    if(!s.stock.some(b=>b[0]===kit))card.append(make('p','No supplies logged yet.'));
    s.stock.forEach((b,i)=>{
      if(b[0]!==kit)return;
      const row=make('div',null,'safety-row');
      row.append(make('strong',[b[2]+' × '+b[1],b[3],b[5]].filter(Boolean).join(' · ')),
        make('p',b[4]?(b[4]<today?'Past date · ':'Expires / rotate · ')+displayDate(b[4]):'No date recorded',b[4]&&b[4]<today?'urgent':''),
        homeButton('Edit batch',()=>safetyEdit('stock',i)));
      card.append(row);
    });
  }
  const refs=panel('Planning references');
  for(const [name,url] of [
    ['ReadySF · Stay Box','https://media.api.sf.gov/documents/ReadySF_-_Stay_Box_checklist_-_English.pdf'],
    ['American Red Cross · Kit supplies','https://www.redcross.org/get-help/how-to-prepare-for-emergencies/survival-kit-supplies.html'],
    ['Earthquake Country Alliance · Seven steps','https://www.earthquakecountry.org/sevensteps/'],
    ['US Fire Administration · Smoke alarms','https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/']]){
    const link=make('a',name);link.href=url;link.target='_blank';link.rel='noopener';refs.append(link);
  }
  return section;
}
