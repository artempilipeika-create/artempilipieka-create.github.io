import {drawerGaps} from './facade-gaps.mjs';
import {drawerGuide,customGuides,bankRailWidth,anyPush,anyConcealed,widestGuide,assertGuide} from './drawer-guides.mjs';
import {insetPanelDepth} from './wardrobe-hinge-layout.mjs';
import {defaultDrawerBoard,defaultThinFloor} from './drawer-board-defaults.mjs';
import {doorPushGap,leafDepth} from './wardrobe-hinge-layout.mjs';
import {hingeBackClearance,plateSpan,spacerNotchDepth,swingPad,swingReturnWidth} from './wardrobe-hinge-fit.mjs';
import {withMountingPlate,hingeCatalogue,activeLeafKeys,hingeProduct,settingFor,bandKey,onDivider,insetDepth,depthBehindDoor,middleDivider,usesDivider,installedSide,mountKey} from './wardrobe-hinge-layout.mjs';
import {ovenBottomRecess,facadeOvenDatum,upperOvenFront,sharedDrawerGola} from './kitchen-workshop.mjs';
import {rearClearance} from './panel-machining.mjs';
import {bankPage,bankLimit,sectionOf,isRightBank,levelOf,splitAt,splitDrawer,columnWidths,nicheSlot,drawerSupportKey,panelThickness,returnSide,bankColumn,outerBankSide} from './wardrobe-layout.mjs';
import aks from './aks-wardrobe.json' with {type:'json'};
import {anchoredShelf} from './wardrobe-door-layout.mjs';
import {rowFrontMode,rowDoorSpans,rowMount} from './wardrobe-row-fronts.mjs';
import {fittedFaceHeights,frontEdgeGap,mm,nicheOpenings,revealAfter,widestReveal} from './wardrobe-niches.mjs';
import prime from './wardrobe-prime.json' with {type:'json'};
import {fitMetalDrawer} from './workshop-drawer-kits.mjs';
export function concealedRail(depth,opening='soft'){
 const length=Math.min(550,Math.floor((depth-3)/50)*50),product=prime[opening]?.[length];
 if(!product)throw Error('Для скрытых направляющих PRIME нужна монтажная глубина от 303 мм.');
 return {family:'concealed',opening,length,...product};
}
export const drawerSource='Мульти ящик AKS_доводчика.fr3d';

export function frontProjection(s){
 const faces=activeLeafKeys(s.front).map(key=>{
  const fit=hingeProduct(s.front,key),depth=leafDepth(s.front,key);
  // Keep the cabinet datum on the 0.25 mm grid. Only round the clearance
  // envelope up, never the metal section or the hinge's installation gap.
  if(fit.backGap)return Math.ceil((depth+fit.backGap)*2)/2;
  return fit.kind==='inset'?0:depth+(settingFor(s.front,key).push?doorPushGap:0);
 });
 return Math.max(ovenBottomRecess(s)?18:0,...faces,...(s.drawerBanks??[]).map(b=>b?.kind==='external'?18+(anyPush(b)?4:0):0));
}
import {SLIDING_RESERVE} from './modus-ms161.mjs';
export const outerFront=s=>frontProjection(s)>0;
export const drawerMember=(id,role)=>new RegExp(':drawer-\\d+-'+role+'$').test(id??'');
export const drawerBottom=id=>drawerMember(id,'\\d+-bottom');

// Keep inactive finishes in old questionnaires inert. Thickness changes only
// after explicit selection of a matching board on a wooden ball drawer.
export function drawerWallThickness(row,role){
 if(role==='rear')return row?.rearStock??18;
 if(!row?.wood16)return 18;
 return row.panels?.[role]?.thickness??(role.startsWith('side-')?row.panels?.sides?.thickness:null)??18;
}
export const drawerWallRoles=['side-left','side-right','front','rear'];
export const minDrawerWall=row=>Math.min(...drawerWallRoles.map(k=>drawerWallThickness(row,k)));

export function drawerPanelFinish(s,key,thickness){
 const match=/^drawer-(\d+)-(\d+)-(side-left|side-right|front|rear|bottom)$/.exec(key);
 if(!match)return null;
 const role=match[3],panels=s?.drawerBanks?.[match[1]]?.faces?.[match[2]]?.panels;
 const common=role.startsWith('side-')&&panels?.sides?.thickness===thickness?panels.sides:null;
 const finish=panels?.[role];
 return finish?.thickness===thickness?{...common,...finish}:common;
}

// HDF slides into the inside of the panel. Keep both long grooves behind
// the walls of the box and use the panel axes shared with BAZIS.
export function drawerFloorCut(s,key){
 const match=/^drawer-(\d+)-(\d+)-(side-left|side-right|front|rear)$/.exec(key);
 if(!match)return null;
 const row=s.drawerBanks?.[match[1]]?.faces?.[match[2]],groove=row?.floorGroove;
 if(!groove)return null;
 const {width,depth,offset}=groove,role=match[3],side=role.startsWith('side-');
 if(s.machining?.[key]?.length||s.cutouts?.[key]?.length||s.lighting?.[key]?.length)
   throw Error('На стенке короба есть ручная обработка. Перед установкой дна в паз проверьте её.');
 return {kind:'groove',edge:side?'y0':'x1',face:role==='side-left'||role==='front'?0:1,width,depth,offset,
  ...(side?{start:(row.rearStock??18)-depth,end:drawerWallThickness(row,'front')-depth}:{})};
}
export const drawerSide=id=>drawerMember(id,'\\d+-side-(?:left|right)');
export function railForOpening(depth,legacy=false){
 const length=legacy?Math.min(600,(Math.ceil(depth/50)-1)*50):Math.min(600,Math.floor((depth-5)/50)*50);
 if(!Number.isFinite(depth)||!aks.rails[length])throw Error('Для направляющей AKS 250 мм нужны монтажная глубина от 255 мм и запас 5 мм сзади.');
 return {length,article:aks.rails[length].article};
}

