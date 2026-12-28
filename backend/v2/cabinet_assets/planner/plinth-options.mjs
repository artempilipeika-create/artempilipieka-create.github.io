import {footStock,sectionSpans} from './wardrobe-layout.mjs';
import models from './plinth-feet.json' with {type:'json'};

import {decorFoot} from './decor-feet.mjs';
export const plinthFeet=models;
export function plinthFoot(spec){
 const leg=models.find(row=>row.article===spec?.feet?.article);
 return leg&&spec.feet.heightMm!=null?{...leg,height:spec.feet.heightMm}:leg;
}
export const footHeight=spec=>decorFoot(spec)?.height??plinthFoot(spec)?.height??(spec?.feet?10:0);
export const leafFloorGap=(s,key)=>s.front?.reveals?.[key]?.floorGap??s.feet?.floorGap;
export const supportsFloorDoor=s=>!s.kitchenModel&&!s.desk&&!s.dresser&&!s.coupeMS161&&
 Boolean(plinthFoot(s)||s.feet?.article==='118779');
// Legacy M6 assemblies add 10 mm on placement. A dropped leaf needs that lift
// in the local model too, to keep drawing, drilling and blank elevations positive.
export const deferredFootLift=s=>s.feet?.article==='118779'&&s.feet.floorGap==null?10:0;
export const plinthInset=s=>s.feet.front-30-Number(s.thickness);
export const isToe=key=>/^plinth(?:-left|-right|-rear|-section-[1-9]|-return-(?:left|right))?$/.test(key);
export const frontPlinth=s=>!!plinthFoot(s)&&s.feet.toeMode!=='none'&&!s.feet.toeSkipFront;
export const rearPlinth=s=>!!plinthFoot(s)&&s.feet.toeMode!=='none'&&!!s.feet.toeRear;
export const hasToeReturn=(s,side)=>s.feet?.toeReturns==='both'||s.feet?.toeReturns===side;
export function plinthMaterial(s,options){
 const choice=s.feet?.plinthMaterial;
 return choice==='front'?options.frontMaterialId:choice||options.bodyMaterialId;
}
export const trimWidth=t=>t?.kind==='end'?18:t?.width??0;
export const trimAllowance=s=>trimWidth(s.surround?.left)+trimWidth(s.surround?.right);
export const floorSide=(spec,key)=>Boolean(plinthFoot(spec)&&spec.feet[key]==='side');
export const plinthClearanceMm=3;
export const plinthGap=s=>s.feet?.toeGap??plinthClearanceMm;
export const plinthHeight=s=>footHeight(s)-plinthGap(s);
export const maxPlinthGap=s=>footHeight(s)-(s.feet?.toeReturns?57:40);
export function plinthRear(s){
 if(!rearPlinth(s))return [];
 const t=s.thickness,left=floorSide(s,'left')?footStock(s,'left'):0,right=floorSide(s,'right')?footStock(s,'right'):0;
 // A rear rail always spans between the floor posts. The side returns
 // stop at its inner face, independent of the front corner choice.
 return [{key:'plinth-rear',label:'Цоколь задний',width:s.width-left-right,height:plinthHeight(s),
  x:(left-right)/2,z:(t-s.depth)/2}];
}
export function plinthPanel(spec){
 if(!frontPlinth(spec))return null;
 const height=plinthHeight(spec);
 // A floor-standing side interrupts the run. Its outer segment is a
 // separate blank, otherwise the continuous board reaches the wall.
 const inset=side=>floorSide(spec,side)?footStock(spec,side):
  hasToeReturn(spec,side)&&spec.feet.toeJoint==='sides'?spec.thickness:-plinthExtension(spec,side);
 const left=inset('left'),right=inset('right');
 return {height,width:spec.width-left-right,x:(left-right)/2,
   z:spec.depth/2-plinthInset(spec)-spec.thickness/2};
}
export function plinthExtension(s,side){
 const t=s.surround?.[side];
 return !s.kitchenModel&&s.overallWidth!=null&&t?.start==='plinth'&&plinthFoot(s)?trimWidth(t):0;
}
// A return stands below the body and ends at the rear edge. Its depth
// comes from the same front plane as the front plinth, even after a move.
export function plinthReturns(s,panel=plinthPanel(s)){
 if(!plinthFoot(s)||!s.feet.toeReturns||s.feet.toeMode==='none')return [];
 const t=s.thickness,returns=[];
 if(s.bottomFit==='overlay')throw Error('Для бокового цоколя выберите дно между стойками. Накладное дно переносит опоры на линию бокового цоколя.');
 const rear=rearPlinth(s)?t:0;
 const depth=s.depth-rear-(panel?plinthInset(s)+(s.feet.toeJoint==='sides'?0:t):0);
 if(depth<40||depth>1200)throw Error('Проверьте длину бокового цоколя.');
 for(const side of ['left','right']){
  if(!hasToeReturn(s,side))continue;
  if(floorSide(s,side)||plinthExtension(s,side))
   throw Error('Боковой цоколь '+(side==='left'?'слева':'справа')+' пересекает стойку или продолжение под планкой. Проверьте примыкание.');
  const left=side==='left';
  returns.push({key:'plinth-return-'+side,label:'Цоколь боковой '+(left?'слева':'справа'),
    x:(left?-1:1)*(s.width-t)/2,z:rear+(depth-s.depth)/2,height:plinthHeight(s),width:t,depth});
 }
 return returns;
}
export function plinthBoards(s,panel=plinthPanel(s)){
 if(!panel)return [];
 const arranged=!s.kitchenModel&&!s.desk&&!s.coupeMS161;
 const separate=(s.feet.toeMode==='sections'||(arranged&&panel.width>2780&&!s.feet.toeMode))&&s.sections>1;
 const cuts=separate?sectionSpans(s).slice(1).map(b=>Math.round(b.left)-s.width/2):[];
 const edges=[panel.x-panel.width/2,...cuts,panel.x+panel.width/2];
 const parts=edges.slice(1).map((right,i)=>{
  const left=edges[i],width=right-left;
  if(arranged&&width>2780)throw Error('Максимальная длина планки 2780 мм. Разделите цоколь по секциям.');
  return {...panel,width,x:(left+right)/2,key:separate?'plinth-section-'+(i+1):'plinth',label:separate?'Цоколь · секция '+(i+1):'Цоколь'};
 });
 for(const side of ['left','right']){
  const width=plinthExtension(s,side);
  if(!width||!floorSide(s,side))continue;
  const left=side==='left';
  parts.push({...panel,width,key:'plinth-'+side,label:'Цоколь под планкой '+(left?'слева':'справа'),
   x:(left?-1:1)*(s.width+width)/2});
 }
 return parts;
}
