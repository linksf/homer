// From Homer-Household, with playwright, Chrome and qrcode installed:
// node tools/print-repaint.cjs
const {chromium}=require('playwright'),qr=require('qrcode');
const {chapters,shop,finishes,videos,sources,quiz}=require('../public/repaint.js');
const art=require('../public/paint-art.js');
const css=`
@page{size:letter;margin:0}*{box-sizing:border-box}
body{margin:0;font:12.5pt/1.46 Arial,sans-serif;color:#223530}
section{width:8.5in;height:11in;padding:.55in .64in .7in;position:relative;break-after:page}
section:last-child{break-after:auto}
header,footer,.watch,.row{display:flex;align-items:center;justify-content:space-between;gap:16px}
header,footer{font-size:9pt;font-weight:bold;letter-spacing:1px;text-transform:uppercase}
header{padding-bottom:11px;border-bottom:2px solid #223530}
header b{background:#ffbc3e;border-radius:7px;padding:6px 11px}
footer{position:absolute;bottom:.39in;left:.64in;right:.64in;border-top:1px solid #a1ada5;padding-top:10px;color:#496259}
h1{font-size:26pt;letter-spacing:-1px;margin:18px 0 13px}
h2{font-size:13.5pt;margin:16px 0 3px}
p{margin:3px 0 7px}.banner{background:#e7e7d9;border-radius:14px;overflow:hidden}
.banner svg{max-height:195px}
.note{padding:12px 16px;background:#fff0cf;border-radius:10px;margin:13px 0}
.note h2{margin-top:0}.note p{margin-bottom:0}
a{color:#285845}table{border-collapse:collapse;width:100%;font-size:11.5pt}
td{padding:9px 5px;border-bottom:1px solid #bcc9bd;vertical-align:top}
td:first-child{font-weight:bold;width:20%}td:nth-child(2){width:27%}
.watch{margin-top:14px;border:1px solid #c3ccc4;border-radius:12px;padding:4px 16px 4px 3px;justify-content:flex-start}
.watch img{width:102px;height:102px}.watch a{font-weight:bold}
.tick{display:flex;gap:10px;margin:7px 0}.tick:before{content:'';width:14px;height:14px;border:1.4px solid #3d544b;flex:none;border-radius:3px;margin-top:2px}
.write{border-bottom:1px solid #95a59b;padding:10px 0 5px;color:#40594d}.compact{font-size:11.5pt}.compact h2{margin-top:11px}
`;
const tick=s=>'<div class="tick">'+s+'</div>';
const shopping=shop.map(([title,...items])=>'<h2>'+title+'</h2>'+items.map(tick).join('')).join('');
const safety='<div class="note"><b>Stop before disturbing suspect paint.</b> In the US, assume pre-1978 paint contains lead unless ruled out. If unsure, consult a certified lead-safe professional. Do not sand, scrape or drill. Stop for moisture, mold, peeling paint, unsafe access or inadequate ventilation.</div>';
const record=['Room and surface','Product, color, formula and sheen','Date and leftover paint location'].map(x=>'<div class="write">'+x+'</div>').join('');
const checklist=[
 'Read the label and safety sheet. Arrange outdoor ventilation, eye protection, gloves and any additional protection the product requires. Keep children and pets out.',
 'Clear furniture, protect floors and mask trim. Work from stable footing. Keep liquids away from electrical fittings.',
 'Clean sound walls, rinse as directed and let dry. Fill small dents, smooth and dry. Prime patches or the full wall as directed.',
 'Stir paint. Brush a narrow border around one section with an angled brush. Feather the inner edge.',
 'Load the cover on the tray ramp. Roll overlapping strips into the wet border. Finish lightly in the same direction. Reload before the roller skips.',
 'Wait for the specified recoat interval. Inspect in angled light, then recoat as needed. Remove tape per its instructions.',
 'Keep ventilating as directed. Clean tools per label. Keep paint out of drains and follow local disposal rules. Wait for the specified cure before washing.'
].map(tick).join('');
const page=(title,content,compact=false)=>({title,content,compact});
async function build(){
 const watch=await Promise.all(videos.map(async ([name,url])=>`<div class="watch"><img alt="Video QR" src="${await qr.toDataURL(url,{width:420,margin:4})}"><div><a href="${url}">${name} ↗</a><br>Scan or tap to watch Benjamin Moore Paints.<br><small>${url}</small></div></div>`));
 const guide=chapters.map(({title,parts,art:key,video},i)=>{
  let body='<div class="banner">'+art(key)+'</div>'+require('../public/skill-figures.js').render('repaint',i);
  for(const [j,[name,copy]] of [...parts.entries()].sort(([a],[b])=>i===0?Number(b===1)-Number(a===1):0)){
   const block='<h2>'+name+'</h2><p>'+copy+'</p>';
   body+=i===0&&j===1?'<div class="note">'+block+'</div>':block;
   if(i===1&&j===0)body+='<table>'+finishes.map(f=>'<tr>'+f.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</table>';
  }
  if(video!==undefined)body+=watch[video];
  return page(title,body);
 });
 guide.push(page('Check your understanding',quiz.map(([idx,q,answers,correct],i)=>'<h2>'+(i+1)+'. '+q+'</h2><p>'+answers.map((s,k)=>'ABC'[k]+'. '+s).join('　')+'</p>').join('')+'<div class="note"><b>Answer key</b><br>'+quiz.map(([idx,q,answers,correct,why],i)=>(i+1)+' · '+'ABC'[correct]+'　'+why).join('<br>')+'</div><h2>Further reading</h2>'+sources.map(([t,url])=>'<a href="'+url+'">'+t+'</a>').join('　'),true));
 const quick=[page('Shopping list',safety+shopping+'<h2>Quantity worksheet</h2><p>Wall area less openings ______ sq ft × coats ____ × extra factor ____<br>÷ coverage ______ sq ft/gal = ______ gal. Round up to a pack size.</p><p>Example with 10% extra　380 × 2 × 1.10 ÷ 350 = 2.39 gal → 3 gal.</p><div class="write">Already on hand / still to buy</div>'),
 page('Project checklist',safety+checklist+'<h2>Keep a paint record</h2>'+record,true)];
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 for(const [slug,kind,pages] of [['guide','Illustrated guide',[...guide,...quick]],['quick','Quick reference',quick]]){
  const tab=await browser.newPage();
  await tab.setContent('<!doctype html><html lang="en"><title>Homer | Repaint a room · '+kind+'</title><style>'+css+'</style>'+pages.map(({title,content,compact},i)=>`<section class="${compact?'compact':''}"><header><b>Homer</b> Homeowner skills　 /　 Repaint a room</header><h1>${title}</h1>${content}<footer><span>${kind}　 /　 Interior walls</span><span>${i+1}　/　${pages.length}</span></footer></section>`).join('')+'</html>');
  if(slug==='guide')await require('./guide-glossary.cjs').appendGlossary(tab,'repaint',require('../public/repaint.js'));
  else if(process.argv.includes('--guides-only'))continue;
  const gaps=await tab.evaluate(()=>Array.from(document.querySelectorAll('footer'),e=>Math.floor(e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom)));
  console.log(slug,gaps);
  if(Math.min(...gaps)<8)throw Error('Page overflow');
  await tab.pdf({path:'public/repaint-'+slug+'.pdf',printBackground:true,preferCSSPageSize:true,tagged:true});
 }
 }finally{await browser.close()}
}
build().catch(e=>{console.error(e);process.exitCode=1});
