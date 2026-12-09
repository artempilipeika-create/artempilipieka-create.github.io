import {DEFAULT_MATERIALS,elevation,mountedItems,sourceFrontProjection} from './furniture-core.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {surroundLayout,surroundParts,upperPush} from './wardrobe-surround.mjs';

export function stockMezzaninePlans(items,room){
 if(!items.some(it=>it.kitchenMezzanine))return [];
 return mountedItems(items).flatMap(it=>{
  if(it.module_type!=='wall_cabinet'||!it.kitchenMezzanine)return [];
  const {height,projection}=it.kitchenMezzanine,rotation=it.rotation??0;
  const s={recipe:'wall',width:it.width,height:it.height,depth:it.depth,thickness:18,elevation:elevation(it,room),
   kitchenMezzFront:sourceFrontProjection(it),back:true,backMount:it.kitchenBackMount,
   surround:{upper:{height,projection,divider:false,leaves:it.width>600||it.layout==='double'?2:1,side:'left',opening:'lift',push:upperPush()}}};
  const materials={name:it.name,bodyMaterialId:it.body_variant_id??DEFAULT_MATERIALS.body_variant_id,
   frontMaterialId:it.front_variant_id??DEFAULT_MATERIALS.front_variant_id,backMaterialId:it.back_variant_id??DEFAULT_MATERIALS.back_variant_id};
  return surroundParts(s,surroundLayout(s),it.item_id,materials).map(({key,item})=>{
   const pos=worldPoint(item,rotation);
   const production_note=key.startsWith('mezz-door-')?'Фасад открывается вверх. Присадка по выбранному газлифту.':'';
   return {item:{...item,x:it.x+pos.x,z:it.z+pos.z,rotation,edging:it.edging,production_note},tier:'wall',members:[it.item_id]};
  });
 });
}
