// The questionnaire stores full shelves by section and split shelves by opening.
// Change the topology in finished millimetres, then re-index every reference once.
import {columnSlots,openingSlot,bankColumn,columnOpenings,columnRoom,columnWidths,dividerKey,levelOf,nicheSlot,postLayout,postBridge,sectionOf,splitAt,writeColumnWidths} from './wardrobe-layout.mjs';
import {branchSlot,branchPost,branchShelf,branchLayout} from './wardrobe-layout.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {nicheOpenings,secureNicheSupports,trimBanks} from './wardrobe-niches.mjs';
import {choice,defaultShelf,shelfRows} from './shelf-choices.mjs';
import {doorAnchorIndex} from './wardrobe-door-layout.mjs';
import {writeHeights} from './wardrobe-cells.mjs';
import {planRods,sameRodCell} from './wardrobe-rods.mjs';
import {planFittings,touchingStandardRod,isFittedRod} from './wardrobe-fittings.mjs';
import {resizeNested} from './wardrobe-post-height.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';

const atHeight=(a,b)=>a.y-b.y;
const fixed=v=>v==='board/cam_dowel'||v==='board/confirmat'||v==='board/confirmat_dowel';
const movable=v=>fixed(v)?defaultShelf:v;
const fullKey=(s,i)=>'shelf-'+s+'-'+i;
const localKey=(s,l,c,i)=>'shelf-niche-'+s+'-'+l+'-'+c+'-'+i;
const compare=(f,p,assigned)=>JSON.stringify([p.value,f.lighting?.[p.key]??[],f.machining?.[p.key]??[],f.cutouts?.[p.key]??[],f.partFits?.[p.key]??null,assigned?.(p.key)??null]);
function sectionParts(f,section,level){
 const rooms=nicheOpenings(f,section),room=rooms[level],zone=splitAt(f,section,level);
 if(!room||zone&&zone.kind!=='shelves')throw Error('Выберите нишу для полок.');
 const row=shelfRows(f)[section];
 function board(key,y,value=defaultShelf){return {key,y,value,t:choice(value,f.thickness).thickness};}
 const full=rooms.slice(0,-1).map((r,i)=>board(fullKey(section,i),r.top,row[i]));
 const local=Array.from({length:zone?.columns.length??2},(_,c)=>{
   const col=zone?.columns[c];if(!col)return [];
   const span=columnRoom(zone,c,room,f.thickness);
   return columnOpenings(span.bottom,span.top,col,f.thickness).slice(0,-1)
    .map((r,i)=>board(localKey(section,level,c,i),r.top,col.choices?.[i]));
 });
 return {rooms,room,full,local,zone};
}
export function partitionLevels(f,section,level,end){
 const {rooms,full,local}=sectionParts(f,section,level);
 return [rooms[0].bottom,...new Set([...full,...local.flat()].sort(atHeight).map(p=>p.y+(end==='bottom'?p.t:0))),rooms.at(-1).top];
}
export function snapPartition(f,section,level,end,y,tolerance=36){
 const options=partitionLevels(f,section,level,end);
 const nearest=options.reduce((a,b)=>Math.abs(a-y)<=Math.abs(b-y)?a:b);
 return Math.abs(y-nearest)<=tolerance?nearest:Math.max(options[0],Math.min(options.at(-1),Math.round(y)));
}
function rekey(f,keys,mapping,boundaries){
 const targets=k=>mapping.get(k)??[k];
 function shift(data,lighting=false){
   const out=new Map();
   for(const [key,value] of data)for(const to of targets(key)){
     let copy=value;
     if(lighting)copy=value.map(row=>{
       if(!row.niche||row.niche==='top')return structuredClone(row);
       const options=targets(boundaries.get(row.niche)??row.niche);
       if(!options.length)throw Error('Выберите новую границу для подсветки на стойке.');
       return {...row,niche:options[row.face===0?0:options.length-1]};
     });
     else if(typeof value==='object')copy=structuredClone(value);
     out.set(to,copy);
   }
   return out;
 }
 for(const name of ['lighting','machining','cutouts','partFits'])if(f[name]){
   f[name]=Object.fromEntries(shift(Object.entries(f[name]),name==='lighting'));
   if(!Object.keys(f[name]).length)delete f[name];
 }
 return keys&&shift(keys);
}
function moveNeighbors(f,s,first,last,delta,zone,keys,mapping){
 const occupied=n=>n>=first&&n<=last;
 const other=f.nicheSplits?.filter(o=>o.section===s&&o!==zone)??[];
 if(other.some(o=>occupied(o.level)))throw Error('Здесь уже стоит перегородка. Измените границу до соседней ниши.');
 const slots=new Map();
 for(const [i,b] of (f.drawerBanks??[]).entries())if(b&&sectionOf(i)===s){
   const level=levelOf(i);
   if(occupied(level))throw Error('Перегородка пересекает блок шуфляд. Выберите другую границу.');
   if(level>last)slots.set(i,nicheSlot(s,level+delta,bankColumn(i),i));
 }
 if(slots.size){
   const banks=[...f.drawerBanks];
   for(const i of slots.keys())banks[i]=null;
   for(const [i,j] of slots)banks[j]=f.drawerBanks[i];
   f.drawerBanks=trimBanks(banks,f.sections);
 }
 for(const r of [...(f.rods??[]),...(f.fittings??[])])if(r.section===s){
   if(occupied(r.level))throw Error('В выбранном проёме есть штанга или механизм. Сначала перенесите его.');
   if(r.level>last)r.level+=delta;
 }
 for(const o of other)if(o.level>last)o.level+=delta;
 const d=f.front?.division;
 if(d){
   const anchor=doorAnchorIndex(f,s);
   if(anchor>=first&&anchor<last)throw Error('Полка удерживает стык фасадов. Укажите другой стык в разделе «Фасады».');
   if(d.section===s&&d.shelf>=last)d.shelf+=delta;
 }
 if(!delta)return;
 for(const key of new Set([...(keys?.keys()??[]),...Object.keys(f.lighting??{}),...Object.keys(f.machining??{}),...Object.keys(f.cutouts??{}),...Object.keys(f.partFits??{}),...Object.values(f.lighting??{}).flat().map(x=>x.niche).filter(Boolean)])){
   const moved=key.replace(/^(shelf-)?niche-(\d+)-(\d+)-/,(all,p,i,l)=>+i===s&&+l>last?(p??'')+'niche-'+i+'-'+(+l+delta)+'-':all)
     .replace(/^drawer-(\d+)-/,(all,i)=>slots.has(+i)?'drawer-'+slots.get(+i)+'-':all);
   if(moved!==key)mapping.set(key,[moved]);
 }
}
function clearSizes(boards,low,high){
 const gaps=[];
 for(const p of boards){gaps.push(p.y-low);low=p.y+p.t;}
 gaps.push(high-low);
 if(gaps.some(mm=>!Number.isInteger(mm)||mm<60))throw Error('Оставьте не менее 60 мм в свету или подведите край к существующей полке.');
 if(boards.length>10)throw Error('В одной колонке получится больше 10 полок. Измените границу или оставьте разделение.');
 return gaps;
}
function lockedSpans(f,s,rooms,zone){
 const spans=[];
 const add=(locks,rs,c)=>{for(const i of locks??[])if(rs[i])spans.push({...rs[i],c});};
 add(f.gapLocks?.[s],rooms,null);
 if(zone)for(const [c,col] of zone.columns.entries()){
   const r=rooms[zone.level];add(col.locks,columnOpenings(r.bottom,r.top,col,f.thickness),c);
 }
 return spans;
}
function applyLocks(spans,boards,start,high,c,zoneLevel){
 const locks=[];
 for(let i=0;i<=boards.length;i++){
   const stop=boards[i]?.y??high;
   for(const span of spans){
     if(span.bottom!==start||span.top!==stop||c!=null&&c!==span.c&&span.c!=null)continue;
     if(c==null&&i===zoneLevel&&span.c!=null)continue;
     span.kept=true;if(!locks.includes(i))locks.push(i);
   }
   start=stop+(boards[i]?.t??0);
 }
 return locks;
}

