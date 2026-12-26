import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {fittingFrames} from '../../backend/v2/cabinet_assets/planner/modus-frame-ui.mjs';
import {frameSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {frontAlignment,alignmentChanges} from '../../backend/v2/cabinet_assets/planner/front-alignment.mjs';
import {openingPass} from '../../backend/v2/cabinet_assets/planner/opening-tour.mjs';
import {fitIssue,availableRows,checkRail} from '../../backend/v2/cabinet_assets/planner/hardware-fit.mjs';
import {planFitting,defaultFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {fitsPull} from '../../backend/v2/cabinet_assets/planner/handle-groups.mjs';
import {fitsFoot,feetCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {concealedRail,railForOpening} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawers.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
const cabinet=width=>({...newWardrobe(),width,overallWidth:width,overallHeight:2200,front:{swing:'pair',offset:90}});
const build=fields=>buildCarcass(wardrobeSpec(fields),{idPrefix:'questionnaire-preview'});
const profiles=f=>{
 const leaf=build(f).doors[0];
 return fittingFrames(f.front,leaf,setting=>build({...f,front:{...f.front,hinges:{[leaf.key]:setting}}}));
};
test('Modus filters by the actual selected leaf and profile-specific gaps, including trim, height and mass',()=>{
 const f=cabinet(1200),saved=structuredClone(f);
 assert.deepEqual([...profiles(f).keys()],['MF 10','MF 11','MF 12']);
 assert.deepEqual(f,saved);
 for(const width of [800,900,906,908,1000,1100]){
  const choices=profiles(cabinet(width));
  assert.equal(choices.has('MZ 01'),width<=906);
  assert.equal(choices.has('MZ 04'),true);
  assert.equal(choices.has('MZ 07'),false);
 }
 const filled=cabinet(1000);
 filled.surround={left:{kind:'filler',width:100,start:'floor',bottom:0,heightMode:'assembly',split:'auto'}};
 assert.equal(build(filled).doors[0].width,447);
 assert.ok(profiles(filled).has('MZ 01'));
 const heavy={...cabinet(900),overallHeight:2000};
 assert.ok(profiles(heavy).has('MF 30'));
 heavy.front.massKg=22;
 assert.ok(!profiles(heavy).has('MF 30'));
 assert.ok(profiles(heavy).has('MF 10'));
});
test('a change of hardware is proposed explicitly for a 2 mm step and leaves production data intact',()=>{
 const f=cabinet(900);
 f.front.hinges={'door-left':{article:'112706'},'door-right':{article:'112706',push:true}};
 f.assembly.visibleLeft=true;f.surround={cap:{height:80}};
 const saved=structuredClone(f),b=build(f),r=frontAlignment(b);
 assert.equal(r.diff,2);assert.match(r.details.join(' '),/закладная/);
 assert.equal(b.envelope.steps.left.projection,20);
 const [fix]=alignmentChanges(f,r);
 assert.deepEqual(f,saved);assert.equal(fix.key,'door-right');
 f.front.hinges[fix.key]=fix.change;
 const next=build(f);assert.deepEqual(frontAlignment(next).details,[]);
 assert.equal(next.envelope.steps.left.projection,18);
 assert.equal(next.envelope.extensions.right,0);
});
test('door limits are checked in room space with saved modules replaced, and new modules checked without walls',()=>{
 const f=cabinet(1200);
 f.front.hinges={'door-left':frameSetting('MF 10'),'door-right':frameSetting('MF 10')};
 const b=build(f),room={width:5000,depth:3600,height:2700},saved=structuredClone(b.items);
 assert.equal(openingPass(b).rows[0].hit,null);
 const report=openingPass(b,null,{items:[],room},{group_id:'saved',position:{x:-1900,z:-1250,rotation:0}});
 assert.equal(report.placed,true);assert.match(report.rows[0].hit.obstacle,/Стена/);
 assert.ok(report.rows[0].point.every(Number.isFinite));
 assert.deepEqual(b.items,saved);
});
test('sequential review detects a neighbour in the drawer path at every cabinet rotation',()=>{
 for(const family of ['ball','concealed']){
  const f={...cabinet(800),depth:600,sectionShelves:[1],clearLayout:true,shelfLevels:[[{mode:'floor',mm:720}]],
   drawerBanks:[{kind:'internal',layout:'equal',gap:15,railFamily:family,...(family==='concealed'?{opening:'soft'}:{}),faces:Array.from({length:3},()=>({height:null}))}]};
  const b=build(f),open=openingPass(b);
  assert.equal(open.rows.length,5);assert.ok(open.rows.every(r=>!r.hit));
  for(const rotation of [0,90,180,270]){
   const position={x:0,z:0,rotation};
   const obstacle={item_id:'other',module_type:'blank',elevation_mm:0,...worldPoint({x:0,z:560},rotation),rotation,depth:20,height:600,width:80,name:'Стойка'};
   const old={...obstacle,assistant_carcass:{group_id:'saved'},item_id:'saved:old'};
   const scene={room:{width:4800,depth:3500,height:2600},items:[old,obstacle]};
   const result=openingPass(b,null,scene,{position,group_id:'saved'});
   for(const r of result.rows.slice(2)){
    assert.equal(r.hit.targetId,'other');assert.ok(r.limit>0&&r.limit<1);
    assert.ok(Math.abs(r.point[2]-550)<.01);
   }
  }
 }
});
test('PRIME suggestions use the net mounting width and the actual depth required for push opening',()=>{
 const f={...cabinet(235),front:undefined,depth:430,sectionShelves:[1],clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:720}]],drawerBanks:[{kind:'internal',layout:'equal',gap:15,
   railFamily:'ball',faces:Array.from({length:3},()=>({height:null}))}]};
 const options=()=>['ball','soft','push'].filter(mode=>!fitIssue(()=>checkRail(f,0,mode==='ball'?'ball':'concealed',mode)));
 assert.deepEqual(options(),['ball']);
 f.width=f.overallWidth=236;
 assert.deepEqual(options(),['ball','soft']);
 f.width=f.overallWidth=261;
 assert.deepEqual(options(),['ball','soft']);
 f.width=f.overallWidth=262;
 assert.deepEqual(options(),['ball','soft','push']);
 f.depth=327;
 assert.deepEqual(options(),['ball','soft']);
 f.depth=328;
 assert.deepEqual(options(),['ball','soft','push']);
 assert.equal(f.drawerBanks[0].railFamily,'ball');
 assert.ok(!f.drawerBanks[0].opening);
});
test('hardware options use the same fitting rules as assembly',()=>{
 const rails=depth=>availableRows([['ball'],['concealed']],null,key=>key==='ball'?railForOpening(depth):concealedRail(depth));
 assert.equal(rails(254).length,0);assert.equal(rails(302).length,1);assert.equal(rails(303).length,2);
 const fields=cabinet(800),cell={section:0,level:0};
 for(const id of ['113941-left','115591']){
  const part=defaultFitting(id,cell);
  assert.match(fitIssue(()=>planFitting({...fields,depth:430},part)),/глубин/);
  assert.equal(fitIssue(()=>planFitting(fields,part)),'');
 }
 assert.ok(fitsPull({width:400,height:2200},'RP 02 × 200 A21','top'));
 assert.ok(!fitsPull({width:150,height:2200},'RP 02 × 200 A21','top'));
 const leg=feetCatalogue.find(p=>p.article==='86502');
 assert.ok(fitsFoot(fields,leg));
 assert.ok(!fitsFoot({...fields,bottomFit:'none'},leg));
});
