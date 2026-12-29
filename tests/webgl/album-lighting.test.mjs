import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {skirtingSpans,buildRoomSurfaces} from '../../backend/v2/cabinet_assets/planner/room-surfaces.mjs';
import {lightForStill} from '../../backend/v2/cabinet_assets/planner/presentation-strips.mjs';

const box=(minX,maxX,minZ=0,maxZ=550,minY=0)=>({minX,maxX,minZ,maxZ,minY,maxY:2200});
test('Skirting stops at each cabinet, follows door openings and stays below elevated units',()=>{
  const edge={x:0,z:0,dx:1,dz:0,nx:0,nz:1,length:5000};
  const panels=[{offset:0,width:3000,elevation:0},{offset:3000,width:800,elevation:2100},{offset:3800,width:1200,elevation:0}];
  const boxes=[box(-600,300),box(-2000,-600),box(-1200,0),box(450,950),box(1400,1900,10),box(2200,2500,0,500,70)];
  assert.deepEqual(skirtingSpans(edge,panels,boxes),[[-2500,-2000],[300,450],[1300,2500]]);
  const d=Math.SQRT1_2;
  const diagonal=skirtingSpans({...edge,dx:d,dz:d,nx:-d,nz:d},panels,[box(0,200,0,800)]);
  assert.equal(diagonal[0][1],0);
  assert.ok(Math.abs(diagonal[1][0]-(200*Math.SQRT2+8))<.001);
});

test('Moving a corner cabinet restores both trimmed walls without rebuilding the room',()=>{
  const r={width:4000,height:2600,depth:3000,features:[]};
  const s=buildRoomSurfaces(r,{floorMaterial:'concrete',wallColor:'#eeeeee'},new THREE.BoxGeometry(),4,()=>{});
  const widths=()=>s.walls.map(w=>w.children.filter(m=>m.userData.roomSkirting).map(m=>Math.round(m.scale.x*1000)));
  assert.deepEqual(widths(),[[4000],[3000],[4000],[3000]]);
  s.syncSkirting([box(-2000,-800,-1500,-920)]);
  assert.deepEqual(widths(),[[2800],[3000],[4000],[2420]]);
  s.syncSkirting([box(100,1300,920,1500)]);
  assert.deepEqual(widths(),[[4000],[3000],[2100,700],[3000]]);
  s.syncSkirting([]);
  assert.deepEqual(widths(),[[4000],[3000],[4000],[3000]]);
  s.disposeMaps();
});

test('An album shot only lights its own cabinet, uses real groove lengths, and restores shared materials',()=>{
  const items=[],entries=new Map(),scene={adapter:{items},entries};
  const board=new THREE.MeshStandardMaterial(),lamp=new THREE.MeshStandardMaterial();
  board.userData.variantId='oak';
  const op={edge:'x1',offset:50,width:17.5,face:0,start:10,end:15,lightSystem:'lira-17.5x6.5'};
  for(const [id,y] of [['shelf',.8],['below',.3],['other',.1]]){
    const item={item_id:id,assistant_carcass:{group_id:id==='other'?'second':'first'},blank_axis:'horizontal',
      width:600,height:18,depth:550,blank_length_mm:600,blank_width_mm:550,blank_machining:id==='shelf'?[op]:[]};
    const group=new THREE.Group();
    group.position.y=y;group.rotation.y=Math.PI/2;
    group.add(new THREE.Mesh(new THREE.BoxGeometry(),board));
    if(id==='shelf'){
      const led=new THREE.Mesh(new THREE.BoxGeometry(),lamp);
      led.userData={role:'led',wardrobeLight:op.lightSystem};group.add(led);
    }
    items.push(item);entries.set(id,{group});
  }
  const snapshot=structuredClone(items),[panel,strip]=entries.get('shelf').group.children;
  const clear=lightForStill(scene,null,'evening');
  assert.notEqual(panel.material,board);
  assert.equal(entries.get('other').group.children[0].material,board);
  assert.ok(strip.material.emissiveIntensity>1);
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  panel.material.onBeforeCompile(shader);
  assert.doesNotMatch(shader.vertexShader+shader.fragmentShader,/[};]#define/);
  assert.match(shader.fragmentShader,/mfLightAt\(mfSurface/);
  const u=shader.uniforms;
  assert.equal(u.mfBoxCount.value,2);
  assert.equal(u.mfRunCount.value,1);
  assert.equal(u.mfRuns.value[0].w,.2875);
  assert.equal(u.mfAxes.value[0].z,-1);
  assert.ok(Math.abs(u.mfDirections.value[0].w-.484)<.00001);
  clear();clear();
  assert.equal(panel.material,board);assert.equal(strip.material,lamp);
  const off=lightForStill(scene,'off','evening');
  assert.equal(strip.material.emissiveIntensity,0);assert.equal(panel.material,board);
  off();
  assert.deepEqual(items,snapshot);
});
