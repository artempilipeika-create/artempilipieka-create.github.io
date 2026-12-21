import test from 'node:test';
import assert from 'node:assert/strict';
import {articleKey,articleScore} from '../../backend/v2/cabinet_assets/planner/article-picker.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {newDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints,defaultDividerJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {makeRows} from '../../backend/v2/cabinet_assets/planner/case-fasteners.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {collectSettings,useSettings,kitchenSettingsFor,mergeKitchenSettings,newSettings,newKitchenSettings} from '../../backend/v2/cabinet_assets/planner/case-settings.mjs';
import {KITCHEN_PLANNING_DEFAULTS} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';

const native=spec=>nativeCarcassJoints(buildCarcass(spec,{idPrefix:'w'}).items.map(it=>({...it,assistant_carcass:{spec,group_id:'w'}})));
test('article search respects R3+, numeric, spaced and abbreviated codes',()=>{
 assert.equal(articleKey(' RT-600 A26 '),'rt600a26');
 assert.equal(articleScore('71b.3550','71B3550','Blum'),4);
 assert.equal(articleScore('R3','R3+','Ролик'),3);
 assert.equal(articleScore('172','11723','AKS'),2);
 assert.equal(articleScore('черный','RT 200 A26','Чёрный'),1);
 assert.equal(articleScore('','111120',''),0);
});

test('construction settings exclude order data and do not override fasteners, hardware or dimensions',()=>{
 const f={...newWardrobe(),width:963,topFit:'overlay',bottomFit:'inset',customer:'private',
  handleGroups:{doors:{article:'11723',floorHeight:920,manual:['door-left']}}};
 const cabinet=collectSettings(f,'case'),hardware=collectSettings(f,'hardware');
 assert.deepEqual(hardware.handleGroups,{doors:{article:'11723',floorHeight:920}});
 assert.ok(!('customer' in cabinet)&&!('width' in cabinet)&&!('joints' in cabinet));
 const source=newWardrobe(),target=useSettings(source,'case',cabinet);
 assert.equal(target.width,source.width);assert.equal(target.topFit,'overlay');assert.equal(source.topFit,undefined);
 assert.deepEqual(source.joints,target.joints);
 assert.ok(!target.handleGroups);
 const previous=globalThis.MF_CASE_DEFAULTS;
 try{
  globalThis.MF_CASE_DEFAULTS=[{product:'wardrobe',part:'case',settings:cabinet}];
  assert.equal(newSettings({},source).topFit,'overlay');
  assert.equal(newSettings({isCoupe:true},source).topFit,undefined);
 }finally{globalThis.MF_CASE_DEFAULTS=previous;}
});

test('new partitions use confirmats, legacy fallback and concealed dresser tops stay intact',()=>{
 const spec=wardrobeSpec({...newWardrobe(),width:1200,sections:2,sectionShelves:[0,0]});
 assert.deepEqual(spec.dividerJoints,[{top:'confirmat',bottom:'confirmat'}]);
 assert.deepEqual(defaultDividerJoints({}),{top:'cam_dowel',bottom:'cam_dowel'});
 for(const key of [undefined,'bedside']){
  const dresser=newDresser(key);
  assert.deepEqual(dresser.joints,{top:'cam_dowel',bottom:'confirmat'});
  assert.deepEqual(defaultDividerJoints(dresser),{top:'cam_dowel',bottom:'cam_dowel'});
 }
 const dresser=newDresser();
 const fitted=useSettings(dresser,'hardware',{systems:{external:'legrabox-c'}});
 assert.equal(fitted.dresser.bays[0].drawerSystem,'legrabox-c');
 assert.equal(dresser.dresser.bays[0].drawerSystem,undefined);
 assert.ok(native(spec).every(r=>r.joint_part==='confirmat'));
});

test('each visible outer side gets cams without changing concealed ends, paired axes and manual spacing',()=>{
 for(const side of ['Left','Right'])for(const topFit of ['inset','overlay'])for(const thickness of [16,18,25]){
  const spec=wardrobeSpec({...newWardrobe(),thickness,topFit,bottomFit:topFit,
   joints:{top:'confirmat_dowel',bottom:'confirmat_dowel'},
   assembly:{['visible'+side]:true,count:3,front:50,rear:60}});
  const rows=native(spec);
  assert.equal(rows.length,24);
  for(const key of ['left','right']){
   const set=rows.filter(r=>[r.joined_panel_id,r.host_blank_id].includes('w:'+key)&&[r.joined_panel_id,r.host_blank_id].includes('w:top'));
   const main=set.filter(r=>r.joint_part===(side.toLowerCase()===key?'cam':'confirmat'));
   const pins=set.filter(r=>r.joint_part==='dowel');
   assert.equal(main.length,3);assert.equal(pins.length,3);
   for(const {position:p} of main)assert.ok(pins.some(({position:q})=>q.y===p.y&&q.x===p.x&&Math.abs(q.z-p.z)===32));
  }
 }
 assert.throws(()=>makeRows('confirmat_dowel',300,70,{front:125,rear:125}),/Крепёж/);
});

test('kitchen defaults combine independently by row and special construction is preserved',()=>{
 const p={...KITCHEN_PLANNING_DEFAULTS,builds:{lower:{top:'confirmat_dowel',bottom:'confirmat',bottomFit:'inset'},upper:{topFit:'overlay'}}};
 const joints=kitchenSettingsFor(p,'joints'),body=kitchenSettingsFor(p,'case');
 assert.ok(!('topFit' in joints.builds.upper)&&!('top' in body.builds.lower));
 const previous=globalThis.MF_CASE_DEFAULTS;
 try{
  globalThis.MF_CASE_DEFAULTS=[{product:'kitchen',part:'joints',settings:joints}];
  const next=mergeKitchenSettings(newKitchenSettings(KITCHEN_PLANNING_DEFAULTS),'case',body);
  assert.equal(next.builds.upper.topFit,'overlay');
  const spec=kitchenSpec({...kitchenFields('base-swing'),build:next.builds.lower});
  assert.equal(spec.bottomFit,'inset');
  const rows=native(spec).filter(r=>r.joined_panel_id==='w:rail-front');
  assert.equal(rows.length,4);
  assert.deepEqual(rows.map(r=>r.joint_part).sort(),['confirmat','confirmat','dowel','dowel']);
  assert.equal(Math.abs(rows[0].position.z-rows[1].position.z),32);
  assert.equal(kitchenSpec({...kitchenFields('wall-swing'),build:next.builds.upper}).topFit,'overlay');
  for(const id of ['tall-cargo','tall-fridge','tall-appliance'])
   assert.equal(kitchenSpec({...kitchenFields(id),build:{bottomFit:'inset'}}).bottomFit,'inset');
  const sink=kitchenSpec({...kitchenFields('base-sink'),build:{bottomFit:'inset'}});
  assert.equal(sink.bottomFit,'overlay');
 }finally{globalThis.MF_CASE_DEFAULTS=previous;}
});
