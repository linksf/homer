'use strict';

const symbols = {
  safety:'panels-top-left', overview:'house', rooms:'panels-top-left', schedule:'calendar-days', skills:'skills', paint:'paint-roller',
  equipment:'washing-machine', services:'history', parts:'package', utilities:'plug',
  finishes:'grid-2x2', exterior:'fence', contacts:'contact', other:'notebook'
};
const labels = {overview:'Overview', rooms:'Rooms', schedule:'Maintenance', skills:'Skills', paint:'Paint',
  equipment:'Appliances', services:'Service history', parts:'Parts & filters', utilities:'Utilities',
  finishes:'Flooring & fixtures', exterior:'Exterior', contacts:'Contacts & files', other:'Other records', safety:'Safety'};
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  use.setAttribute('href','#i-' + name);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  return svg;
}
function roomIcon(type) {
  const match = [['bed','bed-double'],['bath','bath'],['kitchen','cooking-pot'],['laundry','washing-machine'],
    ['garage','car'],['yard','trees'],['workshop','hammer'],['living','sofa']].find(([word])=>type.toLowerCase().includes(word));
  return icon(match?.[1] || 'door-open');
}
const navigation = get('home-navigation');
const sheet = get('sheet');
const picker = get('picker');
function openSheet(title, items, account = false) {
  get('sheetTitle').textContent = title;
  get('preferences').hidden = account || !!items;
  get('accountPanel').hidden = !account;
  picker.replaceChildren(...(items || []));
  sheet.showModal();
  sheet.scrollTop = 0;
}
function menuItem(label, symbol, action) {
  const button = homeButton(label, () => {sheet.close(); action();});
  button.prepend(icon(symbol));
  button.append(icon('chevron-right'));
  return button;
}
get('settings').append(icon('settings'));
get('dismiss').append(icon('x'));
document.querySelector('.mark').append(icon('house'));
get('settings').onclick = () => openSheet('Settings');
get('account').onclick = () => {
  updateAccountOptions();
  openSheet(uid?'Account & sync':'Sign in or create account',null,true);
};
get('dismiss').onclick = () => sheet.close();
for (const [id, symbol] of [['save','download'],['print','printer'],['import','import']]) {
  get(id).prepend(icon(symbol));
  get(id).addEventListener('click',()=>sheet.close());
}
let startY;
sheet.addEventListener('touchstart', e => {
  startY = sheet.scrollTop <= 0 && e.target.closest('.handle,.bar') ? e.touches[0].clientY : null;
});
sheet.addEventListener('touchend', e => {
  if (startY != null && e.changedTouches[0].clientY - startY > 70) sheet.close();
  startY = null;
});
sheet.onclick = event => {
  if (event.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) sheet.close();
};
let installPrompt,installed=false;
function runningInstalled(){
  return installed||navigator.standalone===true||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches;
}
function updateInstallButtons(){
  get('install').hidden=!installPrompt||runningInstalled();
  window.dispatchEvent(new Event('homer-install-change'));
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt=e;
  updateInstallButtons();
});
async function promptInstall(){
  if(!installPrompt||runningInstalled())return;
  const request=installPrompt;
  installPrompt=null;
  updateInstallButtons();
  try{
    await request.prompt();
    if((await request.userChoice)?.outcome==='accepted')installed=true;
  }catch{ /* Keep manual installation instructions available. */ }
  updateInstallButtons();
}
get('install').onclick=promptInstall;
window.addEventListener('appinstalled',()=>{
  installed=true;
  installPrompt=null;
  updateInstallButtons();
});

const links = new Map();
for (const [key,label] of Object.entries(labels)) {
  if (key === 'paint') navigation.append(make('small','Records'));
  const a = make('a',label);
  a.href = '#' + key;
  a.prepend(icon(symbols[key]));
  a.onclick = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    navigateTo(key);
  };
  links.set(key,a);
  navigation.append(a);
}
const more = homeButton('More',()=>openSheet('More records',[menuItem('Supplies','package',showSupplies),menuItem('Weekly calendar','calendar-days',()=>HomerHouse.week()),...Object.keys(labels).slice(4).map(key=>
  menuItem(sections[key]?.[0] || labels[key],symbols[key],()=>navigateTo(key)))]));
more.prepend(icon('ellipsis'));
navigation.append(more);

