import {customGaps} from './facade-gaps.mjs';
import {dryerFor} from './wall-dryer.mjs';
import {kbFields,kbFit,kbModel,kbThickness} from './kitchen-upper-kb.mjs';
import {fetchDrawerBoardDefaults} from './drawer-board-defaults.mjs';
import {KITCHEN_PARAMETERS,DEFAULT_MATERIALS,dimensionPatch,dimensionError,kitchenGroup,kitchenSettings,sourceOffsets,sourceHasBack,sourceProduction,withWorktopThickness} from './furniture-core.mjs';
import {plinthFeet} from './plinth-options.mjs';
import {hangerCodes,hangerBack} from './cabinet-hangers.mjs';
import {projectBackMount} from './panel-machining.mjs';
import {kbLower,kbTall} from './kitchen-installed.mjs';
import {installedProduct} from './modus-install.mjs';
import {kitchenHandleFamily} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {doorHardware} from './wardrobe-door-layout.mjs?v=20261211-constructive-fixes';
import {drawerSeriesOptions} from './kitchen-drawer-fit.mjs';
import {hingeCatalogue,lowerBlindHinge} from './wardrobe-hinge-layout.mjs';
import {checkEdging,rowEdging} from './edging.mjs';
import {corniceHeight,topTrimSettings} from './kitchen-top-trims.mjs';

import {applyTier,fetchBoards,mountFromRule} from './workshop-rules.mjs';
import {newKitchenSettings} from './case-settings.mjs';
export const KITCHEN_OAK_FRONT=DEFAULT_MATERIALS.front_variant_id;
export const KITCHEN_OAK_TEXTURE='/account/planner/materials/user-a0c04deee8ec916c3fd38525.jpg';
export const kitchenFinishName='Дуб Каньон 365 SWN';
export const KITCHEN_HANDLE_DEFAULT={article:'79080',edge:'free',from:'center',offset:50,inset:50};
export const KITCHEN_MEZZANINE_DEFAULT=Object.freeze({height:400,projection:0});
export const KITCHEN_PLANNING_DEFAULTS=Object.freeze({...KITCHEN_PARAMETERS,lowerHeight:860,apron:600,upperHeight:720,upperTop:'ceiling',
 upperBack:'overlay',upperHanger:'auto',lowerHandle:{...KITCHEN_HANDLE_DEFAULT,article:'118124',edge:'top'},upperHandle:{...KITCHEN_HANDLE_DEFAULT,edge:'bottom'},
 penalLowerHandle:null,frontMaterialId:KITCHEN_OAK_FRONT});
export const KITCHEN_DRAWER_BOARD='48643b1e-bccb-517a-85d1-a5368682088a'; // BYSPAN 16 мм, Белый 601 PE
export const KITCHEN_MANUAL_FIELDS=['height','elevation','back','handle','position','top','front','body','edging','feet','hanger','hinge','drawers','construction','gaps','depth','shelf','lift','worktopDepth'];
const backMountOptions=['module','overlay','sides','perimeter','quarter'];

export function kitchenUpperDimensions(prefs,room,elevation=prefs.lowerHeight+prefs.apron){
 const top=prefs.upperLevelMode==='height'?prefs.upperLine:room.height;
 const mezzanine=prefs.upperMezzanine?.height??0;
 const finish=prefs.upperTop==='trim'?corniceHeight(prefs.upperTrim):0;
 const height=top-elevation-finish-mezzanine;
 if(!Number.isInteger(top)||!Number.isInteger(height)||top>room.height||height<200||height>2000)
  throw Error('Проверьте отметку верха, фартук и высоту антресоли. Для навесного корпуса нужно 200–2000 мм.');
 return {top,elevation,height,mezzanine,finish};
}

export async function fetchKitchenFinishes(bridge,front=KITCHEN_OAK_FRONT,drawers=null,kb=null,standards=null){
 await fetchBoards(bridge,standards);
 await Promise.all([DEFAULT_MATERIALS.body_variant_id,front,...(kb?.sku==='KB 94'?[KITCHEN_DRAWER_BOARD]:[])].filter(id=>!bridge.material(id)).map(async id=>{
  bridge.cacheMaterial(await bridge.request('/catalogue/materials/'+encodeURIComponent(id)));
 }));
 if(drawers)await fetchDrawerBoardDefaults(bridge);
}

