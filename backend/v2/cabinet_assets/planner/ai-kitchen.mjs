import {customGaps,drawerGaps} from './facade-gaps.mjs';
import {kbFit,kbModel,kbThickness} from './kitchen-upper-kb.mjs';
import {setFrontWidths,widthPlan} from './wardrobe-row-fronts.mjs';
import {sinkPlan} from './sink-drawer.mjs';
import {fitAutomaticHinges,hingeCatalogue,hingeProduct,kitchenZ1Default} from './wardrobe-hinge-layout.mjs';
import {resolveDrawerFit} from './kitchen-drawer-fit.mjs';
import {carcassSpec} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {backTrim} from './panel-machining.mjs';
import {doorHardware} from './wardrobe-door-layout.mjs?v=20261211-constructive-fixes';
import {feetCatalogue} from './wardrobe-feet.mjs';
import {choice,designShelfSetback} from './shelf-choices.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {assemblyRearGap,handleCorner} from './furniture-core.mjs';
import {lightingSystems} from './wardrobe-lighting.mjs';

import {configureDryer} from './wall-dryer.mjs';
import {selectedBasket,basketLayout,lowerDryerLayout} from './kitchen-baskets.mjs';
import {vmud,upperOpeningMax,upperBlind,workshopModels,hasWorkshopDrawers,isWorkshop,isFloor,isTall,isCorner,workshopOptions,workshopLeaves,workshopDrawerHeights,hasFurnitureDoor,validateWorkshop,usesAutomaticKitchenShelves,automaticKitchenShelves,appliancePenalStandard,appliancePenalLowerGap,cornerBlindForWidth} from './kitchen-workshop.mjs?v=20261211-compact-corner';
import {appliedKitchenPull,localPull,drawerPullSetting,kitchenHandleFamily,penalLowerArticle,positionKitchenPull} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {cargoStorageClearance,cargoStorageFits} from './tall-cargo.mjs';
import {upperPush} from './wardrobe-surround.mjs';
export {kitchenPulls,kitchenRails} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
export const kitchenFeet=feetCatalogue.filter(p=>['plinth','decor'].includes(p.category)&&!p.issue);
export const isBase=id=>Boolean(id?.startsWith('base-'));
export const isVitrine=id=>Boolean(id?.endsWith('-vitrine'));
export function vitrineWidths(f){
 const front={swing:'pair',hinges:f.hingeSettings};
 return widthPlan({width:f.width,front,thickness:18,sections:1},['door-left','door-right'],
   f.vitrineLeftWidth==null?'equal':'manual',{'door-left':f.vitrineLeftWidth}).widths;
}
export const kitchenModels=Object.freeze([
 {id:'base-swing',name:'Нижний распашной',description:'НМД1 / НМД2 · полки из ЛДСП',photo:'ai-base-swing',shelves:1,depth:510,elevation:0},
 {id:'base-sink',name:'Нижний под мойку',description:'Три вертикальные царги · место под коммуникации',photo:'ai-base-sink',shelves:0,depth:510,elevation:0},
 {id:'base-vitrine',name:'Нижняя витрина Z1 / Modus',description:'Рамочные фасады · полки из стекла или ЛДСП',photo:'ai-base-vitrine',shelves:2,depth:510,elevation:0},
 ...workshopModels,
 {id:'base-cargo',name:'Нижний шкаф с карго',description:'GRIDLI · FOCUS · ICON · NORWIG',photo:'cargo',defaultWidth:200,shelves:0,depth:510,elevation:0},
 {id:'base-geo',name:'Шкаф с контейнерами GEO X',description:'10 + 18 л · 2 × 18 л · 2 × 30 л',photo:'cargo',defaultWidth:400,shelves:0,depth:510,elevation:0},
 {id:'base-basket',name:'Шкаф с выдвижными корзинами',description:'FOCUS 600 / 800 · ICON 600',photo:'basket-114062',shelves:0,depth:510,elevation:0},
 {id:'wall-swing',name:'Верхний распашной',description:'ВМД1 / ВМД2 · полки из ЛДСП',photo:'ai-wall-swing',shelves:1,depth:317,elevation:1458},
 {id:'wall-dryer',name:'Верхний шкаф с сушкой',description:'1 или 2 двери · INOX · MOUNT · HUGO · GRIDLI · NORWIG · FOCUS',photo:'ai-wall-swing',defaultWidth:600,shelves:0,depth:317,elevation:1458},
 {id:'wall-loft',name:'Антресоль',description:'Отдельный шкаф над верхним рядом · подъёмный фасад',photo:'ai-wall-swing',shelves:0,depth:317,elevation:0},
 {id:'wall-vitrine',name:'Верхняя витрина Z1 / Modus',description:'Рамочные фасады · полки из стекла или ЛДСП',photo:'ai-wall-vitrine',shelves:2,depth:317,elevation:1458}
]);
// A separate entry point for the adjustable hood. Saved cabinets still use
// wall-swing + kitchenHood, including those created before the card existed.
const hoodCard=Object.freeze({
 id:'wall-hood',name:'Шкаф под вытяжку · ВМД2',
 description:'Боковые отсеки · короб вверх, влево или вправо · проход через антресоль',
 defaultWidth:600
});
export const visibleKitchenModels=()=>[hoodCard,...kitchenModels];
export const kitchenFoot=article=>kitchenFeet.find(p=>p.article===article);
export const kitchenFootHeight=fields=>fields.plinthHeight??kitchenFoot(fields.feet).height;
export const shelfDefault=id=>isVitrine(id)?'4/48846':isBase(id)?'board/confirmat':'board/95388';
export const kitchenShelfFixings=Object.freeze({
 '95388':'Полкодержатели',confirmat:'Конфирмат',cam_dowel:'Эксцентрик со шкантом'
});
export function boardFixingChoices(values,fixing){
 if(!Object.hasOwn(kitchenShelfFixings,fixing))throw Error('Выберите крепление полки из ЛДСП.');
 return values.map(value=>value.startsWith('board/')?'board/'+fixing:value);
}
export function kitchenHinges(id,sideGap=1.5){
 if(id==='base-corner')return Object.values(hingeCatalogue).filter(p=>p.kind==='blind');
 return Object.values(hingeCatalogue).filter(p=>Boolean(p.frame)===isVitrine(id)&&['overlay','inset'].includes(p.kind)&&
  (!p.mounts||(p.sideGapMm??1.5)===sideGap));
}
function legacyRearGap(f){
 if(f.rearGap!=null)return f.rearGap;
 if(f.handle!=='118124')return 50;
 const model=kitchenModels.find(m=>m.id===f.id);
 return 600-model.depth-(isVitrine(f.id)?20.5:18)-.5;
}
export function kitchenBodyRearGap(f){
 // The size tab must remain editable while a corner kit is still too deep.
 const body=f.workshop?.magicCorner?{...f,workshop:{...f.workshop,magicCorner:null}}:f;
 return f.rearGap??(f.offsets?kitchenSpec(body).kitchenWorktop.rearGap:legacyRearGap(f));
}
export function fitKitchenDatums(spec,depth,offsets,rearGap,allowShallow=false){
 const projection=Math.max(spec.kitchenModel==='base-oven'?18:0,surroundLayout(spec).frontProjection);
 const pull=spec.workshop?.pull??spec.kitchenBasket?.pull??Object.values(spec.front?.handles??{})[0]?.article;
 const target=spec.front?.topProfile?offsets?.profile:appliedKitchenPull(doorHardware[pull])?offsets?.surface:null;
 const gap=rearGap??(target!=null?depth-spec.depth-projection-target:(spec.kitchenWorktop?.rearGap??50));
 if(!Number.isInteger(gap*2)||gap<0||gap>300)throw Error('Для выбранной глубины столешницы и отступа фасада задний отступ корпуса должен быть от 0 до 300 мм.');
 spec.kitchenWorktop={depth,rearGap:gap,fixedRear:true,
  ...(spec.kitchenWorktop?.thickness!=null?{thickness:spec.kitchenWorktop.thickness}:{}),...(offsets?{offsets:{profile:offsets.profile,surface:offsets.surface,plinth:offsets.plinth}}:{})};
 if(offsets&&kitchenFoot(spec.feet?.article)?.plinth){
  const usable=spec.depth-backTrim(spec.backMount);
  const maxSetback=usable-90-30-spec.thickness+projection;
  const setback=allowShallow&&usable<180?Math.min(offsets.plinth,maxSetback):offsets.plinth;
  spec.kitchenWorktop.offsets.plinth=setback;
  const front=setback+30+spec.thickness-projection;
  const rear=Math.min(50,usable-front-60);
  if(front<30+spec.thickness||rear<30)throw Error('Для корпуса глубиной '+spec.depth+' мм с этими опорами отступ цоколя от фасада должен быть от '+projection+' до '+(usable-90-30-spec.thickness+projection)+' мм.');
  spec.feet={...spec.feet,front,rear};
 }
}
import {kitchenBuild,applyKitchenBuild} from './case-fasteners.mjs';
export function kitchenFields(id,s,projectFixing=null,worktopDepth=null){
 const m=kitchenModels.find(model=>model.id===id);
 if(!m)throw Error('Выберите кухонный модуль.');
 const vitrine=isVitrine(id),firstDoor=s?.front?.swing==='right'?'door-right':'door-left';
 const cargo=id==='tall-cargo',upper=cargo?s?.surround?.upper:null;
 const defaultWorkshop=cargo?{cargoMode:s?.workshop?.cargoMode??'center',cargoAlign:s?.workshop?.cargoAlign??(s?'manual':'auto'),cargoReference:s?.workshop?.cargoReference,cargo:s?.workshop?.cargo,
  cargoFloor:s?.workshop?.cargoFloor??!s,cargoAuto:s?.workshop?.cargoAuto??!s}:s?.workshop;
 const blindHinge=id==='base-corner'||vmud(s);
 const savedHinges=s?.front?.hinges?Object.fromEntries(Object.entries(s.front.hinges).filter(([key,h])=>(blindHinge?hingeCatalogue[h.article]?.kind==='blind':Boolean(h.modusFrame||hingeCatalogue[h.article]?.frame)===(vitrine||Boolean(id==='tall-appliance'&&s.workshop?.upperVitrine&&key.startsWith('door-upper-'))))).map(([key,h])=>[key,structuredClone(h)])):null;
 const source=s?.lighting??{},left=source.left,right=source.right,line=(left??right??source.bottom)?.[0];
  const separatePenalPull=id==='tall-appliance'&&s?.kitchenPenalLowerHandle;
  const pull=s?.front?.handles?.[separatePenalPull?'door-upper-'+(s.front.swing==='right'?'right':'left'):firstDoor]??
   (separatePenalPull?null:Object.values(s?.front?.handles??{})[0]),shelves=s?.shelves??m.shelves;
 const autoShelves=usesAutomaticKitchenShelves(id)&&(!s||s.kitchenAutoShelves===true);
 const shelfFixing=s?.kitchenShelfFixing??projectFixing;
 const standard=shelfFixing&&!isVitrine(id)?'board/'+shelfFixing:shelfDefault(id);
 const system=line?.system??'lira-17.5x6.5',groove=lightingSystems[system].groove_width_mm;
 // Legacy clear-opening profiles had 8 mm at either end. Editing converts them
 // to the source workshop run, while preserving their original depth position.
 const legacy=Boolean(line&&!line.fullPanel&&line.start===8&&line.end===8);
 return {id,...(s?.kitchenSample?{kitchenSample:s.kitchenSample,sampleSystem:s.drawerBanks?.at(-1)?.faces?.[0]?.system}:{}),...(s?.shelfLevels&&id!=='wall-dryer'?{shelfLayout:structuredClone({shelfLevels:s.shelfLevels,topGaps:s.topGaps,gapLocks:s.gapLocks})}:{}),...(s?.kitchenHood?{kitchenHood:structuredClone(s.kitchenHood)}:{}),
   ...(s?.kitchenVent?{kitchenVent:structuredClone(s.kitchenVent)}:{}),...(id.startsWith('wall-')?{hanger:s?s.hanger??null:'auto'}:{}),...(id==='wall-dryer'?{dryerArticle:s?.kitchenDryer?.article??'38402',dryerGap:s?.kitchenDryer?.gap??250,
    ...(s?.kitchenDryer?.openings?{dryerOpenings:structuredClone(s.kitchenDryer.openings)}:{}),
    dryerLift:s?.kitchenDryer?.lift??0,dryerInset:s?.kitchenDryer?.setback,
    dryerFixings:Array.from({length:5},(_,i)=>s?.kitchenDryer?.fixings?.[i]??(i<s?.kitchenDryer?.count?'95388':shelfFixing??'95388')),
    dryerSide:s?.kitchenDryer?.side??'right',dryerFull:s?.kitchenDryer?.full??false,dryerCount:s?.kitchenDryer?.count??1}:{}),width:s?.width??m.defaultWidth??600,height:(s?.height??m.height??720)+(upper?.height??0),depth:s?.depth??m.depth,elevation:s?.elevation??m.elevation,
   ...(isBase(id)?{worktopDepth:worktopDepth??s?.kitchenWorktop?.depth??600,rearGap:s?assemblyRearGap(s,surroundLayout(s).frontProjection,worktopDepth):null,...(s?.kitchenWorktop?.offsets?{offsets:{...s.kitchenWorktop.offsets}}:{})}:{}),
   ...(isWorkshop(id)?{workshop:workshopOptions(id,id==='base-corner'&&!s?{cornerLayout:'auto',blindMode:'auto'}:id==='base-corner'&&s&&(s.kitchenStandard??2)<4?{...s.workshop,cornerFinish:'applied'}:defaultWorkshop),
    ...(id==='base-drawer-unit'&&s?.drawerBanks?.[0]?.hidden?{hiddenDrawer:{...s.drawerBanks[0].hidden}}:{}),
    lowerDryers:s?.drawerBanks?.[0]?.faces.map(face=>face.dryer??null)??[],
    drawerSeries:s?.drawerBanks?.[0]?.series??'',
    drawerPins:s?.drawerBanks?.[0]?.faces.map(face=>Boolean(face.manualBox))??[],
    drawerLengths:s?.drawerBanks?.[0]?.faces.map(face=>face.guideLength??null)??[],
    drawerHeights:s?.drawerBanks?.[0]?.faces.map(face=>face.boxHeight??null)??[],
    drawerSystems:s?.drawerBanks?.[0]?.faces.map(face=>face.system??null)??[]}:{}),...(s?.sinkDrawer?{sinkDrawer:{...s.sinkDrawer}}:{}),shelves,autoShelves,shelfFixing,...(['base-basket','base-cargo','base-geo'].includes(id)||s?.kitchenBasket?{
     basketKey:s?.kitchenBasket?.variant??({'base-cargo':'114066','base-geo':'122848'})[id],
     basketArticle:s?.kitchenBasket?.article??({'base-cargo':'114066','base-geo':'122848','base-basket':'114062'})[id],
     basketCount:s?.kitchenBasket?.count??1,sinkDrop:s?.kitchenBasket?.sinkDrop}:{} ),shelfChoices:Array.from({length:3},(_,i)=>s&&i<shelves?(s.shelfChoices?.[0]?.[i]??'board/95388'):standard),
    ...(id==='base-drawer-unit'&&s?.drawerBanks?.[0]?{drawerUnitReference:{height:s.height,gaps:drawerGaps(s),gola:Boolean(s.front?.topProfile),standard:s.kitchenStandard,
      pull:s.front?.topProfile?'118124':s.workshop?.pull??'none',position:s.kitchenHandlePosition??null,bank:structuredClone(s.drawerBanks[0]),
      ...(s.machining?{machining:structuredClone(s.machining)}:{})}}:{}),
   ...(vitrine&&s?.front?.widthMode==='manual'?{vitrineLeftWidth:s.front.leafWidths['door-left']}:{}),
   swing:id==='base-corner'&&s&&(s.kitchenStandard??2)<4?(s.front.swing==='left'?'right':'left'):s?.front?.swing??upper?.side??(vitrine&&!isTall(id)?'pair':'left'),hinge:blindHinge?(savedHinges?.[firstDoor]?.article??'18845'):vitrine?(savedHinges?.[firstDoor]?.modusFrame?kitchenZ1Default.article:savedHinges?.[firstDoor]?.article??kitchenZ1Default.article):id==='tall-appliance'?savedHinges?.['door-lower-'+s?.front?.swing]?.article??(!s?.workshop?.upperVitrine?savedHinges?.['door-upper-'+s?.front?.swing]?.article:null)??'112595':s?hingeProduct(s.front,firstDoor).article:'112595',hingeSettings:savedHinges,
   ...(s?.facadeGaps?{facadeGaps:structuredClone(s.facadeGaps)}:{}),
    ...(s?.kitchenModusFit?{kitchenModusFit:structuredClone(s.kitchenModusFit)}:{}),
   ...(s?.workRules?{workRules:structuredClone(s.workRules)}:{}),
   ...(s?.kitchenKB?{kitchenKB:{...s.kitchenKB}}:{}),...(s&&s.thickness!==18?{bodyThickness:s.thickness}:{}),
   backMount:s?.backMount?{...s.backMount}:null,backThickness:s?.backThickness,
    feet:s?.feet?.article??'86502',...(s?.kitchenPullMap?{pullMap:structuredClone(s.kitchenPullMap),drawerUnitHadExceptions:true}:{}),handle:id==='wall-loft'?'none':s?.kitchenBasePull??(separatePenalPull?(pull?.article??'none'):s?(s.front?.topProfile?'118124':s.workshop?.pull??s.kitchenBasket?.pull??pull?.article??'none'):(['base-basket','base-cargo','base-geo'].includes(id)?'118124':vitrine?'none':'79080')),
    ...(separatePenalPull?{penalLowerHandle:{...s.kitchenPenalLowerHandle}}:{}),
   plinthHeight:s?.feet?.heightMm,worktopThickness:s?.kitchenWorktop?.thickness,
   ...(s?{build:kitchenBuild(s)}:{}),kitchenOverrides:s?.kitchenOverrides??[],handlePosition:s?.kitchenHandlePosition?{...s.kitchenHandlePosition}:null,edging:s?.edging,
   upperTop:s?.kitchenUpperTop??'open',topFiller:s?.surround?.cap?.height??0,wallFlush:s?.kitchenWallFlush??false,
   ...(s?.kitchenTallAlignment?{tallAlignment:{...s.kitchenTallAlignment}}:{}),
   ...(id==='wall-loft'&&s?.kitchenSingle?{single:structuredClone(s.kitchenSingle)}:{}),
   ...(id==='wall-loft'&&s?.kitchenHF?{hf:structuredClone(s.kitchenHF)}:{}),
   ...(id==='wall-loft'&&s?.kitchenHK?{hk:structuredClone(s.kitchenHK)}:{}),
   ...(id==='wall-loft'&&s?.kitchenLiftArticle?{loftLift:s.kitchenLiftArticle}:{}),
   ...(s?.surround?.upper?.spring?{upperSpring:s.surround.upper.spring}:{}),
   ...(id.startsWith('wall-')&&s?.surround?.upper?{mezzanine:{height:s.surround.upper.height,projection:s.surround.upper.projection??0}}:{}),
   orientation:pull&&['top','bottom'].includes(pull.edge)?'horizontal':'vertical',
   light:s?(left&&right?'both':left?'left':right?'right':'off'):(vitrine?'both':'off'),workLight:Boolean(source.bottom),
   lightSystem:system,lightAxis:line?(line.offset??0)+groove/2:vitrine?(m.depth/2):50,
   lightStart:legacy||!line?(id==='wall-vitrine'?9:0):line.start??0,lightEnd:legacy?0:line?.end??0,
   underAxis:source.bottom?source.bottom[0].offset+lightingSystems[source.bottom[0].system].groove_width_mm/2:50,
   materials:s?.kitchenMaterials?structuredClone(s.kitchenMaterials):null};
}
import {checkInstalled,tallLayout,isTW,kbLower} from './kitchen-installed.mjs';
import {applySample,checkSampleFields} from './kitchen-samples.mjs';
export function kitchenSpec(f){
 if(f.kitchenSample)checkSampleFields(f);
 if(f.kitchenHood)f={...f,shelves:0,autoShelves:false};
 if(f.kitchenModusFit){
  const lower=kbLower(f.id)&&!isTW(f.kitchenModusFit);
  f={...f,handle:lower?'118124':'none',handlePosition:null};
 }
 const model=kitchenModels.find(m=>m.id===f.id);
 if(!model)throw Error('Выберите кухонный модуль.');
 if(f.id==='wall-corner'&&f.workshop?.cornerFinish){
  if(vmud(f)&&f.workshop.returnDepth==null)f={...f,workshop:{...f.workshop,returnDepth:303}};
  if(!vmud(f)&&hingeCatalogue[f.hinge]?.kind==='blind')f={...f,hinge:'112595',hingeSettings:null};
  const blind=upperBlind(f),max=upperOpeningMax(f.workshop);
  if(blind>900||f.width-blind<300||f.width-blind>max)
   throw Error('Для этой глубины угла нужна ширина от '+(blind+300)+' до '+Math.min(1200,blind+max)+' мм.'+
    (blind>900?' Уменьшите глубину примыкания.':f.width<blind+300?' Не хватает '+(blind+300-f.width)+' мм.':' Уменьшите ширину корпуса.'));
  f={...f,workshop:{...f.workshop,blind}};
 }
 if(f.id==='base-corner'&&f.workshop?.blindMode==='auto')f={...f,workshop:{...f.workshop,blind:cornerBlindForWidth(f)}};
 const base=isBase(f.id),floor=isFloor(f.id),tall=isTall(f.id),own=isWorkshop(f.id),glass=isVitrine(f.id),sink=f.id==='base-sink'||f.id==='base-corner'&&f.workshop?.sink;
 const cargo=f.id==='tall-cargo',loft=f.id==='wall-loft',autoShelves=f.autoShelves&&usesAutomaticKitchenShelves(f.id);
 const alignedBottom=f.id==='tall-appliance'?f.workshop?.alignment?.lowerFaces?.at(-1)?.[1]:undefined;
 if(alignedBottom!=null)f={...f,workshop:{...f.workshop,ovenLevel:alignedBottom+appliancePenalLowerGap(penalLowerArticle(f)==='118124')}};
 if(f.id==='wall-dryer')f={...f,shelves:Number(f.height>850)};
 if(autoShelves)f={...f,shelves:automaticKitchenShelves(f.id,f.height,f.workshop)};
 if(cargo&&f.workshop.cargoFloor&&f.workshop.cargoAuto){
  const cargoMode=cargoStorageFits(f.height,18,f.workshop.cargo,'shelf',true)?'shelf':'center';
  f={...f,workshop:{...f.workshop,cargoMode}};
 }
 const doors=hasFurnitureDoor(f.id,f.workshop);
 if(f.id==='tall-cargo'&&f.swing==='pair')throw Error('Для верхней секции выберите петли слева или справа.');
 const appliance=['base-oven','base-dishwasher','tall-appliance','tall-fridge'].includes(f.id);
 if(!Number.isInteger(f.shelves)||f.shelves<0||f.shelves>3||sink&&f.shelves)throw Error(sink?'В шкафу под мойку оставьте место для коммуникаций.':'Выберите от нуля до трёх полок.');
 if(!['left','right','pair'].includes(f.swing)||!kitchenHinges(vmud(f)?'base-corner':f.id,f.facadeGaps?.side).some(p=>p.article===f.hinge))throw Error('Выберите совместимую петлю и сторону открывания.');
 const kb=f.kitchenKB;
 if(kb){
  if(!kbModel(f.id)||f.elevation<20)throw Error('Для профиля KB нужен прямой верхний шкаф с местом под свес 20 мм.');
  if(f.handle!=='none'||f.handlePosition||Object.keys(f.pullMap??{}).length||Object.values(f.hingeSettings??{}).some(h=>h.push||h.modusHandle))
   throw Error('Уберите ручку фасада или открывание нажатием перед установкой KB.');
  if(hingeCatalogue[f.hinge]?.kind==='inset'||Object.values(f.hingeSettings??{}).some(h=>hingeCatalogue[h.article]?.kind==='inset'))
   throw Error('Свес фасада на 20 мм под профиль KB требует накладных петель.');
  if(f.workLight)throw Error('Выберите подсветку в профиле KB или отдельный паз в дне.');
  if(kb.sku==='KB 94'&&f.id!=='wall-swing')throw Error('Для KB 94 выберите прямой распашной верхний шкаф с корпусом 16 мм.');
  kbFit(kb,f.bodyThickness??kbThickness(kb.sku),f.width,f.depth);
 }
 const needsBasket=['base-basket','base-cargo','base-geo'].includes(f.id)||f.id==='base-sink'&&f.basketKey;
 const basket=needsBasket?selectedBasket(f):null;
 if(needsBasket&&(!basket||f.shelves!==0))throw Error('Для корзин нужен свободный корпус.');
 if(f.width>600&&f.swing!=='pair'&&!basket?.attached&&doors&&!isCorner(f.id)&&!(loft&&(f.hk||f.hf||f.single)))throw Error('Для корпуса шире 600 мм выберите две двери.');
 if(f.width>1200)throw Error('Ширина модуля с двумя дверями до 1200 мм.');
 const s={kitchenModel:f.id,kitchenStandard:f.id==='base-corner'?5:f.id==='tall-appliance'?appliancePenalStandard:hasWorkshopDrawers(f.id)?3:2,...(autoShelves?{kitchenAutoShelves:true}:{}),...(own?{workshop:workshopOptions(f.id,f.workshop)}:{}),recipe:sink?'sink':base?'base':tall?'shelves':'wall',width:f.width,height:f.height,depth:f.depth,thickness:kb?kbThickness(kb.sku):f.bodyThickness??18,...(kb?{kitchenKB:{...kb}}:{}),shelves:f.shelves,
   sections:1,sectionShelves:[f.shelves],clearLayout:true,back:!sink&&!appliance,elevation:floor?0:f.elevation,
   shelfGap:1,edgeThickness:1,edgePolicy:sink?'all':'front',joints:{top:'confirmat',bottom:'confirmat'},
   front:{swing:f.swing,offset:sink&&!f.sinkDrawer?120:90,...(!loft?{autoHinges:true,hinges:{}}:{})}};
 if(f.kitchenHood)s.kitchenHood=structuredClone(f.kitchenHood);
 if(f.shelfLayout&&s.shelves&&f.id!=='wall-dryer'&&f.shelfLayout.shelfLevels[0]?.length===s.shelves){
  for(const key of ['shelfLevels','topGaps','gapLocks'])if(f.shelfLayout[key]!=null)s[key]=structuredClone(f.shelfLayout[key]);
 }
 if(f.kitchenVent)s.kitchenVent=structuredClone(f.kitchenVent);
 if(customGaps(f.facadeGaps))s.facadeGaps=customGaps(f.facadeGaps);
 if(f.kitchenModusFit)s.kitchenModusFit=structuredClone(f.kitchenModusFit);
 if(f.workRules){
  s.workRules=structuredClone(f.workRules);
  if(!['base-drawer-unit','tall-appliance'].includes(f.id))delete s.workRules.drawer;
  if(!Object.keys(s.workRules).length)delete s.workRules;
 }
 s.shelfSetback=designShelfSetback(s);
 if(s.workRules?.shelf)s.shelfGap=s.workRules.shelf.gap;
 if(f.id.startsWith('wall-')&&f.hanger)s.hanger=f.hanger;
 if(loft&&f.loftLift)s.kitchenLiftArticle=f.loftLift;
 if(loft&&f.hk)s.kitchenHK=structuredClone(f.hk);
 if(loft&&f.hf)s.kitchenHF=structuredClone(f.hf);
 if(loft&&f.single)s.kitchenSingle=structuredClone(f.single);
 if(base){
  const depth=f.worktopDepth??600;
  if(!Number.isInteger(depth)||depth<200||depth>1200)throw Error('Глубина столешницы должна быть от 200 до 1200 мм.');
  if(f.worktopThickness!=null)s.kitchenWorktop={thickness:f.worktopThickness};
 }
 if(s.back&&f.backThickness)s.backThickness=f.backThickness;
 else if(s.back&&f.backMount)s.backMount={...f.backMount};
 if(f.edging)s.edging={...f.edging};
 if(f.kitchenOverrides?.length)s.kitchenOverrides=[...f.kitchenOverrides];
 if(f.handlePosition)s.kitchenHandlePosition={...f.handlePosition};
 if(f.upperTop!=='open'&&f.upperTop)s.kitchenUpperTop=f.upperTop;
 if(f.topFiller)s.surround={cap:{height:f.topFiller}};
 if(f.id.startsWith('wall-')&&!loft&&f.mezzanine){
  const {height,projection}=f.mezzanine;
  s.surround={...s.surround,upper:{height,projection,divider:false,leaves:f.swing==='pair'?2:1,side:'left',opening:'lift',push:upperPush(),...(f.upperSpring?{spring:f.upperSpring}:{})}};
 }
 if(f.wallFlush)s.kitchenWallFlush=true;
 if(tall&&(f.tallAlignment?.top||f.tallAlignment?.front))s.kitchenTallAlignment={...f.tallAlignment};
 if(f.id==='tall-cargo'&&s.workshop.cargoMode==='upper'){
  const height=Math.floor(cargoStorageClearance(f.height,s.thickness,s.workshop.cargo,'upper',s.workshop.cargoFloor))+2*s.thickness;
  s.height-=height;
  s.surround={upper:{height,divider:false,leaves:1,side:f.swing==='right'?'right':'left',opening:'swing',push:upperPush()}};
 }
  const product=doorHardware[f.handle],family=kitchenHandleFamily(product);
  const penal=f.id==='tall-appliance',separatePenalPull=penal&&f.penalLowerHandle;
  const lowerPull=penal?penalLowerArticle(f):f.handle;
  const lowerPosition=separatePenalPull?f.penalLowerHandle:f.handlePosition;
  if(lowerPull==='118124'&&(base||penal))s.front.topProfile=true;
  const allowedProfile=f.handle==='118124'&&(base||penal&&!separatePenalPull);
  if(f.handle!=='none'&&!allowedProfile&&(glass||!family||family==='gola'))
   throw Error('Выберите ручку, подходящую к этому фасаду.');
  if(separatePenalPull){
   if(lowerPull!=='none'&&!kitchenHandleFamily(doorHardware[lowerPull]))throw Error('Выберите ручку нижней части пенала.');
   s.kitchenPenalLowerHandle={...f.penalLowerHandle};
  }
 if(f.materials)s.kitchenMaterials=structuredClone(f.materials);
 if(!sink&&f.shelfFixing!=null){
   if(!Object.hasOwn(kitchenShelfFixings,f.shelfFixing))throw Error('Выберите крепление полки из ЛДСП.');
   s.kitchenShelfFixing=f.shelfFixing;
 }
 if(floor){
   const foot=kitchenFoot(f.feet);if(!foot)throw Error('Выберите опору из присланных моделей.');
   const clearDepth=f.depth-backTrim(f.backMount);
   const rear=foot.plinth?Math.max(30,Math.min(50,clearDepth-75-60)):10;
   s.bottomFit='overlay';s.feet={layout:'width',article:f.feet,front:foot.plinth?Math.min(75,clearDepth-rear-60):10,rear,
    ...(f.plinthHeight!=null?{heightMm:f.plinthHeight}:{})};
 }
 if(f.sinkDrawer){
   if(basket||!s.front?.topProfile||f.swing!=='pair')throw Error('Для ящика Blum под мойку выберите две нижние двери и профиль Gola.');
   s.sinkDrawer={...f.sinkDrawer};
   sinkPlan(s);
 }
 if(basket){
   s.kitchenBasket={article:basket.article,count:f.basketCount,...(basket.key?{variant:basket.key}:{}),...(sink?{sinkDrop:f.sinkDrop}:{})};
   if(basket.attached){
    delete s.front.autoHinges;delete s.front.hinges;
    if(f.handle==='none')throw Error('Для выдвижного фасада выберите Gola или ручку.');
    if(f.handle!=='118124'){
     if(!appliedKitchenPull(product)&&family!=='inset')throw Error('Выберите Gola или ручку для выдвижного фасада.');
     s.kitchenBasket.pull=f.handle;
    }
   }
   basketLayout(s);
 }
 const specialLeaves=own?workshopLeaves(s):null;
 const doorKeys=loft||basket?.attached||!doors?[]:(specialLeaves?.map(d=>d.key)??(f.swing==='pair'?['left','right']:[f.swing]).map(side=>'door-'+side));
 for(const key of doorKeys){
   const side=key.endsWith('right')?'right':'left';
   const upperFrame=penal&&s.workshop.upperVitrine&&key.startsWith('door-upper-');
   const framed=glass||upperFrame,previous=f.hingeSettings?.[key];
   const matching=previous&&(!penal||!key.startsWith('door-upper-')||Boolean(previous.modusFrame||hingeCatalogue[previous.article]?.frame)===framed);
   const setting=f.id==='tall-cargo'?{article:'112595'}:matching?structuredClone(previous):upperFrame?{...kitchenZ1Default}:{article:f.hinge};
   if(framed&&setting.article===kitchenZ1Default.article&&setting.plate==null&&!matching)setting.plate=kitchenZ1Default.plate;
   const fit=hingeProduct({hinges:{[key]:setting}},key);
   if((fit.kind==='blind')!==(f.id==='base-corner'||vmud(f))||Boolean(fit.frame)!==framed||fit.kind==='half')throw Error('Для этой стойки нужна накладная или вкладная петля соответствующего фасада.');
   s.front.hinges[key]=setting;
    const lowerDoor=separatePenalPull&&key.startsWith('door-lower-');
    const article=lowerDoor?lowerPull:f.handle;
    if(!framed&&article!=='none'&&article!=='118124'){
    if(!['vertical','horizontal'].includes(f.orientation))throw Error('Выберите положение ручки на фасаде.');
     const horizontal=lowerDoor||f.orientation==='horizontal';
     const edge=horizontal?(base||lowerDoor?'top':'bottom'):(side==='left'?'right':'left');
     const from=horizontal?(side==='left'?'end':'start'):(base||lowerDoor?'end':'start');
     const pull={article,edge},doorProduct=doorHardware[article];
     if(doorProduct.mount==='surface')Object.assign(pull,{from,offset:50,inset:50});
     if(kitchenHandleFamily(doorProduct)==='monblan')Object.assign(pull,{from:'center',offset:0,inset:0});
     (s.front.handles??={})[key]=positionKitchenPull(pull,lowerDoor?lowerPosition:f.handlePosition);
   }
 }
 if(own){
  if(!doorKeys.length){delete s.front.autoHinges;delete s.front.hinges;}
  if(!doors&&!s.front.topProfile)delete s.front;
  if(f.handle!=='none'&&f.handle!=='118124')s.workshop.pull=f.handle;else delete s.workshop.pull;
  if(handleCorner(s))s.kitchenStandard=6;
  setKitchenDrawerBank(s,f,lowerPull,lowerPosition);
  validateWorkshop(s);
  lowerDryerLayout(s);
 }
 if(f.pullMap&&f.handle!=='118124'&&!glass){
  for(const [key,preset] of Object.entries(f.pullMap)){
   const index=/^drawer-0-([0-9])-face$/.exec(key)?.[1];
   const drawer=index!=null&&s.drawerBanks?.[0]?.faces[index];
   if(!drawer&&(!doorKeys.includes(key)||s.front.hinges[key]?.push||s.front.hinges[key]?.modusFrame))continue;
   const h=localPull(preset,drawer?'top':key.endsWith('left')?'right':'left');
   if(drawer){if(h)drawer.handle=h;else delete drawer.handle;}
   else if(h)(s.front.handles??={})[key]=h;
   else if(s.front.handles)delete s.front.handles[key];
   (s.kitchenPullMap??={})[key]={...preset};
   s.kitchenBasePull=f.handle;
  }
 }
 if(f.id==='wall-dryer')configureDryer(s,f);
 if(kb&&s.bottomFit==='none')throw Error('Сушка с открытым низом требует свободной вентиляции. Выберите модуль с дном или уберите KB.');
 if(f.shelves)s.shelfChoices=[Array.from({length:f.shelves},(_,i)=>{
   const value=f.shelfChoices?.[i]??shelfDefault(f.id),c=choice(value,s.thickness);
   if(!glass&&!s.workshop?.upperVitrine&&c.kind==='glass')throw Error('Для распашного шкафа выберите полку из ЛДСП.');
   return value;
 })];
 if(!['off','left','right','both'].includes(f.light)||!Object.hasOwn(lightingSystems,f.lightSystem))throw Error('Выберите вариант подсветки.');
 const lighting={},half=lightingSystems[f.lightSystem].groove_width_mm/2;
 const line=(face,axis,start,end)=>{
   if(![axis,start,end].every(Number.isFinite)||axis<half||start<0||end<0)throw Error('Проверьте отступ оси паза от переднего торца и поля профиля.');
   return [{system:f.lightSystem,face,anchor:'front',offset:axis-half,start,end,fullPanel:true}];
 };
 if(f.workLight)lighting.bottom=line(0,f.underAxis,0,0);
 if(['left','both'].includes(f.light))lighting.left=line(0,f.lightAxis,f.lightStart,f.lightEnd);
 if(['right','both'].includes(f.light))lighting.right=line(1,f.lightAxis,f.lightStart,f.lightEnd);
 if(Object.keys(lighting).length){s.lighting=lighting;s.lightKit={control:f.workLight?'wave':'door'};}
 if(f.kitchenSample)applySample(s,f.kitchenSample,f.sampleSystem);
 if(base)fitKitchenDatums(s,f.worktopDepth??600,f.offsets,f.rearGap??(f.offsets?null:legacyRearGap(f)),f.autoPlinth===true);
 const bank=s.drawerBanks?.[0];
 // Only the standard, unedited three-front split may borrow space from
 // the bottom front. Never move a saved custom seam for a hardware swap.
 let standard=false;
 if(bank?.series&&s.kitchenModel==='base-drawer-unit'&&bank.faces.length===3&&
    s.front?.topProfile&&!bank.layout&&!bank.faces.some(face=>face.manualBox)){
  const split=workshopDrawerHeights(s,{bottomOffset:bank.bottomOffset});
  const matches=heights=>heights.every((h,i)=>h===bank.faces[i].height);
  standard=matches(split);
  const oldSeries=f.drawerUnitReference?.bank.series;
  if(!standard&&oldSeries&&oldSeries!==bank.series){
   // A previous automatic split may have been adjusted for another brand.
   // Replay it first, so that custom front heights are never mistaken for it.
   const faces=bank.faces.map((face,i)=>({...face,height:split[i]}));
   try{
    resolveDrawerFit({...s,drawerBanks:[{...bank,series:oldSeries,faces}]},true);
    if(matches(faces.map(face=>face.height))){
     bank.faces.forEach((face,i)=>{face.height=split[i];});
     standard=true;
    }
   }catch{/* An unrecognised layout must retain its original front heights. */}
  }
 }
 resolveDrawerFit(s,standard);
 if(glass&&f.swing==='pair'&&f.vitrineLeftWidth!=null)
  setFrontWidths(s,'manual',{'door-left':f.vitrineLeftWidth});
 if(isTW(s.kitchenModusFit)&&Object.values(s.front?.hinges??{}).some(h=>hingeCatalogue[h.article]?.kind==='inset'))
  throw Error('Для TW используйте накладную петлю.');
 checkInstalled(s);tallLayout(s);
 applyKitchenBuild(s,f.build);
 if(s.kitchenHood){
  s.joints={top:'confirmat',bottom:'confirmat'};
  delete s.assembly;
 }
 fitAutomaticHinges(s);carcassSpec(s);return s;
}

