import {adjustableHeight,defaultFitting,fittingCatalogue as products,planFitting,planFittings,touchingStandardRod,horizontalLimits,oppositeFitting} from './wardrobe-fittings.mjs';
import {checkRodMounts} from './rod-mounts.mjs';
import {footHeight} from './plinth-options.mjs';
import {fittingSupport} from './fitting-installation.mjs';
export {fittingSupport};
import {planRods,rodRoom,sameRodCell} from './wardrobe-rods.mjs';

// The centreline of the 30 mm structural profile is measured on its outer
// contour, excluding the decorative insert. Geometry tests compare it with
// every shipped mesh. No part of this table specifies drilling coordinates.
export const fameAxisDrop=mount=>mount==='spanSide'?13.5:mount==='spanTop'?58:null;
// Older projects can have a whole mounting offset and a half-mm axis.
// Keep that position valid until the user actually changes the height.
export function fameAxisRange(limits,value){
 const drop=fameAxisDrop('spanSide'),min=(limits?.min??0)+drop,max=(limits?.max??3000)+drop;
 return Number.isInteger(value)?{min:Math.ceil(min),max:Math.floor(max),step:1}:{min,max,step:.5};
}
export function snapFameOffset(offset,limits){
 const drop=fameAxisDrop('spanSide'),wanted=Math.round(offset+drop);
 const {min,max}=fameAxisRange(limits,wanted);
 return min>max?limits.min:Math.min(max,Math.max(min,wanted))-drop;
}
export function fittingLimits(p,room){
 const [a,b]=p.bounds,[,y,z]=p.anchor,h=room.high-room.low,bottom=p.mount==='tray';
 return {
  min:adjustableHeight(p)?Math.max(0,Math.ceil((bottom?y-a[1]:b[1]-y)-.05)):0,
  max:adjustableHeight(p)?Math.min(3000,Math.floor(h-(bottom?b[1]-y:y-a[1])+.05)):0,
  near:Math.max(0,Math.ceil(b[2]-z-.05)),
  far:Math.min(1200,Math.floor(room.usableDepth+a[2]-z+.05))
 };
}

export function checkedFitting(spec,item,levels,parts,copy=false){
 const current=spec.fittings??[];
 if(copy&&current.length>=128)throw Error('В шкафу уже 128 механизмов.');
 const fittings=copy?[...current,item]:current.map(v=>v.id===item.id?item:v);
 const next={...spec,fittings},fit=planFittings(next,levels).find(v=>v.id===item.id);
 if(!fit)throw Error('Выберите установленный механизм.');
 if(spec.rods?.length&&touchingStandardRod(fit,planRods(next,levels)))throw Error('На этом месте установлена штанга. Измените отступ или высоту.');
 const labels=fittingSupport(fit,parts,spec);
 return {fittings,id:item.id,fit,item,labels};
}

export function checkFameMounts(spec,planned,rods,parts){
 if(parts?.length&&planned.some(v=>v.p.series==='FAME'))
  checkRodMounts(planned,rods,parts,(spec.elevation??0)+footHeight(spec));
}

// Changing handing may require another complete original. A span kit
// has no lateral adjustment. For a top or bottom mount the old distance
// from the left is applied from the right, even in a different opening.
export function reflectedFitting(spec,source,target,copy,levels,parts){
 const current=spec.fittings?.find(f=>f.id===source.id);
 if(!current)throw Error('Выберите установленный механизм.');
 const p=products[current.variant],pair=oppositeFitting(current.variant);
 if(!pair&&['left','right'].includes(p.mount))throw Error('Не найдена ответная модель для этой стороны.');
 const changed=defaultFitting(pair??current.variant,target);
 for(const key of ['offset','frontInset','travelMm','lockDepth','lockHeight','circuit'])
  if(current[key]!=null)changed[key]=current[key];
 if(!copy)changed.id=current.id;
 if(current.axisX!=null){
  const width=rodRoom(spec,changed,levels).width;
  changed.axisX=width-current.axisX;
 }
 if(sameRodCell(current,target)&&changed.variant===current.variant&&changed.axisX===current.axisX)
  throw Error('Положение симметрично. Выберите другой проём.');
 const result=checkedFitting(spec,changed,levels,parts,copy);
 const candidate={...spec,fittings:result.fittings};
 if(p.series==='FAME')checkFameMounts(spec,planFittings(candidate,levels),planRods(candidate,levels),parts);
 return result;
}

