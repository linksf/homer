const {chromium,webkit}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const url=process.env.PILOT_URL||'http://127.0.0.1:5244/';
if(!/^http:\/\/127\.0\.0\.1:5244\/$|^https:\/\/homer-3d045--skills-[a-z0-9-]+\.web\.app\/$/.test(url))throw Error('Expected a private preview');
const key=fs.readFileSync('../Homer-Skills-Plan/Pilot-key.txt','utf8').trim();
(async()=>{
for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{});
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[];p.setDefaultTimeout(12500);
 p.on('pageerror',e=>{console.log(e.message.slice(0,140));errors.push('pageerror')});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))});
 p.on('request',r=>{if(/^http/.test(r.url())&&(![url,url+'pilot.bin',url+'pilot.js',url+'favicon.ico'].includes(r.url())||r.method()!=='GET'))errors.push('unplanned request')});
 if(!process.env.PILOT_URL)await p.route(url,async route=>{
  const response=await route.fetch();
  await route.fulfill({response,headers:{...response.headers(),'Content-Security-Policy':require('../firebase.pilot.json').hosting.headers[0].headers.at(-1).value}});
 });
 await p.goto(url);
 const unlock=async value=>{await p.fill('#code',value);await p.click('#unlock button')};
 await unlock('0'.repeat(64));await p.getByText(/Could not unlock/).waitFor();assert.equal(await p.locator('iframe').count(),0);
 await unlock(key);
 const f=p.frameLocator('iframe').first(),sk=f.locator('#skills');
 await require('./tour-helper.cjs')(p,f);
 await f.locator('#dashboard h2').waitFor();
 const nav=k=>f.locator('#home-navigation [href="#'+k+'"]').click();
 await nav('schedule');
 const card=f.locator('#records .entry-card').filter({hasText:'Change return air filter'}).first();
 await card.getByText('Learn how').click();
 await sk.locator('[data-skill=return]').click();await card.waitFor();
 await nav('skills');
 assert.equal(await sk.locator('.sk-groups button').count(),12);
 const act=k=>sk.locator('[data-skill="'+k+'"]').first().click();
 await act('lesson-caulk');await act('start');
 await sk.locator('.sk-term').filter({hasText:'weep holes'}).first().tap();
 await f.locator('.sk-definition').waitFor();await f.locator('.sk-definition').click();
 const [dl]=await Promise.all([p.waitForEvent('download'),sk.locator('a[download]').first().click()]);
 assert(fs.readFileSync(await dl.path()).equals(fs.readFileSync('curriculum/caulk-guide.pdf')));
 await act('library');await act('paint-calc');
 const d=f.locator('dialog.materials[open]').last();
 await d.getByLabel('Use measurements from').selectOption('room1');
 await d.getByText('Calculate',{exact:true}).click();await d.getByText('Review shopping list').click();
 await d.getByLabel(/I confirm/).check();await d.getByText('Add one-time purchases').click();
 await f.locator('#picker').getByText(/Interior paint · One-time/).first().waitFor();
 await p.click('#feedback');await p.locator('#survey select').first().selectOption({index:1});await p.click('#back');
 await p.click('#exit');await unlock(key);await f.locator('#dashboard h2').waitFor();
 assert.equal(await p.frames()[1].evaluate(()=>state.supplies.some(s=>s.once)),false);
 await f.getByRole('button',{name:'Floor plan',exact:true}).first().click();
 await f.frameLocator('iframe[title="Floor plan editor"]').locator('#panel button').first().waitFor();
 assert.deepEqual(errors,[]);console.log(engine.name(),'pilot passed');
 }finally{await b.close()}
}
})();
