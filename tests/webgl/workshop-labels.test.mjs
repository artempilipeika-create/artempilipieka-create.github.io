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

const raw=(...lines)=>[[...fields,'Доп. список','Позиция'],...lines].map(a=>a.join('\t')).join('\r\n');
test('Printed name and product position together distinguish identical blanks. Preserve notes.',()=>{
  const panels=parts.map((p,i)=>({...p,name:i?'М7_полка':'М7_дно',count:1,copy:1}));
  const input=[...row(1),'','121'];
  input[0]='Полка';input[3]='';
  const table=readTable(raw(input),panels);
  assert.deepEqual(table.records[0].choices,[panels[1]]);
  const copy=linkedTable(table,{...release,parts:panels},false).split('\r\n')[1].split('\t');
  assert.equal(copy[14],urlFor(release,panels[1]));
  copy[14]=''; assert.deepEqual(copy,input.map(String));
  for(const [index,value] of [[0,'другая деталь'],[0,''],[1,'1.21'],[4,'402'],[7,'377 WML'],[10,'0.8']]){
    const changed=input.slice();changed[index]=value;
    assert.throws(()=>linkedTable(readTable(raw(changed),panels),{...release,parts:panels},true));
  }
});
test('Original field, legacy MFNAME and manual review when print name differs',()=>{
  const input=[...row(2),'','121'];
  input[0]='Верхний ящик';
  const t=readTable(raw(input),parts);
  assert.ok(t.records[0].reason.includes('Наименование'));
  assert.throws(()=>linkedTable(t,release,false),/Подтвердите/);
  const copy=linkedTable(t,release,true).split('\r\n')[1].split('\t');
  assert.equal(copy[0],input[0]);assert.equal(copy[14],urlFor(release,parts[1]));
  assert.throws(()=>readTable(raw(copy),parts),/ссылку/);
  input[0]='';input[14]='MFNAME|Верхний ящик';
  const old=linkedTable(readTable(raw(input),parts),release,true).split('\r\n')[1].split('\t');
  assert.equal(old[14],input[14]);assert.equal(old[0],urlFor(release,parts[1]));
  input[0]='панель';assert.throws(()=>readTable(raw(input),parts),/занято/);
  input[0]='';input[14]='';input[1]='';
  assert.equal(readTable(raw(input),parts).records[0].chosen,parts[1]);
  input[15]='';assert.equal(readTable(raw(input),parts).records[0].chosen,null);
  assert.throws(()=>readTable('<!DOCTYPE Document><Document/>',parts,true),/DTD/);
});

test('A mixed cutting list preserves unnumbered blanks and offcuts only with explicit consent',()=>{
  const data=(...rs)=>[[...fields,'Обрезок'],...rs].map(r=>r.join('\t')).join('\r\n');
  const blank=[...row(1),''];blank[1]='';blank[0]='Подрезать по чертежу';
  const offcut=[...row(2),'Обрезок'];
  const panel=[...row(2),''];
  const table=readTable(data(blank,panel,offcut),parts);
  assert.throws(()=>linkedTable(table,release,true),/без QR/);
  assert.throws(()=>linkedTable(table,release,false,true),/Подтвердите/);
  assert.throws(()=>linkedTable(readTable(data(blank,offcut),parts),release,true,true),/Нет деталей/);
  const out=linkedTable(table,release,true,true).split('\r\n');
  assert.equal(out[1],blank.join('\t'));
  assert.equal(out[2].split('\t')[0],urlFor(release,parts[1]));
  assert.equal(out[3],offcut.join('\t'));
  panel[1]='999';
  assert.throws(()=>linkedTable(readTable(data(blank,panel,offcut),parts),release,true,true),/подходящую деталь/);
});

test('Printed position wins over designation. A turned side can be cut from the reverse face',()=>{
  const fields2=[...fields,'Повернута','Обозначение в изделии','Доп. список','Кромка W1 обозн.'];
  const record=['','0121',1,'Задняя стенка',79,371,18,'396 WML',0,0,1,1,'',1,'Повернута','ERP-18','','396 WML'];
  const panel={...parts[0],count:1,art:'70412',edges:[
    {...parts[0].edges[0],material:'ПВХ 396 WML'},
    {points:[[0,79],[0,0]],th:1,material:'ПВХ 396 WML'}]};
  const parse=values=>readTable([fields2,values].map(line=>line.join('\t')).join('\n'),[panel]).records[0];
  assert.equal(parse(record).chosen,panel);
  for(const [col,bad] of [[1,'ERP-18'],[14,''],[11,0],[11,2],[17,'377 WML'],[4,80],[6,16],[7,'377 WML']]){
    const changed=record.slice();changed[col]=bad;
    assert.equal(parse(changed).chosen,null);
  }
  const opposite=record.slice();opposite[8]=1;opposite[11]=0;
  assert.equal(parse(opposite).chosen,null);
});
