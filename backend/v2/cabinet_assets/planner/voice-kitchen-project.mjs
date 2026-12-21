import {StateAdapter} from './state-adapter.mjs';
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {applyKitchenFacadeMaterial,saveKitchen,standardFields} from './ai-kitchen-project.mjs?v=20261212-smart-wall';
import {startKitchenPlanning,KITCHEN_PLANNING_DEFAULTS,KITCHEN_HANDLE_DEFAULT} from './kitchen-planning.mjs';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {kitchenWallOffset,selectedCarcass} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {defaultFixture,fixturePlans} from './worktop-fixtures.mjs';
import {addRowTrim,fitKitchenTrims} from './kitchen-trims.mjs';
import {worldPoint,resolveBlankBindings} from './blank-bindings.mjs';
import {joinPlinths,splitPlinths} from './wardrobe-plinth-runs.mjs';
import {roomError} from './room-plan.mjs';
import {rowWalls} from './wardrobe-row.mjs';
import {layoutJoints} from './corner-layout.mjs';
import {cabinetPlacementItems} from './cabinet-actions.mjs';

const metaOf=(a,id)=>a.items.find(i=>i.assistant_carcass?.group_id===id)?.assistant_carcass;
const modelOf=(a,id)=>metaOf(a,id)?.spec.kitchenModel;
const stop=message=>{throw Error(message);};
function selectGroup(a,model){
 const ids=new Set(a.items.filter(i=>i.assistant_carcass?.spec.kitchenModel===model).map(i=>i.assistant_carcass.group_id));
 const id=ids.size===1?[...ids][0]:a.selected?.assistant_carcass?.group_id;
 if(!ids.has(id))stop(model==='base-sink'?'Выберите тумбу под мойку на сцене.':'Выберите на сцене тумбу с двумя шуфлядами.');
 a.select(a.items.find(i=>i.assistant_carcass?.group_id===id).item_id);
 return id;
}
function addDrawer(a){
 selectGroup(a,'base-drawer-unit');
 const current=selectedCarcass(a),fields=kitchenFields('base-drawer-unit',current.metadata.spec);
 if(fields.workshop.drawers!==2)stop('В этой тумбе уже три шуфляды. Выберите тумбу с двумя.');
 fields.workshop.drawers=3;
 saveKitchen(a,{current,fields});
 return current.metadata.name+' · 2 → 3';
}
function moveSink(a,direction){
 const sink=selectGroup(a,'base-sink'),rotation=metaOf(a,sink).position.rotation;
 const wall=Object.keys(rowWalls).find(key=>rowWalls[key]===rotation);
 const {members}=kitchenRowSpace(a.items,a.room,wall,'base');
 const i=members.findIndex(m=>m.id===sink),adjacent=members[i+direction];
 if(i<0||!adjacent||!['base-swing','base-dishwasher','base-drawer-unit'].includes(modelOf(a,adjacent.id))||
   a.items.some(it=>it.assistant_carcass?.group_id===adjacent.id&&it.worktop_fixture))
  stop('В эту сторону нет соседней тумбы для обмена. Проверьте край ряда, пенал и варочную.');
 const pair=[members[i],adjacent].sort((a,b)=>a.start-b.start);
 if(Math.abs(pair[0].end-pair[1].start)>.01)stop('Между тумбами есть зазор. Переместите их вручную.');
 // The corner mate has machined joints. Never transfer its hardware to the sink.
 if(layoutJoints(cabinetPlacementItems(a.items),a.room).some(j=>j.kind==='corner'&&[sink,adjacent.id].includes(j.b)))
  stop('Соседняя тумба соединена с углом. Измените примыкание в карточке угла.');
 const swaps=new Map([[sink,adjacent.id],[adjacent.id,sink]]);
 const offsets=new Map([[pair[0].id,pair[1].end-pair[1].start],[pair[1].id,pair[0].start-pair[0].end]]);
 const moved=splitPlinths(a.items).map(it=>{
  const trim=it.kitchen_trim;
  if(trim?.appliance)return it;
  if(trim&&swaps.has(trim.cabinet_id)){
   if(trim.mount!=='wall'||trim.tier==='tall')stop('Проверьте торцевые планки перед переносом.');
   return {...it,kitchen_trim:{...trim,cabinet_id:swaps.get(trim.cabinet_id)}};
  }
  const meta=it.assistant_carcass;
  if(!offsets.has(meta?.group_id))return it;
  const delta=worldPoint({x:offsets.get(meta.group_id),z:0},rotation);
  const shift=p=>({...p,x:p.x+delta.x,z:p.z+delta.z});
  return {...shift(it),assistant_carcass:{...meta,position:shift(meta.position)}};
 });
 a.state.items=fitKitchenTrims(resolveBlankBindings(joinPlinths(moved)),a.room);
 return members[i].name+' ↔ '+adjacent.name;
}

