import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs';
import {blankItem} from './blanks-model.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {saveKitchen,standardFields} from './ai-kitchen-project.mjs?v=20261210-manual-loft';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';

const millimetres=(key,name,value,min,max)=>({key,name,value,min,max});
const width=(value,min,max)=>millimetres('width','Ширина',value,min,max);
const height=(value,min,max)=>millimetres('height','Высота',value,min,max);
const depth=(value,min,max)=>millimetres('depth','Глубина',value,min,max);
const guideLengths=[350,400,450,500,550,600];
const machines={washer:{model:'WGG244F9GB',height:848,closed:636,open:1073},dryer:{model:'WQG24509GB',height:842,closed:648,open:1096}};
export const executionReferences={
 'sink-u-drawer':[['Blum LEGRABOX M · схема П-образной шуфляды','https://publications.blum.com/2026/catalogue/en/221/']],
 laundry:[['Bosch WGG244F9GB · инструкция стиральной машины','https://media3.bosch-home.com/Documents/9001828275_A.pdf#page=13'],
  ['Bosch WQG24509GB · инструкция сушильной машины','https://media3.bosch-home.com/Documents/9001704807_A.pdf#page=13']],
};
export const specialExecutions=[
 {id:'sink-u-drawer',name:'Тумба под мойку с П-образной шуфлядой',description:'Компоновка по Blum LEGRABOX M',
  dimensions:[width(800,600,1000),height(720,650,850),depth(550,480,650),
   {...millimetres('guideLength','Номинальная длина направляющих',500,350,600),choices:guideLengths},
   millimetres('cutWidth','Ширина выреза под сифон',240,140,450),millimetres('cutDepth','Глубина выреза под сифон',230,120,350),
   millimetres('cutOffset','Смещение сифона от центра',0,-200,200)]},
 {id:'corner-mechanism',name:'Угловая тумба с выдвижным механизмом',description:'Пробная компоновка DUSLAR TITAN с левой или правой блендой',
  dimensions:[width(1000,936,1004),height(720,636,850),depth(540,520,550),
   millimetres('face','Ширина выдвижного фасада',450,450,500),millimetres('filler','Ширина бленды',50,40,100),
   millimetres('clearance','Проверяемая зона выдвижения перед фасадом',600,0,1800)],side:true},
 {id:'island',name:'Кухонный остров',description:'Два корпуса под общей столешницей, доступ со всех сторон',
  dimensions:[width(1200,900,2400),height(858,780,1050),depth(650,600,900)]},
 {id:'peninsula',name:'Кухонный полуостров',description:'Два корпуса под общей столешницей с примыканием к стене',
  dimensions:[width(1200,900,2400),height(858,780,1050),depth(650,600,900)],side:true},
 {id:'laundry',name:'Шкаф для стиральной и сушильной машин',description:'Две открытые ниши по габаритам стиральной и сушильной машин Bosch',
  dimensions:[width(1380,1280,2000),height(2220,1800,2700),depth(700,650,850),
   millimetres('machineHeight','Высота наибольшей машины с регулировкой',860,650,1000),
   millimetres('machineWidth','Ширина каждой машины',598,450,750),
   millimetres('washerDepth','Глубина стиральной машины с закрытым люком',636,450,800),
   millimetres('dryerDepth','Глубина сушильной машины с закрытым люком',648,450,800),
   millimetres('serviceGap','Запас для коммуникаций сзади',50,0,180)]},
 {id:'shoe-bench',name:'Прихожая с сиденьем и закрытой обувницей',description:'Две распашные дверцы, полка для обуви и усиленное сиденье',
  dimensions:[width(900,600,1200),height(460,400,540),depth(380,330,480)]},
];

const titans={left:'10050033',right:'10050034'};
export const titanInstructions={
 left:'https://duslar.biz/catalog/vydvizhnye-sistemy/volshebnyy-ugolok/volshebnyy-ugolok-nelio-vydvizhnoy-fasad-450-500-mm-levyy-antratsit.html',
 right:'https://duslar.biz/catalog/vydvizhnye-sistemy/volshebnyy-ugolok/volshebnyy-ugolok-nelio-vydvizhnoy-fasad-450-500-mm-pravyy-antratsit.html',
};
export const executionDraftReasons={
 'sink-u-drawer':'Подтвердите положение сифона и крепление Blum LEGRABOX M при рабочем замере перед выпуском.',
 'corner-mechanism':'Подтвердите выбранный артикул, положение бленды, траекторию рядом с соседним фасадом и присадку механизма по схеме поставщика.',
 laundry:'Проверьте выбранные модели, доступ к коммуникациям и свободный воздухозабор сушильной машины на объекте.',
};

