import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {InteriorScene} from '../../backend/v2/cabinet_assets/planner/interior-scene.mjs';
import {PROPS} from '../../backend/v2/cabinet_assets/planner/interior-catalog.mjs';
import {simplify} from '../../backend/v2/cabinet_assets/planner/interior-pack.mjs';

function example(){
 const scene=new THREE.Scene(),dressing=new THREE.Group(),g=new THREE.Group(),base=new THREE.Group();
 scene.add(dressing,base);dressing.add(g);
 const top=new THREE.Mesh(new THREE.BoxGeometry(1.2,.038,.6),new THREE.MeshBasicMaterial());
 g.position.z=-1.2;top.position.y=.839;top.userData.role='counter';g.userData.members=['base'];g.add(top);
 const items=[{item_id:'base',width:1200,height:820,depth:510,x:0,z:-1200,rotation:0,
   bazis_file:'preserved.fr3d',bazis_sha256:'abc',body_variant_id:'chosen'}];
 base.position.z=-1.2;
 const adapter={items,room:{width:4000,height:2700,depth:3000},template:()=>null,status(){}};
 const view={scene,dressing,mode:'3d',adapter,renderer:{shadowMap:{}},invalidate(){},entries:new Map([['base',{group:base}]])};
 const layer=new InteriorScene(view);
 const mesh=simplify([0,0,0,1,0,0,0,1,1],new Uint8Array(9).fill(200),[0,1,2]);
 layer.pack=new Map(Object.keys(PROPS).map(id=>[id,mesh]));
 return {view,layer,items,top};
}
test('interior is an independent reversible 3D layer with no writes to the project',async()=>{
 const {view,layer,items,top}=example(),saved=JSON.stringify(items);
 await layer.toggle();layer.visibility();
 assert.equal(layer.active,true);assert.ok(layer.root.visible);
 assert.ok(layer.root.children.some(m=>m.userData.interiorModel==='espresso'));
 assert.equal(layer.root.parent,view.scene);assert.ok(!view.dressing.children.includes(layer.root));
 const mesh=layer.root.children[0];assert.ok(Math.abs(mesh.position.y-.858)<.00001);
 layer.sync();assert.equal(layer.root.children[0],mesh);
 view.mode='top';layer.visibility();assert.equal(layer.root.visible,false);
 view.mode='3d';layer.visibility();assert.equal(layer.root.visible,true);
 top.position.x=.2;layer.sync();assert.notEqual(layer.root.children[0].position.x,mesh.position.x);
 await layer.toggle();assert.equal(layer.root.children.length,0);assert.equal(JSON.stringify(items),saved);
 await layer.toggle();layer.reset();assert.equal(layer.active,false);assert.equal(layer.root.children.length,0);
 layer.dispose();assert.equal(layer.root.parent,null);
});
test('a project change cancels a late model load',async t=>{
 const {layer}=example();layer.pack=null;
 let done;
 t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>{done=resolve;}));
 const promise=layer.toggle();assert.equal(layer.loading,true);
 layer.reset();done({ok:false});await promise;
 assert.equal(layer.loading,false);assert.equal(layer.active,false);assert.equal(layer.root.children.length,0);
 layer.dispose();
});
