import {footHeight} from './plinth-options.mjs';
import {anchoredShelf,doorAnchorIndex,sectionSpans} from './wardrobe-door-layout.mjs';
import {rodCatalogue} from './wardrobe-rods.mjs';
import {fittingCatalogue,isFittedRod,planFitting} from './wardrobe-fittings.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {columnSlots,openingSlot,clearGaps,columnWidths,bankColumn,levelOf,nicheSlot,sectionOf,splitAt,writeColumnWidths,innerWidth} from './wardrobe-layout.mjs';
import {nicheOpenings,trimBanks} from './wardrobe-niches.mjs';
import {defaultShelf,designShelfGap,shelfRows} from './shelf-choices.mjs';
import {resizeDividerChoices} from './wardrobe-questionnaire.mjs';

export function resizeSections(f,n){
 if(!Number.isInteger(n)||n<1||n>4)throw Error('Выберите от одной до четырёх секций.');
 if(f.fittings?.some(m=>m.section>=n))throw Error('Уберите фурнитуру AKS из удаляемой секции.');
 const oldCount=f.sections;
 if(n===oldCount)return;
 if(f.widthLocks?.some(v=>v!=null))throw Error('Снимите фиксацию ширины перед изменением количества секций.');
 if(f.backDivider!=null&&f.backDivider>=n-1)throw Error('На удаляемой стойке стык ХДФ. Сначала верните цельную стенку.');
 const d=f.front?.division;
 const joined=d&&d.axisMm==null&&n>oldCount?anchoredShelf(f):null;
 if(d&&d.section>=n){
   const match=anchoredShelf(f).matches.find(a=>a.section<n);
   if(!match)throw Error('Сначала выберите другую перегородку на шаге «Фасады».');
   Object.assign(d,{section:match.section,shelf:match.shelf});
 }
 if(f.dividerPositions){
   const positions=f.dividerPositions.slice(0,n-1);
   if(n>oldCount){
     const start=positions.length?positions.at(-1)+f.thickness:0;
     const lastCount=n-oldCount+1,remaining=innerWidth(f)-start-(lastCount-1)*f.thickness;
     let x=start;
     for(let i=0;i<lastCount-1;i++){x+=Math.floor(remaining/lastCount)+(i<remaining%lastCount?1:0);positions.push(x);x+=f.thickness;}
   }
   if(n===1)delete f.dividerPositions;else f.dividerPositions=positions;
 }
 f.sections=n;
 f.sectionShelves=Array.from({length:n},(_,i)=>f.sectionShelves[i]??0);
 for(const key of ['shelfLevels','gapLocks','topGaps']){
   if(f[key])f[key]=Array.from({length:n},(_,i)=>f[key][i]??(key==='topGaps'?null:[]));
 }
 if(joined){
   const spans=sectionSpans(f),middle=n===2?spans[0].right:f.width/2;
   for(let section=oldCount;section<n;section++){
     const bay=spans[section];
     if(d.scope==='left'&&bay.left>=middle||d.scope==='right'&&bay.right<=middle)continue;
     f.sectionShelves[section]=1;
     f.shelfLevels??=f.sectionShelves.map(k=>Array(k).fill(null));
     f.shelfLevels[section]=[{mode:'floor',mm:joined.y+(f.elevation??0)+footHeight(f)}];
   }
 }
 if(f.shelfChoices)f.shelfChoices=shelfRows(f);
 if(f.rods){f.rods=f.rods.filter(r=>r.section<n);if(!f.rods.length)delete f.rods;}
 if(f.nicheSplits)f.nicheSplits=f.nicheSplits.filter(z=>z.section<n);
 if(f.drawerBanks)f.drawerBanks=trimBanks(f.drawerBanks.map((bank,i)=>sectionOf(i)<n?bank:null),n);
 resizeDividerChoices(f);
}

