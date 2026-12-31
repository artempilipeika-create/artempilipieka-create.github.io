import assert from 'node:assert/strict';
import test from 'node:test';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {applyKitchenLayout,kitchenLayoutOpenings,kitchenLayouts} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import * as P from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {insertCornerPair} from '../../backend/v2/cabinet_assets/planner/kitchen-corner-pair.mjs';
import {kitchenRowSpace} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {kitchenOpeningReport} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {openingAdvice} from '../../backend/v2/cabinet_assets/planner/kitchen-row.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {startSample,kitchenSamples} from '../../backend/v2/cabinet_assets/planner/kitchen-samples.mjs';
import {foldPlan} from '../../backend/v2/cabinet_assets/planner/kitchen-sample-ui.mjs';
import {liftHeadroom} from '../../backend/v2/cabinet_assets/planner/installation-layout.mjs';
import {KITCHEN_DRAWER_BOARD,startKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {sample,exportScene} from './kitchen-appliance-sample.mjs';

const report=a=>kitchenOpeningReport(a.items,a.room,()=>null);
for(const id of ['base-corner','wall-corner'])for(const swing of ['left','right']){
 test(id+' '+swing+' preserves both opening paths on insertion',()=>{
  const {a}=sample();
  const {mateId}=insertCornerPair(a,id,{swing});
  const mate=a.items.find(p=>p.assistant_carcass?.group_id===mateId);
  assert.equal(mate.assistant_carcass.spec.front.swing,swing);
  const r=report(a);
  assert.equal(r.checked,2);assert.deepEqual(r.hits,[]);assert.deepEqual(r.unknown,[]);
 });
}
test('An actual Gola and bar conflict offers a dry run with two fillers without rewriting a saved corner',()=>{
 const {a}=sample(),side='right';
 const root={...P.standardFields(a,'base-corner'),width:1000,handle:'118124',swing:side,rearGap:50};
 const mate={...P.standardFields(a,'base-swing'),swing:side,handle:'79080'};
 P.setCornerDepth(mate,'worktopDepth',600);
 const fitted=P.fitCornerOpening(root,P.blindFromReturn(root,mate),mate);
 P.saveKitchen(a,{fields:fitted});P.saveKitchen(a,{current:selectedCarcass(a),fields:fitted,returnFields:mate});
 const before=structuredClone(a.items),r=report(a);
 const fix=openingAdvice(a,r.hits[0],r);
 assert.ok(fix.doubleTrim);assert.match(fix.text,/399 → 369/);
 assert.deepEqual(a.items,before);
});
test('Magic corner offers either rear void or deeper top and keeps the overhang explicit',()=>{
 const {a}=sample(),f={...P.standardFields(a,'base-corner'),width:1000,rearGap:50};
 const options=P.magicFitChoices(f,{width:1070,depth:530,height:720});
 assert.deepEqual(options.map(x=>[x.fields.rearGap,x.fields.worktopDepth]),[[30,600],[50,620]]);
 for(const {fields} of options)assert.equal(P.cornerWorktopFit({...f,...fields}).overhang,22);
 assert.equal(f.rearGap,50);assert.equal(f.worktopDepth,600);
 assert.deepEqual(liftHeadroom(2440,531,2450),{diagonal:2498,missing:48});
});
function survey(wall,kind='window'){
 const client=sample(),{a}=client;
 Object.assign(a.room,{width:3000,depth:3000,features:[{id:'p',kind,wall:wall.toLowerCase(),offset:'CD'.includes(wall)?1150:850,width:1000,height:kind==='window'?1200:2100,elevation:kind==='window'?900:0,projection:0}]});
 return {...client,r:kitchenRowSpace([],a.room,wall,'base'),plan:kitchenLayouts(3000)[0]};
}
for(const wall of 'ABCD')test('Survey on '+wall+' leaves upper slots clear and keeps the cut datum on the rotated worktop',async()=>{
 const {a,r,plan,scene}=survey(wall);
 const option=kitchenLayoutOpenings(a,r,plan);
 assert.deepEqual(a.items,[]);assert.deepEqual(option.plan?.windowSlots,[1,2],option.error);
 assert.match(option.note,/1400/);assert.throws(()=>applyKitchenLayout(a,r,plan),/Окно/);
 assert.deepEqual(a.items,[]);applyKitchenLayout(a,r,option.plan);
 const list=async()=> (await exportScene(scene())).kitchen_production.fixture_schedule;
 const before=await list();
 assert.deepEqual(before.map(x=>x.center_from_left_mm),[350,2350]);
 const sink=a.items.find(x=>x.worktop_fixture?.kind==='sink');
 Object.assign(sink.worktop_fixture,{offset_x:30,cut_location:'shop'});
 const after=await list();
 assert.deepEqual(after.map(x=>x.center_from_left_mm),[380,2350]);
 assert.equal(after[0].status,'drawing_required');assert.equal(after[0].location,'shop');
 assert.ok(after.every(f=>f.automatic_milling===false&&f.part_index>=0));
});
test('A doorway blocks the whole proposal without modifying the project',()=>{
 const {a,r,plan}=survey('A','door');
 assert.match(kitchenLayoutOpenings(a,r,plan).error,/Двер/);
 assert.throws(()=>applyKitchenLayout(a,r,plan));assert.deepEqual(a.items,[]);
});
for(const [key,card] of Object.entries(kitchenSamples))test(key+' rebuilds after a save, exports original references and retains review status',async()=>{
 const {a,scene}=sample(),fields=startSample(P.standardFields(a,card.model),key);
 if(key!=='microwave')fields.materials.drawer=KITCHEN_DRAWER_BOARD;
 const build=buildCarcass(kitchenSpec(fields));
 assert.deepEqual(build.hingeConflicts,[]);assert.deepEqual(build.drawerIssues,[]);
 P.saveKitchen(a,{fields,rowPosition:{x:0,z:-1350,rotation:0,elevation_mm:fields.elevation}});
 const current=selectedCarcass(a),reopened=kitchenFields(fields.id,current.metadata.spec);
 assert.equal(reopened.kitchenSample,key);
 reopened.materials=P.kitchenMaterials(current);
 P.saveKitchen(a,{current,fields:reopened});
 assert.deepEqual(report(a).hits,[]);
 const doc=await exportScene(scene());
 assert.equal(doc.kitchen_production.workshop_trials[0].approved,false);
 assert.ok(doc.technical_notes.some(t=>t.includes('ОБРАЗЕЦ')));
 const item=k=>build.parts.find(p=>p.key===k).item;
 if(key==='microwave'){
  assert.equal(item('shelf-0-0').elevation_mm-item('bottom').elevation_mm-18,364);
  assert.ok(item('back').elevation_mm>=item('shelf-0-0').elevation_mm);
  assert.equal(item('shelf-0-0').width,564);
  assert.throws(()=>kitchenSpec({...fields,depth:299}),/Bosch/);
 }else{
  const count=key==='pantry'?3:1;
  const kits=doc.items.filter(i=>/^LEGRABOX.*M/i.test(i.source_file||''));
  assert.equal(kits.length,count);assert.ok(kits.every(k=>k.source_sha256?.length===64));
  if(key==='pantry'){
   assert.equal(build.spec.front.hinges['door-left'].article,'71B7550');
   assert.ok(item('drawer-0-spacer-left'));
   assert.throws(()=>kitchenSpec({...fields,hinge:'112595'}),/71B7550/);
  }else{
   assert.equal(build.doors.length,2);
   assert.equal(item('drawer-3-0-face').elevation_mm-item('door-left').elevation_mm-item('door-left').height,3);
  }
 }
});
test('New pantry centres the grip on the free edge for both hands and retains manual placement',async()=>{
 for(const swing of ['left','right']){
  const {a,scene}=sample();
  const fields=startSample({...P.standardFields(a,'tall-storage'),orientation:'horizontal'},'pantry');
  fields.swing=swing;
  fields.materials.drawer=KITCHEN_DRAWER_BOARD;
  P.saveKitchen(a,{fields,rowPosition:{x:0,z:-1350,rotation:0,elevation_mm:0}});
  const readPull=async()=> (await exportScene(scene())).items.find(i=>i.article==='79080');
  const grip=await readPull();
  assert.equal(grip.position.y,1100);
  assert.equal(grip.position.x,swing==='left'?248.5:-248.5);
  assert.equal(grip.handle_roll_deg,90);
  const current=selectedCarcass(a),edited=kitchenFields(fields.id,current.metadata.spec);
  edited.materials=P.kitchenMaterials(current);
  edited.handlePosition={edge:'free',from:'start',offset:800,inset:50};
  P.saveKitchen(a,{current,fields:edited});
  assert.equal((await readPull()).position.y,965.5);
 }
});
test('An adjacent pantry keeps its tested 510 case and applied back while matching the row plane',()=>{
 const {a}=sample();startKitchenPlanning(a);
 for(const [key,card] of Object.entries(kitchenSamples)){
  const fields=startSample(P.standardFields(a,card.model),key);
  P.saveKitchen(a,{fields});
 }
 const spec=selectedCarcass(a).metadata.spec;
 assert.equal(spec.kitchenSample,'pantry');assert.equal(spec.depth,510);assert.ok(!spec.backMount);
 const fronts=a.items.filter(it=>it.item_id.endsWith(':door-left'));
 assert.equal(fronts[0].z,fronts[2].z);
 assert.equal(report(a).checked,6);
});
test('Folding door is a plan trial, not a released cut list',()=>{
 const p=foldPlan();assert.deepEqual(p.reach,[322,322]);assert.equal(p.base.length,6);
 assert.deepEqual(foldPlan({hand:'b',a:950,top:400}).pivot,[360,900]);
 assert.throws(()=>foldPlan({a:700}));
});
