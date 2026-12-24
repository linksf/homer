// Generate handouts in curriculum before staging a release.
const {chromium}=require('playwright'),qr=require('qrcode');
const lessons=require('../curriculum/repairs.js'),diagram=require('../curriculum/diagrams.js');
const css=`
@page{size:letter;margin:0}*{box-sizing:border-box}
body{margin:0;font:13pt/1.46 Arial,sans-serif;color:#1e3833}
section{break-after:page;position:relative;padding:.5in .61in;width:8.5in;height:11in}
section:last-child{break-after:auto}
header,footer,.line{display:flex;align-items:center;justify-content:space-between;gap:12px}
header,footer{font-size:10pt;border-bottom:1.5pt solid #22493d;padding-bottom:11px}
header b{border-radius:8px;background:#ffbc3e;padding:5px 13px;font-size:12pt}
header span{font-size:9pt;letter-spacing:1.4px;font-weight:bold}
footer{position:absolute;bottom:.3in;left:.61in;right:.61in;border-bottom:none;border-top:1px solid;padding:10px 0}
h1,h2,h3,p{margin:0}h1{font-size:25pt;line-height:1.08;letter-spacing:-.9px;margin:21px 0 16px}
h2{font-size:16pt;margin:20px 0 8px;color:#146154;line-height:1.2}
h3{font-size:12.5pt;margin:12px 0 2px}p{margin:4px 0 10px}
aside,figure{border-radius:14px;margin:15px 0;padding:13px 17px;background:#edf4f0}
aside.warn{background:#fff1d5;border-left:5px solid #996015}
aside h3,aside h2{margin:0 0 4px}aside p:last-child{margin-bottom:0}
figure svg{display:block;height:174px;margin:0 auto}
figcaption{display:flex;gap:12px;justify-content:space-around;font-size:10.5pt;margin-top:8px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:5px 14px;font-size:11.5pt}
.tick{position:relative;padding-left:24px}.tick:before{content:'';border:1.35px solid;width:13px;height:13px;position:absolute;left:0;top:3px}
.line img{width:106px;height:106px}
a{color:#14584d}small{font-size:10.5pt}
.question{border-top:1px solid #becbc6;padding:10px 0}.question p{margin-bottom:0}
.guide svg[aria-label]{max-width:345px!important}.quick{font-size:11.5pt}.quick h2{margin:15px 0 8px}.quick .tick{margin-bottom:9px}
.quick .grid{gap:1px 12px;font-size:11pt}.quick h1{margin:18px 0 12px}
`;
const tick=t=>'<div class="tick">'+t+'</div>';
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage();await p.emulateMedia({media:'print'});
 for(const [id,l] of Object.entries(lessons)){
   const {chapters:c,checks,quiz}=l;
   const [name,url]=l.videos[0];
   const supplies='<h2>Tools and supplies</h2><div class="grid">'+l.shop[0].slice(1).map(tick).join('')+'</div>';
   const topic=i=>'<h2>0'+(i+1)+'　'+c[i].title+'</h2>'+require('../public/skill-figures.js').render(id,i)+(i===0?[...c[i].parts].reverse():c[i].parts).map(([a,t],j)=>i===0&&j===0?'<aside class="warn"><h3>'+a+'</h3>'+t+'</aside>':'<h3>'+a+'</h3><p>'+t+'</p>').join('');
   const checkpoint=q=>'<aside><h3>'+q[1]+'</h3><b>'+q[2][q[3]]+'.</b> '+q[4]+'</aside>';
   const demo='<aside class="line"><div><h3>Watch the technique</h3><a href="'+url+'">'+name+'</a><p>Scan or tap to open YouTube. Follow the written steps for the repair covered here.</p></div><img alt="Video QR" src="'+await qr.toDataURL(url,{width:330,margin:4})+'"></aside>';
   const [first,second,...steps]=require('../curriculum/checklists.cjs')[id];
   const guide=[
    [l.title,topic(0)+diagram(id)+supplies],
    [first,checkpoint(checks[0])+topic(1)+topic(2)],
    [second,checkpoint(checks[1])+topic(3)+topic(4)],
    ['Check your understanding',quiz.map((q,i)=>'<div class="question"><b>'+(i+1)+'. '+q[1]+'</b><p>'+q[2][q[3]]+'. '+q[4]+'</p></div>').join('')+demo+'<h2>Further reading</h2>'+l.sources.map(([label,u])=>'<a href="'+u+'">'+label+'</a>').join('　·　')]
   ];
   const quick=[[l.title,'<aside class="warn"><h3>'+c[0].parts[1][0]+'</h3>'+c[0].parts[1][1]+'</aside>'+supplies+'<h2>Work checklist</h2>'+
     steps.map(tick).join('')+
     '<aside><b>'+checks[1][1]+'</b> '+checks[1][2][checks[1][3]]+'. '+checks[1][4]+'</aside><small>Date __________________　　 Room ___________________________</small>']];
   for(const [type,pages] of [['guide',guide],['quick',quick]]){
     const html=pages.map(([title,content],i)=>`<section class="${type}"><header><b>Homer</b><span>SKILLS　 /　 ${type==='quick'?'QUICK REFERENCE':'REPAIR GUIDE'}</span>v1　 ·　 ${i+1} / ${pages.length}</header><h1>${title}</h1>${content}<footer><strong>${l.title}</strong> Professional review pending</footer></section>`).join('');
     await p.setContent('<!doctype html><html lang="en"><title>Homer · '+l.title+' · '+type+'</title><style>'+css+'</style>'+html+'</html>');
     if(type==='guide')await require('./guide-glossary.cjs').appendGlossary(p,id,l);
     else if(process.argv.includes('--guides-only'))continue;
     const gaps=await p.evaluate(()=>[...document.querySelectorAll('footer')].map(f=>Math.floor(f.getBoundingClientRect().top-f.previousElementSibling.getBoundingClientRect().bottom)));
     console.log(id,type,gaps);
     if(Math.min(...gaps)<8){process.exitCode=1;continue}
     await p.pdf({path:'curriculum/'+id+'-'+type+'.pdf',preferCSSPageSize:true,printBackground:true,tagged:true});
   }
 }
 }finally{await b.close()}
})();
