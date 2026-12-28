import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {bankCell,checkedBank,relocateBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {bankColumn,bankSupportKey,sectionOf,levelOf,nicheSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';

import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {destinations} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {resizeWardrobeStock} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';

test('A branch above a drawer bank and a neighbouring branch preserve distinct supports',()=>{
 const ui={fields:{...newWardrobe(),width:1272,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',postRanges:[{top:1200},{bottom:300}],
   columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}],
   branches:[{id:0,column:1,opening:1,fixing:'confirmat',columns:[{gaps:[125,null]},{gaps:[null]}]}]}]},
  output:{},changed(){}};
 const before=structuredClone(ui.fields);
 installBank(ui,0,0,null,false,'internal',{column:1,opening:1,count:2});
 assert.match(ui.output.textContent,/вложенной/);assert.deepEqual(before,ui.fields);
 installBank(ui,0,0,null,false,'internal',{column:1,opening:0,count:2});
 assert.ok(ui.fields.drawerBanks?.[33],ui.output.textContent);
 assert.ok(!destinations(ui.fields,33).some(d=>d.column===1&&d.opening===1));
 const add=column=>editPartition(ui.fields,{section:0,level:0,branch:{add:true,column,opening:0}}).fields;
 assert.throws(()=>add(1),/шуфляд/);
 ui.fields=add(2);
 const prepared=wardrobeSpec(ui.fields),b=prepared.drawerBanks[33];
 assert.deepEqual([b.bottomOffset,b.height],[300,480]);
 assert.equal(resizeWardrobeStock(ui.fields,16,{includePartitions:true}).nicheSplits[0].postStock,undefined);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(a,{action:'create',spec:prepared},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id}).next;
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,4);
 if(process.env.MF_MULTI_SCENE)writeFileSync(process.env.MF_MULTI_SCENE+'.branches',JSON.stringify({schema_version:2,room:a.room,items:a.items}));
});
test('Split or merge a free column while neighbouring bank identities and branch shelves stay put',()=>{
 const ui={fields:{...newWardrobe(),width:1680,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}],
   branches:[{id:0,column:2,opening:1,fixing:'confirmat',columns:[{gaps:[325,null]},{gaps:[null]}]}]}]},
  output:{},changed(){}};
 for(const column of [1,2])installBank(ui,0,0,null,false,'internal',{column,opening:0,count:2});
 const orig=checkedBank(ui.fields);
 const keys=new Map([['drawer-33-0-side-left','first'],['drawer-88-0-side-left','second'],['niche-0-0-100-divider','branch']]);
 const changed=editPartition(ui.fields,{section:0,level:0,addColumn:0},keys);
 const wider=checkedBank(changed.fields);
 assert.equal(changed.fields.nicheSplits[0].branches[0].column,3);
 assert.equal(changed.keys.get('drawer-88-0-side-left'),'first');
 assert.equal(changed.keys.get('drawer-132-0-side-left'),'second');
 assert.equal(changed.keys.get('niche-0-0-100-divider'),'branch');
 assert.equal(wider.drawerBanks[88].left,orig.drawerBanks[33].left);
 assert.equal(wider.drawerBanks[132].right,orig.drawerBanks[88].right);
 assert.equal(wider.parts.find(p=>p.key==='niche-0-0-100-divider').item.x,orig.parts.find(p=>p.key==='niche-0-0-100-divider').item.x);
 const old=editPartition(changed.fields,{section:0,level:0,removeColumn:0},changed.keys);
 assert.equal(old.fields.nicheSplits[0].branches[0].column,2);
 assert.equal(checkedBank(old.fields).drawerBanks[88].right,orig.drawerBanks[88].right);
 assert.deepEqual(old.keys,keys);
 assert.throws(()=>editPartition(ui.fields,{section:0,level:0,addColumn:2}),/вложенные/);
 assert.throws(()=>editPartition(ui.fields,{section:0,level:0,addColumn:1}),/шуфляды/);
});
test('Real drawer limits for two stepped supports',()=>{
 const ui={fields:{...newWardrobe(),width:1272,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',postRanges:[{top:1200},{bottom:300}],columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}]}]},
  output:{},changed(){}};
 installBank(ui,0,0,null,false,'internal',{column:1,opening:0,count:2});
 assert.ok(ui.fields.drawerBanks?.[33],ui.output.textContent);
 const prepared=wardrobeSpec(ui.fields),b=prepared.drawerBanks[33];
 assert.deepEqual([b.bottomOffset,b.height],[300,480]);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(a,{action:'create',spec:prepared},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id}).next;
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,4);
 if(process.env.MF_MULTI_SCENE)writeFileSync(process.env.MF_MULTI_SCENE+'.stepped',JSON.stringify({schema_version:2,room:a.room,items:a.items}));
});
test('Addresses keep legacy slots and never alias additional columns',()=>{
 const used=new Set();
 for(let section=0;section<4;section++)for(let level=0;level<11;level++)for(let column=0;column<20;column++){
  const slot=nicheSlot(section,level,column);
  assert.deepEqual([sectionOf(slot),levelOf(slot),bankColumn(slot)],[section,level,column]);used.add(slot);
 }
 assert.equal(used.size,880);
});
test('Three full-height columns with independent banks retain real support posts and clearances',()=>{
 const ui={fields:{...newWardrobe(),width:1272,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}]}]},
  output:{},changed(){}};
 for(const column of [2,1,0]){
  installBank(ui,0,0,null,false,'internal',{column,opening:0,count:2});
  assert.ok(ui.fields.drawerBanks?.[nicheSlot(0,0,column)],ui.output.textContent);
 }
 const f=ui.fields,built=checkedBank(f),spec=wardrobeSpec(f);
 const posts=['left','niche-0-0-divider','niche-0-0-1-divider','right'];
 for(const [column,slot] of [0,33,88].entries()){
  const b=built.drawerBanks[slot];
  assert.equal(b.right-b.left,400);
  assert.equal(b.left,-618+418*column);
  assert.equal(bankCell(f,slot).column,column);
  assert.equal(bankSupportKey(spec,slot,'left'),posts[column]);
  assert.equal(bankSupportKey(spec,slot,'right'),posts[column+1]);
  assert.equal(Math.round(b.top-b.faces[1].height-b.faces[1].y),30);
 }
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id}).next;
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,12);
 if(process.env.MF_MULTI_SCENE)writeFileSync(process.env.MF_MULTI_SCENE,JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 const invalid=structuredClone(f);invalid.nicheSplits[0].columns.pop();
 assert.throws(()=>checkedBank(invalid),/колонк/);
});
test('Moving a fitted bank across unequal columns transfers the board and hinge-side clearance',()=>{
 const ui={fields:{...newWardrobe(),width:1172,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
  front:{swing:'pair',offset:90,autoHinges:true},
  nicheSplits:[{section:0,level:0,kind:'shelves',columnSizes:[330,360,null],columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}]}]},
  output:{},changed(){}};
 installBank(ui,0,0,null,false,'internal',{column:1,opening:0,count:2});
 const f=ui.fields;
 assert.ok(f.drawerBanks?.[33],ui.output.textContent);
 assert.equal(checkedBank(f).drawerBanks[33].mountWidth,360);
 f.drawerBanks[33].faces[0].floorGroove={width:4,offset:8,depth:5};
 const moved=relocateBank(f,33,{section:0,level:0,column:2,opening:0});
 assert.equal(moved.built.drawerBanks[88].right,568);
 assert.equal(moved.built.drawerBanks[88].mountWidth,410-18);
 assert.equal(moved.fields.drawerBanks[88].faces[0].floorGroove.depth,5);
 assert.equal(moved.fields.drawerBanks[33],null);
 assert.ok(f.drawerBanks[33]);
});
