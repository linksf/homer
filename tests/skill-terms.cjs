const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const errors=[];
 for(const mobile of [true,false]){
   const p=await b.newPage({viewport:{width:mobile?320:900,height:700},isMobile:mobile,hasTouch:mobile,
     colorScheme:mobile?'light':'dark',offline:mobile,reducedMotion:'reduce'});
   await require('./tour-helper.cjs')(p);
   p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
   await p.goto(mobile?'file://'+path.resolve('../Homer-Skills-Plan/Homer-Skills-36.html'):'http://127.0.0.1:5202/#skills');
   const sk=p.locator('#skills'),tip=p.locator('.sk-definition');
   const act=id=>sk.locator('[data-skill="'+id+'"]').first().click();
   const term=name=>sk.locator('.sk-term').filter({hasText:name}).first();
   await act('lesson-caulk');await act('start');
   const weep=term(/^weep holes$/i);
   if(mobile)await weep.tap();else await weep.hover();
   await tip.waitFor();assert.match(await tip.innerText(),/trapped water/);
   const box=await tip.boundingBox();assert(box.x>=0&&box.x+box.width<=p.viewportSize().width&&box.y>=0&&box.y+box.height<=700);
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/glossary-'+mobile+'.png'});
   if(mobile){
     await weep.tap();assert(await tip.isHidden());
     await weep.tap();await sk.locator('progress').tap();assert(await tip.isHidden());
     await sk.locator('summary').first().click();
     const item=sk.locator('details label').filter({hasText:'Compatible bathroom silicone'}).first();
     await item.locator('.sk-term').last().tap();
     assert(await tip.isVisible());assert(!await item.locator('input').isChecked());
     await item.locator('input').check();assert(await item.locator('input').isChecked());
   }else{
     await p.mouse.move(1,1);await tip.waitFor({state:'hidden'});
     await p.keyboard.press('Tab');await weep.focus();await tip.waitFor();
     await p.keyboard.press('Escape');assert(await tip.isHidden());
     await p.keyboard.press('Enter');assert(await tip.isVisible());
   }
   await act('next');assert(await tip.isHidden());
   const lookup=sk.locator('.sk-lookups .sk-term').first();
   await lookup.click();assert(await tip.isVisible());
   assert.equal(await sk.locator('.sk-chosen').count(),0);
   await tip.click();assert(await tip.isHidden());
   await act('library');assert(await tip.isHidden());
   for(const [id,re] of [['water',/refrigerator/],['faucet',/faucet/]]){
     await act('lesson-'+id);await act('start');await term(/cartridge$/i).click();
     assert.match(await tip.innerText(),re);await tip.click();await act('library');
   }
   const coverage=await p.evaluate(()=>{
     const counts={};
     for(const [id,l] of Object.entries(HomerSkills.catalog)){
       const box=document.createElement('section');
       box.className='sk-part';
       const body=document.createElement('div');body.append(box);
       box.textContent=l.chapters.map(c=>c.parts.flat().join(' ')).join(' ');
       const before=box.textContent;
       SkillTerms.mark(body,id);
       const meanings=new Set([...body.querySelectorAll('[hidden] span')].map(el=>el.textContent));
       if(box.textContent!==before||meanings.has(''))throw Error('Invalid glossary for '+id);
       counts[id]=meanings.size;
     }
     return counts;
   });
   assert.equal(Object.keys(coverage).length,36);
   assert(Object.values(coverage).every(n=>n>=5));
   console.log(coverage);
   console.log(mobile?'Offline touch':'Desktop hover and keyboard','passed');
   await p.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