function oldCaps(f,zone,room){
 return zone.postRanges?postLayout(zone,room,f.thickness).bridges:[];
}
function protectCaps(f,zone,room,request,before,move=i=>i){
 const remap=new Map();
 const after=oldCaps(f,zone,room);
 for(const {key:baseKey,end,owner,shelves,left,right} of before){
  const index=move(owner),current=index==null?null:postBridge(zone,index,end);
  const next=after.find(b=>b.key===current?.key);
  if((!next||next.owner!==index)&&shelves.length)throw Error('Сначала перенесите полки над или под изменяемой перегородкой.');
  for(const [j,key] of [baseKey,...shelves.map(p=>p.key)].entries()){
   const target=j?next?.shelves[j-1]?.key:next?.key;
   const untouched=!('addColumn' in request||'removeColumn' in request)&&target===key&&
     next.left===left&&next.right===right;
   if(untouched)continue;
   const assigned=request.assigned?.(key);
   if(f.lighting?.[key]||f.machining?.[key]||f.cutouts?.[key]||f.partFits?.[key]||
      Object.values(f.lighting??{}).some(rows=>rows.some(r=>r.niche===key))||
      assigned&&(assigned[1]||assigned[2]||assigned[0]!==request.assigned?.('left')?.[0]))
     throw Error('На опорной полке есть обработка, подсветка или индивидуальная отделка. Сначала перенесите её.');
   remap.set(key,target?[target]:[]);
  }
 }
 return remap;
}
function editPost(f,request,sourceKeys,data){
 const {zone,room}=data,{postIndex:i,end,mm,resetHeights}=request;
 if(!zone||zone.columns.length<2||!resetHeights&&(!Number.isInteger(i)||i<0||i>=zone.columns.length-1))
  throw Error('Выберите перегородку между колонками.');
 const t=f.thickness,before=oldCaps(f,zone,room);
 const spans=zone.columns.map((_,c)=>columnRoom(zone,c,room,t));
 const ranges=zone.postRanges??zone.columns.slice(1).map(()=>null);
 if(request.bridgeGap!=null||request.equalBridge){
   const cap=before.find(b=>b.owner===i&&b.end===end);
   if(!cap?.shelves.length)throw Error('Выберите дополнительную полку.');
   const key=cap.side+'Gaps';
   if(request.equalBridge)delete ranges[i][key];
   else{
     const j=request.bridgeGap,gaps=[...cap.gaps];
     if(!Number.isInteger(j)||j<0||j>=cap.shelves.length||!Number.isInteger(mm)||mm<60||mm>gaps[j]+gaps[j+1]-60)
       throw Error('С обеих сторон полки оставьте в свету не менее 60 мм.');
     gaps[j+1]+=gaps[j]-mm;gaps[j]=mm;ranges[i][key]=gaps.slice(0,-1);
   }
 }else if(request.bridgeCount!=null){
   const cap=before.find(b=>b.owner===i&&b.end===end);
   if(!cap||!Number.isInteger(request.bridgeCount)||request.bridgeCount<0||request.bridgeCount>10)
    throw Error('Выберите опорную полку и количество полок от 0 до 10.');
   if(request.bridgeCount!==cap.shelves.length)delete ranges[i][cap.side+'Gaps'];
   if(request.bridgeCount===0)delete ranges[i][cap.side];else ranges[i][cap.side]=request.bridgeCount;
 }else if(!resetHeights){
   if(!['top','bottom'].includes(end)||!Number.isInteger(mm)||mm<room.bottom||mm>room.top)
    throw Error('Передвигайте перегородку в пределах выбранной ниши.');
   const range={...ranges[i]};
   if(mm===room[end]){delete range[end];delete range[end+'Fixing'];}else range[end]=mm-room.bottom;
   ranges[i]=Object.keys(range).length?range:null;
 }
 if(resetHeights||ranges.every(r=>!r))delete zone.postRanges;else zone.postRanges=ranges;
 const layout=zone.postRanges?postLayout(zone,room,t):null;
 const {level:l}=zone;
 for(const [c,col] of zone.columns.entries()){
   const previous=spans[c],next=layout?.columns[c]??room;
   if(previous.top===next.top&&previous.bottom===next.bottom)continue;
   // Keep literal dimensions whenever they still fit. If space is short, only
   // unlocked openings can be redistributed. Never silently discard a shelf.
   const original=columnOpenings(previous.bottom,previous.top,col,t);
   const locked=new Set(col.locks??[]);
   if(original.length>1)for(const slot of columnSlots(f,zone.section,l,c)){
    const j=f.drawerBanks[slot].columnOpening;
    if(j!=null)locked.add(j);
   }
   for(const j of locked)col.gaps[j]=original[j].top-original[j].bottom;
   try{columnOpenings(next.bottom,next.top,col,t);}
   catch{
     col.gaps=col.gaps.map((size,j)=>locked.has(j)?size:null);
     try{columnOpenings(next.bottom,next.top,col,t);}
     catch{throw Error('В колонке '+(c+1)+' не хватает высоты для полок и закреплённых проёмов. Измените высоту перегородки.');}
   }
 }
 if([...(f.rods??[]),...(f.fittings??[])].some(r=>r.section===zone.section&&r.level===l)){
   const rods=planRods(f),mechanisms=planFittings(f);
   if(mechanisms.some(m=>touchingStandardRod(m,rods)))throw Error('После изменения перегородки штанга пересекает механизм. Сначала перенесите его.');
 }
 const mapping=protectCaps(f,zone,room,request,before);
 const keys=rekey(f,sourceKeys,mapping,new Map());
 if(zone.branches?.length)branchLayout(zone,room,t,sectionWidths(f)[zone.section]);
 // A machining operation remains local to its panel during a vertical move.
 // Validate its new limits before the caller can replace the original fields.
 if(f.lighting||f.machining||f.cutouts||f.partFits){
   try{
    // Leave pre-existing notes on other, stationary caps to the full assembly check.
    const stationary=new Set(before.flatMap(cap=>{
     const now=layout?.bridges.find(b=>b.key===cap.key);
     return now&&cap.bottom===now.bottom&&cap.left===now.left&&cap.right===now.right?[cap.key]:[];
    }));
    const probe={...f},names=['lighting','machining','cutouts','partFits'];
    for(const name of names)if(f[name])
     probe[name]=Object.fromEntries(Object.entries(f[name]).filter(([k])=>!stationary.has(k)));
    const spec=wardrobeSpec(probe);
    for(const name of names)for(const [key,setting] of Object.entries(probe[name]??{}))
     if(setting&&(!Array.isArray(setting)||setting.length)&&!spec[name]?.[key])throw Error('Проверьте деталь «'+key+'».');
   }catch(error){throw Error('Не помещается обработка или подсветка. '+error.message);}
 }
 return {fields:f,keys,level:l,column:i??0};
}

