import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {hfChoice,checkHFPart} from '../../backend/v2/cabinet_assets/planner/hf-top.mjs';
import {hingePose,angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

const cabinet=(width=900,height=720,hf={})=>kitchenSpec({...kitchenFields('wall-loft'),
 width,height,depth:340,swing:'left',elevation:1500,facadeGaps:{top:2,bottom:2,side:1.5,between:4},
 hf:{choice:'auto',gramsM2:12600,handleG:0,...hf}});
const parts=(spec,rotation=0)=>placeCarcass(buildCarcass(spec,{idPrefix:'unit',name:'HF top'}),
 {x:100,z:670,rotation,elevation_mm:1500}).map(p=>({...p,assistant_carcass:{spec,group_id:'unit'}}));
test('HF top · четыре монтажных варианта и четыре поворота',()=>{
 for(const [w,h,series,arm,article,count] of [[1080,480,0,'22F3201','22F2501',2],[1000,520,1,'22F3201','22F2501',2],
   [900,600,2,'22F3501','22F2501',2],[900,839,2,'22F3501','22F2501',2],[1100,900,3,'22F3901','22F2801',3]]){
  const spec=cabinet(w,h),r=hfChoice(spec);
  assert.deepEqual([r.series,r.arm,r.article,r.count],[series,arm,article,count]);
  for(const rotation of [0,90,180,270]){
   const items=parts(spec,rotation),rows=globalThis.MF_BLANKS_NATIVE.hingeItems(items);
   const fronts=items.filter(v=>v.blank_axis==='front').sort((a,b)=>a.elevation_mm-b.elevation_mm);
   assert.equal(fronts.length,2);
   assert.equal(fronts[0].height,(h-8)/2);
   assert.equal(fronts[1].elevation_mm-fronts[0].elevation_mm-fronts[0].height,4);
   assert.ok(fronts.every(p=>p.width===w-3&&angleLimit(p)===88));
   assert.equal(rows.length,2*count+4);
   assert.equal(rows.filter(p=>p.article===article).length,2);
   assert.equal(rows.filter(p=>p.article===arm).length,2);
   for(const p of rows){
    assert.equal(p.rotation,rotation);assert.ok(checkHFPart(p));
    assert.ok(!checkHFPart({...p,source_sha256:'other'}));
    assert.ok(!checkHFPart({...p,joined_panel_id:'x:door-left'}));
   }
   fronts[0].height-=1;
   assert.throws(()=>globalThis.MF_BLANKS_NATIVE.hingeItems(items),/HF top/);
  }
 }
});
test('HF top · общая ось петли остаётся на месте стыка при подъёме',()=>{
 const [up,low]=parts(cabinet()).filter(p=>p.blank_axis==='front').sort((a,b)=>b.elevation_mm-a.elevation_mm);
 for(let a=0;a<=88;a+=2){
  const point=(p,y)=>{
   const {pitch:t,dy,dz}=hingePose(p,a);
   return [p.elevation_mm+dy+y*Math.cos(t)+9*Math.sin(t),p.z+dz+y*Math.sin(t)-9*Math.cos(t)];
  };
  const b=point(up,-2),c=point(low,low.height+2);
  assert.ok(Math.hypot(b[0]-c[0],b[1]-c[1])<1e-6);
 }
});
test('HF top · мощность двух фасадов, ручка и неподходящие размеры',()=>{
 const s=cabinet();
 assert.ok(Math.abs(hfChoice(s).mass-897*712*12600/1e9)<1e-8);
 assert.equal(hfChoice(cabinet(1000,880)).article,'22F2501');
 assert.equal(hfChoice(cabinet(1000,880,{handleG:600})).article,'22F2801');
 assert.equal(hfChoice(cabinet(1200,720)).count,3);
 assert.throws(()=>hfChoice(cabinet(900,720,{choice:'22F2801'})),/22F2501/);
 for(const patch of [{width:1201},{height:479},{height:1201},{shelves:1},{depth:263},{thickness:16},{kitchenHK:{}},{kitchenLiftArticle:'115816'},
   {facadeGaps:{...s.facadeGaps,between:3}},{kitchenHF:{...s.kitchenHF,gramsM2:50000}}])assert.throws(()=>hfChoice({...s,...patch}),/HF top/);
 assert.equal(hfChoice(cabinet(600,480)).article,'22F2201');
 for(const rotation of [0,90,180,270]){
  const rows=globalThis.MF_BLANKS_NATIVE.hingeItems(parts(cabinet(600,480),rotation));
  assert.equal(rows.length,6);
  assert.deepEqual(rows.filter(v=>v.hf_generated==='22F2201').map(v=>v.hf_part),['arm0_left','arm0_right']);
  assert.ok(rows.every(v=>checkHFPart(v)&&v.rotation===rotation));
 }
 assert.throws(()=>hfChoice(cabinet(300,480)),/1350/);
});
