import {assistantStamp,prepareAssistantPlan,sameAssistantSpec} from './assistant-model.mjs?v=20261211-corner-plinth';
import {localPoint,worldPoint,resolveBlankBindings} from './blank-bindings.mjs';
import {CARCASS_BACK_MATERIAL_ID,buildCarcass} from './carcass-model.mjs';
import {alignPullSet,installedSurfacePulls} from './handle-groups.mjs';
import {requireFit} from './hardware-fit.mjs';
import {DEFAULT_MATERIALS,placementError} from './furniture-core.mjs';
import {wardrobeNames} from './wardrobe-blocks.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {supportsCarcassJoints} from './carcass-joints.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {refitFrontWidths} from './wardrobe-row-fronts.mjs';
import {lowerBodyHeight} from './wardrobe-trim-layout.mjs';
import {trimAllowance,plinthPanel,plinthMaterial} from './plinth-options.mjs';
import {rowWardrobe,toeSegment,linkSegments} from './wardrobe-plinth-link.mjs';
import {rowStock} from './wardrobe-row-stock.mjs';
import {capKey,trimRole,rowTrimLabels,previewRowStrips,previewRowCaps,confirmCapPlan} from './wardrobe-cap-link.mjs';

export const rowWalls={A:0,B:90,C:180,D:270};
const cabinetMinimum=200,automaticMaximum=1200;
export const wallLength=(room,wall)=>rowWalls[wall]%180?room.depth:room.width;
const envelopeWidth=entry=>surroundLayout(entry.fields).width;
export const remainingWidth=(room,row)=>wallLength(room,row.wall)-row.left-row.right-row.cabinets.reduce((sum,c)=>sum+envelopeWidth(c),0);
const defaultSwing=width=>width<=603?'left':'pair';
const boardOptions={bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,backMaterialId:CARCASS_BACK_MATERIAL_ID};

function newEntry(width,previous,room){
 const source=previous?.fields??{};
 const fields={...newWardrobe(),width,height:source.height??Math.min(2200,room.height),depth:source.depth??577,thickness:source.thickness??18,
  sections:1,sectionShelves:[0],elevation:source.elevation??0,back:source.back??true,clearLayout:true,front:{swing:defaultSwing(width),offset:90}};
 for(const key of ['overallHeight','feet','backThickness','backMount','topFit','bottomFit','drawerFixing','edgeThickness','edgePolicy']){
  if(source[key]!=null)fields[key]=structuredClone(source[key]);
 }
 if(!supportsCarcassJoints(fields))delete fields.joints;
 return {id:crypto.randomUUID(),fields,materials:{...(previous?.materials??boardOptions)},autoFront:true};
}

function existingEntry(meta,parts,names){
 const id=meta.group_id,s=meta.spec;
 const byKey=key=>parts.find(it=>it.item_id===id+':'+key)?.body_variant_id;
 const front=parts.find(it=>it.blank_axis==='front'&&it.body_variant_id);
 const fields={...structuredClone(s),sectionShelves:s.sectionShelves?.slice()??Array(s.sections).fill(s.shelves)};
 fields.overallWidth??=s.width+trimAllowance(s);
 const board=parts.find(it=>it.item_id===id+':plinth');
 const capPanels=Object.fromEntries(parts.filter(it=>capKey(it.item_id.split(':').at(-1))||trimRole(it.item_id.split(':').at(-1))).map(it=>[it.item_id.split(':').at(-1),it]));
 return {id,name:names.get(id),fields,plinthMaterial:board?.body_variant_id,plinthPVC:board?.blank_edge_thickness_mm,plinthGrain:board?.blank_grain?.axis,
  capPanels,
  manualToe:!!(board&&(board.production_note||board.blank_machining?.length||board.blank_cutouts?.length||board.blank_hook||board.blank_binding||board.blank_edge_code!=='1111')),
  originalFields:structuredClone(fields),spec:s,autoFront:meta.row?.autoFront===true,materials:{
  bodyMaterialId:byKey('left')??boardOptions.bodyMaterialId,frontMaterialId:front?.body_variant_id??boardOptions.frontMaterialId,
  backMaterialId:byKey('back')??(s.backThickness?null:CARCASS_BACK_MATERIAL_ID),
  drawerMaterialId:parts.find(it=>it.item_id.endsWith('-side-left')&&it.item_id.includes(':drawer-'))?.body_variant_id}};
}

