import {upperLeaves,upperPosts,upperLiftPlan,upperLiftNote} from './kitchen-loft-hardware.mjs';
import {assemblyRearGap,blankEdgeCode,handleCorner,cornerReveal,flushCorner} from './furniture-core.mjs';
import {blankItem,validateBlank} from './blanks-model.mjs';
import {footHeight,trimWidth,floorSide} from './plinth-options.mjs';
import {panelThickness,sectionSpans} from './wardrobe-layout.mjs';
import {backPanel,backSideTrim,backTrim,backCut,rearProjection,checkBackMount} from './panel-machining.mjs';
import {frameDepth,productionFront,foldExtension,activeLeafKeys,hingeProduct} from './wardrobe-hinge-layout.mjs';
import {frontProjection} from './wardrobe-drawers.mjs';
import {wardrobeDoors} from './wardrobe-door-layout.mjs';

import {sideBottom,trimPieces,trimSides,trimLimit} from './wardrobe-trim-layout.mjs';
import {worldPoint,localPoint} from './blank-bindings.mjs';
import {CARGO_FRONT_GAP} from './tall-cargo.mjs';
export {trimSides};
export const upperPush=()=>({article:'70787',mount:'auto',support:'auto',heightMm:1050});
// This is an independently placed second cabinet. Its own base, roof, posts
// and shelves carry the hardware. Never create a duplicate upper shell.
export function independentLift(height,options={}){
 return {height,leaves:options.leaves??1,side:'left',divider:false,opening:'lift',push:structuredClone(options.push??upperPush()),
  ...(options.springSide?{springSide:options.springSide}:{}),...(options.liftMass?{liftMass:structuredClone(options.liftMass)}:{}),
  ...(options.liftAngle!=null?{liftAngle:options.liftAngle}:{}),
  ...(options.spring?{spring:options.spring}:{}),...(options.massKg!=null?{massKg:options.massKg}:{})};
}
export function checkIndependentLift(s){
 const u=s.liftFront;
 if(!u)return;
 if(s.kitchenModel||s.desk||s.dresser||s.coupeMS161||s.front||s.surround?.upper||s.feet||s.thickness!==18||
   s.bottomFit==='none'||s.drawerBanks?.some(Boolean)||s.height!==u.height||s.elevation<=0||s.height>1500||
   ![1,2].includes(u.leaves)||u.opening!=='lift'||u.openFront||!u.push)
  throw Error('Для подъёмной антресоли выберите отдельный корпус из плиты 18 мм, с дном, без опор, других фасадов и шуфляд.');
 if(u.massKg!=null&&(!Number.isFinite(u.massKg)||u.massKg<.1||u.massKg>22))
  throw Error('Укажите массу одной готовой створки от 0,1 до 22 кг.');
 for(const leaf of upperLeaves(s.width,u)){
  if(leaf.width>1200||leaf.width<160)throw Error('Для подъёмной створки нужна ширина от 160 до 1200 мм. Измените количество створок.');
  if(!upperLiftPlan(u,leaf.width))throw Error(upperLiftNote(u,s.width));
 }
}
export const surroundPart=key=>key.startsWith('trim-')||key.startsWith('mezz-');
export function surroundFace(key,spec){
 if(key==='trim-cap-strip-top'&&spec?.surround?.cap?.stripSettings)return spec.surround.cap.stripSettings.finish==='front';
 const side=/^trim-(left|right)-(?:\d+-)?(face|return|end)$/.exec(key);
 if(side){
  const t=spec?.surround?.[side[1]];
  return side[2]==='return'?t?.returnFinish==='front':t?.faceFinish!=='body';
 }
 return /^trim-cap-(?:face|base)$|^trim-cap-(?:strip|decor)-|^trim-lower-decor$|^mezz-door-/.test(key);
}
export const hasSurround=s=>Boolean(s?.left||s?.right||s?.upper||s?.cap||s?.lower);
const sideNames={left:'Левая',right:'Правая'};
const ranges=(v,min,max,label)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error(label+' · от '+min+' до '+max+' мм.');};
export function mezzanineGeometry(s){
 const u=s.surround?.upper,door=u?.frame?frameDepth:18;
 if(u?.bodyDepth!=null||u?.openFront){
  const depth=u.bodyDepth??s.depth,extension=depth-s.depth;
  return {depth,extension,front:s.depth/2+extension+(u.openFront?0:door+2),door};
 }
 const front=s.depth/2+(u?.projection==null?door+2:(s.kitchenMezzFront??frontProjection(s))+u.projection);
 const extension=Math.round(front-s.depth/2-door-2);
 return {depth:s.depth+extension,extension,front,door};
}
export function upperLayout(s){
 const u=s.surround.upper,w=s.width;
 const posts=u.openFront?new Map():upperPosts(w,{...u,divider:false});
 const offsets=u.followDividers?sectionSpans(s).slice(0,-1).map(a=>a.right):u.postOffsets;
 if(offsets){
  if(offsets.length>3||offsets.some((x,i)=>!Number.isInteger(x)||x-(offsets[i-1]??9)<118||x>w-127))
   throw Error('Оставьте в каждой секции антресоли минимум 100 мм. Оси задаются слева направо.');
  offsets.forEach((v,i)=>{
   const x=v-w/2;
   // A hinge or gas spring takes priority at its required seam.
   if(![...posts.values()].includes(x))posts.set('divider-own-'+i,x);
  });
 }else if(u.divider&&(u.openFront||u.leaves!==3))posts.set('divider',0);
 const outside=side=>(u.sharedSides?'':'mezz-')+side;
 const lines=[[outside('left'),9-w/2],...[...posts].sort((a,b)=>a[1]-b[1]).map(([k,x])=>['mezz-'+k,x]),[outside('right'),w/2-9]];
 const bays=lines.slice(1).map(([rightId,right],i)=>{
  const [leftId,left]=lines[i],width=right-left-18;
  if(width<100&&(offsets||u.shelfCounts))throw Error('Стойка антресоли слишком близко к соседней опоре. Проверьте стыки фасадов.');
  return {leftId,rightId,width,x:(left+right)/2};
 });
 return {posts,bays};
}
// Measured from the upper face of the bottom to the lower face of each shelf.
// Without explicit levels retain the previous evenly spaced geometry exactly.
export function upperShelfLevels(u,section){
 const count=u.shelfCounts?.[section]??0,free=u.height-36-18*count;
 return u.shelfHeights?.[section]?.slice()??Array.from({length:count},(_,j)=>j*18+Math.round(free*(j+1)/(count+1)));
}
export function validateUpperShelves(u){
 for(const [section,levels] of Object.entries(u.shelfHeights??{})){
  if(!/^[0-6]$/.test(section)||!Array.isArray(levels)||!levels.length||levels.length!==u.shelfCounts?.[section]||
     levels.some((v,j)=>!Number.isInteger(v)||v<(j?levels[j-1]+58:40))||levels.at(-1)+58>u.height-36)
   throw Error('Антресоль · секция '+(Number(section)+1)+'. Между полками, крышей и дном оставьте от 40 мм в свету.');
 }
}
// The position saved on the assembly is the centre of its full footprint,
// including fronts, the back panel and any applied side trims.
export function kitchenWallOffset(s,box,worktopDepth){
 if(s.kitchenModel?.startsWith('tall-'))return s.kitchenWallFlush?0:Math.max(0,600-box.depth-.5);
 if(!s.kitchenModel?.startsWith('base-'))return 0;
 const projection=s.kitchenModel==='base-corner'&&s.kitchenStandard>=3?box.frontProjection:box.maxZ-s.depth/2;
 return assemblyRearGap(s,projection,worktopDepth)+box.minZ+s.depth/2;
}
export function cabinetEnvelope(meta,worktopDepth,box=surroundLayout(meta.spec)){
 return {...meta.position,item_id:meta.group_id,module_type:'blank',name:meta.name||'Шкаф',base:'wall',
   assistant_carcass:meta,assemblyWallOffset:kitchenWallOffset(meta.spec,box,worktopDepth),assemblyCenter:{x:box.centerX,z:box.centerZ},assemblyFrontProjection:box.frontProjection,
   width:box.width,height:box.height-box.minY,depth:box.depth,elevation_mm:meta.position.elevation_mm+box.minY};
}
export function cabinetPlacementItems(items){
 const groups=new Map(),loose=[];
 for(const item of items){
   const meta=item.assistant_carcass;
   if(!meta){if(!item.kitchen_trim?.appliance)loose.push(item);continue;}
   if(!groups.has(meta.group_id)||item.countertopDepthMm!=null)
     groups.set(meta.group_id,item);
 }
 for(const item of groups.values())loose.push(cabinetEnvelope(item.assistant_carcass,item.countertopDepthMm));
 return loose;
}