// Divide one column, or join only the two sides of one chosen post. Keys of
// untouched shelves, rods, lights and posts follow their physical panel.
function editColumn(f,request,sourceKeys,data,promotion=null){
 const {zone,room,local}=data,{section:s,level:l,addColumn,removeColumn,prefer}=request;
 if(!zone)throw Error('Выберите колонку с полками.');
 const n=local.length,adding=addColumn!=null,c=adding?addColumn:removeColumn;
 if(!Number.isInteger(c)||c<0||c>=(adding?n:n-1))throw Error('Укажите колонку или перегородку.');
 if(adding&&n>=20)throw Error('В одном ряду доступно до 20 колонок. Выберите вложенную нишу.');
 if(f.nichePanels?.some(p=>p.section===s&&p.level===l))throw Error('Сначала перенесите дополнительные детали из этого ряда.');
 const locks=zone.columnLocks??(zone.lockedLeft?[0]:zone.lockedRight!=null?[1]:[]);
 const touches=i=>i===c||!adding&&i===c+1;
 if(!promotion&&locks.some(touches))throw Error('Сначала снимите фиксацию ширины изменяемых колонок.');
 const move=i=>i<c?i:i+(adding?1:-1),remap=i=>touches(i)?c:move(i);
 // A branch belongs to its original opening. Only its root column shifts.
 for(const b of zone.branches??[])if(b.parent==null){
   if(touches(b.column))throw Error('Сначала уберите вложенные перегородки из изменяемой колонки.');
   b.column=remap(b.column);
 }
 // Re-index entire banks together to avoid overwriting the next occupied slot.
 const slots=new Map();
 for(const [i,b] of (f.drawerBanks??[]).entries())if(b&&sectionOf(i)===s&&levelOf(i)===l){
   const col=bankColumn(i);
   if(touches(col)||b.columnOpening==null||b.kind!=='internal')throw Error('Сначала перенесите шуфляды из изменяемой колонки.');
   if(remap(col)!==col)slots.set(i,nicheSlot(s,l,remap(col),i));
 }
 for(const r of [...(f.rods??[]),...(f.fittings??[])])if(r.section===s&&r.level===l){
   if(r.bridge)throw Error('Перенесите штангу или механизм с опорной полки перед изменением числа колонок.');
   if(touches(r.column))throw Error('Для изменения ширины выберите колонку без штанг и механизмов.');
   r.column=remap(r.column);
 }
 const fixing=zone.fixing??f.assembly?.fixed??f.drawerFixing??'cam_dowel';
 const postFixings=zone.postFixings?.slice()??Array(n-1).fill(fixing);
 const before=oldCaps(f,zone,room);
 const widths=columnWidths(zone,sectionWidths(f)[s]),mapping=new Map(),boundaries=new Map();
 if(slots.size){
   const banks=[...f.drawerBanks];
   for(const i of slots.keys())banks[i]=null;
   for(const [i,j] of slots)banks[j]=f.drawerBanks[i];
   f.drawerBanks=trimBanks(banks,f.sections);
   const shift=key=>key.replace(/^drawer-(\d+)-/,(prefix,slot)=>slots.has(+slot)?'drawer-'+slots.get(+slot)+'-':prefix);
   for(const key of new Set([...(sourceKeys?.keys()??[]),...['lighting','machining','cutouts','partFits'].flatMap(table=>Object.keys(f[table]??{})),
       ...Object.values(f.lighting??{}).flat().map(x=>x.niche).filter(Boolean)])){
      const dest=shift(key);if(dest!==key)mapping.set(key,[dest]);
   }
   if(f.handleGroups?.drawers?.manual)f.handleGroups.drawers.manual=f.handleGroups.drawers.manual.map(shift);
 }
 for(let i=0;i<n-1;i++){
   const key=dividerKey(zone,i);
   if(!adding&&i===c){
     if(f.lighting?.[key]||f.machining?.[key]||f.cutouts?.[key])throw Error('На выбранной перегородке есть обработка или подсветка. Сначала перенесите её.');
     mapping.set(key,[]);
   }else mapping.set(key,[dividerKey(zone,move(i))]);
 }
 const key=(col,i)=>localKey(s,l,col,i);
 for(const [i,row] of local.entries())if(!touches(i)){
   row.forEach((board,j)=>mapping.set(board.key,[key(remap(i),j)]));
 }
 if(promotion){
   // The existing post, both columns and the boards above/below it keep
   // their exact locations. Change their addresses together with the other
   // columns, so no intermediate address can overwrite a neighbour.
   const {b,top,bottom}=promotion,j=b.opening,row=local[c],range={};
   if(zone.columns[c].locks?.length)
     throw Error('Для отдельных границ перегородки снимите фиксацию высоты в родительской колонке.');
   if(bottom!==room.bottom)range.bottom=bottom-room.bottom;
   if(top!==room.top)range.top=top-room.bottom;
   const joint=i=>fixed(row[i].value)?row[i].value.slice(6):'cam_dowel';
   if(j>0)range.bottomFixing=joint(j-1);
   if(j<row.length)range.topFixing=joint(j);
   const spans=columnRoom(zone,c,room,f.thickness);
   const gaps=columnOpenings(spans.bottom,spans.top,zone.columns[c],f.thickness).map(g=>g.top-g.bottom);
   if(j>1){range.below=j-1;range.belowGaps=gaps.slice(0,j-1);}
   if(row.length>j+1){range.above=row.length-j-1;range.aboveGaps=gaps.slice(j+1,-1);}
   if(zone.postRanges||Object.keys(range).length){
     zone.postRanges??=Array(n-1).fill(null);
     zone.postRanges.splice(c,0,Object.keys(range).length?range:null);
   }
   widths.splice(c,1,...promotion.widths);
   zone.columns.splice(c,1,...b.columns);
   postFixings.splice(c,0,b.fixing);
   mapping.set(branchPost(zone,b.id),[dividerKey(zone,c)]);
   for(const [side,col] of b.columns.entries()){
     for(let i=0;i<col.gaps.length-1;i++)
       mapping.set(branchShelf(zone,branchSlot(b.id,side),i),[key(c+side,i)]);
   }
   for(const child of zone.branches??[])if(child.parent===b.id){
     delete child.parent;child.column+=c;
   }
   for(const [i,board] of row.entries()){
     const below=i<j,cap=postBridge(zone,c,below?'bottom':'top');
     if(!cap||cap.owner!==c||cap.left!==c||cap.right!==c+2)
       throw Error('Эта опорная полка затронет соседние проёмы. Сохраните прежнюю перегородку.');
     const k=below?(i<j-1?i:null):(i>j?i-j-1:null);
     mapping.set(board.key,[cap.key+(k==null?'':'-'+k)]);
   }
 }else if(adding){
   const stock=zone.postStock??18,span=widths[c]-stock;
   if(span<200)throw Error('Для двух проёмов от 100 мм и перегородки '+stock+' мм нужно '+(200+stock)+' мм в свету.');
   widths.splice(c,1,Math.ceil(span/2),Math.floor(span/2));
   const col=structuredClone(zone.columns[c]);
   if(col.choices)col.choices=col.choices.map(movable);
   if(zone.postRanges){
    const old=columnRoom(zone,c,room,f.thickness),range={};
    if(old.bottom!==room.bottom)range.bottom=old.bottom-room.bottom;
    if(old.top!==room.top)range.top=old.top-room.bottom;
    zone.postRanges.splice(c,0,Object.keys(range).length?range:null);
   }
   zone.columns.splice(c,1,col,structuredClone(col));
   local[c].forEach((board,j)=>mapping.set(board.key,[key(c,j),key(c+1,j)]));
   postFixings.splice(c,0,fixing);
 }else{
   const byY=new Map(),spans=[];
   for(const i of [c,c+1]){
     const col=zone.columns[i],bounds=columnRoom(zone,i,room,f.thickness);
     const rooms=columnOpenings(bounds.bottom,bounds.top,col,f.thickness);
     for(const j of col.locks??[])spans.push({...rooms[j],c});
     for(const board of local[i]){
       const other=byY.get(board.y);
       if(other&&compare(f,other,request.assigned)!==compare(f,board,request.assigned)){
         if(prefer!==0&&prefer!==1){
           const error=Error('У полок на высоте '+board.y+' мм разные настройки. Какие сохранить?');
           error.chooseSide=true;throw error;
         }
       }
       if(!other||prefer===1)byY.set(board.y,board);
       mapping.set(board.key,[]);
     }
   }
   const merged=[...byY.values()].sort(atHeight),col={};
   zone.columns.splice(c,2,col);
   if(zone.postRanges){
     zone.postRanges.splice(c,1);
     if(zone.postRanges.every(r=>!r))delete zone.postRanges;
     else if(zone.columns.length===2)throw Error('Сначала доведите оставшуюся перегородку до границ ниши.');
   }
   const bounds=columnRoom(zone,c,room,f.thickness);
   const sizes=clearSizes(merged,bounds.bottom,bounds.top);
   const kept=applyLocks(spans,merged,bounds.bottom,bounds.top,c);
   if(spans.some(span=>!span.kept))throw Error('Для объединения снимите фиксацию высот в изменяемых проёмах.');
   writeHeights(f,s,col,sizes,kept);
   if(kept.length)col.locks=kept;
   if(merged.some(b=>b.value!==defaultShelf))col.choices=merged.map(b=>b.value);
   for(const part of [...local[c],...local[c+1]])boundaries.set(part.key,byY.get(part.y).key);
   merged.forEach((board,i)=>mapping.set(board.key,[key(c,i)]));
   widths.splice(c,2,widths[c]+(zone.postStock??18)+widths[c+1]);
   postFixings.splice(c,1);
 }
 const nextLocks=locks.flatMap(i=>promotion&&i===c?[c,c+1]:[remap(i)]);
 writeColumnWidths(zone,widths,nextLocks);
 zone.fixing=postFixings[0];
 if(postFixings.length>1)zone.postFixings=postFixings;else delete zone.postFixings;
 if(zone.branches?.length)branchLayout(zone,room,f.thickness,sectionWidths(f)[s]);
 for(const [key,dest] of protectCaps(f,zone,room,request,before,j=>!adding&&j===c?null:move(j)))mapping.set(key,dest);
 return {fields:f,keys:rekey(f,sourceKeys,mapping,boundaries),level:l,column:c};
}

