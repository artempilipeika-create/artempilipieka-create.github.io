import {clone,rotateXZ,bounds,elevation,heights,kitchenGroup,kitchenSettings,golaCountertop,isTallModule,tallRearExtension,scopeMatches,PRODUCTION_MODELS,dimensionPatch,rightAnchoredWidth,productionParts,normalizeKitchen} from './furniture-core.mjs';
import {resolveBlankBindings} from './blank-bindings.mjs';
import {fitKitchenTrims} from './kitchen-trims.mjs';
import {fitSourceCornerStrips} from './ai-kitchen-project.mjs';

export function rotateShortcut(e){
  return !e.defaultPrevented&&!e.isComposing&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&
    (e.code==='KeyR'||(!e.code&&/^[rк]$/i.test(e.key)))&&
    !e.target?.isContentEditable&&!e.target?.closest?.('input,textarea,select,[role="textbox"],[contenteditable]:not([contenteditable="false"])');
}

// Keep the pivot when possible. A cabinet flush with a wall often needs a
// small inward translation on turning. Apply one translation to the whole set.
export function quarterTurn(items,room,turn=90){
  if(![0,90,180,270].includes(turn))throw Error('Выберите угол, кратный 90°.');
  const pivot=items[0];
  if(!pivot)throw Error('Выберите изделие для поворота.');
  const rotated=items.map(it=>{
    const p=rotateXZ(it.x-pivot.x,it.z-pivot.z,turn);
    return {...it,x:pivot.x+p.x,z:pivot.z+p.z,rotation:((it.rotation||0)+turn)%360};
  });
  const boxes=rotated.map(it=>bounds(it,room));
  function offset(axis,span){
    const lo=-span/2-Math.min(...boxes.map(b=>b['min'+axis]));
    const hi=span/2-Math.max(...boxes.map(b=>b['max'+axis]));
    if(lo>hi+.001)throw Error('Изделия не помещаются после поворота на '+turn+'°.');
    return Math.max(lo,Math.min(0,hi));
  }
  const dx=offset('X',room.width),dz=offset('Z',room.depth);
  return {dx,dz,rotation:rotated[0].rotation,items:rotated.map(it=>({...it,x:it.x+dx,z:it.z+dz}))};
}

