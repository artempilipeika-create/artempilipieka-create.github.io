import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meshReady,meshSource,containsMesh,finishGeometry} from '../../backend/v2/cabinet_assets/planner/mesh-source.mjs';

test('a visual loads once across the scene and preview and ignores disposed views',async t=>{
  let count=0,painted=0;
  t.mock.method(globalThis,'fetch',async()=>{count++;return {ok:true,json:async()=>({meshes:{hinge:[1]}})};});
  const data=meshSource('/test',['hinge']);
  const scene={buildingId:'left',onGeometryReady(){painted++;}},preview={onGeometryReady(){assert.fail('stale preview');}};
  assert.equal(containsMesh(data,'hinge','meshes'),true);
  assert.equal(containsMesh(data,'other','meshes'),false);
  assert.equal(count,0);
  assert.equal(meshReady(scene,data),false);
  scene.buildingId='right';
  assert.equal(meshReady(scene,data),false);
  assert.equal(meshReady(preview,data),false);
  preview.dead=true;
  await finishGeometry(scene);
  assert.equal(painted,1);
  assert.equal(count,1);
  assert.equal(scene.meshRevision,1);
  assert.deepEqual([...scene.meshVersions.keys()],['left','right']);
  assert.equal(scene.geometryUsers.size,0);
  assert.deepEqual(data.meshes.hinge,[1]);
  assert.equal(meshReady(scene,data),true);
  assert.equal(meshReady(scene,{raw:true}),true);
  assert.equal(count,1);
});

test('missing visuals fail explicitly without blocking the next export forever',async t=>{
  t.mock.method(globalThis,'fetch',async()=>({ok:false,status:404}));
  t.mock.method(console,'warn',()=>{});
  const data=meshSource('/test',[]),warnings=[];
  const view={adapter:{status:message=>warnings.push(message)}};
  assert.equal(meshReady(view,data),false);
  await assert.rejects(finishGeometry(view),/404/);
  assert.equal(warnings.length,1);
  assert.equal(view.pendingGeometry.size,0);
  assert.equal(view.meshRevision,undefined);
});