function fields(a,id,width,swing){
 const f=standardFields(a,id);f.width=width;
 if(swing)f.swing=swing;
 if(id==='base-drawer-unit')f.workshop.drawers=2;
 return f;
}
function place(a,wall,start,f,fixture){
 const spec=kitchenSpec(f),box=surroundLayout(spec);
 const row=kitchenRowSpace([],a.room,wall,f.id.startsWith('wall-')?'wall':'base');
 const pos=nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation,start+box.width/2);
 return saveKitchen(a,{fields:f,fixture,rowPosition:pos});
}
function startCorner(a,center){
 const root=place(a,'A',a.room.width-1050,fields(a,'base-corner',1050,'right'));
 const connect=width=>{
  a.select(root+':left');
  const current=selectedCarcass(a);
  saveKitchen(a,{current,fields:kitchenFields('base-corner',current.metadata.spec),
   returnFields:fields(a,'base-swing',width,width>600?'pair':'right')});
  return kitchenRowSpace(a.items,a.room,'B','base').members[0];
 };
 let first=connect(400);
 if(!first)stop('Нет места для примыкающей тумбы на стене B.');
 if(center){
  const wanted=Math.round(center-300-first.start);
  if(wanted<300)stop('Мойка попадает в угол. Уточните расстояние от угла до центра окна.');
  first=connect(wanted<=1000?wanted:Math.min(1000,wanted-300));
 }
 return first;
}