const visiblePost=(s,side)=>s.assembly?.[side==='left'?'visibleLeft':'visibleRight']===true;
// Snapshot the catalogue format used by each visible post. This keeps
// geometry, drilling and exports reproducible even without the catalogue.
export function withUprightSheets(spec,body,existing,material){
 const cap=spec.surround?.cap;
 if(cap?.fit!=='visible')return spec;
 const sheets={};
 for(const side of trimSides){
  if(!visiblePost(spec,side))continue;
  const key=spec.surround.upper&&!spec.surround.upper.sharedSides?'mezz-'+side:side;
  const saved=existing?.items.find(i=>i.item_id===existing.metadata.group_id+':'+key)?.body_variant_id;
  const board=saved&&saved!==body?.variant_id?material?.(saved):body;
  const length=Number(board?.length),width=Number(board?.width);
  if(length>20&&width>20&&Number.isFinite(length)&&Number.isFinite(width)){
   const grain=['none','width'].includes(board.grain)?board.grain:'length';
   sheets[side]={length,width,grain,rotation:grain!=='length'&&board.rotation!==false};
  }else if(!board&&cap.sheets?.[side])sheets[side]=cap.sheets[side];
 }
 const next={...cap};
 if(Object.keys(sheets).length)next.sheets=sheets;else delete next.sheets;
 return {...spec,surround:{...spec.surround,cap:next}};
}

