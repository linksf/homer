// Disposable guest record. Run on the local static server with Playwright.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await require('./tour-helper.cjs')(page);
 page.setDefaultTimeout(6000);const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+(process.env.HOMER_PORT||5313)+'/');
 await page.waitForFunction(()=>authReady&&!uid);
 await page.evaluate(()=>{
  const names=['Living room','Entry','Kitchen','Study','Bedroom','Landing','Bedroom 2','Bathroom'];
  state=session.record={property:'Guest',home:{floors:2,basement:false,rooms:names.map((name,i)=>({name,id:'r'+i,type:name,floor:i<4?'1':'2',direction:''}))},selected:['equipment'],rows:{}};
  ensureDomain(state);
  const floors={};
  for(const n of [0,1]){
   const cells={};
   for(let y=0;y<10;y++)for(let x=0;x<16;x++)cells[[x,y]]=x<6?1:x<10?2:y<5?3:4;
   const openings=[['v',6,3,'Door'],['v',10,2,'Door'],['v',10,7,'Door'],['h',0,2,'Window'],['h',0,12,'Window'],['v',16,6,'Window']];
   if(!n)openings.push(['h',10,7,'Door','Front door'],['v',16,2,'Door','Side door']);
   floors[n]=encodeFloor({cells,rooms:Object.fromEntries([1,2,3,4].map(k=>[k,'r'+(4*n+k-1)])),openings,cuts:{},pins:[{id:'private',room:1,x:2,y:2,title:'PRIVATE MARKER',notes:'PRIVATE NOTES'}],stairs:[{id:'steps',x:7,y:2,room:2,rise:n?-1:1,heading:n?2:0}]});
  }
  const meeting='Across the street by the oak tree';
  state.floorPlan={version:1,floors,routes:[
   {name:'Bedroom via front door',meeting,legs:[
    {level:1,points:[[2,3],[3,3],[4,3],[5,3],[6,3],[6,2],[7,2]],stair:['steps',7,2,2]},
    {level:0,points:[[7,4],[7,5],[7,6],[7,7],[7,8],[7,9]],exit:['h',10,7,'Door']}]},
   {name:'Kitchen via side door',meeting,legs:[{level:0,points:[[11,2],[12,2],[13,2],[14,2],[15,2]],exit:['v',16,2,'Door']}]}
  ]};
  state.measures={version:1,rooms:[{room:'r0',unit:'ft',height:8,walls:[16,12,16,12],shape:roomGeometry(state,'r0').shape,openings:[]}]};
  if(!validRecord(state))throw Error('Invalid fixture');
  showRecord();changed();
 });
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.context().setOffline(true);
 const f=page.frameLocator('.plan-editor iframe'),tap=a=>f.locator('[data-act="'+a+'"]').last().click();
 const read=()=>page.evaluate(()=>state.floorPlan);
 const before=await read();
 await page.evaluate(()=>openFloorPlan());
 await tap('precision');await tap('precEdit');await f.locator('#useWalls').click();
 await f.locator('#previewDims').click();
 assert.deepEqual(await read(),before);
 await f.locator('#applyDims').click();
 const measured=await read();
 assert.equal(measured.floors[0].precision[1].width,16);
 assert.equal(await f.locator('#map [data-precision-route]').count(),2);
 assert.equal(await f.locator('#map [data-precision-pin]').count(),1);
 assert.equal(await f.locator('#map [data-precision-stair]').count(),1);
 await tap('precFocus');
 const shape=await f.locator('#map [data-r="1"]').evaluate(el=>{const b=el.getBBox();return b.width/b.height});
 assert(Math.abs(shape-16/12)<1e-6);
 await tap('precFocus');
 await page.screenshot({path:'/tmp/dim-view.png'});
 const [dl]=await Promise.all([page.waitForEvent('download'),tap('precPrint')]);
 await dl.saveAs('/tmp/dim-print.pdf');
 assert.equal((await require('pdf-lib').PDFDocument.load(require('node:fs').readFileSync(await dl.path()))).getPageCount(),1);
 await tap('undo');assert.deepEqual(await read(),before);
 await tap('redo');assert.deepEqual(await read(),measured);
 await tap('floors');await tap('floor:1');await tap('precEdit');
 await f.locator('#dimWidth').fill('9');await f.locator('#dimDepth').fill('14');
 await f.locator('#previewDims').click();
 assert.match(await f.locator('#dimResult').innerText(),/depth does not fit/);
 assert.equal(await f.locator('#applyDims').count(),0);
 assert.deepEqual(await read(),measured);
 await f.locator('#dimResult button').first().click();
 assert.deepEqual(await read(),measured);
 await f.locator('#applyDims').click();
 const after=await read();assert(!after.floors[0].precision);
 assert.equal(after.floors[1].precision[1].depth,14);
 assert.deepEqual(before.routes,after.routes);
 await tap('undo');assert.deepEqual(await read(),measured);
 // Independent floors may keep different depths. Relinking should stop before saving.
 await tap('floors');await tap('floor:1');await tap('floors');await tap('toggleOutline');
 await tap('precEdit');
 await f.locator('#dimWidth').fill('9');await f.locator('#dimDepth').fill('14');
 await f.locator('#previewDims').click();await f.locator('#applyDims').click();
 const independent=await read();
 assert.equal(independent.floors[0].precision[1].depth,12);
 assert.equal(independent.floors[1].precision[1].depth,14);
 await tap('floors');await tap('toggleOutline');
 assert.deepEqual(await read(),independent);
 await tap('close');
 await tap('undo');await tap('undo');
 await tap('precSketch');
 await page.getByRole('button',{name:'Done',exact:true}).first().click();
 await page.evaluate(()=>openFloorPlan());
 await tap('precision');
 assert.match(await f.locator('#panel').innerText(),/16 × 12 ft/);
 assert.deepEqual(errors,[]);
 console.log('Precision preview, offline PDF, conflicts across floors, stairs, pins, escape routes, undo and reopen passed');
 }finally{await browser.close()}
})();
