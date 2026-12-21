import test from 'node:test';
import assert from 'node:assert/strict';
import c from '../../backend/v2/cabinet_assets/planner/modus-kitchen.json' with {type:'json'};
import {layoutModusKitchen as layout,resolveKitchenProfile,cuttingSchedule} from '../../backend/v2/cabinet_assets/planner/modus-kitchen.mjs';

const L=(k,o)=>layout(c,k,o);
const op=(r,t)=>r.ops.find(o=>o.type===t);

test('20 сечений и 35 исполнений Modus для кухни',()=>{
 assert.equal(Object.keys(c.profiles).length,20);assert.equal(Object.keys(c.items).length,35);
 const shades=new Set(Object.values(c.profiles).flatMap(p=>p.colors));
 for(const [k,item] of Object.entries(c.items)){
  const {p}=L(k);
  assert.throws(()=>L(k,{span:p.stock+0.01}));
  for(const z of [-1,0,Infinity,NaN,'600'])assert.throws(()=>L(k,{span:z}));
  for(const color of shades){
   if(!p.colors.includes(color)){assert.throws(()=>L(k,{color}));continue}
   assert.ok(L(k,{color}).code.endsWith(color));
   if(item.fixed)assert.throws(()=>L(k,{span:p.sample-1}));
  }
 }
});
test('TW · заготовка фасада, глубина и привязка от лица основы',()=>{
 for(const [n,height,w,d,off] of [['04',710.5,3,13,7],['05',689,3,13,7],['07',684,3,13,7],['08',709,2,10,5.5],['09',680,2,10,5.5]]){
  const k='TW '+n, r=L(k);
  assert.equal(r.panel.height,height);const g=op(r,'groove');
  assert.deepEqual([g.width,g.depth,g.fromFace,g.axis],[w,d,off,off+w/2]);
  assert.equal(r.cut,600);assert.equal(r.bom[0].qty,.6);
  assert.throws(()=>L(k,{mode:'inner'}));
  if(n>='08'){assert.throws(()=>L(k,{thickness:18}));assert.throws(()=>L(k,{glass:6}));assert.equal(op(r,'glass').clearance,1.3)}
 }
});
test('TW 06 · без двойного вычета, две заглушки, целый фасад при внутренней врезке',()=>{
 const ex=L('TW 06',{mode:'outer'}),inside=L('TW 06',{mode:'inner',width:600,span:240});
 assert.deepEqual([ex.cut,ex.start,ex.panel.height,op(ex,'groove').depth,ex.bom[1].qty],[596.6,1.7,692,10,2]);
 assert.deepEqual([inside.cut,inside.start,inside.panel.height,op(inside,'groove').depth,op(inside,'notch').x,inside.bom[1].qty],[236,2,720,11,180,2]);
 assert.equal(op(inside,'groove').axis,9.8);
 for(const a of [{width:240,span:240},{width:600,span:240,offset:361},{width:600,span:4},{width:600,span:200,height:28}])assert.throws(()=>L('TW 06',{...a,mode:'inner'}));
});
test('Дно и рассеиватели KB',()=>{
 for(const [k,v,led] of [['KB 93',275.5,0],['KB 94',263.2,2],['KB 97',270.2,1]]){
   const b=L(k);assert.equal(b.panel.depth,v);assert.equal(b.p.led,led);
   if(led){const r=L(k,{light:true});assert.equal(r.bom[1].qty,led*.6);assert.equal(r.bom[2].qty,led*.6)}
   else assert.throws(()=>L(k,{light:true}));
 }
 assert.throws(()=>L('KB 94',{thickness:18}));assert.throws(()=>L('KB 97',{light:true,strip:12}));
 assert.ok(L('KB 94',{span:2001,light:true}).warnings.some(v=>v.includes('стык')));
 assert.equal(L('KB 97',{light:true,diffuser:'black'}).light.stock,3000);
});
test('Боковины KB и угловые соединения',()=>{
 for(const [n,h,y] of [[91,72,36],[92,57,37],[95,74.5,38],[96,57.5,38]]){
  const key='KB '+n, r=L(key,{ends:['cornerInside','cornerOutside']});
  assert.equal(op(r,'recess').height,h);assert.deepEqual(op(r,'brackets').fromFront,[66,48]);assert.equal(op(r,'brackets').fromTop,y);
  assert.equal(r.cut,n>=95?548:600);assert.equal(r.ops.filter(o=>o.type==='mitre').length,n>=95?0:2);
 }
 assert.equal(L('KB 91',{ends:['capInside','capOutside']}).cut,596);
 assert.throws(()=>L('KB 96',{span:52,ends:['cornerInside','cornerInside']}));
 assert.throws(()=>L('KB 80',{span:581}));assert.throws(()=>L('KB 82',{gap:18}));
 assert.equal(op(L('KB 81'),'vertical').axis,20.5);
});
test('RP и RT привязка отверстий и фактические длины',()=>{
 for(const s of ['01','02','03']){
  for(const [L0,xx] of [[60,[14,46]],[200,[20,180]],[450,[33,225,417]],[1100,[22,374,726,1078]]]){
    const r=L('RP '+s+' × '+L0);assert.deepEqual(op(r,'mountRP').centers,xx);assert.equal(r.bom[0].unit,'шт.');assert.equal(r.bom[1].qty,xx.length);
  }
  assert.equal(op(L('RP '+s+' × 3100'),'mountRP'),undefined);
 }
 for(const [n,z,a,b] of [[200,200,96,64],[450,446,288,224],[600,596,448,384],[1000,996,832,768]]){
  for(const t of [a,b]){const r=L('RT '+n,{pitch:t});assert.equal(r.cut,z);assert.deepEqual(op(r,'mountRT').centers,[(z-t)/2,(z+t)/2]);}
  assert.throws(()=>L('RT '+n,{pitch:32}));
 }
});

