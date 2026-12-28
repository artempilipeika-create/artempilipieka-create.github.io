import products from './wardrobe-fittings.json' with {type:'json'};
import {fittingSupport,verifiedInstallation} from './fitting-installation.mjs';
import {checkRodMounts} from './rod-mounts.mjs';
import {bridgeTag} from './wardrobe-hardware-bays.mjs';
import {rodRoom,sameRodCell,planRods,rodDatum} from './wardrobe-rods.mjs';
import {splitAt,splitKey} from './wardrobe-layout.mjs';
import {installedShelfLevels} from './wardrobe-gola-shelves.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

export {products as fittingCatalogue};
export const isFittedRod=item=>products[item.variant]?.category==='rods';
// Use only complete, native top-mounted kits. The short tube's catalogue
// span determines when to suggest a longer kit, not an assumed load rating.
export function supportedFame(spec,cell,levels){
 const {width}=rodRoom(spec,cell,levels);
 try{faceOfOpening(spec,cell,true,rodRoom(spec,cell,levels));}catch{return [];}
 const keys=Object.keys(products).filter(k=>products[k].series==='FAME'&&products[k].mount==='spanTop');
 return keys.filter(k=>{
  const p=products[k];
  if(!p.components?.some(c=>c.name.includes('FAME/2'))||width<p.span[0]||width>p.span[1])return false;
  const ends=p.components.find(c=>c.name.includes('FAME/1'));
  return ends&&keys.some(other=>{
   const short=products[other];
   return short.span[1]<width&&short.components.some(c=>c.sku===ends.sku);
  });
 });
}
export const adjustableHeight=p=>['tray','left','right','lift','spanSide'].includes(p.mount);
export const slidesStraight=p=>['hangers','ties','trousers','trays'].includes(p.category);
export function horizontalLimits(p,width){
 if(p.span||!['top','bottom'].includes(p.mount))return null;
 const [a,b]=p.bounds;
 return {min:Math.max(0,Math.ceil(p.anchor[0]-a[0]-.05)),max:Math.floor(width+p.anchor[0]-b[0]+.05)};
}
// Only catalogue entries with a verified counterpart may change handing.
// Each side has its own source fragment and drilling.
export const oppositeFitting=key=>({'115591':'115592','115592':'115591','115593':'115594','115594':'115593','115595':'115596','115596':'115595',
 '113941-left':'113941-right','113941-right':'113941-left'})[key];
