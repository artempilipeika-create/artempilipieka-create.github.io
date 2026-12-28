import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {compareNative,products,selectedScene} from '../../backend/v2/cabinet_assets/planner/exchange.mjs';

const board=(id,group)=>({...blankItem({item_id:id,name:'Полка',length:605,partWidth:460,thickness:18,axis:'horizontal',elevation:200,x:1000,z:1000}),...(group?{assistant_carcass:{group_id:group,name:'Шкаф '+group}}:{})});
const report=(item,dim=[460,620,18])=>({schema:1,panels:[{item,mark:'M1-01',name:'Полка 1',material:'ЛДСП',size:dim,holes:[]}]});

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
