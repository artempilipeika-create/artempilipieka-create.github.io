// Converting a case post to a T joint is an edit to the two neighbouring
// openings. Keep actual heights and part identities while their addresses change.
import {writeColumnWidths,cellSlot,openingSlot,sectionWidths,columnOpenings,splitAt,nicheSlot,levelOf,sectionOf,bankColumn,dividerKey,supportsNicheDivider} from './wardrobe-layout.mjs';
import {writeHeights,insertShelves,keysAfterInsertion,shelfAddress,cellGeometry,deleteShelf} from './wardrobe-cells.mjs';
import {shelfRows,defaultShelf,choice} from './shelf-choices.mjs';
import {trimBanks,nicheOpenings} from './wardrobe-niches.mjs';
import {editPartition} from './wardrobe-partition.mjs';
import {checkedBank,bankCell,relocateBank,sourceLeaves,installRowCopy} from './wardrobe-bank-move.mjs';

import {joinDrawer} from './wardrobe-drawer-return.mjs';

const settings=['lighting','machining','cutouts','partFits'];
const entries=f=>[...(f.drawerBanks??[]).entries()].filter(([,bank])=>bank);
const zoneRooms=(f,s,l,c)=>{
 const room=nicheOpenings(f,s)[l],z=splitAt(f,s,l);
 return z?.columns?columnOpenings(room.bottom,room.top,z.columns[c],f.thickness):[room];
};
const conflict=text=>Object.assign(Error(text),{occupied:true});
function remap(f,keys,map){
 const move=items=>items.flatMap(([k,v])=>[map(k)].flat().map(to=>[to,structuredClone(v)]));
 for(const name of settings)if(f[name])f[name]=Object.fromEntries(move(Object.entries(f[name])));
 for(const run of Object.values(f.lighting??{}).flat())if(run.niche&&run.niche!=='top')run.niche=map(run.niche);
 const handles=f.handleGroups?.drawers;
 if(handles?.manual)handles.manual=handles.manual.flatMap(map);
 if(!keys)return keys;
 const mapped=new Map(move([...keys]));
 if(keys.returnedPanels)mapped.returnedPanels=Object.fromEntries(move(Object.entries(keys.returnedPanels)));
 return mapped;
}
function putBank(f,slot,b){
 if(slot<0||f.drawerBanks?.[slot])throw conflict('Здесь уже стоит блок шуфляд. Выберите свободную нишу или перенесите соседний блок.');
 (f.drawerBanks??=[])[slot]=b;
}
function finished(f,keys,selection){
 if(f.drawerBanks)f.drawerBanks=trimBanks(f.drawerBanks,f.sections);
 const built=checkedBank(f);
 for(const name of settings)for(const [k,v] of Object.entries(f[name]??{}))
  if(v&&(!Array.isArray(v)||v.length)&&!built.spec[name]?.[k])throw Error('Проверьте настройку детали «'+k+'». Изменение отменено.');
 if(built.rodIssues?.length)throw Error(built.rodIssues[0]);
 return {fields:f,keys,...selection};
}
function pair(f,s,keys,count=2){
 const near=i=>i>=s&&i<s+count;
 const widths=sectionWidths(f),rows=shelfRows(f),joint=f.dividerJoints?.[s];
 if(widths[s+1]==null||![16,18].includes(f.thickness)||f.bottomFit==='none')throw Error('Для Т-образного соединения нужны две соседние секции с дном и стойкой 16 или 18 мм.');
 if(f.widthLocks?.some(n=>n!=null))throw Error('Сначала снимите фиксацию ширины секций.');
 if(f.backDivider===s||f.backGrid||f.backPanels||f.front?.division||f.front?.coverage?.followSections)
  throw Error('К стойке привязан стык фасадов или задней стенки. Сначала измените привязку.');
 if(f.nicheSplits?.some(z=>near(z.section))||f.nichePanels?.some(z=>near(z.section)))
  throw Error('Секция уже разделена внутри. Выберите торец внутренней перегородки.');
 if(joint&&(joint.top!==joint.bottom||joint.top==='none'))throw Error('Выберите одинаковый крепёж обоих торцов стойки перед её переносом.');
 const zone={kind:'shelves',section:s,level:0,leftWidth:widths[s],
  fixing:joint?.top??f.assembly?.dividerTop??f.assembly?.fixed??'cam_dowel',columns:[]};
 if(f.thickness===16)zone.postStock=16;
 if(count>2)zone.postFixings=widths.slice(1).map((_,i)=>f.dividerJoints?.[i]?.top??f.assembly?.dividerTop??f.assembly?.fixed??'cam_dowel');
 for(let i=s;i<s+count;i++){
  const locks=f.gapLocks?.[i]??[],col={choices:rows[i]};
  writeHeights(f,i,col,nicheOpenings(f,i).map(r=>r.top-r.bottom),locks);
  if(locks.length)col.locks=locks;
  zone.columns.push(col);
 }
 if(count>2)writeColumnWidths(zone,widths);
 const shift=i=>near(i)?s:i>s?i-count+1:i;
 for(const item of [...(f.nicheSplits??[]),...(f.nichePanels??[]),...(f.rods??[]),...(f.fittings??[])]){
  if(near(item.section)){item.column=item.section-s;item.opening=item.level;item.level=0;}
  item.section=shift(item.section);
 }
 const slots=new Map(),banks=entries(f);if(banks.length)f.drawerBanks=[];
 for(const [slot,b] of banks){
  const i=sectionOf(slot),l=levelOf(slot);
  const to=near(i)?openingSlot(f,s,0,i-s,l):nicheSlot(shift(i),l,bankColumn(slot),slot);
  if(near(i)){
   if(!b.layout)throw Error('Сначала привяжите шуфляды к нише.');
   b.columnOpening=l;
  }
  slots.set(slot,to);putBank(f,to,b);
 }
 f.sections-=count-1;f.sectionShelves.splice(s,count,0);rows.splice(s,count,[]);f.shelfChoices=rows;
 for(const name of ['shelfLevels','gapLocks','topGaps'])f[name]?.splice(s,count,name==='topGaps'?null:[]);
 f.dividerJoints?.splice(s,count-1);
 if(f.sections===1){delete f.dividerPositions;delete f.dividerJoints;}
 else{
  let x=0;
  f.dividerPositions=widths.slice(0,-1).map(w=>{x+=w+f.thickness;return x-f.thickness;}).filter((_,i)=>i!==s);
 }
 if(f.backDivider>s)f.backDivider--;
 (f.nicheSplits??=[]).push(zone);
 const rename=k=>k.replace(/^shelf-(\d+)-(\d+)$/,(_,i,j)=>near(+i)?'shelf-niche-'+s+'-0-'+(i-s)+'-'+j:'shelf-'+shift(+i)+'-'+j)
   .replace(/^((?:shelf-)?niche-)(\d+)-/,(_,p,i)=>p+shift(+i)+'-')
   .replace(/^divider-(\d+)$/,(_,i)=>+i>=s&&+i<s+count-1?dividerKey(zone,+i-s):'divider-'+shift(+i))
   .replace(/^drawer-(\d+)-/,(_,i)=>'drawer-'+(slots.get(+i)??i)+'-');
 return remap(f,keys,rename);
}

