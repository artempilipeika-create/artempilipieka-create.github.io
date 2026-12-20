import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {oakInsert} from '../../backend/v2/cabinet_assets/planner/modus-mesh.mjs';
import {materialVisual} from '../../backend/v2/cabinet_assets/planner/material-visuals.mjs';

const read=file=>JSON.parse(readFileSync(new URL('../../backend/v2/cabinet_assets/planner/materials/'+file,import.meta.url)));
const base={item_id:'s1',module_type:'base_cabinet',width:600,height:820,depth:510,body_height:720,base_height:100,
  worktop_thickness:38,base:'plinth',layout:'doors',drawers:0,x:0,z:0,rotation:0,handles:'handleless',shelves:[],
  body_variant_id:'body',front_variant_id:'front',back_variant_id:'back',plinthMaterialId:'kick',countertopMaterialId:'top'};
const adapter=items=>({items,state:{items},room:{width:5200,height:2700,depth:3600},template:()=>null,
  material:id=>({variant_id:id,visual:{texture_url:'/tex-'+id+'.jpg'}})});
function mockMaps(t){
  t.mock.method(THREE.TextureLoader.prototype,'load',url=>{
    const texture=new THREE.Texture();texture.name=url;return texture;
  });
}
test('every mapped catalogue image becomes a physical sRGB panel map, samples stay colour-only',t=>{
  mockMaps(t);
  const variants=Object.values(read('user-textures.json').variants).concat(Object.values(read('manifest.json').decors),Object.values(read('bazis-swatches.json')));
  const a=adapter([]);a.material=id=>({visual:variants[Number(id)]});
  const factory=new MeshFactory(a,()=>{});
  for(const [i,v] of variants.entries()){
    const expected=v.map_to_surface===false||v.visual_status==='USER_PREVIEW'?null:v.texture_url||v.preview_url;
    assert.equal(materialVisual({visual:v}).url,expected,v.article);
    for(const role of ['front','body']){
      const m=factory.material(role,String(i));
      assert.equal(m.map?.name??null,expected,v.article);
      if(expected)assert.equal(m.map.colorSpace,THREE.SRGBColorSpace);
    }
    factory.pruneMaterials([]);
  }
  factory.dispose();
});
test('MS 376 WML is independent of the selected internal facade, even after inspection and reopening',t=>{
  mockMaps(t);
  const savedDocument=globalThis.document;
  globalThis.document={};
  t.after(()=>{if(savedDocument===undefined)delete globalThis.document;else globalThis.document=savedDocument;});
  const it={...base,module_type:'modus_ms161',width:1800,height:2300,depth:80,modus_ms161:msDefault()};
  const original=JSON.stringify(it),factory=new MeshFactory(adapter([it]),()=>{});
  for(const item of [it,JSON.parse(original)]){
    const group=factory.build(item);
    const wood=group.children.find(m=>m.userData.modus?.kind==='wood');
    assert.ok(wood);
    for(const mode of ['normal','inspection','facadesHidden','normal']){
      factory.updateAppearance(group,item,mode);
      assert.equal(wood.visible,mode!=='facadesHidden');
      assert.equal(wood.material.map?.name??null,mode==='inspection'?null:oakInsert.visual.texture_url);
      assert.ok(group.children.filter(m=>m!==wood).every(m=>!m.material.map));
    }
    factory.release(group);
  }
  assert.equal(JSON.stringify(it),original);factory.dispose();
});
test('legacy carcass, back, shelf, countertop and joined plinth retain independent variants',t=>{
  mockMaps(t);
  const item={...base,shelves:[{shelf_id:'s',width_clearance:36,depth_clearance:1,thickness:18,offset_mm:350,material_variant_id:'shelf'}]};
  const a=adapter([item,{...item,item_id:'s2',x:600}]),factory=new MeshFactory(a,()=>{});
  const group=factory.build(item);
  for(const mode of ['normal','xray','normal'])factory.updateAppearance(group,item,mode);
  for(const [role,id] of Object.entries({body:'body',front:'front',shelf:'shelf',back:'back',plinth:'kick'})){
    const parts=group.children.filter(m=>m.userData.role===role);
    assert.ok(parts.length,role);
    for(const mesh of parts)assert.equal(mesh.material.map?.name,'/tex-'+id+'.jpg',role);
  }
  const dress=factory.dress(a.items),found=new Set();
  dress.traverse(m=>{if(m.userData.surfaceVariantId)found.add(m.userData.surfaceVariantId);});
  assert.deepEqual([...found].sort(),['kick','top']);
  a.items[1].plinthMaterialId='alternative';
  const mixed=factory.dress(a.items);
  assert.deepEqual(mixed.userData.mergedPlinthIds,[]);
  for(const g of [group,dress,mixed])factory.release(g);
  factory.dispose();
});
test('shelves saved with distinct IDs keep their own decor when one changes',t=>{
  mockMaps(t);
  const item={...base,shelves:['low','middle','high'].map((id,i)=>({
    id,enabled:true,width_clearance:36,depth_clearance:1,thickness:18,offset_mm:170*(i+1),material_variant_id:i===1?null:id
  }))};
  const factory=new MeshFactory(adapter([item]),()=>{}),group=factory.build(item);
  const mapped=()=>Object.fromEntries(group.children.filter(m=>m.userData.role==='shelf').map(m=>[m.userData.shelfId,m.material.map?.name]));
  factory.updateAppearance(group,item);
  assert.deepEqual(mapped(),{low:'/tex-low.jpg',middle:'/tex-body.jpg',high:'/tex-high.jpg'});
  const saved=JSON.parse(JSON.stringify(item));
  saved.shelves[2].material_variant_id='new';
  factory.updateAppearance(group,saved,'xray');
  factory.updateAppearance(group,saved,'normal');
  assert.deepEqual(mapped(),{low:'/tex-low.jpg',middle:'/tex-body.jpg',high:'/tex-new.jpg'});
  factory.release(group);factory.dispose();
});
test('retry repairs all users of one texture without overwriting a later selection',async t=>{
  let retry,complete;
  t.mock.method(THREE.TextureLoader.prototype,'load',(url,ok,progress,fail)=>{
    if(url==='/tex-old.jpg')retry=fail;
    const tx=new THREE.Texture();tx.name=url;return tx;
  });
  t.mock.method(THREE.ImageLoader.prototype,'load',(url,done)=>{complete=done;});
  const factory=new MeshFactory(adapter([]),()=>{});
  const left=factory.material('body','old'),right=factory.material('front','old');
  assert.equal(left.map,right.map);
  retry();
  const next=factory.material('front','new');
  await new Promise(resolve=>setTimeout(resolve,500));
  const img={width:512,height:512};complete(img);
  assert.equal(left.map.image,img);assert.equal(right.map.image,img);
  assert.equal(next.map.name,'/tex-new.jpg');assert.notEqual(next.map.image,img);
  factory.dispose();
});