// Reading a fresh order must not write to the scene until the user adds a module.
export function currentKitchenSetup(adapter){
 if(adapter.state.kitchenParameters)return adapter.state.kitchenParameters;
 if(!globalThis.MF_CASE_DEFAULTS?.some(r=>r.product==='kitchen'&&r.part==='production'))return null;
 if(adapter.items.some(it=>it.assistant_carcass?.spec.kitchenModel||kitchenGroup(it)))return null;
 return newKitchenSettings(KITCHEN_PLANNING_DEFAULTS);
}
export function startKitchenPlanning(adapter){
 if(adapter.state.kitchenParameters||adapter.items.some(it=>it.assistant_carcass?.spec.kitchenModel||kitchenGroup(it)))return;
 adapter.state.kitchenParameters=newKitchenSettings(KITCHEN_PLANNING_DEFAULTS);
}

export function kitchenManualOverrides(before,after){
 const fieldKeys={
  depth:['depth'],shelf:['shelfFixing','shelfChoices'],lift:['loftLift'],worktopDepth:['worktopDepth'],gaps:['facadeGaps'],construction:['build'],hinge:['hinge','hingeSettings'],drawers:['drawerSeries','drawerPins','drawerHeights','drawerSystems','drawerLengths'],height:['height'],elevation:['elevation'],top:['upperTop'],back:['backMount'],hanger:['hanger'],handle:['handle','kitchenKB'],
  position:['handlePosition','orientation'],front:['materials','front'],body:['materials','body'],edging:['edging'],feet:['feet','plinthHeight']
 };
 const values=(fields,keys)=>keys[0]==='materials'?fields.materials?.[keys[1]]:keys.map(k=>fields[k]??null);
 const edited=KITCHEN_MANUAL_FIELDS.filter(key=>JSON.stringify(values(before,fieldKeys[key]))!==JSON.stringify(values(after,fieldKeys[key])));
 return [...new Set([...(after.kitchenOverrides??[]),...edited])];
}
export function normalizeKitchenPlanning(parameters){
 const prefs={...KITCHEN_PLANNING_DEFAULTS,...parameters};
 if(prefs.lowerHinge&&!['112595','71B3550'].includes(prefs.lowerHinge)||
    prefs.lowerDrawers&&!drawerSeriesOptions.some(([id])=>id===prefs.lowerDrawers))
  throw Error('Выберите петли и серию шуфляд нижнего ряда.');
 if(!['auto',...hangerCodes].includes(prefs.upperHanger))throw Error('Выберите навес AKS верхнего ряда.');
 const mm=(key,low,high)=>Number.isInteger(prefs[key])&&prefs[key]>=low&&prefs[key]<=high;
 if(!mm('lowerHeight',600,1200)||!mm('apron',350,1000)||!mm('upperHeight',200,2000)||
    !['open','ceiling','filler','trim'].includes(prefs.upperTop)||!backMountOptions.includes(prefs.back)||!backMountOptions.includes(prefs.upperBack)||
    !['profile','surface','plinth'].every(k=>Number.isInteger(prefs[k]*2)&&prefs[k]>=0&&prefs[k]<=(k==='plinth'?300:200))||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(prefs.frontMaterialId))
  throw Error('Проверьте размеры и материал фасадов в параметрах кухни.');
 if(prefs.plinthHeight!=null&&!mm('plinthHeight',60,300)||prefs.worktopThickness!=null&&!mm('worktopThickness',12,100))
  throw Error('Высота опор под цоколь — 60–300 мм. Толщина столешницы — 12–100 мм.');
 checkEdging(prefs.edging);checkEdging(prefs.lowerEdging);checkEdging(prefs.upperEdging);
 if(prefs.upperTop==='trim'||prefs.upperTrim)prefs.upperTrim=topTrimSettings(prefs.upperTrim);
 if(prefs.upperLevelMode&&!['ceiling','height'].includes(prefs.upperLevelMode)||
    prefs.upperLevelMode==='height'&&!mm('upperLine',500,5000)||
    prefs.upperLevelMode&&prefs.upperTop==='filler')
  throw Error('Проверьте общую отметку верха кухни.');
 if(prefs.upperMezzanine){
  const {height,projection}=prefs.upperMezzanine;
  if(!prefs.upperLevelMode||!Number.isInteger(height)||height<150||height>1500||
     !Number.isInteger(projection)||projection<0||projection>300)
   throw Error('Проверьте высоту и выступ антресоли.');
 }
 for(const [back,offset,lower] of [[prefs.back,prefs.backOffset,true],[prefs.upperBack,prefs.upperBackOffset,false]]){
  if(offset!=null&&(!Number.isInteger(offset*2)||offset<0||offset>(lower&&back==='perimeter'?75.5:1195)))
   throw Error('Проверьте отступ от заднего торца до начала паза.');
 }
 for(const [name,supportsGola] of [['lowerHandle',true],['upperHandle',false],['tallHandle',false],['penalLowerHandle',true]]){
  if(['penalLowerHandle','tallHandle'].includes(name)&&prefs[name]==null)continue;
  const setting={...KITCHEN_HANDLE_DEFAULT,...prefs[name]},type=kitchenHandleFamily(doorHardware[setting.article]);
  if(setting.floorHeight!=null&&(!Number.isFinite(setting.floorHeight)||setting.floorHeight<0||setting.floorHeight>8000)||
    setting.article!=='none'&&(!type||!['surface','rail','monblan','inset',...(supportsGola?['gola']:[])].includes(type))||
    !['free','top','bottom','left','right'].includes(setting.edge)||!['start','center','end'].includes(setting.from)||
    !['offset','inset'].every(k=>Number.isInteger(setting[k]*2)&&setting[k]>=0&&setting[k]<=2500))
   throw Error('Проверьте модель, сторону и отступы ручки в параметрах кухни.');
  installedProduct(doorHardware[setting.article],setting.install);
  prefs[name]=setting;
 }
 if(prefs.upperKB)kbFit(prefs.upperKB,kbThickness(prefs.upperKB.sku),600,317);
 return prefs;
}

