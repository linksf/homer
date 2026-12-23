const vm = require('node:vm');
const fs = require('node:fs');
const source = file => fs.readFileSync(__dirname+'/../public/'+file,'utf8');

// Execute the real editor against a disposable two-level house and SVG surface.
module.exports=function editor(host){
  const nodes = new Map();
  function element(id){
    if(!nodes.has(id))nodes.set(id,{
      style:{},classList:{toggle(){}},clientWidth:390,clientHeight:330,
      setAttribute(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false}
    });
    return nodes.get(id);
  }
  const memory = new Map();
  const context = vm.createContext({
    document:{getElementById:element,querySelector:element,addEventListener(){}},
    window:{parent:{planHost:host||(()=>({
      read:()=>run(`[[-2,-1,10,7],[2,1,5,4]].map(args=>{
        const p=empty();p.rooms={};box(p,1,...args,'Kitchen');return p
      })`),
      snapshot:()=>({floorPlan:{}}),canExport:()=>false,save(){},restore(){}
    }))}},
    confirm:()=>true,setTimeout(){},clearTimeout(){},ResizeObserver:class {observe(){}},structuredClone,
    localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
  });
  const run = code=>vm.runInContext(code,context);
  for(const script of source('floor-plan.html').matchAll(/<script(?: src="\/(.*?)")?>([\s\S]*?)<\/script>/g)){
    run(script[1]?source(script[1]):script[2]);
  }
  return {run,element,svg:()=>element('map').innerHTML};
}
