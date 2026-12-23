// Disposable guest record. Run on the local static server with Playwright.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await require('./tour-helper.cjs')(page);
 const errors=[];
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
  if(!validRecord(state))throw Error('Invalid fixture');
  showRecord();changed();
 });
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.context().setOffline(true);
 await page.locator('#dashboard').getByText('Floor plan',{exact:true}).click();
 const f=page.frameLocator('.plan-editor iframe');
 const tap=a=>f.locator('[data-act="'+a+'"]').last().click();
 await tap('routes');await tap('routePDF');
 assert.equal(await f.locator('input:checked').count(),2);
 await f.locator('#previewPDF').click();
 await f.locator('#nextPDF').click();
 assert.match(await f.locator('#pdfFloor').innerText(),/Floor 2/);
 const pending=page.waitForEvent('download');
 await f.locator('#savePDF').click();
 const file=await pending;
 if(process.env.ESCAPE_PDF)await file.saveAs(process.env.ESCAPE_PDF);
 await f.locator('#editPDF').click();
 await f.locator('input[type=checkbox]').first().uncheck();
 await f.locator('#previewPDF').click();await f.locator('#nextPDF').click();
 assert.match(await f.locator('#pdfFloor').innerText(),/Floor 2/);
 assert.deepEqual(errors,[]);
 console.log('Offline PDF download, multi-route selection and separate floor previews passed.');
 }finally{await browser.close()}
})();
