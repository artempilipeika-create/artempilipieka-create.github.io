import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {normalizeKitchenPlanning,projectKitchenFields,KITCHEN_PLANNING_DEFAULTS as prefs} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeShelfSupports} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen,applyKitchenParameters} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {applySizes,tierOf} from '../../backend/v2/cabinet_assets/planner/workshop-rules.mjs';
function project(standards={},extra={}){const state={items:[],room:{width:5200,height:2700,depth:3400,setup_complete:true},kitchenParameters:applySizes({...prefs,standards,...extra})};
let selection;return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,template:()=>null,material:()=>null,selected:()=>state.items.find(i=>i.item_id===selection),select:id=>{selection=id;},refresh(){}})}
const uuid='00000000-0000-4000-8000-000000000001';
import {moduleFields,moduleSnapshot} from '../../backend/v2/cabinet_assets/planner/kitchen-library.mjs';
import {kitchenLayouts} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
const shelf={fixing:'95388',gap:2,setback:9,count:6,front:32,rear:45};

test('distribution respects personal width pitch, appliance slots and both end trims',()=>{
 for(const step of [10,25,50,100,37,260,300]){
  const layouts=kitchenLayouts(4717,true,step);
  assert.ok(layouts.length);
  for(const plan of layouts){
   assert.equal(plan.left+plan.right+plan.lower.reduce((n,m)=>n+m.width,0),4717);
   for(const x of plan.lower){
    if(x.id==='base-swing'){assert.ok(x.width>=300&&x.width<=1200);assert.equal(x.width%step,0);}
    if(x.id==='base-dishwasher')assert.ok([450,600].includes(x.width));
    if(x.id==='base-oven')assert.equal(x.width,600);
   }
  }
 }
 assert.throws(()=>kitchenLayouts(3200,false,0),/Шаг/);
});

test('one standard, independent sizes and individual front and back materials',()=>{
 const upper={body:{id:uuid,thickness:18},height:720,depth:330,hinge:'71B3550',
  rear:{layout:'perimeter',thickness:4,width:5,depth:6,offset:10,material:uuid.slice(0,-1)+'2'}};
 const a=project({lower:{height:710},apron:580,upper,loft:{height:360,projection:14}});
 const p=a.state.kitchenParameters;
 assert.equal(p.lowerHeight,848);assert.equal(p.upperLine,2508);
 const f=standardFields(a,'wall-swing');
 assert.equal(f.height,720);assert.equal(f.depth,330);assert.equal(f.hinge,upper.hinge);
 saveKitchen(a,{fields:f});
 const rear=a.items.find(x=>x.item_id.endsWith(':back'));
 assert.equal(rear.blank_thickness_mm,4);assert.equal(rear.body_variant_id,upper.rear.material);
 const s=moduleSnapshot(rear.assistant_carcass.spec);
 const c=moduleFields(s,{lowerHeight:900,apron:600});
 assert.equal(c.elevation,1500);assert.equal(c.materials.body,uuid);
 assert.equal(c.backMount.width,5);assert.equal(c.backMount.depth,6);assert.equal(c.backMount.offset,10);
 c.materials.body=null;assert.equal(s.kitchenMaterials.body,uuid);
});

test('16 mm bodies have real board, edge and shelf geometry in generated elements',async()=>{
 for(const id of ['base-swing','base-sink','wall-swing','tall-storage','tall-open']){
  const a=project({[tierOf(id)]:{body:{id:uuid,thickness:16},shelf}},{edging:{mode:'standard',adhesive:'eva',groups:{side:{edges:'1011',thickness:.8}}}});
  saveKitchen(a,{fields:standardFields(a,id)});
  const first=a.items[0],spec=first.assistant_carcass.spec;
  assert.equal(first.blank_edge_code,'1011');assert.equal(first.blank_edge_thickness_mm,.8);
  assert.equal(first.blank_thickness_mm,16);assert.equal(first.body_variant_id,uuid);
  if(id!=='base-sink'){
   const board=a.items.find(it=>it.item_id.endsWith(':shelf-0-0'));
   assert.equal(board.depth,spec.depth-shelf.setback);
   assert.equal(board.width,spec.width-32-shelf.gap*2);
   assert.equal(nativeShelfSupports(a.items).length,spec.shelves*shelf.count);
  }
  const materials=Object.fromEntries(a.items.filter(i=>i.body_variant_id).map(i=>[i.body_variant_id,{name:'QA',article:'QA',thickness:i.blank_thickness_mm}]));
  const model=JSON.parse(await nativeDocument({scene:a.state,name:'QA',exportedAt:'2026-12-09T12:00:00Z',materials}));
  assert.ok(model.items.length);
 }
 assert.throws(()=>standardFields(project({lower:{body:{id:uuid,thickness:16}}}),'base-drawer-unit'),/18 мм/);
});

test('saved module carries drawer height, rails and bottom to an independent project',()=>{
 for(const [family,side] of Object.entries({aq:88,legrabox:90,slimbox:116,ball:90,prime:90,'prime-push':90})){
  const drawer={family,side,length:450,fixing:family==='prime'?'plank':'auto',clearance:10,bottom:uuid};
  const a=project({lower:{drawer}}),fields=standardFields(a,'base-drawer-unit');
  fields.workshop.drawers=2;saveKitchen(a,{fields});
  const first=a.items[0].assistant_carcass;
  const snap=moduleSnapshot(first.spec),other=project({lower:{drawer:{...drawer,family:'ball',side:100,fixing:'auto'}}});
  const copied=moduleFields(snap,other.state.kitchenParameters);
  const local=projectKitchenFields(copied,other.state.kitchenParameters,other.room);
  saveKitchen(other,{fields:local});
  const next=other.items[0].assistant_carcass;
  assert.notEqual(first.group_id,next.group_id);
  assert.deepEqual(next.spec.workRules.drawer,drawer);
  assert.deepEqual(next.spec.drawerBanks[0],first.spec.drawerBanks[0]);
  assert.equal(other.items.find(x=>x.item_id.endsWith(':drawer-0-0-bottom')).body_variant_id,uuid);
  if(family==='prime')assert.equal(next.spec.drawerBanks[0].faceFixing,'plank');
  if(family==='aq')assert.equal(next.spec.drawerBanks[0].faces[0].system,'aq-88');
 }
});

test('a loft alone reserves headroom and does not require the user to set an upper height',()=>{
 const a=project({loft:{height:350}});
 const p=normalizeKitchenPlanning(a.state.kitchenParameters);
 assert.equal(p.upperLevelMode,'ceiling');
 assert.equal(standardFields(a,'wall-swing').height,a.room.height-p.lowerHeight-p.apron-350);
});
