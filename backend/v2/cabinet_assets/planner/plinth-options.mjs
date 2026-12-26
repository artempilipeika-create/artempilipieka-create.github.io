import models from './plinth-feet.json' with {type:'json'};

import {decorFoot} from './decor-feet.mjs';
export const plinthFeet=models;
export function plinthFoot(spec){
 const leg=models.find(row=>row.article===spec?.feet?.article);
 return leg&&spec.feet.heightMm!=null?{...leg,height:spec.feet.heightMm}:leg;
}
export const footHeight=spec=>decorFoot(spec)?.height??plinthFoot(spec)?.height??(spec?.feet?10:0);
export const trimWidth=t=>t?.kind==='end'?18:t?.width??0;
export const trimAllowance=s=>trimWidth(s.surround?.left)+trimWidth(s.surround?.right);
export const floorSide=(spec,key)=>Boolean(plinthFoot(spec)&&spec.feet[key]==='side');
export const plinthClearanceMm=3;
export function plinthPanel(spec){
 const leg=plinthFoot(spec);
 if(!leg)return null;
 const height=leg.height-plinthClearanceMm;
 // A floor-standing side interrupts the run. Its outer segment is a
 // separate blank, otherwise the continuous board reaches the wall.
 const inset=side=>floorSide(spec,side)?spec.thickness:-plinthExtension(spec,side);
 const left=inset('left'),right=inset('right');
 return {height,width:spec.width-left-right,x:(left-right)/2,
   z:spec.depth/2-spec.feet.front+30+spec.thickness/2};
}
export function plinthExtension(s,side){
 const t=s.surround?.[side];
 return !s.kitchenModel&&s.overallWidth!=null&&t?.start==='plinth'&&plinthFoot(s)?trimWidth(t):0;
}
export function plinthBoards(s,panel=plinthPanel(s)){
 if(!panel)return [];
 const parts=[{...panel,key:'plinth',label:'Цоколь'}];
 for(const side of ['left','right']){
  const width=plinthExtension(s,side);
  if(!width||!floorSide(s,side))continue;
  const left=side==='left';
  parts.push({...panel,width,key:'plinth-'+side,label:'Цоколь под планкой '+(left?'слева':'справа'),
   x:(left?-1:1)*(s.width+width)/2});
 }
 return parts;
}
