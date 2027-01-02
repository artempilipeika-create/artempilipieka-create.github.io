// The same catalogue selectors are used when constructing parts, moving a handle
// and redisplaying a saved module. Physical fittings always retain their own size.
import {singleChoice,liftOptions} from './aventos-single.mjs';
import {compactRanges} from './aventos-compact.mjs';
import {hfChoice,hfOptions} from './hf-top.mjs';
import {hkChoice,hkOptions} from './hk-top.mjs';

export const liftFamilies=[
 ['hf-top','HF top','Два складных фасада',300,480,1200,264,hfOptions],
 ['hk-top','HK top','Один откидной фасад',200,209,600,261,hkOptions],
 ['hl-top','HL top','Параллельный подъём',336,300,580,264,liftOptions.HL],
 ['hs-top','HS top','Фасад над шкафом',336,350,800,264,liftOptions.HS],
 ['hk-s','HK-S','Малый откидной фасад',336,200,600,200,compactRanges['HK-S']],
 ['hk-xs','HK-XS','Один или два подъёмника',336,240,600,200,compactRanges['HK-XS']],
 ['hki','HKi','Врезной подъёмник',336,200,600,271,compactRanges.HKi]
].map(([key,title,description,w,lo,hi,d,options])=>({
 id:'wall-'+key,family:title.split(' ')[0],name:'AVENTOS '+title,description,
 photo:'/account/planner/drawer-kit-photos/aventos-'+key+'.jpg',
 codes:[...new Set(options.map(([code])=>code))],width:[w,1200],height:[lo,hi],depth:[d,1200]
}));
export function liftFamily(s){
 if((s?.kitchenModel??s?.id)!=='wall-loft')return;
 const family=(s.kitchenSingle??s.single)?.family??((s.kitchenHF||s.hf)?'HF':(s.kitchenHK||s.hk)?'HK':'');
 return liftFamilies.find(f=>f.family===family);
}
function choose(s){
 return s.kitchenSingle?singleChoice(s):s.kitchenHF?hfChoice(s):hkChoice(s);
}
export function liftSummary(s){
 const r=choose(s);
 const pair=r.sides?.length===1?(r.sides[0]==='right'?'справа':'слева'):'пара';
 const code=r.article||r.lift;
 return {code,label:[code,pair,r.arm,r.axes?.length?'петель '+r.axes.length+(s.kitchenHF?' + '+r.axes.length:''):''].filter(Boolean).join(' · ')};
}
// Find the continuous range around the saved width. A pinned HK-XS part can
// have two separate capacity ranges for one and two lifts. Never give a
// neighbour a width in the gap between them.
const cached=new WeakMap();
export function liftWidths(spec){
 const family=liftFamily(spec);
 if(!family)return;
 const key=JSON.stringify([spec.width,spec.height,spec.depth,spec.facadeGaps,spec.kitchenSingle,spec.kitchenHF,spec.kitchenHK]);
 const prev=cached.get(spec);
 if(prev?.key===key)return prev.limits;
 const valid=width=>{try{choose({...spec,width});return true}catch{return false}};
 if(!valid(spec.width))return {min:spec.width,max:spec.width};
 let [left,right]=family.width;
 const q=spec.kitchenSingle;
 if(family.family==='HK-XS'&&(!q.side||q.side==='auto')&&q.choice!=='auto'&&q.choice!=='20K1501'){
  const pair=width=>spec.height*((width-3)*(spec.height-4)*q.gramsM2/1e9+2*q.handleG/1000)>=1800;
  let lo=left,hi=right+1;
  while(lo<hi){
   const mid=Math.floor((lo+hi)/2);
   if(pair(mid))hi=mid;else lo=mid+1;
  }
  if(pair(spec.width))left=lo;else right=Math.min(right,lo-1);
 }
 let a=spec.width,b=spec.width;
 while(left<a){
  const mid=Math.floor((left+a)/2);
  if(valid(mid))a=mid;else left=mid+1;
 }
 while(b<right){
  const mid=Math.ceil((right+b)/2);
  if(valid(mid))b=mid;else right=mid-1;
 }
 const limits={min:a,max:b};
 cached.set(spec,{key,limits});return limits;
}