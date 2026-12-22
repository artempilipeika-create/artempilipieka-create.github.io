import './wall-dryer-fit.js?v=20261213-dryer-fit';
import kits from './wall-dryers.json' with {type:'json'};
import {rearClearance} from './panel-machining.mjs';
import {depthBehindDoor} from './wardrobe-hinge-layout.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

// FR3D holes are [height above the fitting origin, distance back from its front].
// In particular, the reference frames of INOX and FOCUS have zero depth.
export const wallDryers=Object.entries(kits).map(([article,p])=>({...p,article}));
export const dryerFor=article=>wallDryers.find(p=>p.article===article);
// Keep the full source list for existing assemblies, machining and BAZIS export.
// The 450 mm kit is only available to the cabinet already using it.
export const dryerChoices=current=>wallDryers.filter(p=>p.article!=='123861'||p.article===current);
export const dryerWidthsFor=current=>[...new Set(dryerChoices(current).map(p=>p.width))].sort((a,b)=>a-b);
export const dryerWidths=dryerWidthsFor();
export const dryerLabel=p=>p.series+' · '+p.finish+(p.series==='GRIDLI'?(p.profile?' · с профилем':' · без профиля'):'');
export function dryerAtWidth(width,current){
 const choices=dryerChoices(current).filter(p=>p.width===width),was=dryerFor(current);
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
 f.width=width;if(f.dryerArticle!==selected.article){delete f.dryerLift;delete f.dryerInset;}
 f.dryerArticle=selected.article;
 if(width>600)f.swing='pair';
 if(selected.profile)f.workLight=false;
}
export function setDryerBody(f,width){
 f.width=width;
 if(width>600)f.swing='pair';
 f.dryerSide??='right';
}
export function selectDryerKit(f,width){
 const selected=dryerAtWidth(width,f.dryerArticle);
 if(!selected)throw Error(dryerWidthAdvice(width));
 if(f.dryerArticle!==selected.article){delete f.dryerLift;delete f.dryerInset;}
 f.dryerArticle=selected.article;
 if(selected.profile)f.workLight=false;
 setDryerBody(f,f.width);
}
// The nominal width includes two 18 mm sides. The post replaces one of them.
export function dryerBay(s){
 const d=s.kitchenDryer;
 if(!d?.side)return null;
 const p=dryerFor(d.article),free=s.width-p.width-18,left=d.side==='left';
 const top=d.full?s.height-18:s.height-36-d.gap,base=p.profile?0:18;
 if(free<82)throw Error('Для стойки 18 мм и отделения под полки не хватает '+(82-free)+' мм. Увеличьте ширину до '+(p.width+100)+' мм или выберите меньшую сушку.');
 if(!['left','right'].includes(d.side)||!Number.isInteger(d.count)||d.count<1||d.count>5||!d.full&&!s.shelves)throw Error('Проверьте стойку и число боковых полок.');
 const step=(top-18)/(d.count+1);
 if(step<78)throw Error('Мало высоты для боковых полок. Уменьшите их количество.');
 let levels=Array.from({length:d.count},(_,i)=>Math.round(18+(i+1)*step));
 if(d.openings){
  const {gaps,locks}=d.openings,free=top-18*(d.count+1)-gaps.reduce((a,v)=>a+(v??0),0);
  const rest=gaps.filter(v=>v==null).length;
  if(gaps.length!==d.count+1||locks.some(i=>gaps[i]==null)||!rest&&free||free<60*rest)
   throw Error('Проверьте размеры боковых проёмов у сушки.');
  let at=18,i=0;
  levels=gaps.slice(0,-1).map(mm=>{
   const size=mm??(Math.round((i+1)*free/rest)-Math.round(i++*free/rest));
   if(!Number.isInteger(size)||size<60)throw Error('Для полок у сушки оставьте от 60 мм в свету.');
   at+=size+18;return at-18;
  });
 }
 return {left,free,mid:(left?-1:1)*(p.width-s.width/2-9),base,top,levels};
}
// The clear gap above the shelf excludes both the roof and the shelf.
export function dryerGapLimit(p,height,width,full,count=1,lift=0){
 const upper=dryerFit(p).levels.at(-1)+lift;
 const rack=Math.floor(height-18-18-upper-100);
 const bay=width>p.width&&!full?Math.floor(height-36-18-78*(count+1)):Infinity;
 return {max:Math.min(rack,bay),reason:bay<rack?'для боковых полок мало места':'над верхним ярусом нужно оставить 100 мм от оси крепления'};
}
export function configureDryer(s,f){
 const p=dryerFor(f.dryerArticle);
 if(!p)throw Error('Выберите артикул сушки.');
 if(p.width>s.width)throw Error('Не хватает '+(p.width-s.width)+' мм по ширине. Увеличьте ширину до '+p.width+' мм или выберите меньшую сушку.');
 const gap=f.dryerGap??250;
 if(!Number.isInteger(gap)||gap<200||gap>3000)throw Error('Укажите чистый проём над полкой от 200 мм целым числом.');
 if(s.shelves){
  const {max,reason}=dryerGapLimit(p,s.height,s.width,f.dryerFull,f.dryerCount,f.dryerLift);
  if(gap>max){
   const deficit=gap-max;
   const fix=max>=200?'Уменьшите проём до '+max+' мм или увеличьте высоту корпуса до '+(s.height+deficit)+' мм.':
    'Увеличьте высоту корпуса до '+(s.height+deficit)+' мм.';
   throw Object.assign(Error(p.series+' · арт. '+p.article+' · '+reason+'. Не хватает '+deficit+' мм. '+fix),
    {dryerFit:true,deficit,maxGap:max});
  }
 }
 s.kitchenDryer={article:p.article,gap,
  ...(f.dryerLift!=null&&f.dryerLift!==0?{lift:f.dryerLift}:{}),
  ...(f.dryerInset!=null?{setback:f.dryerInset}:{}),...(p.width<s.width?{side:f.dryerSide??'right',full:!s.shelves||Boolean(f.dryerFull),count:f.dryerCount??1}:{})};
 if(s.kitchenDryer.side){
  if(f.dryerOpenings)s.kitchenDryer.openings=structuredClone(f.dryerOpenings);
  const fixings=Array.from({length:s.kitchenDryer.count},(_,i)=>f.dryerFixings?.[i]??f.shelfFixing??'95388');
  if(fixings.some(code=>!['95388','cam_dowel','confirmat'].includes(code)))throw Error('Выберите крепление боковой полки.');
  if(fixings.some(code=>code!=='95388'))s.kitchenDryer.fixings=fixings;
 }
 s.front.offset=globalThis.MF_DRYER_FIT.hingeOffset;
 if(s.shelves){s.topGaps=[gap];s.shelfLevels=[[null]];}
 if(p.profile){
  if(f.workLight)throw Error('У этой сушки вместо дна профиль. Отключите подсветку под дном или выберите сушку без профиля.');
  s.bottomFit='none';
 }
 dryerLayout(s);
}
export function dryerFit(p,options){
 const bottom=(p.profile?0:18)+(options?.lift??0);
 return globalThis.MF_DRYER_FIT.measure(p.series,[bottom+p.holes[0][0],bottom+p.holes.at(-1)[0]],options);
}
export function dryerLayout(s){
 const d=s.kitchenDryer;if(!d)return null;
 const p=dryerFor(d.article);
 if(!p||(!d.side&&p.width!==s.width)||s.thickness!==18||s.kitchenModel!=='wall-dryer')throw Error('Проверьте ширину корпуса и артикул сушки.');
 if(s.shelves!==Number(s.height>850)||s.shelves&&s.topGaps?.[0]!==d.gap||p.profile!==(s.bottomFit==='none'))throw Error('Пересоберите дно и полку по выбранной сушке.');
 const bay=dryerBay(s);
 const inset=Math.max(0,...Object.keys(s.front.hinges).map(key=>depthBehindDoor(s,key)));
 const rear=rearClearance(s),free=s.depth-rear-inset;
 const shelfDrop=s.shelves?d.gap+s.thickness:0;
 const lift=d.lift??0;
 if(!Number.isInteger(lift)||lift<0||lift>2400||p.profile&&lift)
  throw Error(p.profile?'Нижняя рама заменяет дно. Подъём комплекта недоступен.':'Укажите подъём сушки целым числом от 0 мм.');
 const options={inset:inset>0,shelfDrop,topProfile:s.front.topProfile,lift};
 const fit=dryerFit(p,options);
 const {heightError,depthError}=globalThis.MF_DRYER_FIT;
 const problem=heightError(fit,s.height)||depthError(p.series,s.depth,free,p.minDepth,p.maxDepth);
 if(problem){
  const alternative=dryerChoices().filter(other=>other.width===p.width&&other.profile===p.profile&&
   !depthError(other.series,s.depth,free,other.minDepth,other.maxDepth)&&
   dryerFit(other,options).minimum<=s.height)
   .sort((a,b)=>dryerFit(a,options).minimum-dryerFit(b,options).minimum)[0];
  const suggestion=alternative?' Подойдёт '+alternative.series+' (арт. '+alternative.article+').':'';
  throw Object.assign(Error(problem+suggestion),{dryerFit:true,deficit:fit.minimum-s.height,alternative});
 }
 // Keep plate/cup mounting pitches rigid. NORWIG adjusts at the end profiles only.
 const useful=p.series==='NORWIG'?free:p.depth;
 const allowance=free-useful;
 const automatic=inset+(p.series==='INOX'?Math.min(allowance,s.backMount?20:0):allowance/2);
 const setback=d.setback??automatic;
 if(d.setback!=null&&(!Number.isInteger(setback)||setback<inset||setback>inset+allowance))
  throw Error('Отступ сушки от переднего торца должен быть от '+inset+' до '+(inset+allowance)+' мм. Проверьте фасад и заднюю стенку.');
 const front=s.depth/2-setback,y=(p.profile?0:s.thickness)+lift;
 // The lower axis is pinned by the source fitting. The upper one is
 // checked by dryerFit and any intermediate axes by the hinge solver.
 const axis=fit.hingeClearance,lower=globalThis.MF_DRYER_FIT.hingeOffset+1.5+(inset?18:0);
 if(lift&&fit.bands.some(([lo,hi])=>lower>lo-axis&&lower<hi+axis))
  throw Error('Подъём сушки пересекает нижнюю петлю. Измените высоту комплекта или верните автоматическую установку.');
 const holes=p.holes.map(([h,z])=>({y:y+h,fromFront:setback+z+(useful-p.depth)/2,diameter:p.drill[0],depth:p.drill[1]}));
 const ceiling=s.height-s.thickness-shelfDrop;
 const offset=(p.width-s.thickness)/2+(bay?.left?s.width-p.width:0);
 return {...fit,p,offset,bay,y,front,rear:front-useful,center:front-useful/2,free,holes,ceiling,setback,automatic,minInset:inset,maxInset:inset+allowance};
}
export function nativeDryers(items){
 const ids=new Set(items.map(it=>it.item_id)),out=[];
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g?.spec.kitchenDryer||it.item_id!==g.group_id+':left')continue;
  const s=g.spec,layout=dryerLayout(s),{p,front,y,holes}=layout,rotation=it.rotation??0,at=localPoint(it,rotation);
  const post=g.group_id+':niche-0-0-divider';
   const host=layout.bay?.left?post:it.item_id,joined=layout.bay&&!layout.bay.left?post:g.group_id+':right';
  if(!ids.has(host)||!ids.has(joined))throw Error('Для сушки нужны обе боковины шкафа.');
  const face=at.z+it.depth/2;
  out.push({name:'Сушка '+dryerLabel(p)+' '+p.width+' мм',article:p.article,wardrobe_fitting:'dryer-'+p.article,
   fitting_id:'wall-dryer',source_file:p.file,source_sha256:p.sha,rotation,host_blank_id:host,joined_panel_id:joined,
   span_mm:p.width-2*s.thickness,dryer_holes:holes,dryer_depth_mm:front-layout.rear,
   position:{...worldPoint({x:at.x+layout.offset,z:face+layout.center-s.depth/2},rotation),y:it.elevation_mm+y}});
 }
 return out;
}
