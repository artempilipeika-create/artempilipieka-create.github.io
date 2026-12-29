import {cellGeometry,insertShelves,keysAfterInsertion,writeHeights} from './wardrobe-cells.mjs';
import {cellSlot,openingSlot,splitAt,sectionOf,levelOf,bankColumn} from './wardrobe-layout.mjs';
import {nicheSlot,trimBanks,topReveal,revealAfter} from './wardrobe-niches.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {verifyOpening} from './cabinet-openings.mjs';

export function checkedBank(f){
 const prepared=wardrobeSpec(f),built=buildCarcass(prepared,{idPrefix:'drawer-placement'});
 if(built.drawerIssues?.length)throw Error(built.drawerIssues[0]);
 verifyOpening(built);
 for(const field of ['sectionShelves','shelfChoices','shelfLevels','drawerBanks','nicheSplits','drawerFixing'])
  if(prepared[field]!=null)f[field]=prepared[field];
 return built;
}

export function transferDrawerSettings(f,keys,from,to,move){
 const prefix='drawer-'+from+'-',next='drawer-'+to+'-';
 const shifted=key=>next+key.slice(prefix.length);
 function remap(entries){
   const out=new Map(entries);
   for(const [key] of entries)if(key.startsWith(next)||move&&key.startsWith(prefix))out.delete(key);
   for(const [key,value] of entries)if(key.startsWith(prefix))out.set(shifted(key),structuredClone(value));
   return out;
 }
 for(const name of ['lighting','machining','cutouts','partFits'])if(f[name]){
   f[name]=Object.fromEntries(remap(Object.entries(f[name])));
   if(!Object.keys(f[name]).length)delete f[name];
 }
 const manual=f.handleGroups?.drawers?.manual;
 if(manual)f.handleGroups.drawers.manual=[...remap(manual.map(key=>[key,true])).keys()];
 return keys?remap([...keys]):keys;
}

export function bankCell(f,slot){
 const bank=f.drawerBanks?.[slot];
 if(!bank?.layout||f.kitchenModel||f.dresser||f.desk)
  throw Error('Для переноса выберите блок, установленный в нише шкафа.');
 const section=sectionOf(slot),level=levelOf(slot),zone=splitAt(f,section,level);
 return {section,level,column:zone?bankColumn(slot):null,opening:bank.columnOpening??0};
}

// Only copy explicit overrides. Inherited materials continue to follow their
// own project defaults. A different kit must never silently inherit a groove.
export function copyBoxOptions(fields,slot,index,targets,options){
 bankCell(fields,slot);
 const f=structuredClone(fields),faces=f.drawerBanks[slot].faces,source=faces[index];
 if(!source||!targets.length||!options.length)throw Error('Выберите параметры и получателя.');
 for(const name of options)if(!['box','floorGroove','panels','guide'].includes(name)||!source[name])
  throw Error('Выберите заданные вручную настройки короба.');
 for(const j of targets){
  const dest=faces[j];
  if(!dest||j===index||source.system!==dest.system)throw Error('Выберите другую шуфляду с такой же системой короба.');
  const locked=(dest.guide??f.drawerBanks[slot]).railLength;
  if(options.includes('guide')&&locked!=null&&locked!==source.guide.railLength)
    throw Error('Шуфляда '+(j+1)+' · длина направляющей зафиксирована. Снимите фиксацию перед копированием.');
  for(const name of options){
   if(name!=='panels'){dest[name]=structuredClone(source[name]);continue;}
   for(const [role,panel] of Object.entries(source.panels)){
    const previous=dest.panels?.[role];
    if(previous&&previous.thickness!==panel.thickness)
      throw Error('В шуфляде '+(j+1)+' сохранена другая толщина. Проверьте её материал.');
    if(role==='rear'&&source.rearStock)dest.rearStock=source.rearStock;
    if(role==='bottom'&&source.floorStock)dest.floorStock=source.floorStock;
    if(source.wood16&&['side-left','side-right','sides','front'].includes(role))dest.wood16=true;
    (dest.panels??={})[role]={...previous,...structuredClone(panel)};
   }
  }
 }
 const result=checkedBank(f);
 if(options.includes('panels'))for(const j of targets)for(const [role,panel] of Object.entries(source.panels)){
  const roles=role==='sides'?['side-left','side-right'].filter(k=>!faces[j].panels?.[k]):[role];
  for(const name of roles){
   const key='drawer-'+slot+'-'+j+'-'+name;
   if(result.parts.find(p=>p.key===key)?.item.blank_thickness_mm!==panel.thickness)
    throw Error('Не совпадает толщина детали шуфляды '+(j+1)+'. Проверьте выбранную систему.');
  }
 }
 return f;
}

export const address=cell=>[cell.section,cell.level,cell.column??'',cell.opening??0].join('/');
export const cellTitle=cell=>'Секция '+(cell.section+1)+' · ниша '+(cell.level+1)+(cell.column!=null?
 ' · колонка '+(cell.column+1)+' · проём '+((cell.opening??0)+1):'');