export function readWardrobeRow(adapter,wall,seed){
 const room=adapter.room,rotation=rowWalls[wall],span=wallLength(room,wall),cross=rotation%180?room.width:room.depth;
 const groups=new Map(),names=wardrobeNames(adapter.items);
 for(const item of splitPlinths(adapter.items)){
  const m=item.assistant_carcass;
  if(!m||!rowWardrobe(m.spec)||m.spec.dresser||m.row?.arranged||!['shelves','divided'].includes(m.spec.recipe)||m.position.rotation!==rotation)continue;
  if(!groups.has(m.group_id))groups.set(m.group_id,{meta:m,parts:[]});
  groups.get(m.group_id).parts.push(item);
 }
 const possible=[...groups.values()].map(group=>{
  const {meta}=group,box=surroundLayout(meta.spec),p=localPoint(meta.position,rotation);
  return {...group,rear:p.z+cross/2-box.depth/2,start:p.x+span/2-box.width/2,end:p.x+span/2+box.width/2,atWall:Math.abs(p.z-box.depth/2+cross/2)<.51};
 }).sort((a,b)=>a.start-b.start);
 const selected=seed?.id??adapter.selected?.assistant_carcass?.group_id;
 const focus=possible.find(g=>g.meta.group_id===selected);
 let members=possible.filter(g=>g.meta.row?.wall===wall&&(!focus||focus.meta.row?.wall===wall)&&
  (!focus?.meta.row?.capGroup||focus.meta.row.capGroup===g.meta.row.capGroup)&&
  (!focus?.meta.row?.plinthGroup||focus.meta.row.plinthGroup===g.meta.row.plinthGroup));
 if(members.some(g=>g.meta.row.capGroup)){
  const capGroup=(focus??members[0]).meta.row?.capGroup;
  members=members.filter(g=>g.meta.row.capGroup===capGroup);
 }
 if(!members.length){
  // Select a contiguous straight run even when it is offset from the wall.
  const old=possible.filter(g=>!g.meta.row&&(focus?Math.abs(focus.rear-g.rear)<.001:g.atWall));
  let start=old.findIndex(g=>g.meta.group_id===selected);
  if(start<0)start=0;
  let end=start;
  while(start>0&&Math.abs(old[start].start-old[start-1].end)<.51)start--;
  while(end+1<old.length&&Math.abs(old[end+1].start-old[end].end)<.51)end++;
  members=old.slice(start,end+1);
 }
 const saved=members[0]?.meta.row;
 const row={wall,plinth:saved?.plinth??'auto',plinthGroup:saved?.plinthGroup??crypto.randomUUID(),
  commonCap:!!saved?.capLimit,capGroup:saved?.capGroup??crypto.randomUUID(),
  sheets:structuredClone(saved?.sheets??{}),
  sharedTrims:Object.fromEntries(Object.keys(saved?.trimRuns??{}).map(role=>[role,true])),
  trimBreaks:Object.fromEntries(Object.keys(saved?.trimRuns??{}).map(role=>
   [role,members.filter(g=>g.meta.row?.trimRuns?.[role]?.breakAfter).map(g=>g.meta.group_id)])),
  capBreaks:members.filter(g=>g.meta.row?.capBreakAfter).map(g=>g.meta.group_id),
  breaks:members.filter(g=>g.meta.row?.breakAfter).map(g=>g.meta.group_id),
  rear:members[0]?.rear??0,left:saved?.left??Math.max(0,Math.round(members[0]?.start??0)),right:saved?.right??0,
  originalIds:members.map(g=>g.meta.group_id),stamp:assistantStamp(adapter),cabinets:members.map(g=>existingEntry(g.meta,g.parts,names))};
 if(seed){
  let entry=row.cabinets.find(c=>c.id===seed.id);
  if(!entry){
   if(seed.id){
    const group=groups.get(seed.id);
    if(!group)throw Error('Выбранный шкаф перемещён. Откройте его анкету заново.');
    entry=existingEntry(group.meta,group.parts,names);row.originalIds.push(seed.id);
   }else entry=newEntry(seed.fields.width,row.cabinets.at(-1),room);
   row.cabinets.push(entry);
  }
  if(!entry.originalFields||!sameAssistantSpec(seed.fields.front,entry.originalFields.front))entry.autoFront=false;
  entry.fields=structuredClone(seed.fields);entry.name=seed.name;entry.editOptions=seed.editOptions;
  entry.materials={...entry.materials,...seed.materials};
  anchorRowWidth(row,entry,seed.editOptions?.widthAnchor);
 }else if(!members.length)row.cabinets.push(newEntry(Math.min(automaticMaximum,span),null,room));
 return row;
}

