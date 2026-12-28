import {localPoint} from './blank-bindings.mjs';
import {surroundLayout,surroundParts} from './wardrobe-surround.mjs';
import {linkSegments,rowWardrobe} from './wardrobe-plinth-link.mjs';

export const capTypes={flat:'Горизонтальная 18 мм',double:'Сдвоенная 18 + 18 мм',vertical:'Вертикальная',angle:'Г-образная'};
export const capKey=key=>/^trim-cap-(board|decor)-0-(flat|vertical|upper)$/.test(key);
const exact=(a,b)=>Math.abs(a-b)<.001;
const mm=x=>Math.round(x*1000)/1000;
const message='Откройте «Шкафы вдоль стены» и проверьте общую закладную.';
const safe=it=>!it.blank_machining?.length&&!it.blank_cutouts?.length&&!it.blank_hook&&!it.blank_binding&&
 !it.blank_edge_overrides&&!it.production_note&&!it.blank_site_trim&&!it.blank_lamination&&!it.blank_ceiling_step;
const idOf=it=>it.assistant_carcass?.group_id;
const groupOf=it=>it.assistant_carcass?.row?.capGroup;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function capStockLimit(material,grain,width,thickness=18){
 if(material?.thickness&&Number(material.thickness)!==thickness)throw Error('Для закладной нужна плита '+thickness+' мм.');
 const across=grain==='width';
 const length=Number(across?material?.width:material?.length);
 const cross=Number(across?material?.length:material?.width);
 if(cross>0&&width>cross-20)throw Error('Закладная не помещается поперёк листа с обрезкой по 10 мм.');
 if(length>0&&length<120)throw Error('Для закладной нужна длина листа от 120 мм.');
 if(across&&!(length>0))throw Error('Для поперечной текстуры укажите материал с шириной листа.');
 return length>0?Math.min(2780,Math.floor(length)-20):2780;
}

function profile(s){
 const c=s.surround?.cap;
 if(!rowWardrobe(s)||!Object.hasOwn(capTypes,c?.shape))throw Error('Выберите индивидуальную конструкцию закладной. Штатный комплект с присадкой остаётся отдельным.');
 if(c.seam!=null)throw Error('Снимите деление внутри шкафа, затем выберите стык на стойке ряда.');
 return c;
}
const boards=(id,s,g,opts)=>surroundParts(s,g,id,opts).filter(p=>capKey(p.key));
function segment(id,s,g,x,z,rotation,base){
 const c=profile(s),lo=mm(x+g.capX-g.capLength/2);
 return {id,spec:s,cap:true,lo,hi:mm(lo+g.capLength),z:mm(z+g.capPlane),rotation,
  floor:mm(base+g.upperTop),height:c.height,thickness:c.depth??c.stock??18,material:[c.shape,c.finish,c.edge,c.panel,c.stock].join('/'),left:0,right:0};
}

export function previewRowCaps(row,adapter,specOf){
 if(row.cabinets.length<2)throw Error('Для общей закладной добавьте второй шкаф.');
 let x=0,limit=2780;
 const segments=row.cabinets.map((entry,i)=>{
  try{
   const s=specOf(entry),g=surroundLayout(s);
   const p=segment(entry.id,s,g,x-g.minX,-g.minZ,0,s.elevation??0);
   const opts={...entry.materials,...entry.editOptions};
   const lines=boards(entry.id,s,g,opts);
   p.faces=lines.map(({item,key})=>{
    const old=entry.capPanels?.[key],fit=s.partFits?.[key];
    const material=s.surround.cap.panel??fit?.material??entry.editOptions?.[s.surround.cap.finish==='front'?'frontMaterialId':'bodyMaterialId']??old?.body_variant_id??item.body_variant_id;
    const grain=fit?.grain??old?.blank_grain?.axis;
    if(old&&!safe(old))throw Error('Сначала проверьте ручные обработки и кромки закладной.');
    limit=Math.min(limit,capStockLimit(adapter?.material?.(material),grain,item.blank_width_mm,item.blank_thickness_mm));
    return {key,width:item.blank_width_mm,material,grain:grain??'length',pvc:old?.blank_edge_thickness_mm??item.blank_edge_thickness_mm};
   });
   p.pvc=JSON.stringify(p.faces);
   x+=g.width;
   return p;
  }catch(e){throw Error('Шкаф '+(i+1)+' · '+e.message);}
 });
 return {...linkSegments(segments,limit,true,new Set(row.capBreaks??[])),width:x};
}

