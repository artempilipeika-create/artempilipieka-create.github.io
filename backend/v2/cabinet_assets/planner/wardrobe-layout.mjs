import {choice,defaultShelf} from './shelf-choices.mjs';

// The first three sections keep their historical item IDs. A fourth section
// appends eleven levels per column after the two original blocks of 33.
export const rightBankOffset=33;
// One page contains all historical addresses (20 columns × 11 levels × 4
// sections). Extra blocks reuse the same address on a new page. Their actual
// opening is stored on the bank, so moving a shelf never renames a drawer.
export const bankPage=880,bankLimit=bankPage*10;
export function nicheSlot(section,level,column=0,source=0){
 const page=Math.floor(source/bankPage)*bankPage;
 // Keep every original slot. Each further column adds four sections by eleven levels.
 if(column>1)return column>=20?-1:page+column*44+level*4+section;
 return page+(section===3?66+level+11*column:section+3*level+rightBankOffset*column);
}
export function columnSlots(f,section,level,column=0){
 const result=[],banks=f.drawerBanks;
 for(let i=nicheSlot(section,level,column);i>=0&&i<(banks?.length??0);i+=bankPage)
  if(banks[i])result.push(i);
 return result;
}
// Look up the selected opening first, even if an earlier block was deleted.
// For an empty opening return a free address without reserving or renumbering.
export function openingSlot(f,section,level,column=0,opening=0){
 const base=nicheSlot(section,level,column),banks=f.drawerBanks;
 if(base<0)return -1;
 let free=base;
 for(let i=base;i<(banks?.length??0);i+=bankPage){
  const b=banks[i];
  if(!b)continue;
  if(b.columnOpening==null||b.columnOpening===opening)return i;
  if(i===free)free+=bankPage;
 }
 return free;
}
export const cellSlot=(f,c)=>openingSlot(f,c.section,c.level,c.column??0,c.opening??0);
export const sectionOf=input=>{const slot=input%bankPage;return slot>=88?slot%4:slot<66?slot%3:3;};
export function drawerSupportKey(s,section,side){
 return side==='left'?(section===0?'left':'divider-'+(section-1)):
  (section===s.sections-1?'right':'divider-'+section);
}
export const levelOf=input=>{const slot=input%bankPage;return slot>=88?Math.floor(slot%44/4):slot<66?Math.floor((slot%rightBankOffset)/3):(slot-66)%11;};
export const isRightBank=input=>{const slot=input%bankPage;return slot<66?slot>=rightBankOffset:slot>=77;};
export const bankColumn=input=>{const slot=input%bankPage;return slot>=88?Math.floor(slot/44):Number(isRightBank(slot));};
export const outerBankSide=(split,slot,side)=>bankColumn(slot)===(side==='left'?0:(split?.columns?.length??2)-1);
export const splitAt=(s,section,level)=>s.nicheSplits?.find(z=>z.section===section&&z.level===level);
export const splitDrawer=(split,bank)=>split?.kind==='drawers'||split?.kind==='shelves'&&bank?.columnOpening!=null;
export const supportsNicheDivider=(s,section,shelf)=>
 Boolean(splitAt(s,section,shelf)||splitAt(s,section,shelf+1));
