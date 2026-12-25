// Exercise the full portable catalog, including each checkpoint and each new diagram.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:320,height:700},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('../Homer-Skills-Plan/Homer-Skills-36.html')).href);
  const ids=await page.evaluate(()=>Object.keys(HomerSkills.catalog));
  assert.equal(ids.length,36);
  for(const id of ids){
   const count=await page.evaluate(id=>{
    const root=document.querySelector('#skills'),lesson=HomerSkills.catalog[id],art=skillFigures.art[id];
    const click=key=>{
      const el=root.querySelector('[data-skill="'+key+'"]');
      if(!el||el.disabled)throw Error(id+' missing action '+key);
      el.click();
    };
    function answer(q){
      if(q[5]){
        click('pick-'+((q[3]+1)%q[2].length));
        if(root.querySelector('[data-skill^="advance"]'))throw Error(id+' safety bypass');
      }
      click('pick-'+q[3]);click('advance-yes');
    }
    function requireFigure(screen){
      const image=root.querySelector('svg[role="img"]');
      if(!image||image.getBoundingClientRect().height<70)throw Error(id+' missing illustration on '+screen);
    }
    click('lesson-'+id);
    requireFigure('overview');
    click('start');
    let seen=0;
    for(const [i,c] of lesson.chapters.entries()){
      requireFigure(c.title);
      if(!i&&!root.querySelector('.sk-part')?.classList.contains('sk-alert'))throw Error(id+' warning order');
      for(const figure of root.querySelectorAll('svg[role="img"]')){
        const rect=figure.getBoundingClientRect(),view=figure.viewBox.baseVal;
        if(rect.width<200||rect.height<70||Math.abs(rect.width*view.height/view.width-rect.height)>2)
          throw Error(id+' incorrect diagram size '+rect.width+' x '+rect.height);
        if([...figure.querySelectorAll('text')].some(t=>getComputedStyle(t).stroke!=='none'))
          throw Error(id+' icon stroke on label');
      }
      if(i===art.chapter){
        const svg=[...root.querySelectorAll('svg')].find(s=>s.getAttribute('aria-label')===art.description);
        if(!svg||!svg.getBoundingClientRect().width)throw Error(id+' missing diagram');
        if([...svg.querySelectorAll('text')].some(label=>label.getComputedTextLength()>156))throw Error(id+' label too long');
        seen++;
      }
      if(document.documentElement.scrollWidth>innerWidth)throw Error(id+' overflow at '+i);
      click('next');
      lesson.checks.filter(q=>q[0]===i).forEach(answer);
    }
    lesson.quiz.forEach(answer);
    if(!root.querySelector('h2').innerText.includes('100%'))throw Error(id+' assessment');
    click('library');
    return seen;
   },id);
   assert.equal(count,1,id);
   console.log(id,'passed');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
