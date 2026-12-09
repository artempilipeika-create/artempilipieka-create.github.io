import {localPoint,worldPoint} from './blank-bindings.mjs';
import {cabinetPlacementItems} from './cabinet-actions.mjs';
import {layoutJoints} from './corner-layout.mjs';
import {productionParts,sourceProduction} from './furniture-core.mjs';
import {kitchenRowSpace} from './kitchen-row-space.mjs';
import {finishedFaceSize} from './wardrobe-edge-pulls.mjs';
import {fixturePlans} from './worktop-fixtures.mjs';

function fixedWidth(item,tier){
 const type=item.assistant_carcass?.spec.kitchenModel,p=sourceProduction(item);
 if(type?.startsWith('tall-')||item.module_type==='tall_cabinet'||type?.endsWith('-corner')||p?.corner)return true;
 if(tier==='base')return ['base-oven','base-dishwasher'].includes(type)||Boolean(p?.dishwasher)||p?.carcass?.type==='oven_fixed_niche';
 return Boolean(p?.dryer||p?.modern?.filling==='dryer');
}

function facadeColumns(item,items,template){
 const meta=item.assistant_carcass;
 if(!meta){
  const faces=(productionParts(item,template)??[]).filter(p=>p.role==='front'&&p.type==='panel'&&!p.optical_material);
  const columns=[...new Map(faces.map(p=>[p.position.x,p.size.x])).values()];
  return columns.length?columns:[item.width-3];
 }
 const prefix=meta.group_id+':';
 const boards=items.filter(it=>{
  if(it.blank_axis!=='front'||!it.item_id.startsWith(prefix))return false;
  const key=it.item_id.slice(prefix.length),drawer=/^drawer-(\d+)-\d+-face$/.exec(key);
  return key.startsWith('door-')||drawer&&meta.spec.drawerBanks?.[Number(drawer[1])]?.kind==='external';
 });
 const columns=[...new Map(boards.map(it=>[Math.round(localPoint(it,item.rotation).x*2)/2,finishedFaceSize(it).width])).values()];
 return columns.length?columns:[meta.spec.width-3];
}

export function kitchenRowCandidates(adapter,selection){
 const {wall,tier}=selection,items=adapter.items,byId=new Map(cabinetPlacementItems(items).map(m=>[m.item_id,m]));
 const row=kitchenRowSpace(items,adapter.room,wall,tier==='base'?'base':'wall');
 const members=row.members.flatMap(m=>{
  const item=byId.get(m.id),spec=item.assistant_carcass?.spec;
  if(tier==='mezzanine'&&!spec?.surround?.upper&&!item.kitchenMezzanine)return [];
  const fixed=fixedWidth(item,tier),columns=fixed?[]:facadeColumns(item,items,adapter.template(item));
  const width=spec?.width??item.width;
  return [{...m,item,width,fixed,columns,allowance:width-columns.reduce((a,b)=>a+b,0)}];
 });
 return {...row,members};
}

function hoodBoundary(adapter,row,side,otherBound){
 const intervals=fixturePlans(adapter.items,adapter.room).flatMap(f=>{
  if(!f.hoodLayout||f.rotation!==row.rotation)return [];
  const center=localPoint(f,row.rotation).x+row.span/2,half=f.hoodLayout.width/2;
  return [{low:center-half,high:center+half}];
 });
 const memberList=row.members;
 const inGap=intervals.filter(r=>!memberList.some(m=>m.start<r.high-.5&&m.end>r.low+.5));
 if(side==='left')return Math.min(otherBound,...inGap.map(r=>r.low).filter(n=>n>memberList[0].start));
 return Math.max(otherBound,...inGap.map(r=>r.high).filter(n=>n<memberList.at(-1).end));
}

