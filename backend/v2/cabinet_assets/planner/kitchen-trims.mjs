import {blankItem,validateBlank} from './blanks-model.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {DEFAULT_MATERIALS,elevation,heights,kitchenGroup,mountedItems,placementError,sourceProduction,sourceFrontProjection} from './furniture-core.mjs';
import {footHeight,plinthPanel} from './plinth-options.mjs';
import {frontProjection} from './wardrobe-drawers.mjs';
import {refitTrimPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {mezzanineGeometry,cabinetPlacementItems} from './wardrobe-surround.mjs';

export const KITCHEN_TRIM_SHEET=2700;
const stockLength=KITCHEN_TRIM_SHEET-20;
export const sameKitchenTrim=(a,b)=>a?.cabinet_id===b?.cabinet_id&&a?.side===b?.side&&
 Boolean(a?.tier==='mezzanine')===Boolean(b?.tier==='mezzanine');
export const isKitchenPenal=item=>Boolean(item?.assistant_carcass?.spec.kitchenModel?.startsWith('tall-')||item?.module_type==='tall_cabinet');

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
  let x,z,rear,front,y,height,floor,plinth,plinthZ;
  if(s){
    const sidePanel=items.find(it=>it.item_id===meta.group_id+':'+side);
    const local=localPoint(sidePanel??meta.position,rotation);
    x=local.x+sign*(sidePanel?.width??s.width)/2;
    rear=local.z-(sidePanel?.depth??s.depth)/2;z=rear+s.depth;
    if(s.kitchenModel==='base-dishwasher'){
      const face=items.find(it=>it.item_id===meta.group_id+':dishwasher-face');
      if(face){z=localPoint(face,rotation).z-face.depth/2;rear=z-s.depth;}
    }
    front=Math.max(z+frontProjection(s),...items.filter(it=>it.assistant_carcass?.group_id===meta.group_id&&
      it.blank_axis==='front'&&!it.item_id.startsWith(meta.group_id+':mezz-door-'))
      .map(it=>localPoint(it,rotation).z+it.depth/2));
    y=meta.position.elevation_mm+(s.feet?.article==='118779'?0:footHeight(s));
    height=s.height;
    floor=meta.position.elevation_mm;
    const toe=plinthPanel(s);
    plinth=toe?.height??y-floor;
    plinthZ=toe?localPoint(meta.position,rotation).z+toe.z:null;
  }else{
    const current=anchor.module_type==='wall_cabinet'?mountedItems(items).find(it=>it.item_id===anchor.item_id):anchor;
    const local=localPoint(current,rotation),h=heights(current);
    x=local.x+sign*current.width/2;rear=local.z-current.depth/2;z=local.z+current.depth/2;
    front=z+sourceFrontProjection(current);
    y=elevation(current,room)+h.base_height;height=h.body_height;
    floor=elevation(current,room);plinth=h.base_height;
    plinthZ=h.base_height?z-48:null;
  }
  const gap=(rotation%180?room.depth:room.width)/2-sign*x;
  const mezz=specMezzanine(anchor),bodyTop=y+height;
  return {x,z,rear,front,y,height,bodyTop,top:bodyTop+(mezz?.height??0),mezz,floor,plinth,plinthZ,gap,sign,rotation};
}

function specMezzanine(anchor){
 const s=anchor.assistant_carcass?.spec,u=s?.surround?.upper, native=anchor.kitchenMezzanine;
  if(u){
  const g=mezzanineGeometry(s);
  return {height:u.height,extension:g.extension,frontOffset:g.front-s.depth/2};
 }
 if(!native)return null;
 const frontOffset=sourceFrontProjection(anchor)+native.projection;
 return {height:native.height,extension:Math.round(frontOffset-20),frontOffset};
}

export function kitchenTrimPieces(bottom,top,joints=[],naturalJoint=null,limit=stockLength){
 const min=100,length=top-bottom;
 if(!Number.isInteger(length)||length<min)throw Error('Высота фальшпланки должна быть не меньше 100 мм.');
 const cuts=[...new Set(joints)].sort((a,b)=>a-b);
 if(!cuts.length&&length>limit&&naturalJoint>=bottom+min&&naturalJoint<=top-min)cuts.push(naturalJoint);
 if(cuts.length&&(!cuts.every(Number.isInteger)||cuts[0]<bottom+min||cuts.at(-1)>top-min))
  throw Error('Укажите стык от пола внутри планки. С каждой стороны должно остаться не меньше 100 мм.');
 return [...cuts,top].flatMap((end,i)=>{
  const start=[bottom,...cuts][i],distance=end-start;
  if(distance<min||joints.length&&distance>limit)throw Error('Проверьте длины частей между стыками и подрезку листа 2700 мм.');
  const count=Math.ceil(distance/limit);
  return Array.from({length:count},(_,j)=>{
   const from=start+Math.round(distance*j/count),to=start+Math.round(distance*(j+1)/count);
   return {bottom:from,height:to-from};
  });
 });
}

