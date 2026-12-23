const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const lessons=require('../curriculum/repairs.js');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await require('./tour-helper.cjs')(p);
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.setDefaultTimeout(10000);
 await p.goto('http://127.0.0.1:5202/#skills');
 await p.waitForFunction(()=>authReady&&HomerSkills.catalog.toilet);
 assert.equal(await p.evaluate(()=>firebase.app().options.projectId),'demo-homer');
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.context().setOffline(true);await p.reload();
 const sk=p.locator('#skills');
 const act=id=>sk.locator('[data-skill="'+id+'"]').first().click();
 async function answer(q){
   if(q[5]){
     await act('pick-'+((q[3]+1)%3));
     assert.match(await sk.locator('#sk-feedback').innerText(),/Incorrect/);
     assert.equal(await sk.locator('[data-skill^=advance]').count(),0);
   }
   await act('pick-'+q[3]);await act('advance-yes');
 }
 async function downloads(id){
   for(const type of ['guide','quick']){
     const [download]=await Promise.all([p.waitForEvent('download'),sk.locator('a[download]').nth(type==='guide'?0:1).click()]);
     const file=fs.readFileSync(await download.path());
     const doc=await require('pdf-lib').PDFDocument.load(file);
     const count=doc.getPageCount();
     assert((await sk.locator('a[download]').nth(type==='guide'?0:1).innerText()).includes('· '+count+' page'));
     assert(file.equals(fs.readFileSync((lessons[id]?'curriculum/':'public/')+id+'-'+type+'.pdf')));
   }
 }
 for(const [id,lesson] of Object.entries(lessons)){
   assert.deepEqual(await p.evaluate(t=>SkillWork.match(t),lesson.title),[id]);
   await act('lesson-'+id);await downloads(id);await act('start');
   for(const [i,c] of lesson.chapters.entries()){
     assert.equal(await sk.locator('h2').innerText(),c.title);
     if(i===1){
       assert(await sk.locator('.repair-diagram').isVisible());
       assert.equal(await sk.locator('a[href*="youtube.com"]').first().getAttribute('href'),lesson.videos[0][1]);
       if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+id+'-lesson.png',fullPage:true});
     }
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     await act('next');
     for(const q of lesson.checks.filter(q=>q[0]===i))await answer(q);
   }
   for(const q of lesson.quiz)await answer(q);
   assert.match(await sk.locator('h2').innerText(),/Skill learned · 100%/);
   await act('library');console.log(id,'passed');
 }
 assert.equal(await p.evaluate(()=>Learning.history('result').length),8);
 await p.goto('file://'+path.resolve('../Homer-Skills-Plan/Homer-Skills.html'));
 for(const id of ['repaint','air','water','dishwasher',...Object.keys(lessons)]){
   await act('lesson-'+id);await downloads(id);await act('library');
 }
 assert.deepEqual(errors,[]);console.log('24 portable downloads verified offline');
 }finally{await b.close()}
})();