import {applyBox} from './workshop-rules.mjs';
function setKitchenDrawerBank(s,f,article,position){
 const reference=f.id==='base-drawer-unit'?f.drawerUnitReference:null;
 const saved=reference?.bank;
 const sameBody=reference&&JSON.stringify(reference.gaps??null)===JSON.stringify(drawerGaps(s))&&reference.height===s.height&&reference.gola===Boolean(s.front?.topProfile);
 const sameLayout=sameBody&&saved.faces.length===s.workshop.drawers;
 if(s.kitchenModel==='base-drawer-unit'&&s.workshop.drawers===3&&s.front?.topProfile&&
    (!sameLayout||reference.standard===9))s.kitchenStandard=9;
 const lowerHeight=sameBody&&saved.faces.length===2?saved.faces[0].height:null;
 const offsets={lowerHeight,bottomOffset:saved?.bottomOffset};
 const heights=sameLayout?saved.faces.map(face=>face.height):workshopDrawerHeights(s,offsets);
 if(sameLayout&&!saved.layout&&!s.front?.topProfile&&!drawerGaps(s)){
  const max=s.height-(saved.bottomOffset??0),total=heights.reduce((n,h)=>n+h,0);
  // Repair only the old automatic allowance, keeping custom drawer seams intact.
  if(total===Math.floor(max-4.5-3*(heights.length-1)))heights[heights.length-1]+=max-3*heights.length-total;
 }
 if(!heights.length)return;
 const pull=drawerPullSetting(article,position);
 const samePull=reference?.pull===article&&JSON.stringify(reference?.position)===JSON.stringify(position??null);
 const {faces:_faces,hidden:oldHidden,series:_series,...bank}=saved??{};
 if(f.id==='base-oven'&&['drawer-top','closed-top'].includes(s.workshop.ovenLayout))bank.bottomOffset=s.thickness+(s.workshop.mount?.oven??595);
 if(f.drawerSeries)bank.series=f.drawerSeries;
 if(f.hiddenDrawer){
  if(f.id!=='base-drawer-unit'||heights.length!==2||![0,1].includes(f.hiddenDrawer.behind))
   throw Error('Для скрытой шуфляды выберите два наружных фасада.');
  if(!f.hiddenDrawer.autoPosition&&f.lowerDryers?.[f.hiddenDrawer.behind])
   throw Error('За этим фасадом уже стоит сушка. Выберите другой фасад или замените сушку обычной шуфлядой.');
  bank.hidden={...f.hiddenDrawer};
 }
 if(!sameLayout){
  delete bank.height;
  delete bank.layout;
  delete bank.gap;
 }
 s.drawerBanks=[{kind:'external',...bank,faces:heights.map((height,index)=>{
  const previous=saved?.faces[index];
  const handle=samePull&&!f.drawerUnitHadExceptions&&previous?.handle?.article===article?previous.handle:pull;
  return {height,...(previous?.width!=null?{width:previous.width}:{}),...(handle?{handle}:{}),
   ...(f.id==='base-drawer-unit'&&heights.length===2&&f.lowerDryers?.[index]?{dryer:f.lowerDryers[index]}:{
     ...(f.drawerSystems?.[index]?{system:f.drawerSystems[index]}:{}),
     ...(f.drawerPins?.[index]?{manualBox:true}:{}),
     ...(f.drawerLengths?.[index]?{guideLength:f.drawerLengths[index]}:{}),
     ...(f.drawerHeights?.[index]?{boxHeight:f.drawerHeights[index]}:{})})};
 })}];
 if(['base-drawer-unit','tall-appliance'].includes(f.id)&&!s.kitchenOverrides?.includes('drawers'))applyBox(s,s.drawerBanks[0],s.workRules?.drawer);
 const machining=Object.entries(reference?.machining??{}).filter(([key])=>{
  const drawer=/^drawer-0-(\d+)-/.exec(key);
  if(drawer?.[1]==='2'&&(bank.hidden||oldHidden))
   return Boolean(bank.hidden&&oldHidden?.system===bank.hidden.system&&oldHidden.behind===bank.hidden.behind);
  return !drawer||Number(drawer[1])<heights.length;
 });
 if(machining.length)s.machining=Object.fromEntries(machining);
}
