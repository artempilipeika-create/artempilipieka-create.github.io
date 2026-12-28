import {localPoint,worldPoint} from './blank-bindings.mjs';
import {cabinetEnvelope,cabinetPlacementItems,surroundLayout,independentLift,upperPush} from './wardrobe-surround.mjs';
import {placementError,rotateXZ} from './furniture-core.mjs';
import {assistantStamp,prepareAssistantPlan,sameAssistantSpec} from './assistant-model.mjs?v=20261211-corner-plinth';
import {sceneCapacity} from './kitchen-workshop.mjs';
import {plinthPanel,plinthFoot,plinthBoards} from './plinth-options.mjs';
import {rowWardrobe,toeSegment,linkSegments} from './wardrobe-plinth-link.mjs';
import {rowStock} from './wardrobe-row-stock.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {footPlan} from './wardrobe-feet.mjs';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {upperLayout,upperShelfLevels} from './wardrobe-surround.mjs';
import {assembledRods} from './wardrobe-rods.mjs';
import {sectionWidths} from './wardrobe-layout.mjs';
import {shelfRows} from './shelf-choices.mjs';
import {refitFrontWidths,rowLeafKeys} from './wardrobe-row-fronts.mjs';
import {defaultDividerJoints,jointOptions,nativeCarcassJoints} from './carcass-joints.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {activeLeafKeys,hingeProduct} from './wardrobe-hinge-layout.mjs';
import {snapItem} from './placement.mjs';

export const idOf=it=>it.assistant_carcass?.group_id;
const near=(a,b)=>Math.abs(a-b)<.001;
const wall=r=>['A','B','C','D'][r/90];
const fail=t=>{throw Error(t)};
const eligible=m=>rowWardrobe(m?.spec);
export const furnitureCount=items=>new Set(items.filter(i=>eligible(i.assistant_carcass)&&!i.draft_execution).map(idOf)).size;
export function furniture(items){
 const groups=new Map();
 for(const it of items){
  const m=it.assistant_carcass;
  if(!eligible(m)||it.draft_execution)continue;
  const id=m.group_id;
  if(!groups.has(id)){
   const spec=m.spec,box=surroundLayout(spec),pos=m.position,r=pos.rotation,p=localPoint(pos,r);
   const name=spec.dresser?'Комод':m.name?.startsWith('Антресоль ')&&spec.elevation>0?'Антресоль':'Шкаф';
   const n=groups.size+1;
   // Work in the cabinet's own plane. The envelope may include a sloped cover,
   // dresser top overhang or a deeper mezzanine, none of which is a door.
   groups.set(id,{id,meta:m,spec,box,r,pos,n,name,label:name+' '+n,parts:[],x:p.x,z:p.z,
    left:p.x-box.width/2,right:p.x+box.width/2,back:p.z-box.depth/2,
    face:p.z-box.centerZ+spec.depth/2+box.frontProjection,base:p.z-box.centerZ+spec.depth/2});
  }
  groups.get(id).parts.push(it);
 }
 return [...groups.values()];
}
// A placement group is independent of panel identities, runs and joinery.
// Removing a member never changes the remaining cabinets' construction.
export function placementIds(items,id){
 const token=items.find(i=>idOf(i)===id)?.assistant_carcass?.placementGroup;
 if(!token)return [id];
 const ids=furniture(items).filter(u=>u.meta.placementGroup===token).map(u=>u.id);
 return ids.includes(id)?ids:[id];
}
export function linkPlacement(items,ids,unlink=false){
 const picked=new Set(ids),units=furniture(items);
 if(!picked.size||(!unlink&&picked.size<2)||units.filter(u=>picked.has(u.id)).length!==picked.size)
  fail('Для группы выберите не менее двух изделий.');
 const groups=new Set(units.filter(u=>picked.has(u.id)).map(u=>u.meta.placementGroup).filter(Boolean));
 if(!unlink){
  members(items,ids);
  if(units.some(u=>groups.has(u.meta.placementGroup)&&!picked.has(u.id)))
   fail('Выберите прежнюю группу целиком или сначала разгруппируйте её.');
 }
 const token=unlink?null:crypto.randomUUID();
 return items.map(it=>{
  const m=it.assistant_carcass;
  if(!m||!(unlink?groups.has(m.placementGroup):picked.has(m.group_id)))return it;
  const meta={...m};
  if(token)meta.placementGroup=token;
  else delete meta.placementGroup;
  return {...it,assistant_carcass:meta};
 });
}
export function lineAt(units,id){
 const start=units.find(i=>i.id===id);if(!start)return [];
 const line=[start],eligible=units.filter(i=>i.r===start.r&&near(i.pos.elevation_mm,start.pos.elevation_mm));
 for(const side of [-1,1]){
  for(;;){
   const prev=side<0?line[0]:line.at(-1);
   const found=eligible.find(i=>!line.includes(i)&&near(side<0?i.right:i.left,side<0?prev.left:prev.right)&&
    Math.min(prev.base,i.base)>Math.max(prev.back,i.back));
   if(!found)break;
   if(side<0)line.unshift(found);else line.push(found);
  }
 }
 return line.map(i=>i.id);
}
function members(items,ids){
 const selected=new Set(ids),units=furniture(items),list=units.filter(u=>selected.has(u.id));
 if(!list.length||list.length!==selected.size)fail('Выберите изделия в помещении.');
 if(list.some(o=>o.meta.row?.capGroup))fail('Для изменения ряда с общей закладной или фальшпланкой используйте «Шкафы вдоль стены».');
 const links=new Set(list.map(o=>o.meta.row?.plinthGroup).filter(Boolean));
 if(units.some(o=>links.has(o.meta.row?.plinthGroup)&&!selected.has(o.id)))
  fail('Выделите весь общий цоколь или сначала разъедините его.');
 return list;
}
function detached(items,ids){
 // Undo only the automatic board runs that actually touch this edit.
 const touched=new Set(ids);
 for(const b of items)if(b.blank_plinth_run?.some(id=>touched.has(id))){
  if(b.blank_plinth_run.some(id=>!items.some(i=>idOf(i)===id&&eligible(i.assistant_carcass))))
   fail('Планка связана с другим типом мебели. Проверьте её перед расстановкой.');
  b.blank_plinth_run.forEach(id=>touched.add(id));
 }
 return splitPlinths(items,it=>touched.has(idOf(it))).map(i=>{
  if(!touched.has(idOf(i)))return i;
  const m=i.assistant_carcass;
  return {...i,assistant_carcass:{...m,row:{arranged:true,wall:wall(m.position.rotation),left:0,right:0,plinth:'separate'}}};
 });
}
export function checkFurniture(adapter,items,ids){
 if(!sceneCapacity(items))fail('Превышено допустимое число деталей проекта.');
 const all=furniture(items),set=new Set(ids),moved=all.filter(o=>set.has(o.id));
 const obstacles=cabinetPlacementItems(items.filter(i=>!set.has(idOf(i))));
 for(const u of moved){
  const envelope=cabinetEnvelope(u.meta,undefined,u.box);
  const issue=placementError(envelope,obstacles,adapter.room);
  if(issue)fail(u.label+' · '+issue);
  obstacles.push(envelope);
  for(const p of u.parts){
   const e=adapter.validate(p,items,{checkMaterial:!!p.blank_plinth_run});
   if(e)fail(p.name+' · '+e);
  }
  if(u.spec.feet?.article==='118779'){
   const feet=unit=>footPlan(unit.spec).map(k=>worldPoint({x:unit.x-unit.box.centerX+k.x,z:unit.z-unit.box.centerZ+k.z},unit.r));
   const a=feet(u);
   for(const v of all)if(v!==u&&v.spec.feet?.article==='118779'&&near(u.pos.elevation_mm,v.pos.elevation_mm)){
    if(feet(v).some(b=>a.some(f=>Math.hypot(b.x-f.x,b.z-f.z)<19.999)))fail('Пятки М6 Ø20 мм пересекаются. Разведите оси опор на стыке.');
   }
  }
 }
 return items;
}
export function shiftFurniture(adapter,items,ids,dx,dz,turn=0){
 if(![dx,dz].every(n=>Number.isFinite(n)&&Number.isInteger(4*n))||![0,90,180,270].includes(turn))fail('Задайте смещение с шагом 0,25 мм.');
 const list=members(items,ids),set=new Set(ids);
 const partIds=new Set(list.flatMap(i=>i.parts.map(k=>k.item_id)));
 const attached=items.find(i=>!set.has(idOf(i))&&i.blank_binding&&[i.blank_binding.left_id,i.blank_binding.right_id].some(k=>partIds.has(k)));
 if(attached)fail('Сначала снимите привязку детали «'+attached.name+'».');
 const center=list[0].pos,trans=p=>{
  const q=rotateXZ(p.x-center.x,p.z-center.z,turn);
  return {...p,x:center.x+dx+q.x,z:center.z+dz+q.z,rotation:(p.rotation+turn)%360};
 };
 const linked=list.filter(o=>o.meta.row?.plinthGroup);
 const base=detached(items,list.filter(o=>!linked.includes(o)).map(o=>o.id));
 const next=base.map(i=>{
  if(!set.has(idOf(i)))return i;
  const m=i.assistant_carcass,position=trans(m.position);
  return {...trans(i),assistant_carcass:{...m,position,row:{...m.row,arranged:true,wall:wall(position.rotation)}}};
 });
 return checkFurniture(adapter,next,ids);
}
export function snapFurniture(adapter,items,id,target,side=1,axis='faces',gap=0){
 const all=furniture(items),a=all.find(o=>o.id===id),b=all.find(o=>o.id===target);
 if(!a||!b||a===b||![-1,1].includes(side)||!['faces','backs','bodies'].includes(axis))fail('Выберите соседнее изделие и сторону.');
 if(!Number.isInteger(4*gap)||gap<0||gap>12000)fail('Укажите зазор между изделиями с шагом 0,25 мм.');
 const key={backs:'back',faces:'face',bodies:'base'}[axis];
 const p={x:b.x+side*((b.box.width+a.box.width)/2+gap),z:b[key]-(a[key]-a.z)};
 const dest=worldPoint(p,b.r),dx=dest.x-a.pos.x,dz=dest.z-a.pos.z;
 const turn=(b.r-a.r+360)%360,clearance=(b.r%180?adapter.room.width:adapter.room.depth)/2+p.z-a.box.depth/2;
 if(clearance<-.001)fail('За стеной окажется '+(-clearance)+' мм. Оставьте более глубокое изделие на месте и придвиньте к нему соседнее.');
 const same=!dx&&!dz&&!turn;
 const next=same?items:shiftFurniture(adapter,items,[id],dx,dz,turn);
 return {next,same,dx,dz,turn,side,axis,gap,id,target,clearance,step:Math.abs(p.z+a.face-a.z-b.face),distance:Math.hypot(dx,dz)};
}
export function nearestSnap(adapter,items,id,target,axis='faces',gap=0){
 const choices=[];
 for(const o of furniture(items))if(o.id!==id&&(!target||target===o.id))for(const side of [1,-1]){
  try{choices.push(snapFurniture(adapter,items,id,o.id,side,axis,gap));}
  catch(e){choices.push({id,target:o.id,side,axis,gap,error:e.message,distance:Infinity});}
 }
 return choices.sort((a,b)=>a.distance-b.distance)[0];
}
export function distances(room,u){
 const span=(u.r%180?room.depth:room.width)/2,cross=(u.r%180?room.width:room.depth)/2;
 return {left:u.left+span,right:span-u.right,back:u.back+cross,front:cross-u.z-u.box.depth/2,
  floor:u.pos.elevation_mm+u.box.minY,ceiling:room.height-u.pos.elevation_mm-u.box.height};
}