// Temporarily address contents in mm instead of by shelf number. Restore them
// only into a compatible opening, including rows outside the edited span.
function park(f,s,l,keys){
 const drawers=[],hardware=[],slots=new Set();
 for(const [slot,b] of entries(f)){
  if(sectionOf(slot)!==s||levelOf(slot)!==l)continue;
  const c=bankColumn(slot),room=zoneRooms(f,s,l,c)[b.columnOpening??0];
  drawers.push({slot,c,b,room});slots.add(slot);f.drawerBanks[slot]=null;
 }
 for(const name of ['rods','fittings'])if(f[name])f[name]=f[name].filter(item=>{
  if(item.section!==s||item.level!==l)return true;
  if(item.bridge||item.nested!=null)throw Error('Выберите другую границу. На перемычке стоит фурнитура.');
  const c=item.column??0;
  hardware.push({item,name,c,room:zoneRooms(f,s,l,c)[item.opening??0]});return false;
 });
 keys=remap(f,keys,k=>k.replace(/^drawer-(\d+)-/,(p,i)=>slots.has(+i)?'park-'+i+'-':p));
 return {drawers,hardware,keys};
}
function restore(f,s,held,keys){
 const rooms=nicheOpenings(f,s),targets=new Map();
 function find({room,c},drawer){
  for(const [level,r] of rooms.entries()){
   if(room.bottom<r.bottom||room.top>r.top)continue;
   const zone=splitAt(f,s,level);
   if(!zone){
    if(drawer&&(room.top!==r.top||room.bottom!==r.bottom))break;
    return {section:s,level};
   }
   if(!zone.columns)break;
   const opening=zoneRooms(f,s,level,c).findIndex(v=>v.top===room.top&&(drawer?v.bottom===room.bottom:v.bottom<=room.bottom));
   if(opening>=0)return {section:s,level,column:c,opening};
  }
  throw conflict('Новая полка пересечёт '+(drawer?'шуфляду':'штангу или механизм')+'. Перенесите элемент или выберите другую высоту.');
 }
 for(const record of held.drawers){
  const {b,slot}=record,{level,column,opening}=find(record,true);
  const preferred=nicheSlot(s,level,column??0,column==null?0:slot);
  const to=column!=null&&f.drawerBanks?.[preferred]?openingSlot(f,s,level,column,opening):preferred;
  if(column==null)delete b.columnOpening;else b.columnOpening=opening;
  putBank(f,to,b);targets.set(slot,to);
 }
 for(const r of held.hardware){
  const next=find(r,false),{column,opening,...other}=r.item;
  if(next.column==null&&column!=null)throw conflict('На этом уровне стоит штанга или механизм. Перенесите его перед расширением.');
  f[r.name].push({...other,...next});
 }
 return remap(f,keys,k=>k.replace(/^park-(\d+)-/,(prefix,i)=>targets.has(+i)?'drawer-'+targets.get(+i)+'-':prefix));
}

