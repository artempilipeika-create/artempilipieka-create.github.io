import test from 'node:test';
import assert from 'node:assert/strict';
import {stretchKitLabel} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {worldPoint,localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {cabinetPlacementItems} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {liftFamily,liftSummary} from '../../backend/v2/cabinet_assets/planner/aventos-module.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';

function project(span=1800){
 const state={room:{width:span,height:2700,depth:span,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function place(a,x,model='base-swing',overrides={},rotation=0,z=0){
 const f=Object.assign(standardFields(a,model),overrides);
 return saveKitchen(a,{fields:f,rowPosition:{...worldPoint({x,z},rotation),elevation_mm:f.elevation,rotation}});
}
function run(a,settings){
 const before=structuredClone(a.state);
 const plan=planKitchenStretch(a,a.selected,settings);
 const result=buildKitchenStretch(a,plan);
 assert.deepEqual(a.state,before);
 assert.equal(new Set(result.map(i=>i.item_id)).size,result.length);
 a.state.items=result;
 return plan;
}
import {buildKitchenAxis} from '../../backend/v2/cabinet_assets/planner/kitchen-axis-controls.mjs';

import {angleLimit,clearanceSession,leafKey} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
const cabinet=(family,height,props={})=>{
 const q={choice:'auto',gramsM2:12600,handleG:0,...props};
 return {width:800,swing:'left',depth:330,height,elevation:1500,shelves:0,autoShelves:false,
  facadeGaps:{side:1.5,top:2,bottom:2,between:family==='HF'?4:3},
  ...(family==='HF'?{hf:q}:family==='HK'?{hk:q}:{single:{family,...q}})};
};
const spec=a=>a.selected.assistant_carcass.spec;
for(const [family,height] of Object.entries({'HK-XS':300,'HK-S':320,HKi:400,HS:600,HL:400,HF:720,HK:400})){
 test('AVENTOS '+family+' · stretch from either edge, keep identity, resize depth and height, open and close',()=>{
  for(const rotation of [0,90,180,270]){
   const a=project(5000);
   place(a,0,'wall-loft',cabinet(family,height),rotation);
   const id=a.selected.assistant_carcass.group_id, prev=kitchenStretchInfo(a,a.selected);
   assert.equal(prev.fixed,false);
   assert.equal(liftFamily(spec(a)).family,family);
   const text=stretchKitLabel(a.selected,920);
   run(a,{width:920,dir:'right'});
   assert.equal(text,liftSummary(spec(a)).label);
   assert.equal(kitchenStretchInfo(a,a.selected).start,prev.start);
   run(a,{width:875,dir:'left'});
   for(const [key,value]of Object.entries({height:height+20,depth:360})){
    a.state.items=buildKitchenAxis(a,a.selected,key,value);
    assert.equal(spec(a)[key],value);
   }
   assert.equal(a.selected.assistant_carcass.group_id,id);
   assert.equal(spec(a).width,875);
   assert.equal(liftFamily(spec(a)).family,family);
   assert.equal(a.items.length,family==='HF'?7:6);
   const motion=new WardrobeMotion();
   motion.show(id);motion.step(0,true);
   const session=clearanceSession(a.items,null,a.room,motion);
   const faces=a.items.filter(p=>/^door-/.test(leafKey(p)));
   assert.equal(faces.length,family==='HF'?2:1);
   for(const face of faces){
    const limit=angleLimit(face),open=session.swing(face,0,limit),closed=session.swing(face,open.degrees,0);
    assert.equal(open.degrees,limit);
    assert.equal(closed.degrees,0);
    assert.ok(!open.contact&&!closed.contact);
   }
  }
 });
}
test('HK-XS · switching to two lifts changes the hinges, rejecting an unsupported pin leaves the original intact',()=>{
 const a=project(5000);
 place(a,0,'wall-loft',cabinet('HK-XS',420));
 assert.match(liftSummary(spec(a)).label,/слева.*2/);
 run(a,{width:950,dir:'both'});
 assert.match(liftSummary(spec(a)).label,/пара.*3/);
 run(a,{width:700,dir:'both'});
 assert.match(liftSummary(spec(a)).label,/слева.*2/);
 const saved=project(5000);
 place(saved,0,'wall-loft',cabinet('HK-XS',300,{choice:'20K1301',side:'right'}));
 const old=structuredClone(saved.items);
 assert.throws(()=>run(saved,{width:336,dir:'right'}),/ширина/);
 assert.deepEqual(saved.items,old);
 run(saved,{width:890,dir:'right'});
 assert.match(liftSummary(spec(saved)).label,/20K1301.*справа/);
});
test('AVENTOS · resize a connected row while preserving locked and manual hardware',()=>{
 const a=project(5000);
 place(a,400,'wall-loft',cabinet('HK-XS',300,{choice:'20K1301',side:'right'}));
 const peer=a.selected.assistant_carcass.group_id;
 place(a,-400,'wall-loft',cabinet('HK-S',320));
 const info=kitchenStretchInfo(a,a.selected);
 assert.equal(info.keep,true);
 assert.throws(()=>run(a,{width:920,dir:'right',keep:true,locks:new Map([[peer,{width:true}]])}));
 run(a,{width:920,dir:'right',keep:true});
 const parts=cabinetPlacementItems(a.items);
 const other=parts.find(p=>p.item_id===peer).assistant_carcass.spec;
 assert.equal(other.width,680);assert.equal(spec(a).width,920);
 assert.equal(other.kitchenSingle.side,'right');
 assert.equal(other.kitchenSingle.choice,'20K1301');
});
