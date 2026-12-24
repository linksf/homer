// Stage curriculum in the emulator by default. Only copy to Hosting on explicit release.
const fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const out='.rollout/public/';
fs.mkdirSync(out,{recursive:true});
fs.cpSync('public',out,{recursive:true});
const assets=['repairs.js','diagrams.js',...Object.keys(require('../curriculum/repairs.js')).flatMap(key=>[key+'-guide.pdf',key+'-quick.pdf'])];
for(const name of assets){
  fs.copyFileSync('curriculum/'+name,out+name);
  if(process.argv.includes('--release'))fs.copyFileSync('curriculum/'+name,'public/'+name);
}
const change=(file,transform)=>fs.writeFileSync(out+file,transform(fs.readFileSync(out+file,'utf8')));
change('app.js',s=>s.replace(':9099',':19299').replace('hostname,5001','hostname,5201'));
change('sw.js',s=>s.replace(/homer-shell-v[^']+/, match=>match+'-local-'+Date.now()));
if(process.argv.includes('--stage-only'))return;
require('./skills-preview.cjs');

// The role is the proposed owner. A reviewer must sign off independently.
const catalog={repaint:{...require('../public/repaint.js'),title:'Repaint a room'},...require('../public/filter-lessons.js'),...require('../public/field-lessons.js'),...require('../curriculum/repairs.js')};
const expertise={
 hood:'Kitchen ventilation',alarms:'Fire and CO safety',shutoffs:'Plumbing',dryer:'Dryer fire safety',
 hoses:'Appliance service and plumbing',weatherstrip:'Door hardware and egress',aerator:'Plumbing',
 showerhead:'Plumbing',sinkleak:'Plumbing',seat:'Plumbing',hinges:'Cabinet hardware',
 screen:'Window safety',washer:'Appliance service',sprayarms:'Appliance service',
 fridgeseal:'Refrigeration',purifier:'Indoor air quality',bathfan:'Electrical safety and ventilation',
 descale:'Appliance service',drafts:'Building envelope and egress',gutters:'Stormwater drainage',
 spigot:'Plumbing',sprinklers:'Landscape irrigation',trim:'Lead safety and exterior finishes',
 rain:'Moisture and mold remediation'
};
const report=Object.entries(catalog).map(([id,l])=>({
 id,title:l.title,version:1,ownerRole:'Homer Skills editorial team',assignedPerson:null,
 technicalCheck:new Date().toISOString().slice(0,10),editorialReviewDate:null,
 requiredExpertise:l.review?.trade||expertise[id]||({repaint:'Painting and lead safety',air:'HVAC',water:'Refrigerator service',dishwasher:'Appliance service'})[id],
 approvals:{interactive:null,externalMedia:null,guide:null,quick:null},publication:'Hold for review',
 sources:l.sources,videos:l.videos||[],media:l.review?.rights||'Homer instructional material and external links only',
 accessibility:'Written instructions, labeled safety feedback and printable text. Check external captions before publication.',
 files:['guide','quick'].map(type=>({file:id+'-'+type+'.pdf',sha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(out+id+'-'+type+'.pdf')).digest('hex')}))
}));
fs.writeFileSync('curriculum/review-register.json',JSON.stringify(report,null,2)+'\n');
