import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './hood-sample.mjs';
import {sample} from './kitchen-appliance-sample.mjs';
import {assistantStamp,selectedCarcass,reviewedUpperItems} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {enableHood} from '../../backend/v2/cabinet_assets/planner/hood-ui.mjs';
import {standardFields,saveKitchen,kitchenMaterials,applyKitchenParameters,applyKitchenFacadeMaterial} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {KITCHEN_PLANNING_DEFAULTS,KITCHEN_OAK_FRONT} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {surroundLayout,kitchenWallOffset} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {kitchenRowSpace,nextKitchenPosition} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {previewHood,commitHood,routeDraft} from '../../backend/v2/cabinet_assets/planner/hood-project.mjs';
import {kitchenOpeningReport} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {openingAdvice,openingScope,KitchenRowUI} from '../../backend/v2/cabinet_assets/planner/kitchen-row.mjs';

const report=(items,room)=>kitchenOpeningReport(items,room,()=>null);

test('VMD2 · flush fronts and routed duct stay clear along all four walls',()=>{
 for(const rot of [0,90,180,270]){
  const {a,owner}=setup({rot,y:2250});
  const routed=routeDraft(a,owner,{target:'slot',cover:'box'}).items;
  for(const items of [a.items,routed]){
   const r=report(items,a.room);
   assert.equal(r.checked,12);
   assert.deepEqual(r.hits,[]);
   assert.deepEqual(r.unknown,[]);
   assert.equal(r.modules.get(owner).checked,4);
  }
 }
});

test('VMD2 · edge doors at walls do not flag the hood or its duct panels',()=>{
 const {a,owner}=setup({mezz:false}),room={...a.room,width:2000};
 const before=JSON.stringify(a.items),r=report(a.items,room);
 assert.equal(r.hits.length,2);
 assert.ok(r.hits.some(h=>/левая дверь.*105°.*стена D/.test(h.text)));
 assert.ok(r.hits.some(h=>/правая дверь.*105°.*стена B/.test(h.text)));
 assert.equal(openingScope(r,null).label,'Помехи по кухне · 2');
 for(const selected of a.items.filter(it=>it.assistant_carcass.group_id===owner)){
  const s=openingScope(r,selected);
  assert.match(s.current.name,/вытяжка ВМД2/);
  assert.equal(s.current.checked,2);
  assert.equal(s.status,'При открывании помех нет');
  assert.equal(s.label,'Помехи в других модулях · 2');
  assert.equal(s.here.length,0);
  assert.equal(s.elsewhere.length,2);
 }
 const left=a.items.find(it=>it.item_id===r.hits[0].id),s=openingScope(r,left);
 assert.equal(s.label,'Помехи в этом модуле · 1');
 assert.equal(s.here[0].id,left.item_id);
 assert.equal(s.elsewhere.length,1);
 assert.equal(JSON.stringify(a.items),before);
});

test('VMD2 · a real obstacle in front of one leaf still shows when its casing is selected',()=>{
 const {a,owner}=setup({mezz:false});
 const door=a.items.find(it=>it.item_id===owner+':door-right');
 const cover=a.items.find(it=>it.item_id===owner+':hood-face');
 const obstacle={item_id:'obstacle',name:'Выступ',module_type:'blank',blank_axis:'side',
  x:door.x,z:door.z+100,elevation_mm:door.elevation_mm,width:20,height:200,depth:30};
 const r=report([...a.items,obstacle],a.room),s=openingScope(r,cover);
 assert.equal(s.otherOnly,false);
 assert.equal(s.here.length,1);
 assert.equal(s.here[0].id,door.item_id);
 assert.match(s.here[0].text,/правая дверь.*Выступ/);
 assert.equal(report([...a.items,{...obstacle,elevation_mm:100}],a.room).hits.length,0);
});

test('Changing the selection refreshes the warning without a new sweep',async()=>{
 const {a,owner}=setup({mezz:false});
 a.room.width=2000;
 a.bridge.template=()=>null;
 const ui=Object.create(KitchenRowUI.prototype);
 ui.app={adapter:a};
 ui.alert={classList:{toggle(){},remove(){}}};
 a.select(owner+':hood-face');
 ui.updateOpenings();
 await new Promise(resolve=>setTimeout(resolve,480));
 assert.equal(ui.alert.textContent,'Помехи в других модулях · 2');
 const cached=ui.motionReport;
 a.select(cached.hits[0].id);
 ui.updateOpenings();
 assert.equal(ui.motionReport,cached);
 assert.equal(ui.alert.textContent,'Помехи в этом модуле · 1');
 a.select(null);ui.updateOpenings();
 assert.equal(ui.alert.textContent,'Помехи по кухне · 2');
 a.room.width=4000;ui.updateOpenings();
 assert.ok(ui.alert.hidden);
 await new Promise(resolve=>setTimeout(resolve,480));
 assert.equal(ui.motionReport.hits.length,0);
 assert.ok(ui.alert.hidden);
});

