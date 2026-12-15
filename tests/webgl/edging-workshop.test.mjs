import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {normalizeKitchenPlanning,projectKitchenFields} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {defaultBackMount} from '../../backend/v2/cabinet_assets/planner/panel-machining.mjs';
import {deskSpec,newDesk} from '../../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {productionParts,PRODUCTION_MODELS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {metalDrawerSystems} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';

const items=spec=>new Map(buildCarcass(spec,{idPrefix:'qa'}).parts.map(({key,item})=>[key,item]));
const edges=(parts,key)=>parts.get(key).blank_edge_code;
const edging=(mode,adhesive='eva')=>({mode,adhesive});

test('economy shelves and hidden grooves, the quarter exception and premium perimeter are calculated from each physical edge',()=>{
 const group={recipe:'shelves',shelves:1,back:true,backMount:defaultBackMount('perimeter')};
 const economy=items({...group,edging:edging('economy','pur')});
 assert.equal(edges(economy,'shelf-0-0'),'1000');
 assert.equal(edges(economy,'left'),'1000');
 assert.equal(economy.get('left').blank_machining[0].kind,'groove');
 assert.equal(economy.get('left').edging.adhesive,'pur');
 const quarter=items({...group,backMount:defaultBackMount('both'),edging:edging('economy')});
 assert.equal(edges(quarter,'left'),'1100');
 const standard=items({...group,edging:edging('standard')});
 assert.equal(edges(standard,'shelf-0-0'),'1111');
 assert.equal(edges(standard,'left')[1],'1');
 const premium=items({...group,edging:edging('premium','eva')});
 assert.equal(edges(premium,'left'),'1111');
 assert.equal(edges(premium,'back'),'0000');
 assert.equal(premium.get('left').edging.adhesive,'eva');
});

test('the two kitchen rows retain separate groove offsets and carry inset profiles through to the manufactured fronts',()=>{
 const prefs=normalizeKitchenPlanning({back:'perimeter',backOffset:12.5,upperBack:'sides',upperBackOffset:8.5,
  lowerHandle:{article:'67698',edge:'top'},upperHandle:{article:'75975',edge:'bottom'},edging:edging('economy','pur')});
 const room={height:2700};
 for(const [id,offset,article,edge] of [['base-swing',12.5,'67698','top'],['wall-swing',8.5,'75975','bottom']]){
  const fields=projectKitchenFields(kitchenFields(id),prefs,room,{feet:100,worktop:38});
  const built=items(kitchenSpec(fields)),panel=built.get('left');
  assert.equal(panel.blank_machining.find(cut=>cut.kind==='groove').offset,offset);
  assert.equal(edges(built,'left')[1],'0');
  const front=[...built.values()].find(i=>i.blank_axis==='front');
  assert.deepEqual([front.blank_edge_pull.article,front.blank_edge_pull.edge,front.blank_edge_code],[article,edge,'1111']);
 }
});

test('dressers and desks carry the independent selection into generated boards and drawer fronts',()=>{
 const dresser=newDresser(),desk=newDesk('center');
 dresser.edging=edging('economy','pur');desk.edging=edging('premium','eva');
 const caseParts=items(wardrobeSpec(syncDresser(dresser))),deskParts=items(deskSpec(desk));
 assert.equal(edges(caseParts,'left'),'1000');
 assert.equal(edges(deskParts,'left'),'1111');
 assert.deepEqual(deskParts.get('top').edging,desk.edging);
 for(const group of [caseParts,deskParts])
  assert.ok([...group.values()].filter(i=>i.blank_axis==='front').every(i=>i.blank_edge_code==='1111'));
});

test('native cabinet shelves and sides receive the compatible physical edge plan',()=>{
 const id='bazis.0211e4f77fc4',p=PRODUCTION_MODELS[id];
 const item={item_id:'qa',bazis_id:id,bazis_file:p.source_file,bazis_sha256:p.source_sha256,module_type:'base_cabinet',
  width:600,height:p.body_height+p.base_height,body_height:p.body_height,base_height:p.base_height,depth:p.scene_depth,
  base:'legs',layout:'doors',drawers:0,edging:edging('economy','pur')};
 const parts=productionParts(item,{production:p});
 assert.deepEqual(parts.find(x=>x.key==='side-L').edge_plan.sides,['z+']);
 assert.equal(parts.find(x=>x.role==='front').edge_plan.sides.length,4);
});

