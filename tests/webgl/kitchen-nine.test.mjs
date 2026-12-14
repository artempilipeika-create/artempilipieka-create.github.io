import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec,kitchenHinges,kitchenRails,kitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {prepareAssistantPlan,applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {applyKitchenFacadeMaterial,applyKitchenParameters,kitchenMaterials,kitchenRow,lowerMembers,standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass,fitSavedKitchenDrawers} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFeet,isVitrine} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {fixturePlans} from '../../backend/v2/cabinet_assets/planner/worktop-fixtures.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {KITCHEN_OAK_FRONT,KITCHEN_PLANNING_DEFAULTS,kitchenManualOverrides} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {DEFAULT_MATERIALS,kitchenRuns,productionParts,sourceProduction} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

function project(){
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
import {kitchenTopTrimPlans,corniceConflict} from '../../backend/v2/cabinet_assets/planner/kitchen-top-trims.mjs';
import {kitchenUpperDimensions} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {setKitchenJoint} from '../../backend/v2/cabinet_assets/planner/kitchen-joint.mjs';
import {cornerReturnPlacement} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {cabinetPlacementItems,cabinetEnvelope} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {layoutJoints} from '../../backend/v2/cabinet_assets/planner/corner-layout.mjs';
import {alignUpperCorner,upperCornerTargets,previewKitchenSpace} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';

const pull=(article,edge)=>({article,edge,from:'center',offset:0,inset:0});
function pick(a,id){
 a.select(a.items.find(p=>p.assistant_carcass?.group_id===id).item_id);
 return selectedCarcass(a);
}
const prefs={...KITCHEN_PLANNING_DEFAULTS,lowerHandle:pull('67698','top'),upperHandle:pull('92253','bottom'),lowerHeight:920,apron:600};
test('Model 11 · 782 mm bodies share a 1.5 mm reveal including the L-profile',()=>{
 const a=project();applyKitchenParameters(a,prefs,false);
 for(const id of ['base-swing','base-sink','base-drawer-unit','base-dishwasher','base-corner','base-basket']){
  const f=standardFields(a,id);f.height=782;
  if(id==='base-drawer-unit')f.workshop.drawers=2;
  const built=buildCarcass(kitchenSpec(f),{idPrefix:'qa'});
  const leaves=built.parts.filter(p=>p.item.blank_axis==='front'&&!p.key.startsWith('corner-')).map(p=>p.item);
  assert.ok(leaves.length,id);
  assert.ok(leaves.every(it=>it.blank_edge_pull?.article==='67698'),id);
  assert.equal(Math.max(...leaves.map(it=>it.elevation_mm+it.height+35)),880.5,id);
 }
 for(const id of ['wall-swing','wall-corner','wall-dryer']){
  const b=buildCarcass(kitchenSpec(standardFields(a,id)),{idPrefix:'qa'});
  const bottom=b.parts.find(p=>p.key==='bottom').item;
  assert.equal(bottom.depth,b.spec.depth-3,id);
  assert.ok(Object.values(b.spec.front.handles).every(h=>h.article==='92253'&&h.edge==='bottom'));
 }
});
test('Saved generated two-drawer unit repairs the old 2 mm top gap once and preserves its other seam',()=>{
 const a=project(),f=kitchenFields('base-drawer-unit');
 Object.assign(f,{height:782,handle:'67698'});f.workshop.drawers=2;
 const s=kitchenSpec(f);s.drawerBanks[0].faces[1].height=387;
 const plan=prepareAssistantPlan(a,{action:'create',spec:s},{id:'sample',cabinetName:'Модуль'});
 applyAssistantPlan(a,plan);
 fitSavedKitchenDrawers(a.items);
 assert.deepEqual(selectedCarcass(a).metadata.spec.drawerBanks[0].faces.map(f=>f.height),[387,389]);
 const snapshot=JSON.stringify(a.items);
 fitSavedKitchenDrawers(a.items);
 assert.equal(JSON.stringify(a.items),snapshot);
});
test('Straight 80 mm cornice on a continuous 2 m run and both joint settings',()=>{
 const a=project(),settings={...prefs,upperLevelMode:'ceiling',upperTop:'trim',upperTrim:{style:'straight',height:80,width:80,projection:0}};
 a.room.height=2400;
 assert.equal(kitchenUpperDimensions(settings,a.room).height,800);
 applyKitchenParameters(a,settings,false);
 for(const x of [-500,500]){
  const fields={...standardFields(a,'wall-swing'),width:1000,swing:'pair'};
  saveKitchen(a,{fields,rowPosition:{x,z:-1500,elevation_mm:1520,rotation:0}});
 }
 const plans=kitchenTopTrimPlans(a.items,a.room,settings);
 assert.equal(corniceConflict(plans),null);
 assert.deepEqual(plans.map(({item:t})=>[t.width,t.height,t.depth,t.elevation_mm]),[[2000,80,18,2320],[2000,42,18,2338],[2000,18,80,2320]]);
 setKitchenJoint(a,'euro');
 saveKitchen(a,{fields:standardFields(a,'base-swing'),rowPosition:{x:0,z:-1350,rotation:0,elevation_mm:0}});
 const carrier=a.items.find(it=>it.countertopDepthMm!=null);
 assert.equal(carrier.countertopJoint,'euro');setKitchenJoint(a,'standard');assert.equal(carrier.countertopJoint,'standard');
});
test('Available width subtracts the actual neighbours, window height and reserved side space',()=>{
 const a=project(),fields=standardFields(a,'wall-swing');
 const id=saveKitchen(a,{fields,rowPosition:{x:-2200,z:-1631,rotation:0,elevation_mm:fields.elevation}});
 const c=pick(a,id),spec=c.metadata.spec;
 const box=buildCarcass(spec).envelope;
 a.room.features=[{kind:'window',wall:'a',offset:850,width:1000,height:1200,elevation:900,projection:0}];
 const gap=previewKitchenSpace(a,c,spec,box);
 assert.equal(gap.available,850);
 assert.equal(gap.right,250);
 a.room.features[0].height=100;
 assert.equal(previewKitchenSpace(a,c,spec,box).available,5000);
});
test('Upper corner handedness, turn battens, neighbouring depth and reflow survive edits',()=>{
 for(const swing of ['right','left'])for(const finish of ['edge','applied']){
  const a=project(),f=standardFields(a,'wall-corner');
  f.width=850;f.swing=swing;f.workshop.cornerFinish=finish;
  const id=saveKitchen(a,{fields:f,rowPosition:{x:0,z:-400,rotation:0,elevation_mm:f.elevation}});
  const root=cabinetPlacementItems(a.items)[0];
  const mate=standardFields(a,'wall-swing');mate.depth=340;
  const positioned=cornerReturnPlacement(root,cabinetEnvelope({spec:kitchenSpec(mate),group_id:'mate',position:{x:0,z:0,elevation_mm:mate.elevation,rotation:0}}));
  assert.equal(positioned.rotation,swing==='right'?270:90);
  const mid=saveKitchen(a,{fields:mate,rowPosition:positioned});
  const c=pick(a,id),o=c.metadata.spec.workshop;
  assert.equal(o.returnReference,mid);assert.equal(o.returnDepth,340);
  const strips=c.items.filter(it=>it.item_id.includes(':corner-strip-'));
  assert.equal(strips.length,finish==='edge'?2:1);
  assert.ok(strips.every(p=>p.blank_width_mm===64));
  let next=kitchenFields('wall-corner',c.metadata.spec);
  next.workshop.wallReference=mid;
  alignUpperCorner(next,upperCornerTargets(a,c));assert.equal(next.depth,340);
  saveKitchen(a,{fields:next,current:c});
  const e=pick(a,mid),edit=kitchenFields('wall-swing',e.metadata.spec);
  saveKitchen(a,{fields:{...edit,depth:330},current:e});
  assert.equal(pick(a,id).metadata.spec.depth,330);
  const plans=kitchenTopTrimPlans(a.items,a.room,{upperTop:'trim',upperTrim:{style:'straight',height:80,width:80,projection:0}});
  assert.equal(plans.length,6);assert.equal(corniceConflict(plans),null);
  const flat=kitchenTopTrimPlans(a.items,a.room,{upperTop:'trim',upperTrim:{width:80,projection:20}});
  assert.equal(flat.filter(p=>p.ends.left||p.ends.right).length,2);
  assert.equal(corniceConflict(flat),null);
  assert.equal(layoutJoints(cabinetPlacementItems(a.items),a.room).filter(j=>j.kind==='corner').length,1);
 }
});
