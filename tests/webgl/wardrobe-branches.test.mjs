import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {insertShelves,deleteShelf} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {newRod,nativeRods,rodRoom} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {defaultFitting,nativeFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints,dividerEnds} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {shelfSupportPlan} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {copyPanels,pastePanels,removePanels} from '../../backend/v2/cabinet_assets/planner/wardrobe-custom-commands.mjs';

const pos={section:0,level:0};
const edit=(f,p)=>editPartition(f,{...pos,...p}).fields;
const tree=(f,b)=>edit(f,{branch:b});
const add=(f,opening,parent,column=0)=>tree(f,{add:true,opening,column,parent});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const basic=()=>({...newWardrobe(),width:2000,height:2100,depth:600});
const row={system:'lira-1708',anchor:'front',offset:70,face:0,start:20,end:10};
test('Nested lights keep the correct hosts through a change in the parent height',()=>{
 const f=multiple(),key='shelf-niche-0-0-100-0';
 f.lighting={[key]:[row]};
 const before=build(f),after=build(edit(f,{postIndex:0,end:'top',mm:1620}));
 for(const b of [before,after]){
   assert.deepEqual(b.spec.lighting[key],[row]);
   const light=b.parts.find(p=>p.key===key).item.blank_machining.find(c=>c.lightSystem);
   assert.equal(light.start,20);assert.equal(light.end,10);
   assert.match(wardrobeDrawing(b,'lighting',0,null,null,{lighting:true,partKey:key}).svg,/data-light-row="0"/);
 }
});
test('Custom board has individual material, edges, lighting and actual fasteners',()=>{
 const id='a123456789',key='custom-'+id;
 const p={id,name:'Дополнительная полка',section:0,level:0,opening:0,axis:'horizontal',left:0,floor:230,front:50,length:964,width:420,fixing:'confirmat'};
 const f={...basic(),width:1000,nichePanels:[p],lighting:{[key]:[row]},
  partFits:{[key]:{material:'71118e45-0ce3-534b-ad68-db1238304f18',stock:18,edges:'1101',grain:'width'}}};
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const spec=wardrobeSpec(f);
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:0,x:0,z:0,elevation_mm:0}}).next;
 const detail=state.items.find(i=>i.item_id.endsWith(':'+key));
 assert.equal(detail.blank_shelf,'board/confirmat');
 assert.equal(detail.blank_edge_code,'1101');
 assert.equal(detail.blank_grain.axis,'width');
 assert.equal(detail.body_variant_id,f.partFits[key].material);
 assert.equal(nativeCarcassJoints(state.items).filter(j=>j.joined_panel_id===detail.item_id).length,4);
 if(process.env.MF_BRANCH_TEST_OUTPUT)writeFileSync(process.env.MF_BRANCH_TEST_OUTPUT+'.own',JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 const [copy]=pastePanels(f,copyPanels(f,[id]),null,[0,200]);
 assert.equal(f.nichePanels[1].fixing,'confirmat');
 assert.deepEqual(f.partFits['custom-'+copy],f.partFits[key]);
 assert.deepEqual(f.lighting['custom-'+copy],f.lighting[key]);build(f);
 removePanels(f,[copy]);
 p.left=3;p.length-=3;
 assert.throws(()=>build(f),/от стойки/);
});
function multiple(){
 let f=edit(edit(basic(),{}),{addColumn:1});
 f=edit(f,{postIndex:0,end:'top',mm:1818});
 insertShelves(f,{...pos,column:0,opening:0},2);
 f=tree(add(f,0),{id:0,column:0,count:1});
 f=tree(add(f,2),{id:1,leftWidth:330});
 f=tree(add(f,1,0),{id:2,column:1,count:1});
 return f;
}
test('Branches can nest repeatedly between local shelves with different tops',()=>{
 const f=multiple(),b=build(f),get=k=>b.items.find(i=>i.item_id==='p:'+k);
 assert.ok(get('shelf-niche-0-0-0-0').blank_shelf.startsWith('board/cam'));
 assert.equal(get('niche-0-0-100-divider').height,588);
 assert.equal(get('niche-0-0-101-divider').elevation_mm,1230);
 assert.equal(get('niche-0-0-102-divider').height,285);
 assert.equal(get('shelf-niche-0-0-105-0').blank_binding.left_id,'p:niche-0-0-102-divider');
 assert.equal(build(edit(f,{postIndex:0,end:'top',mm:1518})).items.find(i=>i.item_id==='p:niche-0-0-101-divider').height,288);
});
test('Locked parent shelf, unsupported and overlapping edits preserve source',()=>{
 const f=multiple(),old=structuredClone(f);
 assert.throws(()=>deleteShelf(f,{...pos,column:0,opening:0}),/удерживает/);
 assert.throws(()=>add(f,0),/Один проём/);
 assert.throws(()=>tree(f,{id:0,remove:true}),/зависимые/);
 assert.throws(()=>tree(f,{id:2,leftWidth:500}),/100/);
 assert.deepEqual(f,old);
 const p=add(edit(basic(),{}),0);
 p.machining={'niche-0-0-100-divider':[{}]};
 assert.throws(()=>tree(p,{id:0,remove:true}),/индивидуальные/);
 delete p.machining;
 assert.equal(tree(p,{id:0,remove:true}).nicheSplits[0].branches,undefined);
});
for(const rotation of [0,90,180,270])test('Saved branches and native drilling '+rotation,()=>{
 const f=multiple(),slot={section:0,level:0,column:0,nested:105,opening:0};
 f.rods=[newRod(slot,rodRoom(f,slot))];
 f.fittings=[defaultFitting('113750-top',{...slot,nested:102})];
 const spec=wardrobeSpec(f);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
 const get=k=>state.items.find(i=>i.item_id.endsWith(':'+k));
 const post=get('niche-0-0-102-divider');
 assert.equal(nativeRods(state.items)[0].host_blank_id,post.item_id);
 assert.equal(nativeFittings(state.items)[0].host_blank_id,get('shelf-niche-0-0-cap-0-top').item_id);
 adapter.select(post.item_id);
 const current=selectedCarcass(adapter);assert.deepEqual(current.metadata.spec.nicheSplits,spec.nicheSplits);
 const ends=dividerEnds(post);
 assert.ok(ends[0].hostId.endsWith(':shelf-niche-0-0-100-0'));
 assert.ok(ends[1].hostId.endsWith(':shelf-niche-0-0-0-0'));
 assert.ok(dividerEnds(get('niche-0-0-101-divider'))[1].hostId.endsWith(':shelf-niche-0-0-cap-0-top'));
 const mounted=nativeCarcassJoints(state.items).filter(j=>j.joined_panel_id===post.item_id);
 assert.equal(mounted.length,8);
 assert.equal(shelfSupportPlan(get('shelf-niche-0-0-105-0'),state.items).parts.length,4);
 if(process.env.MF_BRANCH_TEST_OUTPUT&&rotation===90)writeFileSync(process.env.MF_BRANCH_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec({...f,width:2100})},{}).next;
 assert.equal(nativeRods(state.items)[0].span_mm,rodRoom({...f,width:2100},slot).width);
 assert.equal(get('niche-0-0-102-divider').height,285);
});