// Reserve all appliances first. Only plain storage may consume spare space.
function arrangeRun({start,end,sink,cook,center,corner,side},p){
 const units=[];
 const push=(id,width,options={})=>units.push({id,width,...options});
 const storage=amount=>{
  let rest=Math.floor(amount);
  while(rest>=300){
   const w=rest>1000?Math.min(1000,rest-300):rest;
   push('base-swing',w);rest-=w;
  }
  return rest;
 };
 const width=()=>units.reduce((s,u)=>s+u.width,0);
 const tall=()=>{
  if(p.fridge!=='none')push('tall-fridge',600);
  if(p.tower)push('tall-appliance',600);
 };
 if(side==='A'&&p.fridge!=='right')tall();
 const tail=p.fridge==='right'&&(!corner||side==='B')?600+(p.tower?600:0):0;
 if(sink){
  if(center){
   const before=center-300-start-width();
   if(before<-.5)stop('Для мойки у окна недостаточно места. Уточните центр окна или расположение пеналов.');
   const gap=storage(before+.5);
   if(gap>0){
    if(side==='B'||width())stop('Между мойкой и соседними шкафами мало места. Уточните центр окна.');
    start+=gap;
   }
  }
  push('base-sink',600);
  if(p.dishwasher)push('base-dishwasher',p.dishwasher);
 }
 const reserve=cook?600:0;
 const free=Math.floor(end-start-width()-reserve-tail);
 if(free<0)stop('Стена '+side+' · Для выбранных модулей не хватает '+(-free)+' мм. Проверьте размеры и состав техники.');
 let rest=free;
 if(cook&&p.tower){
  const extra=Math.min(free,400);push('base-drawer-unit',600+extra,{hob:true});rest-=extra;
 }else if(cook){
  if(free>=300){
   const drawers=Math.min(800,free);push('base-drawer-unit',drawers);rest-=drawers;
  }
  push('base-oven',600,{hob:true});
 }
 storage(rest);
 if(tail){if(p.tower)push('tall-appliance',600);push('tall-fridge',600);}
 if(side==='A'&&corner){
  const gap=end-start-width();
  if(center&&gap>.5)stop('Между тумбами и углом остаётся зазор. Уточните центр окна или расположение мойки.');
  start+=gap;
 }
 return {units,start};
}
function createKitchen(a,p,notes){
 if(a.items.length)stop('Откройте пустой проект для создания кухни. Текущий проект сохранится.');
 const room=a.room,corner=p.shape==='corner';
 if(!['straight','corner'].includes(p.shape)||![0,450,600].includes(p.dishwasher)||
    !['left','right','none'].includes(p.fridge))stop('Уточните форму кухни и состав техники.');
 if(![p.width,p.depth,p.height].every(Number.isInteger))stop('Укажите размеры помещения в миллиметрах.');
 if((room.features?.length||room.measurements)&&['width','depth','height'].some(k=>room[k]!==p[k]))
  stop('В комнате уже есть привязки. Сначала измените размеры в разделе «Комната».');
 Object.assign(room,{width:p.width,depth:p.depth,height:p.height,setup_complete:true});
 room.features??=[];
 const bad=roomError(room);if(bad)stop(bad);
 startKitchenPlanning(a);
 const prefs=a.state.kitchenParameters={...structuredClone(KITCHEN_PLANNING_DEFAULTS),...a.state.kitchenParameters,
  upperTop:p.ceiling?'ceiling':'open',
  lowerHandle:p.gola?{...KITCHEN_HANDLE_DEFAULT,article:'118124',edge:'top'}:{...KITCHEN_HANDLE_DEFAULT}};
 if(p.ceiling)prefs.upperLevelMode='ceiling';
 else delete prefs.upperLevelMode;
 if(p.frontId)prefs.frontMaterialId=p.frontId;
 const sinkWall=corner&&p.sinkWall!=='A'?'B':'A';
 const window=room.features.find(f=>f.kind==='window'&&f.wall===sinkWall.toLowerCase());
 const center=p.window?(p.center??(window?window.offset+window.width/2:null)):null;
 if(p.window&&!center&&!p.deferWindow)stop('Укажите центр окна в мм или отметьте «Уточнить при замере».');
 if(p.window&&center&&(!Number.isFinite(center)||center<300||center>(sinkWall==='A'?room.width:room.depth)-300))
  stop('Центр окна выходит за доступную зону мойки.');
 if(p.window&&!center)notes.push('Мойка поставлена предварительно. Уточните центр окна и высоту подоконника.');
 if(p.window&&center)notes.push('Центр окна от начала стены '+sinkWall+' · '+center+' мм. Проверьте подоконник и смеситель.');
 const first=corner?startCorner(a,sinkWall==='B'?center:null):null;
 const uppers=[];
 if(first)uppers.push({side:'B',x:first.start,width:first.end-first.start});
 for(const side of corner?['A','B']:['A']){
  const main=side==='A',span=main?room.width:room.depth,sink=side===sinkWall;
  const {start,units}=arrangeRun({start:main?50:first.end,end:span-(main&&corner?1050:50),
   sink,center:sink?center:null,cook:!corner||!sink,corner,side},p);
  let x=start;
  for(const [index,u] of units.entries()){
   const door=['base-sink','base-swing'].includes(u.id)?(u.width>600?'pair':'left'):null;
   const f=fields(a,u.id,u.width,door);
   if(u.id==='tall-appliance')f.workshop.microwave=p.microwave;
   const fixture=u.hob?{...defaultFixture('hob'),hood:'chimney'}:u.id==='base-sink'?defaultFixture('sink'):undefined;
   const id=place(a,side,x,f,fixture);
   if(!index&&main&&start>=40)addRowTrim(a,id,'left',start);
   if(index===units.length-1&&!(main&&corner))addRowTrim(a,id,'right',span-x-u.width);
   if(!u.hob&&!u.id.startsWith('tall-')&&!(p.window&&u.id==='base-sink'))uppers.push({side,x,width:u.width});
   x+=u.width;
  }
 }
 for(const {side,x,width} of uppers){
  const span=side==='A'?room.width:room.depth;
  if(room.features.some(f=>['window','door'].includes(f.kind)&&f.wall===side.toLowerCase()&&f.offset<x+width&&f.offset+f.width>x))continue;
  const id=place(a,side,x,fields(a,'wall-swing',width,width>600?'pair':'left'));
  if(side==='A'&&x>=40&&x<350)addRowTrim(a,id,'left',x);
  if(span-x-width>=40&&span-x-width<350)addRowTrim(a,id,'right',span-x-width);
 }
 if(!a.items.some(it=>it.assistant_carcass?.spec.kitchenModel==='wall-swing'))notes.push('Над выбранными модулями нет места для верхних шкафов.');
 notes.push('Сверьте технику, воду, вентиляцию и размеры перед производством.');
 a.state.production_note=[a.state.production_note,...notes].filter(Boolean).join('\n').slice(0,2500);
 a.select(null);
 return corner?'Угловая кухня · A + B':'Прямая кухня · A';
}