// Moving one side of a cabinet in a continuous row translates the adjoining
// cabinets on that side. Keep the opposite side and all shared joints fixed.
export function anchorRowWidth(row,entry,anchor){
 if(!entry.originalFields||!['right','center'].includes(anchor))return;
 const delta=surroundLayout(entry.originalFields).width-envelopeWidth(entry);
 const left=row.left+delta*(anchor==='right'?1:.5);
 if(!Number.isInteger(left))throw Error('Для привязки по центру ряда измените ширину на чётное число миллиметров.');
 if(left<0)throw Error('Слева не хватает '+(-left)+' мм до стены. Уменьшите ширину или сохраните левый край.');
 row.left=left;
}

export function appendWardrobe(room,row){
 const width=Math.min(automaticMaximum,remainingWidth(room,row));
 if(width<cabinetMinimum)throw Error('Для следующего шкафа осталось меньше 200 мм.');
 const entry=newEntry(width,row.cabinets.at(-1),room);row.cabinets.push(entry);return entry;
}
export function resizeRowCabinet(entry,width){
 const f=structuredClone(entry.fields);
 f.width=width;
 if(f.overallWidth!=null)f.overallWidth=width+trimAllowance(f);
 if(entry.autoFront)f.front.swing=defaultSwing(width);
 refitFrontWidths(f);
 surroundLayout(f);
 entry.fields=f;
}

export function alignWardrobes(row,reference,axis){
 const source=row.cabinets[reference]?.fields;
 if(!source||!['height','depth'].includes(axis))throw Error('Выберите шкаф для выравнивания.');
 const target=surroundLayout(source);
 const drafts=row.cabinets.map(({fields},i)=>{
  if(i===reference)return fields;
  const f=structuredClone(fields);
  try{
   if(axis==='height'){
    f.overallHeight=target.height+(source.elevation??0);
    f.height=lowerBodyHeight(f);
   }else f.depth+=target.depth-surroundLayout(f).depth;
   const actual=surroundLayout(wardrobeSpec(f));
   if(axis==='height'?actual.height+(f.elevation??0)!==f.overallHeight:actual.depth!==target.depth)
    throw Error('Проверьте выступающие планки и антресоль.');
   return f;
  }catch(e){throw Error('Шкаф '+(i+1)+' · '+e.message);}
 });
 row.cabinets.forEach((c,i)=>{c.fields=drafts[i];});
}