export const localBaseShelf=(s,section)=>s.bottomFit==='none'&&(Boolean(s.drawerBanks?.[nicheSlot(section,0)])||columnSlots(s,section,0).length>0);
export const GLUE_PARTS=['top','bottom','left','right'];
export const gluePartKey=(s,key)=>s?.desk&&/^shelf-base-\d+$/.test(key)?'bottom':key;
export const glueLayers=(s,key)=>s?.glueLayers?.[gluePartKey(s,key)];
export const gluedPanel=(s,key)=>Boolean(s.gluedPanels?.includes(gluePartKey(s,key)));
export const omittedFrame=(s,key)=>s.builtIn?.omit?.includes(key)??false;
export const panelThickness=(s,key)=>omittedFrame(s,key)?0:gluedPanel(s,key)?36:GLUE_PARTS.includes(key)?s.partFits?.[key]?.stock??s.thickness:s.thickness;
export const wallSupports={manual:'По монтажной схеме',bracket:'Уголки',rail:'Опорная рейка'};
export function checkBuiltIn(s){
 if(!s.builtIn)return;
 const {omit,mount}=s.builtIn;
 if(!Array.isArray(omit)||!omit.length||new Set(omit).size!==omit.length||omit.some(k=>!GLUE_PARTS.includes(k))||
    !Object.hasOwn(wallSupports,mount))throw Error('Выберите исключаемые детали и крепление к стене.');
 const wall=omit.includes('left')||omit.includes('right');
 if(s.front&&(wall||s.front.topProfile||s.front.division?.gola||s.front.edgeProfiles&&Object.keys(s.front.edgeProfiles).length))
  throw Error('Для распашных фасадов оставьте обе боковины. Профили на снятых панелях не поддерживаются.');
 if(s.feet&&(wall||omit.includes('bottom')))
  throw Error('Для опор оставьте дно и обе боковины.');
 if(s.kitchenModel||s.desk||s.dresser||s.coupeMS161||s.workshop||s.gluedPanels?.length||
    s.hanger||s.surround||s.liftFront||s.fittings?.length||
    s.drawerBanks?.some(Boolean)||s.nichePanels?.length||s.nicheSplits?.length)
  throw Error('Проверьте механизмы, местные перегородки и обрамление до снятия панелей.');
 if(s.rods?.some(r=>r.section===0&&omit.includes('left')||r.section===s.sections-1&&omit.includes('right')))
  throw Error('Для штанги нужны две стойки. Выберите секцию между оставшимися боковинами или перегородками.');
 if(s.back||s.backMount||s.backThickness||s.backPanels||s.backGrid)
  throw Error('Сначала отключите заднюю стенку в настройках корпуса.');
 if(s.bottomFit==='none'||s.bottomFit==='overlay'||s.topFit==='overlay')
  throw Error('Сначала выберите крышу и дно между боковинами. Снятие панелей задаётся отдельно.');
 for(const key of omit){
  if([s.partFits,s.lighting,s.cutouts,s.machining].some(map=>map?.[key]!=null))
   throw Error('На исключаемой детали есть индивидуальные настройки. Сначала проверьте обработку, размеры и подсветку.');
 }
 if(omit.length===4&&s.sections===1&&!s.shelves)
  throw Error('Перед снятием всех панелей добавьте полку или перегородку.');
 const marks=s.builtIn.frontOffsets;
 if(marks&&(!Array.isArray(marks)||!marks.length||marks.length>8||!omit.some(k=>k==='left'||k==='right')||
   marks.some((n,i)=>!Number.isFinite(n)||!Number.isInteger(2*n)||n<=(marks[i-1]??0)||n>=s.depth-s.shelfSetback)))
   throw Error('Проверьте отметки опор от переднего края полки. Нужны возрастающие размеры в пределах глубины, шаг 0,5 мм.');
 for(const [section,row] of (s.shelfChoices??[]).entries()){
  if((section===0&&omit.includes('left')||section===s.sections-1&&omit.includes('right'))&&row.some(k=>k!=='board/95388'))
   throw Error('У стены допускаются полки из плиты со стандартным зазором. Снимите специальный крепёж в этой секции.');
 }
}
export const individualStock=s=>GLUE_PARTS.some(key=>s.partFits?.[key]?.stock!=null&&s.partFits[key].stock!==s.thickness);
// A support position is measured from the outside of the case. Its host
// may be the recessed bottom, whose centre shifts with unequal side gauges.
// The old leg datums of laminated desks and dressers remain unchanged.
export const footStock=(s,key)=>s.partFits?.[key]?.stock??s.thickness;
export const footInset=(s,key)=>s.bottomFit==='overlay'?0:footStock(s,key);
export function checkFrameStock(s){
 checkBuiltIn(s);
 if(!individualStock(s))return;
 // Side returns are on the body stock. Their clips must meet the side row.
 for(const side of ['left','right']){
  if(s.feet?.toeMode!=='none'&&['both',side].includes(s.feet?.toeReturns)&&footStock(s,side)!==s.thickness)
   throw Error('Для клипсы бокового цоколя нужна боковина толщиной '+s.thickness+' мм. Измените примыкание цоколя или декор стойки.');
 }
 const roofOnly=['left','right','bottom'].every(k=>!s.partFits?.[k]?.stock||s.partFits[k].stock===s.thickness);
 // An internal bank still ends at its fixed cover shelf. A different roof
 // cannot change the spacing between the sides bearing its guides.
 const bankConflict=s.drawerBanks?.some(bank=>bank&&(!roofOnly||!bank.layout||bank.kind!=='internal'));
 if(s.kitchenModel||s.desk||s.dresser||s.coupeMS161||s.workshop||s.gluedPanels?.length||
    s.hanger||s.surround||s.liftFront||
    bankConflict||s.nichePanels?.length||s.front?.topProfile||
    s.front?.edgeProfiles&&Object.keys(s.front.edgeProfiles).length||s.front?.division?.gola)
  throw Error('Разная толщина доступна для шкафа с полками, перегородками, опорами, цоколем и наполнением AKS без обрамления, навесов и наружных шуфляд. При наличии внутренних шуфляд в нишах можно менять толщину крыши.');
 for(const key of GLUE_PARTS){
  if(omittedFrame(s,key))continue;
  if(![16,18,25].includes(panelThickness(s,key)))throw Error('Для деталей корпуса выберите плиту 16, 18 или 25 мм.');
 }
}
export const innerWidth=s=>s.width-panelThickness(s,'left')-panelThickness(s,'right');
export const openingBase=(s,section)=>s.bottomFit==='none'?(localBaseShelf(s,section)?(s.braceOffset??0)+100+s.thickness:0):panelThickness(s,'bottom');
export const splitKey=z=>'niche-'+z.section+'-'+z.level;
export const dividerKey=(zone,i=0)=>splitKey(zone)+(i?'-'+i:'')+'-divider';

