import {nicheSlot} from './wardrobe-layout.mjs';
import {coverClearance,frontEdgeGap,mm,nicheOpenings,secureNicheSupports} from './wardrobe-niches.mjs';
import {newRod,planRods,rodLimits,rodRoom,rodWarnings} from './wardrobe-rods.mjs';
import {setRowFront} from './wardrobe-door-ui.mjs';

const sum=values=>values.reduce((total,x)=>total+x,0);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const minOpening=60,minFacade=100,drawerGap=3;

export function photoWardrobeFront(fields,count){
 if(count===1||count===2)fields.front={swing:count===1?'left':'pair',offset:90,autoHinges:true};
 if(count===3||count===4)setRowFront(fields,count===3?'triple':'four');
}

function distribute(total,weights,minimums){
 const weight=sum(weights);
 let used=0,accumulated=0,reserve=sum(minimums);
 return weights.map((share,index)=>{
  accumulated+=share;reserve-=minimums[index];
  const width=clamp(Math.round(total*accumulated/weight)-used,minimums[index],total-used-reserve);
  used+=width;
  return width;
 });
}

// Place board centres on the reference levels and allow for the actual plate thickness.
// Adjacent bays keep their measured level when there is enough space on both sides.
function fitShelves(low,high,levels,minimums,thickness){
 let floor=low;
 const shelves=levels.map((level,index)=>{
  const reserved=sum(minimums.slice(index+1))+(levels.length-index)*thickness;
  const target=low+Math.round((high-low)*level/1000)-Math.floor(thickness/2);
  const underside=clamp(target,floor+minimums[index],high-reserved);
  floor=underside+thickness;
  return underside;
 });
 return {shelves,rooms:[...shelves,high].map((top,index)=>({top,bottom:index?shelves[index-1]+thickness:low}))};
}

function placeRails(fields,cell,rails,placed){
 for(const rail of rails){
  const position=cell.column==null?{...cell,level:rail.opening}:{...cell,opening:rail.opening};
  const room=rodRoom(fields,position),rod=newRod(position,room),limits=rodLimits(room,rod.article,'top');
  const nominal=clamp(Math.round((room.high-room.low)*(1000-rail.height)/1000),limits.min,limits.max);
  for(const delta of [0,8,-8,16,-16,24,-24]){
   rod.offset=clamp(nominal+delta,limits.min,limits.max);
   const [fitted]=planRods({...fields,rods:[rod]});
   if(rodWarnings([...placed,fitted],fields.thickness).length)continue;
   (fields.rods??=[]).push(rod);placed.push(fitted);
   break;
  }
  if(fields.rods?.at(-1)!==rod)throw Error('Штанги в секции '+(cell.section+1)+' слишком близко. Проверьте высоту и положение на фото.');
 }
}

function gapMinimums(column,kind,overlay=()=>0){
 const minimums=Array(column.shelves.length+1).fill(minOpening);
 for(const bank of column.drawers??[]){
  if(bank.opening>=column.shelves.length)throw Error('Для блока шуфляд нужна ограничивающая полка сверху.');
  const inside=kind(bank)==='internal';
  minimums[bank.opening]=minFacade*bank.faces.length+drawerGap*(bank.faces.length-1)
   +Math.ceil(frontEdgeGap+(inside?coverClearance:frontEdgeGap))-(inside?0:overlay(bank.opening));
 }
 return minimums;
}

function placeBank(fields,slot,bank,kind,span,columnOpening){
 const count=bank.faces.length,inside=kind==='internal';
 const available=mm(span-frontEdgeGap-(inside?coverClearance:frontEdgeGap)-drawerGap*(count-1));
 const equal=bank.faces.every(height=>height===bank.faces[0]);
 const heights=equal?Array(count).fill(null):distribute(Math.floor(available),bank.faces,Array(count).fill(minFacade));
 (fields.drawerBanks??=[])[slot]={kind,layout:equal?'equal':'manual',gap:drawerGap,
  ...(columnOpening==null?{}:{columnOpening}),faces:heights.map((height,i)=>({height:i===count-1?null:height}))};
}

