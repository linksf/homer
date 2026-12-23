'use strict';

function startOfWeek(date){
  return shiftDay(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
}
function eventFile(item,stamp=new Date()){
  const utc=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const clean=value=>value.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
  const fold=line=>{
    let out='',length=0;
    for(const ch of line){
      const size=new TextEncoder().encode(ch).length;
      if(length+size>75){out+='\r\n ';length=1;}
      out+=ch;length+=size;
    }
    return out;
  };
  const dates=item.dueAt?['DTSTART:'+utc(new Date(item.dueAt*1000))]:
    ['DTSTART;VALUE=DATE:'+item.date.replaceAll('-',''),'DTEND;VALUE=DATE:'+shiftDay(item.date,1).replaceAll('-','')];
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Omnificology//Homer//EN','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@homer.omnificology.com','DTSTAMP:'+utc(stamp),...dates,
    'SUMMARY:'+clean(item.title),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
function downloadEvent(item){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([eventFile(item)],{type:'text/calendar;charset=utf-8'}));
  link.download='Homer-'+item.date+'.ics';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function weeklyCalendar({view,call,btn,row,label,p,input,select,open,homeDay,setScope}){
  function week(requested='',start='',filters={}){
    setScope(null);
    const box=view('Weekly calendar');
    const local=()=>draw(box,[],null,start||startOfWeek(dateToday()),filters);
    if(!globalThis.HomerDemo&&(!navigator.onLine||!uid||!firebase.auth().currentUser?.emailVerified)){
      if(uid)box.append(p('Only records available on this device are shown. Connect and verify your account for shared work.'));
      return local();
    }
    call('list',{},({homes})=>{
      if(!homes.length)return local();
      const h=homes.find(h=>requested?h.home===requested:sharedEditor?h.home===sharedEditor:h.personal)||(!requested&&!state.home&&homes.length===1?homes[0]:null);
      const choices=homes.map(h=>[h.home,h.title]);
      if(!homes.some(h=>sharedEditor?h.home===sharedEditor:h.personal))choices.unshift(['personal','Personal records']);
      if(choices.length>1){
        const choice=select(box,'Home',choices,h?.home||'personal');
        choice.onchange=()=>week(choice.value,start);
      }
      if(!h)return local();
      const load=from=>call('week',{home:h.home,start:from},data=>{
        const monday=start||startOfWeek(homeDay(data.zone));
        if(monday!==from)return load(monday);
        setScope({home:h.home,role:data.role});
        draw(box,homes,{...data,home:h.home},monday,filters);
      });
      load(start||startOfWeek(dateToday()));
    });
  }
  function draw(box,homes,b,start,filters){
    const home=b?.home||'personal',today=homeDay(b?.zone),end=shiftDay(start,6);
    const local=!b||(sharedEditor?home===sharedEditor:homes.some(h=>h.home===home&&h.personal));
    const rooms={...(local?Object.fromEntries((state.home?.rooms||[]).map(r=>[r.id,r.name])):{}),...b?.rooms};
    const entries=local?personalAgenda(state,dateToday()).map(i=>({...i,assigned:i.assigned||uid||'local'})):[];
    for(const i of b?.items||[]){
      entries.push({...i,date:i.due,kind:i.asTask?'Task':i.kind,place:i.location,
        show:()=>open(home,i.project?'projects':'work','','',i.project||i.id)});
    }
    const jump=offset=>week(home,shiftDay(start,offset),filters);
    box.append(label(displayDate(start)+' – '+displayDate(end)),
      row(btn('Previous',()=>jump(-7)),btn('Today',()=>week(home,'',filters)),btn('Next',()=>jump(7))));
    if(b?.zone)box.append(p('Home time · '+b.zone));
    if(b&&b.role!=='member')box.append(btn('Add appointment',()=>appointment(b,start,filters),true));
    const tools=make('details');tools.append(make('summary','Filter by person, room or type'));
    const person=select(tools,'Person',[['*','Everyone'],['','Unassigned'],...Object.entries(b?.people||{[uid||'local']:'Me'})],filters.person??'*');
    const room=select(tools,'Room',[['*','All rooms'],['','Whole home'],...Object.entries(rooms)],filters.room??'*');
    const type=select(tools,'Type',[['*','All types'],...['Chore','Repair','Improvement','Task','Safety','Maintenance','Milestone','Appointment'].map(t=>[t,t])],filters.kind??'*');
    const feed=make('div',null,'domain-fields');feed.setAttribute('aria-live','polite');
    box.append(tools,feed);
    function refresh(){
      Object.assign(filters,{person:person.value,room:room.value,kind:type.value});
      const matches=entries.filter(i=>i.date>=start&&i.date<=end&&
        (filters.person==='*'||i.assigned===filters.person)&&(filters.room==='*'||(i.room||'')===filters.room)&&
        (filters.kind==='*'||filters.kind===i.kind)).sort((a,d)=>a.date.localeCompare(d.date)||(a.clock||'').localeCompare(d.clock||''));
      feed.replaceChildren();
      if(!matches.length)feed.append(p('Nothing scheduled for this week and these filters.'));
      for(let n=0;n<7;n++){
        const day=shiftDay(start,n),group=matches.filter(i=>i.date===day);
        if(!group.length)continue;
        const weekday=new Date(day+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'long',timeZone:'UTC'});
        feed.append(label((day===today?'Today':weekday)+' · '+displayDate(day)));
        const list=recordList('Event','Time');feed.append(list);
        for(const i of group){
          const detail=[i.clock,i.kind,i.place,b?.people[i.assigned],i.status==='Waiting'?'Waiting':''].filter(Boolean).join(' · ');
          const button=btn('',()=>{
            const info=view(i.title);
            info.append(btn('Back to week',()=>week(home,start,filters)),label(displayDate(day)),p(detail),
              btn(i.project?'Open project':'Open item',i.show,true),
              p('The calendar file contains this event only. Changes in Homer won’t update the copy.'),
              btn('Download calendar file',()=>downloadEvent(i)));
          });
          button.className='hh-item';
          list.append(recordRow(button,i.title,[i.kind,i.place,b?.people[i.assigned],i.status==='Waiting'?'Waiting':''].filter(Boolean).join(' · '),i.clock||'All day'));
        }
      }
    }
    person.onchange=room.onchange=type.onchange=refresh;
    tools.open=Object.values(filters).some(v=>v!=='*');
    refresh();
  }
  function appointment(b,start,filters){
    const box=view('New appointment'),id=crypto.randomUUID();
    const title=input(box,'Appointment');
    const room=select(box,'Room',[['','Whole home'],...Object.entries(b.rooms)]);
    const assigned=select(box,'Assign to',[['','Unassigned'],...Object.entries(b.people).filter(([id])=>!globalThis.HomerDemo||!HomerDemo.people[id].child)],uid);
    const zone=input(box,'Home time zone','text',b.zone||Intl.DateTimeFormat().resolvedOptions().timeZone,64);
    zone.readOnly=!!b.zone;
    if(!b.zone)box.append(p('Saving sets this time zone for the household.'));
    const today=homeDay(b.zone);
    const due=input(box,'Date','date',start===startOfWeek(today)?today:start);
    const clock=input(box,'Time','time','09:00');
    box.append(row(btn('Save appointment',()=>{
      for(const el of [title,due,clock])if(!el.value.trim()){el.focus();return;}
      call('create',{home:b.home,id,kind:'Appointment',title:title.value,room:room.value,assigned:assigned.value,
        due:due.value,clock:clock.value,zone:zone.value},()=>week(b.home,startOfWeek(due.value)));
    },true),btn('Cancel',()=>week(b.home,start,filters))));
  }
  return week;
}
