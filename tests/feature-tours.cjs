const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const url='http://127.0.0.1:5202/';
(async()=>{
 for(const engine of [chromium,webkit]){
  const b=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   for(const [width,height] of [[390,844],[320,568],[1280,800]]){
    const p=await b.newPage({viewport:{width,height},hasTouch:width<500,colorScheme:width===320?'dark':'light'});
    p.setDefaultTimeout(5000);
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.goto(url);
    await p.waitForFunction(()=>authReady&&!uid);
    const card=p.locator('#tour[open]');
    const skip=async feature=>{
     await p.locator('#tour[data-feature="'+feature+'"]').getByText('Skip tour').click();
     await card.waitFor({state:'detached'});
    };
    const replay=async feature=>{
     await p.locator('#settings').click();await p.locator('#tour-'+feature).click();
     await p.locator('#tour[data-feature="'+feature+'"]').waitFor();
    };
    const walk=async feature=>{
     await p.locator('#tour[data-feature="'+feature+'"]').waitFor();
     await card.locator('select:enabled').waitFor();
     const titles=await card.locator('option').allTextContents();
     for(const term of feature==='plan'?['stairs','Precision','pins','escape route','print','mistake']:['safety','results','supplies','guides','practice','caulk','maintenance'])
      assert(titles.some(t=>t.includes(term)),term);
     for(const [i,title] of titles.entries()){
      assert(title.endsWith(await card.locator('h2').innerText()));
      assert(await card.locator('.tour-path').isVisible());
      const aligned=await card.evaluate((el,i)=>{
        const preview=el.querySelector('[data-tour-preview]'),doc=preview.contentDocument;
        const frame=el.dataset.feature==='plan'?doc.querySelector('.plan-editor iframe'):preview;
        const selector=featureSteps(el.dataset.feature)[i].target;
        const target=[...frame.contentDocument.querySelectorAll(selector)].find(n=>n.getClientRects().length);
        if(!target)return false;
        const outer=frame.getBoundingClientRect(),r=target.getBoundingClientRect();
        const offset=frame===preview?0:preview.getBoundingClientRect().top;
        const box=el.querySelector('.tour-ring').getBoundingClientRect(),c=el.querySelector('.tour-card').getBoundingClientRect();
        return box.width>0&&Math.abs(box.top+4-outer.top-offset-r.top)<3&&Math.abs(box.left+4-outer.left-r.left)<3&&box.top>=-5&&box.bottom<=innerHeight+5&&
          (box.bottom<=c.top||c.bottom<=box.top||box.right<=c.left||c.right<=box.left);
      },i);
      if(!aligned)await p.screenshot({path:'/tmp/unaligned.png'});
      assert(aligned,engine.name()+' '+width+' '+title);
      assert(await card.locator('.tour-card').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().bottom<=innerHeight+1),title);
      if(process.env.SHOTS&&width===390&&[0,4,11].includes(i))await p.screenshot({path:'/tmp/'+feature+i+'.png'});
      await card.getByRole('button',{name:i===titles.length-1?'Done':'Next',exact:true}).click();
     }
     await card.waitFor({state:'detached'});
    };
    await p.locator('#welcome-skills').click();
    await walk('skills');
    assert.equal(await p.locator('#skills .sk-groups button').count(),12);
    assert.equal(await p.locator('#skills .sk-feature,#skills .sk-print,#skills [data-skill=start]').count(),0);
    assert.equal(await p.evaluate(()=>Learning.history('position').length+Learning.history('result').length),0);
    await p.reload();await p.waitForFunction(()=>authReady&&!uid);
    await p.locator('#skills .sk-search input').fill('paint');
    await replay('skills');await skip('skills');
    assert.equal(await p.locator('#skills .sk-search input').inputValue(),'paint');
    await p.goto(url);
    await p.waitForFunction(()=>authReady&&!uid);
    await p.evaluate(()=>{
     state=session.record=riveraHome();
     delete state.floorPlan;
     showRecord();changed();
    });
    const before=await p.evaluate(()=>JSON.stringify(state));
    await p.locator('#dashboard-plan').click();
    await walk('plan');
    await p.frameLocator('.plan-editor iframe').locator('#dialog[open]').waitFor();
    await p.locator('.plan-editor .bar button').click();
    assert.equal(await p.evaluate(()=>JSON.stringify(state)),before);
    await p.reload();await p.locator('#dashboard-plan').click();
    await p.frameLocator('.plan-editor iframe').locator('#dialog[open]').waitFor();
    await p.locator('.plan-editor .bar button').click();
    await replay('plan');await skip('plan');
    await p.locator('#settings').click();await p.locator('#demo-home').click();
    const demo=p.frameLocator('.demo-frame iframe');
    await demo.locator('#dashboard-plan').click();
    const tour=demo.locator('#tour[data-feature="plan"]');
    await tour.locator('select').selectOption({index:11});
    assert(await tour.locator('.tour-ring').isVisible());
    await tour.getByText('Skip tour').click();
    await demo.locator('.plan-editor .bar button').click();
    await demo.locator('[href="#skills"]').click();
    await demo.locator('#tour[data-feature="skills"]').getByText('Skip tour').click();
    await demo.locator('[href="#overview"]').click();
    await demo.locator('[href="#skills"]').click();
    await demo.locator('.sk-search input').fill('paint');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),width,'passed');await p.close();
   }
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
