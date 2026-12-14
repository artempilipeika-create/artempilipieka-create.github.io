import test from 'node:test';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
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
import {lowerDryers,nativeBaskets} from '../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs';
import {drawerStroke} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';

test('Either or both drawers carry independent AKS kits with working fronts instead of an extra box',()=>{
 assert.equal(lowerDryers.length,10);
 for(const p of lowerDryers)for(const slot of [0,1,2]){
  const a=project(),f=standardFields(a,'base-drawer-unit');
  f.width=p.width;f.height=782;f.workshop.drawers=2;
  const other=lowerDryers.find(q=>q.width===p.width&&q.series!==p.series)??p;
  f.lowerDryers=slot===2?[p.article,other.article]:slot?[null,p.article]:[p.article,null];
  const id=saveKitchen(a,{fields:f,rowPosition:{x:0,z:-1100,rotation:0,elevation_mm:0}});
  const parts=nativeBaskets(a.items);
  assert.equal(parts.length,slot===2?2:1);
  assert.equal(parts[0].source_sha256,p.sha);
  assert.equal(parts[0].kitchen_opening_mm,f.width-36);
  const spec=a.items[0].assistant_carcass.spec;
  assert.deepEqual(kitchenFields(f.id,spec).lowerDryers,f.lowerDryers);
  wardrobeHardware(a.items);
  const factory=new MeshFactory(a);
  function assembly(panel,expected){
   const group=factory.build(panel);
   try{
    const pieces=group.children.filter(m=>m.userData.basket);
    assert.deepEqual(pieces.map(m=>m.userData.article),expected);
    for(const piece of pieces){
     assert.ok(piece.visible);
     piece.geometry.computeBoundingBox();
     const {min,max}=piece.geometry.boundingBox.clone().translate(piece.position);
     assert.ok(max.x-min.x>.4&&max.z-min.z>.25&&max.y-min.y>.01,p.article);
     assert.ok(min.x>=-f.width/2000&&max.x<=f.width/2000,p.article);
     assert.ok(max.z<=panel.depth/2000+.001&&min.z>=-spec.depth/1000-panel.depth/2000,p.article);
    }
    const empty={...spec,drawerBanks:[]};
    assert.notEqual(factory.signature(panel),factory.signature({...panel,assistant_carcass:{...panel.assistant_carcass,spec:empty}}));
   }finally{factory.release(group);}
  }
  assembly(a.items.find(it=>it.item_id===id+':bottom'),f.lowerDryers.filter(Boolean));
  for(const [i,dryer] of f.lowerDryers.entries()){
   const key=id+':drawer-0-'+i+'-';
   const boards=a.items.filter(it=>it.item_id.startsWith(key));
   if(!dryer){assert.ok(boards.length>1);continue;}
   assert.deepEqual(boards.map(it=>it.item_id),[key+'face']);
   assert.equal(parts.find(b=>b.basket_face_id===key+'face').article,dryer);
   assert.ok(drawerStroke(a.items,id,'0-'+i)>0);
   assembly(boards[0],[dryer]);
  }
  factory.dispose();
 }
});
test('Reject incompatible width and depth, including a one millimetre shortfall',()=>{
 const f=kitchenFields('base-drawer-unit');
 f.workshop.drawers=2;f.lowerDryers=['90619'];
 assert.throws(()=>kitchenSpec({...f,width:599}),/1 мм/);
 assert.throws(()=>kitchenSpec({...f,width:600,depth:400}),/глубине/);
});
