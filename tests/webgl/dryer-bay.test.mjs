import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kitchenFields,kitchenSpec,visibleKitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {wallDryers,dryerWidths,dryerFit,dryerLayout,setDryerWidth,nativeDryers} from '../../backend/v2/cabinet_assets/planner/wall-dryer.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen,kitchenMaterials} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

import {dividerEnds,dividerJointRows,nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
function build(p,width,side,full,height=862,count=1,rotation=90){
 const f={...kitchenFields('wall-dryer'),height,width,swing:'pair',dryerArticle:p.article,dryerSide:side,dryerFull:full,dryerCount:count};
 const spec=kitchenSpec(f),group_id='qa',b=buildCarcass(spec,{idPrefix:group_id});
 const position={x:2000,z:1000,rotation,elevation_mm:spec.elevation};
 const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id,position}}));
 const pick=k=>items.find(it=>it.item_id==='qa:'+k);
 return {spec,items,b,pick};
}
test('Drying bay uses the actual kit width and moves its mounting holes to the cam post',()=>{
 for(const p of wallDryers)for(const side of ['left','right'])for(const full of [true,false]){
  const width=p.width+200,{spec,items,pick}=build(p,width,side,full);
  const post=pick('niche-0-0-divider'),shelf=pick('shelf-dryer-0'),[kit]=nativeDryers(items);
  assert.equal(kit.span_mm,p.width-36);
  assert.equal(side==='right'?kit.joined_panel_id:kit.host_blank_id,post.item_id);
  const center=localPoint(kit.position,90).x;
  assert.equal(Math.abs(center-localPoint(post,90).x),(p.width-18)/2);
  assert.equal(shelf.width,180);
  assert.equal(pick('shelf-0-0').width,(full?p.width:width)-36-2);
  assert.equal(post.height,(full?844:576)-(p.profile?0:18));
  assert.equal(Boolean(pick('shelf-dryer-floor')),p.profile);
  const ends=dividerEnds(post);
  assert.equal(ends.length,p.profile?1:2);
  assert.equal(ends.at(-1).hostId,'qa:'+(full?'top':'shelf-0-0'));
  for(const end of ends){
   assert.equal(end.scheme,'cam_dowel');
   assert.deepEqual(dividerJointRows(post,null,end).rows.map(r=>post.depth/2-Math.abs(r.z)),[50,82,50,82]);
  }
  for(const it of items.filter(it=>it.blank_axis==='front'))doorHinges(it,items);
  assert.deepEqual(kitchenSpec(kitchenFields('wall-dryer',spec)).kitchenDryer,spec.kitchenDryer);
 }
});
test('M6: choice of fixing for each side shelf persists, moves drilling and keeps the post on cams',()=>{
 for(const side of ['left','right'])for(const full of [true,false]){
  const fields={...kitchenFields('wall-dryer'),height:1300,width:800,swing:'pair',dryerArticle:'38402',dryerGap:400,
   dryerSide:side,dryerFull:full,dryerCount:3,dryerFixings:['confirmat','cam_dowel','95388']};
  const spec=kitchenSpec(fields),group_id='qa',b=buildCarcass(spec,{idPrefix:group_id});
  const position={x:2000,z:1000,rotation:90,elevation_mm:spec.elevation};
  const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id,position}}));
  const pick=k=>items.find(it=>it.item_id==='qa:'+k);
  assert.equal(pick('top').elevation_mm-pick('shelf-0-0').elevation_mm-18,400);
  const joints=nativeCarcassJoints(items);
  for(const [i,n] of [4,8,0].entries()){
   const p=pick('shelf-dryer-'+i);
   assert.equal(p.width,n?182:180);
   assert.equal(joints.filter(it=>it.joined_panel_id===p.item_id).length,n);
  }
  assert.ok(dividerEnds(pick('niche-0-0-divider')).every(j=>j.scheme==='cam_dowel'));
  assert.deepEqual(kitchenSpec(kitchenFields('wall-dryer',JSON.parse(JSON.stringify(spec)))).kitchenDryer,spec.kitchenDryer);
 }
});
test('Narrow and nonstandard widths keep their kit, give dimensions and reject a short bay',()=>{
 const p=wallDryers.find(p=>p.article==='38402');
 for(const width of [700,800,850]){
  const {pick}=build(p,width,'right',false);
  assert.equal(pick('shelf-dryer-0').width,width-620);
  assert.equal(pick('shelf-dryer-0').elevation_mm-pick('left').elevation_mm,297);
 }
 assert.throws(()=>build(p,699,'right',false),/не хватает 1 мм/i);
 assert.throws(()=>build(p,599,'left',false),/не хватает 1 мм/i);
});
