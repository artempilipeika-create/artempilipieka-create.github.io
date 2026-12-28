import {floorSide,plinthPanel,plinthFoot} from './plinth-options.mjs';
import {localPoint} from './blank-bindings.mjs';

export const toeRadius=5,behindToe=1;
const exact=(x,y)=>Math.abs(x-y)<.001;
const mm=x=>Math.round(x*1000)/1000;
export const rowWardrobe=s=>!!s&&!s.kitchenModel&&!s.desk&&!s.coupeMS161&&['shelves','divided'].includes(s.recipe);
export const rowToeMode=it=>rowWardrobe(it.assistant_carcass?.spec)?it.assistant_carcass.row?.plinth:null;
export function toeNotch(s){
 const toe=plinthPanel(s),leg=plinthFoot(s);
 if(!toe||!leg)throw Error('Для общего цоколя выберите накладные опоры под цоколь.');
 const back=s.depth/2-toe.z+s.thickness/2;
 const depth=mm(back+behindToe),height=leg.height,radius=toeRadius;
 // Corner of the real board is measured relative to the inside arc centre.
 const dx=Math.max(0,radius-(depth-back)),dy=Math.max(0,radius-(height-toe.height));
 if(dx*dx+dy*dy>radius*radius||depth>=s.depth||depth<=radius||height<=radius)
  throw Error('Верхний угол цоколя не проходит в вырезе R5.');
 return {depth,height,radius};
}
export function toeNotchNote(it){
 const n=it.blank_plinth_notch;
 return n?'Цоколь ряда · вырез спереди снизу '+n.depth+' × '+n.height+' мм (глубина × высота), R'+n.radius+' · 1 мм за планкой.':'';
}

// Local X in the outline runs from rear to front. Reuse all upper cuts and their PVC designations.
export function notchOutline(outline,width,cut){
 if(!cut)return outline;
 const {depth:d,height:h,radius:r}=cut,x=width-d;
 const [base,front,...rest]=outline;
 if(r!==toeRadius||x<=0||d<=r||h<=r||!base.line||!front?.line||base.line[2]!==width||
   front.line[0]!==width||front.line[1]!==0||front.line[3]<=h)throw Error('Вырез под цоколь пересекает другую обработку стойки.');
 const m=r*(1-Math.SQRT1_2);
 return [{line:[0,0,x,0],edge:2},{line:[x,0,x,h-r],edge:0},
  {arc:[x,h-r,x+m,h-m,x+r,h],edge:0},{line:[x+r,h,width,h],edge:2},
  {line:[width,h,...front.line.slice(2)],edge:0},...rest];
}

