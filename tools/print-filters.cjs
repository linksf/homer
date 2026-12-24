// Run with Chrome and Playwright from Homer-Household.
const {chromium}=require('playwright'),lessons=process.argv.includes('--field')?require('../public/field-lessons.js'):require('../public/filter-lessons.js');
const css=`@page{size:letter;margin:0}body{font:13pt/1.5 Arial,sans-serif;color:#233b32;margin:0}
section{width:8.5in;page-break-after:always;position:relative;height:11in;padding:.65in;box-sizing:border-box}section:last-child{page-break-after:auto}
header,footer{display:flex;align-items:center;justify-content:space-between;font-size:10pt;border-bottom:2px solid;padding-bottom:16px}
header strong{background:#ffbc3e;color:#242522;border-radius:7px;padding:6px 13px}footer{position:absolute;bottom:.4in;left:.65in;right:.65in;border-top:1px solid;border-bottom:none;padding-top:10px}
h1{margin:26px 0 5px;letter-spacing:-1px;font-size:25pt;line-height:1.1}
h2{font-size:19pt;color:#38634f;margin:20px 0 10px}h3{font-size:14pt;margin:16px 0 4px}p{margin:5px 0 14px}
aside{padding:12px 20px;border-radius:10px;background:#fff0cf;margin-top:20px}
aside h3{margin-top:0}.tick{padding-left:26px;position:relative;margin:8px 0}.tick:before{position:absolute;left:0;top:4px;content:'';height:14px;width:14px;border:1px solid}
a{color:#285845}.quick{font-size:11.5pt}.quick h2{margin:10px 0 6px;font-size:16pt}`;
const tick=s=>'<div class="tick">'+s+'</div>';
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const [id,l] of Object.entries(lessons)){
  if(process.env.LESSON && id!==process.env.LESSON)continue;
  const page=await b.newPage();
  const supplies='<h2>Gather first</h2>'+l.shop[0].slice(1).map(tick).join('');
  const link=l.sources.map(([label,url])=>'<a href="'+url+'">'+label+' ↗</a>').join(' · ');
  const guide=l.chapters.map(({title,parts,figure},i)=>'<h2>'+(i+1)+' / '+title+'</h2>'+(figure||'')+require('../public/skill-figures.js').render(id,i)+(i===0?[parts[1],parts[0]]:parts).map(([h,t],n)=>i===0&&n===0?'<aside><h3>'+h+'</h3>'+t+'</aside>':'<h3>'+h+'</h3><p>'+t+'</p>').join('')+
    [supplies,'<aside><b>Check your understanding</b><p>'+l.quiz[2][1]+'</p>'+l.quiz[2][4]+'</aside>', '<aside><b>Keep a record</b><p>Item / area ____________________　 Date ___________</p>Next inspection ______________________________</aside><p>Reference · '+link+'</p>'][i]);
  const quick=[supplies+'<aside><b>Safety</b>　'+l.chapters[0].parts[1][1]+'</aside><h2>Work checklist</h2>'+l.chapters.flatMap(c=>c.parts).filter((_,i)=>i!==1).map(([h,t])=>tick(t)).join('')+'<p>'+link+'</p>'];
  for(const [type,pages] of [['guide',guide],['quick',quick]]){
   await page.setContent('<!doctype html><html lang="en"><title>'+l.title+'</title><style>'+css+'</style>'+pages.map((s,i)=>'<section class="'+type+'"><header><strong>Homer</strong>SKILLS　 /　 '+(l.group||'Routine maintenance').toUpperCase()+'</header><h1>'+l.title+'</h1>'+s+'<footer>'+(l.group?'Pause if conditions are unsafe.':'Follow your model’s instructions.')+' <b>'+(type==='quick'?'Quick reference':'Guide')+'　 '+(i+1)+' / '+pages.length+'</b></footer></section>').join(''));
   if(type==='guide')await require('./guide-glossary.cjs').appendGlossary(page,id,l);
   else if(process.argv.includes('--guides-only'))continue;
   const gaps=await page.evaluate(()=>[...document.querySelectorAll('footer')].map(f=>Math.round(f.getBoundingClientRect().top-f.previousElementSibling.getBoundingClientRect().bottom)));
   console.log(id,type,gaps);
   if(Math.min(...gaps)<6)throw Error('Overflow');
   await page.pdf({path:'public/'+id+'-'+type+'.pdf',preferCSSPageSize:true,printBackground:true,tagged:true});
  }
  await page.close();
 }
 }finally{await b.close()}
})();