export function editSheetPost(fields,request,sourceKeys=null){
 const f=structuredClone(fields),{section:s,level:l,main}=request;
 // Convert a plain three- or four-section row together so that the next
 // upright can still be adjusted without disturbing the preceding one.
 if(main&&request.end&&f.sections>2&&s>=0&&s<f.sections-1&&!f.nicheSplits?.length&&!f.nichePanels?.length&&
    f.backDivider==null&&!f.drawerReturns?.length&&!f.dividerJoints?.some(j=>j&&(j.top!==j.bottom||j.top==='none'))){
  const converted=pair(f,0,sourceKeys,f.sections);
  const result=editPartition(f,{...request,section:0,level:0,postIndex:s,main:false},converted);
  return finished(result.fields,result.keys,{section:0,level:0,column:s});
 }
 const keys=main?pair(f,s,sourceKeys):sourceKeys;
 const held=park(f,s,l,keys);
 // A fitting attached to the top/bottom of this opening follows its
 // moving boundary. Its offset, locks and the other openings stay intact.
 if(!main&&request.end){
  const end=request.end,old=nicheOpenings(f,s)[l][end];
  for(const entry of held.hardware)if(entry.room[end]===old)
   entry.room={...entry.room,[end]:request.mm};
 }
 const assigned=k=>request.assigned?.(main?k.replace(/^shelf-niche-(\d+)-0-(\d+)-(\d+)$/,(_,i,c,j)=>'shelf-'+(+i+ +c)+'-'+j):k);
 const result=editPartition(f,{followSupport:true,...request,assigned},held.keys);
 const next=restore(result.fields,s,held,result.keys);
 return finished(result.fields,next,{level:result.level,section:s});
}

// A support bounds the opening containing the post. Removing only that
// board extends the post to the far edge of the adjacent opening.
export function supportRemoval(f,{section,level,column}){
 if(column!=null)return null;
 const above=splitAt(f,section,level+1),below=splitAt(f,section,level);
 if(above?.kind!=='shelves'&&below?.kind!=='shelves')return null;
 if(above&&below)throw Error('Полка соединяет две перегородки. Сначала уберите одну из них.');
 const rooms=nicheOpenings(f,section);
 const end=above?'bottom':'top',mm=rooms[above?level:level+1][end];
 return {section,level:above?level+1:level,end,mm,removeSupport:true};
}

// The clipboard contains one row. A new copy inherits the face, guide and
// machining options, but cannot take ownership of the source's covers.
export function copySheetDrawer(f,slot,index,keys){
 const source=f.drawerBanks?.[slot],face=source?.faces[index];
 if(!face||!source.layout)throw Error('Выберите шуфляду в нише.');
 const bank={...source,faces:[{...face,height:null}],layout:'equal'};
 delete bank.coverTrail;
 const prefix='drawer-'+slot+'-'+index+'-';
 const rows=entries=>entries.filter(([key])=>key.startsWith(prefix)).map(([key,v])=>[key.slice(prefix.length),v]);
 const options=settings.map(name=>[name,rows(Object.entries(f[name]??{}))]);
 const manual=rows((f.handleGroups?.drawers?.manual??[]).map(k=>[k,true]));
 const g=cellGeometry(f,bankCell(f,slot));
 return structuredClone({bank,options,manual,keys:rows([...(keys??[])]),height:g.sizes[g.index]});
}

export function pasteSheetDrawer(fields,clip,cell,sourceKeys=null,append=false){
 const f=structuredClone(fields),slot=cellSlot(f,cell);
 let keys=sourceKeys,index=0;
 if(append){
  const b=f.drawerBanks?.[slot];
  if(!b?.layout||b.faces.length>=24)throw Error('В блоке может быть до 24 шуфляд.');
  if(f.drawerReturns?.some(r=>r.slot===slot)||b.coverTrail?.length)
   throw Error('Для копии выберите свободную нишу, чтобы сохранить возврат полки и перегородки.');
  index=b.faces.length;
  const row=structuredClone(clip.bank.faces[0]);
  if(b.layout==='manual'){
   const faces=checkedBank(structuredClone(f)).drawerBanks[slot].faces;
   const i=b.faces.findIndex(v=>v.height==null);
   if(i<0||faces[i].height<200+(b.gap??0))throw Error('Для копии не хватает места в свободной части блока.');
   row.height=Math.floor(faces[i].height-(b.gap??0))/2;
  }
  b.faces.push(row);
 }else keys=installRowCopy(f,cell,structuredClone(clip.bank),clip.height,keys);
 const prefix='drawer-'+slot+'-'+index+'-';
 for(const [name,rows] of clip.options)for(const [key,value] of rows)
  (f[name]??={})[prefix+key]=structuredClone(value);
 if(clip.manual.length){
  const group=((f.handleGroups??={}).drawers??={});
  (group.manual??=[]).push(...clip.manual.map(([k])=>prefix+k));
 }
 if(keys&&clip.keys.length){
  const copy=new Map(keys);
  if(keys.returnedPanels)copy.returnedPanels=keys.returnedPanels;
  for(const [key,id] of clip.keys)copy.set(prefix+key,id);
  keys=copy;
 }
 const result=finished(f,keys,{cell,index});
 if(!result.fields.drawerBanks[slot]?.faces[index])throw Error('Проверьте размер ниши для новой шуфляды.');
 return result;
}

export function removeSheetDrawer(fields,slot,index,sourceKeys=null){
 const f=structuredClone(fields),cell=bankCell(f,slot),b=f.drawerBanks[slot];
 if(!b.faces[index])throw Error('Выберите шуфляду.');
 b.faces.splice(index,1);
 if(!b.faces.length){
  sourceLeaves(f,slot,cell);
  if(f.drawerReturns){
   f.drawerReturns=f.drawerReturns.filter(r=>r.slot!==slot);
   if(!f.drawerReturns.length)delete f.drawerReturns;
  }
 }else if(b.layout==='manual'&&!b.faces.some(face=>face.height==null))b.faces.at(-1).height=null;
 const prefix='drawer-'+slot+'-';
 const keys=remap(f,sourceKeys,k=>{
  if(!k.startsWith(prefix))return k;
  if(!b.faces.length)return [];
  const tail=k.slice(prefix.length),i=Number(tail.split('-')[0]);
  if(i===index)return [];
  return i>index?prefix+tail.replace(/^\d+/,String(i-1)):k;
 });
 return finished(f,keys,{cell});
}