function uprightFit(stock,length,depth){
 // Same 10 mm on each edge and grain restrictions as the sheet estimator.
 const L=stock?stock.length-20:trimLimit,W=stock?stock.width-20:2050;
 const fits=stock?.grain!=='width'&&length<=L&&depth<=W||
  stock?.rotation&&stock.grain!=='length'&&length<=W&&depth<=L;
 if(length>3000)return 'длина детали превышает предел 3000 мм';
 if(depth>1200)return 'глубина заготовки с верхним выступом превышает 1200 мм';
 if(!fits)return 'нужна цельная деталь '+length+' × '+depth+' мм, полезный лист '+L+' × '+W+' мм с учётом направления текстуры';
 return '';
}

function closedFrontOffset(s,facades){
 const doors=facades?.doors??wardrobeDoors(s);
 // A divided facade can have a different lower leaf. Align to the doors
 // immediately under the cap, not to handles or the travel envelope.
 const roof=Math.max(...doors.map(d=>d.bottom+d.height));
 const offsets=doors.filter(d=>d.bottom+d.height===roof).map(d=>d.faceOffset).filter(Number.isFinite);
 return offsets.length?Math.max(...offsets):frontProjection(s);
}

// The roof, its joints, doors and openings stay at the original datum.
// Side trims are outside the carcass. A raised post separates the trim
// from the cap, which must stop at the post's inner face.
function ceilingJoint(s,facades,upperTop,legacyTrimPosts,projection){
 const a=s.surround??{},cap=a.cap,upper=a.upper;
 const visible=cap?.fit==='visible',notes=[];
 const auto=cap&&!s.kitchenModel&&cap.length==null&&(visible||s.overallWidth!=null&&!cap.fit);
 const extensions={left:0,right:0},steps={},ends={left:-s.width/2,right:s.width/2};
 for(const side of trimSides){
  const sign=side==='left'?-1:1,t=a[side];
  const topAtRoof=auto&&t&&(t.heightMode==='full'||!upper&&t.heightMode==='body'||
   t.heightMode==='custom'&&Math.abs(sideBottom(s,side,t,facades)+t.height-upperTop)<.001);
  if(cap?.fit==='over'||topAtRoof)ends[side]+=sign*trimWidth(t);
  if(!auto||visible&&!visiblePost(s,side))continue;
  // Old projects only extended sides without trim. Rebuild them exactly
  // when checking whether their boards were edited by hand.
  if(t&&(!visible||legacyTrimPosts))continue;
  const key=upper&&!upper.sharedSides?'mezz-'+side:side;
  const name=sideNames[side]+' стойка'+(upper?' антресоли':'');
  const lowerLength=s.height-((s.bottomFit??s.bottom)==='overlay'?panelThickness(s,'bottom'):0)+(floorSide(s,side)?footHeight(s):0);
  const length=upper?upper.height+(upper.sharedSides?lowerLength:0):lowerLength;
  const depth=(upper?mezzanineGeometry(s).depth:s.depth)-backSideTrim(s.backMount,side);
  const sheet=cap.sheets?.[side];
  if(!visible&&length+cap.height>trimLimit)continue;
  const reason=!upper&&(s.topFit??s.top??'inset')!=='inset'?'крыша накрывает стойку':
   s.machining?.[key]?.length||s.backMount?.kind==='rabbet'?'проверьте обработку детали':
   topAtRoof&&t.heightMode==='custom'?'при заданной вручную высоте закладная лежит на планке. Выберите «По высоте шкафа в сборе»':
   visible?uprightFit(sheet,length+cap.height,depth+projection):'';
  if(reason){
   if(visible)notes.push({side,warning:true,text:name+' не продлена, '+reason+'.'});
   continue;
  }
  extensions[side]=cap.height;
  if(visible&&projection>0)steps[key]={height:cap.height,projection};
  ends[side]=sign*(s.width/2-(upper?s.thickness:panelThickness(s,side)));
  if(visible)notes.push({side,text:name+' до потолка · '+length+' + '+cap.height+' = '+(length+cap.height)+' мм.'+
   (steps[key]?' Верхний выступ '+projection+' мм, глубина заготовки '+(depth+projection)+' мм.':'')+
   ' Заготовка '+(length+cap.height)+' × '+(depth+projection)+' мм.'+
   (t&&(t.heightMode==='full'||t.heightMode==='body')?' Боковая деталь также продлена до потолка, чтобы закрыть зазор.':'')});
 }
 if(cap?.shape){
  ends.left+=cap.gapLeft??0;
  ends.right-=cap.gapRight??0;
 }
 return {extensions,steps,notes,capX:cap?.length!=null?0:(ends.left+ends.right)/2,capLength:cap?.length??ends.right-ends.left};
}