// A plain section redistributes evenly. Once it contains fittings or locked
// openings, change the count in free space and retain their physical datums.
export function setSectionShelfCount(f,section,count){
 const previous=f.sectionShelves[section];
 if(!Number.isInteger(count)||count<0||count>10)throw Error('Выберите от 0 до 10 полок.');
 if(count===previous)return [];
 const locks=f.gapLocks?.[section]??[];
 const occupied=new Set(locks);
 const d=f.front?.division;
 const anchor=doorAnchorIndex(f,section);
 for(const rod of [...(f.rods??[]),...(f.fittings??[])])if(rod.section===section)occupied.add(rod.level);
 for(const zone of f.nicheSplits??[])if(zone.section===section)occupied.add(zone.level);
 for(const [slot,bank] of (f.drawerBanks??[]).entries())if(bank&&sectionOf(slot)===section)occupied.add(levelOf(slot));
 const legacy=f.drawerBanks?.[nicheSlot(section,0)];
 if(legacy&&!legacy.layout&&occupied.size>1)throw Error('Сначала привяжите старый блок шуфляд к выбранной нише.');
 if(anchor===-1&&(!occupied.size||legacy&&!legacy.layout)){
   const changes=[];
   for(let level=previous-1;level>=count;level--)changes.push({level,delta:-1});
   f.sectionShelves[section]=count;
   if(f.shelfLevels)f.shelfLevels[section]=Array.from({length:count},(_,j)=>f.shelfLevels[section]?.[j]??null);
   if(f.shelfChoices)f.shelfChoices=shelfRows(f);
   if(f.topGaps)f.topGaps[section]=null;
   if(legacy?.shelvesBelow>count)legacy.shelvesBelow=count;
   for(const change of changes)moveMachining(f,{section,level:change.level},change.delta);
   return changes;
 }
 const rooms=nicheOpenings(f,section);
 if(count>previous){
   let needed=count-previous;
   const free=rooms.map(({top,bottom},level)=>({level,height:top-bottom}))
     .filter(r=>!occupied.has(r.level)).sort((a,b)=>b.height-a.height||b.level-a.level);
   const changes=[];
   for(const room of free){
     const delta=Math.min(needed,Math.floor((room.height-60)/(60+f.thickness)));
     if(delta>0){changes.push({level:room.level,delta});needed-=delta;}
     if(!needed)break;
   }
   if(needed)throw Error('Для такого количества полок мало места в свободных проёмах.');
   changes.sort((a,b)=>b.level-a.level);
   for(const {level,delta} of changes)insertShelves(f,{section,level,column:null},delta);
   return changes;
 }
 const remove=[];
 for(let level=previous-1;level>=0&&remove.length<previous-count;level--){
   if(level!==anchor&&!occupied.has(level)&&!occupied.has(level+1))remove.push(level);
 }
 if(remove.length!==previous-count)throw Error('Минимум полок в этой секции — '+(previous-remove.length)+'. Они ограничивают установленное наполнение или закреплённый проём.');
 const shifted=level=>level-remove.filter(index=>index<level).length;
 if(d?.section===section)d.shelf=shifted(d.shelf);
 const newLocks=locks.map(shifted),sizes=[];
 let bottom=rooms[0].bottom;
 for(let i=0;i<previous;i++){
   if(remove.includes(i))continue;
   sizes.push(rooms[i].top-bottom);bottom=rooms[i+1].bottom;
 }
 sizes.push(rooms.at(-1).top-bottom);
 if(f.shelfChoices)f.shelfChoices[section]=shelfRows(f)[section].filter((_,i)=>!remove.includes(i));
 if(f.gapLocks)f.gapLocks[section]=newLocks;
 if(f.drawerBanks){
   const banks=[];
   f.drawerBanks.forEach((bank,slot)=>{
     if(bank)banks[sectionOf(slot)===section?nicheSlot(section,shifted(levelOf(slot)),bankColumn(slot),slot):slot]=bank;
   });
   f.drawerBanks=trimBanks(banks,f.sections);
 }
 for(const rod of [...(f.rods??[]),...(f.fittings??[])])if(rod.section===section)rod.level=shifted(rod.level);
 for(const zone of f.nicheSplits??[])if(zone.section===section)zone.level=shifted(zone.level);
 f.sectionShelves[section]=count;
 writeHeights(f,section,null,sizes,newLocks);
 for(const level of remove)moveMachining(f,{section,level},-1);
 return remove.map(level=>({level,delta:-1}));
}

export function cellGeometry(f,cell,levels){
 const {section,level}=cell,widths=sectionWidths(f);
 const zone=splitAt(f,section,level),local=zone!=null&&cell.column!=null;
 const column=local?zone.columns?.[cell.column]:null;
 const rooms=measuredRooms(f,section,level,cell.column,levels);
 const index=column?cell.opening:level;
 const sizes=rooms.map(room=>room.top-room.bottom);
 const locks=column?column.locks??[]:f.gapLocks?.[section]??[];
 return {zone,column,rooms,index,sizes,locks,widths:local?columnWidths(zone,widths[section]):widths,
   widthIndex:local?cell.column:section,local};
}

