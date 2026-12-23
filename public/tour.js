'use strict';

const tourExample=window.frameElement?.hasAttribute('data-tour-preview');
if(tourExample)document.body.classList.add('tour-example');

// Keep the tour outside the record so replaying it never triggers a sync.
function startHomerTour(automatic=false){
  const setup=!state.home;
  const key=storageKey(uid)+'.tour';
  if(automatic&&demoMode)return;
  if(automatic){
    try{if(localStorage.getItem(key))return;}catch{}
  }
  if(waitingForAccountHome()||document.querySelector('#tour')||sheet.open)return;

  const steps=[];
  const add=(target,title,copy,art='')=>steps.push({target,title,copy,art});
  if(setup){
    add('#home .primary','Set up your home','Choose Create home, enter your floors, bedrooms and bathrooms, then choose Continue to rooms.');
    add('#home-heading','Build your room list','Adjust the room counts and add custom spaces. Choose Create home to open your dashboard.');
    if(get('maintenance').hidden){
      add('#welcome-restore','Restore a home','Choose Import existing home and select a Homer HTML backup to bring back your rooms and records.');
      add('#welcome-example','Explore before you start','Try the Rivera home, complete with rooms, chores and escape routes. Changes disappear when you exit the demo. Choose Take a tour for a guided visit.');
      add('#welcome-skills','Learn without setting up','Explore Skills opens the lesson library right away. Try a repair, check your answers or download a printable guide.');
    }
  }else{
    const tab=id=>'#home-navigation [href="#'+id+'"]';
    const plan='#dashboard-plan',skills=tab('skills');
    add(tab('overview'),demoMode?'Explore the Rivera home':'Welcome to Homer',demoMode?
      'This is an example home. Follow the tour or jump to a topic above. Afterward, try anything you like. Exit demo discards your changes.':
      'Overview brings you back to your dashboard. Use Next to follow the tour, or jump to a topic above.');
    add('#dashboard-add','Add appliances and records','Choose Add record, then Appliances & equipment. Enter the model and room. In a signed-in home you can also scan the label and review the details before saving.');
    add(tab('rooms'),'Find things by room','Choose a room to see its paint, equipment and maintenance history. Save wall measurements here or choose Room handoff PDF to share selected details.');
    add(plan,'Map your floor plan','Open Floor plan from Overview to sketch rooms, connect floors, place inventory and map escape routes. The first visit includes a guided walkthrough.','sketch');
    add('#dashboard-safety','Keep safety records','In Safety, record alarms, inspection dates and emergency supplies. Add a location for each matching device to track its schedule separately.');
    add(tab('schedule'),'Stay ahead of maintenance','Check what’s due and record completed work to update the next due date. Use the reminder bell to check overdue work.');
    add(skills,'Learn a repair in Skills','Open Skills for step-by-step lessons, project calculators and printable guides. The first visit includes a guided walkthrough.','lesson');
    add('#dashboard-supplies','Check before you shop','In Supplies, track what you have and set restock levels. Review your shopping list and add only what you still need.');
    add('#household-shortcut','Coordinate your household',demoMode?
      'Open Household to see the Rivera family’s shared work. Look in Projects for improvements and Weekly calendar for upcoming responsibilities.':
      'Sign in to invite people and manage work in Household. Use Projects to organize improvements and Weekly calendar to see upcoming responsibilities.');
    add('#chores-link','Share recurring chores','Choose Chores to set up a repeating task, assign it to a household member and track who has finished.');
    add('#home-navigation > button','Find paint and other records','On a phone, open More for Paint, Appliances, Service history and other records. On a larger screen, look in the sidebar.');
  }
  add('#account',demoMode?'Meet the household':'Your account',demoMode?
    'The initials here open the example household. In your own home, the profile button is where you sign in or create an account.':
    uid?'Open your profile to check sync or sign out.':'Sign in or create an account here. If Homer offers to save this device’s guest home, confirm the transfer to keep your records.');
  add('#settings',demoMode?'Try it yourself':'Backups and reminders',demoMode?
    'Finish the tour to explore this example. Choose Exit demo to return. In your own home, Settings includes backups, notifications and this tour.':
    'Open Settings to export an HTML backup, import a saved home or manage notifications and offline access. Replay any of the three tours here.');
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const android=/Android/.test(navigator.userAgent);
  if(!demoMode&&!runningInstalled())add(null,apple||android?'Add Homer to your Home Screen':'Install Homer',
    android?'Open Homer in one tap. Tap the bell inside Homer to see the exact overdue count.':
    'Open Homer in one tap. On supported devices, the icon shows how many tasks are overdue.');
  showTour(steps,{setup,key,apple,android});
}

