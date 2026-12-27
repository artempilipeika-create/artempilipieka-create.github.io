import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {furniture,lineAt,snapFurniture,shiftFurniture,toePlan} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {selectedCarcass,prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

function scenario(dresser=false,r=0,sections=1){
 const state={room:{width:5000,depth:5000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 for(const [i,x] of [-1000,0,1260].entries()){
  const f=dresser&&i===2?newDresser():{...newWardrobe(),width:1000,sections,sectionShelves:Array(sections).fill(0),height:1900,depth:i===2?429:579,front:{swing:'pair',offset:90}};
  if(f.dresser){f.depth=429;syncDresser(f);}
  f.feet={article:'86502',front:80,rear:60};
  if(i<2&&sections===1)Object.assign(f.feet,{left:'side',right:'side'});
  const spec=wardrobeSpec(f),box=surroundLayout(spec);
  const position={...worldPoint({x,z:-2500+box.depth/2},r),rotation:r,elevation_mm:0};
  state.items=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,drawerMaterialId:'df751abe-1905-48be-8f81-680d26665f09',rowPosition:position}).next;
 }
 return a;
}
const dump=(name,a,items)=>{if(process.env.MF_TEST_OUTPUT)writeFileSync(process.env.MF_TEST_OUTPUT+'/'+name+'.json',JSON.stringify({schema_version:2,room:a.room,items}));};
for(const rotation of [0,90,180,270])test('Snap in the closed facade plane, respect rear wall, 2780 limit and manual seam at '+rotation,()=>{
 const a=scenario(false,rotation),ids=furniture(a.items).map(u=>u.id),[one,two,three]=ids;
 const original=structuredClone(a.items);
 if(!rotation)dump('start',a,a.items);
 const snap=snapFurniture(a,a.items,three,two);
 assert.equal(snap.clearance,150);
 assert.equal(snap.step,0);
 assert.deepEqual(lineAt(furniture(snap.next),two),ids);
 assert.deepEqual(a.items,original);
 assert.throws(()=>snapFurniture(a,a.items,three,two,-1));
 assert.throws(()=>snapFurniture(a,a.items,two,three),/стен/);
 assert.throws(()=>shiftFurniture(a,a.items,[one],9900,9900));
 const backs=snapFurniture(a,a.items,three,two,1,'backs');
 assert.equal(backs.step,150);
 assert.throws(()=>toePlan(a,backs.next,ids),/линия/);
 const auto=toePlan(a,snap.next,ids);
 assert.deepEqual(auto.boards.map(b=>b.width),[1982,1000]);
 assert.equal(auto.cuts.length,3);
 const partial=toePlan(a,snap.next,ids,{breaks:[one]});
 assert.deepEqual(partial.boards.map(b=>b.width),[982,2000]);
 if(!rotation)dump('joined',a,partial.next);
 a.state.items=JSON.parse(JSON.stringify(partial.next));
 assert.throws(()=>shiftFurniture(a,a.items,[one],0,0),/общий/);
 for(const id of ids){a.select(id+':left');assert.equal(selectedCarcass(a).metadata.group_id,id);}
 const split=toePlan(a,a.items,ids,{mode:'separate'});
 assert.equal(split.cuts.length,0);
 assert.deepEqual(split.boards.map(b=>b.width),[964,964,1000]);
 const short=toePlan(a,a.items,ids,{sides:{[one]:{right:'short'},[two]:{left:'short',right:'short'}}});
 assert.equal(short.cuts.length,0);
 assert.deepEqual(short.boards.map(b=>b.width),[1982,1000]);
 assert.equal(toePlan(a,a.items,ids,{mode:'none'}).boards.length,0);
});
test('Wardrobes and floor dresser share a plinth despite a projecting top',()=>{
 const a=scenario(true),units=furniture(a.items),ids=units.map(u=>u.id);
 dump('mixed-start',a,a.items);
 const snap=snapFurniture(a,a.items,ids[2],ids[1]),after=furniture(snap.next);
 assert.equal(after[1].face,after[2].face);
 assert.equal(after[2].pos.rotation,0);
 assert.equal(after[2].spec.dresser.topOverhang,20);
 const plan=toePlan(a,snap.next,ids);
 assert.deepEqual(plan.boards.map(b=>b.width),[1982,1000]);
 assert.equal(plan.cuts.length,3);
 const mixed=toePlan(a,snap.next,ids,{breaks:[ids[0]]});
 assert.equal(mixed.boards[1].width,2000);
 assert.equal(mixed.boards[1].blank_plinth_run[1],ids[2]);
 dump('mixed',a,mixed.next);
});
test('One wardrobe, section plinths, clear and restore',()=>{
 const a=scenario(false,0,2),id=furniture(a.items)[0].id;
 const plan=toePlan(a,a.items,[id],{mode:'sections'});
 assert.deepEqual(plan.boards.map(b=>b.width),[500,500]);
 dump('section',a,plan.next);
 const empty=toePlan(a,plan.next,[id],{mode:'none'});
 assert.equal(empty.boards.length,0);
 assert.equal(toePlan(a,empty.next,[id],{mode:'whole'}).boards[0].width,1000);
});