// PRIME 112595, installed H0: Y extents measured on its mesh inside the
// spacer (X 0..18, Z behind -21) and the internal front (Z -21..-3).
const overlaps=(lo,hi,a,b)=>lo<b&&a<hi;
export function spacerCuts(bottom,height,axes,side='left',front=Infinity){
 const slots=[];
 for(const entry of [...axes].sort((a,b)=>(a.y??a)-(b.y??b))){
  const axis=entry.y??entry,fit=withMountingPlate(hingeCatalogue[entry.article],entry.plate_sku);
  const depth=fit?spacerNotchDepth(fit,entry.z,front):60;
  if(depth===0)continue;
  const [a,b]=fit?plateSpan(fit,side):side==='left'?[-25,26]:[-26,25];
  if(!overlaps(bottom,bottom+height,axis+a-(fit?2:0),axis+b+(fit?2:0)))continue;
  const low=Math.max(0,axis+(fit?a-2:-35)-bottom),high=Math.min(height,axis+(fit?b+2:35)-bottom);
  const last=slots.at(-1);
  if(last&&last[1]>=low){
   last[1]=Math.max(last[1],high);
   if(fit||last.length===3)last[2]=Math.max(last[2]??60,depth);
  }else slots.push(fit?[low,high,depth]:[low,high]);
 }
 return slots;
}
export function frontAtHinge(base,height,y,side){
 return overlaps(base,base+height,y-(side==='left'?30.72:30.8),y+(side==='left'?30.8:30.72));
}
export function drawerFit(b,axes,bank){
 const cuts={},issues=[];
 for(const [side,has] of [['left',b.spacerL],['right',b.spacerR]]){
  cuts[side]=has?spacerCuts(b.base,b.span,axes[side],side):[];
  for(const [i,f] of b.faces.entries()){
   if(cuts[side].some(([lo,hi])=>overlaps(f.railY-(f.railRadius??b.railRadius??22.5),f.railY+(f.railRadius??b.railRadius??22.5),b.base+lo,b.base+hi)))
    issues.push('Секция '+(b.section+1)+', шуфляда '+(i+1)+': направляющая попадает в вырез под петлю '+(side==='left'?'слева':'справа')+'. Измените высоту блока, фасада или отступ петли.');
  }
 }
 b.faces.forEach((f,i)=>{
  const near=(b.spacerL&&axes.left.some(y=>frontAtHinge(f.y,f.height,y,'left')))||(b.spacerR&&axes.right.some(y=>frontAtHinge(f.y,f.height,y,'right')));
  if(!near)return;
  const limit=b.mountWidth-3-16-(bank.perimeter?2*Math.abs(f.x-b.center):0);
  if(bank.faces[i].width==null)f.width=bank.perimeter?Math.min(f.width,limit):limit;
  else if(f.width>limit)issues.push('Секция '+(b.section+1)+', фасад '+(i+1)+': возле петли допустимая ширина до '+limit+' мм.');
 });
 return {cuts,issues};
}

function frontHeights(bank,n,minimum=100,aligned=false,reveals=null){
 const rows=bank.faces;
 if(!Array.isArray(rows)||!rows.length||rows.length>24)throw Error('Секция '+n+': проверьте количество шуфляд.');
 if(bank.layout)return fittedFaceHeights(bank,n);
 const autos=rows.filter(f=>f?.height==null).length;
 if(autos>1||autos&&(!Number.isInteger(bank.height)||bank.height<100))throw Error('Секция '+n+': для остатка задайте высоту блока.');
 const clearance=reveals?reveals.bottom+reveals.top+reveals.between*(rows.length-1):3*rows.length;
 const remaining=bank.height-rows.reduce((sum,f)=>sum+(f?.height??0),0)-clearance;
 return rows.map((f,i)=>{
  const h=f?.height??remaining;
  if(!(aligned?Number.isFinite(h):Number.isInteger(h*2))||h<minimum||h>3000)throw Error('Секция '+n+', фасад '+(i+1)+': высота должна быть от 100 до 3000 мм.');
  return h;
 });
}

// Resolve by physical support, not by the nominal hand printed on a door.
// Only the questionnaire writes the computed allowance. Opening old projects
// must reproduce their existing 18 mm boards until the assembly is edited.
export function fitSwingPads(s,forced=new Set()){
 const front=s.front,cut=front?.division?anchoredShelf(s):null;
 for(const [slot,bank] of (s.drawerBanks??[]).entries()){
  if(!bank)continue;
  delete bank.spacerLeftMm;delete bank.spacerRightMm;delete bank.hingeInsetMm;
  const pads=bank.swingPads;
  if(pads)delete bank.swingReturn;
  if(bank.kind!=='internal'||s.coupeMS161||s.desk||s.dresser)continue;
  // Only a deliberate choice on the drawing can add a non-hinge support.
  for(const hand of ['Left','Right'])if(pads?.['extra'+hand]){
   const side=hand.toLowerCase(),width=pads[side+'Width'];
   if(pads.mirror||!Number.isInteger(width)||width<50||width>1200||pads[side]!=='return')
    throw Error('Укажите ширину выбранной Г-образной проставки от 50 до 1200 мм.');
   (bank.swingReturn??={})[side]=width;bank['spacer'+hand+'Mm']=width;
   bank.hingeInsetMm=Math.max(65,pads.inset??0);
  }
  if(!front)continue;
  const section=sectionOf(slot),split=splitDrawer(splitAt(s,section,levelOf(slot)),bank);
  const above=cut&&s.thickness+(bank.bottomOffset??0)>=cut.y;
  const keys=rowFrontMode(front.swing)?activeLeafKeys(front):['left','right'].map(hand=>bandKey(front,hand,above)).filter(Boolean);
  const installed=new Set();
  for(const key of keys){
   const side=installedSide(front,key);
   if(split&&!outerBankSide(splitAt(s,section,levelOf(slot)),slot,side)||mountKey(s,key)!==drawerSupportKey(s,section,side))continue;
   const fit=hingeProduct(front,key);
   if(fit.factory)throw Error('Для заводской скрытой петли не подтверждён проход внутренних шуфляд. Выберите другую петлю.');
   const overlay=fit.kind==='inset'?-1.5:fit.kind==='half'?(s.thickness-3)/2:s.thickness-(s.facadeGaps?.side??1.5);
   const field=side==='left'?'spacerLeftMm':'spacerRightMm';
   installed.add(side);
   if(pads){
    const straight=swingPad(fit,bank,1.5-overlay,leafDepth(front,key))===18;
    if(pads[side]==='straight'&&!straight)
     throw Error('Секция '+(section+1)+' · проставка 18 мм '+(side==='left'?'слева':'справа')+' не обеспечивает проход шуфляды. Выберите Г-образную или смените петлю.');
    if(!returnSide(bank,side)&&straight&&(pads[side]==='straight'||(!pads[side]&&widestReveal(bank)>=30&&!forced.has(slot+':'+side))))continue;
    bank.swingReturn??={};
   }
   if(bank.swingReturn){
    const min=swingReturnWidth(fit,1.5-overlay,leafDepth(front,key));
    const width=pads?pads[side+'Width']??Math.max(min,bank.swingReturn[side]??0):bank.swingReturn[side]??min;
    if(!Number.isInteger(width)||width<min||width>Math.min(1200,s.width))
     throw Error('Секция '+(section+1)+' · Г-образная проставка '+(side==='left'?'слева':'справа')+' от '+min+' мм.'+
      (width<min?' Не хватает '+(min-width)+' мм.':' Проверьте ширину планки.'));
    const back=fit.kind==='inset'?-insetPanelDepth(front,key)-insetDepth(front,key):settingFor(front,key).push?doorPushGap:0;
    bank[field]=Math.max(bank[field]??0,width);
    if(pads)bank.swingReturn[side]=bank[field];
    bank.hingeInsetMm=Math.max(bank.hingeInsetMm??0,Math.ceil(hingeBackClearance(fit)-back));
   }else{
    const pad=swingPad(fit,bank,1.5-overlay,leafDepth(front,key));
    if(pad>18)bank[field]=pad;
   }
  }
  if(pads?.mirror&&installed.size===1&&bank.swingReturn){
   const [source]=installed,other=source==='left'?'right':'left';
   bank.swingReturn[other]=bank.swingReturn[source];
   bank[other==='left'?'spacerLeftMm':'spacerRightMm']=bank.swingReturn[source];
  }
  if(pads?.inset!=null&&bank.hingeInsetMm){
   if(!Number.isInteger(pads.inset)||pads.inset<bank.hingeInsetMm||pads.inset>300)
    throw Error('Секция '+(section+1)+' · отступ за петлями от '+bank.hingeInsetMm+' до 300 мм. Очистите поле для автоматического расчёта.');
   bank.hingeInsetMm=pads.inset;
  }
 }
}

