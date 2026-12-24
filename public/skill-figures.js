'use strict';
// Original paired diagrams. Coordinates are local to each 160 × 76 panel.
// The shared outline is dark. The colored path identifies the feature to inspect.
const skillFigures=(()=>{
 const art={};
 const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
 const box=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h-${w}z`;
 const dot=(x,y)=>circle(x,y,2);
 function draw(id,chapter,description,base,left,a,right,b,warning=true){
   art[id]={chapter,description,panels:[[left,base,a,false],[right,base,b,warning]]};
 }
 draw('repaint',3,'A short nap suits smooth surfaces. Longer fibers reach into texture.',
 'M30 21h92v17H30zM122 29h9v20h-17',
 'Smooth wall','M25 56h110M35 39v6m10 -6v6m10 -6v6m10 -6v6m10 -6v6m10 -6v6m10 -6v6m10 -6v6',
 'Textured wall','M25 56l12 6 12 -6 12 6 12 -6 12 6 12 -6 12 6 12 -6 12 6 M35 39v15m10 -15v14m10 -14v15m10 -15v15m10 -15v14m10 -14v15m10 -15v14m10 -14v16',false);
 draw('hood',2,'The latch must engage and both panel edges must sit level before power returns.',
 'M18 24h124v12H18zM26 36v10h8m100 -10v10h-5',
 'Both edges seated','M35 40h92v7H35zM114 40v-4h10v4',
 'Loose edge • stop','M35 40l92 18v7L35 47zM114 55v-5h10v7');
 draw('air',1,'A correctly sized air filter lies flat against the frame. A buckled filter leaves a bypass gap.',
 box(30,12,100,54),'Flat fit',box(35,17,90,44)+'M46 21v36m14 -36v36m14 -36v36m14 -36v36m14 -36v36m14 -36v36',
 'Buckled filter','M35 17Q80 44 125 17V61Q80 38 35 61z');
 draw('water',2,'Check under the cartridge connection when water is restored. Stop for a leak.',
 'M38 9h84v12H38zM58 21v32q0 7 7 7h30q7 0 7 -7V21',
 'Dry connection','M53 26h54M116 46l6 6 11 -15',
 'Leak • stop','M53 26h54M116 31q-14 19 0 19q14 0 0 -19zM112 63h18');
 draw('dishwasher',2,'Example alignment marks on a twist lock. Follow the lock symbols on the actual model.',
 circle(80,39,30)+circle(80,39,21)+'M74 65l6 -6 6 6z',
 'Marks aligned','M80 42v12m-5 -5 5 5 5 -5',
 'Check the lock','M80 42l13 -9m-8 -1 8 1 -1 8');
 draw('patch',2,'In cross section, taper joint compound gradually past the patch to avoid hard edges.',
 'M13 56h55v11m24 0V56h55M56 50h48v6H56z',
 'Feathered edges','M17 55Q80 32 143 55','Raised ridge','M48 55V38h64v17');
 draw('studs',2,'A scanner midpoint is only a candidate. An obstruction or service warning means stop.',
 box(60,9,40,58)+'M60 18l-10 7m50 -7 10 7',
 'Candidate center','M80 15v10m0 7v10m0 7v10M30 37h23l-7 -6m7 6 -7 6M130 37h-23l7 -6m-7 6 7 6',
 'Pipe • do not drill','M23 31h114M23 43h114'+circle(80,37,23)+'M64 21l32 32');
 draw('door',2,'Support the free edge with a wedge before tightening loose hinge screws. Keep hands clear.',
 'M36 66V9h88v57M23 67h114M31 18h10v10H31zM31 46h10v10H31z',
 'Hinge side at left',box(43,14,74,43)+dot(108,37),'Wedge at free edge',box(43,14,74,43)+'M90 66l34 -9v9z',false);
 draw('knob',1,'Backset runs from the edge of the door to the center of the face bore, not the rim.',
 'M33 8v60m-7 -60v60'+circle(102,37,26)+dot(102,37),
 'Measure to center','M34 37h68m-61 -6 -7 6 7 6m54 -12 7 6 -7 6',
 'Do not stop at rim','M34 37h42m-35 -6 -7 6 7 6m28 -12 7 6 -7 6');
 draw('caulk',2,'In cross section, sealant must touch the wall and tub. A gap leaves a path for water.',
 'M52 8v50h84M42 8v60h94',
 'Both sides bonded','M54 21Q58 52 90 56H54z','Gap at wall','M67 32Q74 53 94 56H67z');
 draw('drain',3,'A flat sink plunger seals all the way around the drain. Do not plunge if chemicals may be present.',
 'M18 29q0 31 31 31h21v9m20 0v-9h21q31 0 31 -31',
 'Sealed cup','M49 58q0 -38 31 -38q31 0 31 38zM80 20V7',
 'Air leaks at rim','M49 58q-4 -37 22 -38q30 -6 38 26zM71 20l-5 -14M117 54h13');
 draw('faucet',3,'A retaining clip must seat fully in its groove before restoring pressure. Check your valve diagram.',
 'M37 64V31h86v33M70 30V10h20v20M49 43h62M49 51h62',
 'Clip seated','M56 59V39h48v20','Clip lifted • stop','M56 50V20h48v30');
 draw('toilet',3,'A little slack allows the flapper to sit flat. A tight chain can hold the seal open.',
 'M40 12h75M30 58h36v10m28 0V58h36M56 52h-8v6',
 'Slight slack','M56 52h47v5H56zM92 13q-16 21 0 38',
 'Chain holds it up','M56 52l47 -20 2 5 -47 20zM92 13v23');
 draw('alarms',1,'Test each device individually, including linked units. Use the test button, never smoke or flame.',
 circle(80,37,29)+'M66 21h28m-28 6h28'+circle(80,46,7),
 'Press test button','M132 46h-39l7 -6m-7 6 7 6',
 'Never use flame','M119 54q-9 -10 5 -26q1 9 9 14q5 13 -14 12z'+circle(124,42,22)+'M109 26l30 32');
 draw('shutoffs',1,'A main feeds several branches. A fixture stop serves a single outlet. Confirm the actual pipe route.',
 'M22 58h112M58 58V21m49 37V21M46 19h24m25 0h24',
 'Main before split',box(31,52,15,12)+'M39 52V39h10',
 'One fixture branch',box(100,30,14,14)+'M114 37h11v-8',false);
 draw('dryer',1,'Look for flattening in a visible exhaust duct. Do not move the dryer to check.',
 'M14 10h26v58H14zM125 10v58',
 'Open duct','M41 28h83M41 49h83M58 28v21m20 -21v21m20 -21v21',
 'Crushed • service','M41 28h15l24 14 21 -14h23M41 49h83');
 draw('hoses',1,'Inspect without squeezing. A swollen or damaged hose needs replacement before use.',
 box(17,25,14,28)+box(129,25,14,28),
 'Even diameter','M31 31h98M31 47h98',
 'Bulge • stop use','M31 31h31q16 -23 36 0h31M31 47h31q16 23 36 0h31');
 draw('weatherstrip',2,'A seal should compress enough to close the gap while allowing the latch to engage freely.',
 'M30 8h15v42h26v15H30zM71 50v15',
 'Light compression',box(50,12,78,21)+box(50,35,19,13),
 'Seal too thick',box(50,8,78,16)+circle(60,37,11)+'M118 28v18m-6 -6 6 6 6 -6');
 draw('aerator',1,'Keep the order of the gasket and screen. The design varies by faucet model.',
 'M53 8v14h54V8M53 53v14h54V53',
 'Sealing ring','M54 35a26 7 0 1 0 52 0a26 7 0 1 0 -52 0M63 35h34',
 'Screen insert',box(56,29,48,16)+'M64 29v16m8 -16v16m8 -16v16m8 -16v16m8 -16v16M56 37h48',false);
 draw('showerhead',1,'Keep the coupling square to the pipe. Back off at resistance instead of forcing the threads.',
 'M18 27h61v22H18M58 28v20m8 -20v20m8 -20v20',
 'Start straight',box(54,21,58,34)+'M112 27l25 -12v46l-25 -12z',
 'Angled • back off','M54 21l55 14 -9 32 -55 -14z');
 draw('sinkleak',2,'Track the first new drop. Moisture may travel down a pipe before it falls.',
 'M51 10v39q0 24 23 17q13 -4 13 -17V32h33M44 22h14M44 29h14',
 'First wet joint',circle(51,25,15)+'M115 18H75l6 -6m-6 6 6 6',
 'Water travels','M60 27v24l-5 -6m5 6 5 -6 M103 41q-13 20 0 20q13 0 0 -20z',false);
 draw('seat',1,'Check mounting hole spacing and bowl length before selecting a seat.',
 'M43 11h74c32 76 -106 76 -74 0z'+dot(57,19)+dot(103,19),
 'Center to center','M57 19h46M57 14v11m46 -11v11',
 'Bolt line to rim','M57 19h46M80 19v49m-6 -6 6 6 6 -6',false);
 draw('hinges',2,'Compare both ends of the gap. A tapered gap indicates tilt.',
 box(18,9,54,58)+'M142 9v58',
 'Even gap','M86 9h56v58H86z','Tapered gap','M78 9h64v58H98z');
 draw('screen',2,'Release nearby spline and reduce tension if a frame edge pulls inward.',
 'M33 10h94M33 66h94',
 'Straight rails','M33 10v56m94 -56v56','Bowed inward','M33 10q23 28 0 56M127 10q-23 28 0 56');
 draw('washer',1,'Wipe accessible folds without disturbing the clamp. Stop for a torn seal.',
 circle(80,38,32)+circle(80,38,18),
 'Wipe lower fold','M60 52q20 21 40 0M66 49q14 14 28 0',
 'Tear • service','M80 56l-6 5 9 3 -6 6');
 draw('sprayarms',2,'Check that utensils do not extend into the spray arm path below the rack.',
 'M19 20v17h122V20M39 24v13m20 -13v13m20 -13v13m20 -13v13m20 -13v13'+box(21,54,118,7),
 'Clear rotation','M49 10l19 34M102 10l-8 31',
 'Utensil in path','M49 10l25 49'+circle(74,56,11));
 draw('fridgeseal',1,'The flexible door seal should touch the cabinet face along its entire length.',
 'M37 9v58M117 9v58M125 9v58',
 'Full contact','M38 17h77V59H38M48 17l20 21 -20 21M99 17L79 38l20 21',
 'Gap at the seal','M38 17h77q-45 21 0 42H38M108 38h31l-5 -5m5 5 -5 5');
 draw('purifier',1,'Follow the airflow arrows printed on the unit. Keep every filter stage in its specified position.',
 box(33,14,94,48)+'M52 14v48m56 -48v48M62 26h34l-7 -6m7 6 -7 6',
 'Arrows match','M62 49h34l-7 -6m7 6 -7 6',
 'Arrows opposed','M96 49H62l7 -6m-7 6 7 6');
 draw('bathfan',1,'Clean across the outside of the grille with power isolated. Never insert a tool through the openings.',
 box(32,10,96,56)+'M45 21h70M45 32h70M45 43h70M45 54h70',
 'Brush across face','M45 38h70l-8 -5m8 5 -8 5',
 'Keep slots clear','M67 7l16 37'+circle(80,38,24)+'M63 21l34 34');
 draw('descale',1,'Use a stable vessel large enough for the entire discharge specified by the manual.',
 'M61 7h38v8H61zM80 16v10',
 'Room to spare','M32 21l7 46h82l7 -46M37 47h86',
 'Overflow risk','M56 32l5 35h38l5 -35M56 35h48q14 0 14 19m0 6v4');
 draw('drafts',1,'Use an approved seal for the joint type. Preserve window movement and all drainage paths.',
 box(39,7,82,62)+box(49,15,62,46)+'M49 38h62',
 'Moving sash','M80 21v33m-6 -6 6 6 6 -6M74 27l6 -6 6 6',
 'Fixed frame seam','M33 8v61M17 38h16l-6 -5m6 5 -6 5',false);
 draw('gutters',2,'An outlet should carry runoff away from the building without pooling against the foundation.',
 'M28 7v60M14 67h132M42 9v36M54 9v31',
 'Drains away','M42 45l25 12h61M54 40l16 7h58M95 62h39l-5 -4',
 'Pooling at base','M42 45l17 10M54 40l14 8M31 60q9 -6 18 0t18 0t18 0');
 draw('spigot',1,'A flat washer rests level in the hose coupling. Replace a split washer after releasing pressure.',
 circle(80,38,31)+circle(80,38,26),
 'Intact ring',circle(80,38,20)+circle(80,38,13),
 'Split ring','M85 19a20 20 0 1 1 -10 0l3 6a13 13 0 1 0 5 0z');
 draw('sprinklers',1,'Compare the spray pattern to the lawn edge. Mark spray landing on the walkway.',
 'M13 59h135M104 10v58m7 -58v58M121 25h25m-25 22h25',
 'Inside lawn','M19 58a40 40 0 0 1 80 0M59 58l27 -27',
 'Walkway overspray','M21 58Q80 -34 139 58M80 58l38 -22');
 draw('trim',1,'Use zoom from a safe distance. Document lifting paint without touching or sampling it.',
 box(30,12,100,52)+'M43 12v52m74 -52v52',
 'Intact finish','M53 23h52M53 38h52M53 53h52',
 'Peeling • keep clear','M55 20l19 9 10 -7 22 17 -17 15 -26 -6zM74 29l12 13 20 -3');
 draw('rain',2,'Use the same landmark in both photos. Compare the extent of the stain after rain.',
 box(26,9,108,58)+box(39,20,36,35)+'M57 20v35M39 37h36',
 'First photo','M82 24q29 -10 25 10q-16 12 -25 -10z',
 'Larger • report','M82 24q38 -18 37 14q-8 32 -30 14z');
 function render(id,index){
   const row=art[id];
   if(!row||row.chapter!==index)return '';
   return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${row.description}" viewBox="0 0 332 103" style="display:block;width:100%;max-width:420px;margin:10px auto">
   ${row.panels.map(([label,base,path,warn],n)=>`<g transform="translate(${n*168+2} 0)">
   <rect width="160" height="102" rx="11" fill="${warn?'#fff0dd':'#e3f3ec'}"/>
   <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${base}" stroke="#203d39" stroke-width="2.2"/>
   <path d="${path}" stroke="${warn?'#a43b16':'#007060'}" stroke-width="3"/></g>
   <text x="80" y="91" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="13" fill="#183834">${label}</text></g>`).join('')}</svg>`;
 }
 return {art,render};
})();
if(typeof module!=='undefined')module.exports=skillFigures;
