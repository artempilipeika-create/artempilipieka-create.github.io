import {ovenHeight,microHeight,mountProblem} from './appliance-installation.mjs';
import {drawerGaps} from './facade-gaps.mjs';
import {magicLayout} from './kitchen-magic-corner.mjs';
import {fitMetalDrawer} from './workshop-drawer-kits.mjs';
import handleCatalogue from './pull-catalogue.mjs';
import {handleCorner,cornerReveal,flushCorner,WORKSHOP_CORNER} from './furniture-core.mjs';
import {cargoLayout} from './tall-cargo.mjs';
import {SHELF_SETBACK} from './shelf-choices.mjs';
import {rearClearance,applianceRearOffset,applianceUpperBack} from './panel-machining.mjs';
// Positions are millimetres from the finished bottom of the cabinet body.
export const workshopModels = [
 ['base-corner','Угловая тумба','Глухой угол, бленда, левое или правое открывание','base-corner',1050,510,720,1],
 ['wall-corner','Верхний угловой','ВМУД1 L / P · передняя планка по соседнему фасаду','wall-single',750,317,720,1],
 ['base-oven','Тумба под духовку','Ниша 595 мм · шуфляда сверху, снизу или закрытая ниша','base-oven',600,550,720,0],
 ['base-dishwasher','Встроенная посудомойка','Проём 450 / 600 мм · наружная боковина до пола','dishwasher',600,550,720,0],
 ['base-drawer-unit','Тумба с шуфлядами','2 или 3 шуфляды · скрытая шуфляда · сушки NORWIG и FLAT LINE','base-drawers',600,510,720,0],
 ['tall-appliance','Пенал под технику','Духовка, СВЧ, дверца или шуфляды снизу','tall-appliance',600,550,2000,0],
 ['tall-storage','Пенал с полками','Закрытые секции для хранения','tall-storage',600,510,2000,3],
 ['tall-cargo','Пенал с выдвижной колонной','FOCUS или ICON · ширина 300 / 400 мм','tall-storage',300,550,2000,0],
 ['tall-open','Открытый пенал','Полки по высоте корпуса','open-tall-none',600,510,2000,3],
 ['tall-vitrine','Пенал-витрина Z1','Стеклянные полки и петли рамочного фасада','tall-vitrine',600,510,2000,3],
 ['tall-fridge','Пенал под холодильник','Два мебельных фасада и вентиляционный канал','modern-fridge',600,560,2000,0]
].map(([id,name,description,photo,defaultWidth,depth,height,shelves])=>({id,name,description,photo,defaultWidth,depth,height,shelves,elevation:id.startsWith('wall-')?1458:0}));
export const isWorkshop=id=>workshopModels.some(m=>m.id===id);
export const isCorner=id=>id==='base-corner'||id==='wall-corner';
export const sinkDoorHingeOffset=spec=>spec.kitchenModel&&spec.recipe==='sink'?(spec.sinkDrawer?90:120):null;
export function isCornerBodyBoard(spec,key){
 if(spec?.kitchenModel==='wall-corner')return key==='corner-blind';
 return spec?.kitchenModel==='base-corner'&&spec.kitchenStandard>=4&&
  ['corner-blind','corner-strip-end','corner-strip-edge-end'].includes(key);
}
export function retiredCornerBatten(item){
 const group=item.assistant_carcass;
 return item.module_type==='blank'&&item.blank_axis==='back'&&isCorner(group?.spec?.kitchenModel)&&
  (item.item_id===group.group_id+':corner-batten-lower'||item.item_id===group.group_id+':corner-batten-upper');
}
export const isTall=id=>id?.startsWith('tall-');
export const isFloor=id=>id?.startsWith('base-')||isTall(id);
export const appliancePenal=id=>id==='tall-appliance';
export const hasFurnitureDoor=(id,o)=>id==='tall-cargo'?o?.cargoMode==='shelf':!['base-oven','base-dishwasher','base-drawer-unit','tall-open','tall-fridge','tall-cargo'].includes(id);
export function workshopOptions(id,stored={}){
 const o={};
 if(isCorner(id))Object.assign(o,{blind:stored.blind??(id==='base-corner'?600:320),...(id==='base-corner'?{sink:stored.sink??false}:{})});
 if(id==='wall-corner'&&stored.cornerFinish){
  for(const key of ['cornerFinish','blindMode','returnDepth','returnProjection','wallReference','returnReference'])
   if(stored[key]!=null)o[key]=stored[key];
 }
 if(id==='base-corner'){
  o.cornerFinish=stored.cornerFinish??'edge';
  if(stored.magicCorner)o.magicCorner=stored.magicCorner;
  if(stored.cornerLayout)o.cornerLayout=stored.cornerLayout;
  if(stored.blindMode)o.blindMode=stored.blindMode;
  o.edgeDepth=stored.edgeDepth??WORKSHOP_CORNER.edgeDepth;
  if(stored.returnDepth!=null)o.returnDepth=stored.returnDepth;
  if(stored.returnProjection!=null)o.returnProjection=stored.returnProjection;
 }
 if(stored.mount&&['base-oven','tall-appliance','tall-fridge'].includes(id)){
  o.mount={...stored.mount};
  if(id==='tall-appliance'&&(stored.microwave??true))o.mount.micro??=380;
  else {delete o.mount.micro;delete o.mount.microHand;}
 }
 if(id==='base-oven')o.ovenLayout=stored.ovenLayout??'oven-top';
 if(id==='base-drawer-unit')o.drawers=stored.drawers??2;
 if(appliancePenal(id)){
  Object.assign(o,{drawers:stored.drawers??1,microwave:stored.microwave??true,ovenLevel:stored.ovenLevel??640,
   upperVitrine:stored.upperVitrine??false,upperBack:stored.upperBack??'auto',lowerBack:stored.lowerBack??false});
  if(stored.alignment)o.alignment=structuredClone(stored.alignment);
 }
 if(id==='tall-fridge')o.split=stored.split??820;
 if(id==='tall-cargo'){
  o.cargo=stored.cargo??'114070';
  if(stored.cargoMode)o.cargoMode=stored.cargoMode;
  if(stored.cargoFloor)o.cargoFloor=true;
  if(stored.cargoAuto)o.cargoAuto=true;
  if(stored.cargoAlign)o.cargoAlign=stored.cargoAlign;
  if(stored.cargoAlign==='auto'&&stored.cargoReference)o.cargoReference=stored.cargoReference;
 }
 if(stored.pull)o.pull=stored.pull;
 return o;
}
export const hasWorkshopDrawers=id=>['base-oven','base-drawer-unit','tall-appliance'].includes(id);
const drawerClearance=3;
const maxBoxHeight=200,ballBoxHeight=250;
export const appliancePenalStandard=8;
const appliancePenalFacadeGap=1.5;
export const appliancePenalLowerGap=(gola,thickness=18)=>gola?thickness+30:appliancePenalFacadeGap;
export const facadeOvenDatum=s=>appliancePenal(s.kitchenModel)&&s.kitchenStandard>=7;
const revisedPenalDatum=s=>appliancePenal(s.kitchenModel)&&s.kitchenStandard>=appliancePenalStandard;
const decorativeOvenGola=s=>s.kitchenStandard>=3&&s.kitchenModel==='base-oven'&&Boolean(s.front?.topProfile);
export const upperOvenFront=s=>s.kitchenModel==='base-oven'&&['drawer-top','closed-top'].includes(s.workshop?.ovenLayout);
export function ovenPlan(s){
 const t=s.thickness,gola=decorativeOvenGola(s),upper=upperOvenFront(s);
 const start=upper?t+ovenHeight(s):0,limit=s.height-(gola?57:0)-(upper?0:ovenHeight(s));
 const bottom=start+1.5,top=limit+(upper&&gola?27:0)-1.5;
 const height=top-bottom,product=handleCatalogue[s.workshop?.pull];
 const grip=product?.edgeRise??(product?.family==='monblan'?16.9:0);
 // Guide centre, half-height and running clearance. The upper bank
 // travels above the separator, the lower one below the oven platform.
 const boxY=start+t+13,railTop=boxY+40+22.5;
 const headroom=Math.min(limit-(upper?0:t),grip?top-grip:Infinity)-drawerClearance;
 // The face and the guide clearance both gain 1 mm per mm of body height.
 const drawerMinHeight=Math.ceil(s.height+Math.max(75+grip-height,railTop-headroom));
 const fixed=s.workshop?.ovenLayout==='closed-top'||s.height<drawerMinHeight;
 return {upper,gola,start,limit,bottom,height,fixed,boxY,drawerMinHeight};
}
export const ovenBottomRecess=s=>s.kitchenModel==='base-oven'&&!upperOvenFront(s)&&(decorativeOvenGola(s)||s.workshop?.ovenLayout&&ovenPlan(s).fixed)?20:0;
export function ovenLevel(s){
 if(upperOvenFront(s))return s.thickness;
 return s.kitchenModel==='base-oven'?s.height-ovenHeight(s)-(decorativeOvenGola(s)?57:0):s.workshop.ovenLevel;
}
// The shallow drawer must clear the underside of the oven support with its runner installed.
function ovenDrawerFits(s){
 const platform=ovenLevel(s),sideBottom=s.thickness+13;
 const runnerTop=sideBottom+40+22.5;
 return platform-3>=75&&runnerTop<=platform-s.thickness-drawerClearance;
}
export function ovenEnd(s){return ovenLevel(s)+ovenHeight(s)+(s.workshop.microwave?(s.thickness??18)+microHeight(s):0);}
export function usesAutomaticKitchenShelves(id){
 return ['wall-swing','wall-corner','wall-vitrine','tall-appliance','tall-storage','tall-open','tall-vitrine'].includes(id);
}
export function automaticKitchenShelves(id,height,workshop){
 const appliance=appliancePenal(id);
 const floor=appliance?ovenEnd({kitchenModel:id,workshop})+18:18,clear=height-18-floor;
 if(appliance&&clear<300)return 0;
 if(clear>900)return 3;
 if((appliance?clear:height)>=720||id==='wall-vitrine'||id==='tall-vitrine')return 2;
 return 1;
}
export function validateWorkshop(s){
 if(s.workshop?.magicCorner)magicLayout(s);
 const id=s.kitchenModel,o=s.workshop;if(!o)return;
 if(isCorner(id)&&(!Number.isInteger(o.blind*2)||o.blind<150||s.width-o.blind<300||s.width-o.blind>upperOpeningMax(o)||!['left','right'].includes(s.front?.swing)))throw Error('Для глухого угла оставьте дверной проём 300–'+upperOpeningMax(o)+' мм и выберите сторону петель.');
 if(id==='base-corner'&&s.kitchenStandard>=4&&(!['applied','edge'].includes(o.cornerFinish)||o.cornerFinish==='edge'&&(!Number.isInteger(o.edgeDepth)||o.edgeDepth<1||o.edgeDepth>s.depth)))throw Error('Проверьте исполнение и глубину бленды на торец.');
 const issue=mountProblem(s);if(issue)throw Error(issue);
 if(!o.mount&&['base-oven','tall-appliance','tall-fridge'].includes(id)&&s.width!==600)throw Error('Под эту компоновку техники нужна ширина 600 мм.');
 if(['base-oven','tall-appliance','base-dishwasher','tall-fridge'].includes(id)&&s.depth<550)throw Error('Этой компоновке техники нужна глубина от 550 мм.');
 if(id==='base-dishwasher'&&![450,600].includes(s.width))throw Error('Выберите посудомойку 450 или 600 мм.');
 if(id==='base-oven'&&o.ovenLayout){
  if(!['oven-top','drawer-top','closed-top'].includes(o.ovenLayout))throw Error('Выберите компоновку духовки.');
  const p=ovenPlan(s),minimum=ovenHeight(s)+s.thickness+44+(p.gola?57:0);
  if(s.height<minimum)throw Error('Для ниши '+ovenHeight(s)+' мм, полки и скрытого крепления фальшфасада нужна высота от '+minimum+' мм. Не хватает '+(minimum-s.height)+' мм.');
 }else if(id==='base-oven'&&ovenLevel(s)<(decorativeOvenGola(s)?2*s.thickness:120))throw Error('Над нижней шуфлядой нужно сохранить нишу духовки 595 мм.');
 if(appliancePenal(id)&&(o.ovenLevel<300||o.ovenLevel>1050||ovenEnd(s)+18+150>s.height||![0,1,2].includes(o.drawers)))throw Error('При этой высоте фасадов проверьте место для ниши духовки '+ovenHeight(s)+' мм'+(o.microwave?' и СВЧ '+microHeight(s)+' мм.':'.'));
 if(id==='base-drawer-unit'&&![2,3].includes(o.drawers))throw Error('Выберите две или три шуфляды.');
 if(id==='tall-cargo')cargoLayout(s);
 if(id==='tall-fridge'&&(o.split<400||o.split>s.height-400))throw Error('Проверьте высоту стыка двух фасадов холодильника.');
}
// One C serves the lower and middle fronts. The top front opens under L.
// Retain the old two-C layout when reading an existing version 3 scene.
export const sharedDrawerGola=s=>s.kitchenModel==='base-drawer-unit'&&s.kitchenStandard===9&&
 Boolean(s.front?.topProfile)&&s.workshop?.drawers===3;
