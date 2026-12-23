'use strict';
function projectViews({view,call,btn,row,card,p,label,input,select,board,compose,detail,homeDay,photoPicker,imagePanel,error}){
  const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
  const dateText=d=>d?displayDate(d):'No date';
  const tasks=(b,project)=>b.items.filter(i=>project.work.includes(i.id));
  function summary(b,project){
    const all=tasks(b,project),active=all.filter(i=>i.status!=='Resolved');
    const today=homeDay(b.zone);
    return [(all.length-active.length)+' of '+all.length+' done',
      active.filter(i=>i.status==='Waiting').length+' waiting',
      active.filter(i=>i.due&&i.due<today).length+' overdue'].join(' · ');
  }
  function list(b,room='',item=null){
    const box=view('Projects');
    box.append(row(btn('Back to work',()=>board(b,'work')),btn('New project',()=>form(b,room,item),true)));
    if(item)box.append(p('Link “'+item.title+'” to a new or existing project. The request keeps its own status.'));
    if(room&&!item)box.append(btn('All rooms',()=>list(b)));
    box.append(p('Owners and editors can see the project plan and costs. Members see assigned tasks and their own requests.'));
    let count=0;
    function load(after=''){
      call('projects',{home:b.home,after},data=>{
        for(const project of data.projects){
          if(room&&!item&&room!==project.room&&!project.linked.includes(room))continue;
          count++;
          const el=card(project.title,[b.rooms[project.room],project.status,dateText(project.target)].filter(Boolean).join(' · '));
          el.append(p(summary(b,project)));
          const next=project.nextMilestone;
          if(next){
            const late=next.due<homeDay(b.zone);
            const mark=p([late?'Overdue milestone':'Next milestone',next.phase,next.title,displayDate(next.due)].filter(Boolean).join(' · '));
            if(late)mark.className='hh-urgent';
            el.append(mark);
          }
          el.append(btn('Open project',()=>show(b,project.id)));
          if(item&&!project.work.includes(item.id)&&project.status!=='Closed')
            el.append(btn('Link here',()=>show(b,project.id,item)));
          box.append(el);
        }
        if(data.more){
          const more=btn('More projects',()=>{more.remove();load(data.projects.at(-1).id);});
          box.append(more);
        }else if(!count)box.append(p('No projects here yet.'));
      });
    }
    load();
  }
  function show(b,id,item=null){
    view('Project').append(btn('Back to projects',()=>list(b)));
    call('project',{home:b.home,id},project=>{
      if(!item)return render(b,project);
      const box=view('Link request');
      box.append(p('Add “'+item.title+'” to “'+project.title+'”?'),
        row(btn('Confirm link',()=>save(b,project,'linkWork',{item:item.id}),true),
          btn('Cancel',()=>list(b,item.room,item))));
    });
  }
  function save(b,project,action,values){
    call(action,{home:b.home,id:project.id,version:project.version,...values},result=>render(b,result));
  }
  function dollars(box,title,value){
    const el=input(box,title,'text',value==null?'':(value/100).toFixed(2),16);
    el.inputMode='decimal';el.placeholder='0.00';
    return ()=>{
      const raw=el.value.trim();
      if(!/^\d{1,10}(\.\d{1,2})?$/.test(raw)){
        el.focus();error('Enter dollars with up to two decimal places.');return null;
      }
      const [whole,fraction='']=raw.split('.');
      return Number(whole)*100+Number(fraction.padEnd(2,'0'));
    };
  }
  function form(b,room,item,project=null){
    const box=view(project?'Edit project':'New project');
    const back=()=>project?render(b,project):list(b,room,item);
    box.append(btn('Cancel',back));
    if(!Object.keys(b.rooms).length){box.append(p('Add and sync a room before starting a project.'));return;}
    const title=input(box,'Project name','text',project?.title||'');
    const goal=input(box,'Goal','textarea',project?.goal||'',700);
    const primary=select(box,'Primary room',Object.entries(b.rooms),room||Object.keys(b.rooms)[0]);
    const linked=new Set(project?.linked||[]);
    const extra=make('div',null,'hh-actions');
    function choices(){
      linked.delete(primary.value);extra.replaceChildren();
      for(const [id,name] of Object.entries(b.rooms)){
        if(id===primary.value)continue;
        const button=btn(name,()=>{
          if(linked.has(id))linked.delete(id);else linked.add(id);
          button.setAttribute('aria-pressed',linked.has(id));
        });
        button.setAttribute('aria-pressed',linked.has(id));extra.append(button);
      }
    }
    primary.onchange=choices;choices();
    if(Object.keys(b.rooms).length>1)box.append(label('Also in'),extra);
    const start=input(box,'Start date','date',project?.start||'');
    const target=input(box,'Target date','date',project?.target||'');
    const budget=project?null:dollars(box,'Budget (USD)',0);
    if(item)box.append(p('Linked request · '+item.title));
    box.append(row(btn('Save project',()=>{
      if(!title.value.trim()){title.focus();return;}
      const data={title:title.value,goal:goal.value,room:primary.value,linked:[...linked],start:start.value,target:target.value};
      if(project)return save(b,project,'editProject',data);
      data.budget=budget();if(data.budget===null)return;
      if(item)data.item=item.id;
      save(b,{id:crypto.randomUUID(),version:0},'newProject',data);
    },true),btn('Cancel',back)));
  }
  function finance(b,project,action,order){
    const title={order:'New order',payment:'Record payment',refund:'Record refund',budget:'Revise budget'}[action];
    const box=view(title),back=()=>render(b,project);
    box.append(btn('Back to project',back),p('Available · '+money(project.totals.available)));
    if(order)box.append(card(order.vendor,order.category+' · '+money(order.amount-order.paid)+' outstanding'));
    let vendor,category,reason;
    if(action==='order'){
      vendor=input(box,'Vendor');
      category=input(box,'Category','text','Materials',80);
    }
    if(action==='budget')reason=input(box,'Reason for revision','text','',250);
    const amount=dollars(box,action==='budget'?'New budget (USD)':'Amount (USD)',action==='budget'?project.budget:null);
    const paid=action==='order'?dollars(box,'Already paid (USD)',0):null;
    const date=action==='budget'?null:input(box,'Date','date',homeDay(b.zone));
    const id=order?.id||crypto.randomUUID();
    const pick=action==='budget'||order?.images?.length>=6?()=>({}):photoPicker(box,'Receipt image (optional)');
    box.append(row(btn(title,()=>{
      const value=amount();
      if(value===null)return;
      const data=action==='budget'?{budget:value,reason:reason.value}:{amount:value,order:id,date:date.value};
      if(action==='order'){
        Object.assign(data,{vendor:vendor.value,category:category.value,paid:paid()});
        if(data.paid===null)return;
      }
      const remaining=project.totals.available+(action==='budget'?value-project.budget:-value);
      if(['order','budget'].includes(action)&&remaining<0){
        if(!confirm('This puts the project '+money(-remaining)+' over budget. Continue?'))return;
        data.confirmOver=true;
      }
      const photo=pick();if(!photo)return;
      save(b,project,action,{...data,...photo});
    },true),btn('Cancel',back)));
  }
  function closeout(b,project){
    const box=view('Close project');
    const active=tasks(b,project).filter(i=>i.status!=='Resolved');
    const orders=project.orders.filter(o=>o.amount>o.paid);
    const marks=project.milestones.filter(m=>!m.done);
    const back=()=>render(b,project);
    box.append(btn('Back to project',back),card(project.title,summary(b,project)));
    if(active.length||marks.length||orders.length){
      box.append(p('Finish these items before closing the project.'));
      for(const task of active)box.append(btn(task.title+' · '+task.status,()=>detail(b,task,'work')));
      for(const m of marks)box.append(card(m.title,'Milestone · '+dateText(m.due)));
      for(const o of orders)box.append(card(o.vendor,money(o.amount-o.paid)+' outstanding'));
      return;
    }
    box.append(p('Work, milestones and orders are settled. Add records to keep in the home, or close without adding any. Costs and receipts stay in the project.'));
    if(project.savedRecords)box.append(p(project.savedRecords+' records already saved during earlier closeouts. Avoid adding them twice.'));
    const rooms=[project.room,...project.linked].filter(id=>b.rooms[id]).map(id=>[id,b.rooms[id]]);
    const drafts=new Map(),list=make('div',null,'domain-fields');
    const type=select(box,'Record type',[['equipment','Equipment and warranty'],['finishes','Finish or fixture'],['parts','Replacement part'],['services','Service visit']]);
    function add(){
      if(drafts.size>=20){error('Save up to 20 records at a time.');return;}
      const key=type.value,el=make('div',null,'hh-card');
      el.append(label(sections[key][0]));
      const room=select(el,'Save in room',rooms);
      const required={equipment:0,finishes:1,parts:1,services:2}[key];
      const fields=sections[key][2].map((name,i)=>{
        const date=dateLabels.includes(name);
        const initial=key==='services'?(i===0?homeDay(b.zone):i===2?project.title:''):'';
        const control=input(el,name,date?'date':'text',initial,300);
        control.required=i===required||key==='services'&&i===0;
        return control;
      });
      el.append(btn('Remove draft',()=>{drafts.delete(el);el.remove();type.focus();}));
      drafts.set(el,{key,room,fields});list.append(el);fields[required].focus();
    }
    if(rooms.length)box.append(btn('Add room record',add));
    box.append(list);
    const close=btn('Confirm closeout',()=>{
      const records=[];
      for(const {key,room,fields} of drafts.values()){
        for(const field of fields){
          if(field.required&&!field.value.trim()){field.focus();field.reportValidity();return;}
        }
        records.push({section:key,room:room.value,values:fields.map(f=>f.value.trim())});
      }
      if(records.length&&(sharedEditor?b.home===sharedEditor:b.personal)&&(session.pending||remote)){
        syncNow();error('Sync or resolve your home edits before saving these records.');return;
      }
      const review=records.map(r=>b.rooms[r.room]+' · '+sections[r.section][0]+' · '+r.values.filter(Boolean).map(displayDate).join(', '));
      if(!confirm(['Close '+project.title+'?',records.length?'Save these new records to the home?':'No room records will be added.',...review].join('\n')))return;
      call('projectStatus',{home:b.home,id:project.id,version:project.version,status:'Closed',records},updated=>{
        if(records.length&&(sharedEditor?b.home===sharedEditor:b.personal))syncNow();
        render(b,updated);
        SkillWork.prompt(SkillWork.match(project.title),{source:'project',board:b,item:project.id});
      });
    },true);
    box.append(row(close,btn('Cancel',back)));
  }
  function render(b,project){
    const box=view(project.title),closed=project.status==='Closed';
    const change=(action,data)=>save(b,project,action,data);
    box.append(row(btn('Projects',()=>list(b)),btn('Refresh project',()=>show(b,project.id))));
    const about=card([project.room,...project.linked].map(r=>b.rooms[r]||'Former room').join(' · '),
      project.status+' · '+dateText(project.start)+' → '+dateText(project.target));
    SkillWork.link(about,SkillWork.match(project.title),{manualOnly:b.role==='member'||!(sharedEditor?sharedEditor===b.home:b.personal),label:'project',go:()=>HomerHouse.openProject(b.home,project.id)});
    if(project.goal)about.append(p(project.goal));
    if(!closed)about.append(btn('Edit project',()=>form(b,project.room,null,project)));
    if(project.savedRecords)about.append(p(project.savedRecords+' room record'+(project.savedRecords===1?'':'s')+' saved at closeout.'));
    box.append(about);
    const {available,paid,outstanding}=project.totals;
    const budget=card(money(Math.abs(available))+(available<0?' over budget':' available'),
      money(project.budget)+' budget · '+money(paid)+' net paid · '+money(outstanding)+' outstanding');
    if(!closed)budget.append(row(btn('New order',()=>finance(b,project,'order'),true),btn('Revise budget',()=>finance(b,project,'budget'))));
    box.append(label('Budget'),budget,label('Project work'),p(summary(b,project)));
    const work=tasks(b,project),workRows=recordList('Task','Due');
    if(work.length)box.append(workRows);
    for(const i of work){
      const late=i.status!=='Resolved'&&i.due&&i.due<homeDay(b.zone);
      workRows.append(recordRow(btn('',()=>detail(b,i,'work')),i.title,[i.status,b.people[i.assigned]?.name].filter(Boolean).join(' · '),late?'Overdue':displayDate(i.due)||'No date',late?displayDate(i.due):'',late));
    }
    if(!closed){
      box.append(btn('Add project task',()=>compose(b,project.room,true,project)));
      const availableItems=b.items.filter(i=>!i.series&&!project.work.includes(i.id));
      if(availableItems.length){
        const link=select(box,'Existing task or request',availableItems.map(i=>[i.id,i.location+' · '+i.title]));
        box.append(btn('Link work',()=>change('linkWork',{item:link.value})));
      }
    }
    box.append(label('Milestones'));
    const marks=project.milestones.map((m,index)=>({...m,index})).sort((a,d)=>a.due.localeCompare(d.due));
    for(const m of marks){
      const el=card([m.phase,m.title].filter(Boolean).join(' · '),(m.done?'Done':m.due<homeDay(b.zone)?'Overdue':'Due')+' · '+displayDate(m.due));
      if(!closed)el.append(btn(m.done?'Undo milestone':'Finish milestone',()=>change('toggleMilestone',{index:m.index})));
      box.append(el);
    }
    if(!closed){
      const add=make('details');add.append(make('summary','Add milestone'));
      const phase=input(add,'Phase','text','',80),title=input(add,'Milestone'),due=input(add,'Due date','date');
      add.append(btn('Save milestone',()=>change('milestone',{phase:phase.value,title:title.value,due:due.value})));
      box.append(add);
    }
    box.append(label('Orders and payments'));
    if(!project.orders.length)box.append(p('No orders recorded.'));
    for(const o of project.orders){
      const el=card(o.vendor+' · '+o.category,displayDate(o.date)+' · '+money(o.amount)+' ordered');
      el.append(p(money(o.paid)+' paid · '+money(o.refunded)+' refunded · '+money(o.amount-o.paid)+' outstanding'));
      imagePanel(el,b,project,o,()=>show(b,project.id));
      if(o.amount>o.paid&&!closed)el.append(btn('Record payment',()=>finance(b,project,'payment',o)));
      if(o.paid>o.refunded)el.append(btn('Record refund',()=>finance(b,project,'refund',o)));
      box.append(el);
    }
    const ledger=make('details');ledger.append(make('summary','Financial history'));
    for(const e of project.ledger.slice().reverse()){
      const o=project.orders.find(order=>order.id===e.order);
      ledger.append(card(o?o.vendor+' · '+e.action+' · '+money(e.amount):'Budget · '+money(e.budget),
        [displayDate(e.date||new Date(e.at*1000).toISOString().slice(0,10)),b.people[e.actor]?.name,e.reason,e.deposit?'Deposit '+money(e.deposit):''].filter(Boolean).join(' · ')));
    }
    box.append(ledger);
    const status=select(box,'Project status',(closed?['Closed','In progress']:['Planning','In progress','On hold','Closed']).map(s=>[s,s]),project.status);
    box.append(btn('Save status',()=>{
      if(status.value==='Closed'&&!closed)return closeout(b,project);
      change('projectStatus',{status:status.value});
    }));
  }
  return {list,show};
}
