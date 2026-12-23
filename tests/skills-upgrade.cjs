// Exercise same-origin upgrade using the archived v39 shell and a fresh profile.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'homer-v39-'));
require('node:child_process').execFileSync('unzip',['-q','../Homer-Household-v39.zip','Homer-Household/public/*','-d',temp]);
const old=path.join(temp,'Homer-Household/public');
let dir=old;
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^[a-zA-Z0-9._/-]+$/.test(file)||file.includes('..')||!fs.existsSync(path.join(dir,file)))return res.writeHead(404).end();
 const type={js:'text/javascript',html:'text/html',css:'text/css',pdf:'application/pdf',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
 res.writeHead(200,{'Content-Type':type[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});
 const bytes=fs.readFileSync(path.join(dir,file));
 res.end(file==='app.js'&&dir===old?bytes.toString().replace(':9099',':19299').replace('hostname,5001','hostname,5201'):bytes);
});
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(18000);p.on('dialog',d=>d.accept());
 await p.goto('http://127.0.0.1:'+server.address().port+'/');await p.waitForFunction(()=>authReady&&!uid);
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.evaluate(()=>{state=session.record=riveraHome();state.property='Legacy sample';showRecord();changed()});
 const before=await p.evaluate(()=>state);
 const [file]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.querySelector('#save').click())]);
 dir='.rollout/public';
 await p.evaluate(async()=>{const sw=await navigator.serviceWorker.ready;const updated=new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',()=>r(true),{once:true}));await sw.update();await updated});
 await p.waitForFunction(async()=> (await caches.keys()).some(k=>k.startsWith('homer-shell-v')&&k.includes('-local-'))&&!(await caches.keys()).includes('homer-shell-v39'));
 await p.context().setOffline(true);await p.reload();
 await p.waitForFunction(()=>authReady&&HomerSkills.catalog.toilet);
 assert.deepEqual(await p.evaluate(()=>state),before);
 await p.evaluate(()=>{state.property='Changed';state.measures={rooms:[],version:1};changed()});
 await p.locator('#file').setInputFiles(await file.path());
 await p.waitForFunction(()=>state.property==='Legacy sample'&&!state.measures);
 // HTML exports intentionally strip claims before moving stock between households.
 for(const s of before.supplies)s.claimed='';
 assert.deepEqual(await p.evaluate(()=>state),before);
 console.log('v39 guest upgrade and offline HTML restore passed');
 }finally{await b.close();server.close();fs.rmSync(temp,{recursive:true,force:true})}
})();
