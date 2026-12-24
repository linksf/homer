const assert=require('node:assert/strict'), {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const lessons=require('../public/field-lessons.js');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:320,height:690},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(7000);
  await require('./tour-helper.cjs')(p);
  await p.goto(process.env.ORIGIN||'http://127.0.0.1:5202/#skills');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.context().setOffline(true);
  await p.reload();
  const sk=p.locator('#skills');
  await sk.locator('[data-skill="lesson-alarms"]').waitFor();
  const click=id=>sk.locator('[data-skill="'+id+'"]').first().click();
  for(const [id,l] of Object.entries(lessons)){
   console.log(id);
   assert.equal(l.quiz.length,5);
   assert.equal(new Set(l.quiz.map(q=>q[3])).size,2);
   assert.deepEqual(await p.evaluate(title=>SkillWork.match(title),l.title),[id]);
   assert(l.chapters.every(c=>c.parts.length===2&&c.parts.every(a=>a.length===2)));
   assert(l.order.every(a=>a[3]===false));
   await click('lesson-'+id);
   for(const [kind,n] of [['guide',4],['quick',1]]){
    const url=await sk.locator('a[href="/'+id+'-'+kind+'.pdf"]').getAttribute('href');
    const data=await p.evaluate(async url=>Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())),url);
    assert.equal((await PDFDocument.load(Uint8Array.from(data))).getPageCount(),n);
   }
   await click('start');
   assert.equal(await sk.locator('svg[aria-label]').count(),1);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await click('next');
   await click('pick-'+(1-l.quiz[0][3]));
   assert.equal(await sk.locator('[data-skill^=advance]').count(),0);
   await click('pick-'+l.quiz[0][3]);await click('advance-yes');
   await click('next');await click('next');
   for(const q of l.quiz){
    assert.equal(await sk.locator('h2').innerText(),q[1]);
    await click('pick-'+q[3]);await click('advance-yes');
   }
   assert.match(await sk.locator('h2').innerText(),/100%/);
   await click('library');
  }
  assert.deepEqual(errors,[]);
  console.log('All 23 lessons and 46 offline PDFs passed');
 }finally{await browser.close()}
})();