export function workshopDrawerHeights(s,{lowerHeight,bottomOffset=0}={}){
 const o=s.workshop;if(!o)return [];
 const id=s.kitchenModel,n=id==='base-oven'?1:['base-drawer-unit','tall-appliance'].includes(id)?o.drawers:0;
 if(!n)return [];
 if(o.alignment?.lowerFaces)return o.alignment.lowerFaces.map(([low,high])=>Math.round((high-low)*1000)/1000);
 if(id==='base-oven'&&o.ovenLayout){
  const plan=ovenPlan(s);
  return plan.fixed?[]:[plan.height];
 }
 if(decorativeOvenGola(s))return ovenDrawerFits(s)?[ovenLevel(s)-3]:[];
 const gola=Boolean(s.front?.topProfile),top=id==='base-drawer-unit'?s.height-bottomOffset:ovenLevel(s);
 if(sharedDrawerGola(s)){
  // Keep the bottom front of a two-drawer unit. AKS clearances are 30 mm
  // for both profiles. Divide the rest on the half-millimetre grid.
  const bottom=lowerHeight??Math.floor((top-61.5)/2);
  const rest=top-1.5-30-3-30-bottom,middle=Math.floor(rest)/2;
  return [bottom,middle,rest-middle];
 }
 const g=drawerGaps(s),gap=gola?30:g?.between??3;
 // Keep the outside reveals independent of the gaps between faces.
 const available=id==='base-drawer-unit'&&!gola?top-(g?g.bottom+g.top:3)-gap*(n-1):facadeOvenDatum(s)?top-1.5-gap*(n-1):Math.floor(top-(gola?30:3)-1.5-gap*(n-1));
 if(id==='base-drawer-unit'&&n===3){
  const bottom=lowerHeight??Math.floor((available+gap-(gola?0:1.5))/2);
  const middle=Math.floor((available-bottom)/2);
  return [bottom,middle,available-bottom-middle];
 }
 const shelfGap=revisedPenalDatum(s)?appliancePenalLowerGap(gola,s.thickness):0;
 // Keep existing lower seams for tower alignment. Only the highest front absorbs the remainder.
 const regular=Math.floor((available-(gola?shelfGap:0)-(id==='base-drawer-unit'&&!gola?1.5:0))/n);
 const last=available-regular*(n-1)-shelfGap;
 return Array.from({length:n},(_,i)=>i===n-1?last:regular);
}
export function cornerDesign(fields){
 return {kitchenModel:fields.id,kitchenStandard:6,workshop:{...fields.workshop,pull:fields.handle==='none'?null:fields.handle},front:{topProfile:fields.handle==='118124'}};
}
export const vmud=s=>(s?.kitchenModel??s?.id)==='wall-corner'&&s.workshop?.cornerFinish==='vmud';
export const upperReveal=o=>o.cornerFinish==='vmud'?50:65;
export const upperOpeningMax=o=>o.cornerFinish==='vmud'?629:600;
export function upperBlind(fields){
 const o=fields.workshop;
 if(!o?.cornerFinish||o.blindMode!=='auto')return o?.blind;
 // Inside edge of the added return strip meets the closed return fascia.
 return Math.round(((o.returnDepth??fields.depth)+(o.returnProjection??18)+upperReveal(o))*2)/2;
}
export function cornerBlindForWidth(fields){
 const workshop=fields.workshop;
 if(workshop?.blindMode!=='auto'||workshop.returnDepth!=null||fields.cornerBlindPinned)return workshop?.blind;
 const min=Math.max(150,fields.width-600),max=Math.min(900,fields.width-300);
 return Math.min(max,Math.max(min,workshop.blind??600));
}
export function resizeDetachedCorner(fields,previousWidth){
 if(fields.id!=='base-corner'||fields.workshop?.blindMode!=='auto'||fields.width===previousWidth)return fields;
 const {returnDepth,returnProjection,...workshop}=fields.workshop;
 return {...fields,workshop};
}
export function cornerWidthRange(blind){
 return {min:Math.ceil(blind+300),max:Math.min(1200,Math.floor(blind+600))};
}
export function cornerBodyFront(s){
 return s.workshop.blind-cornerReveal(s)-(s.workshop.returnProjection??s.thickness);
}
export function workshopProfiles(s){
 if(!s.workshop||!s.front?.topProfile)return null;
 const id=s.kitchenModel;
 if(flushCorner(s)){
  const turn=cornerBodyFront(s),left=s.front.swing==='left';
  return [{kind:'L',article:'118124',left:left?turn:0,right:left?s.width:s.width-turn,top:s.height,cutTop:s.height,cutBottom:s.height-57}];
 }
 if(!['base-oven','base-drawer-unit','tall-appliance'].includes(id))return null;
 const aligned=s.workshop.alignment?.lowerFaces;
 const profileUnderShelf=revisedPenalDatum(s)||aligned&&!facadeOvenDatum(s);
 const top=id==='base-drawer-unit'||decorativeOvenGola(s)?s.height:ovenLevel(s)-(profileUnderShelf?s.thickness:0),width=s.width;
 const runs=[{kind:'L',article:'118124',left:0,right:width,top,cutTop:top,cutBottom:top-57}];
 if(aligned){
  for(let i=1;i<aligned.length;i++){
   const seam=(aligned[i-1][1]+aligned[i][0])/2;
   runs.push({kind:'S',article:'118129',left:0,right:width,top:seam+36.5,cutTop:seam+37,cutBottom:seam-37,sideCutHeight:73});
  }
  return runs;
 }
 const bank=id==='base-drawer-unit'?s.drawerBanks?.[0]:null;
 const savedHeights=bank?.faces.map(face=>face.height);
 const heights=savedHeights?.every(Number.isFinite)?savedHeights:workshopDrawerHeights(s,{bottomOffset:bank?.bottomOffset});
 let seam=1.5+(bank?.bottomOffset??0);
 for(const h of heights.slice(0,sharedDrawerGola(s)?1:-1)){
  seam+=h+15;
  runs.push({kind:'S',article:'118129',left:0,right:width,top:seam+36.5,cutTop:seam+37,cutBottom:seam-37,sideCutHeight:73});
  seam+=15;
 }
 return runs;
}
// The hidden box travels on its own guides. Never insert a third facade into
// bank.faces: the exterior seam, edge pulls, Gola runs and dryer indexes stay put.
function fitHiddenDrawer(s,bank,face,ceiling,hidden){
 const {behind,system}=hidden;
 const aq=system.startsWith('aq-inner-'),slim=system==='slimbox-inner';
 if(!aq&&!slim&&!['legrabox-inner-m','legrabox-inner-c'].includes(system))
  throw Error('Выберите внутреннюю шуфляду LEGRABOX, AQ LineBox или Slimbox Evolution.');
 // The AQ frame already includes its recessed front (NL + 23).
 const setback=aq?0:3,depth=s.depth-rearClearance(s)-setback;
 const metal=fitMetalDrawer(system,{clearDepth:depth,mountWidth:bank.mountWidth,facadeHeight:slim?131:300,inside:true,guideLength:hidden.guideLength});
 const kit=metal.kit;
 // Leave room to grip the internal front. AQ's own frame already includes this space.
 const span=slim?131:aq?kit.height:Math.max(kit.height,(system==='legrabox-inner-m'?103:190)+30);
 const top=Math.floor(Math.min(ceiling,face.y+face.height-drawerClearance));
 const y=top-span;
 const needed=face.metal?face.metal.y+face.metal.kit.height:
  Math.max(face.boxY+(bank.rail.family==='concealed'?70:63),face.railY+bank.railRadius);
 const shortage=Math.ceil(needed+drawerClearance-y);
 if(shortage>0)throw Error('Скрытая шуфляда за '+(behind?'верхним':'нижним')+' фасадом · по высоте не хватает '+shortage+
   ' мм. Выберите более низкий короб, другой фасад или увеличьте высоту тумбы.');
 face.boxTop=Math.min(face.boxTop,y-drawerClearance);
 bank.hidden={behind,y,height:span,boxTop:top,metal:{...metal,y,z:s.depth/2-setback,facadeHeight:span}};
}

