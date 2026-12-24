'use strict';
const HomerSkills=(()=>{
  const root=document.getElementById('skills');
  const catalog={repaint:{...repaintLesson,title:'Repaint a room'},...filterLessons,...(typeof fieldLessons==='undefined'?{}:fieldLessons),...(typeof repairLessons==='undefined'?{}:repairLessons)};
  const guidePages={repaint:15,air:4,water:4,hood:4,dishwasher:4,patch:6,studs:6,door:6,knob:6,caulk:7,drain:6,faucet:6,toilet:6};
  const countLabel=Object.keys(catalog).length+' lessons available';
  let skill=null,chapters,finishes,shop,checks,quiz,videos,sources,steps,downloads,origin=null;
  const title=id=>catalog[id]?.title||'Earlier lesson';
  const date=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  const text=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const dayLabel=value=>new Date(value+'T12:00:00').toLocaleDateString(undefined,{dateStyle:'medium'});
  const score=a=>a.filter(Boolean).length/a.length;
  const learned=e=>skillPassed(e.answers,catalog[e.skill]?.quiz);
  const percent=a=>Math.round(100*score(a))+'%';
  const safe=new Set();
  const groups=[
    ['Walls and paint','Repaint a room','Patch a drywall hole','Find studs and hang heavy items'],
    ['Doors and hardware','Realign a door','Replace a doorknob or lock'],
    ['Plumbing and bathrooms','Recaulk a bathroom','Unclog a drain','Fix a leaky faucet','Fix a running toilet'],
    ['Routine maintenance','Change a return air filter','Replace a refrigerator water filter','Clean a dishwasher filter','Clean or replace a range hood filter']
  ];
  for(const {group,title} of Object.values(typeof fieldLessons==='undefined'?{}:fieldLessons)){
    let row=groups.find(([name])=>name===group);
    if(!row)groups.push(row=[group]);
    row.push(title);
  }
  // Only trusted editorial copy goes into the templates. Search is a local filter.
  const button=(text,action,primary=false)=>`<button type="button" data-skill="${action}" class="${primary?'primary':''}">${text}</button>`;
  const links=items=>items.map(([label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('');
  function select(id){
    skill=id;
    ({chapters,finishes,shop,checks,quiz,videos,sources}=catalog[id]);
    reset();safe.clear();
    steps=chapters.flatMap((chapter,index)=>[
      {chapter,index},...checks.filter(q=>q[0]===index).map(question=>({question,index}))
    ]);
    const data=Learning.position(id);
    if(data?.version===1&&data.step<=steps.length&&steps.every((s,i)=>i>=data.step||!s.question?.[5]||data.checks.includes(i))){
      started=true;step=data.step;attempt=[...data.answers];
      for(const item of data.checks)safe.add(item);
      const names=shop.flatMap(g=>g.slice(1));
      for(const n of data.supplies)if(names[n])selected.add(names[n]);
    }
    downloads=`<section class="sk-print" aria-label="Printable guides"><h3>Take it with you</h3><div class="sk-buttons">
    <a href="/${skill}-guide.pdf" download="Homer-${skill}-guide.pdf">↓ Illustrated guide <small>PDF · ${guidePages[skill]??4} pages · Includes glossary</small></a>
    <a href="/${skill}-quick.pdf" download="Homer-${skill}-checklist.pdf">↓ Quick reference <small>PDF · ${skill==='repaint'?'2 pages':'1 page'}</small></a></div></section>`;
  }
  function checkpoint(finished=false){
    const names=shop.flatMap(g=>g.slice(1));
    Learning.record(skill,{step,answers:[...attempt],checks:[...safe],supplies:[...selected].map(t=>names.indexOf(t))},finished);
  }
  let screen='library',step=0,attempt=[],answered=false,started=false,ready=false,identity;
  const selected=new Set();
  // Questions contain topic, prompt, options, correct index, feedback and an optional safety flag.
  const passed=()=>skillPassed(attempt,quiz);
  const reset=()=>{step=0;attempt=[];started=false;answered=false;selected.clear()};
  function library(){
    const available=Object.keys(catalog);
    const count=Learning.history('result').filter(learned);
    const done=new Set(count.map(e=>e.skill));

    const upcoming=Learning.history('position').filter(e=>catalog[e.skill]&&e.version===1&&e.answers.length<5);
    const resume=upcoming.map(e=>button('Resume · '+title(e.skill),'resume-'+e.skill)).join('');
    return `<div class="sk-line"><h2 tabindex="-1">Skills</h2>${ready?'':button('Back to Homer','home')}</div>
      <p>Learn at your pace, then take a checklist to the store.</p>
      <div class="sk-buttons">${button('My progress · '+done.size+' learned','history')}${button('Log practice','manual')}</div>
      ${Learning.offers.length?button('Review practice suggestions · '+Learning.offers.length,'history'):''}
      ${resume?'<div class="sk-buttons">'+resume+'</div>':''}
      <h3>Browse skills</h3><label class="sk-search">Search topics<input type="search" placeholder="Try paint or filters" autocomplete="off"></label>
      <p class="sk-info" role="status">${countLabel}</p>
      <div class="sk-groups">${groups.map(([name,...topics])=>`<section><h4>${name}</h4>${topics.map(t=>available.some(k=>title(k)===t)?button(t+' →','lesson-'+available.find(k=>title(k)===t)):`<div>${t}<small>Planned</small></div>`).join('')}</section>`).join('')}</div>
      <h3>Project calculators</h3><div class="sk-buttons">${button('Paint calculator','paint-calc')}${button('Caulk calculator','caulk-calc')}</div>
      <button type="button" data-skill="draft" ${Materials.hasDraft()?'':'hidden'}>Review shopping draft</button>`;
  }
  const top=()=>`<div class="sk-line">${button('‹ Skills','library')}<span>${title(skill)}</span></div>`;
  function outline(){
    return top()+`<h2 tabindex="-1">${title(skill)}</h2><p>${chapters.length} topics · ${checks.length} practice ${checks.length===1?'check':'checks'} · 5 final questions</p>
    <p class="sk-alert">Professional review pending. Check the safety limits and product instructions before starting.</p>
    <div class="sk-panel"><ol>${chapters.map(c=>'<li>'+c.title+'</li>').join('')}</ol>
    <p>Score at least 80% and answer all safety questions correctly. Retry as often as you like. You can return to your last step.</p>
    ${button(attempt.length===quiz.length?'View results':started?'Resume lesson':'Start lesson','start',true)}</div>${downloads}
    <details><summary>Sources and further reading</summary>${links(sources)}</details>`;
  }
  function study(c,index,review=false){
    // Show the safety block before any hands-on instructions without changing saved chapter indices.
    const parts=c.parts.map(([a,b],i)=>({a,b,warning:index===0&&i===1}));
    if(index===0)parts.unshift(...parts.splice(1,1));
    const finish=finishes&&index===1?`<div class="sk-swatches">${finishes.map(([a,b,d])=>`<div><b>${a}</b> · ${b}<p>${d}</p></div>`).join('')}</div>`:'';
    const sample=finishes&&index===1?`<details><summary>Compare a sample room</summary>
      <h4>Rivera living room · Example</h4>
      <p>Notice how one room can use three finishes. The ceiling reflects little light, while the surround is easier to wipe.</p>
      <ul><li>Walls · Warm linen · Matte</li><li>Ceiling · Cloud white · Flat</li><li>Fireplace surround · Graphite · Satin</li></ul>
      <p>These are example records. Check heat ratings before selecting a coating near a fireplace.</p></details>`:'';
    const needs=(finishes?index===3:index===0)?`<details><summary>Check your supplies</summary>${shop.map(([name,...items])=>`<h4>${name}</h4>${items.map(t=>`<label><input type="checkbox" ${selected.has(t)?'checked':''}><span>${t}</span></label>`).join('')}`).join('')}</details>`:'';
    const demo=catalog[skill].review&&index===1?`<details><summary>Watch a demonstration</summary>${links(videos)}<p>Opens YouTube. Use the steps here for the specific repair covered in this lesson.</p></details>`:'';
    const video=c.video===undefined?'':`<details><summary>Watch a demonstration</summary>${links([videos[c.video]])}<p>Benjamin Moore Paints · Opens YouTube. The illustrated steps above cover the technique offline.</p></details>`;
    return `<h2 tabindex="-1">${c.title}</h2>${c.art?'<div class="sk-art">'+paintArt(c.art)+'</div>':''}
      ${c.figure||''}
      ${skillFigures.render(skill,index)}
      ${parts.map(({a,b,warning},i)=>`<div class="sk-part ${warning?'sk-alert':''}"><h3>${a}</h3><p>${b}</p></div>${i===0?finish:''}`).join('')}
      ${catalog[skill].review&&index===1?repairDiagram(skill):''}${demo}
      ${skill==='caulk'&&index===1?button('Caulk calculator','caulk-calc'):''}
      ${finishes&&[2,3].includes(index)?button('Paint calculator','paint-calc'):''}${sample}${video}${needs}${index===0?'<details><summary>Safety sources</summary>'+links(sources.slice(0,2))+'</details>':''}
      ${needs&&Materials.canShop()&&!origin?.manualOnly?button('Review shopping list','shop'):''}
      ${review?button('Back to results','result',true):''}`;
  }
  function ask(q,final){
    return `<div class="sk-panel"><div class="sk-tag">${q[5]?'Safety · Correct answer required':final?'Final assessment':'Practice check'}</div>
    <h2 tabindex="-1">${q[1]}</h2><div class="sk-options">${q[2].map((a,i)=>button(a,'pick-'+i)).join('')}</div>
    <div id="sk-feedback" tabindex="-1" role="status"></div></div>`;
  }
  function result(){
    const count=attempt.filter(Boolean).length;
    return `<h2 tabindex="-1">${passed()?'Skill learned':'Try again'} · ${count*20}%</h2>
      <div class="sk-panel"><h3>${count} of 5 correct</h3><p>All safety checks passed. ${passed()?'Record practice only after doing the work.':'You need 4 of 5 correct. Review the topics below and retry.'}</p>
      ${quiz.map(([i],j)=>attempt[j]?'<p data-answer="correct">✓ Correct · '+chapters[i].title+'</p>':'<div data-answer="incorrect">'+button('✕ Incorrect · Review '+chapters[i].title,'review-'+i)+'</div>').join('')}
      <div class="sk-buttons">${button('My progress','history')}${button('Read lesson again','restart')}${button('Retry assessment','retry')}${button('Back to Skills','library',true)}</div></div>${downloads}`;
  }
  const glossary=new Map();
  function markLesson(box,feedback=false){
    if(!glossary.has(skill)){
      const pages=[...steps,...quiz.map(question=>({question}))].map(({chapter,index,question})=>
        question?{html:ask(question,false),feedback:question[4]}:{html:study(chapter,index)});
      glossary.set(skill,SkillTerms.firstUses(skill,pages));
    }
    const page=step===steps.length?step+attempt.length:step;
    SkillTerms.mark(box,skill,glossary.get(skill),page*2+Number(feedback));
  }
  function render(focus=true){
    if(screen==='library')skill=null;
    let html=top();
    if(screen==='library')html=library();
    else if(screen==='history')html=historyView();
    else if(screen==='manual')html=manualView();
    else if(screen==='outline')html=outline();
    else if(screen==='result')html+=result();
    else if(screen.startsWith('review-')){
      const i=Number(screen.slice(7));html+=study(chapters[i],i,true);
    }else{
      const s=steps[step],final=!s;
      const q=final?quiz[attempt.length]:s.question;
      const label=final?'Final question '+(attempt.length+1)+' of 5':'Topic '+(s.index+1)+' of '+chapters.length;
      html+=`<div class="sk-tag">${label}</div><progress aria-label="Lesson progress" max="${steps.length+quiz.length}" value="${step+attempt.length}"></progress>`;
      html+=q?ask(q,final):study(s.chapter,s.index);
      html+='<div class="sk-buttons">'+(step&&!final?button('Previous','prev'):'')+
        (q?'':button(step===steps.length-1?'Start final check →':'Continue →','next',true))+'</div>'+downloads;
    }
    root.innerHTML=(origin?button('← Return to '+origin.label,'return'):'')+html+
      '<div class="sk-buttons"><button type="button" data-skill="sync" class="sk-sync"></button></div>';
    SkillTerms.close();
    if(screen==='study')markLesson(root);
    updateStatus();
    if(focus){root.querySelector('h2')?.focus({preventScroll:true});window.scrollTo(0,0)}
  }
  function pick(n){
    if(answered)return;
    const final=step===steps.length,q=final?quiz[attempt.length]:steps[step].question,correct=n===q[3];
    const feedback=root.querySelector('#sk-feedback');
    const [, , , ,explanation,safety]=q;
    answered=correct||!safety;
    root.querySelectorAll('.sk-options button').forEach((el,i)=>{
      el.disabled=answered;
      el.classList.toggle('sk-chosen',i===n);
    });
    const action=final&&attempt.length===quiz.length-1?'See results':'Continue →';
    feedback.closest('.sk-panel').dataset.answer=correct?'correct':'incorrect';
    feedback.innerHTML=`<h3><span aria-hidden="true">${correct?'✓':'✕'}</span> ${correct?'Correct':'Incorrect'}</h3><p>${explanation}</p>`+
      (answered?button(action,correct?'advance-yes':'advance-no',true):'<p>Try again. You need the correct answer to continue.</p>');
    markLesson(feedback,true);
    feedback.focus();
  }
  root.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset.skill;
    if(!action)return;
    if(action==='shop'&&!origin?.manualOnly)return Materials.lessonList(skill);
    if(action==='draft')return Materials.resume();
    if(action.endsWith('-calc'))return Materials.calculator(action.split('-')[0],'',!!origin?.manualOnly);
    if(action==='sync'){Learning.sync();return}
    if(action==='history')Learning.sync();
    if(action==='return'){const back=origin;origin=null;back.go();return}
    if(action.startsWith('confirm-')||action.startsWith('decline-')){
      const offer=Learning.offers[Number(action.split('-')[1])];
      if(offer)Learning.sync({reply:{id:offer.id,accept:action.startsWith('confirm-')}});
      return;
    }
    if(action==='home')return navigateTo('overview');
    if(action.startsWith('pick-'))return pick(Number(action.slice(5)));
    if(action.startsWith('lesson-')){select(action.slice(7));screen='outline'}
    else if(action.startsWith('resume-')){select(action.slice(7));screen='study'}
    else if(action==='start'){
      screen=attempt.length===quiz.length?'result':'study';
      if(!started){started=true;checkpoint()}
    }
    else if(action==='restart'){step=0;attempt=[];screen='study'}
    else if(action==='retry'){attempt=[];step=steps.length;screen='study'}
    else if(action==='next'||action.startsWith('advance-')){
      if(step===steps.length){
        attempt.push(action==='advance-yes');
        if(attempt.length===quiz.length)screen='result';
      }else {
        if(steps[step].question?.[5])safe.add(step);
        step++;
      }
    }else if(action==='prev'){
      do{step--}while(step>0&&steps[step].question);
    }else screen=action;
    if(['next','prev','restart','retry'].includes(action)||action.startsWith('advance-'))checkpoint(screen==='result');
    answered=false;render();
  });
  root.addEventListener('input',e=>{
    if(e.target.type==='checkbox'){
      const name=e.target.nextElementSibling.textContent;
      if(e.target.checked)selected.add(name);else selected.delete(name);
      checkpoint();
    }
    if(e.target.type!=='search')return;
    const term=e.target.value.trim().toLowerCase();
    let count=0;
    for(const group of root.querySelectorAll('.sk-groups section')){
      let visible=false;
      for(const item of [...group.children].slice(1)){
        item.hidden=!(group.firstChild.textContent+' '+item.textContent).toLowerCase().includes(term);
        if(!item.hidden){visible=true;count++}
      }
      group.hidden=!visible;
    }
    root.querySelector('.sk-info').textContent=!term?countLabel:count?count+' matching '+(count===1?'topic':'topics'):'No matches. Try a different topic.';
  });

  function historyView(){
    const results=Learning.history('result'),practice=Learning.history('practice').sort((a,b)=>b.date.localeCompare(a.date));
    const offers=Learning.offers.map((o,i)=>`<div class="sk-panel"><h3>${title(o.skill)}</h3><p>${text(o.sender)} suggested you practiced on ${dayLabel(o.date)}. Did you take part?</p>
      ${button('Yes, add practice','confirm-'+i,true)}${button('Dismiss','decline-'+i)}</div>`).join('');
    const activity=id=>Math.max(Learning.position(id)?.at||0,...practice.filter(x=>x.skill===id).map(x=>x.at));
    const rows=Object.keys(catalog).sort((a,b)=>activity(b)-activity(a)).map(id=>{
      const attempts=results.filter(e=>e.skill===id);
      const pass=attempts.find(learned),pos=Learning.position(id),logs=practice.filter(e=>e.skill===id);
      const active=pos?.version===1&&pos.answers.length<5;
      const part=active?(pos.step>=catalog[id].chapters.length+catalog[id].checks.length?'Final question '+(pos.answers.length+1):'Step '+(pos.step+1)+' of '+(catalog[id].chapters.length+catalog[id].checks.length)):'';
      const status=pass?'Learned':attempts.length?'Review recommended':active?'In progress':'Not started';
      return `<div class="sk-panel">
        <div class="sk-tag">${status}${pass?' · '+new Date(pass.at).toLocaleDateString(undefined,{dateStyle:'medium'}):''}</div>
        <h3>${title(id)}</h3>
        ${attempts.length?'<p>Latest score · <strong>'+percent(attempts[0].answers)+'</strong></p>':''}
        ${logs.length?'<p>Practiced '+logs.length+(logs.length===1?' time':' times')+' · Last on '+dayLabel(logs[0].date)+'</p>':''}
        ${active?button('Resume · '+part,'resume-'+id,true):button('Open lesson','lesson-'+id)}
        </div>`;
    }).join('');
    const entries=results.map(e=>`<p><strong>${title(e.skill)} · ${percent(e.answers)}</strong><br>${new Date(e.at).toLocaleString()} · ${learned(e)?'Passed':'Review'} · Safety passed</p>`).join('');
    const logs=practice.map(e=>`<p><strong>${title(e.skill)}</strong><br>${dayLabel(e.date)} · ${text(({manual:'Manual entry',maintenance:'Maintenance task',project:'Project',task:'Household task',shared:'Shared practice'})[e.source]||e.source)}</p>`).join('');
    return button('‹ Skills','library')+'<h2 tabindex="-1">My progress</h2>'+'<div class="sk-buttons">'+button('Log practice','manual',true)+'</div>'+offers+
      '<div class="sk-groups">'+rows+'</div><h3>Assessment results</h3>'+(entries||'<p>No attempts yet.</p>')+
      '<h3>Practice history</h3>'+(logs||'<p>Log a skill after you use it at home.</p>');
  }
  function manualView(){
    return button('‹ My progress','history')+`<h2 tabindex="-1">Log practice</h2>
      <form class="sk-panel"><label>Skill<select name="skill">${Object.entries(catalog).map(([id,l])=>'<option value="'+id+'">'+l.title+'</option>').join('')}</select></label>
      <label>Practiced on<input name="date" type="date" value="${date()}" max="${date()}" required></label>
      <button class="primary">Save practice</button></form>`;
  }
  root.addEventListener('submit',e=>{
    e.preventDefault();
    const fields=new FormData(e.target);
    Learning.save([Learning.practice(fields.get('skill'),fields.get('date'),'manual')]);
    screen='history';render();
  });
  function updateStatus(){
    const el=root.querySelector('.sk-sync');
    if(el){el.textContent=Learning.status();el.disabled=!Learning.status().includes('Retry')}
  }
  window.addEventListener('learning-change',e=>{
    if(e.detail&&!root.hidden&&['library','history','outline'].includes(screen)&&root.childElementCount){
      if(skill)select(skill);
      render(false);
    }else updateStatus();
  });
  // Only the isolated tour frame can show an example assessment. Never
  // dispatch lesson actions or checkpoint from the walkthrough.
  function tourScreen(page){
    if(!demoMode||!window.frameElement?.hasAttribute('data-tour-preview'))return;
    origin=null;
    if(page==='library'){screen='library';render(false);return}
    select('caulk');
    screen='study';
    if(page==='outline')screen='outline';
    if(page==='question')step=steps.findIndex(s=>s.question?.[5]);
    if(page==='result'){
      step=steps.length;attempt=quiz.map((q,i)=>i!==quiz.findIndex(item=>!item[5]));
      screen='result';
    }
    render(false);
  }
  return {catalog,tourScreen,fromTask(id,back){
    navigateTo('skills');
    origin=back;select(id);screen='outline';render();
  },leave(){SkillTerms.close();origin=null},open(isReady,focus){
    const account=typeof uid==='undefined'?null:uid;
    if(identity!==account){identity=account;origin=null;screen='library';focus=true}
    if(!root.firstChild||ready!==isReady||focus){
      ready=isReady;answered=false;screen='library';render(false);
    }
  }};
})();