test('Перерасчёт привязки и передача в БАЗИС без идентификаторов проекта',()=>{
 const door={item_id:'host',blank_axis:'front',width:600,height:720,blank_thickness_mm:18};
 const o={host:'host',sku:'TW 06',color:c.profiles['TW 06'].color,span:460,count:2,mode:'outer'};
 const bound=()=>resolveKitchenProfile(c,o,[door]);
 assert.equal(bound().result.cut,596.6);
 assert.equal(bound().lines[1].qty,4);
 door.width=450;
 assert.equal(bound().result.cut,446.6);
 assert.equal(o.span,460);
 const [row]=cuttingSchedule(c,[o],[door]);
 assert.equal(row.count,2);
 assert.equal(row.settings.span,450);
 assert.ok(!JSON.stringify(row).includes('host'));
 assert.throws(()=>resolveKitchenProfile(c,o,[]),/удалена/);
 assert.throws(()=>resolveKitchenProfile(c,{...o,mode:'inner'},[door]));
 const pocket=resolveKitchenProfile(c,{...o,mode:'inner',span:240},[door]);
 assert.equal(pocket.result.origin,105);
 assert.equal(pocket.result.cut,236);
 assert.throws(()=>resolveKitchenProfile(c,{...o,count:.5},[door]));
 door.blank_front_frame=true;
 assert.throws(bound,/фасад/);
});
test('Ширина дна и крепление стойки меняются независимо',()=>{
 const b={item_id:'box',blank_axis:'horizontal',width:800,height:2100,depth:320,blank_thickness_mm:18};
 const run=sku=>resolveKitchenProfile(c,{sku,host:'box'},[b]).result;
 assert.equal(run('KB 93').panel.depth,295.5);
 assert.equal(run('KB 93').cut,800);
 assert.equal(run('KB 81').cut,2100);
 assert.throws(()=>run('KB 94'),/Посадка/);
});
test('Для БАЗИС передаются только параметры изготовления. Спорные отрезки остаются в расчёте',()=>{
 const exportOne=row=>cuttingSchedule(c,[row],[])[0];
 const row={sku:'KB 94',span:1950,light:true,customer:'unrelated',notes:'internal'};
 assert.deepEqual(exportOne(row).settings,{span:1950,light:true});
 assert.throws(()=>exportOne({...row,span:2001}),/рассеиватель/);
 assert.throws(()=>exportOne({sku:'KB 95',span:500,ends:['plain','capInside']}),/заглушек/);
 assert.throws(()=>L('__proto__'),/артикул/);
});
