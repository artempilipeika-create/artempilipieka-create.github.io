import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs';
import {blankItem} from './blanks-model.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {buildKitchenBlock,buildShoeBench} from './special-finished-units.mjs';
import {titanLayout,titanLimits} from './titan-fitting.mjs';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';

export {titanInstructions} from './titan-fitting.mjs';
import {planSinkDrawer,sinkGuideLengths,sinkLegraboxDimensions,sinkLegraboxReferences} from './sink-legrabox.mjs';

const millimetres=(key,name,value,min,max)=>({key,name,value,min,max});
const width=(value,min,max)=>millimetres('width','Ширина',value,min,max);
const height=(value,min,max)=>millimetres('height','Высота',value,min,max);
const depth=(value,min,max)=>millimetres('depth','Глубина',value,min,max);
const machines={washer:{model:'WGG244F9GB',height:848,closed:636,open:1073},dryer:{model:'WQG24509GB',height:842,closed:648,open:1096}};
export const executionReferences={
 'sink-u-drawer':sinkLegraboxReferences,
 laundry:[['Bosch WGG244F9GB · инструкция стиральной машины','https://media3.bosch-home.com/Documents/9001828275_A.pdf#page=13'],
  ['Bosch WQG24509GB · инструкция сушильной машины','https://media3.bosch-home.com/Documents/9001704807_A.pdf#page=13']],
};
export const specialExecutions=[
 {id:'sink-u-drawer',name:'Тумба под мойку с П-образной шуфлядой',description:'Цельное дно с вырезом под сифон. Габариты по Blum LEGRABOX M',
  dimensions:[width(800,600,1000),height(720,650,850),depth(550,480,650),
   {...millimetres('guideLength','Номинальная длина направляющих',500,350,600),choices:sinkGuideLengths},
   millimetres('cutWidth','Ширина выреза под сифон',240,140,450),millimetres('cutDepth','Глубина выреза от задней кромки дна',230,120,350),
   millimetres('cutOffset','Смещение выреза от центра, плюс вправо',0,-200,200)]},
 {id:'corner-mechanism',name:'Угловая тумба с выдвижным механизмом',description:'DUSLAR TITAN 10050033 / 10050034 с выдвижным фасадом',
  dimensions:[width(1000,...titanLimits.width),height(720,...titanLimits.height),depth(540,...titanLimits.depth),
   millimetres('face','Ширина выдвижного фасада',450,...titanLimits.face),millimetres('filler','Ширина бленды',50,40,100),
   millimetres('clearance','Проверяемая зона выдвижения перед фасадом',600,0,1800)],side:true},
 {id:'island',name:'Кухонный остров',description:'Два корпуса под общей столешницей с отделкой тыльной стороны',
  dimensions:[width(1200,900,2400),height(858,780,1050),depth(650,600,900)]},
 {id:'peninsula',name:'Кухонный полуостров',description:'Корпуса под общей столешницей с примыканием к стене',
  dimensions:[width(1200,900,2400),height(858,780,1050),depth(650,600,900)],side:true},
 {id:'laundry',name:'Шкаф для стиральной и сушильной машин',description:'Две открытые ниши по габаритам стиральной и сушильной машин Bosch',
  dimensions:[width(1380,1280,2000),height(2220,1800,2700),depth(700,650,850),
   millimetres('machineHeight','Высота наибольшей машины с регулировкой',860,650,1000),
   millimetres('machineWidth','Ширина каждой машины',598,450,750),
   millimetres('washerDepth','Глубина стиральной машины с закрытым люком',636,450,800),
   millimetres('dryerDepth','Глубина сушильной машины с закрытым люком',648,450,800),
   millimetres('washerOpenDepth','Полная глубина стиральной машины с открытым люком',machines.washer.open,500,1450),
   millimetres('dryerOpenDepth','Полная глубина сушильной машины с открытым люком',machines.dryer.open,500,1450),
   millimetres('serviceGap','Запас для коммуникаций сзади',50,0,180)]},
 {id:'shoe-bench',name:'Прихожая с сиденьем и закрытой обувницей',description:'Две распашные дверцы, две полки и усиленное сиденье',
  dimensions:[width(900,600,1200),height(460,400,540),depth(380,330,480)]},
];

export const executionDraftReasons={
 'sink-u-drawer':'Для выпуска замерьте мойку, сифон и трубы на всём ходе шуфляды. Сверьте крепления и присадку цельного дна с рабочим образцом.',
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
  backMaterialId:spec.backThickness?bodyMaterialId:undefined,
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
 const plan=planSinkDrawer(p);
 const g=buildCase(adapter,name,p,{back:false,recipe:'sink'});
 const panels=[
  panel(g,'u-base','Шуфляда · цельное П-образное дно','horizontal',plan.bottomWidth,plan.bottomDepth,
   0,plan.bottomCentreZ,plan.elevation,sinkLegraboxDimensions.bottomThickness,null),
  panel(g,'u-face','Эскиз выдвижного фасада','front',188,p.width-4,0,p.depth/2+9,plan.elevation-30,18,
   DEFAULT_MATERIALS.front_variant_id),
 ];
 markedDraft(adapter,g,'sink-u-drawer',plan.draft,panels);
}

function corner(adapter,name,p){
 const g=buildCase(adapter,name,p,{back:false,topFit:'overlay'});
 const {facade,filler,baskets,reference}=titanLayout(p);
 const frontPanel=(key,title,{width,height,x,z})=>panel(g,key,title,'front',height,width,x,z,2);
 const panels=[
  frontPanel('mechanism-face','Выдвижной фасад TITAN',facade),
  frontPanel('mechanism-filler','Бленда угловой тумбы',filler),
  ...baskets.map(({key,width,depth,x,z,y})=>panel(g,key,'Корзина TITAN','horizontal',width,depth,x,z,y,18,null)),
 ];
 markedDraft(adapter,g,'corner-mechanism',reference,panels);
}

function laundry(adapter,name,p){
 const bay=(p.width-54)/2;
 if(bay<Math.max(600,p.machineWidth+2))throw Error('Для выбранных машин увеличьте ширину шкафа. Чистый проём для Bosch — от 600 мм.');
 if(Math.max(p.washerDepth,p.dryerDepth)+p.serviceGap>p.depth)throw Error('Увеличьте глубину шкафа с учётом люков и заднего запаса для коммуникаций.');
 if(p.washerOpenDepth<=p.washerDepth||p.dryerOpenDepth<=p.dryerDepth)
  throw Error('Полная глубина с открытым люком должна быть больше глубины с закрытым люком.');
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
  washer_closed_depth:p.washerDepth,dryer_closed_depth:p.dryerDepth,
  washer_open_depth:p.washerOpenDepth,dryer_open_depth:p.dryerOpenDepth,service_gap:p.serviceGap},panels);
}

export function buildSpecialExecution(adapter,solution,values){
 const dimensions=executionInputs(solution,values);
 const {id,name}=solution;
 switch(id){
 case 'sink-u-drawer':sink(adapter,name,dimensions);break;
 case 'corner-mechanism':corner(adapter,name,dimensions);break;
 case 'island':buildKitchenBlock(adapter,name,dimensions,false);break;
 case 'peninsula':buildKitchenBlock(adapter,name,dimensions,true);break;
 case 'laundry':laundry(adapter,name,dimensions);break;
 case 'shoe-bench':buildShoeBench(adapter,name,dimensions,buildCase);break;
 default:throw Error('Исполнение не найдено.');
 }
}