export function executionInputs(solution, values={}){
 if(!solution)throw Error('Выберите исполнение.');
 const sizes=Object.fromEntries(solution.dimensions.map(({key,name,value,min,max,choices})=>{
  const number=Number(values[key]??value);
  if(choices&&!choices.includes(number))throw Error(name+' · '+choices.join(', ')+' мм.');
  if(!Number.isInteger(number)||number<min||number>max)throw Error(`${name} — от ${min} до ${max} мм.`);
  return [key,number];
 }));
 if(solution.side){
  const side=values.side??'left';
  if(!['left','right'].includes(side))throw Error('Выберите левое или правое исполнение.');
  sizes.side=side;
 }
 return sizes;
}

function buildCase(adapter,name,dimensions,options={}){
 const {width,height,depth}=dimensions;
 const {recipe,...fields}=options;
 const spec=wardrobeSpec({...newWardrobe(),width,height,depth,clearLayout:true,...fields});
 if(recipe==='sink'){
  spec.recipe=recipe;delete spec.sectionShelves;delete spec.joints;delete spec.dividerSetback;
 }
 const {body_variant_id:bodyMaterialId,front_variant_id:frontMaterialId}=DEFAULT_MATERIALS;
 const plan=prepareAssistantPlan(adapter,{action:'create',spec},{cabinetName:name,bodyMaterialId,frontMaterialId,
  rowPosition:{x:0,z:0,elevation_mm:0,rotation:0}});
 applyAssistantPlan(adapter,plan);
 return plan.items[0].assistant_carcass;
}

function markedDraft(adapter,group,kind,details,panels=[]){
 const reference={kind,...details};
 const parts=adapter.items.filter(it=>it.assistant_carcass?.group_id===group.group_id);
 for(const item of parts)item.draft_execution=reference;
 for(const panel of panels)adapter.state.items.push({...panel,assistant_carcass:group,draft_execution:reference});
 adapter.select(parts[0].item_id);
 const notes=[adapter.state.production_note,executionDraftReasons[kind]].filter(Boolean);
 adapter.state.production_note=notes.join('\n').slice(0,2500);
}

function panel(group,key,name,axis,length,width,x,z,elevation,thickness=18,material=DEFAULT_MATERIALS.body_variant_id){
 return blankItem({item_id:group.group_id+':'+key,name,blank_axis:axis,blank_length_mm:length,
  blank_width_mm:width,blank_thickness_mm:thickness,blank_edge_code:axis==='front'?'1111':'0000',
  blank_edge_thickness_mm:axis==='front'?2:1,x,z,elevation_mm:elevation,
  body_variant_id:material});
}

function sink(adapter,name,p){
 const stock=p.width-72,inner=stock-(stock-p.cutWidth)%2,drawerDepth=p.guideLength-10;
 if(p.guideLength+5>p.depth)throw Error('Для выбранных направляющих оставьте в корпусе ещё 5 мм монтажного запаса.');
 const left=(inner-p.cutWidth)/2+p.cutOffset,right=inner-p.cutWidth-left;
 if(Math.min(left,right)<100)throw Error('С обеих сторон выреза под сифон оставьте не менее 100 мм для эскиза шуфляды.');
 if(drawerDepth-p.cutDepth<100)throw Error('Перед вырезом под сифон оставьте не менее 100 мм для эскиза шуфляды.');
 const g=buildCase(adapter,name,p,{back:false,recipe:'sink'});
 const z=p.depth/2-20, y=Math.round(p.height*.48);
 const slab=(key,title,length,depth,x,at)=>panel(g,key,title,'horizontal',length,depth,x,at,y,16,null);
 const panels=[
  slab('u-front','Шуфляда · передний участок дна',inner,drawerDepth-p.cutDepth,0,z-(drawerDepth-p.cutDepth)/2),
  slab('u-left','Шуфляда · дно слева от сифона',left,p.cutDepth,-inner/2+left/2,z-drawerDepth+p.cutDepth/2),
  slab('u-right','Шуфляда · дно справа от сифона',right,p.cutDepth,inner/2-right/2,z-drawerDepth+p.cutDepth/2),
  panel(g,'u-face','Эскиз выдвижного фасада','back',p.width-4,188,0,p.depth/2+9,y-30),
 ];
 markedDraft(adapter,g,'sink-u-drawer',{cutout_width:p.cutWidth,cutout_depth:p.cutDepth,cutout_offset:p.cutOffset,
  guide_length:p.guideLength},panels);
}

