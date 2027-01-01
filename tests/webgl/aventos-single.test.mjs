import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {singleChoice,singleValid,singlePose} from '../../backend/v2/cabinet_assets/planner/aventos-single.mjs';
import {angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
const cabinet=(family,height,width=900,extra={})=>kitchenSpec({...kitchenFields('wall-loft'),
 width,height,depth:340,swing:'left',elevation:1500,facadeGaps:{top:2,bottom:2,side:1.5,between:4},
 single:{choice:'auto',gramsM2:12600,handleG:0,family,...extra}});
const parts=(spec,rotation=0)=>placeCarcass(buildCarcass(spec,{idPrefix:'unit',name:'Blum top'}),
 {x:100,z:670,rotation,elevation_mm:1500}).map(p=>({...p,assistant_carcass:{spec,group_id:'unit'}}));
const liftItems=items=>globalThis.MF_BLANKS_NATIVE.hingeItems(items);
test('HS и HL top · комплект, зазоры, стабилизатор и четыре поворота',()=>{
 for(const [family,h,lift,arm,z] of [['HS',350,'22S2201','22S3501',195],['HS',520,'22S2501','22S3501',195],
  ['HS',800,'22S2801','22S3501',195],['HL',300,'22L2201','22L3201',113],['HL',340,'22L2201','22L3501',153],
  ['HL',390,'22L2501','22L3801',203],['HL',580,'22L2501','22L3901',256]]){
  const s=cabinet(family,h),q=singleChoice(s),hl=family==='HL';
  assert.deepEqual([q.lift,q.arm,q.z,q.bar],[lift,arm,z,hl?749:null]);
  for(const rotation of [0,90,180,270]){
   const items=parts(s,rotation),rows=liftItems(items),face=items.find(m=>m.blank_axis==='front');
   assert.deepEqual([items.length,face.width,face.height,angleLimit(face)],[6,897,h-4,90]);
   assert.deepEqual(rows.map(m=>m.article),hl?[lift,arm,'22Q1076U']:[lift,arm]);
   for(const row of rows){
    assert.equal(row.rotation,rotation);assert.equal(row.lift_opening,864);
    assert.ok(singleValid(row));
    assert.ok(!singleValid({...row,source_sha256:'other'}));
    assert.ok(!singleValid({...row,second_post_id:'other:right'}));
   }
   face.height--;
   assert.throws(()=>liftItems(items));
  }
  const closed=singlePose(s,0),open=singlePose(s,90);
  assert.ok(Math.abs(closed.dy)+Math.abs(closed.dz)<.001);
  if(hl){
   assert.equal(open.pitch,0);assert.ok(Math.abs(open.dy-q.b)<.001&&Math.abs(open.dz-q.a)<.001);
  }else assert.ok(open.pitch<0&&open.dy>100);
 }
});
test('Замена артикула, масса, высота и ширина',()=>{
 assert.equal(singleChoice(cabinet('HL',500,750,{choice:'22L3801'})).z,203);
 assert.equal(singleChoice(cabinet('HL',500,750,{choice:'22L3901'})).z,256);
 assert.equal(singleChoice(cabinet('HL',500,750)).bar,599);
 assert.equal(singleChoice(cabinet('HS',520,750,{choice:'22S2201'})).lift,'22S2201');
 assert.throws(()=>singleChoice(cabinet('HS',520,750,{choice:'22L3501'})));
 assert.throws(()=>singleChoice(cabinet('HL',300,750,{choice:'22L3501'})));
 assert.throws(()=>singleChoice(cabinet('HL',581)));
 assert.throws(()=>singleChoice(cabinet('HS',800,1200,{gramsM2:21000,handleG:1000})));
 assert.throws(()=>singleChoice({...cabinet('HS',650),depth:263}));
});
