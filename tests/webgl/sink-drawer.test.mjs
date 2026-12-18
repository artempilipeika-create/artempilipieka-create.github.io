import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {saveKitchen,standardFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {sinkPlan,sinkSettings} from '../../backend/v2/cabinet_assets/planner/sink-drawer.mjs';
import catalogue from '../../backend/v2/cabinet_assets/planner/sink-drawer-kits.json' with {type:'json'};
import {slidingKey,drawerStroke} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';

const board='00000000-0000-4000-8000-000000000016';
function project(model,opts={},rotation=0){
 const room={width:4000,height:2700,depth:4000,setup_complete:true},scene={items:[],room};
 let selection;
 const a=new StateAdapter({supportsElevation:true,state:()=>scene,projectId:()=>null,template:()=>null,
  material:()=>null,selected:()=>scene.items.find(i=>i.item_id===selection),select:id=>{selection=id;},refresh(){}});
 const fields=standardFields(a,'base-sink');
 Object.assign(fields,{width:600,height:720,depth:510,handle:'118124',swing:'pair',sinkDrawer:{...sinkSettings(model),measured:true,...opts}});
 fields.materials.drawer=board;
 const id=saveKitchen(a,{fields,rowPosition:{x:0,z:0,elevation_mm:0,rotation},fixture:null});
 const items=a.items,s=items[0].assistant_carcass.spec;
 const materials=Object.fromEntries(items.map(i=>[i.body_variant_id,{name:'ЛДСП',article:'605 PO',thickness:i.blank_thickness_mm}]));
 const exportModel=async()=>JSON.parse(await nativeDocument({scene:{items,room},materials,name:'Sink',exportedAt:'2026-12-16T10:00:00Z'}));
 return {s,id,items,exportModel,room};
}
test('all under-sink variants use pinned workshop sources, 16 mm panels and exactly one pair of slides',()=>{
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const pins=JSON.parse(source.match(/const SINK_RUNNERS=(.+);/)[1]);
 let count=0;
 for(const [code,k] of Object.entries(catalogue)){
  const pin=pins[k.sha];assert.equal(pin.code,code);assert.equal(pin.source,k.source);
  assert.deepEqual(k.frame,pin.frame);
  if(k.kind==='rail')continue;
  count++;
  const q={...sinkSettings(k.kind),finish:k.finish,guide:k.length};
  const p=sinkPlan({width:800,height:720,depth:560,sinkDrawer:q});
  assert.equal(p.nl,k.length);
  assert.equal(p.boards.length,4);
  assert.equal(p.kits[0].code,code);
  assert.equal(p.kits.flatMap(k=>k.source.hardware).filter(h=>h.article.startsWith('750.')).reduce((n,r)=>n+r.qty*(r.unit==='set'?2:1),0),2);
  assert.equal(Boolean(pin.slice),k.kind==='m');
  assert.equal(p.kits.reduce((n,r)=>n+(r.source.holes['10']??0),0),({c:12,strip:10,m:8})[k.kind]);
 }
 assert.equal(count,25);
});
test('bowl height and pipe offsets control fit and preserve clearances',()=>{
 const draw=(model,q={},d=510)=>sinkPlan({width:600,height:720,depth:d,sinkDrawer:{...sinkSettings(model),...q}});
 assert.deepEqual(draw('strip').cut,{cutout_width:307,cutout_offset:0,cutout_depth:352});
 assert.equal(draw('strip',{},504).nl,450);
 assert.throws(()=>draw('strip',{guide:500},504),/1 мм/);
 assert.throws(()=>draw('strip',{pipesDepth:351}),/1 мм/);
 assert.throws(()=>draw('strip',{bowl:215}),/1 мм/);
 assert.equal(draw('m',{offset:10}).left,153);
 assert.equal(draw('m',{offset:10}).right,133);
 assert.equal(draw('m',{guide:400,left:125}).left,125);
 assert.throws(()=>draw('m',{offset:10,right:155}),/справа/);
 assert.throws(()=>draw('m',{offset:-10,left:155}),/слева/);
 assert.throws(()=>draw('m',{left:120}),/125/);
 assert.throws(()=>draw('strip',{finish:'black',guide:450}),/Нет сборки/);
 assert.throws(()=>draw('c',{pipesWidth:600}),/Не хватает/);
});
for(const [model,rot] of [['strip',0],['c',90],['m',180],['m',270]]){
 test('kitchen sink '+model+' at '+rot+'° keeps panel slots, guides and front on save and export',async()=>{
  const {s,id,items,exportModel}=project(model,{},rot);
  const reopened=kitchenFields('base-sink',s);
  assert.deepEqual(kitchenSpec(reopened).sinkDrawer,s.sinkDrawer);
  const boards=items.filter(i=>i.item_id.includes(':sink-'));
  assert.equal(boards.length,4);
  assert.ok(boards.every(i=>i.body_variant_id===board&&i.blank_edge_code==='0000'&&slidingKey(i)==='basket-1'));
  assert.equal(drawerStroke(items,id,'basket-1'),500);
  assert.equal(items.find(i=>i.item_id===id+':bottom').blank_edge_code,'1111');
  const native=await exportModel(),kits=native.items.filter(r=>r.sink_kit);
  assert.equal(native.minimum_importer,'9.9.91');
  assert.equal(kits.length,model==='m'?3:1);
  assert.equal(kits.filter(k=>k.sink_kit.startsWith('rail-')).length,model==='m'?1:0);
  assert.ok(kits.every(k=>k.rotation===rot&&k.cabinet_block.drawer_key==='under-sink'));
  assert.equal(new Set(kits.flatMap(k=>Object.values(k.assembly_module.sink_parts||{}))).size,4);
  assert.deepEqual(kits.flatMap(k=>Object.values(k.sink_parts||{})).sort(),boards.map(i=>i.item_id).sort());
  assert.equal(native.items.filter(r=>r.article==='118129').length,1);
  assert.equal(native.items.filter(r=>r.sink_drawer_face).length,1);
  assert.equal(native.items.filter(r=>r.blank&&r.blank_item_id.includes(':sink-')).length,0);
 });
}
test('unmeasured or modified sections cannot silently enter the production export',async()=>{
 const preview=project('strip',{measured:false});
 assert.ok(hardwareReadiness(preview).issues.some(i=>i.message.includes('замеры')));
 await assert.rejects(preview.exportModel,/замеры|Проверьте|провер/);
 const broken=project('c');
 broken.items.find(i=>i.item_id.endsWith(':sink-right-bottom')).x+=7;
 await assert.rejects(broken.exportModel,/Пересоберите/);
});
