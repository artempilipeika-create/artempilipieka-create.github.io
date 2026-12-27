import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {frameSetting,framePlan} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {frameReview} from '../../backend/v2/cabinet_assets/planner/wardrobe-frame-review.mjs';
import {footPlan} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {clearanceSession,angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';

const id='3b4c4804-3abe-420e-b0ff-519483511056',key='door-left';
const position={x:0,z:-1200,rotation:0,elevation_mm:0},room={width:3600,depth:3300,height:2700};
function fixture(glass,gap,article='86502',overallHeight=2000,settings={}){
 const frame=()=>frameSetting('MF 60',undefined,{glass:[glass],finish:'A25',mount:'overlay'});
 const spec=wardrobeSpec({...newWardrobe(),width:1000,overallWidth:1000,overallHeight,
  depth:glass?573.5:579,sections:2,sectionShelves:[5,2],clearLayout:true,
  feet:{article,front:80,rear:60,...(gap==null?{}:{floorGapMm:gap})},
  front:{swing:'pair',offset:90,...settings,...(glass?{hinges:{'door-left':frame(),'door-right':frame()}}:{})}});
 const built=buildCarcass(spec,{idPrefix:id});
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:{spec,group_id:id,position}}));
 const leaves=items.filter(it=>it.blank_axis==='front');
 const swing=leaf=>clearanceSession(items,null,room,{id,degrees:()=>0,audit:true}).swing(leaf,0,angleLimit(leaf));
 return {spec,built,items,leaves,swing};
}
for(const glass of [null,'fluted'])test('hinged wardrobe · unchanged plinth and half joints · '+(glass||'board'),()=>{
 const a=fixture(glass),b=fixture(glass,10);
 assert.equal(a.spec.feet.floorGapMm,undefined);
 assert.deepEqual(footPlan(a.spec),footPlan(b.spec));
 assert.equal(footPlan(b.spec).length,6);
 const body=caseData=>caseData.items.filter(it=>it.blank_axis!=='front').map(it=>[it.item_id,it.width,it.height,it.depth,it.x,it.z,it.elevation_mm]);
 assert.deepEqual(body(a),body(b));
 for(const c of [a,b]){
  assert.equal(c.spec.height,1900);
  assert.equal(c.leaves.length,2);
  const [l,r]=c.leaves;
  assert.equal(Math.abs(r.x-l.x)-l.width,3);
  for(const d of c.leaves){
   assert.deepEqual([d.width,d.height,d.elevation_mm],[497,c===a?1897:1988.5,c===a?101.5:10]);
   assert.equal(d.height+d.elevation_mm,1998.5);
   const sweep=c.swing(d);
   assert.equal(sweep.contact,null);
   assert.equal(sweep.degrees,glass?110:105);
  }
  if(glass){
   const {plan}=frameReview(c.spec,key,l.width,l.height);
   assert.equal(plan.glass.width,431);
   assert.equal(plan.glass.height,c===a?1891:1982.5);
   assert.equal(plan.load.glassKg,431*plan.glass.height*.00001);
   assert.match(wardrobeDrawing(c.built,'fronts').svg,/data-fluted="vertical"/);
  }
 }
 b.leaves[0].elevation_mm=0;
 assert.equal(b.swing(b.leaves[0]).contact.obstacle,'Пол');
 b.leaves[0].elevation_mm=10;
 b.items.find(it=>it.item_id===id+':plinth').z=b.leaves[0].z;
 assert.ok(b.swing(b.leaves[0]).contact);
});
test('floor datum follows the foot and floor offset, never the seam at the top',()=>{
 assert.equal(fixture(null,12.5).leaves[0].height,1986);
 assert.equal(fixture(null,10,'107270').leaves[0].height,1988.5);
 assert.equal(fixture(null,null,'107270').leaves[0].height,1877);
 for(const gap of [0,-5,97,5.2])assert.throws(()=>fixture(null,gap));
 assert.equal(frameReview(fixture('clear').spec,key,497,1897),null);
});
test('MF 60 · limits, glass stock, measured load and mirrored stiles',()=>{
 const {spec}=fixture('fluted',10);
 const h=spec.front.hinges[key];
 const plan=framePlan('MF 60',497,1896);
 assert.deepEqual([plan.glass.width,plan.glass.height],[431,1890]);
 assert.deepEqual(plan.bars.map(b=>b.sku),['MF 62','MF 61','MF 60','MF 60']);
 assert.equal(framePlan('MF 60',550,2500,true).bars[0].sku,'MF 61');
 assert.throws(()=>framePlan('MF 60',550.5,2500));
 assert.throws(()=>framePlan('MF 60',550,2500.5));
 assert.throws(()=>fixture('fluted',10,'86502',2540),/2500/);
 assert.equal(frameReview(spec,key,497,2010).long,true);
 spec.front.leafWeights={[key]:{width:497,height:1988.5,article:h.article,finish:'A25',glass:'fluted',kg:12}};
 assert.equal(frameReview(spec,key,497,1988.5).kg,12);
 assert.equal(frameReview(spec,key,497,1988).kg,null);
 for(const kg of [7,23]){
  spec.front.leafWeights[key].kg=kg;
  assert.throws(()=>frameReview(spec,key,497,1988.5));
 }
});

test('MF 60 overlay · technical card only, not a global gap',()=>{
 const settings={mf60GapMm:2,mf60Light:70};
 for(const glass of ['fluted','fluted-bronze','fluted-graphite']){
  for(const gap of [null,10]){
   const c=fixture(glass,gap,'86502',2000,settings);
   const [l,r]=c.leaves;
   assert.equal(Math.abs(r.x-l.x)-l.width,4);
   assert.deepEqual([l.width,l.height,l.elevation_mm],[496,gap?1988:1896,gap??102]);
   const review=frameReview(c.spec,key,l.width,l.height);
   assert.equal(review.light,70);
   assert.equal(review.plan.glass.width,430);
   assert.match(review.note,/Рёбра вертикально/);
   assert.equal(c.swing(l).contact,null);
  }
 }
 const board=fixture(null,null,'86502',2000,settings).leaves[0];
 assert.deepEqual([board.width,board.height],[497,1897]);
});
test('Wardrobe sweep against walls, fillers, open neighbouring cabinets and low fixings',()=>{
 for(const glass of [null,'fluted'])for(const gap of [null,10]){
  const c=fixture(glass,gap);
  const leaf=c.leaves[0];
  const check=(extra,r=room)=>clearanceSession([...c.items,...extra],null,r,{id,degrees:()=>0}).swing(leaf,0,angleLimit(leaf));
  const contact=check([],{...room,width:1000});
  assert.match(contact.contact?.obstacle??'',/Стена/);
  const obstacle={item_id:'neighbor:trim-left',module_type:'blank',blank_axis:'side',name:'Фальшпланка',
   x:-390,z:-600,elevation_mm:0,rotation:0,width:36,height:2100,depth:100};
  assert.ok(check([obstacle]).contact);
  const side={...obstacle,item_id:'neighbor:left',name:'Корпус',assistant_carcass:{group_id:'neighbor',spec:c.spec}};
  assert.ok(check([side]).contact);
  const toe={...side,height:50};
  assert.equal(!!check([toe]).contact,!!gap);
 }
});