export function shelfInfo(f,cell){
 const {section:s,level:l,column:c,opening:i}=cell;
 const key=shelfAddress(f,cell),zone=c==null?null:splitAt(f,s,l);
 const value=zone?zone.columns[c].choices?.[i]??defaultShelf:shelfRows(f)[s][l];
 const fixed=(!zone&&supportsNicheDivider(f,s,l))||entries(f).some(([slot,b])=>{
  if(sectionOf(slot)!==s)return false;
  return zone?levelOf(slot)===l&&bankColumn(slot)===c&&[i,i+1].includes(b.columnOpening):
   b.columnOpening==null&&[l,l+1].includes(levelOf(slot));
 });
 return {key,value,fixed,...choice(value,f.thickness)};
}
export function setSheetFixing(fields,cell,method,keys=null){
 const f=structuredClone(fields),{section:s,level:l,column:c,opening:i}=cell;
 const {key,value,fixed,kind,scheme}=shelfInfo(f,cell);
 if(kind!=='board')throw Error('Выберите держатель для стекла в настройках полки.');
 if(fixed&&method==='holder')throw Error('Опорная полка должна оставаться закреплённой.');
 const next=method==='holder'?(scheme?defaultShelf:value):'board/'+method;
 const {scheme:joint}=choice(next,f.thickness);
 if(c==null){const rows=shelfRows(f);rows[s][l]=next;f.shelfChoices=rows;}
 else{
  const col=splitAt(f,s,l).columns[c];
  (col.choices??=Array(col.gaps.length-1).fill(defaultShelf))[i]=next;
 }
 if(joint&&(fixed||f.assembly?.fixed))((f.partFits??={})[key]??={}).shelfFixing=joint;
 else if(f.partFits?.[key]?.shelfFixing){
  delete f.partFits[key].shelfFixing;if(!Object.keys(f.partFits[key]).length)delete f.partFits[key];
 }
 const result=finished(f,keys,{section:s,level:l,column:c,opening:i});
 if(shelfInfo(f,cell).value!==next)throw Error('Полка удерживает соседнюю деталь. Выберите неподвижное крепление.');
 return result;
}


// The top of the next opening is a real board. The roof and a neighbour
// across a post are never drop targets for removing a drawer cover.
export function drawerDock(f,slot,index,mode){
 const bank=f.drawerBanks?.[slot];
 if(!bank?.layout||!bank.faces[index]||mode==='width'||mode==='height'&&index!==bank.faces.length-1)return null;
 const cell=bankCell(f,slot),{section,level,column,opening}=cell;
 if(splitAt(f,section,level)?.kind==='drawers')return null;
 const {rooms,index:i,locks}=cellGeometry(f,cell);
 if(i+2>=rooms.length||locks.includes(i)||locks.includes(i+1))return null;
 if(column==null&&splitAt(f,section,level+1))return null;
 const upper=column==null?{...cell,level:level+1}:{...cell,opening:opening+1};
 if(column!=null&&f.drawerBanks?.[cellSlot(f,upper)])return null;
 const other=column==null?nicheSlot(section,level+1):null;
 const merge=other!=null&&!!f.drawerBanks?.[other];
 if(bank.faces.length>1&&(mode==='move'?!merge:merge))return null;
 const travel=rooms[i+1].top-rooms[i].top;
 return {cell,upper,merge,other,travel,target:shelfAddress(f,upper),gap:bank.perimeter?.top??(bank.kind==='internal'?30:1.5)};
}

