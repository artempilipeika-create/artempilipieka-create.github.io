import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {surfaceChoices,finishSettings} from '../../backend/v2/cabinet_assets/planner/room-state.mjs';
import {finishSurface} from '../../backend/v2/cabinet_assets/planner/room-surface-details.mjs';

test('Optional finishes remain separate from furniture, lighting and palette defaults',()=>{
 const old={wallColor:'#ddaa77',floorMaterial:'concrete',lightingPreset:'warm'};
 assert.deepEqual(surfaceChoices(old),{});
 const settings=finishSettings({...old,ceilingFinish:{color:'#ccccaa',texture:'plaster'},doorFinish:{texture:'oak',color:'#ffffff'},floorTint:'#eeddaa'});
 assert.equal(settings.floorMaterial,old.floorMaterial);
 assert.equal(settings.wallColor,old.wallColor);
 assert.equal(settings.lightingPreset,old.lightingPreset);
 assert.equal(settings.floorTint,'#eeddaa');
 assert.equal(settings.doorFinish.texture,'oak');
 assert.deepEqual(surfaceChoices({floorTint:'white',doorFinish:{texture:'none',color:'#ffffff'}}),{});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3,4),new THREE.MeshStandardMaterial());
 finishSurface(mesh,settings.ceilingFinish,3000,4000);
 assert.equal(mesh.material.map,mesh.material.bumpMap);
 assert.deepEqual(mesh.material.map.repeat.toArray(),[9,12]);
 assert.equal(mesh.material.color.getHexString(),'ccccaa');
 assert.equal(mesh.userData.ownMap,true);
});