export function projectKitchenFields(fields,preferences,room,{feet=0,worktop=38,previous=null}={}){
 if(preferences?.lowerHeight==null)return fields;
 const result={...fields};
 const lower=fields.id.startsWith('base-'),upper=fields.id.startsWith('wall-')&&fields.id!=='wall-loft',tall=fields.id.startsWith('tall-');
 const inherited=key=>!fields.kitchenOverrides?.includes(key);
 const tier=lower?'lower':tall?'tall':'upper',build=preferences.builds?.[tier];
 if(inherited('gaps')&&preferences.facadeGaps){
  const g=customGaps(preferences.facadeGaps[tier]);
  if(g)result.facadeGaps=g;else delete result.facadeGaps;
 }
 if(build&&inherited('construction'))result.build=structuredClone(build);
 const edgeRule=rowEdging(preferences,tier);
 if(edgeRule&&inherited('edging'))result.edging=edgeRule;
 const leg=plinthFeet.find(p=>p.article===fields.feet);
 let floor=feet;
 if((lower||tall)&&leg&&inherited('feet')&&preferences.plinthHeight!=null){
  floor=preferences.plinthHeight;
  const stock=leg.height===floor?leg:plinthFeet.find(p=>p.height===floor&&!p.white&&p.radius===leg.radius)
   ??plinthFeet.find(p=>p.height===floor&&!p.white);
  result.feet=stock?.article??leg.article;
  result.plinthHeight=stock?undefined:floor;
  if(tall&&inherited('height'))result.height+=feet-floor;
 }
 if(lower){
  if(fields.id==='base-drawer-unit'&&inherited('drawers')&&inherited('drawerRule')&&preferences.lowerDrawers)
   result.drawerSeries=preferences.lowerDrawers;
  if(fields.id==='base-corner'&&inherited('hinge')&&preferences.lowerHinge&&['18845','79B9550'].includes(fields.hinge)){
   result.hinge=lowerBlindHinge(preferences.lowerHinge);
   if(result.hinge!==fields.hinge)result.hingeSettings=null;
  }
  if(['base-swing','base-sink','base-basket','base-geo','base-cargo'].includes(fields.id)&&inherited('hinge')&&preferences.lowerHinge){
   const compatible=setting=>!setting?.manual&&!setting?.special&&!setting?.push&&hingeCatalogue[setting?.article]?.kind==='overlay';
   if(compatible({article:fields.hinge}))result.hinge=preferences.lowerHinge;
   if(fields.hingeSettings)result.hingeSettings=Object.fromEntries(Object.entries(fields.hingeSettings).map(([key,setting])=>
    [key,compatible(setting)&&setting.article!==preferences.lowerHinge?{article:preferences.lowerHinge}:setting]));
  }
  if(preferences.worktopThickness!=null)result.worktopThickness=preferences.worktopThickness;
  if(inherited('height'))result.height=preferences.lowerHeight-(result.worktopThickness??worktop)-floor;
  result.offsets={profile:preferences.profile,surface:preferences.surface,plinth:preferences.plinth};
  result.autoPlinth=true;
  if(inherited('handle')||inherited('back'))result.rearGap=null;
  if(inherited('back')&&preferences.back!=='module')result.backMount=projectBackMount(preferences.back,preferences.backOffset);
 }else if(upper){
  if(inherited('elevation'))result.elevation=preferences.lowerHeight+preferences.apron;
  result.upperTop=inherited('top')?preferences.upperTop:fields.upperTop??'open';
  if(preferences.upperLevelMode&&inherited('top')){
   if(inherited('height'))result.height=kitchenUpperDimensions(fields.mezzanine&&preferences.upperMezzanine?
    {...preferences,upperMezzanine:fields.mezzanine}:preferences,room,result.elevation).height;
   if(!preferences.upperMezzanine)delete result.mezzanine;
  }else if(result.upperTop==='ceiling')result.height=room.height-result.elevation;
  else if(inherited('height'))result.height=preferences.upperHeight;
  const gap=room.height-result.elevation-result.height;
  result.topFiller=result.upperTop==='filler'?gap:0;
  if(result.upperTop==='filler'&&gap!==0&&(gap<40||gap>1200))throw Error('Для верхней фальшпанели оставьте от 40 до 1200 мм до потолка.');
  if(result.upperTop==='trim'&&gap<corniceHeight(preferences.upperTrim)){
   const missing=corniceHeight(preferences.upperTrim)-gap;
   throw Error('Для карниза не хватает '+missing+' мм. Уменьшите общую высоту шкафа до '+(result.height-missing)+' мм.');
  }
  if(inherited('back')&&preferences.upperBack!=='module')result.backMount=projectBackMount(preferences.upperBack,preferences.upperBackOffset);
 }
 if(upper||fields.id==='wall-loft'){
  if(inherited('hanger')&&preferences.upperHanger)result.hanger=preferences.upperHanger;
  if(inherited('back')&&result.hanger){
   if(['63467','66754'].includes(result.hanger)&&result.backMount?.kind!=='groove')result.backMount=projectBackMount('perimeter',18);
   if(result.hanger==='84457')result.backMount=null;
   if(preferences.upperBackOffset==null||result.hanger!=='auto')result.backMount=hangerBack(result.backMount,result.hanger);
  }
 }
 if(lower||upper||tall&&preferences.tallHandle){
  const pull=lower?preferences.lowerHandle:tall?preferences.tallHandle:preferences.upperHandle;
  const keepPush=Object.values(fields.hingeSettings??{}).some(h=>h.push);
  if(!keepPush){
  if(inherited('handle')&&pull)result.handle=fields.id.endsWith('-vitrine')&&pull.article!=='118124'?'none':pull.article;
  if(inherited('handle')&&inherited('position')&&pull&&['monblan','inset'].includes(kitchenHandleFamily(doorHardware[pull.article])))result.orientation=tall&&pull.edge==='free'?'vertical':'horizontal';
  if(inherited('handle')&&inherited('position')&&pull&&doorHardware[pull.article]?.mount==='surface'&&pull.edge==='free')result.orientation='vertical';
  if(inherited('position')&&pull&&inherited('handle'))result.handlePosition=['none','118124'].includes(pull.article)?null:
   {...(pull.install?{install:{...pull.install}}:{}),edge:pull.edge,from:pull.from,offset:pull.offset,inset:pull.inset,...(pull.floorHeight!=null?{floorHeight:pull.floorHeight}:{})};
  }
 }
 if(fields.id==='tall-appliance'){
  const pull=preferences.penalLowerHandle;
  result.penalLowerHandle=pull?{...pull}:null;
  if(pull&&result.handle==='118124')result.handle='none';
 }else if(tall&&!preferences.tallHandle&&inherited('handle')&&!fields.workshop?.alignment?.lower)result.handle='none';
 if(fields.id==='tall-cargo'&&!fields.workshop.cargoFloor)result.workshop={...fields.workshop,cargoFloor:true,cargoAuto:true};
 if(!fields.materials)result.materials={body:DEFAULT_MATERIALS.body_variant_id,front:preferences.frontMaterialId,parts:{}};
 else result.materials={...fields.materials,...(inherited('front')?{front:preferences.frontMaterialId}:{}),
  ...(inherited('body')&&!fields.materials.body?{body:DEFAULT_MATERIALS.body_variant_id}:{})};
 const preset=kbLower(fields.id)?preferences.lowerKB:kbTall(fields.id)?preferences.tallKB:null;
 if(preset&&!fields.kitchenModusFit&&inherited('handle')&&inherited('position')&&!fields.pullMap&&
   !Object.values(fields.hingeSettings??{}).some(h=>h.push||h.modusHandle||h.modusFrame)){
  const vertical=kbTall(fields.id);
  result.kitchenModusFit={...preset,...(vertical?{}:{ends:['plain','plain']})};
  result.handle=vertical?'none':'118124';result.handlePosition=null;
  if(vertical){
   result.penalLowerHandle=null;
   if(['left','right'].includes(result.swing))result.swing=preset.side==='left'?'right':'left';
  }
 }else if(fields.kitchenModusFit){
  result.kitchenModusFit=structuredClone(fields.kitchenModusFit);
  result.handle=fields.handle;result.handlePosition=null;
  if(fields.kitchenModusFit.sku.startsWith('TW '))result.materials.front=fields.materials.front;
 }else if(upper&&kbModel(fields.id)){
  const use=inherited('handle')&&!(fields.hingeSettings&&Object.values(fields.hingeSettings).some(h=>h.push||h.modusHandle));
  const requested=preferences.upperKB;
  const compatible=(!requested||requested.sku!=='KB 94'||fields.id==='wall-swing')&&
   !(fields.id==='wall-dryer'&&dryerFor(fields.dryerArticle)?.profile);
  const kb=use?(compatible?requested:null):fields.kitchenKB;
  if(kb||fields.kitchenKB){
   if(kb&&inherited('body')===false&&kbThickness(kb.sku)!==(fields.bodyThickness??18))
    throw Error('В шкафу выбран индивидуальный материал корпуса. Согласуйте его толщину в карточке шкафа.');
   kbFields(result,kb,KITCHEN_DRAWER_BOARD,DEFAULT_MATERIALS.body_variant_id);
   if(kb?.sku==='KB 94'&&inherited('body'))result.materials.body=KITCHEN_DRAWER_BOARD;
  }
 }
 // Drawer boards are selected per kit finish during construction; a stored manual choice is retained.
 return applyTier(result,preferences,fields,previous);
}