// Keep these independent of the general tour, the home record and lesson history.
const featureVisits=new Set();
function featureSteps(feature){
  const steps=[];
  const add=(page,target,title,path,copy)=>steps.push({page,target,title,path,copy});
  if(feature==='plan'){
    const act=name=>'[data-act="'+name+'"]';
    add('start',act('first'),'Start a floor plan','Overview → Floor plan','Choose Room by room to begin with one space, or Outline first to split a rectangle or L shape. You can sketch without measuring.');
    add('room',act('attach'),'Add and link rooms','Add room → Outside wall','Choose a wall, then pick a room already in Homer or create one.');
    add('room',act('split'),'Split a space','Split room → Side by side or Top & bottom','Divide the selected space, then link the new section to a room. To combine adjacent rooms, choose Merge rooms and pick which room to keep on the plan.');
    add('room',act('list'),'Find your way around','Room list → Zoom to room','Tap a room or select it from the room list. Zoom in to see details and fit the whole floor back on screen. Rename a space or link it to a Homer room.');
    add('room',act('pick'),'Choose a wall','Walls & doors → Select wall','Tap a wall on the map or choose Walls & doors to pick it from a list. Select an outside wall for more shape options.');
    add('wall',act('shapes'),'Move and shape walls','Walls & doors → Shape this wall','Select a wall. Drag it or use the arrows to move it. On an outside wall, preview a bay, recess or angled corner before applying it.');
    add('wall',act('open:Door'),'Add openings and exits','Walls & doors → Door, Window or Passage','Select the wall and add an opening. Move it along the wall or give it a label. Select an outside door to mark the front, back or side entrance.');
    add('room','#floor','Create and switch floors','Floor menu → Add floor','Start with the selected room or the full outline. On other levels, use the floor menu to show or hide the dashed main floor perimeter.');
    add('room',act('stairs'),'Connect levels with stairs','Add stairs → Destination','Tap to position both ends. A new level starts with the shape of the room containing the stairs. Choose Place stairs, then visit the new level and use Add room.');
    add('floors',act('toggleOutline'),'Control which outlines change','Floor menu → Unlink outline','New stair rooms grow independently. Linked outlines share exterior wall edits. Stairs stay paired either way.');
    add('room',act('items'),'Place items and custom pins','Items & pins → Place or Custom pin','Select an inventory item or create a pin for a spot like the water shutoff. Tap its location and choose Place pin. You can also create or assign an item.');
    add('items',act('custom'),'Create a custom pin','Items & pins → Custom pin','Name a location, add any notes, then tap the map to place it. You can convert a custom pin into an inventory record later.');
    add('room',act('search'),'Find and edit markers','Find → Select a result','Search across floors or filter a room’s pins. Select a pin to move it, open its record or turn a custom pin into inventory. Removing a pin keeps its inventory record.');
    add('room',act('measure'),'Save room measurements','Linked room → Measurements','Enter wall lengths, ceiling height and openings for project estimates. These values stay separate from the sketch. Check them again if you change the outline.');
    add('room',act('precision'),'Use Precision mode','Precision mode → Set dimensions','Enter width and depth in feet or meters, or reuse matching wall pairs. Swap the directions if needed, preview the result and confirm. Green rooms are confirmed and amber rooms are estimates.');
    add('measure',act('precEdit'),'Enter room dimensions','Precision mode → Set dimensions','Enter the widest horizontal and vertical spans or use saved wall pairs. Preview before applying. If two rooms conflict, revise the entry or release a conflicting measurement.');
    add('precision',act('precPrint'),'Print a measured plan','Precision mode → Download floor PDF','Download the current floor with a table of room dimensions. Green rooms are confirmed and amber rooms are estimates.');
    add('room',act('routes'),'Open escape routes','Floor plan → Escape routes','Open the route list to choose a starting floor, draw a new route or review saved paths.');
    add('routes',act('routeNew'),'Draw an escape route','Escape routes → Draw route','Tap a starting point and follow the path through doors. Choose stairs to continue on another floor. Finish at an outside opening, name the route and add a meeting place.');
    add('route',act('routePDF'),'Review and print routes','Escape routes → Export printable PDF','Open a route to follow it between floors, edit details, redraw it or delete it. Check any Needs review warnings after edits. The printable plan has a page for each floor.');
    add('room',act('askRemoval'),'Correct a mistake','Undo, Redo or Remove from plan','Remove from plan deletes a room’s shape and its markers. Unlink room keeps the shape. Both keep the room record. Confirmed edits save as you go. Use Undo or Redo before choosing Done.');
  }else{
    const act=name=>'#skills [data-skill="'+name+'"]';
    add('library','#skills .sk-search input','Choose a skill','Skills → Browse skills','Search for a task like painting or changing a filter. Choose a lesson to see the topics and what you’ll need. You can learn without setting up a home.');
    add('library',act('lesson-caulk'),'Open a lesson','Browse skills → Recaulk a bathroom','Choose a topic to see its outline, safety checks and printable guides. We’ll use the bathroom lesson as an example.');
    add('outline',act('start'),'Work through a lesson','Lesson outline → Start lesson','Choose Continue to move through one topic at a time. Use Previous to revisit a step. Open diagrams, source links and video demonstrations where available.');
    add('study','#skills .sk-part .sk-term','Look up unfamiliar words','Lesson → Dotted terms','Tap, hover over or focus a dotted term for a plain-language definition. Only the first use is marked. The illustrated guide includes the full glossary.');
    add('study','#skills details summary','Check your supplies','Lesson → Check your supplies','Check off tools and materials as you gather them. With a home open, choose Review shopping list to compare supplies with your inventory.');
    add('question','#skills .sk-options button','Answer safety checks','Lesson → Knowledge check','Choose the answer you think is safest, then read the explanation. Green means correct and red means incorrect. You must answer each safety question correctly to continue.');
    add('result',act('retry'),'Review your results','Start final check → See results','This example score won’t be saved. To pass, get at least 80% overall and every safety answer right. Review missed topics before you retry.');
    add('library',act('history'),'Resume and track progress','Skills → My progress','Resume an unfinished lesson or open My progress to see your results and practice history. Sign in to sync your personal progress across devices.');
    add('library',act('manual'),'Record hands-on practice','Skills → Log practice','Choose a skill and the date you used it. After related work, review practice suggestions and confirm only the jobs you did. Practice is tracked separately from quiz scores.');
    add('library',act('paint-calc'),'Estimate paint','Skills → Project calculators','Choose the paint calculator. Enter dimensions or select a room and confirm its measurements. Review the calculated quantities before shopping.');
    add('library',act('caulk-calc'),'Calculate caulk','Project calculators → Caulk calculator','Use the total joint length or a measured opening. Enter the coverage from the product label to estimate how many tubes to buy.');
    add('study',act('shop'),'Buy only what’s missing','Review shopping list → Match inventory','Match supplies, check quantities and choose whether to keep reserves. Confirm the destination before adding one-time purchases. In your own home, you can save a shopping draft for later.');
    add('outline','#skills .sk-print a:first-child','Download lesson guides','Lesson → Illustrated guide','Save the complete instructions, checklists and glossary as a PDF. The guides belong to the lesson you selected.');
    add('outline','#skills .sk-print a:last-child','Take a checklist along','Lesson → Quick reference','Choose Quick reference for a shorter PDF to print or use offline while you work.');
    add('maintenance','#records .current [data-learn-how]','Learn from a maintenance task','Maintenance → Learn how','On a supported task, choose Learn how to open a matching lesson. Use the return button to go back to the task. Completing a lesson leaves the task open.');
  }
  return steps;
}
function showSkillsTourScreen(page){
  if(!demoMode||!tourExample)return;
  const destination=page==='maintenance'?'schedule':'skills';
  if(document.querySelector('main').dataset.destination!==destination)navigateTo(destination);
  if(destination==='skills')HomerSkills.tourScreen(page);
}

