import {localPoint,worldPoint} from './blank-bindings.mjs';
import {backTrim,backSideTrim,rearClearance} from './panel-machining.mjs';
import {endMethod} from './case-fasteners.mjs';
import {jointRows,dividerScheme} from './carcass-joints.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {footInset,footStock,individualStock} from './wardrobe-layout.mjs';

import {plinthFeet,plinthFoot,plinthBoards,plinthReturns,plinthRear,plinthGap,maxPlinthGap,frontPlinth,rearPlinth,trimAllowance,trimWidth} from './plinth-options.mjs';
import {KITCHEN_FOOT_SIDE_MM,cornerSpec} from './furniture-core.mjs';
import footMeshes from './plinth-foot-meshes.json' with {type:'json'};

import {decorativeFeet,centralFoot,decorativePlan,turn} from './decor-feet.mjs';
export const feetCatalogue=[{article:'118779',name:'Регулятор М6',category:'end',height:10,diameter:20,drillDepth:16,
 file:'Регулятор уровня М6_8_16 черный (118779).fr3d',sha:'9d939e3cbf71b17dad69eacce37b305d323b6dc2e7898e3861e6772f81c87090'},...plinthFeet.map(leg=>({...leg,category:'plinth'})),...decorativeFeet];

// Saved designs keep their drilling layout until the cabinet is rebuilt.
const customSides=s=>['left','right'].some(side=>footStock(s,side)!==s.thickness);
function verifyDividerFoot(z,rear,front){
 if(![z,rear,front].every(Number.isFinite)||z<rear+10-.001||z>front-10+.001)
  throw Error('Для опоры М6 от оси до каждого торца перегородки нужно не менее 10 мм. Проверьте отступы опоры, заднее ребро и заглубление перегородки.');
}
function innerAxes(spec){
 const dividers=[];
 let x=footStock(spec,'left')-spec.thickness/2;
 for(const [index,opening] of sectionWidths(spec).slice(0,-1).entries()){
   x+=opening+spec.thickness;
   dividers.push({x,index});
 }
 if(spec.feet.layout!=='width')return dividers.length?dividers:spec.width>900?[{x:spec.width/2}]:[];
 if(spec.width<=800)return [];
 const centre=spec.width/2;
 const exact=spec.bottomFit==='none'&&customSides(spec);
 return [{x:centre,index:dividers.find(axis=>exact?axis.x===centre:Math.abs(axis.x-centre)<9)?.index}];
}

export function wardrobeFootChoice(fields,leg){
 const current=feetCatalogue.find(p=>p.article===fields.feet?.article),old=fields.feet;
 if(current===leg&&old?.positions)return structuredClone(old);
 if(leg.category==='decor'){
  const prior=current?.category==='decor'?old:null;
  return {article:leg.article,front:prior?.front??10,rear:prior?.rear??10};
 }
 const keep=leg.plinth&&current?.plinth;
 const floorGap=old?.floorGap!=null&&(leg.plinth||leg.category==='end')?Math.min(old.floorGap,leg.height):null;
 return {...(keep?old:{}),article:leg.article,front:keep?old.front:leg.plinth?80:50,rear:keep?old.rear:50,
   ...(floorGap!=null?{floorGap}:{})};
}
export function fitsFoot(fields,leg){
 if(leg.issue)return false;
 try{
  const feet={...wardrobeFootChoice(fields,leg),layout:'width'};
  footPlan({...fields,feet});return true;
 }catch{return false;}
}
export function footPlan(spec){
 if(!spec?.feet||spec.feet.heightMm!=null)return [];
 const trim=backTrim(spec.backMount);
 const {feet}=spec;
 if(feet.toeMode!=='none'&&(feet.toeRear||feet.toeSkipFront||feet.toeGap!=null)){
  if(!plinthFoot(spec)||spec.dresser||spec.desk||spec.kitchenModel||spec.coupeMS161)
   throw Error('Независимые планки доступны для шкафа на накладных опорах под цоколь.');
  if(!Number.isInteger(plinthGap(spec))||plinthGap(spec)<3||plinthGap(spec)>maxPlinthGap(spec))
   throw Error('Зазор над цоколем от 3 до '+maxPlinthGap(spec)+' мм с учётом выступа опоры и высоты детали.');
  if(feet.toeSkipFront&&!feet.toeReturns&&!feet.toeRear)throw Error('Выберите планки или вариант «Без цоколя».');
  if(feet.toeSkipFront&&['left','right'].some(side=>spec.surround?.[side]?.start==='plinthEdge'))
   throw Error('Привязанная боковая планка требует переднего цоколя.');
 }
 const rows=planAtDepth(spec, spec.depth-trim);
 const auto=trim?rows.map(row=>({...row,z:row.z+trim/2})):rows;
 const placed=spec.feet.positions?positionedFeet(spec,auto,trim):auto;
 if(feet.article==='118779'&&spec.bottomFit==='none'&&customSides(spec)){
  // The brace is behind the post, not part of its bearing. Check the final
  // positions so an explicit mr/mf replaces, rather than adds to, its row.
  const rear=-spec.depth/2+rearClearance(spec,'upper')+spec.thickness;
  const front=spec.depth/2-(spec.dividerSetback??0);
  for(const p of placed)if(p.host.startsWith('divider-'))verifyDividerFoot(p.z,rear,front);
 }
 if(rearPlinth(spec)){
  const radius=Math.max(30,plinthFoot(spec).radius),min=spec.thickness+radius;
  if(placed.some(p=>p.z+spec.depth/2<min-.001))
   throw Error('Под задний цоколь от заднего края до оси опор нужно не менее '+min+' мм.');
  if(!feet.positions&&spec.depth-trim-feet.front-feet.rear<2*radius)
   throw Error('Для этой серии нужно не менее '+(2*radius)+' мм между рядами опор.');
 }
 return placed;
}