export function fittingTransfer(s,item,target,action,levels){
 const current=s.fittings??[],source=current.find(f=>f.id===item.id);
 if(!['add','copy','move','mirror'].includes(action)||action!=='add'&&!source)throw Error('Выберите установленный механизм.');
 if((action==='add'||action==='copy')&&current.length>=128)throw Error('В шкафу уже 128 механизмов.');
 const key=action==='mirror'?oppositeFitting(source.variant):item.variant;
 if(!key||!products[key])throw Error('Для этой модели нет парного артикула.');
 const cell=action==='mirror'?source:target;
 const next=defaultFitting(key,cell);
 if(action==='add'&&item.travelMm!=null)next.travelMm=item.travelMm;
 if(action!=='add'){
  next.offset=source.offset;
  if(source.frontInset!=null)next.frontInset=source.frontInset;
  for(const key of ['axisX','travelMm'])if(source[key]!=null)next[key]=source[key];
  for(const field of ['lockHeight','lockDepth'])if(source[field])next[field]=true;
  if(source.circuit&&products[key].lightSystem)next.circuit=source.circuit;
  if(action!=='copy')next.id=source.id;
 }
 const fittings=action==='add'||action==='copy'?[...current,next]:current.map(p=>p.id===item.id?next:p);
 const candidate={...s,fittings};
 const installed=planFittings(candidate,levels).find(f=>f.id===next.id);
 if(s.rods?.length&&touchingStandardRod(installed,planRods(candidate,levels)))throw Error('Механизм пересекает штангу. Проверьте положение или выберите другую нишу.');
 return {fittings,id:next.id};
}
const centredDepth=p=>['spanTop','spanSide','lift'].includes(p.mount);
export function defaultFitting(key,cell){
 const p=products[key],offset=['left','right','spanSide'].includes(p.mount)?100:p.mount==='tray'?70:0;
 return {id:crypto.randomUUID(),variant:key,section:cell.section,level:cell.level,
   ...(cell.column!=null?{column:cell.column,opening:cell.opening??0,...bridgeTag(cell)}:{}),offset};
}
function faceOfOpening(spec,f,top,room){
 const zone=splitAt(spec,f.section,f.level);
 if(zone&&!f.bridge&&f.column!=null){
   const column=room.columnBoard??zone.columns[f.column],shelf=top?f.opening:f.opening-1;
   if(shelf>=0&&shelf<column.gaps.length-1){
     if(column.choices?.[shelf]&&!column.choices[shelf].startsWith('board/'))throw Error('Для крепления нужна полка из плиты.');
     return 'shelf-'+splitKey(zone)+'-'+(f.nested??f.column)+'-'+shelf;
   }
 }
 const mount=top?room.topMount:room.bottomMount;
 if(mount)return mount;
 const index=top?f.level:f.level-1;
 if(index>=0&&index<(spec.sectionShelves?.[f.section]??spec.shelves)){
   const choice=spec.shelfChoices?.[f.section]?.[index];
   if(choice&&!choice.startsWith('board/'))throw Error('Для крепления нужна полка из плиты.');
   return 'shelf-'+f.section+'-'+index;
 }
 if(!top&&(spec.bottomFit??spec.bottom)==='none')throw Error('Для гладильной доски нужно дно или полка из плиты.');
 if(top&&!['inset','overlay',undefined].includes(spec.topFit??spec.top))throw Error('Для верхнего крепления нужна сплошная крыша или полка.');
 return top?'top':'bottom';
}
export function planFitting(spec,f,levels){
 const p=products[f.variant];
 if(!p||p.mount==='door')throw Error('Выберите фурнитуру для ниши.');
 const room=rodRoom(spec,f,levels),[lo,hi]=p.bounds,[ax,ay,az]=p.anchor;
 const m=p.mount,span=Boolean(p.span);
 if(span&&(room.width<p.span[0]||room.width>p.span[1])){
   const offer=p.series==='FAME'&&supportedFame(spec,f,levels).length?' Выберите под полкой комплект с проходным держателем FAME/2.':'';
   throw Error(p.series+' · ширина ниши должна быть '+p.span.join('–')+' мм. Сейчас '+room.width+' мм.'+offer);
 }
 const limits=horizontalLimits(p,room.width);
 if(f.axisX!=null&&(!limits||!Number.isInteger(f.axisX)||f.axisX<limits.min||f.axisX>limits.max))
  throw Error(limits?'Ось от левого края ниши должна быть от '+limits.min+' до '+limits.max+' мм.':'Положение по ширине задано креплением.');
 if(f.travelMm!=null&&(!slidesStraight(p)||!Number.isInteger(f.travelMm)||f.travelMm<1||f.travelMm>3000))
  throw Error('Для выдвижной модели введите ход от 1 до 3000 мм.');
 const x=span||m==='left'?room.left:m==='right'?room.left+room.width:room.left+(f.axisX??room.width/2);
 const off=f.offset??0,upper=m!=='bottom'&&m!=='tray',y=upper?room.high-off:room.low+off;
 if(off&&!adjustableHeight(p))throw Error('Высота крепления задана опорной панелью.');
 const setDepth=f.frontInset??(centredDepth(p)?Math.round(room.usableDepth/2):0);
 const z=room.rear+room.usableDepth-setDepth;
 const box=[[x+lo[0]-ax,y+lo[1]-ay,z+lo[2]-az],[x+hi[0]-ax+(span?room.width-p.reference:0),y+hi[1]-ay,z+hi[2]-az]];
 const eps=.05;
 if(box[0][0]<room.left-eps||box[1][0]>room.left+room.width+eps)throw Error('Для этой модели нужна ширина в свету от '+Math.ceil(hi[0]-lo[0])+' мм. Сейчас '+room.width+' мм.');
 if(box[0][1]<room.low-eps||box[1][1]>room.high+eps)throw Error('Механизм выходит за высоту ниши. Измените высоту установки или выберите другой проём.');
 if(box[0][2]<room.rear-eps||box[1][2]>room.rear+room.usableDepth+eps)throw Error('Механизм выходит за глубину ниши. Доступно '+room.usableDepth+' мм, глубина модели '+Math.ceil(hi[2]-lo[2])+' мм.');
 let host=room.lhs,joined=room.rhs;
 if(['top','spanTop','bottom'].includes(m)){host=faceOfOpening(spec,f,m!=='bottom',room);joined=m==='spanTop'?room.lhs:host;}
 else if(m==='left'||m==='right')host=joined=m==='left'?room.lhs:room.rhs;
 return {...f,p,x,y,z,box,host,joined,width:room.width,depth:setDepth,room};
}
export function planFittings(spec,levels){
 const planned=(spec.fittings??[]).map(f=>planFitting(spec,f,levels));
 for(let i=0;i<planned.length;i++)for(let j=0;j<i;j++){
   const a=planned[i],b=planned[j];
   if(a.section===b.section&&[0,1,2].every(k=>Math.min(a.box[1][k],b.box[1][k])-Math.max(a.box[0][k],b.box[0][k])>.5))
     throw Error('В одной нише пересекаются '+a.p.article+' и '+b.p.article+'. Измените отступ или выберите другую нишу.');
 }
 return planned;
}
export function touchingStandardRod(fitting,rods){
 const [low,high]=fitting.box;
 return rods.find(r=>{
   if(!sameRodCell(r,fitting))return false;
   const [bottom,top,back,front]=r.product.bounds;
   return r.y+top>low[1]&&r.y+bottom<high[1]&&r.z+front>low[2]&&r.z+back<high[2];
 });
}
// A measured stroke projects the full outer envelope. This is a conservative
// clearance check, independent of production hardware or machining.
export function travelCheck(fit,fittings,rods,clearance){
 if(!slidesStraight(fit.p))return null;
 const [lo,hi]=fit.box;
 const front=fit.room.rear+fit.room.usableDepth;
 const obstacles=[];
 function consider(article,a,b){
  if([0,1].every(k=>Math.min(hi[k],b[k])-Math.max(lo[k],a[k])>.05)&&a[2]>=hi[2]-.05){
   obstacles.push({article,gap:Math.max(0,a[2]-hi[2])});
  }
 }
 for(const other of fittings)if(other.id!==fit.id)consider(other.p.article,...other.box);
 for(const r of rods){
  const [bottom,top,back,ahead]=r.product.bounds;
  consider(r.article,[r.left,r.y+bottom,r.z+back],[r.left+r.width,r.y+top,r.z+ahead]);
 }
 const nearest=obstacles.sort((a,b)=>a.gap-b.gap)[0];
 const travel=fit.travelMm,needed=travel?Math.max(0,Math.ceil(hi[2]+travel-front)):null;
 const warnings=[];
 if(nearest&&(!travel||travel>nearest.gap+.05))
  warnings.push('На пути AKS '+nearest.article+' · до него '+Math.floor(nearest.gap)+' мм.');
 if(needed!=null&&clearance!=null&&needed>clearance)
  warnings.push('Для полного хода не хватает '+(needed-clearance)+' мм перед нишей.');
 return {needed,nearest,warnings};
}
export function panelFittings(it,items=[]){
 const meta=it.assistant_carcass;
 if(!meta?.spec.fittings?.length||it.item_id!==meta.group_id+':top')return [];
 const {x,z}=rodDatum(it,{fitting:true});
 const plans=planFittings(meta.spec,installedShelfLevels(items,meta.group_id));
 // Display geometry is relative to the top board. Only a fitted top over
 // unequal side gauges has a lateral shift from the case centre.
 if(!x&&!z)return plans;
 return plans.map(f=>({...f,x:f.x-x,z:f.z-z,room:{...f.room,left:f.room.left-x,rear:f.room.rear-z},
   box:f.box.map(([a,b,c])=>[a-x,b,c-z])}));
}
export function nativeFittings(items){
 const byId=new Map(items.map(i=>[i.item_id,i])),out=[];
 const groups=new Set(items.flatMap(it=>it.assistant_carcass?.spec?.fittings?.length?[it.assistant_carcass.group_id]:[]));
 for(const id of groups)if(!byId.get(id+':top')?.assistant_carcass?.spec?.fittings?.length)
  throw Error('Не найдена несущая деталь шкафа с фурнитурой. Проверьте сборку.');
 for(const top of items){
   const meta=top.assistant_carcass;if(!meta||!groups.has(meta.group_id)||top.item_id!==meta.group_id+':top')continue;
   const rotation=top.rotation??0,center=localPoint(top,rotation),datum=rodDatum(top,{fitting:true}),bottom=top.elevation_mm-datum.y;
   center.x-=datum.x;center.z-=datum.z;
   const levels=installedShelfLevels(items,meta.group_id),planned=planFittings(meta.spec,levels);
   const supports=items.filter(it=>it.assistant_carcass?.group_id===meta.group_id).map(item=>{
    const local=localPoint(item,rotation);
    return {key:item.item_id.slice(meta.group_id.length+1),label:item.name,item:{...item,x:local.x-center.x,z:local.z-center.z}};
   });
   for(const f of planned){
     const host=byId.get(meta.group_id+':'+f.host),joined=byId.get(meta.group_id+':'+f.joined);
     if(!host||!joined||host.rotation!==rotation||joined.rotation!==rotation)throw Error('Проверьте опорные детали для '+f.p.name+'.');
     const p=f.p,source=verifiedInstallation(f);
     fittingSupport(f,supports,meta.spec);
     out.push({name:p.name,article:p.article,wardrobe_fitting:f.variant,fitting_id:f.id,source_file:source.file,source_sha256:source.sha,
       host_blank_id:host.item_id,joined_panel_id:joined.item_id,...(p.span?{span_mm:f.width}:{}),rotation,
       position:{...worldPoint({x:center.x+f.x,z:center.z+f.z},rotation),y:bottom+f.y}});
   }
   if(planned.some(v=>v.p.series==='FAME'))checkRodMounts(planned,planRods(meta.spec,levels),supports,bottom);
 }
 return out;
}
