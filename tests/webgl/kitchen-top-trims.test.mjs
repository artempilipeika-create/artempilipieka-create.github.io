import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {corniceOutline,DEFAULT_TOP_TRIM,kitchenTopTrimPlans} from '../../backend/v2/cabinet_assets/planner/kitchen-top-trims.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const room={width:5000,depth:3600,height:2700,setup_complete:true};
const front=DEFAULT_MATERIALS.front_variant_id;
function cabinets(tallDepth){
 return [
  {item_id:'upper',module_type:'wall_cabinet',x:-300,z:-625,rotation:0,width:600,height:786,depth:350,
   elevation_mm:1539,upper_mount_offset_mm:81,base:'wall',base_height:0,body_height:786,worktop_thickness:0},
  {item_id:'tall',module_type:'tall_cabinet',x:300,z:-800+tallDepth/2,rotation:0,width:600,height:2420,depth:tallDepth,
   elevation_mm:0,base:'wall',base_height:0,body_height:2420,worktop_thickness:0}
 ];
}
const settings={upperTop:'trim',upperTrim:DEFAULT_TOP_TRIM,frontMaterialId:front,edging:{mode:'premium',adhesive:'pur'}};

test('sink-door hinges use the two facade edges even when an existing project still stores 90 mm',()=>{
 for(const [id,swing] of [['base-sink','pair'],['base-corner','left'],['base-corner','right']]){
  const fields={...kitchenFields(id),swing,handle:'118124',shelves:0};
  if(fields.workshop)fields.workshop.sink=true;
  const spec=kitchenSpec(fields),model=buildCarcass(spec,{idPrefix:'sink'});
  const saved={...spec,front:{...spec.front,offset:90}};
  assert.equal(model.spec.front.offset,120);
  const leaves=model.items.filter(p=>p.item_id.startsWith('sink:door-'));
  assert.equal(leaves.length,swing==='pair'?2:1);
  for(const panel of leaves){
   const axes=doorHinges({...panel,assistant_carcass:{spec:saved,group_id:'sink'}},model.items);
   assert.deepEqual(axes.map(hinge=>hinge.position.y-panel.elevation_mm),[120,panel.height-120]);
  }
 }
});

test('the 95 mm fascia sits on the cabinet and 20 mm cornice projection meets the deeper tall unit at matching 45° faces',()=>{
 for(const depth of [350,550]){
  const layout=kitchenTopTrimPlans(cabinets(depth),room,settings);
  const fascia=layout.find(p=>p.item.blank_axis==='front').item;
  assert.deepEqual([fascia.elevation_mm,fascia.height,fascia.depth,fascia.z+fascia.depth/2],[2325,95,18,-450]);
  const strips=layout.filter(p=>p.ends);
  assert.ok(strips.some(p=>p.members.includes('upper'))&&strips.some(p=>p.members.includes('tall')));
  const joints=new Map();
  for(const {item,ends} of strips){
   assert.deepEqual([item.elevation_mm,item.height,item.depth],[2420,18,80]);
   if(item.rotation===0&&item.z===-470)assert.equal(item.z+item.depth/2,-430);
   for(const {line:[x,y,a,b],edge} of corniceOutline(item.depth,item.width,ends)){
    if(edge!==2&&edge!==3||!ends[edge===2?'left':'right'])continue;
    assert.deepEqual([Math.abs(x-a),Math.abs(y-b)],[80,80]);
    const points=[[x,y],[a,b]].map(([u,v])=>{
     const p=worldPoint({x:v-item.width/2,z:u-item.depth/2},item.rotation);
     return [p.x+item.x,p.z+item.z].join('/');
    }).sort().join(':');
    joints.set(points,(joints.get(points)??0)+1);
   }
  }
  assert.ok(joints.size>=1&&[...joints.values()].every(count=>count===2));
 }
 assert.deepEqual(kitchenTopTrimPlans(cabinets(350),room,{...settings,upperTop:'open'}),[]);
});

test('the BAZIS payload carries the same plan cut and requires the capable importer',async()=>{
 const filename=new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url);
 const script=readFileSync(filename,'utf8');
 const cut=vm.runInNewContext(script.slice(script.indexOf('function corniceOutline'),script.indexOf('function cornerStepOutline'))+';corniceOutline;');
 const payload=JSON.parse(await nativeDocument({scene:{items:cabinets(550),room,kitchenParameters:settings},
  name:'QA кухня',exportedAt:'2026-12-09T12:00:00Z',materials:{[front]:{name:'Дуб Каньон',thickness:18,article:'365 SWN'}}}));
 assert.equal(payload.minimum_importer,'9.9.63');
 const rows=payload.items.filter(row=>row.blank?.cornice_mitre);
 assert.ok(rows.length>=3);
 for(const {blank,edging,material_assignments} of rows){
  assert.deepEqual(edging,{mode:'premium',adhesive:'pur'});
  assert.equal(material_assignments.body.article,'365 SWN');
  assert.equal(JSON.stringify(cut(blank.width,blank.length,blank.cornice_mitre)),JSON.stringify(corniceOutline(blank.width,blank.length,blank.cornice_mitre)));
 }
});
