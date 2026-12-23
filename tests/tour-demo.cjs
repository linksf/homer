const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 for(const engine of [chromium,webkit]){
  const b=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   for(const [width,height] of [[390,844],[320,568],[1280,800]]){
    const p=await b.newPage({viewport:{width,height},colorScheme:width===320?'dark':'light',hasTouch:width<500});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.goto('http://127.0.0.1:5202/');
    await p.waitForFunction(()=>authReady&&!uid);
    const before=await p.evaluate(()=>JSON.stringify(state));
    await p.locator('.welcome').getByText('Take a tour',{exact:true}).click();
    const demo=p.frameLocator('.demo-frame iframe'),card=demo.locator('#tour .tour-card');
    await card.waitFor();
    const jump=card.getByLabel('Jump to a tour topic'),options=await jump.locator('option').allTextContents();
    for(const topic of ['floor plan','repair in Skills','shop','household','Try it yourself']){
     const index=options.findIndex(s=>s.includes(topic));assert(index>=0);
     await jump.selectOption(String(index));
     const title=await card.locator('h2').innerText();
     assert(title.includes(topic),title);
     const ok=await card.evaluate(el=>{
      const r=el.getBoundingClientRect(),ring=document.querySelector('.tour-ring').getBoundingClientRect();
      return r.left>=0&&r.top>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth&&
       ring.width>0&&ring.top>=-5&&ring.bottom<=innerHeight+5&&
       (ring.bottom<=r.top||ring.top>=r.bottom||ring.right<=r.left||ring.left>=r.right);
     });
     if(!ok||process.env.SHOTS)await p.screenshot({path:'/tmp/tour-'+width+'-'+index+'.png'});
     assert(ok,engine.name()+' '+width+' '+title+' '+index);
    }
    await card.getByRole('button',{name:'Done'}).click();
    await demo.locator('#home-navigation [href="#skills"]').click();
    await demo.locator('#tour[data-feature="skills"]').getByText('Skip tour').click();
    const search=demo.locator('.sk-search input');
    await search.fill('paint');
    await demo.locator('#settings').click();
    await demo.locator('#replay-tour').click();
    await jump.selectOption(String(options.findIndex(t=>t.includes('floor plan'))));
    await demo.locator('#dashboard-plan').waitFor();
    await card.getByRole('button',{name:'Skip tour'}).click();
    await search.waitFor();
    assert.equal(await search.inputValue(),'paint');
    await p.getByRole('button',{name:'Exit demo'}).click();
    assert.equal(await p.evaluate(()=>JSON.stringify(state)),before);
    await p.locator('.welcome').getByText('Explore example home',{exact:true}).click();
    await demo.locator('#dashboard-plan').waitFor();
    assert.equal(await demo.locator('#tour').count(),0);
    assert.deepEqual(errors,[]);
    await p.close();console.log(engine.name(),width,'passed');
   }
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