// Use the regular independent post model for a nested bank. Each ancestor
// is promoted exactly once. Neighbouring fixed shelves, banks and deeper
// descendants must retain their physical hosts and their editable keys.
export function branchDrawerColumns(fields,{section,level,id,side,releaseParentLocks=false},keys){
 const f=structuredClone(fields),z=splitAt(f,section,level);
 if(z?.kind!=='shelves'||!z.branches?.length||![0,1].includes(side))
   throw Error('Выберите сторону вложенной перегородки.');
 if(z.postStock)throw Error('Для шуфляд выберите перегородки ниши 18 мм.');
 const request={section,level};
 const released=[];
 let column,keptWidth=false;
 for(let i=0;i<20;i++){
   const data=sectionParts(f,section,level);
   const tree=branchLayout(z,data.room,f.thickness,sectionWidths(f)[section]);
   let node=tree.nodes.find(n=>n.b.id===id);
   if(!node)throw Error('Сначала выберите вложенную перегородку.');
   while(node.b.parent!=null)node=tree.nodes.find(n=>n.b.id===node.b.parent);
   const b=node.b;
   const host=z.columns[b.column],widthLocks=z.columnLocks??(z.lockedLeft?[0]:z.lockedRight!=null?[1]:[]);
   keptWidth||=widthLocks.includes(b.column);
   if(releaseParentLocks&&host.locks?.length){
     const rooms=tree.cells.get(b.column).rooms;
     for(const j of host.locks){
       const gap=rooms[j];released.push('проём '+(j+1)+' · '+(gap.top-gap.bottom)+' мм');
     }
     delete host.locks;
   }
   z.branches=z.branches.filter(other=>other!==b);
   if(!z.branches.length)delete z.branches;
   const result=editColumn(f,{...request,addColumn:b.column},keys,data,node);
   keys=result.keys;
   if(b.id===id){column=b.column+side;break;}
 }
 if(column==null)throw Error('В одном ряду доступно до 20 колонок.');
 return {fields:f,keys,column,released,keptWidth};
}

