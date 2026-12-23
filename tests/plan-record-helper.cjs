const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const editor=require('./plan-editor-helper.cjs');

// Run the actual frame bridge, record validation and undo with a disposable home.
module.exports=function setup(links=['k','d'],prepare){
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
  prepare?.(state);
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
