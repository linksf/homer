const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const dir=path.resolve('../Homer-Skills-Plan/Final-Review');
(async()=>{
 for(const engine of [chromium,webkit]){
  const b=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   const p=await b.newPage({offline:engine===chromium,viewport:{width:360,height:750}});
   await p.route(/^https?:/i,r=>r.abort());
   p.setDefaultTimeout(4000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('file://'+dir+'/Review.html');
   assert.equal(await p.locator('details').count(),14);
   const links=await p.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href')).filter(x=>!x.startsWith('https:')));
   assert.equal(links.length,26);
   for(const link of links)assert(fs.existsSync(path.join(dir,link)),link);
   await p.locator('details').evaluateAll(xs=>xs.forEach(x=>x.open=true));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('select').first().selectOption('Approved');
   assert.equal(await p.locator('progress').getAttribute('value'),'0');
   await p.locator('input[type=text]').first().fill('Test reviewer');
   await p.locator('input[type=date]').first().fill('2026-12-21');
   await p.locator('textarea').first().fill('Synthetic test');
   const download=p.waitForEvent('download');await p.click('#save');
   const file=await (await download).path();
   assert.equal(JSON.parse(fs.readFileSync(file)).report[0].notes,'Synthetic test');
   await p.goto('about:blank');await p.goto('file://'+dir+'/Review.html');
   await p.setInputFiles('#file',file);
   await p.waitForFunction(()=>document.querySelector('progress').value===1);
   assert.equal(await p.locator('textarea').first().inputValue(),'Synthetic test');
   assert.deepEqual(errors,[]);console.log(engine.name(),'passed');
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
