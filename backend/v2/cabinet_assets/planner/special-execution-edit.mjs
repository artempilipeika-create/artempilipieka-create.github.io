import {rotateXZ} from './furniture-core.mjs';
import {resolveBlankBindings} from './blank-bindings.mjs';
import {sceneCapacity} from './kitchen-workshop.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {buildSpecialExecution,specialExecutions} from './special-executions.mjs';

const parameters={
 'sink-u-drawer':{cutWidth:'cutout_width',cutDepth:'cutout_depth',cutOffset:'cutout_offset',guideLength:'guide_length'},
 'corner-mechanism':{side:'side',face:'facade_width',filler:'filler_width',clearance:'opening_clearance'},
 laundry:{machineHeight:'machine_height',machineWidth:'machine_width',washerDepth:'washer_closed_depth',
  dryerDepth:'dryer_closed_depth',washerOpenDepth:'washer_open_depth',dryerOpenDepth:'dryer_open_depth',serviceGap:'service_gap'},
};

export function savedExecution(item){
 const draft=item?.draft_execution,meta=item?.assistant_carcass;
 const solution=draft&&specialExecutions.find(entry=>entry.id===draft.kind);
 if(!solution||!meta)return null;
 const {width,height,depth}=meta.spec;
 const values={width,height,depth};
 for(const [key,field] of Object.entries(parameters[draft.kind]))if(draft[field]!=null)values[key]=draft[field];
 return {solution,values,meta};
}

const affectedByResize=['blank_machining','blank_hook','blank_edge_pull'];
const manualFields=part=>affectedByResize.filter(key=>Array.isArray(part[key])?part[key].length:part[key]);
const sameStock=(first,second)=>['blank_axis','blank_length_mm','blank_width_mm','blank_thickness_mm']
 .every(key=>first[key]===second[key]);

export function prepareExecutionEdit(adapter,groupId,values,selectedId){
 const original=adapter.items.filter(part=>part.assistant_carcass?.group_id===groupId);
 const saved=savedExecution(original[0]);
 if(!saved)throw Error('Выберите исходное исполнение заново.');
 if(original.some(part=>part.draft_execution?.kind!==saved.solution.id))
  throw Error('В группе есть детали другого исполнения. Проверьте состав модуля.');

 // Build at the origin and use the measured room only after restoring the module's actual position.
 const span=Math.max(adapter.room.width,adapter.room.depth);
 const staged={...adapter.state,room:{...adapter.room,width:span,depth:span,features:[]},items:[],plinths:[],production_note:''};
 let selection;
 const scratch=new StateAdapter({...adapter.bridge,state:()=>staged,projectId:()=>null,
  selected:()=>staged.items.find(part=>part.item_id===selection),select:id=>{selection=id;},refresh(){}});
 buildSpecialExecution(scratch,saved.solution,values);

 const generated=staged.items[0].assistant_carcass,origin=generated.position,position=saved.meta.position;
 const turn=(position.rotation-origin.rotation+360)%360;
 const ids=new Map(staged.items.map(part=>[part.item_id,groupId+part.item_id.slice(generated.group_id.length)]));
 const previous=new Map(original.map(part=>[part.item_id,part]));
 const retained=new Set(ids.values());
 const neighbors=adapter.items.filter(part=>!previous.has(part.item_id));
 const removed=new Set([...previous.keys()].filter(id=>!retained.has(id)));
 const supports=['left_id','right_id'];
 if(neighbors.some(part=>supports.some(key=>removed.has(part.blank_binding?.[key]))))
  throw Error('Одна из деталей эскиза связана с другим модулем. Снимите привязку перед изменением.');
 if([...removed].some(id=>previous.get(id).production_note||manualFields(previous.get(id)).length))
  throw Error('Изменение убирает деталь с заметкой или ручной обработкой. Сначала перенесите её параметры.');

 const metadata={...generated,group_id:groupId,name:saved.meta.name??generated.name,position:{...position}};
 const parts=staged.items.map(part=>{
  const id=ids.get(part.item_id),before=previous.get(id),offset=rotateXZ(part.x-origin.x,part.z-origin.z,turn);
  const next={...part,item_id:id,x:offset.x+position.x,z:offset.z+position.z,rotation:(part.rotation+turn)%360,
   elevation_mm:part.elevation_mm-origin.elevation_mm+position.elevation_mm,assistant_carcass:metadata};
  if(part.blank_binding){
   next.blank_binding={...part.blank_binding};
   for(const key of supports)if(ids.has(next.blank_binding[key]))next.blank_binding[key]=ids.get(next.blank_binding[key]);
  }
  if(before){
   next.name=before.name;
   if(before.production_note)next.production_note=before.production_note;
   if(before.edging)next.edging=before.edging;
   if(before.blank_thickness_mm===next.blank_thickness_mm&&before.body_variant_id)next.body_variant_id=before.body_variant_id;
   const manual=manualFields(before);
   if(manual.length&&!sameStock(before,next))throw Error('Деталь «'+before.name+'» имеет ручную обработку. Сверьте её перед изменением размера.');
   for(const key of manual)next[key]=before[key];
  }
  return next;
 });
 const start=adapter.items.findIndex(part=>previous.has(part.item_id));
 const items=resolveBlankBindings([...neighbors.slice(0,start),...parts,...neighbors.slice(start)]);
 if(!sceneCapacity(items))throw Error('В проекте достигнут предел количества деталей.');
 for(const part of items.filter(it=>retained.has(it.item_id)||supports.some(key=>retained.has(it.blank_binding?.[key])))){
  const error=adapter.validate(part,items);
  if(error)throw Error(part.name+' · '+error);
 }
 return {items,selectedId:retained.has(selectedId)?selectedId:ids.get(selection)};
}
