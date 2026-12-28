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
