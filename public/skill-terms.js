'use strict';

// Keys separated by | are equivalent word forms. Keep ambiguous terms scoped
// to their lessons so a plumbing definition never appears in a paint lesson.
const SkillTerms=(()=>{
  const words={};
  function define(skills,entries){
    for(const id of skills.split(' ')){
      words[id]??=new Map();
      for(const [forms,meaning] of Object.entries(entries)){
        for(const term of forms.split('|'))words[id].set(term,meaning);
      }
    }
  }
  const field=typeof module!=='undefined' ? require('./field-lessons.js') :
    (typeof fieldLessons==='undefined'?{}:fieldLessons);
  for(const [id,lesson] of Object.entries(field))define(id,lesson.terms);
  define('*',{
    'compatible|compatibility':'A part or product is compatible when it works with the exact model or material you have.',
    'residue':'A thin layer of material left behind after cleaning or removing something.',
    'adhesion':'How well one material sticks to another.',
    'adhesive':'The sticky material that holds two surfaces together.',
    'substrate':'The material underneath, such as wood, tile or drywall, that you attach or apply something to.',
    'ventilation|ventilate|ventilating':'Moving stale or polluted air outdoors and bringing fresh air in.',
    'perimeter':'The distance all the way around the outside of a shape.',
    'coverage':'How much area or length one container of product can cover.',
    'coating|coatings':'A layer of material, such as paint, applied to a surface.',
    'sound':'Firm and intact, with no loose, soft or crumbling spots.',
    'prep':'The cleaning, repairs and setup you do before starting the main job.',
    'drywall':'Wall panels made from a chalky mineral pressed between paper sheets.',
    'safety data sheet':'A document that lists a product’s hazards, protective equipment and first aid information.',
    'lead-safe professional':'Someone trained and certified to work with lead paint while controlling hazardous dust.',
    'lead|lead paint':'A harmful metal once added to some paints. Disturbing the paint can release dust containing it.',
    'porous':'Full of tiny openings that can soak up liquid.',
    'primer|prime|spot-prime':'A starting coat that helps paint stick and soak in evenly. Spot-priming means treating just the repaired areas.',
    'sheen':'How shiny a surface looks when light hits it.',
    'mesh':'A thin sheet woven or formed like a net, with many small openings.',
    'lint-free cloths':'Cloths that leave very few loose fibers behind when you wipe a surface.',
    'painter’s tape':'Removable tape used to keep paint or caulk off nearby surfaces.',
    'joint compound|compound':'A paste used to fill and smooth drywall seams, dents and patches.',
    'filler':'A paste that hardens in a small dent or hole to make the surface level.',
    'fastener|fasteners|fixing|fixings':'Hardware, such as a screw or bolt, that holds parts together.',
    'assembly':'Several parts fitted together to work as one unit.',
    'housing':'The outer case that holds and protects a part.',
    'service panels|service compartment':'A cover or enclosed area meant for a repair technician to access.',
    'isolate|isolation|isolated':'Disconnecting the equipment from its source of power or water so it cannot start or flow unexpectedly.',
    'shutoff|shut-off':'A control that stops the supply of water, gas or power.',
    'water supply':'The incoming water line that feeds a fixture.',
    'fitting|fittings':'A connector that joins plumbing parts.',
    'seal|seals':'A fitted part or tight contact between surfaces that keeps water or air from leaking through.',
    'fixture|fixtures':'A connected plumbing item, such as a sink, tub or toilet.',
    'refit|reseat|seat it':'Put the part back in its proper position so it sits securely.',
    'bore':'A round hole made to fit a part.',
    'corrosion|corroded':'Damage that builds up as metal reacts with moisture or chemicals, such as rust.',
    'cycle':'One complete run of a machine or repeating process.'
  });
  define('repaint',{
    'trim':'The strips of wood or other material that finish an edge, such as around a door.',
    'seal':'Close the paint can tightly to keep air out.',
    'stippled':'Covered in tiny raised dots left by the roller.',
    'touch-ups':'Small areas painted again to cover a mark or missed spot.',
    'extension pole':'A long handle that attaches to a roller for extra reach.',
    'electrical fittings':'Parts such as switches and outlets where electrical wiring connects.',
    'feather':'Gradually thin the edge of a brush stroke to blend it into the next area.',
    'cure':'Harden fully so the finish can withstand normal use.',
    'water-based':'Paint that uses water to carry its ingredients while you apply it.',
    'drying intervals':'The waiting times between applying paint and the next step.',
    'raking light|side light':'Light that skims across a surface from the side, making bumps and dents stand out.',
    'flat or matte|matte|flat':'A low-shine paint finish that reflects very little light.',
    'eggshell':'A paint finish with a faint glow, like the surface of an egg.',
    'satin':'A finish with a soft shine, usually glossier than eggshell.',
    'semi-gloss':'A noticeably shiny finish often used on trim and doors.',
    'baseboards|molding':'Decorative strips that finish an edge. Baseboards run along the bottom of a wall.',
    'washability':'How well a finish holds up to being cleaned.',
    'base':'The starting paint before color is mixed in.',
    'formula':'The recipe and amounts of color added to make a specific paint shade.',
    'net area':'The area left to paint after subtracting openings such as doors and windows.',
    'sq ft':'Square feet, a measure of area. One square foot is a square one foot on each side.',
    'coat|coats':'One complete layer of paint over a surface.',
    'sash brush|synthetic sash brush':'A narrow brush for edges and corners. A synthetic brush has manufactured fibers.',
    'bristles':'The individual hairs or fibers that hold and spread paint on a brush.',
    'nap':'The length of the fuzzy fibers on a paint roller cover.',
    'roller cover':'The removable sleeve that fits on a roller frame and carries the paint.',
    'recesses':'Low spots or grooves in a textured surface.',
    'stipple':'The pattern of small bumps a roller can leave in paint.',
    'mask':'Protect an area from paint by covering it with tape or another barrier.',
    'putty knife':'A flat, wide blade used to spread or smooth filler.',
    'working pot|paint pot':'A small container that holds the paint you are brushing on now.',
    'cut in|cutting in':'Brush a neat border along edges where a roller cannot easily reach.',
    'wet edge':'The still-wet strip of paint you blend the next pass into.',
    'tacky':'Partly dry but still sticky.',
    'lap marks':'Stripes where fresh paint overlaps an area that has already begun to dry.',
    'recoat interval|recoat':'The wait before you can safely apply another layer of paint.',
    'flash':'Show up as patches with a different shine from the rest of the wall.',
    'cure time|cures':'The time a finish needs to harden fully, even after it feels dry.',
    'drop cloths':'Protective covers spread over floors or furniture to catch drips.'
  });
  define('patch',{
    'seal':'Cover an opening or surface so water or air cannot pass through.',
    'asbestos':'A fiber once used in some building materials. Breathing loose fibers can cause serious illness.',
    'fire-rated assembly':'A complete wall or ceiling built and tested to slow the spread of fire for a set time.',
    'exposed services|services':'Building systems such as electrical cables, plumbing or gas lines.',
    'cavity':'The hollow space behind the surface of a wall.',
    'self-adhesive':'Already coated with a sticky layer, usually protected by a peel-off sheet.',
    'taping knife':'A wide, flexible blade for spreading and smoothing drywall compound.',
    'feather|taper|tapers':'Make the layer thinner toward its edge until it blends into the wall.',
    'side light':'Light aimed along a wall to make small bumps cast shadows.',
    'ridge':'A narrow raised strip left at the edge of a repair.'
  });
  define('studs',{
    'stud|studs':'An upright piece of the wall frame behind the finished surface.',
    'stud finder|edge finder':'A handheld scanner that helps locate wall framing. An edge finder signals where the sides may be.',
    'framing':'The structure of posts and beams behind walls, floors or ceilings.',
    'load|loads':'The weight or force a mounting system has to hold.',
    'rated|rating':'Tested for a stated weight or use under specific installation conditions.',
    'calibrate|recalibrate':'Let the scanner take a starting reading so it can detect changes as you move it.',
    'blocking':'Short pieces of framing fitted between studs, often to support attachments.',
    'ducts':'Channels that carry air through the house.',
    'hidden services|concealed services|service paths|services':'Wiring, pipes and other lines hidden behind the wall.',
    'protective plate':'A metal shield placed over wiring or pipes to keep screws and drills from hitting them.',
    'bracket|mount':'A support that connects the item to the wall.',
    'template':'A guide showing exactly where to mark the holes for the hardware.',
    'pilot diameter|pilot size':'The width of the small starter hole drilled to guide a screw.',
    'bit':'The removable cutting tip on a drill.',
    'midpoint':'The point exactly halfway between two marks.'
  });
  define('door knob',{
    'latch':'The spring-loaded part that slides into the door frame to hold the door closed.',
    'bolt':'The moving piece that sticks out of the door and enters the frame.',
    'strike plate|strike':'The metal plate on the door frame with an opening for the latch or bolt.',
    'slab':'The moving door panel itself, without the frame or hardware.',
    'jamb':'One of the upright sides of a door frame.',
    'hinge|hinges':'The jointed metal pieces that let a door swing.',
    'hinge leaf|leaf':'One flat side of a hinge, screwed to either the door or its frame.',
    'butt hinges':'Hinges with two flat plates joined by a pin, usually recessed into the door edge and frame.',
    'hinge pin':'The rod through the middle of a hinge that lets it turn.',
    'reveal':'The narrow gap between the edge of the door and the frame.',
    'sag':'A drop in the position of the door, usually most visible on the handle side.',
    'stripped holes|stripped fixing':'A damaged screw hole where the screw turns without gripping.',
    'flush':'Even with the surrounding surface, without sticking out.',
    'engagement|engages':'How the latch fits into the opening in the frame to hold the door shut.',
    'wedge':'A sloping block slipped under a door to hold it still.',
    'binds':'Catches or rubs instead of moving freely.',
    'passage|passage knobs':'An inside handle that opens from either side and does not lock.',
    'privacy lock|privacy locks|privacy':'An indoor lock operated from inside the room, usually with an emergency release outside.',
    'bored interior doors':'Doors with round holes already drilled through the face and edge for a handle and latch.',
    'keyed entry':'A lock that opens from the outside with a key.',
    'emergency release':'A way to open an interior privacy lock from outside if someone needs help.',
    'mortise cases':'Box-shaped lock mechanisms fitted into deep pockets in the edge of a door.',
    'backset':'The distance from the door edge to the center of the large hole for the handle.',
    'face bore|face bore center':'The large round hole through the broad side of the door where the handle fits.',
    'edge bore':'The smaller hole through the door edge where the latch fits.',
    'faceplate':'The flat plate around the latch on the edge of the door.',
    'spindle':'The shaft through the latch that turns when you turn the knob.',
    'latch bevel|bevel':'The slanted side of the latch that slides against the metal plate as the door closes.',
    'concealed screws':'Screws hidden behind a decorative cover.',
    'threshold':'The strip across the floor at the bottom of a doorway.'
  });
  define('caulk',{
    'weep hole|weep holes|weep opening|weep gaps|drainage gaps':'A small opening left on purpose so trapped water can drain out. Keep it clear of caulk.',
    'caulk|sealant':'A flexible material that fills a gap to keep water out.',
    'recaulk':'Remove a worn seal and apply fresh caulk along the joint.',
    'silicone':'A rubbery material used to make a flexible, water-resistant seal.',
    'surround':'The wall panels or tile around a bathtub or shower.',
    'joint|joints|seam|seams':'The line where two surfaces meet, such as a tub and the wall.',
    'bead':'The line of caulk squeezed out along a gap.',
    'backing':'Support behind the tile or inside a gap, depending on the joint.',
    'acrylic':'A hard plastic used to make many tubs and shower panels.',
    'mask':'Cover the edges with tape to keep caulk off nearby surfaces.',
    'tooling paddle|finishing tool':'A small shaped tool that smooths fresh caulk into a joint.',
    'caulk gun':'A handheld tool that squeezes sealant from a tube as you press the trigger.',
    'water exposure':'How often, and for how long, a surface gets wet.',
    'skinning|a skin forms|skins over':'When a thin layer begins to dry on top of fresh caulk.',
    'cure|cured':'The process of changing from a soft paste to a durable, flexible seal.',
    'water-ready interval':'The time the manufacturer says to wait before the new seal can get wet.',
    'working interval':'The short period when the caulk can still be shaped smoothly.',
    'nozzle':'The narrow tip where caulk comes out of the tube.'
  });
  define('drain',{
    'basin':'The bowl of the sink that holds water.',
    'stopper':'The plug that opens or closes the drain.',
    'pop-up stoppers|pop-up':'A drain plug that rises and lowers when you press it or move a rod.',
    'linkage':'The rods and joints under the sink that move the stopper.',
    'trap':'The curved pipe under the sink that holds water to keep sewer gases out.',
    'overflow|overflow opening':'The small opening near the top of a sink that lets extra water flow into the drain.',
    'cup plunger|sink plunger':'A plunger with a flat rubber rim that seals against the bottom of a sink.',
    'cup lip':'The bottom rim of the plunger that touches the sink.',
    'seal':'A tight contact that stops air or water from getting through a gap.',
    'drain opener':'A chemical product sold to dissolve clogs in pipes.',
    'backups':'Wastewater flowing back up through a drain instead of flowing away.',
    'corrosive':'Able to burn skin or eat away at materials through a chemical reaction.',
    'compressed air':'Air stored under pressure that can escape with force.',
    'restriction':'Something narrowing the pipe and slowing the flow of water.'
  });
  define('faucet',{
    'cartridge':'The replaceable part inside a faucet that controls water flow and often temperature.',
    'clip-retained':'Held in position by a removable clip.',
    'retaining clip|retainer|clip':'A small fastener that keeps the cartridge in place under water pressure.',
    'supply stops|supply stop|stops':'The valves under the sink that turn off incoming hot and cold water.',
    'main shutoff':'The valve that stops incoming water for the whole home.',
    'valve body':'The fixed part of the faucet that holds the cartridge and directs water.',
    'valve|valves':'A part that opens, closes or controls the flow of water.',
    'stem':'The shaft that connects the handle to the part that controls the water.',
    'spout':'The end of the faucet where water comes out.',
    'trim':'The decorative cover around the handle and valve.',
    'bore':'The opening inside the faucet where the cartridge fits.',
    'flushing':'Running water through the faucet to clear loose particles.',
    'supply line':'A small pipe or hose that carries water to the faucet.',
    'cartridge tool':'A tool shaped to grip or loosen a particular model of faucet cartridge.',
    'temperature positions':'The handle settings for cold water, hot water and the mix between them.',
    'residual drops':'Water left in the spout that falls out just after you turn off the tap.'
  });
  define('toilet',{
    'porcelain':'The hard, smooth ceramic used to make many toilet tanks and bowls.',
    'chain slack':'The small amount the chain can move before it starts lifting the flap.',
    'gravity tank':'A tank that uses the weight of stored water to flush the toilet.',
    'pressure vessel':'A sealed container inside some tanks that uses compressed air to help flush.',
    'flapper|flapper ears':'The rubber flap at the bottom of the tank. Its two side tabs, called ears, let it swing open and closed.',
    'float':'The part that rises with the water and signals when the tank is full.',
    'fill valve|fill-valve':'The part that lets fresh water into the tank and shuts it off when full.',
    'overflow tube|overflow opening|overflow':'The open vertical pipe inside the tank that carries excess water into the bowl.',
    'flush valve|flush-valve':'The opening and parts that release water from the tank into the bowl when you flush.',
    'seat':'Here, the rim around the tank outlet where the flapper rests to keep water in.',
    'lever hole':'A hole in the arm inside the tank where the handle connects to the chain.',
    'slack':'A little looseness in the chain when the flapper is closed.',
    'pivots':'The two small mounting points where the flapper swings.',
    'refill hose':'The small tube that sends water back to the bowl as the tank fills.',
    'siphoning':'Water being drawn through a tube on its own, even after the intended flow stops.',
    'cycling':'The toilet repeatedly starts and stops refilling even though nobody has flushed.',
    'tower|canister':'A cylinder that lifts to release water in some toilets instead of a hinged flap.',
    'flush-volume setting':'An adjustment that controls how much water leaves the tank during a flush.'
  });
  define('air',{
    'return grille|grille':'The slotted cover over the opening where room air enters the heating or cooling system.',
    'return air|return':'Air drawn from the room back into the heating or cooling equipment.',
    'blower':'The fan that moves air through the system.',
    'airflow':'The direction and movement of air through the filter and equipment.',
    'filtration rating|rating':'A measure of the kinds and sizes of particles a filter can catch.',
    'buckles':'Bends or folds out of shape.',
    'filter slot':'The narrow opening that holds the filter in place.'
  });
  define('water',{
    'cartridge|cartridges':'The removable filter that cleans water going to the refrigerator dispenser or ice maker.',
    'release mechanisms':'The buttons, clips or twisting parts that unlock a filter.',
    'flush|flushing':'Run water through the new filter and discard it to clear trapped air and loose particles.',
    'carbon':'A material inside many water filters that traps some impurities. Tiny dark particles can come loose.',
    'indicator':'The light or message that reminds you to change the filter.',
    'dispense':'Let water flow from the refrigerator into a container.'
  });
  define('hood',{
    'grease filter':'A panel that captures airborne cooking oils.',
    'recirculating hood':'A hood that filters air and returns it to the kitchen.',
    'charcoal filter':'An odor filter containing activated carbon.',
    'orientation':'Which side faces out and which edge goes in first.',
    'latch':'A catch that holds the panel in place.',
    'mesh':'A fine grid of interwoven strands.',
    'fan housing':'The casing around the moving fan.'
  });
  define('dishwasher',{
    'sump':'The low area under the filter where water collects before the pump moves it.',
    'pump':'The part that moves water through or out of the machine.',
    'abrasive pads|abrasives':'Rough cleaning materials that can scratch a surface or tear delicate filter mesh.',
    'deposits':'Bits of food, grease or minerals that have built up on a surface.',
    'user-serviceable':'Designed for the owner to remove or maintain by following the manual.',
    'shards':'Sharp broken pieces of glass or other hard material.',
    'debris':'Loose scraps, such as food particles or broken pieces.',
    'check cycle':'A test run to make sure the machine works correctly after cleaning.'
  });

  const matchers=new Map();
  function matcher(id){
    if(matchers.has(id))return matchers.get(id);
    const terms=new Map([...words['*'],...words[id]||[]]);
    const names=Array.from(terms.keys()).sort((a,b)=>b.length-a.length);
    const pattern=new RegExp('\\b(?:'+names.join('|')+')\\b','gi');
    const entry={terms,pattern};
    matchers.set(id,entry);
    return entry;
  }

  // Print and interactive lessons share the same vocabulary and phrase matching.
  function glossary(id,texts){
    const {terms,pattern}=matcher(id),used=new Set();
    for(const text of texts){
      for(const m of text.matchAll(pattern))used.add(m[0].toLowerCase());
    }
    return [...used].sort((a,b)=>a.localeCompare(b,'en')).map(term=>[term,terms.get(term)]);
  }
  if(typeof document==='undefined')return {glossary};

  const tip=document.createElement('div');
  tip.className='sk-definition';
  tip.setAttribute('role','tooltip');
  tip.hidden=true;
  document.body.append(tip);
  let current,pinned=false,hideTimer;
  const trigger=target=>target.closest?.('#skills .sk-term');
  function close(){
    clearTimeout(hideTimer);
    current?.removeAttribute('data-open');
    tip.hidden=true;
    current=null;pinned=false;
  }
  function place(){
    if(!current)return;
    const r=current.getBoundingClientRect(),gap=9;
    if(!current.isConnected||!r.width||r.bottom<0||r.top>innerHeight)return close();
    const w=tip.offsetWidth,h=tip.offsetHeight;
    const x=Math.max(10,Math.min(innerWidth-w-10,r.left+(r.width-w)/2));
    const back=document.querySelector('#skills [data-skill="library"]')?.getBoundingClientRect();
    const topLimit=Math.max(10,(back?.bottom||0)+gap);
    const above=r.top>=h+gap+topLimit||r.bottom+h+gap>innerHeight-10&&r.top>innerHeight-r.bottom;
    const y=above?r.top-h-gap:r.bottom+gap;
    tip.style.left=x+'px';
    tip.style.top=Math.max(10,Math.min(innerHeight-h-10,y))+'px';
  }
  function show(term,lock=false){
    clearTimeout(hideTimer);
    if(current!==term){
      close();current=term;
      const title=document.createElement('strong');
      title.textContent=term.textContent;
      tip.replaceChildren(title,document.getElementById(term.getAttribute('aria-describedby')).textContent);
      term.dataset.open='';
      tip.hidden=false;
    }
    pinned=lock;place();
  }
  function delayClose(){
    if(!pinned)hideTimer=setTimeout(close,180);
  }
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse')return;
    const term=trigger(e.target);
    if(tip.contains(e.target)||term===current)clearTimeout(hideTimer);
    else if(term&&!pinned)show(term);
  });
  document.addEventListener('pointerout',e=>{
    if(current&&e.pointerType==='mouse'&&(current.contains(e.target)||tip.contains(e.target)))delayClose();
  });
  document.addEventListener('pointerdown',e=>{
    if(current&&!tip.contains(e.target)&&trigger(e.target)!==current)close();
  },true);
  document.addEventListener('focusin',e=>{
    const term=trigger(e.target);
    if(term&&term.matches(':focus-visible'))show(term);
    else if(current&&term!==current)close();
  });
  document.addEventListener('focusout',e=>{
    if(current===e.target)close();
  });
  tip.addEventListener('click',close);
  document.addEventListener('click',e=>{
    const term=trigger(e.target);
    if(!term)return;
    e.preventDefault();
    if(current===term&&pinned)close();
    else show(term,true);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&current){close();e.stopPropagation();return}
    const t=trigger(e.target);
    if(t&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();
      if(!e.repeat)t.click();
    }
  });
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,{passive:true});

  const prose='h2,.sk-part,li,figcaption,details label span,#sk-feedback p';
  // Index by reading order, independent of which screens the learner has visited.
  function firstUses(id,pages){
    const {pattern}=matcher(id),first=new Map(),template=document.createElement('template');
    const scan=(text,position)=>{
      for(const match of text.matchAll(pattern)){
        const key=match[0].toLowerCase();
        if(!first.has(key))first.set(key,position);
      }
    };
    pages.forEach(({html,feedback},index)=>{
      template.innerHTML=html;
      for(const part of template.content.querySelectorAll(prose+',.sk-options button')){
        const walker=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);
        while(walker.nextNode())scan(walker.currentNode.data,index*2);
      }
      if(feedback)scan(feedback,index*2+1);
    });
    return first;
  }

  function mark(box,id,first,position){
    const {terms,pattern}=matcher(id);
    const seen=new Set(),notes=document.createElement('div');
    notes.hidden=true;
    const eligible=label=>{
      const key=label.toLowerCase();
      return !seen.has(key)&&(!first||first.get(key)===position);
    };
    function termButton(label){
      const name=label.toLowerCase(),note=document.createElement('span');
      note.id='sk-meaning-'+id+'-'+(box.id||'lesson')+'-'+notes.childElementCount;
      note.textContent=terms.get(name);
      notes.append(note);
      const t=document.createElement('span');
      t.setAttribute('role','button');
      t.setAttribute('aria-describedby',note.id);
      t.className='sk-term';t.tabIndex=0;t.textContent=label;
      seen.add(name);
      return t;
    }
    // Only annotate authored lesson text. Never alter links, controls or saved data.
    for(const parent of box.querySelectorAll(prose)){
      const walker=document.createTreeWalker(parent,NodeFilter.SHOW_TEXT);
      const nodes=[];
      while(walker.nextNode())nodes.push(walker.currentNode);
      for(const node of nodes){
        if(node.parentElement.closest('a,button,svg,.sk-term'))continue;
        let start=0;
        const fragment=document.createDocumentFragment();
        for(const m of node.data.matchAll(pattern)){
          if(!eligible(m[0]))continue;
          fragment.append(node.data.slice(start,m.index),termButton(m[0]));
          start=m.index+m[0].length;
        }
        if(start){fragment.append(node.data.slice(start));node.replaceWith(fragment)}
      }
    }
    const answers=box.querySelector('.sk-options');
    if(answers){
      // Keep choices as single tap targets. Lookups must never select an answer.
      const row=document.createElement('div');row.className='sk-lookups';
      row.append('Terms ');
      for(const option of answers.children){
        for(const term of option.textContent.match(pattern)||[]){
          if(eligible(term))row.append(termButton(term),' ');
        }
      }
      if(row.childElementCount)answers.before(row);
    }
    if(notes.childElementCount){
      box.append(notes);
      if(box.id==='skills'&&box.querySelector('.sk-part')){
        const hint=document.createElement('div');
        hint.className='sk-term-hint';
        hint.textContent='Tap or hover over dotted words for a definition.';
        box.querySelector('h2').after(hint);
      }
    }
  }
  return {mark,close,firstUses};
})();
if(typeof module!=='undefined')module.exports=SkillTerms;
