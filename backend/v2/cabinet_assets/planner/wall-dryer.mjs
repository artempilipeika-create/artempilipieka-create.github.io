import './wall-dryer-fit.js?v=20261213-dryer-fit';
import kits from './wall-dryers.json' with {type:'json'};
import {rearClearance} from './panel-machining.mjs';
import {depthBehindDoor} from './wardrobe-hinge-layout.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

// FR3D holes are [height above the fitting origin, distance back from its front].
// In particular, the reference frames of INOX and FOCUS have zero depth.
export const wallDryers=Object.entries(kits).map(([article,p])=>({...p,article}));
export const dryerWidths=[...new Set(wallDryers.map(p=>p.width))].sort((a,b)=>a-b);
export const dryerFor=article=>wallDryers.find(p=>p.article===article);
export const dryerLabel=p=>p.series+' · '+p.finish+(p.series==='GRIDLI'?(p.profile?' · с профилем':' · без профиля'):'');
export function dryerAtWidth(width,current){
 const choices=wallDryers.filter(p=>p.width===width),was=dryerFor(current);
 return choices.find(p=>was&&dryerLabel(was)===dryerLabel(p))??
  choices.find(p=>p.series===was?.series&&p.profile===was.profile)??choices.find(p=>p.series==='INOX')??
  choices.find(p=>p.series==='MOUNT'&&p.finish==='белый')??choices[0];
}
export function dryerWidthAdvice(width){
 const larger=dryerWidths.find(w=>w>width),smaller=dryerWidths.filter(w=>w<width).at(-1);
 const choices=[larger,smaller].filter(Boolean).join(' или ');
 const reason=larger?'Для сушки на '+larger+' мм не хватает '+(larger-width)+' мм по ширине. ':
  'Корпус шире самой большой сушки на '+(width-smaller)+' мм. ';
 return reason+'На вкладке «Размеры» выберите ширину '+choices+' мм.';
}
export function setDryerWidth(f,width){
 const selected=dryerAtWidth(width,f.dryerArticle);
 if(!selected)throw Error(dryerWidthAdvice(width));
 f.width=width;f.dryerArticle=selected.article;
 if(width>600)f.swing='pair';
 if(selected.profile)f.workLight=false;
}
export function configureDryer(s,f){
 const p=dryerFor(f.dryerArticle);
 if(!p||p.width!==s.width)throw Error('Выберите сушку под ширину шкафа '+s.width+' мм.');
 const gap=f.dryerGap??250;
 if(!Number.isInteger(gap)||gap<200||gap>300)throw Error('Укажите чистый проём над полкой от 200 до 300 мм.');
 s.kitchenDryer={article:p.article,gap};
 s.front.offset=globalThis.MF_DRYER_FIT.hingeOffset;
 if(s.shelves){s.topGaps=[gap];s.shelfLevels=[[null]];}
 if(p.profile){
  if(f.workLight)throw Error('У этой сушки вместо дна профиль. Отключите подсветку под дном или выберите сушку без профиля.');
  s.bottomFit='none';
 }
 dryerLayout(s);
}
export function dryerFit(p,options){
 const bottom=p.profile?0:18;
 return globalThis.MF_DRYER_FIT.measure(p.series,[bottom+p.holes[0][0],bottom+p.holes.at(-1)[0]],options);
}
export function dryerLayout(s){
 const d=s.kitchenDryer;if(!d)return null;
 const p=dryerFor(d.article);
 if(!p||p.width!==s.width||s.thickness!==18||s.kitchenModel!=='wall-dryer')throw Error('Проверьте ширину корпуса и артикул сушки.');
 if(s.shelves!==Number(s.height>850)||s.shelves&&s.topGaps?.[0]!==d.gap||p.profile!==(s.bottomFit==='none'))throw Error('Пересоберите дно и полку по выбранной сушке.');
 const inset=Math.max(0,...Object.keys(s.front.hinges).map(key=>depthBehindDoor(s,key)));
 const rear=rearClearance(s),free=s.depth-rear-inset;
 const shelfDrop=s.shelves?d.gap+s.thickness:0;
 const options={inset:inset>0,shelfDrop,topProfile:s.front.topProfile};
 const fit=dryerFit(p,options);
 const {heightError,depthError}=globalThis.MF_DRYER_FIT;
 const problem=heightError(fit,s.height)||depthError(p.series,s.depth,free,p.minDepth,p.maxDepth);
 if(problem){
  const alternative=wallDryers.filter(other=>other.width===s.width&&other.profile===p.profile&&
   !depthError(other.series,s.depth,free,other.minDepth,other.maxDepth)&&
   dryerFit(other,options).minimum<=s.height)
   .sort((a,b)=>dryerFit(a,options).minimum-dryerFit(b,options).minimum)[0];
  const suggestion=alternative?' Подойдёт '+alternative.series+' (арт. '+alternative.article+').':'';
  throw Object.assign(Error(problem+suggestion),{dryerFit:true,deficit:fit.minimum-s.height,alternative});
 }
 // Keep plate/cup mounting pitches rigid. NORWIG adjusts at the end profiles only.
 const useful=p.series==='NORWIG'?free:p.depth;
 const allowance=free-useful;
 const setback=inset+(p.series==='INOX'?Math.min(allowance,s.backMount?20:0):allowance/2);
 const front=s.depth/2-setback,y=p.profile?0:s.thickness;
 const holes=p.holes.map(([h,z])=>({y:y+h,fromFront:setback+z+(useful-p.depth)/2,diameter:p.drill[0],depth:p.drill[1]}));
 const ceiling=s.height-s.thickness-shelfDrop;
 return {...fit,p,y,front,rear:front-useful,center:front-useful/2,free,holes,ceiling,setback};
}
export function nativeDryers(items){
 const ids=new Set(items.map(it=>it.item_id)),out=[];
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g?.spec.kitchenDryer||it.item_id!==g.group_id+':left')continue;
  const s=g.spec,layout=dryerLayout(s),{p,front,y,holes}=layout,rotation=it.rotation??0,at=localPoint(it,rotation);
  const joined=g.group_id+':right';
  if(!ids.has(joined))throw Error('Для сушки нужны обе боковины шкафа.');
  const face=at.z+it.depth/2;
  out.push({name:'Сушка '+dryerLabel(p)+' '+p.width+' мм',article:p.article,wardrobe_fitting:'dryer-'+p.article,
   fitting_id:'wall-dryer',source_file:p.file,source_sha256:p.sha,rotation,host_blank_id:it.item_id,joined_panel_id:joined,
   span_mm:s.width-2*s.thickness,dryer_holes:holes,dryer_depth_mm:front-layout.rear,
   position:{...worldPoint({x:at.x+(s.width-s.thickness)/2,z:face+layout.center-s.depth/2},rotation),y:it.elevation_mm+y}});
 }
 return out;
}
