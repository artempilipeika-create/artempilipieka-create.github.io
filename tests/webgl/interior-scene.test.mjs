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

test('a wardrobe inspection reveals the full MS 161 interior, then restores the doors on close, reset or switch',async()=>{
 const {WardrobeMotion}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs');
 const motion=new WardrobeMotion(),items=[],entries=new Map();
 for(const group_id of ['left','right']){
   const item_id=group_id+':top',group=new THREE.Group();
   group.slidingKit=new THREE.Group();group.add(group.slidingKit);
   items.push({item_id,assistant_carcass:{group_id,spec:{coupeMS161:{}}}});
   entries.set(item_id,{group});
 }
 const before=JSON.stringify(items);
 function check(left,right){
   motion.step(0,true);motion.pose(entries,items);
   assert.deepEqual([...entries.values()].map(({group})=>group.slidingKit.visible),[left,right]);
   assert.ok([...entries.values()].every(({group})=>group.visible));
   assert.equal(JSON.stringify(items),before);
 }
 motion.show('left');check(false,true);
 motion.toggleDrawer('0-0',0);
 motion.coupeTarget={key:'0-0',shift:[0,120],contacts:[{i:0}]};
 check(true,true);
 motion.toggleDrawer('0-0');check(false,true);
 motion.show('right');check(true,false);
 motion.close();check(true,true);
 motion.show('left');check(false,true);
 motion.reset();check(true,true);
});

test('both FAME mounts use the actual bar for Tripo hangers in hinged and sliding cabinets',async()=>{
 const {msDefault}=await import('../../backend/v2/cabinet_assets/planner/modus-ms161.mjs');
 const {newWardrobe,wardrobeSpec}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs');
 const {buildCarcass,placeCarcass}=await import('../../backend/v2/cabinet_assets/planner/carcass-model.mjs');
 const {surveyInterior}=await import('../../backend/v2/cabinet_assets/planner/interior-survey.mjs');
 const {arrangeInterior,overlap,footprint}=await import('../../backend/v2/cabinet_assets/planner/interior-layout.mjs');
 const {defaultFitting,fittingCatalogue}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs');
 const {fillingSummary}=await import('../../backend/v2/cabinet_assets/planner/assistant-model.mjs');
 const {buildFittingMeshes}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-fitting-mesh.mjs');
 const variants=Object.keys(fittingCatalogue).filter(id=>fittingCatalogue[id].category==='rods');
 assert.ok(variants.includes('113750-side')&&variants.includes('113750-top'));
 for(const sliding of [true,false])for(const variant of variants)for(const rotation of [0,90,180,270]){
   const f=defaultFitting(variant,{section:0,level:0});
   const spec=wardrobeSpec({...newWardrobe(),width:1800,depth:600,sections:2,sectionShelves:[0,2],
     fittings:[f],...(sliding?{coupeMS161:msDefault()}:{})});
   const build=buildCarcass(spec,{idPrefix:'qa'}),position={x:170,z:80,rotation,elevation_mm:0};
   assert.ok(fillingSummary(build).includes('Наполнение · полок 2 · штанг 1 · шуфляд 0'));
   const items=placeCarcass(build,position).map(i=>({...i,assistant_carcass:{group_id:'qa',spec,position}}));
   const snapshot=JSON.stringify(items);
   const adapter={items,room:{width:4200,depth:3600,height:2700,features:[]}};
   const entries=new Map(items.map(item=>{
     const group=new THREE.Group();group.position.y=item.elevation_mm/1000;return [item.item_id,{group}];
   }));
   const factory={adapter,acquire:(key,build)=>build(),mesh(group,role,geom,key,x,y,z){
     const m=new THREE.Mesh(geom);m.position.set(x/1000,y/1000,z/1000);group.add(m);return m;
   }};
   const top=items.find(i=>i.item_id==='qa:top'),g=entries.get(top.item_id).group;
   buildFittingMeshes(factory,g,top,false);
   const survey=surveyInterior({adapter,entries}),rails=survey.surfaces.filter(s=>s.kind==='rail');
   assert.equal(rails.length,1);
   const bar=g.children.find(m=>m.userData.displayRail);
   g.updateMatrixWorld(true);
   const barTop=new THREE.Box3().setFromObject(bar).max.y*1000;
   assert.ok(Math.abs(rails[0].y-barTop-3)<.1);
   const plan=arrangeInterior(survey),garments=plan.filter(p=>p.support==='rail');
   assert.ok(garments.length>=3);
   for(const p of garments){
     assert.ok(Math.abs(p.y+p.h-rails[0].y)<.1);
     assert.ok(survey.obstacles.every(b=>!overlap(b,footprint(p))));
   }
   assert.equal(JSON.stringify(items),snapshot);
   for(const m of g.children){m.geometry.dispose();m.material.dispose();}
 }
});

