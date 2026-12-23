'use strict';

const commonRooms = [
  'Living room', 'Kitchen', 'Dining room', 'Laundry room', 'Family room',
  'Home office', 'Pantry', 'Entryway', 'Mudroom', 'Utility room', 'Storage room',
  'Sunroom', 'Workshop', 'Bonus room',
];
const roomDirections = ['North', 'South', 'East', 'West'];
const roomLimit = 500;
const homeDefaults = {
  floors: 1, basement: false, bedrooms: 0, fullBaths: 0, halfBaths: 0,
  frontYard: false, backYard: false, garage: false,
};
let homeRecord, homeDraft, activeRoomIndex;
let sequentialRoomEdit = false;

function floorOptions(home) {
  const options = [['', 'Choose a location']];
  for (let floor = 1; floor <= home.floors; floor++) {
    options.push([String(floor), floor === 1 ? 'First floor (ground level)' : 'Floor ' + floor]);
  }
  if (home.basement) options.push(['basement', 'Basement']);
  options.push(['outside', 'Outside']);
  return options;
}

function validHome(home) {
  const nonempty = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  return home && Number.isInteger(home.floors) && home.floors >= 1 && home.floors <= 30
    && typeof home.basement === 'boolean' && Array.isArray(home.rooms) && home.rooms.length <= roomLimit
    && home.rooms.every(room => room && nonempty(room.type, 80) && nonempty(room.name, 120)
      && floorOptions(home).some(([value]) => value === room.floor)
      && (room.direction === '' || roomDirections.includes(room.direction)));
}

function showHome() {
  if (homeRecord !== state) {
    homeRecord = state;
    homeDraft = null;
    activeRoomIndex = null;
    sequentialRoomEdit = false;
  }
  const existingRecord = state.safety || state.property.trim() || Object.values(state.rows).some(rows => rows.length);
  const ready = !waitingForAccountHome() && !!(state.home || existingRecord);
  get('maintenance').hidden = !ready;
  get('save').hidden = !ready || !!sharedEditor;
  get('import').hidden = !!sharedEditor;
  get('print').hidden = !ready;
  get('import').disabled = waitingForAccountHome();
  if (waitingForAccountHome()) showAccountHomeLoading();
  else if (homeDraft) showSetup();
  else if (state.home) showRooms();
  else showStart();
}

function homePanel(title, help) {
  const panel = get('home');
  panel.className = '';
  panel.removeAttribute('aria-busy');
  const heading = make('h2', title);
  heading.id = 'home-heading';
  heading.tabIndex = -1;
  const headingBlock = make('div', null, 'page-heading');
  headingBlock.append(heading);
  if (help) headingBlock.append(make('p', help));
  panel.replaceChildren(headingBlock);
  return panel;
}

function focusHomeHeading() {
  const heading = get('dashboard').hidden ? get('home-heading') : get('dashboard').querySelector('h2');
  heading?.focus({preventScroll:true});
  window.scrollTo(0,0);
}

function homeButton(text, action, primary = false) {
  const button = make('button', text, primary ? 'primary' : undefined);
  button.type = 'button';
  button.onclick = action;
  return button;
}

function field(parent, text, control) {
  const label = make('label', text, 'field');
  label.append(control);
  parent.append(label);
  return control;
}

function showAccountHomeLoading() {
  const title = !authReady ? 'Checking sign-in…' :
    cloudPhase === 'error' ? 'Could not load your home' :
    cloudPhase === 'offline' ? 'Connect to load your home' : 'Loading your home…';
  const help = !authReady ? 'Opening your account.' :
    cloudPhase === 'error' ? cloudError :
    cloudPhase === 'offline' ? 'This device has no saved home for this account yet.' :
    'Checking your account for an existing home.';
  const panel = homePanel(title, help);
  panel.className = 'welcome';
  panel.setAttribute('aria-busy', String(cloudPhase === 'loading'));
  if (authReady && uid && cloudPhase !== 'loading') panel.append(homeButton('Retry sync', syncNow, true));
}

function beginHomeSetup() {
  homeDraft = {step: 1, property: state.property, ...homeDefaults, extraRooms: []};
  showSetup();
  focusHomeHeading();
}