// Keys refer to the original corner rather than an array index. When the cabinet
// crosses the 800 mm threshold both right feet retain their original reference.
export function footKeys(spec){
 const middle=spec.width>800;
 const leg=feetCatalogue.find(l=>l.article===spec.feet.article);
 const keys=leg?.category==='decor'?['lr','lf','rr','rf',...middle?['c']:[]]:
  ['lf','lr',...middle?['mf','mr']:[],'rf','rr'];
 return [...keys,...Object.keys(spec.feet.positions??{}).filter(k=>k.startsWith('extra'))];
}
export const customFeetAllowed=s=>!!s.feet&&s.feet.layout==='width'&&!s.feet.heightMm&&!s.kitchenModel&&!s.desk&&!s.dresser&&!s.coupeMS161;
const isCorner=k=>/^[lr][fr]$/.test(k);
const isFront=k=>/^[lmr]f$/.test(k);
const isRear=k=>/^[lmr]r$/.test(k);
const anchoredSide=(s,k)=>isCorner(k)&&(s.feet.toeReturns==='both'||s.feet.toeReturns===(k[0]==='l'?'left':'right'));
function footBounds(leg,p){
 if(leg.category==='decor'&&!p.centre){
  const pts=leg.hull.map(v=>turn(v,p.yaw)),xs=pts.map(v=>v[0]),zs=pts.map(v=>v[1]);
  return [Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 }
 const radius=p.centre?(centralFoot(leg.height).radius??40):leg.radius??10;
 const dz=leg.plinth?Math.max(30,radius):radius;
 return [-radius,radius,-dz,dz];
}
// Catalogue decorations have off-centre origins. Their editable datum is the
// outside of the rotated outline, just as in the two common row settings.
function reference(s,k,p,leg){
 const right=isCorner(k)&&k[0]==='r',rear=isRear(k);
 const [x0,x1,z0,z1]=leg.category==='decor'&&!p.centre?footBounds(leg,p):[0,0,0,0];
 const rx=right?s.width/2-x1:-s.width/2-x0,rz=rear?-s.depth/2-z0:s.depth/2-z1;
 return {rx,rz,sx:right?-1:1,sz:rear?1:-1};
}
export function footPositions(spec){
 const leg=feetCatalogue.find(l=>l.article===spec.feet.article);
 const keys=footKeys(spec);
 return footPlan(spec).map((p,i)=>{
  const key=keys[i],{rx,rz,sx,sz}=reference(spec,key,p,leg);
  return {key,p,sx,sz,x:Math.round((p.x-rx)*sx*1000)/1000,z:Math.round((p.z-rz)*sz*1000)/1000,
   lockX:leg.category==='end'||anchoredSide(spec,key),
   lockZ:frontPlinth(spec)&&isFront(key),decor:leg.category==='decor'&&!p.centre};
 });
}
function positionedFeet(s,auto,trim){
 const {feet,width:w,depth:d}=s,settings=feet.positions;
 const leg=feetCatalogue.find(l=>l.article===feet.article);
 if(!customFeetAllowed(s))throw Error('Ручные координаты доступны в обычном шкафу с опорами по ширине.');
 const keys=footKeys(s),byKey={},boxes=[];
 const left=footInset(s,'left'),right=footInset(s,'right');
 const clip=frontPlinth(s);
 for(const [k,v] of Object.entries(settings)){
   if(!/^(?:[lrm][fr]|c|extra(?:[1-9]|[12]\d|3[0-2]))$/.test(k)||!v||!Object.keys(v).length||
    Object.entries(v).some(([a,n])=>a==='axis'?leg.category!=='end'||!k.startsWith('extra')||!['l','r','m'].includes(n):
      !['x','z'].includes(a)||typeof n!=='number'||!Number.isInteger(2*n)||n<0||n>(a==='x'?2400:1200))||
    k.startsWith('extra')&&(v.z==null||(leg.category==='end'?!v.axis||v.x!=null:v.x==null))||
    (k==='c'||k.startsWith('m'))&&(leg.category==='decor')!==(k==='c'))
    throw Error('Проверьте координаты опор и выбранную серию.');
 }
 const out=keys.map((k,i)=>{
  const v=settings[k]??{};
  const p={...(auto[i]??{host:'bottom'})};
  if(k.startsWith('extra')&&leg.category==='decor'){
   const centre=centralFoot(leg.height);
   if(!centre)throw Error('Для этой высоты в каталоге нет дополнительной опоры.');
   Object.assign(p,{article:centre.article,yaw:0,centre:true});
  }
  if(k.startsWith('extra')&&leg.category==='end'){
   const ref=auto[keys.indexOf(v.axis+'f')];
   if(!ref)throw Error('Выберите существующую ось для дополнительного регулятора М6.');
   Object.assign(p,ref);
  }
  const {rx,rz,sx,sz}=reference(s,k,p,leg);
  if(v.x!=null){
   if(leg.category==='end')throw Error('Ось М6 привязана к стойке или к центральной линии дна.');
   if(anchoredSide(s,k)&&Math.abs(p.x-rx-v.x*sx)>.001)throw Error('Опора закреплена на боковом цоколе. Сначала уберите боковой цоколь.');
   p.x=rx+v.x*sx;
  }
  if(v.z!=null)p.z=rz+v.z*sz;
  const fit=s.partFits?.[p.host];
  if(s.cutouts?.[p.host]||s.machining?.[p.host]||fit&&(!individualStock(s)||fit.depth!=null)||
     k.startsWith('extra')&&leg.category==='end'&&p.host.startsWith('divider-'))
    throw Error('Панель под опорой изменена или обработана. Для ручной установки нужна целая панель.');
  const [x0,x1,z0,z1]=footBounds(leg,p),l=p.x+x0,r=p.x+x1,b=p.z+z0,f=p.z+z1;
  const minX=leg.category==='end'?-w/2-10:-w/2+left,maxX=leg.category==='end'?w/2+10:w/2-right;
  const inset=leg.category==='decor'&&!p.centre?10:0;
  if(l<minX-.001||r>maxX+.001||b< -d/2+trim+inset-.001||f>d/2-inset+.001||
      (leg.plinth&&d/2-p.z<(clip?feet.front:30+s.thickness)))
   throw Error('Площадка опоры выходит за край дна или заходит на цоколь.');
  if(clip&&isFront(k)&&d/2-p.z!==feet.front)throw Error('Передние опоры держат цоколь. Меняйте их общий передний отступ.');
  if((isCorner(k)&&(k[0]==='l'?r>0:l<0))||(isFront(k)&&b<trim/2)||(isRear(k)&&f>trim/2))
   throw Error('Оставьте угловую опору в своей четверти, а передний и задний ряды по разные стороны середины.');
  if(boxes.some(a=>l<a.r-.001&&r>a.l+.001&&b<a.f-.001&&f>a.b+.001))
   throw Error('Монтажные площадки опор пересекаются.');
  boxes.push({l,r,b,f});byKey[k]=p;
  return p;
 });
 for(const k of ['mf','mr','c'])if(byKey[k]){
  const p=byKey[k];
  if(p.x<=Math.max(byKey.lf.x,byKey.lr.x)||p.x>=Math.min(byKey.rf.x,byKey.rr.x)||
    k==='c'&&(p.z>=Math.min(byKey.lf.z,byKey.rf.z)||p.z<=Math.max(byKey.lr.z,byKey.rr.z)))
   throw Error('Центральная опора должна находиться между крайними опорами.');
 }
 return out;
}

export function editFoot(spec,key,patch,{side=false,row=false}={}){
 const positions=structuredClone(spec.feet.positions??{}),feet={...spec.feet};
 const extra=key.startsWith('extra');
 if(patch===null){
  delete positions[key];
 }else{
  const keys=footKeys(spec);
  if(!keys.includes(key)&&!extra)throw Error('Выберите опору на виде снизу.');
  if(extra&&!keys.includes(key))keys.push(key);
  for(const k of keys){
   const next={...positions[k]};
   if(patch.x!=null&&(k===key||side&&isCorner(key)&&k[0]===key[0]))next.x=patch.x;
   if(k===key&&patch.axis!=null)next.axis=patch.axis;
   if(patch.z!=null&&(k===key||row&&(isRear(key)&&isRear(k)||isFront(key)&&isFront(k))))next.z=patch.z;
   if(Object.keys(next).length)positions[k]=next;
  }
 }
 if(Object.keys(positions).length)feet.positions=positions;else delete feet.positions;
 footPlan({...spec,feet});return feet;
}

export function addFoot(spec,axis='l'){
 const keys=footKeys(spec);
 let n=1;while(keys.includes('extra'+n))n++;
 if(n>32)throw Error('Доступно до 32 дополнительных опор.');
 // Try the largest free intervals between mounting plates, centre first.
 const existing=footPlan(spec),w=spec.width,d=spec.depth;
 const axes=(span,key)=>{
  const pts=[...new Set(existing.map(p=>p[key]))].sort((a,b)=>a-b);
  return [...new Set([span/2,...pts.slice(1).map((p,i)=>Math.round(span+p+pts[i])/2),...pts.map(p=>span/2+p)])];
 };
 let reason='';
 const m6=spec.feet.article==='118779';
 for(const x of m6?[null]:axes(w,'x'))for(const y of axes(d,'z')){
  const key='extra'+n;
  try{return {key,feet:editFoot(spec,key,m6?{axis,z:d-y}:{x,z:d-y})};}catch(e){reason=e.message;}
 }
 throw Error('Не удалось разместить дополнительную опору. '+reason);
}
function planAtDepth(spec,depth){
 if(spec.bottomFit==='none'&&(spec.feet.article!=='118779'||innerAxes(spec).some(axis=>axis.index==null)))throw Error('Для этих опор требуется дно. Выберите корпус на стойках или торцевые опоры с опорной стойкой по центру.');
 const fitting=feetCatalogue.find(f=>f.article===spec.feet.article);
 if(!fitting)throw Error('Неизвестная модель опоры.');
 const {width,thickness:t}=spec,{front,rear}=spec.feet;
 if(![front,rear].every(n=>Number.isInteger(n*2)&&n>=10)||depth-front-rear<20)throw Error('Проверьте отступы опор: от края минимум 10 мм, между осями минимум 20 мм.');
 // The 86502 pilots sit 22 mm from the foot axis. The wardrobe inset
 // of 29 mm puts the outer pilot into the pantry bottom joint at (9,70).
 const pantryFoot=spec.kitchenModel==='tall-storage'&&spec.kitchenSample==='pantry'&&fitting.article==='86502';
 const sideInset=spec.kitchenModel?.startsWith('base-')||pantryFoot?KITCHEN_FOOT_SIDE_MM:null;
 if(fitting.category==='decor')return decorativePlan({...spec,depth},fitting,sideInset);
 if(fitting.plinth){
   const bottomInset=footInset(spec,'left');
   const margin=sideInset??(bottomInset+fitting.radius);
   const rightMargin=sideInset??(footInset(spec,'right')+fitting.radius);
   if(front<30+t||rear<30||depth-front-rear<60)
     throw Error('Проверьте отступы для монтажной площадки и цоколя.');
   if(spec.bottomFit==='overlay'&&[spec.feet.left,spec.feet.right].includes('side'))
     throw Error('Для стойки до пола выберите дно между боковинами.');
   const xs=[margin,...innerAxes(spec).map(axis=>axis.x),width-rightMargin];
   const pad=sideInset==null?null:plinthFootprint(fitting);
   if(pad&&margin<bottomInset+pad.width/2)throw Error('Монтажная площадка опоры выходит за край дна.');
   const overlap=xs.some((x,i)=>i&&x-xs[i-1]<(pad?.width??2*fitting.radius));
   if(overlap&&(!pad||xs.length!==2||width<=2*margin))throw Error('Монтажные площадки опор пересекаются по ширине.');
   // Narrow cargo units keep both lateral axes. Stagger the right pair towards the middle.
   const shift=overlap?Math.ceil(pad.depth*2)/2:0;
   const missing=3*shift-(depth-front-rear);
   if(missing>0)throw Error('Для четырёх опор с отступом '+margin+' мм не хватает '+missing+' мм по глубине. Увеличьте глубину или выберите другую опору.');
   return xs.flatMap((x,i)=>{
     const offset=i===1?shift:0;
     return [depth/2-front-offset,-depth/2+rear+offset].map(z=>({host:'bottom',x:x-width/2,z}));
   });
 }
 const specs=spec.joints?.bottom;
 const axes=[{x:footStock(spec,'left')/2,key:'left',scheme:specs}];
 for(const axis of innerAxes(spec)){
   const divider=axis.index!==undefined;
   axes.push({x:axis.x,key:'bottom',divider,scheme:divider&&t===18?dividerScheme(spec,axis.index).bottom:null});
 }
 axes.push({x:width-footStock(spec,'right')/2,key:'right',scheme:specs});
 const rows=[];
 for(const axis of axes){
   const host=spec.bottomFit==='none'&&axis.divider?'divider-'+innerAxes(spec).find(a=>a.x===axis.x).index:spec.bottomFit==='overlay'?'bottom':axis.key;
   if(host==='bottom'&&footStock(spec,'bottom')<=fitting.drillDepth)throw Error('Для глухой присадки опоры Ø8 × 16 мм в пласть нужно дно толще 16 мм.');
   const prefix=axis.key==='bottom'?'m':axis.key[0];
   for(const [i,base] of [depth/2-front,-depth/2+rear].entries()){
     const key=(axis.key==='bottom'?'m':axis.key[0])+(i?'r':'f');
     const v=spec.feet.positions?.[key]?.z;
     const z=v==null?base:i?-depth/2+v-(spec.depth-depth):depth/2-v;
     if(axis.scheme&&axis.scheme!=='none'){
       const inset=axis.divider?(spec.dividerSetback??0):0;
       const offsets=[z,...Object.values(spec.feet.positions??{}).filter(v=>v?.axis===prefix).map(v=>depth/2-v.z)];
       if(jointRows(endMethod(spec,axis.scheme,axis.key),depth-inset,Boolean(axis.divider),false,!!axis.divider,spec.assembly).some(row=>offsets.some(value=>Math.abs(value-(row.z-inset/2))<9)))
         throw Error('Опора совпадает с присадкой дна. Измените передний или задний отступ.');
     }
     rows.push({host,x:axis.x-width/2,z:base});
   }
 }
 return rows;
}

const plinthFootprints=new Map();
function plinthFootprint(leg){
 if(!plinthFootprints.has(leg.article)){
  const asset=leg.mesh??(leg.socket?leg.file.slice(0,-5):leg.article);
  const [positions]=footMeshes[asset]??[];
  if(!positions)return {width:leg.radius*2,depth:leg.radius*2};
  const vertices=new Int16Array(Uint8Array.from(atob(positions),v=>v.charCodeAt(0)).buffer);
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<vertices.length;i+=3){
   minX=Math.min(minX,vertices[i]);maxX=Math.max(maxX,vertices[i]);
   // The native foot's Y axis becomes Z in its installed position.
   minZ=Math.min(minZ,vertices[i+1]);maxZ=Math.max(maxZ,vertices[i+1]);
  }
  plinthFootprints.set(leg.article,{width:(maxX-minX)/10,depth:(maxZ-minZ)/10});
 }
 return plinthFootprints.get(leg.article);
}