export function dockSheetDrawer(fields,slot,index,mode,sourceKeys=null,current=null){
 const f=structuredClone(fields),before=checkedBank(f).drawerBanks;
 const dock=drawerDock(f,slot,index,mode);
 if(!dock)throw Error('Для привязки нужна доступная полка над блоком.');
 const {cell,upper,other,merge}=dock,bank=f.drawerBanks[slot],cap=shelfAddress(f,cell);
 const target=shelfInfo(f,upper),rows=before[slot].faces;
 const record=rememberCover(f,slot,index,dock,sourceKeys,current);
 if(!target.value.startsWith('board/'))throw Error('Для крепления шуфляд выберите полку из плиты.');
 const prefix='drawer-'+slot+'-',otherPrefix='drawer-'+other+'-';
 let keys=sourceKeys;
 if(merge){
   const to=f.drawerBanks[other];
   if(!to.layout||to.faces.length>=24||['kind','railFamily','opening','railLength','faceFixing','swingPads','coupeLeft','coupeRight','coupeReturn'].some(k=>JSON.stringify(bank[k])!==JSON.stringify(to[k])))
     throw Error('У блоков разные настройки или нет места для ещё одной шуфляды.');
   const [moved]=bank.faces.splice(index,1);
   to.layout='manual';
   to.faces.forEach((v,j)=>{v.height=before[other].faces[j].height;});
   to.faces.unshift({...moved,height:null});
   if(bank.faces.length){
     // The lower bank still needs its support. Keep the two blocks independent.
     if(bank.layout==='manual')bank.faces.forEach((v,j)=>{v.height=j===bank.faces.length-1?null:rows[j>=index?j+1:j].height;});
     // Share only the first opening of the receiving block. Preserve any
     // heights manually set for the remaining rows.
     const split=Math.floor(before[other].faces[0].height-(moved.gapAfter??to.gap))/2;
     if(split<100)throw Error('В верхнем блоке не хватает высоты для ещё одной шуфляды.');
     to.faces[1].height=split;
   }
   keys=remap(f,keys,k=>{
     if(k.startsWith(prefix+index+'-'))return otherPrefix+'0-'+k.slice((prefix+index+'-').length);
     if(bank.faces.length&&k.startsWith(prefix))return prefix+k.slice(prefix.length).replace(/^\d+(?=-)/,n=>+n>index?String(+n-1):n);
     if(k.startsWith(otherPrefix))return otherPrefix+k.slice(otherPrefix.length).replace(/^\d+(?=-)/,n=>String(+n+1));
     if(!bank.faces.length&&k.startsWith(prefix)){
       if(settings.some(name=>f[name]?.[k]))throw Error('На проставке есть индивидуальная обработка.');
       return [];
     }
     return k;
   });
   if(bank.faces.length)return attachCover(finished(f,keys,{cell:upper,index:0}),other,record);
 }else if(rows.length>1){
   bank.layout='manual';
   bank.faces.forEach((face,j)=>{face.height=j===index?null:rows[j].height;});
 }
 const next=merge?f.drawerBanks[other]:bank;
 if(merge)f.drawerBanks[other]=null;
 f.drawerBanks[slot]=null;
 keys=deleteShelf(f,cell,keys);
 putBank(f,slot,next);
 // The destination board keeps its own fastening if fixed. A removable
 // shelf becomes a structural support using the drawer fastening setting.
 if(target.scheme)((f.partFits??={})[cap]??={}).shelfFixing=target.scheme;
 const result=finished(f,keys,{cell,index:merge?0:index});
 const final=cellGeometry(f,cell);
 if(final.rooms[final.index].top!==cellGeometry(fields,cell).rooms[final.index+1].top)
   throw Error('Не удалось сохранить высоту верхней полки.');
 return attachCover(result,slot,record,merge?bank.coverTrail:undefined);
}

// An attachment belongs to the drawer bank, so moving a shelf below it can
// reindex the whole bank without pointing to another drawer after reopening.
const panelFields=['body_variant_id','blank_edge_code','blank_edge_overrides','blank_edge_thickness_mm',
 'blank_edge_materials','blank_grain','production_note'];
function rememberCover(f,slot,index,dock,keys,current){
 const b=f.drawerBanks[slot],{coverTrail,...before}=b,old=shelfInfo(f,dock.cell),upper=shelfInfo(f,dock.upper);
 const {sizes,index:i}=cellGeometry(f,dock.cell);
 const mode=!dock.merge?'cover':b.faces.length===1?'merge':'row';
 const record={mode,row:index,gap:sizes[i],before:structuredClone(before),own:old.value,upper:upper.value,
  upperOverride:!!f.partFits?.[upper.key]?.shelfFixing,depth:coverTrail?.length??0};
 if(dock.merge){
  const to=f.drawerBanks[dock.other];
  record.receiverLayout=to.layout;record.receiverHeights=to.faces.map(v=>v.height??null);
 }
 if(mode==='row')return record;
 for(const name of settings){
  const data=f[name]?.[old.key];
  if(data&&(!Array.isArray(data)||data.length))record[name]=structuredClone(data);
 }
 // A vertical LED line whose boundary is the missing board belongs to
 // this opening. Do not silently lengthen it across the other opening.
 for(const [host,lines] of Object.entries(f.lighting??{})){
  if(host===old.key)continue;
  const keep=lines.filter((line,position)=>{
   if(line.niche!==old.key)return true;
   (record.bounded??=[]).push({host,position,line});return false;
  });
  if(keep.length)f.lighting[host]=keep;else delete f.lighting[host];
 }
 const id=keys?.get(old.key),item=id&&current?.items?.find(v=>v.item_id===id);
 if(item){
  const panel={};
  for(const name of panelFields)if(item[name]!=null)panel[name]=structuredClone(item[name]);
  const original=current.originalItems?.find(v=>v.item_id===id);
  if(original&&original.name!==item.name)panel.name=item.name;
  record.panel=panel;
 }else if(keys?.returnedPanels?.[old.key])record.panel=structuredClone(keys.returnedPanels[old.key]);
 return record;
}

function attachCover(result,slot,record,prior=[]){
 const f=result.fields,b=f.drawerBanks[slot];
 record.joined=shelfInfo(f,bankCell(f,slot)).value;
 const trail=[...prior,...(b.coverTrail??[]),record];
 if(trail.length>10)throw Error('Сначала верните одну из полок блока.');
 b.coverTrail=trail;
 return result;
}

export function attachedCover(f,slot,index){
 const b=f.drawerBanks?.[slot],record=b?.coverTrail?.at(-1);
 if(!record||!b.layout||record.before.kind!==b.kind)return null;
 const n=record.mode==='cover'?record.before.faces.length:record.receiverHeights.length+1;
 if(b.faces.length!==n||index!==(record.mode==='cover'?record.row:0))return null;
 return record;
}

function restoreLayout(b,layout,heights){
 if(b.faces.length!==heights.length)throw Error('Изменилось число шуфляд. Проверьте блок перед разделением.');
 b.layout=layout;
 b.faces.forEach((face,i)=>{face.height=heights[i]??null;});
}