export function planKitchenRowAdjustment(adapter,settings){
 const {wall,tier,side,mount,width,thickness,method,cabinetId,equal}=settings;
 const row=kitchenRowCandidates(adapter,settings);
 if(!row.members.length)throw Error('Поставьте шкафы в выбранном ряду у этой стены.');
 if(!['left','right'].includes(side)||!['wall','overlay'].includes(mount)||
    !Number.isInteger(width)||width<0||width>1200||mount==='wall'&&width>0&&width<40)
  throw Error('Введите ширину проставки от 40 мм, либо 0 для снятия.');
 const key=wall+'-'+tier,current=adapter.state.kitchenRowMargins?.[key]??{};
 const reserve=width>0?(mount==='wall'?width:thickness):0;
 const margins={left:current.left??0,right:current.right??0,[side]:reserve,equalFacades:Boolean(equal)};
 const low=tier==='base'||side==='left'?0:hoodBoundary(adapter,row,side,0);
 const high=tier==='base'||side==='right'?row.span:hoodBoundary(adapter,row,side,row.span);
 const startLimit=Math.max(margins.left,low),endLimit=Math.min(row.span-margins.right,high);
 const members=row.members.filter(m=>m.end<=high+.5&&m.start>=low-.5);
 if(!members.length)throw Error('На этой стороне вытяжки нет шкафов.');
 const start=members[0].start,end=members.at(-1).end,span=end-start;
 const adjustable=members.filter(m=>!m.fixed),widths=new Map();
 const columns=adjustable.reduce((total,m)=>total+m.columns.length,0);
 const oldSpan=Math.min(row.span-(current.right??0),high)-Math.max(current.left??0,low);
 const resizingFormerFullRow=columns>0&&(current[side]??0)>reserve&&Math.abs(span-oldSpan)<=columns;
 const needed=Math.ceil(span-(endLimit-startLimit));
 const deficit=resizingFormerFullRow?needed:Math.max(0,needed);
 if(deficit||equal){
  if(!adjustable.length)throw Error('В этом участке вся ширина занята фиксированными модулями.');
  if(method==='single'&&!equal){
   const chosen=adjustable.find(m=>m.id===cabinetId);
   if(!chosen)throw Error('Выберите шкаф, который можно уменьшить.');
   widths.set(chosen.id,chosen.width-deficit);
  }else{
   const free=adjustable.reduce((total,m)=>total+m.width-m.allowance,0)-deficit;
   const facade=equal?Math.floor(free/columns):null,delta=Math.ceil(deficit/columns);
   for(const m of adjustable)widths.set(m.id,equal?Math.floor(facade*m.columns.length+m.allowance):m.width-delta*m.columns.length);
  }
 }
 const resize=members.map(m=>({...m,newWidth:widths.get(m.id)??m.width}));
 if(resize.some(m=>m.newWidth<150))throw Error('Для выбранной проставки недостаточно ширины регулируемых шкафов.');
 const newSpan=span+resize.reduce((n,m)=>n+m.newWidth-m.width,0);
 const corners=layoutJoints(cabinetPlacementItems(adapter.items),adapter.room).filter(j=>j.kind==='corner');
 const ids=new Set(members.map(m=>m.id));
 const attached=m=>corners.some(j=>j.a===m.id&&!ids.has(j.b)||j.b===m.id&&!ids.has(j.a));
 const pinLeft=attached(members[0]),pinRight=attached(members.at(-1));
 const startAt=pinLeft?start:pinRight?end-newSpan:Math.max(startLimit,Math.min(start,endLimit-newSpan));
 if(startAt<startLimit-.5||startAt+newSpan>endLimit+.5||pinLeft&&pinRight&&newSpan!==span)
  throw Error('Проставка не помещается между стеной и закреплённым угловым стыком.');
 let shift=startAt-start;
 const placements=resize.map(m=>{
  const p=localPoint(m.item,row.rotation),delta=m.newWidth-m.width;
  const result={...m,...worldPoint({x:p.x+shift+delta/2,z:p.z},row.rotation),newStart:m.start+shift};
  shift+=delta;
  return result;
 });
 return {key,margins,deficit,placements,anchor:(side==='left'?placements[0]:placements.at(-1)).id};
}
