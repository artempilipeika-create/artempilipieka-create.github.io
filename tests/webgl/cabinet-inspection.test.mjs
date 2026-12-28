import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {CabinetInspection,angles,attachedLayer,boardLayer,sectionPlane} from '../../backend/v2/cabinet_assets/planner/cabinet-inspection.mjs';
import {workspaceOptions,orbitBindings,panelWidth} from '../../backend/v2/cabinet_assets/planner/cabinet-workspace.mjs';

test('workspace preferences validate old values and map background orbit controls',()=>{
 assert.equal(workspaceOptions(null).orbit,'left');
 assert.equal(workspaceOptions({}).drawing,true);
 assert.equal(workspaceOptions({drawing:false}).drawing,false);
 assert.equal(workspaceOptions({drawing:true}).drawing,true);
 assert.equal(workspaceOptions({orbit:'middle',width:2000}).width,860);
 assert.equal(orbitBindings('middle')[1],'ROTATE');
 assert.equal(orbitBindings('right')[2],'ROTATE');
 assert.equal(orbitBindings('left')[2],'PAN');
 assert.equal(panelWidth(850,900),495);assert.equal(panelWidth(220,1200),300);
});

test('front, sides, back and vertical views have opposing camera normals',()=>{
 for(const [a,b] of [['left','right'],['front','back'],['top','bottom']]){
  const dir=name=>new THREE.Vector3().setFromSphericalCoords(1,Math.PI/2-angles[name][1],angles[name][0]);
  assert.ok(dir(a).dot(dir(b))<-.99999);
 }
});
test('clip distances count from the minimum in mm, not from the world origin',()=>{
 const bounds=new THREE.Box3(new THREE.Vector3(-.6,.12,-.2),new THREE.Vector3(.6,2.1,.4));
 const p=sectionPlane(bounds,'x',350);
 assert.equal(p.distanceToPoint(new THREE.Vector3(-.25,0,0)),0);
 assert.ok(p.distanceToPoint(new THREE.Vector3(-.5,0,0))>0);
 const reverse=sectionPlane(bounds,'x',350,true);
 assert.ok(reverse.distanceToPoint(new THREE.Vector3(-.5,0,0))<0);
});
test('exploded view, translucent carcass and hardware toggles leave materials, coordinates and BOM intact',()=>{
 const item={item_id:'q:left',x:-491,elevation_mm:0,z:0,height:2200};
 const group=new THREE.Group(),source=new THREE.MeshStandardMaterial();
 group.position.x=-.491;
 const body=new THREE.Mesh(new THREE.BoxGeometry(),source),hardware=new THREE.Mesh(new THREE.BoxGeometry(),source);
 hardware.userData.hingePart='plate';group.add(body,hardware);
 const p={adapter:{items:[item]},entries:new Map([[item.item_id,{group}]]),stamp:1,
  bounds:new THREE.Box3(new THREE.Vector3(-.5,0,-.25),new THREE.Vector3(.5,2.2,.25))};
 const state=Object.assign(Object.create(CabinetInspection.prototype),{p,mode:'spread',separate:{value:40},
  undo:[],hidden:new Set(),materials:new Map(),suppressed:new Set()});
 state.apply();const offset=group.position.x;
 assert.ok(offset<-.49);state.apply();assert.equal(group.position.x,offset);
 state.hidden.add('hardware');state.mode='ghost';state.apply();
 assert.equal(group.position.x,-.491);assert.equal(hardware.visible,false);
 assert.equal(body.material.transparent,true);assert.equal(source.transparent,false);
 state.mode='normal';state.hidden.clear();state.apply();
 assert.equal(body.material,source);assert.equal(hardware.visible,true);
 assert.equal(item.x,-491);
});
test('classify exact blank and attached component identifiers',()=>{
 for(const [key,category] of [['drawer-0-1-left','drawer'],['shelf-0-1','shelf'],['niche-0-1-divider','divider'],['back-section-1','back'],['door-right','front']])
  assert.equal(boardLayer({item_id:'q:'+key}),category);
 assert.equal(attachedLayer({role:'regulator',article:'118779'}),'feet');
 assert.equal(attachedLayer({wardrobeLight:'lira-1708'}),'light');
 assert.equal(attachedLayer({role:'shelfSupport'}),'fixing');
});
