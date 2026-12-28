import {choice,defaultShelf} from './shelf-choices.mjs';

// The first three sections keep their historical item IDs. A fourth section
// appends eleven levels per column after the two original blocks of 33.
export const rightBankOffset=33;
export function nicheSlot(section,level,column=0){
 if(column>1)return -1; // Extra shelf columns must never alias the fourth section's drawer slots.
 return section===3?66+level+11*column:section+3*level+rightBankOffset*column;
}
export const sectionOf=slot=>slot<66?slot%3:3;
export function drawerSupportKey(s,section,side){
 return side==='left'?(section===0?'left':'divider-'+(section-1)):
  (section===s.sections-1?'right':'divider-'+section);
}
export const levelOf=slot=>slot<66?Math.floor((slot%rightBankOffset)/3):(slot-66)%11;
export const isRightBank=slot=>slot<66?slot>=rightBankOffset:slot>=77;
export const splitAt=(s,section,level)=>s.nicheSplits?.find(z=>z.section===section&&z.level===level);
export const splitDrawer=(split,bank)=>split?.kind==='drawers'||split?.kind==='shelves'&&bank?.columnOpening!=null;
export const supportsNicheDivider=(s,section,shelf)=>
 Boolean(splitAt(s,section,shelf)||splitAt(s,section,shelf+1));
export const localBaseShelf=(s,section)=>s.bottomFit==='none'&&Boolean(s.drawerBanks?.[nicheSlot(section,0)]);
export const GLUE_PARTS=['top','bottom','left','right'];
export const gluedPanel=(s,key)=>Boolean(s.gluedPanels?.includes(s.desk&&/^shelf-base-\d+$/.test(key)?'bottom':key));
export const panelThickness=(s,key)=>gluedPanel(s,key)?36:s.thickness;
export const innerWidth=s=>s.width-panelThickness(s,'left')-panelThickness(s,'right');
export const openingBase=(s,section)=>s.bottomFit==='none'?(localBaseShelf(s,section)?(s.braceOffset??0)+100+s.thickness:0):panelThickness(s,'bottom');
export const splitKey=z=>'niche-'+z.section+'-'+z.level;
export const dividerKey=(zone,i=0)=>splitKey(zone)+(i?'-'+i:'')+'-divider';
export const fittedPanelKey=key=>/^(?:left|right|top|bottom|divider-\d+|shelf-\d+-\d+|shelf-niche-\d+-\d+-\d+-\d+|niche-\d+-\d+(?:-\d+)?-divider)$/.test(key);
export function panelDepthSpan(option,rear,front){
 const {depth,anchor}=option,space=front-rear;
 if(!Number.isInteger(depth)||depth<100||depth>1200)throw Error('Глубина детали от 100 до 1200 мм.');
 const remaining=space-depth;
 if(remaining<0)throw Error('По глубине доступно '+space+' мм. Уменьшите глубину или проверьте опорные детали.');
 const offset=anchor==='front'?0:anchor==='back'?remaining:anchor==='center'?remaining/2:anchor==='offset'?option.offset:null;
 if(!Number.isFinite(offset)||!Number.isInteger(offset*2)||offset<0||offset>remaining)
  throw Error('Отступ от переднего края от 0 до '+remaining+' мм с шагом 0,5 мм.');
 return {depth,z:front-offset-depth/2};
}
export function bankSupportKey(spec,slot,side){
 const section=sectionOf(slot),split=splitAt(spec,section,levelOf(slot));
 if(splitDrawer(split,spec.drawerBanks[slot])&&isRightBank(slot)===(side==='left'))return splitKey(split)+'-divider';
 return drawerSupportKey(spec,section,side);
}
// Legacy swing returns occupied every supported side. New banks may have
// a single 18 mm pad opposite a return, with independent drilling.
export const returnSide=(bank,side)=>bank?.coupeReturn?.[side]!=null||
 (bank?.swingPads?bank.swingReturn?.[side]!=null:!!bank?.swingReturn);
