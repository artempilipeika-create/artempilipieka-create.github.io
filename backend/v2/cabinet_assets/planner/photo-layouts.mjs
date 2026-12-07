import {minDoubleDeskWidth} from './desk-layout.mjs';

const widths={wardrobe:900,dresser:1000,tv:1600,bench:800,desk:1200};
const heights={wardrobe:2200,dresser:750,tv:460,bench:450,desk:750};
export const photoNames={wardrobe:'Шкаф',dresser:'Комод',tv:'ТВ-тумба',bench:'Банкетка',desk:'Письменный стол',hallway:'Прихожая'};
const sum=values=>values.reduce((total,x)=>total+x,0);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const automaticWidth=1200;

function apportioned(total,weights){
 const boundaries=weights.slice(0,-1).map((_,i)=>Math.round(total*sum(weights.slice(0,i+1))/sum(weights)));
 return [...boundaries,total].map((end,i)=>end-(boundaries[i-1]??0));
}

function partitions(widths,count,targets,limit){
 const memo=new Map();
 function best(start,group){
  if(group===count)return start===widths.length?{ranges:[],cost:0}:null;
  const key=start+':'+group;
  if(memo.has(key))return memo.get(key);
  let winner=null,span=0;
  for(let end=start+1;end<=Math.min(start+4,widths.length-count+group+1);end++){
   span+=widths[end-1];
   if(span>limit)break;
   if(span<200)continue;
   const next=best(end,group+1);
   if(!next)continue;
   const cost=(span-targets[group])**2+next.cost;
   if(!winner||cost<winner.cost)winner={ranges:[[start,end],...next.ranges],cost};
  }
  memo.set(key,winner);
  return winner;
 }
 return best(0,0)?.ranges;
}

function wardrobeParts(photo,total,exact,source,requestedCount){
 const layout=photo.wardrobe_layout;
 const opened=Boolean(layout);
 let bays=layout?.sections??photo.sections??[];
 const doors=photo.door_count??0;
 if(!opened){
  const suggestedCount=Math.min(16,Math.max(bays.length,exact.length,requestedCount??1,doors));
  if(!bays.some(b=>b.drawers||b.rail||b.shelves)){
   const perBay=apportioned(doors,Array(suggestedCount).fill(1));
   bays=perBay.map(count=>({doors:photo.door_count==null?null:count}));
  }else if(!bays.length)bays=[{}];
 }
 const shares=apportioned(total,bays.map(b=>b.width??1));
 const make=(ranges,defined=[])=>{
  const doorCounts=bays.every(b=>b.doors!=null)?bays.map(b=>b.doors):apportioned(doors,bays.map(b=>b.width??1));
  return ranges.map(([start,end],i)=>{
   const dimensions={...source,width:sum(shares.slice(start,end)),...defined[i]};
   const weight=sum(shares.slice(start,end));
   const recorded=photo.door_count==null?null:Math.min(4,sum(doorCounts.slice(start,end)));
   return {...photo,sections:opened?[]:bays.slice(start,end),door_count:recorded,dimensions,
    wardrobe_layout:opened?{...layout,aspect:Math.round(layout.aspect*weight/total),sections:bays.slice(start,end)}:null};
  });
 };
 const fixedCount=exact.length||requestedCount||(!opened?1:0);
 if(fixedCount){
  const targets=exact.length?exact.map(row=>row.width):Array(fixedCount).fill(total/fixedCount);
  const ranges=partitions(shares,fixedCount,targets,2400);
  if(!ranges)throw Error('Для указанного числа корпусов нужны границы между секциями. Уточните разбиение или добавьте фото наполнения целиком.');
  return [make(ranges,exact)];
 }
 const first=Math.max(1,Math.ceil(total/automaticWidth),Math.ceil(bays.length/4),Math.ceil(doors/4));
 const answers=[];
 for(let count=first;count<=Math.min(bays.length,8)&&answers.length<2;count++){
  const ranges=partitions(shares,count,Array(count).fill(total/count),automaticWidth);
  if(ranges)answers.push(make(ranges));
  if(total<=automaticWidth)break;
 }
 if(answers.length)return answers;
 if(total<=2400&&bays.length<=4&&doors<=4)return [make([[0,bays.length]]).map(part=>({...part,
  groupingNote:'Широкая секция сохранена целиком. Проверьте ширину корпуса и положение перегородки.'}))];
 throw Error('Укажите границы корпусов или их ширины. Видимые секции нельзя сохранить в пределах доступных размеров.');
}

