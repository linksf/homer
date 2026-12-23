'use strict';
// Catalog keys and revisions are also checked by functions/learning.py.
const filterLessons = (() => {
  function lesson(title,summary,supplies,reference,topics,questions){
    const chapters=topics.map(([title,...pairs])=>({title,parts:pairs}));
    return {title,summary,chapters,shop:[['Before you start',...supplies]],sources:[reference],
      checks:[[0,questions[0][1],questions[0][2],questions[0][3],questions[0][4],true]],
      quiz:questions};
  }
  return {
    air:lesson('Change a return air filter','Identify the right filter, check airflow direction and verify the fit.',
      ['Equipment manual','Compatible disposable filter','Bag for the old filter'],
      ['Carrier · Air filters','https://www.carrier.com/residential/en/ca/products/air-conditioners/air-conditioner-maintenance/how-to-change-air-conditioner-filters/'],[
        ['Identify the return',['Find the filter','Use the equipment manual to locate the return grille or user-accessible filter slot. This lesson covers disposable filters only. Confirm size, thickness and approved filtration rating before buying.'],
        ['Stop before opening','Shut off the system and disconnect power as the manual directs. If you cannot confirm shutdown or reach the filter safely, stop and call an HVAC technician. Never open a service compartment or reach into a blower.']],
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
        ['Check the seal','Remove protective caps as directed. Check that seals are intact and align the new cartridge with its guides. Seat it using the specified motion and close the cover.']],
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
        ['Wait for safe access','Stop the cycle, isolate power according to the manual and let the interior cool. Wear protective gloves. Look for glass or sharp debris. Stop and seek service if you see shards or cannot access the filter safely. Never reach blindly into the sump.']],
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
})();
if(typeof module!=='undefined')module.exports=filterLessons;