function showStart() {
  const legacy = !get('maintenance').hidden;
  const panel = legacy ? homePanel(state.property || 'Home records', 'Set up rooms to organize your existing records.')
    : homePanel('Your home, in one place.', 'Keep track of rooms, paint colors, appliances and maintenance.');
  panel.className = 'welcome';
  panel.append(homeButton('Create home', beginHomeSetup, true));
  panel.querySelector('button').append(icon('arrow-right'));
  if (legacy) {
    panel.append(homeButton('View records',()=>openSheet('Home records',Object.entries(sections).map(([key,[label]])=>
      menuItem(label,symbols[key],()=>navigateTo(key))))));
    return;
  }
  const restore = homeButton('Import existing home',()=>get('file').click());
  restore.id='welcome-restore';
  restore.prepend(icon('import'));
  panel.append(restore);
  const example=homeButton('Explore example home',()=>get('demo-home').click());
  example.id='welcome-example';
  example.prepend(icon('house'));
  panel.append(example,homeButton('Take a tour',()=>openExampleHome(true)));
  const skills=homeButton('Explore Skills',()=>navigateTo('skills'));
  skills.id='welcome-skills';
  skills.prepend(icon('skills'));
  panel.append(skills);
  panel.append(homeButton('Setup guide',()=>startHomerTour()));
}

function showSetup() {
  const draft = homeDraft;
  const basics = draft.step === 1;
  const adding = !!state.home;
  const panel = homePanel(basics ? 'Tell us about your home' : 'Add your rooms',
    basics ? 'Step 1 of 2' : (adding ? '' : 'Step 2 of 2 · ') + 'Add each room as many times as you need.');
  const form = make('form', null, 'home-setup-form');
  panel.append(form);
  if (basics) renderBasics(form, draft);
  else renderRoomPicker(form, draft);

  const actions = make('div', null, 'tools');
  const submit = make('button', basics ? 'Continue to rooms' : adding ? 'Save rooms' : 'Create home', 'primary');
  submit.type = 'submit';
  actions.append(submit, homeButton(basics || adding ? 'Cancel' : 'Back', () => {
    if (basics || adding) {
      homeDraft = null;
      showHome();
    } else {
      draft.step = 1;
      showSetup();
    }
    focusHomeHeading();
  }));
  form.append(actions);
  form.onsubmit = event => {
    event.preventDefault();
    if (basics) {
      draft.step = 2;
      showSetup();
    } else {
      const rooms = buildRoomList(draft, state.home?.rooms);
      if (adding) {
        state.home.rooms = rooms;
      } else {
        state.home = {floors: draft.floors, basement: draft.basement, rooms};
        state.property = draft.property.trim();
      }
      homeDraft = null;
      showRecord();
      changed(true);
      if(!adding) requestAnimationFrame(()=>startHomerTour(true));
    }
    focusHomeHeading();
  };
}

function renderBasics(form, draft) {
  const grid = make('div', null, 'grid');
  const name = field(grid, 'Home name or address (optional)', make('input'));
  name.value = draft.property;
  name.oninput = () => { draft.property = name.value; };
  const counts = [
    ['floors', 'Floors, excluding the basement', 1, 30],
    ['bedrooms', 'Bedrooms', 0, 100],
    ['fullBaths', 'Full bathrooms (with a tub or shower)', 0, 100],
    ['halfBaths', 'Half bathrooms (toilet and sink)', 0, 100],
  ];
  for (const [key, label, min, max] of counts) {
    const input = field(grid, label, make('input'));
    input.type = 'number';
    input.required = true;
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = draft[key];
    input.oninput = () => { draft[key] = input.valueAsNumber; };
  }
  form.append(grid);
  const features = make('fieldset');
  features.append(make('legend', 'Which of these does your home have?'));
  const choices = make('div', null, 'choices');
  for (const [key, title] of Object.entries({basement: 'Basement', frontYard: 'Front yard', backYard: 'Back yard', garage: 'Garage'})) {
    const label = make('label', null, 'choice');
    const box = make('input');
    box.type = 'checkbox';
    box.checked = draft[key];
    box.onchange = () => { draft[key] = box.checked; };
    label.append(box, document.createTextNode(' ' + title));
    choices.append(label);
  }
  features.append(choices);
  form.append(features);
}

function buildRoomList(draft, existing = []) {
  const rooms = [...existing];
  const names = new Set(existing.map(room => room.name.toLowerCase()));
  function add(type, name, floor = '') {
    rooms.push({type, name, floor, direction: ''});
    names.add(name.toLowerCase());
  }
  function addNumbered(type, count) {
    const label = ['Full bathroom', 'Half bathroom'].includes(type) ? 'Bathroom' : type;
    let number = 1;
    for (let i = 0; i < count; i++) {
      while (names.has((label + ' ' + number).toLowerCase())) number++;
      add(type, label + ' ' + number++);
    }
  }
  addNumbered('Bedroom', draft.bedrooms);
  addNumbered('Full bathroom', draft.fullBaths);
  addNumbered('Half bathroom', draft.halfBaths);
  if (draft.garage) add('Garage', 'Garage');
  if (draft.frontYard) add('Front yard', 'Front yard', 'outside');
  if (draft.backYard) add('Back yard', 'Back yard', 'outside');
  for (const {type, count} of draft.extraRooms) addNumbered(type, count);
  return rooms;
}

