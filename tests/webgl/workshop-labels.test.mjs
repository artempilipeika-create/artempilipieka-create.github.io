import test from 'node:test';
import assert from 'node:assert/strict';
import {readTable,linkedTable,urlFor} from '../../backend/v2/cabinet_assets/planner/birki-data.mjs';
import {geometry,projection} from '../../backend/v2/cabinet_assets/planner/birki-model.mjs';

const fields=['Примечание','Позиция в изделии','N п/п','Наименование','Длина детали','Ширина детали','Толщина','Артикул материала',
  'Кромка L1 толщ.','Кромка W2 толщ.','Кромка L2 толщ.','Кромка W1 толщ.','Комментарий','Копий'];
const row=n=>['','121',n,'Задняя стенка',371,79,18,'396 WML',0,0,'1,0',0,'сохранить',1];
const source=(...rows)=>[fields,...rows].map(line=>line.join('\t')).join('\r\n');
const parts=[1,2].map(n=>({no:n,dim:[371,79,18],pos:'121',raw:'ЛДСП\r396 WML',
  copy:n,count:2,name:'Задняя стенка',edges:[{points:[[371,79],[0,79]],th:1,material:'ПВХ 396 WML'}],
  token:'X'.repeat(21)+n,matrix:[[1,0,0,0],[0,1,0,n*155],[0,0,1,0]],rings:[[[0,0],[371,0],[371,79],[0,79]]],selected:n===1}));
const release={origin:'https://testserver',published_at:'now',parts};

test('Two copies in a different cutting order need confirmation and get different links',()=>{
  const table=readTable(source(row(2),row(1)),parts);
  assert.throws(()=>linkedTable(table,release,false),/Подтвердите/);
  const out=linkedTable(table,release,true).slice(1).split('\r\n');
  assert.equal(out[1].split('\t')[0],urlFor(release,parts[1]));
  assert.equal(out[2].split('\t')[0],urlFor(release,parts[0]));
  assert.equal(out[2].split('\t')[12],'сохранить');
  assert.equal(table.records[0].values[0],'');
  assert.throws(()=>linkedTable(table,{...release,revoked_at:'revoked'},true));
  table.records[0].chosen=parts[0];
  assert.throws(()=>linkedTable(table,release,true),/дважды/);
});

test('Reject damaged tables, occupied fields and wrong version, material, size or edge',()=>{
  for(const [col,wrong] of [[0,'занято'],[1,'120'],[4,372],[6,16],[7,'377 WML'],[8,1],[10,0],[13,2]]){
    const data=row(1);data[col]=wrong;
    assert.throws(()=>linkedTable(readTable(source(data),parts),release,true));
  }
  assert.throws(()=>readTable('bad',parts));
});

test('Assembly projection highlights the actual panel in the lower or upper drawer',()=>{
  const a=geometry(parts),b=geometry(parts.map(p=>({...p,selected:!p.selected})));
  assert.match(a.position,/нижний/);assert.match(b.position,/верхний/);
  assert.notEqual(projection(a,'front',340),projection(b,'front',340));
  assert.match(projection(a,'unit',340),/#155fdd/);
  assert.notEqual(projection(a,'spin',340,1),projection(a,'spin',340,2));
});
