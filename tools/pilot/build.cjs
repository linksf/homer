// Stage only an encrypted, synthetic demo. The key never enters the hosting tree.
const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib'),path=require('node:path');
process.chdir(path.resolve(__dirname,'../..'));
const out='.skills-pilot/site';
const secret=path.resolve('../Homer-Skills-Plan/Pilot-key.txt');
const refresh=process.argv.includes("--refresh");
if(!refresh&&fs.existsSync(secret))throw Error('Archive the previous pilot key outside Hosting before creating another pilot.');
fs.mkdirSync(out,{recursive:true});
const files={};
const read=name=>fs.readFileSync('.rollout/public/'+name,'utf8');
let html=read('index.html').replace(/<script defer src="\/vendor\/[^"]+"><\/script>/g,'').replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g,'');
for(const [,name] of html.matchAll(/(?:src|href)="\/([^"]+\.(?:css|js))"/g))files[name]=read(name);
if(!files['repairs.js']||!files['skill-terms.js'])throw Error('Run node tools/build-curriculum.cjs first');
for(const name of ['precision.js','precision-ui.js','escape.js','escape-pdf.js','floor-plan.html','export-template.html'])files[name]=read(name);
files['index.html']=html;
files['app.css']=files['app.css'].replace('/landscape.svg','data:image/svg+xml;base64,'+Buffer.from(read('landscape.svg')).toString('base64'));
files['app.js']=files['app.js'].replace(/const demoMode=.*?;/,'const demoMode=true;').replace(/async function connect\(\)[\s\S]*$/,'');
if(!files['app.js'].includes('const demoMode=true;')||files['app.js'].includes('initializeApp'))throw Error('Demo isolation failed');
const pdfs={};
for(const {files:list} of require('../../curriculum/review-register.json'))for(const {file,sha256} of list){
  const bytes=fs.readFileSync('.rollout/public/'+file);
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error(file);
  pdfs[file]=bytes.toString('base64');
}
if(Object.keys(pdfs).length!==24)throw Error('Missing PDF');
files.pdfs=pdfs;
files['skills.js']=files['skills.js'].replace(/href="\/(\$\{skill\}-\w+\.pdf)"/g,(_,f)=>'href="${pilotDocs[skill+"'+f.slice(8)+'"]}"');
const key=refresh?Buffer.from(fs.readFileSync(secret,'utf8').trim(),'hex'):crypto.randomBytes(32);
const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
const payload=Buffer.concat([iv,cipher.update(zlib.gzipSync(JSON.stringify(files))),cipher.final(),cipher.getAuthTag()]);
fs.writeFileSync(out+'/pilot.bin',payload);
for(const f of ['index.html','pilot.js'])fs.copyFileSync('tools/pilot/'+f,out+'/'+f);
if(fs.readdirSync(out).sort().join(',')!=='index.html,pilot.bin,pilot.js')throw Error('Unexpected files in pilot');
if(!refresh)fs.writeFileSync(secret,key.toString('hex')+'\n',{mode:0o600,flag:'wx'});
