// Never use real sign-ins or home records.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(12000);
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('dialog',d=>d.accept());
 await p.goto('http://127.0.0.1:5202/');
 await p.waitForFunction(()=>authReady&&!uid);
 assert.equal(await p.evaluate(()=>firebase.app().options.projectId),'demo-homer');
 await p.evaluate(()=>{
   state=session.record=riveraHome();ensureDomain(state);
   state.supplies.push({id:'test',unit:'gallons',name:'Interior paint',stock:1000,min:2000,shared:true,storage:'',schedule:'',claimed:''});
   showRecord();changed();
 });
 await p.click('#account');await p.fill('#email','materials'+Date.now()+'@example.test');await p.fill('#password','local-only-test');
 await p.click('#login button[value="register"]');
 await p.waitForFunction(()=>uid&&cloudChecked&&!session.pending&&state.measures);
 const home=await p.evaluate(async()=> (await callSync({})).data.record);
 assert.equal(home.measures.rooms[0].height,8);
 await p.evaluate(()=>navigateTo('skills'));
 const dialog=p.locator('dialog.materials[open]').last();
 const act=name=>dialog.getByRole('button',{name,exact:true}).click();
 await p.locator('[data-skill=paint-calc]').click();
 await dialog.getByLabel('Use measurements from').selectOption('room1');
 await act('Calculate');await act('Review shopping list');
 assert.match(await dialog.innerText(),/Listed 1 · Add 1 gallon/);
 await dialog.getByLabel('Keep reserves').first().check();
 assert.match(await dialog.innerText(),/Listed 1 · Add 3 gallons/);
 await p.context().setOffline(true);await dialog.getByLabel(/I confirm/).check();
 await act('Add one-time purchases');assert.match(await dialog.innerText(),/Save a draft/);
 await act('Save shopping draft');await p.reload();await p.waitForFunction(()=>uid&&state.measures);
 await p.locator('[data-skill=draft]').click();
 assert.match(await dialog.innerText(),/Listed 1 · Add 3 gallons/);
 await p.context().setOffline(false);await p.waitForFunction(()=>!running&&cloudChecked);
 await dialog.getByLabel(/I confirm/).check();await act('Add one-time purchases');
 await p.waitForFunction(()=>!session.pending&&state.supplies.at(-1).once);
 const record=await p.evaluate(async()=> (await callSync({})).data.record);
 assert.equal(record.supplies.find(s=>s.id==='test').once,4000);
 assert.equal(record.supplies.find(s=>s.id==='test').min,2000);
 assert.equal(await p.evaluate(()=>Materials.hasDraft()),false);
 console.log('Guest transfer, signed-in offline draft, reload and synced order passed');
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
