import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {cellGeometry,insertShelves,setClearWidth} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints,dividerEnds} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {shelfSupportPlan} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const pos={section:0,level:0};
const edit=(f,p)=>editPartition(f,{...pos,...p}).fields;
const move=(f,i,h,end='top')=>edit(f,{postIndex:i,end,mm:h+18});
const add=(f,i,count=1,end='top')=>edit(f,{postIndex:i,end,bridgeCount:count});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const basic=()=>({...newWardrobe(),width:1300,height:2100,depth:600});
function multiple(){
 let f=edit(basic(),{});
 for(const addColumn of [0,2])f=edit(f,{addColumn});
 return f;
}
function varied(){
 let f=multiple();
 for(const [i,h] of [600,1300,900].entries())f=move(f,i,h);
 return f;
}
function complete(){
 let f=add(move(varied(),1,202,'bottom'),0,2);
 f=add(f,1,1,'bottom');
 for(let i=0;i<4;i++)insertShelves(f,{...pos,column:i,opening:0},2);
 return f;
}
const item=(b,k)=>b.items.find(i=>i.item_id==='p:'+k);
test('T shelves end on the nearest taller supports and merge at equal heights',()=>{
 const f=varied(),b=build(f);
 const a=item(b,'shelf-niche-0-0-cap-0-top'),c=item(b,'shelf-niche-0-0-cap-1-top');
 assert.equal(a.width,623);assert.equal(c.width,1264);
 assert.equal(a.blank_binding.right_id,'p:niche-0-0-1-divider');
 assert.equal(a.blank_binding.left_id,'p:left');
 const equal=build(move(f,0,1300));
 assert.equal(item(equal,'shelf-niche-0-0-cap-0-top').width,1264);
 assert.equal(item(equal,'shelf-niche-0-0-cap-1-top'),undefined);
 // Two equal shelves on opposite sides of a taller post would drill the same holes.
 assert.throws(()=>build(move(f,2,600)),/Встречная присадка/);
 const symmetric=build(move(f,2,620));
 assert.equal(item(symmetric,'shelf-niche-0-0-cap-0-top').width,623);
 assert.equal(item(symmetric,'shelf-niche-0-0-cap-2-top').width,623);
 const svg=wardrobeDrawing(b,'sections',0,null,null,{editor:true,level:0,column:0}).svg;
 assert.equal(svg.match(/data-post-index=/g).length,6);
 assert.equal(svg.match(/data-bridge-slot=/g).length,3);
});
test('Both edges are independent. Standard shelves retain measured opening sizes and follow the correct support pair',()=>{
 const f=complete(),b=build(f);
 const post=item(b,'niche-0-0-1-divider');
 assert.equal(post.height,1098);assert.equal(post.elevation_mm,220);
 for(const [column,height] of [600,398,698,900].entries()){
   const cell={...pos,column,opening:0};
   assert.equal(cellGeometry(f,cell).sizes.reduce((a,v)=>a+v,36),height);
 }
 setClearWidth(f,{...pos,column:0,opening:0},245);
 const changed=build(f);
 assert.equal(item(changed,'shelf-niche-0-0-cap-0-top').width,623);
 assert.equal(item(changed,'shelf-niche-0-0-0-0').width,243);
 assert.equal(item(build({...f,height:2300}),'niche-0-0-1-divider').height,1098);
});
test('A complete middle upright isolates independent upper and lower runs',()=>{
 let f=move(multiple(),0,550);
 f=move(f,2,1250,'bottom');
 f=add(add(f,0),2,2,'bottom');
 const b=build(f),middle=item(b,'niche-0-0-1-divider');
 assert.equal(item(b,'shelf-niche-0-0-cap-0-top').blank_binding.right_id,middle.item_id);
 assert.equal(item(b,'shelf-niche-0-0-cap-2-bottom').blank_binding.left_id,middle.item_id);
 assert.equal(item(b,'shelf-niche-0-0-cap-2-bottom-1').blank_binding.left_id,middle.item_id);
 assert.throws(()=>move(f,1,1600),/общий проём/);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(f)},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:90,x:0,z:0,elevation_mm:0}}).next;
 if(process.env.MF_POSTS_TEST_OUTPUT)writeFileSync(process.env.MF_POSTS_TEST_OUTPUT+'.islands',JSON.stringify({schema_version:2,room:state.room,items:state.items}));
});
test('Invalid geometry or attached machining never mutates the source assembly',()=>{
 const f=varied(),copy=structuredClone(f);
 assert.throws(()=>move(f,0,1250),/60 мм/);
 assert.throws(()=>move(f,0,2050),/60 мм/);
 assert.throws(()=>move(f,2,700,'bottom'),/общий проём/);
 assert.throws(()=>move(f,0,50),/100 мм/);
 assert.throws(()=>edit(f,{end:'top',mm:1000}),/границ/);
 assert.throws(()=>move({...f,lighting:{'niche-0-0-divider':[{}]}},0,650),/подсветка/);
 const protectedShelf={...f,cutouts:{'shelf-niche-0-0-cap-0-top':[{}]}};
 assert.throws(()=>move(protectedShelf,0,650),/обработка/);
 assert.deepEqual(move(protectedShelf,1,1200).cutouts,protectedShelf.cutouts);
 assert.throws(()=>edit(add(f,1),{resetHeights:true}),/перенесите/);
 assert.deepEqual(f,copy);
 const reset=edit(f,{resetHeights:true});
 assert.equal(reset.nicheSplits[0].postRanges,undefined);
 assert.deepEqual(build(reset).items,build(multiple()).items);
});
test('Locked openings and additional columns keep their support datums',()=>{
 const f=varied();
 f.nicheSplits[0].columns[0]={gaps:[370,null],locks:[0]};
 assert.throws(()=>move(f,0,420),/закреплённых/);
 const split=edit(f,{addColumn:0});
 assert.equal(split.nicheSplits[0].columns.length,5);
 assert.equal(item(build(split),'niche-0-0-divider').height,600);
 const merged=edit(split,{removeColumn:0});
 assert.equal(merged.nicheSplits[0].columns.length,4);
 assert.equal(cellGeometry(merged,{...pos,column:0,opening:0}).sizes[0],370);
});
test('A raised split in a second section keeps a reversed lower T and its local floor datum',()=>{
 let f={...basic(),sections:2,sectionShelves:[1,1],width:1700,feet:{article:'86505',front:80,rear:50}};
 const update=req=>{f=editPartition(f,{section:1,level:1,...req}).fields;};
 update({});update({addColumn:0});
 const base=cellGeometry(f,{section:1,level:1,column:0,opening:0}).rooms[0].bottom;
 update({postIndex:0,end:'bottom',mm:base+310});
 update({postIndex:1,end:'top',mm:base+800});
 update({postIndex:0,end:'bottom',bridgeCount:2});
 const spec=wardrobeSpec(f),built=build(f);
 const shelf=item(built,'shelf-niche-1-1-cap-0-bottom');
 assert.equal(shelf.elevation_mm,item(built,'shelf-1-0').elevation_mm+310);
 assert.equal(shelf.blank_binding.left_id,'p:divider-0');
 assert.equal(shelf.blank_binding.right_id,'p:niche-1-1-1-divider');
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:270,x:0,z:0,elevation_mm:0}}).next;
 if(process.env.MF_POSTS_TEST_OUTPUT)writeFileSync(process.env.MF_POSTS_TEST_OUTPUT+'.second',JSON.stringify({schema_version:2,room:state.room,items:state.items}));
});
for(const rotation of [0,90,180,270])test('Manufacturing bindings and native joints survive re-opening at '+rotation,()=>{
 const f=complete(),spec=wardrobeSpec(f);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
 const get=k=>state.items.find(i=>i.item_id.endsWith(':'+k));
 const post=get('niche-0-0-1-divider');
 adapter.select(post.item_id);
 const current=selectedCarcass(adapter);assert.deepEqual(current.metadata.spec.nicheSplits,spec.nicheSplits);
 const ends=dividerEnds(post);
 for(const end of ends)assert.ok(end.hostId.endsWith(':shelf-niche-0-0-cap-1-'+end.level));
 const native=nativeCarcassJoints(state.items);
 const mounted=native.filter(j=>j.joined_panel_id===post.item_id);
 assert.equal(mounted.length,8);
 assert.equal(mounted.filter(j=>j.position.y===220).length,4);
 assert.equal(mounted.filter(j=>j.position.y===1318).length,4);
 assert.equal(shelfSupportPlan(get('shelf-niche-0-0-cap-0-top-1'),state.items).parts.length,4);
 if(process.env.MF_POSTS_TEST_OUTPUT&&rotation===90)writeFileSync(process.env.MF_POSTS_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec({...f,width:1400})},{}).next;
 assert.equal(get('shelf-niche-0-0-cap-1-top').width,1364);
});
