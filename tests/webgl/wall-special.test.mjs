import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import * as C from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {visibleKitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {projectStockKitchen} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
const U=globalThis.MF_WALL_SPECIAL;
const item=v=>{const p=U.model(v);return {item_id:'qa',name:p.label,bazis_id:v.id,bazis_file:v.source_file,bazis_sha256:v.source_sha256,module_type:'wall_cabinet',width:p.native_defaults.width,height:p.body_height,body_height:p.body_height,depth:p.scene_depth,base:'wall',base_height:0,layout:'doors',drawers:0,handles:v.execution==='handles'?'handles':'handleless',x:0,z:0,rotation:0};};
const template=it=>({production:C.PRODUCTION_MODELS[it.bazis_id]});
test('four families preserve all 27 independent donor hashes',()=>{assert.equal(U.variants.length,27);for(const [key,n]of [['vitrine1',12],['vitrine2',6],['corner',8],['hood',1]]){assert.equal(U.variants.filter(v=>v.family===key).length,n);assert.ok(U.choice(U.families[key].default_id));}});
for(const v of U.variants.filter(v=>!v.fixed_native))test(v.source_file+' exact native bounds and resized optical geometry',()=>{
 const it=item(v),native=C.productionParts(it,template(it));assert.equal(C.dimensionError(it,template(it)),'');assert.equal(native.length,v.panels.length+v.profiles.length);
 for(const p of native){const s=[...v.panels,...v.profiles].find(x=>x.key===p.key);for(const [i,a]of ['x','y','z'].entries()){assert.ok(Math.abs(p.size[a]-s.size[i])<1e-5,p.key+a);assert.ok(Math.abs(p.position[a]-(s.lo[i]+s.size[i]/2-[it.width/2,0,3+it.depth/2][i]))<1e-5);}}
 for(const width of U.model(v).limits.w)for(const height of [300,900,1400]){
  const next={...it,width,height,body_height:height},parts=C.productionParts(next,template(next));assert.equal(C.dimensionError(next,template(next)),'');
  assert.ok(parts.every(p=>Object.values(p.size).every(x=>Number.isFinite(x)&&x>0)));assert.ok(parts.every(p=>p.position.y-p.size.y/2>=-.0001&&p.position.y+p.size.y/2<=height+.0001));
  assert.equal(parts.filter(p=>p.role==='shelf').length,v.family==='corner'?1:2);
  assert.ok(parts.filter(p=>p.optical_material==='glass').every(p=>p.thickness===4&&p.material.variant_id===null));
  const cells=C.facadeCells(next,template(next));assert.equal(cells.length,v.door_count);if(v.door_count===2){assert.equal(cells[0].w,width/2-3);assert.equal(cells[1].w,cells[0].w);assert.equal(cells[1].cx-cells[1].w/2-(cells[0].cx+cells[0].w/2),3);}
 }
 assert.ok(C.dimensionError({...it,depth:601},template(it)));assert.ok(C.dimensionError({...it,bazis_sha256:'0'.repeat(64)},template(it)));
 for(const target of U.variants.filter(n=>n.family===v.family)){const selected=U.select({...it,body_variant_id:'custom',production_note:'Keep note'},{return_depth:target.return_depth,opening:target.opening,execution:target.execution,light_system:target.light_system,lighting:target.lighting},U.variants);assert.equal(selected.bazis_sha256,target.source_sha256);assert.equal(selected.body_variant_id,'custom');assert.equal(selected.production_note,'Keep note');}
});
test('native notched bottoms and corner door hinge points are preserved',()=>{for(const v of U.variants.filter(v=>v.family==='corner')){const it=item(v),parts=U.parts(it),notches=parts.filter(p=>p.native_polygon);assert.equal(notches.length,v.execution==='handleless'?1:0);const p=U.pivot(it,0);assert.ok(Math.abs(p.x-(v.door_pivot[0]-500))<1e-5);assert.ok(Math.abs(p.z-(299.3378-153))<1e-5);}});
test('mesh keeps transparent shelves and opens each complete facade together',()=>{const factory=new MeshFactory({template,material:()=>null,room:{height:3000}},()=>{});for(const v of U.variants){const it=item(v),group=factory.build({...it,doors_open:true});let glass=0,pivots=0;group.traverse(m=>{if(m.userData.role==='glass')glass++;if(m.userData.role==='door-pivot'){pivots++;assert.equal(Math.abs(m.rotation.y),Math.PI/2);}});assert.equal(pivots,v.door_count);assert.equal(glass,v.family.startsWith('vitrine')?2+v.door_count:0);factory.release(group);}factory.dispose();});
test('native importer preserves the rear frame offset for each source',()=>{const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8'),ctx=vm.createContext({MODERN_FRAME_PROFILES:Object.fromEntries(globalThis.MF_MODERN_CABINETS.variants.map(v=>[v.source_sha256,{rearInsetMm:v.rear_inset_mm}]))});vm.runInContext(src.slice(src.indexOf('const NATIVE_FRAME_PROFILES'),src.indexOf('function vector(')),ctx);for(const v of U.variants){const it=item(v),p=vm.runInContext('nativeFrameProfile',ctx)({source_sha256:v.source_sha256});assert.equal(p.rearInsetMm,v.rear_inset_mm??3);const n=vm.runInContext('nativeDimensions',ctx)({width:it.width,height:it.height,depth:it.depth},p);assert.equal(n.depth,v.native_frame.size[2]);}});

test('the catalogue offers three native families and one adjustable hood, retaining all original donors',()=>{
 const source=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/3d.js',import.meta.url),'utf8'),cards=[],node=()=>({dataset:{},append(){},replaceChildren(){}}),ctx=vm.createContext({...Object.fromEntries(Object.entries(globalThis).filter(([k])=>k.startsWith('MF_'))),structuredClone,document:{body:{dataset:{}},getElementById:node,createElement:node}});vm.runInContext(source.slice(0,source.indexOf('let user=null')),ctx);ctx.addCatalogueButton=(_,opt)=>cards.push(opt);ctx.applyCatalogueFilter=()=>{};ctx.categoryKey=t=>t.module_type==='wall_cabinet'?'wall':t.module_type==='tall_cabinet'?'tall':'base';vm.runInContext(source.slice(source.indexOf('function renderModuleCatalogue()'),source.indexOf('async function loadProjects()')),ctx);ctx.renderModuleCatalogue();
 const native=cards.map(c=>U.choice(c.bazis)?.family).filter(Boolean);
 assert.deepEqual(native.sort(),['corner','vitrine1','vitrine2']);
 assert.equal(visibleKitchenModels().filter(m=>m.id==='wall-hood').length,1);
 assert.equal(vm.runInContext('bazisModules.filter(v=>MF_WALL_SPECIAL.choice(v.id)).length',ctx),27);
});

test('the hood cabinet uses the measured body, hardware and machining without stretching the donor',()=>{
 const v=U.choice(U.families.hood.default_id),it=item(v),parts=U.parts(it);
 assert.deepEqual([it.width,it.height,it.depth],[900,958,342]);
 assert.equal(U.model(v).resize,false);
 assert.equal(C.bounds(it,{width:3800,height:2700,depth:3200}).maxZ,342/2+18);
 assert.ok(U.dimensionError({...it,width:600}));
 assert.equal(parts.length,10);
 assert.ok(!parts.some(p=>p.name==='Дно'));
 assert.equal(parts.find(p=>p.role==='back').native_polygon.holes.length,2);
 assert.equal(parts.filter(p=>p.native_cuts?.length).length,3);
 assert.deepEqual(parts.filter(p=>p.role==='front').map(p=>p.length),[446,446]);
 assert.equal(U.hardware(it).items.find(p=>p.article?.startsWith('71B3550')).quantity,6);
 assert.equal(U.hardware(it).items.filter(p=>p.article==='Z1').length,0);
 assert.ok(U.adjustment(it).requires_manual_native_adjustment);
 const planned=projectStockKitchen(it,{lowerHeight:860,apron:600,upperTop:'ceiling',upperLevelMode:'fit',upperBack:'quarter'},
   {width:3800,height:2700,depth:3200});
 assert.deepEqual([planned.height,planned.depth,planned.elevation_mm],[958,342,1460]);
 assert.equal(planned.kitchenBackMount,undefined);
});

test('return depth selects a measured insert and preserves cabinet depth and native opening',()=>{
 const corners=U.variants.filter(v=>v.family==='corner');
 for(const v of corners){
  const it=item(v),wide=v.return_depth==='340';
  assert.equal(it.depth,300);
  assert.equal(U.facades(it)[0].w,wide?589:626);
  assert.equal(U.parts(it).find(p=>p.name==='Вставка низ').size.x,wide?340:303);
  const next=U.available(v,{return_depth:wide?'300':'340'});
  assert.equal(next.opening,v.opening);assert.equal(next.execution,v.execution);
  const resized=U.select({...it,depth:325},{return_depth:next.return_depth},U.variants);
  assert.equal(resized.depth,325);assert.equal(resized.bazis_file,next.source_file);
 }
});

test('upper corner fronts and visible trim share a finish while the continuation stays white',()=>{
 for(const v of U.variants.filter(v=>v.family==='corner')){
  const it={...item(v),body_variant_id:'white',front_variant_id:'oak'};
  const parts=U.parts(it);
  const trim=parts.filter(p=>p.name==='Бленда'||p.name==='ФП Планка');
  assert.equal(trim.filter(p=>p.material.variant_id==='oak').length,2);
  assert.equal(trim.filter(p=>p.material.variant_id==='white').length,3);
  assert.ok(parts.filter(p=>p.role==='front').every(p=>p.material.variant_id==='oak'));
  assert.ok(parts.filter(p=>p.name.includes('Боковая')).every(p=>p.material.variant_id==='white'));
  const support=trim.find(p=>p.material.variant_id==='white');
  it.part_materials={[support.key]:'custom'};
  assert.equal(U.parts(it).find(p=>p.key===support.key).material.variant_id,'custom');
 }
});

test('selected Blum cup, arm and plate stay on their respective sides in all eighteen upper Z1 sources',()=>{
 const factory=new MeshFactory({template,material:()=>null,room:{width:4200,height:2700,depth:3200}},()=>{});
 for(const v of U.variants.filter(x=>x.family.startsWith('vitrine'))){
  const it={...item(v),doors_open:true,kitchenVitrineHinge:{article:'71B950A',plate:'173H7100'}};
  const group=factory.build(it),cups=[],plates=[];
  group.traverse(mesh=>{
   if(mesh.userData.hingePart==='cup'){assert.equal(mesh.userData.article,'71B950A');cups.push(mesh);}
   if(mesh.userData.hingePart==='plate'){assert.equal(mesh.userData.article,'173H7100');plates.push(mesh);}
  });
  assert.equal(plates.length,2*v.door_count);assert.equal(cups.length,plates.length);
  assert.ok(cups.every(m=>m.parent.userData.role==='door-pivot'));assert.ok(plates.every(m=>m.parent===group));
  factory.release(group);
 }
 factory.dispose();
});
