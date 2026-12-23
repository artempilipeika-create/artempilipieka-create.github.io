import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../../backend/v2/cabinet_assets/planner/furniture-core.js';
import {paPlan,paLayout,paMove,paNative,paDistribute} from '../../backend/v2/cabinet_assets/planner/pa02-plan.mjs';
import {paDefault,paLevels,paGaps,paSetGap,paEven,paCopy,paElement} from '../../backend/v2/cabinet_assets/planner/pa02-fill.mjs';
import {buildPA02} from '../../backend/v2/cabinet_assets/planner/pa02-mesh.mjs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';

const elem=(kind,y,props={})=>({...paDefault(kind,y),...props});
function rack(fill,depth=500){
  const r=paLayout('straight',869,depth,depth);r.rows[0][0].fill=fill;
  return {item_id:'p',width:869,height:2600,depth,rotation:0,x:0,z:0,module_type:'modus_pa02',modus_pa02:r};
}
const calc=it=>paPlan(it.width,it.height,it.depth,it.modus_pa02);
test('GS 7 material, holder and cut rules are identical after regeneration',()=>{
  const a=rack([elem('board',200,{t:16}),elem('glass',420,{t:6}),elem('frame',710,{t:8}),elem('shoe',1240),elem('oval',1800),elem('rect',2300)]);
  const p=calc(a);
  assert.deepEqual(p.parts.map(v=>[v.length,v.width,v.t]),[[798,500,16],[792,500,6],[788,479,8],[798,500,18]]);
  assert.deepEqual(p.contents.map(c=>c.support),['PDD','PDS','PK','PDN','D 20','DT 01']);
  assert.deepEqual(p.contents.slice(-2).map(c=>c.span),[793,794]);
  for(const name of ['PK 01 · 789 мм','PK 02 · 789 мм','PK 03 · 500 мм','PO 500 мм','ZK 05'])
    assert.ok(p.bill.find(v=>v.name===name),name);
  assert.deepEqual(calc(paNative(a)).parts,p.parts);
  assert.ok(!JSON.stringify(a).includes('support'));
});
test('light dimensions, copying and adjacent adjustments do not alias or drop content',()=>{
  const r=paLayout('straight',1694,500),[a,b]=r.rows[0];
  a.fill=[elem('glass',1500),elem('board',380),elem('board',930)];
  paEven(a,2600);
  const gaps=paGaps(a,2600).map(g=>g.mm);
  assert.ok(Math.max(...gaps)-Math.min(...gaps)<=1);
  paSetGap(a,2600,1,500);paSetGap(a,2600,3,420);
  assert.equal(paGaps(a,2600)[1].mm,500);assert.equal(paGaps(a,2600)[3].mm,420);
  paCopy(a,b);b.fill[0].y-=12;assert.notEqual(a.fill[0].y,b.fill[0].y);
  paMove(r.rows[0],1,100);
  assert.deepEqual(paPlan(1694,2600,500,r).parts.map(p=>p.length),[898,898,892,698,698,692]);
  assert.throws(()=>paDistribute(1694,1,r.rows[0]),/наполнение/);
  assert.equal(paLayout('straight',1740,500,500,r).rows[0][1].fill.length,3);
  assert.equal(paLevels(a)[0].index,1);
});
test('K46 runner selection, fronts, depth, action, handle and clearance',()=>{
  for(const drawers of [1,2,3,4])for(const rail of ['ball','soft','push'])for(const depth of [400,500,600]){
    const p=calc(rack([elem('box',190,{drawers,rail,handle:rail==='push'?'push':rail==='soft'?'RT 200 A26':'79080'})],depth));
    const a=p.contents[0];
    assert.equal(a.cabinet.w,775);assert.equal(a.cabinet.inner,739);
    assert.equal(a.runner.length,depth-50);
    const side=a.parts.find(part=>part.name==='Боковина ящика 1');
    assert.equal(side.x-30.5,rail==='ball'?13.5:6.5);
    assert.equal(side.z+side.d,a.parts.find(part=>part.name==='Фасад 1').z);
    assert.equal(p.parts.filter(v=>v.name.startsWith('Фасад')).length,drawers);
    assert.equal(!!a.grip,rail!=='push');
    assert.equal(a.travel+a.projection,p.strokes[0].d);
    assert.ok(p.bill.find(v=>v.name.includes(a.runner.article)&&v.qty===drawers));
  }
  assert.throws(()=>calc(rack([elem('box',300,{handle:'push'})])),/PRIME/);
});
test('suspended accessories use real aperture, depth and mounting surfaces',()=>{
  const part=(kind,clear,depth=500)=>paElement({clear,depth},elem(kind,1200));
  for(const [g,n] of [[621,60],[750,70],[800,70],[861,80],[961,90]]){
    for(const k of ['basket','shoePull']){
      const a=part(k,g);
      assert.match(a.elite.sku,new RegExp(n+'-60$'));
      assert.equal(a.elite.width,g-61-2*a.elite.pad);
      assert.equal(a.parts.length,4+a.elite.pad/9);
    }
  }
  assert.throws(()=>part('basket',620),/621/);
  assert.throws(()=>part('shoePull',800,499),/500/);
  assert.equal(part('trousers',800).support,'PDD');
  assert.throws(()=>part('trousers',800,450),/GRIDLI/);
  assert.deepEqual([620,800,1020].map(g=>part('lift',g).variant),['123793','123794','123795']);
});
test('forbid corrupted recipes, wrong material, holders, clothes and unsafe openings',()=>{
  for(const a of [elem('board',150,{hack:1}),elem('glass',200,{t:16}),elem('shoe',200,{t:6}),elem('box',300,{drawers:5}),
    elem('oval',2300,{drop:470}),elem('frame',220,{material:{t:16}})])assert.throws(()=>calc(rack([a])));
  assert.throws(()=>calc(rack([elem('board',350),elem('glass',410)])),/не хватает/);
  assert.throws(()=>calc(rack([elem('oval',1800,{drop:1400}),elem('box',180)])),/не хватает/);
  assert.throws(()=>calc(rack([elem('oval',2200),elem('board',2270)])),/не хватает/);
  const p=paLayout('parallel',869,1200);
  p.rows[1][0].fill=[elem('box',200)];
  assert.throws(()=>paPlan(869,2600,1200,p),/другой ряд/);
});
test('check both directions against other modules, walls and all four room rotations',()=>{
  const {placementError}=globalThis.MF_FURNITURE_CORE;
  for(const [rotation,c,s] of [[0,0,1],[90,-1,0],[180,0,-1],[270,1,0]]){
    const it={...rack([elem('box',200)]),rotation};
    const v={item_id:'other',name:'Стол',module_type:'blank',rotation:0,elevation_mm:250,width:150,depth:150,height:160,x:500*c,z:500*s};
    const room={width:2400,height:2600,depth:2400};
    assert.equal(placementError(it,[it],room),'');
    for(const a of [it,v])assert.match(placementError(a,[it,v],room),/открыванию/);
    assert.equal(placementError(it,[it,{...v,elevation_mm:1150}],room),'');
    assert.match(placementError(it,[it],{...room,width:1200,depth:1200}),/стена/);
  }
});
test('production geometry renders all fittings and rotates pullout travel',()=>{
  const f={xrayOutline(){},materials:new Map(),acquire:(k,g)=>g(),position(){},mesh:(group,role,g,key,x,y,z)=>{
    const m=new THREE.Mesh(g);m.position.set(x/1000,y/1000,z/1000);group.add(m);return m;
  }};
  for(const kind of ['frame','shoe','trousers','lift','basket','shoePull','rect','oval','box','board','glass']){
    const it=rack([elem(kind,1200,kind==='rect'?{drop:950}:{})]);
    const g=buildPA02(f,it,false);
    assert.ok(g.children.some(m=>m.userData.paElement));
    for(const m of g.children){
      m.geometry.computeBoundingBox();
      assert.ok(m.geometry.boundingBox.min.toArray().every(Number.isFinite));
    }
    const before=g.children.map(m=>m.position.z);
    g.paOpen(1);
    if(['box','shoePull','basket','trousers','lift'].includes(kind))assert.ok(g.children.some((m,i)=>m.position.z>before[i]));
    g.paOpen(0);
    assert.deepEqual(g.children.map(m=>m.position.z),before);
  }
});

test('explicit PA board follows the catalogue even after layout and depth changes',()=>{
  const material={id:'qa-1',t:16,name:'ЛДСП 16 мм',sku:'test-16',color:'#fefefe'};
  const r=rack([elem('board',450,{t:16,material})]);
  const saved=paNative(r);
  const updated=paLayout('straight',810,500,500,saved.modus_pa02);
  const panel=paPlan(810,2600,500,updated).parts[0];
  assert.equal(panel.length,739);assert.deepEqual(panel.material,material);
  assert.throws(()=>calc(rack([elem('board',450,{t:16,material:{...material,id:'../path'}})])),/артикул/);
});

test('PK 03 stock depth remains 500, even in a 550 or 600 deep bay',()=>{
  for(const d of [500,550,600]){
    const p=calc(rack([elem('frame',440)],d)),a=p.parts[0];
    assert.equal(a.d,479);assert.equal(a.z*2+a.d,d);
    assert.equal(p.bill.find(v=>v.name==='PK 03 · 500 мм').qty,2);
    assert.equal(p.bill.find(v=>v.name.includes('М5×20')).qty,8);
  }
  assert.throws(()=>calc(rack([elem('frame',330)],450)),/PK 03/);
});