export function surroundLayout(s,facades,{legacyTrimPosts=false,legacyCapSetback=legacyTrimPosts}={}){
 checkIndependentLift(s);
 const a=s.surround??{},bodyTop=footHeight(s)+s.height,upperTop=bodyTop+(a.upper?.height??0);
 for(const t of [a.left,a.right,a.lower,a.cap,a.cap?.stripSettings]){
  if(t?.fixing?.count!=null)ranges(t.fixing.count,1,100,'Количество креплений на планку');
 }
 const mezzanine=mezzanineGeometry(s);
 const upperDepth=a.upper?.frame?frameDepth+2:20;
 const corner=s.kitchenModel==='base-corner'&&s.kitchenStandard>=3;
 const cargoProjection=s.kitchenModel==='tall-cargo'&&s.workshop.cargoMode?18+(a.upper?CARGO_FRONT_GAP:0):0;
 const lower=Math.max(s.liftFront?20:0,frontProjection(s),cargoProjection,corner||s.workshop&&['base-dishwasher','tall-fridge'].includes(s.kitchenModel)?18:0),sidePlane=s.depth/2+(s.front||lower?lower:(a.upper?upperDepth:18));
 const wallReturn=s.kitchenModel==='wall-corner'&&s.workshop?.cornerFinish;
 const cornerDepth=wallReturn?s.thickness+(wallReturn==='vmud'?50:wallReturn==='edge'?64:s.thickness):corner?s.thickness+(handleCorner(s)?cornerReveal(s):s.kitchenStandard>=4&&s.workshop.cornerFinish==='edge'&&!flushCorner(s)?s.workshop.edgeDepth:s.thickness):0;
 const topOverhang=(s.desk?s.deskOverhang:s.dresser?.topOverhang)??0;
 let minX=-s.width/2,maxX=s.width/2,minZ=-s.depth/2-rearProjection(s),maxZ=s.depth/2+Math.max(lower+topOverhang,cornerDepth),height=upperTop+(a.cap?.height??0);
 // Leave the full 30 mm outside the carcass. An adjacent cabinet must not consume this gap.
 if(['KB 81','KB 82'].includes(s.kitchenModusFit?.sku)){
  if(s.kitchenModusFit.side==='left')minX-=30;else maxX+=30;
 }
 if(s.kitchenModusFit?.sku.startsWith('TW '))maxZ=Math.max(maxZ,s.depth/2+20);
 for(const key of Object.keys(s.front?.hinges??{})){
  const special=productionFront(s.front,key);
  if(special?.kind!=='fold')continue;
  const reach=s.width/2-1.5+foldExtension+19;
  if(key==='door-left')maxX=Math.max(maxX,reach);else minX=Math.min(minX,-reach);
  maxZ=Math.max(maxZ,s.depth/2+19+special.returnWidth);
 }
 if(s.deskHutch)height=Math.max(height,bodyTop+s.deskHutch.height);
 const sides={},over=a.cap?.fit==='over';
 // A single stepped blank reaches the closed front only above the doors.
 // Keep the original depth and drilling datum below the roof.
 const postPlane=(a.upper?mezzanine.depth:s.depth)-s.depth/2;
 const closedPlane=a.upper?mezzanine.front:sidePlane;
 const flushPlane=a.cap&&!a.upper&&s.front&&!s.kitchenModel&&!legacyCapSetback?
  s.depth/2+closedFrontOffset(s,facades):closedPlane;
 const projection=legacyCapSetback?0:Math.max(0,Math.round((flushPlane-postPlane)*1000)/1000);
 const {extensions,steps,notes:ceilingNotes,capLength,capX}=ceilingJoint(s,facades,upperTop,legacyTrimPosts,projection);
 const capPlane=legacyCapSetback&&a.cap?.fit==='visible'&&(extensions.left||extensions.right)?postPlane:flushPlane-(a.cap?.inset??0);
 if(s.overallWidth!=null&&a.cap?.length!=null){
  const extra=(capLength-s.width)/2;
  if(extra<0||extra>0&&trimSides.some(side=>extra!==trimWidth(a[side])))
   throw Error('Закладная не стыкуется с боковыми деталями. Выберите автоматическую длину или задайте ширину корпуса '+s.width+' мм.');
 }
 let minY=0;
 if(hasSurround(a)&&s.thickness!==18)throw Error('Для фальшпланок и антресоли выберите плиту корпуса 18 мм.');
 if(a.upper){
  ranges(a.upper.height,150,1500,'Высота антресоли');
  const u=a.upper;
  if(u.sharedFront&&(!u.sharedSides||!u.openFront||!s.front||!['pair','left','right'].includes(s.front.swing)||
     s.front.division||s.front.coverage||s.front.topProfile||s.liftFront||s.dresser||s.desk||s.coupeMS161||
     activeLeafKeys(s.front).some(k=>hingeProduct(s.front,k).kind!=='overlay'||s.front.hinges?.[k]?.special||s.front.hinges?.[k]?.central)))
   throw Error('Для общего фасада выберите общие боковины и одну или две двери на внешних стойках без деления по высоте.');
  if(u.sharedSides&&(s.kitchenModel||u.bodyDepth!=null||u.projection!=null||u.groove||s.gluedPanels?.length||
      (s.topFit??s.top)==='overlay'||s.height+u.height>3000))
   throw Error('Общие боковины требуют вкладной крыши, единой глубины и одинаковых пазов. Длина стойки до 3000 мм.');
  if(u.bodyDepth!=null)ranges(u.bodyDepth,100,1200,'Глубина корпуса антресоли');
  if(u.groove&&(!s.back||s.backThickness||u.groove.kind!=='groove'||!['perimeter','sides'].includes(u.groove.layout)))
   throw Error('Выберите заднюю стенку ХДФ для независимого паза антресоли.');
  if(![1,2,3,4].includes(a.upper.leaves)||a.upper.leaves>2&&(s.kitchenModel||a.upper.frame)||!['swing','lift'].includes(a.upper.opening)||!['left','right'].includes(a.upper.side))throw Error('Проверьте количество створок и открывание антресоли.');
  const leafWidth=Math.max(...upperLeaves(s.width,a.upper).map(p=>p.width));
  if(!u.openFront&&leafWidth<160&&a.upper.leaves>2)throw Error('Для фурнитуры антресоли нужна створка от 160 мм. Уменьшите количество створок.');
  if(!u.openFront&&leafWidth>(a.upper.opening==='swing'?600:1200))throw Error('Створка антресоли слишком широкая. Измените число створок или открывание в шаге «Фасады».');
  if(a.upper.frame&&a.upper.opening!=='swing')throw Error('Рамка Z1 с этими петлями рассчитана на распашную антресоль.');
  if(mezzanine.depth<100||mezzanine.depth>1200)throw Error('Проверьте глубину антресоли.');
  maxZ=Math.max(maxZ,mezzanine.front);
 }
 for(const side of trimSides){
  const t=a[side];if(!t)continue;
  const end=t.kind==='end',lap=t.lap==='return',span=trimWidth(t),depth=end?t.depth:(lap?0:18)+(t.returnDepth??82);
  if(!end&&t.kind!=='filler')throw Error('Выберите исполнение боковой фальшпланки.');
  if(end){ranges(depth,40,1200,'Глубина торцевой стойки');ranges(t.projection,0,300,'Выступ от боковины');}
  else ranges(span,lap?58:40,1200,lap?'Ширина планки с возвратом':'Ширина лица фальшпланки');
  if(!end){ranges(t.returnDepth??82,40,1182,'Глубина возврата');ranges(t.faceOffset??0,-300,300,'Смещение лица планки');}
  const sign=side==='left'?-1:1,x=sign*(s.width+span)/2,front=end?s.depth/2+t.projection:sidePlane+(t.faceOffset??0);
  const belowCap=Boolean(a.cap&&x-span/2<capX+capLength/2&&x+span/2>capX-capLength/2&&front>capPlane-100&&front-depth<capPlane);
  const bottom=sideBottom(s,side,t,facades),mode=t.heightMode??'body';
  if(t.start==null)ranges(bottom,0,4900,'Низ боковой детали');
  if(!['custom','body','full','assembly'].includes(mode))throw Error('Выберите привязку высоты боковой детали.');
  const top=mode==='custom'?bottom+t.height:extensions[side]?upperTop+extensions[side]:
   mode==='body'?bodyTop:mode==='full'||belowCap||over?upperTop:upperTop+(a.cap?.height??0);
  if(s.overallHeight!=null&&top+s.elevation>s.overallHeight+.00001)throw Error('Боковая деталь выходит выше заданной общей высоты шкафа.');
  if(belowCap&&bottom<upperTop+a.cap.height&&top>upperTop)throw Error('Закладная пересекает боковую деталь. Выберите высоту планки до закладной или измените её длину.');
  if(s.overallWidth!=null&&a.cap){
   const target=upperTop+(belowCap?0:a.cap.height);
   if(top<target-.001||front<=capPlane-100||front-depth>=capPlane)
    throw Error('Зазор у потолочной закладной '+(side==='left'?'слева':'справа')+'. Проверьте высоту и выступ боковой детали или выберите автоматическую длину закладной.');
  }
  const pieces=trimPieces(bottom,top,t.split,a.upper?bodyTop:null),h=top-bottom;
  sides[side]={end,span,depth,bottom,h,x,front,sign,pieces,...(lap?{lap:true}:{})};
  minY=Math.min(minY,bottom);
  minX=Math.min(minX,x-span/2);maxX=Math.max(maxX,x+span/2);
  minZ=Math.min(minZ,front-depth);maxZ=Math.max(maxZ,front);height=Math.max(height,bottom+h);
 }
 let lowerStrip;
 if(a.lower){
  if(s.kitchenModel||s.desk||s.dresser||s.coupeMS161)throw Error('Нижняя фальшпланка относится к распашному шкафу.');
  const b=a.lower,left=b.gapLeft??0,right=b.gapRight??0,gap=b.gap??0,projection=b.projection??0;
  ranges(b.height,40,1200,'Высота нижней планки');
  ranges(left,0,2400,'Отступ слева');ranges(right,0,2400,'Отступ справа');
  ranges(gap,0,1200,'Зазор под дном');ranges(projection,0,300,'Выступ нижней планки');
  const width=s.width-left-right,y=footHeight(s)-gap-b.height;
  ranges(width,100,2400,'Длина нижней планки');
  if(y+(s.elevation??0)<0)throw Error('Под дном недостаточно места для нижней планки. Уменьшите её высоту и зазор или измените отметку установки.');
  // Keep the entire plate in front of the carcass. This leaves both the
  // existing plinth returns and the original supports intact.
  const front=Math.max(sidePlane,s.depth/2+18)+projection;
  lowerStrip={width,x:(left-right)/2,y,front,height:b.height};
  minY=Math.min(minY,y);maxZ=Math.max(maxZ,front);
 }
 if(a.cap){
  const c=a.cap;
  if(!!c.panel!==!!c.stock||c.panel&&(![16,18,25].includes(c.stock)||!c.shape||c.shape==='strip'||c.finish||c.shape==='double'&&c.stock!==18))
   throw Error('Выберите отдельный материал закладной с подходящей толщиной.');
  ranges(c.height,c.shape?c.stock??18:40,1200,'Высота закладной');ranges(capLength,100,3000,'Длина закладной');
  if(c.shape){
   const roof=a.upper?mezzanine.depth:s.depth,depth=c.depth??c.stock??18;
   if(s.kitchenModel||!['body','over'].includes(c.fit)||c.length!=null||!['flat','double','angle','vertical','strip'].includes(c.shape))
    throw Error('Проверьте тип закладной и способ примыкания к боковым планкам.');
   const flat={flat:c.stock??18,double:36}[c.shape];
   if(flat?c.height!==Math.max(flat,c.stripHeight??0):c.height<40)throw Error('Проверьте высоту закладной и верхней фальшпланки.');
   if(c.shape==='strip'&&(c.stripHeight!=null||c.stripInset!=null||c.seam!=null||c.gapLeft||c.gapRight))
    throw Error('Для верхней фальшпланки выберите стык на схеме.');
   if(!['vertical','strip'].includes(c.shape))ranges(c.depth,c.shape==='angle'?40+(c.stock??18):40,1200,'Глубина закладной');
   else if(c.depth!=null)throw Error('Глубина вертикальной планки равна толщине плиты.');
   ranges(c.gapLeft??0,0,2400,'Отступ слева');ranges(c.gapRight??0,0,2400,'Отступ справа');
   ranges(c.inset??0,0,roof-depth,'Отступ от переднего края');
   if(c.seam!=null)ranges(c.seam,100,capLength-100,'Стык от левого края закладной');
   if(c.stripHeight!=null){
    ranges(c.stripHeight,40,c.height,'Высота верхней фальшпланки');
    ranges(c.stripInset??0,0,roof-18,'Отступ верхней фальшпланки');
    const setback=c.inset??0,strip=c.stripInset??0;
    if(setback<strip+18&&strip<setback+depth)throw Error('Верхняя фальшпланка пересекает закладную. Разведите планки по глубине.');
   }
  }
  minX=Math.min(minX,capX-capLength/2);maxX=Math.max(maxX,capX+capLength/2);
  // Keep the installed depth reserved for the closed front even while
  // the user is drawing a cabinet before choosing its doors.
  minZ=Math.min(minZ,capPlane-(c.shape?c.depth??c.stock??18:100));maxZ=Math.max(maxZ,closedPlane,capPlane,c.stripHeight?flushPlane-(c.stripInset??0):capPlane);
 }
 return {sides,...(lowerStrip?{lowerStrip}:{}),bodyTop,upperTop,extensions,steps,ceilingNotes,capLength,capPlane,capX,minX,maxX,minY,minZ,maxZ,frontProjection:lower,width:maxX-minX,depth:maxZ-minZ,height,centerX:(minX+maxX)/2,centerZ:(minZ+maxZ)/2};
}

