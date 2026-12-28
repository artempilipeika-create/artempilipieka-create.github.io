import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {auditOpenings} from '../../backend/v2/cabinet_assets/planner/opening-audit.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {fittingCatalogue,defaultFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {clearanceSession,viewingDoor} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {fittingSweep,swingEnvelope,swingSketch} from '../../backend/v2/cabinet_assets/planner/swing-view.mjs';

const room={width:5000,height:2700,depth:5000};
function fixture(rotation=0,stroke=400){
 const f={...newWardrobe(),width:800,overallWidth:800,overallHeight:2200,front:{swing:'pair',offset:90},depth:600,sectionShelves:[0]};
 const variant=Object.keys(fittingCatalogue).find(k=>fittingCatalogue[k].category==='hangers'&&fittingCatalogue[k].mount==='top');
 f.fittings=[{...defaultFitting(variant,{section:0,level:0}),...(stroke?{travelMm:stroke}:{})}];
 const built=buildCarcass(wardrobeSpec(f),{idPrefix:'p'}),position={x:0,z:0,elevation_mm:0,rotation};
 const meta={name:'Модуль',group_id:'p',spec:built.spec,position};
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:meta}));
 const stop={item_id:'other',module_type:'blank',elevation_mm:0,...worldPoint({x:0,z:540},rotation),rotation,depth:20,height:2300,width:80,name:'Стойка'};
 const m=new WardrobeMotion();m.show('p');
 return {built,meta,stop,items,m,id:f.fittings[0].id};
}

test('Full stroke respects door angles, rotated neighbours and audit, without mutating the cabinet',()=>{
 for(const a of [0,90,180,270]){
  const {m,items,id,stop}=fixture(a),before=structuredClone(items);
  const world=clearanceSession(items,null,room,m);
  m.defaultDegrees=0;
  assert.ok(world.pullout(id).contact);
  m.defaultDegrees=90;
  assert.equal(world.pullout(id).travel,400);
  const hit=clearanceSession([...items,stop],null,room,m).pullout(id);
  assert.equal(hit.contact.targetId,'other');
  assert.ok(hit.travel>0&&hit.travel<400);
  const out=auditOpenings({room,items:[...items,stop]});
  assert.ok(out.rows.some(r=>r.obstacleId==='other'&&r.message.includes('400 мм')));
  assert.deepEqual(items,before);
 }
});
test('Stroke must be entered, not inferred from catalogue depth',()=>{
 const {m,items,id}=fixture(0,0);
 assert.throws(()=>clearanceSession(items,null,room,m).pullout(id),/по паспорту/);
 assert.ok(auditOpenings({room,items}).issues.some(r=>r.message.includes('по паспорту')));
});
test('Motion only adds a transient envelope and retracts it before closing',()=>{
 const {m,items,id}=fixture();
 const r=clearanceSession(items,null,room,m).pullout(id),group=new THREE.Group(),entries=new Map([['p:top',{group}]]);
 m.setPullout(r.fit,r.travel);m.step(0,true);m.pose(entries,items);
 assert.equal(group.children[0].userData.pulloutEnvelope,id);
 assert.equal(group.children[0].userData.visualOnly,true);
 assert.equal(group.children[0].position.z,((r.fit.box[0][2]+r.fit.box[1][2])/2+400)*.001);
 m.close();m.step(0,true);m.pose(entries,items);assert.equal(group.children.length,0);
});
test('Top view includes intermediate projection and reports both sides',()=>{
 const {items}=fixture(),[a,b]=items.filter(viewingDoor);
 const closed=swingEnvelope(a,0),left=swingEnvelope(a,155),right=swingEnvelope(b,155);
 assert.equal(closed.reach,0);
 assert.equal(left.reach,right.reach);assert.equal(left.left,right.right);
 assert.ok(left.reach>=swingEnvelope(a,90).reach);
 assert.match(swingSketch(a,155),/Спереди/);
});
test('Pre-installation check can use the actual saved placement instead of origin',()=>{
 const {built,items,stop,meta}=fixture(90);
 const ui={previewBuilt:built,mode:{value:'update'},current:{metadata:meta},app:{adapter:{room,items:[...items,stop]}}};
 assert.equal(fittingSweep(ui,90).session.pullout(built.fittings[0]).contact.targetId,'other');
 ui.mode.value='create';
 assert.equal(fittingSweep(ui,90).session.pullout(built.fittings[0]).travel,400);
 assert.ok(fittingSweep(ui,0).session.pullout(built.fittings[0]).contact);
});
test('Drop-front trial has a fixed bottom pivot, detects a low obstacle and never edits the saved door',()=>{
 const {m,items,stop}=fixture(),before=structuredClone(items);
 const leaf=items.find(viewingDoor),id=leaf.item_id;
 m.downward.add(id);
 const trial=clearanceSession(items,null,{...room,depth:7000},m);
 const near=clearanceSession(items,null,room,m).swing(leaf,0,90);
 assert.match(near.contact.obstacle,/Стена/);
 assert.equal(trial.swing(leaf,0,180).degrees,90);
 const hit=clearanceSession([...items,{...stop,x:leaf.x,height:500}],null,room,m).swing(leaf,0,90);
 assert.ok(hit.degrees>0&&hit.degrees<90);
 assert.equal(hit.contact.targetId,'other');
 const group=new THREE.Group(),entries=new Map([[id,{group}]]);
 m.setDegrees(id,90);m.pose(entries,items);
 assert.equal(group.rotation.x,Math.PI/2);
 assert.equal(group.position.y,leaf.elevation_mm*.001+leaf.depth*.0005);
 m.reset();m.pose(entries,items);
 assert.equal(group.rotation.x,0);assert.equal(m.downward.size,0);
 assert.deepEqual(items,before);
});
test('An extended envelope blocks closing even after the cabinet is pinned',()=>{
 const {m,items,id}=fixture();
 const r=clearanceSession(items,null,room,m).pullout(id);
 m.setPullout(r.fit,r.travel);m.step(0,true);
 const world=clearanceSession(items,null,room,m);
 assert.ok(world.swing(items.find(viewingDoor),90,0).contact);
 m.pin(items,room);assert.equal(m.pinned.get('p').pullouts.get(id).current,400);
 m.show('p');assert.equal(m.pullouts.get(id).current,400);
});