// Heights are measured from the supporting surface of the enclosing niche.
// An omitted upper limit follows its ceiling when a cabinet is resized.
const reachesBeyond=(a,b,end)=>end==='top'?(a?.top??Infinity)>b:(a?.bottom??0)<b;
export function postBridge(zone,i,end){
 const ranges=zone?.postRanges,stop=ranges?.[i]?.[end];
 if(stop==null)return null;
 let a=i,b=i;
 while(a>0&&!reachesBeyond(ranges[a-1],stop,end))a--;
 while(b+1<ranges.length&&!reachesBeyond(ranges[b+1],stop,end))b++;
 // Equal stops in one uninterrupted opening share a single shelf and ID.
 const owner=ranges.findIndex((v,j)=>j>=a&&j<=b&&v?.[end]===stop);
 const key='shelf-'+splitKey(zone)+'-cap-'+owner+'-'+end;
 return {key,owner,left:a,right:b+2,end};
}
export function postLayout(zone,room,t){
 const n=zone.columns.length-1,span=room.top-room.bottom;
 if(n<1||n>19||zone.kind!=='shelves'||zone.postRanges?.length!==n)
   throw Error('Для отдельных высот укажите границы каждой перегородки.');
 const posts=zone.postRanges.map((range,i)=>{
  const {bottom=0,top=span}=range??{};
  for(const end of ['top','bottom']){
   const fixing=range?.[end+'Fixing'];
   if(fixing!=null&&(!['cam_dowel','confirmat','confirmat_dowel'].includes(fixing)||postBridge(zone,i,end)?.owner!==i))
    throw Error('Для индивидуального крепежа нужна отдельная опорная полка.');
  }
  for(const name of ['above','below']){
   const gaps=range?.[name+'Gaps'];
   if(gaps!=null&&(!Array.isArray(gaps)||!gaps.length||gaps.length!==range[name]||
       gaps.some(g=>!Number.isInteger(g)||g<60||g>3000)))
     throw Error('Для каждой дополнительной полки укажите просвет от 60 мм.');
  }
  for(const [name,end] of [['above','top'],['below','bottom']])if(range?.[name]!=null&&
      (!Number.isInteger(range[name])||range[name]<1||range[name]>10||postBridge(zone,i,end)?.owner!==i))
    throw Error('На опорной полке уже есть дополнительные полки. Перед объединением или удалением опоры перенесите их.');
  if(!Number.isInteger(bottom)||!Number.isInteger(top)||bottom<0||top>span||top-bottom<100||
    range?.bottom!=null&&bottom<60+t||range?.top!=null&&top>span-60-t)
   throw Error('Перегородка '+(i+1)+' · высота от 100 мм. Оставьте для опорной полки '+t+' мм и проём от 60 мм или доведите край до границы ниши.');
  return {bottom:room.bottom+bottom,top:room.bottom+top};
 });
 // A full-height post terminates every bridge from either side. Each
 // uninterrupted run only needs a common opening within its own supports.
 let low=room.bottom,high=room.top;
 for(const p of posts){
   if(p.bottom===room.bottom&&p.top===room.top){low=room.bottom;high=room.top;continue;}
   low=Math.max(low,p.bottom);high=Math.min(high,p.top);
   if(high-low<60)
     throw Error('Между опорными полками до соседней целой перегородки нужен общий проём от 60 мм.');
 }
 const bridges=[];
 for(const [i,p] of posts.entries())for(const end of ['top','bottom']){
   const cap=postBridge(zone,i,end);
   if(!cap||cap.owner!==i)continue;
   const {left,right}=cap,up=end==='top';
   const low=up?p.top:p.bottom-t,high=low+t;
   for(const support of [posts[left-1],posts[right-1]])if(support&&
        (up?support.top-high:low-support.bottom)<60)
     throw Error('Между опорными полками оставьте 60 мм в свету или совместите края перегородок на одной высоте.');
   const from=up?high:Math.max(posts[left-1]?.bottom??room.bottom,posts[right-1]?.bottom??room.bottom);
   const to=up?Math.min(posts[left-1]?.top??room.top,posts[right-1]?.top??room.top):low;
   const side=up?'above':'below',count=zone.postRanges[i][side]??0;
   const available=to-from;
   if(available<count*t+(count+1)*60)
     throw Error('Над или под опорной полкой недостаточно высоты. Сократите число полок или измените границы.');
   const sizes=zone.postRanges[i][side+'Gaps'];
   const gaps=clearGaps(available,Array(count).fill(t),[...(sizes??Array(count).fill(null)),null]);
   let y=from;
   const shelves=gaps.slice(0,-1).map((gap,j)=>{
     y+=gap;
     const shelf={key:cap.key+'-'+j,y};y+=t;
     return shelf;
   });
   bridges.push({...cap,bottom:low,top:high,side,from,to,shelves,gaps});
 }
 const columns=zone.columns.map((_,i)=>({
   bottom:Math.max(posts[i-1]?.bottom??room.bottom,posts[i]?.bottom??room.bottom),
   top:Math.min(posts[i-1]?.top??room.top,posts[i]?.top??room.top)
 }));
 return {posts,columns,bridges};
}
// Local IDs 0..19 remain the historical row. Nested IDs are stable even
// when another opening is removed. Parents precede children in saved order.
export const branchPost=(z,id)=>dividerKey(z,100+id);
export const branchSlot=(parent,column)=>parent==null?column:100+2*parent+column;
export const branchShelf=(z,slot,index)=>'shelf-'+splitKey(z)+'-'+slot+'-'+index;
export function branchHosts(z,b,first,last){
 const {parent,column:c,opening:j}=b,ancestor=z.branches.find(other=>other.id===parent);
 if(ancestor)[first,last]=branchHosts(z,ancestor,first,last);
 else if(z.postRanges){
  for(const end of ['top','bottom']){
   const stops=[c-1,c].filter(i=>z.postRanges[i]?.[end]!=null);
   if(!stops.length)continue;
   const owner=stops.reduce((a,i)=>(end==='top'?1:-1)*(z.postRanges[a][end]-z.postRanges[i][end])<=0?a:i);
   if(end==='top')last=postBridge(z,owner,end).key;else first=postBridge(z,owner,end).key;
  }
 }
 const col=(ancestor??z).columns[c],slot=branchSlot(parent,c);
 return [j?branchShelf(z,slot,j-1):first,j<col.gaps.length-1?branchShelf(z,slot,j):last];
}
export function branchLayout(z,room,t,width){
 const nodes=[],cells=new Map(),fixed=new Set(),slots=new Set(),ids=new Set(),ends=new Map();
 if(!z.branches?.length)return {nodes,fixed,cells};
 if(z.kind!=='shelves'||z.branches.length>128)throw Error('Для вложенных перегородок нужна ниша с полками.');
 let x=0;
 const widths=columnWidths(z,width),limits=z.postRanges?postLayout(z,room,t).columns:null;
 for(const [i,col] of z.columns.entries()){
  const span=limits?.[i]??room;
  cells.set(i,{x,w:widths[i],col,rooms:columnOpenings(span.bottom,span.top,col,t),root:i});
  x+=widths[i]+(z.postStock??18);
 }
 for(const b of z.branches){
  const {id,parent,column,opening:j}=b,slot=branchSlot(parent,column),target=cells.get(slot);
  const gap=target?.rooms[j];
  if(!Number.isInteger(id)||id<0||id>9999||ids.has(id)||parent!=null&&(!ids.has(parent)||column>1)||
      parent==null&&column>=z.columns.length||!gap||slots.has(slot+'-'+j)||b.columns?.length!==2)
    throw Error('Проверьте проём вложенной перегородки. Один проём можно делить поэтапно.');
  if(gap.top-gap.bottom<100)throw Error('Для вложенной перегородки нужна высота от 100 мм.');
  const widths=columnWidths(b,target.w,z.postStock),axis=target.x+widths[0]+(z.postStock??18)/2;
  for(const k of [j-1,j])if(k>=0&&k<target.col.gaps.length-1){
   if(!(target.col.choices?.[k]??defaultShelf).startsWith('board/'))
    throw Error('Для опоры вложенной перегородки нужна полка из ЛДСП.');
   const key=branchShelf(z,slot,k);
   if(Math.abs(ends.get(key)-axis)<64)throw Error('Сместите соседние перегородки на общей полке на 64 мм или больше, чтобы развести крепёж.');
   ends.set(key,axis);fixed.add(key);
  }
  slots.add(slot+'-'+j);ids.add(id);
  const node={...gap,b,axis,widths,x:target.x,w:target.w,slot,root:target.root};
  nodes.push(node);
  for(const [i,col] of b.columns.entries()){
   const rooms=columnOpenings(gap.bottom,gap.top,col,t);
   cells.set(branchSlot(id,i),{x:i?axis+(z.postStock??18)/2:target.x,w:widths[i],rooms,col,root:target.root});
  }
 }
 return {nodes,fixed,cells};
}
export function branchShelfValue(tree,key,value){
 if(!tree.fixed.has(key)||['board/confirmat','board/cam_dowel','board/confirmat_dowel'].includes(value))return value;
 return 'board/cam_dowel';
}