export function surroundParts(s,g,prefix,options={}){
 const parts=[],a=s.surround??{},name=options.name||s.label;
 const board=(key,label,axis,length,partWidth,x,y,z,edges,custom={})=>{
  const framed=axis==='front'&&a.upper?.frame==='Z1';
  const step=g.steps?.[key];
  const item=blankItem({item_id:prefix+':'+key,name:name+' · '+label+(framed?' · витрина Z1':''),axis,length,partWidth:partWidth+(step?.projection??0),thickness:framed?frameDepth:18,x,z,
   ...(step?{blank_ceiling_step:step}:{}),
   ...(framed?{blank_front_frame:'Z1'}:{}),
   elevation:s.elevation+y,edges:framed?'0000':edges,blank_edge_thickness_mm:1,body_variant_id:framed?null:(surroundFace(key,s)?options.frontMaterialId:options.bodyMaterialId)??null,...custom});
  const error=validateBlank(item,null,s.backMount);if(error)throw Error(label+' · '+error);
  parts.push({key,label,item});
 };
 for(const [side,t] of Object.entries(g.sides)){
  t.pieces.forEach(({bottom,height},i)=>{
   const key='trim-'+side+'-'+(i?(i+1)+'-':'');
   const label=sideNames[side]+(t.end?' торцевая стойка':' фальшпланка')+(t.pieces.length>1?' · часть '+(i+1):'');
   if(t.end)board(key+'end',label,'side',height,t.depth,t.x,bottom,t.front-t.depth/2,'1111');
   else{
    const bite=t.lap?18:0,depth=t.depth-18+bite;
    board(key+'face',label+' · глухой фасад','back',t.span-bite,height,t.x+t.sign*bite/2,bottom,t.front-9,'1111');
    board(key+'return',label+' · боковая проставка','side',height,depth,t.sign*(s.width/2+9),bottom,t.front-18+bite-depth/2,'0111');
   }
  });
 }
 if(s.liftFront){
  for(const {key,width,x,index} of upperLeaves(s.width,s.liftFront)){
   board(key,'Антресоль · подъёмная створка '+(index+1),'front',s.height-3,width,x,1.5,s.depth/2+11,'1111');
  }
 }
 if(a.upper){
  const u=a.upper,w=s.width,y=g.bodyTop,{depth:d,extension,front,door}=mezzanineGeometry(s),shift=extension/2;
  const upper={...s,depth:d,height:u.height,top:'inset',bottom:'inset',back:true,backThickness:s.back?s.backThickness:18,
   backMount:u.groove??(s.backMount?.edges?{...s.backMount,edges:undefined}:s.backMount)};
  if(u.groove||u.bodyDepth!=null)checkBackMount(upper);
  const back=backPanel(upper),trim=backTrim(upper.backMount);
  const machining=key=>{
   const cut=backCut(upper,key,0);
   if(cut?.kind==='groove'&&g.extensions?.[key])cut.end=(cut.end??0)+g.extensions[key];
   return cut?{blank_machining:[cut]}:{};
  };
  for(const [side,sign] of [['left',-1],['right',1]]){
   if(u.sharedSides)continue;
   const cutback=backSideTrim(upper.backMount,side);
   board('mezz-'+side,'Антресоль · '+sideNames[side].toLowerCase()+' стойка','side',u.height+(g.extensions?.[side]??0),d-cutback,sign*(w-18)/2,y,shift+cutback/2,'1011',machining(side));
  }
  const joint=s.kitchenModel==='tall-cargo'?{blank_shelf:'board/confirmat',blank_binding:{
   left_id:prefix+':mezz-left',right_id:prefix+':mezz-right',gap_left_mm:0,gap_right_mm:0,depth_offset_mm:trim/2-backSideTrim(upper.backMount,'left')/2,mounting:'none'}}:{};
  if(u.sharedSides){
   joint.blank_binding={left_id:prefix+':left',right_id:prefix+':right',gap_left_mm:0,gap_right_mm:0,
    depth_offset_mm:trim/2-backSideTrim(upper.backMount,'left')/2,mounting:'none'};
  }
  board('mezz-bottom','Антресоль · дно','horizontal',w-36,d-trim,0,y,shift+trim/2,'1000',{...machining('bottom'),...joint});
  board('mezz-top','Антресоль · крыша','horizontal',w-36,d-trim,0,g.upperTop-18,shift+trim/2,'1000',{...machining('top'),...joint});
  board('mezz-back','Антресоль · задняя стенка','back',back.length,back.width,back.x,y+back.y,shift+back.z,'0000',
   {thickness:back.thickness,body_variant_id:(s.back?options.backMaterialId:options.bodyMaterialId)??null});
  const clearance=Math.max(0,Math.ceil(d/2+back.z+back.thickness/2));
  const {posts,bays}=upperLayout(s);
  validateUpperShelves(u);
  for(const [key,x] of posts)
   board('mezz-'+key,'Антресоль · перегородка','side',u.height-36,d-clearance,x,y+18,shift+clearance/2,'1000');
  if(u.shelfCounts){
   if(u.shelfCounts.slice(bays.length).some(Boolean))throw Error('В антресоли стало меньше секций. Уберите полки из лишних секций.');
   bays.forEach(({leftId,rightId,width,x},i)=>{
    const count=u.shelfCounts[i]??0;
    ranges(count,0,8,'Количество полок антресоли');
    if(!count)return;
    const clear=u.height-36-18*count,setback=!u.openFront&&u.opening==='lift'?52:5,levels=upperShelfLevels(u,i);
    if(clear<40*(count+1))throw Error('Для полок антресоли недостаточно высоты. Оставьте по 40 мм в свету.');
    const left=parts.find(p=>p.key===leftId)?.item;
    const leftZ=left?.z??backSideTrim(s.backMount,'left')/2;
    const z=shift+(clearance-setback)/2;
    for(let j=0;j<count;j++){
     const level=y+18+levels[j];
     board('mezz-shelf-'+i+'-'+j,'Антресоль · полка '+(j+1)+' · секция '+(i+1),'horizontal',width-2,d-clearance-setback,x,level,z,'1111',{
      blank_shelf:'board/95388',blank_binding:{left_id:prefix+':'+leftId,right_id:prefix+':'+rightId,
       gap_left_mm:1,gap_right_mm:1,depth_offset_mm:z-leftZ,mounting:'sekura-95388'}
     });
    }
   });
  }
  for(const {side,index,key,width,x} of u.openFront?[]:upperLeaves(w,u)){
   const label=u.leaves>2?'фасад '+(index+1):u.leaves===1?'фасад':side==='left'?'левый фасад':'правый фасад';
   board(key,'Антресоль · '+label,'front',u.height-3,width,x,y+1.5,front-door/2,'1111');
  }
 }
 if(g.lowerStrip){
  const b=g.lowerStrip;
  board('trim-lower-'+(a.lower.finish==='body'?'board':'decor'),'Фальшпланка нижняя','back',b.width,b.height,b.x,b.y,b.front-9,
   a.lower.edge==='none'?'0000':a.lower.edge==='front'?'1000':'1111');
 }
 if(a.cap?.shape==='strip'){
  const c=a.cap;
  board('trim-cap-'+(c.finish==='front'?'decor':'board')+'-0-strip','Фальшпланка верхняя','back',g.capLength,c.height,g.capX,g.upperTop,g.capPlane-9,
   c.edge==='none'?'0000':c.edge==='front'?'1000':'1111');
 }else if(a.cap?.shape){
  // Ordinary boards, not the signed three-panel ceiling assembly. Never
  // substitute the old BAZIS fragment or its drilling for these profiles.
  const c=a.cap,y=g.upperTop,w=g.capLength,z=g.capPlane;
  const t=c.stock??18,panel=c.panel?{thickness:t,body_variant_id:c.panel}:{};
  const edges=c.edge==='none'?'0000':c.edge==='front'?'1000':'1111';
  const upright=['vertical','angle'].includes(c.shape);
  const runs=c.seam?[c.seam,w-c.seam]:[w];
  let left=g.capX-w/2;
  for(const [i,length] of runs.entries()){
   const x=left+length/2,prefix='trim-cap-'+(c.finish==='front'?'decor':'board')+'-'+i+'-';
   const label='Закладная под потолок'+(c.seam?' · часть '+(i+1):'')+' · ';
   if(upright)board(prefix+'vertical',label+'вертикальная планка','back',length,c.height,x,y,z-t/2,edges,panel);
   if(c.shape!=='vertical'){
    const d=c.depth-(upright?t:0),front=z-(upright?t:0);
    board(prefix+'flat',label+'горизонтальная планка','horizontal',length,d,x,y,front-d/2,edges,panel);
    if(c.shape==='double')board(prefix+'upper',label+'вторая планка','horizontal',length,d,x,y+18,front-d/2,edges,panel);
   }
   left+=length;
  }
  if(c.stripHeight){
   const full=w+(c.gapLeft??0)+(c.gapRight??0),x=g.capX-((c.gapLeft??0)-(c.gapRight??0))/2;
   const stripEdge=c.stripSettings?.edge;
   board('trim-cap-strip-top','Фальшпланка верхняя','back',full,c.stripHeight,x,y,z+(c.inset??0)-(c.stripInset??0)-9,
    stripEdge==='none'?'0000':stripEdge==='front'?'1000':'1111');
  }
 }else if(a.cap){
  const z=g.capPlane,w=g.capLength,y=g.upperTop,h=a.cap.height;
  board('trim-cap-face','Закладная под потолок · лицевая планка','back',w,h,g.capX,y,z-9,'1111');
  board('trim-cap-upright','Закладная под потолок · внутренняя планка','back',w,h-18,g.capX,y+18,z-27,'0000');
  board('trim-cap-base','Закладная под потолок · нижняя планка','horizontal',w,82,g.capX,y,z-59,'1011');
 }
 return parts;
}