export function magneticShift(adapter,items,ids,id,delta,threshold,previous){
 const u=furniture(items).find(o=>o.id===id),envelope=cabinetEnvelope(u.meta,undefined,u.box);
 const obstacles=cabinetPlacementItems(items.filter(p=>!ids.includes(idOf(p))));
 const raw={...envelope,x:envelope.x+delta.x,z:envelope.z+delta.z};
 const result=snapItem(raw,obstacles,adapter.room,{threshold,autoRotate:false,allowElevation:false,fitTallFront:false},previous);
 if(result.error||result.item.rotation!==u.r||!result.guides.length)return {delta};
 return {delta:{x:result.item.x-u.pos.x,z:result.item.z-u.pos.z},anchors:result.anchors,note:result.guides.map(g=>g.text).join(' · ')};
}

function substitute(adapter,items,units,build){
 const replacements=new Map(units.map((u,i)=>[u.id,build(u,i)]));
 const next=items.flatMap(p=>{
  const id=idOf(p);
  if(!replacements.has(id))return [p];
  const group=replacements.get(id);replacements.set(id,[]);return group;
 });
 return checkFurniture(adapter,next,units.map(u=>u.id));
}

function fitUnit(adapter,u,spec,position){
 if(sameAssistantSpec(spec,u.spec)&&sameAssistantSpec(position,u.pos))return u.parts;
 const items=u.parts,draft=Object.create(adapter,{items:{value:items},selected:{value:items[0]},state:{value:{...adapter.state,items}}});
 const row={...u.meta.row,wall:wall(position.rotation),arranged:true,left:0,right:0,plinth:'separate'};
 const prepared=prepareAssistantPlan(draft,{action:'update',spec},{id:u.id,rowPosition:position,row});
 if(prepared.items.length!==items.length||items.some(p=>!prepared.items.some(q=>q.item_id===p.item_id)))
  fail(u.label+' · меняется состав деталей. Откройте настройки этого изделия.');
 return prepared.items;
}

function editableUnits(items,ids){
 const list=members(items,ids),partIds=new Set(list.flatMap(o=>o.parts.map(p=>p.item_id)));
 if(list.some(o=>o.meta.row?.plinthGroup)||items.some(p=>p.blank_plinth_run?.some(id=>ids.includes(id))))
  fail('Разъедините общий цоколь перед изменением положения отдельных изделий.');
 if(items.some(p=>!ids.includes(idOf(p))&&p.blank_binding&&[p.blank_binding.left_id,p.blank_binding.right_id].some(id=>partIds.has(id))))
  fail('К шкафу привязана отдельная деталь. Сначала снимите её привязку.');
 return list;
}

export function positionFurniture(adapter,items,id,side,value){
 const list=editableUnits(items,[id]),u=list[0],d=distances(adapter.room,u);
 if(!Object.hasOwn(d,side)||!Number.isInteger(value*4)||value<0)fail('Введите расстояние от стены или пола в миллиметрах.');
 if(side==='floor')return substitute(adapter,items,list,o=>liftUnit(adapter,o,value-d.floor));
 if(side==='ceiling')return substitute(adapter,items,list,o=>liftUnit(adapter,o,d.ceiling-value));
 const delta=value-d[side],p=worldPoint({x:side==='left'?delta:side==='right'?-delta:0,z:side==='back'?delta:side==='front'?-delta:0},u.r);
 return shiftFurniture(adapter,items,[id],p.x,p.z);
}

