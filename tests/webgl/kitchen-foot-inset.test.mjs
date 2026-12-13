import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {kitchenFields,kitchenSpec,kitchenModels,kitchenFeet} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {footPlan,nativeFeet,panelFeet} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {turn} from '../../backend/v2/cabinet_assets/planner/decor-feet.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {kitchenLegs,PRODUCTION_MODELS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const base=(id='base-swing',options={})=>kitchenSpec({...kitchenFields(id),...options});
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);

test('lower kitchen models place outside axes 50 mm from the two cabinet sides, including rotated exports',()=>{
 for(const {id} of kitchenModels.filter(m=>m.id.startsWith('base-'))){
  const spec=base(id),w=spec.width,edge=w/2-50;
  for(const rotation of [0,90,180,270]){
   const bottom={module_type:'blank',item_id:'k:bottom',x:340,z:-915,elevation_mm:100,width:w,rotation,
     assistant_carcass:{group_id:'k',position:{elevation_mm:100},spec}};
   const feet=panelFeet(bottom),rows=nativeFeet([bottom]);
   assert.deepEqual(feet.map(f=>f.x),[-edge,-edge,...(w>800?[0,0]:[]),edge,edge],id);
   assert.equal(rows.length,feet.length);
   for(const [index,row] of rows.entries()){
    const local=localPoint({x:row.position.x-bottom.x,z:row.position.z-bottom.z},rotation);
    close(local.x,feet[index].x);close(local.z,feet[index].z);
   }
  }
 }
});

test('each kitchen support uses the axis of its foot, preserving the original depth and centre supports',()=>{
 for(const leg of kitchenFeet)for(const width of [600,800,801]){
  const spec=base('base-swing',{feet:leg.article,width,swing:'pair'});
  const plain=footPlan({...spec,kitchenModel:undefined}),rows=footPlan(spec);
  assert.deepEqual(rows.map(f=>f.z),plain.map(f=>f.z));
  const decor=leg.category==='decor';
  assert.equal(rows.length,width<=800?4:decor?5:6);
  for(const row of rows){
   if(row.centre||!decor&&row.x===0){assert.equal(row.x,0);continue;}
   const axis=row.x+(decor?turn(leg.sole,row.yaw)[0]:0);
   close(width/2-Math.abs(axis),50);
  }
 }
 const other=base('tall-cargo');
 assert.deepEqual(footPlan(other),footPlan({...other,kitchenModel:undefined}));
 const spec=base();assert.deepEqual(footPlan({...spec,feet:{...spec.feet,heightMm:110}}),[]);
 assert.deepEqual(footPlan({width:600}),[]);
});

test('narrow cargo keeps four supports without overlapping real pads and clears the stagger when widened',()=>{
 for(const leg of kitchenFeet.filter(f=>f.plinth)){
  const spec=base('base-cargo',{feet:leg.article});
  for(const width of [150,151,200]){
   const feet=footPlan({...spec,width});
   assert.deepEqual(feet.map(f=>f.x+width/2),[50,50,width-50,width-50]);
   assert.equal(new Set(feet.map(f=>f.z)).size,width<200?4:2);
   for(const [i,p] of feet.entries())for(const q of feet.slice(i+1)){
    assert.ok(Math.abs(p.x-q.x)>=58||Math.abs(p.z-q.z)>=(leg.radius===45?73.9:57.2),leg.article);
   }
  }
 }
 const shallow={...base('base-cargo'),width:150,depth:220};
 assert.throws(()=>footPlan(shallow),/не хватает [0-9.]+ мм по глубине/);
});

function stock(width,corner=false){
 const [id,p]=Object.entries(PRODUCTION_MODELS).find(([,p])=>p.tier==='base'&&(corner?!!p.corner:!!p.cargo));
 return kitchenLegs({item_id:'legacy',module_type:'base_cabinet',bazis_id:id,bazis_sha256:p.source_sha256,width,depth:510});
}

test('ready-made kitchen models retain the two outer axes and existing central columns',()=>{
 for(const [id,p] of Object.entries(PRODUCTION_MODELS).filter(([,p])=>p.tier==='base')){
  const w=p.corner?1000:p.cargo?150:600;
  const legs=kitchenLegs({item_id:id,bazis_id:id,bazis_sha256:p.source_sha256,width:w,depth:510,module_type:'base_cabinet'});
  if(!legs.length)continue;
  const xs=legs.map(leg=>leg.position.x+w/2).sort((a,b)=>a-b);
  assert.deepEqual(xs.slice(0,2),[50,50]);
  assert.deepEqual(xs.slice(-2),[w-50,w-50]);
  assert.equal(new Set(legs.map(leg=>leg.position.z)).size,w===150?4:2);
 }
});

const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const importer=vm.createContext({require:createRequire(import.meta.url),process,console,historyOperations:{RegisterObjectChanging(){}}});
vm.runInContext(source.slice(0,source.lastIndexOf('(function main()')),importer);

test('native VOLPATO and CAMAR feet move as complete blocks in local coordinates and are checked after placement',()=>{
 const origin={x:31,y:0,z:0};
 for(const w of [150,600,1000]){
  const xs=w===1000?[104,520,936]:w===150?[54,106]:[44,556];
  const root={ToGlobal:({x,y,z})=>({x:200-z,y,z:x+71}),ToObject:({x,y,z})=>({x:z-71,y,z:200-x})};
  const parts=xs.flatMap(x=>[77,450].map(z=>({
   Name:w===600?'Опора кухонная_CAMAR, H=100 мм., левая':'1031 Ножка пластиковая , высота 100 мм. клипса ДСП',
   p:{x:x+origin.x,y:100,z},ToGlobal(){return root.ToGlobal(this.p);},
   TranslateGCS(v){this.p.x+=v.z;this.p.z-=v.x;this.p.y+=v.y;}
  })));
  root.AsList=()=>({Count:1,Objects:[{Count:parts.length,Objects:parts.slice().reverse()}]});
  const frame={min:origin,size:{x:w}},item={name:'Base',construction:{kitchen:{},legs:stock(w,w===1000)}};
  assert.equal(importer.fitKitchenLegs(root,item,frame,[]).length,0);
  item.construction.foot_side_mm=50;
  const checks=importer.fitKitchenLegs(root,item,frame,[]);
  assert.equal(checks.length,4);
  assert.deepEqual(parts.map(o=>o.p.x-origin.x),[50,50,...(w===1000?[520,520]:[]),w-50,w-50]);
  assert.deepEqual(parts.slice(-2).map(o=>o.p.z),w===150?[157,370]:[77,450]);
  for(const check of checks)assert.ok(importer.verifyKitchenLeg(check).verified);
  parts[0].p.x+=1;
  assert.throws(()=>importer.verifyKitchenLeg(checks[0]),/привязка опоры/);
  parts.pop();
  assert.throws(()=>importer.fitKitchenLegs(root,item,frame,[]),/определить опоры/);
 }
});
