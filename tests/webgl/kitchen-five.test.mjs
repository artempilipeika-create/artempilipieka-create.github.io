import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,exportScene} from './kitchen-appliance-sample.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {moduleSnapshot,listKitchenModules} from '../../backend/v2/cabinet_assets/planner/kitchen-library.mjs';
import {personalKitchenLayouts,applyKitchenLayout} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import {kitchenRowSpace} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {kitchenOpeningReport,openingCheck} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {dryerLayout,nativeDryers,wallDryers} from '../../backend/v2/cabinet_assets/planner/wall-dryer.mjs';
import {ovenLevel,ovenEnd} from '../../backend/v2/cabinet_assets/planner/kitchen-workshop.mjs';
import {localPoint,worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {newHood,hoodDimensions} from '../../backend/v2/cabinet_assets/planner/hood-case.mjs';

const mount={model:'QA 570',width:564,depth:550,oven:570};
const get=(a,key)=>a.items.find(it=>it.item_id.endsWith(':'+key));

test('dryer adjustments move the whole source and pilots together, including the bay on each rotated wall',async()=>{
 for(const wall of ['A','B','C','D'])for(const dryerSide of ['left','right']){
  const {a,add,scene}=sample(wall);
  add('wall-dryer',{height:900,width:800,dryerSide,swing:'pair',dryerLift:8,dryerInset:5});
  const s=a.items[0].assistant_carcass.spec,layout=dryerLayout(s),[fitting]=nativeDryers(a.items);
  assert.equal(layout.y,26);assert.equal(layout.setback,5);
  assert.deepEqual(layout.holes.map(h=>[h.y,h.fromFront]),layout.p.holes.map(([y,z])=>[y+26,z+5]));
  assert.equal(fitting.position.y,s.elevation+26);
  assert.equal(localPoint(fitting.position,fitting.rotation).z-localPoint(get(a,'left'),fitting.rotation).z,layout.center);
  assert.ok([fitting.host_blank_id,fitting.joined_panel_id].some(k=>k.endsWith(':niche-0-0-divider')));
  assert.deepEqual(kitchenSpec(kitchenFields('wall-dryer',s)).kitchenDryer,s.kitchenDryer);
  assert.deepEqual((await exportScene(scene())).items.find(r=>r.fitting_id==='wall-dryer').dryer_holes,layout.holes);
 }
});
test('dryer stops at rear wall, shelf, hinge, and prevents lifting the structural frame',()=>{
 const f={...kitchenFields('wall-dryer'),height:900,width:600,depth:320};
 assert.throws(()=>kitchenSpec({...f,dryerInset:45}),/Отступ/);
 assert.throws(()=>kitchenSpec({...f,dryerLift:67}),/петлю/);
 assert.throws(()=>kitchenSpec({...f,dryerLift:300}),/проём|ярус/);
 for(const dryerSide of ['left','right']){
  assert.throws(()=>sample().add('wall-dryer',{height:900,width:800,dryerSide,swing:'pair',dryerLift:8,dryerInset:12}),/стойке сушки/);
 }
 const framed=wallDryers.find(k=>k.width===600&&k.profile);
 assert.throws(()=>kitchenSpec({...f,dryerArticle:framed.article,dryerLift:2}),/рама/);
 const unedited=kitchenSpec(f).kitchenDryer;assert.equal('lift' in unedited||'setback' in unedited,false);
});
test('custom niches move supports, banks and fixed faces at both ends of the oven',async()=>{
 for(const ovenLayout of ['oven-top','drawer-top','closed-top'])for(const handle of ['none','79080','118124'])for(const oven of [450,570,595,615]){
  const {a,add,scene}=sample();
  const build=()=>add('base-oven',{workshop:{mount:{...mount,oven},ovenLayout},handle,height:720});
  if(oven+(handle==='118124'?57:0)+62>720){assert.throws(build,/ниши/);continue;}
  build();
  const s=a.items[0].assistant_carcass.spec,platform=get(a,'oven-support'),base=get(a,'bottom').elevation_mm;
  assert.equal(ovenEnd(s)-ovenLevel(s),oven);
  assert.equal(platform.elevation_mm-base,ovenLayout==='oven-top'?ovenLevel(s)-18:ovenEnd(s));
  assert.equal(Number(!!get(a,'oven-fixed'))+Number(!!get(a,'drawer-0-0-face')),1);
  assert.deepEqual(kitchenSpec(kitchenFields('base-oven',s)).workshop.mount,s.workshop.mount);
  const out=await exportScene(scene());assert.deepEqual(out.skipped_non_bazis,[]);
 }
});
test('compound appliance tolerances and hood equipment depth are controlled by the installation data',()=>{
 const {a,add}=sample();
 add('tall-appliance',{workshop:{mount:{...mount,micro:410}},height:2200});
 assert.equal(get(a,'micro-support').elevation_mm-get(a,'oven-support').elevation_mm,570+18);
 assert.equal(get(a,'appliance-cap').elevation_mm-get(a,'micro-support').elevation_mm,410+18);
 const f=kitchenFields('base-oven');f.workshop.mount={...mount,depth:700};
 assert.throws(()=>kitchenSpec(f),/глубин/);
 const s={width:600,height:820,depth:317,thickness:18,kitchenModel:'wall-swing',sections:1,kitchenHood:{...newHood(),kind:'custom',deviceDepth:300}};
 assert.throws(()=>hoodDimensions(s),/глубине/);
 s.kitchenHood.deviceDepth=135;assert.throws(()=>hoodDimensions(s),/Вырез/);
 s.kitchenHood.deviceDepth=260;assert.equal(hoodDimensions(s).x,300);
});
test('account pages are combined, options are selected without resizing saved cabinets or mutating the source',async()=>{
 const choices=['base-swing','wall-swing'].map((id,i)=>{
  const {add,a}=sample();add(id,{width:500});
  return {id:i,name:id,spec:moduleSnapshot(a.items[0].assistant_carcass.spec)};
 });
 const found=await listKitchenModules({request:async url=>{
  const offset=Number(new URL(url,'https://example.invalid').searchParams.get('offset'));
  return {items:[choices[offset]],more:offset===0};
 }});
 const snapshot=structuredClone(found),{a}=sample();
 const plan=personalKitchenLayouts(3107,found,25).find(p=>p.key==='own');
 assert.equal(plan.used,12);assert.equal(plan.right,57);
 applyKitchenLayout(a,kitchenRowSpace(a.items,a.room,'A','base'),plan);
 assert.equal(new Set(a.items.map(i=>i.assistant_carcass?.group_id).filter(Boolean)).size,12);
 const report=kitchenOpeningReport(a.items,a.room,()=>null);
 assert.equal(report.checked,12);
 assert.ok(report.hits.some(h=>/стена D · не хватает [1-9]/.test(h.text)));
 assert.deepEqual(choices,snapshot);
 assert.deepEqual(personalKitchenLayouts(3107,[],25),[]);
 assert.ok(a.items.every(i=>!i.assistant_carcass||i.assistant_carcass.spec.width===500));
});
test('a personal run uses a custom oven, refrigerator and stored widths before filling the remaining length',()=>{
 const rows=[['tall-fridge',{height:2100,workshop:{mount:{model:'F',width:564,depth:550,hand:'left',fridge:2064}}}],
   ['base-oven',{width:500,workshop:{mount:{...mount,width:464}}}],['base-swing',{width:537}]].map(([id,f])=>{
    const {add,a}=sample();add(id,f);
    return {id,name:id,spec:moduleSnapshot(a.items[0].assistant_carcass.spec)};
   });
 const {a}=sample(),plan=personalKitchenLayouts(3125,rows,25).find(p=>p.key==='personal');
 assert.deepEqual(plan.lower.map(u=>u.width),[537,537,537,300,500,600]);
 assert.equal(plan.right,64);
 applyKitchenLayout(a,kitchenRowSpace(a.items,a.room,'A','base'),plan);
 const specs=a.items.map(i=>i.assistant_carcass?.spec);
 assert.equal(specs.find(s=>s?.kitchenModel==='base-oven').workshop.mount.oven,570);
 assert.ok(!a.items.some(i=>i.worktop_fixture?.kind==='hob'));
 assert.equal(specs.find(s=>s?.kitchenModel==='tall-fridge').workshop.mount.hand,'left');
});
test('opening paths include real drawer stroke, fold-down fronts, microwave and fridge, without moving the scene',()=>{
 for(const wall of ['A','B','C','D'])for(const [id,key,config] of [
  ['base-dishwasher','dishwasher-face',{}],['base-drawer-unit','drawer-0-0-face',{}],['base-oven','bottom',{}],
  ['tall-appliance','bottom',{workshop:{mount:{...mount,micro:410,microHand:'down'}}}],
  ['tall-fridge','fridge-lower',{height:2100,workshop:{mount:{model:'F',width:564,depth:550,hand:'left',fridge:2064}}}]]){
  const {a,add}=sample(wall);add(id,config);
  const item=get(a,key),copy=structuredClone(a.items),at=localPoint(item,item.rotation);
  const other={...worldPoint({x:at.x,z:at.z+item.depth/2+200},item.rotation),item_id:'obstacle',name:'Остров',module_type:'base_cabinet',
   width:250,depth:120,rotation:item.rotation,height:2350,base:'wall',elevation_mm:0};
  const r=openingCheck(item,null,[...a.items,other],a.room,[],[]);
  assert.equal(r.checked,id==='tall-appliance'?2:1,id);
  assert.ok(r.collisions.some(c=>c.targetId==='obstacle'),id);
  other.height=30;
  assert.ok(!openingCheck(item,null,[...a.items,other],a.room,[],[]).collisions.some(c=>c.targetId==='obstacle'));
  assert.deepEqual(a.items,copy);
 }
});
