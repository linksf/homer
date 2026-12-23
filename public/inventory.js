'use strict';

const paintFields = ['surface', 'product', 'color', 'sheen', 'formula'];
const exteriorAreas = ['Front exterior', 'Back exterior', 'Side exterior', 'Porch', 'Deck', 'Patio', 'Fence', 'Shed'];
const kitchenEquipment = ['Refrigerator', 'Freezer', 'Dishwasher', 'Range', 'Cooktop', 'Oven', 'Microwave', 'Range hood', 'Garbage disposal'];
const laundryEquipment = ['Washer', 'Dryer', 'Washer-dryer combo', 'Laundry exhaust fan'];
const utilityEquipment = ['Water heater', 'Furnace', 'Air conditioner', 'Heat pump', 'Sump pump', 'Water softener', 'Water filtration system', 'Dehumidifier', 'Electrical panel'];
const bathroomEquipment = ['Bathroom exhaust fan', 'Heated towel rail', 'Bidet seat', 'Bathroom heater'];
const livingAreaEquipment = ['Ceiling fan', 'Air conditioner', 'Air purifier', 'Electric fireplace', 'Smoke alarm', 'Carbon monoxide alarm'];
const outdoorEquipment = ['Irrigation controller', 'Landscape lighting', 'Outdoor grill', 'Pool pump', 'Outdoor condenser'];
const garageEquipment = ['Garage door opener', 'EV charger', 'Freezer', 'Air compressor'];
const equipmentByRoomType = {
  Kitchen: kitchenEquipment,
  Pantry: ['Freezer', 'Refrigerator', 'Wine cooler'],
  'Dining room': ['Wine cooler', 'Beverage refrigerator', 'Ceiling fan'],
  'Laundry room': laundryEquipment,
  'Full bathroom': bathroomEquipment,
  'Half bathroom': bathroomEquipment,
  Bathroom: bathroomEquipment,
  'Utility room': utilityEquipment,
  Basement: utilityEquipment,
  Garage: [...garageEquipment, ...utilityEquipment],
  Workshop: ['Dust collector', 'Air compressor', 'Exhaust fan', 'Space heater'],
  Bedroom: livingAreaEquipment,
  'Living room': livingAreaEquipment,
  'Family room': livingAreaEquipment,
  'Bonus room': livingAreaEquipment,
  Sunroom: livingAreaEquipment,
  'Home office': ['Ceiling fan', 'Air conditioner', 'Air purifier', 'UPS battery backup'],
  Entryway: ['Doorbell', 'Security camera', 'Smoke alarm'],
  Mudroom: ['Washer', 'Dryer', 'Exhaust fan'],
  'Storage room': ['Freezer', 'Dehumidifier'],
  'Front yard': outdoorEquipment,
  'Back yard': outdoorEquipment,
  'Outdoor area': outdoorEquipment,
};
const equipmentByNormalizedRoomType = new Map(Object.entries(equipmentByRoomType)
  .map(([type, equipment]) => [type.toLowerCase(), equipment]));
const equipmentTypes = [...new Set(Object.values(equipmentByRoomType).flat())].sort();

function suggestedEquipment(room) {
  if (!room) return [];
  const type = room.type.toLowerCase();
  if (equipmentByNormalizedRoomType.has(type)) return equipmentByNormalizedRoomType.get(type);
  const aliases = [
    [/\b(kitchen|kitchenette)\b/, 'Kitchen'],
    [/\b(laundry)\b/, 'Laundry room'],
    [/\b(bath|bathroom|restroom|powder room)\b/, 'Bathroom'],
    [/\b(utility|mechanical|basement)\b/, 'Utility room'],
    [/\b(garage)\b/, 'Garage'],
    [/\b(workshop)\b/, 'Workshop'],
    [/\b(bedroom|guest room)\b/, 'Bedroom'],
    [/\b(office|study)\b/, 'Home office'],
  ];
  const match = aliases.find(([pattern]) => pattern.test(type));
  if (match) return equipmentByRoomType[match[1]];
  return room.floor === 'outside' ? outdoorEquipment : [];
}