function startFeatureTour(feature,manual=false){
  if(tourExample)return;
  const key=storageKey(uid)+'.tour.'+feature;
  if(document.querySelector('#tour')||sheet.open)return;
  if(!manual){
    if(feature==='skills'&&(get('skills').hidden||!authReady))return;
    if(featureVisits.has(key))return;
    try{if(!demoMode&&localStorage.getItem(key))return;}catch{}
  }
  showTour(featureSteps(feature),{feature});
  featureVisits.add(key);
  try{if(!demoMode)localStorage.setItem(key,'seen');}catch{}
}

// A fresh, read-only example hosts the actual app screens. Its state is
// discarded on close, including any open dialog, selection and quiz answers.
function showTour(steps,{setup,key,apple,android,feature}){
  let preview,frame;
  function prepare(step){
    if(!frame)return;
    if(feature==='plan')frame.contentWindow.tourScreen(step.page);
    else frame.contentWindow.showSkillsTourScreen(step.page);
  }
  const generationAtStart=generation;
  const dialog=make('dialog');
  if(feature)dialog.dataset.feature=feature;
  dialog.id='tour';
  dialog.setAttribute('aria-labelledby','tour-title');
  dialog.setAttribute('aria-describedby','tour-copy');
  const ring=make('div',null,'tour-ring'),card=make('div',null,'tour-card');
  const header=make('div',null,'tour-line'),count=make('strong'),title=make('h2'),copy=make('p');
  const progress=make('div',null,'tour-progress'),fill=make('div');
  progress.append(fill);
  title.id='tour-title';copy.id='tour-copy';
  const message=make('div');
  message.setAttribute('aria-live','polite');
  message.setAttribute('aria-atomic','true');
  const guide=make('div',null,'install-guide');
  const list=make('ol');
  const instructions=apple?[
    'In Safari, tap Share (the square with an up arrow). You may need to tap ••• first.',
    'Choose Add to Home Screen.',
    'Turn on Open as Web App if shown, then tap Add.'
  ]:android?[
    'Open Homer in Chrome and tap ⋮.',
    'Choose Add to Home screen, then Install or Add.'
  ]:[
    'In Chrome or Edge, choose the install icon in the address bar or Install Homer in the browser menu.',
    'In Safari on Mac, choose File → Add to Dock.'
  ];
  for(const line of instructions)list.append(make('li',line));
  const install=homeButton('Install Homer',promptInstall,true);
  guide.append(list,make('small',apple?
    'Open Homer from the new icon and enable notifications in Settings to see badges.':
    android?'Android may show a dot for unread notifications.':'Some devices show a dot instead of a number.'));
  if(apple&&state.home&&!uid)guide.append(make('small','Export your local home from Settings before switching. You may need to import it in the app.'));
  guide.append(install);
  const art=make('div',null,'tour-art');
  art.setAttribute('aria-hidden','true');
  const path=make('div',null,'tour-path');
  message.append(title,art,path,copy,guide);
  const finish=(skipped=false)=>{
    if(!feature&&(!setup||skipped)){
      try{if(!demoMode)localStorage.setItem(key,'seen');}catch{}
    }
    dialog.close();
  };
  const skip=homeButton('Skip tour',()=>finish(true));
  const topics=make('select');
  topics.setAttribute('aria-label','Jump to a tour topic');
  for(const [i,step] of steps.entries())topics.add(new Option((i+1)+'. '+step.title,String(i)));
  topics.onchange=()=>show(topics.selectedIndex);
  const jump=make('label',null,'tour-jump');
  jump.append(count,topics);
  header.append(jump,skip);
  const actions=make('div',null,'tour-line');
  const back=homeButton('Back',()=>show(index-1));
  const next=homeButton('Next',()=>index===steps.length-1?finish():show(index+1),true);
  actions.append(back,next);
  card.append(header,progress,message,actions);
  dialog.append(ring,card);
  document.body.append(dialog);
  let index=0;
  const initialY=scrollY,nav=get('home-navigation'),initialNav=nav.scrollTop;
  // Show the real dashboard controls even when replaying over an open lesson
  // or a partially completed form. Leave the route and underlying DOM intact.
  if(!feature&&!setup&&get('dashboard').hidden){
    renderDashboard();
    document.body.classList.add('tour-overview');
  }
  const visible=selector=>{
    if(feature==='plan'&&!frame)return null;
    const doc=frame?frame.contentDocument:document;
    const node=[...doc.querySelectorAll(selector)].find(el=>el.getClientRects().length);
    if(frame&&doc.querySelector('dialog[open]')&&!node?.closest('dialog[open]'))return null;
    return node?.getClientRects().length?node:null;
  };

  function position(){
    if(!dialog.open||feature&&!frame)return;
    if(generation!==generationAtStart){dialog.close();return;}
    const step=steps[index];
    if(preview)preview.style.transform='';
    let node=step.target?visible(step.target):null;
    if(!node&&!feature&&!setup){
      const fallback={'#dashboard-add':'overview','#dashboard-plan':'overview','#dashboard-supplies':'overview','#dashboard-safety':'safety','#home-navigation > button':'paint'}[step.target];
      if(fallback)node=visible('#home-navigation [href="#'+fallback+'"]')||visible('#home-navigation > button');
    }
    const w=dialog.clientWidth,h=dialog.clientHeight;
    const gap=16;
    const cw=card.offsetWidth,ch=card.offsetHeight;
    let left=(w-cw)/2,top=(h-ch)/2;
    if(node){
      const fixed=nav.contains(node);
      const bottomNav=nav.offsetWidth>=w-2?nav.offsetHeight:0;
      let r=node.getBoundingClientRect();
      if(frame){
        node.scrollIntoView({block:'center',behavior:'instant'});
      }else if(fixed){
        if(r.top<0||r.bottom>h)node.scrollIntoView({block:'nearest',behavior:'instant'});
      }else if(r.top<8||r.bottom>h-bottomNav-8){
        window.scrollBy({top:r.top-(h-bottomNav-r.height)/2,behavior:'instant'});
      }
      r=node.getBoundingClientRect();
      // On short screens move a central control above the card before measuring again.
      if(!frame&&!fixed&&r.bottom+gap+ch>h-12&&r.top-gap-ch<12&&r.top>24){
        window.scrollBy({top:r.top-24,behavior:'instant'});
        r=node.getBoundingClientRect();
      }
      if(frame){
        const outer=frame.getBoundingClientRect();
        let y=r.top+outer.top;
        // Keep the target in the unobscured part of the real screen, even
        // when a dialog or sticky toolbar prevents further scrolling.
        if(y+r.height+gap+ch>h-12&&y-gap-ch<12&&r.right+gap+cw>w-12&&r.left-gap-cw<12){
          const shift=Math.max(10,h-ch-r.height-gap-28)-y;
          preview.style.transform='translateY('+shift+'px)';
          y+=shift;
        }
        r={left:r.left+outer.left,right:r.right+outer.left,top:y,bottom:y+r.height,width:r.width,height:r.height};
      }
      const box={left:r.left-4,top:r.top-4,width:r.width+8,height:r.height+8};
      for(const [prop,value] of Object.entries(box))ring.style[prop]=value+'px';
      left=Math.max(12,Math.min(w-cw-12,r.left+(r.width-cw)/2));
      if(r.right+gap+cw<w-12&&fixed&&!bottomNav){
        left=r.right+gap;top=Math.max(12,Math.min(h-ch-12,r.top-8));
      }else if(r.bottom+gap+ch<=h-12)top=r.bottom+gap;
      else if(r.top-gap-ch>=12)top=r.top-gap-ch;
      else if(r.left-gap-cw>=12)left=r.left-gap-cw;
      else if(r.right+gap+cw<=w-12)left=r.right+gap;
      else node=null;
    }
    ring.hidden=!node;
    dialog.classList.toggle('tour-dim',!node);
    card.style.left=left+'px';card.style.top=top+'px';
  }
  function syncInstall(){
    if(!dialog.open)return;
    if(!feature&&runningInstalled()&&steps.at(-1).target===null){
      steps.pop();topics.remove(steps.length);
      if(index===steps.length){finish();return;}
      show(index);
      return;
    }
    install.hidden=!installPrompt;
    if(!guide.hidden)next.textContent=installPrompt?'Not now':'Done';
    position();
  }
  function show(n){
    index=n;
    const step=steps[n];
    prepare(step);
    topics.selectedIndex=n;
    art.hidden=!step.art;
    art.innerHTML=step.art?tourIllustration(step.art):'';
    count.textContent=(feature==='plan'?'Floor plan ':feature==='skills'?'Skills ':'Step ')+(n+1)+' of '+steps.length;
    fill.style.width=(100*(n+1)/steps.length)+'%';
    path.hidden=!step.path;path.textContent=step.path||'';
    title.textContent=step.title;copy.textContent=step.copy;
    back.disabled=n===0;next.textContent=n===steps.length-1?'Done':'Next';
    guide.hidden=step.target!==null;
    install.hidden=!installPrompt;
    if(!guide.hidden&&installPrompt)next.textContent='Not now';
    card.scrollTop=0;
    next.focus({preventScroll:true});
    position();
  }
  const cancel=()=>dialog.close();
  dialog.oncancel=e=>{e.preventDefault();finish(true);};
  dialog.onkeydown=e=>{
    if(e.target===topics||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowRight')next.click();
    if(e.key==='ArrowLeft')back.click();
  };
  dialog.onclose=()=>{
    window.removeEventListener('homer-install-change',syncInstall);
    window.removeEventListener('resize',position);
    window.removeEventListener('hashchange',cancel);
    document.body.classList.remove('tour-overview');
    dialog.remove();
    if(generation===generationAtStart){
      nav.scrollTop=initialNav;
      window.scrollTo(0,initialY);
    }
  };
  window.addEventListener('homer-install-change',syncInstall);
  window.addEventListener('resize',position);
  window.addEventListener('hashchange',cancel);
  if(!feature){dialog.showModal();show(0);return}
  preview=make('iframe');
  preview.dataset.tourPreview=feature;
  preview.title='Example '+(feature==='plan'?'floor plan':'Skills lesson');
  preview.inert=true;
  dialog.prepend(preview);
  const unavailable=()=>{
    title.textContent='Couldn’t load the example';
    copy.textContent='Close this tour and try again from Settings.';
    dialog.classList.add('tour-dim');
    skip.focus();
    position();
  };
  const ready=target=>{
    if(!dialog.open)return;
    if(feature==='plan'&&!target.contentWindow?.tourScreen)return unavailable();
    frame=target;
    topics.disabled=next.disabled=false;
    show(index);
    requestAnimationFrame(position);
  };
  preview.onload=()=>{
    if(!dialog.open)return;
    const app=preview.contentWindow;
    if(!app?.showSkillsTourScreen||!app.openFloorPlan)return unavailable();
    if(feature==='skills')ready(preview);
    else{
      app.openFloorPlan();
      const editor=preview.contentDocument.querySelector('.plan-editor iframe');
      if(!editor)return unavailable();
      editor.addEventListener('load',()=>ready(editor),{once:true});
    }
  };
  ring.hidden=true;guide.hidden=true;topics.disabled=true;
  back.disabled=next.disabled=true;
  title.textContent='Loading walkthrough…';
  dialog.showModal();
  preview.src=location.protocol==='blob:'?location.href.split('#')[0]:'/index.html?demo=1';

}
get('replay-tour').onclick=()=>{
  sheet.close();
  requestAnimationFrame(()=>state.home?startHomerTour():openExampleHome(true));
};

for(const feature of ['plan','skills']){
  get('tour-'+feature).onclick=()=>{
    sheet.close();
    requestAnimationFrame(()=>startFeatureTour(feature,true));
  };
}

// Illustrations use fictional rooms only. Never copy the user's map into a tour.
function tourIllustration(kind){
  const svg=body=>'<svg viewBox="0 0 304 98" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
  const label=(x,y,value,size=12)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#174539" font-size="'+size+'" font-weight="650">'+value+'</text>';
  if(kind==='lesson')return svg(
    '<rect x="18" y="14" width="73" height="70" rx="8" fill="#a9d2bc"/>'+
    '<path d="M74 34h8v12l-29 7v16" fill="none" stroke="#204839" stroke-width="4"/>'+
    '<rect x="29" y="25" width="47" height="17" rx="5" fill="#fffaf0" stroke="#204839" stroke-width="2"/>'+
    '<rect x="48" y="54" width="10" height="22" rx="4" fill="#ffbc3e"/>'+
    label(186,31,'Repaint a room',16)+label(189,53,'Choose a paint sheen')+
    '<path d="M226 56h28" stroke="#174539" stroke-dasharray="2 2"/>'+
    '<rect x="124" y="68" width="133" height="6" rx="3" fill="#cadbd1"/><rect x="124" y="68" width="53" height="6" rx="3" fill="#247356"/>');
  const dimensions=kind==='precision',route=kind==='route',stairs=kind==='stairs';
  const divider=dimensions?181:144;
  const feature=kind==='pin'?'<path d="M206 46c-3-4-12-12-12-19a12 12 0 0 1 24 0c0 7-9 15-12 19" fill="#176350"/><circle cx="206" cy="27" r="5" fill="white"/>'+label(206,66,'Shutoff'):
    stairs?'<path d="M169 19h46v60h-46z M169 29h46m-46 10h46m-46 10h46m-46 10h46m-46 10h46" fill="#d1e6d9" stroke="#689184"/><path d="M192 67V30m-8 9 8-9 8 9" fill="none" stroke="#18483e" stroke-width="4"/>'+label(235,54,'Up'):
    route?'<circle cx="74" cy="60" r="5" fill="#105f99"/><path d="M74 60H285m-9-6 9 6-9 6" fill="none" stroke="#105f99" stroke-width="4" stroke-linejoin="round"/>'+label(223,38,'Exit'):
    label((divider+264)/2,dimensions?37:53,dimensions?'Estimate':'Kitchen');
  return svg('<rect x="35" y="10" width="229" height="78" fill="'+(dimensions?'#ffe5b2':'#fffaf0')+'"/>'+
    '<rect x="35" y="10" width="'+(divider-35)+'" height="78" fill="'+(dimensions?'#99d8bb':'#d3e8dc')+'"/>'+
    '<path d="M264 48V10H35V88H264V71 M'+divider+' 10V48m0 23V88" stroke="#23483d" stroke-width="3" fill="none"/>'+
    '<path d="M62 10h42" stroke="#5faabd" stroke-width="5"/>'+
    (route?'':'<path d="M264 48h-22a22 22 0 0 0 22 22" stroke="#486c5f" fill="none"/>')+
    label((35+divider)/2,route?35:dimensions?44:53,'Living room')+
    (dimensions?label(108,64,'16 × 12 ft'):'')+feature);
}
