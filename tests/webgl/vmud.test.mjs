import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {standardFields,saveKitchen,resolveUpperCorner,previewKitchenSpace} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {KITCHEN_PLANNING_DEFAULTS} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {cornerReturnPlacement,rotateXZ} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {cabinetPlacementItems,cabinetEnvelope} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {layoutJoints} from '../../backend/v2/cabinet_assets/planner/corner-layout.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {selectedKitchenGaps} from '../../backend/v2/cabinet_assets/planner/dimension-geometry.mjs';

function project(){
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
const pull=(article,edge)=>({article,edge,from:'center',offset:0,inset:0});
function pick(a,id){
 a.select(a.items.find(p=>p.assistant_carcass?.group_id===id).item_id);
 return selectedCarcass(a);
}
const prefs={...KITCHEN_PLANNING_DEFAULTS,lowerHandle:pull('67698','top'),upperHandle:pull('92253','bottom'),lowerHeight:920,apron:600};
function turn(a,swing,depth){
 const f=standardFields(a,'wall-corner');
 Object.assign(f,{width:1000,depth:300,height:820,swing,hinge:'18845',handle:'none',shelves:1,autoShelves:false});
 Object.assign(f.workshop,{cornerFinish:'vmud',blindMode:'auto',returnDepth:depth,returnProjection:18});
 return f;
}
test('ВМУД1 L / P · 303 and 340 mm, matched to workshop fragments',()=>{
 for(const hand of ['left','right'])for(const depth of [303,340]){
  const a=project(),f=turn(a,hand,depth);
  const gid=saveKitchen(a,{fields:f,rowPosition:{x:0,z:-1000,elevation_mm:f.elevation,rotation:0}});
  const parts=pick(a,gid).items;
  const get=key=>parts.find(p=>p.item_id===gid+':'+key);
  assert.equal(get('door-'+hand).width,1000-depth-68-3);
  assert.equal(get('corner-filler').width,120);
  assert.equal(get('corner-insert-bottom').width,depth);
  assert.equal(get('corner-insert-top').width,depth-36);
  assert.equal(get('corner-strip-edge-face').depth,50);
  assert.equal(get('corner-strip-edge-face').x*(hand==='right'?1:-1),500-depth-9);
  assert.equal(get('corner-strip-edge-body').height,800.5);
  assert.equal(get('bottom').width,982);
  assert.equal(get(hand).height,802);
  assert.equal(get('back').width,987);
  assert.equal(get('top').width,954);
  const shelf=get('shelf-0-0');
  assert.equal(shelf.depth,295);
  assert.equal(shelf.width,954);
  const screws=nativeCarcassJoints(parts).filter(k=>k.joined_panel_id===shelf.item_id&&k.joint_part==='confirmat');
  assert.deepEqual(screws.map(k=>shelf.depth/2-Math.abs(k.position.z-shelf.z)),[50,50,50,50]);
  assert.equal(parts.length,14);
  assert.equal(nativeCarcassJoints(parts).filter(k=>k.article==='12867').length,3);
  wardrobeHardware(a.items);
 }
});
test('The chosen side resolves its own perpendicular neighbour and forgets the opposite side',()=>{
 for(const hand of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),f=standardFields(a,'wall-corner');f.swing=hand;
  assert.equal(f.workshop.returnDepth,undefined);
  assert.throws(()=>saveKitchen(a,{fields:f}),/глубину следующего/);
  const position={x:0,z:0,elevation_mm:f.elevation,rotation};
  const probe=cabinetEnvelope({spec:kitchenSpec(f),group_id:'turn',position});
  const m=standardFields(a,'wall-swing');m.depth=337;
  const mate=cornerReturnPlacement(probe,cabinetEnvelope({spec:kitchenSpec(m),group_id:'mate',position}));
  const mid=saveKitchen(a,{fields:m,rowPosition:mate});
  resolveUpperCorner(a,f,null,position);
  assert.equal(f.workshop.returnReference,mid);assert.equal(f.workshop.returnDepth,340);
  const cid=saveKitchen(a,{fields:f,rowPosition:position}),current=pick(a,cid);
  const other=kitchenFields('wall-corner',current.metadata.spec);other.swing=hand==='left'?'right':'left';
  resolveUpperCorner(a,other,current);
  assert.equal(other.workshop.returnDepth,undefined);
  const e=pick(a,mid),edit=kitchenFields('wall-swing',e.metadata.spec);
  saveKitchen(a,{fields:{...edit,depth:300},current:e});
  const c=pick(a,cid);
  assert.equal(c.metadata.spec.workshop.returnDepth,303);
  assert.equal(c.metadata.spec.workshop.blind,371);
  assert.equal(layoutJoints(cabinetPlacementItems(a.items),a.room).filter(j=>j.kind==='corner').length,1);
 }
});
test('Turned addition uses the specified cabinet depth, including the 3 mm back, and supports resizing',()=>{
 for(const swing of ['left','right']){
  const a=project(),f=standardFields(a,'wall-corner');f.swing=swing;
  f.workshop.returnDepth=340;
  const cid=saveKitchen(a,{fields:f});
  const c=pick(a,cid);assert.equal(c.items.length,14);
  const next=standardFields(a,'wall-swing');
  assert.equal(next.depth,337);
  const mid=saveKitchen(a,{fields:next});
  const m=pick(a,mid),root=pick(a,cid);
  assert.equal(root.metadata.spec.workshop.returnReference,mid);
  const strip=root.items.find(i=>i.item_id.endsWith(':corner-strip-edge-face'));
  const door=m.items.find(i=>i.item_id.includes(':door-'));
  assert.equal(strip.x,door.x);
 }
});


