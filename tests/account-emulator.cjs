// Run only on the local demo-homer emulators. Each browser context starts
// with independent storage and each test uses a new synthetic email.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const origin='http://127.0.0.1:'+(process.env.HOMER_PORT||5002);
const email='demo.owner-'+Date.now()+'@example.test',pw='local-only-test';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
 const errors=[];
 async function device(width=390){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true});
  await require('./tour-helper.cjs')(p);
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.setDefaultTimeout(25000);
  await p.goto(origin);
  await p.waitForFunction(()=>authReady&&!uid);
  assert.equal(await p.evaluate(()=>firebase.app().options.projectId),'demo-homer');
  assert(await p.locator('#account svg').isVisible());
  return p;
 }
 async function signup(p,button='login',address=email){
  await p.click('#account');
  await p.fill('#email',address);await p.fill('#password',pw);
  await p.click('#login button[value="'+button+'"]');
  await p.waitForFunction(()=>!!uid);
 }
 const synced=p=>p.waitForFunction(()=>uid&&cloudChecked&&!session.pending&&!running&&!remote);
 const guest=async(p,title)=>{
  await p.getByRole('button',{name:'Create home',exact:true}).click();
  await p.locator('.home-setup-form input').first().fill(title);
  await p.getByRole('button',{name:'Continue to rooms'}).click();
  await p.getByRole('button',{name:'Create home',exact:true}).click();
  await p.getByRole('button',{name:'Skip tour'}).click();
  assert.equal(await p.evaluate(()=>state.property),title);
 };
 try{
  const p=await device();
  await p.click('#settings');
  assert(!await p.locator('#login').isVisible());await p.click('#dismiss');
  await guest(p,'Before signup');
  await p.evaluate(()=>{
   saveDomainInstance(state,'equipment',null,['Washer','Demo','Model','','','','',''],1,'');
   showRecord();changed();
  });
  await p.locator('#dashboard').getByText('Floor plan',{exact:true}).click();
  const f=p.frameLocator('.plan-editor iframe');
  await f.locator('[data-act="first"]').last().click();
  await f.locator('#nameForm input').fill('Guest study');await f.locator('#nameForm .dark').click();
  await p.locator('.plan-editor .bar button').click();
  const before=await p.evaluate(()=>state);
  assert(before.floorPlan&&before.domain.instances.length);
  await p.click('#account');
  assert(await p.locator('#guestNote').isVisible());
  if(process.env.SHOTS)await p.screenshot({animations:'disabled',path:process.env.SHOTS+'/account38.png'});
  await p.click('#dismiss');
  // Exercise a failed first cloud write and retry from the UID cache.
  await p.evaluate(()=>{callSync=async()=>{throw Error('Interrupted test upload')}});
  await signup(p,'register');
  await p.waitForFunction(()=>cloudPhase==='error'&&!running);
  assert.deepEqual(await p.evaluate(()=>state),before);
  assert(await p.evaluate(()=>session.pending&&!!localStorage.getItem(storageKey(null))));
  await p.reload();await synced(p);
  assert.equal(await p.evaluate(()=>localStorage.getItem(storageKey(null))),null);
  assert.deepEqual(await p.evaluate(()=>state),before);
  assert.equal(await p.locator('#account span').innerText(),'DO');
  if(process.env.SHOTS)await p.locator('header').screenshot({path:process.env.SHOTS+'/signed38.png'});
  console.log('Signup, interrupted upload, reload, retry and initials passed');
  const second=await device(320);
  await guest(second,'Different guest home');
  await signup(second);await synced(second);
  assert.deepEqual(await second.evaluate(()=>state),before);
  assert.equal(await second.evaluate(()=>JSON.parse(localStorage.getItem(storageKey(null))).record.property),'Different guest home');
  assert(await second.evaluate(()=>document.querySelector('#account').getBoundingClientRect().right<=innerWidth));
  await second.click('#account');await second.click('#logout');
  await second.waitForFunction(()=>authReady&&!uid&&state.property==='Different guest home');
  assert(await second.locator('#account svg').isVisible());
  console.log('Fresh sign-in downloaded complete home, existing account and unrelated guest both preserved');
  const direct=await device();
  await guest(direct,'Immediate save');
  await signup(direct,'register','test-'+email);await synced(direct);
  assert.equal(await direct.evaluate(()=>session.revision),1);
  assert.equal(await direct.evaluate(()=>localStorage.getItem(storageKey(null))),null);
  assert.deepEqual(errors,[]);
  console.log('Immediate signup save passed');
  const empty=await device();
  await signup(empty,'register','empty-'+email);await synced(empty);
  await empty.click('#account');await empty.click('#logout');
  await empty.waitForFunction(()=>authReady&&!uid);
  await guest(empty,'Recovered guest home');
  await signup(empty,'login','empty-'+email);await synced(empty);
  assert.equal(await empty.evaluate(()=>!!state.home),false);
  await empty.click('#account');
  empty.once('dialog',d=>d.accept());
  await empty.click('#claimHome');await synced(empty);
  assert.equal(await empty.evaluate(()=>state.property),'Recovered guest home');
  assert.equal(await empty.evaluate(()=>localStorage.getItem(storageKey(null))),null);
  console.log('Explicit transfer to an existing empty account passed');
  const google=await device();
  await guest(google,'Google home');
  const photo='https://lh3.googleusercontent.com/emulator-avatar';
  await google.context().route(photo,route=>route.fulfill({path:__dirname+'/../public/icon-192.png',contentType:'image/png'}));
  await google.click('#account');
  const pop=google.waitForEvent('popup');
  await google.click('#google');
  const popup=await pop;
  await popup.waitForLoadState();
  await popup.getByText('Add new account').click();
  await popup.fill('#email-input','google-'+email);
  await popup.fill('#display-name-input','Homer Tester');
  await popup.fill('#profile-photo-input',photo);
  await popup.getByRole('button',{name:/sign in with google/i}).click();
  await synced(google);
  assert.equal(await google.evaluate(()=>state.property),'Google home');
  assert.equal(await google.evaluate(()=>session.revision),1);
  assert.equal(await google.evaluate(()=>localStorage.getItem(storageKey(null))),null);
  await google.locator('#account img').waitFor({state:'visible'});
  assert.equal(await google.locator('#account img').getAttribute('src'),photo);
  await google.context().unroute(photo);
  await google.context().route(photo,route=>route.abort());
  await google.reload();await synced(google);
  assert.equal(await google.locator('#account span').innerText(),'HT');
  assert(await google.locator('#account img').isHidden());
  assert.deepEqual(errors,[]);
  console.log('Google emulator signup, photo and initials fallback passed');
 }finally{await browser.close()}
})();
