'use strict';
// Each chapter pairs a practical step with a decision. The first quiz item
// also gates access to the hands-on steps in the learning journal.
const fieldLessons=(()=>{
 const sources={
  "alarms": "https://www.cpsc.gov/Safety-Education/Safety-Education-Centers/Carbon-Monoxide-Information-Center/Carbon-Monoxide-Questions-and-Answers?language=en",
  "shutoffs": "https://www.portland.gov/water/prepare-winter",
  "dryer": "https://www.usfa.fema.gov/downloads/pdf/publications/clothes_dryer_fire_safety_flyer.pdf#page=1",
  "hoses": "https://www.statefarm.com/simple-insights/residence/steps-for-maintaining-your-washing-machine",
  "weatherstrip": "https://www.energy.gov/sites/default/files/2024-07/11-1_install-weatherstripping-on-exterior-door.pdf#page=1",
  "aerator": "https://solutions.moen.com/Article_Library/Faucet_Aerator_Cleaning",
  "showerhead": "https://www.deltafaucet.com/il/home-improvement-101/how-replace-shower-head",
  "sinkleak": "https://www.epa.gov/sites/default/files/2017-02/documents/ws-ourwater-detect-and-chase-down-leaks-checklist.pdf",
  "seat": "https://assist.kohler.com/en/toilets-and-seats/Install-a-Standard-Toilet-Seat",
  "hinges": "https://www.blum.com/us/en/products/hingesystems/clip-top/assembly/",
  "screen": "https://www.phifer.com/screening/diy/installation/",
  "washer": "https://www.lg.com/za/lg-story/helpful-tips/how-to-clean-washing-machine/",
  "sprayarms": "https://www.bosch-home.com/us/en/c/spotlight/blt6555927d0a0b6695/how-to-clean-dishwasher-spray-arms",
  "fridgeseal": "https://producthelp.whirlpool.com/Refrigeration/Undercounter_Refrigeration/Undercounter_Refrigerator/Door_Concerns/Doors_are_Not_Sealing_Properly_-_Undercounter_Refrigerator",
  "purifier": "https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home",
  "bathfan": "https://www.broan-nutone.com/getmedia/5de83f3d-e96a-4f2b-b52c-717e5f9009fc/Installation-Guide-670-671-688-689.pdf?ext=.pdf#page=1",
  "descale": "https://www.nespresso.com/uk/en/articles/descale-nespresso-machine",
  "drafts": "https://www.energy.gov/sites/prod/files/2013/11/f5/ba_airsealing_report.pdf#page=36",
  "gutters": "https://bsesc.energy.gov/energy-basics/foundation-drain-gutters-downspouts",
  "spigot": "https://www.epa.gov/watersense/fix-leak-week",
  "sprinklers": "https://www.epa.gov/watersense/sprinkler-spruce-up",
  "trim": "https://www.epa.gov/lead/reduce-risk-lead-exposure-home",
  "rain": "https://www.epa.gov/mold/brief-guide-mold-moisture-and-your-home",
  "smoke": "https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/"
};
 const lessons={};
 function add(id,title,group,source,match,supplies,diagram,steps,terms,questions){
   const chapters=[0,2,4].map(i=>({title:['Before you start','Work through the steps','Check your work'][i/2],parts:steps.slice(i,i+2)}));
   const [path,caption]=diagram;
   chapters[0].figure=`<svg role="img" aria-label="${caption}" viewBox="0 0 340 126" style="display:block;width:100%;max-width:420px;margin:auto">
   <rect width="340" height="126" rx="14" fill="#edf4ef"/>
   <path d="${path}" stroke="#205446" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="3"/>
   <text x="170" y="112" text-anchor="middle" font-size="13" font-family="Arial" font-weight="bold" fill="#173d34">${caption}</text></svg>`;
   // Keep answer order stable across devices and retries, with both sides represented.
   const layout=['01001','10110','11010','00101','10011','01100'][id.charCodeAt(0)%6];
   const quiz=questions.map(([q,right,wrong],i)=>{
     const index=Number(layout[i]);
     return [[0,0,1,1,2][i],q,index?[wrong,right]:[right,wrong],index,steps[[1,0,2,3,4][i]][1],i===0];
   });
   const refs=[[source,sources[id]]];
   if(id==='dryer')refs.push(['PHMSA · Gas emergencies','https://primis.phmsa.dot.gov/stakeholder-comms/emergencyresponse/']);
   if(['rain','sinkleak','hoses'].includes(id))refs.push(['CDC · Electrical hazards','https://www.cdc.gov/natural-disasters/response/what-to-do-protect-yourself-from-electrical-hazards.html']);
   if(['weatherstrip','drafts'].includes(id))refs.push(['EPA · Lead safety','https://www.epa.gov/lead/lead-safe-renovations-diyers']);
   if(id==='alarms')refs.push(['USFA · Smoke alarms',sources.smoke]);
   lessons[id]={title,group,match,terms,chapters,summary:steps[0][1],sources:refs,
     shop:[['Gather first',...supplies]],order:supplies.filter(item=>!/instructions|manual|sketch|device list|fresh water/i.test(item)).map(item=>[item,'each',1,false]),
     checks:[quiz[0]],quiz};
 }
 const safety='Safety and prevention',repairs='Everyday repairs',care='Appliance care',season='Seasonal checks';
 add('alarms','Test smoke and carbon monoxide alarms',safety,'CPSC · Carbon monoxide alarms',/\b(smoke|carbon monoxide|co) (detectors?|alarms?)\b/,
 ['Alarm instructions','Device list'],
 ['M131 49a39 39 0 1 0 78 0a39 39 0 1 0 -78 0 M155 26h30m-30 7h30 M160 60a10 10 0 1 0 20 0a10 10 0 1 0 -20 0 M240 60h-50l8 -6m-8 6l8 6','Find the test button on each unit'],
 [['Identify each alarm','During a planned test, list each alarm by location and type. A combination alarm covers smoke and carbon monoxide (CO). Find its test button, replacement date and expected test pattern in the manual.'],
 ['Separate a test from an emergency','For a real or uncertain alarm, leave immediately with everyone. Call emergency services outside and stay out until cleared. Never test with smoke, flame or exhaust.'],
 ['Prepare the household','Announce the test. Follow the monitoring provider’s test procedure first if connected. Get help for unreachable units. Keep ears away from the horn.'],
 ['Test one unit','Use the test button for the duration in the manual. Compare tones and lights with the specified pattern. Check interconnected units. Repeat at every device. The CO button checks circuitry, not sensor accuracy.'],
 ['Respond to a failed test','Treat silence or an incorrect signal as a failure. Arrange immediate correction and retest. Never disable an alarm or open a sealed battery compartment.'],
 ['Log by location','Record each result and unresolved fault separately. Test monthly. Replace smoke alarms at ten years from manufacture or earlier if directed. Follow CO and combination unit end-of-life instructions.']],
 {'combination alarm':'One device that detects two hazards.','carbon monoxide':'A poisonous gas you cannot see or smell.','test button':'Control that initiates the built-in check.','horn':'The part that makes the warning noise.','interconnected':'Linked so a warning can activate other alarms.'},
 [['Unexpected alarm during breakfast?','Leave and call from outside','Begin a test'],['Where is the expected signal described?','Model instructions','Room label'],['Who needs advance notice?','Occupants and monitoring provider','Only the tester'],['How many units need a test?','Every device','One per floor'],['What does silence during a test mean?','Treat as a failure','Battery is full']]);
 add('shutoffs','Locate and label water shutoffs',safety,'Portland Water Bureau · Shutoff location',/water shut[ -]?offs?|main water valve/,
 ['Paper tags','Pencil','Flashlight'],
 ['M43 75h70V34h110v41h65 M102 53h22v13h-22z M212 53h22v13h-22z M160 34V12m-11 0h22 M91 59h11m132 0h11','Trace the main line to fixture branches'],
 [['Start at a fixture','Under a sink, look for a supply tube running from the faucet to a small fixture valve. Trace hot and cold lines separately. Photograph each visible connection.'],
 ['Look only','Leave all handles in place. Never guess at gas, fire sprinkler or utility valves. Avoid locked spaces, street boxes and wet electrical areas. Ask the manager or plumber to confirm uncertain lines.'],
 ['Find the service entry','Ask the owner or water provider where the water service enters. From a dry accessible spot, look near the entry for the main shutoff. A water meter measures use and may belong to the utility.'],
 ['Confirm the boundary','In shared buildings, ask which valve serves only your unit and who can operate it. Record the emergency contact if access is restricted.'],
 ['Label confirmed locations','Place a removable tag nearby without obstructing access. Include the fixture or unit served. Mark any unverified location as unknown on your map.'],
 ['Try a walkthrough','Have another resident find the confirmed valve using only the map. Add a landmark if they hesitate. This checks access, not valve operation.']],
 {'fixture':'A water outlet such as a sink.','supply tube':'Small line feeding a faucet.','service entry':'Where a utility line reaches the building.','main shutoff':'Valve controlling the incoming water supply.','water meter':'Device that tracks water consumption.'},
 [['An unlabeled handle is beside a gas line. What next?','Leave it and ask for help','Turn to identify'],['What connects a faucet to its valve?','Supply tube','Drain trap'],['Where to look for the main?','Service entry','Nearest shower'],['Who confirms shared access?','Building manager','A photo alone'],['What earns a tag?','Confirmed location','Likely location']]);
 add('dryer','Inspect a dryer lint screen and exhaust',safety,'USFA · Dryer fire safety',/dryer.*(vent|exhaust|lint)|lint (screen|trap)/,
 ['Dryer manual','Lint bag'],
 ['M55 14h75v70H55z M72 52a20 20 0 1 0 40 0a20 20 0 1 0 -40 0 M130 52h72V24h62m-134 44h88V40h46 M265 12v41l25 -18z','Vented dryer • follow the exhaust outside'],
 [['Identify the design','Check whether the dryer is vented or ventless. Find the lint screen in the manual. A ventless model has no outdoor exhaust to trace. Follow its separate care instructions.'],
 ['Stop for warning signs','Stop use for overheating and get service. For smoke, fire, a burning odor or suspected gas, evacuate without touching switches and call emergency services outside. Never move the dryer or disconnect gas or ducts.'],
 ['Clear the screen','With the dryer off and cool, follow the manual to remove the screen. Collect lint in a bag. Check the mesh for tears. Refit securely before use. Clean before or after each load.'],
 ['Inspect the visible route','For vented units, look for crushed duct sections from a safe position. From ground level look for debris at the exterior hood. Leave inaccessible parts to a technician.'],
 ['Recognize poor airflow','Longer drying times, excess heat or a blocked outlet call for service before further use. Do not run a dryer with missing or torn mesh. A clean screen cannot rule out a blocked duct.'],
 ['Record the scope','Log screen care and visible findings separately. Leave a duct cleaning reminder open until the entire exhaust path has been serviced.']],
 {'ventless':'Dries without an exhaust duct to outdoors.','lint screen':'Removable filter that catches loose fibers.','mesh':'Fine grid that traps lint.','duct':'Tube carrying exhaust air.','exterior hood':'Protective cover at the outdoor outlet.'},
 [['The dryer overheats. What now?','Stop use and get help','Run a larger load'],['Which design lacks an outdoor outlet?','Ventless','Vented'],['When to clean the screen?','Each load','Each season'],['Which observation needs attention?','Crushed duct','Clear hood'],['Does clean mesh prove a clear duct?','No','Yes']]);
 // Compact authoring format: six heading/body pairs, local glossary and five scenarios.
 function lesson(id,title,group,source,match,items,path,caption,copy,definitions,quiz){
   const pairs=s=>s.trim().split('\n').map(line=>line.split('|'));
   add(id,title,group,source,match,items.split('|'),[path,caption],pairs(copy),Object.fromEntries(pairs(definitions)),pairs(quiz));
 }
 lesson('hoses','Inspect washing machine hoses',safety,'State Farm · Washer maintenance',/\b(washer|washing machine).*hoses?/,'Flashlight|Phone camera',
 'M85 12v20h22V12zm11 20v10c0 57 85 57 85 0v-7h25v-14h-25v14 M207 12h44v74h-44z','Check both ends and the bend',
 `Trace the supply|With the washer idle, identify the hot and cold supply hoses. Each runs from a wall valve to an inlet. The drain hose carries used water away.
Stay on dry ground|If water is near a plug, cord or outlet, stay away and seek urgent help. Never reach behind a running washer, move the machine or loosen pressurized connections.
Inspect both ends|From the side, use a flashlight to inspect each coupling without touching the pressurized hoses. Look for drops, rust or chalky deposits. Note any hidden ends as unchecked.
Scan the length|Follow each visible hose. Look for a kink, bulge, cracked covering or worn patch where it rubs the wall. Do not squeeze suspect areas.
Decide on service|For a leak or damaged hose, stop using the washer and arrange prompt repair. Contact building maintenance urgently for active leakage.
Keep a baseline|Record the date, hose age if known and a photo of each side. Use the manufacturer’s replacement schedule even if no damage is visible.`,
 `inlet|Where water enters the machine.
wall valve|Control for a supply line.
drain hose|Outlet for used water.
coupling|Fitting joining a hose to a port.
kink|Sharp bend that pinches a hose.
bulge|Local swelling in a hose wall.`,
 `Water around the outlet?|Stay clear and get urgent help|Unplug the washer
Which line empties the drum?|Drain hose|Supply hose
What could suggest a past drip?|Chalky deposits|Printed model code
How to check a bulge?|Look without pressing|Squeeze the hose
A hose is cracked but dry. What next?|Stop and arrange repair|Wait for a drip`);
 lesson('weatherstrip','Replace door weatherstripping',repairs,'DOE · Door weatherstripping',/door.*weather[ -]?strip|weather[ -]?strip.*door/,'Tape measure|Matching door seal|Scissors',
 'M90 85V12h158v73 M105 85V26h128v59 M115 85V36h108v49 M126 57h9','Measure the top and both sides',
 `Choose a matching seal|This lesson covers self-adhesive foam on an ordinary door stop. Check the gap between door and stop. Match the seal profile and compression range to the gap.
Protect the exit|Leave rated doors, smoke seals and suspect or damaged paint to a professional. Stop if old paint might be disturbed. Keep the exit usable throughout. Never cover the latch or hinges.
Measure each run|Measure the head and both jambs separately. Add the three lengths for the total. Check a short sample for fit before buying a roll.
Prepare and apply|Remove loose old foam without scraping paint. Clean as directed and let dry. Cut to length away from your body. Peel backing gradually and press onto the stop without stretching or overlapping corners.
Check closure|Close and reopen from both sides. The latch must engage without extra force. If it binds, remove the new foam and choose a thinner profile before leaving the door in service.
Find missed gaps|Check corners for light and drafts. Note the seal size and inspect again after the adhesive has set.`,
 `door stop|Trim the door rests against when closed.
profile|Shape of a seal seen from its end.
compression|Amount a seal squeezes down.
head|Top member of a door frame.
jambs|Upright sides of the frame.
latch|Moving catch that holds a door closed.`,
 `A marked fire door needs a seal. Who handles it?|Qualified professional|Any resident
Which gap matters?|Door to stop|Hinge screw spacing
What lengths do you add?|Top and two sides|Width twice
How should corners meet?|Without overlap|Double the thickness
The door needs a shove. What next?|Remove and resize the foam|Force the latch`);
 lesson('aerator','Clean a faucet aerator',repairs,'Moen · Aerator cleaning',/aerator/,'Aerator key|Soft brush|Drain cover',
 'M72 17h137v22h-34V31H72 M174 48h36v8h-36z M174 66h36v15h-36z M220 52h40m-40 21h40','Match the seal order to your model',
 `Identify the outlet|Compare cold flow at another tap. If only this spout is weak, look up the aerator. A recessed insert often needs a model-specific key.
Avoid damage|Use cold water only. Close the tap before removal. Stop if the spout moves or the insert resists. Leave sealed spray heads intact. Do not grip a finished surface with bare pliers.
Save the order|Cover the drain. Unscrew as directed using the matching key or fingers. Photograph the order of the gasket and screen as they come out.
Rinse the insert|Rinse loose grit from the mesh with clean water over a bowl. Brush gently if allowed. Leave the flow regulator in place. Match a torn insert by part number.
Refit and test|Reassemble in the photographed order. Start threads by hand. Uncover the drain and run cold water slowly. Check the rim for leaks and compare the stream with the original flow.
Follow up|If flow remains poor across several taps, ask a plumber to check the supply. Record the insert model for later.`,
 `spout|Outlet arm of a faucet.
aerator|Insert that shapes the water stream.
recessed|Set inside the opening.
gasket|Seal between two parts.
mesh|Fine grid catching particles.
flow regulator|Component limiting water flow.`,
 `The whole spout twists. What next?|Stop|Turn harder
Several taps are weak. Is one insert the obvious cause?|No|Yes
Why cover the drain?|Catch loose parts|Measure pressure
What removes loose grit?|Rinse and gentle brush|Drill the mesh
Where might a misplaced gasket leak?|Around the rim|At the drain`);
 lesson('showerhead','Replace a showerhead',repairs,'Delta · Showerhead replacement',/shower ?head/,'Matching showerhead|Soft cloth|Adjustable wrench',
 'M82 10v77 M82 25h82l34 24m-116 -12h78l29 23 M213 32l-39 49 57 3z M239 53l12 8m-6 6 14 8m-25 -4 11 8','Steady the arm at the wall',
 `Check compatibility|Match a simple fixed head to the existing shower arm threads. Check whether the inlet seals with a washer or needs thread tape according to the new instructions.
Work from a stable position|Shut off the shower and let it cool. Stand only on dry secure footing. Stop if you cannot reach or if the arm turns at the wall, flexes or shows corrosion.
Remove the old head|Hold the arm steady. For standard threads, turn the coupling counterclockwise looking toward the wall along the pipe. Use a protected wrench only on approved flats. Stop if seized.
Start by hand|Wipe away old tape. Fit the specified washer or apply tape exactly as directed. Align the coupling and turn gently by hand. Back off if it catches. Follow the maker’s tightening limit.
Test with cool water|Aim into the tub. Run a gentle stream and check the joint and wall opening. Shut off for any drip. Seek help for movement or water at the wall.
Record the fit|After a dry check at normal flow, save the model and any spare seals. Recheck after the next use.`,
 `shower arm|Pipe projecting from the wall.
threads|Spiral ridges that join fittings.
inlet|Opening where water enters.
washer|Flat sealing ring.
coupling|Nut connecting head and pipe.
flats|Flat faces made for a wrench.`,
 `The pipe moves in the wall. What now?|Stop|Tighten more
Where to confirm seal type?|New head instructions|Old tape color
What stays still?|Shower arm|Old coupling
The first turn catches. What next?|Back off and realign|Use more force
Water emerges at the wall. What now?|Shut off and seek help|Cover the opening`);
 lesson('sinkleak','Trace a leak under a sink',repairs,'EPA · Leak detection',/(sink.*leak|leak.*sink)/,'Paper towels|Flashlight|Shallow tray',
 'M75 16h190l-28 23H103z M170 39v23c0 36 45 36 45 0V51h50 M90 51v31m-10 -24h20 M250 65v17m-10 -11h20','Supply at the sides • drain in the center',
 `Map the cabinet|From a dry position, locate the supply lines from the shutoff valves, the drain under the basin and the curved trap. Photograph the first damp spot before wiping it.
Know when to stop|Check for hazards before entering the cabinet. Stay clear of wet wiring, outlets, disposals and sewage. Get urgent help for these hazards or an active supply leak. Never loosen fittings during diagnosis.
Check at rest|With the faucet off and the area safe, place dry paper beneath visible connections. Look for new drops. Moisture at rest can point to a pressurized line.
Isolate the drain|Only if dry at rest with no backup or drain chemicals, pour a small cup of clean water into the drain. Watch the tailpiece and trap. Stop at the first drip.
Compare the timing|If dry and draining normally, briefly run cold water. Note whether moisture begins near the faucet base or below. Water can follow a pipe before falling.
Report the evidence|Stop using a leaking fixture. Record the highest wet point, timing and photos for repair. Dry accessible clean water promptly and check the cabinet floor for swelling.`,
 `supply lines|Tubes feeding the faucet.
shutoff valves|Controls that isolate the water supply.
basin|Bowl of the sink.
trap|Curved drain section holding a water seal.
tailpiece|Pipe between drain opening and trap.`,
 `A wet outlet is visible. What now?|Stay clear and get help|Wipe it
What carries water away?|Drain|Supply
Drops appear with the tap off. What might leak?|Supply line|Only the drain
How can you isolate the drain?|Pour a cup directly into it|Spray the counter
Does the lowest drip prove the source?|No, water can travel|Yes`);
 lesson('seat','Replace a toilet seat',repairs,'Kohler · Standard seat installation',/toilet seat/,'Tape measure|Standard seat kit|Screwdriver',
 'M127 16h86c40 96 -126 96 -86 0z M145 23h1m48 0h1 M170 23v65m-6 -6 6 6 6 -6','Measure from bolt line to front rim',
 `Measure the bowl|Measure center to center between mounting holes. From the midpoint of that line measure to the front rim. Match width, round or elongated shape and hinge clearance to the seat drawing.
Protect the porcelain|Wear gloves and clean the work area. Never mix cleaners. Leave cracked bowls, seized bolts and powered bidet seats to a professional. Never hammer fittings or stand on the bowl.
Identify the fasteners|Check whether nuts are accessible below or the seat uses top mounting. For a standard through-bolt seat, hold the nut and loosen the bolt from above. Lift off and clean the rim.
Center the replacement|Follow the kit diagram for washers and bolts. Start both nuts loosely. Align the seat with the rim and check that the lid clears the tank.
Tighten evenly|Alternate sides to the specified limit. Check for rocking with gentle hand pressure. If it shifts, check hardware order instead of forcing the bolts.
Verify movement|Raise and lower the lid. Confirm the bumpers rest on the bowl and save the kit number.`,
 `rim|Upper edge of the bowl.
elongated|Longer oval bowl shape.
hinge|Pivot for the seat and lid.
porcelain|Brittle glazed ceramic.
nut|Threaded piece that holds a bolt.
bumpers|Pads supporting the seat.`,
 `A bolt will not turn. What now?|Stop and get help|Strike it
Where does length measurement start?|Bolt line midpoint|Tank front
What does a through-bolt have below?|Nut|Lid
When should you center the seat?|Before final tightening|After locking both sides
Which tightening pattern helps alignment?|Alternate sides|Finish one side first`);
 lesson('hinges','Adjust concealed cabinet hinges',repairs,'Blum · Hinge adjustments',/cabinet.*(hinge|align|door)/,'Hand screwdriver|Pencil|Tape',
 'M97 10h65v77H97z M173 10h65v77h-65z M134 48h67m-60 -6 -7 6 7 6m53 -12 7 6 -7 6','Compare the center gap at top and bottom',
 `Read the gap|Close both cabinet doors. Compare the reveal at the top and bottom. A sloping gap suggests a tilt. An even but narrow gap suggests shifting the whole door sideways.
Check the support|Work only on a stable, supported door with intact hinges. Stop for loose mounting plates, split wood, heavy panels or stripped screws. Keep fingers clear of the hinge cup.
Identify the adjuster|Find the hinge model diagram. Distinguish the side adjustment screw from depth, height and mounting screws. Mark the initial position with removable tape.
Make one change|Support the door and turn the confirmed side adjuster up to a quarter turn within its travel with a hand driver. Close gently and compare. Reverse if the gap worsens. Adjust one hinge at a time.
Balance the reveal|For tilt, correct one end in small increments. For a sideways shift, move both ends equally. Stay within the maker’s adjustment range.
Cycle both doors|Open and close both doors fully. Check for rubbing at the frame and neighboring fronts. Return to the starting marks if movement becomes worse.`,
 `reveal|Visible space between adjacent edges.
mounting plates|Brackets joining hinges to the cabinet.
stripped|Damaged so a screw will not grip.
hinge cup|Round hinge section inside the door.
depth|Distance toward or away from the cabinet.`,
 `A plate pulls away. What next?|Stop and repair the support|Adjust further
What does a tapered gap suggest?|Tilt|Even shift
Which screw changes the side gap?|Side adjuster|Mounting screw
How big is the first change?|Quarter turn|Several full turns
How do you shift the entire door sideways?|Move both ends equally|Move one end only`);
 lesson('screen','Repair a torn window screen',repairs,'Phifer · Screen installation',/window screen|rescreen/,'Fiberglass mesh|Matching spline|Spline roller|Scissors|Gloves|Safety glasses',
 'M80 47h65v35h45V47h70 M82 39h71v34h29V39h75 M156 57a12 12 0 1 0 24 0a12 12 0 1 0 -24 0','Spline holds mesh inside the groove',
 `Check the frame|Use a removable, flat insect screen with fiberglass mesh. Measure the opening and match the spline diameter to the frame groove and new fabric. Save a sample.
Avoid falls|Work on a bench with a safely removed panel. Never lean outside or rely on a screen to prevent falls. Leave fall guards and emergency exit hardware intact. Keep children away from open windows. Wear gloves and eye protection.
Remove old fabric|Start at a spline end. Lift and peel the cord out, then remove the mesh. Clean the channel and check the frame is square and undamaged.
Roll in the spline|Lay new mesh straight with excess on all sides. Use the concave roller to press the cord over the mesh into the channel. Work around the frame, keeping gentle tension.
Check for bowing|Inspect the edges before trimming. If a rail bends inward, lift the nearby spline and reseat with less tension. Check corners for gaps.
Finish the panel|Trim excess outside the cord with scissors, keeping clear of the new screen. Refit from a safe position per the window instructions. Verify all retainers engage.`,
 `mesh|Open weave that blocks insects.
spline|Flexible cord securing the fabric.
groove|Recess around the frame.
concave|Curving inward to cradle the cord.
rail|Straight member of the frame.
retainers|Clips holding the screen in place.`,
 `The panel requires leaning outside. What next?|Arrange safe help|Reach farther
What secures mesh in the groove?|Spline|Window latch
What comes out first?|Old cord|Frame corners
Which wheel cradles the cord?|Concave|Flat
A rail bows inward. What helps?|Reduce tension|Pull tighter`);
 lesson('washer','Clean a front-load washer gasket and dispenser',care,'LG · Washing machine care',/\b(washer|washing machine).*(gasket|dispenser|drawer|door seal)/,'Soft cloth|Soft brush|Gloves',
 'M92 10h156v77H92z M103 17h41v12h-41z M144 55a26 26 0 1 0 52 0a26 26 0 1 0 -52 0 M151 55a19 19 0 1 0 38 0a19 19 0 1 0 -38 0','Drawer above • gasket around the door',
 `Find the collection points|Locate the flexible door gasket and dispenser drawer. Check the manual for a drawer release tab, removable inserts and permitted products.
Isolate the washer|Empty the drum, stop the machine and disconnect power as directed with dry hands. Wait for the door to unlock. Never mix cleaning products. Stop for damaged wiring, leakage or suspected mold.
Inspect the fold|With gloves, gently ease back the accessible fold. Remove loose lint and coins. Wipe with a damp cloth using the approved method. Leave clamps and drain openings intact.
Rinse the drawer|Release the drawer only as instructed. Photograph insert positions. Rinse washable parts with warm water and gently brush detergent residue. Keep water out of controls.
Reassemble and inspect|Dry the fold and drawer. Refit inserts and slide the drawer home. Check for a twisted or torn seal before restoring power. Arrange service for damage.
Reduce buildup|Check for leaks during the next cycle. Wipe the gasket after use and measure detergent per instructions. Keep children and pets away from the open machine.`,
 `gasket|Flexible ring sealing the door.
dispenser|Tray delivering laundry products.
release tab|Catch that unlocks a part.
drum|Rotating tub holding clothes.
inserts|Removable pieces inside the drawer.
lint|Loose fibers from clothes.`,
 `The door stays locked. What next?|Wait and consult the manual|Pry it open
Where does detergent collect?|Drawer|Power cable
What stays attached?|Gasket clamps|Loose coins
How can you remember insert positions?|Photograph them|Discard them
The gasket has a tear. What now?|Arrange service|Start a hot cycle`);
 lesson('sprayarms','Clean dishwasher spray arms',care,'Bosch · Spray arm care',/dishwasher.*(spray|arms?|jets?)/,'Soft brush|Gloves|Towel',
 'M52 42l104 -6q14 -18 28 0l104 6v14l-104 6q-14 18 -28 0L52 56z M160 49a10 10 0 1 0 20 0a10 10 0 1 0 -20 0 M82 49h2m28 0h2m112 0h2m28 0h2','Check jets from hub to tip',
 `Locate the arms|Find the upper and lower spray arms in your model diagram. Identify the hub, jet openings and release method for each. Some arms stay attached.
Cool and disconnect|Let the machine cool and disconnect power per the manual. Wear gloves. Stop for broken glass or sharp debris. Never probe an opening with fingers or drill out a jet.
Check rotation|With racks empty, gently rotate each free-moving arm. Note any obstruction. Photograph retainers before removing only user-serviceable arms as directed.
Flush the jets|Over a sink, rinse removable arms with clean water through the inlet. Use a soft brush on the outside. Follow model instructions for stubborn debris. Stop for cracks or trapped debris. Replace damaged arms before use.
Refit and spin|Reattach each arm and secure its retainer. Check rotation with racks in place. Lower tall utensils that obstruct the path before closing the door.
Verify the wash|Restore power as directed and run the recommended check cycle with the door closed. Stop for leaks or striking noises. Record any persistent wash problem.`,
 `hub|Center around which the arm spins.
jet|Opening directing a stream of water.
retainers|Parts securing the arm.
user-serviceable|Designed for owner maintenance.
inlet|Where water enters an arm.
racks|Sliding baskets for dishes.`,
 `You find glass inside an arm. What next?|Stop and get help|Probe by hand
Which arms can be removed?|Those identified in the manual|Every arm
What should you check before removal?|Rotation|Detergent scent
How can you clear loose grit?|Flush with water|Enlarge the jets
A utensil blocks rotation. What helps?|Reposition it|Run a longer cycle`);
 lesson('fridgeseal','Check refrigerator door seals',care,'Whirlpool · Door seal checks',/(fridge|refrigerator).*(seal|gasket)/,'Soft cloth|Flashlight',
 'M118 9h104v78H118z M125 16h90v64h-90z M134 26h72v44h-72z M242 26l-23 -11m8 -2 -8 2 4 7','Follow the seal through every corner',
 `Inspect the door first|Look for a drawer, shelf or package holding the door open. Inspect the gasket around the perimeter and the flat contact surface on the cabinet.
Keep food cold|Work in short sections and close the door between checks. Avoid electrical controls and hinge pinch points. Follow manual power precautions. Get help for a loose or sagging door.
Find the gap|Look along the closed edge for uneven contact. Open briefly to check that spot for crumbs, a folded lip, split rubber or a displaced corner.
Clean both surfaces|With power isolated if required by the manual, use a soft cloth dampened with the approved cleaning solution. Wipe the gasket folds and cabinet face, remove residue and dry. Avoid sharp tools and direct heat.
Compare contact|Close normally. Check the same edge again. Persistent gaps, torn seals or misalignment need a model-specific repair. Do not try to bend the hinges.
Keep a record|Log the affected corner and model. Monitor the appliance temperature and address any cooling problem promptly.`,
 `gasket|Flexible strip sealing the door.
contact surface|Area where the seal presses against the cabinet.
hinge|Pivot supporting the door.
lip|Thin flexible edge of a seal.
misalignment|Parts no longer meeting evenly.`,
 `The entire door sags. What now?|Get qualified help|Pull it upward
What might keep a good seal open?|Protruding drawer|An empty shelf
Where should you check for crumbs?|Fold near the gap|Compressor
What should you wipe?|Seal and cabinet face|Seal alone
A split remains after cleaning. What next?|Arrange repair|Heat the seal`);
 lesson('purifier','Maintain a room air purifier',care,'EPA · Air cleaners in the home',/air purifier/,'Model instructions|Disposal bag|Matching filter',
 'M80 19h26v62H80z M147 19h38v62h-38z M226 19h26v62h-26z M51 50h20m-7 -6 7 6 -7 6 M263 50h25m-7 -6 7 6 -7 6 M154 27l9 45 8 -45 8 45','Follow the marked airflow through each layer',
 `Map the stages|Use the manual to list the prefilter, particle filter and any carbon layer. Check the part number, airflow direction and care instructions for each stage.
Stop the fan|Switch off and unplug with dry hands. Wait for motion to stop. Never open electrical compartments or handle filters contaminated by hazardous dust or mold. Seek specialist help for contamination.
Preserve the order|Photograph the stack before removal. Bag spent disposable media without shaking. Clean only parts explicitly marked washable and allow them to dry fully.
Install the filter|Remove shipping wrap from new media. Return each layer in sequence with arrows aligned to the marked airflow. Check the frame seats flat and the cover locks.
Check operation|Keep all plastic wrapping away from children. Clear the intake and outlet. Reconnect power and run briefly. Stop for rubbing or unusual noise. Reset the indicator only after completing the required maintenance.
Plan the next check|Record the part code, date and next check per the manual. Inspect sooner under heavy use. Continue addressing the source of indoor pollution.`,
 `prefilter|First layer that catches coarse dust.
particle filter|Layer capturing airborne particles.
carbon layer|Media that can capture some gases.
airflow|Direction air moves through the unit.
intake|Opening drawing room air inside.
indicator|Light or display calling for attention.`,
 `The fan is still turning. What now?|Wait after unplugging|Open the unit
Which stage catches larger dust first?|Prefilter|Outlet
Which parts can be washed?|Only approved washable parts|All particle filters
What comes off new media?|Shipping wrap|Frame seal
When to reset the indicator?|After required care|Before checking`);
 lesson('bathfan','Clean a bathroom exhaust fan cover',care,'Broan-NuTone · Fan maintenance',/(bath(room)?|exhaust).*fan.*(cover|grille|clean)|clean.*bath(room)?.*fan/,'Soft brush|Dry cloth',
 'M60 20h220 M102 20v57h136V20 M125 31v35m15 -35v35m15 -35v35m15 -35v35m15 -35v35m15 -35v35m15 -35v35','Clean only the accessible grille face',
 `Identify the grille|Find the bathroom exhaust fan model. Check for a light, heater or humidity sensor. This lesson covers dry surface cleaning with the grille in place.
Check safe access|Work only from a dry floor within easy reach. A wall switch alone is insufficient. Isolate power at the breaker per the manual and prevent restart. Stop if unsure of isolation, if a ladder is needed or if water is present.
Inspect before cleaning|Let the unit cool. Look for loose trim, staining or rust. Refer damage or suspected leaks for service. Keep the housing closed.
Remove surface dust|If the manual permits, use a soft dry brush across the grille face. Collect loose lint with a dry cloth. Keep tools outside the slots. Never spray liquid overhead.
Check ventilation|Once clear and dry, restore power per instructions. Run the fan and listen for scraping or vibration. Switch off and request service for abnormal operation.
Track moisture|Note whether condensation persists after normal use. Persistent moisture warrants a ventilation assessment even when the grille looks clean.`,
 `grille|Slotted cover over the fan.
humidity sensor|Device that detects moisture in the air.
breaker|Electrical panel switch protecting a circuit.
housing|Enclosure holding the fan and motor.
lint|Loose fibers and dust.
condensation|Water droplets forming on cool surfaces.`,
 `The cover is out of reach. What now?|Arrange help|Stand on the sink
Which part is within scope?|Grille face|Motor
Rust and staining appear. What next?|Request inspection|Paint over them
Which method keeps moisture out?|Dry brushing|Spray cleaner
What if the fan scrapes?|Stop and request service|Run it longer`);
 lesson('descale','Descale a coffee maker',care,'Nespresso · Descaling guidance',/descal.*(coffee|espresso|nespresso|keurig)|(coffee|espresso|nespresso|keurig).*descal/,'Approved descaler|Collection vessel|Fresh water',
 'M82 83V15h120v27h-45v41z M176 42v10m17 -10v10 M167 60h35v23h-35z M210 83h50V25h-38v58','Use a vessel sized for the cycle',
 `Look up the cycle|Match the model to its descaling instructions. Identify approved descaler, dilution, rinse count and vessel capacity. A cleaning cycle may target coffee oils instead of mineral scale.
Avoid burns and chemical exposure|Read the product label. Never mix cleaners. Use vinegar only if the maker specifies it. Wear label-required protection. Keep children away. Avoid hot discharge and never open a pressurized brewer.
Set up the machine|Start with the brewer cool as instructed. Remove grounds or capsules. Follow model directions for the reservoir filter. Place the specified stable container under all active outlets.
Run the program|Prepare the exact solution per label and manual. Select the descaling program and follow prompts. Monitor the vessel. Pause only as instructed and handle collected liquid when safe.
Complete every rinse|Empty and rinse the reservoir as directed. Wash the collection vessel. Use fresh water for every required rinse. Never drink the discharge. Do not brew until all rinses finish and normal mode returns.
Save the interval|Restore the filter as directed. Record the product and next check. If the warning persists, consult support before using the machine.`,
 `descaler|Product that removes mineral buildup.
dilution|Specified proportion of concentrate and water.
vessel|Container that catches discharged liquid.
scale|Hard deposit left by minerals in water.
reservoir|Tank supplying the brewer.
discharge|Liquid coming from the machine.`,
 `The product is unfamiliar. What first?|Check approval and label|Mix with another cleaner
What does descaling target?|Minerals|Coffee grounds
Where should the vessel go?|Under active outlets|Behind the machine
Which concentration should you use?|Specified dilution|Double strength
When can brewing resume?|After all rinses and normal mode|After solution empties`);
 lesson('drafts','Find and seal window drafts',season,'DOE · Air sealing guide',/window.*(draft|draught|seal|weatherstrip)|(draft|draught).*window/,'Tissue|Tape measure|Removable tape',
 'M106 10h128v78H106z M117 20h106v57H117z M117 48h106 M171 28v38m-6 -6 6 6 6 -6 M68 36h34l-7 -6m7 6 -7 6','Fixed frame outside • moving sash inside',
 `Map the edges|On a breezy day close and latch the window normally. Hold a tissue near the sash and then the fixed frame. Mark where it flutters. Cold glass alone can feel like a draft.
Preserve escape and drainage|Work indoors from the floor. Never use a flame. Leave weep holes, ventilation openings and emergency exits clear. Stop for wet wood, damaged paint or unknown lead status on older paint.
Classify the joint|Keep children away and stay inside. Open the window only if safe to identify the moving seam. Use compatible weatherstripping for a moving joint. Consider interior caulk only for an appropriate fixed gap.
Test a short section|For an approved adhesive strip, clean and dry the contact area. Test a short piece for compression and smooth travel before cutting to length. Follow the product directions for adhesion.
Verify operation|Open, close and lock the window. Remove any strip that interferes. Repeat the tissue check in similar wind. A fixed gap needing repair should be logged separately.
Document the result|Note which edge improved. Ask for a professional assessment if a gap persists or water enters.`,
 `sash|Part that holds the glass and may move.
weep holes|Small openings allowing water to drain.
weatherstripping|Flexible seal for moving edges.
caulk|Flexible filler for suitable stationary joints.
compression|How far a seal flattens when closed.
draft|Unwanted air entering through a gap.`,
 `A small drainage hole is visible. What next?|Keep it open|Fill it
What can show air movement?|Tissue|Glass color
Which joint takes flexible weatherstripping?|Moving sash|Wall crack
Why test a short sample?|Check travel and fit|Measure wind speed
The window will not lock. What now?|Remove the obstruction|Leave it stuck`);
 lesson('gutters','Inspect gutters and downspouts from the ground',season,'DOE · Foundation drainage',/gutters?|downspouts?/,'Binoculars|Site sketch',
 'M51 14h183v13H51z M214 27v43l48 13h37 M232 27v31l36 13h31 M68 27v58h127 M277 47l23 9 -11 -13','Follow runoff away from the foundation',
 `Sketch the route|From ground level mark each gutter, downspout and discharge point on a sketch. Identify where runoff should travel away from the foundation.
Stay clear of hazards|Use daylight and stable ground. Avoid ladders, roof edges, power lines, falling debris and storms. Stay well away from any downed line and report it immediately. Observe rain only from a protected indoor location.
Inspect dry sections|Use binoculars to look for sagging runs, separated joints, loose brackets and streaks below the roof edge. Note anything you cannot see.
Follow the water|From indoors during rain, mark overflow and leaking seams. After weather clears, check for erosion or pooling near each outlet without entering standing water.
Prioritize findings|Report loose overhead sections promptly and keep people away. Request service for overflow, missing extensions or discharge against the building.
Log the inspection|Record the affected wall and outlet with photos. Keep cleaning tasks open unless cleaning was actually performed. Recheck after repairs and rain.`,
 `gutter|Channel collecting water along a roof edge.
downspout|Pipe carrying roof water downward.
runoff|Water flowing off a surface.
foundation|Building base that transfers loads to ground.
brackets|Supports holding a gutter in place.
erosion|Soil worn away by flowing water.`,
 `Thunder starts. Where should you be?|Sheltered indoors|Below the eaves
What carries water down the wall?|Downspout|Roof ridge
What can indicate weak support?|Sagging run|Dry outlet
What may indicate poor drainage?|Pooling by the foundation|Dry walkway
A section hangs loose. What now?|Keep people clear and report|Tug it down`);
 lesson('spigot','Check outdoor faucets and hose connections',season,'EPA · Outdoor leaks',/spigot|hose bib|outdoor (tap|faucet)|garden hose/,'Matching hose washer|Dry cloth|Bucket',
 'M90 10v78 M90 34h99v21h-23V46H90 M135 34V17m-21 0h42 M164 63h27v5h-27z M159 77h37v10h-37z','Flat washer sits inside the hose coupling',
 `Locate the drip|Find the hose bib, handle stem and hose coupling. Note the first wet point. A drip at the stem needs a different repair than one at the coupling.
Release pressure|Work only on intact plumbing when free of frost. Avoid testing if freeze damage is possible. Close the faucet and open the nozzle in a safe direction until flow stops. Stop for a stuck valve, cracked wall pipe or trapped pressure.
Inspect the washer|Unscrew the depressurized hose by hand. Look inside the coupling for a missing, hard or split flat washer. Leave the faucet’s backflow device in place.
Reseat the connection|Remove loose grit. Fit one matching washer flat in its recess. Start the coupling straight and turn by hand. Stop if threads resist or the pipe moves.
Test gradually|Secure the open nozzle over a bucket before slowly restoring flow. Watch the handle, wall and connection. Shut off and release pressure again. Seek service for persistent leakage or water at the wall.
Record the outcome|Note whether the leak followed the hose or stayed at the faucet. Schedule repair if uncertain. Store the hose per seasonal guidance.`,
 `hose bib|Outdoor faucet with a threaded outlet.
stem|Shaft beneath the faucet handle.
coupling|Connector at the hose end.
nozzle|Device controlling flow at the free end.
backflow device|Fitting that helps prevent reverse flow.
recess|Shallow seat for a sealing ring.`,
 `Water still sprays from the nozzle. Disconnect now?|Wait for pressure to release|Unscrew immediately
What is just below the handle?|Stem|Hose washer
Which fitting stays in place?|Backflow device|Split hose washer
How many matching washers are needed in this coupling?|One|Two stacked
Water appears at the wall. What now?|Shut off and seek service|Tighten hose further`);
 lesson('sprinklers','Check sprinkler coverage',season,'EPA · Sprinkler spruce-up',/sprinkler (coverage|heads?|zones?)|irrigation/,'Zone sketch|Pencil',
 'M66 80a61 61 0 0 1 122 0 M152 80a61 61 0 0 1 122 0 M127 80l-33 -44m33 44 33 -44m53 44 -33 -44m33 44 33 -44 M55 85h230','Map each spray arc and where it lands',
 `Draw the zones|For landscape irrigation only, match each controller zone to a planting area. Mark paths, buildings and visible heads on a simple plan. Check local watering restrictions first.
Avoid active equipment|Leave fire sprinklers alone. Check automatic start times before approaching landscape equipment. Stay on dry stable ground away from wiring, rising heads and spray. Stop for flooding or damaged controls. Never adjust a pressurized head.
Run one zone|Use the normal controller test mode if allowed. Observe from the side in calm weather. Mark heads that do not rise, bubble at the base or spray in the wrong direction.
Compare the arcs|Sketch each spray arc. Note missed strips, water striking walls or pavement, misting and runoff. Record when pooling starts instead of extending the run.
End the test|Stop the zone and confirm flow ends. Restore the original schedule. Report continued flow or broken lines promptly. Arrange repairs before adding watering time.
Verify changes|Repeat the same short check after repairs. Compare dry spots and overspray on your sketch. Visual coverage alone cannot measure delivery volume.`,
 `irrigation|System delivering water to planted areas.
controller|Device scheduling watering.
zone|Group of sprinklers running together.
heads|Outlets that distribute water.
arc|Angle swept by a spray pattern.
overspray|Water landing outside the target area.`,
 `A head is spraying sideways. Touch it now?|Stop the zone first|Turn it under pressure
What runs together?|Heads in one zone|Every nearby system
How many zones should you observe at once?|One|All
What is water reaching the sidewalk?|Overspray|A dry spot
Water continues after shutdown. What now?|Report the fault promptly|Add watering time`);
 lesson('trim','Inspect exterior paint and trim',season,'EPA · Lead exposure prevention',/exterior.*(paint|trim)|peeling paint/,'Camera|Wall sketch',
 'M107 10h126v69H107z M118 21h104v46H118z M96 79h148v9H96z M131 78l8 -7 9 8 7 -4 M76 55l25 20 -3 -10','Look closely at joints and lower corners',
 `Map the exterior|From stable ground identify trim, sill ends and joints on each visible wall. Use camera zoom to inspect higher areas. Give each photo a location.
Leave paint intact|In US homes built before 1978 or of unknown age, assume lead paint unless testing rules it out. Never scrape, sand, probe, pressure wash or collect chips for this inspection. Keep children and pets away from debris and seek lead-safe help.
Read the surface|Photograph peeling edges, blistering, open joints and dark streaks. Take one wide view and one detail from the same safe location.
Look for moisture clues|Compare damage with nearby gutters, splash zones and horizontal ledges. Note swelling or separation without touching. A stain alone cannot confirm decay.
Route the repair|Request qualified assessment for deteriorated paint, loose trim or suspected moisture entry. Keep clear of overhead hazards. Resolve water sources before planning a finish.
Build a baseline|Save the wall direction, date and photos. Compare after rain from a protected location. Leave repairs open until the cause and damaged material are addressed.`,
 `trim|Boards finishing edges and openings.
sill|Lower horizontal part of a window opening.
joints|Places where two materials meet.
blistering|Raised bubbles in a finish.
decay|Breakdown of material such as wood.
splash zones|Areas regularly hit by bouncing water.`,
 `Old paint is flaking. What first?|Keep clear and seek lead-safe help|Scrape a sample
How can you view high trim?|Camera zoom from ground|Climb a ledge
Which photos help locate damage?|Wide view and detail|Detail alone
Does staining prove decay?|No|Yes
What comes before repainting?|Resolve moisture entry|Hide the stain`);
 lesson('rain','Trace moisture after rain',season,'EPA · Moisture and mold',/rain.*(moisture|leak|water)|moisture.*rain|water intrusion/,'Camera|Room sketch',
 'M63 45l76 -34 76 34 M78 40v46h122V40 M116 86V54h43v32 M222 16l-10 16m31 -16 -10 16m32 -16 -10 16 M213 51v23l36 11','Match indoor marks to the outside wall',
 `Record the timing|From a safe dry area note when rain began, wind direction and when dampness appeared. Mark the affected wall and nearby openings on a room sketch.
Recognize danger|Stay out of standing water and areas with wet electrical equipment, sagging ceilings, sewage or suspected structural damage. Seek urgent professional help. Never enter a flooded space to investigate or touch electrical controls in a wet area.
Map the evidence|Photograph the visible stain with a nearby landmark. Mark the highest visible damp point and the lower edge. Avoid touching mold or opening walls.
Compare outside|After conditions are safe, look from the ground for overflow, pooling or gaps near that location. Water may travel along framing. Record clues without assuming the entry point.
Act promptly|Report intrusion immediately. Start safe drying immediately. Aim to dry clean-water damage fully within 24–48 hours to limit mold. Seek professional help for hidden, contaminated, extensive or recurrent moisture.
Recheck after repair|Repeat photos from the same spot after the next rain. Track whether the boundary grows. A dry surface alone cannot confirm the cavity is dry.`,
 `dampness|Moisture present on or in a surface.
landmark|Fixed feature used to locate a mark again.
mold|Fungal growth favored by moisture.
framing|Structural members inside a wall or roof.
intrusion|Water entering the building.
cavity|Hidden space inside a wall or ceiling.`,
 `The ceiling is sagging. What next?|Stay out and get urgent help|Stand underneath
Which detail helps compare storms?|Wind direction|Paint brand
What helps repeat a photo?|Fixed landmark|Moving object
Is the stain always at the entry point?|No, water travels|Yes
When should drying be addressed?|Promptly|After another storm`);
 return lessons;
})();
if(typeof module!=='undefined')module.exports=fieldLessons;
