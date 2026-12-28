import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {copyBoxOptions} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {changeDrawerGuide} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

const board16='2f4d43a8-0090-4577-b69b-026823e319a5',side=DEFAULT_MATERIALS.front_variant_id;
const cabinet=()=>({...newWardrobe(),width:700,height:2000,depth:600,sections:1,sectionShelves:[1],clearLayout:true,
 shelfLevels:[[{mode:'floor',mm:780}]],
 drawerBanks:[{kind:'internal',layout:'equal',gap:30,railLength:450,faces:[
  {height:null,rearStock:16,panels:{rear:{material:board16,thickness:16,edges:'1111'},sides:{material:side,thickness:18},
    'side-right':{thickness:18,material:DEFAULT_MATERIALS.body_variant_id,edges:'1111'},'side-left':{thickness:18,edges:'0101'}},
    floorGroove:{width:4,offset:8,depth:6,clearance:1}},
  {height:null},{height:null}]}]});
test('Custom rear and separate sides keep the outside box, rail lengths and the opposite stock through re-edit',()=>{
 for(const rotation of [0,90,180,270]){
  const f=cabinet(),state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
   select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
  const save=()=>state.items=prepareAssistantPlan(a,{action:state.items.length?'update':'create',spec:wardrobeSpec(f)},
   {bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:side,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
  save();
  const part=k=>state.items.find(it=>it.item_id.endsWith(':drawer-0-0-'+k));
  assert.equal(part('side-left').body_variant_id,side);
  assert.equal(part('side-right').body_variant_id,DEFAULT_MATERIALS.body_variant_id);
  assert.equal(part('side-right').blank_edge_code,'1111');
  assert.equal(part('rear').blank_thickness_mm,16);
  assert.equal(part('rear').body_variant_id,board16);
  assert.equal(part('bottom').depth,426);
  assert.equal(part('bottom').width,700-36-27-26);
  assert.equal(part('side-left').blank_machining[0].start,10);
  assert.equal(part('side-left').blank_machining[0].end,12);
  assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,6);
  if(rotation===0&&process.env.MF_BOX_STOCK_SCENE)writeFileSync(process.env.MF_BOX_STOCK_SCENE,JSON.stringify({schema_version:2,room:a.room,items:a.items}));
  a.select(part('rear').item_id);
  const row=f.drawerBanks[0].faces[0];
  delete row.rearStock;delete row.panels.rear;delete row.panels['side-right'];
  save();
  assert.equal(part('side-right').body_variant_id,side);
  assert.equal(part('rear').blank_thickness_mm,18);
  assert.equal(part('rear').body_variant_id,DEFAULT_MATERIALS.body_variant_id);
  assert.equal(part('bottom').depth,424);
 }
});
test('Copying boards keeps the stock, legacy pairs and cut allowance. Reject conflicts before applying',()=>{
 const f=cabinet(),original=structuredClone(f);
 const next=copyBoxOptions(f,0,0,[1],['panels','floorGroove']);
 assert.equal(next.drawerBanks[0].faces[1].rearStock,16);
 assert.deepEqual(next.drawerBanks[0].faces[1].panels,f.drawerBanks[0].faces[0].panels);
 assert.deepEqual(f,original);
 const row=f.drawerBanks[0].faces[0];
 row.floorGroove.depth=16;assert.throws(()=>wardrobeSpec(f),/паза/);
 delete row.floorGroove;
 assert.throws(()=>changeDrawerGuide(f,0,0,{railFamily:'concealed',opening:'soft',faceFixing:'plank'}),/16 мм/);
 delete row.panels.rear;assert.throws(()=>wardrobeSpec(f),/16 мм/);
});

test('Different wall gauges use the correct bearing faces, native 16 mm screws and inset HDF',()=>{
 for(const rotation of [0,90,180,270]){
  const f=cabinet(),state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],select(){},refresh(){},material:()=>null});
  const save=()=>state.items=prepareAssistantPlan(a,{action:state.items.length?'update':'create',spec:wardrobeSpec(f)},
   {bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:side,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
  const part=k=>state.items.find(it=>it.item_id.endsWith(':drawer-0-0-'+k)),at=p=>localPoint(p,rotation);
  const row=f.drawerBanks[0].faces[0],stock={thickness:16,material:board16};
  save();
  const baseline=wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').map(h=>h.position);
  row.wood16=true;row.floorStock=4;row.panels.front={...stock};row.panels.bottom={thickness:4,material:'4dbd5004-3706-4003-849e-614519fac070'};
  row.panels['side-left']={...stock,edges:'0101'};
  save();
  const left=part('side-left'),right=part('side-right'),front=part('front'),bottom=part('bottom'),rear=part('rear');
  assert.deepEqual([left.width,right.width,front.depth,rear.depth,bottom.height],[16,18,16,16,4]);
  assert.equal(at(left).x+8,at(front).x-front.width/2);
  assert.equal(at(right).x-9,at(front).x+front.width/2);
  assert.equal(at(front).x,at(rear).x);assert.equal(at(bottom).x,at(front).x);
  assert.equal(at(bottom).z,at(left).z);
  assert.equal(at(front).z+8,at(left).z+225);
  assert.equal(left.blank_machining[0].end,10);
  assert.equal(bottom.width,613);assert.equal(bottom.depth,428);
  assert.equal(bottom.blank_edge_code,'0000');assert.equal(bottom.body_variant_id,row.panels.bottom.material);
  const hw=wardrobeHardware(state.items),thin=hw.filter(h=>h.host_blank_id===left.item_id&&h.joint_part==='confirmat');
  assert.deepEqual(hw.filter(h=>h.aks_kind==='rail').map(h=>h.position),baseline);
  assert.equal(thin.length,4);
  for(const h of thin){
   assert.equal(h.source_file,'MF_confirmat_7x50_side_16.fr3d');
   assert.equal(at(h.position).x,at(front).x-front.width/2);
   assert.ok(h.joint_back_face);assert.equal(h.joint_roll_deg,0);
  }
  const screws=hw.filter(h=>h.host_blank_id===front.item_id&&h.aks_kind==='face');
  assert.equal(screws.length,3);assert.ok(screws.every(h=>at(h.position).z===at(front).z-8));
  if(rotation===90&&process.env.MF_BOX_THIN_SCENE)writeFileSync(process.env.MF_BOX_THIN_SCENE,JSON.stringify({schema_version:2,room:a.room,items:a.items}));
  const copied=copyBoxOptions(f,0,0,[1],['panels','floorGroove']);
  assert.ok(copied.drawerBanks[0].faces[1].wood16);assert.equal(copied.drawerBanks[0].faces[1].floorStock,4);
  row.panels.sides={...stock};delete row.panels['side-left'];delete row.panels['side-right'];
  save();assert.equal(part('bottom').width,615);assert.equal(part('side-right').width,16);
  assert.equal(wardrobeHardware(state.items).filter(h=>h.host_blank_id===part('side-right').item_id&&h.joint_roll_deg===180).length,4);
  row.floorGroove.width=3;assert.throws(()=>wardrobeSpec(f),/ХДФ 4/);
  row.floorGroove.width=4;row.floorGroove.depth=16;assert.throws(()=>wardrobeSpec(f),/паза/);
 }
});
