import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {singleChoice} from '../../backend/v2/cabinet_assets/planner/aventos-single.mjs';
import {angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
const cabinet=(family,height,width=900,extra={})=>kitchenSpec({...kitchenFields('wall-loft'),
 width,height,depth:340,swing:'left',elevation:1500,facadeGaps:{top:2,bottom:2,side:1.5,between:4},
 single:{choice:'auto',gramsM2:12600,handleG:0,family,...extra}});
const parts=(spec,rotation=0)=>placeCarcass(buildCarcass(spec,{idPrefix:'unit',name:'Blum top'}),
 {x:100,z:670,rotation,elevation_mm:1500}).map(p=>({...p,assistant_carcass:{spec,group_id:'unit'}}));
const liftItems=items=>globalThis.MF_BLANKS_NATIVE.hingeItems(items);
import {compactValid} from '../../backend/v2/cabinet_assets/planner/aventos-compact.mjs';
test('HK-S, HK-XS, HKi · пересчёт комплектов и сторон при смене габаритов и повороте шкафа',()=>{
 for(const [family,w,h,side,lift,n] of [
  ['HK-S',400,260,'auto','20K2A01.02',4],['HK-S',600,300,'auto','20K2C01.02',4],['HK-S',800,380,'auto','20K2E01.02',4],
  ['HK-XS',400,300,'left','20K1101',5],['HK-XS',600,300,'right','20K1301',5],
  ['HK-XS',850,380,'auto','20K1501',5],['HK-XS',1000,490,'auto','20K1501',10],
  ['HKi',400,300,'auto','24K2300',0],['HKi',600,400,'auto','24K2500',0],
  ['HKi',850,460,'auto','24K2700',0],['HKi',1000,570,'auto','24K2800',0]]){
  const spec=cabinet(family,h,w,{side}),fit=singleChoice(spec);
  assert.equal(fit.lift,lift);
  if(side==='right'||side==='left')assert.deepEqual(fit.sides,[side]);
  for(const rotation of [0,90,180,270]){
   const items=parts(spec,rotation),rows=liftItems(items),face=items.find(m=>m.blank_axis==='front');
   assert.deepEqual([face.width,face.height,angleLimit(face),rows.length],[w-3,h-4,fit.limit,n]);
   if(n)assert.equal(rows[0].article,lift);
   for(const a of rows){
    assert.equal(a.rotation,rotation);assert.ok(compactValid(a));
    for(const bad of [{source_sha256:'other'},{article:'bad'},{elastic_resize:true},{host_blank_id:'other:left'},{rotation:15}]){
     assert.ok(!compactValid({...a,...bad}));
    }
   }
  }
 }
});
test('Замена по артикулу учитывает массу ручки, размер врезки и диапазон усилия',()=>{
 const f=(params={})=>singleChoice(cabinet('HK-XS',300,600,params));
 assert.equal(f({choice:'20K1101'}).lift,'20K1101');
 assert.equal(f({handleG:250}).lift,'20K1501');
 assert.throws(()=>f({choice:'20K1501'}));
 assert.throws(()=>singleChoice({...cabinet('HKi',400,600),depth:270}));
 assert.throws(()=>singleChoice(cabinet('HK-S',300,600,{side:'left'})));
 assert.throws(()=>singleChoice(cabinet('HK-S',300,600,{choice:'20K1101'})));
});
