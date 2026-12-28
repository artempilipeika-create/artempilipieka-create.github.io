import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {kitchenBaskets,selectBasket} from '../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs';
import {applicationError,hardwareReadiness,readinessLabels} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';
import {hingeGeometry} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-mesh.mjs';
import {doorHinges,nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {fitAutomaticHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {plateAxes,approachGaps} from '../../backend/v2/cabinet_assets/planner/room-access.mjs';
const importer=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');

function cabinet(setting,internal=false,rotation=0){
 const f=kitchenFields(internal?'base-basket':'base-swing');
 if(internal){selectBasket(f,kitchenBaskets['115611']);f.basketCount=2;}
 f.depth=560;f.handle='118124';f.swing='left';f.hinge=setting.article;
 f.hingeSettings={'door-left':setting};
 const spec=kitchenSpec(f),b=buildCarcass(spec,{idPrefix:'qa',bodyMaterialId:'body',backMaterialId:'back'});
 const items=placeCarcass(b,{x:0,z:0,elevation_mm:0,rotation});
 for(const p of items)p.assistant_carcass={group_id:'qa',spec:b.spec};
 const leaf=items.find(i=>i.item_id.endsWith(':door-left'));
 return {spec,items,leaf};
}
test('Tool clearance uses only installed plate pilots, points into the box and rotates with the side',()=>{
 for(const angle of [0,90,180,270]){
  const {items}=cabinet({article:'71B3550',manual:true},false,angle);
  const room={width:5000,depth:3600,height:2700,setup_complete:true};
  const before=structuredClone(items),axes=plateAxes(items);
  assert.ok(axes.length>=4);
  const rows=approachGaps(items,room,items,axes,{diameter:0,tip:0});
  assert.equal(rows.length,axes.length);
  for(const row of rows){
   assert.match(row.kind,/Ответная планка/);
   assert.ok(row.gap>100&&row.gap<1100,String(row.gap));
   assert.match(row.part.item_id,/:left$/);
  }
  assert.deepEqual(items,before);
 }
});
test('Blum application changes only hinged fronts covering internal pullouts',()=>{
 const s={front:{hinges:{'door-left':{article:'71B3550'},'door-right':{article:'71B3550',manual:true}}},sections:1,drawerBanks:[{kind:'internal'}]};
 fitAutomaticHinges(s);
 assert.equal(s.front.hinges['door-left'].article,'71B7550');
 assert.equal(s.front.hinges['door-right'].article,'71B3550');
 s.drawerBanks[0].kind='external';fitAutomaticHinges(s);assert.equal(s.front.hinges['door-left'].article,'71B3550');
 for(const rotation of [0,90,180,270]){
  const {spec,items,leaf}=cabinet({article:'71B3550'},true,rotation);
  assert.equal(spec.front.hinges['door-left'].article,'71B7550');
  assert.equal(angleLimit(leaf),155);
  const result=hardwareReadiness({items});assert.deepEqual(result.issues,[]);assert.equal(result.mechanisms,3);
 }
});
for(const [article,plate] of [['75B1550','175H3100'],['71T6550','175H3100'],['71B7550','175H3100'],['71T0550','173L6100']])
 test('exact native hinge with separate plate '+article,()=>{
  const {items,leaf}=cabinet({article,manual:true,...(article==='71T0550'?{railWidth:40}:{})});
  const rows=nativeDoorHinges(leaf,items);
  assert.deepEqual(rows.map(r=>r.article),[article,plate,article,plate]);
  for(const p of rows)assert.ok(importer.includes(p.source_sha256)&&importer.includes(p.source_file));
  for(const part of ['body','cup','plate'])assert.ok(hingeGeometry(part==='plate'?plate:article,1,part).index.count>200);
  assert.deepEqual(hardwareReadiness({items}).issues,[]);
 });
test('unverified fronts remain editable but stop release, independently of pricing',()=>{
 assert.match(applicationError({article:'71T0550',railWidth:30},{thickness:18}),/4,5 мм/);
 assert.match(applicationError({special:{kind:'thin',thickness:16}},{}),/2 мм/);
 const {items}=cabinet({article:'71B3550',manual:true,special:{kind:'glass',thickness:6,material:'glass'}});
 const {issues}=hardwareReadiness({items});assert.match(issues[0].message,/CRISTALLO/);
 assert.equal(readinessLabels({items},issues,{complete:true})[2][2],'error');
 assert.equal(readinessLabels({items},[],{complete:false})[2][2],'ok');
});

test('a ninety-two degree limit is explicit and dry-run release does not mutate the cabinet',()=>{
 const {items,leaf}=cabinet({article:'71B7550',manual:true,limiter:true});
 assert.equal(angleLimit(leaf),92);
 const before=JSON.stringify(items);
 assert.deepEqual(hardwareReadiness({items}).issues,[]);
 assert.equal(before,JSON.stringify(items));
});
test('a manual selection cannot send a surrogate special door to BAZIS',()=>{
 for(const kind of ['glass','mirror','thin','fold']){
  const {items,leaf}=cabinet({article:'71B3550',manual:true,special:{kind,material:'mdf',thickness:12,main:'71B7550'}});
  assert.equal(hardwareReadiness({items}).issues[0].severity,'error');
  assert.throws(()=>nativeDoorHinges(leaf,items),/специального фасада/);
 }
});
test('a folding preview uses the selected main hinge but never exports only the first leaf',()=>{
 for(const [main,article,angle] of [['170','71T6550',170],['71B7550','71B7550',155]]){
  const {items,leaf}=cabinet({article:'71B3550',manual:true,special:{kind:'fold',thickness:18,material:'chipboard',main}});
  assert.equal(doorHinges(leaf,items)[0].article,article);
  assert.equal(angleLimit(leaf),angle);
  assert.throws(()=>nativeDoorHinges(leaf,items),/специального фасада/);
 }
});
test('a swing door limited by the left wall reports the required extra clearance',()=>{
 const {items,leaf}=cabinet({article:'75B1550',manual:true});
 const room={width:5000,depth:3600,height:2700,setup_complete:true};
 const shift=-room.width/2+leaf.width/2+1.5-leaf.x;
 for(const it of items)it.x+=shift;
 const result=hardwareReadiness({items,room});
 assert.ok(result.issues.some(i=>i.code==='swing'&&i.severity==='warning'&&/Стена D.+\d+ мм/.test(i.message)),
  JSON.stringify(result.issues));
});
test('a neighbouring obstacle blocks the door and unblocking fixes release',()=>{
 const {items,leaf}=cabinet({article:'75B1550',manual:true});
 const obstacle={item_id:'other',module_type:'cabinet',width:200,height:600,depth:160,
  name:'Стойка',x:leaf.x,z:leaf.z+200,elevation_mm:leaf.elevation_mm,rotation:0};
 assert.ok(hardwareReadiness({items:[...items,obstacle]}).issues.some(i=>i.code==='swing'&&i.severity==='error'));
 assert.deepEqual(hardwareReadiness({items}).issues,[]);
});