export function drawerSections(s,widths,legacy=false,legacyLegraboxC=false){
 const banks=s.drawerBanks??Array(widths.length).fill(null);
 if(banks.length<widths.length||banks.length>bankLimit)throw Error('Проверьте количество ниш с шуфлядами.');
 const occupied=new Set();
 return banks.map((bank,slot)=>{
  if(!bank)return null;
  if(slot>=bankPage&&(!bank.layout||bank.columnOpening==null||splitAt(s,sectionOf(slot),levelOf(slot))?.kind!=='shelves'))
    throw Error('Для дополнительного блока нужен отдельный проём между полками колонки.');
  const address=(slot%bankPage)+'/'+(bank.columnOpening??0);
  if(occupied.has(address))throw Error('В этом проёме уже установлен блок шуфляд.');
  occupied.add(address);
  const i=sectionOf(slot),sectionWidth=widths[i];
  if(sectionWidth==null)throw Error('Проверьте секцию шуфляд.');
  const split=splitAt(s,i,levelOf(slot)),shared=splitDrawer(split,bank),rightBank=isRightBank(slot);
  if(rightBank&&!shared)throw Error('Для правого блока нужна общая перегородка.');
  const halves=shared?columnWidths(split,sectionWidth):null;
  const column=bankColumn(slot),clear=shared?halves[column]:sectionWidth;
  if(clear==null||column>1&&bank.columnOpening==null)throw Error('Проверьте колонку для шуфляд.');
  if(halves?.length>2&&(bank.kind!=='internal'||s.bottomFit==='none'||s.kitchenModel||s.desk||s.dresser||
    s.front?.topProfile||s.front?.division?.gola||s.front?.edgeProfiles&&Object.keys(s.front.edgeProfiles).length))
   throw Error('В трёх и более колонках доступны внутренние шуфляды шкафа с дном без профиля Gola.');
  const left=-s.width/2+panelThickness(s,'left')+widths.slice(0,i).reduce((sum,w)=>sum+w+s.thickness,0)+(shared?halves.slice(0,column).reduce((n,w)=>n+w+(split.postStock??18),0):0),right=left+clear;
  const internal=bank.kind==='internal';
  if(!internal&&bank.kind!=='external')throw Error('Выберите исполнение шуфляд.');
  const divide=s.front?.division,cut=divide?anchoredShelf(s):null,n=i+1;
  const above=cut&&(internal?s.thickness:0)+(bank.bottomOffset??0)>=cut.y;
  const onSide=side=>{const key=bandKey(s.front,side,above);return key&&!onDivider(s.front,key);};
  const row=rowFrontMode(s.front?.swing),rowSpans=row?rowDoorSpans(s):[];
  const rowHinge=side=>rowSpans.some(leaf=>leaf.side===side&&rowMount(s,leaf)===drawerSupportKey(s,i,side));
  const fittedHinge=side=>['left','right'].some(nominal=>{
   const key=bandKey(s.front,nominal,above);
   return key&&installedSide(s.front,key)===side&&mountKey(s,key)===drawerSupportKey(s,i,side);
  });
  const hingeLeft=row?rowHinge('left'):s.front?.fitInternalHinges?fittedHinge('left'):i===0&&onSide('left');
  const hingeRight=row?rowHinge('right'):s.front?.fitInternalHinges?fittedHinge('right'):i===widths.length-1&&onSide('right');
  const pads=[bank.coupeLeft??0,bank.coupeRight??0];
  const returns=['left','right'].map(side=>bank.coupeReturn?.[side]);
  const heel=pads.map((v,k)=>v===50&&returns[k]==null);
  if((pads.some(Boolean)||bank.coupeReturn)&&(!s.coupeMS161||!internal||bank.swingReturn||
    bank.coupeReturn&&(!bank.layout||returns.every(r=>r==null))||
    pads.some((v,k)=>returns[k]==null?![0,18,50].includes(v):
      !Number.isInteger(v)||v<50||v>1200||returns[k]!=='auto'&&returns[k]!==v)))
    throw Error('Проставки предназначены для внутренних шуфляд купе Modus MS 161 и других профилей MS.');
  if(heel.some(Boolean)&&s.thickness!==18)throw Error('Для узла 50 мм с креплением в торец нужны стойки 18 мм.');
  if(heel[0]&&i===0&&!rightBank&&panelThickness(s,'left')!==18||
     heel[1]&&i===widths.length-1&&(!shared||rightBank)&&panelThickness(s,'right')!==18)
    throw Error('Для проставки в торец нужна боковина 18 мм. На удвоенной боковине выберите проставку плашмя.');
  const onLeft=internal&&!rightBank&&hingeLeft,onRight=internal&&(!shared||outerBankSide(split,slot,'right'))&&hingeRight;
  const mirror=bank.swingPads?.mirror&&!!onLeft!==!!onRight;
  const spacerL=pads[0]||(onLeft||mirror||bank.swingPads?.extraLeft?bank.spacerLeftMm??18:0);
  const spacerR=pads[1]||(onRight||mirror||bank.swingPads?.extraRight?bank.spacerRightMm??18:0);
  const swingReturn=Boolean(bank.swingReturn&&(spacerL||spacerR));
  if(swingReturn&&(!bank.hingeInsetMm||spacerL!==(bank.spacerLeftMm??(bank.swingPads?spacerL:0))||spacerR!==(bank.spacerRightMm??(bank.swingPads?spacerR:0))))
   throw Error('Проверьте стороны крепления Г-образной проставки и петель.');
  const mountWidth=clear-spacerL-spacerR;
  if(internal&&(bank.spacerLeftMm||bank.spacerRightMm||bank.coupeReturn)){
   const minimum=bankRailWidth(bank);
   if(mountWidth<minimum)throw Error('Секция '+n+' · после проставок '+spacerL+' и '+spacerR+' мм остаётся '+mountWidth+' мм. Направляющим нужно от '+minimum+' мм. Не хватает '+(minimum-mountWidth)+' мм. '+(s.coupeMS161?'Проверьте ход дверей или увеличьте проём.':'Увеличьте проём или смените петли.'));
  }
  if(mountWidth<163)throw Error('Секция '+n+': монтажный проём AKS должен быть от 163 мм.');
  const center=(left+spacerL+right-spacerR)/2;
  let lo=internal?left+spacerL:left-(i===0?panelThickness(s,'left'):s.thickness/2);
  let hi=internal?right-spacerR:right+(i===widths.length-1?panelThickness(s,'right'):s.thickness/2);
  if(shared){
   const overlap=split.edge==='overlay'?9:0;
   if(rightBank)lo=left+(spacerL||-overlap);else hi=right-(spacerR||-overlap);
   if(bank.columnOpening!=null&&!internal){lo=left;hi=right;}
  }
  const reveals=internal?null:drawerGaps(s);
  if(bank.perimeter){
   if(!bank.layout||s.kitchenModel||s.dresser||s.desk)throw Error('Зазоры по контуру доступны для блоков в нишах шкафа.');
   lo+=(bank.perimeter.left??frontEdgeGap)-frontEdgeGap;
   hi-=(bank.perimeter.right??frontEdgeGap)-frontEdgeGap;
  }
  const maxWidth=hi-lo-2*(reveals?.side??1.5),heights=frontHeights(bank,n,s.kitchenModel==='base-oven'?75:100,Boolean(s.workshop?.alignment?.lowerFaces)||facadeOvenDatum(s),reveals);
  const offset=bank.bottomOffset??0;
  if(!Number.isInteger(offset)||offset<0||offset>3000)throw Error('Положение блока задаётся в целых мм от 0 до 3000.');
  const base=(internal?s.thickness:0)+offset;
  // Face sizes already include the remainder. Both end reveals stay fixed.
  let bottom=mm(base+((bank.perimeter?.bottom??frontEdgeGap)-frontEdgeGap));
  const seam=s.front?.hinges&&(usesDivider(s.front)||s.sections===2)?middleDivider(s).x:s.width/2;
  const rowKeys=row?rowSpans.filter(leaf=>leaf.right>left+s.width/2&&leaf.left<right+s.width/2).map(leaf=>leaf.key):['left','right'].flatMap(side=>{
   const key=bandKey(s.front,side,above);
   if(!key)return [];
   const paired=s.front?.division?(s.front.division.scope!=='all'||(above?s.front.division.above:s.front.division.below)==='pair'):s.front?.swing==='pair';
   if((paired||onDivider(s.front,key))&&(side==='left'?left+s.width/2>=seam:right+s.width/2<=seam))return [];
   return [key];
  });
  const insetSetback=Math.max(0,...rowKeys.map(key=>depthBehindDoor(s,key)));
  const mixed=customGuides(bank),groupGuide=widestGuide(bank);
  if(mixed)for(const face of bank.faces)assertGuide(bank,face,s);
  const concealed=groupGuide.railFamily==='concealed',allMetal=bank.faces.every(face=>face.system),push=concealed&&groupGuide.opening==='push';
  if(concealed&&(mountWidth<(push?226:200)||(push&&mountWidth>1206)))throw Error('Проверьте монтажную ширину PRIME: '+(push?'226–1206 мм с синхронизатором.':'от 200 мм.'));
  const setback=Math.max(3,insetSetback)+(s.coupeMS161?SLIDING_RESERVE:0);
  let faceFront=s.depth/2+(internal?-setback:18+(push?4:0));
  // The return behind the guide occupies another 18 mm, once on both sides.
  let bodyFront=faceFront-18,clearDepth=bodyFront+s.depth/2-rearClearance(s)-(heel.some(Boolean)?18:0);
  let rail;
  try{
   rail=allMetal?null:concealed?concealedRail(clearDepth-(push?4:0),groupGuide.opening):railForOpening(clearDepth,legacy);
  }
  catch(error){throw Error('Секция '+n+' · ниша '+(levelOf(slot)+1)+'. '+error.message+' Выберите другую серию в разделе «Шуфляды» или измените глубину.');}
  let hingeSetback=0;
  const railBeforeHinges=rail?.length;
  if(swingReturn){
   // The front strip and the faces share a plane. Recess BOTH past the arm.
   hingeSetback=Math.max(0,bank.hingeInsetMm-setback);
   faceFront-=hingeSetback;bodyFront-=hingeSetback;clearDepth-=hingeSetback;
   const available=clearDepth-(push?4:0),minimum=concealed?303:255;
   if(!allMetal){
    if(available<minimum)throw Error('Секция '+n+' · за Г-образной проставкой доступно '+available+' мм. Для направляющей не хватает '+(minimum-available)+' мм глубины.');
    rail=concealed?concealedRail(available,groupGuide.opening):railForOpening(available);
   }
  }else if(internal&&rowKeys.length&&bank.hingeDepthFit==='recessed'){
   // The whole fixed assembly must start behind the selected hinges.
   const faceClearance=Math.max(...rowKeys.map(key=>{
    const fit=hingeProduct(s.front,key);
    const doorBack=fit.kind==='inset'?-insetPanelDepth(s.front,key)-insetDepth(s.front,key):settingFor(s.front,key).push?doorPushGap:0;
    return hingeBackClearance(fit)-doorBack;
   }));
   hingeSetback=Math.max(0,Math.ceil(faceClearance-setback-18-(push?4:0)));
   faceFront-=hingeSetback;bodyFront-=hingeSetback;clearDepth-=hingeSetback;
   if(!allMetal)rail=concealed?concealedRail(clearDepth-(push?4:0),groupGuide.opening):railForOpening(clearDepth,legacy);
  }else if(internal&&bank.hingeClearanceMm&&rowKeys.length){
   const deepestDoor=Math.max(...rowKeys.map(key=>hingeProduct(s.front,key).kind==='inset'?
    insetPanelDepth(s.front,key)+insetDepth(s.front,key):settingFor(s.front,key).push?-3:0));
   const shift=deepestDoor+bank.hingeClearanceMm-setback;
   // Retain the selected guide and its specified rear installation allowance.
   const available=clearDepth-shift-(push?4:0),required=(groupGuide.railLength??rail?.length)+(concealed?3:5);
   if(shift>0&&(allMetal||rail&&(available>=required||bank.swingPads&&!groupGuide.railLength))){
    hingeSetback=shift;faceFront-=shift;bodyFront-=shift;clearDepth-=shift;
    if(!allMetal&&available<required)rail=concealed?concealedRail(available,groupGuide.opening):railForOpening(available);
   }
  }
  const standard=!s.kitchenOverrides?.includes('drawers')&&['base-drawer-unit','tall-appliance'].includes(s.kitchenModel)?s.workRules?.drawer:null;
  if(!allMetal&&standard?.length&&['ball','prime','prime-push'].includes(standard.family)){
   if(standard.length>rail.length)throw Error('Направляющая '+standard.length+' мм не помещается. Доступно '+rail.length+' мм.');
   rail=concealed?concealedRail(standard.length+3,bank.opening):railForOpening(standard.length+5,legacy);
   if(rail.length!==standard.length)throw Error('Для этой направляющей нет выбранной длины.');
  }
  if(!mixed&&bank.railLength!=null){
   const length=bank.railLength,allowed=concealed?prime[bank.opening??'soft']:aks.rails;
   if(allMetal||!Number.isInteger(length)||!allowed?.[length])throw Error('Для этой серии нет направляющей '+length+' мм. Снимите фиксацию или выберите длину из каталога.');
   const shortage=length+(concealed?3:5)+(push?4:0)-clearDepth;
   if(shortage>0)throw Error('Секция '+n+' · ниша '+(levelOf(slot)+1)+'. Зафиксирована направляющая '+length+' мм. Не хватает '+mm(shortage)+' мм глубины. Увеличьте глубину или снимите фиксацию.');
   rail=concealed?concealedRail(length+3,bank.opening):railForOpening(length+5);
  }
  const mountFront=bodyFront-(push?4:0),railLift=push?20:17,railRadius=concealed?(push?23.5:23):22.5;
  // Separate opposing screw axes on an 18 mm partition while keeping facade heights fixed.
  let stagger=0;
  if(anyConcealed(bank)){
   const level=levelOf(slot),columns=widths.flatMap((_,section)=>{
    const split=splitAt(s,section,level),left=nicheSlot(section,level),right=nicheSlot(section,level,1);
    return splitDrawer(split,banks[left])||splitDrawer(split,banks[right])?[left,right]:[left];
   });
   const at=columns.indexOf(slot);
   let adjacent=0;
   for(let k=at-1;k>=0&&anyConcealed(banks[columns[k]]);k--)adjacent++;
   stagger=adjacent%2*8;
  }
  const floor=upperOvenFront(s)?base+s.thickness:s.bottomFit==='none'?s.thickness:panelThickness(s,'bottom');
  const faces=heights.map((height,j)=>{
   const individual=mixed&&!bank.faces[j].system;
   const setting=individual?drawerGuide(bank,j):groupGuide;
   const hidden=setting.railFamily==='concealed',press=hidden&&setting.opening==='push';
   const rowLift=press?20:17,radius=hidden?(press?23.5:23):22.5;
   const frontDelta=internal?0:4*(Number(press)-Number(push));
   const rowBody=bodyFront+frontDelta,rowMount=rowBody-(press?4:0);
   let runner;
   if(individual){
    try{
     if(hidden&&(mountWidth<(press?226:200)||press&&mountWidth>1206))
       throw Error('Для PRIME '+(press?'Push требуется ширина 226–1206 мм.':'нужна ширина от 200 мм.'));
     const room=clearDepth+rowMount-bodyFront,extra=hidden?3:5;
     const len=setting.railLength,models=hidden?prime[setting.opening??'soft']:aks.rails;
     if(len!=null){
      if(!Number.isInteger(len)||!models?.[len])throw Error('Длина '+len+' мм отсутствует в серии. Снимите фиксацию или выберите другую серию.');
      if(len+extra>room)throw Error('Зафиксирована направляющая '+len+' мм. Не хватает '+mm(len+extra-room)+' мм глубины. Увеличьте глубину или снимите фиксацию этой шуфляды.');
     }
     const available=len==null?room:len+extra;
     runner=hidden?concealedRail(available,setting.opening):railForOpening(available);
    }catch(error){throw Error('Секция '+n+' · ниша '+(levelOf(slot)+1)+' · шуфляда '+(j+1)+'. '+error.message);}
   }
   const aligned=s.workshop?.alignment?.lowerFaces?.[j];
   if(aligned)bottom=mm(aligned[0]-frontEdgeGap);
   const width=bank.faces[j].width??maxWidth;
   if(!Number.isInteger(width*2)||width<40||width>maxWidth)throw Error('Секция '+n+', фасад '+(j+1)+': допустимая ширина 40–'+maxWidth+' мм.');
   const minY=Math.round(Math.max(floor,bottom))+(hidden?rowLift+stagger:13);
   const box=bank.faces[j].box;
   const groove=bank.faces[j].floorGroove;
   const {rearStock,panels}=bank.faces[j];
   const faceStock=bank.faces[j];
   if(faceStock.floorStock!=null){
    if(faceStock.floorStock!==4||!groove||groove.width<4||panels?.bottom?.thickness!==4||
       !panels.bottom.material||panels.bottom.edges||s.kitchenModel||s.desk||s.dresser)
     throw Error('Для дна ХДФ 4 мм нужен материал этой толщины без кромки и паз шириной от 4 мм.');
   }else if(panels?.bottom?.thickness===4)throw Error('Для дна 4 мм подтвердите выбор материала и паза.');
   if(faceStock.wood16){
    if(hidden||!bank.layout||faceStock.system||faceStock.dryer||s.kitchenModel||s.desk||s.dresser||
        !['side-left','side-right','front','sides'].some(k=>panels?.[k]?.thickness===16))
     throw Error('Для стенок 16 мм нужен деревянный короб шкафа на шариковых направляющих.');
    for(const k of ['side-left','side-right','front','sides']){
     const t=drawerWallThickness(faceStock,k);
     if(![16,18].includes(t)||t===16&&!drawerPanelFinish(s,'drawer-'+slot+'-'+j+'-'+k,t)?.material&&
        !(k==='sides'&&panels.sides.material))throw Error('Для стенки короба выберите материал нужной толщины.');
    }
    if(groove&&groove.depth>=minDrawerWall(faceStock))throw Error('Глубина паза должна быть меньше толщины каждой стенки короба.');
   }else if(['side-left','side-right'].some(k=>panels?.[k]&&panels[k].thickness!==18))
    throw Error('Для боковин деревянного короба нужна плита 18 мм.');
   if(rearStock!=null){
    if(rearStock!==16||hidden||!bank.layout||bank.faces[j].system||bank.faces[j].dryer||panels?.rear?.thickness!==16||!panels.rear.material)
     throw Error('Для задней стенки 16 мм выберите материал этой толщины и шариковые направляющие.');
    if(groove&&groove.depth>=rearStock)throw Error('Глубина паза должна быть меньше толщины задней стенки.');
   }
   if(groove){
    if(hidden||!bank.layout||bank.faces[j].system||bank.faces[j].dryer)
     throw Error('Дно ЛХДФ в пазу доступно для деревянной шуфляды на шариковых направляющих. Сначала верните накладное дно.');
    const {width,depth,offset}=groove;
    if(groove.clearance!=null&&(!Number.isInteger(groove.clearance)||groove.clearance<0||groove.clearance>=depth))
      throw Error('Монтажный зазор задают в целых мм от нуля до значения меньше глубины паза.');
    if(![width,depth,offset].every(Number.isInteger)||depth<2||depth>17||width<3||offset<1||width+offset>17)
     throw Error('Дно ЛХДФ 3 мм. Глубина от 2 до 17 мм, ширина от 3 мм, отступ от 1 мм. Ширина с отступом до 17 мм под направляющей.');
   }
   if(box&&(bank.faces[j].system||!bank.layout||box.height!=null&&(box.top!=null||box.bottom!=null)))
    throw Error('Выберите высоту деревянного короба или отступы от фасада.');
   const boxY=box?.bottom!=null?mm(bottom+frontEdgeGap+box.bottom):minY;
   if(boxY<minY)throw Error('Шуфляда '+(j+1)+' · отступ снизу не менее '+mm(minY-bottom-frontEdgeGap)+' мм для выбранных направляющих.');
   const f={width,height,x:(lo+hi)/2,y:mm(bottom+(reveals?.bottom??frontEdgeGap)),z:faceFront-9+frontDelta,boxY,hardwareBottom:hidden?boxY-rowLift:boxY-3,railY:hidden?boxY-rowLift+radius:boxY+40};
   if(individual)Object.assign(f,{rail:runner,mountFront:rowMount,bodyFront:rowBody,railRadius:radius,faceFixing:setting.faceFixing??'cam'});
   if(bank.faces[j].dryer)f.dryer=bank.faces[j].dryer;
   else if(bank.faces[j].system){
    const z=mountFront-(internal?0:bank.faces[j].system==='slimbox-push'?4:0);
    const depth=clearDepth+z-bodyFront;
    const metal=fitMetalDrawer(bank.faces[j].system,{clearDepth:depth,mountWidth,facadeHeight:height,inside:internal,
      guideLength:bank.faces[j].guideLength,boxHeight:bank.faces[j].boxHeight});
    // Workshop correction: external LEGRABOX C in the second drawer only.
    const lift=!legacyLegraboxC&&!internal&&j===1&&metal.system==='legrabox-c'?5:0;
    const y=Math.max(floor,Math.ceil(bottom))+lift;
    f.boxY+=lift;
    // TIP-ON uses a front stand-off. The runner itself keeps the cabinet datum.
    f.metal={...metal,y,z:z+(metal.product.touch?metal.kit.fragment.faceGap:0)};
    f.z+=metal.kit.fragment?.faceGap??0;
    f.hardwareBottom=y;
    f.railY=y+(metal.kit.fragment?.railY??railRadius);
   }
   const step=reveals?(j===heights.length-1?reveals.top+reveals.bottom:reveals.between):
    sharedDrawerGola(s)&&j===1?3:s.workshop&&s.front?.topProfile?30:bank.layout?revealAfter(bank,j):3;
   bottom=mm(bottom+height+step);return f;
  });
  // The exterior front overlaps the roof or shelf, while the box travels beneath it.
  if(s.dresser&&!internal)faces.at(-1).boxTop=nicheOpenings(s,i)[levelOf(slot)].top-3;
  if(bank.layout)bottom=base+bank.height;
  if(bottom>s.height-(internal?s.thickness:0))throw Error('Секция '+n+': блоку шуфляд не хватает '+(bottom-s.height+(internal?s.thickness:0))+' мм.');
  if(!rail){
   const first=faces[0].metal;
   rail={family:first.system,length:first.kit.length,article:first.kit.hardware[0]?.article};
  }
  if(mixed)rail=faces.find(f=>f.rail).rail;
  const railSpan=mixed?Math.max(...faces.map(f=>f.metal?f.metal.kit.length+mountFront-f.metal.z:f.rail.length+mountFront-f.mountFront)):null;
  const supportDepth={};
  if(bank.swingPads){
   const longest=railSpan??Math.max(rail.length,...faces.map(f=>f.metal?.kit.length??0));
   for(const side of ['left','right']){
    if(!(side==='left'?spacerL:spacerR))continue;
    const source=mirror?(onLeft?'left':'right'):side;
    const bridge=returnSide(bank,side)?bodyFront-mountFront:0,minimum=longest+bridge,maximum=Math.floor(clearDepth+mountFront-bodyFront+bridge);
    const depth=bank.swingPads[source+'Depth']??minimum;
    if(!Number.isInteger(depth)||depth<minimum||depth>maximum)
     throw Error('Секция '+n+' · глубина опоры '+(side==='left'?'слева':'справа')+' от '+minimum+' до '+maximum+' мм. Зафиксируйте более короткую направляющую или измените глубину опоры.');
    supportDepth[side]=depth;
   }
  }
  return {section:i,slot,legacy,base,internal,...(swingReturn?{swingReturn:bank.swingPads?bank.swingReturn:true,inset:setback+hingeSetback}:{}),
   ...(bank.swingPads?{swingPads:bank.swingPads,supportDepth,mirrorSide:mirror?(onLeft?'right':'left'):null}:{}),
   ...(bank.coupeReturn?{coupeReturn:bank.coupeReturn,inset:setback}:{}),
   spacerL,spacerR,left,right,mountWidth,center,bodyFront,mountFront,rail,...(mixed?{railSpan}:{}),railRadius,hingeSetback,railBeforeHinges,hingeDepthFit:bank.hingeDepthFit,faceFixing:bank.faceFixing??'cam',clearDepth,faces,top:bottom,span:bottom-base};
 });
}