// Models of the same finish share a certified side holder. A switch of
// mount or stock length is always proposed, never silently applied.
function matchingFame(a,b){
 const ends=article=>Object.values(products).find(p=>p.article===article&&p.mount==='spanSide')?.components[0]?.sku;
 return a.series==='FAME'&&b.series==='FAME'&&!!ends(a.article)&&ends(a.article)===ends(b.article);
}
export function fittingPlacement(spec,source,target,request={},levels,parts){
 const {copy=false,axis=null,variant=source.variant}=request;
 const from=products[source.variant],p=products[variant];
 if(!p||!from||!spec.fittings?.some(f=>f.id===source.id))throw Error('Выберите установленную модель.');
 if(p!==from&&!matchingFame(p,from))throw Error('Для этого переноса выберите ту же отделку FAME.');
 if(source.lockHeight&&p.mount!==from.mount)throw Error('Для смены крепления снимите фиксацию высоты.');
 const item=defaultFitting(variant,target),room=rodRoom(spec,item,levels);
 if(!copy)item.id=source.id;
 if(from.mount===p.mount)item.offset=source.offset;
 for(const key of ['frontInset','lockHeight','lockDepth','axisX','travelMm'])if(source[key]!=null)item[key]=source[key];
 const range=horizontalLimits(p,room.width);
 if(range&&request.x!=null){
  if(!Number.isFinite(request.x)||range.max<range.min)throw Error('Проверьте ширину проёма и ось установки.');
  item.axisX=Math.max(range.min,Math.min(range.max,Math.round(request.x-room.left)));
 }
 if(source.circuit&&p.lightSystem)item.circuit=source.circuit;
 if(axis!=null&&!Number.isFinite(axis))throw Error('Проверьте высоту установки.');
 if(axis!=null&&adjustableHeight(p)&&!source.lockHeight){
  const limit=fittingLimits(p,room);
  if(limit.max<limit.min)throw Error('Недостаточно высоты для установки '+p.article+'.');
  const wanted=p.mount==='tray'?axis-room.low:room.high-axis;
  item.offset=p.mount==='spanSide'&&request.snapFameAxis?snapFameOffset(wanted,limit):
   Math.min(limit.max,Math.max(limit.min,Math.round(wanted)));
 }
 if(!copy&&source.lockHeight&&sameRodCell(source,target)&&axis!=null)
  throw Error('Сначала снимите фиксацию высоты.');
 return checkedFitting(spec,item,levels,parts,copy);
}
export function alternativeFame(spec,source,target,request,levels,parts){
 const from=products[source.variant];
 if(from?.series!=='FAME')return [];
 const candidates=[];
 for(const [variant,p] of Object.entries(products)){
  if(p===from||!matchingFame(from,p))continue;
  try{
   const row=fittingPlacement(spec,source,target,{...request,variant},levels,parts);
   candidates.push(row);
  }catch{ /* Only present complete, installable alternatives. */ }
 }
 return candidates.sort((a,b)=>a.fit.p.span[1]-b.fit.p.span[1]||Number(b.fit.p.mount===from.mount)-Number(a.fit.p.mount===from.mount));
}

export function occupiedHardware(spec,cell,levels){
 const room=rodRoom(spec,cell,levels),boxes=[];
 function add(article,start,end,travelMm){
  const [x,y,z]=start,[xx,yy,zz]=end;
  boxes.push({x:x-room.left,y:y-room.low,z:room.rear+room.usableDepth-zz,
    card:{article,width:xx-x,height:yy-y,depth:zz-z,...(travelMm?{travelMm}:{})}});
 }
 for(const v of spec.fittings??[])if(sameRodCell(v,cell)){
  const fit=planFitting(spec,v,levels);add(fit.p.article,...fit.box,v.travelMm);
 }
 for(const rod of planRods({...spec,rods:(spec.rods??[]).filter(r=>sameRodCell(r,cell))},levels)){
  const [bottom,top,back,front]=rod.product.bounds;
  add(rod.article,[room.left,rod.y+bottom,rod.z+back],[room.left+room.width,rod.y+top,rod.z+front]);
 }
 return boxes;
}
