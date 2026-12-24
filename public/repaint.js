'use strict';

// One editorial source for the lesson, printable guide and shopping sheet.
const repaintLesson = (() => {
  const videos = [
    ['Cut in with a brush','https://www.youtube.com/watch?v=oqllhGh8eR0'],
    ['Paint interior walls','https://www.youtube.com/watch?v=g7SReg-IH_o']
  ];
  const sources = [
    ['EPA · Lead and renovation','https://www.epa.gov/lead/renovation-repair-and-painting-rrp-program-consumers'],
    ['EPA · Air quality','https://www.epa.gov/indoor-air-quality-iaq/addressing-indoor-environmental-concerns-during-remodeling'],
    ['Sherwin-Williams · Sheen','https://www.sherwin-williams.com/en-us/project-center/paint-sheen-guide'],
    ['Benjamin Moore · Wall painting','https://www.benjaminmoore.com/en-us/interior-exterior-paints-stains/how-to-advice/painting-101/painting-walls']
  ];
  const shop = [
    ['Paint and primer','Interior water-based paint in your chosen color and sheen','Compatible primer if required, sample and stir stick'],
    ['Brush and roller','2 to 2½ in angled synthetic brush, 9 in frame and covers','Extension pole, tray, liner and small paint pot'],
    ['Protection','Non-slip drop cloths, plastic furniture covers and painter’s tape','Eye protection, gloves and any other protection specified on the label'],
    ['Preparation and cleanup','Mild cleaner, sponge, bucket and lint-free cloths','Compatible filler, putty knife, waste container and labels']
  ];
  const finishes = [
    ['Flat or matte','Ceilings and quiet bedrooms','Low reflection softens the appearance of surface flaws. Check washability.'],
    ['Eggshell','Living and dining rooms','A soft glow suits most walls. Choose a washable formula for frequent cleaning.'],
    ['Satin','Halls, kitchens and baths','Often easy to wipe. Choose a moisture-rated bathroom product for humid rooms.'],
    ['Semi-gloss','Doors, trim and baseboards','A harder-looking shine highlights details and uneven prep. Use trim paint.']
  ];
  const chapters = [
    {title:'Check the room',art:'room',parts:[
      ['Set the scope','This project covers sound, previously painted interior walls and water-based wall paint. Allow time for prep, each coat and the label’s drying intervals. A room may take a weekend or longer.'],
      ['Check for lead first','In the US, assume pre-1978 paint contains lead unless testing rules it out. If the age or lead status is uncertain, stop before disturbing paint. Do not sand, scrape or drill. Consult a certified lead-safe professional.'],
      ['Make a safe work area','Read the label and safety data sheet. Wear the specified protection. Ventilate to the outdoors during and after painting as directed. Keep children, pets and anyone sensitive to fumes away during painting and airing out. If ventilation is inadequate, stop. Leave for fresh air if you feel unwell.'],
      ['Know when to pause','Resolve leaks, mold, peeling coatings or damaged walls with an appropriate professional before painting. Keep poles away from electrical hazards. Use a pole for reach. Leave high areas to a professional if you cannot work from a stable position. Never stand on furniture.']
    ]},
    {title:'Choose the finish',art:'swatch',parts:[
      ['Compare sheen','Sheen is the amount of light a finish reflects. Raking light from a window makes shiny surfaces and small dents more noticeable. Compare products within the same paint line.'],
      ['Try the color at home','Paint a sample board as directed. Move it beside the trim and furnishings. Compare it in daylight and under evening lights after it dries. Check the final sheen on a sample in the actual finish.']
    ]},
    {title:'Plan your purchase',art:'measure',parts:[
      ['Measure the walls','Add the lengths of the walls and multiply by their height. For different heights, calculate each wall separately. Subtract unpainted doors and windows using width × height. Count ceilings and trim separately.'],
      ['Read the can','Multiply the net area by the number of coats. Add a little extra for texture and touch-ups. Divide by the product’s coverage per gallon and round up to a pack size you can buy. Estimate primer separately.'],
      ['Try a 16 × 12 ft room','With 8 ft walls, the perimeter is 56 ft and the area is 448 sq ft. Subtract 68 sq ft of openings for 380 sq ft. Two coats plus 10% extra need 836 sq ft of coverage. At 350 sq ft per gallon, buy 3 whole gallons if starting empty.'],
      ['Check what you have','Confirm leftover paint is usable and matches the product, base, formula and sheen. Buy enough for a continuous wall. Mix matching cans together in a clean container when the manufacturer recommends it.']
    ]},
    {title:'Choose your tools',art:'tools',parts:[
      ['Pick a brush','Use an angled synthetic sash brush with water-based paint. A 2 to 2½ in head holds enough paint for long edges. A smaller brush helps around narrow trim. Choose flexible tips that spring back.'],
      ['Match the roller to the wall','Nap is the length of the fibers on the roller cover. A 9 in roller with a ⅜ in nap suits many smooth walls. Try ½ in or thicker for texture, following the paint label. Longer fibers reach recesses but can leave more stipple.'],
      ['Test before you commit','Check that the cover fits the frame and spins freely. Remove loose lint. Try a small area first. If it skips recesses or leaves too much texture, change the cover before painting the entire wall.']
    ]},
    {title:'Prepare the surface',art:'room',parts:[
      ['Protect the room','Move furniture away, cover it and secure floor protection. Keep walkways clear. Keep liquid away from outlets and switches. Mask trim on a clean dry surface with tape suitable for that finish.'],
      ['Clean and repair','After the safety check, wash away dirt and grease with a suitable cleaner. Follow its rinsing instructions and let the surface dry. Fill small dents on sound walls, smooth with a putty knife and let dry. Stop if repairs require disturbing suspect paint.'],
      ['Decide where to prime','Spot-prime porous patches when directed. A major color change, slick finish or stain may need a compatible full primer coat. Resolve the cause of stains first. Follow the coating system for adhesion, temperature, humidity and drying times.'],
      ['Plan your order','If painting the whole room, start overhead, then do walls and finish with trim using its own coating. Keep ceilings, trim and wall paint separate. Stir wall paint thoroughly and pour a small amount into a working pot.']
    ]},
    {title:'Cut in with a brush',art:'brush',video:0,parts:[
      ['Load the tips','Cutting in means brushing the border a roller cannot reach. Dip roughly the first third of the bristles into paint. Tap gently against the inside of the pot so the brush holds paint without dripping.'],
      ['Guide the angled edge','Start a short distance from the boundary. Spread paint, then ease the long bristles toward the line. Draw a steady stroke parallel to the edge with light pressure. Keep the handle relaxed and your wrist straight.'],
      ['Blend into the wall','Work around one section of trim or corner at a time. Widen the painted band to about 2–3 in, then lightly brush out the inner ridge. Roll into the band while it is still wet.'],
      ['If the line wanders','Lift the brush, remove excess paint and try shorter strokes. Catch a fresh drip on the wall with a lightly loaded brush. Avoid dragging through a film that has started to set.']
    ]},
    {title:'Roll an even coat',art:'roller',video:1,parts:[
      ['Load evenly','Pour paint into the deep end of the tray. Pick up a little paint and roll back and forth on the ramp until the cover is evenly coated. It should turn freely without dripping.'],
      ['Keep a wet edge','Start just inside the brushed border. Spread paint in overlapping vertical passes across a small area. Roll close to the edge without touching trim. Move sideways into the next strip while the previous edge is wet.'],
      ['Finish in one direction','Use light, even pressure. Reload when the roller starts skipping instead of squeezing it against the wall. Finish each wet section with light parallel strokes in the same direction.'],
      ['Read the surface','A raised line at the roller end suggests excess paint or pressure. Ease off and blend while wet. If paint turns tacky, stop working it. Let it dry fully before assessing lap marks or uneven coverage.']
    ]},
    {title:'Finish and clean up',art:'tin',parts:[
      ['Recoat on schedule','Dry to the touch can be too soon for another coat. Wait for the label’s recoat interval under your room conditions. Inspect in angled light, then repeat the brush and roller sequence if needed.'],
      ['Check the finish','Look for thin patches and stripes after drying. If touch-ups flash in the light, use the same cover and paint for a uniform coat from corner to corner. Follow the tape maker’s removal timing and peel back slowly.'],
      ['Clean responsibly','Return usable excess from tools to a working container. Follow the label for washing water-based tools. Reshape bristles and let tools dry. Never pour leftover paint into drains or onto soil. Follow local collection rules for paint and wash water.'],
      ['Save the details','Keep ventilating as directed. Wait for the recommended cure time before washing or heavy use. Seal and store paint per label away from children. Record the room, surface, brand, formula, sheen, date and storage location in Paint.']
    ]}
  ];
  const checks = [
    [0,'A 1960s wall has unknown paint. What comes first?',['Sand a small test spot','Pause and get a lead-safe professional','Paint over loose chips'],1,'Disturbing old paint can release hazardous lead dust. Leave it intact and get qualified help.',true],
    [0,'You cannot provide the ventilation the label requires. What do you do?',['Wait until you can ventilate safely','Work faster with the door closed','Use a scented cleaner'],0,'A small room can trap vapors. Stop until the required ventilation is possible.',true],
    [1,'Which product would you try for a humid bathroom?',['Any ceiling flat','Any glossy exterior paint','A satin interior paint rated for bathrooms'],2,'Moisture suitability matters as well as the sheen. Check the product label.'],
    [3,'Your roller skips the recesses on a textured wall. What should you try?',['Push harder','A longer nap compatible with the paint','A shorter nap'],1,'Longer fibers can reach into shallow recesses without excessive pressure.'],
    [6,'The edge has turned tacky. What now?',['Roll it hard','Add water to the wall','Let it dry before reassessing'],2,'Working partly dried paint can leave ridges and drag marks.']
  ];
  const quiz = [
    [0,'Which is a safe way to reach the upper wall?',['Stand on a chair','Use a suitable pole from stable footing','Balance on the paint can'],1,'Keep stable footing. Leave unreachable areas to a professional.',true],
    [1,'Which finish is a common choice for baseboards?',['Flat ceiling paint','Unsealed primer','Semi-gloss trim paint'],2,'Trim paint in semi-gloss gives a washable finish that defines the molding.'],
    [2,'You need 836 sq ft of coverage. Each gallon covers 350 sq ft. How many whole gallons?',['3','2','1'],0,'836 divided by 350 is about 2.39. Round up to three whole gallons.'],
    [5,'When should you roll into a freshly brushed border?',['After it cures','While the edge is wet','Only on the next coat'],1,'Blending into wet paint helps the brush and roller textures meet smoothly.'],
    [7,'When can you start the next coat?',['When the first patch feels dry','Always after 30 minutes','After the specified recoat interval for your conditions'],2,'Follow the product instructions. Temperature and humidity can affect drying.']
  ];
  return {chapters,shop,finishes,checks,quiz,videos,sources};
})();
if(typeof module!=='undefined')module.exports=repaintLesson;
