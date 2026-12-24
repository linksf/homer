'use strict';
// Keep lesson navigation out of home edits. No stock, completion or private
// household details are passed to the lesson or included in a learning record.
const SkillWork=(()=>{
  const choices=['air','water','dishwasher'];
  function match(title,context='',rule=''){
    const chosen=rule&&Learning.linked(rule);
    if(chosen&&Object.hasOwn(HomerSkills.catalog,chosen))return [chosen];
    const task=title.toLowerCase(),s=task+' '+context.toLowerCase();
    if(/\b(buy|order|pick up|purchase)\b/.test(task))return [];
    if(typeof fieldLessons!=='undefined'){
      const rules=Object.entries(fieldLessons);
      const hit=rules.find(([,l])=>l.match.test(task)) ||
        (/\b(check|inspect|test|clean|descale|replace|locate|label)\b/.test(task) &&
         rules.find(([,l])=>l.match.test(context.toLowerCase()+' '+task)));
      if(hit)return [hit[0]];
    }
    if(/\b(repaint|paint|painting)\b/.test(task)&&!/(exterior|deck|cabinet|fence|roof|siding|car\b)/.test(s))return ['repaint'];
    if(typeof repairLessons!=='undefined'){
      const rules=[
        ['patch',/\b(drywall|wall hole|hole in (the )?wall)\b/],
        ['studs',/\b(find (a )?studs?|hang (a )?(heavy |large )?(mirror|picture|frame))\b/],
        ['knob',/\b(doorknob|door knob|privacy lock|interior lock)\b/],
        ['door',/\b(sticking door|sagging door|door hinges?|realign (a )?door|door alignment|door (sticks|rubs|won.t latch))\b/],
        ['caulk',/\b(re-?caulk(ing)?|caulk(ing)?|bathroom sealant)\b/],
        ['drain',/\b(unclog|clogged|slow|blocked)\b.*\b(drain|sink)\b|\b(drain|sink)\b.*\b(slow|clogged|blocked)\b/],
        ['faucet',/\b(faucet|tap)\b.*\b(drip\w*|leak\w*|cartridge)\b|\b(leak\w*|drip\w*)\b.*\b(faucet|tap)\b/],
        ['toilet',/\b(toilet flapper|running toilet|toilet (runs|keeps running|is running))\b/]
      ];
      if(!/\b(garage door|exterior|automotive|sewer|roof|disposal|gutters?|pressure-assisted)\b/.test(s)){
        const match=rules.find(([,pattern])=>pattern.test(task));
        if(match)return [match[0]];
      }
    }
    if(!/\bfilters?\b/.test(task))return [];
    if(/\b(range hood|extractor hood|cooker hood|vent hood)\b/.test(s))return ['hood'];
    if(/dishwasher/.test(s))return ['dishwasher'];
    if(/fridge|refrigerator/.test(s)&&!/(?:air|odor) filter/.test(task))return ['water'];
    if(/return air|furnace|hvac|air handler|heat pump|air conditioner/.test(s))return ['air'];
    if(/purifier|pool|dryer|vacuum|oil filter|fridge|refrigerator/.test(s))return [];
    return choices;
  }
  function dialog(title){
    const d=make('dialog',null,'practice-dialog');
    d.setAttribute('aria-label',title);
    d.append(make('h2',title));
    document.body.append(d);
    d.onclose=()=>d.remove();
    return d;
  }
  function link(box,ids,back){
    if(!ids.length)return;
    let route;
    const launch=id=>HomerSkills.fromTask(id,{label:back.label,manualOnly:back.manualOnly,go(){
      navigateTo(route);back.go();
    }});
    const btn=homeButton('Learn how',()=>{
      route=location.hash.slice(1)||'overview';
      if(ids.length===1)return launch(ids[0]);
      const d=dialog('Which skill?');
      for(const id of ids)d.append(homeButton(HomerSkills.catalog[id].title,()=>{d.close();launch(id)}));
      d.append(homeButton('Cancel',()=>d.close()));d.showModal();
    });
    btn.dataset.learnHow='';
    btn.prepend(icon('skills'));
    box.append(btn);
  }
  function task(box,ids,ref,instance){
    if(!ids.length)return;
    const host=box.closest('article');
    link(box,ids,{label:'task',go(){
      if(instance&&!host?.isConnected&&domainInstance(state,instance))showInstanceDetails(instance);
      const card=[...document.querySelectorAll('[data-learning-ref]')].find(c=>c.dataset.learningRef===ref&&c.getClientRects().length);
      if(card){card.scrollIntoView({block:'center'});card.querySelector('button')?.focus({preventScroll:true})}
    }});
  }
  function prompt(ids,{source='maintenance',date=dateToday(),id=crypto.randomUUID(),board,item}={}){
    if(!ids.length)return;
    const owner=uid,d=dialog('Who practiced?'),select=make('select');
    for(const skill of ids)select.add(new Option(HomerSkills.catalog[skill].title,skill));
    if(ids.length>1){select.add(new Option('Choose the skill',''),0);select.value=''}
    d.append(select);select.setAttribute('aria-label','Skill practiced');
    const participants=make('div'),people=new Map(),notice=make('p');
    function person(key,name){
      const label=make('label'),input=make('input');input.type='checkbox';
      label.append(input,document.createTextNode(name));participants.append(label);people.set(key,input);
    }
    person(owner,'I did this work');
    if(board&&!demoMode)for(const [key,p] of Object.entries(board.people))if(key!==owner)person(key,p.name);
    d.append(make('p',people.size>1?'Select everyone who helped. Other members confirm their own practice in Skills.':'Log this in your personal history only if you did the work.'),participants);
    notice.setAttribute('role','status');
    const save=homeButton('Save practice',async()=>{
      if(uid!==owner){d.close();return}
      const skill=select.value,targets=[...people].filter(([,el])=>el.checked).map(([key])=>key);
      if(!skill||!targets.length){notice.textContent='Choose a skill and who practiced, or skip.';return}
      const others=targets.filter(t=>t!==owner);
      save.disabled=true;
      if(others.length){
        const ok=await Learning.sync({invite:{home:board.home,kind:source==='project'?'projects':'work',item,
          targets:others,event:Learning.practice(skill,date,'shared',id)}});
        if(!ok){save.disabled=false;notice.textContent='Could not send suggestions. Check access and connection or log only your own practice.';return}
      }
      if(uid===owner&&targets.includes(owner))Learning.save([Learning.practice(skill,date,source,id)]);
      d.close();
    },true);
    d.append(notice,save,homeButton('Skip',()=>d.close()));
    d.showModal();
  }
  function ruleActions(box,rule,object,instance,schedule){
    const slot=make('span');
    slot.style.display='contents';
    box.append(slot);
    slot.dataset.skillRule=rule.id;
    slot.refreshSkill=()=>{
      slot.replaceChildren();
      task(slot,match(rule.title,domainLabel(object),rule.id),schedule.id,instance.id);
    };
    slot.refreshSkill();
  }
  window.addEventListener('learning-change',event=>{
    if(event.detail)document.querySelectorAll('[data-skill-rule]').forEach(el=>el.refreshSkill?.());
  });
  return {match,link,task,prompt,ruleActions};
})();
