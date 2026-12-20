import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptOptions,finishes,selection,resolveAxes} from '../../backend/v2/cabinet_assets/planner/modus-options.mjs';
import {frameInfo,framePlan,frameSetting,frameCodes} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {mirrorSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame-ui.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {hingeProduct} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {blanksCSV,validateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';

const group_id='3b4c4804-3abe-420e-b0ff-519483511056';
const glass=['bronze','mirror','satin'];
const split={style:'MZS',divs:[250,600],even:true};
const config=(mount,finish='A21')=>({mount,finish,glass:[...glass]});
function wardrobe(left,right=structuredClone(left)){
 const hinges={'door-left':left,'door-right':right};
 return wardrobeSpec({width:806,height:1003,depth:570,thickness:18,sections:2,sectionShelves:[1,1],back:true,
  front:{swing:'pair',offset:90,autoHinges:true,hinges}});
}
function place(spec,rotation=0){
 const position={x:850,z:970,rotation,elevation_mm:0};
 return placeCarcass(buildCarcass(spec,{idPrefix:group_id}),position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
}
test('Modus · available finishes, matching plates and validated combinations only',()=>{
 for(const code of frameCodes)for(const finish of finishes(code)){
  for(const mount of code==='MZ 07'?['overlay']:['overlay','inset','half']){
   const s=frameSetting(code,null,{mount,finish,glass:['graphite']});
   const fit=hingeProduct({hinges:{'door-left':s}},'door-left');
   assert.equal(fit.kind,mount);
   assert.equal(fit.plate.finish,fit.finish);
   assert.equal(fit.plate.sku,'175H3100');
  }
 }
 assert.equal(selection('MZ 07').article,'71B950A');
 assert.equal(selection('MZ 13').article,'71B3550-ONS');
 assert.equal(selection('MZ 01',split,config('half','A25')).article,'71T960A');
 assert.deepEqual(finishes('MZ 02',split),['A25']);
 assert.throws(()=>frameSetting('MZ 07',null,{mount:'inset',finish:'A25',glass:['clear']}));
 assert.throws(()=>frameSetting('MZ 02',split,config('overlay')));
 assert.throws(()=>frameSetting('MZ 01',split,{...config('overlay'),glass:['mirror']}));
 assert.throws(()=>frameSetting('MZ 01',null,{mount:'outer',finish:'A25',glass:['unknown']}));
 const s=frameSetting('MZ 13',split,config('inset'));
 assert.throws(()=>hingeProduct({hinges:{'door-left':{...s,article:'71B3550'}}},'door-left'));
 assert.deepEqual(adaptOptions('MZ 02',split,config('inset')),config('inset','A25'));
});
test('Modus · equal inserts resize, MZS without a pull includes the entire cover strip',()=>{
 for(const H of [720,1000,1177.5])for(const code of ['MZ 01','MZ 02','MZ 04','MZ 13']){
  const plan=framePlan(code,400,H,false,null,split);
  assert.equal(plan.pull,undefined);
  assert.equal(plan.rails.length,4);
  assert.ok(plan.panes.every(p=>Math.abs(p.height-plan.panes[0].height)<.00101));
  assert.deepEqual(plan.panes.slice(1).map(p=>+(p.y-5).toFixed(3)),resolveAxes(code,H,split).divs);
  assert.equal(+(plan.panes.reduce((s,p)=>s+p.height,0)+20).toFixed(3),H-frameInfo(code).dy);
 }
 assert.throws(()=>framePlan('MZ 01',400,1000,false,null,{...split,row:1}));
 const manual=framePlan('MZ 01',400,1000,false,null,{style:'MZS',divs:[310,725]});
 assert.deepEqual(manual.panes.map(p=>p.height),[290,405,255]);
});
test('Modus · both faces of an 18 mm divider, both hands, true inset plane, opposed pilots',()=>{
 for(const code of ['MZ 01','MZ 04','MZ 13-01','MF 35','MF 60'])for(const mount of ['overlay','inset','half','inner']){
  const setting=frameSetting(code,null,adaptOptions(code,null,{},mount));
  const spec=wardrobe(setting);
  const items=place(spec,mount==='half'?270:0);
  const doors=items.filter(it=>it.blank_front_frame);
  assert.equal(doors.length,2);
  const pairs=doors.map(d=>{
   assert.ok(!validateBlank(d),validateBlank(d));
   const b=blankNativeItem(d,null,items);
   assert.equal(b.modus_frame.options.mount,mount);
   const inner=['half','inner'].includes(mount);
   const rows=nativeDoorHinges(d,items);
   assert.ok(rows.every(h=>h.hinge_variant===setting.article&&h.host_blank_id.includes(':divider-')===inner));
   if(['inset','inner'].includes(mount)){
    const outer=items.find(i=>i.item_id.endsWith(':left'));
    assert.equal(d.width,373);
    assert.ok(Math.abs(d.z-d.depth/2+frameInfo(code).hingeStile.depth+2-outer.z-outer.depth/2)<.01);
   }
   return rows.filter(h=>h.wardrobe_blum_part==='plate').map(h=>h.position.y);
  });
  if(['half','inner'].includes(mount))assert.ok(pairs[0].every(y=>pairs[1].every(z=>Math.abs(y-z)>=5)));
 }
});
test('Modus · mixed panes retain order and finish in mirrored kitchens and native projects',()=>{
 const setup=frameSetting('MZ 13',split,config('overlay'));
 const fields={...kitchenFields('wall-vitrine'),width:806,height:1003,vitrineLeftWidth:372.5,
  hingeSettings:{'door-left':setup,'door-right':frameSetting('MZ 04')}};
 const first=kitchenSpec(fields);
 const copy=mirrorSetting(first.front,...buildCarcass(first).doors);
 assert.notEqual(copy.modusOptions.glass,setup.modusOptions.glass);
 fields.hingeSettings['door-right']=copy;
 const spec=kitchenSpec(fields),items=place(spec);
 for(const d of items.filter(it=>it.blank_front_frame)){
  const r=blankNativeItem(d,null,items).modus_frame;
  assert.deepEqual(r.options,config('overlay'));
  assert.deepEqual(r.handle.divs,resolveAxes('MZ 13',d.height,split).divs);
  assert.match(blanksCSV([d]),/Зеркало серебро/);
  assert.match(blanksCSV([d]),/A21/);
 }
});


test('Changing only pane order refreshes the 3D preview, no geometry change required',()=>{
 const spec=wardrobe(frameSetting('MZ 13',split,config('overlay')));
 const items=place(spec);
 const d=items.find(it=>it.blank_front_frame);
 const factory={adapter:{items},visibleDoorHinges:()=>[],visiblePushes:()=>[],spacerCuts:()=>[]};
 const stamp=()=>MeshFactory.prototype.signature.call(factory,d);
 const initial=stamp();
 spec.front.hinges['door-left'].modusOptions.glass.reverse();
 assert.notEqual(stamp(),initial);
});

test('Two middle leaves in a four-door row share a post and require compatible hinges',()=>{
 const spec=wardrobe(frameSetting('MZ 04'));
 spec.width=1606;
 spec.front.swing='four';
 spec.front.hinges=Object.fromEntries(['0-left','0-right','1-left','1-right'].map((key,i)=>
  ['door-section-'+key,frameSetting('MZ 04',null,adaptOptions('MZ 04',null,{},i===0||i===3?'overlay':'half'))]));
 const items=place(spec),doors=items.filter(d=>d.blank_front_frame);
 assert.equal(doors.length,4);
 assert.equal(doors.filter(d=>nativeDoorHinges(d,items)[0].host_blank_id.endsWith(':divider-0')).length,2);
 spec.front.hinges['door-section-0-right']=frameSetting('MZ 04');
 assert.throws(()=>place(spec),/стойке/);
});