function liftUnit(adapter,o,dy){
 if(!dy)return o.parts;
 if(o.spec.feet||o.spec.overallHeight!=null||o.spec.surround)fail(o.label+' · отметка связана с опорами или общим габаритом. Измените её в настройках корпуса.');
 const elevation=o.pos.elevation_mm+dy;
 if(!Number.isInteger(elevation)||elevation<0)fail('Отметка низа должна быть целой и не ниже пола.');
 return fitUnit(adapter,o,{...structuredClone(o.spec),elevation},{...o.pos,elevation_mm:elevation});
}

export function alignFurniture(adapter,items,ids,anchor,axis){
 const list=editableUnits(items,ids),target=list.find(o=>o.id===anchor);
 if(list.length<2||!target||!['base','face','back','z','top','bottom'].includes(axis))fail('Выберите несколько изделий и базу выравнивания.');
 const vertical=['top','bottom'].includes(axis);
 if(!vertical&&list.some(o=>o.r!==target.r))fail('Для выравнивания по глубине поверните изделия в одну сторону.');
 const datum=o=>vertical?o.pos.elevation_mm+(axis==='top'?o.box.height:o.box.minY):o[axis];
 return substitute(adapter,items,list,o=>{
  const shift=datum(target)-datum(o);
  if(vertical)return liftUnit(adapter,o,shift);
  const pos=worldPoint({x:o.x,z:o.z+shift},o.r);
  return fitUnit(adapter,o,structuredClone(o.spec),{...o.pos,...pos});
 });
}
function rebuild(adapter,unit,spec){
 if(sameAssistantSpec(spec,unit.spec))return unit.parts;
 const items=unit.parts;
 const draft=Object.create(adapter,{items:{value:items},selected:{value:items[0]},state:{value:{...adapter.state,items}}});
 const plan=prepareAssistantPlan(draft,{action:'update',spec},{id:unit.id,rowPosition:unit.pos,row:unit.meta.row});
 return plan.next;
}

function rowMembers(items,ids){
 const list=editableUnits(items,ids).sort((a,b)=>a.x-b.x);
 if(list.some((o,i)=>o.r!==list[0].r||!near(o.pos.elevation_mm,list[0].pos.elevation_mm)||
     (i&&(!near(o.left,list[i-1].right)||Math.min(o.base,list[i-1].base)<=Math.max(o.back,list[i-1].back)))))
  fail('Выберите соседние шкафы одного ряда. Используйте «Поставить вплотную».');
 return list;
}

export function distributeWidths(widths,total,locked=[]){
 if(!Number.isInteger(total)||total<=0)fail('Задайте общую ширину в целых миллиметрах.');
 const count=widths.filter((_,i)=>!locked[i]).length;
 if(!count)fail('Разблокируйте хотя бы одно изделие.');
 const delta=total-widths.reduce((sum,w)=>sum+w,0),change=Math.trunc(delta/count);
 let rest=Math.abs(delta-count*change);
 return widths.map((w,i)=>{
  if(locked[i])return w;
  const extra=rest>0?Math.sign(delta):0;
  if(rest>0)rest--;
  return w+change+extra;
 });
}

export function shortenDepth(adapter,items,byId){
 const list=editableUnits(items,[...byId.keys()]);
 return substitute(adapter,items,list,o=>{
  const spec=structuredClone(o.spec),delta=byId.get(o.id);
  if(!Number.isInteger(delta)||delta<=0||spec.depth-delta<200)fail(o.label+' · после уменьшения глубина должна быть не меньше 200 мм.');
  if(spec.dresser||spec.surround||spec.overallDepth!=null||spec.drawerBanks?.length||
     spec.machining&&Object.keys(spec.machining).length||spec.cutouts&&Object.keys(spec.cutouts).length||
     o.parts.some(p=>p.blank_machining?.length||p.blank_cutouts?.length||p.blank_hook||p.drawer_kit))
   fail(o.label+' · сверьте вырезы, фурнитуру и глубину в анкете изделия.');
  spec.depth-=delta;
  const box=surroundLayout(spec);
  // Keep the front edge of the body and do not move front hardware.
  const pos=worldPoint({x:o.x,z:o.base-spec.depth/2+box.centerZ},o.r);
  return fitUnit(adapter,o,spec,{...o.pos,...pos});
 });
}

export function resizeFurniture(adapter,items,ids,widths){
 const list=rowMembers(items,ids);
 if(widths.length!==list.length||widths.some(w=>!Number.isInteger(w)||w<200||w>2400))
  fail('Укажите ширину каждого шкафа от 200 до 2400 мм.');
 let start=list[0].left;
 return substitute(adapter,items,list,(o,i)=>{
  const spec=structuredClone(o.spec);
  if(spec.dresser||spec.surround||spec.overallWidth!=null||!near(o.box.width,spec.width)||
     spec.machining||spec.cutouts||o.parts.some(p=>p.blank_machining?.length||p.blank_cutouts?.length||p.blank_hook))
   fail(o.label+' · измените ширину в настройках изделия, чтобы учесть выступы или обработку.');
  spec.width=widths[i];refitFrontWidths(spec);
  const box=surroundLayout(spec);
  if(!near(box.width,spec.width))fail(o.label+' · проверьте выступающие детали.');
  const position={...o.pos,...worldPoint({x:start+box.width/2,z:o.back+box.depth/2},o.r)};
  start+=box.width;
  return fitUnit(adapter,o,spec,position);
 });
}

function freshParts(adapter,unit,spec,position,materials){
 // Restrict regeneration and automatic plinth joining to this new cabinet.
 const items=[],draft=Object.create(adapter,{items:{value:items},selected:{value:null},state:{value:{...adapter.state,items}}});
 return prepareAssistantPlan(draft,{action:'create',spec},{id:unit.id,cabinetName:unit.meta.name,...materials,
  rowPosition:position,row:{arranged:true,wall:wall(position.rotation),left:0,right:0,plinth:'separate'}}).items;
}