// Restore each cabinet's nominal blanks only while editing. A saved common
// board is otherwise a single physical panel in 3D, cutting and export.
export function unmergeCaps(items,include,span){
 if(!items.some(it=>it.blank_cap_run&&include(it)))return items;
 const groups=new Map(items.filter(groupOf).map(it=>[idOf(it),it.assistant_carcass]));
 return items.flatMap(it=>{
  if(!it.blank_cap_run||!include(it))return [it];
  const {blank_cap_run:ids,...panel}=it,key=it.item_id.split(':').at(-1);
  if(!capKey(key)||ids[0]!==idOf(it)||!safe(it))throw Error(message);
  const local=localPoint(it,it.rotation),start=local.x-it.width/2;
  let left=start;
  const parts=ids.map(id=>{
   const meta=groups.get(id);
   if(!meta||meta.row.capGroup!==groupOf(it))throw Error(message);
   const g=surroundLayout(meta.spec),ref=boards(id,meta.spec,g,{name:meta.name}).find(p=>p.key===key);
   if(!ref)throw Error(message);
   const part=span({...panel,name:ref.item.name,item_id:id+':'+key,assistant_carcass:meta},left,g.capLength);
   left+=g.capLength;
   return part;
  });
  if(!exact(left-start,it.width))throw Error('Длина общей закладной не совпадает с размерами шкафов.');
  return parts;
 });
}

export function mergeCaps(source,span){
 if(!source.some(groupOf))return source;
 const items=unmergeCaps(source,()=>true,span),groups=new Map(),index=new Map(items.map(b=>[b.item_id,b]));
 for(const it of items){
  const k=groupOf(it);
  if(!k)continue;
  if(!groups.has(k))groups.set(k,new Map());
  groups.get(k).set(idOf(it),it.assistant_carcass);
 }
 const changes=new Map();
 for(const group of groups.values()){
  const breaks=new Set();
  let limit=2780;
  const segments=[...group.values()].map(m=>{
   const {spec:s,position:at,group_id:id,row}=m,g=surroundLayout(s);
   const center=localPoint(at,at.rotation),x=center.x-g.centerX,z=center.z-g.centerZ;
   const p=segment(id,s,g,x,z,at.rotation,at.elevation_mm);
   if(row.capBreakAfter)breaks.add(id);
   limit=Math.min(limit,row.capLimit);
   const set=boards(id,s,g,{name:m.name});
   p.keys=set.map(({key})=>key);
   p.pvc=JSON.stringify(set.map(({item:expected,key})=>{
    const b=index.get(id+':'+key);
    if(!b||!safe(b)||b.rotation!==at.rotation||b.blank_axis!==expected.blank_axis||b.width!==expected.width||
     b.depth!==expected.depth||b.height!==expected.height||!exact(b.elevation_mm,at.elevation_mm+expected.elevation_mm-s.elevation)||
     !exact(localPoint(b,b.rotation).x,x+expected.x)||!exact(localPoint(b,b.rotation).z,z+expected.z))
      throw Error('Размеры или обработки закладной изменены вручную. '+message);
    return [key,b.body_variant_id,b.blank_edge_code,b.blank_edge_thickness_mm,b.blank_grain?.axis??'length'];
   }));
   return p;
  });
  const plan=linkSegments(segments,limit,true,breaks);
  for(const [i,piece] of plan.pieces.entries()){
   const {lo,hi,ids}=piece;
   if(ids.length===1)continue;
   for(const key of segments[0].keys){
    const panels=ids.map(id=>index.get(id+':'+key));
    const label={vertical:'вертикальная',flat:'горизонтальная',upper:'верхняя'}[key.split('-').at(-1)];
    const b=span(panels[0],lo,mm(hi-lo));
    changes.set(panels[0],{...b,name:'Общая закладная · участок '+(i+1)+' · '+label+' планка',blank_cap_run:ids});
    for(const panel of panels.slice(1))changes.set(panel,null);
   }
  }
 }
 return items.flatMap(b=>changes.has(b)?changes.get(b)??[]:b);
}

export function confirmCapPlan(items,plan){
 const index=new Map(items.map(i=>[i.item_id,i]));
 for(const {lo,hi,ids} of plan.pieces){
  for(const {key,width} of plan.segments[0].faces){
   const b=index.get(ids[0]+':'+key);
   if(!b||!exact(b.width,hi-lo)||b.blank_width_mm!==width||!same(ids,b.blank_cap_run??[idOf(b)]))
    throw Error('Стыки закладной изменились. '+message);
  }
 }
}
