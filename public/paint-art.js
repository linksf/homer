'use strict';
function paintArt(key) {
  const dark='#253b34',green='#799b86',cream='#fffcf0',gold='#ffbc3e';
  const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const line=(d,w=3,c=dark)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const label=(x,y,t)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${dark}" font-family="Arial,sans-serif" font-size="13" font-weight="bold">${t}</text>`;
  const roller=line('M205 47h46v18l-48 13v24',5)+rect(193,89,20,64,gold,7)+rect(156,31,87,32,dark,9)+rect(161,31,79,32,cream,6)+rect(164,35,73,8,'#e1ddca',4);
  const brush='<g transform="rotate(24 132 58)"><path fill="#be905f" d="M106 20l52-12v58h-52z"/><path fill="#527c64" d="M106 20l52-12v14l-52 13z"/>'+line('M115 38v24m11-30v31m14-34v33m9-33v33',2,'#9d7045')+rect(106,57,52,21,dark,3)+'<path fill="#ffbc3e" d="M106 78h52q0 11-16 16v53h-20V94q-16-5-16-16"/></g>';
  const room=rect(0,0,360,124,green)+rect(0,115,360,9,cream)+rect(0,124,360,16,'#b28c67')+rect(34,18,85,76,cream)+rect(40,24,73,64,'#cee4e6')+line('M76 20v70M38 55h78',5,cream)+rect(30,92,94,6,cream)+rect(255,18,68,106,cream)+rect(261,24,56,100,'#d8b88f')+rect(266,79,6,6,dark,3);
  const art={
    room:['Window, painted walls and a separate unpainted door',room+line('M52 41H9m9-8-9 8 9 8M87 69h51l-8-8m8 8-8 8',3,cream)],
    measure:['Measure the wall width and height, then subtract openings',room+rect(133,48,108,29,cream,8)+label(187,67,'Width × height')+line('M15 8h330m-330-4v8m330-8v8M340 19v94m-4-94h8m-8 94h8',2,cream)],
    swatch:['Reflection increases from flat to semi-gloss',Array.from(['Flat','Eggshell','Satin','Semi-gloss'],(t,i)=>rect(14+86*i,13,74,88,'#527c64',7)+`<path d="M${18+86*i} 72l66-48v21l-66 48z" fill="white" opacity="${.035+i*i*.07}"/>`+label(51+86*i,122,t)).join('')],
    tools:['An angled brush beside a roller cover and frame','<g transform="translate(-45 0)">'+brush+'</g><g transform="translate(54 0)">'+roller+'</g>'+line('M37 24h21l17 4M294 30l20-14h13',2)],
    brush:['Start below the boundary and guide the angled tip along the line',rect(0,0,360,140,green)+rect(0,0,360,13,cream)+line('M0 14H360',2,dark)+'<g transform="translate(0 -6)">'+brush+'</g>'+line('M186 31h102l-10-7m10 7-10 7',3,cream)+label(237,64,'Follow the edge')],
    roller:['Overlap wet vertical strips and finish in one direction',rect(0,0,170,140,green)+rect(152,0,87,140,'#91ad99')+line('M37 22v95l-6-9m6 9 6-9M95 22v95l-6-9m6 9 6-9',3,cream)+'<g class="rolling">'+roller+'</g>'+label(298,37,'Overlap')+line('M310 56h-56l7-5m-7 5 7 5',2)],
    tin:['Label leftover paint with the room, color and date',rect(62,26,119,100,green,10)+rect(57,20,129,12,dark,5)+rect(62,51,119,51,cream)+label(121,72,'Living room')+label(121,89,'Sage · Satin')+rect(203,16,102,108,cream,6)+rect(214,27,80,25,'#527c64',2)+label(252,72,'Formula')+line('M218 84h73m-73 14h73m-73 13h41',2)]
  };
  const [title,body]=art[key];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="paint-art" viewBox="0 0 360 140" role="img" aria-label="${title}" style="width:100%;height:auto;stroke:none;fill:none;display:block">${rect(0,0,360,140,'#e7e7d9')}${body}</svg>`;
}
if(typeof module!=='undefined')module.exports=paintArt;
