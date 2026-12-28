import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {compareNative,products,selectedScene} from '../../backend/v2/cabinet_assets/planner/exchange.mjs';
import {panelDelta,panelSet} from '../../backend/v2/cabinet_assets/planner/exchange-parts.mjs';

const board=(id,group)=>({...blankItem({item_id:id,name:'Полка',length:605,partWidth:460,thickness:18,axis:'horizontal',elevation:200,x:1000,z:1000}),...(group?{assistant_carcass:{group_id:group,name:'Шкаф '+group}}:{})});
const report=(item,dim=[460,620,18])=>({schema:1,panels:[{item,mark:'M1-01',name:'Полка 1',material:'ЛДСП',size:dim,holes:[]}]});

test('Review only updated plain parts, with exact native source, locations and edge settings',()=>{
 const prev={a:[board('x','a'),board('y','a'),board('z','a')]};
 const current=structuredClone(prev.a);
 current.forEach(p=>p.assistant_carcass.spec={height:2290});
 current[0].name='Стойка';current[1].blank_edge_code='1010';
 const selected=panelDelta(products(current,prev),prev).map(p=>p.item);
 assert.deepEqual(selected.map(p=>p.item_id),['x','y']);
 const payload={project_name:'Шкаф',room:{width:2000},items:current.map(({item_id},i)=>({
  blank_item_id:item_id,blank:{edge:'1010'},x:i*15,index:i+10,source_file:item_id+'.fr3d',source_sha256:item_id.repeat(64)
 }))};
 const snapshot=structuredClone(payload);
 const out=panelSet(payload,selected.reverse());
 assert.deepEqual(out.items,[{...payload.items[1],index:1},{...payload.items[0],index:2}]);
 assert.match(out.project_note,/для сверки/);
 assert.deepEqual(payload,snapshot);
 assert.throws(()=>panelSet(payload,[selected[0],selected[0]]),/повторов/);
 payload.items[0].source_sha256='';
 assert.throws(()=>panelSet(payload,selected),/специальный/);
});

test('export snapshots group an assembly, preserve unrelated source IDs and track removed parts',()=>{
 const scene={room:{width:2200},items:[board('x','a'),board('y','a'),board('z','b')]};
 const next=selectedScene(scene,['a']);
 assert.deepEqual(next.items.map(it=>it.item_id),['x','y']);
 next.items[0].name='Полка верхняя';
 next.items.pop();
 assert.equal(scene.items[0].name,'Полка');
 const [group]=products(next.items,{a:scene.items.slice(0,2)});
 assert.equal(group.edits.length,2);
 assert.match(group.edits[1],/Удалено/);
 assert.throws(()=>selectedScene(scene,[]),/Отметьте/);
 scene.items[0].blank_binding={left_id:'z'};
 assert.throws(()=>selectedScene(scene,['a']),/общие/);
 assert.throws(()=>selectedScene(scene,['b']),/общие/);
});

test('the native comparison never resizes an owned shelf, accepts only supported standalone sizes',()=>{
 const items=[board('shelf','a'),board('free')];
 const [attached]=compareNative(items,report('shelf'));
 assert.equal(attached.patch.blank_length_mm,605);
 assert.equal(attached.patch.name,'Полка 1');
 const [free]=compareNative(items,report('free'));
 assert.equal(free.patch.blank_length_mm,620);
 assert.equal(free.patch.width,620);
 assert.equal(items[1].blank_length_mm,605);
 const [other]=compareNative(items,report('free',[460,620,16]));
 assert.equal(other.patch.blank_thickness_mm,18);
 assert.equal(other.patch.blank_length_mm,605);
});

test('unmatched panels and ambiguous or invalid reports cannot overwrite a part',()=>{
 const items=[board('x')],r=report('x');
 assert.equal(compareNative(items,report('absent')).filter(p=>p.patch).length,0);
 assert.throws(()=>compareNative(items,{schema:1,panels:[...r.panels,...r.panels]}),/несколько/);
 assert.throws(()=>compareNative(items,report('x',[0,0,0])),/некорректная/);
 assert.throws(()=>compareNative(items,{schema:7}),/версии/);
});

import {exportHistory,reviewedProducts} from '../../backend/v2/cabinet_assets/planner/exchange-parts.mjs';
test('reload keeps changes for this owner and project only, unavailable storage and order of API fields are safe',()=>{
 const store=new Map(),storage=()=>({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)});
 const a=board('x','a'),b=board('y','a'),scene={items:[a,b]};
 assert.ok(exportHistory(scene,'u','p',storage).save({a:scene.items}));
 for(const [u,p] of [['u','q'],['v','p'],['u',null]])assert.equal(exportHistory(scene,u,p,storage).last,undefined);
 const prev=exportHistory({},'u','p',storage).last;
 const groups=products([Object.fromEntries(Object.entries(a).reverse()),b],prev);
 assert.deepEqual(groups[0].edits,[]);
 assert.equal(reviewedProducts(groups,report('x')).size,0);
 assert.equal(reviewedProducts(groups,{panels:[...report('x').panels,...report('y').panels]}).size,1);
 storage().setItem([...store.keys()][0],'[broken');
 assert.equal(exportHistory({},'u','p',storage).last,undefined);
 const fail=()=>{throw Error('disabled');};
 assert.equal(exportHistory(scene,'u','p',fail).save({a:[a]}),false);
 assert.deepEqual(exportHistory(scene,'u','p',fail).last.a,[a]);
});

import {compareMaps} from '../../backend/v2/cabinet_assets/planner/exchange-parts.mjs';
test('reference and current drilling reports catch a moved hole at equal counts and reordered edges',()=>{
 const baseline=report('a'),panel=baseline.panels[0];
 const h={x:22,y:7,z:18,dx:0,dy:0,dz:-1,depth:12,diameter:5};
 panel.holes=[h,{...h,x:580}];
 panel.edges=[{side:'Лево',thickness:1,clip:true},{side:'Право',thickness:2,clip:true}];
 const changed=structuredClone(baseline),other=changed.panels[0];
 other.holes.reverse();other.edges.reverse();
 assert.deepEqual(compareMaps(baseline,changed),{common:1,edges:1,issues:[]});
 other.holes[1].depth=13;other.edges[1].thickness=2;
 const result=compareMaps(baseline,changed);
 assert.equal(result.issues.length,1);
 for(const t of ['22 / 7 / 18','убрано','добавлено','глуб. 13','кромление'])assert.ok(result.issues[0].includes(t));
 assert.throws(()=>compareMaps(baseline,report('b')),/нет общих/);
 assert.throws(()=>compareMaps(baseline,{schema:1,panels:[panel,panel]}),/уникальные/);
 other.holes[0].dx=null;
 assert.throws(()=>compareMaps(baseline,changed),/координаты/);
});
