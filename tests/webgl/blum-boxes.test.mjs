import test from 'node:test';
import assert from 'node:assert/strict';
import {fitMetalDrawer,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {blumBoxes} from '../../backend/v2/cabinet_assets/planner/blum-boxes.mjs';
import {drawerMaker,drawerSeriesPhoto} from '../../backend/v2/cabinet_assets/planner/drawer-system-cards.mjs';
import {kitSearchCodes} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {planHardware,applyHardware} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';

const material=id=>({variant_id:id,thickness:['front','body'].includes(id)?18:16});
function assemble(id,n,w=600){
 const depth=Math.max(560,n+75),spec=blumBoxes[id]?.inside?
  wardrobeSpec({width:w,height:820,depth,thickness:18,back:false,sections:1,sectionShelves:[0],
    drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null,system:id,guideLength:n},{height:null,system:id,guideLength:n}]}]}):
  kitchenSpec({...kitchenFields('base-drawer-unit'),handle:'none',height:780,width:w,depth,drawerSeries:'',
    drawerSystems:[id,id],drawerLengths:[n,n],drawerPins:[true,true]});
 const position={x:0,z:0,elevation_mm:0,rotation:90};
 const b=buildCarcass(spec,{idPrefix:'qa',name:'qa',bodyMaterialId:'body',frontMaterialId:'front',metalMaterialId:'metal'});
 return placeCarcass(b,position).map(p=>({...p,assistant_carcass:{spec,position,name:'qa',group_id:'qa'}}));
}
test('Blum metal boxes bind every side, opening mode, length and board gauge to one native assembly',()=>{
 const ids=new Set(),families=new Set();
 for(const [id,p] of Object.entries(blumBoxes)){
  families.add(p.series);
  assert.equal(drawerMaker(id),'Blum');
  assert.match(p.photoSource,/^https:\/\/www.blum.com\//);
  assert.match(drawerSeriesPhoto(id),/\/blum-(tandembox|metabox|legrabox)\.jpg$/);
  for(const k of p.sizes[0].kits){
   const n=k.length,opts={mountWidth:564,inside:p.inside,clearDepth:k.range[0]+1,guideLength:n,facadeHeight:350};
   const fit=fitMetalDrawer(id,opts);
   assert.equal(fit.kit,k);
   if(p.glass){
    assert.ok(k.hardware.some(h=>h.article.startsWith('ZE7W482G')));
    for(const mountWidth of [563,565,664])assert.throws(()=>fitMetalDrawer(id,{...opts,mountWidth}),/ZE7W482G/);
   }
   assert.throws(()=>fitMetalDrawer(id,{...opts,clearDepth:k.range[0]}));
   assert.throws(()=>fitMetalDrawer(id,{...opts,facadeHeight:k.height-1}));
   assert.throws(()=>fitMetalDrawer(id,{...opts,mountWidth:k.maxWidth+1}));
   assert.throws(()=>fitMetalDrawer(id,{...opts,inside:!opts.inside}));
   assert.equal(ids.has(k.fragment.sha),false);ids.add(k.fragment.sha);
   // White inner K has a 2 mm setback in its signed fragment.
   const recessedK=/^tb-k-i-w(?:16t?|18)$/.test(id);
   assert.equal(k.pilots.includes(p.innerBoard||recessedK?39:37),true);
   if(recessedK)assert.deepEqual(k.pilots,n===450?[39,167,263]:[39,263,295]);
   if(id.startsWith('tb-f-')&&p.touch){
    assert.equal(k.height,267);
    assert.deepEqual(k.faceHoles,[50.5,82.5,178.5,250.5]);
    assert.ok(k.hardware.some(h=>h.article.startsWith('ZRR.5200')));
   }
   assert.equal(k.pilots.length,new Set(k.pilots).size);
   assert.equal(k.faceHoles.length===0,p.inside);
   const codes=kitSearchCodes(fit);
   assert.ok(codes.every(code=>/^(?:378|770|780|320|57[68]\.|75[03]\.)/.test(code)&&code.slice(4,7)===String(n)));
   const items=assemble(id,n);
   const floors=items.filter(it=>it.drawer_kit);
   assert.equal(floors.length,2);
   for(const floor of floors){
    assert.equal(floor.height,p.stock,id);
    assert.equal(floor.width,564-({TANDEMBOX:75,LEGRABOX:35,METABOX:31})[p.series],id);
    assert.equal(floor.depth,n-({TANDEMBOX:p.stock+8,LEGRABOX:10,METABOX:p.innerBoard?18:2})[p.series],id);
   }
   const {rows,suppress}=nativeMetalDrawers(items,material);
   assert.equal(suppress.size,p.innerBoard?6:4);assert.equal(rows.length,2);
   for(const r of rows){
    assert.equal(r.source_sha256,k.fragment.sha);
    assert.equal(r.source_file,k.fragment.source);
    assert.equal(r.metal_drawer_materials.rear.thickness,p.stock);
    assert.equal(r.target.width,564);
   }
   if(p.innerBoard){
    const front=items.find(it=>it.item_id.endsWith(':drawer-0-0-front'));
    assert.equal(p.stock,16);
    assert.deepEqual([front.width,front.height,front.depth,front.blank_edge_code,front.blank_edge_thickness_mm],[500,p.sideHeight-25,16,'1111',1]);
    assert.ok(suppress.has(front.item_id));
    if(n===550)assert.deepEqual(k.pilots,[39,167,519]);
    front.width-=2;
    assert.throws(()=>nativeMetalDrawers(items,material),/внутреннюю панель/);
    front.width+=2;
   }
   const rear=items.find(it=>it.item_id.endsWith(':drawer-0-0-rear'));rear.height++;
   assert.throws(()=>nativeMetalDrawers(items,material),/обработка/);
  }
 }
 assert.equal(families.size,3);
 assert.equal(ids.size,834);
});
test('Choosing a specific system repins identical runner SKUs and updates stock, back, drilling and undo',()=>{
 let state={items:assemble('av-101',500),room:{width:5200,height:2600,depth:3200}};
 const adapter={state,get room(){return state.room},get items(){return state.items},validate:()=>null,
    snapshot:()=>structuredClone({scene:state}),restore:x=>{adapter.state=state=x.scene},notify(){}};
 const app={adapter,history:new History(adapter)};
 for(const [blumSystem,drawers,depth,stock,width] of [
  ['tb-m-w18','578.4501M',424,18,489],['tb-m-w16','578.4501M',426,16,489],
  ['tb-c-w16t','578.5001M',476,16,489],['lb-c-w16','770C5002S',490,16,529],['mb-h-w16','320H4500C',448,16,533]]){
  const before=JSON.stringify(adapter.items);
  const review=()=>planHardware(adapter,{drawers:'Blum'},{drawers,blumSystem,blumTouch:blumBoxes[blumSystem].touch});
  const plan=review();
  assert.equal(plan.count,2,JSON.stringify(plan.cabinets));
  assert.ok(plan.cabinets[0].rows.every(r=>r.note.includes('оси на стойках')));
  applyHardware(app,plan);
  const floors=adapter.items.filter(a=>a.drawer_kit);
  assert.equal(floors.length,2);
  assert.ok(floors.every(f=>f.drawer_kit.system===blumSystem&&f.width===width&&f.height===stock&&f.depth===depth));
  assert.equal(review().count,0);
  app.history.undo();assert.equal(JSON.stringify(adapter.items),before);
  applyHardware(app,review());
 }
});