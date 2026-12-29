// Match shelves by the addresses saved by joinDrawer, never by their order
// on screen. Heights are measured on the finished cabinet before moving a board.
import {columnOpenings,columnRoom,columnWidths,levelOf,sectionOf,sectionWidths,splitAt} from './wardrobe-layout.mjs';
import {nicheOpenings,mmText} from './wardrobe-niches.mjs';
import {setClearWidth,writeHeights} from './wardrobe-cells.mjs';
import {footHeight} from './plinth-options.mjs';

const postError=()=>Error('Изменилось число полок или состав ниш. Вернуть перегородку без замены деталей нельзя. Широкая шуфляда сохранена.');
const shelfKey=(s,l,c,i)=>c==null?'shelf-'+s+'-'+i:'shelf-niche-'+s+'-'+l+'-'+c+'-'+i;
const columnKey=(s,l,c)=>c==null?'section-'+s:[s,l,c].join('/');
const widths=(f,s,z)=>z?columnWidths(z,sectionWidths(f)[s]):sectionWidths(f).slice(s,s+2);

function rows(f){
 const groups=[],shelves=new Map();
 function add(s,l,c,col,rooms){
  const locks=col?.locks??(col?[]:f.gapLocks?.[s]??[]);
  const group={s,l,c,col,rooms,locks,keys:[],id:columnKey(s,l,c)};
  groups.push(group);
  for(let i=0;i<rooms.length-1;i++){
   const key=shelfKey(s,l,c,i);
   group.keys.push(key);
   shelves.set(key,{group,i,y:rooms[i].top,thickness:rooms[i+1].bottom-rooms[i].top});
  }
 }
 for(let s=0;s<f.sections;s++){
  const rooms=nicheOpenings(f,s);
  add(s,0,null,null,rooms);
  for(const z of f.nicheSplits??[])if(z.section===s&&z.columns)
   for(const [c,col] of z.columns.entries()){
    const room=columnRoom(z,c,rooms[z.level],f.thickness);
    add(s,z.level,c,col,columnOpenings(room.bottom,room.top,col,f.thickness));
   }
 }
 return {groups,shelves};
}

// Only actual displacements are eligible. No insertion or deletion is inferred
// from a change of count. Do not discard newly locked sizes or branch edits.
function structure(f){
 const zones=(f.nicheSplits??[]).map(({leftWidth,columns,...z})=>({
  ...z,columns:columns?.map(({gaps,choices,...c})=>({...c,count:gaps.length}))
 }));
 return [f.sections,f.sectionShelves,zones,f.nichePanels,f.dividerPositions,f.widthLocks,f.gapLocks];
}
function moveShelves(f,positions){
 if(!positions.size)return;
 const {groups}=rows(f);
 for(const {s,col,rooms,locks,keys} of groups){
  if(!keys.some(k=>positions.has(k)))continue;
  const sizes=[];
  let bottom=rooms[0].bottom;
  for(const [i,room] of rooms.entries()){
   const top=positions.get(keys[i])??room.top;
   if(locks.includes(i)&&top-bottom!==room.top-room.bottom)
    throw Error('Закреплён размер проёма '+(i+1)+'. Сначала снимите фиксацию.');
   if(!Number.isInteger(top-bottom)||top-bottom<60)
    throw Error('Между полками нужно оставить от 60 мм в свету.');
   sizes.push(top-bottom);
   if(i+1<rooms.length)bottom=top+rooms[i+1].bottom-room.top;
  }
  writeHeights(f,s,col,sizes,locks);
 }
 const placed=rows(f).shelves;
 for(const [key,y] of positions)if(placed.get(key)?.y!==y)throw postError();
}

