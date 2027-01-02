import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {planHardware,applyHardware} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import {angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
const cabinet=(kind=35,rotation=0)=>{
 const hinge={article:'71B'+kind+'50',plate:'175H3100',manual:true};
 const front={swing:'pair',offset:90,hinges:{'door-left':hinge,'door-right':{...hinge}}};
 const spec=wardrobeSpec({width:900,height:960,depth:560,thickness:18,back:false,sections:kind===36?2:1,sectionShelves:kind===36?[0,0]:[0],front});
 const position={x:0,z:0,elevation_mm:0,rotation},built=buildCarcass(spec,{idPrefix:'qa'});
 const items=placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id:'qa',position}}));
 let state={items,room:{width:7200,height:2600,depth:4800}};
 const adapter={state,get room(){return state.room},get items(){return state.items},validate:()=>null,
  snapshot:()=>structuredClone({scene:state}),restore:x=>{adapter.state=state=x.scene},notify(){}};
 return {adapter,history:new History(adapter)};
};
test('CLIP top 110° keeps its overlay, swaps separate H0 plates and never drops a previously chosen plate',()=>{
 for(const kind of [35,36,37])for(const rotation of [0,90,180,270]){
  const app=cabinet(kind,rotation),a=app.adapter,initial=JSON.stringify(a.items);
  const target='71B'+kind+'90';
  for(const [index,change]of [{hinges:target},{plate:'174H7100E'},{plate:'177H3100E'}].entries()){
   const plan=planHardware(a,{hinges:'Blum'},change);
   assert.equal(plan.count,2);applyHardware(app,plan);
   for(const door of a.items.filter(it=>it.item_id.includes(':door-'))){
    const rows=nativeDoorHinges(door,a.items);
    assert.ok(rows.length>=4&&rows.length%2===0);
    assert.equal(angleLimit(door),kind===36?86:110);
    for(const row of rows){
     assert.equal(row.hinge_variant,target);
     assert.equal(row.plate_sku,['175H3100','174H7100E','177H3100E'][index]);
     if(kind===36&&row.wardrobe_blum_part==='hinge')assert.match(row.production_note,/70T3553/);
    }
   }
  }
  for(let i=0;i<3;i++)app.history.undo();
  assert.equal(JSON.stringify(a.items),initial);
 }
});
test('Reject an unknown H0 plate, an incompatible finish or a different arm',()=>{
 const {adapter}=cabinet(),initial=JSON.stringify(adapter.items);
 for(const codes of [{plate:'9999'},{plate:'174H7100E-ONS'},{hinges:'71B3790',plate:'177H3100E'}]){
  assert.equal(planHardware(adapter,{hinges:'Blum'},codes).count,0);
  assert.equal(JSON.stringify(adapter.items),initial);
 }
});
