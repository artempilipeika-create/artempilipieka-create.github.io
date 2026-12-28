import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeHardware,installedCuts} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {withHingeLock} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-ui.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';

const bank=(changes={})=>({kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}],...changes});
const fields=(changes={},swing='left')=>({...newWardrobe(),width:600,height:1800,depth:600,sectionShelves:[1],clearLayout:true,
 shelfLevels:[[{mode:'floor',mm:680}]],drawerBanks:[bank(changes)],front:{swing,offset:90,hinges:Object.fromEntries(
  (swing==='pair'?['left','right']:[swing]).map(side=>['door-'+side,{article:'112595',manual:true}]))}});
function installed(f){
 const spec=wardrobeSpec(f),built=buildCarcass(spec,{idPrefix:'qa'});
 const items=built.items.map(i=>({...i,assistant_carcass:{spec,group_id:'qa'}}));
 const get=key=>items.find(p=>p.item_id==='qa:drawer-'+key);
 assert.deepEqual(built.drawerIssues,[]);
 return {spec,built,items,first:built.drawerBanks[0],hardware:wardrobeHardware(items),joints:nativeCarcassJoints(items),get};
}

test('18 mm only on hinge side, reflected only by explicit command and only in this bank',()=>{
 for(const side of ['left','right']){
  const f=fields({},side),copy=structuredClone(f),other=side==='left'?'right':'left';
  const b=installed(f);
  assert.deepEqual(f,copy);
  assert.equal(b.get('0-spacer-'+side).width,18);
  assert.equal(b.get('0-spacer-'+other),undefined);
  assert.equal(b.get('0-spacer-'+side+'-layer-2'),undefined);
  assert.equal(b.get('0-spacer-'+side+'-nose'),undefined);
  assert.equal(b.first.hingeAxes[side].length,2);
  assert.equal(b.hardware.filter(v=>v.aks_kind==='spacer').length,6);
  f.sectionShelves=[3];f.shelfLevels[0].push({mode:'floor',mm:935},{mode:'floor',mm:1510});
  f.drawerBanks[0].swingPads={mirror:true};f.drawerBanks[6]=bank({gap:10});
  const next=installed(f);
  assert.equal(next.get('0-spacer-'+other).width,18);
  assert.equal(next.get('0-spacer-'+other).height,662);
  assert.equal(next.get('6-spacer-'+other),undefined);
  assert.equal(next.get('6-spacer-'+side+'-nose').height,557);
  assert.equal(next.get('6-spacer-'+side).elevation_mm,953);
 }
});

test('independent L and straight supports have separate hole sets, manual depths and common front datum',()=>{
 const f=fields({swingPads:{left:'return',leftWidth:65,right:'straight',leftDepth:485,rightDepth:475,inset:88},railLength:450},'pair');
 const b=installed(f),post=b.get('0-spacer-left'),pad=b.get('0-spacer-right');
 assert.equal(b.get('0-spacer-left-nose').width,65);
 assert.equal(b.get('0-spacer-right-nose'),undefined);
 assert.equal(post.depth,485);assert.equal(pad.depth,475);
 assert.equal(post.z+post.depth/2,pad.z+pad.depth/2);
 assert.equal(b.first.inset,88);
 assert.deepEqual(installedCuts(pad,b.items),[]);
 assert.equal(b.hardware.filter(v=>v.aks_kind==='spacer'&&v.host_blank_id===pad.item_id).length,6);
 assert.equal(b.joints.filter(v=>v.joint_part==='cam'&&v.joined_panel_id===post.item_id).length,2);
 assert.deepEqual(Object.keys(b.first.returnFixings),['left']);
 f.drawerBanks[0].swingPads.leftDepth=410;
 assert.throws(()=>installed(f),/глубина опоры/);
});

