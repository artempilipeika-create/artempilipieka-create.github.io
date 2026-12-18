import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {planReadyLayout,readySections} from '../../backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
import {applyAssistantPlan,prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nicheSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {captureFinishes,captureSection,checkedCabinet,copyWardrobe,fillSection,finishPanels,mapSectionPart,savedFinishes} from '../../backend/v2/cabinet_assets/planner/wardrobe-library.mjs';

const base=(extra={})=>({...newWardrobe(),clearLayout:true,...extra});
const couple=()=>planReadyLayout(base({width:1850}),{id:'couple'}).fields;
const target=()=>base({width:2320,height:2460,sections:4,sectionShelves:[1,0,2,0]});
test('old zero-gap templates and section copies recalculate the finished shelf without rewriting the sample',()=>{
 const old={...wardrobeSpec(base({sectionShelves:[1]})),shelfGap:0};
 const record={kind:'wardrobe',spec:old};
 const width=b=>b.parts.find(p=>p.key==='shelf-0-0').item.width;
 assert.equal(width(checkedCabinet(old)),764);
 const copied=wardrobeSpec(copyWardrobe(record));
 assert.equal(width(checkedCabinet(copied)),762);
 const filled=fillSection(base({width:1100,shelfGap:0}),0,captureSection(old,0));
 assert.equal(width(filled.built),1062);
 assert.equal(record.spec.shelfGap,0);
 assert.equal(width(checkedCabinet(old)),764);
});
function project(){
 const state={room:{width:5200,depth:3400,height:2600,setup_complete:true},items:[]};
 return new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}

test('standalone copy keeps fittings, fronts, manual finishes and notes with fresh part IDs',()=>{
 const f=base({sectionShelves:[2],front:{swing:'pair',offset:90},backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:46}});
 const original=project(),materials={body:'white',front:'wood',back:'hdf'};
 const spec=wardrobeSpec(f);
 applyAssistantPlan(original,prepareAssistantPlan(original,{action:'create',spec},{selectedMaterials:materials}));
 const part=key=>original.items.find(i=>i.item_id.endsWith(':'+key));
 part('left').production_note='Проверить крепление';
 part('right').name='Боковая панель';
 part('shelf-0-0').body_variant_id='accent';
 Object.assign(part('left'),{blank_edge_code:'1111',blank_edge_overrides:'1111'});
 const before=structuredClone(original.state);
 const current=selectedCarcass(original);
 const finishes=captureFinishes(current,checkedCabinet(spec,{bodyMaterialId:'white',frontMaterialId:'wood',backMaterialId:'hdf'}));
 const template={kind:'wardrobe',name:'Тест',spec,materials,finishes},target=project();
 const input=JSON.stringify(template);
 for(const width of [800,930]){
  const fields=copyWardrobe(template);fields.width=width;
  applyAssistantPlan(target,prepareAssistantPlan(target,{action:'create',spec:wardrobeSpec(fields)},
   {selectedMaterials:materials,finishPanel:finishPanels(finishes)}));
 }
 assert.deepEqual(original.state,before);
 assert.equal(JSON.stringify(template),input);
 const copies=new Set(target.items.map(i=>i.assistant_carcass.group_id));
 assert.equal(copies.size,2);
 assert.ok(!copies.has(current.metadata.group_id));
 for(const item of target.items){
  if(item.item_id.endsWith(':left')){
   assert.equal(item.production_note,'Проверить крепление');
   assert.equal(item.blank_edge_code,'1111');
   assert.equal(item.assistant_carcass.spec.backMount.offset,46);
  }
  if(item.item_id.endsWith(':right'))assert.equal(item.name,'Боковая панель');
  if(item.item_id.endsWith(':shelf-0-0'))assert.equal(item.body_variant_id,'accent');
  if(item.blank_axis==='front')assert.equal(item.body_variant_id,'wood');
 }
 assert.equal(savedFinishes(finishes,null,{body:true})['shelf-0-0'].material,undefined);
});