function editBranch(f,request,sourceKeys,data){
 const {zone,room}=data,{branch:r}=request;
 if(zone?.kind!=='shelves')throw Error('Выберите проём колонки с полками.');
 const list=zone.branches??=[],mapping=new Map(),width=sectionWidths(f)[zone.section];
 const fittings=[...(f.rods??[]),...(f.fittings??[])].filter(p=>p.section===zone.section&&p.level===zone.level&&!p.bridge);
 const checkDelete=key=>{
   const assigned=request.assigned?.(key);
   if(['machining','cutouts','lighting','partFits'].some(k=>f[k]?.[key])||
       Object.values(f.lighting??{}).some(rows=>rows.some(row=>row.niche===key))||
       assigned&&(assigned[1]||assigned[2]||assigned[0]!==request.assigned?.('left')?.[0]))
    throw Error('У детали есть индивидуальные настройки или подсветка. Перенесите их перед удалением.');
   mapping.set(key,[]);
 };
 let b=list.find(b=>b.id===r.id);
 if(r.add){
   if(r.parent==null&&f.drawerBanks?.[openingSlot(f,zone.section,zone.level,r.column,r.opening)]?.columnOpening===r.opening)
    throw Error('Этот проём занимает блок шуфляд. Выберите проём над ним или рядом.');
   if(fittings.some(p=>(p.nested??p.column)===branchSlot(r.parent,r.column)&&p.opening===r.opening))
    throw Error('Сначала перенесите штангу или механизм из разделяемого проёма.');
   let id=0;while(list.some(p=>p.id===id))id++;
   b={id,column:r.column,opening:r.opening,...(r.parent!=null?{parent:r.parent}:{}),
     fixing:f.assembly?.fixed??zone.fixing??f.drawerFixing??'cam_dowel',columns:[{gaps:[null]},{gaps:[null]}]};
   list.push(b);
 }else if(!b)throw Error('Выберите вложенную перегородку.');
 else if(r.remove){
   if(fittings.some(p=>p.nested!=null&&Math.floor((p.nested-100)/2)===b.id))
    throw Error('Сначала перенесите штангу или механизм с вложенной перегородки.');
   if(list.some(p=>p.parent===b.id)||b.columns.some(c=>c.gaps.length>1))
     throw Error('Сначала уберите зависимые перегородки и полки этой вложенной ниши.');
   checkDelete(branchPost(zone,b.id));
   list.splice(list.indexOf(b),1);
 }else if(r.end)resizeNested(f,zone,room,b,r.end,r.mm,mapping,checkDelete);
 else if(r.fixing)b.fixing=r.fixing;
 else if('leftWidth' in r){
   if(r.leftWidth==null)delete b.leftWidth;else b.leftWidth=r.leftWidth;
 }else{
   const col=b.columns[r.column];
   if(r.removeShelf!=null){
     const j=r.removeShelf,slot=branchSlot(b.id,r.column);
     const cell=branchLayout(zone,room,f.thickness,width).cells.get(slot);
     if(!Number.isInteger(j)||j<0||j>=cell.rooms.length-1)throw Error('Выберите полку вложенной ниши.');
     const dependents=[...fittings.filter(p=>p.nested===slot),...list.filter(p=>p.parent===b.id&&p.column===r.column)];
     if(dependents.some(p=>p.opening===j||p.opening===j+1))throw Error('Сначала перенесите фурнитуру или перегородку из соседних проёмов.');
     for(const p of dependents)if(p.opening>j)p.opening--;
     for(let i=j;i<cell.rooms.length-1;i++)
       mapping.set(branchShelf(zone,slot,i),i===j?[]:[branchShelf(zone,slot,i-1)]);
     const gaps=cell.rooms.map(a=>a.top-a.bottom);
     gaps.splice(j,2,cell.rooms[j+1].top-cell.rooms[j].bottom);
     col.choices?.splice(j,1);
     writeHeights(f,zone.section,col,gaps,[]);
   }else if(r.count!=null){
     if(r.count!==col.gaps.length-1&&fittings.some(p=>p.nested===branchSlot(b.id,r.column)&&p.opening>=Math.min(r.count,col.gaps.length-1)))
      throw Error('В изменяемом проёме есть штанга или механизм. Сначала перенесите его.');
     if(!Number.isInteger(r.count)||r.count<0||r.count>10)throw Error('Выберите от 0 до 10 полок.');
     if(list.some(p=>p.parent===b.id&&p.column===r.column&&p.opening>=Math.min(r.count,col.gaps.length-1)))
       throw Error('Последний проём удерживает вложенную перегородку. Сначала уберите её.');
     for(let i=r.count;i<col.gaps.length-1;i++)checkDelete(branchShelf(zone,branchSlot(b.id,r.column),i));
     col.gaps=Array.from({length:r.count+1},(_,i)=>i===r.count?null:col.gaps[i]??null);
     if(col.choices)col.choices=col.gaps.slice(1).map((_,i)=>col.choices[i]??defaultShelf);
   }else if(r.dragHeight!=null){
     // Moving a single shelf adjusts only the two rooms it bounds. Do not
     // redistribute the other unlocked gaps when the pointer is released.
     const cell=branchLayout(zone,room,f.thickness,width).cells.get(branchSlot(b.id,r.column)),j=r.opening;
     const gaps=cell.rooms.map(a=>a.top-a.bottom);
     if(!Number.isInteger(j)||j<0||j>=gaps.length-1||!Number.isInteger(r.dragHeight)||
        r.dragHeight<60||r.dragHeight>gaps[j]+gaps[j+1]-60)
       throw Error('Оставьте минимум 60 мм в свету с обеих сторон полки.');
     gaps[j+1]+=gaps[j]-r.dragHeight;gaps[j]=r.dragHeight;
     writeHeights(f,zone.section,col,gaps,[]);
   }else if(r.equal)col.gaps.fill(null);
   else if(r.opening>=0&&r.opening<col.gaps.length-1)col.gaps[r.opening]=r.height;
   else throw Error('Выберите размер проёма под полкой.');
 }
 if(!list.length)delete zone.branches;
 const tree=branchLayout(zone,room,f.thickness,width);
 if(fittings.length){
  const rods=planRods(f),mechanisms=planFittings(f);
  if(mechanisms.some(m=>touchingStandardRod(m,rods)))throw Error('После изменения вложенной ниши штанга пересекает механизм.');
 }
 const node=tree.nodes.find(n=>n.b===b);
 return {fields:f,keys:rekey(f,sourceKeys,mapping,new Map()),level:zone.level,column:node?.root??0};
}

