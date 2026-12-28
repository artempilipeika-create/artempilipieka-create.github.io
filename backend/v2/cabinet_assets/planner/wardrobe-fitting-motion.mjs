import {adjustableHeight,defaultFitting,fittingCatalogue as products,isFittedRod,planFitting,planFittings,touchingStandardRod,horizontalLimits} from './wardrobe-fittings.mjs';
import {planRods,rodRoom,sameRodCell} from './wardrobe-rods.mjs';

// The centreline of the 30 mm structural profile is measured on its outer
// contour, excluding the decorative insert. Geometry tests compare it with
// every shipped mesh. No part of this table specifies drilling coordinates.
export const fameAxisDrop=mount=>mount==='spanSide'?13.5:mount==='spanTop'?58:null;
export function fittingLimits(p,room){
 const [a,b]=p.bounds,[,y,z]=p.anchor,h=room.high-room.low,bottom=p.mount==='tray';
 return {
  min:adjustableHeight(p)?Math.max(0,Math.ceil((bottom?y-a[1]:b[1]-y)-.05)):0,
  max:adjustableHeight(p)?Math.min(3000,Math.floor(h-(bottom?b[1]-y:y-a[1])+.05)):0,
  near:Math.max(0,Math.ceil(b[2]-z-.05)),
  far:Math.min(1200,Math.floor(room.usableDepth+a[2]-z+.05))
 };
}
export function fittingSupport(placed,parts,spec){
 if(!isFittedRod(placed))return [];
 const {p,room,box,host}=placed,top=p.mount==='spanTop';
 const intermediate=p.components.find(c=>c.name.includes('FAME/2'));
 const ends=p.components.find(c=>c.name.includes(top?'FAME/1':'FAME/3'));
 if(ends?.qty!==2||intermediate&&(!top||intermediate.qty!==1))
  throw Error('Для этой штанги не подтверждён комплект держателей.');
 const mounts=top?[host]:[room.lhs,room.rhs];
 const labels=mounts.map(key=>{
  const part=parts?.find(row=>row.key===key);
  if(!parts?.length)return key;
  if(!part)throw Error('Проверьте наличие опорной детали '+key+'.');
  const q=part.item,name=part.label??key;
  if(q.blank_axis!==(top?'horizontal':'side'))throw Error('Нужна опорная плита для '+ends.sku+'.');
  if(q.z-q.depth/2>box[0][2]+.05||q.z+q.depth/2<box[1][2]-.05)
   throw Error(name+' не перекрывает глубину держателя '+ends.sku+'. Измените отступ от переднего края.');
  if(top){
   // End holders occupy 12 mm each along the span. Check their centres
   // against the reduced shelf width, allowing the ordinary shelf reveal.
   const anchors=[room.left+6,room.left+room.width-6];
   if(intermediate)anchors.push(room.left+room.width/2);
   if(anchors.some(x=>x<q.x-q.width/2-.05||x>q.x+q.width/2+.05))
    throw Error(name+' не перекрывает все опоры комплекта FAME.');
  }else{
   const roof=parts.find(row=>row.key==='top')?.item;
   const base=roof&&spec?roof.elevation_mm-spec.height+spec.thickness:null;
   if(base!=null&&q.elevation_mm-base>box[0][1]+.05)
    throw Error('Держатель ниже опоры «'+name+'». Измените высоту.');
   if(base!=null&&q.elevation_mm+q.height-base<box[1][1]-.05)
    throw Error('Держатель выше опоры «'+name+'». Измените высоту.');
  }
  return name;
 });
 return labels;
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
  item.offset=Math.min(limit.max,Math.max(limit.min,Math.round(wanted)));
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
 function add(article,start,end){
  const [x,y,z]=start,[xx,yy,zz]=end;
  boxes.push({x:x-room.left,y:y-room.low,z:room.rear+room.usableDepth-zz,
    card:{article,width:xx-x,height:yy-y,depth:zz-z}});
 }
 for(const v of spec.fittings??[])if(sameRodCell(v,cell)){
  const fit=planFitting(spec,v,levels);add(fit.p.article,...fit.box);
 }
 for(const rod of planRods({...spec,rods:(spec.rods??[]).filter(r=>sameRodCell(r,cell))},levels)){
  const [bottom,top,back,front]=rod.product.bounds;
  add(rod.article,[room.left,rod.y+bottom,rod.z+back],[room.left+room.width,rod.y+top,rod.z+front]);
 }
 return boxes;
}