test('three drawers move from bay two to four, fit new height and width, and remain independent',()=>{
 const source=wardrobeSpec(couple()),record=captureSection(source,1);
 const fields=target(),before=structuredClone(fields);
 const first=fillSection(fields,3,record),slot=nicheSlot(3,0);
 assert.equal(slot,66);
 assert.equal(first.built.drawerBanks[slot].faces.length,3);
 assert.deepEqual(first.fields.sectionShelves,[1,0,2,4]);
 assert.equal(first.fields.shelfChoices[3][0],'board/cam_dowel');
 const next=fillSection(first.fields,0,record);
 assert.equal(next.fields.drawerBanks[0].faces.length,3);
 assert.notEqual(next.fields.drawerBanks[0],next.fields.drawerBanks[slot]);
 next.fields.drawerBanks[0].faces[0].height++;
 assert.equal(first.fields.drawerBanks[slot].faces[0].height,record.banks[0].bank.faces[0].height);
 assert.deepEqual(fields,before);
 assert.deepEqual(captureSection(first.built.spec,3).banks,record.banks);
 const plan=prepareAssistantPlan(project(),{action:'create',spec:wardrobeSpec(first.fields)});
 assert.doesNotThrow(()=>wardrobeHardware(plan.items));
 assert.ok(plan.items.some(it=>it.item_id.endsWith(':drawer-66-0-face')));
 assert.ok(!plan.items.some(it=>it.item_id.endsWith(':drawer-1-0-face')));
});

test('all ready fillings round-trip via local section keys, including hardware in other bays',()=>{
 for(const id of Object.keys(readySections)){
  const fields=planReadyLayout(base({width:600,depth:600,height:2400}),{section:0,id}).fields;
  const source=wardrobeSpec(fields),record=captureSection(source,0);
  const target=base({width:1182,depth:600,height:2400,sections:2,sectionShelves:[1,0]});
  const result=fillSection(target,1,JSON.parse(JSON.stringify(record)));
  assert.equal(result.fields.sectionShelves[0],1,id);
  const stored=captureSection(result.built.spec,1);
  assert.deepEqual(stored,record,id);
  for(const key of ['rods','fittings'])for(const x of result.fields[key]??[]){
   assert.equal(x.section,1);
   assert.ok(!source[key].some(old=>old.id===x.id));
  }
 }
});

test('rod holders are staggered on a shared divider without changing the existing rod',()=>{
 const input=base({width:1500,sections:2,sectionShelves:[0,0]});
 const f=planReadyLayout(input,{id:'long',section:0}).fields;
 const result=fillSection(f,1,captureSection(wardrobeSpec(f),0));
 assert.deepEqual(result.fields.rods[0],f.rods[0]);
 assert.notEqual(result.fields.rods[1].id,f.rods[0].id);
 assert.equal(result.built.rodIssues.length,0);
 assert.ok(result.notes.length);
});

test('nested shelves, locks, cut keys and old project bindings stay scoped to the target',()=>{
 const source=wardrobeSpec(base({sectionShelves:[1],gapLocks:[[0]],shelfLevels:[[{mode:'gap',mm:540}]],
  nicheSplits:[{section:0,level:1,kind:'shelves',columns:[{gaps:[null,null]},{gaps:[null,null]}]}]}));
 const record=captureSection(source,0);
 const keys=new Map([['shelf-3-0','x'],['shelf-0-0','other'],['shelf-base-3','old'],['shelf-niche-3-1-0-0','old2'],['drawer-77-0-bottom','lost']]);
 const plan=fillSection(target(),3,record,keys);
 assert.deepEqual([...plan.keys],[['shelf-0-0','other']]);
 assert.equal(keys.size,5);
 assert.equal(plan.fields.nicheSplits[0].section,3);
 assert.deepEqual(plan.fields.gapLocks[3],[0]);
 assert.deepEqual(plan.fields.shelfLevels[3],source.shelfLevels[0]);
 for(const [a,b] of [['shelf-base-3','shelf-base-1'],['niche-3-1-divider','niche-1-1-divider'],
  ['shelf-niche-3-1-1-2','shelf-niche-1-1-1-2'],['drawer-78-0-side-left','drawer-37-0-side-left']]){
  assert.equal(mapSectionPart(a,3,1),b);assert.equal(mapSectionPart(b,1,3),a);
 }
 assert.equal(mapSectionPart('left',0,1),null);
});

test('invalid fit, unrelated products and empty sections cannot overwrite a draft',()=>{
 const record=captureSection(wardrobeSpec(couple()),1),small=base({height:600,sectionShelves:[1]});
 const before=structuredClone(small);
 assert.throws(()=>fillSection(small,0,record));
 assert.deepEqual(small,before);
 assert.throws(()=>captureSection(wardrobeSpec(base()),0),/нет наполнения/);
 for(const extra of [{kitchenModel:'base-swing'},{dresser:{}},{desk:'left'}]){
  assert.throws(()=>copyWardrobe({kind:'wardrobe',spec:{...wardrobeSpec(base()),...extra}}),/распашной/);
  assert.throws(()=>fillSection({...base(),...extra},0,record));
 }
});