function cornerPlinthFoot(item,items,feet){
 const meta=item.assistant_carcass,s=meta.spec,rotation=item.rotation||0;
 if(s.kitchenModel!=='base-corner'||!plinthFoot(s)||!feet.length)return null;
 const right=cornerSpec({...item,assemblyWallOffset:0})?.side==='right';
 const board=items.find(board=>board.rotation===rotation&&board.elevation_mm===meta.position.elevation_mm&&
  (board.item_id===meta.group_id+':plinth'||board.blank_plinth_run?.includes(meta.group_id))&&
  (right?board.blank_plinth_joint?.end_mm>0:board.blank_plinth_joint?.start_mm<0));
 if(!board)return null;
 const {x:centre}=localPoint({x:board.x-item.x,z:board.z-item.z},rotation);
 const x=centre+(right?1:-1)*(board.width/2-50);
 const z=Math.max(...feet.map(foot=>foot.z));
 if(Math.abs(x)>=item.width/2||feet.some(foot=>foot.x!==0&&Math.abs(foot.x-x)<.001&&Math.abs(foot.z-z)<.001))return null;
 return {host:'bottom',x,z,cornerPlinth:true};
}

function clearCornerSupport(item,feet,corner,strict){
 const centre=feet.find(foot=>foot.x===0&&foot.z===corner.z);
 if(!centre)return [...feet,corner];
 const {width,depth}=plinthFootprint(plinthFoot(item.assistant_carcass.spec));
 if(Math.abs(centre.x-corner.x)>=width)return [...feet,corner];
 const moved={...centre,z:centre.z-Math.ceil(depth*2)/2};
 const rear=Math.min(...feet.map(foot=>foot.z));
 const collides=feet.some(foot=>foot!==centre&&Math.abs(foot.x-moved.x)<width&&Math.abs(foot.z-moved.z)<depth);
 if(moved.z<(corner.z+rear)/2||collides){
  if(strict)throw Error(item.assistant_carcass.name+' · Недостаточно места между передним и задним рядами опор для дополнительной ножки цоколя.');
  return feet;
 }
 return [...feet.map(foot=>foot===centre?moved:foot),corner];
}

