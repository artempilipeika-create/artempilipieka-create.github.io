import {divideParts,halfMm,onHalfMm} from './part-size.mjs';
import {shelfUndersides} from './shelf-levels.mjs';
import {choice,defaultShelf,shelfRows} from './shelf-choices.mjs';
import {openingSlot,columnOpenings,columnRoom,bankColumn,levelOf,openingBase,nicheSlot,panelThickness,sectionOf,sectionSpans,splitAt,supportsNicheDivider} from './wardrobe-layout.mjs';
import {footHeight} from './plinth-options.mjs';

export {nicheSlot};
export const mm=value=>Math.round(value*1000)/1000;
export const mmText=value=>value.toLocaleString('ru-RU',{maximumFractionDigits:3});

export function openingLabel(level,count){
  if(!count)return 'Весь проём';
  if(level===0)return 'Под полкой 1';
  if(level===count)return 'Над полкой '+count;
  return 'Между полками '+level+' и '+(level+1);
}

export function nicheOpenings(spec,section){
  const count=spec.sectionShelves?.[section]??spec.shelves;
  const thick=Array.from({length:count},(_,i)=>choice(spec.shelfChoices?.[section]?.[i]??defaultShelf,spec.thickness).thickness);
  const ceiling=spec.height-panelThickness(spec,'top');
  const levels=shelfUndersides(spec,section,openingBase(spec,section),ceiling,thick,(spec.elevation??0)+footHeight(spec));
  return [...levels,ceiling].map((top,i)=>({
    bottom:i?levels[i-1]+thick[i-1]:openingBase(spec,section),top,
    overlayBottom:i?Math.round(levels[i-1]+thick[i-1]/2):Math.max(0,openingBase(spec,section)-(spec.bottomFit==='none'?spec.thickness:panelThickness(spec,'bottom'))),
    overlayTop:i<count?Math.round(top+thick[i]/2):spec.dresser?.topOverhang!=null?ceiling:spec.height
  }));
}

// A half-overlay hinge sits on the centre line of an existing post. The
// legacy key denotes the half of the case, opposite the actual hinge side.
export function coverageAnchor(s,side,divider){
 const edges=sectionSpans(s),inside=divider!=null;
 if(inside&&(!Number.isInteger(divider)||divider<0||divider>=edges.length-1))
  throw Error('У двери нет выбранной стойки. Выберите опору на схеме фасадов.');
 const left=side==='left',i=inside?divider+Number(left):left?0:s.sections-1;
 return {i,x:inside?edges[divider].right:left?0:s.width,step:left?1:-1,edges};
}

// Keep absolute millimetres in the saved spec as well as a live anchor. Older
// projects have only the former and retain their exact authored dimensions.
export function resolvedCoverage(s,region=s.front?.coverage,side=s.front?.swing){
  if(region?.followSections==null)return region;
  const {followSections:n,followLevel:level}=region;
  const {supportDivider}=region;
  const {i,x,step,edges}=coverageAnchor(s,supportDivider==null?side:side==='left'?'right':'left',supportDivider);
  const edge=edges[i+step*(n-1)];
  if(!edge||!Number.isInteger(n)||n<1)throw Error('Секции для двери больше нет. Выберите другую область фасада.');
  const span=step===1?edge.right-x:x-edge.left,base={span,followSections:n,...(supportDivider==null?{}:{supportDivider})};
  if(level==null)return {...base,low:0,high:s.height};
  const bay=n===1&&nicheOpenings(s,i)[level];
  if(!bay)throw Error('Ниши для двери больше нет. Выберите другую область фасада.');
  return {...base,low:bay.overlayBottom,high:bay.overlayTop,followLevel:level};
}

export function trimBanks(banks,sections){
  const result=Array.from(banks,entry=>entry??null);
  while(result.length>sections&&!result.at(-1))result.pop();
  while(result.length<sections)result.push(null);
  return result;
}

