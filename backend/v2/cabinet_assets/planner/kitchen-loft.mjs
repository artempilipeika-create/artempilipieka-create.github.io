import {localPoint,worldPoint} from './blank-bindings.mjs';
import {cabinetPlacementItems} from './cabinet-actions.mjs';
import {kitchenTrimAnchor,kitchenTrimDatums} from './kitchen-trims.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {projectBackMount,rearProjection} from './panel-machining.mjs';
import {corniceHeight} from './kitchen-top-trims.mjs';

function onRoof(loft,left,right){
 if(loft.rotation!==left.rotation||Math.abs(loft.elevation_mm-left.bodyTop)>.5)return false;
 const at=localPoint(loft,left.rotation);
 return at.x+loft.width/2>left.x+.5&&at.x-loft.width/2<right.x-.5&&
  at.z+loft.depth/2>left.rear+.5&&at.z-loft.depth/2<left.front-.5;
}

export function kitchenLoftHosts(adapter,exclude){
 const {items,room}=adapter,groups=cabinetPlacementItems(items);
 const top=room.height-(adapter.state.kitchenParameters?.upperTop==='trim'?corniceHeight(adapter.state.kitchenParameters.upperTrim):0);
 return groups.flatMap(group=>{
  const meta=group.assistant_carcass;
  const isUpper=meta?meta.spec.kitchenModel?.startsWith('wall-')&&meta.spec.kitchenModel!=='wall-loft':
   group.module_type==='wall_cabinet';
  if(!isUpper||meta?.spec.surround?.upper||group.kitchenMezzanine)return [];
  const anchor=kitchenTrimAnchor(items,group.item_id);
  if(!anchor)return [];
  const left=kitchenTrimDatums(anchor,'left',items,room),right=kitchenTrimDatums(anchor,'right',items,room);
  if(groups.some(other=>other.item_id!==exclude&&other.assistant_carcass?.spec.kitchenModel==='wall-loft'&&onRoof(other,left,right)))return [];
  return [{id:group.item_id,name:group.name,left,right,clearance:Math.floor(top-left.bodyTop),backMount:meta?.spec.backMount??group.kitchenBackMount??null}];
 });
}

export function kitchenLoftSupport(adapter,loft){
 return kitchenLoftHosts(adapter,loft.item_id).find(({left,right})=>onRoof(loft,left,right));
}

export function kitchenLoftFields(fields,host,projection){
 const {left,right}=host,width=Math.floor(right.x-left.x);
 return {...fields,loftHost:host.id,width,height:Math.min(fields.height,host.clearance),
  depth:Math.round(left.front-left.rear-18+projection),elevation:Math.round(left.bodyTop),
  backMount:fields.workRules?.rear&&fields.workRules.rear.layout!=='module'?fields.backMount:fields.hanger==='84457'?null:
   ['63467','66754'].includes(fields.hanger)&&!(host.backMount?.kind==='groove'&&host.backMount.offset>=18)?
    projectBackMount('perimeter',18):host.backMount?{...host.backMount}:null,
  swing:width>600?'pair':fields.swing,handle:'none'};
}

export function kitchenLoftPosition(adapter,hostId,spec){
 const host=kitchenLoftHosts(adapter).find(h=>h.id===hostId);
 if(!host)throw Error('Выберите свободную крышу верхнего шкафа для антресоли.');
 const {left,right}=host,box=surroundLayout(spec);
 if(spec.width>right.x-left.x+.5)throw Error('Ширина антресоли превышает ширину крыши выбранного шкафа.');
 const wall=-(left.rotation%180?adapter.room.width:adapter.room.depth)/2;
 const rear=Math.max(left.rear,wall+rearProjection(spec));
 return {...worldPoint({x:(left.x+right.x)/2+box.centerX,z:rear+spec.depth/2+box.centerZ},left.rotation),
  rotation:left.rotation,elevation_mm:Math.round(left.bodyTop)};
}