function fittedTrims(item,previous,anchor,items,room){
  const settings={...item.kitchen_trim},wall=settings.mount==='wall',t=item.blank_thickness_mm;
  const datum=kitchenTrimDatums(anchor,settings.side,items,room);
  const tower=settings.tier==='tall',upper=settings.tier==='mezzanine';
  const appliance=!upper&&isDishwasher(anchor);
  if(appliance)settings.height_mm=null;
  if(tower)settings.start??='plinth';
  if(tower&&!isKitchenPenal(anchor))throw Error('Проставка на всю высоту предназначена для пенала.');
  if(upper&&!datum.mezz)throw Error('Добавьте антресоль к этому модулю.');
  const extension=(tower||upper)?datum.mezz?.extension??0:0;
  const bottom=Math.round(appliance?datum.floor:tower?(settings.start==='floor'?datum.floor:datum.floor+datum.plinth):upper?datum.bodyTop:datum.y);
  const top=Math.round(settings.height_mm!=null?bottom+settings.height_mm:tower||upper?datum.top:datum.bodyTop);
  const partWidth=wall?(settings.width_mm??Math.floor(datum.gap*2)/2):Math.round(datum.z-datum.rear+extension+settings.projection_mm);
  if(wall&&partWidth<40)throw Error('Для добора нужно не меньше 40 мм до стены.');
  const front=upper?datum.z+datum.mezz.frontOffset:datum.front;
  const {x,z}=worldPoint({
    x:datum.x+datum.sign*(wall?partWidth:t)/2,
    z:wall?front-t/2:datum.rear+partWidth/2
  },datum.rotation);
  const label=wall?'Добор до стены':appliance?'Боковина ПММ до пола':'Торцевая планка',side=settings.side==='left'?'левая':'правая';
  const pieces=tower?kitchenTrimPieces(bottom,top,settings.joints_mm??[],datum.mezz?Math.round(datum.bodyTop):null):[{bottom,height:top-bottom}];
  const rows=pieces.map((piece,i)=>({
    ...item,
    ...blankItem({...item,item_id:previous.find(it=>!it.kitchen_trim.component&&(it.kitchen_trim.part??0)===i)?.item_id??(i?item.item_id+':'+(i+1):item.item_id),
      name:label+' · '+side+' · '+(anchor.assistant_carcass?.name||anchor.name)+(pieces.length>1?' · часть '+(i+1):''),
      x:Math.round(x*4)/4,z:Math.round(z*4)/4,rotation:datum.rotation,elevation_mm:piece.bottom,
      blank_axis:wall?'front':'side',blank_length_mm:piece.height,blank_width_mm:partWidth,
    }),
    kitchen_trim:{...settings,...(tower?{part:i}:{})}
  }));
  // Two parallel strips occupy one gap. The return butts against the rear
  // strip, with its broad face on the side of the cabinet.
  if(wall)for(const face of rows.slice()){
    for(const component of ['liner','post']){
      const post=component==='post',depth=post?(appliance?Math.round(front-datum.rear-2*t):80):t;
      const pos=worldPoint({x:datum.x+datum.sign*(post?t:partWidth)/2,
        z:front-(post?2:1)*t-depth/2},datum.rotation);
      const old=previous.find(p=>p.kitchen_trim.component===component&&
        (p.kitchen_trim.part??0)===(face.kitchen_trim.part??0));
      const board=blankItem({...face,item_id:old?.item_id??face.item_id+':kitchen-'+component,
        name:(post?'Боковая стойка 80 мм':'Вторая планка')+' · '+face.name,
        x:Math.round(pos.x*4)/4,z:Math.round(pos.z*4)/4,blank_axis:post?'side':'front',
        blank_width_mm:post?depth:partWidth});
      rows.push({...board,kitchen_trim:{...face.kitchen_trim,component}});
    }
  }
  if(tower&&settings.start!=='floor'&&datum.plinth>=40&&datum.plinthZ!=null){
    const width=wall?partWidth:t;
    const pos=worldPoint({x:datum.x+datum.sign*width/2,z:datum.plinthZ},datum.rotation);
    const toe=blankItem({...item,...pos,item_id:rows[0].item_id+':kitchen-toe',name:'Цоколь под фальшпланкой · '+side,
      rotation:datum.rotation,elevation_mm:datum.floor,blank_axis:'front',blank_length_mm:Math.round(datum.plinth),blank_width_mm:width});
    rows.push({...toe,kitchen_trim:{...settings,part:-1}});
  }
  return rows;
}

