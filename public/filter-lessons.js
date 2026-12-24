'use strict';
// Catalog keys and revisions are also checked by functions/learning.py.
const filterLessons = (() => {
  function lesson(title,summary,supplies,reference,topics,questions){
    const chapters=topics.map(([title,...pairs])=>({title,parts:pairs}));
    return {title,summary,chapters,shop:[['Before you start',...supplies]],sources:[reference],
      checks:[[0,questions[0][1],questions[0][2],questions[0][3],questions[0][4],true]],
      quiz:questions};
  }
  const lessons={
    hood:lesson('Clean or replace a range hood filter','Identify each filter, choose the right care method and check the fit before restarting.',
      ['Model instructions and a phone for photos','Towel and protective gloves','Approved cleaner or matching replacement if needed'],
      ['Broan-NuTone · Filter care','https://help.broan-nutone.com/en/range-hoods/How-often-should-I-clean-my-filters-79f5'],[
        ['Identify the filters',['Look up the model','Match the manual diagram to the hood. A grease filter catches cooking droplets. A recirculating hood may also have a charcoal filter for odors. Check each part separately.'],
        ['Make the area safe','Turn off the cooktop, fan and lights. Let everything cool. Disconnect hood power as directed in the manual. Stop if you cannot confirm shutdown or reach safely from the floor. Never stand on the stove.']],
        ['Choose the care method',['Support the panel','Wear gloves for sharp edges. Photograph the orientation. Support the filter while releasing the latch as shown in the manual. Stop if it sticks. Leave the fan housing closed. Keep cooking equipment off until filters are back in place.'],
        ['Wash or replace','For washable mesh, use the approved detergent and cleaning method. Use a dishwasher only if permitted. Dry fully on a towel. Replace disposable charcoal filters by part number. Never wash them.']],
        ['Refit and verify',['Check the latch','Match the photo, seat each dry filter in its slots and secure the latch. Check for gaps and loose edges before restoring power. If it will not lock, leave power off and get help.'],
        ['Listen and record','Restore power per the manual and run the fan briefly. Stop for rattling or weak airflow and request service. Record which filters you washed or replaced and the next check from the manual.']]
      ],[
        [0,'The fan is silent but you cannot confirm power is disconnected. What next?',['Release the latch','Stop and get help'],1,'A quiet fan can still have power.',true],
        [0,'The hood has two filter types. How do you choose a method?',['Check each part in the manual','Treat both alike'],0,'Grease and odor filters may need different care.'],
        [1,'Can all metal mesh go in the dishwasher?',['Yes, on a short cycle','Only if the manual permits it'],1,'The manufacturer specifies the safe wash method for that mesh.'],
        [1,'What should you do with spent disposable charcoal media?',['Replace with the specified part','Wash and air dry'],0,'Washing does not restore disposable charcoal.'],
        [2,'One edge hangs below the frame. What comes first?',['Try the fan on low','Keep power off and check the fit'],1,'The filter must sit securely before the fan runs.']
      ]),
    air:lesson('Change a return air filter','Identify the right filter, check airflow direction and verify the fit.',
      ['Equipment manual','Compatible disposable filter','Bag for the old filter'],
      ['Carrier · Air filters','https://www.carrier.com/residential/en/ca/products/air-conditioners/air-conditioner-maintenance/how-to-change-air-conditioner-filters/'],[
        ['Identify the return',['Find the filter','Use the equipment manual to locate the return grille or user-accessible filter slot. This lesson covers disposable filters only. Confirm size, thickness and approved filtration rating before buying.'],
        ['Stop before opening','Shut off the system and disconnect power as the manual directs. If you cannot confirm shutdown or reach the filter safely, stop and call an HVAC technician. Never enter a service compartment or reach into a blower. Stop if you see mold or damaged wiring.']],
        ['Match the airflow',['Check direction','Air moves from the room into the return and toward the blower. Check the equipment marking and manual. Photograph the old fit and orientation, but verify the direction independently.'],
        ['Replace the filter','Support the grille as directed. Slide the old filter out gently and bag it. Fit the new filter with its arrow pointing downstream toward the blower. Stop if it bends or leaves a gap. Never force it.']],
        ['Check the fit',['Close and test','Seat the filter fully. Secure the grille or cover before restoring power as directed. If the unit rattles, whistles or has weak airflow, turn it off and have the fit checked.'],
        ['Record the work','Write down size, rating, installation date and the next inspection recommended for your system. Mark the task complete only after the work is done.']]
      ],[
        [0,'What if you cannot confirm power is off?',['Pull the filter quickly','Stop and get qualified help'],1,'Moving equipment can start unexpectedly. Confirm safe shutdown first.',true],
        [0,'Which replacement should you use?',['The approved rating and exact fit','The highest rating in the store'],0,'Fit and airflow requirements are equipment-specific.'],
        [1,'Where should the airflow arrow point?',['Toward the room','Toward the blower'],1,'Follow the actual direction of air through the return.'],
        [1,'The filter buckles. What next?',['Trim it','Check the size and fit'],1,'A bent or undersized filter can leave gaps.'],
        [2,'When should power be restored?',['After securing the cover','While adjusting the filter'],0,'Secure the filter and cover first.']
      ]),
    water:lesson('Replace a refrigerator water filter','Match the cartridge, check the seals and flush according to the manual.',
      ['Model instructions','Approved replacement cartridge','Towel and a clean pitcher'],
      ['Whirlpool · Refrigerator filters','https://www.whirlpool.com/blog/kitchen/how-to-replace-refrigerator-water-filters.html'],[
        ['Identify your cartridge',['Confirm compatibility','Use the full model number to find the approved filter and instructions. Cartridge locations, release mechanisms and water shutoff steps vary. This guide covers accessible cartridges only.'],
        ['Prepare for water','Follow the manual’s water and power isolation steps. Put a towel under the housing. Stop for a leaking fitting, damaged housing, unsafe access or unclear directions. Keep water away from electrical parts.']],
        ['Exchange the cartridge',['Release gently','Open the cover and follow the model’s release instructions. Catch any drips. Stop if the cartridge sticks. Do not pry or twist against resistance.'],
        ['Check the seal','Wash and dry your hands. Remove protective caps as directed. Check that seals are intact and align the new cartridge with its guides. Seat it using the specified motion and close the cover.']],
        ['Flush and inspect',['Check for leaks','Restore service as directed. Check the housing and nearby connections. If water leaks, stop use, isolate the supply if safe and arrange service.'],
        ['Flush before drinking','Dispense and discard the amount of water specified for the new filter to clear trapped air and loose carbon. Follow model instructions for ice. Check again for leaks. Reset the indicator and log the date.']]
      ],[
        [0,'What if the housing is cracked?',['Stop and arrange service','Install a new cartridge anyway'],0,'A cracked housing can leak under pressure.',true],
        [0,'How do you confirm compatibility?',['Color alone','Full model and approved part number'],1,'Similar looking cartridges can use different seals.'],
        [1,'A cartridge sticks. What should you do?',['Use pliers','Stop and check the release procedure'],1,'Forcing it can damage the housing.'],
        [1,'Before fitting a new cartridge, check which parts?',['Seals and protective caps','Only the label color'],0,'Protective caps must be removed as directed and seals intact.'],
        [2,'How much water should you discard?',['Always one glass','The amount specified for this filter'],1,'Flushing requirements vary.']
      ]),
    dishwasher:lesson('Clean a dishwasher filter','Remove a washable filter, rinse the mesh and lock the assembly back in place.',
      ['Appliance manual','Soft brush','Towel and protective gloves'],
      ['Whirlpool · Cleaning filter baskets','https://www.whirlpool.com/blog/kitchen/dishwasher-not-cleaning.html'],[
        ['Check your model',['Locate the filter','Confirm that the manual describes a removable filter intended for user cleaning. Some models have a different system. Do not dismantle the pump or remove service panels.'],
        ['Wait for safe access','Stop the cycle, isolate power according to the manual and let the interior cool. Wear protective gloves. Look for glass or sharp debris. Stop and seek service if you see shards or cannot access the filter safely. Never reach blindly into the sump. Leave the filter in place if drain chemicals may be present.']],
        ['Rinse the mesh',['Remove gently','Move the lower rack out of the way. Photograph the assembly and unlock it according to the manual. Lift the removable pieces carefully. Never force a stuck filter.'],
        ['Clear residue','Rinse under warm running water. Use a soft brush on deposits if allowed. Avoid abrasive pads and wire brushes. Replace torn mesh or cracked parts with approved replacements.']],
        ['Reseat and test',['Check the lock','Align each piece in the order shown in the manual. Check the lock marks and confirm a secure fit. Never run the machine with a missing, loose or damaged filter.'],
        ['Verify operation','Refit the rack, close the door and restore power as directed. Run the recommended check cycle. Stop for leaks, unusual noise or poor drainage. Log the date and schedule the next check.']]
      ],[
        [0,'You see broken glass near the filter. What next?',['Feel for pieces','Stop and arrange safe removal'],1,'Hidden fragments can cut through gloves.',true],
        [0,'How can you tell whether the filter is removable?',['Check the model manual','Pull until it releases'],0,'Only remove user-serviceable parts.'],
        [1,'What helps clean stubborn residue?',['A wire brush','A soft brush if allowed'],1,'Abrasives can damage mesh.'],
        [1,'What if the mesh is torn?',['Replace the damaged part','Turn the damage away from the drain'],0,'A damaged filter cannot reliably catch debris.'],
        [2,'When can you run the check cycle?',['With the filter out','After confirming the filter is secure'],1,'A loose filter can let debris through.']
      ])
  };
  lessons.hood.chapters[0].figure=`<svg viewBox="0 0 360 144" style="display:block;width:100%;max-width:460px;margin:auto" role="img" aria-label="Examples of a rectangular grease screen and a round charcoal cartridge. Confirm type in the manual.">
    <defs><pattern id="hood-grid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0L8 8M8 0L0 8" stroke="#54736a"/></pattern></defs>
    <rect width="360" height="144" rx="14" fill="#edf4ef"/>
    <g stroke="#20473b" stroke-width="3"><rect x="24" y="20" width="134" height="80" rx="5" fill="#c2d3ca"/><rect x="32" y="28" width="118" height="64" fill="url(#hood-grid)"/><rect x="75" y="84" width="32" height="11" rx="3" fill="#ffbc3e"/>
    <circle cx="269" cy="60" r="46" fill="#354942"/><circle cx="269" cy="60" r="37" fill="none" stroke="#b4cac0" stroke-width="11" stroke-dasharray="3 5"/><circle cx="269" cy="60" r="23" fill="url(#hood-grid)"/></g>
    <g font-family="Arial" font-weight="bold" font-size="15" text-anchor="middle" fill="#20473b"><text x="91" y="129">Grease screen</text><text x="269" y="129">Charcoal cartridge</text></g></svg>`;
  return lessons;
})();
if(typeof module!=='undefined')module.exports=filterLessons;
