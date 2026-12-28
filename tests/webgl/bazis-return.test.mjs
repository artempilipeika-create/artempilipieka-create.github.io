import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {compareNative} from '../../backend/v2/cabinet_assets/planner/exchange.mjs';
import {selectedChanges,fittingReview} from '../../backend/v2/cabinet_assets/planner/exchange-return.mjs';
const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-return.js',import.meta.url),'utf8');
const importer=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const board=(id,material='A')=>({...blankItem({item_id:id,name:'Полка',length:605,partWidth:460,thickness:18,axis:'horizontal',elevation:200,x:1000,z:1000}),body_variant_id:material,production_note:'Не менять',blank_edge_code:'1000',blank_edge_thickness_mm:1});
function checked({duplicate=false,missing=false,angle=0}={}){
 const positions=[[0,0],[460,0],[460,620],[0,620]].map(([x,y])=>({x,y}));
 const lines=positions.map((Pos1,i)=>({Pos1,Pos2:positions[(i+1)%4]}));
 const properties=new Map([['MF.Panel.ID',missing?'missing':'id'],['Позиция конструктора','M1-01']]);
 const panel=Object.freeze({
  Name:'M1_Новая полка',Designation:'M1-01',MaterialName:'Клён',Thickness:18,GMin:{z:0},TextureOrientation:1,
  Contour:{Count:4,Min:positions[0],Max:positions[2],Objects:lines},
  Butts:{Count:2,Butts:[1,3].map(ElemIndex=>({ElemIndex,Thickness:1,ClipPanel:true}))},
  ToObject:p=>p,ToGlobal:p=>{
   const a=angle*Math.PI/180;
   return {x:p.y*Math.cos(a)-p.x*Math.sin(a),z:p.y*Math.sin(a)+p.x*Math.cos(a),y:0};
  }});
 const items=[panel,...(duplicate?[{...panel}]:[])];
 const model={AsList:()=>({Count:items.length,Objects:items}),ToObject:p=>p};
 const holes=[{Position:{x:1,y:2,z:18},Direction:{x:0,y:0,z:-1},Diameter:5,Depth:10}];
 const source='Шкаф.mf-bazis.json',files=new Map([[source,JSON.stringify({format:'martin-forest-bazis-native-v24',items:[{blank_item_id:'id',blank:{axis:'horizontal'},rotation:angle}]})]]);
 let message='',error='',result;
 const context={require:id=>{
  assert.equal(id,'fs');
  return {readFileSync:path=>files.get(path),writeFileSync:(path,data,options)=>{
   assert.equal(options.flag,'wx');assert.ok(!files.has(path));assert.match(path,/\.mf-return\.json$/);files.set(path,data);result=JSON.parse(data);
  }};
 },currentFileData:{model},UI:{dialogs:{RunOpenFileDialog:()=>source,MessageBox:s=>{message=s;},ErrorBox:s=>{error=s;}}},
 objectTypeChecker:{ObjectIsPanel:o=>items.includes(o)},objectData:{GetObjectUserProperties:()=>properties},
 fastenerOperations:{NewHoleDrilling:()=>({AddBody:o=>assert.equal(o,panel),AddFasteners:o=>assert.equal(o,model),DrillHoles(){},
  Bodies:{FindBodyInfo:()=>({Holes:{Count:holes.length,Items:holes}})}})}};
 vm.runInNewContext(src,context);return {result,error,message};
}
const lookup=id=>({name:id==='A'?'Белый':'Клён',thickness:18});
test('Reopened native board: immutable read, milling side, grain, hole axes and independent approval of changes',()=>{
 assert.ok(importer.includes("properties.set('MF.Panel.ID',part.item.blank_item_id)"));
 for(const angle of [0,90,180,270]){
  const {result,error}=checked({angle});
  assert.equal(error,'');
  const row=result.panels[0];
  assert.deepEqual(row.edges.map(e=>e.side),['Перед','Зад']);
  assert.ok(row.rectangle);assert.equal(row.grain,'width');
  assert.equal(row.holes[0].diameter,5);assert.equal(row.holes[0].dz,-1);
  const a=board('id'),b=board('b','B');
  const [detail]=compareNative([a,b],result,lookup);
  assert.equal(detail.actions.length,5,detail.note);
  const apply=skip=>selectedChanges(detail.actions.map(change=>[{checked:!skip.test(change.text)},detail.item,change.apply]))[0];
  const next=apply(/Название/);
  assert.equal(next.name,a.name);assert.equal(next.production_note,a.production_note);
  assert.equal(next.blank_length_mm,620);assert.equal(next.body_variant_id,'B');
  assert.equal(next.blank_edge_code,'1100');assert.equal(next.blank_grain.axis,'width');
  assert.equal(a.blank_edge_code,'1000');assert.equal(a.blank_length_mm,605);
  assert.equal(apply(/ПВХ|Размер/).blank_length_mm,605);
  assert.equal(apply(/ПВХ|Размер/).name,'Новая полка');
 }
});
test('Copies, wrong projects, contours and questionable tape cannot silently update a board',()=>{
 assert.match(checked({duplicate:true}).error,/повторяется/);
 assert.equal(checked({duplicate:true}).result,undefined);
 assert.match(checked({missing:true}).error,/Нет панелей/);
 const blank=board('id'),b=board('b','B'),report=checked().result;
 report.panels[0].rectangle=false;
 const choices=()=>compareNative([blank,b],report,lookup)[0].actions.map(a=>a.text);
 assert.deepEqual(choices(),['Название · Новая полка']);
 report.panels[0].rectangle=true;
 report.panels[0].edges[0].thickness=2;
 assert.ok(!choices().some(name=>name.startsWith('ПВХ')));
 report.panels[0].edges[0].thickness=1;
 blank.blank_edge_materials={0:{article:'не заменять'}};
 assert.ok(!choices().some(name=>name.startsWith('ПВХ')));
 blank.blank_grain={axis:'length',grid:{id:'shared'}};
 assert.ok(!choices().some(name=>/рисунка|Материал|Размер/.test(name)));
});
test('Hardware markers count duplicates and missing labeled sources, leaving release and delivery untouched',()=>{
 const native=importer.slice(importer.indexOf('function fittingReference('),importer.indexOf('function importProject('));
 const inspector=src.slice(src.indexOf('function fittingReference('),src.indexOf('function collect('));
 const a={name:'Ручка',wardrobe_handle:true,host_blank_id:'panel',source_sha256:'a'.repeat(64)};
 const b={name:'Штанга',wardrobe_rod:true,source_sha256:'b'.repeat(64)};
 const properties=new Map(),obj={};
 const ctx=vm.createContext({obj,a,b,payload:{items:[a,b]},model:{Count:2,Objects:[obj,{}]},
  asList:o=>o,childAt:(list,i)=>list.Objects[i],historyOperations:{RegisterObjectChanging(){}},
  objectData:{GetObjectUserProperties:o=>properties.get(o)??new Map(),SetObjectUserProperties:(o,v)=>properties.set(o,v)}});
 vm.runInContext(native+inspector,ctx);
 vm.runInContext("tagFittingSources([{obj,item:a}],{...payload,production_release:true},[])",ctx);
 assert.equal(properties.size,0);
 vm.runInContext("tagFittingSources([{obj,item:a}],payload,[])",ctx);
 properties.set(ctx.model.Objects[1],new Map(properties.get(obj)));
 const fittings=vm.runInContext('checkFittings(model,payload)',ctx);
 const issues=fittingReview({kind:'mf-reopened-1',fittings});
 assert.equal(issues.length,3);assert.match(issues[1],/Ручка.*2/);assert.match(issues[2],/Штанга.*не найдена/);
 assert.equal(vm.runInContext('checkFittings(model,{...payload,assembly_delivery:true})',ctx),null);
});