test('positions continue across modules, keep full drawing marks, and never run the global BAZIS numbering command',()=>{
 const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const old={ArtPos:'7.1',Designation:'Контрольный код'};
 const wood=(Name,turned=false)=>({Name,Thickness:18,panel:true,Butts:{Count:2},ArtPos:'99',Designation:'99',
  TextureOrientation:0,Build(){this.built=true;},ToGlobal:({x,y,z})=>({x:z,y:turned?x:y,z:turned?-y:x})});
 const a=wood('Фасад верхний'),b=wood('Фасад нижний'),side=wood('Боковина'),door=wood('Фасад двери'),other=wood('Фасад нижний',true);
 const first={Name:'Тумба 3',children:[{Name:'Шуфляды',children:[a,b]},side]},second={Name:'Тумба 7',children:[door,other]};
 const records=[[second,7,2,other,'drawer-0-0-face'],[first,3,3,a,'drawer-0-1-face'],[first,3,1,side,'left'],
  [first,3,2,b,'drawer-0-0-face'],[second,7,1,door,'door-left']].map(([owner,number,part,obj,key])=>({
   obj,owners:[owner],item:{assembly_module:{number,part,item:'g:'+key},blank_item_id:'g:'+key,
    blank:{axis:key==='left'?'side':'front'},edging:edging('economy','pur')}
  }));
 const props=new Map(),log=[];
 const context=vm.createContext({old,records,log,TextureOrientation:{Vertical:2,Horizontal:1},
  Action:{ArrangePositions(){throw Error('Global numbering must not run');}},
  historyOperations:{RegisterObjectChanging(obj){assert.notEqual(obj,old);}},
  objectData:{GetObjectUserProperties(obj){if(!props.has(obj))props.set(obj,new Map());return props.get(obj);},SetObjectUserProperties(){}},
  asList:obj=>({Count:obj.children?.length??0,Objects:obj.children}),childAt:(list,index)=>list.Objects[index],
  objectTypeChecker:{ObjectIsPanel:o=>o.panel},isServiceFrame:()=>false,walkPanels:(obj,visit)=>visit(obj)
 });
 vm.runInContext(src.slice(src.indexOf('function assemblyPanels'),src.indexOf('const RELEASE_EDGE_SIDES'))+
  'const marks=prepareAssemblyMarks(records,[],log);markEdging(marks.parts,log);verifyAssemblyMarks(marks.checks);',context);
 assert.deepEqual([side,b,a,door,other].map(o=>o.ArtPos),['1','2','3','4','5']);
 assert.deepEqual([side,b,a,door,other].map(o=>o.Designation),['M3-01','M3-02','M3-03','M7-04','M7-05']);
 assert.deepEqual([first.ArtPos,second.ArtPos],['M3','M7']);
 assert.deepEqual(old,{ArtPos:'7.1',Designation:'Контрольный код'});
 assert.equal(props.get(a).get('Позиция конструктора'),'M3-03');
 assert.equal(props.get(door).get('Позиция конструктора'),'M7-04');
 assert.match(log.join('\n'),/ПОЗИЦИИ M3: 1–3[\s\S]*ПОЗИЦИИ M7: 4–5/);
 assert.equal(props.get(a).get('Клей кромки'),'PUR');
 assert.deepEqual([a,b,other,side,door].map(p=>p.TextureOrientation),[2,2,1,0,0]);
 assert.ok(a.built&&b.built&&other.built&&!side.built&&!door.built);
 assert.equal(a.Name,'M3_Фасад верхний');
 a.TextureOrientation=1;
 assert.throws(()=>vm.runInContext('verifyAssemblyMarks(marks.checks)',context),/текстура фасада/);
 a.TextureOrientation=2;b.ArtPos='99';
 assert.throws(()=>vm.runInContext('verifyAssemblyMarks(marks.checks)',context),/маркировку/);
});

