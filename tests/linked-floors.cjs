// Run against a local Homer static server. Guest-only, disposable browser profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await require('./tour-helper.cjs')(page);
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.setDefaultTimeout(6000);
 await page.goto('http://127.0.0.1:'+(process.env.HOMER_PORT||5313)+'/');
 await page.waitForFunction(()=>authReady&&!uid);
 await page.evaluate(()=>{
  state=session.record={property:'Guest',home:{floors:1,basement:false,rooms:['Kitchen','Office','Hall'].map((name,i)=>({name,id:'r'+i,type:name,floor:'1',direction:''}))},selected:['equipment'],rows:{}};
  ensureDomain(state);
  const item=saveDomainInstance(state,'equipment',null,['Printer','','','','','','',''],1,'');
  addInstanceLog(state,item.id,dateToday(),'Cleaned');
  showRecord();changed();
 });
 const open=async()=>page.locator('#dashboard').getByText('Floor plan',{exact:true}).click();
 const f=page.frameLocator('.plan-editor iframe');
 const tap=a=>f.locator('[data-act="'+a+'"]').last().click();
 const record=()=>page.evaluate(()=>state);
 const choose=name=>f.getByRole('button',{name,exact:true}).first().click();
 await open();await tap('first');await choose('Kitchen');
 await tap('attach');await choose('Right');await choose('Office');
 const read=async()=>(await record()).floorPlan.floors;
 const go=async n=>{await tap('floors');await tap('floor:'+n)};
 const edge=async side=>{await tap('pick');await choose(side)};
 const shape=p=>p.runs.flatMap(([x,y,w])=>Array.from({length:w},(_,i)=>[x+i,y]));
 const aligned=plans=>{
  for(const p of Object.values(plans)){
   assert.deepEqual(shape(p),shape(plans[0]));
   assert.deepEqual(p.cuts,plans[0].cuts);
  }
 };
 await tap('stairs');await f.locator('#stairLayout').selectOption('whole');await tap('saveStair');
 const original=await read(),id=original[0].stairs[0].id;
 await tap('editStair:'+id);
 await f.locator('[data-r="1"]').tap();
 await tap('saveStair');
 const moved=await read(),st=moved[0].stairs[0];
 assert.equal(st.room,1);assert.equal(moved[1].stairs[0].x,st.x);
 assert.equal(moved[1].stairs[0].y,st.y);
 assert.equal(moved[1].stairs[0].heading,(st.heading+2)%4);
 await tap('undo');assert.deepEqual(await read(),original);
 await tap('redo');assert.deepEqual(await read(),moved);
 await tap('list');await tap('select:2');
 await tap('stairs');await tap('rise:-1');await f.locator('#stairLayout').selectOption('whole');await tap('saveStair');
 const three=await read();assert.equal(three[-1].stairs.length,1);
 // Independent middle level must not sever sync between the remaining two.
 await tap('floors');await tap('toggleOutline');
 const independent=await read();
 await go(1);await edge('Right');await tap('more');
 const linked=await read();
 assert.deepEqual(linked[0],independent[0]);
 assert.deepEqual(shape(linked[1]),shape(linked[-1]));
 assert.notDeepEqual(shape(linked[1]),shape(three[1]));
 await tap('undo');await tap('undo');assert.deepEqual(await read(),three);
 await edge('Right');await tap('open:Window');await tap('back');
 await go(1);await edge('Right');await tap('more');
 const grown=await read();aligned(grown);
 assert.equal(grown[0].openings[0][1],15);
 assert.equal(grown[1].openings.length,0);
 assert.deepEqual(grown[0].rooms,original[0].rooms);
 await tap('undo');assert.deepEqual((await read())[1],moved[1]);
 await tap('redo');assert.deepEqual(await read(),grown);
 await go(0);await edge('Right');await tap('more');
 const inside=await read();assert.notDeepEqual(inside[0].runs,grown[0].runs);
 assert.deepEqual(inside[1],grown[1]);assert.deepEqual(inside[-1],grown[-1]);
 await tap('back');await go(-1);await edge('Top');await tap('shapes');
 await tap('preset:angle');await tap('applyShape');
 const cut=await read();aligned(cut);assert.equal(Object.keys(cut[0].cuts).length,1);
 await tap('square');aligned(await read());
 await edge('Bottom');await tap('more');aligned(await read());
 await tap('minus');await tap('minus');await tap('minus');
 const limit=await read();await tap('minus');
 assert.deepEqual(await read(),limit);
 assert.match(await f.locator('#notice').innerText(),/stairs/);
 assert.deepEqual(errors,[]);
 console.log('Stair relocation, three floors, exterior and interior edits, windows, angles, conflict and history passed.');
 }finally{await browser.close()}
})();
