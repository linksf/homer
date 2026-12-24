// Read-only Hosting verification in a fresh guest browser. No account or home writes.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url='https://homer-3d045.web.app/';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await require('./tour-helper.cjs')(p);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'#skills');
  await p.waitForFunction(()=>authReady&&HomerSkills.catalog.toilet);
  assert.equal(await p.evaluate(()=>firebase.app().options.projectId),'homer-3d045');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  const lessons=require('../curriculum/review-register.json');
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const files=await p.evaluate(async()=>{
    const shell=(await caches.keys()).find(name=>name.startsWith('homer-shell-'));
    if(!shell)throw Error('Missing offline shell');
    return (await (await caches.open(shell)).keys()).map(x=>new URL(x.url).pathname);
  });
  assert.equal(files.filter(x=>x.endsWith('.pdf')).length,lessons.length*2);
  await p.context().setOffline(true);
  await p.reload();
  const sk=p.locator('#skills');
  const act=id=>sk.locator('[data-skill="'+id+'"]').first().click();
  for(const {id} of lessons){
   await act('lesson-'+id);
   for(const type of ['guide','quick']){
    const name=id+'-'+type+'.pdf';
    const href=await sk.locator('a[download][href="/'+name+'"]').getAttribute('href');
    const digest=await p.evaluate(async href=>{
     const response=await fetch(href);
     return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())));
    },href);
    assert(Buffer.from(digest).equals(require('node:crypto').createHash('sha256').update(fs.readFileSync('public/'+name)).digest()),name);
   }
   await act('start');
   await sk.locator('.sk-part').first().waitFor();
   await act('library');
   console.log(id,'offline passed');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