test('one continuous sequence counts identical panels, not blocks, in M1, M2, M10 order',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const imports=script.slice(script.indexOf('function assemblyPanels'),script.indexOf('const RELEASE_EDGE_SIDES'));
 const run=release=>{
  const records=[[10,1],[2,5],[1,10]].map(([number,count])=>{
   const children=Array.from({length:count},()=>({Name:'Полка',Thickness:18,panel:true}));
   return {obj:{Name:'Шкаф',children},owners:[],item:{assembly_module:{number}}};
  });
  const ctx={records,release,normalizePanelName:s=>s.toLowerCase(),historyOperations:{RegisterObjectChanging(){}},objectTypeChecker:{ObjectIsPanel:o=>o.panel},
   isServiceFrame:()=>false,objectData:{GetObjectUserProperties:o=>o.props??=new Map(),SetObjectUserProperties(){}},
   asList:o=>({Objects:o.children,Count:o.children?.length??0}),childAt:(list,i)=>list.Objects[i],walkPanels:(obj,f)=>obj.children.forEach(f)};
  return vm.runInNewContext(imports+'const m=prepareAssemblyMarks(records,records.map(r=>r.obj),[],release);verifyAssemblyMarks(m.checks);m.parts;',ctx);
 };
 const rows=run();
 assert.deepEqual(Array.from(rows,r=>r.panel.ArtPos),Array.from({length:16},(_,i)=>String(i+1)));
 assert.deepEqual(Array.from(rows.slice(9),r=>r.mark),['M1-10','M2-11','M2-12','M2-13','M2-14','M2-15','M10-16']);
 const parts=Array.from(rows,r=>({module:r.module,position:r.mark}));
 assert.deepEqual(Array.from(run({parts}),r=>r.mark),parts.map(p=>p.position));
 // An already issued drawing still needs its original lookup code for edge operations.
 const old=run({parts:parts.map((p,i)=>({...p,position:p.module+'-'+String(i-(i<10?0:i<15?10:15)+1).padStart(2,'0')}))});
 assert.deepEqual([old[10].mark,old[10].panel.ArtPos],['M2-01','11']);
});

test('pinned metal drawer helpers stay in the model and only real boards enter the verified BAZIS drilling report',()=>{
 const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const functions=src.slice(src.indexOf('function panelMaterialKind'),src.indexOf('function childAt'))+
  src.slice(src.indexOf('const DIRECT_RUNNERS='),src.indexOf('function fitOpening('))+
  src.slice(src.indexOf('const DRAWER_SERVICE_PANELS'),src.indexOf('function importProject'));
 function fixture(fail=null){
  const wood=(Name,Thickness=16)=>({panel:true,Name,Thickness,MaterialName:'ЛДСП',GMin:{z:0},
   Contour:{Min:{x:0,y:0},Max:{x:490,y:520}},ToObject:p=>p});
  const lower=[wood('Полик'),wood('Задняя ст.')],upper=[wood('З/С AQ LineBox'),wood('Дно AQ LineBox')];
  const helpers=[wood('Вертикальная1',1),wood('Вертикальная1',1),wood('Наполнение AQ LineBox',.1)];
  helpers[2].ArtPos='7';helpers[2].Designation='7';
  const separate=wood('Вертикальная1',18);
  const drawer1={Name:'Шуфляда 1',children:[...lower,...helpers.slice(0,2)]},drawer2={Name:'Шуфляда 2',children:[helpers[2],...upper]};
  const cabinet={Name:'Тумба с шуфлядами',children:[drawer1,drawer2,separate]},model={children:[cabinet]};
  const assembly_module={number:2,name:cabinet.Name,width:600};
  const record=(obj,system)=>({obj,owners:[cabinet],item:{name:obj.Name,assembly_module,...(system?
   {metal_drawer_materials:{},source_sha256:metalDrawerSystems[system].sha}:{})}});
  const records=[record(drawer1,'legrabox-c'),record(drawer2,'aq-203'),record(separate)];
  if(fail==='missing-board')drawer1.children.splice(1,1);
  const panels=[...lower,...upper,separate],props=new Map(),drilled=[],log=[];
  const walkPanels=(obj,visit)=>{if(obj.panel)visit(obj);else for(const child of obj.children)walkPanels(child,visit);};
  const context=vm.createContext({model,records,furnitureObjects:[drawer1,drawer2,separate],log,fail,panels,
   normalizePanelName:name=>name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),protectedOpticalKind:()=>null,
   asList:obj=>({Count:obj.children?.length??0,Objects:obj.children}),childAt:(list,index)=>list.Objects[index],isServiceFrame:()=>false,
   objectTypeChecker:{ObjectIsPanel:obj=>!!obj.panel},
   walkPanels,
   historyOperations:{RegisterObjectChanging(){}},
   objectData:{GetObjectUserProperties:obj=>props.get(obj)??new Map(),SetObjectUserProperties:(obj,value)=>props.set(obj,value)},
   Action:{ArrangePositions(){throw Error('Global numbering must not run');}},
   fastenerOperations:{NewHoleDrilling:()=>({AddBody:panel=>drilled.push(panel),AddFasteners:obj=>assert.equal(obj,model),DrillHoles(){},
    Bodies:{FindBodyInfo:()=>({Holes:{Count:0}})}})}
  });
  const report=()=>vm.runInContext(functions+`
   const marks=prepareAssemblyMarks(records,furnitureObjects,log);
   if(fail==='no-position')panels[0].ArtPos='';
   verifyAssemblyMarks(marks.checks);
   JSON.stringify(nativeDrilling(model,marks.parts));`,context);
  return {report,drilled,panels,helpers,log};
 }
 const valid=fixture(),report=JSON.parse(valid.report());
 assert.deepEqual(valid.drilled,valid.panels);
 assert.deepEqual(report.panels.map(row=>row.mark),['M2-01','M2-02','M2-03','M2-04','M2-05']);
 assert.deepEqual(valid.panels.map(p=>p.ArtPos),['1','2','3','4','5']);
 assert.equal(report.panels.at(-1).name,'Вертикальная1'); // A real panel elsewhere with the same name is still numbered.
 assert.ok(valid.helpers.every(panel=>!panel.ArtPos&&!panel.Designation));
 assert.equal(valid.log.filter(line=>line.startsWith('МАРКИРОВКА ШУФЛЯДЫ:')).length,2);
 assert.throws(fixture('missing-board').report,/дно и задняя стенка/);
 const invalid=fixture('no-position');
 assert.throws(invalid.report,/маркировку/);
 assert.equal(invalid.drilled.length,0);
});