export function rowPulls(row){
 return row.cabinets.flatMap((entry,index)=>{
  try{
   const spec=wardrobeSpec(structuredClone(entry.fields));
   return installedSurfacePulls(spec).map(({leaf,axis,article})=>({
    id:index+':'+leaf.key,index,leaf,article,height:axis.height
   }));
  }catch(e){throw Error('Шкаф '+(index+1)+' · '+e.message);}
 });
}
export function alignRowPulls(row,ids,height){
 const wanted=new Set(ids),rows=rowPulls(row).filter(p=>wanted.has(p.id));
 if(!rows.length||rows.length!==wanted.size)throw Error('Выберите ручки на фасадах ряда.');
 const pending=[];
 for(const index of new Set(rows.map(p=>p.index))){
  const entry=row.cabinets[index];
  try{
   const targets=rows.filter(p=>p.index===index).map(p=>p.leaf);
   const spec=wardrobeSpec(structuredClone(entry.fields));
   const aligned=alignPullSet(spec,targets,'horizontal',height);
   const f=structuredClone(entry.fields);
   for(const l of targets){
    if(l.slot==null)(f.front.handles??={})[l.key]=aligned.front.handles[l.key];
    else f.drawerBanks[l.slot].faces[l.index].handle=aligned.drawerBanks[l.slot].faces[l.index].handle;
   }
   if(aligned.handleGroups)f.handleGroups=aligned.handleGroups;
   requireFit(buildCarcass(wardrobeSpec(f),{idPrefix:'row-pulls-'+index}));
   pending.push({entry,f});
  }catch(e){throw Error('Шкаф '+(index+1)+' · '+e.message);}
 }
 for(const {entry,f} of pending){entry.fields=f;entry.autoFront=false;}
}
export function equalWardrobes(room,row){
 const usable=wallLength(room,row.wall)-row.left-row.right;
 const units=row.cabinets.map(c=>({...c,fields:structuredClone(c.fields)}));
 const extra=units.reduce((sum,c)=>sum+envelopeWidth(c)-c.fields.width,0);
 const count=Math.max(1,units.length,Math.ceil((usable-extra)/automaticMaximum));
 while(units.length<count)units.push(newEntry(automaticMaximum,units.at(-1),room));
 const setWidth=resizeRowCabinet;
 const total=w=>units.reduce((sum,c)=>sum+envelopeWidth({...c,fields:{...c.fields,width:w}}),0);
 let low=cabinetMinimum,high=automaticMaximum;
 if(total(low)>usable)throw Error('Шкафы и фальшпланки не помещаются в выбранном проёме.');
 while(low<high){
  const mid=Math.ceil((low+high)/2);
  if(total(mid)<=usable)low=mid;else high=mid-1;
 }
 units.forEach(c=>setWidth(c,low));
 let rest=usable-total(low);
 for(const c of units){
  if(!rest||low===automaticMaximum)break;
  const prev=envelopeWidth(c);setWidth(c,low+1);
  const used=envelopeWidth(c)-prev;
  if(used>rest)setWidth(c,low);else rest-=used;
 }
 if(Math.abs(rest)>.01)throw Error('Проверьте длины выступающих планок перед равным делением.');
 for(const [i,c] of units.entries()){
  try{wardrobeSpec(c.fields);}catch(error){throw Error('Шкаф '+(i+1)+' · '+error.message);}
 }
 row.cabinets=units;
}

function cabinetEnvelope(meta){
 const box=surroundLayout(meta.spec);
 return {...meta.position,module_type:'blank',item_id:meta.group_id,name:meta.name??'Шкаф',width:box.width,depth:box.depth,
  height:box.height-box.minY,elevation_mm:meta.position.elevation_mm+box.minY};
}
function occupiedEnvelopes(parts){
 const groups=new Map(),occupied=[];
 for(const it of parts){
  const meta=it.assistant_carcass;
  if(!meta){occupied.push(it);continue;}
  if(!groups.has(meta.group_id))groups.set(meta.group_id,cabinetEnvelope(meta));
 }
 return [...occupied,...groups.values()];
}
export function previewRowPlinth(row,adapter){
 let x=0,limit=2780;
 const parts=row.cabinets.map((c,index)=>{
  if(c.manualToe)throw Error('Шкаф '+(index+1)+' · у планки есть ручные изменения. Проверьте её до объединения.');
  const s=c.spec&&sameAssistantSpec(c.fields,c.originalFields)?c.spec:wardrobeSpec(c.fields);
  const p=plinthPanel(s);
  if(!p||!rowWardrobe(s))throw Error('Шкаф '+(index+1)+' · выберите накладные опоры под цоколь.');
  const box=surroundLayout(s);
  const choice=plinthMaterial(s,{...c.materials,...c.editOptions});
  const material=s.partFits?.plinth?.material??(s.feet.plinthMaterial?choice:c.editOptions?.bodyMaterialId??c.plinthMaterial??choice);
  const grain=s.partFits?.plinth?.grain??c.plinthGrain;
  const stock=rowStock(adapter?.material?.(material),grain,p.height,s.thickness,row.sheets?.toe);
  limit=Math.min(limit,stock.limit);
  const part=toeSegment(c.id,s,x-box.minX+p.x-p.width/2,p.z-box.minZ,rowWalls[row.wall],s.elevation,material,c.plinthPVC??s.edgeThickness,grain);
  part.stock=stock;
  x+=box.width;
  return part;
 });
 if(parts.length<2)throw Error('Для общего цоколя добавьте второй шкаф.');
 return linkSegments(parts,limit,true,new Set(row.breaks??[]));
}
export const previewRowCap=(row,adapter)=>previewRowCaps(row,adapter,c=>
 c.spec&&sameAssistantSpec(c.fields,c.originalFields)?c.spec:wardrobeSpec(c.fields));