function setBoard(f,cell,value){
 const {section,level,column,opening}=cell;
 if(column==null){
  const choices=shelfRows(f);choices[section][level]=value;f.shelfChoices=choices;
 }else{
  const c=splitAt(f,section,level).columns[column];
  (c.choices??=Array(c.gaps.length-1).fill(defaultShelf))[opening]=value;
 }
}

// Treat the released cover as another physical part. Keep the identity of
// the upper shelf and shift all higher panels and mechanisms exactly once.
export function detachSheetDrawer(fields,slot,index,sourceKeys=null,requestedGap=null){
 const f=structuredClone(fields),record=attachedCover(f,slot,index);
 if(!record)throw Error('Для этой шуфляды нет сохранённой привязки.');
 const b=f.drawerBanks[slot],cell=bankCell(f,slot),{section,level,column,opening}=cell;
 const {mode,before,row}=record,previous=b.coverTrail.slice(0,-1);
 if(previous.length)b.coverTrail=previous;else delete b.coverTrail;
 const upperCell=column==null?{...cell,level:level+1}:{...cell,opening:opening+1};
 const from='drawer-'+slot+'-';
 if(mode==='row'){
  const dest={...cell,level:level-1},to=nicheSlot(section,level-1),target=f.drawerBanks[to];
  if(level<1||column!=null||!target||target.faces.length+1!==before.faces.length||target.kind!==b.kind||
     target.columnOpening!=null||splitAt(f,section,level-1))throw Error('Не найден исходный блок под полкой.');
  const lower='drawer-'+to+'-';
  target.faces.splice(row,0,b.faces.shift());
  restoreLayout(target,before.layout,before.faces.map(v=>v.height));
  restoreLayout(b,record.receiverLayout,record.receiverHeights);
  const keys=remap(f,sourceKeys,key=>{
   if(key.startsWith(from+'0-'))return lower+row+'-'+key.slice(from.length+2);
   if(key.startsWith(from))return from+key.slice(from.length).replace(/^\d+(?=-)/,n=>String(+n-1));
   if(key.startsWith(lower))return lower+key.slice(lower.length).replace(/^\d+(?=-)/,n=>+n>=row?String(+n+1):n);
   return key;
  });
  return finished(f,keys,{cell:dest,index:row});
 }
 const {rooms,index:i,locks,sizes}=cellGeometry(f,cell);
 const high=rooms[i].top,prior=shelfInfo(f,cell),gap=requestedGap??record.gap;
 if(locks.includes(i))throw Error('Снимите фиксацию высоты блока перед возвратом полки.');
 if(!Number.isInteger(gap)||gap<60||sizes[i]-gap-f.thickness<60)
  throw Error('Для своей полки нужно оставить не менее 60 мм до верхней полки.');
 f.drawerBanks[slot]=null;
 insertShelves(f,cell,1,gap);
 let keys=keysAfterInsertion(sourceKeys,cell,1);
 let lower=b;
 if(mode==='merge'){
  if(column!=null)throw Error('Перенесите блок в исходную секцию перед разделением.');
  const to=nicheSlot(section,level+1),other='drawer-'+to+'-';
  lower=structuredClone(before);
  lower.faces[0]={...b.faces.shift(),height:before.faces[0].height};
  if(record.depth)lower.coverTrail=previous.slice(0,record.depth);
  const trail=previous.slice(record.depth);
  if(trail.length)b.coverTrail=trail;else delete b.coverTrail;
  restoreLayout(b,record.receiverLayout,record.receiverHeights);
  putBank(f,to,b);
  keys=remap(f,keys,key=>{
   if(!key.startsWith(from)||key.startsWith(from+'0-'))return key;
   const tail=key.slice(from.length);
   if(tail.startsWith('spacer-'))return [key,other+tail];
   return other+tail.replace(/^\d+(?=-)/,n=>String(+n-1));
  });
 }else if(gap===record.gap){
  restoreLayout(lower,before.layout,before.faces.map(v=>v.height));
 }
 putBank(f,slot,lower);
 if(before.coverFixing)lower.coverFixing=before.coverFixing;
 const ownKey=shelfAddress(f,cell),upperKey=shelfAddress(f,upperCell);
 setBoard(f,cell,record.own);
 // Respect explicit edits made to the upper board while it served the bank.
 if(prior.value===record.joined){
  setBoard(f,upperCell,record.upper);
  const fit=f.partFits?.[upperKey];
  if(!record.upperOverride&&fit?.shelfFixing){
   delete fit.shelfFixing;if(!Object.keys(fit).length)delete f.partFits[upperKey];
  }
 }
 for(const name of settings)if(record[name])(f[name]??={})[ownKey]=structuredClone(record[name]);
 for(const {host,position,line} of record.bounded??[]){
  const rows=(f.lighting??={})[host]??=[];
  rows.splice(position,0,{...line,niche:ownKey});
 }
 const method=choice(record.own,f.thickness).scheme;
 if(method&&f.drawerFixing&&method!==f.drawerFixing)((f.partFits??={})[ownKey]??={}).shelfFixing=method;
 if(keys&&record.panel)(keys.returnedPanels??={})[ownKey]=structuredClone(record.panel);
 const result=finished(f,keys,{cell,index:row});
 const after=cellGeometry(f,cell);
 if(after.rooms[i+1]?.top!==high||after.sizes[i]!==gap||shelfInfo(f,cell).value!==record.own)
  throw Error('Не удалось вернуть полку без изменения верхней полки. Проверьте крепёж и высоту.');
 return result;
}