function convertedHood(){
 const {a}=sample();
 Object.assign(a.room,{width:2800,height:2800});
 applyKitchenParameters(a,{...KITCHEN_PLANNING_DEFAULTS},false);
 function add(model,width,tier='wall'){
  const fields={...standardFields(a,model),width,swing:width>600?'pair':'left'};
  const spec=kitchenSpec(fields),box=surroundLayout(spec);
  const row=kitchenRowSpace(a.items,a.room,'A',tier);
  return saveKitchen(a,{fields,rowPosition:nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation)});
 }
 add('wall-dryer',600);
 const id=add('wall-swing',800);
 add('wall-swing',600);
 a.select(id+':door-left');
 const current=selectedCarcass(a),fields=kitchenFields('wall-swing',current.metadata.spec);
 fields.materials=kitchenMaterials(current);enableHood(fields);
 const stamp=assistantStamp(a),{draft}=previewHood(a,{fields,current,stamp},false);
 commitHood(a,routeDraft(draft,id,{target:'',cover:'box'}),stamp);
 add('base-swing',600,'base');
 applyKitchenParameters(a,{...KITCHEN_PLANNING_DEFAULTS,plinth:65},true);
 applyKitchenFacadeMaterial(a,KITCHEN_OAK_FRONT);
 a.select(id+':door-right');
 return {a,id};
}

test('600 / 800 / 600 · convert to a hood, change kitchen defaults, keep both wall warnings local and preview only',()=>{
 const {a}=convertedHood(),current=selectedCarcass(a);
 assert.equal(current.metadata.spec.height,1340);
 assert.equal(current.metadata.spec.kitchenHood.diameter,160);
 const before=assistantStamp(a),r=report(a.items,a.room);
 assert.equal(r.hits.length,2);
 assert.equal(openingScope(r,a.selected).here.length,0);
 for(const hit of r.hits){
  assert.match(hit.text,/стена D · не хватает 152 мм/);
  assert.equal(openingAdvice(a,hit,r).side,'right');
 }
 assert.equal(assistantStamp(a),before);
});

test('The opposite hand must also clear the other wall',()=>{
 const {a,add}=sample();
 add('base-swing',{width:600,swing:'right'});
 for(const p of a.items){
  p.x+=3700;
  p.assistant_carcass={...p.assistant_carcass,position:{...p.assistant_carcass.position,x:1850}};
 }
 const r=report(a.items,a.room);
 assert.equal(r.hits.length,1);
 assert.equal(r.hits[0].fix.wall,'B');
 assert.equal(openingAdvice(a,r.hits[0],r).side,'left');
 const narrow=sample();
 narrow.a.room.width=600;
 narrow.add('base-swing',{width:600});
 const both=report(narrow.a.items,narrow.a.room);
 assert.equal(openingAdvice(narrow.a,both.hits[0],both).side,undefined);
});

test('Upper cabinet · stale group position can be recovered only for a rigid move of all parts',()=>{
 const {a,owner}=setup({mezz:false});
 a.select(owner+':hood-face');
 const before=selectedCarcass(a).metadata.position;
 for(const p of a.items)if(p.assistant_carcass.group_id===owner)p.z+=3;
 const stored=assistantStamp(a);
 assert.equal(selectedCarcass(a).metadata.position.z,before.z+3);
 assert.equal(assistantStamp(a),stored);
 a.selected.z+=1;
 assert.throws(()=>selectedCarcass(a),/изменена вручную/);
});

test('Reviewing a displaced hood cover keeps the project untouched until the duct is approved',()=>{
 const {a,id}=convertedHood();
 const cover=a.items.find(p=>p.item_id===id+':hood-face'),z=cover.z;
 cover.z-=2;cover.production_note='QA';
 const stamp=assistantStamp(a);
 assert.throws(()=>selectedCarcass(a),/изменена вручную/);
 const current=selectedCarcass(a,{reviewUpper:true});
 assert.deepEqual(current.review.changed.map(i=>i.item_id),[cover.item_id]);
 const fields=kitchenFields('wall-swing',current.metadata.spec);
 fields.materials=kitchenMaterials(current);fields.kitchenHood.diameter=150;
 const {draft}=previewHood(a,{fields,current,stamp},false);
 const proposal=routeDraft(draft,id,{target:'',cover:'box'});
 assert.equal(assistantStamp(a),stamp);
 commitHood(a,proposal,stamp);
 const next=selectedCarcass(a),restored=next.items.find(p=>p.item_id===cover.item_id);
 assert.equal(restored.z,z);
 assert.equal(restored.production_note,'QA');
 assert.equal(restored.body_variant_id,cover.body_variant_id);
 assert.deepEqual(next.items.filter(p=>p.blank_vent).map(p=>p.blank_vent.diameter),[150,150]);
 assert.throws(()=>reviewedUpperItems(a,current,stamp),/заново/);
});

test('An extra manual part cannot be discarded by the review action',()=>{
 const {a,owner}=setup({mezz:false});
 a.select(owner+':hood-face');
 a.items.push({...a.selected,item_id:owner+':custom'});
 const current=selectedCarcass(a,{reviewUpper:true});
 assert.ok(current.review.blocked);
 assert.throws(()=>reviewedUpperItems(a,current,assistantStamp(a)));
});