// An upper cabinet is a normal, independently editable wardrobe. No lower
// panel or metadata is regenerated, even when the bases share a plinth.
export function roofRun(items,ids){
 const wanted=new Set(ids);
 const units=furniture(items).filter(u=>wanted.has(u.id)).sort((a,b)=>a.left-b.left);
 if(!units.length||units.length!==wanted.size)fail('Выберите шкафы под антресолью.');
 const first=units[0],last=units.at(-1),elevation=first.pos.elevation_mm+first.box.bodyTop;
 for(const [i,u] of units.entries()){
  if(u.spec.dresser||u.spec.surround?.upper||u.spec.surround?.cap||!near(u.box.bodyTop,u.box.height))
   fail(u.label+' · над шкафом нужна свободная крыша без выступающих планок.');
  if(!['inset','overlay'].includes(u.spec.topFit??'inset'))fail(u.label+' · нужна сплошная крыша.');
  if(u.r!==first.r||i&&!near(u.left,units[i-1].right))fail('Выберите соседние шкафы без зазоров вдоль одной стены.');
  if(!near(elevation,u.pos.elevation_mm+u.box.bodyTop))fail('Выровняйте верх шкафов перед установкой антресоли.');
 }
 if(!Number.isInteger(elevation))fail('Для монтажа задайте отметку верха шкафов в целых мм.');
 const width=mmSpan(last.right-first.left);
 return {units,elevation,width,depth:first.spec.depth,left:first.left,back:first.back,r:first.r};
}
const mmSpan=n=>Math.round(n*1000)/1000;
export function commonUpperPlan(adapter,items,ids,settings={}){
 const {units,elevation,width:span,depth:baseDepth,left,back,r}=roofRun(items,ids);
 const available=adapter.room.height-elevation;
 const {id=crypto.randomUUID(),width=span,depth=baseDepth,height=Math.min(500,Math.floor(available)),dx=0,dz=0,
  front='none',sections=Math.min(4,units.length),shelves=0}=settings;
 if(items.some(p=>idOf(p)===id))fail('Антресоль уже добавлена.');
 if(!Number.isInteger(height)||height<200||height>Math.min(3000,available))
  fail('До потолка '+available+' мм. Для отдельной антресоли оставьте от 200 мм.');
 if(!Number.isInteger(width)||width<200||width>2400)fail('Ширина отдельного корпуса от 200 до 2400 мм. Для более длинного ряда выберите часть шкафов.');
 if(!Number.isInteger(depth)||depth<200||depth>1200)fail('Глубина ЛДСП от 200 до 1200 мм.');
 if(![dx,dz].every(n=>Number.isFinite(n)&&Number.isInteger(4*n)))fail('Укажите смещение с шагом 0,25 мм.');
 if(!Number.isInteger(sections)||sections<1||sections>4||!Number.isInteger(shelves)||shelves<0||shelves>10)fail('Проверьте количество секций и полок.');
 const source=units[0],lower=source.spec,t=lower.thickness;
 const fields={...newWardrobe(),width,height,elevation,depth,thickness:t,sections,sectionShelves:Array(sections).fill(shelves),clearLayout:true};
 for(const k of ['edgePolicy','edgeThickness','drawerFixing','topFit','back','backThickness','backMount','assembly','joints'])
   if(lower[k]!=null)fields[k]=structuredClone(lower[k]);
 if(!lower.joints)delete fields.joints;
 if(front==='lift'){
  fields.liftFront=independentLift(height,{...settings,leaves:settings.leaves??(width>1203?2:1)});
 }else if(front!=='none'){
  if(!['left','right','pair','triple','four'].includes(front))fail('Выберите открывание фасадов антресоли.');
  fields.front={swing:front,offset:lower.front?.offset??90};
 }
 if(settings.atSeams&&sections>1){
  if(sections!==units.length)fail('Для привязки стоек к стыкам число секций должно совпадать с числом шкафов.');
  fields.dividerPositions=units.slice(0,-1).map(u=>Math.round(u.right-left-dx-1.5*t));
 }
 const spec=wardrobeSpec(fields),box=surroundLayout(spec);
 const x=left+dx,z=back+dz;
 for(const u of units)if(Math.min(u.right,x+box.width)<=Math.max(u.left,x)||Math.min(u.base,z+box.depth)<=Math.max(u.back,z))
   fail('Антресоль не перекрывает '+u.label.toLowerCase()+'. Сдвиньте корпус или измените выбранный ряд.');
 const position={...worldPoint({x:x+box.width/2,z:z+box.depth/2},r),rotation:r,elevation_mm:elevation};
 const body=source.parts.find(p=>p.item_id===source.id+':left'&&p.blank_thickness_mm===t)?.body_variant_id;
 const backMaterialId=source.parts.find(p=>p.item_id===source.id+':back')?.body_variant_id;
 const frontMaterialId=source.parts.find(p=>p.blank_axis==='front'&&p.blank_thickness_mm===18&&!p.blank_front_frame)?.body_variant_id;
 const name='Антресоль '+(furniture(items).filter(u=>u.meta.name?.startsWith('Антресоль ')).length+1);
 const parts=freshParts(adapter,{id,meta:{name}},spec,position,{bodyMaterialId:body,backMaterialId,frontMaterialId:frontMaterialId??(t===18?body:null)});
 const next=[...items,...parts];
 checkFurniture(adapter,next,[id]);
 const stock=joinedStock(adapter,parts,[],['top','bottom','back','door-left','door-right']);
 return {id,spec,position,next,box,span,dx,dz,elevation,available,widths:sectionWidths(spec),stock};
}