// Names and local axes match the board axes used by the planner.
export function buildDrawerBoards(spec,banks,add){
 for(const b of banks){
  if(!b)continue;
  const prefix='drawer-'+b.slot+'-',section=' · секция '+(b.section+1);
  const railDepth=b.legacy?Math.floor(b.clearDepth):b.railSpan??Math.max(b.rail.length,...b.faces.map(f=>f.metal?.kit.length??0));
  for(const [side,width,edge,sign] of [['left',b.spacerL,b.left,1],['right',b.spacerR,b.right,-1]]){
   if(!width)continue;
   const spacerDepth=b.supportDepth?.[side]??railDepth,spacerZ=(b.mountFront??b.bodyFront)-spacerDepth/2;
   const key=prefix+'spacer-'+side,suffix=(side==='left'?' слева':' справа')+section;
   if(returnSide(b,side)){
    // Push runners start 4 mm behind the face. Bridge that travel with
    // the support itself, keeping its end tight against the front strip.
    const depth=b.supportDepth?.[side]??(spacerDepth+b.bodyFront-b.mountFront);
    add(key,'Опора направляющих 18 мм'+suffix,'side',b.span,depth,18,edge+sign*(width-9),b.base,b.bodyFront-depth/2,'1000');
    // Vertical grain like the internal faces. The narrow dimension is
    // the blank width, not the length (100 mm minimum in the importer).
    add(key+'-nose','Лицевая планка '+width+' мм'+suffix,'front',b.span,width,18,edge+sign*width/2,b.base,b.bodyFront+9,'1111');
    continue;
   }
   add(key,(width===50?'Опора направляющих 18 мм':'Проставка 18 мм')+suffix,'side',b.span,spacerDepth,18,edge+sign*(width-9),b.base,spacerZ,'1000');
   // Each layer has its own blank, edge banding, drilling and fasteners.
   if(width!==50)for(let layer=2;layer<=width/18;layer++){
    add(key+'-layer-'+layer,'Проставка 18 мм'+suffix+' · слой '+layer,'side',b.span,spacerDepth,18,
     edge+sign*(width-9-(layer-1)*18),b.base,spacerZ,'1000');
   }
   if(width===50){
    const x=edge+sign*width/2;
    for(const [end,dir] of [['nose',1],['heel',-1]]){
     add(key+'-'+end,(dir===1?'Лицевая планка':'Задняя перемычка')+' 50 мм'+suffix,
       'back',width,b.span,18,x,b.base,spacerZ+dir*(spacerDepth/2+9),dir===1?'1111':'0000');
    }
   }
  }
  const boxes=b.hidden?[...b.faces,b.hidden]:b.faces;
  boxes.forEach((f,j)=>{
   const id=prefix+j+'-',rail=f.rail??b.rail,L=rail.length,W=b.mountWidth-27;
   const bodyFront=f.bodyFront??b.bodyFront,faceFixing=f.faceFixing??b.faceFixing;
   const name=f===b.hidden?' · скрытая шуфляда за '+(f.behind?'верхним':'нижним')+' фасадом':' · шуфляда '+(j+1)+section;
   if(f.dryer){
    add(id+'face','Фасад выдвижной сушки'+name,'front',f.height,f.width,18,f.x,f.y,f.z,'1111');
    return;
   }
   if(f.metal){
    const {system,kit,y,z,clearDepth,facadeHeight}=f.metal;
    const ceiling=f.boxTop??f.y+f.height;
    if(y+kit.height>ceiling+.001){
     const gap=Math.ceil((y+kit.height-ceiling)*10)/10;
     const gola=Boolean(spec.front?.topProfile);
     const error=Error('Шуфляда '+(j+1)+' · '+f.metal.product.name+' — по высоте не хватает '+gap+
       ' мм'+(gola?' между профилями Gola':' в проёме')+'. Выберите более низкий борт или увеличьте высоту фасада.');
     if(gola)error.drawerGap={index:j,mm:Math.ceil(gap)};
      if(gola&&system==='slimbox-push')error.pushWithoutGola=true;
     throw error;
    }
    if(!b.internal&&f!==b.hidden)add(id+'face','Фасад'+name,'front',f.height,f.width,18,f.x,f.y,f.z,'1111');
    for(const [role,p] of Object.entries(kit.boards)){
     const floor=role==='bottom',side=role.startsWith('side-'),w=b.mountWidth-p.deduction;
     const offset=side?(role==='side-left'?-1:1)*b.mountWidth/2:0;
     // Calibrated fragment origins can contain measurement noise below the project grid.
     const x=Math.round((b.center+offset+p.x)*2)/2,depth=Math.round((z+p.z+p.d/2)*2)/2;
     const title={bottom:f.metal.product.shelf?'Выдвижная полка':'Дно',rear:'Задняя стенка',front:f.metal.product.shelf?'Передняя планка':'Передняя стенка','side-left':'Левая боковина','side-right':'Правая боковина'}[role];
     const stock=floor&&system.startsWith('av-77')?8:f.metal.product.stock??16;
     const board=add(id+role,title+' ЛДСП '+stock+' мм'+name,floor?'horizontal':side?'side':'back',
      side?p.h:kit.fragment?.original?w:Math.round(w),kit.fragment?.original?(floor||side?p.d:p.h):Math.round(floor?p.d:p.h),stock,x,mm(y+p.y),depth,p.edges??'0000');
     if(p.edges)board.blank_edge_thickness_mm=1;
     if(stock===8)board.body_variant_id=defaultThinFloor(system);
     else if(stock===16&&!board.body_variant_id)board.body_variant_id=defaultDrawerBoard(system);
     if(stock===18&&side)board.blank_machining=[{kind:'rabbet',width:9,depth:2,edge:'y0',face:role==='side-left'?0:1}];
     if(floor)board.drawer_kit={system,depth:clearDepth,height:facadeHeight};
    }
    return;
   }
   const d=!spec.kitchenOverrides?.includes('drawers')&&['base-drawer-unit','tall-appliance'].includes(spec.kitchenModel)?spec.workRules?.drawer:null;
   const wood=['ball','prime','prime-push'].includes(d?.family);
   const box=spec.drawerBanks[b.slot]?.faces[j]?.box;
   const y=f.boxY,available=Math.floor(Math.min(f.y+f.height-(box?.top??(wood?d.clearance:10)),f.boxTop??Infinity)-y),z=bodyFront-L/2;
   const h=box?.height??((wood&&d.side)||available);
   if(h>available)throw Error('Шуфляда '+(j+1)+' · высота боковины '+h+' мм, с учётом зазора доступно '+available+' мм.');
   if(rail.family==='concealed'){
    const depth=L-10,outer=b.mountWidth-13,inner=outer-36,cz=bodyFront-depth/2;
    if(h<70)throw Error('Шуфляда '+(j+1)+section+': для короба PRIME увеличьте высоту фасада.');
    if(faceFixing!=='plank'&&Math.abs(f.x-b.center)+(outer-18)/2+6>f.width/2)throw Error('Фасад слишком узкий для штоков в боковинах PRIME. Увеличьте ширину или выберите переднюю планку.');
    add(id+'face','Фасад'+name,'front',f.height,f.width,18,f.x,f.y,f.z,'1111');
    for(const [side,sign] of [['left',-1],['right',1]])
     add(id+'side-'+side,(sign<0?'Левая':'Правая')+' боковина'+name,'side',h,depth,18,b.center+sign*(outer-18)/2,y,cz,'0101');
    for(const [end,sign] of [['front',1],['rear',-1]]){
     if(sign>0&&faceFixing!=='plank')continue;
     add(id+end,(sign>0?'Передняя':'Задняя')+' стенка'+name,'back',inner,h-30,18,b.center,y+30,cz+sign*(depth-18)/2,'0100');
    }
    add(id+'bottom','Дно ЛДСП 18 мм'+name,'horizontal',inner,depth,18,b.center,y+12,cz,'0000');
    return;
   }
   if(h<(spec.kitchenModel==='base-oven'?45:b.legacy?40:63))throw Error('Шуфляда '+(j+1)+section+': увеличьте высоту фасада.');
   add(id+'face','Фасад'+name,'front',f.height,f.width,18,f.x,f.y,f.z,'1111');
   const row=spec.drawerBanks[b.slot]?.faces[j],groove=row?.floorGroove,rear=row?.rearStock??18;
   const left=drawerWallThickness(row,'side-left'),right=drawerWallThickness(row,'side-right'),front=drawerWallThickness(row,'front');
   const center=b.center+(left-right)/2,inner=W-left-right;
   for(const [side,sign,t] of [['left',-1,left],['right',1,right]])
    add(id+'side-'+side,(sign<0?'Левая':'Правая')+' боковина'+name,'side',h,L,t,b.center+sign*(W-t)/2,y,z,b.legacy?'1000':'0101');
   for(const [end,sign,thickness] of [['front',1,front],['rear',-1,rear]])
    add(id+end,(sign>0?'Передняя':'Задняя')+' стенка'+name,'back',inner,h,thickness,center,y,z+sign*(L-thickness)/2,b.legacy?'1000':'0100');
   if(groove){
    const seats=2*(groove.depth-(groove.clearance??1));
    add(id+'bottom',(row.floorStock?'Дно ХДФ 4 мм в пазу':'Дно ЛХДФ в пазу')+name,'horizontal',inner+seats,L-front-rear+seats,row.floorStock??3,center,y+groove.offset,z+(rear-front)/2,'0000');
   }else add(id+'bottom','Дно ЛХДФ'+name,'horizontal',W-4,L-4,3,b.center,y-3,z,'0000');
  });
 }
}

