import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,exportScene} from './kitchen-appliance-sample.mjs';
import {kitchenRuns} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {previewKitchenSpace,previewKitchenWallGaps} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {furnitureMeasures,selectedKitchenGaps} from '../../backend/v2/cabinet_assets/planner/dimension-geometry.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {cabinetChange} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {putKitchenTrim,fitKitchenTrims} from '../../backend/v2/cabinet_assets/planner/kitchen-trims.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {workshopProfiles,ovenLevel} from '../../backend/v2/cabinet_assets/planner/kitchen-workshop.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const pmm='base-dishwasher',oven='base-oven',ends=a=>a.items.filter(p=>p.kitchen_trim);
test('450/600 clear dishwasher opening, both ends and intermediate, all four walls',()=>{
 for(const wall of 'ABCD')for(const width of [450,600])for(const handle of ['118124','79080']){
  const {a,add}=sample(wall);
  const id=add(pmm,{width,handle}),left=ends(a)[0],right=ends(a)[1];
  assert.ok(left&&right);
  const at=p=>localPoint(p,p.rotation).x;
  assert.equal(at(right)-at(left)-18,width);
  const overall=()=>furnitureMeasures(a.items,a.room,{}).dims.find(d=>d.kind==='run')?.value;
  assert.equal(overall(),width+36);
  const door=a.items.find(p=>p.item_id===id+':dishwasher-face');
  const current={metadata:door.assistant_carcass},s=current.metadata.spec,box=surroundLayout(s);
  for(const gap of [selectedKitchenGaps(door,a.items,a.room),previewKitchenSpace(a,current,s,box),previewKitchenWallGaps(a,current,s,box)[0]]){
   assert.equal(gap.left,0);
   assert.equal(gap.right,(wall==='A'||wall==='C'?a.room.width:a.room.depth)-width-36);
  }
  assert.equal(kitchenRuns(a.items,a.room)[0].countertopActualLengthMm,width+36);
  for(const p of ends(a)){
   assert.equal(p.elevation_mm,0);
   assert.equal(p.height,820);
   assert.equal(p.blank_edge_code,'1111');
   assert.ok(p.body_variant_id);
   assert.equal(p.kitchen_trim.cabinet_id,id);
  }
  const plinth=a.items.find(i=>i.item_id===id+':plinth');
  assert.equal(at(plinth)+plinth.width/2,at(right)-9);
  const adjacent=add('base-swing',{handle});
  assert.equal(overall(),width+18+a.items.find(i=>i.assistant_carcass?.group_id===adjacent).assistant_carcass.spec.width);
  assert.deepEqual(ends(a).map(p=>p.kitchen_trim.side),['left']);
  assert.equal(ends({items:cabinetChange(a,adjacent,null).next}).length,2);
  const b=sample(wall);
  b.add('base-swing',{handle});
  b.add(pmm,{width,handle});
  assert.deepEqual(ends(b.a).map(p=>p.kitchen_trim.side),['right']);
  b.add('base-swing',{handle});
  assert.equal(ends(b.a).length,0);
 }
});
test('dishwasher changes preserve manual side, recalculate end height, cut and export once',async()=>{
 const {a,add,edit,scene}=sample();
 add('base-swing');
 const id=add(pmm),panel=ends(a)[0];
 a.state.items=putKitchenTrim(a,{cabinet_id:id,side:'right',mount:'overlay',height_mm:null,width_mm:null,projection_mm:18}).next;
 assert.equal(edit(id,{width:450,height:800}),id);
 a.state.items=fitKitchenTrims(a.items,a.room);
 assert.equal(ends(a).length,1);
 assert.equal(ends(a)[0].item_id,panel.item_id);
 assert.equal(ends(a)[0].height,900);
 const doc=await exportScene(scene());
 const end=doc.items.filter(i=>i.blank_item_id===panel.item_id);
 assert.equal(end.length,1);assert.equal(end[0].blank.cut.length,900);
});
test('595 opening, upper and lower drawers, fixed closure, handle and Gola clearance',async()=>{
 for(const handle of ['118124','79080','67698','none'])for(const height of [720,800])for(const ovenLayout of ['oven-top','drawer-top','closed-top']){
  const {a,add,scene}=sample('B'),id=add(oven,{height,handle,workshop:{ovenLayout}});
  const get=k=>a.items.find(p=>p.item_id===id+':'+k),spec=get('bottom').assistant_carcass.spec;
  const upper=ovenLayout!=='oven-top',gola=handle==='118124',shelf=get('oven-support');
  const fixed=ovenLayout==='closed-top'||height===720&&(gola||handle==='67698');
  const face=get(fixed?'oven-fixed':'drawer-0-0-face');
  assert.ok(face,JSON.stringify({height,handle,ovenLayout}));
  assert.equal(!!get('drawer-0-0-side-left'),!fixed);
  assert.equal(!!get('oven-batten'),fixed);
  assert.equal(face.blank_edge_code,'1111');
  assert.equal(face.body_variant_id,spec.kitchenMaterials.front);
  const start=ovenLevel(spec)+100;
  assert.equal(start,upper?get('bottom').elevation_mm+18:shelf.elevation_mm+18);
  assert.equal((upper?shelf.elevation_mm:100+height-(gola?57:0))-start,595);
  assert.equal(localPoint(face,90).z-9,localPoint(get('left'),90).z+spec.depth/2);
  if(gola)assert.equal(workshopProfiles(spec)[0].cutBottom,height-57);
  const joints=nativeCarcassJoints(a.items);
  if(fixed){
   assert.equal(joints.filter(j=>j.joined_panel_id===face.item_id&&j.article==='12867').length,4);
   assert.equal(joints.filter(j=>j.joined_panel_id===get('oven-batten').item_id).length,4);
   const doc=await exportScene(scene());
   if(face.height<100)assert.equal(doc.minimum_importer,'9.9.93');
   assert.equal(doc.items.filter(it=>it.joined_panel_id===face.item_id).length,4);
   assert.deepEqual(doc.items.find(it=>it.blank_item_id===face.item_id).blank.cut,{length:face.height,width:face.width});
   const factory=new MeshFactory(a);assert.ok(factory.build(face).children.length);factory.dispose();
  }
 }
});
test('both short banks use a fixed front with any handle and restore the drawer if height permits',async()=>{
 for(const handle of ['118124','79080','67698','none'])for(const ovenLayout of ['oven-top','drawer-top']){
  const {a,add,edit,scene}=sample();
  const id=add(oven,{height:handle==='118124'?715:680,handle,workshop:{ovenLayout}});
  const byKey=key=>a.items.find(p=>p.item_id===id+':'+key);
  const fixed=byKey('oven-fixed'),bottom=byKey('bottom');
  assert.ok(fixed&&!byKey('drawer-0-0-face'));
  const factory=new MeshFactory(a);
  for(const [panel,role] of [[fixed,'front'],[bottom,'appliance-slot']]){
   const mesh=factory.build(panel);
   const part=mesh.children.find(c=>c.userData.role===role);
   assert.ok(part);
   for(const mode of ['facadesHidden','normal']){
    factory.updateAppearance(mesh,panel,mode);
    assert.equal(part.visible,mode==='normal');
   }
  }
  factory.dispose();
  assert.equal(edit(id,{height:800}),id);
  assert.ok(byKey('drawer-0-0-face')&&!byKey('oven-fixed')&&!byKey('oven-batten'));
  assert.ok(!(await exportScene(scene())).items.some(i=>i.joined_panel_id===fixed.item_id));
 }
});
test('switch layouts under one id, protect the opening and keep a legacy assembly readable',()=>{
 const {a,add,edit}=sample(),id=add(oven);
 const legacy=structuredClone(a.items[0].assistant_carcass.spec);delete legacy.workshop.ovenLayout;
 assert.doesNotThrow(()=>buildCarcass(legacy));
 assert.equal(edit(id,{workshop:{ovenLayout:'drawer-top'},height:800}),id);
 assert.ok(a.items.some(p=>p.item_id===id+':drawer-0-0-side-left'));
 assert.equal(edit(id,{workshop:{ovenLayout:'closed-top'}}),id);
 assert.ok(a.items.some(p=>p.item_id===id+':oven-fixed'));
 const snapshot=JSON.stringify(a.items);
 assert.throws(()=>edit(id,{height:700,handle:'118124'}),/595|высот/i);
 assert.equal(JSON.stringify(a.items),snapshot);
});