// Stock dimensions are panel coordinates. An explicit cross-grain blank
// consumes the short dimension along the run. Both sheet edges lose 10 mm.
export function toeStockLimit(material,axis='length',height=0){
 const across=axis==='width';
 const along=Number(material?.[across?'width':'length']),cross=Number(material?.[across?'length':'width']);
 if(cross>0&&height>cross-20)throw Error('Высота цоколя не помещается на лист после обрезки по 10 мм.');
 if(along>0&&along<120)throw Error('Недостаточная длина листа для общей планки цоколя.');
 if(across&&!(along>0))throw Error('Для поперечного направления текстуры укажите материал с шириной листа.');
 return along>0?Math.min(2780,Math.floor(along)-20):2780;
}
export function linkSegments(segments,limit=2780,strict=false,breaks=new Set()){
 // Each interval comes from an individual, uncut board. Extend only through touching, internal posts.
 const cuts=new Map(),pieces=[],links=[];
 const sorted=[...segments].sort((a,b)=>a.lo-b.lo);
 const reason=(a,b)=>{
  if(a.trim||b.trim){
   if(a.rotation!==b.rotation||!exact(a.floor,b.floor)||a.height!==b.height)return 'Выровняйте высоту и уровень фальшпланок.';
   if(a.material!==b.material||a.pvc!==b.pvc)return 'У фальшпланок разные материал, схема, кромка или текстура.';
   if(!exact(a.z,b.z)||a.thickness!==b.thickness)return 'Выровняйте лицевые плоскости фальшпланок.';
   if(!exact(a.hi,b.lo))return 'Между фальшпланками есть зазор или наложение. Проверьте боковые отступы.';
   return '';
  }
  if(a.cap||b.cap){
   if(a.rotation!==b.rotation||!exact(a.floor,b.floor)||a.height!==b.height) return 'Не совпадает высота закладных. Выровняйте верх шкафов.';
   if(a.material!==b.material||a.pvc!==b.pvc)return 'У закладных различаются конструкция, материал, кромка или текстура.';
   if(!exact(a.z,b.z)||a.thickness!==b.thickness)return 'Проверьте глубину закладных и отступ от фасада.';
   if(!exact(a.hi,b.lo))return 'Между закладными есть зазор или наложение. Проверьте боковые планки и отступы.';
   return '';
  }
  if(a.rotation!==b.rotation||!exact(a.floor,b.floor)||a.height!==b.height)return 'Разные уровни или высоты цоколя.';
  if(!exact(a.z,b.z)||a.thickness!==b.thickness)return 'Не совпадает линия цоколя. Проверьте глубину шкафов и отступ передних опор.';
  if(a.material!==b.material||a.pvc!==b.pvc)return 'У планок разный материал или толщина кромки.';
  if((a.grain??'length')!==(b.grain??'length'))return 'У планок разное направление текстуры.';
  if(a.spec.surround?.right||b.spec.surround?.left)return 'На стыке есть боковая планка. Для прохода цоколя оставьте доборы только снаружи ряда.';
  if(!exact(a.hi+a.right,b.lo-b.left))return 'Между шкафами есть зазор или наложение.';
  return '';
 };
 for(const [i,s] of sorted.entries()){
  const a=sorted[i-1];
  if(a){
   const issue=reason(a,s);
   if(issue&&strict)throw Error('Стык '+i+'–'+(i+1)+' · '+issue);
   links.push(!issue);
   if(!issue){
    for(const [e,k] of [[a,'right'],[s,'left']]){
     if(!e[k])continue;
     if(e.spec.gluedPanels?.includes(k))throw Error('Для выреза под цоколь нужна одинарная стойка.');
     cuts.set(e.id+':'+k,toeNotch(e.spec));
    }
   }
  }
 }
 for(const [i,s] of sorted.entries()){
  const lo=mm(s.lo-(links[i-1]?s.left:0)),hi=mm(s.hi+(links[i]?s.right:0)),prev=pieces.at(-1);
  if(hi-lo>limit)throw Error('Планка одного шкафа длиннее доступной заготовки '+limit+' мм.');
  if(prev&&links[i-1]&&!breaks.has(sorted[i-1].id)&&hi-prev.lo<=limit+.001){prev.hi=hi;prev.ids.push(s.id);}
  else pieces.push({lo,hi,ids:[s.id]});
 }
 return {cuts,pieces,segments:sorted,links,limit};
}
export function toeSegment(id,s,lo,z,rotation,floor,material,pvc,grain='length'){
 const p=plinthPanel(s);
 if(!rowWardrobe(s)||!p)throw Error('Для всех шкафов ряда выберите накладные опоры под цоколь.');
 if(s.feet.toeMode==='sections')throw Error('Для общего цоколя сначала выберите сплошную переднюю планку у каждого шкафа.');
 return {id,spec:s,lo,hi:lo+p.width,z,rotation,floor,height:p.height,thickness:s.thickness,material,pvc,grain,
  left:floorSide(s,'left')?s.thickness:0,right:floorSide(s,'right')?s.thickness:0};
}

