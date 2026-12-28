import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {furniture,sharedPostPlan,sharedRowPlan,suggestPostBreaks,stackedFrontPlan,commonUpperPlan,sharedBlankStock} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';

const bodyMaterialId=DEFAULT_MATERIALS.body_variant_id,frontMaterialId=DEFAULT_MATERIALS.front_variant_id;
function layout(settings,rotation=0){
 const state={room:{width:5200,depth:5200,height:2800,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],select(){},refresh(){},material:()=>null});
 let left=-1800;
 for(const config of settings){
  const f={...newWardrobe(),width:520,height:1750,depth:560,clearLayout:true,...config};
  const spec=wardrobeSpec(f),box=surroundLayout(spec);
  const position={...worldPoint({x:left+box.width/2,z:-2400+box.depth/2},rotation),rotation,elevation_mm:0};
  state.items=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId,frontMaterialId,rowPosition:position}).next;
  left+=box.width;
 }
 return {a,ids:furniture(a.items).map(o=>o.id)};
}
const dump=(a,plan,name)=>{if(process.env.MF_JOINED_OUTPUT)writeFileSync(process.env.MF_JOINED_OUTPUT+'/'+name+'.json',JSON.stringify({schema_version:2,room:a.room,items:plan.next}));};
const configuration=[{sectionShelves:[1]},{width:950,sections:2,sectionShelves:[2,1],dividerPositions:[418],
 dividerJoints:[{top:'confirmat',bottom:'confirmat'}]},{width:470}];
