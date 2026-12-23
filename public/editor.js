
'use strict';
const dateLabels = ['Date applied', 'Installed / purchased', 'Warranty ends', 'Last completed', 'Exact due date', 'Service date'];
function displayDate(value) {
  // Preserve the calendar day without converting through a time zone.
  return typeof value === 'string' ? value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$2-$3-$1') : value;
}

function displayField(label, value) {
  return dateLabels.includes(label) ? displayDate(value) : value;
}

const sections={
paint:['Paint & finishes','Record each surface separately. A photo of the tint label can help a paint shop reproduce a custom mix.',['Room or exterior area','Surface','Brand & product line','Color name & code','Sheen','Base / tint formula or label photo link','Date applied','Leftover paint location']],
equipment:['Appliances & equipment','Copy the model and serial directly from the rating plate. Include heating, cooling and water-heating equipment here.',['Appliance or equipment','Manufacturer','Full model number','Serial number','Installed / purchased','Warranty ends','Manual or receipt location / link','Service contact']],
schedule:['Maintenance calendar','Review dated maintenance across your home. Create shared rules from an object and complete individual tasks to update each instance’s next due date.',['Task','Equipment / location','Manual reference / interval source','Last completed','Repeat every (months)','Exact due date','Part / service notes']],
services:['Service history','Add one entry per visit or repair so the next person can see what was done.',['Service date','Equipment / area','Work performed','Provider & contact','Parts / part numbers','Cost','Invoice location / link','Follow-up']],
parts:['Filters & replacement parts','Record the specification you need when standing in the hardware aisle.',['Equipment / location','Part or consumable','Size / rating','Manufacturer & part number','Supplier / link','Spare storage location']],
utilities:['Utilities & shutoffs','Record where to find each control, including shared building controls and the person who has access.',['Utility or control','Area served','Exact location','Access contact','Provider / service phone','Map or photo reference']],
finishes:['Flooring, tile & fixtures','Keep the details needed to match a damaged tile, grout joint, faucet cartridge or cabinet pull.',['Room / surface','Material or fixture','Brand / collection','Color / finish','SKU / size / grout code','Supplier','Spare material location']],
exterior:['Roof, exterior & grounds','Track roof coverings, siding, gutters, drainage, decks and irrigation by area.',['Component','Material / product','Installed / repaired','Installer & contact','Warranty / document location','Inspection notes']],
contacts:['Contacts & documents','Keep track of permits, warranties, receipts, service providers and building management.',['Contact or document','Trade / purpose','Applies to','Phone / email','File location / link','Reference number']],
other:['Other home records','Use this space for anything particular to your home.',['Item / topic','Location','Details','Reference / link','Follow-up']]};
let state;
const get=id=>document.getElementById(id);
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};

function nextDate(row){
 if(row[5])return row[5];
 if(!row[3]||!/^\d+$/.test(row[4]||'')||Number(row[4])<1)return '';
 const [year,month,day]=row[3].split('-').map(Number);
 const end=new Date(0);end.setUTCFullYear(year,month-1+Number(row[4])+1,0);
 if(!Number.isFinite(+end)||end.getUTCFullYear()>9999)return '';
 end.setUTCDate(Math.min(day,end.getUTCDate()));return end.toISOString().slice(0,10);
}
function showRecord(){
ensureDomain(state);
if (entryEditor?.record !== state) entryEditor = null;
showHome();
const prop=get('property');prop.value=state.property;get('printProperty').textContent=state.property;prop.oninput=()=>{state.property=prop.value;get('printProperty').textContent=prop.value;changed()};
refreshSectionChoices();
renderEntries();
syncNavigation();
refreshReminders();
}
function refreshSectionChoices(){
get('choices').replaceChildren();
for(const [key,[name]] of Object.entries(sections)){
 const label=make('label',null,'choice'),box=make('input');box.type='checkbox';box.checked=state.selected.includes(key);box.onchange=()=>{state.selected=box.checked?[...state.selected,key]:state.selected.filter(v=>v!==key);changed();renderEntries()};label.append(box,document.createTextNode(' '+name));get('choices').append(label);
}
}
get('print').onclick=()=>window.print();

let entryEditor = null;
const entryNames = {paint: 'paint', equipment: 'appliance or equipment', schedule: 'task', services: 'service visit',
  parts: 'part', utilities: 'utility or shutoff', finishes: 'flooring or fixture', exterior: 'exterior item',
  contacts: 'contact or document', other: 'other record'};

