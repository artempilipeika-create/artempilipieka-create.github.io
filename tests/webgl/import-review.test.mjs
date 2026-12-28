import assert from 'node:assert/strict';
import test from 'node:test';
import {checkImport} from '../../backend/v2/cabinet_assets/planner/import-review.mjs';
const source={format:'martin-forest-bazis-native-v24',items:[
 {name:'Царга',source_file:'board.fr3d',blank:{machining:[{kind:'groove'}]}},
 {name:'Шкант',source_file:'joint.fr3d'},{name:'Шкант',source_file:'joint.fr3d'}
]};
const evidence={format:'martin-forest-notes-evidence-v1',selectedExport:'D:\\secret\\A.mf-bazis.json',
 loaded:3,failed:0,log:source.items.map(it=>'НАЙДЕН: '+it.source_file+' -> C:/secret/stock'),
 materialChecks:[{verified:true,moduleName:'Царга',actualThickness:18,expectedThickness:18}],
 profileChecks:[{moduleName:'Царга',kind:'Паз в пласти',verified:true}]};
const check=(changes={},filename='A.mf-bazis.run.notes-evidence.json')=>
 checkImport(source,'A.mf-bazis.json',{...evidence,...changes},filename);
test('The local check counts repeated hardware fragments and reads confirmed machining',()=>{
 const report=check();
 assert.deepEqual(report.issues,[]);
 assert.match(report.summary.join(' '),/Найдено по файлам · 3/);
 assert.match(report.summary.join(' '),/Паз в пласти · подтверждено 1 из 1/);
 assert.doesNotMatch(JSON.stringify(report),/secret/);
});
test('Import failures identify the component and distinguish discovery from placement',()=>{
 const report=check({loaded:2,failed:1,profileChecks:[],log:[...evidence.log.slice(0,2),'ОШИБКА: МОДУЛЬ 3: Шкант — secret']});
 const text=report.issues.join(' ');
 assert.match(text,/позиция 3 · Шкант/);assert.match(text,/в передаче 2, в журнале найдено 1/);
 assert.match(text,/Паз в пласти · подтверждено 0 из 1/);
 assert.doesNotMatch(text,/secret/);
});
test('A mismatched export or malformed input cannot be treated as a completed review',()=>{
 assert.throws(()=>check({selectedExport:'B.mf-bazis.json'}),/другую выгрузку/);
 assert.throws(()=>check({},'B.mf-bazis.run.notes-evidence.json'),/другую выгрузку/);
 assert.throws(()=>check({profileChecks:null}));
 assert.throws(()=>check({loaded:3.5}));
 assert.ok(check({materialChecks:[{verified:true,actualThickness:16,expectedThickness:18}]}).issues.length);
});
