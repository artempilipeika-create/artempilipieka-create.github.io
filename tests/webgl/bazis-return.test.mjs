import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {compareNative} from '../../backend/v2/cabinet_assets/planner/exchange.mjs';
import {selectedChanges,fittingReview,compareModelGeometry} from '../../backend/v2/cabinet_assets/planner/exchange-return.mjs';
const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-return.js',import.meta.url),'utf8');
const importer=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const board=(id,material='A')=>({...blankItem({item_id:id,name:'Полка',length:605,partWidth:460,thickness:18,axis:'horizontal',elevation:200,x:1000,z:1000}),body_variant_id:material,production_note:'Не менять',blank_edge_code:'1000',blank_edge_thickness_mm:1});
function checked({duplicate=false,missing=false,angle=0,twist=0,arc=false}={}){
 const positions=[[0,0],[460,0],[460,620],[0,620]].map(([x,y])=>({x,y}));
 const lines=positions.map((Pos1,i)=>({Pos1,Pos2:positions[(i+1)%4]}));
 if(arc)lines[0].IsArc=true;
 const properties=new Map([['MF.Panel.ID',missing?'missing':'id'],['Позиция конструктора','M1-01']]);
 const panel=Object.freeze({
  Name:'M1_Новая полка',Designation:'M1-01',MaterialName:'Клён',Thickness:18,GMin:{z:0},TextureOrientation:1,
  Contour:{Count:4,Min:positions[0],Max:positions[2],Objects:lines},
  Butts:{Count:2,Butts:[1,3].map(ElemIndex=>({ElemIndex,Thickness:1,ClipPanel:true}))},
  ToObject:p=>p,ToGlobal:p=>{
   const a=(angle+twist)*Math.PI/180;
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
test('Unverified local axes, old reports and arc contours cannot reassign PVC or grain by mistake',()=>{
 const legacy=checked().result;
 delete legacy.geometryVersion;delete legacy.panels[0].axesVerified;
 for(const result of [legacy,checked({angle:90,twist:90}).result,checked({angle:270,twist:180}).result,checked({arc:true}).result]){
  assert.deepEqual(compareNative([board('id'),board('b','B')],result,lookup)[0].actions.map(a=>a.text),['Название · Новая полка']);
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
test('Return v2 compares coordinates separately from fitting rotation and the cut trajectory and section without changing the model',()=>{
 const first=checked().result,part=first.panels[0];
 assert.equal(first.geometryVersion,2);
 assert.equal(part.geometry.frame.length,12);
 assert.equal(part.geometry.outline.length,4);
 assert.equal(part.geometry.cuts,null);
 const ctx=vm.createContext({model:{ToObject:p=>p},panel:{ToGlobal:p=>p,Contour:{Count:4,Objects:[]},
  Cuts:{Count:1,Cuts:[{Name:'Паз под профиль',CutType:2,Trajectory:{Count:1,Objects:[{Pos1:{x:1,y:2},Pos2:{x:100,y:2}}]},
    Contour:{Count:1,Objects:[{Pos1:{x:0,y:0},Pos2:{x:0,y:6}}]}}]}}});
 vm.runInContext(src.slice(src.indexOf('function childAt'),src.indexOf('function walkPanels'))+
   src.slice(src.indexOf('function referenceFrame'),src.indexOf('function checkFittings')),ctx);
 const data=JSON.parse(vm.runInContext('JSON.stringify(readGeometry(model,panel))',ctx));
 part.geometry.cuts=data.cuts;
 assert.equal(data.cuts[0].name,'Паз под профиль');
 assert.equal(data.cuts[0].section[0][3],6);
 first.fittings={rows:[{key:'source',number:3,count:1,label:'Ручка',frame:data.frame}],unknown:0,unreadable:0};
 const second=structuredClone(first),row=second.panels[0];
 row.geometry.outline.reverse();
 assert.deepEqual(compareModelGeometry(first,second),{issues:[],panels:1,fittings:1,cuts:1,unavailable:[]});
 const backwards=structuredClone(first);
 backwards.panels[0].geometry.cuts[0].path[0]=[100,2,1,2];
 assert.ok(compareModelGeometry(first,backwards).issues.some(note=>note.includes('Паз под профиль')));
 row.geometry.cuts[0].section[0][3]=7;
 row.geometry.frame=row.geometry.frame.map((v,i)=>v+(i%3===0?1.5:0));
 second.fittings.rows[0].frame[3]*=-1;
 row.geometry.outline[0][1]=100;
 row.grain='length';
 const {issues}=compareModelGeometry(first,second);
 assert.ok(issues.some(s=>s.includes('смещение XYZ, мм · 1,5 / 0 / 0')));
 assert.ok(issues.some(s=>s.includes('Позиция 3 · Ручка · изменено направление')));
 assert.ok(issues.some(s=>s.includes('удалена или изменена обработка «Паз под профиль»')));
 assert.ok(issues.some(s=>s.includes('изменены точки контура')));
 assert.ok(issues.some(s=>s.includes('направление рисунка')));
 assert.equal(first.panels[0].geometry.cuts[0].section[0][3],6);
 assert.equal(compareModelGeometry({...first,geometryVersion:1},second),null);
 row.geometry.frame=[1,2,3];
 assert.throws(()=>compareModelGeometry(first,second),/координаты/);
});
test('Unreadable or duplicated objects remain review issues, never positional matches',()=>{
 const first=checked().result,second=structuredClone(first);
 first.fittings=second.fittings={rows:[{key:'source',number:1,count:2,label:'Штанга',frame:null}],unknown:0,unreadable:1};
 const result=compareModelGeometry(first,second);
 assert.equal(result.fittings,0);
 assert.ok(result.unavailable.some(note=>note.includes('нет данных о пазах')));
 assert.ok(result.issues.some(note=>note.includes('количество меток')));
 first.fittings.rows.push({...first.fittings.rows[0],number:2});
 assert.throws(()=>compareModelGeometry(first,second),/координаты/);
});
