// Disposable profiles only. No demo operation may touch the outer record.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[],requests=[];
 page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 page.on('request',r=>{if(r.method()==='POST'&&r.frame().parentFrame())requests.push(r.url())});
 page.setDefaultTimeout(12000);
 await page.goto(process.env.ORIGIN||'http://127.0.0.1:5313/');
 await page.waitForFunction(()=>authReady&&!uid);
 const signed=process.env.DEMO_SIGNED_IN==='1';
 if(!signed){
  await page.locator('.welcome').getByText('Explore example home').click();
  await page.frameLocator('.demo-frame iframe').locator('#dashboard h2').waitFor();
  await page.getByRole('button',{name:'Exit demo'}).click();
 }
 if(signed){
  assert.equal(new URL(page.url()).hostname,'127.0.0.1');
  assert.equal(await page.evaluate(()=>firebase.app().options.projectId),'demo-homer');
  await page.evaluate(async()=>{await firebase.auth().createUserWithEmailAndPassword(Date.now()+'@example.test','local-only')});
  await page.waitForFunction(()=>uid&&cloudChecked&&!running);
 }
 await page.evaluate(()=>{state.property='My actual home';showRecord();changed(true);});
 if(signed)await page.waitForFunction(()=>!running&&!session.pending);
 const snapshot=()=>page.evaluate(()=>[JSON.stringify(state),{...localStorage},{...sessionStorage}]);
 const before=await snapshot();
 const f=page.frameLocator('.demo-frame iframe');
 await require('./tour-helper.cjs')(page,f);
 const launch=async()=>{
  await page.click('#settings');await page.click('#demo-home');
  await f.locator('#dashboard h2').waitFor();
  return page.frames().find(x=>x.url().includes('?demo=1'));
 };
 const close=()=>page.getByRole('button',{name:'Exit demo'}).click();
 const btn=name=>f.getByRole('button',{name,exact:true}).first().click();
 const dismiss=()=>f.locator('#dismiss').click();
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',animations:'disabled'})};
 const demo=await launch();
 console.log('opened',await demo.evaluate(()=>[validRecord(state),state.home.rooms.length,state.domain.instances.length,calendarEntries(state).length]));
 await shot('demo39');
 const first=await demo.evaluate(()=>state);
 assert.equal(first.home.rooms.length,15);assert.equal(first.rows.paint.length,16);
 const board=await demo.evaluate(async()=>(await HomerDemo.invoke({action:'board'})).data);
 assert.equal(Object.values(board.people).filter(p=>p.child).length,2);
 for(const i of board.items)if(!i.series)assert(!board.people[i.assigned].child);
 for(const s of first.supplies)if(s.stock<s.min)assert(board.people[s.claimed]&&!board.people[s.claimed].child);
 await f.locator('#household-shortcut').click();await btn('People');await shot('people39');
 await f.getByText('Maya Rivera · Child',{exact:true}).waitFor();await dismiss();
 await f.locator('#chores-link').click();await f.getByText('Schedules',{exact:true}).waitFor();
 assert(!/undefined/.test(await f.locator('body').innerText()));
 assert.deepEqual(await demo.evaluate(()=>[...new Set(personalAgenda(state,dateToday()).filter(i=>i.kind==='Maintenance').map(i=>i.assigned))].sort()),['alex','jordan']);
 assert.deepEqual([...new Set(board.items.filter(i=>i.series&&board.people[i.assigned].child).map(i=>i.assigned))].sort(),['leo','maya']);
 await shot('chores39');
 await f.getByText('All open chores',{exact:false}).click();
 await f.getByText('Set the table',{exact:true}).first().click();
 await btn('Done');
 await f.getByText('Saved.',{exact:true}).waitFor();
 assert.equal(await demo.evaluate(async()=>(await HomerDemo.invoke({action:'board'})).data.items.filter(i=>i.status==='Resolved').length),1);
 await btn('Shopping list');await f.getByText('Claimed by Alex Rivera').first().waitFor();await btn('Receive');await dismiss();
 assert.equal(await demo.evaluate(()=>state.supplies[0].stock),3000);
 await f.locator('#dashboard').getByText('Edit home').click();
 await f.locator('#property').fill('Changed in demo');await dismiss();
 await f.locator('#dashboard').getByText('Floor plan',{exact:true}).click();
 const map=f.frameLocator('.plan-editor iframe');
 await map.locator('[data-act="routes"]').click();
 assert.equal(await map.locator('[data-act^="routeView:"]').count(),3);
 assert.equal(await map.getByText('Needs review',{exact:true}).count(),0);
 await close();assert.deepEqual(await snapshot(),before);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.context().setOffline(true);
 const again=await launch();
 assert.equal(await again.evaluate(()=>state.property),first.property);
 assert.deepEqual(await again.evaluate(()=>state.supplies.map(s=>s.stock)),first.supplies.map(s=>s.stock));
 await f.locator('#household-shortcut').click();await btn('Projects');await btn('Open project');await btn('Finish milestone');
 await f.getByText('Undo milestone').nth(1).waitFor();await dismiss();
 await f.locator('#chores-link').click();await f.getByText('All open chores',{exact:false}).click();
 assert.equal(await again.evaluate(async()=>(await HomerDemo.invoke({action:'board'})).data.items.filter(i=>i.status==='Resolved').length),0);
 await close();
 assert.deepEqual(await snapshot(),before);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 if(signed){
  await page.context().setOffline(false);
  assert.equal(await page.evaluate(async()=>(await callSync({})).data.record.property),'My actual home');
  console.log('Verified signed-in cloud record');
 }
 if(!signed){
  await page.context().setOffline(false);
  await page.goto(new URL('/?demo=1',page.url()).href);
  await f.locator('#dashboard h2').waitFor();
  await close();
  await page.waitForFunction(()=>authReady&&state.property==='My actual home');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 }
 console.log('People, chores, shopping, editing, floor routes, offline projects and guest isolation passed');
 }finally{await browser.close()}
})();
