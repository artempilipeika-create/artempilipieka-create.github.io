// The questionnaire stores full shelves by section and split shelves by opening.
// Change the topology in finished millimetres, then re-index every reference once.
import {columnOpenings,columnWidths,dividerKey,levelOf,nicheSlot,sectionOf,splitAt,writeColumnWidths} from './wardrobe-layout.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {nicheOpenings,secureNicheSupports,trimBanks} from './wardrobe-niches.mjs';
import {choice,defaultShelf,shelfRows} from './shelf-choices.mjs';
import {doorAnchorIndex} from './wardrobe-door-layout.mjs';
import {writeHeights} from './wardrobe-cells.mjs';

const atHeight=(a,b)=>a.y-b.y;
const fixed=v=>v==='board/cam_dowel'||v==='board/confirmat';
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
   return columnOpenings(room.bottom,room.top,col,f.thickness).slice(0,-1)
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
   if(level>last)slots.set(i,nicheSlot(s,level+delta,Number(i===nicheSlot(s,level,1))));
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

// Divide one column, or join only the two sides of one chosen post. Keys of
// untouched shelves, rods, lights and posts follow their physical panel.
function editColumn(f,request,sourceKeys,data){
 const {zone,room,local}=data,{section:s,level:l,addColumn,removeColumn,prefer}=request;
 if(!zone)throw Error('Выберите колонку с полками.');
 const n=local.length,adding=addColumn!=null,c=adding?addColumn:removeColumn;
 if(!Number.isInteger(c)||c<0||c>=(adding?n:n-1))throw Error('Укажите колонку или перегородку.');
 if([0,1].some(i=>f.drawerBanks?.[nicheSlot(s,l,i)]))throw Error('Сначала перенесите шуфляды в другую нишу.');
 const locks=zone.columnLocks??(zone.lockedLeft?[0]:zone.lockedRight!=null?[1]:[]);
 const touches=i=>i===c||!adding&&i===c+1;
 if(locks.some(touches))throw Error('Сначала снимите фиксацию ширины изменяемых колонок.');
 const move=i=>i<c?i:i+(adding?1:-1),remap=i=>touches(i)?c:move(i);
 for(const r of [...(f.rods??[]),...(f.fittings??[])])if(r.section===s&&r.level===l){
   if(touches(r.column))throw Error('Для изменения ширины выберите колонку без штанг и механизмов.');
   r.column=remap(r.column);
 }
 const fixing=zone.fixing??f.assembly?.fixed??f.drawerFixing??'cam_dowel';
 const postFixings=zone.postFixings?.slice()??Array(n-1).fill(fixing);
 const widths=columnWidths(zone,sectionWidths(f)[s]),mapping=new Map(),boundaries=new Map();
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
 if(adding){
   const span=widths[c]-18;
   if(span<200)throw Error('Для двух проёмов от 100 мм и перегородки 18 мм нужно 218 мм в свету.');
   widths.splice(c,1,Math.ceil(span/2),Math.floor(span/2));
   const col=structuredClone(zone.columns[c]);
   if(col.choices)col.choices=col.choices.map(movable);
   zone.columns.splice(c,1,col,structuredClone(col));
   local[c].forEach((board,j)=>mapping.set(board.key,[key(c,j),key(c+1,j)]));
   postFixings.splice(c,0,fixing);
 }else{
   const byY=new Map(),spans=[];
   for(const i of [c,c+1]){
     const col=zone.columns[i],rooms=columnOpenings(room.bottom,room.top,col,f.thickness);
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
   const sizes=clearSizes(merged,room.bottom,room.top);
   const kept=applyLocks(spans,merged,room.bottom,room.top,c);
   if(spans.some(span=>!span.kept))throw Error('Для объединения снимите фиксацию высот в изменяемых проёмах.');
   writeHeights(f,s,col,sizes,kept);
   if(kept.length)col.locks=kept;
   if(merged.some(b=>b.value!==defaultShelf))col.choices=merged.map(b=>b.value);
   for(const part of [...local[c],...local[c+1]])boundaries.set(part.key,byY.get(part.y).key);
   merged.forEach((board,i)=>mapping.set(board.key,[key(c,i)]));
   zone.columns.splice(c,2,col);
   widths.splice(c,2,widths[c]+18+widths[c+1]);
   postFixings.splice(c,1);
 }
 writeColumnWidths(zone,widths,locks.map(remap));
 zone.fixing=postFixings[0];
 if(postFixings.length>1)zone.postFixings=postFixings;else delete zone.postFixings;
 return {fields:f,keys:rekey(f,sourceKeys,mapping,boundaries),level:l,column:c};
}

// Work only on a copy. Invalid machining, fittings, clearances or a cancelled
// conflict must leave the saved assembly and the user's current form intact.
export function editPartition(fields,request,sourceKeys=null){
 const f=structuredClone(fields),{section:s,level:l,remove=false,end,mm,prefer}=request;
 const data=sectionParts(f,s,l),{zone,rooms,room,full,local}=data;
 if(request.addColumn!=null||request.removeColumn!=null&&local.length>2)return editColumn(f,request,sourceKeys,data);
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
 const support=fixing.startsWith('cam')?'board/cam_dowel':'board/confirmat';
 const caps=new Set(zone?.autoEnds??[]);
 if(end&&caps.has(end)&&mm!==room[end])caps.delete(end);
 const discard=new Set();
 if(remove&&request.dropCaps){
   if(caps.has('bottom'))discard.add(full[l-1]);
   if(caps.has('top'))discard.add(full[l]);
 }
 for(const p of all){
   target(p.key);
   if(discard.has(p)){
     if(f.lighting?.[p.key]||f.machining?.[p.key]||f.cutouts?.[p.key])throw Error('На опорной полке есть обработка или подсветка. Оставьте полку.');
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
