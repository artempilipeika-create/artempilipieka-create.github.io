import test from 'node:test';
import assert from 'node:assert/strict';
import {options,sample} from './upper-kb-sample.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {worldPoint,localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {validateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {KITCHEN_PLANNING_DEFAULTS as defaults,projectKitchenFields} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {kbFit,kitchenKBPlans} from '../../backend/v2/cabinet_assets/planner/kitchen-upper-kb.mjs';
import {wallDryers} from '../../backend/v2/cabinet_assets/planner/wall-dryer.mjs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';

const part=(scene,key)=>scene.items.find(v=>v.item_id.endsWith(':'+key));

for(const [sku,t,depth,width,cut,led] of [
 ['KB 93',18,292.5,2.5,10,0],['KB 94',16,280.2,3.6,8.6,2],['KB 97',18,287.2,2.5,10,1]
])for(const mount of ['bottom','false']){
 test(sku+' / '+mount+' keeps the door top and sends the groove only on its own board',async()=>{
  const shared=mount==='false';
  const {scene,materials}=sample(sku,mount);
  const plans=kitchenKBPlans(scene.items);
  const bottom=part(scene,'bottom'),door=part(scene,'door-left'),side=part(scene,'left');
  assert.equal(door.elevation_mm,bottom.elevation_mm-20);
  assert.equal(door.elevation_mm+door.blank_length_mm,side.elevation_mm+side.blank_length_mm-1.5);
  assert.equal(door.blank_thickness_mm,18);
  assert.equal(bottom.blank_thickness_mm,t);
  assert.equal(bottom.blank_width_mm,shared?317:depth);
  assert.equal(bottom.z-bottom.depth/2,side.z-side.depth/2);
  assert.equal(plans.length,shared?1:2);
  for(const {fit,item,members} of plans){
   assert.equal(item.blank_length_mm,shared?1200:600-2*t);
   assert.equal(item.blank_width_mm,depth);
   assert.equal(item.body_variant_id,bottom.body_variant_id);
   assert.equal(members.length,shared?2:1);
   assert.deepEqual([fit.groove.width,fit.groove.depth,fit.groove.axis],[width,cut,t/2]);
   assert.equal(fit.layout.light?.channels??0,led);
   assert.equal(fit.gap,shared?(t===16?2:1.5):0);
   if(shared)assert.equal(item.elevation_mm,bottom.elevation_mm-t-fit.gap);
  }
  const doc=JSON.parse(await nativeDocument({scene,materials,name:'Test',exportedAt:'2026-01-01T00:00:00.000Z',editableB3d:true}));
  assert.deepEqual(doc.skipped_non_bazis,[]);
  const hosts=doc.items.filter(i=>i.blank?.kb_upper);
  assert.equal(hosts.length,plans.length);
  for(const item of hosts){
   assert.deepEqual(item.blank.kb_upper,options(sku,mount));
   assert.equal(item.blank.width,depth);
  }
  assert.equal(doc.items.filter(i=>i.joint_side_mm===16).length,t===16?16:0);
 });
}

test('Shared strip is re-derived after rotating, splitting or moving a row',()=>{
 const {scene}=sample('KB 97','false',{count:5});
 assert.deepEqual(kitchenKBPlans(scene.items).map(p=>p.item.width),[2400,600]);
 assert.equal(kitchenKBPlans(sample('KB 97','false',{spacing:601}).scene.items).length,2);
 const boards=scene.items.filter(v=>v.item_id.endsWith(':bottom')).slice(0,2);
 for(const rotation of [0,90,180,270]){
  const pair=boards.map(b=>({...b,...worldPoint(b,rotation),rotation}));
  const plans=kitchenKBPlans(pair);
  assert.equal(plans.length,1);
  assert.equal(localPoint(plans[0].item,rotation).x,-900);
  pair[1].elevation_mm++;
  assert.equal(kitchenKBPlans(pair).length,2);
 }
 boards[1].assistant_carcass.spec.kitchenKB.color='A00';
 assert.equal(kitchenKBPlans(boards).length,2);
});

test('Plain projects, individual overrides and dryers without a bottom stay clear',()=>{
 const {scene}=sample();
 assert.equal(kitchenKBPlans(scene.items).length,0);
 assert.equal(part(scene,'bottom').depth,317);
 const prefs={...defaults,upperKB:options('KB 94','false')};
 const apply=fields=>projectKitchenFields(fields,prefs,scene.room);
 assert.ok(!apply({...kitchenFields('wall-swing'),kitchenOverrides:['handle']}).kitchenKB);
 for(const id of ['base-swing','wall-vitrine','wall-dryer'])assert.ok(!apply(kitchenFields(id)).kitchenKB);
 prefs.upperKB=options('KB 97','bottom');
 assert.ok(!apply({...kitchenFields('wall-dryer'),dryerArticle:wallDryers.find(d=>d.profile).article}).kitchenKB);
 assert.equal(apply({...kitchenFields('wall-dryer'),dryerArticle:'38402'}).kitchenKB.sku,'KB 97');
});

test('No accidental 16 mm conversion with a fixed sheet, conflicting handle or invalid milling precision',()=>{
 const {scene}=sample('KB 94','bottom');
 const wall=kitchenFields('wall-swing');
 const fields=projectKitchenFields(wall,scene.kitchenParameters,scene.room);
 assert.throws(()=>kbFit(fields.kitchenKB,18,600,317),/16 мм/);
 assert.throws(()=>kitchenSpec({...fields,handle:'79080'}),/ручку/);
 assert.throws(()=>projectKitchenFields({...wall,kitchenOverrides:['body']},scene.kitchenParameters,scene.room),/материал/);
 const bottom=part(scene,'bottom');
 assert.ok(!validateBlank(bottom));
 assert.ok(validateBlank({...bottom,assistant_carcass:undefined}));
})
