import {localPoint,worldPoint} from './blank-bindings.mjs';
import {sinkPlan,sinkTypes,sinkMeasureMessage} from './sink-drawer.mjs';

export function includeSinkDrawers(items,resolve,rows,suppress){
 const groups=new Map();
 for(const it of items){
  const g=it.assistant_carcass;
  if(g?.spec?.sinkDrawer)groups.set(g.group_id,g.spec);
 }
 for(const [id,s] of groups){
  if(!s.sinkDrawer.measured)throw Error(sinkMeasureMessage);
  const plan=sinkPlan(s),prefix=id+':',parts=new Map(items.filter(i=>i.assistant_carcass?.group_id===id)
    .map(i=>[i.item_id.slice(prefix.length),i]));
  const face=parts.get('basket-face-1'),rotation=face?.rotation??0;
  const fail=()=>{throw Error('Пересоберите ящик Blum под мойку. Размеры или положение деталей изменились.');};
  if(!face||face.width!==s.width-3||face.depth!==18||face.height!==plan.high-plan.low||
    [...parts.keys()].filter(k=>k.startsWith('sink-')).length!==plan.boards.length)fail();
  const stock=plan.stock??16,gap=plan.frontGap??0;
  const front=localPoint(face,rotation),bottom=parts.get('bottom'),y=face.elevation_mm-plan.low;
  const near=(a,b)=>Math.abs(a-b)<.01;
  if(!bottom||!near(front.x,localPoint(bottom,rotation).x)||!near(front.z-9-gap-s.depth/2,localPoint(bottom,rotation).z)||!near(y,bottom.elevation_mm))fail();
  for(const b of plan.boards){
   const part=parts.get(b.key);
   if(!part||part.blank_axis!==b.axis||part.blank_length_mm!==b.w||part.blank_width_mm!==b.h||
     part.blank_thickness_mm!==stock||(part.rotation??0)!==rotation||!near(part.elevation_mm,y+b.y))fail();
   const pos=localPoint(part,rotation);
   if(!near(pos.x,front.x+b.x)||!near(pos.z,front.z-9-gap-s.depth/2+b.z))fail();
   suppress.add(part.item_id);
  }
  for(const {code,source:kit,x,width,keys} of plan.kits){
   const [w,h,d]=kit.frame,panels=keys.map(k=>parts.get(k));
   const material=panels.map(p=>resolve(p.body_variant_id));
   if(material.some(m=>Number(m?.thickness)!==stock))throw Error('Выберите ЛДСП '+stock+' мм для шуфляды под мойку.');
   const kinds=keys.map(k=>k==='sink-base'||k.endsWith('-bottom')?'bottom':'rear');
   if(kinds.some((k,i)=>panels[i].body_variant_id!==panels[kinds.indexOf(k)].body_variant_id))
    throw Error('Для парных деталей одной сборки под мойку выберите одинаковое ЛДСП.');
   const [floor,rear]=material;
   rows.push({
    name:sinkTypes[s.sinkDrawer.model]+' · '+kit.length+' мм',sink_kit:code,
    ...(keys.length?{blank_item_id:panels[0].item_id,sink_parts:Object.fromEntries(keys.map(k=>[k,prefix+k])),
      material_assignments:{body:floor,drawer:floor},metal_drawer_materials:{bottom:floor,rear}}:{host_blank_id:face.item_id}),
    source_file:kit.source,source_sha256:kit.sha,source_default:{width:w,height:h,depth:d},
    target:{width,height:h,depth:d},position:{...worldPoint({x:front.x+x,z:front.z-9+5},rotation),y:y+plan.origin},
    rotation,elastic_resize:true,production_note:[kit.article?kit.article+' · стойки от торца '+kit.pilots.map(n=>n-gap).join(', ')+' мм · оси фасада от базы ящика '+kit.face.join(', ')+' мм'+(gap?' · TIP-ON, зазор 2,5 мм, сверить массу и синхронизацию':'')+(stock===18?' · четыре четверти по образцу':''):'',...panels.map(p=>p.production_note),plan.cut?
     'П-образный вырез от заднего края по центру '+plan.cut.cutout_width+' × '+plan.cut.cutout_depth+' мм.':''].filter(Boolean).join('\n')
   });
  }
 }
}