function checkTarget(f,from,to,copy,bank=f.drawerBanks[from]){
 const {section,level,column,opening=0}=to;
 const valid=n=>Number.isInteger(n)&&n>=0;
 if(!valid(section)||section>=f.sections||!valid(level)||level>f.sectionShelves[section])
  throw Error('Ниша изменилась. Выберите её ещё раз.');
 const zone=splitAt(f,section,level),toSlot=cellSlot(f,to);
 const legacy=f.drawerBanks?.[nicheSlot(section,0)];
 if(legacy&&!legacy.layout)throw Error('Сначала привяжите свободный блок этой секции к нише.');
 if(zone?.postStock)throw Error('Для шуфляд выберите перегородки ниши 18 мм.');
 if(zone?.branches?.some(b=>b.parent==null&&b.column===column&&b.opening===opening))
   throw Error('Проём разделён вложенной перегородкой.');
 if(zone?.columns?.length>2&&(f.bottomFit==='none'||bank.kind!=='internal'))
   throw Error('В ряду с несколькими перегородками доступны внутренние шуфляды шкафа с дном.');
 if(zone?!valid(column)||column>=(zone.columns?.length??2):column!=null)throw Error('Выберите конкретную нишу между стойками.');
 if(!valid(opening)||opening>=(zone?.columns?.[column]?.gaps.length??1))
   throw Error('Выберите существующий проём колонки.');
 if(f.drawerBanks?.[toSlot]&&(copy||toSlot!==from))throw Error('В проёме уже есть блок. Выберите свободную нишу.');
 if(zone?.kind==='drawers'){
  const neighbor=f.drawerBanks[nicheSlot(section,level,1-column)];
  if(neighbor?.kind!==bank.kind)throw Error('У соседних блоков должно совпадать исполнение фасадов.');
 }
 if(f.bottomFit==='none'&&level===0)throw Error('Сначала предусмотрите нижнюю опорную полку для блока без дна.');
 if([...(f.rods??[]),...(f.fittings??[]),...(f.nichePanels??[])].some(r=>r.section===section&&r.level===level&&
     ((r.column??null)===(column??null))&&(column==null||(r.opening??0)===opening)))
   throw Error('Выбранный проём занят. Переместите фурнитуру, штангу или дополнительную деталь.');
}

export function destinations(f,from,copy=false){
 const initial=bankCell(f,from),options=[];
 for(let section=0;section<f.sections;section++)for(let level=0;level<=f.sectionShelves[section];level++){
  const zone=splitAt(f,section,level);
  for(const column of zone?.columns?.map((_,i)=>i)??(zone?[0,1]:[null])){
   const count=zone?.columns?.[column]?.gaps.length??1;
   for(let opening=0;opening<count;opening++){
    const to={section,level,column,opening};
    if(address(initial)===address(to))continue;
    try{checkTarget(f,from,to,copy);}catch{continue;}
    options.push(to);
   }
  }
 }
 return options;
}

function result(f,target,keys){
 f.drawerBanks=trimBanks(f.drawerBanks,f.sections);
 const built=checkedBank(f);
 if(!built.drawerBanks[cellSlot(f,target)])throw Error('Проверьте выбранное положение шуфляд.');
 return {fields:f,keys,cell:target,built};
}
export function sourceLeaves(f,from,source,destination={}){
 const {section,level,column}=source;
 const zone=splitAt(f,section,level);
 f.drawerBanks[from]=null;
 if(zone?.kind!=='drawers')return;
 if(f.drawerBanks[nicheSlot(section,level,1-column)]||
    destination.section===section&&destination.level===level){
  zone.emptySide=column?'right':'left';return;
 }
 // Both halves are now empty. Keep the existing divider and its width.
 if(zone.edge!=='open'||zone.lockedRight!=null||zone.lockedLeft)
  throw Error('Сначала снимите фиксацию или проверьте исполнение общей перегородки.');
 const key='niche-'+section+'-'+level+'-divider';
 if(['machining','lighting','cutouts','partFits'].some(k=>f[k]?.[key]))
  throw Error('У перегородки есть индивидуальная обработка. Перед переносом проверьте её настройки.');
 delete zone.emptySide;delete zone.edge;zone.kind='shelves';
 zone.columns=[{gaps:[null]},{gaps:[null]}];
}

function neededHeight(bank){
 const residual=bank.layout==='manual';
 let height=(bank.perimeter?.bottom??1.5)+(bank.perimeter?.top??(bank.kind==='internal'?30:topReveal(bank)));
 for(const [i,face] of bank.faces.entries()){
  height+=residual?face.height??100:100;
  if(i<bank.faces.length-1)height+=revealAfter(bank,i);
 }
 return Math.ceil(height);
}