// Explicit split only. Retain the identity and inputs of the lower case.
// The upper becomes a normal editable cabinet with its own floor and roof.
export function separateUpperPlan(adapter,items,sourceId,id=crypto.randomUUID()){
 const [o]=editableUnits(items,[sourceId]),s=o.spec,u=s.surround?.upper;
 if(!u||items.some(p=>idOf(p)===id))fail('Выберите один шкаф со встроенной антресолью.');
 if(o.meta.placementGroup||o.spec.dresser||s.thickness!==18||s.gluedPanels?.length||s.partFits||s.backMount?.edges||
    s.builtIn||s.surround.left||s.surround.right||s.surround.lower||s.surround.cap||s.backGrid||s.backPanels||
    s.lighting||s.lightKit||s.machining||s.cutouts||s.nichePanels?.length||u.sharedFront||u.heightLock)
  fail('Для отделения нужны корпус 18 мм, отдельные фасады и свободный стык без замков, обвязки, подсветки и индивидуальных обработок.');
 if(u.height<200||(u.bodyDepth??s.depth)<200||!u.openFront&&(u.projection!=null||u.frame||u.leaves>2))
  fail('Отдельная анкета доступна от 200 мм по высоте и глубине, с открытым верхом или одной-двумя створками ЛДСП без выноса.');
 const {posts,bays}=upperLayout(s),sections=bays.length;
 const pos=[...posts.values()].sort((a,b)=>a-b).map(x=>x+s.width/2-27);
 if(sections>4||!pos.every(Number.isInteger))fail('Выберите не более четырёх секций и задайте оси стоек в целых мм.');
 const byKey=k=>o.parts.find(p=>p.item_id===o.id+':'+k);
 const material=byKey('mezz-top')?.body_variant_id,back=byKey('mezz-back')?.body_variant_id;
 const face=o.parts.find(p=>p.item_id.startsWith(o.id+':mezz-door-'))?.body_variant_id;
 const materials={bodyMaterialId:material,backMaterialId:back,frontMaterialId:face??material};
 const original=freshParts(adapter,o,structuredClone(s),o.pos,materials);
 for(const p of o.parts){
  const key=p.item_id.slice(o.id.length+1);
  if(!key.startsWith('mezz-')&&!(u.sharedSides&&['left','right'].includes(key)))continue;
  const ref=original.find(q=>q.item_id===p.item_id);
  if(!ref||p.production_note||p.installation_checks||p.blank_grain||p.blank_edge_materials||p.blank_edge_overrides||
    ['name','x','z','rotation','elevation_mm','width','height','depth','body_variant_id','blank_edge_code','blank_edge_thickness_mm',
     'blank_machining','blank_cutouts','blank_hook','blank_binding','blank_shelf','blank_ceiling_step','blank_vent','blank_front_material',
     'blank_lamination','blank_site_trim','blank_backing_variant_id'].some(k=>!sameAssistantSpec(p[k]??null,ref[k]??null)))
    fail(p.name+' · есть индивидуальная правка. Оставьте встроенное исполнение.');
 }
 const lower=structuredClone(s);delete lower.surround;delete lower.overallHeight;
 const lowBox=surroundLayout(lower),elevation=o.pos.elevation_mm+lowBox.bodyTop;
 const x=o.x-o.box.centerX,z=o.z-o.box.centerZ;
 const at=(box,depth,y)=>({...worldPoint({x:x+box.centerX,z:z+(depth-s.depth)/2+box.centerZ},o.r),rotation:o.r,elevation_mm:y});
 const draft=Object.create(adapter,{items:{value:o.parts},selected:{value:o.parts[0]},state:{value:{...adapter.state,items:o.parts}}});
 const bottom=prepareAssistantPlan(draft,{action:'update',spec:lower},{id:o.id,rowPosition:at(lowBox,s.depth,o.pos.elevation_mm),row:o.meta.row}).items;
 const counts=bays.map((b,i)=>u.shelfCounts?.[i]??0),fields={...newWardrobe(),width:s.width,height:u.height,
  depth:u.bodyDepth??s.depth,elevation,clearLayout:true,sections,sectionShelves:counts,back:true};
 for(const k of ['edgePolicy','edgeThickness','drawerFixing','assembly','joints','workRules'])
  if(s[k]!=null)fields[k]=structuredClone(s[k]);
 if(!s.back||s.backThickness)fields.backThickness=s.back?s.backThickness:18;
 if(u.groove||s.backMount)fields.backMount=structuredClone(u.groove??s.backMount);
 if(pos.length)fields.dividerPositions=pos;
 if(counts.some(Boolean))fields.shelfLevels=counts.map((n,i)=>{
  const levels=upperShelfLevels(u,i);
  return levels.map((y,j)=>({mode:'gap',mm:y-(j?levels[j-1]+18:0)}));
 });
 if(u.rods)fields.rods=structuredClone(u.rods);
 if(!u.openFront){
  if(u.opening==='lift')fields.liftFront=independentLift(u.height,u);
  else{
   const front=fields.front={swing:u.leaves===2?'pair':u.side,offset:Math.min(90,Math.floor((u.height-67)/2)),hinges:{}};
   for(const side of u.leaves===2?['left','right']:[u.side]){
    const key='door-'+side;
    front.hinges[key]=u.handle?{article:'112595'}:{article:'112706',push:structuredClone(u.push)};
    if(u.handle)(front.handles??={})[key]=structuredClone(u.handle);
   }
  }
 }
 const spec=wardrobeSpec(fields),box=surroundLayout(spec),position=at(box,spec.depth,elevation);
 const name='Антресоль '+(furniture(items).filter(v=>v.name==='Антресоль').length+1);
 const parts=freshParts(adapter,{id,meta:{name}},spec,position,materials);
 const roof=bottom.find(p=>p.item_id===sourceId+':top'),base=parts.find(p=>p.item_id===id+':bottom');
 if(!roof||!base||roof.height!==18||base.height!==18||!near(roof.elevation_mm+18,base.elevation_mm)||
    !near(base.elevation_mm,byKey('mezz-bottom').elevation_mm)||sectionWidths(spec).some((w,i)=>!near(w,bays[i].width)))
  fail('Не удалось сохранить размеры секций и стык 18 + 18 мм.');
 for(const p of parts.filter(p=>p.item_id.startsWith(id+':shelf-'))){
  const old=byKey('mezz-'+p.item_id.slice(id.length+1));
  if(!old||['x','z','width','height','depth','elevation_mm'].some(k=>!near(old[k],p[k])))
   fail('Изменится положение или размер полки. Оставьте встроенную антресоль.');
 }
 if(u.rods){
  const before=assembledRods(s).filter(r=>r.upper),after=assembledRods(spec);
  if(before.some((r,i)=>!after[i]||!near(r.cut,after[i].cut)||!near(r.y-s.height,after[i].y)||
      Math.abs(r.z+s.depth/2-after[i].z-spec.depth/2)>(r.fromBack==null&&!r.lockDepth?0.5:0.001)))fail('Изменится положение штанги. Задайте точный отступ от задней стенки.');
 }
 const next=items.flatMap(p=>idOf(p)!==sourceId?[p]:p===o.parts[0]?[...bottom,...parts]:[]);
 checkFurniture(adapter,next,[sourceId,id]);
 const stock=joinedStock(adapter,parts,[],['left','right','top','bottom','back','door-left','door-right']);
 return {next,id,spec,position,stock};
}

function standardBody(adapter,o){
 const s=o.spec;
 if(o.meta.placementGroup)fail(o.label+' · перед объединением разберите группу перемещения.');
 if(s.builtIn||s.dresser||s.thickness!==18||s.bottomFit==='none'||s.gluedPanels?.length||s.backDivider!=null||
    s.backGrid||s.backPanels||s.partFits||s.feet?.positions||s.widthLocks||s.liftFront||s.nichePanels?.length||
    s.surround||s.drawerBanks?.some(Boolean)||s.nicheSplits?.length||s.rods?.length||s.fittings?.length||
    s.lighting||s.lightKit||s.machining||s.cutouts||s.handleGroups||s.doorFittings||!near(s.width,o.box.width))
  fail(o.label+' · для объединения нужны совместимые шкафы 18 мм с полками без индивидуальных доработок.');
 if(s.front&&(Object.keys(s.front).some(k=>!['swing','autoHinges','offset','handles','hinges','reveals','leafMaterials'].includes(k))||
    activeLeafKeys(s.front).some(key=>hingeProduct(s.front,key).frame||s.front.hinges?.[key]?.special||
      hingeProduct(s.front,key).kind!=='overlay')))
  fail(o.label+' · индивидуальная фурнитура фасадов требует двух боковин.');
 const materials={bodyMaterialId:o.parts.find(p=>p.item_id===o.id+':left')?.body_variant_id,
  backMaterialId:o.parts.find(p=>p.item_id===o.id+':back')?.body_variant_id,
  frontMaterialId:o.parts.find(p=>p.blank_axis==='front'&&!s.front?.leafMaterials?.[p.item_id.split(':').at(-1)])?.body_variant_id};
 const standard=freshParts(adapter,o,structuredClone(s),o.pos,materials);
 const keys=['name','x','z','rotation','elevation_mm','width','height','depth','body_variant_id','blank_edge_code','blank_edge_thickness_mm',
  'blank_machining','blank_cutouts','blank_hook','blank_binding','blank_edge_overrides','blank_shelf','blank_ceiling_step','blank_vent','blank_front_material',
  'blank_lamination','blank_site_trim','blank_backing_variant_id'];
 if(standard.length!==o.parts.length||o.parts.some(p=>{
   const q=standard.find(it=>it.item_id===p.item_id);
   return !q||p.production_note||p.installation_checks||p.blank_grain&&!/:(top|bottom)$/.test(p.item_id)||
     keys.some(k=>!sameAssistantSpec(p[k]??null,q[k]??null));
 }))fail(o.label+' · есть индивидуальные изменения деталей. Сохраните две боковины.');
 return materials;
}

// Measurements are along the blank, not world X or Z. Never rotate a
// directional decor to squeeze a joint onto the sheet.
export function sharedBlankStock(adapter,board){
 const material=adapter.material?.(board.body_variant_id);
 const across=board.blank_grain?.axis==='width';
 const length=Number(material?.[across?'width':'length']),width=Number(material?.[across?'length':'width']);
 const a=board.blank_length_mm,b=board.blank_width_mm;
 const label=board.name??'Общая деталь';
 if(across&&!(length>0))fail(label+' · для поперечной текстуры нужна ширина листа в каталоге.');
 const limit=length>0?Math.min(2780,Math.floor(length)-20):2780;
 if(a>limit||width>0&&b>width-20){
  const maxWidth=width>0?' × '+(width-20):'';
  fail(label+' · заготовка '+a+' × '+b+' мм не помещается на лист. Доступно '+limit+maxWidth+' мм с обрезкой по 10 мм. Выберите стык или другой материал.');
 }
 return {label,length:a,width:b,limit,across,known:length>0&&width>0};
}