export const minimumClearWidth=(f,local=false)=>local?100:100+2*designShelfGap(f);
export function toggleWidthLock(f,cell){
 const {zone,widths,widthIndex:i,local}=cellGeometry(f,cell);
 if(widths.length<2)throw Error('Ширину задают боковины корпуса.');
 if(local){
   if(widths.length>2){
     const locks=zone.columnLocks??[];
     writeColumnWidths(zone,widths,locks.includes(i)?locks.filter(j=>j!==i):[...locks,i]);return;
   }
   if(zone.lockedRight!=null||zone.lockedLeft){delete zone.lockedLeft;delete zone.lockedRight;}
   else if(i===0)zone.lockedLeft=true;else zone.lockedRight=widths[1];
   zone.leftWidth=widths[0];return;
 }
 if(f.front?.widthMode&&f.dividerPositions)throw Error('Сначала переключите ширины фасадов в режим «По секциям».');
 const locks=f.widthLocks??widths.map(()=>null);
 locks[i]=locks[i]==null?widths[i]:null;
 if(locks.some(n=>n!=null))f.widthLocks=locks;
 else{
   delete f.widthLocks;
   let x=0;f.dividerPositions=widths.slice(0,-1).map(w=>{x+=w+f.thickness;return x-f.thickness;});
 }
}
export function widthLocked(f,cell){
 const {zone,local,widthIndex:i}=cellGeometry(f,cell);
 if(local&&zone.columns?.length>2)return !!zone.columnLocks?.includes(i);
 return local?zone.lockedRight!=null||!!zone.lockedLeft:f.widthLocks?.[i]!=null;
}
export function setClearWidth(f,cell,value){
 const {widths,widthIndex:i,local,zone}=cellGeometry(f,cell);
 if(widthLocked(f,cell)||!local&&f.widthLocks?.some(n=>n!=null))throw Error('Снимите фиксацию ширины или измените габарит шкафа.');
 if(widths.length===1)throw Error('Ширина этого проёма задаётся шириной корпуса.');
 const other=i<widths.length-1?i+1:i-1,minimum=minimumClearWidth(f,local);
 if(local&&zone.columnLocks?.includes(other))throw Error('Соседняя колонка зафиксирована. Снимите фиксацию ширины.');
 const max=widths[i]+widths[other]-minimum;
 if(!Number.isInteger(value)||value<minimum||value>max)throw Error('Введите чистую ширину от '+minimum+' до '+max+' мм.');
 widths[other]+=widths[i]-value;widths[i]=value;
 if(local){writeColumnWidths(zone,widths,zone.columnLocks);return;}
 if(f.front?.widthMode&&f.dividerPositions)throw Error('Чтобы двигать стойку вручную, выберите на шаге «Фасады» ширины «По секциям».');
 let x=0;
 f.dividerPositions=widths.slice(0,-1).map(w=>{x+=w;const edge=x;x+=f.thickness;return edge;});
}

