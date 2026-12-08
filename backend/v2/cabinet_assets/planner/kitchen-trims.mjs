import {blankItem,validateBlank} from './blanks-model.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {DEFAULT_MATERIALS,elevation,heights,kitchenGroup,mountedItems,placementError,sourceFrontProjection} from './furniture-core.mjs';
import {footHeight} from './plinth-options.mjs';
import {frontProjection} from './wardrobe-drawers.mjs';

export function kitchenTrimAnchorId(item){
  if(item?.kitchen_trim)return item.kitchen_trim.cabinet_id;
  if(item?.assistant_carcass?.spec.kitchenModel)return item.assistant_carcass.group_id;
  if(item&&kitchenGroup(item))return item.item_id;
  return null;
}

export function kitchenTrimAnchor(items,id){
  if(!id)return null;
  return items.find(it=>!it.kitchen_trim&&kitchenTrimAnchorId(it)===id)||null;
}

export function kitchenTrimDatums(anchor,side,items,room){
  const sign=side==='left'?-1:1,meta=anchor.assistant_carcass,s=meta?.spec;
  const rotation=meta?.position.rotation??anchor.rotation??0;
  let x,z,rear,front,y,height;
  if(s){
    const sidePanel=items.find(it=>it.item_id===meta.group_id+':'+side);
    const local=localPoint(sidePanel??meta.position,rotation);
    x=local.x+sign*(sidePanel?.width??s.width)/2;
    rear=local.z-(sidePanel?.depth??s.depth)/2;z=rear+s.depth;
    front=Math.max(z+frontProjection(s),...items.filter(it=>it.assistant_carcass?.group_id===meta.group_id&&it.blank_axis==='front')
      .map(it=>localPoint(it,rotation).z+it.depth/2));
    y=meta.position.elevation_mm+(s.feet?.article==='118779'?0:footHeight(s));
    height=s.height;
  }else{
    const current=anchor.module_type==='wall_cabinet'?mountedItems(items).find(it=>it.item_id===anchor.item_id):anchor;
    const local=localPoint(current,rotation),h=heights(current);
    x=local.x+sign*current.width/2;rear=local.z-current.depth/2;z=local.z+current.depth/2;
    front=z+sourceFrontProjection(current);
    y=elevation(current,room)+h.base_height;height=h.body_height;
  }
  const gap=(rotation%180?room.depth:room.width)/2-sign*x;
  return {x,z,rear,front,y,height,gap,sign,rotation};
}

function fittedTrim(item,anchor,items,room){
  const settings=item.kitchen_trim,wall=settings.mount==='wall',t=item.blank_thickness_mm;
  const datum=kitchenTrimDatums(anchor,settings.side,items,room);
  const partWidth=wall?(settings.width_mm??Math.floor(datum.gap*2)/2):Math.round(datum.z-datum.rear+settings.projection_mm);
  if(wall&&partWidth<40)throw Error('Для добора нужно не меньше 40 мм до стены.');
  const {x,z}=worldPoint({
    x:datum.x+datum.sign*(wall?partWidth:t)/2,
    z:wall?datum.front-t/2:datum.rear+partWidth/2
  },datum.rotation);
  const label=wall?'Добор до стены':'Торцевая планка',side=settings.side==='left'?'левая':'правая';
  return {
    ...item,
    ...blankItem({...item,name:label+' · '+side+' · '+(anchor.assistant_carcass?.name||anchor.name),
      x:Math.round(x*4)/4,z:Math.round(z*4)/4,rotation:datum.rotation,elevation_mm:Math.round(datum.y),
      blank_axis:wall?'front':'side',blank_length_mm:settings.height_mm??datum.height,blank_width_mm:partWidth,
    }),
    kitchen_trim:settings
  };
}

export function putKitchenTrim(adapter,settings,style={}){
  const items=adapter.items,anchor=kitchenTrimAnchor(items,settings.cabinet_id);
  if(!anchor)throw Error('Выберите кухонный модуль.');
  const saved=items.find(it=>it.kitchen_trim?.cabinet_id===settings.cabinet_id&&it.kitchen_trim.side===settings.side);
  const source=saved??{blank_thickness_mm:18,blank_edge_thickness_mm:1,blank_edge_code:'1111',
    body_variant_id:anchor.assistant_carcass?.spec.kitchenMaterials?.body??anchor.body_variant_id??DEFAULT_MATERIALS.body_variant_id};
  const item=fittedTrim({...source,...style,kitchen_trim:settings},anchor,items,adapter.room);
  const next=items.filter(it=>it.item_id!==item.item_id).concat(item);
  const error=adapter.validate(item,next);if(error)throw Error(error);
  return {item,next};
}

export function fitKitchenTrims(items,room){
  if(!items.some(it=>it.kitchen_trim))return items;
  const fitted=items.map(it=>{
    if(!it.kitchen_trim)return it;
    const anchor=kitchenTrimAnchor(items,it.kitchen_trim.cabinet_id);
    if(!anchor)return null;
    return fittedTrim(it,anchor,items,room);
  }).filter(Boolean);
  for(const item of fitted.filter(it=>it.kitchen_trim)){
    const error=validateBlank(item,room)||placementError(item,fitted,room);
    if(error)throw Error(item.name+' · '+error);
  }
  return fitted;
}

export function addRowTrim(adapter,id,side,width){
  if(!id||width===0)return;
  const {next}=putKitchenTrim(adapter,{cabinet_id:id,side,mount:'wall',width_mm:width,height_mm:null,projection_mm:0});
  adapter.state.items=next;
}
