import {upperLeaves,upperPosts} from './kitchen-loft-hardware.mjs';
import {assemblyRearGap,blankEdgeCode,handleCorner,cornerReveal,flushCorner} from './furniture-core.mjs';
import {blankItem,validateBlank} from './blanks-model.mjs';
import {footHeight,trimWidth,floorSide} from './plinth-options.mjs';
import {panelThickness} from './wardrobe-layout.mjs';
import {backPanel,backSideTrim,backTrim,backCut,rearProjection} from './panel-machining.mjs';
import {frameDepth,productionFront,foldExtension} from './wardrobe-hinge-layout.mjs';
import {frontProjection} from './wardrobe-drawers.mjs';

import {sideBottom,trimPieces,trimSides,trimLimit} from './wardrobe-trim-layout.mjs';
import {worldPoint,localPoint} from './blank-bindings.mjs';
import {CARGO_FRONT_GAP} from './tall-cargo.mjs';
export {trimSides};
export const upperPush=()=>({article:'70787',mount:'auto',support:'auto',heightMm:1050});
export const surroundPart=key=>key.startsWith('trim-')||key.startsWith('mezz-');
export const surroundFace=key=>/^trim-(?:left|right)-(?:\d+-)?(?:face|end)$|^trim-cap-(?:face|base)$|^mezz-door-/.test(key);
export const hasSurround=s=>Boolean(s?.left||s?.right||s?.upper||s?.cap);
const sideNames={left:'Левая',right:'Правая'};
const ranges=(v,min,max,label)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error(label+' · от '+min+' до '+max+' мм.');};
export function mezzanineGeometry(s){
 const u=s.surround?.upper,door=u?.frame?frameDepth:18;
 const front=s.depth/2+(u?.projection==null?door+2:(s.kitchenMezzFront??frontProjection(s))+u.projection);
 const extension=Math.round(front-s.depth/2-door-2);
 return {depth:s.depth+extension,extension,front,door};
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

// The roof, its joints, doors and openings stay at the original datum.
// Only an exposed upright beside an inset roof can continue past it.
function ceilingJoint(s,facades,upperTop){
 const a=s.surround??{},cap=a.cap,upper=a.upper;
 const auto=cap&&s.overallWidth!=null&&!s.kitchenModel&&!cap.fit&&cap.length==null;
 const extensions={left:0,right:0},ends={left:-s.width/2,right:s.width/2};
 for(const side of trimSides){
  const sign=side==='left'?-1:1,t=a[side];
  const topAtRoof=auto&&t&&(t.heightMode==='full'||!upper&&t.heightMode==='body'||
   t.heightMode==='custom'&&Math.abs(sideBottom(s,side,t,facades)+t.height-upperTop)<.001);
  if(cap?.fit==='over'||topAtRoof){
   ends[side]+=sign*trimWidth(t);
  }else if(auto&&!t&&(upper||(s.topFit??s.top??'inset')==='inset')){
   const length=upper?.height??(s.height-(s.bottomFit==='overlay'?panelThickness(s,'bottom'):0)+(floorSide(s,side)?footHeight(s):0));
   const key=upper?'mezz-'+side:side;
   if(length+cap.height>trimLimit||s.machining?.[key]?.length||s.backMount?.kind==='rabbet')continue;
   extensions[side]=cap.height;
   ends[side]-=sign*(upper?s.thickness:panelThickness(s,side));
  }
 }
 return {extensions,capX:cap?.length!=null?0:(ends.left+ends.right)/2,capLength:cap?.length??ends.right-ends.left};
}

export function surroundLayout(s,facades){
 const a=s.surround??{},bodyTop=footHeight(s)+s.height,upperTop=bodyTop+(a.upper?.height??0);
 const mezzanine=mezzanineGeometry(s);
 const upperDepth=a.upper?.frame?frameDepth+2:20;
 const corner=s.kitchenModel==='base-corner'&&s.kitchenStandard>=3;
 const cargoProjection=s.kitchenModel==='tall-cargo'&&s.workshop.cargoMode?18+(a.upper?CARGO_FRONT_GAP:0):0;
 const lower=Math.max(frontProjection(s),cargoProjection,corner||s.workshop&&['base-dishwasher','tall-fridge'].includes(s.kitchenModel)?18:0),sidePlane=s.depth/2+(s.front||lower?lower:(a.upper?upperDepth:18));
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
 const sides={},over=a.cap?.fit==='over',capPlane=a.upper?mezzanine.front:sidePlane;
 const {extensions,capLength,capX}=ceilingJoint(s,facades,upperTop);
 if(s.overallWidth!=null&&a.cap?.length!=null){
  const extra=(capLength-s.width)/2;
  if(extra<0||extra>0&&trimSides.some(side=>extra!==trimWidth(a[side])))
   throw Error('Закладная не стыкуется с боковыми деталями. Выберите автоматическую длину или задайте ширину корпуса '+s.width+' мм.');
 }
 let minY=0;
 if(hasSurround(a)&&s.thickness!==18)throw Error('Для фальшпланок и антресоли выберите плиту корпуса 18 мм.');
 if(a.upper){
  ranges(a.upper.height,150,1500,'Высота антресоли');
  if(![1,2,3,4].includes(a.upper.leaves)||a.upper.leaves>2&&(s.kitchenModel||a.upper.frame)||!['swing','lift'].includes(a.upper.opening)||!['left','right'].includes(a.upper.side))throw Error('Проверьте количество створок и открывание антресоли.');
  const leafWidth=Math.max(...upperLeaves(s.width,a.upper).map(p=>p.width));
  if(leafWidth<160&&a.upper.leaves>2)throw Error('Для фурнитуры антресоли нужна створка от 160 мм. Уменьшите количество створок.');
  if(leafWidth>(a.upper.opening==='swing'?600:1200))throw Error('Створка антресоли слишком широкая. Измените число створок или открывание в шаге «Фасады».');
  if(a.upper.frame&&a.upper.opening!=='swing')throw Error('Рамка Z1 с этими петлями рассчитана на распашную антресоль.');
  if(mezzanine.depth<100||mezzanine.depth>1200)throw Error('Проверьте глубину антресоли.');
  maxZ=Math.max(maxZ,mezzanine.front);
 }
 for(const side of trimSides){
  const t=a[side];if(!t)continue;
  const end=t.kind==='end',span=trimWidth(t),depth=end?t.depth:100;
  if(!end&&t.kind!=='filler')throw Error('Выберите исполнение боковой фальшпланки.');
  if(end){ranges(depth,40,1200,'Глубина торцевой стойки');ranges(t.projection,0,300,'Выступ от боковины');}
  else ranges(span,40,1200,'Ширина лица фальшпланки');
  const sign=side==='left'?-1:1,x=sign*(s.width+span)/2,front=end?s.depth/2+t.projection:sidePlane;
  const belowCap=Boolean(a.cap&&x-span/2<capX+capLength/2&&x+span/2>capX-capLength/2&&front>capPlane-100&&front-depth<capPlane);
  const bottom=sideBottom(s,side,t,facades),mode=t.heightMode??'body';
  if(t.start==null)ranges(bottom,0,4900,'Низ боковой детали');
  if(!['custom','body','full','assembly'].includes(mode))throw Error('Выберите привязку высоты боковой детали.');
  const top=mode==='custom'?bottom+t.height:mode==='body'?bodyTop:mode==='full'||belowCap||over?upperTop:upperTop+(a.cap?.height??0);
  if(s.overallHeight!=null&&top+s.elevation>s.overallHeight+.00001)throw Error('Боковая деталь выходит выше заданной общей высоты шкафа.');
  if(belowCap&&bottom<upperTop+a.cap.height&&top>upperTop)throw Error('Закладная пересекает боковую деталь. Выберите высоту планки до закладной или измените её длину.');
  if(s.overallWidth!=null&&a.cap){
   const target=upperTop+(belowCap?0:a.cap.height);
   if(top<target-.001||front<=capPlane-100||front-depth>=capPlane)
    throw Error('Зазор у потолочной закладной '+(side==='left'?'слева':'справа')+'. Проверьте высоту и выступ боковой детали или выберите автоматическую длину закладной.');
  }
  const pieces=trimPieces(bottom,top,t.split,a.upper?bodyTop:null),h=top-bottom;
  sides[side]={end,span,depth,bottom,h,x,front,sign,pieces};
  minY=Math.min(minY,bottom);
  minX=Math.min(minX,x-span/2);maxX=Math.max(maxX,x+span/2);
  minZ=Math.min(minZ,front-depth);maxZ=Math.max(maxZ,front);height=Math.max(height,bottom+h);
 }
 if(a.cap){
  ranges(a.cap.height,40,1200,'Высота закладной');ranges(capLength,100,3000,'Длина закладной');
  minX=Math.min(minX,capX-capLength/2);maxX=Math.max(maxX,capX+capLength/2);
  minZ=Math.min(minZ,capPlane-100);maxZ=Math.max(maxZ,capPlane);
 }
 return {sides,bodyTop,upperTop,extensions,capLength,capPlane,capX,minX,maxX,minY,minZ,maxZ,frontProjection:lower,width:maxX-minX,depth:maxZ-minZ,height,centerX:(minX+maxX)/2,centerZ:(minZ+maxZ)/2};
}

export function surroundParts(s,g,prefix,options={}){
 const parts=[],a=s.surround??{},name=options.name||s.label;
 const board=(key,label,axis,length,partWidth,x,y,z,edges,custom={})=>{
  const framed=axis==='front'&&a.upper?.frame==='Z1';
  const item=blankItem({item_id:prefix+':'+key,name:name+' · '+label+(framed?' · витрина Z1':''),axis,length,partWidth,thickness:framed?frameDepth:18,x,z,
   ...(framed?{blank_front_frame:'Z1'}:{}),
   elevation:s.elevation+y,edges:framed?'0000':edges,blank_edge_thickness_mm:1,body_variant_id:framed?null:(surroundFace(key)?options.frontMaterialId:options.bodyMaterialId)??null,...custom});
  const error=validateBlank(item,null,s.backMount);if(error)throw Error(label+' · '+error);
  parts.push({key,label,item});
 };
 for(const [side,t] of Object.entries(g.sides)){
  t.pieces.forEach(({bottom,height},i)=>{
   const key='trim-'+side+'-'+(i?(i+1)+'-':'');
   const label=sideNames[side]+(t.end?' торцевая стойка':' фальшпланка')+(t.pieces.length>1?' · часть '+(i+1):'');
   if(t.end)board(key+'end',label,'side',height,t.depth,t.x,bottom,t.front-t.depth/2,'1111');
   else{
    board(key+'face',label+' · глухой фасад','back',t.span,height,t.x,bottom,t.front-9,'1111');
    board(key+'return',label+' · боковая проставка','side',height,82,t.sign*(s.width/2+9),bottom,t.front-59,'0111');
   }
  });
 }
 if(a.upper){
  const u=a.upper,w=s.width,y=g.bodyTop,{depth:d,extension,front,door}=mezzanineGeometry(s),shift=extension/2;
  const upper={...s,depth:d,height:u.height,top:'inset',bottom:'inset',back:true,backThickness:s.back?s.backThickness:18};
  const back=backPanel(upper),trim=backTrim(upper.backMount);
  const machining=key=>{
   const cut=backCut(upper,key,0);
   if(cut?.kind==='groove'&&g.extensions?.[key])cut.end=(cut.end??0)+g.extensions[key];
   return cut?{blank_machining:[cut]}:{};
  };
  for(const [side,sign] of [['left',-1],['right',1]]){
   const cutback=backSideTrim(upper.backMount,side);
   board('mezz-'+side,'Антресоль · '+sideNames[side].toLowerCase()+' стойка','side',u.height+(g.extensions?.[side]??0),d-cutback,sign*(w-18)/2,y,shift+cutback/2,'1011',machining(side));
  }
  const joint=s.kitchenModel==='tall-cargo'?{blank_shelf:'board/confirmat',blank_binding:{
   left_id:prefix+':mezz-left',right_id:prefix+':mezz-right',gap_left_mm:0,gap_right_mm:0,depth_offset_mm:trim/2-backSideTrim(upper.backMount,'left')/2,mounting:'none'}}:{};
  board('mezz-bottom','Антресоль · дно','horizontal',w-36,d-trim,0,y,shift+trim/2,'1000',{...machining('bottom'),...joint});
  board('mezz-top','Антресоль · крыша','horizontal',w-36,d-trim,0,g.upperTop-18,shift+trim/2,'1000',{...machining('top'),...joint});
  board('mezz-back','Антресоль · задняя стенка','back',back.length,back.width,back.x,y+back.y,shift+back.z,'0000',
   {thickness:back.thickness,body_variant_id:(s.back?options.backMaterialId:options.bodyMaterialId)??null});
  const clearance=Math.max(0,Math.ceil(d/2+back.z+back.thickness/2));
  for(const [key,x] of upperPosts(w,u))
   board('mezz-'+key,'Антресоль · перегородка','side',u.height-36,d-clearance,x,y+18,shift+clearance/2,'1000');
  for(const {side,index,key,width,x} of upperLeaves(w,u)){
   const label=u.leaves>2?'фасад '+(index+1):u.leaves===1?'фасад':side==='left'?'левый фасад':'правый фасад';
   board(key,'Антресоль · '+label,'front',u.height-3,width,x,y+1.5,front-door/2,'1111');
  }
 }
 if(a.cap){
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
