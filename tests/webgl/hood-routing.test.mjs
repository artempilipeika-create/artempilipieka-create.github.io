import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './hood-sample.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {hoodDimensions} from '../../backend/v2/cabinet_assets/planner/hood-case.mjs';
import {enableHood} from '../../backend/v2/cabinet_assets/planner/hood-ui.mjs';
import {hoodRow,routeIssue} from '../../backend/v2/cabinet_assets/planner/hood-route.mjs';
import {routeDraft,proposals,previewHood,commitHood} from '../../backend/v2/cabinet_assets/planner/hood-project.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {assistantStamp} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {visibleKitchenModels,kitchenFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {standardFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {hangerPlan} from '../../backend/v2/cabinet_assets/planner/cabinet-hangers.mjs';
import {newVentilation} from '../../backend/v2/cabinet_assets/planner/shaft-editor.mjs';
const suffix=p=>p.item_id.split(':').at(-1);
const hole=p=>p.blank_vent;
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {nativeShelfSupports} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {ductJoints} from '../../backend/v2/cabinet_assets/planner/duct-joints.mjs';
test('duct screw tips stay clear even when their entry points miss the hole',()=>{
 const meta={group_id:'qa',spec:{kitchenHood:{}}};
 const board=(key,axis,x,width)=>({item_id:'qa:'+key,assistant_carcass:meta,blank_axis:axis,blank_thickness_mm:18,
   x,z:0,elevation_mm:0,width,height:axis==='side'?600:18,depth:330,rotation:0});
 const shelf={...board('shelf-vent-fixed-0','horizontal',0,564),blank_shelf:'board/confirmat',blank_vent:{u:90,v:90,diameter:160}};
 const screws=ductJoints([shelf,board('left','side',-291,18),board('right','side',291,18)]);
 assert.equal(screws.length,4);
 for(const j of screws.filter(j=>j.position.x<0))
   assert.ok(Math.hypot(j.position.z+165-90,90-32)>=88);
});
test('legacy duct end drilling and fasteners match on every wall, clear bores and opposing axes',()=>{
 for(const rot of [0,90,180,270])for(const [y,target,cover] of [[2250,'slot','box'],[2600,'slot','box'],[2250,'slot','horizon'],[2200,'','box']]){
  const {a,owner}=setup({rot,y,legacy:true});
  const project=routeDraft(a,owner,{target,cover});
  const group=project.items.filter(p=>p.assistant_carcass?.group_id===owner);
  const screws=nativeCarcassJoints(group);
  assert.ok(screws.length>=20);
  assert.equal(nativeShelfSupports(group).length,0);
  assert.ok(group.filter(p=>suffix(p).startsWith('shelf-')).every(p=>p.blank_shelf==='board/confirmat'&&p.blank_binding.gap_left_mm===0&&p.blank_binding.gap_right_mm===0));
  for(const panel of group.filter(p=>/^(?:hood-|vent-|shelf-)/.test(suffix(p))))
   assert.ok(screws.some(j=>j.joined_panel_id===panel.item_id),panel.name);
  for(const [i,screw] of screws.entries()){
   assert.equal(screw.joint_part,'confirmat');
   const point=localPoint(screw.position,rot);
   const host=group.find(b=>b.item_id===screw.host_blank_id);
   if(host.blank_vent){
    const c=localPoint(host,rot),{u,v,diameter}=host.blank_vent;
    const second=host.blank_axis==='side'?screw.position.y-host.elevation_mm:point.x-c.x+host.width/2;
    assert.ok(Math.hypot(point.z-c.z+host.depth/2-u,second-v)>=diameter/2+8);
   }
   for(const other of screws.slice(i+1)){
    if(other.host_blank_id!==screw.host_blank_id)continue;
    const q=localPoint(other.position,rot);
    assert.ok(Math.hypot(point.z-q.z,host.blank_axis==='side'?screw.position.y-other.position.y:point.x-q.x)>=12);
   }
  }
  if(!rot){
   const factory=new MeshFactory({room:a.room,items:group,material:()=>null});
   const visible=group.flatMap(p=>factory.build(p).children.filter(m=>m.userData.joint==='confirmat'));
   assert.equal(visible.length,screws.length);
   factory.dispose();
  }
 }
});
test('the dedicated hood card and previously saved adjustable hoods share the same fields',()=>{
 const cards=visibleKitchenModels().filter(m=>m.id==='wall-hood');
 assert.equal(cards.length,1);
 assert.match(cards[0].name,/вытяжку · ВМД2/);
 const {a,owner}=setup({edge:'right'});
 const spec=hoodRow(a.items,owner).source.spec;
 const fields=kitchenFields(spec.kitchenModel,spec);
 assert.equal(fields.id,'wall-swing');
 assert.deepEqual(fields.kitchenHood,spec.kitchenHood);
 fields.kitchenHood.diameter=140;
 assert.equal(spec.kitchenHood.diameter,160);
});
test('existing upper swing card creates a detached upward Ø160 hood by default',()=>{
 const {a}=setup();a.state.items=[];a.room.features=[];
 const f=standardFields(a,'wall-swing');enableHood(f);
 const {draft,id}=previewHood(a,{fields:f},true);
 const [p]=proposals(draft,id,{});
 assert.equal(p.model.selected,undefined);
 assert.equal(p.cuts,2);
 assert.ok(p.panels.filter(hole).every(b=>hole(b).diameter===160));
 assert.equal(a.items.length,0);
 const old=assistantStamp(a);commitHood(a,p,old);
 assert.throws(()=>commitHood(a,p,old),/изменился/);
 assert.equal(routeIssue(a.items,a.room),'');
 assert.equal(newVentilation(a.room,'wall').width,160);
});
test('800 mm body centred over 600 with two spare bays and symmetrical raised hinges at either edge',()=>{
 for(const [edge,gaps] of [['left',[0,182]],['right',[182,0]],['center',[82,82]]]){
  const {a,owner}=setup({edge});
  const s=hoodRow(a.items,owner).source.spec;
  assert.deepEqual(hoodDimensions(s).gaps,gaps);
  const ys=buildCarcass(s).hingeLocations.map(p=>p.y);
  assert.deepEqual(ys.slice(0,2),ys.slice(2));
  if(edge!=='center'){
   assert.ok(ys[0]>s.elevation+s.kitchenHood.rise);
   const mixed=buildCarcass({...s,kitchenHood:{...s.kitchenHood,symmetric:false}}).hingeLocations;
   assert.notEqual(mixed[0].y,mixed[2].y);
  }
  const p=routeDraft(a,owner,{});
  const parts=p.panels.filter(b=>/^(hood-|vent-|shelf-(hood|vent)-)/.test(suffix(b)));
  assert.ok(parts.some(b=>suffix(b)==='hood-face'));
  assert.ok(parts.every(b=>b.blank_edge_code==='1111'));
  assert.equal(parts.filter(b=>suffix(b).startsWith('shelf-vent-left-')||suffix(b).startsWith('shelf-vent-right-')).length,2);
 }
});
test('wall outlet through the loft in all four orientations, drill both adjacent sides, allow rerouting',()=>{
 for(const rot of [0,90,180,270]){
  const {a,owner}=setup({rot});
  const p=routeDraft(a,owner,{target:'slot'});
  assert.deepEqual(p.model.route.map(e=>e.run.exit),['top',rot<180?'right':'left','back']);
  assert.equal(routeIssue(p.items,a.room),'');
  const sides=p.panels.filter(hole).filter(b=>b.blank_axis==='side');
  const bores=sides.filter(b=>!suffix(b).includes('turn-'));
  const turn=sides.find(b=>suffix(b).includes('turn-'));
  assert.ok(turn);
  assert.equal(turn.elevation_mm+hole(turn).v,bores[0].elevation_mm+hole(bores[0]).v);
  assert.equal(hole(turn).diameter,160);
  assert.equal(bores.length,2);
  assert.deepEqual(hole(bores[0]),hole(bores[1]));
  for(const b of p.panels.filter(hole)){
   const native=blankNativeItem(b,{name:'ЛДСП',thickness:b.blank_thickness_mm},p.items);
   assert.deepEqual(native.blank.vent,b.blank_vent);
  }
  a.state.items=p.items;a.room.features=[];
  assert.match(routeIssue(a.items,a.room),/удалена/);
  const up=routeDraft(a,owner,{});
  assert.equal(routeIssue(up.items,a.room),'');
  assert.equal(up.items.filter(hole).length,4);
 }
});
test('turn in the wall unit, cut only fixed shelves crossed by the riser, choose covers independently',()=>{
 const {a,owner}=setup({y:2250});
 const [p]=proposals(a,owner,{target:'slot',overrides:{'В3':'horizon'}});
 assert.deepEqual(p.model.route.map(e=>e.run.cover),['box','horizon']);
 assert.ok(p.panels.some(b=>suffix(b)==='shelf-vent-fixed-0'&&hole(b)));
 const top=p.panels.find(b=>suffix(b)==='top'&&b.elevation_mm===2250-80-8-18);
 assert.ok(top);
 const id=top.assistant_carcass.group_id;
 const side=p.panels.find(b=>b.item_id===id+':left'),back=p.panels.find(b=>b.item_id===id+':back');
 assert.equal(hangerPlan(side).top,side.height+side.elevation_mm-top.elevation_mm);
 assert.ok(hangerPlan(back).windows.every(w=>w.y+w.h<back.height));
 assert.ok(!back.blank_vent);
 assert.equal(p.cuts,6);
 assert.ok(p.panels.some(b=>suffix(b)==='vent-turn-r'&&hole(b)));
 assert.equal(routeIssue(p.items,a.room),'');
});
test('ceiling, shaft and wrong elevations are checked before changing the room',()=>{
 const {a,owner}=setup({kind:'shaft'}),old=assistantStamp(a);
 const choices=proposals(a,owner,{target:'slot'});
 assert.ok(choices.length>1);
 assert.ok(choices.every(p=>p.model.end===1000&&p.model.shaft));
 assert.throws(()=>proposals(a,owner,{target:'slot',height:2400}),/стык|перекрытие/);
 assert.equal(assistantStamp(a),old);
 const t=setup({y:2950});
 assert.ok(routeDraft(t.a,t.owner,{target:'slot'}).model.outside);
 t.a.room.features[0].width=140;
 assert.throws(()=>routeDraft(t.a,t.owner,{target:'slot'}),/меньше/);
});
