import {previewDrawerFit} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {metalDrawerSystems} from './workshop-drawer-kits.mjs';

export const drawerSeriesOptions=[
 ['legrabox','Blum LEGRABOX'],['aq','Westline AQ LineBox'],
 ['slimbox','AKS Slimbox Evolution'],['slimbox-push','AKS Slimbox Evolution Push']
];
export const slimHeights=[[230,199],[202,167],[151,116],[116,84]];
const seriesOf=system=>drawerSeriesOptions.map(([id])=>id).reverse().find(id=>system?.startsWith(id));
function outside(series){
 if(series==='legrabox')return ['legrabox-f','legrabox-c','legrabox-m'].map(system=>({system}));
 if(series==='aq')return ['aq-203','aq-171','aq-120','aq-88'].map(system=>({system}));
 if(series==='slimbox'||series==='slimbox-push')return slimHeights.map(([boxHeight])=>({system:series,boxHeight}));
 throw Error('Выберите серию шуфляд нижнего ряда.');
}
function inside(series,graphite){
 if(series==='aq')return ['aq-inner-203','aq-inner-88'].map(id=>id+(graphite?'-graphite':''));
 if(series?.startsWith('slimbox'))return ['slimbox-inner'];
 return ['legrabox-inner-c','legrabox-inner-m'];
}

// Separate face sizes from box sizes. A pinned length can also be used with
// automatic height (e.g. behind a waste pipe). Try actual compatible kits.
function fitAt(s,bank,behind,standard){
 const hidden=bank.hidden,choices=[];
 if(hidden){
  hidden.behind=behind;
  if(bank.faces[behind].dryer)throw Error('За фасадом уже стоит сушка. Освободите один из двух фасадов для скрытой шуфляды.');
 }
 for(const face of bank.faces){
  if(!bank.series||face.manualBox||face.dryer)continue;
  const d=!s.kitchenOverrides?.includes('drawers')?s.workRules?.drawer:null;
  const height=d?.family===bank.series?d.side:0;
  const variants=outside(bank.series).filter(({system,boxHeight})=>!height||
    (boxHeight??({'legrabox-m':90,'legrabox-c':177,'legrabox-f':241})[system]??Number(system.slice(3)))===height).filter(({system,boxHeight})=>!face.guideLength||
   metalDrawerSystems[system].sizes.some(size=>(!boxHeight||size.nativeHeight===boxHeight)&&
     size.kits.some(k=>!k.missing&&k.length===face.guideLength)));
  if(!variants.length)throw Error('В выбранной серии нет направляющей '+face.guideLength+' мм. Измените длину или верните «Авто».');
  delete face.boxHeight;
  choices.push([face,variants]);
 }
 if(hidden?.autoBox){
  const host=bank.faces[behind];
  const series=(!host.manualBox&&bank.series)||seriesOf(host.system)||bank.series;
  choices.push([hidden,inside(series,hidden.system?.endsWith('-graphite')).map(system=>({system}))]);
 }
 // Prove the minimum first, so an error describes the actual missing space.
 // The heights share space only on the host. Maximise its main box first.
 for(const [target,options] of choices)Object.assign(target,options.at(-1));
 try{previewDrawerFit(s);}
 catch(error){
  if(!standard||!error.drawerGap?.index)throw error;
  // Gola S and L occupy different heights. Keep the two small fronts
  // paired and transfer only the missing whole millimetres from below.
  for(let n=0;n<2;n++){
   const shift=error.drawerGap.mm;
   bank.faces[0].height-=2*shift;
   bank.faces[1].height+=shift;
   bank.faces[2].height+=shift;
   try{previewDrawerFit(s);break;}
   catch(next){if(!next.drawerGap?.index||n===1)throw next;error=next;}
  }
 }
 for(const [target,options] of choices){
  for(const candidate of options){
   Object.assign(target,candidate);
   try{previewDrawerFit(s);break;}
   catch(error){if(candidate===options.at(-1))throw error;}
  }
 }
}

export function resolveDrawerFit(s,standard=false){
 const bank=s.drawerBanks?.[0],hidden=bank?.hidden;
 if(!bank||!bank.series&&!hidden?.autoPosition&&!hidden?.autoBox&&!bank.faces.some(f=>f.guideLength||f.boxHeight)&&!hidden?.guideLength)return;
 const positions=hidden?.autoPosition?[1,0].filter(i=>!bank.faces[i].dryer):[hidden?.behind];
 if(!positions.length)throw Error('Оба фасада заняты сушками. Для скрытой шуфляды освободите один фасад.');
 let firstError;
 for(const index of positions){
  try{fitAt(s,bank,index,standard);return;}
  catch(error){firstError??=error;}
 }
 throw firstError;
}