function choiceField(parent, label, options, initial, prompt = 'Choose an option', customName = label) {
  const entries = options.map(option => Array.isArray(option) ? option : [option, option]);
  // Use a reserved value for the write-in control. Room and exterior keys are distinct.
  const other = '\u0000other';
  const select = field(parent, label, make('select'));
  const custom = field(parent, 'Other · ' + customName, make('input'));
  const update = () => {
    custom.parentElement.hidden = select.value !== other;
    custom.required = select.value === other;
  };
  select.onchange = update;
  function set(value) {
    const key = entries.some(([key]) => key === value) ? value : other;
    select.value = value ? key : '';
    custom.value = select.value === other ? value : '';
    update();
  }
  function showSuggestions(suggestions = []) {
    const selected = select.value;
    const suggested = new Set(suggestions);
    const remaining = entries.filter(([key]) => !suggested.has(key));
    select.replaceChildren(new Option(prompt, ''));
    function addOptions(parent, choices) {
      for (const [key, title] of choices) parent.append(new Option(title, key));
    }
    if (suggested.size) {
      const common = make('optgroup');
      common.label = 'Common for this room';
      addOptions(common, suggestions.map(value => [value, value]));
      const rest = make('optgroup');
      rest.label = 'All other equipment';
      addOptions(rest, remaining);
      select.append(common, rest);
    } else {
      addOptions(select, remaining);
    }
    select.add(new Option('Other…', other));
    select.value = selected;
    update();
  }
  showSuggestions();
  set(initial);
  return {select, set, showSuggestions, setCustom: value => {
    select.value = other;
    custom.value = value;
    update();
  }, read: () => select.value === other ? custom.value.trim() : select.value};
}

function roomChoices() {
  const rooms = state.home?.rooms || [];
  return rooms.map((room, index) => {
    const duplicate = rooms.some((other, i) => other.name === room.name && index !== i);
    const floor = floorOptions(state.home).find(([value]) => value === room.floor)?.[1];
    const suffix = [room.floor ? floor : '', room.direction, 'Room ' + (index + 1)].filter(Boolean).join(' · ');
    return ['room:' + index, duplicate ? room.name + ' (' + suffix + ')' : room.name];
  });
}

function locationField(parent, paint, room, value) {
  const rooms = roomChoices();
  const areas = paint ? exteriorAreas.map(area => ['area:' + area, area]) : [];
  const control = choiceField(parent, paint ? 'Room or exterior area (optional)' : 'Room (optional)',
    [...rooms, ...areas], room !== null ? 'room:' + room : exteriorAreas.includes(value) && paint ? 'area:' + value : '',
    'Leave unassigned', paint ? 'enter an area' : 'enter a location');
  if (room === null && value && !(paint && exteriorAreas.includes(value))) control.setCustom(value);
  const read = () => {
    const selected = control.select.value;
    // Read the select separately so a write-in can never be mistaken for a room key.
    if (rooms.some(([key]) => key === selected)) return {room: Number(selected.slice(5)), area: ''};
    if (areas.some(([key]) => key === selected)) return {room: null, area: selected.slice(5)};
    return {room: null, area: control.read()};
  };
  return {read, select: control.select};
}

function textEntryField(parent, label, initial, type = 'text') {
  const input = field(parent, label, make('input'));
  input.type = type;
  // Keep an unrecognized legacy date visible and editable.
  input.value = initial;
  if (initial && input.value !== initial) {
    input.type = 'text';
    input.value = initial;
  }
  return {set: value => { input.value = value; }, read: () => input.value.trim()};
}

function startEntry(key, index, room, scope, objectId=null) {
  if(index===null && state.home && ['schedule','services'].includes(key)) {
    showInstanceChooser(key,room);
    return;
  }
  entryEditor = {record: state, key, index, room, scope, objectId};
  renderEntries();
  const heading = get('entry-form-heading');
  heading?.focus();
  heading?.scrollIntoView?.({block: 'start'});
}

function addEntryMenu(parent, room, scope) {
  parent.replaceChildren();
  const label = make('label', 'What would you like to add?', 'field');
  const select = make('select');
  select.add(new Option('Choose a record type', ''));
  for (const [key, [name]] of Object.entries(sections)) select.add(new Option(name, key));
  label.append(select);
  const add = homeButton('Add record', () => startEntry(select.value, null, room, scope), true);
  add.disabled = true;
  select.onchange = () => { add.disabled = !select.value; };
  parent.append(label, add);
}