test('coupe preview uses the lower rail to limit the upper garments in a double hanging section',async()=>{
 const base='../../backend/v2/cabinet_assets/planner/';
 const {newWardrobe,wardrobeSpec}=await import(base+'wardrobe-questionnaire.mjs');
 const {planReadyLayout}=await import(base+'wardrobe-ready-layouts.mjs');
 const {buildCarcass,placeCarcass}=await import(base+'carcass-model.mjs');
 const {msDefault}=await import(base+'modus-ms161.mjs');
 const {surveyInterior}=await import(base+'interior-survey.mjs');
 const {arrangeInterior}=await import(base+'interior-layout.mjs');
 const {fields}=planReadyLayout({...newWardrobe(),width:1800,depth:600,coupeMS161:msDefault()},{id:'couple'});
 const spec=wardrobeSpec(fields),built=buildCarcass(spec,{idPrefix:'qa'});
 const position={x:0,z:0,elevation_mm:0,rotation:0};
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:{spec,group_id:'qa',position}}));
 const entries=new Map(items.map(item=>{
   const group=new THREE.Group();group.position.y=item.elevation_mm/1000;return [item.item_id,{group}];
 }));
 const plan=arrangeInterior(surveyInterior({entries,adapter:{items,room:{width:5000,height:2600,depth:4000}}}));
 const rails=built.rods.filter(r=>r.section===2).sort((a,b)=>a.y-b.y);
 assert.equal(rails.length,2);
 const right=plan.filter(p=>p.support==='rail'&&p.x>0);
 assert.ok(right.some(p=>p.y<rails[0].y)&&right.some(p=>p.y>rails[0].y));
 assert.ok(right.every(p=>p.y>rails[0].y+15||p.y+p.h<=rails[0].y+18));
 assert.ok(plan.some(p=>p.id==='coat'&&p.x<0));
});

test('the preview swatch is exactly the 10 mm Modus insert, not the internal front',async()=>{
 const base='../../backend/v2/cabinet_assets/planner/';
 const {oakInsert}=await import(base+'coupe-preview.mjs');
 const {inserts}=await import(base+'modus-ms161.mjs');
 const {readFileSync}=await import('node:fs');
 const {variants}=JSON.parse(readFileSync(new URL(base+'materials/user-textures.json',import.meta.url)));
 const record=Object.values(variants).find(v=>v.article===inserts.wood[1]&&v.thickness===inserts.wood[2]);
 assert.equal(record.article,oakInsert.article);
 assert.equal(record.thickness,oakInsert.thickness);
 assert.equal(record.texture_url,oakInsert.visual.texture_url);
 assert.deepEqual(record.texture_size_mm,oakInsert.visual.texture_size_mm);
});

test('cabinet menu preserves sparse drawer IDs, the active bank and the right column',async()=>{
 const {previewDrawers}=await import('../../backend/v2/cabinet_assets/planner/cabinet-preview.mjs');
 const banks=[];
 banks[0]={faces:[{},{}]};banks[35]={faces:[{}]};banks[79]={faces:[{}]};
 const snapshot=JSON.stringify(banks);
 const rows=previewDrawers(banks,79);
 assert.deepEqual(rows.map(r=>r.key),['79-0','0-0','0-1','35-0']);
 assert.match(rows[0].label,/Секция 4 · ниша 3 · справа/);
 assert.equal(JSON.stringify(banks),snapshot);
});

test('dish placement in a base unit is limited to the questionnaire and avoids installed equipment',async()=>{
 const {surveyInterior}=await import('../../backend/v2/cabinet_assets/planner/interior-survey.mjs');
 const {arrangeInterior}=await import('../../backend/v2/cabinet_assets/planner/interior-layout.mjs');
 const spec={kitchenModel:'base-swing',height:720};
 const bottom={item_id:'qa:bottom',blank_axis:'horizontal',assistant_carcass:{spec,group_id:'qa'},
   x:0,z:0,height:18,width:560,depth:480,rotation:0};
 const view={adapter:{items:[bottom],room:{width:3000,height:2600,depth:2600}},
   entries:new Map([[bottom.item_id,{group:new THREE.Group()}]])};
 assert.equal(arrangeInterior(surveyInterior(view)).length,0);
 view.questionnaire=true;
 const placed=arrangeInterior(surveyInterior(view));
 assert.ok(placed.length>0&&placed.every(p=>PROPS[p.id].kind==='kitchen'));
 spec.kitchenBasket={article:'115611'};
 assert.deepEqual(arrangeInterior(surveyInterior(view)),[]);
});