function joinedStock(adapter,parts,units,keys){
 const checked=[];
 for(const board of parts){
  const key=board.item_id.split(':').at(-1);
  if(!keys.includes(key)&&!key.startsWith('door-section-')&&!key.startsWith('shelf-'))continue;
  if(['top','bottom'].includes(key)){
   const grains=units.map(o=>o.parts.find(p=>p.item_id===o.id+':'+key)?.blank_grain??null);
   if(grains.some(g=>!sameAssistantSpec(g,grains[0])))fail('У соседних деталей разное направление текстуры. Оставьте стык между ними.');
   if(grains[0])board.blank_grain=structuredClone(grains[0]);
  }
  checked.push(sharedBlankStock(adapter,board));
 }
 return checked;
}
function sharedSettings(s){
 const common=structuredClone(s);
 for(const key of ['recipe','sections','dividerPositions','dividerJoints','width','sectionShelves','shelves','shelfLevels',
                   'shelfChoices','gapLocks','topGaps','overallWidth','front'])delete common[key];
 return common;
}
const leafDetails=['hinges','handles','reveals','leafMaterials'];
const customLeaf=f=>leafDetails.some(k=>Object.keys(f?.[k]??{}).length);
function transferLeafSettings(units,front){
 const src=units.flatMap(u=>activeLeafKeys(u.spec.front).map(k=>[u.spec.front,k]));
 const keys=activeLeafKeys(front);
 if(!keys.length)return;
 if(src.length!==keys.length)fail('Проверьте количество фасадов при объединении.');
 for(const [index,[f,from]] of src.entries()){
  const to=keys[index];
  if(f.hinges?.[from]&&hingeProduct(f,from).kind!==hingeProduct(front,to).kind)
   fail('Петля '+f.hinges[from].article+' не подходит к общей стойке. Настройки петель не изменены.');
  for(const field of leafDetails){
   if(f[field]?.[from]!=null)(front[field]??={})[to]=structuredClone(f[field][from]);
  }
 }
}
function joinedFront(units,s,keep,opening){
 const originals=units.map(o=>o.spec.front);
 const first=originals.find(Boolean);
 if(!opening&&!first)return;
 if(originals.some(f=>f&&f.offset!==first.offset))fail('У фасадов разные отступы петель. Проверьте настройки перед объединением.');
 const base={offset:first?.offset??90};
 if(opening){
  if(!['left','right','pair'].includes(opening))fail('Выберите открывание общего фасада.');
  return {...base,swing:opening};
 }
 if(originals.some(f=>!f))fail('Для общего фасада укажите открывание или оставьте две боковины.');
 const leaves=[];
 let x=0;
 for(const [i,o] of units.entries()){
  const swing=o.spec.front.swing;
  const span=o.spec.width-(keep==='inside'?9*(Number(i>0)+Number(i<units.length-1)):0);
  if(swing==='pair')leaves.push({side:'left',end:x+Math.round(span)/2});
  else if(!['left','right'].includes(swing))fail('Проверьте схему створок перед объединением.');
  x+=span;
  leaves.push({side:swing==='pair'?'right':swing,end:x});
 }
 if(leaves.length>4)fail('В одном корпусе до четырёх створок. Выберите дополнительный стык по стойке.');
 if(leaves.length===2){
  if(leaves[0].side!=='left'||leaves[1].side!=='right')fail('Проверьте открывание. Оставьте петли на наружных боковинах или выберите общий фасад.');
  return {...base,swing:'pair',...(near(leaves[0].end,s.width/2)?{}:{widthMode:'manual',leafWidths:{'door-left':leaves[0].end-3}})};
 }
 const triple=leaves.length===3,right=triple&&originals[0].swing!=='pair';
 const f={...base,swing:triple?'triple':'four',...(triple?{pairSide:right?'right':'left'}:{})};
 const pivot=right?0:1,axis=leaves[pivot].end;
 const divider=s.dividerPositions.findIndex(v=>near(v+27,axis));
 if(divider<0)fail('На стыке створок нет опорной стойки. Выберите другой стык.');
 if(s.sections>2)f.hingeDivider=divider;
 const keys=rowLeafKeys(f);
 for(const [i,k] of keys.entries()){
  if(!k.endsWith('-'+leaves[i].side))(f.rowOpenings??={})[k]=leaves[i].side;
 }
 if(units.length>2){
  f.widthMode='manual';
  f.leafWidths=Object.fromEntries(keys.slice(0,-1).map((k,i)=>[k,leaves[i].end-(leaves[i-1]?.end??0)-3]));
 }
 return f;
}

