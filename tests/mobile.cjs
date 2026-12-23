// Run with jsdom available on NODE_PATH.
const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/../public/'+name,'utf8');
async function check(device){
 const {window:w}=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://localhost/'});
 const badges=[];
 Object.defineProperty(w.navigator,'userAgent',{value:device});
 Object.assign(w.navigator,{standalone:device==='installed',setAppBadge:n=>badges.push(n),clearAppBadge:()=>badges.push(0)});
 w.matchMedia=()=>({matches:false});
 w.scrollTo=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()};
 const nav=read('navigation.js');
 w.eval(`
 const get=id=>document.getElementById(id),sheet=get('sheet');
 const state={home:{rooms:[]},rows:{schedule:[['old','2022-01-01'],['current','2026-01-01'],['later','2026-01-03']]}};
 const demoMode=false,sharedEditor="",uid=null,authReady=true,generation=1,storageKey=()=>'test',waitingForAccountHome=()=>false;
 const dateToday=()=>'2026-01-01',hasHomeRecord=()=>true,safetyDates=()=>[],calendarEntries=()=>[],nextDate=r=>r[1],domainDate=()=>true;
 ${read('editor.js').match(/const make=.*/)[0]}
 ${read('home.js').match(/function homeButton[^]*?\n}/)[0]}
 ${nav.slice(nav.indexOf('let installPrompt'),nav.indexOf('const links ='))}
 ${read('reminders.js').split('function openReminders')[0]}
 ${read('tour.js')}
 refreshReminders();
 window.total=get('reminders').querySelector('span').textContent;
 state.rows.schedule.shift();
 refreshReminders();
 startHomerTour();
 `);
 assert.deepEqual(badges,[1,0]);
 assert.equal(w.total,'3');
 const q=s=>w.document.querySelector(s);
 const next=()=>q('.tour-line:last-child button:last-child').click();
 const topics=q('.tour-jump select');
 assert.doesNotMatch(topics.textContent,/Precision mode/);
 assert.match(topics.textContent,/floor plan/);
 assert.match(topics.textContent,/Learn a repair in Skills/);
 for(let i=0;i<topics.options.length-(device==='installed'?1:2);i++)next();
 if(device==='installed'){
   assert.equal(q('.tour-line:last-child button:last-child').textContent,'Done');
 }else{
   next();
   assert.equal(q('.install-guide').hidden,false);
   assert.ok(q('.install-guide').textContent.includes(device==='Android'?'Chrome':'Safari'));
   if(device==='Android'){
     let calls=0;
     const e=new w.Event('beforeinstallprompt',{cancelable:true});
     e.prompt=async()=>{calls++};
     e.userChoice=Promise.resolve({outcome:'dismissed'});
     w.dispatchEvent(e);
     assert.equal(q('.install-guide button').hidden,false);
     q('.install-guide button').click();
     await new Promise(resolve=>setImmediate(resolve));
     assert.equal(calls,1);
     assert.equal(q('.install-guide button').hidden,true);
     assert.ok(q('#tour').open);
     w.dispatchEvent(new w.Event('appinstalled'));
   }
 }
 if(q('#tour'))next();
 assert.equal(q('#tour'),null);
 w.close();
 console.log(device,'passed');
}
(async()=>{for(const device of ['iPhone','Android','installed'])await check(device)})();