export function photoFurniturePlans(photo,requested={},explicit=[],interior=false,{cabinetCount=null,basis='carcass'}={}){
 const declared=photo.cabinets??[];
 const count=cabinetCount??(explicit.length||null);
 if(cabinetCount&&explicit.length&&cabinetCount!==explicit.length)
  throw Error('Количество корпусов должно совпадать с числом строк с размерами.');
 const wardrobeSet=photo.product==='wardrobe'&&declared.length&&declared.every(piece=>piece.product==='wardrobe');
 const merge=wardrobeSet&&(count&&count!==declared.length||!interior&&declared.some(piece=>piece.separate_carcass!==true));
 const combined=merge?{...photo,
  door_count:photo.door_count??(declared.every(piece=>piece.door_count!=null)?sum(declared.map(piece=>piece.door_count)):null),
  sections:photo.sections?.length?photo.sections:declared.flatMap(piece=>piece.sections??[]),
  wardrobe_layout:photo.wardrobe_layout??(declared.every(piece=>piece.wardrobe_layout)?{
   aspect:photo.aspect??sum(declared.map(piece=>piece.wardrobe_layout.aspect)),
   sections:declared.flatMap(piece=>piece.wardrobe_layout.sections),
   review:declared.flatMap(piece=>piece.wardrobe_layout.review)
  }:null)
 }:photo;
 const visible=declared.length&&!merge?declared:[combined];
 if(visible.some(piece=>!widths[piece.product]))throw Error('Уточните тип мебели или загрузите снимок, где виден весь комплект.');
 if(visible.length>1&&explicit.length&&explicit.length!==visible.length)
  throw Error('На фото найдено корпусов: '+visible.length+'. Укажите по размеру для каждого или измените выбранное изделие.');
 if(visible.length>1&&count&&count!==visible.length)
  throw Error('На фото распознано изделий '+visible.length+'. Уточните тип мебели или количество корпусов.');
 const tallest=Math.max(...visible.map(piece=>heights[piece.product]));
 const dimensioned=visible.map(piece=>{
  const measured=visible.length===1||heights[piece.product]===tallest?requested.height:null;
  const height=measured??heights[piece.product]+(basis==='finished'&&piece.desk_hutch?220:0);
  const ratio=piece.wardrobe_layout?.aspect??piece.aspect;
  const doubleDesk=piece.product==='desk'&&piece.desk_layout==='both';
  const fallback=Math.max(doubleDesk?1600:widths[piece.product],(piece.door_count??0)*440,(piece.sections?.length??0)*300);
  const width=ratio?Math.max(doubleDesk?minDoubleDeskWidth:200,Math.round(height*ratio/1000)):fallback;
  return {height,width,measured};
 });
 const total=explicit.length?sum(explicit.map(row=>row.width)):
  requested.width??clamp(visible.length===1?dimensioned[0].width:sum(dimensioned.map(p=>p.width)),200,12000);
 const projected=visible.length===1?[total]:apportioned(total,visible.map((p,i)=>p.share??dimensioned[i].width));
 const alternatives=visible.map((piece,i)=>{
  const {height,measured}=dimensioned[i],width=projected[i];
  const dimensions={height,
   ...(requested.depth==null?{}:{depth:requested.depth})};
  const own=visible.length===1?explicit:explicit.slice(i,i+1);
  let models;
  const ownCount=visible.length===1?count:1;
  if(piece.product==='wardrobe')models=wardrobeParts(piece,width,own,dimensions,ownCount);
  else{
   if(ownCount>1)throw Error('Выберите один корпус для этого изделия или загрузите снимок всего комплекта.');
   if(piece.sections?.length>4)throw Error('В одном корпусе поддерживается до четырёх секций. Уточните границы изделий.');
   models=[[{...piece,dimensions:{...dimensions,width,...own[0]}}]];
  }
  return models.map(list=>list.map((unit,j)=>({...unit,interior,estimatedWidth:!own.length&&requested.width==null,
   estimatedHeight:measured==null&&own[j]?.height==null,estimatedDepth:requested.depth==null&&own[j]?.depth==null})));
 });
 const standard=alternatives.flatMap(rows=>rows[0]);
 const extra=alternatives.findIndex(rows=>rows.length>1);
 const variants=extra<0?[standard]:[standard,alternatives.flatMap((rows,i)=>rows[i===extra?1:0])];
 const feasible=variants.filter(list=>list.length<=8);
 if(!feasible.length)throw Error('Разделите этот ряд на два проекта по фото. В одном черновике помещается до восьми корпусов.');
 return feasible;
}
