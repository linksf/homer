const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib'),fs=require('node:fs'),assert=require('node:assert/strict');
const origin=process.env.ORIGIN||'http://127.0.0.1:5340/';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 await require('./tour-helper.cjs')(p);
 p.setDefaultTimeout(6500);
 const errors=[];
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 await p.goto(origin);
 const sk=p.locator('#skills');
 const act=id=>sk.locator('[data-skill="'+id+'"]').first().click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/sk40-'+n+'.png',fullPage:true})};
 const files=async()=>{
  for(const [slug,n] of [['guide',15],['quick',2]]){
   const [dl]=await Promise.all([p.waitForEvent('download'),sk.locator('[href="/repaint-'+slug+'.pdf"]').click()]);
   const buf=fs.readFileSync(await dl.path());
   assert(buf.equals(fs.readFileSync('public/repaint-'+slug+'.pdf')));
   assert.equal((await PDFDocument.load(buf)).getPageCount(),n);
  }
 };
 await p.getByText('Explore Skills',{exact:true}).click();
 await sk.locator('h2').waitFor();await shot('library');
 assert.equal(await sk.locator(".sk-groups button").count(),36);
 assert.equal(await sk.locator("a[download],.sk-feature,[data-skill=start]").count(),0);
 await sk.locator('input').fill('filter');assert.equal(await sk.locator('.sk-groups section:visible').count(),1);
 assert.deepEqual(await p.evaluate(()=>['Clean range hood filter','Replace HVAC filter','Buy range hood filter'].map(t=>SkillWork.match(t))),[['hood'],['air'],[]]);
 await act('lesson-hood');await act('start');await sk.locator('svg[aria-label]').first().waitFor();
 await act('next');await act('pick-0');assert.equal(await sk.locator('[data-skill^=advance]').count(),0);
 await act('pick-1');await act('advance-yes');await act('next');await act('next');
 for(const choice of [1,0,1,0,1]){await act('pick-'+choice);await act('advance-yes')}
 assert.equal(await sk.locator('h2').innerText(),'Skill learned · 100%');
 await act('library');
 await sk.locator('input').fill('xx-none');assert.match(await sk.locator('.sk-info').innerText(),/No matches/);
 await sk.locator('input').fill('');await act('lesson-repaint');await files();await act('start');await shot('start');
 const checkFeedback=async correct=>{
  assert.equal(await sk.locator('#sk-feedback h3').innerText(),correct?'✓ Correct':'✕ Incorrect');
  for(const scheme of ['dark','light']){
   await p.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
   for(const selector of ['.sk-chosen','#sk-feedback']){
    const [red,green]=await sk.locator(selector).evaluate(el=>getComputedStyle(el).borderColor.match(/\d+/g).map(Number));
    assert(correct?green>red:red>green);
   }
  }
 };
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setViewportSize({width:320,height:660});await fit();await act('next');await act('pick-0');
 assert.equal(await sk.locator('[data-skill^=advance]').count(),0);await checkFeedback(false);await act('pick-1');await checkFeedback(true);await act('advance-yes');
 await act('pick-0');await act('advance-yes');await fit();
 await p.setViewportSize({width:390,height:844});await shot('sheen');
 await act('next');await act('pick-2');await act('advance-yes');
 await act('next');await sk.locator('summary').click();await sk.locator('input').first().check();
 await act('library');await act('resume-repaint');assert(await sk.locator('input').first().isChecked());
 await act('next');await act('pick-1');await act('advance-yes');
 await act('next');await act('next');await shot('roller');await act('next');await act('pick-2');await act('advance-yes');await act('next');
 for(const misses of [2,1,0]){
  const correct=[1,2,0,1,2];
  for(let i=0;i<5;i++){
   if(!i){await act('pick-0');assert.equal(await sk.locator('[data-skill^=advance]').count(),0)}
   const wrong=i>0&&i<=misses;
   await act('pick-'+(wrong? (correct[i]+1)%3:correct[i]));if(wrong)await checkFeedback(false);await act(wrong?'advance-no':'advance-yes');
  }
  assert.equal(await sk.locator('h2').innerText(),(misses>1?'Try again':'Skill learned')+' · '+(100-20*misses)+'%');
  if(misses){await act('review-1');await act('result');await act('retry')}
 }
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await p.context().setOffline(true);
 await p.reload();await sk.locator('h2').waitFor();await act('lesson-repaint');await files();await act('start');await files();
 await p.context().setOffline(false);
 await p.goto(origin+'?demo=1');const f=p.frameLocator('.demo-frame iframe');
 await require('./tour-helper.cjs')(p,f);
 await f.locator('#home-navigation [href="#skills"]').click();await f.locator('#skills h2').waitFor();
 await fit(); await shot('demo');
 assert.equal(await f.locator('#home-navigation [href="#paint"]').isVisible(),false);
 await f.locator('#home-navigation >button').click();await f.locator('#picker button').filter({hasText:/Paint/}).first().click();
 await f.locator('[data-section="paint"].current').waitFor();
 await p.setViewportSize({width:1280,height:850});await f.locator('#home-navigation [href="#skills"]').click();await shot('desktop');
 assert.deepEqual(errors,[]);
 console.log('Skill library, checklists, safety, 60/80/100%, review, both PDFs online and offline, demo navigation passed');
 }finally{await browser.close()}
})();