export function stockMount(prefs,tier){
 const upper=tier==='upper',rear=prefs.standards?.[tier]?.rear;
 const mount=projectBackMount(upper?prefs.upperBack:prefs.back,upper?prefs.upperBackOffset:prefs.backOffset);
 if(!mount||!rear)return mount;
 // The BAZIS donor carries a fixed 3 mm sheet. Never substitute another stock thickness.
 if(rear.thickness!==3)throw Error('Для этого библиотечного модуля нужна ХДФ 3 мм. Для другой толщины выберите сборный модуль.');
 return mountFromRule(rear,mount);
}

// Native library fragments retain their exact source and its supported dimensions.
export function projectStockKitchen(item,prefs,room,lookup,previous=null){
 if(prefs?.lowerHeight==null)return item;
 const lower=kitchenSettings(item),upper=item.module_type==='wall_cabinet';
 const fixed=sourceProduction(item)?.wall_special?.fixed_native;
 const tier=lower?'lower':upper?'upper':'tall';
 const board=p=>p?.standards?.[tier]?.body;
 // Library items have no kitchenOverrides. Only replace inherited values.
 const oldBody=board(previous),newBody=board(prefs);
 const inheritedBody=!previous||!item.body_variant_id||item.body_variant_id===(oldBody?.id??DEFAULT_MATERIALS.body_variant_id);
 const inheritedFront=!previous||item.front_variant_id===(previous.frontMaterialId??KITCHEN_OAK_FRONT);
 const nextBody=newBody?.thickness===18?newBody.id:DEFAULT_MATERIALS.body_variant_id;
 let next={...item,body_variant_id:inheritedBody?nextBody:item.body_variant_id,
  front_variant_id:item.front_variant_id&&inheritedFront?(prefs.frontMaterialId??KITCHEN_OAK_FRONT):item.front_variant_id??null};
 const edgeRule=rowEdging(prefs,tier);
 const oldRule=previous&&rowEdging(previous,tier);
 const inheritedEdges=!item.edging||!previous||item.kitchenRowBands||
   JSON.stringify(item.edging)===JSON.stringify(oldRule);
 if(inheritedEdges){
  if(edgeRule)next.edging=edgeRule;
  else if(item.kitchenRowBands)delete next.edging;
  if((lower&&prefs.lowerEdging)||(upper&&prefs.upperEdging))next.kitchenRowBands=true;
  else delete next.kitchenRowBands;
 }
 const back=lower?prefs.back:upper?prefs.upperBack:'module';
 const source=sourceProduction(item);
 const wallBack=upper&&source?.upper?.filling==='shelves'&&source.source_sha256===item.bazis_sha256&&source.back?.thickness===3;
 if(!fixed&&back!=='module'&&!item.kitchenFilling&&(sourceHasBack(item)||wallBack)){
  const mount=stockMount(prefs,tier);
  if(mount)next.kitchenBackMount=mount;else delete next.kitchenBackMount;
 }
 if(lower){
  next=sourceOffsets(next,prefs);
  if(prefs.worktopThickness!=null)next=withWorktopThickness(next,prefs.worktopThickness,lookup);
  const height=prefs.lowerHeight-kitchenSettings(next).countertopThicknessMm;
  const legHeightMm=sourceProduction(next)?.dishwasher?lower.legHeightMm:prefs.plinthHeight??lower.legHeightMm;
  const fit=dimensionPatch(next,{height,legHeightMm},room),problem=dimensionError(fit,null);
  if(!problem)next=fit;
  else if(prefs.plinthHeight!=null||prefs.worktopThickness!=null)throw Error(next.name+' · '+problem);
 }else if(upper){
  const level=prefs.lowerHeight+prefs.apron;
  if(fixed){
   delete next.kitchenMezzanine;
   return {...next,elevation_mm:level};
  }
  const fitting=next.kitchenMezzanine&&prefs.upperMezzanine?{...prefs,upperMezzanine:next.kitchenMezzanine}:prefs;
  const height=prefs.upperLevelMode?kitchenUpperDimensions(fitting,room,level).height:prefs.upperTop==='ceiling'?room.height-level:prefs.upperHeight;
  const fit=dimensionPatch(next,{height,elevation_mm:level},room);
  const issue=dimensionError(fit,null);
  if(issue){
   const source=sourceProduction(next),v=source?.modern??source?.upper;
   if(v?.filling==='dryer'){
    const {stock,advice}=globalThis.MF_DRYER_FIT;
    const message=issue+advice(stock(v).minimum-height,fitting);
    throw Object.assign(Error(message),{dryerFit:true});
   }
   if(prefs.upperLevelMode)throw Error(issue);
  }
  next=issue?{...next,elevation_mm:level}:fit;
  if(!prefs.upperMezzanine)delete next.kitchenMezzanine;
 }
 return next;
}