export function returnPositions(f,old,now,r,same){
 if(!same(structure(old),structure(now))){
  const locked=q=>(q.nicheSplits??[]).map(z=>[z.lockedLeft,z.lockedRight,z.columnLocks,z.columns?.map(c=>c.locks??[])]);
  if(!same(old.gapLocks,now.gapLocks)||!same(old.widthLocks,now.widthLocks)||
    old.nicheSplits?.length===now.nicheSplits?.length&&!same(locked(old),locked(now)))
   throw Error('Изменилась фиксация размеров. Восстановите прежние замки перед возвратом перегородки. Шуфляда сохранена.');
  throw postError();
 }
 const s=sectionOf(r.slot),l=levelOf(r.slot),main=f.sections>now.sections;
 const level=levelOf(r.origin),zone=main?null:splitAt(f,s,level);
 if(!main&&!zone)throw postError();
 const source=rows(old),current=rows(now),original=rows(f);
 const floor=footHeight(now)+(now.elevation??0),changes=[],outside=new Map(),positions=new Map();
 const sides=main?[columnKey(s),columnKey(s+1)]:[columnKey(s,level,0),columnKey(s,level,1)];
 const originalWidths=widths(f,s,zone),movedWidths=new Set();
 const target=key=>r.links?.[key]??key;
 const common=key=>key==='shelf-'+s+'-'+l||key==='shelf-'+s+'-'+(l-1);
 let unmatched=false;
 for(const [key,p] of current.shelves){
  const prev=source.shelves.get(key);
  if(!prev||prev.thickness!==p.thickness)throw postError();
  if(p.y===prev.y)continue;
  const mapped=target(key),part=original.shelves.get(mapped);
  const a=part?sides.indexOf(part.group.id):-1;
  const shared=common(key),affected=shared||a>=0;
  if(affected){
   const name=shared?'Общая полка':(a?'Справа':'Слева')+' · полка '+(part.i+1);
   changes.push(name+' от пола '+mmText(prev.y+floor)+' → '+mmText(p.y+floor)+' мм');
  }
  if(!part||part.y!==prev.y||part.thickness!==prev.thickness){
   if(!affected)throw postError();
   unmatched=true;continue;
  }
  const into=affected?positions:outside;
  into.set(mapped,p.y);
  // A common cover previously formed by two halves carries both with it.
  // An empty opposite opening gets its missing half in oppositeHalf().
  if(shared&&a>=0)for(const [other,panel] of original.shelves){
   if(panel.group.id===sides[1-a]&&panel.y===part.y&&panel.thickness===part.thickness)
    into.set(other,p.y);
  }
 }
 for(const z of now.nicheSplits??[]){
  const was=splitAt(old,z.section,z.level);
  if(z.leftWidth===was.leftWidth)continue;
  if(z.section!==s||Math.abs(z.level-l)!==1||(z.columns?.length??2)!==2||
     z.lockedLeft||z.lockedRight!=null||z.postRanges||z.branches?.length)throw postError();
  const next=widths(now,s,z),prev=widths(old,s,was);
  if(next[0]===prev[0])continue;
  movedWidths.add(next[0]);
  changes.push('Левый проём '+(z.level>l?'сверху':'снизу')+' '+prev[0]+' → '+next[0]+' мм');
 }
 // Changes in unrelated sections survive every choice.
 moveShelves(f,outside);
 if(!changes.length)return null;
 const variants=[];
 function add(label,left,keep){
  variants.push({label,apply(draft){
   if(keep){
    if(unmatched)throw Error('Для этой временной опоры нет отдельной полки в исходной нише.');
    moveShelves(draft,positions);
   }
   if(left!==originalWidths[0]){
    const cell=main?{section:s,level:0}:{section:s,level,column:0,opening:0};
    setClearWidth(draft,cell,left);
   }
   return widths(draft,s,main?null:splitAt(draft,s,level));
  }});
 }
 for(const left of movedWidths)add('По новой перегородке',left,true);
 if(positions.size||unmatched)add(movedWidths.size?'Новые высоты, прежняя ширина':'Сохранить новые высоты',originalWidths[0],true);
 add('Вернуть прежние размеры',originalWidths[0],false);
 return {changes,variants,originalWidths};
}
