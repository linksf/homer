// Synthetic users on demo-homer only. Never point at a real project.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const origin='http://127.0.0.1:5202/';
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
 async function device(url=origin){
   const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
   await require('./tour-helper.cjs')(p);
   p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
   p.setDefaultTimeout(15000);
   await p.goto(url);
   await p.waitForFunction(()=>authReady&&!uid);
   assert.equal(await p.evaluate(()=>firebase.app().options.projectId),'demo-homer');
   return p;
 }
 const act=(p,id)=>p.locator('#skills [data-skill="'+id+'"]').first().click();
 const p=await device(origin+'?demo=1');
 const frame=p.frameLocator('.demo-frame iframe');
 await require('./tour-helper.cjs')(p,frame);
 const demo=await (async()=>{await frame.locator('#dashboard h2').waitFor();return p.frames().find(t=>t.url().includes('?demo=1'))})();
 await frame.locator('#home-navigation [href="#schedule"]').click();
 const card=frame.locator('#records .entry-card').filter({hasText:'Change return air filter'}).first();
 const before=await demo.evaluate(()=>JSON.stringify(state));
 const action=(loc,name)=>loc.getByRole('button',{name,exact:true}).first().click();
 await action(card,'Learn how');
 assert.match(await frame.locator('#skills h2').innerText(),/return air/);
 await act(frame,'start');await act(frame,'next');await act(frame,'pick-0');
 assert.equal(await frame.locator('[data-skill^="advance-"]').count(),0);
 await act(frame,'pick-1');await act(frame,'advance-yes');await act(frame,'next');await act(frame,'next');
 for(const n of [1,0,1,1,0]){await act(frame,'pick-'+n);await act(frame,'advance-yes')}
 assert.equal(await frame.locator('#skills h2').innerText(),'Skill learned · 100%');
 assert.equal(await demo.evaluate(()=>JSON.stringify(state)),before);
 assert.equal(await demo.evaluate(()=>Learning.history('practice').length),0);
 await act(frame,'return');await action(card,'Complete');await action(frame,'Complete task');
 await frame.locator('.practice-dialog input').first().check();await action(frame,'Save practice');
 assert.equal(await demo.evaluate(()=>Learning.history('practice').length),1);
 await frame.locator('#dismiss').click();
 await frame.locator('#home-navigation [href="#skills"]').click();await act(frame,'history');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/history41.png'});
 assert.match(await frame.locator('#skills').innerText(),/Practiced 1 time/);
 await demo.evaluate(async()=>{
  await HomerDemo.invoke({action:'newProject',id:'lessonproject',room:'room1',linked:[],title:'Repaint living room',start:'',target:'',goal:''});
  HomerHouse.openProject('alex','lessonproject');
 });
 await action(frame,'Learn how');await act(frame,'return');
 await frame.getByLabel('Project status').selectOption('Closed');await action(frame,'Save status');
 p.once('dialog',d=>d.accept());await action(frame,'Confirm closeout');await action(frame,'Skip');
 assert.equal(await demo.evaluate(()=>Learning.history('practice').length),1);
 await frame.locator('#dismiss').click();
 await demo.evaluate(()=>{
   state.rows.schedule=[['Change filter','Hall','','','6','','']];showRecord();navigateTo('schedule');
 });
 const legacy=frame.locator('#records .entry-card').filter({hasText:'Change filter'}).last();
 await action(legacy,'Learn how');await action(frame,'Replace a refrigerator water filter');
 await act(frame,'return');assert(await legacy.isVisible());
 await action(p,'Exit demo');assert.equal(await p.evaluate(()=>Learning.history('practice').length),0);
 console.log('Return filter reminder, safety, return to task, practice and demo isolation passed');
 await p.goto(origin+'#skills');
 await act(p,'lesson-repaint');await act(p,'start');await act(p,'next');await act(p,'pick-1');await act(p,'advance-yes');
 await p.reload();await act(p,'resume-repaint');assert.match(await p.locator('#skills h2').innerText(),/ventilation/);
 await act(p,'library');await act(p,'manual');await action(p,'Save practice');
 assert.equal(await p.evaluate(()=>Learning.history('practice').length),1);
 const email='learner'+Date.now()+'@example.test';
 async function login(tab,register,address=email){
   await tab.click('#account');await tab.fill('#email',address);await tab.fill('#password','local-test-only');
   await tab.click('#login button[value="'+(register?'register':'login')+'"]');
   await tab.waitForFunction(()=>uid&&cloudChecked&&!running);
 }
 p.on('dialog',d=>d.accept());
 await login(p,true);
 const synced=async tab=>{
   const ok=await tab.evaluate(()=>Learning.sync());
   if(!ok)console.log('sync error',await tab.evaluate(()=>Learning.status()));
   assert(ok);
 };
 await p.evaluate(()=>Learning.bind('my_rule','water'));
 await synced(p);
 assert.equal(await p.evaluate(()=>Learning.history('practice').length),1);
 assert.equal(await p.evaluate(()=>Learning.position('repaint').step),2);
 const q=await device();await login(q,false);await synced(q);
 assert.equal(await q.evaluate(()=>Learning.linked('my_rule')),'water');
 await q.goto(origin+'#skills');await q.waitForFunction(()=>uid&&Learning.position('repaint')?.step===2);
 await act(q,'lesson-repaint');await act(q,'start');assert.match(await q.locator('#skills h2').innerText(),/ventilation/);
 await q.context().setOffline(true);
 await act(q,'pick-0');await act(q,'advance-yes');await act(q,'library');await act(q,'manual');
 await q.selectOption('#skills select','air');await action(q,'Save practice');
 await q.reload();await q.waitForFunction(()=>uid&&Learning.history('practice').length===2);
 await q.context().setOffline(false);await synced(q);await synced(p);
 assert.equal(await p.evaluate(()=>Learning.position('repaint').step),3);
 assert.equal(await p.evaluate(()=>Learning.history('practice').length),2);
 await q.evaluate(()=>navigateTo('skills'));await act(q,'lesson-water');await act(q,'start');await act(q,'next');
 await act(q,'pick-0');await act(q,'advance-yes');await act(q,'next');await act(q,'next');
 for(const n of [0,1,1,0,0]){
   await act(q,'pick-'+n);await act(q,n===0&&await q.locator('[data-skill=advance-no]').count()?'advance-no':'advance-yes');
 }
 await synced(q);await synced(p);await synced(p);
 assert.deepEqual(await p.evaluate(()=>Learning.history('result').map(e=>e.answers)),[[true,true,true,true,false]]);
 const other=await device();await login(other,true,'other'+email);await synced(other);
 assert.equal(await other.evaluate(()=>Learning.history('practice').length),0);
 const owner=await p.evaluate(()=>uid);
 const code=await other.evaluate(async account=>{try{await firebase.functions().httpsCallable('sync_learning')({account});return 'leak'}catch(e){return e.code}},owner);
 assert.equal(code,'functions/permission-denied');
 console.log('Guest transfer, second device resume, offline edits, reload, isolation and ID mismatch rejection passed');
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