function prepareTarget(f,to,bank,previousHeight,keys){
 let added=false;
 const zone=splitAt(f,to.section,to.level),{index,sizes}=cellGeometry(f,to);
 if(zone?.kind==='drawers'){
  if(f.drawerBanks[nicheSlot(to.section,to.level,1-to.column)])delete zone.emptySide;
 }else if(index===sizes.length-1){
  const max=sizes[index]-f.thickness-60,min=neededHeight(bank);
  if(min>max)throw Error('Не хватает места для полки над блоком. Увеличьте высоту проёма.');
  const gap=Math.min(max,Math.max(min,previousHeight));
  insertShelves(f,to,1,gap);keys=keysAfterInsertion(keys,to,1);added=true;
 }
 if(zone?.kind==='shelves')bank.columnOpening=to.opening;
 else delete bank.columnOpening;
 for(const k of ['height','bottomOffset','shelvesBelow'])delete bank[k];
 return {keys,added};
}

export function installRowCopy(f,to,bank,height,keys){
 f.drawerBanks??=[];
 checkTarget(f,null,to,true,bank);
 const result=prepareTarget(f,to,bank,height,keys);
 f.drawerBanks[cellSlot(f,to)]=bank;
 return result.keys;
}

export function relocateBank(fields,from,destination,sourceKeys=null,copy=false,splitRow=false){
 const f=structuredClone(fields),source=bankCell(f,from),to={...destination,opening:destination.opening??0};
 const sameColumn=source.section===to.section&&source.level===to.level&&source.column===to.column;
 const slot=!copy&&!splitRow&&sameColumn?from:cellSlot(f,to),bank=structuredClone(f.drawerBanks[from]);
 if(address(source)===address(to))throw Error('Выберите другую нишу или измените высоту.');
 if(f.bottomFit==='none'&&source.level===0&&!copy)throw Error('Перенос нижнего блока меняет опорную полку шкафа без дна.');
 checkTarget(f,from,to,copy);
 const src=cellGeometry(f,source);
 const previousHeight=src.sizes[src.index];
 if(!copy)sourceLeaves(f,from,source,to);
 let {keys,added}=prepareTarget(f,to,bank,previousHeight,sourceKeys);
 if(slot!==from)keys=transferDrawerSettings(f,keys,from,slot,!copy);
 f.drawerBanks[slot]=bank;
 return {...result(f,to,keys),added};
}

// Move both boundaries by the same amount. The two surrounding openings
// absorb the displacement, while other shelves keep their original heights.
export function liftBank(fields,slot,delta,sourceKeys=null){
 if(!Number.isInteger(delta)||!delta)throw Error('Укажите ненулевое смещение в целых миллиметрах.');
 const f=structuredClone(fields),cell=bankCell(f,slot);
 const {section,level}=cell,{zone,sizes,index,column,locks}=cellGeometry(f,cell);
 const adding=index===0;
 if(zone?.kind==='drawers')throw Error('Общая опорная полка соединяет обе стороны. Выберите другую нишу для переноса блока.');
 if(adding&&(f.bottomFit==='none'&&level===0||delta<f.thickness+60))
  throw Error('Для новой полки снизу поднимите блок минимум на '+(f.thickness+60)+' мм при наличии дна.');
 if(index+1>=sizes.length)throw Error('Нужна свободная ниша над верхней полкой блока.');
 if(locks.some(i=>Math.abs(i-index)<=1))throw Error('Снимите фиксацию высоты соседних ниш.');
 if([index-1,index+1].some(i=>i>=0&&(column?f.drawerBanks[openingSlot(f,section,level,cell.column,i)]:
      f.drawerBanks[nicheSlot(section,i)]||splitAt(f,section,i))))
  throw Error('Соседнюю полку использует перегородка или другой блок. Выберите другую нишу.');
 const before=checkedBank(structuredClone(f)).drawerBanks[slot];
 sizes[index+1]-=delta;
 if(!adding)sizes[index-1]+=delta;
 else sizes[index]+=delta;
 if(sizes.some(n=>n<60))throw Error('В соседней нише должно остаться не менее 60 мм.');
 writeHeights(f,section,column,sizes,locks);
 let keys=sourceKeys,updated=slot;
 if(adding){
  const bank=f.drawerBanks[slot];f.drawerBanks[slot]=null;
  for(const p of f.nichePanels??[])if(p.section===section){
   if(column&&p.level===level&&p.column===cell.column){
    if((p.opening??0)===index)throw Error('Сначала переместите дополнительную деталь из этого проёма.');
    if(p.opening>index)p.opening++;
   }else if(!column){
    if(p.level===level)throw Error('Сначала переместите дополнительную деталь из этой ниши.');
    if(p.level>level)p.level++;
   }
  }
  insertShelves(f,cell,1,delta-f.thickness);
  keys=keysAfterInsertion(keys,cell,1);
  if(column)bank.columnOpening=++cell.opening;
  else{
   updated=nicheSlot(section,++cell.level);
   keys=transferDrawerSettings(f,keys,slot,updated,true);
  }
  f.drawerBanks[updated]=bank;
 }
 const next=result(f,cell,keys),after=next.built.drawerBanks[updated];
 if(before.internal&&Math.abs(after.base-before.base-delta)>.001)
   throw Error('Сдвиг ограничен конструкцией. Проверьте высоты соседних полок.');
 return {...next,added:adding};
}