export function photoWardrobeFields(fields,plan){
 const {sections,aspect}=plan.wardrobe_layout,t=fields.thickness;
 const doors=plan.door_count??0,dimensions=plan.dimensions??{};
 const bankKind=bank=>bank.kind??(doors?'internal':'external');
 const columnKind=bank=>bank.kind??'internal';
 const columnWidth=col=>col.drawers?.length?163+(doors?18:0):100;
 const minimums=sections.map(section=>{
  const sizes=gapMinimums(section,bankKind,opening=>(opening?t/2:t)+t/2);
  for(const split of section.splits){
   sizes[split.opening]=Math.max(...[split.left,split.right].map(col=>
    sum(gapMinimums(col,columnKind))+col.shelves.length*t));
  }
  return sizes;
 });
 const widthMinimums=sections.map(s=>Math.max(s.drawers.length?163:100,...s.splits.map(split=>
  columnWidth(split.left)+18+columnWidth(split.right))));
 const widthMin=sum(widthMinimums)+(sections.length+1)*t;
 const heightMin=2*t+Math.max(...sections.map((s,i)=>sum(minimums[i])+s.shelves.length*t));
 if(heightMin>3000)throw Error('Для распознанных полок и шуфляд требуется корпус выше 3000 мм. Уточните разбиение шкафа.');
 const ratio=aspect/1000;
 const height=dimensions.height??clamp(Math.round(dimensions.width?dimensions.width/ratio:Math.min(fields.height,2400/ratio)),heightMin,3000);
 const width=dimensions.width??clamp(Math.round(height*ratio),widthMin,2400);
 if(width<widthMin||height<heightMin)
  throw Error('Для распознанного наполнения нужны ширина от '+widthMin+' мм и высота от '+heightMin+' мм. Измените размеры корпуса.');
 Object.assign(fields,{width,height,depth:dimensions.depth??fields.depth,sections:sections.length,
  sectionShelves:sections.map(s=>s.shelves.length),clearLayout:true,assembly:{dividerTop:'confirmat',dividerBottom:'confirmat'},drawerFixing:'confirmat'});
 if((doors===3||doors===4)&&fields.sections===1)
  throw Error('Для трёх или четырёх распашных дверей нужна опорная стойка. Уточните положение стойки на фото наполнения.');
 const widths=distribute(width-(sections.length+1)*t,sections.map(s=>s.width),widthMinimums);
 if(widths.length>1)fields.dividerPositions=widths.slice(0,-1).map((_,i)=>sum(widths.slice(0,i+1))+t*i);
 photoWardrobeFront(fields,doors);
 const planes=sections.map((section,i)=>fitShelves(t,height-t,section.shelves,minimums[i],t));
 fields.shelfLevels=planes.map(p=>p.shelves.map(y=>({mode:'floor',mm:y})));
 const placed=[];
 for(const [section,bay] of sections.entries()){
  for(const split of bay.splits){
   const {bottom,top}=planes[section].rooms[split.opening];
   const sources=[split.left,split.right];
   const fitted=sources.map(col=>fitShelves(bottom,top,col.shelves,gapMinimums(col,columnKind),t));
   const columns=fitted.map(({rooms})=>({gaps:rooms.map((r,i)=>i===rooms.length-1?null:r.top-r.bottom)}));
   const leftWidth=clamp(Math.round((widths[section]-18)*split.left_share/1000),columnWidth(split.left),
    widths[section]-18-columnWidth(split.right));
   (fields.nicheSplits??=[]).push({section,level:split.opening,kind:'shelves',leftWidth,columns});
   for(const [column,source] of sources.entries()){
    for(const bank of source.drawers??[]){
     const {bottom,top}=fitted[column].rooms[bank.opening];
     placeBank(fields,nicheSlot(section,split.opening,column),bank,columnKind(bank),top-bottom,bank.opening);
    }
    placeRails(fields,{section,level:split.opening,column},source.rails,placed);
   }
  }
  placeRails(fields,{section},bay.rails,placed);
  for(const bank of bay.drawers){
   const kind=bankKind(bank),inside=kind==='internal';
   const opening=nicheOpenings(fields,section)[bank.opening];
   const span=inside?opening.top-opening.bottom:opening.overlayTop-opening.overlayBottom;
   placeBank(fields,nicheSlot(section,bank.opening),bank,kind,span);
  }
 }
 if(fields.drawerBanks)fields.drawerBanks=Array.from(fields.drawerBanks,b=>b??null);
 secureNicheSupports(fields);
 return fields;
}