// Work only on a copy. Invalid machining, fittings, clearances or a cancelled
// conflict must leave the saved assembly and the user's current form intact.
export function splitRailBay(fields,request,sourceKeys){
 const {section,level,branch,rodSide}=request;
 const cell={section,level,column:branch?.column,opening:branch?.opening};
 const f=structuredClone(fields),retained=[];
 for(const name of ['rods','fittings']){
   if(!f[name])continue;
   f[name]=f[name].filter(item=>{
     if(!sameRodCell(item,cell)||name==='fittings'&&!isFittedRod(item))return true;
     retained.push({name,item});return false;
   });
 }
 const result=editPartition(f,request,sourceKeys),next=result.fields;
 const child=branch&&splitAt(next,section,result.level).branches.find(v=>v.parent==null&&v.column===branch.column&&v.opening===branch.opening);
 for(const {name,item} of retained){
   if((next[name]?.length??0)>=128)throw Error('В шкафу уже 128 элементов этого вида.');
   (next[name]??=[]).push({...item,level:result.level,opening:0,...(child?{nested:branchSlot(child.id,rodSide)}:{column:rodSide})});
 }
 const rods=planRods(next);
 if(planFittings(next).some(v=>touchingStandardRod(v,rods)))throw Error('При разделении штанга пересекает фурнитуру.');
 return result;
}
export function editPartition(fields,request,sourceKeys=null){
 const f=structuredClone(fields),{section:s,level:l,remove=false,end,mm,prefer}=request;
 const data=sectionParts(f,s,l),{zone,rooms,room,full,local}=data;
 if(request.branch)return editBranch(f,request,sourceKeys,data);
 if(request.nestedIndex!=null)return editBranch(f,{...request,branch:{id:request.nestedIndex,end,mm}},sourceKeys,data);
 if(end&&request.postIndex==null&&zone?.columns.length===2&&(zone.postRanges||zone.branches?.length))
   return editPost(f,{...request,postIndex:0},sourceKeys,data);
 if(request.postIndex!=null||request.resetHeights)return editPost(f,request,sourceKeys,data);
 if(zone?.branches?.length&&request.addColumn==null&&!(request.removeColumn!=null&&local.length>2))
   throw Error('Сначала уберите вложенные перегородки из этого ряда. Высоты и ширины проёмов можно менять без удаления.');
 if(request.addColumn!=null||request.removeColumn!=null&&local.length>2)return editColumn(f,request,sourceKeys,data);
 if(zone?.postRanges)throw Error('Для общего изменения границ сначала верните все перегородки на высоту ниши.');
 if(request.removeColumn!=null&&!remove)throw Error('Для последней перегородки выберите объединение полок.');
 if(remove&&local.length>2)throw Error('Выберите, какую перегородку убрать.');
 if(!zone&&(remove||end))throw Error('Выберите перегородку.');
 const low=rooms[0].bottom,high=rooms.at(-1).top;
 let bottom=room.bottom,top=room.top;
 if(!zone)top=rooms[request.through??l]?.top;
 if(end==='top')top=mm;
 if(end==='bottom')bottom=mm;
 if(!remove&&(!Number.isInteger(top)||!Number.isInteger(bottom)||top-bottom<60||bottom<low||top>high))
   throw Error('Проверьте границы перегородки. Минимальный проём 60 мм.');
 const spans=lockedSpans(f,s,rooms,zone),mapping=new Map(),columns=local.map(()=>[]),outside=[];
 const target=(key,to)=>{if(key){if(!mapping.has(key))mapping.set(key,[]);if(to)mapping.get(key).push(to);}};
 const all=[...full,...local.flat()].sort(atHeight),byY=new Map();
 const fixing=zone?.fixing??f.assembly?.fixed??'cam_dowel';
 const support=fixing.startsWith('cam')?'board/cam_dowel':'board/'+fixing;
 const caps=new Set(zone?.autoEnds??[]);
 const discard=new Set();
 // Keep the address of the support while moving it. Use the original
 // coordinates in full for rebasing neighbouring openings below.
 const attached=end==='bottom'?full[l-1]:full[l];
 if(request.removeSupport){
   const next=rooms[l+(end==='bottom'?-1:1)];
   if(!attached||!next||next[end]!==mm)throw Error('Выберите опорную полку рядом с перегородкой.');
   discard.add(attached);caps.delete(end);
 }else if(end&&attached&&mm!==room[end]&&!remove){
   const atStop=mm===(end==='bottom'?low:high)||all.some(p=>p.y+(end==='bottom'?p.t:0)===mm);
   if(!atStop&&(caps.has(end)||request.followSupport)){
     const y=end==='bottom'?mm-attached.t:mm;
     if(full.some(p=>p!==attached&&(p.y-attached.y)*(p.y-y)<0))
       throw Error('Сначала подведите перегородку к соседней полке.');
     all[all.indexOf(attached)]={...attached,y};
   }else{
     // On extension through a shelf it becomes two independent halves.
     if(caps.has(end)&&(end==='bottom'?mm>room.bottom:mm<room.top))discard.add(attached);
     caps.delete(end);
   }
 }
 if(remove&&request.dropCaps){
   if(caps.has('bottom'))discard.add(full[l-1]);
   if(caps.has('top'))discard.add(full[l]);
 }
 for(const p of all){
   target(p.key);
   if(discard.has(p)){
     if(!request.removeSupport&&(f.lighting?.[p.key]||f.machining?.[p.key]||f.cutouts?.[p.key]||f.partFits?.[p.key]||request.assigned?.(p.key)))
       throw Error('У опорной полки есть индивидуальные настройки. Оставьте полку или удалите её отдельно.');
     continue;
   }
   if(!remove&&p.y>=bottom&&p.y+p.t<=top){
     const c=local.findIndex(row=>row.includes(p));
     for(const side of c<0?columns.keys():[c])columns[side].push({...p,value:c<0?movable(p.value):p.value});
   }else{
     const existing=byY.get(p.y);
     if(existing&&compare(f,existing,request.assigned)!==compare(f,p,request.assigned)){
       if(local.length>2)throw Error('На высоте '+p.y+' мм разные параметры. Сначала объедините соседние колонки с выбором полки.');
       if(prefer!==0&&prefer!==1){
         const error=Error('У полок на высоте '+p.y+' мм разные настройки. Какие сохранить на всю ширину?');
         error.chooseSide=true;throw error;
       }
       if(prefer===1)byY.set(p.y,p);
     }else if(!existing)byY.set(p.y,p);
   }
 }
 outside.push(...byY.values());
 if(!remove)for(const edge of ['bottom','top']){
   const below=edge==='bottom',y=below?bottom:top;
   if(y===(below?low:high))continue;
   let p=outside.find(q=>(below?q.y+q.t:q.y)===y);
   if(!p){
     p={y:below?y-f.thickness:y,t:f.thickness,value:support};
     outside.push(p);caps.add(edge);
   }else if(!fixed(p.value)&&p.value.startsWith('board/'))p.value=support;
 }
 outside.sort(atHeight);
 const heights=clearSizes(outside,low,high),level=remove?-1:outside.filter(p=>p.y<bottom).length;
 if(!remove&&(outside[level]?.y??high)!==top)throw Error('Совместите торец с полкой или освободите место для Т-образного соединения.');
 const delta=outside.length-full.length;
 const first=full.filter(p=>p.y+p.t<=Math.min(room.bottom,bottom)&&!discard.has(p)).length;
 const last=full.filter(p=>p.y<Math.max(room.top,top)||discard.has(p)).length;
 moveNeighbors(f,s,first,last,delta,zone,sourceKeys,mapping);
 const rows=shelfRows(f);
 rows[s]=outside.map((p,i)=>{target(p.key,fullKey(s,i));return p.value;});
 f.sectionShelves[s]=outside.length;f.shelfChoices=rows;
 const locks=applyLocks(spans,outside,low,high,null,level);
 writeHeights(f,s,null,heights,locks);
 if(f.gapLocks||locks.length){f.gapLocks??=f.sectionShelves.map(()=>[]);f.gapLocks[s]=locks;}
 const zones=(f.nicheSplits??[]).filter(o=>o!==zone);
 if(zone)for(let i=0;i<local.length-1;i++)target(dividerKey(zone,i),remove?null:dividerKey({...zone,level},i));
 if(!remove){
   const next={...zone,kind:'shelves',section:s,level,columns:columns.map((parts,c)=>{
     const sizes=clearSizes(parts,bottom,top),locked=applyLocks(spans,parts,bottom,top,c);
     const col={};writeHeights(f,s,col,sizes,locked);
     if(locked.length)col.locks=locked;
     if(parts.some(p=>p.value!==defaultShelf))col.choices=parts.map(p=>p.value);
     parts.forEach((p,i)=>target(p.key,localKey(s,level,c,i)));
     return col;
   })};
   if(!zone)next.fixing=fixing;
   if(caps.size)next.autoEnds=[...caps];else delete next.autoEnds;
   zones.push(next);
 }
 if(spans.some(span=>!span.kept))throw Error('Снимите фиксацию изменяемой высоты проёма.');
 if(zones.length)f.nicheSplits=zones;else delete f.nicheSplits;
 const boundaries=new Map();
 for(const p of local.flat()){
   const chosen=byY.get(p.y);
   if(chosen&&chosen!==p)boundaries.set(p.key,chosen.key);
 }
 const keys=rekey(f,sourceKeys,mapping,boundaries);
 secureNicheSupports(f);
 return {fields:f,keys,level:remove?Math.min(l,outside.length):level};
}
