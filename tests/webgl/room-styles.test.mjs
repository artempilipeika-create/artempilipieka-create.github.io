import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {ROOM_STYLES} from '../../backend/v2/cabinet_assets/planner/room-styles.mjs';
import {RoomStyleView} from '../../backend/v2/cabinet_assets/planner/room-style-view.mjs';

test('Seven actual sample cards plus an unchanged room by default',()=>{
  assert.deepEqual(Object.keys(ROOM_STYLES),['project','modern','japandi','loft','lux','scandi','classic','minimal']);
  for(const key of Object.keys(ROOM_STYLES).slice(1)){
    const path=new URL('../../backend/v2/cabinet_assets/planner/render-rooms/style-'+key+'.webp',import.meta.url);
    assert.equal(readFileSync(path).toString('ascii',8,12),'WEBP');
  }
});

test('Room preview restores original materials, loads and trim without touching furniture',()=>{
  const view=new RoomStyleView();
  const material=new THREE.MeshStandardMaterial({color:'#dbc145'});
  const wall=new THREE.Mesh(undefined,material),panel=new THREE.Group(),trim=new THREE.Group();
  panel.userData.visualOnly=true;trim.userData.roomSkirting=true;
  wall.add(panel,trim);
  const floor=new THREE.Mesh(undefined,material),cabinet=new THREE.Mesh(undefined,material);
  const surfaces={walls:[wall],roomFloorBase:floor,cabinet};
  view.apply(surfaces,'modern');
  assert.equal(wall.material.color.getHexString(),ROOM_STYLES.modern.wall.slice(1));
  assert.equal(panel.visible,false);
  assert.equal(trim.visible,true);
  assert.equal(cabinet.material,material);
  material.map=new THREE.Texture();
  view.apply(surfaces,'minimal');
  assert.equal(floor.material.map,null);
  view.apply(surfaces,'project');
  assert.equal(floor.material,material);assert.equal(wall.material,material);
  assert.ok(floor.material.map);
  assert.equal(panel.visible,true);
  view.apply(surfaces,'scandi');view.dispose();
  assert.equal(wall.material,material);assert.equal(panel.visible,true);
});
