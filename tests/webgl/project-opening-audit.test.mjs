import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {auditOpenings} from '../../backend/v2/cabinet_assets/planner/opening-audit.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {ProjectSafety} from '../../backend/v2/cabinet_assets/planner/project-safety.mjs';
const room={width:4800,depth:3500,height:2600};
function fixture(rotation){
 const f={...newWardrobe(),width:800,overallWidth:800,overallHeight:2200,front:{swing:'pair',offset:90},
  depth:600,sectionShelves:[1],clearLayout:true,shelfLevels:[[{mode:'floor',mm:720}]],
  drawerBanks:[{kind:'internal',layout:'equal',gap:15,railFamily:'ball',faces:Array.from({length:3},()=>({height:null}))}]};
 const b=buildCarcass(wardrobeSpec(f),{idPrefix:'saved'}),position={x:0,z:0,elevation_mm:0,rotation};
 const meta={name:'Модуль 3',group_id:'saved',spec:b.spec,position};
 const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:meta}));
 const stop={item_id:'other',module_type:'blank',elevation_mm:0,...worldPoint({x:0,z:560},rotation),rotation,depth:20,height:600,width:80,name:'Стойка'};
 return {items,stop};
}
test('An installed wardrobe checks both doors and each drawer even with standard hinges',()=>{
 for(const a of [0,90,180,270]){
  const {items,stop}=fixture(a);
  const open=auditOpenings({room,items});
  assert.equal(open.rows.length,5);assert.deepEqual(open.issues,[]);
  const scene={room,items:[...items,stop]},before=structuredClone(scene);
  const result=auditOpenings(scene);
  assert.equal(result.rows.filter(r=>r.obstacleId==='other').length,3);
  assert.equal(result.issues.length,3);
  for(const issue of result.issues){
   assert.match(issue.message,/Шуфляда/);
   assert.match(issue.message,/Проверьте ширину ниши/);
   assert.equal(issue.name,'Модуль 3');
   assert.ok(items.some(i=>i.item_id===issue.itemId));
  }
  assert.deepEqual(scene,before);
 }
});
test('Checking a partial export retains obstacles outside the selected product',()=>{
 const {items,stop}=fixture(0);
 const project={bridge:{state:()=>({room,items:[...items,stop]})},report:()=>({issues:[]})};
 const check=sel=>ProjectSafety.prototype.productionReview.call(project,{items:sel});
 assert.deepEqual(check([stop]),{motions:[],issues:[]});
 assert.equal(check(items).motions.length,5);
 assert.equal(check(items).issues.filter(i=>i.code==='opening-motion').length,3);
});
