import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {previewStrips,hasStrips} from '../../backend/v2/cabinet_assets/planner/presentation-strips.mjs';
import {glassFinish} from '../../backend/v2/cabinet_assets/planner/vitrine-visuals.mjs';
import {frameMaterial} from '../../backend/v2/cabinet_assets/planner/modus-frame-mesh.mjs';

test('Temporary cupboard lighting follows the panels and restores all original materials and scene objects',()=>{
 const scene={entries:new Map(),adapter:{items:[]}};
 assert.equal(hasStrips([]),false);
 const mat=new THREE.MeshStandardMaterial({emissive:'#ffbc95'});
 for(let i=0;i<6;i++){
  const group=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat);
  mesh.userData={role:i%2?'liraScreen':'led',wardrobeLight:'lira-1708'};group.add(mesh);
  const item={item_id:'p'+i,blank_axis:'horizontal',blank_width_mm:400,blank_length_mm:800,height:18,
    blank_machining:[{lightSystem:'lira-1708',width:17,edge:'x0',offset:70,face:0}]};
  scene.adapter.items.push(item);scene.entries.set(item.item_id,{group});
 }
 const before=structuredClone(scene.adapter.items);
 assert.equal(hasStrips(before),true);
 const lamps=()=>[...scene.entries.values()].flatMap(e=>e.group.children.filter(i=>i.isLight));
 const first=scene.entries.get('p0').group.children[0];
 for(const mode of ['k3000','off','k6500','original']){
  const clear=previewStrips(scene,mode);
  if(mode==='original')assert.equal(first.material,mat);
  else if(mode==='off')assert.equal(first.material.emissiveIntensity,0);
  else{
   assert.equal(lamps().length,4);
   assert.ok(lamps().every(l=>l.position.y>l.target.position.y));
   assert.notEqual(first.material,mat);assert.equal(first.material.emissiveIntensity,1.35);
  }
  clear();clear();assert.equal(lamps().length,0);
  assert.ok([...scene.entries.values()].every(e=>e.group.children.length===1&&e.group.children[0].material===mat));
  assert.deepEqual(scene.adapter.items,before);
 }
});
test('Clear and fluted Modus glass retain the grazing-angle reflection treatment. Mirrors remain opaque',()=>{
 const base=new THREE.MeshPhysicalMaterial({transparent:true}),view={materials:new Map()};
 glassFinish(base);
 for(const ribs of [0,80]){
  const pane=frameMaterial(view,base,['#d3dede',.3,ribs],false),shader={fragmentShader:'#include <normal_fragment_begin>'};
  pane.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/mfFresnel/);
  assert.equal(!!pane.bumpMap,!!ribs);
 }
 const mirror=frameMaterial(view,base,['#f8f9fa',1],false);
 assert.equal(mirror.transparent,false);
 assert.equal(mirror.metalness,.88);
});
