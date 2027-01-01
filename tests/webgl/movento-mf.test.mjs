import test from 'node:test';
import assert from 'node:assert/strict';
import {fitMetalDrawer,kitPartCount,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {kitSearchCodes} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import {drawerMaker,drawerSeriesPhoto} from '../../backend/v2/cabinet_assets/planner/drawer-system-cards.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {planHardware,applyHardware} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';

const mv='blum-movento';
const fit=(guideLength,facadeHeight=300,mountWidth=564,clearDepth=640)=>
 fitMetalDrawer(mv,{guideLength,facadeHeight,mountWidth,clearDepth,inside:false});
const material=id=>({variant_id:id,thickness:id==='thin'?16:18});
function kitchen(system,guideLength,width=600,height=780,rotation=0){
 const spec=kitchenSpec({...kitchenFields('base-drawer-unit'),handle:'none',height,width,depth:680,
   drawerSystems:[system,system],drawerLengths:[guideLength,guideLength],drawerPins:[true,true],drawerSeries:''});
 const position={x:0,z:0,elevation_mm:0,rotation};
 const built=buildCarcass(spec,{idPrefix:'qa',name:'qa',bodyMaterialId:'board',frontMaterialId:'front',metalMaterialId:'thin'});
 return placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,position,name:'qa',group_id:'qa'}}));
}

test('Martin Forest MOVENTO uses only actual 760H pairs from the two workshop-proven lengths',()=>{
 assert.equal(drawerMaker(mv),'Blum');
 assert.match(drawerSeriesPhoto(mv),/blum-movento.jpg$/);
 const files=new Set();
 for(const length of [450,500]){
  const min=length+3;
  assert.throws(()=>fit(length,300,564,min-1));
  assert.equal(fit(null,300,564,min).kit.length,length);
  for(const [facade,h] of [[180,150],[230,185],[350,250]]){
   const f=fit(length,facade);
   assert.deepEqual(kitSearchCodes(f),['760H'+length+'0S']);
   assert.equal(f.size.nativeHeight,h);
   assert.equal(f.kit.boards.bottom.d,length-10);
   assert.equal(f.kit.boards.rear.h,h-48);
   assert.equal(f.kit.boards['side-left'].h,h-21);
   files.add(f.kit.fragment.sha);
  }
 }
 assert.equal(files.size,2);
 assert.equal(fit(null,300,564,502).kit.length,450);
 assert.equal(fit(null,300,564,720).kit.length,500);
 assert.throws(()=>fit(null,300,564,452));
 for(const width of [363,646.5,965])assert.throws(()=>fit(500,350,width));
 for(const length of [250,270,300,320,350,400,520,550,600,700])assert.throws(()=>fit(length));
 const f=fit(500),bolts=f.kit.hardware.find(p=>p.name.startsWith('Конфирмат'));
 assert.deepEqual([646,647].map(w=>kitPartCount(f,bolts,w)),[2,3]);
});
test('Full native kit replaces four stock parts, preserving mirrored rebates and checking material and edge changes',()=>{
 for(const [height,h] of [[400,150],[470,185],[780,250]])for(const rot of [0,90,180,270]){
  const items=kitchen(mv,500,600,height,rot);
  const {rows,suppress}=nativeMetalDrawers(items,material);
  assert.equal(rows.length,2);
  assert.equal(suppress.size,8);
  assert.deepEqual(rows[0].target,{width:564,height:h,depth:500});
  for(const part of items.filter(it=>suppress.has(it.item_id))){
   assert.equal(part.blank_thickness_mm,18);
   assert.equal(part.body_variant_id,'board');
   if(part.blank_axis!=='side')continue;
   assert.deepEqual(part.blank_machining,[{kind:'rabbet',width:9,depth:2,edge:'y0',face:part.item_id.endsWith('left')?0:1}]);
  }
  const left=items.find(it=>it.item_id.endsWith('side-left'));
  assert.throws(()=>nativeMetalDrawers(items,()=>material('thin')),/18 мм/);
  left.blank_machining[0].width=12;
  assert.throws(()=>nativeMetalDrawers(items,material),/четверть/);
 }
});
test('SKU replacement reselects 18 mm stock after 16 mm drawers, changes drilling source and length, and supports undo',()=>{
 let state={items:kitchen('av-101',500),room:{width:5200,height:2600,depth:3200}};
 const adapter={state,get room(){return state.room},get items(){return state.items},validate:()=>null,
  snapshot:()=>structuredClone({scene:state}),restore:x=>{adapter.state=state=x.scene},notify(){}};
 const app={adapter,history:new History(adapter)};
 for(const length of [450,500]){
  const plan=planHardware(adapter,{drawers:'Blum'},{drawers:'760h'+length+'0s'});
  assert.equal(plan.count,2,JSON.stringify(plan.cabinets.map(c=>c.skip)));
  applyHardware(app,plan);
  const floor=adapter.items.find(it=>it.drawer_kit);
  assert.deepEqual([floor.width,floor.depth,floor.height],[518,length-10,18]);
  assert.equal(floor.body_variant_id,'board');
  const {rows}=nativeMetalDrawers(adapter.items,material);
  assert.equal(rows[1].source_sha256,fit(length).kit.fragment.sha);
 }
 app.history.undo();
 assert.equal(adapter.items.find(it=>it.drawer_kit).depth,440);
});
test('Project change respects manual machining and is atomic when an opening is too shallow',()=>{
 const items=kitchen('av-101',500);
 const a={items,room:{width:5200,height:2600,depth:3200},validate:()=>null};
 items.find(it=>it.drawer_kit).blank_edge_overrides='-1--';
 const before=structuredClone(items);
 const plan=planHardware(a,{drawers:'Blum'},{drawers:'760H5000S'});
 assert.equal(plan.count,0);
 assert.deepEqual(items,before);
 assert.throws(()=>fit(500,350,564,502));
});
