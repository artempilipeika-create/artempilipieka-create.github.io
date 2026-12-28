import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {updatePanelFit} from '../../backend/v2/cabinet_assets/planner/panel-machining-ui.mjs';
import {footPlan,panelFeet,nativeFeet,feetDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {plinthFoot} from '../../backend/v2/cabinet_assets/planner/plinth-options.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';
import {decorativeFeet,turn} from '../../backend/v2/cabinet_assets/planner/decor-feet.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan,applyAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {defaultFitting,fittingCatalogue,nativeFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';

const scenes=[];
const m6={article:'118779',front:50,rear:40};
const plinth={article:'86502',front:80,rear:60};
const stock16={stock:16,material:crypto.randomUUID()},stock25={stock:25,material:crypto.randomUUID()};
const fits={left:stock16,right:stock25,top:stock25};
const fields=(feet,extra={})=>({...newWardrobe(),width:1080,height:2160,depth:600,sections:2,
 sectionShelves:[1,1],feet,partFits:structuredClone(fits),...extra});
const get=(scene,key)=>scene.items.find(i=>i.item_id.endsWith(':'+key));
function save(f,rotation=0){
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 const spec=wardrobeSpec(f);
 const plan=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}});
 applyAssistantPlan(a,plan);
 const stored=JSON.parse(JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 a.state.items=stored.items;
 assert.deepEqual(selectedCarcass(a).metadata.spec.partFits,f.partFits);
 assert.ok(nativeCarcassJoints(stored.items).length);
 scenes.push(stored);
 return stored;
}
function verifyFeet(scene){
 const bottom=get(scene,'bottom'),left=get(scene,'left');
 const {spec,position}=left.assistant_carcass;
 const planned=footPlan(spec),installed=nativeFeet(scene.items);
 assert.equal(installed.length,planned.length);
 const rotation=left.rotation||0;
 const {centerX,centerZ}=buildCarcass(spec,{idPrefix:'check'}).envelope;
 for(const foot of planned){
  const host=get(scene,foot.host),delta=worldPoint({x:foot.x-centerX,z:foot.z-centerZ},rotation);
  assert.ok(installed.some(n=>n.host_blank_id===host.item_id&&Math.abs(n.position.x-position.x-delta.x)<.001&&
   Math.abs(n.position.z-position.z-delta.z)<.001),'foot follows its physical host '+foot.host);
 }
 if(bottom){
  const local=panelFeet(bottom);
  const x=spec.bottomFit==='overlay'?0:-4.5;
  assert.deepEqual(local.map(p=>p.x+x),planned.filter(p=>p.host==='bottom').map(p=>p.x));
 }
 return planned;
}
for(const rotation of [0,90,180,270]){
 test('independent sides, floor posts and rotated plinth pads at '+rotation,()=>{
  const f=fields({...plinth,left:'side',toeRear:true,positions:{rf:{x:84},extra1:{x:400,z:235}}},
   {partFits:{...fits,bottom:stock16}});
  const scene=save(f,rotation),plan=verifyFeet(scene),spec=get(scene,'left').assistant_carcass.spec;
  const radius=plinthFoot(spec).radius;
  assert.equal(get(scene,'bottom').width,1039);
  assert.equal(get(scene,'plinth-rear').width,1064);
  assert.equal(get(scene,'plinth').width,1064);
  assert.equal(plan[0].x,-540+16+radius);
  assert.equal(plan[4].x,540-84);
  assert.equal(plan[5].x,540-25-radius);
  assert.match(feetDrawing(spec),/7 опор/);
 });
 for(const overlay of [false,true])test('M6 centres and blind holes at '+rotation+' · overlay '+overlay,()=>{
  const f=fields({...m6,positions:{lf:{z:54},extra1:{axis:'r',z:230}}},
   {bottomFit:overlay?'overlay':undefined,partFits:{...fits,bottom:stock25}});
  const scene=save(f,rotation),plan=verifyFeet(scene);
  assert.deepEqual(plan.map(p=>p.x),[-532,-532,0,0,527.5,527.5,527.5]);
  assert.equal(plan.filter(p=>p.host==='bottom').length,overlay?7:2);
  assert.equal(get(scene,'bottom').height,25);
  assert.equal(get(scene,'divider-0').height,2110);
 });
}
test('a change cannot convert a blind M6 seat to a through hole, move a manual pad outside the bearing or change a clipped return',()=>{
 const f=fields(m6),prior=structuredClone(f);
 assert.throws(()=>updatePanelFit(f,'bottom',stock16),/16 мм/);
 assert.deepEqual(f,prior);
 assert.throws(()=>wardrobeSpec(fields({...plinth,positions:{rf:{x:45}}})),/край дна/);
 assert.throws(()=>wardrobeSpec(fields({...plinth,toeReturns:'right'})),/клипсы/);
 const post=fields(m6,{width:800,partFits:{...fits,bottom:stock16}});
 assert.ok(footPlan(wardrobeSpec(post)).every(p=>p.host!=='bottom'));
 assert.throws(()=>wardrobeSpec({...post,bottomFit:'overlay'}),/16 мм/);
});
test('decorative feet use the actual inset of each rotated shoe',()=>{
 const leg=decorativeFeet.find(l=>!l.issue);
 const scene=save(fields({article:leg.article,front:12,rear:14}),270),planned=verifyFeet(scene);
 for(const p of planned.filter(p=>!p.centre)){
  const xs=leg.hull.map(v=>turn(v,p.yaw)[0]+p.x);
  assert.ok(Math.abs((p.x<0?Math.min(...xs)+540-16:540-25-Math.max(...xs))-5)<.001);
 }
});
test('without a bottom, M6 seats must be on the true dividing axis',()=>{
 const f=fields(m6,{bottomFit:'none',dividerPositions:[515]});
 const scene=save(f,90),plan=verifyFeet(scene);
 assert.equal(get(scene,'rear-brace').width,1039);
 assert.equal(plan[2].host,'divider-0');
 assert.throws(()=>wardrobeSpec({...f,dividerPositions:[516]}),/требуется дно/);
});
for(const rotation of [0,90,180,270])test('M6 centres stay 10 mm inside the true ends of a braced divider at '+rotation,()=>{
 const brace={bottomFit:'none',dividerPositions:[515]};
 const plan=opts=>save(fields({...m6,...opts},brace),rotation);
 for(const opts of [{rear:10},{rear:20},{rear:27.5},{front:10},
  {positions:{mr:{z:27.5}}},{positions:{mf:{z:10.5}}}])
  assert.throws(()=>plan(opts),/М6.*10 мм/);
 for(const opts of [{rear:28,front:11},{rear:10,front:10,positions:{mr:{z:28},mf:{z:11}}}]){
  const scene=plan(opts),host=get(scene,'divider-0');
  verifyFeet(scene);
  const ends=panelFeet(host,scene.items,{strict:true});
  assert.deepEqual(ends.map(p=>host.depth/2-Math.abs(p.z)),[10,10]);
  // An altered host must fail the final export check regardless of the spec.
  const altered=structuredClone(scene);
  get(altered,'divider-0').depth-=1;
  assert.throws(()=>nativeFeet(altered.items),/М6.*10 мм/);
 }
 const legacy=save(fields({...m6,rear:10},{...brace,partFits:undefined,dividerPositions:[513]}),rotation);
 const post=get(legacy,'divider-0');
 assert.equal(panelFeet(post,legacy.items)[1].z,-290);
 assert.throws(()=>nativeFeet(legacy.items),/М6.*10 мм/);
 const diagnostic=hardwareReadiness(legacy).issues.find(p=>p.code==='divider-foot');
 assert.equal(diagnostic?.itemId,post.item_id);
 assert.equal(diagnostic?.severity,'error');
 assert.equal(panelFeet(post,legacy.items)[1].z,-290);
});
test('a grooved back shifts automatic rows but manual rear dimensions use the outer face',()=>{
 const brace={bottomFit:'none',dividerPositions:[515],backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:18}};
 const f=feet=>fields({...m6,...feet},brace);
 const auto=save(f({rear:28}),90);
 const manual=save(f({positions:{mr:{z:50}}}),90);
 for(const scene of [auto,manual]){
  const host=get(scene,'divider-0');
  const [front,rear]=panelFeet(host,scene.items,{strict:true});
  assert.equal(host.depth/2+rear.z,10);
 }
 assert.throws(()=>wardrobeSpec(f({positions:{mr:{z:49.5}}})),/М6.*10 мм/);
});
test('mixed stock and feet round-trip with the verified top and side fitting assemblies',()=>{
 const fame=Object.keys(fittingCatalogue).find(k=>fittingCatalogue[k].mount==='spanTop');
 for(const variant of [fame,'123793']){
  const [min,max]=fittingCatalogue[variant].span,width=Math.min(max,Math.max(min,560))+41;
  const f=fields(plinth,{width,sections:1,sectionShelves:[0],fittings:[defaultFitting(variant,{section:0,level:0})]});
  const scene=save(f,270);
  verifyFeet(scene);
  const [hardware]=nativeFittings(scene.items);
  assert.equal(hardware.article,fittingCatalogue[variant].article);
 }
});
test.after(()=>{if(process.env.MF_FEET_STOCK)writeFileSync(process.env.MF_FEET_STOCK,JSON.stringify(scenes));});