// Old upper boxes have full-depth, unmachined panels. Upgrade only that exact
// assembly so a manually moved or machined panel is never overwritten.
export function fitSavedMezzanineBacks(items){
 const byId=new Map(items.map(item=>[item.item_id,item]));
 for(const base of [...items]){
  const meta=base.assistant_carcass,s=meta?.spec,u=s?.surround?.upper;
  if(!u||base.item_id!==meta.group_id+':mezz-bottom'||byId.has(meta.group_id+':mezz-back')||items.length>=100)continue;
  const prefix=meta.group_id,get=k=>byId.get(prefix+':'+k),rotation=base.rotation||0;
  const anchor=localPoint(base,rotation),y=base.elevation_mm;
  if(s.back&&!get('back'))continue;
  const parts=surroundParts({...s,elevation:0,surround:{upper:u}},{sides:{},bodyTop:0,upperTop:u.height},prefix,{
   name:meta.name||base.name.split(' · Антресоль')[0],bodyMaterialId:get('left')?.body_variant_id,backMaterialId:get('back')?.body_variant_id});
  const structure=parts.filter(p=>p.key!=='mezz-back'&&!p.key.startsWith('mezz-door-'));
  if(!structure.every(({key,item})=>{
   const old=get(key);
   if(!old||old.blank_axis!==item.blank_axis||(old.rotation||0)!==rotation||old.blank_machining?.length)return false;
   const point=localPoint(old,rotation);
   return old.depth===s.depth&&old.width===item.width&&old.height===item.height&&old.blank_thickness_mm===18&&
    Math.abs(point.x-anchor.x-item.x)<.001&&Math.abs(point.z-anchor.z)<.001&&Math.abs(old.elevation_mm-y-item.elevation_mm)<.001;
  }))continue;
  for(const {key,item} of [...structure,parts.find(p=>p.key==='mezz-back')]){
   const xyz=worldPoint({x:anchor.x+item.x,z:anchor.z+item.z},rotation),old=get(key);
   if(!old){
    const added={...item,...xyz,elevation_mm:y+item.elevation_mm,rotation,assistant_carcass:meta};
    items.push(added);byId.set(added.item_id,added);
   }else{
    Object.assign(old,xyz,{depth:item.depth,blank_width_mm:item.blank_width_mm});
    if(item.blank_machining){old.blank_machining=item.blank_machining;old.blank_edge_code=blankEdgeCode(old);}
   }
  }
 }
}
