const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const editor=require('./plan-editor-helper.cjs');

// Run the actual frame bridge, record validation and undo with a disposable home.
function setup(links=['k','d']){
  const roomMap={1:links[0],2:links[1],3:null};
  const st={id:'flight',room:2,x:4,y:0,rise:1,heading:0};
  const state={
    home:{floors:2,basement:false,rooms:[
      {id:'k',name:'Kitchen',floor:'1'},{id:'d',name:'Dining',floor:'1'}]},
    domain:{instances:[{id:'oven',roomId:'k'},{id:'loose',roomId:'k'}]},
    floorPlan:{version:1,floors:{
      0:{rooms:roomMap,cuts:{'0,5':[-1,1]},stairs:[st],
        runs:[0,1,2,3,4,5].flatMap(y=>y<4?[[0,y,4,1],[4,y,4,2]]:[[0,y,8,1],[8,y,3,3]]),
        openings:[['v',4,0,'Door'],['h',4,5,'Passage'],['v',8,4,'Window'],['h',0,1,'Door','Exit','front']],
        precision:{1:{width:10,depth:12,shape:'123',unit:'ft'}},
        pins:[{id:'note',x:6,y:2,room:2,title:'Valve',notes:'Main'},
          ...(links[0]?[{id:'p',instanceId:'oven',x:1,y:2,room:1}]:[])]},
      1:{rooms:{1:null},cuts:{},openings:[],pins:[],runs:[[4,0,4,1],[4,1,4,1],[4,2,4,1]],
          stairs:[{...st,room:1,rise:-1,heading:2}]}
    }}
  };
  const parent=vm.createContext({state,structuredClone,TextEncoder,generation:1,session:{},
    domainInstance:(r,id)=>r.domain.instances.find(t=>t.id===id),projectDomain(){},changed(){},domainObject:()=>({key:'other',fields:['Oven']}),domainValues:()=>[]});
  const execute=code=>vm.runInContext(code,parent);
  for(const file of ['plan-model','plan-host'])execute(fs.readFileSync(__dirname+'/../public/'+file+'.js','utf8'));
  execute('const validRecord=validFloorPlan; planSession={frame:{},account:1,record:state}');
  assert.ok(execute('validFloorPlan(state)'));
  const ui=editor(win=>{
    parent.frameWindow=win;
    return execute('planSession.frame.contentWindow=frameWindow; planHost(frameWindow)');
  });
  return {...ui,read:()=>structuredClone(parent.state)};
}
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
