// Run after rendering the guide but before checking page breaks and printing.
const {glossary}=require('../public/skill-terms.js');
function lessonText(l){
  return [
    ...l.chapters.flatMap(c=>[c.title,...c.parts.flat()]),
    ...l.shop.flat(),...(l.finishes||[]).flat(),
    ...[...l.checks,...l.quiz].flatMap(([,question,options,,why])=>[question,...options,why])
  ];
}
async function appendGlossary(page,id,lesson){
  await page.emulateMedia({media:'print'});
  const copy=await page.evaluate(()=>{
    const texts=[];
    for(const section of document.querySelectorAll('section')){
      const walker=document.createTreeWalker(section,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()){
        const n=walker.currentNode;
        if(!n.parentElement.closest('header,footer,a'))texts.push(n.data);
      }
    }
    return texts;
  });
  // Keep distant synonyms under their own letter. Group neighboring forms
  // under one definition while retaining each spelling for text searches.
  const entries=[];
  for(const [word,meaning] of glossary(id,[...lessonText(lesson),...copy])){
    const previous=entries.at(-1);
    if(previous&&previous[1]===meaning&&previous[0][0].startsWith(word[0]))previous[0].push(word);
    else entries.push([[word],meaning]);
  }
  if(!entries.length)throw Error('No glossary for '+id);
  await page.addStyleTag({content:`
    .glossary{width:8.5in;box-sizing:border-box}
    .glossary h1{display:flex;justify-content:space-between;align-items:baseline;font:700 25pt/1.2 Arial;letter-spacing:-.6pt;margin:20px 0 12px}
    .glossary h1 span{font:700 11pt Arial;letter-spacing:1px;color:#246052}
    .glossary dl{margin:0;border-bottom:1px solid #b6c8bf}
    .glossary dl div{display:grid;grid-template-columns:29% 1fr;column-gap:18px;border-top:1px solid #b6c8bf;padding:10px 0;break-inside:avoid;font:11.75pt/1.38 Arial;color:#203832}
    .glossary dt{font-weight:700;color:#155745}
    .glossary dt span{display:block;font-size:10.75pt;font-weight:400}
    .glossary dd{margin:0}
  `});
  const counts=await page.evaluate(({entries,id})=>{
    const original=[...document.querySelectorAll('section')],model=original[0];
    const create=tag=>document.createElement(tag);
    function newPage(){
      const sheet=model.cloneNode(false),title=create('h1'),list=create('dl');
      sheet.classList.add('glossary');title.textContent='Glossary';
      sheet.append(model.querySelector('header').cloneNode(true),title,list,model.querySelector('footer').cloneNode(true));
      document.body.append(sheet);
      return list;
    }
    const list=newPage();
    const rows=entries.map(([[term,...aliases],meaning])=>{
      const row=create('div'),dt=create('dt'),dd=create('dd');
      dt.textContent=term[0].toUpperCase()+term.slice(1);
      for(const alias of aliases){
        const other=create('span');other.textContent=alias[0].toUpperCase()+alias.slice(1);dt.append(other);
      }
      dd.textContent=meaning;
      row.append(dt,dd);list.append(row);return row;
    });
    const heights=rows.map(r=>r.getBoundingClientRect().height);
    const capacity=list.nextElementSibling.getBoundingClientRect().top-list.getBoundingClientRect().top-18;
    // Choose contiguous alphabetical groups that balance the final page, keeping
    // each term with its definition. Minimize pages first, then unused space.
    const cost=Array(rows.length+1).fill(Infinity),end=[];
    cost[rows.length]=0;
    for(let i=rows.length-1;i>=0;i--){
      let used=0;
      for(let j=i;j<rows.length;j++){
        used+=heights[j];
        if(used>capacity)break;
        const score=cost[j+1]+1e8+(capacity-used)**2;
        if(score<cost[i]){cost[i]=score;end[i]=j+1}
      }
    }
    if(!Number.isFinite(cost[0]))throw Error('Glossary entry is too tall');
    const counts=[];
    for(let i=0;i<rows.length;i=end[i]){
      const dl=i===0?list:newPage(),range=create('span');
      dl.replaceChildren(...rows.slice(i,end[i]));
      const first=dl.firstChild.firstChild.textContent[0],last=dl.lastChild.firstChild.textContent[0];
      range.textContent=first===last?first:first+' – '+last;
      dl.previousElementSibling.append(range);
      const free=capacity-heights.slice(i,end[i]).reduce((sum,n)=>sum+n,0);
      const pad=10+Math.min(8,Math.max(0,Math.floor((free-16)/(2*dl.childElementCount))));
      for(const row of dl.children)row.style.paddingBlock=pad+'px';
      counts.push(dl.childElementCount);
    }
    const sections=[...document.querySelectorAll('section')];
    sections.forEach((s,i)=>{
      const num=(i+1)+' / '+sections.length;
      if(id==='repaint')s.querySelector('footer span:last-child').textContent=num;
      else if(s.querySelector('footer b'))s.querySelector('footer b').textContent='Guide　 '+num;
      else s.querySelector('header').lastChild.textContent='v1　 ·　 '+num;
    });
    for(const s of sections){
      const footer=s.querySelector('footer');
      if(footer.getBoundingClientRect().top-footer.previousElementSibling.getBoundingClientRect().bottom<8)throw Error('Guide overflow in '+id);
    }
    return counts;
  },{entries,id});
  console.log(id,entries.length,'terms',counts);
}
module.exports={appendGlossary,lessonText};