export function fitNicheBanks(spec,banks){
  const result=trimBanks(banks,spec.sections),openings=new Map();
  return result.map((bank,slot)=>{
    if(!bank)return null;
    // At rebuild, upgrade editable dimensions from old projects without
    // touching the stored parts merely because the project was opened.
    if(bank.layout)bank={...bank,gap:bank.gap==null?bank.gap:halfMm(bank.gap),
      faces:bank.faces.map(face=>face.height==null?face:{...face,height:halfMm(face.height)})};
    const section=sectionOf(slot),level=levelOf(slot);
    if(section>=spec.sections)throw Error('Проверьте секцию блока шуфляд.');
    if(bank.columnOpening!=null&&!bank.layout)throw Error('Привяжите блок шуфляд к проёму колонки.');
    if(!bank.layout){
      if(level)throw Error('Свободный блок шуфляд должен быть привязан к своей секции.');
      return bank;
    }
    if(level&&result[nicheSlot(section,0)]&&!result[nicheSlot(section,0)].layout)throw Error('Сначала привяжите существующий блок этой секции к нише.');
    if(!openings.has(section))openings.set(section,nicheOpenings(spec,section));
    const opening=openings.get(section)[level];
    if(!opening)throw Error('Секция '+(section+1)+': для выбранной ниши не хватает полок.');
    if(bank.columnOpening!=null){
      const zone=splitAt(spec,section,level),index=bankColumn(slot),col=zone?.columns?.[index];
      if(zone?.branches?.some(b=>b.parent==null&&b.column===index&&b.opening===bank.columnOpening))
        throw Error('Проём разделён вложенной перегородкой. Выберите свободный проём между полками.');
      const span=col&&columnRoom(zone,index,opening,spec.thickness);
      const cell=span&&columnOpenings(span.bottom,span.top,col,spec.thickness)[bank.columnOpening];
      if(!cell||bank.columnOpening===col.gaps.length-1&&(level>=spec.sectionShelves[section]||cell.top!==opening.top))
        throw Error('Над блоком шуфляд нужна полка в выбранной колонке.');
      return {...bank,bottomOffset:cell.bottom-(bank.kind==='internal'?spec.thickness:0),height:cell.top-cell.bottom};
    }
    const inside=bank.kind==='internal',base=inside?opening.bottom:opening.overlayBottom,top=inside?opening.top:opening.overlayTop;
    return {...bank,bottomOffset:base-(inside?spec.thickness:0),height:top-base};
  });
}

export const frontEdgeGap=1.5, coverClearance=30;
export const revealAfter=(bank,i)=>bank.faces[i].gapAfter??bank.gap;
export const widestReveal=bank=>Math.max(0,...bank.faces.slice(0,-1).map((_,i)=>revealAfter(bank,i)));
export const topReveal=bank=>bank.perimeter?.top??(bank.coverFixing?coverClearance:frontEdgeGap);
export const isInternalNiche=bank=>bank?.kind==='internal'&&Boolean(bank.layout);

export function secureNicheSupports(spec){
  if(!spec.nicheSplits?.length)return;
  const rows=shelfRows(spec);
  for(const [section,row] of rows.entries())for(const [index,value] of row.entries()){
    if(!supportsNicheDivider(spec,section,index))continue;
    if(!value.startsWith('board/'))throw Error('В секции '+(section+1)+' полка '+(index+1)+' держит перегородку. Выберите ЛДСП.');
    if(value!=='board/confirmat'&&value!=='board/confirmat_dowel'&&value!=='board/cam_dowel')row[index]='board/'+(spec.drawerFixing??'cam_dowel');
  }
  spec.shelfChoices=rows;
}