const optionsBySection = {
  paint: {
    1: ['Walls', 'Trim / baseboards', 'Ceiling', 'Floor', 'Door', 'Door frame', 'Window frame', 'Window sill', 'Cabinets', 'Shelving', 'Stairs', 'Railing', 'Siding', 'Fence'],
    2: ['Benjamin Moore', 'Benjamin Moore Regal Select', 'Benjamin Moore Aura', 'Sherwin-Williams', 'Sherwin-Williams Emerald', 'Sherwin-Williams Duration', 'Behr', 'Behr Premium Plus', 'Behr Marquee', 'PPG', 'Valspar', 'Dunn-Edwards', 'Farrow & Ball', 'Glidden', 'Rust-Oleum'],
    4: ['Flat', 'Matte', 'Eggshell', 'Satin', 'Pearl', 'Semi-gloss', 'Gloss', 'High gloss'],
  },
  equipment: {
    0: equipmentTypes,
    1: ['GE', 'Whirlpool', 'Maytag', 'LG', 'Samsung', 'Bosch', 'KitchenAid', 'Frigidaire', 'Miele', 'Electrolux', 'Speed Queen', 'Rheem', 'A. O. Smith', 'Bradford White', 'Carrier', 'Trane', 'Lennox'],
  },
  schedule: {
    0: ['Replace HVAC filter', 'Test smoke alarms', 'Test carbon monoxide alarms', 'Clean dryer vent', 'Clean gutters', 'Flush water heater', 'Inspect water heater anode rod', 'Test sump pump', 'Service heating and cooling system', 'Check caulk and grout'],
    4: [['1', 'Monthly'], ['2', 'Every 2 months'], ['3', 'Every 3 months'], ['6', 'Every 6 months'], ['12', 'Yearly'], ['24', 'Every 2 years'], ['36', 'Every 3 years'], ['60', 'Every 5 years']],
  },
  services: {2: ['Inspection', 'Cleaning', 'Routine maintenance', 'Repair', 'Replacement', 'Installation']},
  parts: {1: ['HVAC filter', 'Water filter', 'Range hood filter', 'Dryer lint filter', 'Battery', 'Light bulb', 'Gasket', 'Water heater anode rod', 'Faucet cartridge', 'Toilet flapper']},
  utilities: {0: ['Main water shutoff', 'Fixture water shutoff', 'Main gas shutoff', 'Electrical panel', 'Water meter', 'Gas meter', 'Sewer cleanout', 'Irrigation shutoff', 'Sump pump']},
  finishes: {1: ['Hardwood', 'Engineered wood', 'Laminate', 'Vinyl', 'Tile', 'Carpet', 'Concrete', 'Grout', 'Caulk', 'Faucet', 'Sink', 'Toilet', 'Shower valve', 'Countertop', 'Cabinet hardware']},
  exterior: {0: ['Roof', 'Gutters', 'Downspouts', 'Siding', 'Exterior trim', 'Foundation', 'Drainage', 'Deck', 'Patio', 'Fence', 'Irrigation', 'Driveway']},
  contacts: {1: ['Plumber', 'Electrician', 'HVAC technician', 'Handyperson', 'Roofer', 'Landscaper', 'Appliance repair', 'Pest control', 'Property manager', 'Home insurance', 'Permit', 'Warranty', 'Owner’s manual', 'Receipt']},
};

function entryLink(record, key, index) {
  return record.inventory?.links[key]?.[index];
}

function paintFromRow(row) {
  return Object.fromEntries(paintFields.map((field, i) => [field, row[i + 1]?.trim() || '']));
}

function entryValues(record, key, index) {
  if (record.domain && domainKey(key)) {
    const instance = domainEntry(record,key,index);
    if (instance) return domainValues(record,instance);
  }
  const values = [...record.rows[key][index]];
  const link = entryLink(record, key, index);
  const room = record.home?.rooms[link?.room];
  if (key === 'paint') {
    if (room) values[0] = room.name;
    const paint = record.inventory?.paints[link?.paint];
    if (paint) paintFields.forEach((field, i) => { values[i + 1] = paint[field]; });
  }
  return values;
}

function assignedRoom(record, key, index) {
  if (record.domain && domainKey(key)) return roomIndexFromId(record,domainEntry(record,key,index)?.roomId);
  const link = entryLink(record, key, index);
  if (link) return link.room;
  if (key !== 'paint') return null;
  const location = record.rows.paint[index][0]?.trim().toLowerCase();
  const matches = (record.home?.rooms || []).flatMap((room, i) => room.name.trim().toLowerCase() === location ? [i] : []);
  return matches.length === 1 ? matches[0] : null;
}

function samePaint(first, second) {
  return paintFields.every(field => first[field] === second[field]);
}

function reusablePaints(record) {
  const paints = [...(record.inventory?.paints || [])];
  for (const [index] of (record.rows.paint || []).entries()) {
    const paint = paintFromRow(entryValues(record, 'paint', index));
    if (Object.values(paint).some(Boolean) && !paints.some(saved => samePaint(saved, paint))) paints.push(paint);
  }
  return paints;
}

function saveInventoryEntry(key, index, values, room, area, baseId=null) {
  if (domainKey(key)) return saveDomainInstance(state,key,index < (state.rows[key]?.length||0)?index:null,values,room,area,baseId);
  const rows = state.rows[key] ??= [];
  const inventory = state.inventory ??= {paints: [], links: {}};
  const links = inventory.links[key] ??= [];
  const link = {room, paint: null, area};
  if (key === 'paint') {
    const paint = paintFromRow(values);
    if (Object.values(paint).some(Boolean)) {
      let paintIndex = inventory.paints.findIndex(saved => samePaint(saved, paint));
      if (paintIndex === -1) paintIndex = inventory.paints.push(paint) - 1;
      link.paint = paintIndex;
      for (let i = 1; i <= paintFields.length; i++) values[i] = '';
    }
    if (room !== null) values[0] = '';
  }
  while (links.length < index) links.push(null);
  links[index] = link;
  rows[index] = values;
  if (!state.selected.includes(key)) state.selected.push(key);
}

function preserveLegacyPaintAssignments(room) {
  if(state.domain)return;
  const rows = state.rows.paint || [];
  for (const [index] of rows.entries()) {
    if (!entryLink(state, 'paint', index) && assignedRoom(state, 'paint', index) === room) {
      saveInventoryEntry('paint', index, entryValues(state, 'paint', index), room, '');
    }
  }
}

function validInventory(record) {
  if (!Object.hasOwn(record, 'inventory')) return true;
  const data = record.inventory;
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const validIndex = (value, size) => value === null || (Number.isInteger(value) && value >= 0 && value < size);
  return object(data) && Object.keys(data).length === 2 && Array.isArray(data.paints) && object(data.links)
    && data.paints.every(paint => object(paint) && Object.keys(paint).length === paintFields.length
      && paintFields.every(key => typeof paint[key] === 'string'))
    && Object.entries(data.links).every(([key, links]) => Array.isArray(record.rows[key])
      && Array.isArray(links) && links.length <= record.rows[key].length
      && links.every(link => link === null || (object(link) && Object.keys(link).length === 3 && typeof link.area === 'string'
        && validIndex(link.room, record.home?.rooms.length || 0)
        && validIndex(link.paint, key === 'paint' ? data.paints.length : 0))));
}
