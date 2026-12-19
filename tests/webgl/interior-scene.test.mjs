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
test('a rotated counter moves the decor before the next render and avoids fixtures',async()=>{
 const {view,layer,top}=example();
 await layer.toggle();
 assert.ok(Math.abs(layer.root.children[0].position.z+1.27)<1e-6);
 const run=top.parent;
 run.rotation.y=-Math.PI/2;run.position.set(1.7,0,0);
 layer.sync();
 const model=layer.root.children[0];
 assert.ok(Math.abs(model.position.x-1.77)<1e-6);
 assert.ok(Math.abs(model.position.z+.3)<1e-6);
 const fixture=new THREE.Group();fixture.userData.role='worktop-fixture';
 const basin=new THREE.Mesh(new THREE.BoxGeometry(.52,.2,.48),new THREE.MeshBasicMaterial());
 fixture.add(basin);fixture.position.set(1.7,.8,-.3);view.dressing.add(fixture);
 layer.sync();
 assert.ok(layer.root.children.length>0);
 assert.ok(layer.root.children.every(m=>m.position.z>0));
 layer.dispose();
});
test('unusable and empty scenes never request a model pack',async t=>{
 const {view,layer}=example();
 layer.pack=null;
 const network=t.mock.method(globalThis,'fetch',async()=>({ok:false}));
 view.dressing.clear();
 await layer.toggle();view.adapter.items.length=0;await layer.toggle();
 assert.equal(network.mock.callCount(),0);
 assert.equal(layer.loading,false);assert.equal(layer.active,false);
 layer.dispose();
});
test('load once, reject incomplete data, retry, and hide in technical and placement views',async t=>{
 const {view,layer}=example();
 const {encodePack}=await import('../../backend/v2/cabinet_assets/planner/interior-pack.mjs');
 const full=encodePack(layer.pack),partial=encodePack(new Map([['kettle',layer.pack.get('kettle')]]));
 layer.pack=null;let calls=0;
 t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>++calls===1?partial:full}));
 await layer.toggle();assert.equal(layer.active,false);assert.equal(layer.root.children.length,0);
 await layer.toggle();assert.equal(layer.active,true);assert.ok(layer.root.children.length);
 for(const key of ['xrayEnabled','preview','previewItems','equipmentPreview']){
   view[key]=true;layer.visibility();assert.equal(layer.root.visible,false);
   view[key]=null;layer.visibility();assert.ok(layer.root.visible);
 }
 await layer.toggle();await layer.toggle();assert.equal(calls,2);layer.dispose();
});
test('the published collection contains 45 distinct full-colour meshes, each ready to draw',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {createHash}=await import('node:crypto');
 const {interiorFile,interiorGeometry}=await import('../../backend/v2/cabinet_assets/planner/interior-models.mjs');
 const {readPack}=await import('../../backend/v2/cabinet_assets/planner/interior-pack.mjs');
 const file=await readFile(new URL('../../backend/v2/cabinet_assets/planner/'+interiorFile,import.meta.url));
 const data=readPack(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
 assert.equal(data.size,45);
 const distinct=new Set();
 for(const id of Object.keys(PROPS)){
   const record=data.get(id);
   assert.ok(record,id);
   distinct.add(createHash('sha256').update(record.vertices).update(record.faces).digest('hex'));
   const mesh=interiorGeometry(record);
   mesh.computeBoundingBox();
   const span=mesh.boundingBox.getSize(new THREE.Vector3());
   assert.ok(Math.min(span.x,span.y,span.z)>.9,id);
   assert.ok(mesh.attributes.normal.array.every(Number.isFinite),id);
   assert.equal(mesh.attributes.color.count,mesh.attributes.position.count,id);
   mesh.dispose();
 }
 assert.equal(distinct.size,45);
});

test('MS 161 keeps shoes and stacks clear of the tracks on all four walls',async()=>{
 const {msDefault,SLIDING_RESERVE}=await import('../../backend/v2/cabinet_assets/planner/modus-ms161.mjs');
 const {newWardrobe,wardrobeSpec}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs');
 const {buildCarcass,placeCarcass}=await import('../../backend/v2/cabinet_assets/planner/carcass-model.mjs');
 const {surveyInterior}=await import('../../backend/v2/cabinet_assets/planner/interior-survey.mjs');
 const {arrangeInterior,footprint,offset,overlap}=await import('../../backend/v2/cabinet_assets/planner/interior-layout.mjs');
 for(const depth of [400,450,600])for(const rotation of [0,90,180,270]){
   const spec=wardrobeSpec({...newWardrobe(),width:1800,height:2200,depth,sections:2,
     sectionShelves:[2,0],coupeMS161:{...msDefault(),pattern:'010',leaves:[1,2,3].map(()=>[{kind:'wood',mm:null}])}});
   const built=buildCarcass(spec,{idPrefix:'qa'}),position={x:350,z:460,elevation_mm:0,rotation};
   const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id:'qa',spec,position}}));
   const entries=new Map(items.map(item=>{
     const group=new THREE.Group();group.position.y=item.elevation_mm/1000;return [item.item_id,{group}];
   }));
   const adapter={items,room:{width:4200,depth:3600,height:2700,features:[]}};
   const plan=arrangeInterior(surveyInterior({adapter,entries}));
   const top=items.find(i=>i.item_id==='qa:top'),center={x:top.x,z:top.z,angle:rotation};
   const tracks=footprint({...center,...offset(center,0,(depth-SLIDING_RESERVE)/2),
     y:0,w:top.width,d:SLIDING_RESERVE,h:spec.height});
   assert.ok(plan.every(p=>!overlap(footprint(p),tracks)));
   assert.equal(plan.some(p=>p.id==='sneakers'||p.id==='boots'),depth>=450);
   assert.equal(plan.some(p=>p.owner.startsWith('qa:shelf-')),depth>=450);
 }
});
