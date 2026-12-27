import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {readWardrobeRow,appendWardrobe,resizeRowCabinet,previewRowPlinth,prepareWardrobeRow,rowWalls} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {splitPlinths,joinPlinths} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-runs.mjs';
import {toeNotch,notchOutline} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-link.mjs';
import {golaOutline} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {cabinetChange} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {footPlan} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';

function adapter(){
 const state={room:{width:3000,depth:3000,height:2700,setup_complete:true},items:[]};
 return new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(it=>it.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}

const toes=items=>items.filter(p=>p.item_id.endsWith(':plinth'));
const cuts=items=>items.filter(p=>p.blank_plinth_notch);
function two(wall='A'){
 const a=adapter(),row=readWardrobeRow(a,wall);
 const first=row.cabinets[0];
 resizeRowCabinet(first,1000);
 first.fields.feet={article:'86502',front:80,rear:60,left:'side',right:'side'};
 first.fields.overallHeight=2000;
 const second=appendWardrobe(a.room,row);resizeRowCabinet(second,1000);
 row.plinth='shared';
 return {a,row,first,second};
}
for(const wall of Object.keys(rowWalls))test('Shared recessed wardrobe plinth on '+wall+' applies R5 to inner posts only and restores all four edges',()=>{
 const {a,row,first,second}=two(wall);
 const preview=previewRowPlinth(row,a);
 assert.equal(preview.cuts.size,2);
 const plan=prepareWardrobeRow(a,row,first.id);
 applyAssistantPlan(a,plan);
 const [b]=toes(a.items);
 assert.equal(toes(a.items).length,1);
 assert.deepEqual([b.width,b.height,b.blank_edge_code,b.elevation_mm],[1964,97,'1111',0]);
 assert.deepEqual(b.blank_plinth_run,[first.id,second.id]);
 assert.deepEqual(cuts(a.items).map(p=>p.item_id),[first.id+':right',second.id+':left']);
 for(const c of cuts(a.items)){
   assert.equal(c.elevation_mm,0);
   assert.deepEqual(c.blank_plinth_notch,{depth:51,height:100,radius:5});
   assert.deepEqual(blankNativeItem(c,{thickness:18,name:'white'},a.items).blank.plinth_notch,c.blank_plinth_notch);
 }
 assert.ok(a.items.every(p=>!a.validate(p,a.items)));
 const orig=structuredClone(a.items);
 const separate=splitPlinths(a.items);
 assert.equal(cuts(separate).length,0);
 assert.deepEqual(toes(separate).map(p=>p.width),[964,964]);
 assert.deepEqual(joinPlinths(separate),orig);
 const edited=readWardrobeRow(a,wall);assert.equal(edited.plinth,'shared');
 resizeRowCabinet(edited.cabinets[1],800);
 applyAssistantPlan(a,prepareWardrobeRow(a,edited));
 assert.deepEqual(toes(a.items).map(p=>p.width),[1764]);
 const detached=readWardrobeRow(a,wall);detached.plinth='separate';
 applyAssistantPlan(a,prepareWardrobeRow(a,detached));
 assert.deepEqual(toes(a.items).map(p=>p.width),[964,764]);
 assert.equal(cuts(a.items).length,0);
 assert.equal(footPlan(a.items.find(p=>p.item_id===second.id+':bottom').assistant_carcass.spec).length,4);
});
