// Modus, assembly drawings 1–9, pp. 76–79, 137. Sizes are in mm.
import catalogue from './modus-kitchen.json' with {type:'json'};
import {layoutModusKitchen} from './modus-kitchen.mjs';

export const kbTall=id=>['tall-fridge','tall-appliance','tall-storage','tall-cargo'].includes(id);
export const kbLower=id=>id?.startsWith('base-')&&id!=='base-vitrine';
export const twDoor=id=>['base-swing','wall-swing'].includes(id);
export const isTW=f=>f?.sku==='TW 08'||f?.sku==='TW 09';
export const twLoss=f=>isTW(f)?catalogue.profiles[f.sku].sub:0;
export const pairFor=sku=>sku==='KB 96'?'KB 95':'KB 91';
// KB 81/82 nose overhangs the 18 mm end by up to 18.6 mm from the outer plane.
// Reserve a 20.5 mm reveal on the pull edge. Preserve an already narrower front.
export function verticalFront(s,left,width){
 const fit=s.kitchenModusFit;
 if(!['KB 81','KB 82'].includes(fit?.sku))return {left,width};
 const a=fit.side==='left'?Math.max(left,20.5):left;
 const b=fit.side==='right'?Math.min(left+width,s.width-20.5):left+width;
 if(b-a<80)throw Error('Для вертикального профиля нужен более широкий фасад.');
 return {left:a,width:b-a};
}
export function checkInstalled(s){
 const f=s.kitchenModusFit;
 if(!f)return;
 const id=s.kitchenModel,p=catalogue.profiles[f.sku];
 if(!p||!p.colors.includes(f.color))throw Error('Недоступная отделка профиля Modus.');
 if(s.kitchenKB||s.kitchenPullMap||s.kitchenHandlePosition||s.kitchenPenalLowerHandle||Object.keys(s.front?.handles??{}).length||
    Object.values(s.front?.hinges??{}).some(h=>h.push||h.modusHandle||h.modusFrame))
  throw Error('Уберите другую ручку, врезной профиль или открывание нажатием.');
 if(isTW(f)){
  if(!twDoor(id)||s.front?.topProfile||!s.front||s.front.swing==='pair'&&s.width<260)
   throw Error('Для TW 08 и 09 нужен прямой распашной шкаф с плитным фасадом.');

 }else if(p.group==='vertical'){
  if(!kbTall(id)||s.front?.topProfile||!['left','right'].includes(f.side)||s.thickness!==18)
   throw Error('Выберите сторону профиля на пенале с боковиной 18 мм.');
  if(f.compensator&&id!=='tall-appliance')throw Error('Компенсатор KB 80 устанавливается только у духовки.');
 }else if(!kbLower(id)||!s.front?.topProfile||!['KB 92','KB 96'].includes(f.sku))
   throw Error('Для нижнего модуля нужен верхний L-профиль KB 92 или 96.');
 if(f.light&&f.sku!=='KB 96')throw Error('Канал LED предусмотрен только у пары KB 96 и 95.');
}
export function lowerRuns(s,runs){
 const f=s.kitchenModusFit;
 if(!f||!kbLower(s.kitchenModel)||isTW(f))return runs;
 return runs.map(run=>{
   const middle=run.kind==='S',sku=middle?pairFor(f.sku):f.sku,p=catalogue.profiles[sku];
   const [depth,h]=p.recess,top=middle?(run.cutTop+run.cutBottom+h)/2:run.cutTop;
   return {...run,kb:sku,article:sku+' '+f.color,top,cutTop:top,cutBottom:top-h,sideCutHeight:h,kbDepth:depth};
 });
}
export function lowerLayout(s,run,span,joint){
 const f=s.kitchenModusFit,ends=[...(f.ends??['plain','plain'])];
 if(joint)ends[joint==='left'?0:1]='cornerInside';
 const fit=layoutModusKitchen(catalogue,run.kb,{color:f.color,ends,light:f.light,span});
 return {fit,ends};
}
export function tallLayout(s){
 const f=s.kitchenModusFit;
 if(!f||!kbTall(s.kitchenModel))return [];
 const side=f.side==='right'?1:-1;
 const parts=[{fit:layoutModusKitchen(catalogue,f.sku,{span:s.height,color:f.color}),side,base:0}];
 if(f.compensator){
   const base=s.workshop.ovenLevel;
   if(!Number.isFinite(base)||base<0||base+580>s.height)throw Error('Проверьте положение духовки под KB 80.');
   parts.push({fit:layoutModusKitchen(catalogue,'KB 80',{span:580,color:f.compensator}),side,base});
 }
 return parts;
}
export function twLayout(s,width,height){
 const f=s.kitchenModusFit;
 if(!isTW(f))return null;
 const edge=s.kitchenModel==='wall-swing'?'bottom':'top';
 const fit=layoutModusKitchen(catalogue,f.sku,{color:f.color,span:width,width,height,edge,thickness:16,glass:4});
 return {fit,glassHeight:+(fit.panel.height-1.3).toFixed(3),edge};
}
