import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {insertCornerPair,cornerMate,cornerParent,addCornerMate,removeCornerMate} from '../../backend/v2/cabinet_assets/planner/kitchen-corner-pair.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {cabinetPlacementItems,commitCabinet} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {startKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {cornerReturnPlacement} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

function project(depth=3600){
 const state={room:{width:5000,height:2700,depth,setup_complete:true},items:[]};
 const a=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 startKitchenPlanning(a);
 return a;
}
const units=a=>cabinetPlacementItems(a.items);
const unit=(a,id)=>units(a).find(p=>p.item_id===id);
function checkPair(a,id,swing,{cornerId,mateId,reason}){
 assert.ok(mateId,reason);
 const first=unit(a,cornerId),second=unit(a,mateId);
 assert.equal(first.assistant_carcass.spec.kitchenModel,id);
 assert.equal(first.assistant_carcass.spec.front.swing,swing);
 assert.equal(second.assistant_carcass.spec.kitchenModel,id.replace('corner','swing'));
 assert.equal(second.width,600);
 assert.equal(second.height,first.height);
 assert.equal(second.elevation_mm,first.elevation_mm);
 const at=cornerReturnPlacement(first,second);
 assert.deepEqual([second.x,second.z,second.rotation],[at.x,at.z,at.rotation]);
 assert.equal(second.rotation,(first.rotation+(swing==='left'?270:90))%360);
 assert.equal(cornerMate(a,cornerId),mateId);
 assert.equal(cornerParent(a,mateId),cornerId);
 assert.equal(a.selected.assistant_carcass.group_id,mateId);
 const o=first.assistant_carcass.spec.workshop;
 if(id==='wall-corner'){
  assert.equal(o.returnReference,mateId);
  assert.equal(o.returnDepth,second.depth-o.returnProjection);
 }else assert.equal(o.returnDepth,second.assistant_carcass.spec.depth);
 const strip=a.items.find(p=>p.item_id===cornerId+':corner-strip-edge-face');
 assert.equal(Math.max(strip.width,strip.depth),50);
}
const levels=['base-corner','wall-corner'];
test('Lower and upper pairs share the same room turn in either insertion order and both hands',()=>{
 for(const [first,second] of [levels,levels.slice().reverse()])for(const swing of ['left','right']){
  const a=project(),p=insertCornerPair(a,first,{swing});
  checkPair(a,first,swing,p);
  const q=insertCornerPair(a,second);
  checkPair(a,second,swing,q);
  assert.equal(units(a).length,4);
  for(const id of [p.cornerId,q.cornerId]){
   const root=unit(a,id);
   assert.equal(root.rotation,0);
   assert.equal(Math.abs(root.x)+root.width/2,a.room.width/2);
   assert.equal(root.z-root.depth/2-root.assemblyWallOffset,-a.room.depth/2);
  }
 }
});
test('Missing space leaves only the corner and never places a stray cabinet on another wall',()=>{
 for(const id of levels){
  const a=project(820),p=insertCornerPair(a,id);
  assert.equal(p.mateId,null);
  assert.ok(p.reason);
  assert.equal(units(a).length,1);
  assert.equal(a.selected.assistant_carcass.group_id,p.cornerId);
  const before=structuredClone(a.state);
  assert.throws(()=>addCornerMate(a,p.cornerId));
  assert.deepEqual(a.state,before);
 }
});
test('Corner only removes the paired cabinet, permits reattachment and rejects stale requests',()=>{
 for(const id of levels){
  const a=project(),p=insertCornerPair(a,id);
  const other=insertCornerPair(a,levels.find(key=>key!==id));
  removeCornerMate(a,p.cornerId,p.mateId);
  assert.equal(units(a).length,3);
  assert.equal(cornerMate(a,p.cornerId),null);
  assert.equal(cornerMate(a,other.cornerId),other.mateId);
  assert.ok(!JSON.stringify(a.items).includes(p.mateId));
  const mateId=addCornerMate(a,p.cornerId);
  checkPair(a,id,'left',{...p,mateId});
  const before=structuredClone(a.state);
  assert.equal(addCornerMate(a,p.cornerId),mateId);
  assert.throws(()=>removeCornerMate(a,p.cornerId,p.mateId));
  assert.deepEqual(a.state,before);
 }
});
test('A preinstalled aligned return is reused even when it is the active selection',()=>{
 for(const id of levels)for(const swing of ['left','right']){
  const a=project(),p=insertCornerPair(a,id,{swing});
  commitCabinet(a,p.cornerId,null);
  a.select(p.mateId+':left');
  const q=insertCornerPair(a,id);
  assert.ok(q.reused);
  assert.equal(q.mateId,p.mateId);
  assert.equal(units(a).length,2);
  checkPair(a,id,swing,q);
 }
});
test('Legacy single-cabinet saves remain standalone and may join on demand',()=>{
 const a=project(),id=saveKitchen(a,{fields:standardFields(a,'base-corner')});
 assert.equal(units(a).length,1);
 const mateId=addCornerMate(a,id);
 checkPair(a,'base-corner','left',{cornerId:id,mateId});
});
