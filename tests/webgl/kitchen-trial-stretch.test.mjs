import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,exportScene} from './kitchen-appliance-sample.mjs';
import {kitchenFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {metalDrawerSystems,drawerKit} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {kitchenSamples,startSample,sampleSystems} from '../../backend/v2/cabinet_assets/planner/kitchen-samples.mjs';
import * as P from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch,planKitchenShift} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';
import {KITCHEN_DRAWER_BOARD} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';

function setup(key,rotation=0,system){
 const {a,scene}=sample();
 const fields=startSample(P.standardFields(a,kitchenSamples[key].model),key);
 if(system)fields.sampleSystem=system;
 if(key!=='microwave')fields.materials.drawer=KITCHEN_DRAWER_BOARD;
 P.saveKitchen(a,{fields,rowPosition:{x:0,z:0,rotation,elevation_mm:fields.elevation}});
 return {a,scene};
}

for(const key of ['drawer-doors','pantry'])test(key+' keeps its drawer fittings when stretched from the side',async()=>{
 const {a,scene}=setup(key);
 const info=kitchenStretchInfo(a,a.selected);
 assert.equal(info.fixed,false);assert.equal(info.min,450);
 const original=structuredClone(a.items);
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:440}),/450/);
 if(key==='pantry')assert.throws(()=>planKitchenStretch(a,a.selected,{width:610}),/600/);
 for(const dir of ['left','right']){
  const plan=planKitchenStretch(a,a.selected,{width:500,dir});
  const result=buildKitchenStretch(a,plan);
  const pkg=await exportScene({...scene(),items:result});
  assert.equal(pkg.items.filter(i=>i.source_file?.startsWith('LEGRABOX')).length,key==='pantry'?3:1);
  assert.equal(result[0].assistant_carcass.spec.width,500);
  assert.equal(result[0].assistant_carcass.position.x,dir==='left'?50:-50);
  assert.deepEqual(a.items,original);
 }
});
test('A fixed microwave can translate along any wall without stretching its niche',()=>{
 for(const rotation of [0,90,180,270]){
  const {a}=setup('microwave',rotation),item=a.selected;
  const {id,fixed}=kitchenStretchInfo(a,item);
  assert.equal(fixed,true);
  assert.throws(()=>planKitchenStretch(a,item,{width:650}),/600/);
  assert.throws(()=>planKitchenShift(a,item,{shift:60,locks:new Map([[id,{position:true}]])}),/закреплён/);
  assert.throws(()=>planKitchenShift(a,item,{shift:5500}),/места/);
  for(const shift of [60,-60]){
   const result=buildKitchenStretch(a,planKitchenShift(a,item,{shift}));
   assert.equal(result.length,a.items.length);
   for(const old of a.items){
    const p=result.find(i=>i.item_id===old.item_id);
    assert.deepEqual(p.assistant_carcass.spec,old.assistant_carcass.spec);
    assert.equal(Math.round(Math.hypot(p.x-old.x,p.z-old.z)),60);
    assert.equal(p.width,old.width);
   }
  }
 }
});

for(const key of ['drawer-doors','pantry']){
 for(const system of sampleSystems(key))test(key+' preserves the 450 mm kit '+system+' across edits and export',async()=>{
  const {a,scene}=setup(key,0,system);
  const items=buildKitchenStretch(a,planKitchenStretch(a,a.selected,{width:450,dir:'right'}));
  const spec=items[0].assistant_carcass.spec;
  assert.equal(kitchenFields(spec.kitchenModel,spec).sampleSystem,system);
  const installed=items.filter(i=>i.drawer_kit).map(i=>i.drawer_kit);
  assert.equal(installed.length,key==='pantry'?3:1);
  const pkg=await exportScene({...scene(),items});
  const native=pkg.items.filter(i=>i.metal_drawer_materials);
  assert.equal(native.length,installed.length);
  for(const [i,drawer] of installed.entries()){
   assert.equal(drawer.system,system);
   assert.ok(!metalDrawerSystems[system].hiddenOnly);
   const {kit}=drawerKit(system,drawer.depth,drawer.height);
   assert.equal(kit.length,450);
   const source=kit.fragment??metalDrawerSystems[system];
   assert.equal(native[i].source_file,source.source);
   assert.equal(native[i].source_sha256,source.sha);
   assert.match(source.sha,/^[0-9a-f]{64}$/);
  }
 });
}
test('trial drawers do not accept swapped inner and outer kits',()=>{
 assert.throws(()=>setup('drawer-doors',0,'aq-inner-88'),/комплект/);
 assert.throws(()=>setup('pantry',0,'legrabox-m'),/комплект/);
 for(const hidden of ['aq-inner-88','aq-inner-88-graphite']){
  assert.throws(()=>setup('pantry',0,hidden),/комплект/);
 }
});