function entryForm(draft) {
  const {key, index, room, scope} = draft;
  const [,, labels] = sections[key];
  const editing = index !== null;
  const values = editing ? entryValues(state, key, index) : [];
  let baseId = draft.objectId || (domainKey(key) && editing ? domainEntry(state,key,index)?.objectId : null);
  if(!editing && baseId) {
    const object=domainObject(state,baseId);
    if(object) object.fields.forEach((value,i)=>{values[i]=value;});
  }
  const link = editing ? entryLink(state, key, index) : null;
  const form = make('form', null, 'entry-form');
  const heading = make('h3', (editing ? 'Edit ' : 'Add ') + entryNames[key]);
  heading.id = 'entry-form-heading';
  heading.tabIndex = -1;
  form.append(heading);
  const grid = make('div', null, 'grid');
  const paint = key === 'paint';
  const location = locationField(grid, paint, room, room === null ? (paint ? values[0] : link?.area) || '' : '');
  const fields = labels.map((label, i) => {
    if (paint && i === 0) return null;
    if(domainKey(key)&&domainFields[key].shared.includes(i))label+=' (shared)';
    const options = (paint && i === 7)
      ? [...new Set(['Garage', 'Basement', 'Utility room', 'Storage closet', 'Shed', ...(state.home?.rooms.map(room => room.name) || [])])]
      : optionsBySection[key]?.[i];
    if (options) return choiceField(grid, label, options, values[i] || '');
    const date = dateLabels.includes(label);
    return textEntryField(grid, label, values[i] || '', date ? 'date' : 'text');
  });
  if (key === 'equipment') {
    const updateEquipment = () => {
      const selectedRoom = state.home?.rooms[location.read().room];
      fields[0].showSuggestions(suggestedEquipment(selectedRoom));
    };
    updateEquipment();
    location.select.addEventListener('change', updateEquipment);
  }
  if (domainKey(key)) {
    const objects=(state.domain?.objects||[]).filter(object=>object.key===key);
    const label=make('label','Shared object','field');
    const select=make('select');
    select.add(new Option('Create a new object',''));
    for(const object of objects)select.add(new Option(domainLabel(object),object.id));
    select.value=baseId||'';
    select.onchange=()=>{
      baseId=select.value||null;
      const object=domainObject(state,baseId);
      if(object)domainFields[key].shared.forEach(i=>fields[i].set(object.fields[i]));
    };
    label.append(select);
    form.append(label,make('p','Shared information can be reused. Changing it here creates a separate object rather than altering other instances.'));
  }
  const actions = make('div', null, 'tools');
  const save = make('button', 'Save ' + (paint ? 'paint' : 'record'), 'primary');
  save.type = 'submit';
  const close = () => {
    entryEditor = null;
    renderEntries();
    const pane = scope === 'room' ? get('room-inventory') : get('records');
    const target = pane?.querySelector('[data-section="' + key + '"] button') || get('room-add')?.querySelector('select');
    target?.focus();
    if(scope==='general') window.scrollTo(0,0);
  };
  actions.append(save, homeButton('Cancel', close));
  if(key==='schedule'&&editing){
    SkillWork.link(actions,SkillWork.match(values[0],values[1]),{label:'task',go:()=>{
      const active=document.querySelector('.entry-form');
      active?.scrollIntoView({block:'center'});
    }});
  }
  const scanner = key === 'equipment' ? applianceScanner(form,draft,fields,save) : null;
  form.append(grid);
  if (scanner) form.append(scanner.review);
  form.append(actions);
  form.onsubmit = event => {
    event.preventDefault();
    const place = location.read();
    const next = fields.map(control => control?.read() || '');
    if(domainKey(key)&&state.home?.rooms.length && place.room===null && !(editing && room===null)) {
      location.select.setCustomValidity('Choose the room containing this instance.');
      location.select.reportValidity();
      location.select.setCustomValidity('');
      return;
    }
    if(domainKey(key)&&!domainFields[key].shared.some(i=>next[i]?.trim())) {
      form.querySelector('.entry-validation')?.remove();
      const error=make('p','Enter at least one shared object attribute.','entry-validation domain-error');
      error.setAttribute('role','alert');actions.before(error);
      return;
    }
    if (paint) next[0] = place.area;
    const destination = index ?? (state.rows[key]?.length || 0);
    const tasks = scanner ? scanner.tasks() : [];
    if (!tasks || tasks.length && !confirmScanRules(state,index,next,place,baseId,tasks)) return;
    const practiced=key==='schedule'&&editing&&domainDate(next[3])&&next[3]<=dateToday()&&next[3]!==values[3];
    const instance = saveInventoryEntry(key, destination, next, place.room, place.area, baseId);
    if (tasks.length) addScanRules(state,instance,tasks);
    refreshSectionChoices();
    changed();
    close();
    if(practiced)SkillWork.prompt(SkillWork.match(next[0],next[1]),{date:next[3]});
  };
  return form;
}