export function writeHeights(f,section,column,sizes,locks){
 // Leave one unlocked opening to take any subsequent change in carcass height.
 const free=sizes.findLastIndex((_,i)=>!locks.includes(i));
 const gaps=sizes.map((v,i)=>i===free?null:v);
 if(column){column.gaps=gaps;return;}
 f.shelfLevels??=f.sectionShelves.map(n=>Array(n).fill(null));
 f.shelfLevels[section]=gaps.slice(0,-1).map(mm=>mm==null?null:{mode:'gap',mm});
 f.topGaps??=Array(f.sections).fill(null);
 f.topGaps[section]=gaps.at(-1);f.clearLayout=true;
}
export function heightLimits(f,cell){
 const data=cellGeometry(f,cell),{sizes,index,locks,column}=data;
 const other=index<sizes.length-1?index+1:index-1;
 const legacy=f.drawerBanks?.[nicheSlot(cell.section,0)];
 let reason='';
 if(other<0)reason=column?'Высоту задают границы ниши с перегородкой.':'Высоту задают дно и крыша корпуса.';
 else if(locks.includes(index)||locks.includes(other))reason='Для перемещения полки снимите фиксацию размера.';
 else if(!column&&legacy&&!legacy.layout)reason='Положение задаётся в параметрах существующего блока шуфляд.';
 else if(f.drawerBanks?.[column?openingSlot(f,cell.section,cell.level,cell.column,other):nicheSlot(cell.section,other)])reason='Эта полка ограничивает соседний блок шуфляд.';
 return {...data,other,min:60,max:other<0?sizes[index]:sizes[index]+sizes[other]-60,reason};
}
export function toggleHeightLock(f,cell){
 const {index,sizes,column,locks}=cellGeometry(f,cell);
 const next=locks.includes(index)?locks.filter(i=>i!==index):[...locks,index];
 if(column)column.locks=next;
 else{f.gapLocks??=f.sectionShelves.map(()=>[]);f.gapLocks[cell.section]=next;}
 writeHeights(f,cell.section,column,sizes,next);
}
export function setClearHeight(f,cell,value){
 const {sizes,index,other,locks,column,min,max,reason}=heightLimits(f,cell);
 if(value===sizes[index])return;
 if(reason)throw Error(reason);
 if(!Number.isInteger(value)||value<min||value>max)throw Error('Введите чистую высоту от '+min+' до '+max+' мм.');
 sizes[other]+=sizes[index]-value;sizes[index]=value;
 writeHeights(f,cell.section,column,sizes,locks);
}

export function insertShelves(f,cell,count,lowerDrawerGap=null){
 const {section,level}=cell;
 const {sizes,index,column,zone,locks}=cellGeometry(f,cell);
 if(zone?.branches?.some(b=>b.parent==null&&b.column===cell.column&&b.opening===index))
   throw Error('Для добавления полок в этом проёме выберите левую или правую часть вложенной ниши.');
 if(!Number.isInteger(count)||count<1||sizes.length-1+count>10)throw Error('В колонке может быть до десяти полок.');
 if(locks.includes(index))throw Error('Снимите фиксацию высоты выбранной ниши.');
 const legacy=f.drawerBanks?.[nicheSlot(section,0)];
 if(!column&&(zone||f.drawerBanks?.[nicheSlot(section,level)]||legacy&&!legacy.layout))throw Error('Для полок выберите свободную нишу.');
 const columnBanks=column?columnSlots(f,section,level,cell.column).map(slot=>f.drawerBanks[slot]):[];
 if(columnBanks.some(b=>b.columnOpening===index))throw Error('Этот проём занимает блок шуфляд. Выберите проём над ним.');
 const fittingField=column?'opening':'level';
 const affectedFittings=(f.fittings??[]).filter(r=>r.section===section&&(column?r.level===level&&r.column===cell.column&&r.nested==null&&!r.bridge:true));
 const retained=affectedFittings.filter(r=>r[fittingField]===index);
 if(lowerDrawerGap==null&&retained.some(v=>!isFittedRod(v)))throw Error('В этой нише установлена фурнитура AKS. Для разделения выберите свободную нишу или уберите механизм.');
 const affected=(f.rods??[]).filter(r=>r.section===section&&(column?r.level===level&&r.column===cell.column&&r.nested==null&&!r.bridge:true));
 const hits=affected.filter(r=>column?r.opening===index:r.level===level);
 const gaps=clearGaps(sizes[index],Array(count).fill(f.thickness),lowerDrawerGap==null?Array(count+1).fill(null):[lowerDrawerGap,null]);
 // Measure the whole fitting, including the holders, in the original opening.
 const fitted=retained.filter(isFittedRod).map(item=>{
   const {box,room,y,p}=planFitting(f,item);
   let base=room.low;
   for(const [i,gap] of gaps.entries()){
     if((lowerDrawerGap==null||i>0)&&box[0][1]>=base-.05&&box[1][1]<=base+gap+.05&&
        (p.mount!=='spanTop'||i===count))return [item,i,base+gap-y];
     base+=gap+f.thickness;
   }
   throw Error('Новая полка пересекает крепление штанги. Переместите штангу по высоте.');
 });
 // Reassign a rail in the divided opening to the new opening containing its original axis.
 const changes=hits.map(rod=>{
   if(rod.lockHeight)throw Error('Снимите фиксацию оси штанги перед разделением этого проёма.');
   const axis=rod.anchor==='top'?sizes[index]-rod.offset:rod.offset;
   const bounds=rodCatalogue[rod.article].bounds;
   let base=0;
   for(const [i,gap] of gaps.entries()){
     if((lowerDrawerGap==null||i>0)&&axis+bounds[0]>=base&&axis+bounds[1]<=base+gap)return [rod,i,rod.anchor==='top'?base+gap-axis:axis-base];
     base+=gap+f.thickness;
   }
   throw Error('Новая полка пересекает держатель штанги. Сначала переместите штангу внутри ниши.');
 });
 const field=column?'opening':'level';
 for(const r of affectedFittings)if(r[fittingField]>index)r[fittingField]+=count;
 // Drawer placement has already checked the lower edge of each retained fitting.
 // The top mount stays on its original board. A tray measures from the new floor.
 for(const r of retained){
   r[field]=index+1;
   if(fittingCatalogue[r.variant].mount==='tray')r.offset-=lowerDrawerGap+f.thickness;
 }
 for(const [item,i,offset] of fitted){
   item[field]=index+i;
   if(offset||item.offset!=null)item.offset=offset;
 }
 for(const rod of affected)if(rod[field]>index)rod[field]+=count;
 for(const [rod,i,offset] of changes){rod[field]=index+i;rod.offset=offset;}
 const newLocks=locks.map(i=>i>index?i+count:i);
 sizes.splice(index,1,...gaps);
 if(column){
   for(const b of zone?.branches??[])if(b.parent==null&&b.column===cell.column&&b.opening>index)b.opening+=count;
   for(const bank of columnBanks)if(bank.columnOpening>index)bank.columnOpening+=count;
   if(column.choices)column.choices.splice(index,0,...Array(count).fill(defaultShelf));
   if(column.locks)column.locks=newLocks;
 }else{
   const rows=shelfRows(f);
   rows[section].splice(level,0,...Array(count).fill(defaultShelf));
   const d=f.front?.division;
   if(d?.section===section&&d.shelf>=level)d.shelf+=count;
   if(f.shelfChoices)f.shelfChoices=rows;
   if(f.gapLocks)f.gapLocks[section]=newLocks;
   if(f.drawerBanks){
     const banks=[];
     f.drawerBanks.forEach((bank,slot)=>{
       if(bank)banks[sectionOf(slot)===section&&levelOf(slot)>level?nicheSlot(section,levelOf(slot)+count,bankColumn(slot),slot):slot]=bank;
     });
     f.drawerBanks=trimBanks(banks,f.sections);
   }
   for(const split of f.nicheSplits??[])if(split.section===section&&split.level>level)split.level+=count;
   f.sectionShelves[section]+=count;
 }
 moveMachining(f,cell,count);
 writeHeights(f,section,column,sizes,newLocks);
}

