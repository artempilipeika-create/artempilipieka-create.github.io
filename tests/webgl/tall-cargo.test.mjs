import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {cargoLayout,cargoStorageClearance,nativeTallCargo} from '../../backend/v2/cabinet_assets/planner/tall-cargo.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {saveKitchen,kitchenCargoPlacement,standardFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {nativeDoorHinges,doorPush} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {assignCabinetBlocks} from '../../backend/v2/cabinet_assets/planner/wardrobe-blocks.mjs';
import kits from '../../backend/v2/cabinet_assets/planner/tall-cargo-kits.json' with {type:'json'};

function project(){
 const state={room:{width:5000,height:2800,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}

function cargo(adapter,article,mode,height=2392){
 const fields=standardFields(adapter,'tall-cargo');
 fields.width=kits[article].width;
 fields.workshop={...fields.workshop,cargo:article,cargoMode:mode,cargoAuto:false};
 fields.height=height;
 return fields;
}

test('FOCUS and ICON preserve their original FR3D, mounting surfaces and both storage layouts at 200 mm',()=>{
 for(const [index,p] of Object.values(kits).entries())for(const mode of ['center','shelf','upper']){
  const a=project(),f=cargo(a,p.article,mode);
  // Projects saved before the floor-mounted design keep their original guide and facade positions.
  f.workshop.cargoFloor=false;
  const gid=saveKitchen(a,{fields:f,rowPosition:{x:0,z:0,elevation_mm:0,rotation:index*90}});
  const {metadata:{spec,position},items}=selectedCarcass(a);
  const bay=cargoLayout(spec),get=key=>items.find(p=>p.item_id===gid+':'+key);
  assert.equal(bay.lower-18,spec.height-18-bay.upper);
  assert.equal(bay.height,1920);
  assert.equal(bay.clearAbove,200);
  assert.equal(kitchenFields('tall-cargo',spec).height,2392);
  assert.equal(kitchenFields('tall-cargo',spec).workshop.cargoMode,mode);
  const [hardware]=nativeTallCargo(items),face=get('tall-cargo-face');
  assert.equal(hardware.source_sha256,p.sha);
  assert.equal(hardware.source_file,p.file);
  assert.equal(hardware.cargo_opening_mm,1920);
  assert.equal(hardware.rotation,position.rotation);
  assert.equal(hardware.position.y,get('cargo-lower-support').elevation_mm+18);
  assert.equal(hardware.position.y+1920,get('cargo-upper-support').elevation_mm);
  const delta=worldPoint({x:0,z:-9},face.rotation);
  assert.equal(hardware.position.x,face.x+delta.x);
  assert.equal(hardware.position.z,face.z+delta.z);
  assert.equal(nativeCarcassJoints(items).filter(j=>j.joined_panel_id===gid+':cargo-upper-support').length,4);
  const upper=get(mode==='upper'?'mezz-door-left':'door-upper-left');
  if(mode==='center')assert.equal(upper,undefined);
  else{
   assert.equal(upper.elevation_mm-face.elevation_mm-face.height,3);
   assert.equal(upper.z,face.z);
   assert.equal(nativeDoorHinges(upper,items).length,2);
  }
  if(mode==='upper'){
   assert.equal(spec.surround.upper.height-36,200);
   assert.equal(doorPush(upper,items).length,2);
   const rows=[{blank_item_id:upper.item_id},hardware];
   assignCabinetBlocks(rows,items);
   assert.equal(rows[0].cabinet_block.module_name,'Антресоль');
   assert.equal(rows[1].cabinet_block.module_name,undefined);
  }
 }
 assert.equal(cargoStorageClearance(2391,18,'114070'),199.5);
 assert.throws(()=>kitchenSpec(cargo(project(),'114070','shelf',2174)),/200 мм/);
 assert.throws(()=>kitchenSpec(cargo(project(),'115608','upper',2192)),/200 мм/);
});

test('the floor hosts the lower guide and auto storage adds one upper shelf only above 200 mm',()=>{
 for(const kit of Object.values(kits))for(const height of [2174,2175,2350]){
  const a=project(),f=cargo(a,kit.article,'center',height);
  f.workshop.cargoAuto=true;
  const gid=saveKitchen(a,{fields:f,rowPosition:{x:0,z:0,elevation_mm:0,rotation:0}});
  const {metadata:{spec},items}=selectedCarcass(a);
  const bay=cargoLayout(spec),[native]=nativeTallCargo(items),hasShelf=height>2174;
  assert.equal(bay.lower,18);
  assert.equal(spec.workshop.cargoMode,hasShelf?'shelf':'center');
  assert.equal(spec.height-18-(bay.upper+18),hasShelf?height-1974:-18);
  assert.equal(items.filter(it=>it.item_id===gid+':cargo-upper-support').length,Number(hasShelf));
  assert.ok(items.every(it=>it.item_id!==gid+':cargo-lower-support'));
  assert.equal(native.host_blank_id,gid+':bottom');
  assert.equal(native.joined_panel_id,gid+(hasShelf?':cargo-upper-support':':top'));
  assert.equal(native.source_sha256,kit.sha);
 }
});

test('nearby wall and tall cabinets align the top on all room rotations and refit on questionnaire edits',()=>{
 for(const [rotation,model] of [[0,'wall-swing'],[90,'tall-storage'],[180,'wall-swing'],[270,'tall-storage']]){
  const a=project();
  const neighbour=standardFields(a,model);
  if(model==='wall-swing')Object.assign(neighbour,{height:720,elevation:1772});
  else Object.assign(neighbour,{height:2392,shelves:0,handle:'none'});
  const origin={...worldPoint({x:-500,z:model==='wall-swing'?-630:-500},rotation),elevation_mm:neighbour.elevation,rotation};
  const reference=saveKitchen(a,{fields:neighbour,rowPosition:origin});
  const f=cargo(a,'115609','upper',2000);
  const at={...worldPoint({x:0,z:-480},rotation),elevation_mm:0,rotation};
  const fit=kitchenCargoPlacement(a,f,null,at);
  assert.equal(fit.chosen.id,reference);
  assert.equal(fit.chosen.top,2492);
  const column=saveKitchen(a,{fields:f,rowPosition:at});
  a.select(a.items.find(it=>it.assistant_carcass.group_id===reference).item_id);
  const current=selectedCarcass(a);
  const edited=kitchenFields(model,current.metadata.spec);
  edited.height+=8;
  saveKitchen(a,{current,fields:edited});
  a.select(a.items.find(it=>it.assistant_carcass.group_id===column).item_id);
  assert.equal(kitchenFields('tall-cargo',selectedCarcass(a).metadata.spec).height,2400);
 }
});

test('a later equally close and lower cabinet cannot switch the saved reference or remove the upper cabinet',()=>{
 const a=project(),top=standardFields(a,'tall-storage');
 Object.assign(top,{height:2392,shelves:0,handle:'none'});
 const position=x=>({x,z:-500,elevation_mm:0,rotation:0});
 const reference=saveKitchen(a,{fields:top,rowPosition:position(-450)});
 const tall=saveKitchen(a,{fields:cargo(a,'115608','upper',2392),rowPosition:position(0)});
 const low=cargo(a,'115609','center',1970);
 low.workshop.cargoAlign='manual';
 saveKitchen(a,{fields:low,rowPosition:position(350)});
 a.select(tall+':left');
 const saved=selectedCarcass(a).metadata.spec;
 assert.equal(saved.workshop.cargoReference,reference);
 assert.equal(saved.workshop.cargoMode,'upper');
 const fitted=kitchenCargoPlacement(a,kitchenFields('tall-cargo',saved),selectedCarcass(a));
 assert.equal(fitted.chosen.id,reference);
 assert.equal(fitted.fields.height,2392);
});

test('tight new cabinets and saved old cabinets retain a valid adjustable original opening',()=>{
 const f=cargo(project(),'114070','center',1970),stock=kitchenSpec(f),bay=cargoLayout(stock);
 assert.equal(bay.height,1934);
 assert.equal(bay.supported,false);
 assert.equal(buildCarcass(stock).items.some(it=>it.item_id.includes(':cargo-lower-support')),false);
 delete stock.workshop.cargoAlign;
 delete stock.workshop.cargoMode;
 stock.height=2250;
 assert.equal(cargoLayout(stock).height,2214);
 assert.equal(buildCarcass(stock).items.some(it=>it.item_id.includes(':cargo-lower-support')),false);
});

test('standalone importer verifies the guides and their drilling templates before placing column hardware',()=>{
 const script=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8').split('(function main()')[0];
 const position={x:750,y:140,z:480},p=kits['115608'],anchor=p.sourceMountX;
 const point=(Name,x,y,z)=>({Name,at:{x,y,z},ToGlobal(){return this.at;}});
 const parts=[point('Направляющая нижняя',anchor,0,0),point('Направляющая верхняя',anchor,1920,0),
  ...Array.from({length:16},(_,i)=>point('3x3',anchor,i<8?1920:i<12?0:i%2?1866:79,-49)),
  ...[1878.8,1309.5,722,91.2472].map(y=>point('Крепление фасада',anchor,y,0))];
 const elasticTransformation={GetObjectLocalSize:()=>({x:263,y:1920,z:507}),ObjectIsElasticBlock:()=>true,
  ResizeObject:(_,target)=>parts.filter(p=>p.at.y>1823.502).forEach(p=>p.at.y+=target.y-1920)};
 const context=vm.createContext({require:()=>({}),elasticTransformation,console});
 vm.runInContext(script,context);
 context.childAt=(_,i)=>parts[i];
 const root={Count:parts.length,SetDefaultTransform(){},ToObject:p=>p};
 const log=[];
 context.placeByFrame=(_,__,item,___,from)=>{assert.deepEqual({...from},{x:anchor,y:0,z:0});assert.deepEqual(item.position,position);};
 const item={article:p.article,wardrobe_fitting:'tall-cargo-'+p.article,source_sha256:p.sha,cargo_opening_mm:1934,
  rotation:90,cargo_face_id:'leaf',host_blank_id:'bottom',joined_panel_id:'top',position};
 context.placeWardrobeFitting(root,item,log);
 assert.match(log[0],/1934 мм/);
 assert.equal(parts[0].at.y,0);
 assert.equal(parts[1].at.y,1934);
 assert.equal(parts.at(-4).at.y,1892.8);
 assert.throws(()=>context.placeWardrobeFitting(root,{...item,source_sha256:'other'},[]),/Не подтверждены/);
});