// Fit the moving assembly between the actual profiles. Keep every facade on its original datum.
export function fitWorkshopDrawerBoxes(s,banks,runs){
 if(!(s.kitchenStandard>=3&&hasWorkshopDrawers(s.kitchenModel)))return;
 for(const bank of banks){
  if(!bank)continue;
  const hidden=s.drawerBanks[bank.slot].hidden;
  if(hidden&&(s.kitchenModel!=='base-drawer-unit'||bank.slot!==0||bank.faces.length!==2||
   bank.internal||![0,1].includes(hidden.behind)||bank.faces[hidden.behind].dryer))
   throw Error('Скрытая шуфляда ставится над обычным коробом тумбы с двумя фасадами.');
  const profiles=runs.filter(r=>r.left<bank.right+s.width/2&&r.right>bank.left+s.width/2);
  for(const [index,face] of bank.faces.entries()){
   const openingTop=s.kitchenModel==='base-drawer-unit'?s.height:ovenLevel(s);
   let ceiling=(upperOvenFront(s)?s.height:openingTop-s.thickness)-drawerClearance,floor=-Infinity;
   const handle=s.drawerBanks[bank.slot].faces[index].handle,product=handleCatalogue[handle?.article];
   if(handle?.edge==='top'&&(product?.edgeRise||product?.family==='monblan')){
    // A fitted edge profile replaces the top strip of the front. MONBLAN wraps behind it.
    const gripHeight=product.edgeRise??16.9;
    ceiling=Math.min(ceiling,face.y+face.height-gripHeight-drawerClearance);
   }
   const middle=face.y+face.height/2;
   for(const run of profiles){
    if(middle<(run.cutTop+run.cutBottom)/2)ceiling=Math.min(ceiling,run.cutBottom-drawerClearance);
    else floor=Math.max(floor,run.cutTop+drawerClearance);
   }
   if(face.dryer)continue;
   if(face.metal){
    const lift=Math.max(0,Math.ceil(floor)-face.metal.y);
    face.metal.y+=lift;
    face.hardwareBottom+=lift;
    face.railY+=lift;
    face.boxY+=lift;
    face.boxTop=Math.min(ceiling,face.y+face.height-drawerClearance);
    if(hidden?.behind===index)fitHiddenDrawer(s,bank,face,ceiling,hidden);
    continue;
   }
   const lift=Math.max(0,Math.ceil(floor-face.hardwareBottom));
   face.hardwareBottom+=lift;
   face.railY+=lift;
   face.boxY+=lift;
   if(face.railY+bank.railRadius>ceiling)throw Error('Направляющая шуфляды не помещается между профилем и верхом проёма. Увеличьте высоту секции.');
   // The applied HDF bottom projects 3 mm below the sides on ball-bearing slides.
   const ball=bank.rail.family!=='concealed',appliedBottom=ball?3:0;
   face.boxTop=Math.min(face.boxTop??Infinity,ceiling,face.boxY+(ball?ballBoxHeight:maxBoxHeight)-appliedBottom);
   if(hidden?.behind===index)fitHiddenDrawer(s,bank,face,ceiling,hidden);
  }
 }
}
export function workshopLeaves(s){
 const o=s.workshop,id=s.kitchenModel;if(!o)return null;
 if(!hasFurnitureDoor(id,o))return [];
 const swing=s.front?.swing;const side=swing==='right'?'right':'left';
 const full=(key,bottom,top,left=1.5,right=s.width-1.5)=>({key,side,left,bottom,width:right-left,height:top-bottom});
 if(id==='tall-cargo')return [full('door-upper-'+side,cargoLayout(s).seam+1.5,s.height-1.5)];
 if(isCorner(id)){
  const blindLeft=vmud(s)||id==='base-corner'&&s.kitchenStandard>=4?side==='left':side==='right';
  return [full('door-'+side,1.5,s.height-(s.front.topProfile?30:1.5),blindLeft?o.blind+1.5:1.5,blindLeft?s.width-1.5:s.width-o.blind-1.5)];
 }
 if(id==='tall-appliance'){
  const upperBottom=ovenEnd(s)+(revisedPenalDatum(s)?appliancePenalFacadeGap:s.thickness+1.5);
  const leaves=[full('door-upper-'+side,upperBottom,o.alignment?.upperTop??s.height-1.5)];
  if(o.drawers===0){
   const gap=revisedPenalDatum(s)?appliancePenalLowerGap(s.front.topProfile,s.thickness):facadeOvenDatum(s)?0:s.front.topProfile?30:1.5;
   const [low,high]=o.alignment?.lowerFaces?.[0]??[1.5,ovenLevel(s)-gap];
   leaves.push(full('door-lower-'+side,low,high));
  }
  return leaves;
 }
 return null;
}
export function edgeHandleSetback(handle,edge){
 const rearPlate=handleCatalogue[handle?.article]?.rearPlate;
 return handle?.edge===edge&&rearPlate ? Math.ceil(rearPlate+1) : 0;
}
export function applianceBackPanels(s){
 if(!appliancePenal(s.kitchenModel))return [];
 const o=s.workshop,t=s.thickness,panels=[];
 const segment=(key,title,type,bottom,top)=>{
  if(!type)return;
  const hdf=type==='hdf',thickness=hdf?3:18;
  // A 3 mm panel enters each 5 mm groove by 4 mm. Keep the lower
  // edge on its supporting shelf even after fractional facade alignment.
  const height=Math.floor((top-bottom)*2+1e-6)/2;
  const clearance=rearClearance(s,key);
  panels.push({key:hdf?'appliance-back-'+key:'appliance-insert',title:'Задняя стенка · '+title+(hdf?' · ЛХДФ 3 мм':' · ЛДСП 18 мм'),
   hdf,thickness,length:s.width-2*t+(hdf?8:0),bottom,height,z:-s.depth/2+clearance-thickness/2});
 };
 segment('upper',o.microwave?'над СВЧ':'над духовкой',applianceUpperBack(o),ovenEnd(s)+t,s.height-t);
 if(o.lowerBack)segment('lower','под духовкой','hdf',t,ovenLevel(s)-t);
 return panels;
}
export function applianceBackCuts(panels,key,bottom,height){
 if(!['left','right'].includes(key))return [];
 const mm=value=>Math.round(value*1000)/1000;
 return panels.filter(p=>p.hdf).map(p=>({kind:'groove',edge:'x0',face:key==='left'?0:1,
  offset:applianceRearOffset,width:4,depth:5,start:mm(p.bottom-bottom),end:mm(bottom+height-p.bottom-p.height)}));
}
export function workshopBoards(s,add,sides){
 const id=s.kitchenModel,o=s.workshop;if(!o)return;
 const {width:w,depth:d,height:h,thickness:t}=s;
 const platform=(key,title,bottom,handleSetback=0)=>{
  const golaSetback=!revisedPenalDatum(s)&&s.front?.topProfile&&(facadeOvenDatum(s)||!o.alignment?.lowerFaces)&&!decorativeOvenGola(s)&&bottom===ovenLevel(s)-t?27:0;
  const setback=Math.max(golaSetback,handleSetback,s.shelfSetback===SHELF_SETBACK?SHELF_SETBACK:0);
  add(key,title,'horizontal',w-2*t,d-applianceRearOffset-setback,t,0,bottom,(applianceRearOffset-setback)/2,'1000',{left_id:sides.left.item_id,right_id:sides.right.item_id,gap_left_mm:0,gap_right_mm:0,depth_offset_mm:(50-setback)/2-sides.left.z},'board/confirmat');
 };
 if(vmud(s)){
  // Dimensions taken from the mirrored ВМУД1 L/P fragments. Distances start at
  // the outside edge of the blind end. The second fascia is coplanar with the return door.
  const blind=o.blind,shield=blind-120,face=blind-50,body=face-t,band=50;
  if(shield<40||body-2*t<100)throw Error('Для планок угла увеличьте глубину примыкания.');
  const sign=s.front.swing==='left'?-1:1,at=x=>sign*(w/2-x),z=d/2+t+band/2;
  add('corner-blind','Глухой щит угла','front',h-3,shield,t,at(shield/2),1.5,d/2+t/2,'1111');
  add('corner-filler','Фальшпланка под петли','front',h-3,120,t,at(blind-60),1.5,d/2+t/2,'1111');
  add('corner-strip-edge-face','Лицевая бленда примыкания','side',h-3,band,t,at(face-t/2),1.5,z,'1111');
  add('corner-strip-edge-body','Корпусная планка за блендой','side',h-1.5-t,band,t,at(body-t/2),t,z,'1111');
  add('corner-strip-edge-end','Торцевая планка угла','side',h-1.5-t,band,t,at(t/2),t,z,'1111');
  add('corner-insert-bottom','Вставка нижняя','horizontal',body,band,t,at(body/2),0,z,'1111');
  add('corner-insert-top','Вставка верхняя','horizontal',body-2*t,band,t,at(body/2),h-1.5-t,z,'1111');
 }else if(isCorner(id)){
  const current=id==='base-corner'&&s.kitchenStandard>=4;
  const sign=(s.front.swing==='left'?1:-1)*(current?-1:1),blind=o.blind;
  const top=s.front.topProfile?h-30:h-2;
  if(id==='base-corner'&&s.kitchenStandard>=3){
   const filler=WORKSHOP_CORNER.fillerWidth,blindPanel=blind-filler,face=d/2+t/2;
   const endStrip=Math.min(50,blindPanel-t);
   add('corner-blind','Глухой щит угла','front',h,blindPanel,t,sign*(w/2-blindPanel/2),0,face,'1111');
   add('corner-filler','Фальшпанель угла (ФП)','front',top-2,filler,t,sign*(w/2-blind+filler/2),2,face,'1111');
   if(handleCorner(s)){
    const length=cornerReveal(s),frontLine=blind-length,z=d/2+t+length/2;
    // The outer face is coplanar with the closed fronts on the return.
    add('corner-strip-edge-face','Лицевая бленда 50 × 50','side',top-2,length,t,
      sign*(w/2-frontLine+t/2),2,z,'1111');
    if(s.kitchenStandard>=6){
     const rear=Math.max(0,cornerBodyFront(s)-(o.returnDepth??510));
     add('corner-strip-edge-body','Корпусная планка за лицевой блендой','side',top-2,length,t,
       sign*(w/2-frontLine+1.5*t),2,z,'1111');
     add('corner-strip-edge-end','Задняя упорная планка примыкания','side',top-2,length,t,
       sign*(w/2-rear-t/2),2,z,'1111');
    }
   }else if(flushCorner(s)){
    const turn=cornerBodyFront(s),rear=Math.max(0,turn-(o.returnDepth??510));
    const faceEnd=blind-WORKSHOP_CORNER.frontReveal+.5;
    for(const [key,name,start] of [['edge-end','Торцевая стойка у края щита',rear],['edge-face','Лицевая бленда на торец',faceEnd-o.edgeDepth]]){
     add('corner-strip-'+key,name,'front',top-2,o.edgeDepth,t,sign*(w/2-start-o.edgeDepth/2),2,face+t,'1111');
    }
   }else if(current&&o.cornerFinish==='edge'){
    const frontLine=blind-WORKSHOP_CORNER.frontReveal,z=d/2+t+o.edgeDepth/2;
    for(const [key,name,along] of [['edge-body','Корпусная стойка за блендой',frontLine-1.5*t],['edge-end','Торцевая стойка у края щита',t/2],['edge-face','Лицевая бленда на торец',frontLine-t/2]]){
     add('corner-strip-'+key,name,'side',top-2,o.edgeDepth,t,sign*(w/2-along),2,z,'1111');
    }
   }else{
    const width=current?filler:80;
    add('corner-strip-inner','Накладная бленда на ФП и щите','front',top-2,width,t,sign*(w/2-blindPanel+t-width/2),2,face+t,'1111');
    add('corner-strip-end','Бленда у края щита','front',h,endStrip,t,sign*(w/2-endStrip/2),0,face+t,'1111');
   }
  }else{
   add('corner-blind','Глухая часть угла','front',top-2,blind-66,t,sign*(w/2-(blind-66)/2-1),2,d/2+t/2,'1111');
   add('corner-filler','Бленда угла','front',top-2,64,t,sign*(w/2-blind+33),2,d/2+t/2,'1111');
  }
  if(id==='wall-corner'&&o.cornerFinish){
   const line=blind-65;
   if(o.cornerFinish==='edge'){
    for(const [key,offset] of [['face',9],['body',27]])
     add('corner-strip-edge-'+key,key==='face'?'Бленда поперёк щита':'Опорная планка бленды','side',h-4,64,t,
      sign*(w/2-line+offset),2,d/2+t+32,'1111');
   }else add('corner-strip-applied','Накладная бленда','front',h-4,64,t,sign*(w/2-line+32),2,d/2+t*1.5,'1111');
  }
  if(!current)add('corner-return','Закладная бленды','side',h-t-(o.sink?118:t),46,t,sign*(w/2-blind+t/2),t,d/2-41,'1000');
 }
 if(id==='base-oven'||id==='tall-appliance'){
  const side=s.front?.swing==='right'?'right':'left';
  const lowerPull=s.drawerBanks?.[0]?.faces.at(-1)?.handle??s.front?.handles?.['door-lower-'+side];
  const lowerSetback=revisedPenalDatum(s)?edgeHandleSetback(lowerPull,'top'):0;
  const layout=id==='base-oven'&&o.ovenLayout?ovenPlan(s):null;
  if(layout?.upper)platform('oven-support','Полка над духовкой',ovenEnd(s),layout.fixed?20:0);
  else platform('oven-support','Полка под духовку',ovenLevel(s)-t,lowerSetback);
  if(layout?.fixed){
   // The batten is set behind the fascia, clear of the horizontal Gola,
   // the opening and the 50 mm ventilation chase behind the shelf.
   const space=layout.limit-layout.start-(layout.upper?0:t);
   const batten=Math.min(80,space-4);
   add('oven-batten','Планка скрытого крепления фальшфасада','back',w-2*t,batten,t,0,layout.start+2,(d-t)/2,'1100');
   add('oven-fixed','Фальшфасад '+(layout.upper?'над духовкой':'под духовкой'),'front',layout.height,w-3,18,0,layout.bottom,d/2+9,'1111');
  }
  if(id==='tall-appliance'){
   if(o.microwave)platform('micro-support','Полка под СВЧ',ovenLevel(s)+ovenHeight(s));
   const upperPull=s.front?.handles?.['door-upper-'+side];
   const upperSetback=revisedPenalDatum(s)?edgeHandleSetback(upperPull,'bottom'):0;
   platform('appliance-cap','Полка над техникой',ovenEnd(s),upperSetback);
  }
 }
 if(id==='base-dishwasher')add('dishwasher-face','Фасад посудомойки','front',h-(s.front?.topProfile?32:3),w-3,18,0,s.front?.topProfile?2:1.5,d/2+9,'1111');
 if(id==='tall-fridge'){
  add('fridge-lower','Нижний фасад холодильника','front',o.split-3,w-3,18,0,1.5,d/2+9,'1111');
  add('fridge-upper','Верхний фасад холодильника','front',h-o.split-3,w-3,18,0,o.split+1.5,d/2+9,'1111');
 }
 if(id==='tall-cargo'){
  const bay=cargoLayout(s);
  if(bay.upperSupport){
   const rear=rearClearance(s),depth=d-rear,z=rear/2;
   const binding={left_id:sides.left.item_id,right_id:sides.right.item_id,gap_left_mm:0,gap_right_mm:0,depth_offset_mm:z-sides.left.z};
   if(bay.supported)add('cargo-lower-support','Опора нижней направляющей колонны','horizontal',w-2*t,depth,t,0,bay.lower-t,z,'1000',binding,'board/confirmat');
   const inset=bay.shelfSetback;
   add('cargo-upper-support',o.cargoMode==='shelf'?'Закреплённая полка над колонной':'Опора верхней направляющей колонны',
    'horizontal',w-2*t,depth-inset,t,0,bay.upper,z-inset/2,'1000',{...binding,depth_offset_mm:binding.depth_offset_mm-inset/2},'board/confirmat');
  }
  add('tall-cargo-face','Фасад выдвижной колонны','front',bay.seam-3,w-3,18,0,1.5,d/2+9+bay.frontGap,'1111');
 }
}

export function sceneCapacity(items){
 if(items.length<=100)return true;
 if(items.length>400)return false;
 const cabinets=new Set();let singles=0;
 for(const row of items){const group=row.assistant_carcass;if(group)cabinets.add(group.group_id);else singles++;}
 return cabinets.size+singles<=100;
}
