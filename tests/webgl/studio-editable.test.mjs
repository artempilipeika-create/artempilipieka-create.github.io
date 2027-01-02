import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../../backend/v2/ui_assets/studio/design.js';
import {nativeStudio} from '../../backend/v2/studio_native.mjs';
import F from '../../backend/v2/ui_assets/studio/geometry.js';
import P from '../../backend/v2/ui_assets/studio/projects.js';

const model=design=>nativeStudio({design,project:'Синтетический проект',note:''});
const start=type=>D.prepare(D.initial(type));
const saved=s=>P.decode(JSON.stringify(P.encode(s,'Тест','Примечание')));
function valid(s){
 assert.equal(D.validDesign(s),true);
 assert.deepEqual(saved(s).design,s);
 const f=F.build(s),quote=F.quote(s),m=model(s);
 assert.equal(quote.total,quote.rows.reduce((n,[,v])=>n+v,0));
 assert.deepEqual(m.dimensions_mm,[D.total(s),D.fullHeight(s),s.depth]);
 const ids=new Set(m.items.map(i=>i.blank_item_id).filter(Boolean));
 for(const item of m.items){
  assert.match(item.source_sha256,/^[a-f0-9]{64}$/i);
  if(item.host_blank_id)assert.ok(ids.has(item.host_blank_id));
  if(item.joined_panel_id)assert.ok(ids.has(item.joined_panel_id));
 }
 assert.ok(f.every(a=>a.y>=0&&a.z>=0&&a.x>=0&&a.w+a.x<=D.total(s)&&a.h+a.y<=D.fullHeight(s)&&a.d+a.z<=s.depth));
 return m;
}
for(const type of Object.keys(D.presets)){
 test('Studio editable project and native dimensions · '+type,()=>{
  for(const high of [0,1]){
   const s=start(type),limits=D.bounds(s);
   s.plan.back=high?18:4;s.plan.rear=0;s.plan.handle=1;
   for(const axis of ['width','height','depth'])D.setDimension(s,axis,limits[axis][high]);
   assert.equal(D.changeSections(s,'add'),true);
   const item=D.lower(s,s.selected);item.light=3;
   assert.ok(D.changePart(s,item,'add',0,'drawer'));
   assert.ok(D.changePart(s,item,'add',0,'shelf'));
   assert.ok(D.changePart(s,item,'order',1,0));
   assert.ok(D.move(s,s.sections.findIndex(a=>a.id===s.selected),0));
   const m=valid(s);
   assert.ok(F.build(s).filter(a=>a.kind==='back').every(a=>a.d===s.plan.back&&a.m===0));
   assert.equal(F.build(s).filter(a=>a.kind==='light').length,2);
   if(type!=='rack'){
    assert.ok(m.items.some(a=>a.joint_part==='cam'));
    assert.ok(m.items.some(a=>a.joint_part==='confirmat'));
    assert.ok(m.items.some(a=>a.aks_kind==='rail'));
   }
   assert.ok(D.changeSections(s,'remove'));
   valid(s);
  }
 });
}
test('Studio kitchen rows are independent, with appliance opening in worktop and plinth',()=>{
 const s=start('kit'),p=s.plan;
 assert.ok(D.changeSections(s,'gas'));assert.ok(!D.changeSections(s,'gas'));
 const ix=s.sections.findIndex(a=>a.id===5);assert.equal(s.sections[ix].w,600);
 const before=D.clone(s.sections);
 p.upper.reverse();D.setUpperWidth(s,0,800);p.upper[1].show=false;
 assert.ok(D.changePart(s,p.upper[1],'add',0,'shelf',true));
 assert.deepEqual(s.sections,before);
 const upper=D.clone(p.upper);D.move(s,0,1);assert.deepEqual(p.upper,upper);
 const items=F.build(s),gas=items.find(a=>a.kind==='appliance');
 for(const name of ['Столешница','Цоколь нижнего ряда']){
  const spans=items.filter(a=>a.name===name);
  assert.equal(spans.length,2);
  assert.equal(spans[0].w+spans[1].w,D.total(s)-600);
  assert.ok(spans[0].w<=gas.x&&spans[1].x>=gas.x+gas.w);
 }
 const native=valid(s);
 assert.ok(native.b3d_warnings.some(v=>v.includes('600 мм')));
 assert.ok(native.items.some(i=>i.name==='Полка'&&i.position.y>s.height));
 assert.ok(!native.items.some(i=>i.name==='Газовая плита'));
});
test('Studio estimates and verified fitting families follow the edited design',()=>{
 const s=start('ward'),cost=F.quote(s).total;
 s.plan.back=18;s.plan.rear=3;
 assert.ok(F.quote(s).total>cost);
 s.plan.runner=1;
 let m=valid(s);
 assert.ok(m.items.some(v=>v.aks_kind==='concealed'));
 assert.ok(m.items.some(v=>v.article==='112595'));
 s.plan.supplier='Blum';m=valid(s);
 assert.ok(m.items.some(v=>v.article==='71B3550'));
 assert.ok(!m.items.some(v=>v.aks_kind==='rail'||v.aks_kind==='concealed'));
 assert.ok(m.b3d_warnings.some(v=>v.includes('направляющих')));
 s.plan.back=0;
 assert.ok(!F.build(s).some(v=>v.kind==='back'));
});
test('Native R03 remains only on the stock coupe. Edits regenerate joints',()=>{
 const s=start('slide');
 assert.ok(valid(s).items.every(i=>i.cabinet_block.id==='studio-slide-1'));
 D.changePart(s,D.lower(s,1),'remove',1);
 const items=valid(s).items;
 assert.ok(items.every(i=>i.cabinet_block.id!=='studio-slide-1'));
 assert.equal(items.filter(i=>i.name==='Фасад ящика').length,2);
 assert.equal(items.filter(i=>i.aks_kind==='rail').length,4);
});
test('Studio rejects untrusted part data before export and restore',()=>{
 for(const mutate of [s=>s.plan.lower[0].items[0].y=-3,s=>s.plan.back=12,s=>s.plan.supplier='<script>',
  s=>s.plan.upper[0].w=1400,s=>s.plan.lower[0].items[0].source_file='bad.fr3d',
  s=>s.plan.lower[1].items[2].y=s.plan.lower[1].items[1].y,s=>s.sections[0].id=2,s=>s.plan.upper[0].items[0].k='drawer']){
  const s=start('kit');mutate(s);assert.equal(saved(s),null);assert.throws(()=>model(s));
 }
});
