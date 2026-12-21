import {updateBlank} from './blanks-model.mjs';

// Exact quarter turns keep millimetre coordinates free of floating point drift.
export function localPoint(item,rotation=0){
  const {x,z}=item;
  return rotation===90?{x:z,z:-x}:rotation===180?{x:-x,z:-z}:rotation===270?{x:-z,z:x}:{x,z};
}
export function worldPoint(point,rotation){return localPoint(point,(360-rotation)%360);}
// Depth shared by a shelf and its support, in the shelf's local coordinates.
export function shelfBearing(panel,host){
  const offset=localPoint(host,panel.rotation).z-localPoint(panel,panel.rotation).z;
  const rear=Math.max(-panel.depth/2,offset-host.depth/2);
  const front=Math.min(panel.depth/2,offset+host.depth/2);
  return {rear,front,depth:front-rear,mid:(front+rear)/2};
}
export function resolveBlankBindings(items,backMount,profile){
  const byId=new Map(items.map(it=>[it.item_id,it]));
  return items.map(item=>{
    const b=item.blank_binding;if(!b)return item;
    const fail=message=>{throw Error(item.name+': '+message);};
    if(item.module_type!=='blank'||item.blank_axis!=='horizontal')fail('Привязка доступна только горизонтальной полке.');
    const left=byId.get(b.left_id),right=byId.get(b.right_id);
    if(!left||!right||left===right||[left,right].some(it=>it.module_type!=='blank'||it.blank_axis!=='side'||it.blank_binding))
      fail('Выберите две разные боковые стойки.');
    if(left.rotation!==right.rotation||item.rotation!==left.rotation)fail('Полка и обе стойки должны иметь одинаковый поворот.');
    const kb=(item.assistant_carcass?.spec.kitchenKB??profile)?.mount==='bottom'&&item.item_id.endsWith(':bottom');
    const exact=v=>Math.abs(v*20-Math.round(v*20))<.00001;
    const mount=item.assistant_carcass?.spec.backMount??backMount;
    if(![b.gap_left_mm,b.gap_right_mm].every(v=>Number.isInteger(v)&&v>=0&&v<=100)||!Number.isFinite(b.depth_offset_mm)||!(kb?exact(b.depth_offset_mm):Number.isInteger(b.depth_offset_mm*(mount?.layout?4:2)))||Math.abs(b.depth_offset_mm)>1200)
      fail('Зазоры: целые мм от 0 до 100; смещение по глубине: шаг 0,5 мм.');
    const l=localPoint(left,left.rotation),r=localPoint(right,left.rotation);
    const start=l.x+left.width/2+b.gap_left_mm,end=r.x-right.width/2-b.gap_right_mm;
    const length=end-start,z=l.z+b.depth_offset_mm;
    const minLength=/:shelf-(?:dryer-(?:floor|[0-4])|(?:hood-floor|vent)-(?:left|right)(?:-\d+)?)$/.test(item.item_id)?80:100;
    if(!Number.isInteger(length)||length<minLength||length>3000)fail('Между стойками нет места для полки длиной '+minLength+'–3000 мм. Проверьте порядок стоек.');
    const front=z+item.depth/2;
    if(b.gola_setback_mm!=null&&(!b.gola_flush||![1,5].includes(b.gola_setback_mm)))fail('Проверьте отступ полки над Gola.');
    if(b.gola_flush){
      const prefix=item.item_id.slice(0,item.item_id.lastIndexOf(':')+1),side=byId.get(prefix+'left');
      if(!item.item_id.startsWith(prefix+'shelf-')||![left,right].every(i=>i.item_id.startsWith(prefix))||
          !side||side.rotation!==item.rotation||Math.abs(front+(b.gola_setback_mm??0)-localPoint(side,item.rotation).z-side.depth/2)>.001)
        fail('Проверьте отступ полки над Gola от переднего торца боковины.');
    }
    for(const [support,p] of [[left,l],[right,r]]){
      if(z-item.depth/2<p.z-support.depth/2-.00001||(!b.gola_flush&&front>p.z+support.depth/2||z-item.depth/2>=p.z+support.depth/2)||
        (item.elevation_mm||0)<(support.elevation_mm||0)||(item.elevation_mm||0)+item.height>(support.elevation_mm||0)+support.height)
        fail('Полка выходит за глубину или высоту опорной стойки.');
    }
    const position=worldPoint({x:(start+end)/2,z},left.rotation);
    // A cabinet keeps its wall datum when a 20.5 mm frame is exchanged for board.
    const grid=item.assistant_carcass||mount?4:2;
    if(kb?!exact(position.x)||!exact(position.z):!Number.isInteger(position.x*grid)||!Number.isInteger(position.z*grid))fail('Уточните положение полки с шагом '+(grid===4?'0,25':'0,5')+' мм.');
    return updateBlank(item,{blank_length_mm:length,...(kb?{x:Math.round(position.x*20)/20,z:Math.round(position.z*20)/20}:position)});
  });
}
export function assertRemovable(items,id){
  if(items.some(it=>it.blank_binding&&[it.blank_binding.left_id,it.blank_binding.right_id].includes(id)))
    throw Error('К стойке привязана полка. Сначала снимите привязку в разделе «Привязки и размеры».');
}