for(const r of [0,90,180,270])test('Joined posts between cabinets preserve previous joints and shelf counts at '+r,()=>{
 const {a,ids}=layout(configuration,r),before=structuredClone(a.items);
 const keep=sharedPostPlan(a,a.items,[...ids].reverse(),'inside',{top:'cam_dowel',bottom:'confirmat_dowel'});
 assert.equal(keep.spec.width,1904);assert.deepEqual(keep.spec.sectionShelves,[1,2,1,0]);
 assert.deepEqual(keep.widths,[484,418,478,434]);
 assert.equal(keep.spec.dividerJoints[1].top,'confirmat');
 assert.deepEqual(keep.added,[0,2]);
 assert.equal(keep.spec.dividerJoints[2].top,'cam_dowel');
 assert.equal(keep.spec.dividerJoints[0].bottom,'confirmat_dowel');
 assert.ok(keep.connections.length>0);
 const full=sharedPostPlan(a,a.items,ids);
 assert.deepEqual(full.widths,[493,427,487,443]);
 assert.equal(full.spec.width,1940);
 assert.equal(furniture(full.next).length,1);
 assert.equal(nativeCarcassJoints(full.next).filter(j=>/:divider-/.test(j.joined_panel_id)).length>0,true);
 assert.deepEqual(a.items,before);
 if(!r)dump(a,keep,'posts');
});
test('A hand-picked hinge, handle, offsets and catalogue decor stay with the leaf they were assigned to',()=>{
 const custom={swing:'left',offset:90,hinges:{'door-left':{article:'112595',manual:true}},
  handles:{'door-left':{edge:'right',from:'center',offset:0,article:'116550',inset:50}},
  reveals:{'door-left':{top:2.5}},leafMaterials:{'door-left':bodyMaterialId}};
 const {a,ids}=layout([{width:460,front:custom},{width:500,front:{swing:'right',offset:90}}]);
 const before=structuredClone(a.items);
 const full=sharedPostPlan(a,a.items,ids);
 assert.deepEqual(full.spec.front.handles,custom.handles);
 assert.deepEqual(full.spec.front.hinges,custom.hinges);
 assert.deepEqual(full.spec.front.reveals,custom.reveals);
 assert.deepEqual(full.spec.front.leafMaterials,custom.leafMaterials);
 assert.equal(full.next.find(p=>p.item_id.endsWith(':door-left')).body_variant_id,bodyMaterialId);
 assert.throws(()=>sharedPostPlan(a,a.items,ids,'outside',{opening:'pair'}),/индивидуальные настройки/);
 assert.deepEqual(a.items,before);
 dump(a,full,'custom');
});
test('Stock limit and user seams preserve independent cabinets on either side of the visible break',()=>{
 const {a,ids}=layout(Array.from({length:4},()=>({width:540})));
 dump(a,{next:a.items},'joined18-base');
 const before=structuredClone(a.items);
 a.material=id=>id===bodyMaterialId?{length:1390,width:900,thickness:18}:null;
 assert.throws(()=>sharedPostPlan(a,a.items,ids),/обрезкой/);
 const breaks=suggestPostBreaks(a,a.items,ids);
 assert.deepEqual(breaks,[ids[1]]);
 const plan=sharedRowPlan(a,a.items,ids,'outside',{breaks});
 assert.deepEqual(plan.lengths,[1080,1080]);
 assert.equal(plan.postCount,2);assert.equal(furniture(plan.next).length,2);
 assert.equal(plan.stock[0].limit,1370);
 assert.deepEqual(a.items,before);
 assert.throws(()=>sharedRowPlan(a,a.items,ids,'outside',{breaks:[ids[0]]}),/обрезкой/);
 dump(a,plan,'seam');
});
test('A common upper is subject to the same usable stock dimensions as a shared horizontal panel',()=>{
 const {a,ids}=layout([{width:600},{width:600}]);
 a.material=id=>id===bodyMaterialId?{length:1150,width:900,thickness:18}:null;
 assert.throws(()=>commonUpperPlan(a,a.items,ids,{height:460,front:'none'}),/обрезкой/);
 assert.ok(commonUpperPlan(a,a.items,ids,{width:1100,height:460,front:'none'}).stock.some(p=>p.limit===1130));
});
test('Grain direction, cutting margins and maximum length are checked in board coordinates',()=>{
 const board={name:'Крыша',body_variant_id:bodyMaterialId,blank_length_mm:1500,blank_width_mm:560};
 const a={material:()=>({length:3040,width:1500})};
 assert.equal(sharedBlankStock(a,board).limit,2780);
 board.blank_grain={axis:'width'};
 assert.throws(()=>sharedBlankStock(a,board),/1480/);
 board.blank_length_mm=1480;
 assert.equal(sharedBlankStock(a,board).limit,1480);
});
test('Three single doors use actual section widths, and two narrow cabinets may share one door by request',()=>{
 const doors=['left','left','right'].map((swing,i)=>({front:{swing,offset:90},width:450+20*i}));
 const row=layout(doors);
 const merged=sharedPostPlan(row.a,row.a.items,row.ids);
 assert.deepEqual(merged.next.filter(p=>p.blank_axis==='front').map(p=>p.width),[447,467,487]);
 dump(row.a,merged,'doors');
 const {a,ids}=layout([{width:290},{width:250}]);
 assert.ok(!sharedPostPlan(a,a.items,ids).spec.front);
 const one=sharedPostPlan(a,a.items,ids,'outside',{opening:'right'});
 assert.equal(one.spec.front.swing,'right');
 assert.equal(one.next.find(p=>p.blank_axis==='front').width,537);
 dump(a,one,'single');
});
for(const r of [0,90,180,270])test('A common tall front retains the upper shelves and double horizontal joint at '+r,()=>{
 const {a,ids}=layout([{width:550,front:{swing:'left',offset:90}}],r);
 const upper=commonUpperPlan(a,a.items,ids,{height:460,front:'none',shelves:1});
 const before=structuredClone(upper.next);
 const full=stackedFrontPlan(a,upper.next,[upper.id,...ids],'left');
 assert.equal(full.spec.surround.upper.sharedFront,true);
 assert.equal(full.next.find(p=>p.item_id.endsWith(':door-left')).height,2207);
 assert.equal(full.next.filter(p=>p.item_id.includes(':mezz-shelf-')).length,1);
 assert.equal(full.next.find(p=>p.item_id.endsWith(':mezz-bottom')).elevation_mm,1750);
 assert.deepEqual(upper.next,before);
 if(!r)dump(a,full,'stack');
});