// Move a single row using the same clearance and opening checks as a block.
// Park the other rows on distinct keys until the target shelf has been added.
export function moveSheetRow(fields,slot,index,cell,sourceKeys=null){
 const f=structuredClone(fields),from=bankCell(f,slot),b=f.drawerBanks[slot];
 if(!b.faces[index])throw Error('Выберите шуфляду.');
 if(b.faces.length===1)return relocateBank(f,slot,cell,sourceKeys);
 if(cell.section===from.section&&cell.level===from.level&&cell.column===from.column&&(cell.opening??0)===from.opening)
  throw Error('В проёме уже есть блок. Выберите свободный проём.');
 const row=b.faces.splice(index,1)[0],rest=structuredClone(b);
 if(rest.layout==='manual'&&!rest.faces.some(face=>face.height==null))rest.faces.at(-1).height=null;
 b.faces=[{...row,height:null}];b.layout='equal';
 const prefix='drawer-'+slot+'-';
 const parked=remap(f,sourceKeys,k=>{
  if(!k.startsWith(prefix))return k;
  const tail=k.slice(prefix.length),i=Number(tail.split('-')[0]);
  if(!Number.isInteger(i))return [k,'rest-'+tail];
  return i===index?prefix+tail.replace(/^\d+/,'0'):'rest-'+tail.replace(/^\d+/,String(i>index?i-1:i));
 });
 const next=relocateBank(f,slot,cell,parked,false,true);
 const g=next.fields;
 const shifted=next.added&&cell.column==null&&cell.section===from.section&&cell.level<from.level;
 const to=nicheSlot(from.section,from.level+Number(shifted),from.column??0,slot);
 putBank(g,to,rest);
 const split=splitAt(g,from.section,levelOf(to));
 if(split?.kind==='drawers')delete split.emptySide;
 const keys=remap(g,next.keys,k=>k.replace(/^rest-/,'drawer-'+to+'-'));
 return finished(g,keys,{cell});
}

// A row above an already furnished opening must not reflow the lower
// shelves through a rod. Cut the post at the row's lower bearing first.
function keepLowerOpening(f,zone,bottom,side,keys,prefer){
 const {section:s,level:l}=zone,span=nicheOpenings(f,s)[l],t=f.thickness;
 if(bottom===span.bottom)return {keys,level:l};
 const y=bottom-t,cell={section:s,level:l},key='shelf-'+s+'-'+l;
 const lower={...zone,columns:[]},upper={...zone,columns:[],level:l+1};
 const renames=new Map(),caps=[];
 const part=(c,i)=>'shelf-niche-'+s+'-'+l+'-'+c+'-'+i;
 for(const [c,col] of zone.columns.entries()){
  const bounds=columnOpenings(span.bottom,span.top,col,t);
  const boards=bounds.slice(0,-1).map((r,i)=>({top:r.top,high:bounds[i+1].bottom,
   value:col.choices?.[i]??defaultShelf,key:part(c,i),c}));
  const cap=boards.find(p=>p.top===y&&p.high===bottom);
  if(cap)caps.push(cap);
  if(boards.some(p=>p!==cap&&p.high>y&&p.top<bottom))
   throw conflict('Соседняя полка пересекает опору шуфляды. Совместите нижние полки.');
  if(col.locks?.length)throw Error('Снимите фиксацию высоты в разделяемой колонке.');
  for(const [z,from,to] of [[lower,span.bottom,y],[upper,bottom,span.top]]){
   const parts=boards.filter(p=>p.top>=from&&p.high<=to),sizes=[];
   let base=from;
   for(const [i,p] of parts.entries()){
    sizes.push(p.top-base);base=p.high;
    renames.set(p.key,'shelf-niche-'+s+'-'+z.level+'-'+c+'-'+i);
   }
   sizes.push(to-base);
   if(sizes.some(n=>n<60))throw conflict('До соседней полки осталось меньше 60 мм. Совместите полки.');
   const column={choices:parts.map(p=>p.value)};
   writeHeights(f,s,column,sizes,[]);z.columns.push(column);
  }
 }
 if(!caps.length)throw Error('Для общей опоры выберите нижнюю полку из плиты корпуса.');
 const chosen=caps.find(p=>p.c===(prefer??side))??caps[0];
 for(const p of caps){
  if(chosen===p){renames.set(p.key,key);continue;}
  if(prefer==null&&settings.some(k=>JSON.stringify(f[k]?.[p.key])!==JSON.stringify(f[k]?.[chosen.key]))){
   throw Object.assign(Error('Нижние полки имеют разную обработку. Какую сохранить на всю ширину?'),{chooseSide:true});
  }
  renames.set(p.key,[]);
 }
 const post=dividerKey(zone);
 if(f.machining?.[post]||f.cutouts?.[post])throw Error('Сначала проверьте обработку разделяемой стойки.');
 if(zone.autoEnds){
  delete lower.autoEnds;delete upper.autoEnds;
  if(zone.autoEnds.includes('bottom'))lower.autoEnds=['bottom'];
  if(zone.autoEnds.includes('top'))upper.autoEnds=['top'];
 }
 f.nicheSplits=f.nicheSplits.filter(z=>z!==zone);
 insertShelves(f,cell,1,y-span.bottom);
 keys=keysAfterInsertion(keys,cell,1);
 for(const p of f.nichePanels??[])if(p.section===s&&p.level>l)p.level++;
 f.nicheSplits.push(lower,upper);
 const rows=shelfRows(f);rows[s][l]=chosen.value;f.shelfChoices=rows;
 for(const line of Object.values(f.lighting??{}).flat())if(caps.some(p=>p.key===line.niche))line.niche=key;
 renames.set(post,[post,dividerKey(upper)]);
 return {level:l+1,keys:remap(f,keys,k=>renames.get(k)??k)};
}