function renderDashboard() {
  const dash = get('dashboard');
  dash.replaceChildren();
  if (!state.home) return;
  const hero = make('div',null,'hero');
  const title = make('h2',state.property.trim() || 'My home');
  title.tabIndex = -1;
  const rooms = state.home.rooms;
  const count = Object.values(state.rows).reduce((n,rows)=>n+rows.length,0);
  const add = homeButton('Add record',()=>openSheet('Add record',Object.entries(sections).map(([key,[label]])=>
    menuItem(label,symbols[key],()=>{navigateTo(key); startEntry(key,null,null,'general');}))),true);
  add.prepend(icon('plus'));
  add.id='dashboard-add';
  const edit = homeButton('Edit home',()=> {
    openSheet('Home details',[get('maintenance-overview')]);
    sheet.addEventListener('close',()=>{
      get('maintenance').prepend(get('maintenance-overview'));
      renderDashboard();
    },{once:true});
  });
  edit.prepend(icon('pencil'));
  const actions = make('div',null,'tools');
  const planButton=homeButton('Floor plan',()=>openFloorPlan());
  planButton.id='dashboard-plan';
  planButton.prepend(icon('panels-top-left'));
  actions.append(add,planButton,edit);
  hero.append(title,make('p',rooms.length + (rooms.length===1?' room':' rooms') + ' · ' + count + (count===1?' record':' records')),actions);
  const grid = make('div',null,'categories');
  const safetyLink=homeButton('Safety',()=>navigateTo('safety'));safetyLink.prepend(icon(symbols.safety));safetyLink.append(make('span',state.safety?.plan[0]?'Plan & kits':'Set up'),icon('chevron-right'));grid.append(safetyLink);
  safetyLink.id='dashboard-safety';
  const supplies=homeButton('Supplies',showSupplies);
  supplies.id='dashboard-supplies';
  supplies.prepend(icon('package'));
  const low=(state.supplies||[]).filter(s=>s.stock<s.min||s.once).length;
  supplies.append(make('span',low?low+' to buy':'Inventory'),icon('chevron-right'));grid.append(supplies);
  for (const key of state.selected) {
    const button = homeButton(labels[key],()=>navigateTo(key));
    button.prepend(icon(symbols[key]));
    const extra=key==='schedule'?calendarEntries(state).length+safetyDates(state.safety).length:key==='services'?(state.domain?.instances||[]).reduce((n,i)=>n+i.logs.length,0):0;
    button.append(make('span',(state.rows[key]?.length || 0)+extra),icon('chevron-right'));
    grid.append(button);
  }
  dash.append(hero);
  if (grid.childElementCount) dash.append(make('h3','Home records'),grid);
}

function syncNavigation(focus = false, {continueRoomEdit = false} = {}) {
  const main = document.querySelector('main');
  const requested = location.hash.slice(1);
  const ready = !get('maintenance').hidden;
  const match = /^room\/(\d+)$/.exec(requested);
  const room = match && state.home?.rooms[+match[1]] ? +match[1] : null;
  const key = requested==='skills' ? 'skills' : room !== null ? 'rooms' : ready && links.has(requested) ? requested : 'overview';
  if (entryEditor?.scope === 'room' && room !== activeRoomIndex) entryEditor = null;
  if (room !== activeRoomIndex) {
    activeRoomIndex = room;
    sequentialRoomEdit = continueRoomEdit && room !== null;
    showHome();
  }
  navigation.hidden = !ready;
  document.body.classList.toggle('ready',ready);
  main.dataset.destination = key;
  get('skills').hidden=key!=='skills';
  if(key==='skills'){
    HomerSkills.open(ready,focus);
    // A direct Skills link can render before the deferred tour script runs.
    const offerTour=()=>requestAnimationFrame(()=>startFeatureTour('skills'));
    if(typeof startFeatureTour==='function')offerTour();
    else document.addEventListener('DOMContentLoaded',offerTour,{once:true});
  }
  else if(typeof HomerSkills!=='undefined')HomerSkills.leave();
  get('my-day').hidden=key!=='overview'||(!state.home&&!householdDue().length);
  const dashboard = ready && key === 'overview' && !!state.home;
  get('dashboard').hidden = !dashboard;
  if (dashboard) renderDashboard();
  for (const section of get('records').children) section.classList.toggle('current',section.dataset.section===key);
  for (const [id,a] of links) {
    if (key === id) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  more.classList.toggle('current',![...links.keys()].slice(0,4).includes(key));
  document.title = (room!==null ? state.home.rooms[room].name : labels[key]) + ' · Homer';
  if (!focus) return;
  if (sheet.open) sheet.close();
  const heading = key==='skills' ? get('skills').querySelector('h2') : dashboard ? get('dashboard').querySelector('h2') : ['overview','rooms'].includes(key)
    ? get('home-heading') : get('records').querySelector('.current h2');
  heading?.focus({preventScroll:true});
  window.scrollTo(0,0);
  if (continueRoomEdit && room !== null) {
    const name = get('room-name');
    name?.focus();
    name?.select();
  }
}
function navigateTo(key, options) {
  if (location.hash !== '#'+key) history[demoMode?'replaceState':'pushState'](null,'','#'+key);
  syncNavigation(true, options);
}
window.addEventListener('hashchange',()=>syncNavigation(true));