// Called on questionnaire data only. Previously saved assemblies keep their original
// geometry until the manager applies the recalculated wardrobe.
export function prepareDrawerCovers(spec){
  const rows=shelfRows(spec);
  for(const [slot,bank] of (spec.drawerBanks??[]).entries()){
    if(!bank?.layout||!isInternalNiche(bank)&&!spec.drawerFixing)continue;
    const section=sectionOf(slot),level=levelOf(slot),row=rows[section];
    if(!row||level>row.length)throw Error('Для выбранной ниши не хватает полок.');
    if(bank.columnOpening!=null){
      const col=splitAt(spec,section,level)?.columns?.[bankColumn(slot)],index=bank.columnOpening;
      // When the drawer above widens, its new full-width support replaces
      // the local cover. It is the same board, with the same fastening.
      const common=col&&index===col.gaps.length-1&&level<row.length;
      if(!col||!Number.isInteger(index)||index<0||index>=col.gaps.length-1&&!common)
        throw Error('Над шуфлядами в колонке нужна закреплённая полка.');
      col.choices??=Array(col.gaps.length-1).fill(defaultShelf);
      const fix=i=>spec.partFits?.['shelf-niche-'+section+'-'+level+'-'+bankColumn(slot)+'-'+i]?.shelfFixing??
        spec.drawerFixing??bank.coverFixing??(col.choices[index]?.startsWith('board/confirmat')?col.choices[index].slice(6):'cam_dowel');
      const fixing=common?spec.partFits?.['shelf-'+section+'-'+level]?.shelfFixing??spec.drawerFixing??bank.coverFixing??'cam_dowel':fix(index);
      if(bank.kind==='internal')bank.coverFixing=fixing;
      if(common)row[level]='board/'+fixing;
      else col.choices[index]='board/'+fixing;
      // The shelf between two blocks belongs to the lower block. Its own
      // fastening must win regardless of creation order or sparse slot IDs.
      if(index>0&&!spec.drawerBanks[openingSlot(spec,section,level,bankColumn(slot),index-1)])
        col.choices[index-1]='board/'+fix(index-1);
      continue;
    }
    const previous=row[level];
    const fix=i=>spec.partFits?.['shelf-'+section+'-'+i]?.shelfFixing??spec.drawerFixing??bank.coverFixing??
      (previous?.startsWith('board/confirmat')?previous.slice(6):'cam_dowel');
    const fixing=fix(level);
    if(bank.kind==='internal')bank.coverFixing=fixing;
    if(!['cam_dowel','confirmat','confirmat_dowel'].includes(fixing))throw Error('Выберите крепление полки над шуфлядами.');
    if(previous===undefined||!previous.startsWith('board/')||(spec.drawerFixing||bank.coupeReturn||bank.swingPads)&&level>0&&!row[level-1].startsWith('board/')){
      const openings=nicheOpenings({...spec,shelfChoices:rows},section);
      const floor=(spec.elevation??0)+footHeight(spec);
      spec.shelfLevels??=spec.sectionShelves.map(n=>Array(n).fill(null));
      spec.shelfLevels[section]=openings.slice(0,-1).map(room=>({mode:'floor',mm:room.top+floor}));
      if(previous===undefined){
        if(row.length>=10)throw Error('Выберите нишу под существующей полкой.');
        spec.shelfLevels[section].push({mode:'floor',mm:openings[level].top-60-spec.thickness+floor});
        spec.sectionShelves[section]++;
        spec.shelves=Math.max(...spec.sectionShelves);
      }
    }
    row[level]='board/'+fixing;
    if((spec.drawerFixing||bank.swingReturn||bank.swingPads||bank.coupeReturn)&&level>0)row[level-1]='board/'+fix(level-1);
  }
  if(rows.some(row=>row.some(value=>value!==defaultShelf)))spec.shelfChoices=rows;
  return rows;
}

export function fittedFaceHeights(bank,section){
  const count=bank.faces.length,gap=bank.gap;
  if(!Number.isFinite(gap)||gap<0||gap>3000||!onHalfMm(gap))throw Error('Секция '+section+': введите зазор от 0 до 3000 мм с шагом 0,5 мм.');
  // Perimeter reveals remain independent of the gap between adjacent fronts.
  const gaps=bank.faces.slice(0,-1).map((_,i)=>revealAfter(bank,i));
  if(gaps.some(v=>!Number.isFinite(v)||v<0||v>3000||!onHalfMm(v)))throw Error('Проверьте индивидуальные зазоры между фасадами.');
  if(bank.perimeter&&Object.values(bank.perimeter).some(v=>!onHalfMm(v)||v<0||v>100))
    throw Error('Зазоры по контуру должны быть от 0 до 100 мм с шагом 0,5 мм.');
  const available=mm(bank.height-(bank.perimeter?.bottom??frontEdgeGap)-topReveal(bank)-gaps.reduce((sum,v)=>sum+v,0));
  const fixed=bank.faces.reduce((sum,face)=>sum+(face.height??0),0);
  const remaining=mm(available-fixed);
  if(bank.layout==='manual'&&bank.faces.filter(f=>f.height==null).length!==1)throw Error('Укажите один фасад по остатку.');
  const equal=bank.layout==='equal'?divideParts(available,count):null;
  return bank.faces.map((face,i)=>{
    const height=equal?equal[i]:(face.height??remaining);
    if(!onHalfMm(height)||height<100||height>3000)throw Error('Секция '+section+', фасад '+(i+1)+': в нише нужно от 100 до 3000 мм на фасад с учётом зазоров.');
    return height;
  });
}
