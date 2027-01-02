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
function project(model,opts={},rotation=0,width=600){
 const room={width:4000,height:2700,depth:4000,setup_complete:true},scene={items:[],room};
 let selection;
 const a=new StateAdapter({supportsElevation:true,state:()=>scene,projectId:()=>null,template:()=>null,
  material:()=>null,selected:()=>scene.items.find(i=>i.item_id===selection),select:id=>{selection=id;},refresh(){}});
 const fields=standardFields(a,'base-sink');
 Object.assign(fields,{width,height:760,depth:510,handle:'118124',swing:'pair',sinkDrawer:{...sinkSettings(model),measured:true,...opts}});
 fields.materials.drawer=board;fields.materials.body=board.replace('0016','0018');
 const id=saveKitchen(a,{fields,rowPosition:{x:0,z:0,elevation_mm:0,rotation},fixture:null});
 const items=a.items,s=items[0].assistant_carcass.spec;
 const materials=Object.fromEntries(items.map(i=>[i.body_variant_id,{name:'ЛДСП',article:'605 PO',thickness:i.blank_thickness_mm}]));
 const exportModel=async()=>JSON.parse(await nativeDocument({scene:{items,room},materials,name:'Sink',exportedAt:'2026-12-16T10:00:00Z'}));
 return {a,s,id,items,exportModel,room};
}
import {planHardware} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import nativeKits from '../../backend/v2/cabinet_assets/planner/sink-tandembox.json' with {type:'json'};

test('TANDEMBOX C and D sink drawers fit the two physical jigs and export the correct stock, opening and bore patterns',async()=>{
 assert.equal(Object.keys(nativeKits).length,36);
 for(const [code,k] of Object.entries(nativeKits))for(const width of [600,900]){
  const opts={finish:k.finish,guide:k.length,pipesWidth:170};
  if(width===900&&k.gap){
   assert.throws(()=>project(k.kind,opts,0,width),/синхронизац/);
   continue;
  }
  const {s,items,exportModel}=project(k.kind,opts,0,width);
  const plan=sinkPlan(s),wing=width===600?100:175;
  assert.equal(plan.stock,k.stock);assert.equal(plan.frontGap,k.gap);
  assert.deepEqual(plan.boards.map(b=>[b.w,b.h]),[[width-111,k.length-8-k.stock],[wing-12,84],[wing-12,84],[width===600?301:451,71]]);
  const [,left,right,bridge]=plan.boards;
  assert.equal(left.x+left.w/2,bridge.x-bridge.w/2);
  assert.equal(right.x-right.w/2,bridge.x+bridge.w/2);
  assert.deepEqual(plan.cut,{cutout_width:width===600?289:439,cutout_offset:0,cutout_depth:k.length-8-k.stock-140});
  assert.equal(items.filter(i=>i.item_id.includes(':sink-')&&i.blank_thickness_mm===k.stock).length,4);
  const doc=await exportModel(),row=doc.items.find(r=>r.sink_kit);
  assert.equal(row.sink_kit,code);assert.equal(row.target.width,width-36);
  assert.equal(row.metal_drawer_materials.bottom.thickness,k.stock);
  assert.equal(row.source_sha256,k.sha);assert.equal(Object.keys(row.sink_parts).length,4);
  assert.equal(k.hardware.filter(p=>p.article.startsWith(k.article)).length,1);
 }
});
test('article swaps on a sink change the base, cut-out, drilling and native kit without replacing the sink with a standard drawer',()=>{
 for(const id of ['tbc16','tbd18','tbct'])for(const rotation of [0,90,180,270]){
  const {a,s}=project(id,{guide:450,pipesWidth:170},rotation,600);
  const plan=planHardware(a,{drawers:'Blum'},{drawers:'578.5001M'});
  assert.equal(plan.count,1,JSON.stringify(plan.cabinets));
  const row=plan.cabinets[0].rows[0];assert.equal(row.kind,'sink');
  assert.match(row.note,/выреза/);assert.match(row.note,/35[47]|354.5/);
  const spec=plan.next[0].assistant_carcass.spec;assert.equal(s.sinkDrawer.guide,450);
  assert.equal(spec.sinkDrawer.guide,500);assert.equal(spec.sinkDrawer.model,id);
  assert.equal(sinkPlan(spec).cut.cutout_depth,sinkPlan(s).cut.cutout_depth+50);
 }
 assert.throws(()=>project('tbc16',{pipesWidth:180,offset:8},0,600),/Сифон/);
 for(const id of ['strip','c','tbct']){
  const {a,s}=project(id,{finish:'grey',guide:450,pipesWidth:150},0,600);
  const drawers=id==='tbct'?'578.5001M':'750.5001S';
  const run=blumSystem=>planHardware(a,{drawers:'Blum'},{drawers,blumSystem});
  assert.equal(run('sink:'+id+'-white-500').count,0);
  assert.equal(run('sink:'+id+'-grey-450').count,0);
  for(const plan of [run(),run('sink:'+id+'-grey-500')]){
   assert.equal(plan.count,1,JSON.stringify(plan.cabinets));
   const changed=plan.next[0].assistant_carcass.spec;
   assert.equal(changed.sinkDrawer.guide,500);assert.equal(s.sinkDrawer.guide,450);
   assert.equal(sinkPlan(changed).boards[0].h,sinkPlan(s).boards[0].h+50);
  }
 }
 assert.throws(()=>project('tbct',{finish:'grey',guide:550,pipesWidth:150},0,600),/Нет сборки/);
 assert.throws(()=>project('tbc16',{pipesDepth:351,pipesWidth:150},0,600),/Трубы/);
});