test('a metal kit honours independent drawing positions for rear and bottom even if the donor lists them in reverse',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const imports=script.slice(script.indexOf('function panelMaterialKind'),script.indexOf('function childAt'))+
  script.slice(script.indexOf('function assemblyPanels'),script.indexOf('const RELEASE_EDGE_SIDES'));
 const make=Name=>({Name,Thickness:16,panel:true});
 const bottom1=make('Дно'),rear1=make('Задняя стенка'),bottom2=make('Дно'),rear2=make('Задняя стенка');
 const cabinet={Name:'Тест',children:[]};
 const record=(children,index,part,rear_part)=>{
  const obj={children};cabinet.children.push(obj);
  return {obj,owners:[cabinet],item:{metal_drawer_materials:{},blank_item_id:'a:drawer-0-'+index+'-bottom',
   assembly_module:{number:3,part,rear_part}}};
 };
 const records=[record([rear2,bottom2],1,3,1),record([bottom1,rear1],0,2,4)];
 const ctx=vm.createContext({records,DRAWER_SERVICE_PANELS:new Map(),normalizePanelName:s=>s.toLowerCase(),protectedOpticalKind:()=>null,
  historyOperations:{RegisterObjectChanging(){}},objectTypeChecker:{ObjectIsPanel:o=>o.panel},isServiceFrame:()=>false,
  objectData:{GetObjectUserProperties:o=>o.props??=new Map(),SetObjectUserProperties(){}},
  asList:o=>({Objects:o.children,Count:o.children?.length??0}),childAt:(list,i)=>list.Objects[i],walkPanels:(obj,f)=>obj.children.forEach(f)});
 const rows=vm.runInContext(imports+'const m=prepareAssemblyMarks(records,[]);verifyAssemblyMarks(m.checks);m.parts;',ctx);
 assert.deepEqual(Array.from(rows,r=>[r.mark,r.item,r.panel.ArtPos]),[
  ['M3-01','a:drawer-0-1-rear','1'],['M3-02','a:drawer-0-0-bottom','2'],
  ['M3-03','a:drawer-0-1-bottom','3'],['M3-04','a:drawer-0-0-rear','4']]);
});
