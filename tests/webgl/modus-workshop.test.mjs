import test from 'node:test';
import assert from 'node:assert/strict';
import {frameWorkshop} from '../../backend/v2/cabinet_assets/planner/modus-workshop.mjs';
import {frameInfo,frameCodes,frameSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {frameSolids,hingeFace} from '../../backend/v2/cabinet_assets/planner/modus-swing.mjs';
import {angleLimit,clearanceSession,hingePose} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {openingCheck,kitchenOpeningReport} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const id='34ac57dd-9d80-4bdb-8f02-d77722a50064',room={width:4000,height:2700,depth:3600};
function cabinet(code,handle,rotation=0,kitchen=false){
 const pair={'door-left':frameSetting(code,handle),'door-right':frameSetting(code,handle)};
 const spec=kitchen?kitchenSpec({...kitchenFields('wall-vitrine'),light:'off',hingeSettings:pair}):
  wardrobeSpec({width:806,height:1003,depth:570,thickness:18,sections:1,sectionShelves:[1],back:true,
   front:{swing:'pair',offset:90,autoHinges:true,hinges:pair}});
 const position={x:0,z:0,rotation,elevation_mm:0};
 return placeCarcass(buildCarcass(spec,{idPrefix:id}),position)
  .map(it=>({...it,assistant_carcass:{spec,group_id:id,position}}));
}
const m1={style:'MZR 01',row:1,divs:[330]};
const door=(items,right=false)=>items.find(it=>it.item_id.endsWith(right?':door-right':':door-left'));
function swing(items,leaf=door(items),r=room){
 return clearanceSession(items,null,r,{id,degrees:()=>0}).swing(leaf,0,angleLimit(leaf));
}

test('Modus · all actual Blum axes, both hands, offsets from the long mitre points, square rails',()=>{
 for(const code of frameCodes){
  const list=cabinet(code),def=frameInfo(code);
  const [left,right]=[false,true].map(hand=>{
   const leaf=door(list,hand),axes=doorHinges(leaf,list).map(h=>h.position.y-leaf.elevation_mm);
   const p=frameWorkshop(code,def,leaf.width,leaf.height,hand,axes);
   assert.equal(p.mills.length,def.hingeStile.width>22?0:axes.length);
   for(const op of p.mills){
    assert.equal(op.part,+hand);
    assert.deepEqual([op.side.width,op.side.height,op.side.radius,op.rear.width],code==='MZ 07'?[11.9,52.5,3,14.1]:[10,42.1,5,16.5]);
   }
   for(const b of p.bores){
    assert.ok(b.point[0]>=0&&b.point[0]<=leaf.width&&b.point[1]>=0&&b.point[1]<=leaf.height);
    if(b.rim)assert.ok(b.depth>0&&b.dia<b.rim);
    if(b.kind==='blum')assert.equal(b.rim,code==='MZ 07'?0:7);
   }
   const cast=code.startsWith('MF 3'),square=code==='MF 60';
   assert.equal(p.fittings.length,square?6:4);
   const corners=p.bores.filter(b=>['corner','self'].includes(b.kind));
   assert.equal(corners.length,square?6:cast?16:8);
   assert.ok(corners.every(b=>b.reference===(cast||square)));
   if(cast)assert.ok(corners.some(b=>b.point[0]===(hand?def.end+20.5:400-def.end-20.5)));
   if(square)assert.ok(corners.every(b=>b.part>=2&&b.dia===4&&b.rim===7&&b.angle===80));
   return p;
  });
  const sort=(plan,mirror)=>plan.bores.map(b=>[b.dia,b.rim,Math.round((mirror?400-b.point[0]:b.point[0])*1000),...b.point.slice(1)]).sort();
  assert.deepEqual(sort(left,false),sort(right,true),code);
  assert.equal(swing(list).contact,null,code);
 }
});

test('Automatic hinge positions keep end machining clear even with a small requested offset',()=>{
 for(const [code,min] of [['MF 30',66],['MF 60',54],['MZ 07',57],['MZ 09',65],['MZ 02',52]]){
  const list=cabinet(code),leaf=door(list);
  leaf.assistant_carcass.spec.front.offset=50;
  const ys=doorHinges(leaf,list).map(h=>h.position.y-leaf.elevation_mm);
  assert.ok(ys.length>=2&&ys.every(y=>Math.min(y,leaf.height-y)>=min),code+' '+ys);
 }
});

test('MZS · real seats on both ends, six chamfers per eight bores, keep clear of the actual hinge',()=>{
 const divs=[200,400,720],def=frameInfo('MZ 13');
 const plan=frameWorkshop('MZ 13',def,400,1000,true,[90,500,910],divs);
 const rows=plan.bores.filter(b=>['rivet','peg','rail'].includes(b.kind));
 assert.equal(rows.length,24);
 assert.equal(rows.filter(b=>b.rim).length,18);
 assert.ok(rows.every(b=>b.rim===({peg:0,rivet:7.5,rail:8})[b.kind]));
 assert.deepEqual(rows.filter(b=>b.part===4).map(b=>b.point[0]),[62.5,71,337.5,329]);
 assert.throws(()=>frameWorkshop('MZ 13',def,400,1000,true,[90,430,910],divs),/петли/);
});

test('MZR · wall, rotated doors, real opening in the wall and project warnings agree',()=>{
 for(const rotation of [0,90,180,270]){
  const list=cabinet('MZ 01',m1,rotation),leaf=door(list);
  const axis=rotation%180?'depth':'width',tight={...room,[axis]:820};
  const hit=swing(list,leaf,tight);
  assert.match(hit.contact?.moving??'',/MZR 01/);
  assert.ok(hit.degrees>80&&hit.degrees<90);
  const wall=({0:'d',90:'a',180:'b',270:'c'})[rotation];
  const open={...tight,features:[{kind:'door',wall,width:2000,offset:950,height:2000,elevation:0}]};
  assert.equal(swing(list,leaf,open).contact,null);
  const check=openingCheck(leaf,null,list,tight,[],[]);
  assert.equal(check.collisions[0].degrees,hit.degrees);
  assert.ok(check.collisions[0].fix.extra>0);
  assert.equal(swing(list,door(list,true),tight).contact.moving,'Ручка MZR 01');
  assert.equal(swing(list).contact,null);
 }
});

test('Many parts in one group · handles hit only at their height, static and dynamic checks agree',()=>{
 const list=cabinet('MZ 01',m1),leaf=door(list);
 const at=(x,y,z)=>({item_id:id+':custom',module_type:'blank',blank_axis:'side',name:'Тестовая стойка',width:4,height:3,depth:5,
  x,z,elevation_mm:y,assistant_carcass:leaf.assistant_carcass});
 const part=at(leaf.x-leaf.width/2-24,leaf.elevation_mm+330,leaf.z+leaf.depth/2+331);
 const blocked=[...list,part];
 const hit=swing(blocked);
 assert.match(hit.contact?.obstacle??'',/Наполнение/);
 assert.equal(hit.contact.moving,'Ручка MZR 01');
 assert.ok(hardwareReadiness({items:blocked,room}).issues.some(i=>i.code==='swing'&&i.message.includes('MZR 01')));
 const lower={...part,elevation_mm:part.elevation_mm-30};
 assert.notEqual(swing([...list,lower]).contact?.moving,'Ручка MZR 01');
 const other={...part,item_id:'neighbor:side',assistant_carcass:{...part.assistant_carcass,group_id:'neighbor',name:'Пенал'}};
 assert.match(swing([...list,other]).contact.obstacle,/Пенал/);
 assert.equal(swing([...list,other]).contact.targetId,'neighbor:side');
 const shorter=cabinet('MZ 01',{...m1,style:'MZR 02'});
 const first90=clearanceSession([...shorter,part],null,room,{id,degrees:()=>0}).swing(door(shorter),0,90);
 assert.equal(first90.contact,null);
 assert.ok(hit.degrees<90&&swing([...shorter,part]).degrees>90);
});

test('MZ 13-01 · the 250 mm grip does not move the hinge pivot or extend beyond its centre band',()=>{
 const list=cabinet('MZ 13-01',{style:'MZ 13-01',center:320});
 for(const hand of [false,true]){
  const leaf=door(list,hand);
  const grip=frameSolids(leaf).find(b=>b.label==='Ручка MZ 13-01');
  assert.deepEqual([grip.lo[1],grip.hi[1]],[195,445]);
  assert.ok(Math.abs(hingeFace(leaf)+leaf.depth/2-20.4)<.001);
  const p=hingePose(leaf,90);
  assert.equal(Math.sign(p.a),hand?1:-1);
 }
 const clean=JSON.parse(JSON.stringify(list));
 assert.equal(swing(clean).contact,null);
});

test('Kitchen · a second cabinet, warning and no remaining warning after moving it away',()=>{
 const list=cabinet('MZ 01',m1,0,true),leaf=door(list);
 const blocker={item_id:'other:left',name:'Пенал',module_type:'blank',blank_axis:'side',width:30,height:1200,depth:150,
  x:leaf.x,z:leaf.z+110,elevation_mm:leaf.elevation_mm,assistant_carcass:{group_id:'other',spec:{}}};
 const report=it=>kitchenOpeningReport([...list,it],room,()=>null);
 assert.ok(report(blocker).hits.some(h=>h.id===leaf.item_id&&h.text.includes('Пенал')));
 assert.equal(report({...blocker,z:leaf.z+1000}).hits.length,0);
});
