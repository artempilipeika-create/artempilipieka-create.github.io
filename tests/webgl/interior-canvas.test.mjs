import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {CanvasRenderer} from '../../backend/v2/cabinet_assets/planner/canvas-renderer.mjs';

test('colour gradients survive software rendering and do not tint the next board',()=>{
  let pixels;
  const canvas={width:64,height:64,getContext:type=>type==='2d'?{
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{pixels=image.data;}
  }:null};
  const renderer=new CanvasRenderer(canvas);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const geo=new THREE.PlaneGeometry(2,2);
  geo.setAttribute('color',new THREE.Float32BufferAttribute([1,0,0,0,1,0,1,0,0,0,1,0],3));
  const obj=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true}));
  obj.userData.interiorModel='colour-test';
  scene.add(obj);renderer.render(scene,camera);
  const at=x=>Array.from(pixels.subarray(4*(32*64+x),4*(32*64+x)+3));
  assert.ok(at(4)[0]>220&&at(4)[1]<35);
  assert.ok(at(59)[1]>220&&at(59)[0]<35);
  assert.ok(at(32)[0]>100&&at(32)[1]>100&&at(32)[2]===0);
  delete obj.userData.interiorModel;
  renderer.render(scene,camera);
  assert.equal(new Set(at(32)).size,1);
  geo.dispose();obj.material.dispose();renderer.dispose();
});