function corner(adapter,name,p){
 const g=buildCase(adapter,name,p,{back:false,topFit:'overlay'});
 const sign=p.side==='left'?-1:1,front=p.depth/2+9;
 const offset=p.width/2-p.face/2;
 const panels=[panel(g,'mechanism-face','Пробный выдвижной фасад TITAN','front',p.height-4,p.face,sign*offset,front,2),
  panel(g,'mechanism-filler','Бленда угловой тумбы','front',p.height-4,p.filler,
   sign*(p.width/2-p.face-p.filler/2-3),front,2)];
 for(const [key,w,d,x,z] of [['outer',252,454,sign*(p.width/2-156),8],['inner',478,364,-sign*(p.width/2-274),-25]]){
  for(const [tier,y] of [86,328].entries())
   panels.push(panel(g,`titan-basket-${key}-${tier}`,'Габарит корзины TITAN','horizontal',w,d,x,z,y,18,null));
 }
 markedDraft(adapter,g,'corner-mechanism',{side:p.side,article:titans[p.side],
  facade_width:p.face,filler_width:p.filler,opening_clearance:p.clearance},panels);
}

function kitchenBlock(adapter,name,p,wall){
 const span=(wall?adapter.room.width:p.width)/2;
 const start=wall?(p.side==='left'?-span:span-p.width):-p.width/2;
 const first=Math.floor(p.width/2),z=0;
 let focus=null;
 for(const [offset,w] of [[0,first],[first,p.width-first]]){
  const fields=standardFields(adapter,'base-swing');
  Object.assign(fields,{width:w,height:p.height-138,worktopDepth:p.depth,worktopThickness:38,
   depth:Math.min(p.depth-38,650),rearGap:0,swing:w>600?'pair':'left'});
  focus=saveKitchen(adapter,{fields,name,rowPosition:{x:start+offset+w/2,z,rotation:0,elevation_mm:0}});
 }
 adapter.select(focus+':left');
}

function laundry(adapter,name,p){
 const bay=(p.width-54)/2;
 if(bay<Math.max(600,p.machineWidth+2))throw Error('Для выбранных машин увеличьте ширину шкафа. Чистый проём для Bosch — от 600 мм.');
 if(Math.max(p.washerDepth,p.dryerDepth)+p.serviceGap>p.depth)throw Error('Увеличьте глубину шкафа с учётом люков и заднего запаса для коммуникаций.');
 const level=p.machineHeight+80;
 const g=buildCase(adapter,name,p,{sections:2,sectionShelves:[1,1],back:false,bottomFit:'none',
  braceOffset:level+100,shelfChoices:[['board/confirmat'],['board/confirmat']],
  shelfLevels:[[{mode:'floor',mm:level}],[{mode:'floor',mm:level+32}]]});
 const depths={washer:p.washerDepth,dryer:p.dryerDepth};
 const panels=Object.entries(machines).map(([key,profile],index)=>{
  const center=(index?1:-1)*(bay+18)/2;
  const door=-p.depth/2+p.serviceGap+depths[key];
  const h=Math.min(profile.height+(p.machineHeight-860),p.machineHeight);
  return panel(g,'laundry-'+key,'Bosch '+profile.model,'back',p.machineWidth,h,center,door-9,0,18,null);
 });
 markedDraft(adapter,g,'laundry',{machine_height:p.machineHeight,machine_width:p.machineWidth,
  washer_closed_depth:p.washerDepth,dryer_closed_depth:p.dryerDepth,service_gap:p.serviceGap},panels);
}

export function buildSpecialExecution(adapter,solution,values){
 const dimensions=executionInputs(solution,values);
 const {id,name}=solution;
 switch(id){
 case 'sink-u-drawer':sink(adapter,name,dimensions);break;
 case 'corner-mechanism':corner(adapter,name,dimensions);break;
 case 'island':kitchenBlock(adapter,name,dimensions,false);break;
 case 'peninsula':kitchenBlock(adapter,name,dimensions,true);break;
 case 'laundry':laundry(adapter,name,dimensions);break;
 case 'shoe-bench':{
  const group=buildCase(adapter,name,{...dimensions,depth:dimensions.depth-21},
   {sectionShelves:[1],front:{swing:'pair',offset:90},topFit:'overlay',gluedPanels:['top'],
    dresser:{installation:'floor',bays:[{kind:'shelves',shelves:1,swing:'pair'}]}});
  adapter.select(group.group_id+':left');
  break;
 }
 default:throw Error('Исполнение не найдено.');
 }
}