export function columnWidths(split,width){
 const n=split.columns?.length??2;
 if(n>2){
   const sizes=split.columnSizes??Array(n).fill(null),free=sizes.filter(v=>v==null).length;
   const room=width-18*(n-1)-sizes.reduce((sum,v)=>sum+(v??0),0);
   if(sizes.length!==n||sizes.some(v=>v!=null&&(!Number.isInteger(v)||v<100))||(!free&&room!==0)||room<100*free)
     throw Error('Каждой колонке требуется от 100 мм в свету. Увеличьте ширину секции или распределите колонки поровну.');
   let j=0;
   return sizes.map(v=>v??(Math.floor(room/free)+(j++<room%free?1:0)));
 }
 const left=split.lockedRight!=null?width-18-split.lockedRight:split.leftWidth??Math.ceil((width-18)/2),right=width-left-18;
 if(!Number.isInteger(left)||Math.min(left,right)<100)throw Error('Для перегородки нужны две чистые ширины от 100 мм.');
 return [left,right];
}
export function writeColumnWidths(zone,widths,locks=[]){
 delete zone.lockedLeft;delete zone.lockedRight;delete zone.columnSizes;
 delete zone.columnLocks;delete zone.leftWidth;
 if(widths.length===2){
   zone.leftWidth=widths[0];
   if(locks.includes(0))zone.lockedLeft=true;
   else if(locks.includes(1))zone.lockedRight=widths[1];
 }else{
   const free=widths.findLastIndex((_,i)=>!locks.includes(i));
   zone.columnSizes=widths.map((w,i)=>i===free?null:w);
   if(locks.length)zone.columnLocks=locks;
 }
}
export function clearGaps(height,thicknesses,locks){
 const count=thicknesses.length+1;
 if(locks.length!==count||locks.some(n=>n!=null&&(!Number.isInteger(n)||n<60)))throw Error('Чистая высота проёма должна быть от 60 мм.');
 const free=height-thicknesses.reduce((sum,t)=>sum+t,0)-locks.reduce((sum,n)=>sum+(n??0),0);
 const slots=locks.filter(n=>n==null).length;
 if(!slots&&free!==0||free<slots*60)throw Error('Заданным проёмам не хватает места или требуется один проём по остатку.');
 let i=0;
 return locks.map(n=>{
   if(n!=null)return n;
   const before=Math.round(i*free/slots);i++;
   return Math.round(i*free/slots)-before;
 });
}
export function columnOpenings(bottom,top,column,t){
 const locks=column.gaps,ts=locks.slice(1).map((_,i)=>choice(column.choices?.[i]??defaultShelf,t).thickness);
 const gaps=clearGaps(top-bottom,ts,locks);
 return gaps.map((gap,i)=>{const start=bottom;bottom+=gap+(ts[i]??0);return {bottom:start,top:start+gap};});
}

export function sectionWidths(s){
  const inner=innerWidth(s);
  if(s.widthLocks?.some(v=>v!=null)){
    const locks=s.widthLocks,free=locks.filter(v=>v==null).length;
    const remaining=inner-(s.sections-1)*s.thickness-locks.reduce((sum,n)=>sum+(n??0),0);
    if(locks.length!==s.sections||!free&&remaining!==0||remaining<free*100)throw Error('Для этой ширины нужно снять фиксацию одной из секций.');
    let i=0;
    return locks.map(v=>v??(Math.floor(remaining/free)+(i++<remaining%free?1:0)));
  }
  if(s.dividerPositions!=null){
    if(!Array.isArray(s.dividerPositions)||s.dividerPositions.length!==s.sections-1||
       !s.dividerPositions.every(Number.isInteger))throw Error('Задайте положение каждой внутренней стойки в целых мм.');
    let start=0;
    return [...s.dividerPositions,inner].map(end=>{
      const width=end-start;start=end+s.thickness;return width;
    });
  }
  const clear=inner-(s.sections-1)*s.thickness;
  if(s.sections===2&&s.front?.swing==='triple'){
    const wide=Math.round(s.width*2/3-1.5*s.thickness);
    return s.front.pairSide==='right'?[clear-wide,wide]:[wide,clear-wide];
  }
  return Array.from({length:s.sections},(_,i)=>Math.floor(clear/s.sections)+(i<clear%s.sections?1:0));
}

export function sectionSpans(s){
 let x=0;
 return sectionWidths(s).map((width,i)=>{
  const end=x+width+(i===0?panelThickness(s,'left'):s.thickness/2)+(i===s.sections-1?panelThickness(s,'right'):s.thickness/2);
  const span={left:x,right:end};x=end;return span;
 });
}
