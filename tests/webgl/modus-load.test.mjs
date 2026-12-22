import test from 'node:test';
import assert from 'node:assert/strict';
import {allFrameCodes,framePlan,frameInfo} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {frameLoad,loadSummary} from '../../backend/v2/cabinet_assets/planner/modus-load.mjs';
import {factoryAxes} from '../../backend/v2/cabinet_assets/planner/modus-factory.mjs';
import {productionSheet,framePages} from '../../backend/v2/cabinet_assets/planner/modus-production.mjs';
import {trialSheet,detailSheet} from '../../backend/v2/cabinet_assets/planner/modus-details.mjs';

test('Blum · evaluate height and weight together, flag a weighed sample without moving axes',()=>{
 const def=frameInfo('MZ 01');
 for(const [h,m,n] of [[750,6,2],[751,5,3],[1500,12,3],[1501,8,4],[2000,17,4],[2001,10,5],[2200,22,5]]){
  const plan=framePlan('MZ 01',340,h,false,m);
  assert.equal(plan.count,n);
  assert.equal(plan.load.mass,m);
 }
 const w=frameLoad(def,720,3,1,6.001,2);
 assert.equal(w.required,3);assert.equal(w.state,'over');
 assert.match(w.advice,/3/);assert.match(loadSummary(w),/превышение/);
 assert.equal(frameLoad(def,720,3,1,1,2).mass,4);
 assert.equal(frameLoad(def,720,3,1,5.4,2).state,'near');
 assert.throws(()=>framePlan('MZ 01',330,720,false,22.01),/Разделите/);
 assert.throws(()=>framePlan('MZ 01',330,720,false,NaN));
});

test('Complete rail and glass totals are mirror invariant, manual weight cannot be lost in production',()=>{
 const handle={style:'MZR 02',row:2,divs:[260,570]};
 for(const right of [false,true]){
  const p=framePlan('MZ 01',430,1000,right,null,handle);
  assert.ok(Math.abs(p.load.glassKg-400*950*.00001)<1e-8);
  assert.equal(p.load.profileKg,[...p.bars,...p.rails].reduce((v,b)=>v+b.area*b.length,0)*.0000027);
  const c={code:'MZ 01',width:430,height:1000,axes:[90,400,700,910],right,handle,massKg:13};
  const r=productionSheet(c);
  assert.equal(r.load.mass,13);
  assert.equal(r.load.count,4);
  assert.throws(()=>productionSheet({...c,axes:[90,400,910]}));
  const svg=detailSheet(r);
  for(const key of ['MZS 01','17,5','MZR 02','Ось от низа 570','Вылет 15','От левой грани '+(right?19:331)])assert.ok(svg.includes(key),key);
  assert.throws(()=>trialSheet(r));
 }
 const p=framePlan('MZ 13-01',420,1200,false);
 assert.equal(p.load.profileKg,p.bars.reduce((sum,b)=>sum+b.length*b.area,p.handle.area*250)*.0000027);
});

test('Limits belong to a frame or set. Extra hinges cannot override a profile limit',()=>{
 for(const [code,m] of [['MF 10',35],['MF 22',20],['MF 30',20],['MF 35',20],['MF 70',40]]){
  const p=framePlan(code,420,720,false,m);
  assert.equal(p.load.limit,m);
  assert.throws(()=>framePlan(code,420,720,false,m+.01),/Разделите/);
  const actual=frameLoad(p.def,720,2,1,m+.01,p.count);
  assert.equal(actual.state,'over');assert.equal(actual.required,null);
  assert.doesNotMatch(actual.advice,/добавить петлю/);
 }
 const w=framePlan('MF 50',420,2100).load;
 assert.equal(w.limit,null);assert.equal(w.state,'unknown');assert.equal(w.remaining,null);
 assert.match(w.advice,/запросите/);
});

test('A3 · both hands, sample cards only for special supports, separate from QR and no assumed measurements',()=>{
 for(const code of allFrameCodes)for(const right of [true,false]){
  const def=frameInfo(code),height=code==='MF 50'?2100:code==='MF 70'?1860:720;
  const axes=def.factory?factoryAxes(def,height):[90,630];
  const r=productionSheet({code,width:440,height,right,axes});
  const pages=framePages(r),qr=framePages(r,{qr:true});
  assert.equal(pages.length,qr.length+Number(!!def.factory));
  assert.equal(qr.at(-1),detailSheet(r));
  assert.doesNotMatch(qr.join(''),/Карта проверки петель/);
  assert.match(qr.at(-1),/Петель в модели/);
  if(def.factory){
   assert.match(pages.at(-1),/Карта проверки петель/);
   assert.match(pages.at(-1),/Пробная сборка/);
   assert.match(pages.at(-1),/Подпись/);
   assert.match(trialSheet(r,{sample:true}),/ОБРАЗЕЦ/);
   const detail={'MF 10':'160 × 80 × 18','MF 20':'MF 20','MF 50':'1684','MF 70':'15,2 × 75'};
   assert.ok(qr.at(-1).includes(detail[def.factory]));
  }
  if(def.grip){
   assert.ok(qr.at(-1).includes('Стойка '+def.freeStile.sku),code);
   assert.match(qr.at(-1),/250/);
   if(code!=='MZ 13-01')assert.doesNotMatch(qr.at(-1),/MZ 13-01/);
  }
  if(code==='MZ 13-01')assert.match(qr.at(-1),right?/ручка слева/:/ручка справа/);
  assert.doesNotMatch(pages.join(''),/undefined|NaN|Infinity|<script/);
 }
});
