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

test('the BAZIS numbering pass copies the final position and preserves the positions of existing model objects',()=>{
 const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const old={ArtPos:'7.1',Designation:'Контрольный код'},panel={ArtPos:'M2-03',Designation:'M2-03',Butts:{Count:2}};
 const cabinet={Name:'Верхний распашной 1',ArtPos:'M2',Designation:'M2'};
 const props=new WeakMap([[panel,new Map()],[cabinet,new Map()]]);
 const previous=[{obj:old,position:old.ArtPos,designation:old.Designation}];
 const checks=[{obj:cabinet,mark:'M2',block:true},{obj:panel,mark:'M2-03'}],parts=[{panel,mark:'M2-03',edging:edging('economy','pur')}];
 const log=[];
 const context=vm.createContext({model:{},previous,checks,parts,log,
  Action:{ArrangePositions(mode){
   assert.equal(mode,1);assert.equal(panel.ArtPos,'');assert.equal(cabinet.ArtPos,'M2');
   cabinet.ArtPos=''; // The workshop's active BAZIS settings may skip assembly-unit positions.
   panel.ArtPos='2.3';old.ArtPos='99';old.Designation='99';return true;
  }},
  historyOperations:{RegisterObjectChanging(){}},
  objectData:{GetObjectUserProperties(obj){return props.get(obj);},SetObjectUserProperties(){}}
 });
 vm.runInContext(src.slice(src.indexOf('function useHierarchicalPositions'),src.indexOf('function verifyAssemblyMarks'))+
  'useHierarchicalPositions(model,{checks,parts},previous,log);markEdging(parts,log);',context);
 assert.deepEqual([panel.ArtPos,panel.Designation,parts[0].mark],['2.3','2.3','2.3']);
 assert.deepEqual([cabinet.ArtPos,cabinet.Designation],['M2','M2']);
 assert.deepEqual(old,{ArtPos:'7.1',Designation:'Контрольный код'});
 assert.equal(props.get(panel).get('Позиция конструктора'),'M2-03');
 assert.equal(props.get(panel).get('Клей кромки'),'PUR');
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
  const separate=wood('Вертикальная1',18);
  const drawer1={Name:'Шуфляда 1',children:[...lower,...helpers.slice(0,2)]},drawer2={Name:'Шуфляда 2',children:[helpers[2],...upper]};
  const cabinet={Name:'Тумба с шуфлядами',children:[drawer1,drawer2,separate]},model={children:[cabinet]};
  const assembly_module={number:2,name:cabinet.Name,width:600};
  const record=(obj,system)=>({obj,owners:[cabinet],item:{name:obj.Name,assembly_module,...(system?
   {metal_drawer_materials:{},source_sha256:metalDrawerSystems[system].sha}:{})}});
  const records=[record(drawer1,'legrabox-c'),record(drawer2,'aq-171'),record(separate)];
  if(fail==='missing-board')drawer1.children.splice(1,1);
  const panels=[...lower,...upper,separate],props=new Map(),drilled=[],log=[];
  const walkPanels=(obj,visit)=>{if(obj.panel)visit(obj);else for(const child of obj.children)walkPanels(child,visit);};
  const context=vm.createContext({model,records,furnitureObjects:[drawer1,drawer2,separate],log,
   normalizePanelName:name=>name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),protectedOpticalKind:()=>null,
   asList:obj=>({Count:obj.children?.length??0,Objects:obj.children}),childAt:(list,index)=>list.Objects[index],isServiceFrame:()=>false,
   objectTypeChecker:{ObjectIsPanel:obj=>!!obj.panel},
   walkPanels,
   historyOperations:{RegisterObjectChanging(){}},
   objectData:{GetObjectUserProperties:obj=>props.get(obj)??new Map(),SetObjectUserProperties:(obj,value)=>props.set(obj,value)},
   Action:{ArrangePositions(){panels.forEach((panel,index)=>{if(fail!=='no-position'||panel!==lower[0])panel.ArtPos=String(index+1);});return true;}},
   fastenerOperations:{NewHoleDrilling:()=>({AddBody:panel=>drilled.push(panel),AddFasteners:obj=>assert.equal(obj,model),DrillHoles(){},
    Bodies:{FindBodyInfo:()=>({Holes:{Count:0}})}})}
  });
  const report=()=>vm.runInContext(functions+`
   const marks=prepareAssemblyMarks(records,furnitureObjects,log);
   useHierarchicalPositions(model,marks,[],log);
   verifyAssemblyMarks(marks.checks);
   JSON.stringify(nativeDrilling(model,marks.parts));`,context);
  return {report,drilled,panels,helpers,log};
 }
 const valid=fixture(),report=JSON.parse(valid.report());
 assert.deepEqual(valid.drilled,valid.panels);
 assert.deepEqual(report.panels.map(row=>row.mark),['1','2','3','4','5']);
 assert.equal(report.panels.at(-1).name,'Вертикальная1'); // A real panel elsewhere with the same name is still numbered.
 assert.ok(valid.helpers.every(panel=>panel.ArtPos===undefined));
 assert.equal(valid.log.filter(line=>line.startsWith('МАРКИРОВКА ШУФЛЯДЫ:')).length,2);
 assert.throws(fixture('missing-board').report,/дно и задняя стенка/);
 const invalid=fixture('no-position');
 assert.throws(invalid.report,/нет позиции детали/);
 assert.equal(invalid.drilled.length,0);
});