export function columnRoom(zone,i,room,t){
 return zone.postRanges?postLayout(zone,room,t).columns[i]:room;
}
export const fittedPanelKey=key=>/^(?:custom-[a-f0-9]{10}|left|right|top|bottom|divider-\d+|shelf-\d+-\d+|shelf-niche-\d+-\d+-(?:\d+-\d+|cap-\d+-(?:top|bottom))|niche-\d+-\d+(?:-\d+)?-divider)$/.test(key);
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
 if(splitDrawer(split,spec.drawerBanks[slot])&&!outerBankSide(split,slot,side))return dividerKey(split,bankColumn(slot)-Number(side==='left'));
 return drawerSupportKey(spec,section,side);
}
// Legacy swing returns occupied every supported side. New banks may have
// a single 18 mm pad opposite a return, with independent drilling.
export const returnSide=(bank,side)=>bank?.coupeReturn?.[side]!=null||
 (bank?.swingPads?bank.swingReturn?.[side]!=null:!!bank?.swingReturn);
// Omitted in saved projects. Their local posts keep the original 18 mm stock.
export function columnWidths(split,width,post=split.postStock??18){
 if(post!==18&&post!==16)throw Error('Для местных перегородок нужна плита 16 или 18 мм.');
 const n=split.columns?.length??2;
 if(n>2){
   const sizes=split.columnSizes??Array(n).fill(null),free=sizes.filter(v=>v==null).length;
   const room=width-post*(n-1)-sizes.reduce((sum,v)=>sum+(v??0),0);
   if(sizes.length!==n||sizes.some(v=>v!=null&&(!Number.isInteger(v)||v<100))||(!free&&room!==0)||room<100*free)
     throw Error('Каждой колонке требуется от 100 мм в свету. Увеличьте ширину секции или распределите колонки поровну.');
   let j=0;
   return sizes.map(v=>v??(Math.floor(room/free)+(j++<room%free?1:0)));
 }
 const left=split.lockedRight!=null?width-post-split.lockedRight:split.leftWidth??Math.ceil((width-post)/2),right=width-left-post;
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
