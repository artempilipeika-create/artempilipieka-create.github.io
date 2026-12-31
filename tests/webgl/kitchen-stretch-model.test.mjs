import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_MODELS,productionParts} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {worldPoint,localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {cabinetPlacementItems} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {applyKitchenLayout} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';

function project(span=1800){
 const state={room:{width:span,height:2700,depth:span,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function place(a,x,model='base-swing',overrides={},rotation=0,z=0){
 const f=Object.assign(standardFields(a,model),overrides);
 return saveKitchen(a,{fields:f,rowPosition:{...worldPoint({x,z},rotation),elevation_mm:f.elevation,rotation}});
}
function run(a,settings){
 const before=structuredClone(a.state);
 const plan=planKitchenStretch(a,a.selected,settings);
 const result=buildKitchenStretch(a,plan);
 assert.deepEqual(a.state,before);
 assert.equal(new Set(result.map(i=>i.item_id)).size,result.length);
 a.state.items=result;
 return plan;
}
const row=a=>cabinetPlacementItems(a.items).map(p=>[p.width,localPoint(p,p.rotation).x,p.item_id]).sort((a,b)=>a[1]-b[1]);
const sizes=a=>row(a).map(p=>p.slice(0,2));

test('Centre, left and right drags preserve the original row on all four walls',()=>{
 for(const rotation of [0,90,180,270]){
  const a=project(),ids=[-600,0,600].map(x=>place(a,x,'base-swing',{},rotation));
  a.select(ids[1]+':left');
  assert.equal(kitchenStretchInfo(a,a.selected).keep,true);
  run(a,{width:800});
  assert.deepEqual(sizes(a),[[500,-650],[800,0],[500,650]]);
  assert.equal(a.selected.assistant_carcass.spec.front.swing,'pair');
  assert.equal(a.items.filter(it=>it.item_id.startsWith(ids[1]+':door-')).length,2);
  run(a,{width:699,dir:'right'});
  assert.deepEqual(sizes(a),[[500,-650],[699,-50.5],[601,599.5]]);
  run(a,{width:700,dir:'left'});
  assert.deepEqual(sizes(a),[[499,-650.5],[700,-51],[601,599.5]]);
  assert.deepEqual(row(a).map(p=>p[2]),ids);
  assert.equal(a.items.filter(t=>t.blank_plinth_run).length,1);
 }
});

test('3400 mm kitchen keeps oven and fridge fixed, preserves sink and Gola drawer configuration',()=>{
 const a=project(3400);
 place(a,-1400,'base-oven');
 const sink=place(a,-700,'base-sink',{width:800,swing:'pair'});
 const middle=place(a,0,'base-drawer-unit',{hiddenDrawer:{behind:0,system:'aq-inner-88'},handle:'118124'});
 place(a,700,'base-swing',{width:800,swing:'pair'});
 place(a,1400,'tall-fridge');
 a.select(middle+':left');
 const before=a.selected.assistant_carcass.spec;
 const fixture=a.items.find(it=>it.item_id===sink+':bottom').worktop_fixture;
 run(a,{width:800});
 assert.deepEqual(sizes(a),[[600,-1400],[700,-750],[800,0],[700,750],[600,1400]]);
 assert.deepEqual(a.selected.assistant_carcass.spec.drawerBanks,before.drawerBanks);
 assert.deepEqual(a.selected.assistant_carcass.spec.front,before.front);
 assert.deepEqual(a.items.find(it=>it.item_id===sink+':bottom').worktop_fixture,fixture);
});

test('Width lock permits translation, a position lock stops a cascade and drag clamps at its limit',()=>{
 const a=project(2400),ids=[-900,-300,300,900].map(x=>place(a,x));
 a.select(ids[1]+':right');
 const locks=new Map([[ids[2],{width:true}]]);
 run(a,{width:700,dir:'right',locks});
 assert.deepEqual(sizes(a),[[600,-900],[700,-250],[600,400],[500,950]]);
 locks.set(ids[2],{position:true});
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:900,dir:'right',locks}),/соседей/);
 const clamped=run(a,{width:900,dir:'right',locks,partial:true});
 assert.equal(clamped.exact,false);
 assert.equal(clamped.width,700);
 run(a,{width:850,locks});
 assert.deepEqual(sizes(a),[[450,-975],[850,-325],[600,400],[500,950]]);
 locks.set(ids[1],{position:true});
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:751,locks}),/соседей/);
});

test('Wall cabinets remain independent; an open gap ends a run and limits free extension',()=>{
 const a=project(2500);
 const left=place(a,-600),other=place(a,200);
 place(a,-600,'wall-swing');
 place(a,0,'wall-swing');
 a.select(left+':left');
 const info=kitchenStretchInfo(a,a.selected);
 assert.equal(info.keep,false);
 assert.equal(info.members.length,1);
 const result=run(a,{width:1000,dir:'right',partial:true});
 assert.equal(result.width,800);
 assert.equal(result.exact,false);
 assert.equal(a.items.find(it=>it.item_id===other+':left').assistant_carcass.spec.width,600);
 a.select(a.items.find(it=>it.assistant_carcass?.spec.kitchenModel==='wall-swing').item_id);
 const group=kitchenStretchInfo(a,a.selected);
 assert.equal(group.members.length,2);
 run(a,{width:655,dir:'right'});
 assert.deepEqual(kitchenStretchInfo(a,a.selected).members.map(m=>m.width),[655,545]);
});

