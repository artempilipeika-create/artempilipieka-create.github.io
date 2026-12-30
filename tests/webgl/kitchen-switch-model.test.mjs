import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_MODELS,kitchenSettings,productionParts} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {workshopProfiles} from '../../backend/v2/cabinet_assets/planner/kitchen-workshop.mjs';
import {moduleSwitchOptions,canSwitchModule,applyModuleSwitch,rememberModuleSwitch} from '../../backend/v2/cabinet_assets/planner/kitchen-switch-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
function project(){
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function place(a,id,x=0,overrides={},rotation=0){
 const f=Object.assign(standardFields(a,id),overrides);
 return saveKitchen(a,{fields:f,rowPosition:{x,z:0,elevation_mm:f.elevation,rotation}});
}
function switchTo(a,key){
 const old=a.selected,option=moduleSwitchOptions(a,old).find(o=>o.key===key);
 if(option.disabled)throw Error(option.disabled);
 const next=applyModuleSwitch(a,old,option);
 rememberModuleSwitch(a,old,next);
 return next;
}

test('A Gola conversion shares one C between the lower fronts and keeps the top L',()=>{
 for(const height of [720,722,763,800]){
  const a=project(),id=place(a,'base-swing',0,{height,handle:'118124'});
  const opt=moduleSwitchOptions(a,a.selected).find(o=>o.key==='draw3');
  assert.ok(opt.sharedC,opt.disabled);
  const spec=switchTo(a,'draw3').assistant_carcass.spec;
  assert.equal(spec.kitchenStandard,9);
  const profiles=workshopProfiles(spec);
  assert.deepEqual(profiles.map(p=>p.article),['118124','118129']);
  const [low,mid,top]=[0,1,2].map(n=>a.items.find(i=>i.item_id===id+':drawer-0-'+n+'-face'));
  if(height===720)assert.deepEqual([low.height,mid.height,top.height],[329,163,163.5]);
  assert.equal(mid.elevation_mm-low.elevation_mm-low.height,30);
  assert.equal(top.elevation_mm-mid.elevation_mm-mid.height,3);
  assert.equal(low.elevation_mm-1.5+height-top.elevation_mm-top.height,30);
  assert.equal(profiles[1].cutTop-37,1.5+low.height+15);
  switchTo(a,'draw2');
  assert.deepEqual(switchTo(a,'draw3').assistant_carcass.spec.drawerBanks,spec.drawerBanks);
 }
});

test('The middle module changes in place between walls, including undoable previews',()=>{
 const a=project();
 a.state.room.width=1800;
 place(a,'base-swing',-600);
 const id=place(a,'base-swing',0,{swing:'right',shelves:2,autoShelves:false});
 place(a,'base-swing',600);
 a.select(id+':left');
 const old=a.selected,before=structuredClone(a.items);
 const options=moduleSwitchOptions(a,old);
 assert.ok(canSwitchModule(a,old));
 assert.equal(options.find(o=>o.current).key,'swing');
 assert.deepEqual(a.items,before);
 const option=options.find(o=>o.key==='draw3');
 assert.equal(option.disabled,'');
 assert.equal(option.next.assistant_carcass.spec.drawerBanks[0].faces.length,3);
 const next=applyModuleSwitch(a,old,option);
 rememberModuleSwitch(a,old,next);
 assert.deepEqual(a.items,option.previewItems);
 assert.equal(next.item_id,old.item_id);
 const neighbours=items=>items.filter(i=>i.assistant_carcass.group_id!==id);
 assert.deepEqual(neighbours(a.items),neighbours(before));
 const groups=items=>[...new Set(items.map(i=>i.assistant_carcass.group_id))];
 assert.deepEqual(groups(a.items),groups(before));
 assert.equal(switchTo(a,'draw2').assistant_carcass.spec.drawerBanks[0].faces.length,2);
 const restored=switchTo(a,'swing').assistant_carcass;
 assert.equal(restored.spec.shelves,2);
 assert.equal(restored.spec.front.swing,'right');
 assert.equal(restored.group_id,id);
 assert.deepEqual(restored.position,old.assistant_carcass.position);
});

test('A rotated cabinet keeps custom dimensions, worktop, finishes and position',()=>{
 const a=project();
 place(a,'base-swing',47,{width:770,height:727,depth:550,swing:'pair',plinthHeight:100,worktopDepth:640,
  worktopThickness:38,rearGap:40,kitchenOverrides:['height','depth','feet']},90);
 const old=a.selected.assistant_carcass;
 const bottom=()=>a.items.find(i=>i.item_id.endsWith(':bottom'));
 Object.assign(bottom(),{countertopStockLengthMm:3100,countertopEnabled:false});
 const next=switchTo(a,'draw2').assistant_carcass;
 assert.equal(next.group_id,old.group_id);
 assert.deepEqual(next.position,old.position);
 for(const key of ['width','height','depth','kitchenMaterials','feet','kitchenWorktop','kitchenOverrides'])
  assert.deepEqual(next.spec[key],old.spec[key],key);
 assert.equal(bottom().countertopStockLengthMm,3100);
 assert.equal(bottom().countertopEnabled,false);
});

test('A hand-painted door keeps its finish, and a resized cabinet returns with two doors',()=>{
 const a=project();
 place(a,'base-swing',0,{width:450,swing:'right'});
 const finish=a.selected.assistant_carcass.spec.kitchenMaterials.body;
 a.items.find(i=>i.item_id.endsWith(':door-right')).body_variant_id=finish;
 switchTo(a,'draw2');
 assert.deepEqual(a.items.filter(i=>i.item_id.endsWith('-face')).map(i=>i.body_variant_id),[finish,finish]);
 const current=selectedCarcass(a);
 const fields=kitchenFields('base-drawer-unit',current.metadata.spec);
 fields.width=850;
 saveKitchen(a,{current,fields});
 const next=switchTo(a,'swing').assistant_carcass.spec;
 assert.equal(next.width,850);
 assert.equal(next.front.swing,'pair');
});

test('The hidden drawer returns with its two visible fronts, without extra scene fields',()=>{
 const a=project(),hiddenDrawer={behind:0,system:'aq-inner-88'};
 place(a,'base-drawer-unit',0,{hiddenDrawer,handle:'none'});
 const keys=Object.keys(a.selected.assistant_carcass).sort();
 switchTo(a,'swing');
 const next=switchTo(a,'draw2').assistant_carcass;
 assert.deepEqual(next.spec.drawerBanks[0].hidden,hiddenDrawer);
 assert.deepEqual(Object.keys(next).sort(),keys);
});

test('Reject incompatible kits and stale previews without modifying the project',()=>{
 const a=project();
 place(a,'base-swing');
 const old=a.selected,options=moduleSwitchOptions(a,old);
 assert.match(options.find(o=>o.key==='oven').disabled,/550/);
 assert.match(options.find(o=>o.key==='cargo').disabled,/ширину/);
 a.state.room.width=4600;
 const before=structuredClone(a.state);
 assert.throws(()=>applyModuleSwitch(a,old,options.find(o=>o.key==='draw2')),/изменился/);
 assert.deepEqual(a.state,before);
 const sink=project();
 place(sink,'base-sink');
 assert.match(moduleSwitchOptions(sink,sink.selected).find(o=>o.key==='swing').disabled,/мойку/);
});

test('The same menu keeps wall and tall modules in their own rows',()=>{
 for(const [id,key,target] of [['wall-swing','dryer','wall-dryer'],['wall-swing','vitrine','wall-vitrine'],
  ['tall-storage','tallOpen','tall-open'],['tall-storage','tallVitrine','tall-vitrine']]){
  const a=project();
  place(a,id);
  const old=a.selected.assistant_carcass;
  assert.ok(!moduleSwitchOptions(a,a.selected).some(o=>o.key==='draw2'));
  const next=switchTo(a,key).assistant_carcass;
  assert.equal(next.spec.kitchenModel,target);
  assert.deepEqual(next.position,old.position);
 }
});

test('BAZIS replacement uses verified source revisions and keeps the neighbouring modules intact',()=>{
 const a=project();
 const ids=['bazis.3079d0656398','bazis.39f282e08f0c','bazis.5f5697e39e27'];
 const bazisModules=ids.map(id=>{
  const p=PRODUCTION_MODELS[id],drawers=globalThis.MF_DRAWERS.choice(id)?.drawer_count??0;
  return {id,module_type:'base_cabinet',resize:true,source_file:p.source_file,source_sha256:p.source_sha256,
   production:p,label:p.label,defaults:{w:600,h:820,d:510,layout:drawers?'drawers':'doors',drawers,base:'legs'}};
 });
 a.bridge.catalogue={bazisModules};
 a.bridge.template=it=>bazisModules.find(t=>t.id===it.bazis_id);
 for(const z of [-600,0,600])a.insert({...a.createDraft({bazis:ids[0]}),z,rotation:90});
 a.select(a.items[1].item_id);
 const before=structuredClone(a.items);
 assert.ok(canSwitchModule(a,a.selected));
 assert.ok(!canSwitchModule(a,{...a.selected,bazis_sha256:'0'.repeat(64)}));
 assert.equal(moduleSwitchOptions(a,a.selected).length,3);
 assert.deepEqual(a.items,before);
 for(const [key,index,kind] of [['draw2',1,'drawers-two'],['draw3',2,'drawers-three'],['swing',0,undefined]]){
  const next=switchTo(a,key),target=bazisModules[index];
  assert.equal(next.bazis_id,target.id);
  assert.equal(next.bazis_file,target.source_file);
  assert.equal(next.bazis_sha256,target.source_sha256);
  assert.equal(next.kitchenFilling?.kind,kind);
  assert.ok(productionParts(next,target).length);
  assert.equal(a.validate(next),'');
  assert.deepEqual(kitchenSettings(next),kitchenSettings(before[1]));
  for(const field of ['width','height','depth','rotation','x','z','item_id','body_variant_id','front_variant_id'])
   assert.deepEqual(next[field],before[1][field],field);
  assert.deepEqual(a.items[0],before[0]);
  assert.deepEqual(a.items[2],before[2]);
 }
});