function renderRoomPicker(form, draft) {
  const total = make('p', null, 'room-total');
  total.setAttribute('role', 'status');
  const grid = make('div', null, 'room-picker');
  const custom = make('div', null, 'tools custom-room');
  const input = field(custom, 'Other room type', make('input'));
  input.placeholder = 'e.g. Music room';
  input.maxLength = 80;
  const presets = state.home ? ['Bedroom', 'Full bathroom', 'Half bathroom', ...commonRooms] : commonRooms;
  const types = [...presets, ...draft.extraRooms.map(room => room.type).filter(type => !presets.includes(type))];
  const buttons = new Map();
  const baseCount = (state.home?.rooms.length ?? 0) + draft.bedrooms + draft.fullBaths + draft.halfBaths
    + Number(draft.garage) + Number(draft.frontYard) + Number(draft.backYard);
  const countFor = type => draft.extraRooms.find(room => room.type === type)?.count ?? 0;
  const roomCount = () => baseCount + draft.extraRooms.reduce((sum, room) => sum + room.count, 0);
  function refresh() {
    const count = roomCount();
    total.textContent = count === roomLimit ? 'Room limit reached (500).' : count + (count === 1 ? ' room or space in your home' : ' rooms and spaces in your home');
    for (const [type, {value, minus, plus}] of buttons) {
      value.textContent = countFor(type);
      minus.disabled = countFor(type) === 0;
      plus.disabled = count >= roomLimit;
    }
    addCustom.disabled = count >= roomLimit;
  }
  function adjust(type, amount) {
    if (amount > 0 && roomCount() >= roomLimit) return;
    let entry = draft.extraRooms.find(room => room.type === type);
    if (!entry) {
      entry = {type, count: 0};
      draft.extraRooms.push(entry);
    }
    entry.count = Math.max(0, entry.count + amount);
    refresh();
  }
  function renderType(type) {
    const row = make('div', null, 'room-counter');
    const value = make('span', '0', 'room-count');
    const minus = homeButton('−', () => {
      adjust(type, -1);
      if (minus.disabled) plus.focus();
    });
    const plus = homeButton('+', () => adjust(type, 1));
    minus.setAttribute('aria-label', 'Remove one ' + type);
    plus.setAttribute('aria-label', 'Add one ' + type);
    row.append(make('span', type), minus, value, plus);
    buttons.set(type, {value, minus, plus});
    grid.append(row);
  }
  const addCustom = homeButton('Add room type', () => {
    const raw = input.value.trim();
    if (!raw) {
      input.setCustomValidity('Enter a room type to add.');
      input.reportValidity();
      input.setCustomValidity('');
      return;
    }
    const type = [...buttons.keys()].find(name => name.toLowerCase() === raw.toLowerCase()) || raw;
    if (!buttons.has(type)) renderType(type);
    adjust(type, 1);
    input.value = '';
    input.focus();
  });
  input.oninput = () => { input.setCustomValidity(''); };
  form.addEventListener('submit', () => {
    if (input.value.trim() && !addCustom.disabled) addCustom.click();
  }, {capture: true});
  input.onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addCustom.click();
    }
  };
  custom.append(addCustom);
  types.forEach(renderType);
  form.append(total, grid, custom);
  refresh();
}

function showRooms() {
  if (activeRoomIndex !== null) {
    showRoomPage();
    return;
  }
  const panel = homePanel('Your rooms', 'Select a room to edit its location and see what’s recorded there.');
  const {home} = state;
  if (!home.rooms.length) panel.append(make('p', 'No rooms have been added yet.'));
  const locations = floorOptions(home);
  const list = make('ul', null, 'room-list');
  panel.append(list);
  home.rooms.forEach((room, index) => {
    const item = make('li');
    const location = locations.find(([value]) => value === room.floor)?.[1];
    const description = [room.type, room.floor === '1' ? 'First floor' : room.floor ? location : 'Location unset', room.direction].filter(Boolean).join(' · ');
    const button = homeButton(room.name, () => navigateTo('room/' + index));
    button.id = 'room-button-' + index;
    button.className = 'room-button';
    button.prepend(roomIcon(room.type));
    button.append(make('span', description, 'room-description'));
    button.append(icon('chevron-right'));
    item.append(button, make('p', room.name + ' · ' + description, 'room-print'));
    list.append(item);
  });
  const addRooms = homeButton('Add rooms', () => {
    homeDraft = {...homeDefaults, step: 2, extraRooms: []};
    activeRoomIndex = null;
    showSetup();
    focusHomeHeading();
  }, true);
  addRooms.prepend(icon('plus'));
  const tools=make('div',null,'tools');
  tools.append(addRooms,homeButton('Floor plan',()=>openFloorPlan()));
  panel.insertBefore(tools,list);
}

