import {refitJoinedCorner} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {sceneCapacity} from './kitchen-workshop.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {resolveBlankBindings} from './blank-bindings.mjs';
import {fitKitchenTrims} from './kitchen-trims.mjs';
import {resizeConnectedLayout} from './corner-layout.mjs';
import {rotateXZ,cornerSpec,assemblyRearGap,placementError,kitchenGroup,dimensionPatch,heights,elevation,mountedItems,upperWorktopTop} from './furniture-core.mjs';

export const cabinetId=item=>item?.assistant_carcass?.group_id;
export const isInterior=item=>Boolean(cabinetId(item)&&/^(shelf-|divider-|drawer-|niche-)/.test(item.item_id.slice(cabinetId(item).length+1)));

// The position saved on the assembly is the centre of its full footprint,
// including fronts, the back panel and any applied side trims.
export function kitchenWallOffset(s,box,worktopDepth){
 if(s.kitchenModel?.startsWith('tall-'))return s.kitchenWallFlush?0:Math.max(0,600-box.depth-.5);
 if(!s.kitchenModel?.startsWith('base-'))return 0;
 const projection=s.kitchenModel==='base-corner'&&s.kitchenStandard>=3?box.frontProjection:box.maxZ-s.depth/2;
 return assemblyRearGap(s,projection,worktopDepth)+box.minZ+s.depth/2;
}
export function cabinetEnvelope(meta,worktopDepth,box=surroundLayout(meta.spec)){
 return {...meta.position,item_id:meta.group_id,module_type:'blank',name:meta.name||'Шкаф',base:'wall',
   assistant_carcass:meta,assemblyWallOffset:kitchenWallOffset(meta.spec,box,worktopDepth),assemblyCenter:{x:box.centerX,z:box.centerZ},assemblyFrontProjection:box.frontProjection,
   width:box.width,height:box.height-box.minY,depth:box.depth,elevation_mm:meta.position.elevation_mm+box.minY};
}
export function cabinetPlacementItems(items){
 const groups=new Map(),loose=[];
 for(const item of items){
   const meta=item.assistant_carcass;
   if(!meta){loose.push(item);continue;}
   if(!groups.has(meta.group_id)||item.countertopDepthMm!=null)
     groups.set(meta.group_id,item);
 }
 for(const item of groups.values())loose.push(cabinetEnvelope(item.assistant_carcass,item.countertopDepthMm));
 return loose;
}

export function resizedKitchenLayout(source,target,members,room){
 const beforeCorner=cornerSpec(source),afterCorner=cornerSpec(target),meta=target.assistant_carcass;
 // Keep the installed return on its wall when just the opening hand changes.
 if(beforeCorner&&meta.spec.kitchenStandard>=4&&beforeCorner.side!==afterCorner.side){
  const spec={...meta.spec,front:{...meta.spec.front,swing:beforeCorner.side}};
  target={...target,assistant_carcass:{...meta,spec}};
 }
 return resizeConnectedLayout(source,target,members,room);
}

// Reconstruct touching runs from their saved positions so resizing a cabinet
// keeps its 90° joint and translates every board on the connected return.
export function resizedKitchenCorner(adapter,current,spec,box){
 const old=current.metadata;
 if(!spec.kitchenModel?.startsWith('base-')&&!spec.kitchenModel?.startsWith('wall-'))return null;
 if(spec.kitchenModel==='wall-corner'&&old.spec.front.swing!==spec.front.swing)return null;
 const members=cabinetPlacementItems(adapter.items.filter(it=>!it.kitchen_trim)),byId=new Map(members.map(it=>[it.item_id,it]));
 const source=byId.get(old.group_id);
 const depth=current.items.find(it=>it.countertopDepthMm!=null)?.countertopDepthMm;
 const target=cabinetEnvelope({...old,spec},spec.kitchenWorktop?.depth??depth,box);
 const beforeCorner=cornerSpec(source),afterCorner=cornerSpec(target);
 if(source.width===target.width&&source.depth===target.depth&&source.assemblyWallOffset===target.assemblyWallOffset&&source.assemblyFrontProjection===target.assemblyFrontProjection&&old.spec.depth===spec.depth&&old.spec.workshop?.blind===spec.workshop?.blind&&beforeCorner?.front_reveal_mm===afterCorner?.front_reveal_mm&&beforeCorner?.side_clearance_mm===afterCorner?.side_clearance_mm)return null;
 const changes=resizedKitchenLayout(source,target,members,adapter.room);
 if(!changes)return null;
 const offsets=new Map();
 for(const it of changes){
  const before=byId.get(it.item_id);
  byId.set(it.item_id,it);
  if(it.item_id!==old.group_id&&(before.x!==it.x||before.z!==it.z))
   offsets.set(it.item_id,{dx:it.x-before.x,dz:it.z-before.z});
 }
 const next=[...byId.values()];
 for(const it of changes){const error=placementError(it,next,adapter.room);if(error)throw Error(error);}
 return {position:byId.get(old.group_id),offsets};
}