test('Unsupported width, fixed appliances, stale plans and foreign items cannot modify the project',()=>{
 const a=project();
 const first=place(a,-600),middle=place(a,0,'base-oven');
 place(a,600);
 const before=structuredClone(a.state);
 assert.equal(kitchenStretchInfo(a,{item_id:'other',module_type:'blank'}),null);
 assert.throws(()=>planKitchenStretch(a,a.items.find(it=>it.item_id===middle+':left'),{width:685}),/комплект/);
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:600.1}),/целых/);
 assert.deepEqual(a.state,before);
 const plan=planKitchenStretch(a,a.items.find(it=>it.item_id===first+':left'),{width:650});
 a.state.items=a.items.slice();
 assert.throws(()=>buildKitchenStretch(a,plan),/изменился/);
 assert.deepEqual(a.state,before);
});

test('Verified BAZIS drawers retain their physical source, finish and item id when resized',()=>{
 const a=project();
 const id='bazis.39f282e08f0c',p=PRODUCTION_MODELS[id];
 const t={id,module_type:'base_cabinet',resize:true,source_file:p.source_file,source_sha256:p.source_sha256,
  production:p,label:p.label,defaults:{w:600,h:820,d:510,layout:'drawers',drawers:2,base:'legs'}};
 a.bridge.catalogue={bazisModules:[t]};
 a.bridge.template=()=>t;
 for(const z of [-600,0,600])a.insert({...a.createDraft({bazis:id}),z,rotation:90});
 a.select(a.items[1].item_id);
 const old=a.selected;
 run(a,{width:700});
 assert.deepEqual(sizes(a),[[550,-625],[700,0],[550,625]]);
 assert.ok(productionParts(a.selected,t).length);
 for(const key of ['bazis_id','item_id','bazis_sha256','bazis_file','body_variant_id','front_variant_id'])
  assert.equal(a.selected[key],old[key]);
 a.selected.bazis_sha256='0'.repeat(64);
 assert.equal(kitchenStretchInfo(a,a.selected).fixed,true);
});

test('Fitted side fillers remain pinned when an actual kitchen layout is resized',()=>{
 const a=project(3400),lower=[{id:'base-oven',width:600},{id:'base-swing',width:750},
  {id:'base-swing',width:600},{id:'base-sink',width:750},{id:'tall-fridge',width:600,tall:true}];
 const upper=lower.map(m=>m.tall||m.id==='base-oven'?null:{id:'wall-swing',width:m.width});
 applyKitchenLayout(a,{remaining:3400,start:0,span:3400,cross:3400,rotation:0},
  {length:3400,left:50,right:50,lower,upper});
 const rowIds=()=>cabinetPlacementItems(a.items).filter(m=>m.assistant_carcass?.spec.kitchenModel?.startsWith('base-'))
  .sort((a,b)=>a.x-b.x);
 const id=rowIds()[2].item_id;
 a.select(id+':left');
 const trims=()=>a.items.filter(p=>p.kitchen_trim).map(p=>[p.item_id,p.width,p.x,p.z]);
 const before=trims();
 assert.ok(before.length>=2);
 run(a,{width:800});
 assert.deepEqual(rowIds().map(p=>p.width),[600,650,800,650]);
 assert.deepEqual(trims(),before);
});

test('Continuous resizing keeps directly chosen front material, profile and local notes',()=>{
 const a=project(3000),id=place(a,0,'base-swing',{swing:'right',handle:'118124'});
 const door=a.items.find(it=>it.item_id===id+':door-right');
 const chosen=door.assistant_carcass.spec.kitchenMaterials.body;
 door.body_variant_id=chosen;
 door.production_note='Сохранить текстуру';
 run(a,{width:801});
 const pair=a.items.filter(it=>it.item_id.startsWith(id+':door-'));
 assert.deepEqual(pair.map(p=>p.body_variant_id),[chosen,chosen]);
 assert.equal(pair.find(p=>p.item_id===door.item_id).production_note,door.production_note);
 assert.equal(pair[0].assistant_carcass.spec.front.topProfile,true);
});

test('A corner keeps its perpendicular joint while the return grows from the free end',()=>{
 const a=project(5000);
 const corner=place(a,0,'base-corner',{},0,-400);
 const mate=saveKitchen(a,{fields:standardFields(a,'base-swing')});
 const before=a.selected.assistant_carcass.position;
 const cornerItems=a.items.filter(i=>i.assistant_carcass?.group_id===corner);
 assert.equal(before.rotation,270);
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:750,dir:'right'}),/места/);
 run(a,{width:750,dir:'left'});
 assert.equal(a.selected.assistant_carcass.group_id,mate);
 assert.equal(a.selected.assistant_carcass.position.z,before.z+75);
 assert.deepEqual(a.items.filter(i=>i.assistant_carcass?.group_id===corner),cornerItems);
});

test('A fixed dryer is skipped and a dishwasher opening follows only appliance widths',()=>{
 const a=project();
 const left=place(a,-600,'wall-swing');
 const dryer=place(a,0,'wall-dryer');
 place(a,600,'wall-swing');
 a.select(left+':left');
 run(a,{width:701,dir:'right'});
 assert.deepEqual(sizes(a),[[701,-549.5],[600,101],[499,650.5]]);
 assert.equal(row(a)[1][2],dryer);
 const b=project();
 place(b,0,'base-dishwasher',{width:450});
 const unit=kitchenStretchInfo(b,b.selected);
 assert.equal(unit.fixed,false);
 assert.equal(unit.width,450);
 assert.deepEqual(unit.steps,[450,600]);
 assert.throws(()=>planKitchenStretch(b,b.selected,{width:530}),/450.*600/);
 assert.equal(planKitchenStretch(b,b.selected,{width:545,partial:true}).width,600);
});
