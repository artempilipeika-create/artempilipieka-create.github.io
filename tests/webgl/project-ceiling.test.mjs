import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {nativeTrimRows} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-native.mjs';
import {feetDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';

const options={idPrefix:'wardrobe',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',frontMaterialId:'389a2abc-c6e2-5214-a41b-60054320d0ff'};
const build=(cap,feet)=>{
 const s=wardrobeSpec({width:1000,overallWidth:1000,overallHeight:2700,height:2600,depth:580,thickness:18,
  sections:1,sectionShelves:[0],back:true,clearLayout:true,...(cap?{surround:{cap}}:{}),feet});
 return buildCarcass(s,options);
};
function placed(b,name){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:b.spec},{...options,rowPosition:{x:0,z:0,elevation_mm:0,rotation:90}});
 assert.ok(plan.next.length);
 if(process.env.MF_TRIM_TEST_DIR)writeFileSync(process.env.MF_TRIM_TEST_DIR+'/'+name+'.json',JSON.stringify({...state,schema_version:2,items:plan.next}));
 return plan.next;
}
for(const [shape,height,count] of [['flat',18,1],['double',36,2],['vertical',80,1],['angle',80,2]]){
 test('Ceiling profile and seam in the overall height · '+shape,()=>{
  const b=build({height,shape,fit:'body',...(shape==='vertical'?{}:{depth:120}),inset:30,gapLeft:20,gapRight:45,seam:410,edge:'front'});
  assert.equal(b.spec.height,2700-height);
  const panels=b.parts.filter(p=>p.key.startsWith('trim-cap-')).map(p=>p.item);
  assert.equal(panels.length,count*2);
  assert.deepEqual([...new Set(panels.map(p=>p.width))],[410,525]);
  assert.equal(Math.max(...panels.map(it=>it.elevation_mm+it.height)),2700);
  assert.equal(Math.min(...panels.map(it=>it.x-it.width/2)),-480);
  assert.equal(Math.max(...panels.map(it=>it.x+it.width/2)),455);
  assert.ok(panels.every(it=>it.blank_edge_code==='1000'));
  assert.ok(!surroundDrawing(b,'surround').svg.includes('NaN'));
  const items=placed(b,shape);
  assert.equal(nativeTrimRows(items,()=>null).size,0);
 });
}
test('Independent top filler and intersection checks',()=>{
 const c={shape:'angle',fit:'body',height:100,depth:90,inset:30,stripInset:12,stripHeight:80,finish:'front'};
 const b=build(c);
 assert.equal(b.parts.find(it=>it.key==='trim-cap-strip-top').item.height,80);
 assert.throws(()=>build({...c,inset:29}),/пересекает/);
 assert.throws(()=>build({...c,seam:980}),/Стык/);
 placed(b,'strip');
});
test('Rear overlay split at partition axes keeps the HDF, carcass material and open bay',()=>{
 const s=wardrobeSpec({width:1150,height:2100,depth:580,thickness:18,sections:3,sectionShelves:[1,2,1],
  dividerPositions:[330,800],back:true,clearLayout:true,backPanels:['hdf','body','open']});
 const b=buildCarcass(s,options),panels=b.parts.filter(p=>p.key.startsWith('back-section')).map(p=>p.item);
 assert.deepEqual(panels.map(p=>p.depth),[3,18]);
 assert.equal(panels[0].x+panels[0].width/2,panels[1].x-panels[1].width/2);
 assert.equal(b.envelope.minZ,-308);
 const items=placed(b,'back');
 assert.deepEqual(items.filter(it=>it.item_id.includes(':back-section-')).map(it=>it.depth),[3,18]);
});
for(const r of ['left','right','both'])for(const sides of [false,true]){
 test('Side plinth positions, no overlapping boards · '+r+' '+sides,()=>{
  const b=build(null,{article:'86505',front:80,rear:50,toeReturns:r,...(sides?{toeJoint:'sides'}:{})});
  const bars=b.parts.filter(it=>it.key.startsWith('plinth-return-')).map(it=>it.item);
  const front=b.parts.find(it=>it.key==='plinth').item;
  assert.equal(bars.length,r==='both'?2:1);
  assert.equal(front.width,1000-(sides?18*bars.length:0));
  for(const bar of bars){
   assert.equal(bar.elevation_mm,0);
   assert.equal(bar.height,57);
   assert.equal(bar.z-bar.depth/2,-290);
   assert.equal(bar.z+bar.depth/2,front.z+(sides?9:-9));
   if(sides)assert.equal(Math.abs(bar.x-front.x),(front.width+18)/2);
  }
  assert.ok(feetDrawing(b.spec).includes('#bb8251'));
  placed(b,'toe-'+r+'-'+sides);
 });
}