export function movementTargets(selected,items,scope='module'){
  if(!selected)return [];
  return scope!=='module'&&scopeMatches(selected,scope)?items.filter(it=>scopeMatches(it,scope)):[selected];
}
export function translateItems(items,dx,dz){
  if(!Number.isFinite(dx)||!Number.isFinite(dz))throw new Error('Укажите смещение в миллиметрах');
  dx=Math.round(dx*2)/2;dz=Math.round(dz*2)/2;
  return items.map(it=>({...clone(it),x:it.x+dx,z:it.z+dz}));
}
// Only a touching, straight run follows the right edge. Never move a perpendicular
// return, a different height tier or a cabinet across a deliberate gap.
export function rightNeighbours(source,items,room){
  if(PRODUCTION_MODELS[source.bazis_id]?.corner)return [];
  const u=rotateXZ(1,0,source.rotation||0),n=rotateXZ(0,1,source.rotation||0);
  const dot=(p,a)=>p.x*a.x+p.z*a.z,group=kitchenGroup(source);
  const candidates=items.filter(it=>it.item_id!==source.item_id&&it.rotation===source.rotation&&kitchenGroup(it)===group&&
    !PRODUCTION_MODELS[it.bazis_id]?.corner&&Math.abs(elevation(it,room)-elevation(source,room))<.1&&
      (Math.abs(dot(it,n)+it.depth/2-dot(source,n)-source.depth/2)<.6||Math.abs(dot(it,n)-it.depth/2-dot(source,n)+source.depth/2)<.6||
      (kitchenSettings(it)&&kitchenSettings(source)&&Math.abs(dot(it,n)-it.depth/2-kitchenSettings(it).rearServiceGapMm-dot(source,n)+source.depth/2+kitchenSettings(source).rearServiceGapMm)<.6)))
    .sort((a,b)=>dot(a,u)-dot(b,u));
  const found=[];let edge=dot(source,u)+source.width/2;
  for(const it of candidates){const left=dot(it,u)-it.width/2;if(left<edge-.6)continue;if(left>edge+.6)break;found.push(it);edge=dot(it,u)+it.width/2;}
  return found;
}
export function widthChange(source,next,items,room,shiftNeighbours){
  const delta=next.width-source.width;
  if(!shiftNeighbours||!delta)return [next];
  const u=rotateXZ(delta,0,source.rotation||0);
  return [next,...translateItems(rightNeighbours(source,items,room),u.x,u.z)];
}
export function validateChanges(adapter,changed){
  for(const item of changed){
    const old=adapter.items.find(i=>i.item_id===item.item_id);
    if(!old?.assistant_carcass?.row?.capGroup)continue;
    if(!item.assistant_carcass||['x','z','rotation','elevation_mm','width','depth','height'].some(k=>item[k]!==old[k])||
       old.item_id.includes(':trim-cap-')&&['body_variant_id','blank_grain','blank_edge_code','blank_edge_thickness_mm','blank_edge_overrides','blank_site_trim','production_note'].some(k=>JSON.stringify(item[k])!==JSON.stringify(old[k])))
      throw Error('Для изменения деталей общей закладной откройте «Шкафы вдоль стены» и разделите закладную.');
  }
  const ids=new Set(changed.map(it=>it.item_id));
  if(ids.size!==changed.length||changed.some(it=>!adapter.items.some(old=>old.item_id===it.item_id)))throw new Error('Состав проекта изменился. Повторите действие.');
  const next=fitKitchenTrims(resolveBlankBindings(adapter.items.map(it=>changed.find(x=>x.item_id===it.item_id)||it)),adapter.room);
  for(const it of next.filter(it=>ids.has(it.item_id)||it.blank_binding)){const error=adapter.validate(it,next);if(error)throw new Error(it.name+': '+error);}
  return next;
}
export function applyChanges(adapter,changed){
  const next=validateChanges(adapter,changed);
  adapter.state.items=fitSourceCornerStrips(adapter,next,changed).map(it=>adapter.persistent(it));adapter.notify();
}
export function replacement(source,draft,oldTemplate,newTemplate,keepDimensions=true,room){
  if(kitchenGroup(source)!==kitchenGroup(draft))throw new Error('Выберите модуль из той же группы: низ, верх или пеналы.');
  let next={...clone(draft),item_id:source.item_id,x:source.x,z:source.z,rotation:source.rotation};
  if(source.module_type==='wall_cabinet'&&(Number.isFinite(source.elevation_mm)||room))next.elevation_mm=elevation(source,room);
  for(const key of ['body_variant_id','front_variant_id','back_variant_id','plinthMaterialId','countertopMaterialId','production_note','doors_open'])
    if(Object.hasOwn(source,key))next[key]=clone(source[key]);
  if(newTemplate?.production?.vitrine||newTemplate?.production?.open_tall)next.front_variant_id=null;
  if(kitchenGroup(source)==='lower')for(const key of ['legHeightMm','base_height','rearServiceGapMm','countertopDepthMm','countertopStockLengthMm','countertopThicknessMm','countertopEnabled','countertopJoint','worktop_thickness'])
    if(Object.hasOwn(source,key))next[key]=source[key];
  next=normalizeKitchen(next);
  next=dimensionPatch(next,keepDimensions?{width:source.width,height:source.height,depth:source.depth}:{body_height:heights(draft).body_height});
  const gola=golaCountertop(source)||golaCountertop(next);
  if(gola){next.x=source.x;next.z=source.z;}
  next=rightAnchoredWidth(source,next);
  const n=rotateXZ(0,(next.depth-source.depth)/2+(gola?(kitchenSettings(next)?.rearServiceGapMm??0)-(kitchenSettings(source)?.rearServiceGapMm??0):tallRearExtension(next)-tallRearExtension(source)),source.rotation||0);next.x+=n.x;next.z+=n.z;
  const scale=isTallModule(next)?4:2;next.x=Math.round(next.x*scale)/scale;next.z=Math.round(next.z*scale)/scale;
  const baseName=oldTemplate?.itemName||oldTemplate?.catalogue_label||oldTemplate?.label||'';
  const suffix=baseName&&String(source.name).startsWith(baseName)?String(source.name).slice(baseName.length):null;
  if(suffix===null||suffix!==''&&!/^ \d+$/.test(suffix))next.name=source.name;
  else next.name=((newTemplate?.itemName||newTemplate?.catalogue_label||newTemplate?.label||draft.name)+suffix).slice(0,160);
  const oldParts=productionParts(source,oldTemplate)||[],newParts=productionParts(next,newTemplate)||[];
  next.part_materials=Object.fromEntries(Object.entries(source.part_materials||{}).filter(([key])=>{
    const a=oldParts.find(p=>p.key===key),b=newParts.find(p=>p.key===key);return a&&b&&a.role===b.role&&!a.optical_material&&!b.optical_material;
  }));
  if(oldTemplate?.production?.tall?.family==='appliance'&&newTemplate?.production?.tall?.family==='appliance'&&source.appliance_details)next.appliance_details=clone(source.appliance_details);
  return next;
}
