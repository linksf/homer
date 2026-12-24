'use strict';
// One source for the lesson, both handouts and the shopping review.
const repairLessons=(()=>{
 const lead=['EPA · Lead-safe renovation','https://www.epa.gov/lead/lead-safe-renovations-diyers'];
 const latch=['Schlage · Latch alignment','https://www.schlage.com/en/blog/product_updates/door-wont-latch.html'];
 function lesson(title,trade,sources,video,supplies,topics,questions){
   const chapters=topics.map(([title,a,b,c,d])=>({title,parts:[[a,b],[c,d]]}));
   const items=supplies.map(s=>s.split('|'));
   function question([topic,prompt,answer,b,c,why],i){
     const options=[b,c],at=(i+title.length)%3;options.splice(at,0,answer);
     return [topic,prompt,options,at,why,i<3];
   }
   const qs=questions.map(question);
   return {title,chapters,shop:[['Tools and supplies',...items.map(([name])=>name)]],
     order:items.map(([name,u])=>[name,u||'each',1]),checks:qs.slice(0,2),quiz:qs.slice(2),
     sources,videos:[[video[0],'https://www.youtube.com/watch?v='+video[1]]],
     review:{version:1,owner:'Homer Skills editorial team',trade,professionalApproval:null,editorialApproval:null,
       rights:'Original text and diagrams. External video linked only.',alternative:'Written steps and described diagrams'}};
 }
 return {
 patch:lesson('Patch a drywall hole','Drywall repair',
   [lead,['Home Depot · Drywall repair','https://www.homedepot.com/c/ah/how-to-patch-and-repair-drywall/9ba683603be9fa5395fab90db38ddbf']],
   ['Ask This Old House · Patching drywall','PLGmTzEGSIY'],
   ['Safety glasses','Drop cloth','Self-adhesive drywall patch','Joint compound|tubs','Flexible taping knife','Sanding sponge','Drywall primer|cans','Matching paint|cans'],
   [
    ['Choose the repair','Check the edges','This method covers a small hole in dry, sound, paper-faced drywall. Measure across the widest damage. Use filler for a nail dent and a self-adhesive repair patch for a hole within its printed limit.',
     'Stop before disturbing paint','For US homes built before 1978 or of unknown age, assume lead until ruled out. Do not disturb suspect paint. Stop for suspect asbestos, dampness, mold, loose board, exposed services or a fire-rated assembly. Get qualified help.'],
    ['Prepare a sound border','Protect the area','Move furniture, cover the floor and wear eye protection. Follow the compound label for ventilation and dust protection. Keep children and pets away. Avoid cutting into the cavity.',
     'Check the fit','Remove only loose crumbs from the surface. Wipe the intact border and let it dry. Hold the patch over the hole with its backing on. Its adhesive needs solid wall on all sides.'],
    ['Bridge the hole','Seat the patch','Peel the backing. Center the patch and press outward along its edges to remove bubbles. If the edge lifts, stop and correct the dusty or damaged backing surface.',
     'Cover the mesh','Use the flat side of a flexible knife to spread a thin layer of compatible joint compound over the patch. Draw compound onto the surrounding wall. Wipe the blade between passes.'],
    ['Blend the edges','Feather outward','Let the first coat dry as directed. Apply the next thin coat over a wider area. Tilt pressure toward the outer edge of the blade so the compound tapers into the wall.',
     'Check with side light','Shine a lamp across the dry patch. A shadow at the edge means a ridge. Use a damp sponge if the compound allows it, or follow its dust-control directions for light smoothing. Keep the mesh covered.'],
    ['Prime and inspect','Equalize absorption','Remove residue, let the surface dry and prime the repair with a compatible drywall primer. After the stated drying time, apply matching paint and sheen. Keep the product details for touch-ups.',
     'Read the result','A dull spot may need more primer and a uniform finish coat. Visible mesh needs more compound before painting. A soft or repeatedly cracking patch needs investigation before another repair.']
   ],[
    [0,'A patch site feels damp. What comes first?','Find and correct the moisture source','Seal the water in','Use extra mesh','A damp panel can lose strength. Resolve the leak and assess the board first.'],
    [2,'The adhesive lands on torn paper all around. What now?','Stop and choose a repair with sound support','Press harder','Hide it with paint','A patch needs sound material on every edge.'],
    [0,'The wall has unknown 1960s paint. What should you do?','Pause for a lead assessment','Sand a sample indoors','Cover the floor and sand','Disturbing older paint can spread hazardous lead dust.'],
    [1,'How do you choose patch size?','Check the damage span and required overlap','Use the smallest patch in the kit','Match the blade width','The adhesive border must reach intact drywall within the product limits.'],
    [2,'What helps keep the patch flat?','Press out bubbles before coating','Leave the backing in place','Build one thick mound','Seat the adhesive before covering it with thin coats.'],
    [3,'A lamp shows a ridge. How do you blend it?','Taper a wider coat','Build up the center','Expose the mesh','A wider, thinner edge softens the transition into the wall.'],
    [4,'Why prime a dry patch?','Even out absorption','Harden wet filler','Hold loose mesh','Primer reduces differences between compound and the old finish.']
   ]),
 studs:lesson('Find studs and hang heavy items','Carpentry and structural mounting',
   [['Zircon · Detection limits','https://www.zircon.com/wp-content/uploads/2018/02/69336B-A100-Inst_Amzn.pdf#page=1'],['Home Depot · Heavy mirrors','https://www.homedepot.com/c/ah/how-to-hang-a-heavy-mirror/9ba683603be9fa5395fab9014dac338b'],lead],
   ['Zircon · Edge-finding demonstration','rzYkyBsYXA0'],
   ['Stud finder','Pencil','Painter’s tape|rolls','Level','Tape measure','Safety glasses','Rated mounting kit','Drill and specified bit'],
   [
    ['Match the load to the wall','Know the full weight','For a fixed framed item on drywall over wood studs, include the frame and all attachments. Check the item and mounting kit instructions for weight, fastener pattern, substrate and required supports.',
     'Know when to get help','Never drill into suspect lead paint or asbestos. Use an installer for uncertain framing, unknown coatings, concealed services, overhead or moving loads, grab bars or anything that could injure someone if it falls. A stud finder cannot prove a wall is safe to drill.'],
    ['Map both edges','Set up the detector','Read the scanner instructions. Check the battery and select the mode for your wall. For a typical edge finder, calibrate flat against a clear area and slide slowly sideways without lifting.',
     'Compare both passes','Mark the first edge on tape. Start beyond the suspected stud, recalibrate if required and scan back. Mark that edge too. The midpoint is a candidate center. Repeat above and below.'],
    ['Rule out hidden hazards','Look beyond a beep','Pipes, ducts and blocking can look like studs. Check both sides of the wall, service paths and available plans. An inconsistent pattern, electrical warning or nearby plumbing needs professional verification.',
     'Before any penetration','Never use a missing wire alert as clearance. Have hidden services located and electricity, gas and water safely isolated as applicable before drilling. Stop at any unknown obstruction or protective plate.'],
    ['Lay out the mounting points','Transfer the pattern','Use the bracket template to mark all required centers. Level it and confirm every required fixing lands in verified support. If the centers miss, use a different approved system or get an installer.',
     'Fit the hardware','With the area confirmed safe, wear eye protection. Follow the kit for pilot diameter, depth and fastener type. Secure each point evenly. Stop if a screw spins or the wall compresses.'],
    ['Seat and check the item','Lift together','Clear the landing area. With a helper supporting the item, engage both sides of the hanger and fit any locking clips. Confirm engagement visually before easing the load onto the support.',
     'Watch for movement','Keep people clear underneath. If you see separation, rotation or cracking, safely unload with help and have the attachment assessed. Recheck after installation per the hardware instructions.']
   ],[
    [0,'Can a stud signal alone clear a drilling point?','No, services can look like framing','Yes, if it repeats','Yes, with a new battery','Verify the substrate and hidden services independently.'],
    [2,'The scanner reports a live wire. What next?','Stop and get qualified help','Drill just beside it','Switch to deep scan and proceed','A warning requires safe isolation and professional verification of the route.'],
    [2,'A bit encounters an unexpected metal plate. What now?','Stop and have it identified','Change to a metal bit','Increase the pressure','The plate may protect a pipe or cable. Never drill through it.'],
    [1,'How does an edge finder suggest a center?','Mark edges from opposite directions and halve the gap','Use the first beep','Guess from an outlet','Compare both boundaries and repeat at another height.'],
    [0,'Which load matters?','The complete mounted weight','The empty frame alone','Only the hardware weight','The approved system must support everything hung on it.'],
    [3,'A required mounting hole misses the stud. What works?','Change to an approved layout','Skip that fixing','Use a longer screw in empty space','Every required point must meet the specified support pattern.'],
    [4,'What should happen before releasing the item?','Confirm every hanger and lock is engaged','Bounce it to test strength','Remove the locking clips','Use a helper and verify engagement before transferring weight.']
   ]),
 door:lesson('Realign a door','Carpentry',
   [latch,['Home Depot · Interior door repair','https://www.homedepot.com/c/ah/how-to-fix-an-interior-door/9ba683603be9fa5395fab9016815bceb'],lead],
   ['Ask This Old House · Diagnosing a sticking door','yhS0-WJN19Q'],
   ['Door wedge','Correct hand screwdriver','Painter’s tape|rolls','Pencil','Flashlight','Matching hinge screws|packs'],
   [
    ['Identify the problem','Try the handle first','Work on a light interior swing door with ordinary butt hinges. Operate the latch with the door open. If the bolt sticks even here, service the latch before adjusting the frame.',
     'Protect the opening','Keep another way out and keep hands clear of the hinge side. Stop for fire doors, heavy or glazed doors, cracked frames, sudden structural movement or a blocked escape route. Leave those to a professional.'],
    ['Read the gaps','Compare the reveal','The reveal is the gap around the slab. Close the door slowly without forcing it. A widening top gap toward the handle plus rubbing low on that side suggests sag.',
     'Locate the contact','If the finish is sound, put removable tape on the strike plate. Leave suspect paint undisturbed. Bring the latch lightly against it to see where it meets the opening. Note whether the mark sits high or low. Check for loose hinges before changing the strike.'],
    ['Stabilize the hinges','Support the door','Open the door just enough to reach the screws. Place a wedge under its free edge to support the weight without forcing it up. Keep the hinges attached and fingers out of the gap.',
     'Tighten by hand','Start at the top hinge. Use a matching driver to snug loose screws on the frame and slab until the leaf sits flush. Check the others. Stop at stripped holes, split wood or a bent leaf.'],
    ['Check the latch position','Test one change','Remove the wedge. Swing slowly and compare the reveal to your first observation. Repeat the tape check. If the door swings freely and catches cleanly, leave the strike in place.',
     'Adjust only within the slots','If an adjustable strike has factory slots, mark its original position, loosen just enough to shift toward the latch mark, then tighten. Keep full engagement. Get help if cutting or drilling would be needed.'],
    ['Verify free movement','Test from both sides','Remove tape. Open and close several times using the handle alone. Check that the latch holds against a gentle push and releases easily without lifting the slab.',
     'When the rub returns','A seasonal tight spot may track humidity. Record the contact point and date. Recurring sag, failed screws or changing gaps across several doors warrant inspection before removing any wood.']
   ],[
    [0,'The door is labeled fire-rated. What now?','Use a qualified door specialist','Remove the closer','Plane the top','Rated assemblies must keep their protective function.'],
    [2,'A top screw turns without gripping. What next?','Keep the door supported and arrange repair','Keep tightening','Remove the hinge','A stripped fixing cannot reliably carry the door.'],
    [0,'A door suddenly jams beside new frame cracks. What is safest?','Arrange an inspection and keep exits clear','Force it shut','Cut the frame','Sudden distortion may indicate movement beyond the hinges.'],
    [1,'Where can you see latch contact?','On removable tape over the strike','On the hinge pin','On the threshold','The strike mark shows which direction is out of line.'],
    [2,'What is the first correction for a loose hinge?','Support the door and snug its screws','File the strike','Remove the latch','Restoring support may bring the latch back into position.'],
    [3,'The latch now fits cleanly. What next?','Leave the strike alone','Enlarge the hole','Lower the strike','Test before making another change.'],
    [4,'Which result shows success?','It holds and releases without lifting','It only catches when slammed','It stays shut through friction','A working latch engages and releases with ordinary handle pressure.']
   ]),
 knob:lesson('Replace a doorknob or lock','Locksmith and egress hardware',
   [['Schlage · Installation videos','https://www.schlage.com/en/home/support/install-videos.html'],latch],
   ['Home Depot · Replacing door hardware','ZxWQDOzW7S4'],
   ['Door wedge','Tape measure','Hand screwdriver','Compatible knob or privacy lock set','Parts tray','Privacy release tool'],
   [
    ['Choose the function','Match how the room is used','This swap covers existing bored interior doors. Passage knobs always turn. Privacy locks suit bedrooms and baths and include an outside emergency release. Check which side locks before installing.',
     'Preserve a way out','Keep the door wedged open. Stop if removal could disturb suspect paint. Never fit hardware that traps an occupant. Get professional advice for fire doors, exterior security, required exits, powered locks, unusual mortise cases or any changes to the holes.'],
    ['Measure before buying','Find the backset','Measure from the edge of the door to the center of the large face hole. Common US backsets are 2⅜ and 2¾ inches. Confirm yours on the new kit and set the adjustable latch as directed.',
     'Check the other dimensions','Compare slab thickness, face and edge bore sizes, latch faceplate shape and strike location with the kit template. Photograph the old arrangement. Stop if the kit calls for cutting.'],
    ['Remove the old set','Support both halves','With the door secured open, support the outer knob and remove the interior mounting screws. For concealed screws, use the maker’s release instructions. Keep all parts together.',
     'Fit the latch','Slide the halves apart and remove the edge screws and old latch. Insert the new latch so its sloping face meets the strike as the door closes. Fit the faceplate flush using the supplied screws.'],
    ['Assemble and test open','Align the spindle','Feed the outer spindle through the latch. Seat the inside assembly with any privacy control inside the room. Start both screws by hand and alternate small turns until snug.',
     'Exercise every function','With the door still open, turn both knobs. Confirm the bolt retracts fully and springs out. Test inside release and outside emergency access. Stop if anything sticks or the release fails.'],
    ['Check the closed fit','Make a gentle first close','Fit the compatible strike per the kit. Keep the lock unlocked. With a helper on the other side, close gently. Check latch engagement and reopening from both directions.',
     'If the handle binds','If the handle binds while open, recheck spindle alignment and even screw tension. If it binds only when shut, check door alignment. Store the emergency tool where responsible adults can reach it outside.']
   ],[
    [0,'How should the door be held during the swap?','Wedged open','Locked shut','Free to swing','Keeping it open prevents entrapment and protects the hardware.'],
    [2,'The faceplate needs a larger cutout. What now?','Stop and get a compatible kit or installer','Force it into place','Leave out the screws','An incompatible latch can jam and prevent escape.'],
    [3,'The emergency release fails with the door open. What next?','Keep it open and correct the fault','Try locking it shut','Hide the tool','Never close a door on an unverified release mechanism.'],
    [1,'What is the backset?','Door edge to center of face bore','Width of the jamb','Door thickness','Backset aligns the spindle with the latch.'],
    [0,'Which function suits a closet with no lock?','Passage','Privacy','Keyed entry','A passage knob turns freely from either side.'],
    [2,'Where does the latch bevel face?','Toward the strike on closing','Away from the strike','Always upward','The strike presses the slope inward as the door closes.'],
    [4,'It binds only with the door closed. Check what first?','Door and strike alignment','Finish color','Emergency tool length','Free movement when open points to contact at the frame.']
   ]),
 caulk:lesson('Recaulk a bathroom','Wet-area sealing',
   [['GE Sealants · Tub joints','https://gesealants.com/projects-howtos/how-to-recaulk-your-bathtub-for-a-fresh-mold-free-finish/'],['GE Sealants · Product guidance','https://gesealants.com/frequently-asked-questions/']],
   ['GE Sealants · Bathtub technique','0Hsk4t2U9mE'],
   ['Compatible bathroom silicone|tubes','Caulk gun','Plastic scraper','Painter’s tape|rolls','Lint-free cloths|packs','Tooling paddle','Safety glasses','Protective gloves|pairs'],
   [
    ['Inspect the seam','Choose the right joint','Look at the flexible joint where a bathtub meets the surround. Small gaps and peeling edges can admit water. Identify intentional drainage gaps and weep holes from the installation instructions. Keep them open.',
     'Check behind the failure','Stop for soft walls, leaks, loose tile, mold, suspect old caulk or movement. Ask a professional to assess the underlying damage. Ventilate and use the eye and hand protection specified on the product. Never mix cleaners.'],
    ['Match the sealant','Read the tube','Choose a bathroom sealant rated for both surfaces and repeated water exposure. Confirm adhesion to acrylic, stone or other sensitive finishes. Check the use-by date, allowed joint range and time before water contact.',
     'Estimate the run','Measure each seam and add the lengths. Use the label coverage for your planned bead size in the caulk calculator. A wider bead uses more material. Ask the maker about backing for deep joints.'],
    ['Make a clean bond','Lift old sealant','Start at a loose end, lift with a plastic scraper and pull along the seam. Keep the tool shallow to protect the finish and waterproof layer. Remove remaining film with a surface-approved product.',
     'Clean and dry','Follow the cleaning directions for the sealant and substrate. Remove cleaner residue and allow the entire joint to dry. Mask both sides if desired, leaving room for the bead to contact both surfaces.'],
    ['Lay a continuous bead','Control the flow','Fit the tube, open the nozzle to the intended bead width and break the inner seal as instructed. Practice on scrap. Keep the tip at a consistent angle and move steadily while squeezing gently.',
     'Smooth before skinning','Work in short sections. Release gun pressure at the end of each pass. Use an approved finishing tool before a skin forms, pressing the bead against both sides. Remove tape while the sealant is wet.'],
    ['Protect the cure','Set a reminder','Record the finish time and the label’s water-ready interval. Keep the joint dry and undisturbed until the specified interval has passed under actual room conditions. Surface dryness alone is unreliable.',
     'Inspect the edges','Look for holes or peeling where the bead meets either surface. Follow the maker’s repair directions. When cured silicone separates, remove the failed section and correct contamination or movement before resealing.']
   ],[
    [0,'Tile moves when you press near the joint. What now?','Stop and have the backing inspected','Use a thicker bead','Seal the drainage slots','Sealant cannot support a loose surround or repair hidden damage.'],
    [2,'Two cleaners are on hand. How should you use them?','Use only a compatible product as labeled','Mix them to save time','Apply both to a wet joint','Mixing cleaners can create harmful fumes. Follow one approved cleaning method.'],
    [0,'A gap is marked as a weep opening. What should you do?','Keep it clear','Seal it completely','Pack it with filler','A designated opening allows trapped water to drain.'],
    [1,'What determines feet per tube?','Bead dimensions and label coverage','Tile color','Length of the gun','A larger bead consumes more sealant along the same run.'],
    [2,'What makes a suitable bonding surface?','Clean, dry and free of old film','Damp and dusty','Covered in peeling silicone','Residue and moisture can prevent adhesion.'],
    [3,'When do you smooth a bead?','Before it skins over','After it fully cures','The next day','Tool during the working interval so both edges make contact.'],
    [4,'When can water touch the new seal?','After the specified water-ready interval','When it looks glossy','As soon as tape is off','Use the product’s timing for the actual conditions.']
   ]),
 drain:lesson('Unclog a drain','Plumbing',
   [['Poison Control · First aid','https://www.poison.org/first-aid-for-poisonings'],['Poison Control · Drain cleaners','https://www.poison.org/articles/whats-in-drain-cleaner'],['Home Depot · Sink plunging','https://www.homedepot.com/c/ah/how-to-clear-sink-drains-with-a-plunger/9ba683603be9fa5395fab908566771c']],
   ['Ask This Old House · Mechanical drain clearing','LpDLynrXln8'],
   ['Splash goggles','Protective gloves|pairs','Shallow basin','Towels|packs','Plastic hair removal tool','Flat cup sink plunger','Drain screen'],
   [
    ['Check the scope','Choose a single bathroom sink','Ask whether other fixtures drain normally. One slow basin often points to hair or soap near the stopper. Multiple slow fixtures, sewage, gurgling elsewhere or water rising in another drain need a plumber. Stop using water.',
     'Rule out chemicals','Ask everyone whether drain cleaner was used. If chemicals may remain, stop. Never plunge, add another product or open the trap. Warn a plumber about the product. For splashes, rinse immediately with running water (eyes 15–20 min, skin at least 15 min). Call Poison Control (US 1-800-222-1222). For breathing trouble call emergency services now.'],
    ['Prepare the basin','Check underneath','For a chemical-free sink, put on splash goggles and gloves. Look for corroded fittings, leaks or a loose trap. Do not plunge damaged plumbing. Place a shallow basin and towels below to reveal any drips.',
     'Expose the opening','Remove excess standing water carefully. Lift only a stopper designed to come out by hand. If a linkage holds it, follow the fixture instructions or leave it in place. Photograph how the parts sit.'],
    ['Clear visible hair','Lift rather than push','Pull loose hair from the stopper. On compatible drains, insert a flexible plastic hair tool gently near the opening and withdraw slowly. Wipe debris into the trash. Stop at resistance and keep the tool intact.',
     'Test a little water','Try a small amount of water while watching below. If it drains freely, skip plunging. If it pools, stop the flow. Avoid boiling water, compressed air and improvised metal tools.'],
    ['Use a cup plunger','Seal the air path','If the sink and pipes are sound and the opening is accessible, cover the overflow with a damp cloth. Center a clean flat-bottomed sink plunger on the drain. Add just enough water to cover its lip.',
     'Control the strokes','Ease down slowly to expel air. Keep the rim sealed for a few gentle strokes, then lift carefully and check drainage. Stop for leaks or movement. If a short attempt fails, arrange service.'],
    ['Restore normal flow','Reassemble and check','Remove the overflow cloth. Refit the stopper and run the tap gradually. Open a partly filled basin while watching the trap for drips. Dry the cabinet and clean the tools.',
     'Prevent a repeat','Use a suitable hair screen and empty it regularly. If the sink slows again soon, record which fixtures are affected and call a plumber to find the deeper restriction.']
   ],[
    [0,'Someone may have poured in a drain opener. What now?','Stop and tell the plumber','Plunge harder','Add another cleaner','Trapped corrosive liquid can splash back or react with other chemicals.'],
    [2,'You see a drip under the sink. Should you plunge?','No, stop using it and arrange repair','Yes, with more pressure','Yes, after adding hot water','Pressure can worsen a leaking connection.'],
    [0,'Water backs up in the tub as the sink drains. What now?','Stop using water and call a plumber','Seal the tub outlet','Keep filling the sink','Several connected fixtures can indicate a larger blockage.'],
    [1,'What if the stopper resists lifting?','Check its linkage instructions','Pull with pliers','Snap the rod off','Many pop-up stoppers are mechanically retained.'],
    [2,'Where does removed hair belong?','In the trash','Back down the drain','In the overflow','Removing the mass keeps it out of the trap.'],
    [3,'Why cover the overflow briefly?','To keep pressure from escaping','To clean the faucet','To prevent evaporation','A sealed overflow helps the cup move water through the drain.'],
    [4,'How do you verify success?','Check drainage and inspect below for leaks','Leave the cloth in place','Listen only for noise','A free drain and dry fittings both matter.']
   ]),
 faucet:lesson('Fix a leaky faucet','Plumbing',
   [['Moen · Spout leaks','https://solutions.moen.com/Article_Library/Bathroom_Faucet%3A_Dripping_From_The_Spout'],['Moen · Cartridge instructions','https://assets.moen.com/shared/docs/instruction-sheets/ins744f.pdf']],
   ['Moen 1225 · Single-handle faucet example','OJIse2Hql2A'],
   ['Exact replacement cartridge','Matching retaining clip','Correct hand screwdriver','Approved cartridge tool','Parts tray','Safety glasses','Towel','Drain cover'],
   [
    ['Trace the drip','Find the first wet spot','Stay clear of water near electricity. If safe, dry the faucet and cabinet. With the tap closed, distinguish a few residual drops from a persistent spout drip. This example covers a confirmed clip-retained single-handle cartridge. A leaking supply line or base needs a different repair.',
     'Confirm you can isolate it','Locate both supply stops and the main shutoff. Stop for severe corrosion, active cabinet leaks, stuck valves or water near electricity. Call a plumber if you cannot isolate both supplies safely. Let hot parts cool.'],
    ['Identify the exact parts','Find the model','Use the supply tag, receipt or manufacturer identification guide. Confirm the cartridge number, replacement retainer, handle removal method and installation drawing. Similar-looking cartridges may seal differently.',
     'Prepare the workspace','Keep the model instructions beside you. Cover the drain, lay out a towel for parts and wear eye protection. Photograph handle position and label hot and cold orientation before removal.'],
    ['Isolate and verify','Close both stops','Close the hot and cold supplies gently according to the valve type. Open the faucet through both temperature positions to relieve pressure. Wait for flow to stop completely. If flow continues, leave the faucet assembled and call a plumber.',
     'Expose the retainer','Only with zero flow, follow the diagram to remove the handle fastener, handle and trim. Place parts in order. Confirm the exposed clip and stem match the instructions before proceeding.'],
    ['Replace the cartridge','Remove in sequence','Note the stem orientation. On the matching model, remove the retaining clip as directed. Use the specified tool to release and withdraw the cartridge. Stop if the valve body moves or a part is stuck. Protect the bore from scratches.',
     'Seat and secure','Inspect the bore, remove loose debris as directed and install the exact replacement in the prescribed orientation. Seat the retainer fully in its groove. Never restore water if the clip will not seat. Refit the trim and handle.'],
    ['Restore water gradually','Watch the connections','With the handle reinstalled in the closed position and clip fully seated, reopen both supplies slowly. Watch the faucet and cabinet for leaks. Follow the model’s flushing directions. Operate the handle cautiously from cold toward warm and check that direction is correct.',
     'Check again','Turn the faucet off, dry the spout and check for a persistent drip. Recheck below after use. Shut off supplies and get help for leaks, reversed temperatures or a loose handle assembly. Save the part number.']
   ],[
    [0,'A supply stop will not turn. What now?','Leave the faucet assembled and call a plumber','Force it with pliers','Remove the cartridge first','A failed shutoff can cause uncontrolled flow.'],
    [2,'The faucet still runs after closing the stops. What now?','Stop before removing any hardware','Pull the clip slowly','Wrap a towel around the stem','Continuous flow means isolation has failed.'],
    [3,'The retainer will not seat. What is safe?','Keep both supplies off and resolve the fit','Restore only cold water','Use the handle to hold it','Pressure can eject an unsecured cartridge.'],
    [0,'Which fault fits this example?','Persistent spout drip on the specified cartridge faucet','A split hose','Loose drain plumbing','First identify the leak location and valve design.'],
    [1,'How do you choose the replacement?','Use the model and parts diagram','Match the finish','Choose by handle length','The part number determines seal geometry and fit.'],
    [2,'What preserves assembly order?','Photos and a tray of parts in sequence','Mix all parts together','Discard the trim','A clear sequence helps restore the handle correctly.'],
    [4,'Which check belongs after reassembly?','Inspect below and verify temperature direction','Check only the finish','Leave the cabinet wet','Check for hidden drips and correct operation.']
   ]),
 toilet:lesson('Fix a running toilet','Plumbing',
   [['Korky · Running toilet diagnosis','https://www.korky.com/toilet-repair-help/running-toilet'],['Korky · Flapper fit','https://www.korky.com/parts/flapper-seal-replacements/fit-all-universal-2-3-toilet-flapper']],
   ['Korky · Replacing a flapper','lQQ8j0dIgIs'],
   ['Compatible flapper and chain','Protective gloves|pairs','Towel','Soft cloth','Flashlight','Tape measure'],
   [
    ['Identify the tank','Listen to the pattern','A brief refill every few minutes can mean water is escaping into the bowl. A steady flow may mean the water level is too high. This lesson covers a conventional gravity tank with a hinged rubber flapper.',
     'Handle porcelain carefully','Stop for cracks, leaks, pressure-assisted or powered units, or a faulty shutoff. Call a plumber. For a gravity tank only, lift the lid with dry hands and lay it flat on padding.'],
    ['Watch one refill','Follow the water','Flush once and watch the chain lift the flapper from its seat. The flapper should fall closed, the float should rise and the fill valve should shut at the marked line below the open overflow tube.',
     'Separate the causes','If water spills into the overflow, look for a trapped float. If unobstructed, follow the valve maker’s shutoff and adjustment steps to reach the tank mark. If flow persists, close the supply and arrange fill-valve service. Never block the overflow.'],
    ['Check the seal','Inspect the chain','If water stays below the overflow but refills recur, check whether the handle returns freely. A tight chain can hold the flapper up. Excess chain can slip under it. Note the correct lever hole and current length.',
     'Drain before handling parts','Close the supply gently, flush and verify the tank does not refill. Stop if water continues. Wear gloves. Wipe the seat with a soft cloth and check for grit, warping, hard rubber or damage to the seat.'],
    ['Fit a matching flapper','Check compatibility','Use the tank model and flush-valve opening size to choose the part. Match any flush-volume setting to the instructions. For a tower or canister, use the model-specific seal procedure instead.',
     'Connect and align','With the supply still off, detach the old chain and unhook the flapper ears. Fit the new ears to the pivots. Connect the chain with a little slack at rest. Keep excess chain away from the seal and test the lift by hand.'],
    ['Verify the repair','Refill and observe','Open the supply slowly. Watch for leaks and check the shutoff level. Keep the refill hose clipped above the overflow opening as directed to prevent siphoning. Flush several times and check that the flapper lands flat.',
     'Listen after the test','Wait quietly after the last fill. If cycling returns, check for a snagged chain or leaking seat. For a damaged seat, continuing overflow or any exterior leak, shut off water and arrange service. Replace the lid carefully.']
   ],[
    [0,'You find a sealed pressure vessel inside the tank. What now?','Leave it intact and get qualified help','Open the vessel','Fit a rubber flapper','Pressure-assisted equipment needs its own service procedure.'],
    [2,'Water keeps entering after you shut the valve and flush. What now?','Stop and arrange shutoff repair','Remove the supply line','Plug the overflow','You need reliable isolation before changing parts.'],
    [1,'The tank keeps overflowing after adjustment. What next?','Close the supply and get service','Cap the overflow tube','Hold the float down','Blocking the overflow risks flooding.'],
    [1,'Water pours into the overflow. Which system do you check?','Float and fill valve','Bowl seat hinges','Floor bolts','The fill system controls the maximum water level.'],
    [2,'Why can a tight chain cause cycling?','It keeps the flapper slightly open','It lowers supply pressure','It seals the overflow','A small gap allows water to leak into the bowl.'],
    [3,'How do you choose the flapper?','Check tank model and valve opening','Match the lid color','Use the longest chain','Fit and flush settings matter for a reliable seal.'],
    [4,'How do you verify a lasting fix?','Repeat flushes and listen after refill','Check only the first flush','Leave the tank empty','Quiet operation after repeated fills helps reveal intermittent leaks.']
   ])
 };
})();
if(typeof module!=='undefined')module.exports=repairLessons;
