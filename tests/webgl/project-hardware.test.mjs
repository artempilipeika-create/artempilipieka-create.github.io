import test from 'node:test';
import assert from 'node:assert/strict';
import {planHardware,applyHardware,articleOptions} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';

import {fitMetalDrawer,metalDrawerSystems} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {kitSearchCodes,drawerBoardText} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';

test('Blum sides and AKS assemblies resolve with both board dimensions, excluding fasteners',()=>{
 const found=new Set();
 for(const [id,p] of Object.entries(metalDrawerSystems)){
  if(!/^(slimbox|legrabox)/.test(id))continue;
  for(const size of p.sizes)for(const kit of size.kits){
   if(kit.missing)continue;
   const facadeHeight=Math.max(kit.height,size.range[0]+1);
   const fit=fitMetalDrawer(id,{clearDepth:kit.range[0]+1,mountWidth:564,facadeHeight,inside:p.inside,guideLength:kit.length});
   assert.equal(fit.kit,kit);
   const codes=kitSearchCodes(fit);
   assert.ok(!codes.includes('81320'));
   if(id.startsWith('legrabox')){
    const side=codes.find(x=>x.startsWith('770'));
    assert.equal(side,'770'+id.at(-1).toUpperCase()+kit.length+'2S');
    found.add(side);
   }else assert.ok(codes.some(s=>/^\d{5,6}$/.test(s)));
   const {size:bottom,back}=drawerBoardText(fit);
   assert.ok(bottom.endsWith(' мм')&&back.endsWith(' мм'));
  }
 }
 assert.equal(found.size,18);
});
test('exact side code pins the LEGRABOX variant with a rear panel preview',()=>{
 const plan=planHardware(example().adapter,{drawers:'Blum'},{drawers:'770m4502s'});
 assert.ok(plan.count>0);
 for(const row of plan.cabinets[2].rows){
  assert.match(row.to,/царга 770M4502S/);
  assert.match(row.note,/Задняя стенка .* → 526 × 63 мм/);
  assert.equal(row.length,450);
 }
 assert.equal(planHardware(example().adapter,{drawers:'Blum'},{drawers:'770F6502S'}).count,0);
});
function example(){
 const items=[];
 for(const [i,id] of ['alpha','beta','gamma'].entries()){
  const spec=i<2?wardrobeSpec({width:540,height:720,depth:510,thickness:18,back:false,sections:1,sectionShelves:[1],
   shelfChoices:[['6/48846']],front:{swing:'left',offset:90,hinges:{'door-left':{article:'9090260',manual:true}}}}):
   kitchenSpec({...kitchenFields('base-drawer-unit'),handle:'none',height:780,width:600,depth:550,
    drawerSystems:['av-101','av-187'],drawerLengths:[450,500],drawerPins:[true,true],drawerSeries:''});
  const position={x:(i-1)*860,z:0,elevation_mm:0,rotation:0};
  const built=buildCarcass(spec,{idPrefix:id,name:id});
  items.push(...placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,position,name:id,group_id:id}})));
 }
 let state={items,room:{width:5200,height:2600,depth:3200}};
 const adapter={state,get room(){return state.room},get items(){return state.items},validate:()=>null,
   snapshot:()=>structuredClone({scene:state}),restore:x=>{adapter.state=state=x.scene},notify(){}};
 return {adapter,history:new History(adapter)};
}
test('batch preview recomputes drilling and panels, retains exclusions and undoes the entire project in one step',()=>{
 const app=example(),a=app.adapter,before=structuredClone(a.items);
 const brands={hinges:'BOYARD',drawers:'Blum',glass:'Italiana Ferramenta'};
 const p=planHardware(a,brands,{hinges:'H302A02/2510'},new Set(['beta']));
 assert.deepEqual(a.items,before);
 assert.equal(p.count,4);
 assert.equal(p.cabinets[0].rows[0].sku,'H302A02/2510');
 assert.equal(p.cabinets[1].excluded,true);
 assert.match(p.cabinets[2].rows[0].note,/540 × 429 мм → 529 × 440 мм/);
 applyHardware(app,p);
 assert.deepEqual(a.state.hardwareBrands,brands);
 assert.deepEqual(a.items.filter(x=>x.assistant_carcass.group_id==='beta'),before.filter(x=>x.assistant_carcass.group_id==='beta'));
 assert.equal(a.items.find(x=>x.item_id==='gamma:drawer-0-0-bottom').width,529);
 assert.equal(app.history.undoStack.length,1);
 app.history.undo();assert.deepEqual(a.items,before);assert.equal(a.state.hardwareBrands,undefined);
 app.history.redo();assert.deepEqual(a.state.hardwareBrands,brands);
});
test('wrong SKU never resolves to another model and stale preview cannot override edits',()=>{
 const app=example(),a=app.adapter;
 const wrong=planHardware(a,{drawers:'Blum',hinges:'BOYARD'},{drawers:'BAD',hinges:'9090260'});
 assert.equal(wrong.count,0);
 const plan=planHardware(a,{hinges:'Hettich'},{hinges:'9071205'});
 assert.equal(plan.count,2);
 a.items[0].production_note='Сохранить';
 assert.throws(()=>applyHardware(app,plan),/Проект изменился/);
 assert.equal(a.items[0].production_note,'Сохранить');
 assert.ok(articleOptions('drawers','Blum').some(([sku])=>sku==='750.5001S'));
});
test('edited and pinned native modules are left intact',()=>{
 const {adapter:a}=example();
 a.items.find(p=>p.item_id==='alpha:door-left').height-=1;
 a.items.push({item_id:'pinned',bazis_file:'original.b3d',bazis_sha256:'digest'});
 const plan=planHardware(a,{hinges:'BOYARD'});
 assert.equal(plan.count,1);
 assert.ok(plan.cabinets.find(c=>c.id==='alpha').error);
 assert.deepEqual(plan.next.at(-1),a.items.at(-1));
});