test('An existing perpendicular row is detected without a selected corner or a manual reference',()=>{
 for(const hand of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),f=turn(a,hand,340);
  const span=rotation%180?a.room.depth:a.room.width,cross=rotation%180?a.room.width:a.room.depth;
  const position={...rotateXZ((hand==='left'?-1:1)*(span-1000)/2,(-cross+371)/2,rotation),rotation,elevation_mm:f.elevation};
  const probe=cabinetEnvelope({spec:kitchenSpec(f),group_id:'turn',position});
  const m=standardFields(a,'wall-swing');m.depth=337;
  const arm=cornerReturnPlacement(probe,cabinetEnvelope({spec:kitchenSpec(m),group_id:'arm',position}));
  const mid=saveKitchen(a,{fields:m,rowPosition:arm});
  const next=standardFields(a,'wall-corner');next.swing=hand;
  resolveUpperCorner(a,next);
  assert.equal(next.workshop.returnDepth,340);
  assert.equal(next.workshop.returnReference,mid);
  const root=pick(a,saveKitchen(a,{fields:next}));
  assert.equal(root.metadata.position.rotation,rotation);
  const gaps=selectedKitchenGaps(cabinetEnvelope(root.metadata),a.items,a.room);
  assert.equal(gaps[hand],0);
  assert.equal(gaps.lines.length,1);
  assert.equal(gaps.lines[0].value,span-1000);
 }
});
test('Selected space agrees with the editor, including height, an opening and a filler',()=>{
 const a=project(),f=standardFields(a,'wall-swing');
 const id=saveKitchen(a,{fields:f}),c=pick(a,id),s=c.metadata.spec;
 const envelope=buildCarcass(s).envelope;
 a.room.features=[{kind:'window',wall:'a',offset:850,width:880,height:1000,elevation:900,projection:0}];
 for(const expected of [250,4350]){
  a.state.kitchenRowMargins={'A-wall':{right:50}};
  const gaps=selectedKitchenGaps(cabinetEnvelope(c.metadata),a.items,a.room,a.state.kitchenRowMargins);
  assert.equal(gaps.right,expected);
  assert.equal(gaps.right,previewKitchenSpace(a,c,s,envelope).right);
  assert.equal(gaps.lines[0].b.x-gaps.lines[0].a.x,expected);
  a.room.features[0].height=100;
 }
});

test('Actual return front sets the line for frames, drying and solid doors under kitchen settings',()=>{
 for(const id of ['wall-swing','wall-vitrine','wall-dryer']){
  const a=project();a.state.kitchenParameters=structuredClone(prefs);
  const f=standardFields(a,'wall-corner');f.workshop.returnDepth=340;
  const cid=saveKitchen(a,{fields:f});
  pick(a,cid);
  const m=standardFields(a,id);
  const mid=saveKitchen(a,{fields:m});
  const mate=pick(a,mid),root=pick(a,cid);
  assert.equal(root.metadata.spec.workshop.returnDepth,340);
  const strip=root.items.find(i=>i.item_id.endsWith(':corner-strip-edge-face'));
  const door=mate.items.find(i=>i.item_id.includes(':door-'));
  assert.equal(strip.x+strip.width/2,door.x+door.depth/2);
  assert.equal(root.metadata.spec.workshop.returnReference,mid);
  wardrobeHardware(a.items);nativeCarcassJoints(a.items);
 }
});
