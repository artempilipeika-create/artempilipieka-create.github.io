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

test('Martin Forest MOVENTO keeps the two workshop-proven 760H pairs and their original native assemblies',()=>{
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
 assert.equal(fit(null,300,564,720).kit.length,600);
 assert.equal(fit(null,300,564,452).kit.length,400);
 assert.throws(()=>fit(null,300,564,252));
 for(const width of [363,646.5,965])assert.throws(()=>fit(500,350,width));
 for(const length of [260,310,320,380,520,700])assert.throws(()=>fit(length));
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

import {metalDrawerSystems} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
test('All Blum wood drawer variants are selectable by length with one native runner per box',()=>{
 let total=0,proven=0;
 for(const [key,p] of Object.entries(metalDrawerSystems).filter(([id])=>id.startsWith('blum-'))){
  assert.equal(drawerMaker(key),'Blum');
  for(const k of p.sizes[0].kits){
   const code=k.hardware[0].article;
   assert.ok(kitSearchCodes({kit:k}).includes(code));
   const n=k.length;
   for(const h of [180,240,310]){
    const pick=clearDepth=>fitMetalDrawer(key,{inside:false,mountWidth:564,guideLength:n,facadeHeight:h,clearDepth});
    assert.throws(()=>pick(n+2));
    const {kit}=pick(n+3);
    assert.equal(kit.hardware[0].article,code);
    assert.equal(kit.boards.bottom.d,n-10);
    assert.equal(kit.boards.bottom.deduction,code[3]==='F'?53:46);
    assert.equal(kit.boards['side-left'].x,-kit.boards['side-right'].x);
    assert.equal(kit.boards.bottom.deduction,2*(kit.boards['side-left'].x+9));
   }
   total++;
   if(k.shop){proven++;continue}
   assert.equal(k.fragment.faceGap,p.touch?(code.startsWith('7')?3:4):0);
   assert.ok(k.fragment.runner.sha.match(/^[a-f0-9]{64}$/));
   assert.ok(k.fragment.pilots.includes(37));
  }
 }
 assert.equal(total,79);assert.equal(proven,2);
});
test('TANDEM 551H, 560F and MOVENTO each resize both native frames, including quarter-turn layouts',()=>{
 for(const [id,n,w]of [['blum-tandem-551h',510,518],['blum-tandem-560f',450,511],['blum-movento-766h-push',550,518],['blum-tandem-550f-push',450,511]]){
  for(const rot of [0,90,180,270]){
   const items=kitchen(id,n,600,780,rot);
   const {rows,suppress}=nativeMetalDrawers(items,material);
   assert.equal(rows.length,4);assert.equal(suppress.size,8);
   const [box,runner]=rows;
   assert.equal(box.blum_board,runner.source_sha256);
   assert.equal(box.target.depth,n-10);assert.equal(box.target.width,w+36);
   assert.equal(runner.target.width,564);assert.equal(runner.rotation,rot);
   assert.equal(box.position.y,runner.position.y+20.5);
   assert.equal(items.find(p=>p.drawer_kit).width,w);
  }
 }
});
test('An exact code changes both boxes and reselects thickness, drilling, and the specified TIP-ON version',()=>{
 let state={items:kitchen('av-101',500),room:{width:5200,height:2600,depth:3200}};
 const adapter={state,get room(){return state.room},get items(){return state.items},validate:()=>null,
  snapshot:()=>structuredClone({scene:state}),restore:x=>{adapter.state=state=x.scene},notify(){}};
 const app={adapter,history:new History(adapter)};
 for(const [code,id,touch,width] of [['551H5101B','blum-tandem-551h',false,518],['560F4500B','blum-tandem-560f',false,511],['760H5000S',mv,false,518],['760H5000S',mv+'-760h-push',true,518],['760H5000S',mv,false,518]]){
  const plan=planHardware(adapter,{drawers:'Blum'},{drawers:code,blumTouch:touch});
  assert.equal(plan.count,2,JSON.stringify(plan.cabinets.map(c=>c.skip)));
  applyHardware(app,plan);
  const floor=adapter.items.find(it=>it.drawer_kit);
  assert.equal(floor.drawer_kit.system,id);
  assert.equal(floor.width,width);
  assert.equal(floor.depth,Number(code.slice(4,7))-10);
 }
});
