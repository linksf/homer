// Portable, account-free preview for private Phase 4 review.
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8');
const out=path.resolve(__dirname,'../../Homer-Skills-Plan');
fs.mkdirSync(out,{recursive:true});
const data=slug=>fs.readFileSync(path.join(__dirname,'../public/repaint-'+slug+'.pdf')).toString('base64');
const repairs=require('../curriculum/repairs.js');
const curriculum=name=>fs.readFileSync(path.join(__dirname,'../curriculum',name),'utf8');
const pdfs=Object.fromEntries(['repaint',...Object.keys(require('../public/filter-lessons.js')),...Object.keys(require('../public/field-lessons.js')),...Object.keys(repairs)].flatMap(skill=>['guide','quick'].map(type=>{
 const name=skill+'-'+type;
 return [name,fs.readFileSync(path.join(__dirname,repairs[skill]?'../curriculum':'../public',name+'.pdf')).toString('base64')];
})));
const js=read('skills.js').replaceAll('href="/${skill}-guide.pdf"', 'href="data:application/pdf;base64,${files[skill+\'-guide\']}"').replaceAll('href="/${skill}-quick.pdf"', 'href="data:application/pdf;base64,${files[skill+\'-quick\']}"');
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Homer Skills · My progress</title><style>${read('app.css')}${read('skills.css')}
header{max-width:790px;margin:auto;padding:20px 5% 0}header strong{background:var(--accent);border-radius:10px;color:#222;padding:8px 14px}header span{color:var(--sub)}main{padding-top:10px}</style>
<header><strong>Homer</strong><span>Skills preview · Guest on this device</span></header>
<main><section id="skills" aria-label="Skills"></section></main>
<script>${read('repaint.js')}</script><script>${read('paint-art.js')}</script><script>${read('skill-figures.js')}</script><script>${read('field-lessons.js')}</script><script>${read('filter-lessons.js')}</script><script>${curriculum('repairs.js')}</script><script>${curriculum('diagrams.js')}</script><script>${read('skill-terms.js')}</script><script>${read('learning.js')}</script><script>${read('materials.js')}</script><script>${read('material-ui.js')}</script><script>const files=${JSON.stringify(pdfs)};</script><script>${js}
HomerSkills.open(true,true);</script></html>`;
fs.writeFileSync(path.join(out,'Homer-Skills-36.html'),html);
// Browsers may open a file:// PDF in place instead of downloading it.
// Embed both documents in the earlier standalone walkthrough as well.
const walk=path.join(out,'Skills-walkthrough.html');
if(process.argv.includes('--walkthrough')&&fs.existsSync(walk)){
 let source=fs.readFileSync(walk,'utf8');
 for(const slug of ['guide','quick']){
  source=source.replace(new RegExp('download(?: href="../Homer-Household/public/repaint-'+slug+'.pdf"|="repaint-'+slug+'.pdf" href="data:application/pdf;base64,[^"]+")'),
    'download="repaint-'+slug+'.pdf" href="data:application/pdf;base64,'+data(slug)+'"');
 }
 fs.writeFileSync(walk,source);
}
