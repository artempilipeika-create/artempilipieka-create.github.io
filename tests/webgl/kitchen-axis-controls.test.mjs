import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {buildKitchenAxis} from '../../backend/v2/cabinet_assets/planner/kitchen-axis-controls.mjs';
import {saveKitchen,standardFields,setCornerDepth,cornerWidthForReturn,cornerReturnFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {kitchenFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {kitchenRuns} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenStretchInfo} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';
import {insertCornerPair,cornerMate} from '../../backend/v2/cabinet_assets/planner/kitchen-corner-pair.mjs';

function scene(){
 const state={room:{width:4200,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function add(a,x,type='base-swing',extras={}){
 const fields={...standardFields(a,type),width:600,...extras};
 return saveKitchen(a,{fields,rowPosition:{x,z:0,elevation_mm:fields.elevation,rotation:0}});
}
const bottom=(a,id)=>a.items.find(p=>p.item_id===id+':bottom');

test('Editing body height keeps the worktop level, stops at a gap and leaves the original untouched',()=>{
 const a=scene(),ids=[add(a,-600),add(a,0),add(a,600),add(a,1600)],it=bottom(a,ids[1]);
 const before=structuredClone(a.items),h=it.assistant_carcass.spec.height;
 const next=buildKitchenAxis(a,it,'height',h+20);
 assert.deepEqual(a.items,before);
 a.state.items=next;
 for(const [index,id] of ids.entries()){
  a.select(id+':bottom');
  assert.equal(selectedCarcass(a).metadata.spec.height,index===3?h:h+20);
  assert.equal(a.selected.width,600);
 }
 assert.throws(()=>buildKitchenAxis(a,a.selected,'height',0));
 assert.equal(a.items,next);
});

test('Depth editing preserves the face line and the worktop depth',()=>{
 const a=scene(),left=add(a,-600),middle=add(a,0);
 const old=bottom(a,middle),depth=old.assistant_carcass.spec.depth;
 const line=kitchenStretchInfo(a,old).front,top=old.countertopDepthMm;
 a.state.items=buildKitchenAxis(a,old,'depth',depth-20);
 for(const id of [left,middle]){
  const panel=bottom(a,id);
  assert.equal(panel.assistant_carcass.spec.depth,depth-20);
  assert.equal(panel.countertopDepthMm,top);
  assert.equal(kitchenStretchInfo(a,panel).front,line);
 }
 assert.throws(()=>buildKitchenAxis(a,bottom(a,middle),'depth',1100));
});

test('Depth arrows on either corner change only their own leg and keep the link after reopening',()=>{
 for(const type of ['wall-corner','base-corner'])for(const swing of ['left','right']){
  const a=scene(),{cornerId,mateId}=insertCornerPair(a,type,{swing});
  assert.ok(mateId);
  const part=id=>a.items.find(p=>p.assistant_carcass?.group_id===id);
  const depths=()=>[cornerId,mateId].map(id=>part(id).assistant_carcass.spec.depth);
  const expected=depths();
  for(const [i,axis] of ['depth','returnDepth','depth'].entries()){
   expected[i%2]+=10;
   const next=buildKitchenAxis(a,part(cornerId),axis,expected[i%2]);
   a.state.items=JSON.parse(JSON.stringify(next));
   assert.deepEqual(depths(),expected);
   assert.equal(cornerMate(a,cornerId),mateId);
   const w=part(cornerId).assistant_carcass.spec.workshop;
   if(type==='wall-corner')assert.equal(w.returnReference,mateId);
  }
 }
});

test('Both hands link a 400 worktop to a 310 body at 50 from the wall and resize the opposite leg separately',()=>{
 for(const swing of ['left','right']){
  const a=scene(),{cornerId:c,mateId:m}=insertCornerPair(a,'base-corner',{swing});
  const read=id=>bottom(a,id).assistant_carcass.spec;
  for(const id of [c,m])assert.equal(read(id).kitchenWorktop.rearGap,50);
  const check=(id,d,t)=>{
   assert.equal(read(id).depth,d);
   assert.equal(read(id).kitchenWorktop.rearGap,50);
   assert.equal(read(id).kitchenWorktop.depth,t);
   assert.equal(bottom(a,id).countertopDepthMm,t);
   const run=kitchenRuns(a.items,a.room).find(r=>r.members.includes(id+':bottom'));
   assert.equal(run.parts.find(p=>p.role==='counter').width,t);
   assert.equal(cornerMate(a,c),m);
  };
  const fields=kitchenFields('base-corner',read(c)),arm=cornerReturnFields(a,c).fields;
  setCornerDepth(fields,'worktopDepth',400);
  assert.equal(fields.depth,310);
  setCornerDepth(fields,'depth',360);
  assert.equal(fields.worktopDepth,450);
  setCornerDepth(arm,'worktopDepth',400);
  fields.width=cornerWidthForReturn(fields,arm);
  a.select(c+':bottom');
  saveKitchen(a,{current:selectedCarcass(a),fields,returnFields:arm});
  assert.equal(read(c).width-read(c).workshop.blind,600);
  check(c,360,450);check(m,310,400);
  a.state.items=JSON.parse(JSON.stringify(buildKitchenAxis(a,bottom(a,c),'depth',310)));
  check(c,310,400);check(m,310,400);
  a.state.items=buildKitchenAxis(a,bottom(a,c),'returnDepth',410);
  check(c,310,400);check(m,410,500);
  const original=structuredClone(a.items);
  assert.throws(()=>buildKitchenAxis(a,bottom(a,c),'returnDepth',1200));
  assert.deepEqual(a.items,original);
 }
});