export function mergeRowToes(items,span,automatic){
 if(!items.some(it=>rowToeMode(it)==='shared'))return items;
 const groups=new Map(),byId=new Map(items.map(p=>[p.item_id,p])),changes=new Map();
 for(const it of items){
  if(rowToeMode(it)!=='shared'||!automatic(it)||it.blank_plinth_run)continue;
  const {group_id:id,spec:s,row}=it.assistant_carcass,panel=plinthPanel(s);
  const local=localPoint(it,it.rotation),lo=local.x-it.width/2;
  const left=byId.get(id+':left'),right=byId.get(id+':right');
  if(left?.blank_plinth_notch||right?.blank_plinth_notch)continue;
  if(!panel||!left||!right||it.height!==panel.height||it.depth!==s.thickness||it.width!==panel.width||
    it.rotation!==left.rotation||it.rotation!==right.rotation||it.elevation_mm!==it.assistant_carcass.position.elevation_mm||
    !exact(lo,localPoint(left,it.rotation).x-left.width/2+s.width/2+panel.x-panel.width/2)||
    !exact(local.z,localPoint(left,it.rotation).z+left.depth/2-s.depth/2+panel.z))
    throw Error('Проверьте положение планки «'+it.name+'» перед объединением.');
  const key=row.plinthGroup;
  if(!key)throw Error('Откройте ряд и выберите общий цоколь заново.');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(toeSegment(id,s,lo,local.z,it.rotation,it.elevation_mm,it.body_variant_id,it.blank_edge_thickness_mm,it.blank_grain?.axis));
 }
 for(const segments of groups.values()){
  const limit=Math.min(...segments.map(s=>byId.get(s.id+':plinth').assistant_carcass.row.plinthLimit??2780));
  const breaks=new Set(segments.filter(s=>byId.get(s.id+':plinth').assistant_carcass.row.breakAfter).map(s=>s.id));
  const strict=byId.get(segments[0].id+':plinth').assistant_carcass.row.arranged===true;
  const {pieces,cuts}=linkSegments(segments,Math.min(2780,limit),strict,breaks);
  for(const [id,n] of cuts){
   const side=byId.get(id);
   if(!side||side.depth<=n.depth||side.blank_lamination||side.blank_ceiling_step||side.blank_vent||
      side.elevation_mm!==side.assistant_carcass.position.elevation_mm||side.blank_machining?.some(op=>op.edge!=='x0'||
      (op.width+(op.offset||0)>side.depth-n.depth)))
    throw Error('На внутренней стойке есть несовместимая обработка. Проверьте вырез под цоколь.');
   changes.set(side,{...side,blank_plinth_notch:n});
  }
  for(const {lo,hi,ids} of pieces){
   const first=byId.get(ids[0]+':plinth');
   const board=span(first,lo,mm(hi-lo));
   if(ids.length>1)board.blank_plinth_run=ids;
   changes.set(first,board);
   for(const id of ids.slice(1))changes.set(byId.get(id+':plinth'),null);
  }
 }
 return items.flatMap(it=>changes.has(it)?changes.get(it)??[]:it);
}

export function unmergeRowToes(items,include,span){
 if(!items.some(i=>rowToeMode(i)==='shared'&&(i.blank_plinth_notch||i.blank_plinth_run)))return items;
 const byId=new Map(items.map(i=>[i.item_id,i])),changed=new Map();
 for(const item of items){
  if(rowToeMode(item)!=='shared'||!include(item)||item.item_id!==item.assistant_carcass.group_id+':plinth')continue;
  const {blank_plinth_run,...source}=item;
  const ids=blank_plinth_run??[item.assistant_carcass.group_id];
  let at=localPoint(item,item.rotation).x-item.width/2;
  const parts=[];
  for(const id of ids){
   const left=byId.get(id+':left'),right=byId.get(id+':right'),meta=left?.assistant_carcass;
   const panel=meta&&plinthPanel(meta.spec);
   if(!panel||!right)throw Error('Восстановите обе стойки для разделения общего цоколя.');
   if(left.blank_plinth_notch)at+=left.width;
   parts.push(span({...source,item_id:id+':plinth',assistant_carcass:meta,
    name:id===ids[0]?source.name:(meta.name||'Шкаф')+' · Цоколь'},at,panel.width));
   at+=panel.width+(right.blank_plinth_notch?right.width:0);
   for(const post of [left,right])if(post.blank_plinth_notch){
    const {blank_plinth_notch,...whole}=post;
    changed.set(post,[whole]);
   }
  }
  if(!exact(at,localPoint(item,item.rotation).x+item.width/2))
   throw Error('Размер общего цоколя не совпадает с ширинами шкафов. Проверьте ряд.');
  changed.set(item,parts);
 }
 return items.flatMap(it=>changed.get(it)??[it]);
}
