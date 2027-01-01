import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {hkChoice,checkHKPart,hkParts} from '../../backend/v2/cabinet_assets/planner/hk-top.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

const cabinet=(width=800,height=400)=>kitchenSpec({...kitchenFields('wall-loft'),
 width,height,depth:340,swing:'left',elevation:1500,facadeGaps:{top:2,bottom:2},
 hk:{choice:'auto',gramsM2:12600,handleG:0}});
test('HK top · размер, мощность и зеркальные фрагменты на четырёх стенах',()=>{
 for(const [width,height,rotation,article] of [[600,300,0,'22K2301'],[800,400,90,'22K2501'],[900,460,180,'22K2701'],[1050,540,270,'22K2901']]){
  const spec=cabinet(width,height),idPrefix='unit',name='HK top';
  const position={x:-780,z:670,rotation,elevation_mm:1500};
  const items=placeCarcass(buildCarcass(spec,{idPrefix,name}),position)
   .map(p=>({...p,assistant_carcass:{spec,group_id:idPrefix,position,name}}));
  const door=items.find(p=>p.item_id==='unit:door-left');
  assert.deepEqual([door.width,door.height],[width-3,height-4]);
  assert.equal(hkChoice(spec).article,article);
  const fittings=globalThis.MF_BLANKS_NATIVE.hingeItems(items);
  assert.deepEqual(fittings.map(f=>f.loft_side),['left','right']);
  assert.notEqual(fittings[0].source_sha256,fittings[1].source_sha256);
  for(const f of fittings){
   assert.equal(f.article,article);
   assert.equal(f.position.y,1500+height-18);
   assert.equal(f.rotation,rotation);
   assert.ok(checkHKPart(f));
   assert.ok(!checkHKPart({...f,source_sha256:'other'}));
   assert.ok(!checkHKPart({...f,joined_panel_id:'next:door-left'}));
  }
  assert.throws(()=>hkParts({...door,height:height-9},items),/вручную/);
 }
});
test('HK top · масса ручки, неподходящие размеры, газлифт и ошибочный артикул',()=>{
 const s=cabinet();
 assert.equal(hkChoice(s).article,'22K2501');
 const change=(patch)=>({...s,kitchenHK:{...s.kitchenHK,...patch}});
 assert.equal(hkChoice(change({handleG:250})).article,'22K2701');
 assert.throws(()=>hkChoice(change({choice:'22K2901'})),/22K2501/);
 for(const invalid of [{depth:250},{width:1201},{height:201},{thickness:16},{shelves:1},
  {kitchenLiftArticle:'115816'},{front:{swing:'pair'}},{facadeGaps:{top:1}}]){
   assert.throws(()=>hkChoice({...s,...invalid}),/HK top/);
 }
 assert.throws(()=>hkChoice(change({gramsM2:50000,handleG:2500})),/диапазона/);
 assert.equal(hkChoice({}),null);
});