// Only the selected row becomes full width. Remaining rows retain the
// original divider width and their own guides, handles and machining.
export function widenSheetRow(fields,slot,index,direction,sourceKeys=null,prefer,current=null){
 return joinDrawer(fields,slot,index,sourceKeys,current,(f,keys,start)=>expandRow(f,slot,index,direction,keys,prefer,start));
}
function expandRow(f,slot,index,direction,sourceKeys,prefer,built){
 const source=bankCell(f,slot);
 const faces=built.drawerBanks[slot].faces;
 const main=source.column==null;
 const s=source.section-(main&&direction<0?1:0),c=main?Number(direction<0):source.column,l=main?0:source.level;
 if(s<0||main&&s+1>=f.sections)throw Error('Шуфляда уже у боковины.');
 const keys=main?pair(f,s,sourceKeys):sourceKeys;
 const zone=splitAt(f,s,l);
 if(zone?.columns?.length!==2||zone.postRanges||zone.branches?.length||c!==Number(direction<0))
  throw Error('Потяните край через соседнюю перегородку к боковине.');
 if(zone.lockedLeft||zone.lockedRight!=null)throw Error('Для расширения снимите фиксацию ширины перегородки.');
 const opening=main?source.level:source.opening;
 const held=park(f,s,l,keys),at=held.drawers.findIndex(d=>d.c===c&&d.b.columnOpening===opening);
 if(at<0)throw Error('Проём шуфляды изменился. Выберите её ещё раз.');
 const [selected]=held.drawers.splice(at,1),{room,slot:was}=selected;
 const other=zoneRooms(f,s,l,1-c);
 const occupied=held.drawers.concat(held.hardware).some(d=>d.room.bottom<room.top&&d.room.top>room.bottom);
 if(occupied||other.slice(0,-1).some(r=>r.top>room.bottom&&r.top<room.top))
  throw conflict('Соседняя ниша занята. Перенесите соседний элемент или выберите свободную нишу для шуфляды.');
 const n=faces.length,t=f.thickness,below=index>0,above=index<n-1;
 const free=room.top-room.bottom-t*(Number(below)+Number(above));
 const weight=i=>faces.slice(0,i).reduce((sum,v)=>sum+v.height,0);
 const edge=i=>Math.round(free*weight(i)/weight(n));
 const low=room.bottom+edge(index)+Number(below)*t;
 const high=room.bottom+edge(index+1)+Number(below)*t;
 if(high-low<100)throw Error('Для общей полки и фасада нужно больше места.');
 // When the two physical caps coincide, keep the selected cap if the
 // opposite board has no individual processing or finish.
 const opposite=other.findIndex(r=>r.top===room.top);
 const oppositeKey='shelf-niche-'+s+'-'+l+'-'+(1-c)+'-'+opposite;
 if(prefer==null&&opposite>=0&&!keys.get(oppositeKey)?.id&&!settings.some(k=>f[k]?.[oppositeKey])&&
   (zone.columns[1-c].choices?.[opposite]??defaultShelf)===defaultShelf)prefer=c;
 const cut=keepLowerOpening(f,zone,room.bottom,c,held.keys,prefer);
 const result=editPartition(f,{section:s,level:cut.level,end:'bottom',mm:high+t,prefer},cut.keys);
 const g=result.fields;
 let map=result.keys;
 const rooms=nicheOpenings(g,s);
 let target=rooms.findIndex(r=>r.top===high);
 if(target<0||rooms[target].bottom!==room.bottom)
  throw conflict('Не совпадают нижние границы. Совместите полки или перенесите шуфляду в свободную нишу.');
 const slices=[];
 if(below){
  const cell={section:s,level:target};
  insertShelves(g,cell,1,low-room.bottom-t);map=keysAfterInsertion(map,cell,1);
  const split={section:s,level:target,kind:'drawers',edge:'open',leftWidth:zone.leftWidth,emptySide:c?'left':'right'};
  g.nicheSplits.push(split);
  slices.push([0,index,nicheSlot(s,target,c),false]);target++;
 }
 slices.push([index,index+1,nicheSlot(s,target),false]);
 if(above)slices.push([index+1,n,nicheSlot(s,target+1,c),true]);
 map=restore(g,s,held,map);
 for(const [a,end,to,local] of slices){
  const next=structuredClone(selected.b);
  next.faces=next.faces.slice(a,end);
  if(a===index){delete next.faces[0].width;delete next.faces[0].align;}
  if(local)next.columnOpening=0;else delete next.columnOpening;
  if(next.layout==='manual'&&!next.faces.some(v=>v.height==null))next.faces.at(-1).height=null;
  putBank(g,to,next);
 }
 const prefix='park-'+was+'-';
 map=remap(g,map,k=>{
  if(!k.startsWith(prefix))return k;
  const tail=k.slice(prefix.length),i=Number(tail.split('-')[0]);
  if(!Number.isInteger(i))return slices.map(([,,to])=>'drawer-'+to+'-'+tail);
  const [a,,to]=slices.find(([a,end])=>a<=i&&i<end);
  return 'drawer-'+to+'-'+tail.replace(/^\d+/,String(i-a));
 });
 return finished(g,map,{cell:{section:s,level:target,column:null,opening:0}});
}