export function panelFeet(item,items=[],{strict=false}={}){
 const meta=item.assistant_carcass;
 if(!meta?.spec.feet||item.module_type!=='blank')return [];
 const key=item.item_id.slice(meta.group_id.length+1);
 if(!['bottom','left','right'].includes(key)&&!key.startsWith('divider-'))return [];
 const s=meta.spec,trim=backTrim(s.backMount);
 let hostZ=0;
 if(trim||customSides(s)&&s.bottomFit==='none'&&key.startsWith('divider-')){
   if(key==='bottom')hostZ=trim/2;
   else if(key.startsWith('divider-')){
    hostZ=(rearClearance(s)+(s.bottomFit==='none'?s.thickness:0)-(s.dividerSetback??0))/2;
    if(customSides(s)&&s.bottomFit==='none'){
     const side=items.find(n=>n.item_id===meta.group_id+':left');
     if(side)hostZ=localPoint(item,item.rotation).z-localPoint(side,item.rotation).z+backSideTrim(s.backMount,'left')/2;
    }
   }
   else hostZ=backSideTrim(s.backMount,key)/2;
 }
 const hostX=(footInset(s,'left')-footInset(s,'right'))/2;
 const feet=footPlan(s).filter(f=>f.host===key).map(f=>({...f,z:f.z-hostZ,x:key==='bottom'?f.x-hostX:0}));
 // Do not change old centre lines or prevent a saved project being opened
 // for correction. The actual host decides whether it can be manufactured.
 if(strict&&s.feet.article==='118779'&&key.startsWith('divider-'))
  for(const foot of feet)verifyDividerFoot(foot.z,-item.depth/2,item.depth/2);
 const corner=key==='bottom'&&cornerPlinthFoot(item,items,feet);
 return corner?clearCornerSupport(item,feet,corner,strict):feet;
}
export function nativeFeet(items,scene=items){
 const out=[];
 for(const it of items)for(const foot of panelFeet(it,scene,{strict:true})){
   const selected=feetCatalogue.find(f=>f.article===it.assistant_carcass.spec.feet.article);
   const def=foot.centre?centralFoot(selected.height):selected;
   const p=worldPoint(foot,it.rotation||0);
   out.push({article:def.article,name:(foot.cornerPlinth?'Дополнительная опора цоколя · ':foot.centre?'Центральная опора · ':'')+def.name+(def.finish?' · '+def.finish:'')+' · '+def.height+' мм · '+it.name,host_blank_id:it.item_id,source_file:def.file,source_sha256:def.sha,
     ...(selected.category==='decor'?{decorative_support:true}:{}),rotation:((it.rotation||0)+(foot.yaw||0))%360,elastic_resize:false,position:{x:it.x+p.x,y:it.elevation_mm,z:it.z+p.z}});
 }
 return out;
}