export function doorZones(s,leaves,banks){
 if(!banks.some(b=>b&&!b.internal))return leaves;
 const reference=banks.find(Boolean);
 const seam=!s.front?.widthMode&&s.sections===2&&leaves.length===2?(s.nicheSplits?.some(z=>z.kind==='drawers')?
   (s.dividerPositions?.[0]??Math.ceil((s.width-3*s.thickness)/2))+1.5*s.thickness:
   (reference.section===0?reference.right+s.thickness/2:reference.left-s.thickness/2)+s.width/2):null;
 return leaves.map((l,i)=>{
  const left=seam!==null&&i===1?seam+1.5:l.left;
  const width=seam===null?l.width:i?s.width-seam-3:seam-3;
  const a=left-s.width/2,covered=banks.filter(b=>b&&Math.min(a+width,b.right)>Math.max(a,b.left));
  const top=Math.max(0,...covered.filter(b=>!b.internal).map(b=>b.top));
  if(top&&covered.some(b=>b.internal&&b.base<top))throw Error('Разделите створки для внутренних и наружных шуфляд по секциям.');
  return {...l,left,width,bottom:l.bottom+top,height:l.height-top};
 });
}

// The same fitted banks drive board geometry, the 3D preview and the change notice.
export function drawerRailSnapshot(banks){
 return new Map((banks??[]).filter(Boolean).flatMap(b=>{
  const describe=(r,count)=>({section:b.section,length:r.length,article:r.article,
   family:r.family??'ball',opening:r.opening??'soft',count});
  if(b.railSpan==null)return [[b.slot,describe(b.rail,b.faces.length)]];
  return b.faces.flatMap((f,i)=>f.rail?[[b.slot+'/'+i,{...describe(f.rail,1),slot:b.slot,index:i}]]:[]);
 }));
}
export function drawerRailChanges(before,after){
 const changes=[];
 for(const [key,next] of after){
  const old=before?.get(key),slot=next.slot??key;
  if(old&&old.length!==next.length&&old.family===next.family&&old.opening===next.opening){
   const place='Секция '+(next.section+1)+' · ниша '+(levelOf(slot)+1)+(slot>=88?' · колонка '+(bankColumn(slot)+1):isRightBank(slot)?' справа':'')+
    (next.index==null?'':' · шуфляда '+(next.index+1));
   changes.push({slot,previous:old.length,...next,place});
  }
 }
 return changes;
}
