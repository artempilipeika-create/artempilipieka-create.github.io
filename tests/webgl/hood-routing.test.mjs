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
  const bores=p.panels.filter(hole).filter(b=>b.blank_axis==='side');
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
 assert.equal(p.cuts,5);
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