function entryCard(key, index, scope) {
  const row = entryValues(state, key, index);
  const room = assignedRoom(state, key, index);
  const roomName = state.home?.rooms[room]?.name || entryLink(state, key, index)?.area;
  const [, , labels] = sections[key];
  const card = make('article', null, 'entry-card');
  const grid = make('dl', null, 'grid entry-values');
  function display(label, value) {
    if (!value) return;
    const pair = make('div');
    pair.append(make('dt', label), make('dd', value));
    grid.append(pair);
  }
  if (key !== 'paint') display('Room or area', roomName);
  labels.forEach((label, i) => display(label, displayField(label, row[i])));
  if (!grid.children.length) grid.append(make('div', 'No details entered.'));
  card.append(grid);
  const instance=domainKey(key)?domainEntry(state,key,index):null;
  if(instance)card.append(make('p', (instance.schedules.length?instance.schedules.length+' maintenance task'+(instance.schedules.length===1?'':'s'):'No maintenance tasks')+' · '+instance.logs.length+' logs','instance-meta'));
  if (key === 'schedule' && nextDate(row)) card.append(make('p', 'Next due · ' + displayDate(nextDate(row)), 'next'));
  const actions = make('div', null, 'tools');
  actions.append(homeButton('Edit', () => startEntry(key, index, room, scope)));
  if(key==='schedule'){
    card.dataset.learningRef='legacy-'+index;
    SkillWork.task(actions,SkillWork.match(row[0],row[1]),card.dataset.learningRef);
  }
  if(instance)actions.append(homeButton('Maintenance & logs',()=>showInstanceDetails(instance.id)));
  if(!instance && ['schedule','services'].includes(key) && state.domain?.instances.length) actions.append(homeButton('Link to instance',()=>linkLegacyEntry(key,index)));
  actions.append(homeButton('Remove', () => {
    if (!confirm(instance?'Remove this instance and its schedules and history? The shared object will remain.':'Remove this entry from the home record?')) return;
    if(instance)removeDomainInstance(state,instance.id);
    else {state.rows[key].splice(index, 1);state.inventory?.links[key]?.splice(index, 1);}
    entryEditor = null;
    changed();
    renderEntries();
  }));
  card.append(actions);
  return card;
}

function renderEntrySections(parent, scope, room = null) {
  parent.replaceChildren();
  const draft = entryEditor?.scope === scope ? entryEditor : null;
  for (const [key, [name, help]] of Object.entries(sections)) {
    const indices = (state.rows[key] || []).flatMap((_, index) =>
      scope === 'general' || assignedRoom(state, key, index) === room ? [index] : []);
    const domainTasks=key==='schedule'?calendarEntries(state).filter(item=>scope==='general'||roomIndexFromId(state,item.instance.roomId)===room):[];
    const domainLogs=key==='services'?(state.domain?.instances||[]).filter(item=>scope==='general'||roomIndexFromId(state,item.roomId)===room).flatMap(instance=>instance.logs.map(log=>({instance,log}))):[];
    if (scope === 'room' && !indices.length && !domainTasks.length && !domainLogs.length && draft?.key !== key) continue;
    const section = make('section');
    section.dataset.section = key;
    if (scope === 'general') section.classList.toggle('current',location.hash === '#' + key);
    const heading = make(scope === 'room' ? 'h3' : 'h2', name);
    if (scope === 'general') {
      section.dataset.enabled = String(state.selected.includes(key) || draft?.key === key);
      heading.tabIndex = -1;
    }
    const headingBlock = make('div', null, 'page-heading');
    headingBlock.append(heading);
    if (scope === 'general') headingBlock.append(make('p', help, 'intro'));
    section.append(headingBlock);
    const safetyTasks=key==='schedule'&&scope==='general'?safetyDates(state.safety):[];
    for(const task of safetyTasks){
      section.append(homeButton(displayDate(task.date)+' · '+task.row[0],()=>navigateTo('safety')));
    }
    if (!safetyTasks.length && !indices.length && !domainTasks.length && !domainLogs.length && draft?.key !== key) section.append(make('p', 'No entries yet.', 'empty'));
    if(domainKey(key)&&scope==='general')headingBlock.append(homeButton('Object catalogue',()=>showObjectCatalogue(key)));
    for(const item of domainTasks)section.append(scheduleCard(item));
    for(const item of domainLogs)section.append(logCard(item));
    if(indices.length&&['schedule','services'].includes(key))section.append(make('p','Unlinked legacy records — link these to an instance when the correct equipment or surface is known.','intro'));
    if (draft?.key === key && draft.index === null) section.append(entryForm(draft));
    for (const index of indices) section.append(draft?.key === key && draft.index === index ? entryForm(draft) : entryCard(key, index, scope));
    if (draft?.key !== key) {
      const add = homeButton('Add ' + entryNames[key], () => startEntry(key, null, room, scope), true);
      add.prepend(icon('plus'));
      headingBlock.append(add);
    }
    parent.append(section);
  }
  if (scope === 'room' && !parent.children.length) parent.append(make('p', 'No records assigned to this room yet.'));
}

function renderEntries() {

  renderEntrySections(get('records'), 'general');
  get('records').append(safetySection());
  const roomPane = get('room-inventory');
  if (roomPane) {
    addEntryMenu(get('room-add'), activeRoomIndex, 'room');
    renderEntrySections(roomPane, 'room', activeRoomIndex);
  }
}
