import {localPoint,worldPoint} from './blank-bindings.mjs';
import {cabinetEnvelope,cabinetPlacementItems,surroundLayout} from './wardrobe-surround.mjs';
import {placementError,rotateXZ} from './furniture-core.mjs';
import {assistantStamp,prepareAssistantPlan,sameAssistantSpec} from './assistant-model.mjs?v=20261211-corner-plinth';
import {sceneCapacity} from './kitchen-workshop.mjs';
import {plinthPanel,plinthFoot,plinthBoards} from './plinth-options.mjs';
import {rowWardrobe,toeSegment,linkSegments} from './wardrobe-plinth-link.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {footPlan} from './wardrobe-feet.mjs';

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
   const name=spec.dresser?'Комод':'Шкаф';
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
export function snapFurniture(adapter,items,id,target,side=1,axis='faces'){
 const all=furniture(items),a=all.find(o=>o.id===id),b=all.find(o=>o.id===target);
 if(!a||!b||a===b||![-1,1].includes(side)||!['faces','backs'].includes(axis))fail('Выберите соседнее изделие и сторону.');
 const key=axis==='backs'?'back':'face';
 const p={x:b.x+side*(b.box.width+a.box.width)/2,z:b[key]-(a[key]-a.z)};
 const dest=worldPoint(p,b.r),dx=dest.x-a.pos.x,dz=dest.z-a.pos.z;
 const turn=(b.r-a.r+360)%360,clearance=(b.r%180?adapter.room.width:adapter.room.depth)/2+p.z-a.box.depth/2;
 if(clearance<-.001)fail('За стеной окажется '+(-clearance)+' мм. Оставьте более глубокое изделие на месте и придвиньте к нему соседнее.');
 const same=!dx&&!dz&&!turn;
 const next=same?items:shiftFurniture(adapter,items,[id],dx,dz,turn);
 return {next,same,dx,dz,turn,side,axis,id,target,clearance,step:Math.abs(p.z+a.face-a.z-b.face),distance:Math.hypot(dx,dz)};
}
export function nearestSnap(adapter,items,id,target,axis='faces'){
 const choices=[];
 for(const o of furniture(items))if(o.id!==id&&(!target||target===o.id))for(const side of [1,-1]){
  try{choices.push(snapFurniture(adapter,items,id,o.id,side,axis));}
  catch(e){choices.push({id,target:o.id,side,axis,error:e.message,distance:Infinity});}
 }
 return choices.sort((a,b)=>a.distance-b.distance)[0];
}
function rebuild(adapter,unit,spec){
 if(sameAssistantSpec(spec,unit.spec))return unit.parts;
 const items=unit.parts;
 const draft=Object.create(adapter,{items:{value:items},selected:{value:items[0]},state:{value:{...adapter.state,items}}});
 const plan=prepareAssistantPlan(draft,{action:'update',spec},{id:unit.id,rowPosition:unit.pos,row:unit.meta.row});
 return plan.next;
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
 let limit=2780;
 for(const u of entries){
  const s=structuredClone(u.spec),feet=s.feet;
  const leg=plinthFoot(s);
  if(!leg)fail(u.label+' · '+(feet?.article==='118779'?'У торцевых М6 пятка Ø20 мм. Для врезки нужна проверка осей и опирания. Вырез R5 здесь не применяется.':s.dresser?.installation==='wall'?'Настенный комод нельзя опереть на общий цоколь.':'Установите накладные опоры под цоколь. Декоративные ножки сохраняются.'));
  if(s.elevation||u.pos.elevation_mm)fail(u.label+' · цоколь должен стоять на полу.');
  for(const b of u.parts.filter(i=>/:plinth(?:-|$)/.test(i.item_id)))if(b.production_note||b.blank_hook||b.blank_binding||b.blank_machining?.length||b.blank_edge_code!=='1111'||b.blank_edge_overrides)fail(u.label+' · на планке есть ручные изменения.');
  for(const side of ['left','right']){
   const pick=settings.sides?.[u.id]?.[side];
   if(pick==='side')feet[side]='side';
   if(pick==='short')delete feet[side];
  }
  if(settings.align)feet.front=first.spec.feet.front+u.base-first.base;
  if(shared)delete feet.toeMode;
  else feet.toeMode=mode==='separate'?'whole':mode;
  footPlan(s);
  const parts=rebuild(adapter,u,s),board=parts.find(b=>b.item_id===u.id+':plinth');
  if(shared){
   if(!board)fail('Не найдена планка изделия '+u.n+'.');
   const p=localPoint(board,u.r),len=adapter.material?.(board.body_variant_id)?.length;
   if(Number.isInteger(len)&&len>120)limit=Math.min(limit,len-20);
   segments.push(toeSegment(u.id,s,p.x-board.width/2,p.z,u.r,board.elevation_mm,board.body_variant_id,board.blank_edge_thickness_mm));
  }
  prepared.push({...u,spec:s,parts});
 }
 const plan=shared?linkSegments(segments,limit,true,breaks):null;
 const result=prepared.flatMap(u=>u.parts.map(it=>{
  const m=it.assistant_carcass;
  const row={...m.row,arranged:true,plinth:shared?'shared':'separate',...(shared?{plinthGroup:group,plinthLimit:limit,...(breaks.has(u.id)?{breakAfter:true}:{})}:{})};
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
