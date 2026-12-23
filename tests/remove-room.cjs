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
 const remove=async()=>{await tap('askRemoval');await tap('removeRoom')};
 await open();await tap('first');await choose('Kitchen');
 const first=await record();
 await tap('attach');await choose('Right');await choose('Office');
 await tap('pick');await choose('Left');await tap('open:Door');await tap('back');
 await tap('items');await tap('mark:'+first.domain.instances[0].id);
 await f.locator('#map').tap({position:{x:200,y:186}});await tap('confirmPin');await tap('back');
 await tap('stairs');await tap('saveStair');
 const before=await record();
 assert.equal(before.floorPlan.floors[0].pins.length,1);
 assert.equal(before.floorPlan.floors[1].stairs.length,1);
 await tap('askRemoval');
 assert(await f.getByText(/both connected floors/).isVisible());
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/confirm.png'});
 await f.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.deepEqual(await record(),before);
 await remove();
 const after=await record();
 assert.deepEqual(after.domain,before.domain);assert.deepEqual(after.home,before.home);
 assert.deepEqual(after.floorPlan.floors[0],first.floorPlan.floors[0]);
 assert.equal(after.floorPlan.floors[1].stairs.length,0);
 await tap('undo');assert.deepEqual(await record(),before);
 await tap('redo');assert.deepEqual(await record(),after);
 await tap('attach');await choose('Bottom');await choose('Office');
 await tap('items');assert(await f.getByText('Place',{exact:true}).isVisible());
 await tap('back');await tap('undo');await tap('undo');
 await tap('undo'); // undo stairs, leaving two rooms
 await remove();await remove();
 assert.equal((await record()).floorPlan,undefined);
 assert.deepEqual((await record()).domain,before.domain);
 await tap('undo');assert.deepEqual(await record(),first);
 await tap('redo');await tap('first');await choose('Hall');
 await tap('attach');await choose('Right');await choose('Kitchen');
 await tap('attach');await choose('Right');await choose('Office');
 await tap('list');await tap('select:2');await remove();
 await tap('floors');await f.locator('#levelLayout').selectOption('whole');await tap('addLevel:1');
 assert.equal(Object.keys((await record()).floorPlan.floors[1].rooms).length,2);
 await remove();
 assert.equal(Object.keys((await record()).floorPlan.floors[1].rooms).length,1);
 assert.deepEqual(errors,[]);
 console.log('Cancel, delete, stairs, openings, records, re-placement, history, last space and separated wings passed.');
 }finally{await browser.close()}
})();
