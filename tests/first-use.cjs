const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const url='file://'+path.resolve('../Homer-Skills-Plan/Homer-Skills.html');
  await p.goto(url);
  const click=id=>p.locator('#skills [data-skill="'+id+'"]').first().click();
  const cartridges=p.locator('#skills .sk-term').filter({hasText:/^cartridge$/i});
  await click('lesson-water');await click('start');
  assert.equal(await cartridges.count(),1);
  await click('next');await click('pick-0');await click('advance-yes');
  assert.equal(await cartridges.count(),0);
  await p.reload();await click('resume-water');
  assert.equal(await cartridges.count(),0);
  await click('prev');assert.equal(await cartridges.count(),1);
  await click('library');
  const counts=await p.evaluate(()=>{
    const root=document.querySelector('#skills'),counts={};
    const click=k=>root.querySelector('[data-skill="'+k+'"]').click();
    for(const [id,l] of Object.entries(HomerSkills.catalog)){
      const used=new Set();
      function collect(parent=root){
        for(const term of parent.querySelectorAll('.sk-term')){
          const word=term.textContent.toLowerCase();
          if(used.has(word))throw Error(id+' repeated '+word);
          used.add(word);
        }
      }
      function answer(q){
        collect();click('pick-'+q[3]);collect(root.querySelector('#sk-feedback'));click('advance-yes');
      }
      click('lesson-'+id);
      if(root.querySelector('.sk-term'))throw Error('Outline stole a definition');
      click('start');
      l.chapters.forEach((_,i)=>{
        collect();click('next');
        for(const q of l.checks.filter(q=>q[0]===i))answer(q);
      });
      l.quiz.forEach(answer);
      collect();counts[id]=used.size;click('library');
    }
    return counts;
  });
  assert.equal(Object.keys(counts).length,12);assert(Object.values(counts).every(n=>n>=5));
  assert.deepEqual(errors,[]);console.log(counts);
 }finally{await b.close()}
})();
