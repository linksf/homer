const test = require('node:test');
const assert = require('node:assert/strict');
const editor=require('./plan-editor-helper.cjs');
test('different outlines share grid coordinates, scale and screen positions',()=>{
  const {run,svg}=editor();
  const axes=()=>svg().slice(svg().lastIndexOf('<g '));
  const first=axes();
  assert.match(first,/>−B<.*>A<.*>I<.*>0<.*>7</);
  const scale=run('scale');
  run('visit(1)');
  assert.equal(run('scale'),scale);
  assert.equal(axes(),first);
  run("action('zoom')");
  assert.match(axes(),/>C<.*>H<.*>2<.*>6</);
  assert.doesNotMatch(axes(),/>A</);
  assert.equal(run('columnName(26)'),'AA');
});
test('one snap moves one reference and hiding the grid leaves the plan intact',()=>{
  const {run,svg,element}=editor();
  const before=run('JSON.stringify(floors)');
  run("wall=edges.find(e=>e.dir==='v'&&e.n===8); render()");
  assert.match(element('info').innerHTML,/Column I/);
  assert.equal(run('wallReference(wall,1)'),'Column J');
  const highlightedX=()=>Number(svg().match(/M([\d.]+) 23V320" stroke="#b96a06"/)[1]);
  const original=highlightedX();
  run('drag={bounds:viewBounds(plan),scale,delta:-1}; draw()');
  assert.ok(Math.abs(original-highlightedX()-run('scale'))<1e-6);
  run('drag=null');
  assert.equal(run("wallReference({dir:'h',n:2},-1)"),'Row 2');
  run("action('grid')");
  assert.doesNotMatch(svg(),/>A<\/text>/);
  assert.match(element('tools').innerHTML,/aria-pressed="false"/);
  assert.equal(run('JSON.stringify(floors)'),before);
  run("action('grid'); mode='routes'; draw()");
  assert.doesNotMatch(svg(),/>A<\/text>/);
});
test('precision uses projected line positions and omits the overlay from print',()=>{
  const {run}=editor();
  const render=interactive=>run(`precisionSVG(plan,{point:(n,x,y)=>[x>0?2*x:x,y]},420,330,false,${interactive},${!interactive})`);
  const svg=render(true);
  assert.match(svg,/<text x="70" y="15">A<\/text>/);
  assert.match(svg,/<text x="110" y="15">B<\/text>/);
  assert.doesNotMatch(render(false),/>A<\/text>/);
});

function landingEditor(whole=false){
  const fixture=editor();
  fixture.run(`
    floors={0:plan};
    box(plan,2,8,0,5,4,'Hall');
    box(plan,2,11,4,2,2,'Hall');
    plan.rooms[2]='hall';
    plan.cuts['12,0']=[1,-1];
    plan.openings.push(['h',0,9,'Window']);
    draft={id:'flight',room:2,x:9,y:1,heading:0,rise:1};
    wholeOutline=${whole};
    saveStair(false);
    visit(1);
  `);
  return fixture;
}
test('an L-shaped stair room keeps its coordinates and bevel, without unrelated rooms or data',()=>{
  const {run}=landingEditor();
  assert.equal(run('Object.keys(plan.cells).length'),24);
  assert.equal(run('plan.independent'),true);
  assert.equal(run('plan.rooms[1]'),null);
  assert.equal(run('plan.openings.length'),0);
  assert.equal(run("plan.cells['-2,0']"),undefined);
  assert.equal(run("plan.cuts['12,0'].join()"),'1,-1');
  assert.equal(run('plan.stairs[0].heading'),2);
  assert.equal(run('plan.stairs[0].rise'),-1);
  assert.equal(run('footprint(plan.stairs[0]).every(pt=>plan.cells[pt]===1&&floors[0].cells[pt]===2)'),true);
  const before=run('JSON.stringify(floors[0])');
  run("const extended=structuredClone(plan);box(extended,2,8,4,3,2,'Bath');saveLayout({...floors,1:extended},2)");
  assert.equal(run('JSON.stringify(floors[0])'),before);
  assert.equal(run('restartOptions().length'),1);
});
test('perimeter uses only exterior segments, toggles separately and stays out of routes',()=>{
  const {run,svg}=landingEditor();
  const path=run('perimeterGuide(pt=>pt)');
  assert.match(path,/M13,1L12,0|M12,0L13,1/);
  assert.doesNotMatch(path,/M8,0L8,4/);
  assert.match(path,/pointer-events="none"/);
  assert.match(svg(),/data-main-perimeter/);
  run("action('grid')");
  assert.match(svg(),/data-main-perimeter/);
  assert.equal(run('viewBounds(plan).x'),-2);
  run("action('guide')");
  assert.doesNotMatch(svg(),/data-main-perimeter/);
  assert.equal(run('viewBounds(plan).x'),8);
  run("action('guide');mode='precision';draw()");
  assert.match(svg(),/data-main-perimeter/);
  run("mode='routes';draw()");
  assert.doesNotMatch(svg(),/data-main-perimeter/);
  run("visit(0)");
  assert.doesNotMatch(svg(),/data-main-perimeter/);
});
test('full outline remains available and an empty landing can be restarted and undone',()=>{
  const {run}=landingEditor(true);
  assert.equal(run('Object.keys(plan.cells).length'),94);
  run("plan.rooms={1:null};plan.pins.push({room:1})");
  run("action('restartLanding')");
  assert.equal(run('plan.pins.length'),1);
  run("$('confirmRestart').onclick()");
  assert.equal(run('plan.pins.length'),0);
  assert.equal(run('Object.keys(plan.cells).length'),24);
  run("action('undo')");
  assert.equal(run('Object.keys(plan.cells).length'),94);
});
test('manual basement uses the selected room and supports a later stair connection',()=>{
  const {run,svg}=landingEditor();
  run("visit(0);room=2;addLevel(-1)");
  assert.equal(run("plan.independent && Object.keys(plan.cells).length"),24);
  assert.match(svg(),/data-main-perimeter/);
  run("draft={id:'down',room:1,x:9,y:1,heading:0,rise:1};saveStair(false)");
  assert.equal(run('plan.stairs.length'),0); // Existing flight occupies the other end.
  run("draft.x=11;draft.y=2;saveStair(false)");
  assert.equal(run('plan.stairs.length'),1);
  assert.equal(run('floors[0].stairs.length'),2);
  assert.equal(run('Object.keys(floors[0].cells).length'),94);
});
test('direct flights from outside the main footprint seed only the selected shape',()=>{
  const {run}=editor();
  run(`visit(1);
    box(plan,2,7,1,5,4,'Upper hall');
    draft={id:'upper',room:2,x:9,y:1,heading:0,rise:2};
    saveStair(false)`);
  assert.equal(run('floors[2].stairs.length'),0);
  assert.equal(run('floors[3].stairs[0].rise'),-2);
  assert.equal(run('Object.keys(floors[3].cells).length'),20);
});