// A move, a snap and a project reload always preserve the independent
// cabinets. Only the explicit preview can construct a shared post.
export function sharedPostPlan(adapter,items,ids,keep='outside',settings={}){
 const list=rowMembers(items,ids);
 if(list.length<2||!['outside','inside'].includes(keep))fail('Выберите соседние шкафы.');
 const a=list[0],left=a.spec,t=left.thickness;
 if(list.some(o=>!near(o.back,a.back)||!near(o.base,a.base)))fail('Для общей стойки выровняйте задние стенки и глубины шкафов.');
 const sections=list.reduce((n,o)=>n+o.spec.sections,0);
 if(sections>4)fail('В одном шкафу до четырёх секций. Укажите стык на границе корпусов.');
 const outside=list.reduce((n,o)=>n+o.spec.width,0),width=outside-(keep==='inside'?(list.length-1)*t:0);
 if(width>2400)fail('Общий корпус шире 2400 мм. Выберите стык по соседним стойкам.');
 const fits=list.map(o=>standardBody(adapter,o));
 const materials={...fits[0],frontMaterialId:fits.find(m=>m.frontMaterialId)?.frontMaterialId};
 if(fits.some(m=>m.bodyMaterialId!==materials.bodyMaterialId||m.backMaterialId!==materials.backMaterialId||
    m.frontMaterialId&&m.frontMaterialId!==materials.frontMaterialId))fail('У шкафов должны совпадать материалы корпуса, фасадов и задней стенки.');
 if(list.some(o=>!sameAssistantSpec(sharedSettings(left),sharedSettings(o.spec))))
  fail('Проверьте высоту, глубину, опоры, кромку и схемы крепежа. Настройки корпусов должны совпадать.');
 const fields={...structuredClone(left),width,sections};delete fields.overallWidth;
 const counts=s=>s.sectionShelves??Array(s.sections).fill(s.shelves);
 fields.sectionShelves=list.flatMap(o=>counts(o.spec));
 fields.shelfChoices=list.flatMap(o=>shelfRows({...o.spec,sectionShelves:counts(o.spec)}));
 for(const [key,base] of [['shelfLevels',[]],['gapLocks',[]],['topGaps',null]]){
  if(list.some(o=>o.spec[key]))fields[key]=list.flatMap(o=>counts(o.spec).map((_,i)=>structuredClone(o.spec[key]?.[i]??base)));
 }
 fields.dividerPositions=[];fields.dividerJoints=[];
 const added=[];
 let end=0;
 for(const [i,o] of list.entries()){
  const widths=sectionWidths(o.spec);
  if(keep==='outside'){
   if(i>0)widths[0]+=t/2;
   if(i<list.length-1)widths[widths.length-1]+=t/2;
  }
  for(const [j,span] of widths.entries()){
   end+=span;
   if(j===widths.length-1&&i===list.length-1)break;
   fields.dividerPositions.push(end);end+=t;
   const shared=j===widths.length-1;
   const joint=structuredClone(o.spec.dividerJoints?.[j]??defaultDividerJoints(o.spec));
   if(shared){
    added.push(fields.dividerPositions.length-1);
    for(const level of ['top','bottom']){
     const selected=settings[level];
     if(!selected||selected==='auto')continue;
     if(!Object.hasOwn(jointOptions,selected)||selected==='none')fail('Выберите схему крепежа общей стойки.');
     joint[level]=selected;
    }
   }
   fields.dividerJoints.push(joint);
  }
 }
 fields.front=joinedFront(list,fields,keep,settings.opening);
 if(!settings.opening)transferLeafSettings(list,fields.front);
 else if(list.some(o=>customLeaf(o.spec.front)))fail('У створок есть индивидуальные настройки. Выберите сохранение схемы створок.');
 if(fields.front&&!materials.frontMaterialId)materials.frontMaterialId=materials.bodyMaterialId;
 const spec=wardrobeSpec(fields),box=surroundLayout(spec);
 const position={...a.pos,...worldPoint({x:a.left+box.width/2,z:a.back+box.depth/2},a.r)};
 const parts=freshParts(adapter,a,spec,position,materials);
 const dividers=added.map(index=>parts.find(p=>p.item_id===a.id+':divider-'+index));
 if(dividers.some(p=>!p||p.blank_thickness_mm!==18))fail('Не удалось создать общую стойку 18 мм.');
 const stock=joinedStock(adapter,parts,list,['top','bottom','back','plinth','door-left','door-right']);
 const connections=nativeCarcassJoints(parts).filter(j=>dividers.some(p=>p.item_id===j.joined_panel_id));
 const selected=new Set(ids),next=[];
 for(const it of items){
  if(it===a.parts[0])next.push(...parts);
  if(!selected.has(idOf(it)))next.push(it);
 }
 checkFurniture(adapter,next,[a.id]);
 return {next,id:a.id,spec,divider:dividers[0],dividers,connections,added,stock,widths:sectionWidths(spec),outside,keep};
}
// A retained seam is a real pair of cabinet sides. The horizontal boards
// terminate on those sides, so the resulting groups are independently editable.
export function sharedRowPlan(adapter,items,ids,keep='outside',settings={}){
 const list=rowMembers(items,ids),seams=new Set(settings.breaks??[]);
 if(seams.size&&keep!=='outside')fail('Чтобы сохранить положение стыков, выберите сохранение общего габарита.');
 if([...seams].some(id=>!list.slice(0,-1).some(u=>u.id===id)))fail('Проверьте положение стыка на ряду.');
 const runs=[[]];
 for(const o of list){
  runs.at(-1).push(o);
  if(seams.has(o.id))runs.push([]);
 }
 const plans=[],selected=[];
 let next=items;
 for(const run of runs){
  selected.push(run[0].id);
  if(run.length===1)continue;
  const plan=sharedPostPlan(adapter,next,run.map(o=>o.id),keep,settings);
  plans.push(plan);next=plan.next;
 }
 if(!plans.length)fail('На всех стыках оставлены две боковины. Выберите хотя бы одну общую стойку.');
 return {plans,next,selected,id:selected[0],stock:plans.flatMap(p=>p.stock),
   connections:plans.flatMap(p=>p.connections),postCount:plans.reduce((n,p)=>n+p.added.length,0),
   outside:list.reduce((n,o)=>n+o.spec.width,0),lengths:runs.map(g=>g.reduce((n,o)=>n+o.spec.width,0))};
}

// Try actual manufacturing plans, including stock limits, rather than a
// nominal length. Never commit the suggested positions on the user's behalf.
export function suggestPostBreaks(adapter,items,ids,settings={}){
 const list=rowMembers(items,ids),breaks=[];
 let start=0,joined=false,issue;
 while(start<list.length){
  let end=Math.min(start+4,list.length);
  for(;end>start+1;end--){
   try{
    sharedPostPlan(adapter,items,list.slice(start,end).map(o=>o.id),'outside',settings);
    joined=true;break;
   }catch(e){issue=e;}
  }
  if(end<list.length)breaks.push(list[end-1].id);
  start=end;
 }
 if(!joined)throw issue??Error('Выберите соседние совместимые шкафы.');
 return breaks;
}

// Reuse the production mezzanine geometry for two existing stacked bodies.
// Retain the joint as two 18 mm panels, sharing only the outside posts and
// the explicit continuous swing front.
export function stackedFrontPlan(adapter,items,ids,opening){
 const list=editableUnits(items,ids).sort((a,b)=>a.pos.elevation_mm-b.pos.elevation_mm);
 const [lower,upper]=list;
 if(list.length!==2||lower.r!==upper.r||!near(lower.pos.elevation_mm+lower.box.bodyTop,upper.pos.elevation_mm)||
    !near(lower.left,upper.left)||!near(lower.right,upper.right)||!near(lower.back,upper.back)||!near(lower.base,upper.base))
  fail('Расположите два шкафа одинаковой ширины и глубины точно друг над другом без зазора.');
 const [a,b]=list.map(o=>o.spec);
 const materials=standardBody(adapter,lower),top=standardBody(adapter,upper);
 if(materials.bodyMaterialId!==top.bodyMaterialId||materials.backMaterialId!==top.backMaterialId||
     materials.frontMaterialId&&top.frontMaterialId&&materials.frontMaterialId!==top.frontMaterialId)
   fail('У двух ярусов разные материалы. Для цельных деталей выберите одинаковый декор.');
 materials.frontMaterialId??=top.frontMaterialId??materials.bodyMaterialId;
 if(b.feet||b.height>1500||a.topFit==='overlay'||b.topFit==='overlay'||b.bottomFit==='overlay'||b.backThickness||
    a.back!==b.back||a.backThickness||!sameAssistantSpec(a.backMount??null,b.backMount??null)||
    !sameAssistantSpec(a.joints??null,b.joints??null)||!sameAssistantSpec(a.assembly??null,b.assembly??null)||
    a.edgePolicy!==b.edgePolicy||a.edgeThickness!==b.edgeThickness||b.gapLocks?.some(g=>g.length)||b.topGaps?.some(n=>n!=null))
  fail('Верхний ярус должен быть без опор, высотой до 1500 мм, с вкладными дном и крышей, одинаковыми кромками, крепежом и задней стенкой.');
 const counts=b.sectionShelves??Array(b.sections).fill(b.shelves);
 if(counts.some(n=>n>8)||shelfRows({...b,sectionShelves:counts}).some(row=>row.some(v=>v!=='board/95388'))||
    b.dividerJoints?.some(j=>!sameAssistantSpec(j,defaultDividerJoints(b))))
  fail('Для антресоли подходят штатные полки ЛДСП на полкодержателях и крепёж стоек из настроек корпуса.');
 const swing=opening||a.front?.swing||b.front?.swing||(a.width>603?'pair':'left');
 const fields=structuredClone(a);
 fields.front=joinedFront(list,fields,'outside',swing);
 if(customLeaf(b.front)||customLeaf(a.front)&&a.front.swing!==swing)
  fail('Для пересчёта сохраните открывание нижней двери и снимите индивидуальную фурнитуру верхнего фасада.');
 if(a.front?.swing===swing)transferLeafSettings([lower],fields.front);
 const u={height:b.height,sharedSides:true,sharedFront:true,openFront:true,opening:'swing',divider:false,
  side:swing==='right'?'right':'left',leaves:swing==='pair'?2:1,push:upperPush()};
 if(b.sections>1)u.postOffsets=sectionWidths(b).slice(0,-1).map((w,i,arr)=>arr.slice(0,i+1).reduce((n,v)=>n+v,0)+27+i*18);
 if(counts.some(Boolean)){
  u.shelfCounts=counts.slice();u.shelfHeights={};
  counts.forEach((n,i)=>{if(n)u.shelfHeights[i]=nicheOpenings(b,i).slice(0,n).map(s=>s.top-18);});
 }
 fields.surround={upper:u};fields.overallHeight=upper.pos.elevation_mm+b.height;
 const spec=wardrobeSpec(fields),box=surroundLayout(spec);
 if(spec.height!==a.height)fail('Объединение изменит высоту нижнего корпуса. Проверьте отметку от пола.');
 const position={...lower.pos,...worldPoint({x:lower.left+box.width/2,z:lower.back+box.depth/2},lower.r)};
 const parts=freshParts(adapter,lower,spec,position,materials);
 const stock=joinedStock(adapter,parts,list,['left','right','door-left','door-right']);
 const selected=new Set(ids),next=[];
 for(const it of items){
  if(it===lower.parts[0])next.push(...parts);
  if(!selected.has(idOf(it)))next.push(it);
 }
 checkFurniture(adapter,next,[lower.id]);
 return {next,id:lower.id,selected:[lower.id],spec,stock,height:box.height,connections:nativeCarcassJoints(parts)};
}

