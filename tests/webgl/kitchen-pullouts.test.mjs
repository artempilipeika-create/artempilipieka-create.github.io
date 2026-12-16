import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {kitchenPullouts,kitchenBaskets,nativeBaskets,selectBasket,selectedBasket,
  pulloutModel,pulloutChoices,pulloutWidths,basketLayout,setBasketWidth} from '../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs';
import {fitMetalDrawer,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import meshes from '../../backend/v2/cabinet_assets/planner/kitchen-basket-meshes.json' with {type:'json'};

const planner=new URL('../../backend/v2/cabinet_assets/planner/',import.meta.url);
const importer=readFileSync(new URL('bazis-drawers-import.js',planner),'utf8');

function fields(p,id=pulloutModel(p)){
 const f=kitchenFields(id);
 selectBasket(f,p);
 if(id==='base-sink')f.sinkDrop=124;
 f.depth=560;f.handle='118124';
 return f;
}
function assemble(s){
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
   selected:()=>null,select(){},refresh(){},material:()=>null});
 return prepareAssistantPlan(adapter,{action:'create',spec:s},{id:'kit',cabinetName:'Test'}).items;
}

test('New cargo selection omits three variants, while saved cabinets retain only their own variant',()=>{
 const visible=pulloutChoices('base-cargo');
 const hidden=Object.values(kitchenPullouts).filter(p=>pulloutModel(p)==='base-cargo'&&!visible.includes(p));
 assert.deepEqual(hidden.map(p=>p.key).sort(),['105210','113503-left','113503-right']);
 for(const p of hidden){
  const saved=JSON.parse(JSON.stringify(kitchenSpec(fields(p))));
  const f=kitchenFields('base-cargo',saved);
  assert.deepEqual(pulloutChoices(f.id,f.basketKey).filter(q=>!visible.includes(q)),[p]);
  setBasketWidth(f,p.width);
  assert.equal(selectedBasket(f),p);
  assert.deepEqual(kitchenSpec(f).kitchenBasket,saved.kitchenBasket);
  const exported=nativeBaskets(assemble(kitchenSpec(f)))[0];
  assert.equal(exported.wardrobe_fitting,'kitchen-'+p.key);
  assert.equal(exported.source_sha256,p.sha);
  setBasketWidth(f,p.width===300?200:300);
  setBasketWidth(f,p.width);
  assert.ok(visible.includes(selectedBasket(f)));
 }
});
test('kitchen pull-outs have matching meshes, real source identifiers, mounting planes and photos',()=>{
 const all=[...Object.values(kitchenBaskets),...Object.values(kitchenPullouts)];
 assert.equal(all.length,48);
 for(const p of all){
  const id=p.key??p.article;
  const s=kitchenSpec(fields(p));
  assert.equal(selectedBasket(kitchenFields(s.kitchenModel,s)),p,id);
  const items=assemble(s),native=nativeBaskets(items);
  assert.equal(native.length,1,id);
  const [row]=native;
  assert.equal(row.article,p.article);
  assert.equal(row.source_file,p.file);
  assert.equal(row.source_sha256,p.sha);
  assert.equal(row.wardrobe_fitting,'kitchen-'+id);
  assert.equal(row.kitchen_opening_mm,p.width-36);
  assert.ok(importer.includes('"kitchen-'+id+'":{"article":"'+p.article+'","sha":"'+p.sha+'"'));
  const panel=p.mount==='right'||p.mount==='bottom'?p.mount:'left';
  assert.ok(row.host_blank_id.endsWith(':'+panel),id);
  assert.equal(Boolean(row.basket_face_id),p.attached,id);
  assert.ok(p.holes.some(([side])=>side===panel),id);
  assert.ok(p.holes.every(([,x,y])=>Number.isFinite(x)&&Number.isFinite(y)));
  for(const key of [p.mesh,p.rails]){
   const [vertices,indices]=meshes[key];
   assert.ok(Buffer.from(vertices,'base64').length>0&&Buffer.from(indices,'base64').length%6===0);
  }
  assert.equal(readFileSync(new URL(p.photo,planner)).toString('ascii',8,12),'WEBP');
 }
});
test('GRIDLI has distinct left and right donors. Side mounts keep their offset from the matching wall',()=>{
 const pairs=Object.values(kitchenPullouts).filter(p=>p.series==='GRIDLI'&&p.mount==='left');
 assert.equal(pairs.length,8);
 for(const left of pairs){
  const right=kitchenPullouts[left.article+'-right'];
  assert.equal(left.article,right.article);
  assert.notEqual(left.sha,right.sha);
  const [b]=basketLayout(kitchenSpec(fields(right)));
  assert.equal(b.x+right.span,right.width/2-18);
 }
 assert.equal(kitchenPullouts['113497-right'].originalArticle,'113495');
});
test('a 150 mm body allows NORWIG and GRIDLI. A 115 mm opening needs one more millimetre',()=>{
 assert.deepEqual(pulloutWidths('base-cargo'),[150,151,200,300,400]);
 const f=fields(kitchenPullouts['36027']);
 assert.equal(kitchenSpec(f).width,150);
 setBasketWidth(f,151);
 assert.equal(selectedBasket(f).nominal,150);
 assert.throws(()=>kitchenSpec({...f,width:150}),/не хватает 1 мм/);
 assert.equal(kitchenSpec(f).width,151);
 assert.throws(()=>kitchenSpec({...f,basketCount:2}),/наполнение/);
});
test('GEO X under a sink requires a measured trap drop and includes the rear rail and bottom',()=>{
 for(const sku of ['122847','122848','122849']){
  const p=kitchenPullouts[sku],f=fields(p,'base-sink');
  const spec=kitchenSpec(f);
  assert.equal(selectedBasket(kitchenFields('base-sink',spec)),p);
  assert.equal(nativeBaskets(assemble(spec))[0].article,sku);
  assert.throws(()=>kitchenSpec({...f,sinkDrop:undefined}),/сифона/);
  const drop=f.height-18-p.height;
  assert.throws(()=>kitchenSpec({...f,sinkDrop:drop+1}),/по высоте не хватает 1 мм/);
  assert.throws(()=>kitchenSpec({...f,depth:p.depth+17}),e=>e.basketDepth===p.depth+18);
  assert.doesNotThrow(()=>kitchenSpec({...f,depth:p.depth+18,sinkDrop:drop}));
  const y=sku==='122849'?360:305;
  assert.ok(p.holes.filter(([k])=>['left','right'].includes(k)).every(h=>h[2]===y));
 }
});
test('direct Slimbox and AQ donors preserve the actual original depth, board deductions and kit BOM',()=>{
 for(const [system,depth,article,length,h,d,screws] of [
  ['slimbox-push',510,'117356',500,116,476,18],['aq-88',375,'12.0059',350,68,340,8]]){
  const {kit}=fitMetalDrawer(system,{clearDepth:depth,mountWidth:564,facadeHeight:180,inside:false});
  assert.equal(kit.length,length);
  assert.equal(kit.hardware[0].article,article);
  assert.equal(kit.hardware.find(p=>p.article==='81320').quantity,screws);
  assert.equal(kit.boards.bottom.d,d);assert.equal(kit.boards.rear.h,h);
  const bottom={item_id:'bank-1-bottom',width:564-kit.boards.bottom.deduction,x:600,z:410,
   elevation_mm:180,drawer_kit:{system,depth,height:180}};
  const {rows:[row],suppress}=nativeMetalDrawers([bottom,{item_id:'bank-1-rear'}],()=>({thickness:16}));
  assert.equal(row.source_sha256,kit.fragment.sha);
  assert.ok(importer.includes(kit.fragment.sha));
  assert.equal(row.runner_article,article);
  assert.equal(row.target.width,564);
  assert.equal(row.target.depth,article==='117356'?0:355);
  assert.equal(suppress.size,2);
 }
});

