'use strict';
const Materials=(()=>{
  const app=()=>typeof state!=='undefined'&&state?.home;
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};

  const countUnit=(n,u)=>n===1&&u.endsWith('s')?u.slice(0,-1):u;
  const fmt=n=>+n.toFixed(5);
  const row=()=>el('div',null,'mat-row');
  const panel=()=>el('section',null,'mat-panel');
  function btn(label,fn,primary=false){
    const b=el('button',label,primary?'primary':'');b.type='button';b.onclick=fn;return b;
  }
  function input(box,title,value='',type='number'){
    const label=el('label',title),f=el('input');f.type=type;
    if(type==='number'){f.step='any';f.inputMode='decimal';f.min=0}
    if(type==='checkbox'){label.className='mat-check';f.checked=value;label.prepend(f)}
    else {f.value=value;label.append(f)}
    box.append(label);return f;
  }
  function select(box,title,options,value){
    const l=el('label',title),s=el('select');
    for(const [key,label] of options)s.add(new Option(label,key));
    if(value!==undefined)s.value=value;
    l.append(s);box.append(l);return s;
  }
  function dialog(title){
    const d=el('dialog',null,'materials'),head=el('div',null,'bar'),body=el('div',null,'mat-body');
    d.setAttribute('aria-label',title);
    const error=el('div',null,'domain-error');error.setAttribute('role','alert');
    body.addEventListener('input',()=>{error.textContent=''});
    const initial=typeof state==='undefined'?null:state;
    const token=typeof generation==='undefined'?null:generation;
    function check(){
      if(initial&&(state!==initial||generation!==token))throw Error('Home changed. Close and reopen to use the latest record.');
    }
    const action=(text,fn,primary=true)=>btn(text,async e=>{
      const button=e.currentTarget;
      error.textContent='';button.disabled=true;
      try{check();await fn()}catch(err){error.textContent=err.message;error.scrollIntoView({block:'nearest'})}
      finally{button.disabled=false}
    },primary);
    head.append(el('h2',title),btn('Close',()=>d.close()));d.append(head,body,error);
    d.onclose=()=>d.remove();document.body.append(d);d.showModal();
    return {d,body,action,check,error};
  }
  const saved=id=>state.measures?.rooms.find(m=>m.room===id);
  function measure(id,after){
    const r=state.home.rooms.find(t=>t.id===id);
    if(!r)return;
    const {d,body,action}=dialog('Measurements');
    const g=roomGeometry(state,id),m=saved(id),review=m&&measureReview(m,g);
    body.append(el('h3',r.name),el('p','Enter real lengths in decimal units. This won’t resize your floor plan.'));
    const unit=select(body,'Length unit',[['ft','Feet (ft)'],['m','Meters (m)']],m?.unit||'ft');
    let previous=unit.value;
    unit.onchange=()=>{
      for(const f of body.querySelectorAll('input[type=number]'))if(f.value)f.value=+(+f.value*(previous==='ft'?0.3048:1/0.3048)).toPrecision(12);
      previous=unit.value;
    };
    const checks=[];
    function confirmValue(box,label){
      const check=input(box,'Needs review · '+label,false,'checkbox');checks.push(check);
    }
    const height=input(body,'Ceiling height',m?.height);
    const walls=panel();body.append(walls);walls.append(el('h3','Wall lengths'));
    const lengths=el('div',null,'mat-pairs');walls.append(lengths);
    function wall(n){input(lengths,'Wall '+(lengths.children.length+1),n)}
    (m?.walls||['','','','']).forEach(wall);
    const tools=row();
    tools.append(btn('Add wall',()=>{if(lengths.children.length<80)wall('')}),btn('Remove last',()=>{if(lengths.children.length>1)lengths.lastChild.remove()}));
    walls.append(tools);
    if(review?.walls)confirmValue(walls,'I checked the lengths against the new outline.');
    body.append(el('h3','Doors, windows and passages'));
    const openings=el('div',null,'mat-body'),values=[];
    body.append(openings);
    function opening(ref,label,old,removed=false){
      const box=panel(),pair=row();box.append(el('strong',label),pair);
      const width=input(pair,'Width',old?.width),h=input(pair,'Height',old?.height);
      values.push({box,ref,width,h});
      if(removed){
        box.append(el('p','Needs review · This opening moved or was removed. Copy its sizes to the matching opening or remove it.'));
        for(const item of values.filter(v=>g.openings.some(o=>o.ref===v.ref)&&!v.width.value)){
          box.append(btn('Move sizes to '+item.box.firstChild.textContent,()=>{
            if(item.width.value||item.h.value)return;
            item.width.value=width.value;item.h.value=h.value;box.remove();
          }));
        }
      }
      if(removed||ref.startsWith('manual-'))box.append(btn('Remove opening',()=>box.remove()));
      openings.append(box);
    }
    for(const [i,o] of g.openings.entries())opening(o.ref,(i+1)+'. '+o.label,m?.openings.find(t=>t.ref===o.ref));
    for(const o of m?.openings||[]){
      if(o.ref.startsWith('manual-'))opening(o.ref,o.ref.split('-')[1],o);
      else if(review.removed.includes(o.ref))opening(o.ref,'Previous '+o.ref.split('/').at(-1),o,true);
    }
    const more=row();
    for(const name of ['Door','Window'])more.append(btn('Add '+name.toLowerCase(),()=>opening('manual-'+name+'-'+crypto.randomUUID(),name)));
    body.append(more);
    if(review&&(review.missing.length||review.removed.length))confirmValue(body,'I checked the changed openings.');
    body.append(action('Save measurements',()=>{
      const next={room:id,shape:g.shape,unit:unit.value,height:+height.value,walls:[...lengths.querySelectorAll('input')].map(i=>+i.value),
        openings:values.filter(v=>v.box.isConnected).map(v=>({ref:v.ref,width:+v.width.value,height:+v.h.value}))};
      if(measureReview(next,g).removed.length)throw Error('Move or remove previous openings first.');
      if(checks.some(c=>!c.checked))throw Error('Confirm the measurements marked Needs review.');
      const measures={version:1,rooms:[...(state.measures?.rooms||[]).filter(t=>t.room!==id),next]};
      if(!validMeasures({...state,measures}))throw Error('Fill in every dimension with a positive value up to 100,000.');
      if(new TextEncoder().encode(JSON.stringify({...state,measures})).length>800000)throw Error('Home storage is full.');
      state.measures=measures;changed(true);d.close();
      if(after)after();
    }));
    if(!after&&m)body.append(btn('Estimate paint with saved values',()=>{d.close();calculator('paint',id)}));
  }
  function calculator(kind,room='',manualOnly=false){
    const paint=kind==='paint',rooms=app()?state.home.rooms:[];
    const {body,action,error}=dialog(paint?'Paint calculator':'Caulk calculator');
    const place=rooms.length&&!manualOnly?select(body,'Use measurements from',[['','Enter manually'],...rooms.map(r=>[r.id,r.name])],room):null;
    const target=el('div',null,'mat-body');body.append(target);
    function draw(){
      target.replaceChildren();
      error.textContent='';
      const id=place?.value,m=id?saved(id):null,g=id?roomGeometry(state,id):null;
      const review=m?measureReview(m,g):null;
      if(id){
        target.append(btn(m?'Edit measurements':'Add measurements',()=>measure(id,draw)));
        if(!m)return;
      }
      const unit=m?null:select(target,'Length unit',[['ft','Feet (ft)'],['m','Meters (m)']]);
      const form=el('div',null,'mat-body');target.append(form);
      function fields(){
        form.replaceChildren();
        const u=m?.unit||unit.value,area=u+'²',pack=paint?(u==='ft'?'gallons':'liters'):'tubes';
        let length,height,subtract,coats,seam;
        if(m){
          const perimeter=m.walls.reduce((a,b)=>a+b,0);
          const deduction=m.openings.reduce((a,o)=>a+o.width*o.height,0);
          if(!paint)seam=select(form,'Joint to caulk',[['walls','Room perimeter'],...g.openings.map((o,i)=>[o.ref,(i+1)+'. '+o.label+' · all four sides']),...m.openings.filter(o=>o.ref.startsWith('manual-')).map((o,i)=>[o.ref,o.ref.split('-')[1]+' '+(i+1)+' · all four sides'])]);
          const info=panel();form.append(info);
          function preview(){
            const o=m.openings.find(t=>t.ref===seam?.value);
            const perimeterUsed=paint||seam.value==='walls';
            length=perimeterUsed?perimeter:o?2*(o.width+o.height):0;
            height=paint?m.height:1;subtract=paint?deduction:0;
            const stale=(perimeterUsed&&review.walls)||(paint&&(review.missing.length||review.removed.length))||!length;
            info.textContent=stale?'Needs review · Check changed measurements before estimating, or choose Enter manually.':
              paint?fmt(length)+' '+u+' of walls × '+height+' '+u+' high − '+fmt(deduction)+' '+area+' of openings':fmt(length)+' '+u+' of joints';
            info.classList.toggle('sk-alert',!!stale);
            return !stale;
          }
          if(seam)seam.onchange=preview;
          preview();
        }else if(paint){
          const pair=row();form.append(pair);
          const a=input(pair,'Length ('+u+')'),b=input(pair,'Width ('+u+')');
          length=()=>{if(!(a.valueAsNumber>0&&b.valueAsNumber>0))throw Error('Enter the room length and width.');return 2*(+a.value + +b.value)};
          height=input(form,'Ceiling height ('+u+')');
          subtract=input(form,'Door and window area ('+area+')',0);
        }else length=input(form,'Total joint length ('+u+')');
        const pair=row();form.append(pair);
        if(paint)coats=input(pair,'Coats',2);
        const extra=input(pair,'Extra (%)',10);
        const coverage=input(form,'Coverage ('+(paint?area:u)+' per '+pack.slice(0,-1)+')',paint?(u==='ft'?350:9):(u==='ft'?30:9));
        form.append(el('small',paint?'Example coverage. Check your paint label for coverage per coat.':'Example coverage. Use the tube’s rating for your bead size.'));
        const result=panel();result.hidden=true;form.oninput=()=>{result.hidden=true};
        form.append(action('Calculate',()=>{
          if(m&&(saved(id)!==m||form.querySelector('.sk-alert')))throw Error('Review changed measurements first.');
          const l=m?length:paint?length():length.valueAsNumber;
          const h=m?height:paint?height.valueAsNumber:1,sub=m?subtract:paint?subtract.valueAsNumber:0;
          const c=paint?coats.valueAsNumber:1;
          const {net,total,packs}=estimateMaterials(kind,l,h,sub,c,extra.valueAsNumber,coverage.valueAsNumber);
          result.replaceChildren(el('h3',packs+' '+(packs===1?pack.slice(0,-1):pack)),
            el('p',fmt(net)+' '+(paint?area:u)+(paint?' × '+c+' coats':'')+' + '+extra.value+'% = '+fmt(total)+' '+(paint?area:u)),
            el('p',fmt(total)+' ÷ '+coverage.value+' = '+Number((total/coverage.value).toFixed(2))+'. Rounded up to whole '+pack+'.'));
          const lines=paint?paintList(pack,packs):
            [['Caulk',pack,packs],['Caulk gun','each',1],['Painter’s tape','rolls',1],['Caulk scraper','each',1]];
          if(app()&&!manualOnly)result.append(action('Review shopping list',()=>shopping(lines)));
          else {
            result.append(el('p','Manual checklist · Open a home in Homer to compare inventory and add purchases.'));
            for(const [name,unit,n] of lines)input(result,name+' · '+n+' '+countUnit(n,unit),false,'checkbox');
          }
          result.hidden=false;result.scrollIntoView({block:'nearest'});
        }),result);
      }
      if(unit)unit.onchange=fields;
      fields();
    }
    if(place)place.onchange=draw;
    draw();
  }
  // A draft stores selections only. Recompute shortages on every review.
  const draftId=()=> 'homer.materials.v1.'+JSON.stringify([uid,sharedEditor,editGrant]);
  function hasDraft(){
    try{return !!(app()&&!demoMode&&localStorage.getItem(draftId()))}catch{return false}
  }
  async function draft(lines){
    const id=draftId(),key=sharedEditor?draftKey:null;
    if(sharedEditor&&!key)throw Error('Reconnect to verify household access before saving.');
    const raw=localStorage.getItem(id),encoder=new TextEncoder();
    if(!lines&&!raw)throw Error('This draft was already handled.');
    if(!key){
      if(lines)localStorage.setItem(id,JSON.stringify(lines));
      else return JSON.parse(raw);
    }else{
      const iv=lines?crypto.getRandomValues(new Uint8Array(12)):fromBase64(JSON.parse(raw).iv);
      const options={name:'AES-GCM',iv,additionalData:encoder.encode(id)};
      if(!lines)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(options,key,fromBase64(JSON.parse(raw).body))));
      const body=await crypto.subtle.encrypt(options,key,encoder.encode(JSON.stringify(lines)));
      localStorage.setItem(id,JSON.stringify({iv:toBase64(iv),body:toBase64(new Uint8Array(body))}));
    }
  }
  const paintList=(unit,n)=>[['Interior paint',unit,n],['Roller covers','each',1],['Angled brush','each',1],['Painter’s tape','rolls',1],['Drop cloth','each',1],['Paint tray','each',1]];
  function lessonList(skill){
    if(!app())return;
    if(typeof repairLessons!=='undefined'&&repairLessons[skill])return shopping(repairLessons[skill].order);
    if(typeof fieldLessons!=='undefined'&&fieldLessons[skill])return shopping(fieldLessons[skill].order);
    shopping({
      repaint:paintList('gallons',1),
      air:[['Return filters','filters',1],['Disposal bag','each',1]],
      water:[['Refrigerator filters','cartridges',1],['Towel','each',1],['Pitcher','each',1]],
      hood:[['Towel','each',1],['Protective gloves','pairs',1]],
      dishwasher:[['Soft brush','each',1],['Towel','each',1],['Protective gloves','pairs',1]]
    }[skill]);
  }
  const normal=s=>s.trim().toLowerCase().replace(/’/g,"'").replace(/s$/,'');
  const units=s=>({gal:'gallon',l:'liter',litre:'liter',ea:'each'})[normal(s)]||normal(s);
  function shopping(lines,restoring=false){
    const {body,d,action,check}=dialog('Review purchases');
    const stock=state.supplies||[],before=JSON.stringify(stock),property=state.property,home=property||'Current home';
    const token=draftId();
    body.append(el('h3',home),el('p','Use only compatible supplies. Purchases already on the list count toward this job. Keep reserves to leave your usual minimum on hand afterward.'));
    const inputs=lines.map(([name,unit,n,chosen,reserve,previous])=>{
      const group=panel();body.append(group);
      const use=input(group,name,chosen??true,'checkbox');
      const options=stock.filter(s=>units(s.unit)===units(unit));
      const match=options.find(s=>normal(s.name)===normal(name));
      const pick=select(group,'Match inventory',[['','New supply · '+name],...options.map(s=>[s.id,s.name+' · '+s.stock/1000+' '+s.unit])],options.some(s=>s.id===previous)?previous:match?.id||'');
      const qty=input(group,'Needed for job ('+unit+')',n);
      const keep=input(group,'Keep reserves',!!reserve,'checkbox');
      const info=el('p');group.append(info);
      function calculate(){
        const item=options.find(s=>s.id===pick.value);
        const required=stockUnits(qty.value);
        if(!required)throw Error('Enter a quantity above zero or deselect '+name+'.');
        const {pending,add}=shoppingGap(item||{stock:0,min:0},required,keep.checked);
        return {item,pending,add};
      }
      function refresh(){
        keep.parentElement.hidden=!options.find(s=>s.id===pick.value)?.min;
        try{
          const {item,pending,add}=calculate();
          info.textContent=(item?'On hand '+item.stock/1000+' · Minimum '+item.min/1000+' · Listed '+pending/1000+' · ':'')+
            (use.checked?'Add '+add/1000+' '+countUnit(add/1000,unit):'Skipped')+(item&&!item.shared?' · Private supply':'');
        }catch(err){info.textContent=err.message}
      }
      group.oninput=refresh;refresh();
      return ()=>({line:[name,unit,qty.value,use.checked,keep.checked,pick.value],...(use.checked?calculate():{})});
    });
    const confirmHome=input(body,'I confirm the selected items for '+home+'. New items will be shared on its shopping list.',false,'checkbox');
    body.addEventListener('input',e=>{if(e.target!==confirmHome)confirmHome.checked=false});
    const status=el('p');status.setAttribute('role','status');body.append(status);
    const save=action('Save shopping draft',async()=>{
      if(!restoring&&hasDraft()&&!confirm('Replace the previous shopping draft on this device?'))return;
      await draft(inputs.map(read=>read().line));check();
      status.textContent='Draft saved on this device. Reopen it in Skills to recheck stock before adding purchases.';
      document.querySelectorAll('[data-skill="draft"]').forEach(b=>b.hidden=false);
    },false);
    if(!demoMode)body.append(save);
    if(restoring)body.append(btn('Discard draft',()=>{localStorage.removeItem(token);d.close();updateDraft()}));
    body.append(action('Add one-time purchases',async()=>{
      if(!confirmHome.checked)throw Error('Confirm the destination and selected items first.');
      const selected=inputs.map(read=>read()).filter(v=>v.line[3]);
      const ids=new Set(),next=structuredClone(stock);
      let count=0;
      for(const {line:[name,unit],item,pending,add} of selected){
        if(!item&&stock.some(s=>normal(s.name)===normal(name)&&units(s.unit)===units(unit)))throw Error('Match '+name+' to the existing supply to avoid a duplicate.');
        if(item&&ids.has(item.id))throw Error('Choose each inventory item only once.');
        if(item)ids.add(item.id);
        if(!add)continue;
        if(item)next.find(s=>s.id===item.id).once=pending+add;
        else next.push({id:domainId(),name,unit,stock:0,min:0,once:add,shared:true,claimed:'',storage:'',schedule:''});
        count++;
      }
      if(!count)throw Error('Nothing to add. Select a shortage or change the quantity.');
      if(!validSupplies(next)||new TextEncoder().encode(JSON.stringify({...state,supplies:next})).length>800000)throw Error('Check the quantities and available home storage.');
      if(uid&&!demoMode){
        if(!navigator.onLine||session.pending||remote)throw Error('Save a draft and finish syncing before adding purchases.');
        const {data}=await callSync(sharedEditor?{homeId:sharedEditor,editGrant}:{});
        check();
        if(!d.open)return;
        if(!recordsEqual(data.record?.supplies||[],stock)&&data.revision===session.revision)throw Error('Stock changed. Refresh before shopping.');
        if(session.pending||remote||data.revision!==session.revision){syncNow();throw Error('Stock changed. Reopen after syncing and review again.')}
      }
      if(JSON.stringify(state.supplies||[])!==before||!confirmHome.checked||state.property!==property)throw Error('Home changed. Review stock again.');
      state.supplies=next;domainCommit();
      if(restoring)localStorage.removeItem(token);
      updateDraft();d.close();
      document.querySelectorAll('dialog.materials[open]').forEach(t=>t.close());
      showSupplies();
    }));
  }
  function updateDraft(){document.querySelectorAll('[data-skill="draft"]').forEach(b=>b.hidden=!hasDraft())}
  async function resume(){
    const id=draftId();
    try{const lines=await draft();if(id===draftId())shopping(lines,true)}
    catch{alert('Could not open this draft. Check your connection and household access.')}
  }
  return {measure,calculator,hasDraft,resume,lessonList,canShop:app};
})();