export function feetDrawing(spec){
 const plan=footPlan(spec);
 if(!plan.length)return '';
 const {width:w,depth:d,thickness:t}=spec,total=w+trimAllowance(spec),scale=Math.min(320/total,165/d),h=d*scale,b=w*scale;
 const left=(360-total*scale)/2+trimWidth(spec.surround?.left)*scale,y=29;
 const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
 const circles=plan.map(p=>'<circle cx="'+(left+(p.x+w/2)*scale)+'" cy="'+(y+(p.z+d/2)*scale)+'" r="'+Math.max(3.4,10*scale)+'" fill="#08745e" stroke="white" stroke-width="1"/>').join('');
 const leftStock=footStock(spec,'left'),rightStock=footStock(spec,'right');
 let cursor=leftStock;
 const strips=sectionWidths(spec).slice(0,-1).map(width=>{cursor+=width;const strip=rect(left+cursor*scale,y,t*scale,h,'#c4a67a');cursor+=t;return strip}).join('');
 const leg=decorativeFeet.find(f=>f.article===spec.feet.article);
 const outlines=leg?plan.filter(p=>!p.centre).map(p=>{
  const outline=leg.hull.map(v=>{const [x,z]=turn(v,p.yaw);return [left+(p.x+x+w/2)*scale,y+(p.z+z+d/2)*scale].join(',');}).join(' ');
  const [x,z]=turn(leg.sole,p.yaw);
  return '<polygon points="'+outline+'" fill="#bfd8c9" stroke="#43755e"/><circle cx="'+(left+(p.x+x+w/2)*scale)+'" cy="'+(y+(p.z+z+d/2)*scale)+'" r="3" fill="#205a42"/>';
 }).join(''):'';
 const frontPanel=[...plinthBoards(spec),...plinthRear(spec),...plinthReturns(spec)].map(panel=>{
  const thick=panel.depth??t;
  return rect(left+(w/2+panel.x-panel.width/2)*scale,y+(panel.z+d/2-thick/2)*scale,panel.width*scale,thick*scale,panel.depth?'#bb8251':'#28755d');
 }).join('');
 return '<svg viewBox="0 0 360 '+(h+68)+'" role="img" aria-label="Вид снизу: '+plan.length+(plan.length===4?' опоры':' опор')+'"><text x="180" y="18" text-anchor="middle">Задний край · '+spec.feet.rear+' мм</text>'+
 rect(left,y,b,h,'#ede0c9')+rect(left,y,leftStock*scale,h,'#c4a67a')+rect(left+b-rightStock*scale,y,rightStock*scale,h,'#c4a67a')+strips+circles+outlines+frontPanel+
 '<text x="180" y="'+(y+h+24)+'" text-anchor="middle">Передний край · '+spec.feet.front+' мм</text></svg>';
}
