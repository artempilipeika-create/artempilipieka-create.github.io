import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {updatePanelFit} from '../../backend/v2/cabinet_assets/planner/panel-machining-ui.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {shelfSupportPlan} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {insertShelves} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';

const basic=()=>({...newWardrobe(),width:900,height:2000,depth:600,sectionShelves:[2]});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'depth'});
const item=(b,key)=>b.parts.find(p=>p.key===key).item;
test('The four shelf datums adjust bindings and all holder seats, leaving the neighbouring shelf untouched',()=>{
 const f=basic(),original=structuredClone(f),standard=build(f);
 for(const [anchor,z] of [['front',50],['center',0],['back',-50],['offset',25.5]]){
  const next=updatePanelFit(f,'shelf-0-0',{depth:500,anchor,...(anchor==='offset'?{offset:24.5}:{})});
  const b=build(next),p=item(b,'shelf-0-0');
  assert.equal(p.depth,500);assert.equal(p.z,z);assert.equal(p.blank_binding.depth_offset_mm,z);
  assert.deepEqual(item(b,'shelf-0-1'),item(standard,'shelf-0-1'));
  const holes=shelfSupportPlan(p,b.items);
  assert.equal(holes.parts.length,4);assert.deepEqual(holes.parts.map(r=>r.z),[-213,213,-213,213]);
  assert.deepEqual(build(updatePanelFit(next,'shelf-0-0',null)).items,standard.items);
 }
 assert.throws(()=>updatePanelFit(f,'shelf-0-0',{anchor:'front',depth:620}),/доступно/);
 assert.deepEqual(f,original);
});

test('A partial divider and both shelf columns inherit the available fixing area',()=>{
 const f=editPartition(basic(),{section:0,level:0}).fields;
 insertShelves(f,{section:0,level:0,column:0,opening:0},1);
 const next=updatePanelFit(f,'niche-0-0-divider',{depth:440,anchor:'center'});
 const built=build(next),post=item(built,'niche-0-0-divider'),shelf=item(built,'shelf-niche-0-0-0-0');
 assert.equal(post.depth,440);assert.equal(shelf.depth,440);assert.equal(post.z,shelf.z);
 const below=updatePanelFit(next,'shelf-niche-0-0-0-0',{depth:300,anchor:'front'});
 assert.equal(item(build(below),'shelf-niche-0-0-0-0').z,post.z+70);
 assert.throws(()=>updatePanelFit(next,'shelf-niche-0-0-0-0',{depth:500,anchor:'center'}),/доступно/);
});

test('Bindings and front/rear joints use the clipped bearing. HDF and attached hinges prevent conflicting side edits',()=>{
 const f=basic();
 assert.throws(()=>updatePanelFit(f,'left',{depth:500,anchor:'front'}),/Задняя стенка/);
 assert.throws(()=>updatePanelFit({...f,front:{swing:'pair',offset:90}},'left',{depth:500,anchor:'back'}),/петли/);
 const plain=build(updatePanelFit({...f,back:false},'left',{depth:500,anchor:'center'}));
 for(const k of ['left','top','bottom','shelf-0-0'])assert.equal(item(plain,k).depth,500);
 assert.equal(item(plain,'right').depth,600);
 const drawing=wardrobeDrawing(plain,'sections',0,null,null,{editor:true,bodySizing:true});
 assert.match(drawing.svg,/data-body-part="left"/);
 assert.throws(()=>updatePanelFit({...f,shelfChoices:[['board/confirmat','board/confirmat']]},'shelf-0-0',{depth:130,anchor:'front'}),/глубин/);
 const reduced=updatePanelFit(f,'shelf-0-0',{depth:400,anchor:'center'});
 insertShelves(reduced,{section:0,level:0},1);
 assert.equal(reduced.partFits['shelf-0-1'].depth,400);
});

for(const rotation of [0,90,180,270])test('Rotated cabinet retains material, machining and support fit through the real editor at '+rotation,()=>{
 const f={...basic(),sections:2,sectionShelves:[1,1],width:1100};
 f.partFits={left:{depth:540,anchor:'back',edges:'1111',grain:'width',stock:18,material:DEFAULT_MATERIALS.front_variant_id},
   'divider-0':{depth:480,anchor:'back'},'shelf-0-0':{depth:410,anchor:'offset',offset:21}};
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 const spec=wardrobeSpec(f);
 const plan=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}});
 state.items=plan.next;
 const get=key=>state.items.find(i=>i.item_id.endsWith(':'+key));
 assert.equal(get('left').body_variant_id,DEFAULT_MATERIALS.front_variant_id);
 assert.equal(get('left').blank_grain.axis,'width');
 assert.equal(get('left').blank_edge_code,'1111');
 assert.equal(get('right').depth,600);assert.equal(get('top').depth,540);
 assert.equal(get('divider-0').depth,480);assert.equal(get('shelf-0-0').depth,410);
 assert.equal(get('shelf-1-0').depth,480);
 adapter.select(get('left').item_id);
 const current=selectedCarcass(adapter);assert.deepEqual(current.metadata.spec.partFits,f.partFits);
 assert.ok(nativeCarcassJoints(state.items).length);
 if(process.env.MF_DEPTH_TEST_OUTPUT&&rotation===90)writeFileSync(process.env.MF_DEPTH_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec({...f,width:1200})},{}).next;
 assert.equal(get('left').depth,540);assert.equal(get('left').body_variant_id,DEFAULT_MATERIALS.front_variant_id);
});
