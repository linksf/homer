'use strict';
// Allow-list only low-risk structured fields. Everything else requires an explicit choice.
function handoffFields(record,index){
  const defaults={paint:[1,2,3,4,6],equipment:[0,1,2],finishes:[0,1,2,3,4],parts:[0,1,2,3]};
  const result=[];
  for(const [key,[heading,,labels]] of Object.entries(sections)){
    let count=0;
    for(const [n] of (record.rows[key]||[]).entries()){
      if(assignedRoom(record,key,n)!==index)continue;
      count++;
      const fields=[];
      entryValues(record,key,n).forEach((text,i)=>{
        if(!text?.trim()||key==='paint'&&i===0)return;
        const safe=defaults[key]?.includes(i)&&!/@|https?:|www\.|\d[\s.()-]*\d[\s.()-]*\d[\s.()-]*\d[\s.()-]*\d[\s.()-]*\d[\s.()-]*\d/i.test(text);
        const review=/notes|details|work performed|follow-up|contact|invoice|cost|serial|reference|phone|link/i.test(labels[i])||/[@$€£]|https?:|www\.|\n/i.test(text);
        fields.push({name:labels[i],value:displayField(labels[i],text),review,selected:!!safe&&!review});
      });
      if(fields.length)result.push({title:heading+' · '+count,fields});
    }
  }
  return result;
}
function handoffPages(room,groups){
  // The same raster pages are previewed and embedded, including non-Latin text.
  let ctx,canvas,y;
  const pages=[];
  function page(){
    if(pages.length===20)throw Error('Select fewer fields to keep the handoff within 20 pages.');
    canvas=make('canvas');canvas.width=1224;canvas.height=1584;
    ctx=canvas.getContext('2d');ctx.scale(2,2);
    ctx.fillStyle='#fffefa';ctx.fillRect(0,0,612,792);
    ctx.fillStyle='#242522';ctx.fillRect(0,0,612,55);
    ctx.fillStyle='#ffbc3e';ctx.font='bold 16px system-ui';ctx.fillText('Homer',42,34);
    ctx.fillStyle='#ffffff';ctx.font='12px system-ui';ctx.fillText('ROOM HANDOFF',124,33);
    ctx.fillText(displayDate(dateToday()),490,33);
    ctx.fillStyle='#65665e';ctx.font='11px system-ui';ctx.fillText('Home management by Omnificology',42,764);
    ctx.fillText('Page '+(pages.length+1),515,764);
    pages.push(canvas);y=94;
    ctx.fillStyle='#242522';ctx.font='bold 23px system-ui';ctx.fillText(room,42,y,525);y+=26;
  }
  page();
  for(const group of groups){
    function heading(){
      if(y>644)page();
      ctx.fillStyle='#fff0cf';ctx.fillRect(42,y,528,28);
      ctx.fillStyle='#242522';ctx.font='bold 13px system-ui';ctx.fillText(group.title,51,y+19,500);
      y+=49;
    }
    heading();
    for(const field of group.fields){
      if(y>690){page();heading();}
      ctx.font='bold 11px system-ui';ctx.fillStyle='#65665e';ctx.fillText(field.name,51,y);y+=17;
      ctx.font='13px system-ui';ctx.fillStyle='#242522';
      const write=line=>{
        if(y>727){page();heading();ctx.font='13px system-ui';}
        ctx.fillText(line,51,y);y+=18;
      };
      let line='';
      for(const ch of field.value){
        if(ch==='\n'){write(line);line='';continue;}
        if(ctx.measureText(line+ch).width>506){write(line);line='';}
        line+=ch;
      }
      write(line);y+=12;
    }
  }
  return pages;
}
function handoffPDF(pages,prefix='Homer-room',renderPage=null){
  const parts=[],offsets=[0];let length=0;
  function write(value){
    const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
    parts.push(bytes);length+=bytes.length;
  }
  function obj(id,value,stream){
    offsets[id]=length;write(id+' 0 obj\n<< '+value+(stream?' /Length '+stream.length:'')+' >>\n');
    if(stream){write('stream\n');write(stream);write('\nendstream\n');}
    write('endobj\n');
  }
  write('%PDF-1.4\n');
  obj(1,'/Type /Catalog /Pages 2 0 R');
  obj(2,'/Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+']');
  pages.forEach((page,i)=>{
    // Render long plans one sheet at a time on memory-limited phones.
    const canvas=renderPage?renderPage(page,i):page;
    const id=3+i*3;
    obj(id,'/Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Img '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R');
    const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.94).split(',')[1]),c=>c.charCodeAt(0));
    obj(id+1,'/Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode',bytes);
    obj(id+2,'','q 612 0 0 792 0 0 cm /Img Do Q');
  });
  const start=length;
  write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1))write(String(offset).padStart(10,'0')+' 00000 n \n');
  write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new File(parts,[prefix,dateToday()].join('-')+'.pdf',{type:'application/pdf'});
}
function roomHandoff(index){
  if(sharedEditor&&!sharedOwner)return;
  const record=state,room=record.home.rooms[index],groups=handoffFields(record,index);
  function choose(){
    const box=make('div',null,'domain-sheet household');
    box.append(make('h3',room.name),make('p','Select the fields to include. Check all text for private details. Unchecked fields and attachments stay out of the PDF.'));
    for(const group of groups){
      const card=make('div',null,'hh-card');card.append(make('strong',group.title));
      for(const f of group.fields){
        const label=make('label',null,'choice');
        const toggle=make('input');toggle.type='checkbox';toggle.checked=f.selected;
        toggle.onchange=()=>f.selected=toggle.checked;
        const text=make('div');text.append(make('strong',f.name),make('p',f.value));
        if(f.review)text.append(make('small','Review for private information before sharing.','hh-urgent'));
        label.append(toggle,text);card.append(label);
      }
      box.append(card);
    }
    const msg=make('p');msg.setAttribute('role','alert');box.append(msg);
    if(!groups.length)box.append(make('p','Add a room record before creating a handoff.'));
    else box.append(homeButton('Preview PDF',()=>{
      if(record!==state){msg.textContent='The home changed. Reopen the room to review it.';return;}
      const chosen=groups.map(g=>({...g,fields:g.fields.filter(f=>f.selected)})).filter(g=>g.fields.length);
      if(!chosen.length){msg.textContent='Choose at least one field.';return;}
      try{
        const pages=handoffPages(room.name,chosen),file=handoffPDF(pages);
        const preview=make('div',null,'domain-sheet household');
        preview.append(homeButton('Edit selection',choose));
        for(const page of pages){page.style.width='100%';page.setAttribute('aria-hidden','true');preview.append(page);}
        const text=make('details');text.append(make('summary','Review included text'));
        for(const g of chosen)text.append(make('h3',g.title),...g.fields.map(f=>make('p',f.name+' · '+f.value)));
        preview.append(text,homeButton('Download PDF',()=>{
          const a=make('a');a.download=file.name;a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        },true));
        if(navigator.canShare?.({files:[file]}))preview.append(homeButton('Share PDF',async()=>{
          try{await navigator.share({files:[file]});}catch(e){if(e.name!=='AbortError')preview.append(make('p','Sharing failed. Download the PDF instead.'));}
        }));
        domainSheet('Preview handoff',preview);
      }catch(e){msg.textContent=e.message;}
    },true));
    domainSheet('Room handoff',box);
  }
  choose();
}
