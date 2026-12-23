const test=require('node:test');
const assert=require('node:assert/strict');
const setup=require('./plan-record-helper.cjs');
for(const keep of [1,2])test('merge around a corner, keep room '+keep+' and restore both records on undo',()=>{
  const {run,read,element}=setup();
  const before=read();
  run("action('merge')");
  assert.match(element('content').innerHTML,/Dining/);
  run("action('merge:2')");
  assert.match(element('content').innerHTML,/2 openings/);
  assert.match(element('content').innerHTML,/Choose a room/);
  assert.deepEqual(read(),before);
  element('mergeForm').onsubmit({preventDefault(){},target:{elements:{keep:{value:String(keep)}}}});
  const after=read(),p=after.floorPlan.floors[0];
  assert.equal(run('room'),keep);
  assert.deepEqual(after.home,before.home);
  assert.deepEqual(after.floorPlan.floors[1],before.floorPlan.floors[1]);
  assert.deepEqual(p.openings,before.floorPlan.floors[0].openings.slice(2));
  assert.deepEqual(p.cuts,before.floorPlan.floors[0].cuts);
  assert.equal(p.precision,undefined);
  assert.equal(p.stairs[0].room,keep);
  assert.equal(p.pins.length,2);
  assert.ok(p.pins.every(t=>t.room===keep));
  assert.equal(p.rooms[keep],keep===1?'k':'d');
  assert.ok(!Object.hasOwn(p.rooms,3-keep));
  assert.equal(after.domain.instances[0].roomId,p.rooms[keep]);
  assert.equal(after.domain.instances[1].roomId,'k');
  run("action('undo')");
  assert.deepEqual(read(),before);
  run("action('redo')");
  assert.deepEqual(read(),after);
});
test('corner contact is ineligible and cancel leaves both rooms unchanged',()=>{
  const {run,read}=setup();
  const before=read();
  run("action('select:2'); action('merge'); action('close'); mergeRooms(3,2)");
  assert.deepEqual(read(),before);
  assert.equal(run('mergeNeighbors().join()'),'1');
  assert.equal(run('undo.length'),0);
});
test('single assignment is retained and two unassigned spaces can merge',()=>{
  for(const links of [['k',null],[null,'d'],[null,null]]){
    const {run,read}=setup(links);
    run('mergeRooms(2,mergeChoices(2)[0])');
    const p=read().floorPlan.floors[0];
    assert.equal(Object.keys(p.rooms).length,2);
    assert.equal(p.rooms[run('room')],links[0]||links[1]);
  }
});