export function toePlan(adapter,items,ids,settings={}){
 const mode=settings.mode??'shared',shared=mode==='shared',breaks=new Set(settings.breaks??[]);
 const selected=members(items,ids).sort((a,b)=>a.x-b.x);
 if(!['whole','sections','shared','separate','none'].includes(mode))fail('Выберите конструкцию цоколя.');
 if(shared&&selected.length<2)fail('Для общего цоколя выберите хотя бы два изделия.');
 const set=new Set(ids),first=selected[0];
 if(shared&&selected.some(o=>o.r!==first.r))fail('Поверните изделия в одном направлении.');
 const base=detached(items,ids),entries=furniture(base).filter(o=>set.has(o.id)).sort((a,b)=>a.x-b.x);
 const prepared=[],segments=[],group=settings.group??crypto.randomUUID();
 const available=settings.sheets?.toe;
 let limit=2780;
 for(const u of entries){
  const s=structuredClone(u.spec),feet=s.feet;
  const leg=plinthFoot(s);
  if(!leg)fail(u.label+' · '+(feet?.article==='118779'?'У торцевых М6 пятка Ø20 мм. Для врезки нужна проверка осей и опирания. Вырез R5 здесь не применяется.':s.dresser?.installation==='wall'?'Настенный комод нельзя опереть на общий цоколь.':'Установите накладные опоры под цоколь. Декоративные ножки сохраняются.'));
  if(s.elevation||u.pos.elevation_mm)fail(u.label+' · цоколь должен стоять на полу.');
  for(const b of u.parts.filter(i=>/:plinth(?:-|$)/.test(i.item_id)))if(b.production_note||b.blank_hook||b.blank_binding||b.blank_machining?.length||b.blank_cutouts?.length||b.blank_edge_code!=='1111'||b.blank_edge_overrides)fail(u.label+' · на планке есть ручные изменения.');
  for(const side of ['left','right']){
   const pick=settings.sides?.[u.id]?.[side];
   if(pick==='side')feet[side]='side';
   if(pick==='short')delete feet[side];
  }
  if(settings.align)feet.front=first.spec.feet.front+u.base-first.base;
  if(shared)delete feet.toeMode;
  else feet.toeMode=mode==='separate'?'whole':mode;
  if(mode==='none')for(const key of ['toeRear','toeSkipFront','toeReturns','toeGap','toeJoint'])delete feet[key];
  footPlan(s);
  const parts=rebuild(adapter,u,s),board=parts.find(b=>b.item_id===u.id+':plinth');
  if(shared){
   if(!board)fail('Не найдена планка изделия '+u.n+'.');
   const p=localPoint(board,u.r),grain=board.blank_grain?.axis;
   const stock=rowStock(adapter.material?.(board.body_variant_id),grain,board.height,board.blank_thickness_mm,available);
   limit=Math.min(limit,stock.limit);
   segments.push({...toeSegment(u.id,s,p.x-board.width/2,p.z,u.r,board.elevation_mm,board.body_variant_id,board.blank_edge_thickness_mm,grain),stock});
  }
  prepared.push({...u,spec:s,parts});
 }
 const plan=shared?linkSegments(segments,limit,true,breaks):null;
 const result=prepared.flatMap(u=>u.parts.map(it=>{
  const m=it.assistant_carcass;
  const row={...m.row,arranged:true,plinth:shared?'shared':'separate',...(shared?{plinthGroup:group,plinthLimit:limit,...(breaks.has(u.id)?{breakAfter:true}:{})}:{})};
  if(shared&&available)row.sheets={toe:{...available}};
  return {...it,assistant_carcass:{...m,row}};
 }));
 const joined=shared?joinPlinths(result):result;
 const boards=joined.filter(b=>/:plinth(?:-|$)/.test(b.item_id)),cuts=joined.filter(i=>i.blank_plinth_notch);
 if(shared)for(const p of plan.pieces){
  const b=boards.find(i=>idOf(i)===p.ids[0]&&i.item_id.endsWith(':plinth'));
  if(!b||!near(b.width,p.hi-p.lo)||!sameAssistantSpec(p.ids,b.blank_plinth_run??[idOf(b)]))fail('Не удалось совместить планки. Проверьте кромку и материал.');
 }
 if(shared&&cuts.length!==plan.cuts.size)fail('Проверьте вырезы внутренних стоек.');
 if(boards.some(b=>b.width>limit))fail('Длина цельной планки ограничена '+limit+' мм.');
 const remaining=new Map(prepared.map(o=>[o.id,joined.filter(it=>idOf(it)===o.id)]));
 const next=base.flatMap(it=>{
  const id=idOf(it);if(!set.has(id))return [it];
  const parts=remaining.get(id)??[];remaining.delete(id);return parts;
 });
 checkFurniture(adapter,next,ids);
 return {next,boards,cuts,plan,limit,prepared};
}
export function commitFurniture(app,stamp,items,id){
 const a=app.adapter;
 if(assistantStamp(a)!==stamp)fail('Проект изменился. Откройте расстановку заново.');
 const first=items.find(i=>idOf(i)===id)??items.find(i=>eligible(i.assistant_carcass));
 if(!first)fail('Нет изделий для расстановки.');
 if(!app.interaction.change('Расстановка мебели',()=>{
  a.state.items=structuredClone(items);a.select(first.item_id);a.notify();
 }))fail('Изменения не применены. Проверьте проект.');
 app.scene.cabinetSelection=idOf(first);app.sync();app.scene.fit('selected');
}
export function footDiagram(s){
 const p=plinthPanel(s);
 return plinthBoards(s,p);
}
