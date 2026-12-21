import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPullGroup,applyPullOverride,pairFor,pullSetting} from '../../backend/v2/cabinet_assets/planner/handle-groups.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {baseWardrobeDoors,handlePlacement} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {KITCHEN_PLANNING_DEFAULTS,normalizeKitchenPlanning,projectKitchenFields} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {modusPulls} from '../../backend/v2/cabinet_assets/planner/pull-catalogue.mjs';
import {nativeGrip,groovedBoxes} from '../../backend/v2/cabinet_assets/planner/wardrobe-edge-pulls.mjs';
import {doorHinges,doorPush} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';

const fields=()=>({width:980,height:2200,depth:580,thickness:18,back:true,sections:1,sectionShelves:[1],clearLayout:true,
 elevation:120,front:{swing:'pair',offset:90}});
function panels(spec,rotation=0){
 const position={x:1000,z:1000,rotation,elevation_mm:spec.elevation};
 return placeCarcass(buildCarcass(spec,{idPrefix:'cab'}),position).map(i=>({...i,assistant_carcass:{spec,group_id:'cab',position}}));
}
const handles=items=>nativeDoorHardware(items).filter(h=>h.wardrobe_handle);
const setting=(article,edge='free')=>({article,edge,from:'center',offset:0,inset:50});
const rt='RT 600 A26',rp='RP 01 × 200 A25',tw='TW 06 A26';

test('floor mode uses the finished floor for AKS and Modus, independent of elevation, rotation and feet',()=>{
 for(const article of ['11723',rp,rt]){
  const f=fields(),rows=baseWardrobeDoors(wardrobeSpec(f));
  applyPullGroup(f,rows,'doors',{article,floorHeight:1050});
  f.feet={article:'86502',front:50,rear:50};
  for(const a of [0,90,180,270]){
   f.elevation=a;
   const hardware=handles(panels(wardrobeSpec(f),a));
   assert.deepEqual(hardware.map(h=>h.position.y),[1050,1050]);
   assert.deepEqual(hardware.map(h=>h.edge),['right','left']);
   assert.ok(hardware.every(h=>Boolean(h.modus_pull)===(article!=='11723')));
  }
 }
});
test('a wardrobe pair, manual exception, explicit clear and restore survive a JSON round trip',()=>{
 const f=fields(),rows=baseWardrobeDoors(wardrobeSpec(f)),[left,right]=rows;
 assert.equal(pairFor(rows,left),right);
 applyPullGroup(f,rows,'doors',{article:rt,floorHeight:1100});
 applyPullOverride(f,left,null,pullSetting(left,'11723',950));
 applyPullGroup(f,rows,'doors',{article:rp,floorHeight:1040});
 const reload=JSON.parse(JSON.stringify(f));
 assert.deepEqual(handles(panels(wardrobeSpec(reload))).map(h=>h.position.y),[950,1040]);
 applyPullOverride(reload,left,null,null);
 assert.equal(handles(panels(wardrobeSpec(reload))).length,1);
 applyPullOverride(reload,left,null,null,true);
 assert.equal(handles(panels(wardrobeSpec(reload))).length,2);
 const before=JSON.stringify(reload);
 assert.throws(()=>applyPullOverride(reload,left,right,pullSetting(left,rt,200)),/центр ручки/);
 assert.equal(JSON.stringify(reload),before);
 applyPullOverride(reload,left,right,pullSetting(left,'11723',900));
 assert.deepEqual(handles(panels(wardrobeSpec(reload))).map(h=>h.edge),['right','left']);
});
test('a divided front has independent lower and upper bands and no handle on a hidden drawer',()=>{
 const f=fields();
 f.front.division={scope:'all',section:0,shelf:0,above:'pair',below:'pair'};
 const rows=baseWardrobeDoors(wardrobeSpec(f));
 applyPullGroup(f,rows,'doors',{article:rt,floorHeight:800});
 applyPullGroup(f,rows,'upper',{article:rp});
 assert.deepEqual(handles(panels(wardrobeSpec(f))).map(h=>h.edge),['right','left','bottom','bottom']);
 applyPullGroup(f,[{internal:true,slot:0,key:'drawer-0-0-face'}],'drawers',{article:rp});
 assert.equal(f.drawerBanks,undefined);
});
test('swing mezzanine with surface handles uses spring hinges and no push mechanism',()=>{
 const f=fields();
 f.surround={upper:{height:400,divider:false,leaves:2,side:'left',opening:'swing',handle:pullSetting({},'RT 200 A26',2400,'bottom')}};
 const all=panels(wardrobeSpec(f));
 const top=all.filter(p=>p.item_id.includes('mezz-door-'));
 assert.equal(top.length,2);
 for(const d of top){
  assert.deepEqual(doorPush(d,all),[]);
  assert.deepEqual(doorHinges(d,all).map(h=>h.article),['112595','112595']);
 }
 assert.deepEqual(handles(all).map(h=>h.position.y),[2400,2400]);
});
test('kitchen handles by row, individual changes and detached card edits',()=>{
 const prefs=normalizeKitchenPlanning({...KITCHEN_PLANNING_DEFAULTS,upperHandle:setting(tw,'bottom'),lowerHandle:setting('11723'),tallHandle:setting('RT 200 A26')});
 for(const [id,sku] of [['wall-swing',tw],['base-swing','11723'],['tall-appliance','RT 200 A26']]){
  const f=projectKitchenFields(kitchenFields(id),prefs,{height:2800},{feet:100});
  assert.equal(f.handle,sku);
  const s=kitchenSpec(f),saved=JSON.stringify(s),copy=kitchenFields(id,s);
  copy.handlePosition.floorHeight=790;
  assert.equal(JSON.stringify(s),saved);
  assert.ok(handles(panels(s)).some(h=>h.article===sku));
  const manual=projectKitchenFields({...f,handle:rp,kitchenOverrides:['handle','position']},prefs,{height:2800});
  assert.equal(manual.handle,rp);
 }
 const f={...kitchenFields('wall-swing'),swing:'pair',width:900,handle:'11723',pullMap:{'door-left':setting(rp,'bottom')}};
 const s=kitchenSpec(f),copy=kitchenFields(f.id,s);
 assert.equal(copy.handle,'11723');
 assert.deepEqual(handles(panels(kitchenSpec(copy))).map(h=>h.article),[rp,'11723']);
});
test('Modus standard models carry the native reference and TW grooves use the specified face datum',()=>{
 assert.equal(modusPulls.length,59);
 for(const [article,p] of modusPulls){
  assert.match(p.sha,/^[0-9a-f]{64}$/);
  if(p.family==='insetTW'){
   const h={article,edge:'bottom'},cut=nativeGrip(h);
   assert.equal(cut.groove_depth_mm,p.trialGrooveDepth);
   const boxes=groovedBoxes([-300,0,-9],[300,600,9],{},h);
   assert.ok(Math.abs((boxes[1][1][2]+boxes[2][0][2])/2-(9-p.grooveCenterFromFace))<.001);
  }else{
   const pose=handlePlacement({width:500,height:2200,elevation_mm:120},pullSetting({side:'left'},article,1100));
   assert.equal(pose.y,980);
  }
 }
 assert.throws(()=>handlePlacement({width:900,height:700},pullSetting({},rp,500,'top')),/торец/);
});