export function prepareKitchenCommand(adapter,p){
 const state=structuredClone(adapter.state),notes=[];
 let selected=adapter.selected?.item_id??null;
 const a=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
 let title;
 switch(p.action){
  case 'create':title=createKitchen(a,p,notes);break;
  case 'drawer':title=addDrawer(a);break;
  case 'sink_left':case 'sink_right':
   title=moveSink(a,p.action==='sink_left'?-1:1);notes.push('Проверьте привязки к окну, воде и канализации.');break;
  case 'fronts':case 'cheaper':{
   if(!p.frontId||Number(adapter.material(p.frontId)?.thickness)!==18)stop('Выберите декор 18 мм в каталоге.');
   const count=applyKitchenFacadeMaterial(a,p.frontId);
   if(!count)stop('В проекте нет подходящих кухонных фасадов 18 мм.');
   title='Замена фасадов 18 мм · '+count;
   notes.push('Индивидуальные декоры этих фасадов тоже изменятся. Стекло и рамочные фасады сохранятся.');
   break;
  }
  default:stop('Уточните команду.');
 }
 for(const it of a.items){
  const problem=a.validate(it,a.items,{checkMaterial:false});
  if(problem)stop(it.name+' · '+problem);
 }
 const error=fixturePlans(a.items,a.room).find(f=>f.error);
 if(error)stop(error.error);
 const rows=[];
 for(const side of ['A','B','C','D']){
  const row=kitchenRowSpace(a.items,a.room,side,'base');
  if(!row.members.length)continue;
  const upper=kitchenRowSpace(a.items,a.room,side,'wall').members.filter(m=>!row.members.some(base=>base.id===m.id));
  const measure=m=>{
   const meta=metaOf(a,m.id),s=meta?.spec;
   return {...m,width:m.end-m.start,model:s?.kitchenModel,drawers:s?.workshop?.drawers,microwave:s?.workshop?.microwave,
    hob:a.items.some(it=>it.assistant_carcass?.group_id===m.id&&it.worktop_fixture?.kind==='hob')};
  };
  rows.push({side,span:row.span,units:row.members.map(measure),upper:upper.map(measure)});
 }
 return {state,selected,notes,title,rows};
}