function showRoomPage() {
  const index = activeRoomIndex;
  const room = state.home.rooms[index];
  const locations = floorOptions(state.home);
  const location = locations.find(([value]) => value === room.floor)?.[1];
  const panel = homePanel(room.name, [room.type, room.floor === '1' ? 'First floor' : room.floor ? location : 'Location unset', room.direction].filter(Boolean).join(' · '));
  const back = homeButton('Back to rooms', () => {
    navigateTo('rooms');
    get('room-button-' + index).focus();
  });
  const details = make('details', null, 'room-details');
  details.open = sequentialRoomEdit || !room.floor;
  details.append(make('summary', 'Edit room name and location'), roomEditor(room, locations));
  const add = make('div', null, 'tools');
  add.id = 'room-add';
  const inventory = make('div');
  inventory.id = 'room-inventory';
  const heading = make('h3', 'Records for this room');
  back.classList.add('room-back');
  heading.classList.add('room-inventory-heading');
  panel.querySelector('.page-heading').prepend(back);
  panel.append(details,homeButton('Measurements',()=>Materials.measure(room.id)),homeButton('Floor plan',()=>openFloorPlan(room.id)));
  if(uid)panel.append(homeButton('Report a problem',()=>HomerHouse.openRoom(room.id)),
    homeButton('Room projects',()=>HomerHouse.openRoom(room.id,'projects')));
  if(!sharedEditor||sharedOwner)panel.append(homeButton('Room handoff PDF',()=>roomHandoff(index)));
  panel.append(heading, add, inventory);
  renderEntries();
}

function roomEditor(room, locations) {
  const form = make('form', null, 'room-editor');
  const grid = make('div', null, 'grid');
  const name = field(grid, 'Room name', make('input'));
  name.id = 'room-name';
  name.required = true;
  name.maxLength = 120;
  name.value = room.name;
  name.oninput = () => name.setCustomValidity('');
  function select(label, options, value) {
    const control = field(grid, label, make('select'));
    for (const [key, text] of options) control.add(new Option(text, key));
    control.value = value;
    return control;
  }
  const floor = select('Floor / location', locations, room.floor);
  floor.required = true;
  const direction = select('Side of the house (optional)',
    [['', 'Leave unset'], ...roomDirections.map(value => [value, value])], room.direction);
  const actions = make('div', null, 'tools');
  const hasNext = activeRoomIndex + 1 < state.home.rooms.length;
  const nextIsDefault = sequentialRoomEdit && hasNext;
  const save = make('button', 'Save room', nextIsDefault ? undefined : 'primary');
  save.type = 'submit';
  const next = make('button', 'Save & Next', nextIsDefault ? 'primary' : undefined);
  next.type = 'submit';
  next.append(icon('arrow-right'));
  const close = () => {
    sequentialRoomEdit = false;
    entryEditor = null;
    showRoomPage();
    const details = get('home').querySelector('.room-details');
    details.open = false;
    details.querySelector('summary').focus();
  };
  // The first submit button is the browser's implicit Enter action.
  // Keep native form validation and allow either button to be chosen explicitly.
  if (nextIsDefault) actions.append(next, save);
  else {
    actions.append(save);
    if (hasNext) actions.append(next);
  }
  actions.append(homeButton('Cancel', close));
  form.append(grid, actions);
  form.onsubmit = event => {
    event.preventDefault();
    if (!name.value.trim()) {
      name.setCustomValidity('Enter a room name.');
      name.reportValidity();
      return;
    }
    if(floor.value!==room.floor&&Object.values(state.floorPlan?.floors||{}).some(p=>Object.values(p.rooms).includes(room.id))&&
       !confirm('Moving this room will unlink its shape and item pins on the previous floor. Keep the room and inventory at the new location?'))return;
    const newName = name.value.trim();
    if (room.name !== newName) preserveLegacyPaintAssignments(activeRoomIndex);
    room.name = newName;
    projectDomain(state);
    room.floor = floor.value;
    room.direction = direction.value;
    changed();
    if (hasNext && (event.submitter === next || (!event.submitter && nextIsDefault))) {
      entryEditor = null;
      navigateTo('room/' + (activeRoomIndex + 1), {continueRoomEdit: true});
    } else close();
  };
  return form;
}