export const previewRowTrim=(row,adapter,role)=>previewRowStrips(row,adapter,c=>
 c.spec&&sameAssistantSpec(c.fields,c.originalFields)?c.spec:wardrobeSpec(c.fields),role);
export function prepareWardrobeRow(adapter,row,selectedId){
 if(row.stamp!==assistantStamp(adapter))throw Error('Проект изменился. Откройте ряд заново.');
 if(!Object.hasOwn(rowWalls,row.wall)||![row.left,row.right].every(n=>Number.isInteger(n)&&n>=0))throw Error('Введите отступы от стен в целых миллиметрах.');
 if(remainingWidth(adapter.room,row)<0)throw Error('Ряд выходит за правый край проёма. Уменьшите ширину или отступы.');
 const rotation=rowWalls[row.wall],span=wallLength(adapter.room,row.wall),cross=rotation%180?adapter.room.width:adapter.room.depth;
 const shared=row.plinth==='shared'&&row.cabinets.length>1;
 const toe=shared?previewRowPlinth(row,adapter):null;
 const cap=row.commonCap&&row.cabinets.length>1?previewRowCap(row,adapter):null;
 const trims=row.cabinets.length>1?Object.keys(rowTrimLabels).filter(role=>row.sharedTrims?.[role]).map(role=>previewRowTrim(row,adapter,role)):[];
 const sheets=Object.fromEntries(Object.entries(row.sheets??{}).filter(([role])=>
  role==='toe'?shared:role==='cap'?!!cap:trims.some(p=>p.role===role)));
 const plinthSettings=shared?{plinth:'shared',plinthGroup:row.plinthGroup,plinthLimit:toe.limit}:
   row.plinth==='separate'?{plinth:'separate'}:{};
 const oldIds=new Set(row.originalIds),oldGroups=new Map();
 let next=[];
 for(const part of splitPlinths(adapter.items)){
  const id=part.assistant_carcass?.group_id;
  if(!oldIds.has(id)){next.push(part);continue;}
  if(!oldGroups.has(id))oldGroups.set(id,[]);
  oldGroups.get(id).push(part);
 }
 const occupied=occupiedEnvelopes(next),summary=[];
 let x=-span/2+row.left,selected=[];
 for(const [i,entry] of row.cabinets.entries()){
  try{
   const old=oldGroups.get(entry.id),unchanged=old&&sameAssistantSpec(entry.fields,entry.originalFields);
   const spec=unchanged?entry.spec:wardrobeSpec(entry.fields);
   const box=surroundLayout(spec),position={...worldPoint({x:x+box.width/2,z:-cross/2+box.depth/2+(row.rear??0)},rotation),rotation,elevation_mm:spec.elevation};
   const envelope=cabinetEnvelope({spec,position,group_id:entry.id,name:entry.name});
   const collision=placementError(envelope,occupied,adapter.room);if(collision)throw Error(collision);
   occupied.push(envelope);x+=box.width;
   const items=old?[...splitPlinths(next),...old]:next;
   const draft=Object.create(adapter,{items:{value:items},selected:{value:old?.[0]??null},state:{value:{...adapter.state,items}}});
   const plan=prepareAssistantPlan(draft,{action:old?'update':'create',spec},{
    ...(old?{}:entry.materials),...entry.editOptions,id:entry.id,cabinetName:entry.editOptions?.cabinetName??entry.name,
    rowPosition:position,row:{wall:row.wall,left:row.left,right:row.right,...plinthSettings,
     ...(Object.keys(sheets).length?{sheets}:{}),
     ...(cap?{capGroup:row.capGroup,capLimit:cap.limit,...(i<row.cabinets.length-1&&row.capBreaks?.includes(entry.id)?{capBreakAfter:true}:{})}:{}),
     ...(trims.length?{capGroup:row.capGroup,trimRuns:Object.fromEntries(trims.map(({role,limit})=>
      [role,{limit,...(i<row.cabinets.length-1&&row.trimBreaks?.[role]?.includes(entry.id)?{breakAfter:true}:{})}]))}:{}),
     ...(shared&&i<row.cabinets.length-1&&row.breaks?.includes(entry.id)?{breakAfter:true}:{}),...(entry.autoFront?{autoFront:true}:{})}});
   next=plan.next;
   if(entry.id===selectedId||i===0)selected=plan.items;
   summary.push(plan.items[0].assistant_carcass.name+' · '+box.width+' мм');
  }catch(error){throw Error((entry.name??'Шкаф '+(i+1))+' · '+error.message);}
 }
 next=resolveBlankBindings(joinPlinths(next));
 // Use the physical material after all individual overrides have been
 // restored. A changed sheet must not silently invalidate a chosen seam.
 const finalIndex=new Map(next.map(p=>[p.item_id,p]));
 for(const [role,plan] of [['cap',cap],['toe',toe],...trims.map(p=>[p.role,p])]){
  if(!plan)continue;
  for(const piece of plan.pieces)for(const {key} of plan.segments[0].faces??[{key:'plinth'}]){
   const b=finalIndex.get(piece.ids[0]+':'+key);
   if(!b)throw Error('Не найдена итоговая деталь ряда. Проверьте стыки.');
   const actual=rowStock(adapter.material?.(b.body_variant_id),b.blank_grain?.axis,b.blank_width_mm,b.blank_thickness_mm,sheets[role]);
   if(b.blank_length_mm>actual.limit||plan.limit>actual.limit)
    throw Error(b.name+' · размер листа или направление текстуры изменились. Проверьте стыки с учётом длины до '+actual.limit+' мм.');
  }
 }
 for(const plan of trims){
  confirmCapPlan(next,plan);
  summary.push(rowTrimLabels[plan.role]+' · '+plan.pieces.map(p=>p.hi-p.lo).join(' + ')+' мм');
 }
 if(cap){
  confirmCapPlan(next,cap);
  summary.push('Общая закладная · '+cap.pieces.map(p=>p.hi-p.lo).join(' + ')+' мм · деталей '+cap.pieces.length*cap.segments[0].faces.length);
 }
 if(toe){
  const index=new Map(next.map(i=>[i.item_id,i]));
  for(const p of toe.pieces){
   const b=index.get(p.ids[0]+':plinth');
   if(!b||Math.abs(b.width-p.hi+p.lo)>.001||!sameAssistantSpec(b.blank_plinth_run??[b.assistant_carcass.group_id],p.ids))
    throw Error('Проверьте материал, кромку и отступы соседних цоколей. Ряд не изменён.');
  }
  for(const [id,n] of toe.cuts)if(!sameAssistantSpec(index.get(id)?.blank_plinth_notch,n))
    throw Error('Не удалось подтвердить вырез во внутренней стойке.');
  summary.push('Общий цоколь · '+toe.pieces.map(p=>p.hi-p.lo).join(' + ')+' мм · вырезов '+toe.cuts.size);
 }
 if(!selected.length)throw Error('Добавьте хотя бы один шкаф.');
 return {stamp:row.stamp,next,items:selected,summary,spec:selected[0].assistant_carcass.spec};
}
