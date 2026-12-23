'use strict';
function repairDiagram(id){
 const shapes=[],gold='#ffc259',teal='#8acdbf',paper='#fffdf7',ink='#173e38';
 const rect=(x,y,w,h,fill=paper,r=4)=>shapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`);
 const path=(d,fill='none')=>shapes.push(`<path d="${d}" fill="${fill}"/>`);
 const circle=(x,y,r,fill=gold)=>shapes.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`);
 const mark=(x,y,n)=>shapes.push(`<circle cx="${x}" cy="${y}" r="12" fill="${ink}"/><text x="${x}" y="${y+5}" text-anchor="middle" stroke="none" fill="white" font-size="15" font-family="Arial" font-weight="bold">${n}</text>`);
 const captions={
  patch:['Sound drywall','Mesh over the hole','Feathered outer coat'],
  studs:['Left edge','Right edge','Candidate center'],
  door:['Top hinge','Gap widens here','Low latch contact'],
  knob:['Face bore center','Backset to edge','Beveled latch'],
  caulk:['Wall tile','Continuous bead','Tub rim'],
  drain:['Overflow opening','Water over cup lip','Flat cup seal'],
  faucet:['Retaining clip','Cartridge stem','Valve body'],
  toilet:['Fill valve and float','Overflow tube','Flapper and chain']
 }[id];
 switch(id){
 case 'patch':
  rect(34,13,272,134,teal);rect(85,26,170,108,paper,32);rect(128,42,84,76,gold);
  path('M149 75l12 -16 24 5 12 25 -20 13 -27 -5Z',paper);
  for(let i=1;i<8;i++)path('M'+(128+10*i)+' 43v74');
  for(let i=1;i<8;i++)path('M129 '+(42+i*9)+'h82');
  mark(55,78,1);mark(168,79,2);mark(233,55,3);break;
 case 'studs':
  rect(32,15,276,130);rect(133,15,74,130,gold);
  path('M170 16v129M65 80h67l-12 -9m12 9l-12 9M275 80h-67l12 -9m-12 9l12 9');
  mark(133,52,1);mark(207,52,2);mark(170,110,3);break;
 case 'door':
  rect(82,8,172,144,teal);path('M95 17L244 31V146L95 133Z',paper);
  rect(88,32,15,21,gold);rect(88,104,15,21,gold);circle(219,92,9);
  rect(245,73,10,22,gold);path('M231 92h40M159 15l55 5');
  mark(67,42,1);mark(224,22,2);mark(271,92,3);break;
 case 'knob':
  rect(51,15,193,130,teal);rect(147,65,119,32);
  path('M266 67l17 13v15h-17Z',gold);circle(147,81,38,paper);circle(147,81,5,ink);
  path('M147 81V29M244 65V29M147 33H244M158 27l-11 6 11 6M233 27l11 6 -11 6');
  mark(126,81,1);mark(195,33,2);mark(289,64,3);break;
 case 'caulk':
  rect(78,10,40,99,teal);rect(78,112,222,30);
  path('M118 66Q122 109 165 112H118Z',gold);
  path('M178 65l-44 32');mark(98,37,1);mark(183,60,2);mark(259,126,3);break;
 case 'drain':
  path('M19 36h27q6 93 93 93h62q87 0 93 -93h27M153 129v25m34 -25v25');
  path('M64 90h212Q255 128 201 128H139Q85 128 64 90Z',teal);
  rect(163,8,14,90,gold);path('M111 124Q118 80 170 80Q222 80 229 124Z',gold);rect(105,120,130,8);
  rect(52,50,22,7,ink);mark(88,51,1);mark(244,103,2);mark(162,128,3);break;
 case 'faucet':
  rect(136,9,18,50,gold);rect(116,46,58,38,teal);rect(112,66,66,7);rect(95,97,100,48,teal);rect(106,93,78,10);
  path('M223 92V57Q223 43 237 43H252Q266 43 266 57V92H257V60Q257 52 248 52H241Q232 52 232 60V92Z',gold);
  path('M114 114h62M145 84v8M197 108l24 -13');mark(285,60,1);mark(116,26,2);mark(79,118,3);break;
 case 'toilet':
  rect(41,11,258,133);rect(45,63,250,77,teal);rect(85,36,14,105);rect(70,47,44,43,gold);
  rect(225,38,18,102);path('M45 26H174V113M169 45h10m-10 12h10m-10 12h10m-10 12h10m-10 12h10');
  rect(144,132,60,13);path('M138 132Q170 99 209 132L226 120V132Z',gold);
  mark(125,57,1);mark(256,38,2);mark(177,110,3);break;
 }
 return `<figure class="repair-diagram"><svg viewBox="0 0 340 160" role="img" aria-label="${captions.join(', ')}" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${shapes.join('')}</g></svg><figcaption>${captions.map((c,i)=>'<span><b>'+(i+1)+'</b> '+c+'</span>').join('')}</figcaption></figure>`;
}
if(typeof module!=='undefined')module.exports=repairDiagram;