export function shelfAddress(f,cell){
 const {section:s,level:l,column:c,opening:j}=cell;
 return splitAt(f,s,l)?.columns&&c!=null?'shelf-niche-'+s+'-'+l+'-'+c+'-'+j:'shelf-'+s+'-'+l;
}
// Shelves are indexed from the bottom. A selection can contain several
// disjoint ranges. Keep unselected shelves at exactly their original levels.
export function distributeShelves(f,cells){
 const ranges=new Map();
 for(const cell of cells){
   const {section:s,level:l,column:c}=cell;
   const {column,index,sizes}=cellGeometry(f,cell);
   if(index>=sizes.length-1||index<0||column==null&&c!=null)throw Error('Выберите существующие полки.');
   const key=column?[s,l,c].join('/'):String(s);
   if(!ranges.has(key))ranges.set(key,{cell,picked:new Set()});
   ranges.get(key).picked.add(index);
 }
 for(const {cell,picked} of ranges.values()){
   const {column,sizes,locks}=cellGeometry(f,cell);
   const {section:s,level:l,column:c}=cell;
   for(let first=0;first<sizes.length-1;first++){
     if(!picked.has(first))continue;
     let last=first+1;while(picked.has(last))last++;
     const active=i=>i>=first&&i<=last;
     const structural=!column&&Array.from({length:last-first+1},(_,i)=>i+first).some(i=>splitAt(f,s,i)||f.drawerBanks?.[nicheSlot(s,i)]);
     const occupied=column&&columnSlots(f,s,l,c).some(slot=>active(f.drawerBanks[slot].columnOpening));
     if(structural||occupied||!column&&active(doorAnchorIndex(f,s))&&doorAnchorIndex(f,s)!==last)
       throw Error('Выбранная полка ограничивает шуфляды, стык дверей или перегородку.');
     if(locks.some(active))throw Error('Снимите фиксацию высоты в выбранных проёмах.');
     const count=last-first+1,span=sizes.slice(first,last+1).reduce((a,b)=>a+b,0);
     for(let j=0;j<count;j++)sizes[first+j]=Math.round((j+1)*span/count)-Math.round(j*span/count);
     first=last;
   }
   writeHeights(f,s,column,sizes,locks);
 }
}
export function copyShelf(f,cell,sourceKeys){
 const {index,column,sizes}=cellGeometry(f,cell);
 if(index>=sizes.length-1)throw Error('Выберите полку на чертеже.');
 const key=shelfAddress(f,cell);
 const value=(column?column.choices:shelfRows(f)[cell.section])?.[index]??defaultShelf;
 return structuredClone({key,value,source:sourceKeys?.get(key),lighting:f.lighting?.[key],machining:f.machining?.[key],cutouts:f.cutouts?.[key],...(f.partFits?.[key]?{partFits:f.partFits[key]}:{})});
}
export function pasteShelf(f,cell,clip,keys){
 if(!clip)throw Error('Сначала скопируйте полку.');
 const clips=Array.isArray(clip)?clip:[clip];
 const {index,column}=cellGeometry(f,cell),count=clips.length;
 if(clips.some(v=>!v.value.startsWith('board/')))throw Error('Для стеклянной полки укажите толщину и держатели в карточке полок.');
 insertShelves(f,cell,count);
 const next=keysAfterInsertion(keys,cell,count);
 const values=clips.map(v=>v.value);
 if(column){
   column.choices??=Array(column.gaps.length-1).fill(defaultShelf);column.choices.splice(index,count,...values);
 }else{
   const rows=shelfRows(f);rows[cell.section].splice(index,count,...values);f.shelfChoices=rows;
 }
 for(const [offset,v] of clips.entries()){
   const key=shelfAddress(f,{...cell,[column?'opening':'level']:index+offset});
   for(const name of ['lighting','machining','cutouts','partFits'])if(v[name])(f[name]??={})[key]=structuredClone(v[name]);
   if(v.source)next?.set(key,v.source);
 }
 return next;
}
export function deleteShelf(f,cell,keys){
 const {section:s,level:l,column:c}=cell;
 const {index:i,sizes,locks,column,rooms}=cellGeometry(f,cell);
 if(i>=sizes.length-1)throw Error('Выберите полку на чертеже.');
 if(locks.includes(i)||locks.includes(i+1))throw Error('Снимите фиксацию высоты рядом с полкой.');
 const neighboring=n=>n===i||n===i+1;
 const inside=row=>row.section===s&&(!column||row.level===l&&row.column===c);
 const field=column?'opening':'level';
 const fittings=[...(f.rods??[]),...(f.fittings??[])].filter(r=>inside(r)&&(!column||r.nested==null&&!r.bridge));
 if(fittings.some(r=>neighboring(r[field])))throw Error('Полка ограничивает нишу с фурнитурой.');
 const key=shelfAddress(f,cell);
 if(Object.values(f.lighting??{}).some(rows=>rows.some(r=>r.niche===key)))throw Error('Эта полка ограничивает подсветку на стойке.');
 if(column){
   const banks=columnSlots(f,s,l,c).map(slot=>f.drawerBanks[slot]);
   const branches=splitAt(f,s,l)?.branches??[];
   if(branches.some(b=>b.parent==null&&b.column===c&&neighboring(b.opening)))throw Error('Полка удерживает вложенную перегородку.');
   if(banks.some(bank=>neighboring(bank.columnOpening)))throw Error('Полка ограничивает блок шуфляд.');
   for(const b of branches)if(b.parent==null&&b.column===c&&b.opening>i)b.opening--;
   for(const bank of banks)if(bank.columnOpening>i)bank.columnOpening--;
   column.choices?.splice(i,1);
 }else{
   if(doorAnchorIndex(f,s)===i||f.nicheSplits?.some(z=>z.section===s&&neighboring(z.level)))throw Error('Полка удерживает перегородку или стык дверей.');
   const banks=[];
   for(const [slot,bank] of (f.drawerBanks??[]).entries())if(bank){
     const level=levelOf(slot);
     if(sectionOf(slot)===s&&(!bank.layout||neighboring(level)))throw Error('Полка ограничивает шуфляды.');
     const target=sectionOf(slot)===s&&level>i?nicheSlot(s,level-1,bankColumn(slot),slot):slot;
     banks[target]=bank;
   }
   if(f.drawerBanks)f.drawerBanks=trimBanks(banks,f.sections);
   const d=f.front?.division;
   if(d?.section===s&&d.shelf>i)d.shelf--;
   for(const z of f.nicheSplits??[])if(z.section===s&&z.level>i)z.level--;
   f.shelfChoices?.[s]?.splice(i,1);f.sectionShelves[s]--;
 }
 for(const r of fittings)if(r[field]>i)r[field]--;
 const next=locks.map(k=>k>i?k-1:k);
 if(column?.locks)column.locks=next;else if(!column&&f.gapLocks)f.gapLocks[s]=next;
 sizes.splice(i,2,rooms[i+1].top-rooms[i].bottom);
 writeHeights(f,s,column,sizes,next);moveMachining(f,cell,-1);
 return keysAfterInsertion(keys,cell,-1);
}
function moveMachining(f,cell,count){
 if(f.handleGroups?.drawers?.manual){
  const manual=f.handleGroups.drawers.manual;
  f.handleGroups.drawers.manual=[...keysAfterInsertion(new Map(manual.map(key=>[key,true])),cell,count).keys()];
 }
 if(f.lighting){
  const shifted=keysAfterInsertion(new Map(Object.entries(f.lighting)),cell,count);
  for(const [key,rows] of shifted){
   const updated=rows.flatMap(row=>{
    if(!row.niche||row.niche==='top')return [row];
    const mapped=keysAfterInsertion(new Map([[row.niche,true]]),cell,count);
    return [...mapped.keys()].map(niche=>({...row,niche}));
   });
   if(updated.length)shifted.set(key,updated);else shifted.delete(key);
  }
  f.lighting=Object.fromEntries(shifted);
 }
 if(f.machining)f.machining=Object.fromEntries(keysAfterInsertion(new Map(Object.entries(f.machining)),cell,count));
 if(f.cutouts)f.cutouts=Object.fromEntries(keysAfterInsertion(new Map(Object.entries(f.cutouts)),cell,count));
 if(f.partFits)f.partFits=Object.fromEntries(keysAfterInsertion(new Map(Object.entries(f.partFits)),cell,count));
}

