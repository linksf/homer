'use strict';
const get=id=>document.getElementById(id);
const session=get('session'),landing=document.querySelector('main'),sheet=document.querySelector('dialog');
const tasks=['Find a lesson and look up an unfamiliar term','Open a filter lesson and return to the reminder','Choose supplies for a paint job','Download a quick reference'];
const survey=get('survey');
for(const task of tasks){
  const label=document.createElement('label'),select=document.createElement('select');
  label.textContent=task;
  for(const text of ['Not attempted','Completed independently','Needed help','Could not finish'])select.add(new Option(text));
  label.append(select);survey.querySelector('textarea').parentElement.before(label);
}
get('feedback').onclick=()=>sheet.showModal();
get('back').onclick=()=>sheet.close();
survey.onsubmit=async e=>{
  e.preventDefault();
  const answers=tasks.map((task,i)=>task+' — '+survey.elements[i].value);
  answers.push(survey.querySelector('textarea').value);
  const status=survey.querySelector('small');
  try{await navigator.clipboard.writeText(answers.join('\n'));status.textContent='Copied. No feedback has been sent.'}
  catch{status.textContent=answers.join('\n');status.style.whiteSpace='pre-line';status.style.userSelect='all'}
};
const urls=[];
function blob(text,type){
  const url=URL.createObjectURL(new Blob([text],{type}));
  urls.push(url);return url;
}
get('exit').onclick=()=>{
  session.querySelector('iframe')?.remove();
  urls.splice(0).forEach(url=>URL.revokeObjectURL(url));
  session.hidden=true;landing.hidden=false;survey.reset();survey.querySelector('small').textContent='';
  get('code').focus();
};
window.addEventListener('pagehide',()=>get('exit').click());
get('unlock').onsubmit=async e=>{
  e.preventDefault();
  const submit=e.target.querySelector('button'),error=get('error');
  submit.disabled=true;error.textContent='Opening pilot…';
  try{
    const raw=get('code').value.trim();get('code').value='';
    if(!/^[\da-f]{64}$/i.test(raw))throw Error();
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(raw.match(/../g),h=>parseInt(h,16)),'AES-GCM',false,['decrypt']);
    const res=await fetch('pilot.bin');
    if(!res.ok)throw Error();
    const bytes=new Uint8Array(await res.arrayBuffer());
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
    const stream=new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'));
    const files=await new Response(stream).json();
    const docs={};
    for(const [name,data] of Object.entries(files.pdfs)){
      docs[name]=blob(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),'application/pdf');
    }
    files['skills.js']='const pilotDocs='+JSON.stringify(docs)+';\n'+files['skills.js'];
    const frame=document.createElement('iframe');
    const script=name=>blob(files[name],'text/javascript');
    const plan=files['floor-plan.html'].replace(/<script>([\s\S]*?)<\/script>/g,(_,js)=>'<script src="'+blob(js,'text/javascript')+'"></script>').replace(/src="\/([^"]+\.js)"/g,(_,file)=>'src="'+script(file)+'"');
    files['plan-host.js']=files['plan-host.js'].replace("'/floor-plan.html'",JSON.stringify(blob(plan,'text/html')));
    files['app.js']=files['app.js'].replace("'/export-template.html'",JSON.stringify(blob(files['export-template.html'],'text/html')));
    const html=files['index.html'].replace(/src="\/([^"]+\.js)"/g,(_,file)=>'src="'+script(file)+'"')
      .replace(/href="\/([^"]+\.css)"/g,(_,file)=>'href="'+blob(files[file],'text/css')+'"');
    frame.title='Rivera example home';frame.src=blob(html,'text/html');
    session.append(frame);session.hidden=false;landing.hidden=true;error.textContent='';
  }catch{error.textContent='Could not unlock the pilot. Check the key, connection and browser version.'}
  finally{submit.disabled=false}
};
