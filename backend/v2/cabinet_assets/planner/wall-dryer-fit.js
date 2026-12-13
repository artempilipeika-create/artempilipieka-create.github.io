// Shared by the stock BAZIS catalogue and configurable cabinets.
// All vertical coordinates are measured from the bottom of the cabinet, in mm.
// Keep the server validation in wall_dryer_fit.py in sync with this calculation.
(function(root){
 'use strict';
 const hingeOffset=130,hingeClearance=25;
 function measure(series,levels,{inset=false,shelfDrop=0,topProfile=false}={}){
  const bands=levels.map((h,i)=>[h-(series==='MOUNT'?15:42),
   h+(series==='MOUNT'?12:series==='INOX'?24:i===0&&series==='GRIDLI'?48:45)]);
  const leafGap=topProfile?30:1.5+(inset?18:0);
  const hinge=Math.ceil(bands.at(-1)[1]+hingeClearance+hingeOffset+leafGap);
  const opening=Math.ceil(levels.at(-1)+100+18+shelfDrop);
  return {series,levels,bands,hingeClearance,minimum:Math.max(hinge,opening),hingeLimited:hinge>=opening};
 }
 function stock(v){
  // The earlier MOUNT catalogue uses a 395 mm drilling line above an 18 mm bottom.
  const levels=v.dryer_mounts?[...new Set(v.dryer_mounts.map(row=>row[1]))].sort((a,b)=>a-b):[83,413];
  return measure((v.dryer??'mount').toUpperCase(),levels);
 }
 function heightError({series,minimum,hingeLimited},height){
  if(height>=minimum)return '';
  const reason=hingeLimited?'верхняя петля попадает в зону крепления сушки':'над верхним ярусом нужно оставить 100 мм';
  return series+' · '+reason+'. Высота корпуса '+height+' мм, не хватает '+(minimum-height)+
   ' мм. Увеличьте высоту корпуса до '+minimum+' мм.';
 }
 function depthError(series,depth,free,low,high){
  if(free>=low&&(!high||free<=high))return '';
  const required=high?low+'–'+high:'от '+low,delta=(free<low?low:high)-free;
  return series+' · нужна полезная глубина '+required+' мм. Сейчас '+free+' мм, '+
   (delta>0?'не хватает ':'превышение на ')+Math.abs(delta)+' мм. '+(delta>0?'Увеличьте':'Уменьшите')+
   ' глубину боковины до '+(depth+delta)+' мм.';
 }
 function stockError(v,it){
  const fit=stock(v);
  return heightError(fit,it.height)||depthError(fit.series,it.depth,it.depth-(v.back==='groove'?14:0),280);
 }
 function advice(deficit,prefs){
  if(!(deficit>0)||!prefs?.upperLevelMode)return '';
  const mezz=prefs.upperMezzanine?.height;
  if(mezz-deficit>=150)return ' Уменьшите высоту антресоли с '+mezz+' до '+(mezz-deficit)+' мм.';
  if(prefs.apron-deficit>=350)return ' Уменьшите высоту фартука с '+prefs.apron+' до '+(prefs.apron-deficit)+' мм.';
  return '';
 }
 root.MF_DRYER_FIT=Object.freeze({measure,hingeOffset,stock,stockError,heightError,depthError,advice});
})(globalThis);
