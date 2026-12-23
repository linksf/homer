const test=require('node:test');
const assert=require('node:assert/strict');
const setup=require('./plan-record-helper.cjs');

function populated(state){
  const upper=state.floorPlan.floors[1];
  state.home.rooms.push({id:'bed',floor:'2',name:'Bedroom'});
  state.domain.instances.push({id:'lamp',roomId:'bed'});
  upper.rooms={1:'bed',2:null};
  upper.runs=[0,1,2,3].flatMap(y=>[[0,y,4,2],[4,y,4,1]]);
  upper.openings=[['v',4,1,'Door'],['h',0,1,'Door']];
  upper.pins=[{room:1,x:7,y:1,id:'light',instanceId:'lamp'}];
  upper.precision={1:{width:8,depth:8,unit:'ft',shape:'123'}};
  state.floorPlan.routes=[{name:'Bedroom exit',meeting:'Gate',legs:[
    {level:1,points:[[1,0]],exit:['h',0,1,'Door']}
  ]}];
}
test('restart is secondary-only, cancel is inert, and undo restores a populated floor',()=>{
  const {run,read,element}=setup(undefined,populated);
  const before=read();
  run("action('floors');action('restartLanding')");
  assert.doesNotMatch(element('content').innerHTML,/Restart Floor/);
  run("action('close');visit(1);action('floors')");
  assert.match(element('content').innerHTML,/Restart Floor/);
  run("action('restartLanding')");
  assert.match(element('content').innerHTML,/Bedroom exit/);
  run("action('close')");
  assert.deepEqual(read(),before);
  assert.equal(run('undo.length'),0);
  run("action('restartLanding')");
  element('confirmRestart').onclick();
  const after=read(),upper=after.floorPlan.floors[1];
  assert.deepEqual(after.home,before.home);
  assert.deepEqual(after.domain,before.domain);
  assert.deepEqual(after.floorPlan.routes,before.floorPlan.routes);
  assert.deepEqual(after.floorPlan.floors[0],before.floorPlan.floors[0]);
  assert.deepEqual(upper.rooms,{1:null});
  assert.deepEqual(upper.stairs,before.floorPlan.floors[1].stairs);
  assert.deepEqual(upper.runs,[0,1,2,3].map(y=>[4,y,4,1]));
  assert.equal(upper.independent,true);
  assert.equal(upper.precision,undefined);
  assert.deepEqual(upper.pins,[]);
  assert.deepEqual(upper.openings,[]);
  run("action('undo')");
  assert.deepEqual(read(),before);
  run("action('redo')");
  assert.deepEqual(read(),after);
});
test('several landings require a choice and disclose broken pairs before confirmation',()=>{
  const {run,read,element}=setup(undefined,state=>{
    populated(state);
    const stair={id:'second',room:1,x:1,y:0,rise:1,heading:0};
    state.floorPlan.floors[0].stairs.push(stair);
    state.floorPlan.floors[1].stairs.push({...stair,room:2,rise:-1,heading:2});
  });
  const before=read();
  run("visit(1);action('restartLanding')");
  assert.match(element('content').innerHTML,/Dining.*Kitchen/);
  run("action('restartLanding:1')");
  assert.match(element('content').innerHTML,/Both ends.*Dining/);
  assert.deepEqual(read(),before);
  element('confirmRestart').onclick();
  for(const floor of Object.values(read().floorPlan.floors)){
    assert.deepEqual(floor.stairs.map(s=>s.id),['second']);
  }
  run("action('undo')");
  assert.deepEqual(read(),before);
});
test('basement without stairs restarts from the selected space',()=>{
  const {run,read,element}=setup(undefined,state=>{
    state.home.basement=true;
    state.floorPlan.floors[-1]={rooms:{1:null,2:null},cuts:{},stairs:[],pins:[],openings:[],
      runs:[0,1,2].flatMap(y=>[[0,y,4,1],[4,y,3,2]])};
  });
  run("visit(-1);action('select:2');action('floors');action('restartLanding')");
  assert.match(element('content').innerHTML,/selected room/);
  element('confirmRestart').onclick();
  assert.deepEqual(read().floorPlan.floors[-1].runs,[0,1,2].map(y=>[4,y,3,1]));
});
