const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={state:{},structuredClone};
for(const file of ['domain','safety'])vm.runInNewContext(fs.readFileSync(__dirname+'/../public/'+file+'.js','utf8'),ctx);
test('separate household goals',()=>{
  assert.equal(ctx.kitTargets(3,'Home')['Water (US gal)'],42);
  assert.equal(ctx.kitTargets(3,'Evacuation')['Shelf-stable food (person-days)'],9);
});
test('exclude stale batches and other kits, include undated stock',()=>{
  const s=ctx.safetyData(),water='Water (US gal)';
  s.stock=[['Home',water,'1.5','','',''],['Home',water,'2','','2026-12-18',''],['Evacuation',water,'6','','',''],['Home',water,'4','','2026-12-17','']];
  assert.equal(ctx.validSafety(s),true);
  assert.equal(ctx.kitCount(s,'Home',water,'2026-12-18'),3.5);
  assert.equal(ctx.kitCount(s,'Home',water,'2026-12-19'),1.5);
});
test('sort reviews, maintenance, rotation and replacement together',()=>{
  const s=ctx.safetyData();
  s.plan[8]='2097-01-01';
  s.gear=[['Smoke alarm','','Hall','Test','2026-02-01','1','2030-01-01','']];
  s.stock=[['Home','Water (US gal)','3','','2026-12-12','']];
  assert.ok(ctx.validSafety(JSON.parse(JSON.stringify(s))));
  assert.equal(ctx.safetyDates(s).map(x=>x.date).join(),'2026-02-01,2026-12-12,2030-01-01,2097-01-01');
  s.plan[0]='-1';assert.equal(ctx.validSafety(s),false);
});
test('plan, device and supply forms save and render through a lightweight DOM stub',()=>{
  const element=()=>({children:[],dataset:{},classList:{toggle(){}},append(...items){this.children.push(...items)},add(){},setAttribute(){},selectedIndex:0});
  const env={structuredClone,document:{createElement:element,getElementById:()=>({hidden:true})},location:{hash:'#safety'},Option:class{},sheet:{close(){}},changed(){},renderEntries(){}};
  for(const file of ['domain','editor','home','domain-ui','safety']) {
    let code=fs.readFileSync(__dirname+'/../public/'+file+'.js','utf8');
    if(file==='home')code=code.slice(code.indexOf('function homeButton'),code.indexOf('function showAccountHomeLoading'));
    if(file==='editor')code=code.slice(0,code.indexOf('function showRecord'));
    vm.runInNewContext(code,env);
  }
  vm.runInNewContext('state={}',env);
  env.domainSheet=(_,form)=>env.form=form;
  for(const [key,values] of [['plan',['3','Library']],['gear',['Smoke alarm','','Hall','Test','2097-01-01','1','']],['stock',['Home','Water (US gal)','5','Shelf','2097-01-01','']]]){
    env.safetyEdit(key);
    env.form.children[1].children.filter(x=>x.children.length).forEach((label,i)=>label.children[0].value=values[i]||'');
    env.form.onsubmit({preventDefault(){}});
    assert.ok(!env.form.children[2].textContent,env.form.children[2].textContent);
  }
  assert.equal(env.safetyData().gear.length,1);
  assert.equal(env.safetyData().stock.length,1);
  assert.match(JSON.stringify(env.safetySection()),/5 \/ 42/);
});
test('location copies inherit future maintenance but never past completions',()=>{
  const row=['Smoke alarm','A100','Kitchen','Test','2027-03-11','1','2030-01-01'];
  const batch=ctx.gearInstances([],-1,row,['Hall','Garage']);
  batch[0][7]='2027-02-11';
  const edited=ctx.gearInstances(batch,0,row,['Bedroom']);
  assert.equal(edited.length,4);
  assert.equal(edited[0][7],'2027-02-11');
  assert.equal(edited[3][7],'');
  assert.equal(edited[3][6],row[6]);
  edited[3][4]='2027-03-25';
  edited[3][5]='3';
  assert.ok(edited.slice(0,3).every(g=>g[4]===row[4]&&g[5]==='1'));
  assert.ok(ctx.validSafety({...ctx.safetyData(),gear:edited}));
});
test('invalid location batches cannot partially save',()=>{
  const row=['Fire extinguisher','ABC','Kitchen','Inspect','2027-01-01','1',''];
  const gear=ctx.gearInstances([],-1,row,['Hall']);
  for(const locations of [['Garage',' hall '],['Garage','   '],['Garage','GARAGE']]){
    assert.throws(()=>ctx.gearInstances(gear,0,row,locations));
    assert.equal(gear.length,2);
  }
});