// Part keys encode the shelf or niche index. Carry existing panel assignments to
// the same physical part when inserting below it inside a saved wardrobe.
export function keysAfterInsertion(keys,cell,count){
 if(!keys)return keys;
 const {section,level,column,opening}=cell;
 const result=new Map();
 for(const [key,original] of keys){
   if(count<0&&column==null&&key==='shelf-'+section+'-'+level)continue;
   let moved=key;
   if(column!=null){
     const local=/^shelf-niche-(\d+)-(\d+)-(\d+)-(\d+)$/.exec(key);
     if(local&&+local[1]===section&&+local[2]===level&&+local[3]===column&&+local[4]>=opening){
       if(count<0&&+local[4]===opening)continue;
       moved=key.slice(0,key.lastIndexOf('-')+1)+(+local[4]+count);
     }
   }else{
     moved=key.replace(/^shelf-(\d+)-(\d+)$/,(all,s,i)=>+s===section&&+i>=level?'shelf-'+s+'-'+(+i+count):all)
       .replace(/^(shelf-)?niche-(\d+)-(\d+)-/,(all,prefix,s,i)=>+s===section&&+i>level?(prefix??'')+'niche-'+s+'-'+(+i+count)+'-':all)
       .replace(/^drawer-(\d+)-/,(all,id)=>sectionOf(+id)===section&&levelOf(+id)>level?'drawer-'+nicheSlot(section,levelOf(+id)+count,bankColumn(+id),+id)+'-':all);
   }
   result.set(moved,original);
 }
 if(keys.returnedPanels){
   const panels=new Map(Object.entries(keys.returnedPanels));
   result.returnedPanels=Object.fromEntries(keysAfterInsertion(panels,cell,count));
 }
 return result;
}
