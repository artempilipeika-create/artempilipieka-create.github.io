import {isTall} from './kitchen-workshop.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {kitchenPlacementItems} from './assistant-model.mjs';
import {isBase} from './ai-kitchen.mjs';
import {kitchenSettings} from './furniture-core.mjs';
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