test('pinned stock guides preserve their mounting fronts and actual hardware articles across resizing',()=>{
 for(const family of ['ball','soft','push']){
  const f=fields({gap:10,railLength:450,swingPads:{mirror:true},...(family==='ball'?{}:{railFamily:'concealed',opening:family})});
  f.depth=650;
  const before=installed(f);
  f.depth=740;
  const after=installed(f);
  for(const sample of [before,after]){
   assert.equal(sample.first.rail.length,450);
   assert.equal(sample.get('0-0-side-left').depth,family==='ball'?450:440);
   assert.equal(sample.get('0-spacer-left').depth,family==='push'?454:450);
   assert.equal(sample.get('0-spacer-right').depth,sample.get('0-spacer-left').depth);
   assert.equal(sample.get('0-spacer-left-nose').width,sample.get('0-spacer-right-nose').width);
  }
  assert.equal(before.first.rail.article,after.first.rail.article);
  assert.equal(before.first.mountFront-325,after.first.mountFront-370);
  f.depth=530;assert.throws(()=>installed(f),/Зафиксирована направляющая 450 мм/);
  delete f.drawerBanks[0].railLength;
  assert.equal(installed(f).first.rail.length,400);
 }
});

test('800 × 2200 default case retains 725 mm fronts and a usable 30 mm hinge gap',()=>{
 const f={...newWardrobe(),sectionShelves:[4],front:{swing:'pair',offset:90},drawerFixing:'cam_dowel',
  drawerBanks:[bank({faces:[{height:null},{height:null}]})]};
 const {first,hardware}=installed(f);
 assert.deepEqual(first.faces.map(p=>[p.width,p.height]),[[725,178.5],[725,178]]);
 assert.equal(first.rail.length,500);
 assert.deepEqual(first.hingeAxes,{left:[195],right:[195]});
 assert.equal(hardware.filter(h=>h.aks_kind==='spacer').length,12);
});

test('individual reveals, wooden box offsets and pinned metal drawer share one bank',()=>{
 const f=fields({faces:[{height:null,box:{height:115},gapAfter:40},{height:null,box:{top:28,bottom:22.5}},
  {height:null,system:'legrabox-inner-m',guideLength:400}]});
 const {first,get}=installed(f),[a,b,c]=first.faces;
 assert.equal(b.y-a.y-a.height,40);
 assert.equal(c.y-b.y-b.height,30);
 assert.equal(get('0-0-side-left').height,115);
 assert.equal(get('0-1-side-left').elevation_mm-b.y,22.5);
 assert.equal(c.metal.kit.length,400);
 assert.equal(get('0-2-bottom').blank_thickness_mm,16);
 assert.equal(c.y+c.height,650);
});

test('a saved layered bank or explicit legacy mode takes priority over fresh wardrobe defaults',()=>{
 const f=fields({railFamily:'concealed',opening:'soft'},'right');
 f.front.hinges['door-right'].article='112650';
 assert.equal(installed(f).first.spacerR,50);
 const old=installed({...f,defaultSwingReturn:false});
 assert.equal(old.first.spacerR,36);
 assert.equal(old.get('0-spacer-right-layer-2').width,18);
 assert.equal(old.get('0-spacer-right-nose'),undefined);
 assert.equal(old.hardware.filter(v=>v.aks_kind==='spacer').length,12);
 const reopened=installed({...newWardrobe(),...JSON.parse(JSON.stringify(old.spec))});
 assert.deepEqual(reopened.spec.drawerBanks,old.spec.drawerBanks);
 const straight=fields();
 assert.equal(installed({...straight,defaultSwingReturn:true}).first.spacerL,50);
 assert.equal(installed(straight).first.spacerL,18);
});

test('a locked axis takes precedence over the automatic spacer and is preserved on repeat rebuild',()=>{
 const f=fields();
 f.front=withHingeLock(f.front,'door-left',0,90);
 const b=installed(f);
 assert.equal(b.first.spacerL,50);
 assert.equal(b.first.spacerR,0);
 assert.equal(b.built.hingeLocations[0].fromBottom,90);
 assert.match(wardrobeDrawing(b.built,'sections').svg,/data-hinge-index="0"/);
 assert.deepEqual(wardrobeSpec(b.spec).drawerBanks,b.spec.drawerBanks);
 f.front=withHingeLock(f.front,'door-left',1,110);
 assert.throws(()=>installed(f),/зафиксированные оси/);
 f.front=withHingeLock(f.front,'door-left',1,null);
 f.front=withHingeLock(f.front,'door-left',0,null);
 assert.equal(installed(f).first.spacerL,18);
});