test('Push 500 H116 only clears the middle opening after the obstructing Gola profiles are removed',()=>{
 const f=kitchenFields('base-drawer-unit');
 Object.assign(f,{height:800,depth:540,handle:'118124',drawerSystems:[null,'slimbox-push',null]});
 f.workshop.drawers=3;
 const build=()=>buildCarcass(kitchenSpec(f),{idPrefix:'kit'});
 assert.throws(build,e=>e.pushWithoutGola&&e.message.includes('31.5 мм'));
 f.handle='none';
 assert.equal(build().drawerBanks[0].faces[1].metal.kit.hardware[0].article,'117356');
 f.drawerSystems[1]='aq-88';f.depth=390;
 assert.equal(build().drawerBanks[0].faces[1].metal.kit.hardware[0].article,'12.0059');
});

test('inside ICON moves one tray only after opening the hinged door, leaving both slides on the cabinet',async()=>{
 const {WardrobeMotion}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs');
 const f=fields(kitchenBaskets['115611']);f.basketCount=2;
 const it={item_id:'kit:bottom',assistant_carcass:{group_id:'kit',spec:kitchenSpec(f)}};
 const group={userData:{},children:[1,2,null].map(i=>({position:{z:0},userData:i?{innerBasket:{key:'inner-basket-'+i,closed:0}}:{}}))};
 const motion=new WardrobeMotion(),entries=new Map([[it.item_id,{group}]]);
 const positions=()=>{motion.pose(entries,[it]);return group.children.map(p=>p.position.z);};
 motion.show('kit');motion.toggleDrawer('inner-basket-2');
 motion.step(0);motion.step(50);
 assert.deepEqual(positions(),[0,0,0]);
 motion.step(100,true);
 assert.deepEqual(positions(),[0,.4,0]);
 motion.close();motion.step(200,true);
 assert.deepEqual(positions(),[0,0,0]);
});