export function cabinetChange(adapter,id,offset){
 const segments=splitPlinths(adapter.items),members=segments.filter(i=>cabinetId(i)===id);
 if(!id||!members.length)throw Error('Выберите шкаф целиком.');
 const meta=members[0].assistant_carcass;
 const others=segments.filter(i=>cabinetId(i)!==id&&i.kitchen_trim?.cabinet_id!==id);
 const memberIds=new Set(members.map(i=>i.item_id));
 const dependent=others.find(it=>it.blank_binding&&[it.blank_binding.left_id,it.blank_binding.right_id].some(key=>memberIds.has(key)));
 if(dependent)throw Error('К шкафу привязана отдельная деталь «'+dependent.name+'». Сначала снимите её привязку.');
 let moved=[];
 if(offset){
   const {dx,dz}=offset;
   if(![dx,dz].every(n=>Number.isFinite(n)&&Number.isInteger(n*4)))throw Error('Введите смещение с шагом 0,25 мм.');
   const rotation=offset.rotation??meta.position.rotation??0,turn=rotation-(meta.position.rotation??0);
   if(![0,90,180,270].includes(rotation))throw Error('Поворот шкафа должен быть кратным 90°.');
   const position={...meta.position,x:meta.position.x+dx,z:meta.position.z+dz,rotation};
   const metadata={...meta,position};
   const obstacle=placementError(cabinetEnvelope(metadata),cabinetPlacementItems(others),adapter.room);
   if(obstacle)throw Error(obstacle);
   moved=members.map(it=>{
     const relative=rotateXZ(it.x-meta.position.x,it.z-meta.position.z,turn);
     return {...it,x:position.x+relative.x,z:position.z+relative.z,rotation:((it.rotation||0)+turn+360)%360,assistant_carcass:metadata};
   });
 }
 const byId=new Map(moved.map(it=>[it.item_id,it]));
 const next=fitKitchenTrims(resolveBlankBindings(joinPlinths(segments.flatMap(it=>cabinetId(it)===id?byId.get(it.item_id)??[]:it))),adapter.room);
 if(!sceneCapacity(next))throw Error('После разделения общего цоколя превышен допустимый размер проекта.');
 for(const item of next){const error=adapter.validate(item,next);if(error)throw Error(item.name+' · '+error);}
 return {next,moved};
}

export function commitCabinet(adapter,id,offset){
 const {next}=cabinetChange(adapter,id,offset);
 const selected=adapter.selected?.item_id;
 adapter.state.items=offset?refitJoinedCorner(adapter,next,id):next;
 if(!next.some(it=>it.item_id===selected))adapter.select(next.find(it=>cabinetId(it)===id)?.item_id??next[0]?.item_id??null);
 adapter.notify();
}

export function heightTargets(items,source){
 const group=source&&kitchenGroup(source);
 if(!['lower','upper'].includes(group))return [];
 return items.filter(it=>it.module_type!=='tall_cabinet'&&kitchenGroup(it)===group);
}
export function matchCabinetHeight(adapter,source){
 const targets=heightTargets(adapter.items,source);
 if(!targets.some(it=>it.item_id===source.item_id))throw Error('Выберите нижний или верхний шкаф.');
 const upper=kitchenGroup(source)==='upper',height=upper?heights(source).body_height:source.height;
 const changes=new Map(targets.map(it=>{
   const next=dimensionPatch(it,upper?{body_height:height,elevation_mm:elevation(it,adapter.room)}:{height},adapter.room);
   if(upper)next.upper_mount_offset_mm=next.elevation_mm-upperWorktopTop(it,adapter.items)-600;
   return [it.item_id,next];
 }));
 const proposed=adapter.items.map(it=>changes.get(it.item_id)??it);
 const next=adapter.state.upperMountingRule==='worktop600'?mountedItems(proposed):proposed;
 // Identify the obstructed cabinet itself before the adapter checks the entire row.
 for(const item of next.filter(it=>it.module_type==='wall_cabinet')){
   const error=placementError(item,next,adapter.room);if(error)throw Error(item.name+' · '+error);
 }
 for(const item of next){
   if(upper&&changes.has(item.item_id)&&item.elevation_mm!==changes.get(item.item_id).elevation_mm)
     throw Error(item.name+' · новая высота нарушает отметку низа или пересекает соседний навесной шкаф.');
   const e=adapter.validate(item,next);
   if(e)throw Error(item.name+' · '+e);
 }
 return next;
}