export function putKitchenTrim(adapter,settings,style={}){
  const items=adapter.items,anchor=kitchenTrimAnchor(items,settings.cabinet_id);
  if(!anchor)throw Error('Выберите кухонный модуль.');
  const previous=items.filter(it=>it.kitchen_trim&&sameKitchenTrim(it.kitchen_trim,settings));
  const source=previous.find(it=>!it.kitchen_trim.component&&(it.kitchen_trim.part??0)===0)??{item_id:crypto.randomUUID(),blank_thickness_mm:18,blank_edge_thickness_mm:1,blank_edge_code:'1111',
    body_variant_id:anchor.assistant_carcass?.spec.kitchenMaterials?.body??anchor.body_variant_id??DEFAULT_MATERIALS.body_variant_id};
  const rows=fittedTrims({...source,...style,kitchen_trim:settings},previous,anchor,items,adapter.room);
  const next=refitTrimPlinths(items.filter(it=>!previous.includes(it)).concat(rows));
  const added=rows.filter(it=>next.includes(it));
  for(const item of added){const error=adapter.validate(item,next);if(error)throw Error(error);}
  return {item:added[0],items:added,next};
}

function isDishwasher(item){
  return item?.assistant_carcass?.spec.kitchenModel==='base-dishwasher'||
    item?.module_type==='base_cabinet'&&!!sourceProduction(item)?.dishwasher;
}
// A removable end is outside the appliance opening. Never include it in the
// envelope that is used to snap a new cabinet onto the same end.
function dishwasherSides(items,room){
  const anchors=items.filter(it=>isDishwasher(it)&&(!it.assistant_carcass||it.item_id.endsWith(':dishwasher-face')));
  const result=items.filter(it=>!it.kitchen_trim?.appliance);
  if(!anchors.length)return result;
  const row=cabinetPlacementItems(result).filter(it=>/^(base|tall)-/.test(it.assistant_carcass?.spec.kitchenModel)||
    ['lower','tall'].includes(kitchenGroup(it)));
  for(const anchor of anchors){
    const cabinet_id=kitchenTrimAnchorId(anchor),s=anchor.assistant_carcass?.spec;
    for(const side of ['left','right']){
      const d=kitchenTrimDatums(anchor,side,result,room);
      if(result.some(it=>it.kitchen_trim&&sameKitchenTrim(it.kitchen_trim,{cabinet_id,side})))continue;
      if(row.some(p=>{
        if(p.item_id===cabinet_id)return false;
        const at=localPoint(p,d.rotation),turn=((p.rotation??0)-d.rotation)%180!==0;
        const w=turn?p.depth:p.width,depth=turn?p.width:p.depth;
        const floor=p.assistant_carcass?.position.elevation_mm??p.elevation_mm??0;
        return Math.abs(floor-d.floor)<1&&Math.abs(at.x-d.sign*w/2-d.x)<=.5&&
         Math.min(at.z+depth/2,d.z)-Math.max(at.z-depth/2,d.rear)>=100;
      }))continue;
      const t=s?.thickness??18;
      if(d.gap<t-.01)throw Error('ПММ · '+(side==='left'?'слева':'справа')+' нужно ещё '+Math.ceil(t-d.gap)+' мм для наружной боковины. Проём техники уменьшать нельзя.');
      const item_id=cabinet_id+':pmm-'+side;
      const prev=items.find(p=>p.kitchen_trim?.appliance&&p.item_id===item_id);
      result.push({...prev,item_id,blank_thickness_mm:t,blank_edge_thickness_mm:1,blank_edge_code:'1111',
        body_variant_id:s?.kitchenMaterials?.body??anchor.body_variant_id??DEFAULT_MATERIALS.body_variant_id,
        kitchen_trim:{cabinet_id,side,appliance:true,mount:'overlay',height_mm:null,width_mm:null,projection_mm:18,start:'floor'}});
    }
  }
  return result;
}
export function fitKitchenTrims(items,room){
  if(!items.some(it=>it.kitchen_trim||isDishwasher(it)))return items;
  items=dishwasherSides(items,room);
  const fitted=items.flatMap(it=>{
    if(!it.kitchen_trim)return [it];
    if(it.kitchen_trim.component||(it.kitchen_trim.part??0)!==0)return [];
    const anchor=kitchenTrimAnchor(items,it.kitchen_trim.cabinet_id);
    if(!anchor)return [];
    if(it.kitchen_trim.tier==='mezzanine'&&!specMezzanine(anchor))return [];
    const previous=items.filter(p=>p.kitchen_trim&&sameKitchenTrim(p.kitchen_trim,it.kitchen_trim));
    return fittedTrims(it,previous,anchor,items,room);
  });
  const next=refitTrimPlinths(fitted);
  for(const item of next.filter(it=>it.kitchen_trim)){
    const error=validateBlank(item,room)||placementError(item,next,room);
    if(error)throw Error(item.name+' · '+error);
  }
  return next;
}

export function addRowTrim(adapter,id,side,width){
  if(!id||width===0)return;
  const {next}=putKitchenTrim(adapter,{cabinet_id:id,side,mount:'wall',width_mm:width,height_mm:null,projection_mm:0});
  adapter.state.items=next;
}
