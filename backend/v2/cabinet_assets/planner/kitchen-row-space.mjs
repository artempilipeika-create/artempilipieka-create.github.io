import {isTall} from './kitchen-workshop.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {kitchenPlacementItems} from './assistant-model.mjs';
import {isBase} from './ai-kitchen.mjs';
import {bounds,kitchenSettings,roomObstacles} from './furniture-core.mjs';
import {rowWalls,wallLength} from './wardrobe-row.mjs';

export function kitchenRowSpace(items,room,wall,tier,left=0,right=0){
 const rotation=rowWalls[wall],span=wallLength(room,wall),cross=rotation%180?room.width:room.depth;
 if(rotation===undefined||!['base','wall','mezzanine'].includes(tier)||![left,right].every(n=>Number.isInteger(n)&&n>=0)||left+right>span)throw Error('Проверьте стену и ширину доборов.');
 const members=[];
 for(const item of kitchenPlacementItems(items)){
  const spec=item.assistant_carcass?.spec,level=spec?.kitchenModel?(isTall(spec.kitchenModel)?'both':isBase(spec.kitchenModel)?'base':'wall'):({base_cabinet:'base',wall_cabinet:'wall',tall_cabinet:'both'})[item.module_type];
  const loft=spec?.kitchenModel==='wall-loft';
  const legacyLoft=spec?.kitchenModel?.startsWith('wall-')&&spec.surround?.upper||item.kitchenMezzanine;
  if((item.rotation||0)!==rotation||!level)continue;
  if(tier==='mezzanine'?(!loft&&!legacyLoft):loft||level!==tier&&level!=='both')continue;
  const local=localPoint(item,rotation);
  const gap=local.z+cross/2-item.depth/2,expected=item.assemblyWallOffset??kitchenSettings(item)?.rearServiceGapMm??0;
  if(Math.abs(gap-expected)>2)continue;
  members.push({id:item.item_id,name:item.assistant_carcass?.name??item.name,start:local.x+span/2-item.width/2,end:local.x+span/2+item.width/2});
 }
 members.sort((a,b)=>a.start-b.start);
 const start=Math.max(left,...members.map(m=>m.end));
 return {rotation,span,cross,members,start,remaining:span-start-right};
}
export function nextKitchenPosition(row,width,depth,gap,elevation=0,center=null){
 const start=center==null?row.start:center-width/2;
 if(!Number.isFinite(width)||width<=0||start<row.start-.5||start+width>row.start+row.remaining+.5)throw Error('Модуль не помещается на свободном участке стены.');
 return {...worldPoint({x:start-row.span/2+width/2,z:-row.cross/2+depth/2+gap},row.rotation),rotation:row.rotation,elevation_mm:elevation};
}

export function widthObstacles(room){
 const features=(room.features??[]).map(f=>['window','door'].includes(f.kind)?
  {...f,kind:'column',label:f.label||(f.kind==='window'?'Окно':'Дверь'),projection:Math.max(1,f.projection??0),elevation:f.elevation??0}:f);
 return roomObstacles({...room,features});
}

// Snap to the opening so a neighbour can replace a removable end, but
// measure free wall space from the outside of the installed end panel.
export function withApplianceEnds(unit,panels){
 let left=0,right=0;
 for(const p of panels){
  const end=p.kitchen_trim;
  if(!end?.appliance||end.cabinet_id!==unit.item_id)continue;
  if(end.side==='left')left=p.blank_thickness_mm;
  else if(end.side==='right')right=p.blank_thickness_mm;
 }
 if(!left&&!right)return unit;
 const shift=worldPoint({x:(right-left)/2,z:0},unit.rotation||0);
 return {...unit,x:unit.x+shift.x,z:unit.z+shift.z,width:unit.width+left+right};
}
export function kitchenGapValues(room,anchor,members,margins,{row=[anchor],original=row}={}){
 const skip=new Set(row.map(it=>it.item_id));
 const obstacles=[...widthObstacles(room),...members.filter(it=>!skip.has(it.item_id)&&!it.kitchen_trim).map(it=>({...bounds(it,room),name:it.name}))];
 const g=kitchenWallGaps(room,anchor,row,{original,subjects:row,obstacles});
 const model=anchor.assistant_carcass?.spec.kitchenModel;
 const tier=model==='wall-loft'?'mezzanine':model?.startsWith('wall-')||anchor.module_type==='wall_cabinet'?'wall':'base';
 const margin=g.atWall&&margins?.[g.wall+'-'+tier];
 const free=side=>Math.min(g[side]-(margin?.[side]??0),g.nearest[side]?.gap??Infinity);
 return {left:free('left'),right:free('right'),wall:g.wall,atWall:g.atWall};
}

export function kitchenWallGaps(room,anchor,members,{original=members,subjects=members,obstacles=[]}={}){
 const rotation=anchor.rotation||0,wall=Object.keys(rowWalls).find(key=>rowWalls[key]===rotation);
 const span=wallLength(room,wall),cross=rotation%180?room.width:room.depth;
 const edges=items=>{
  const intervals=items.map(it=>{
   const {x}=localPoint(it,rotation);
   return [x-it.width/2,x+it.width/2];
  });
  return [Math.min(...intervals.map(([start])=>start)),Math.max(...intervals.map(([,end])=>end))];
 };
 const [lo,hi]=edges(members);
 const at=localPoint(anchor,rotation),rearOffset=anchor.assemblyWallOffset??kitchenSettings(anchor)?.rearServiceGapMm??0;
 const atWall=Math.abs(at.z+cross/2-anchor.depth/2-rearOffset)<=2;
 const axisBox=box=>{
  const first=localPoint({x:box.minX,z:box.minZ},rotation),last=localPoint({x:box.maxX,z:box.maxZ},rotation);
  return {...box,start:Math.min(first.x,last.x),end:Math.max(first.x,last.x),back:Math.min(first.z,last.z),front:Math.max(first.z,last.z)};
 };
 const bodies=subjects.map(it=>({itemId:it.item_id,...axisBox(bounds(it,room))}));
 const previous=new Map(original.map(it=>[it.item_id,axisBox(bounds(it,room))])),nearest={};
 for(const obstacle of obstacles){
  const p=axisBox(obstacle);
  // An obstacle beside a deeper section is measured from that section's edge.
  const corridor=bodies.filter(b=>Math.min(p.maxY,b.maxY)-Math.max(p.minY,b.minY)>.5&&Math.min(p.front,b.front)-Math.max(p.back,b.back)>.5);
  if(!corridor.length)continue;
  const saved=corridor.map(b=>previous.get(b.itemId)??b);
  const oldLo=Math.min(...saved.map(b=>b.start)),oldHi=Math.max(...saved.map(b=>b.end));
  const side=p.end<=oldLo+.5?'left':p.start>=oldHi-.5?'right':p.start>=oldLo?'right':p.end<=oldHi?'left':null;
  if(!side)continue;
  const leftEdge=Math.min(...corridor.map(b=>b.start)),rightEdge=Math.max(...corridor.map(b=>b.end));
  const gap=side==='left'?leftEdge-p.end:p.start-rightEdge;
  if(gap<(nearest[side]?.gap??(side==='left'?span/2+leftEdge:span/2-rightEdge)))nearest[side]={name:p.name,gap};
 }
 return {wall,atWall,left:span/2+lo,right:span/2-hi,nearest};
}
