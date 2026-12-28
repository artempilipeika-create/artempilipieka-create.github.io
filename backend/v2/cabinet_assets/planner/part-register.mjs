// The scene owns all data. The register keeps only transient presentation state.
import {blankEdgeCode,rotateXZ} from './furniture-core.mjs';
import {blankMaterialError,blankStockThickness,cuttingSize,edgeMeters} from './blanks-model.mjs';
import {cutTitles,edgeLabels} from './panel-machining.mjs';
import {openingTitles} from './panel-openings.mjs';
import {withTape,tapeIssue} from './panel-tapes.mjs';
export const categories={front:'Фасады',drawer:'Шуфляды',shelf:'Полки',divider:'Перегородки',back:'Задние стенки',toe:'Цоколи',trim:'Планки',body:'Корпус',other:'Остальные модули'};
export const colors={0:'#82928a',0.4:'#5e65bc',0.8:'#007e85',1:'#237446',2:'#c06809',3:'#ae4059'};
export const tapeColor=n=>colors[n]??'#5f4034';
export function productId(it){
 return new Set(it?.blank_plinth_run??it?.blank_cap_run).size>1?it.item_id:it?.assistant_carcass?.group_id||it?.kitchen_trim?.cabinet_id||it?.item_id;
}
export function category(it){
 const key=it.item_id.split(':').at(-1);
 if(/drawer-/.test(key)||it.drawer_kit)return 'drawer';
 if(/plinth/.test(key)||it.blank_plinth_run)return 'toe';
 if(/trim-|filler/.test(key)||it.kitchen_trim)return 'trim';
 if(/divider/.test(key))return 'divider';
 if(it.blank_shelf||/shelf-/.test(key))return 'shelf';
 if(it.blank_axis==='back')return 'back';
 if(it.blank_axis==='front')return 'front';
 return it.module_type==='blank'?'body':'other';
}
export const isPanel=it=>!!it&&it.module_type==='blank'&&!!it.blank_axis&&!it.blank_front_material&&!it.blank_front_frame&&!!it.blank_width_mm&&!!it.blank_length_mm;
export const edgeEditable=it=>isPanel(it)&&it.blank_thickness_mm>=10&&!(it.blank_shelf&&!it.blank_shelf.startsWith('board/'));
export function registerEdges(item){
 if(!isPanel(item))return null;
 const names=edgeLabels[item.blank_axis],code=blankEdgeCode(item),size=cuttingSize(item);
 if(!/^[01]{4}$/.test(code))return null;
 const t=item.blank_edge_thickness_mm??1;
 return {code,t,stock:[size.length,size.width],meters:edgeMeters(item),sides:[1,0,2,3].map((k,i)=>({name:names[k],t:code[i]==='1'?t:0}))};
}
export function edgeEdit(item,side,enabled,t){
 if(!edgeEditable(item))throw Error('Для этой детали ПВХ не назначается.');
 if(!Number.isInteger(side)||side<0||side>3)throw Error('Выберите торец.');
 const prev=registerEdges(item);
 if(!prev)throw Error('Нужно уточнить исходную кромку.');
 const code=[...prev.code];code[side]=enabled?'1':'0';
 const required=blankEdgeCode(item,'0000');
 if(!enabled&&(required[side]==='1'||item.blank_axis==='front'||category(item)==='toe'||item.blank_shelf?.startsWith('board/holder'))){
   throw Error('Торец «'+prev.sides[side].name+'» должен быть защищён. Проверьте пазы, четверти и правила оклейки этой детали.');
 }
 const thickness=enabled?Number(t??prev.t):prev.t;
 if(!Number.isFinite(thickness)||thickness<.4||thickness>3)throw Error('Выберите допустимую толщину ПВХ.');
 const changed={...item,blank_edge_code:code.join(''),blank_edge_thickness_mm:thickness};
 if(item.assistant_carcass){
   const flags=[...(item.blank_edge_overrides||'----')];flags[side]=code[side];
   changed.blank_edge_overrides=flags.join('');
 }
 if(!enabled)return withTape(changed,side,null);
 const conflict=tapeIssue(changed);if(conflict)throw Error(conflict);
 return changed;
}
export function operation(item,part){
 const list=[];
 if(item?.blank_site_trim)list.push('Подрезать по месту');
 if(item?.blank_install)list.push('Монтажная деталь у стены '+item.blank_install.wall.toUpperCase());
 for(const cut of item?.blank_machining??[])list.push(cut.lightSystem?'Подсветка':cutTitles[cut.kind]||'Выборка');
 for(const op of item?.blank_cutouts??[])list.push((openingTitles[op.kind]||'Сквозной вырез')+
   (op.r?' · R'+op.r:'')+(op.cutterDiameter?' · фреза Ø'+op.cutterDiameter+' мм':''));
 if(item?.blank_edge_pull)list.push('Профильная ручка');
 if(item?.blank_vent)list.push('Вентиляция');
 if(item?.blank_ceiling_step||item?.blank_plinth_notch)list.push('Ступень');
 if(part?.cuts?.length)list.push('По исходной модели');
 return [...new Set(list)].join(', ')||'Без выборок';
}
export function rename(item,name,note,prefix=''){
 name=name.trim();prefix=prefix.trim();note=note.trim();
 if(!name)throw Error('Введите название детали.');
 if(prefix&&!name.startsWith(prefix+' · '))name=prefix+' · '+name;
 if(name.length>160||note.length>2000)throw Error('Укоротите название или примечание для цеха.');
 return {...item,name,production_note:note};
}
export function replaceDecor(items,productIds,source,material){
 if(!source||!material?.variant_id||String(source)===String(material.variant_id))throw Error('Выберите другой декор.');
 const selected=new Set(productIds),out=[];
 for(const item of items){
   if(!selected.has(productId(item))||!isPanel(item)||String(item.body_variant_id??'')!==String(source))continue;
   if(blankStockThickness(item)!==Number(material.thickness))throw Error('Сохраните толщину исходного материала.');
   const error=blankMaterialError(item,material);
   if(error)throw Error(error);
   out.push({...item,body_variant_id:material.variant_id});
 }
 if(!out.length)throw Error('Среди выбранных изделий нет таких деталей.');
 return out;
}
export function estimateScene(scene,items,material){
 const byId=new Map(items.map(item=>[item.item_id,item]));
 const parts=scene.items.map(item=>byId.has(item.item_id)?{...item,body_variant_id:material.variant_id}:item);
 if(items.some(item=>!scene.items.some(it=>it.item_id===item.item_id)))throw Error('Проект изменился. Обновите список деталей.');
 return {...scene,items:parts,body_variant_id:parts[0]?.body_variant_id,
   materialIdentities:{...scene.materialIdentities,[material.variant_id]:{materialId:material.material_id??null,article:material.article??null,manufacturer:material.manufacturer??null}}};
}
export function elevationRects(parts){
 const rects=parts.filter(it=>it.width>0&&it.height>0).map(it=>{
  const {x}=rotateXZ(it.x,it.z,-(it.rotation||0)+360);
  return {id:it.item_id,x:x-it.width/2,y:-(it.elevation_mm??0)-it.height,w:it.width,h:it.height,it};
 });
 if(!rects.length)return null;
 const x=Math.min(...rects.map(r=>r.x)),y=Math.min(...rects.map(r=>r.y));
 const w=Math.max(...rects.map(r=>r.x+r.w))-x,h=Math.max(...rects.map(r=>r.y+r.h))-y;
 return {rects:rects.sort((a,b)=>b.w*b.h-a.w*a.h),x,y,w,h};
}
export function enclosed(rects,start,end){
 const x=Math.min(start.x,end.x),y=Math.min(start.y,end.y),right=Math.max(start.x,end.x),bottom=Math.max(start.y,end.y);
 return rects.filter(r=>r.x>=x&&r.y>=y&&r.x+r.w<=right&&r.y+r.h<=bottom).map(r=>r.id);
}
export function groupRows(rows,sort){
 const map=new Map();
 for(const r of rows){
   const key=sort==='product'?r.owner:sort==='material'?r.material:sort==='thickness'?r.thickness?String(r.thickness)+' мм':'Уточнить':sort==='operation'?r.operation:'';
   if(!map.has(key))map.set(key,[]);
   map.get(key).push(r);
 }
 return [...map.entries()];
}
