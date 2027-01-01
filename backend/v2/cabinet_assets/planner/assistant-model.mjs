import {edgeHandleSetback,sceneCapacity,hasWorkshopDrawers,workshopDrawerHeights} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
import {backMountLabel,backTrim} from './panel-machining.mjs';
import {wardrobeNames,nextCabinetName} from './wardrobe-blocks.mjs';
import {surroundFace,surroundLayout,withUprightSheets} from './wardrobe-surround.mjs';
import {furnitureMeasures,sizeLines} from './photo-dimensions.mjs';
import {drawerBottom,drawerMember,drawerPanelFinish} from './wardrobe-drawers.mjs';
import {rodLabel} from './wardrobe-rods.mjs';
import {isFittedRod} from './wardrobe-fittings.mjs';
import {bankColumn,isRightBank,levelOf} from './wardrobe-layout.mjs';
import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {lowerBlindHinge} from './wardrobe-hinge-layout.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {shelfSupportPlan} from './sekura.mjs';
import {endMethod} from './case-fasteners.mjs';
import {jointQuantity,nativeCarcassJoints,dividerScheme,jointOptions,compactCamInset} from './carcass-joints.mjs';
import {choice,defaultShelf,designShelfGap,designShelfSetback,shelfDescription} from './shelf-choices.mjs';
import {joinPlinths,splitPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {isToe} from './plinth-options.mjs';
import {findSpace} from './placement.mjs';
import {cabinetEnvelope,cabinetPlacementItems as kitchenPlacementItems,kitchenWallOffset,resizedKitchenCorner} from './cabinet-actions.mjs?v=20261211-corner-plinth';
export {kitchenPlacementItems,kitchenWallOffset};
import {resolveBlankBindings,worldPoint,localPoint} from './blank-bindings.mjs';
import {fitKitchenTrims} from './kitchen-trims.mjs';
import {blankEdgeCode,withDefaultWorktop,withWorktopThickness} from './furniture-core.mjs';
import {defaultDrawerBoard,defaultThinFloor} from './drawer-board-defaults.mjs';
import {glueLayers} from './wardrobe-layout.mjs';
import {blankStockThickness,retainedBlankMaterial} from './blanks-model.mjs?v=20261211-corner-plinth';

export const specKeys=['recipe','width','height','depth','thickness','shelves','sections','back','elevation','shelfSetback','shelfGap','edgeThickness','edgePolicy'];
import {msCabinetPlan} from './modus-ms161.mjs';
const optionalSpecKeys=['kitchenSample','kitchenHood','kitchenVent','builtIn','workRules','facadeGaps','assembly','kitchenBasePull','kitchenPullMap','handleGroups','coupeMS161','desk','deskOverhang','deskPedestal','deskHutch','dresser','gluedPanels','glueLayers','edging','kitchenModel','workshop','kitchenBasket','sinkDrawer','kitchenDryer','hanger',
 'kitchenStandard','kitchenShelfFixing','kitchenSingle','kitchenHF','kitchenHK','kitchenLiftArticle','kitchenMaterials','kitchenWorktop','kitchenOverrides','kitchenKB','kitchenModusFit','kitchenHandlePosition','kitchenPenalLowerHandle','kitchenUpperTop','kitchenWallFlush','kitchenTallAlignment','clearLayout','drawerFixing','gapLocks','topGaps',
 'nicheSplits','nichePanels','drawerReturns','braceOffset','rods','fittings','doorFittings','lighting','lightKit','machining','cutouts','partFits','backMount','backDivider','backPanels','backGrid','surround','liftFront','overallHeight','overallWidth'];
export const cleanSpec=s=>({...Object.fromEntries(specKeys.map(k=>[k,s[k]])),...Object.fromEntries(optionalSpecKeys.filter(k=>s[k]!=null).map(k=>[k,s[k]])),
 ...(s.front?{front:s.front}:{}),...(s.backThickness?{backThickness:s.backThickness}:{}),sectionShelves:s.sectionShelves??null,
 ...(s.feet?{feet:s.feet}:{}),...(s.topFit?{topFit:s.topFit}:{}),...(s.bottomFit?{bottomFit:s.bottomFit}:{}),
 ...(s.dividerSetback!=null?{dividerSetback:s.dividerSetback}:{}),...(s.dividerPositions?{dividerPositions:s.dividerPositions}:{}),...(s.widthLocks?{widthLocks:s.widthLocks}:{}),
 ...(s.dividerJoints?{dividerJoints:s.dividerJoints}:{}),...(s.joints?{joints:s.joints}:{}),...(s.shelfChoices?.length?{shelfChoices:s.shelfChoices}:{}),
 ...(s.shelfLevels?{shelfLevels:s.shelfLevels}:{}),...(s.drawerBanks?.some(Boolean)?{drawerBanks:s.drawerBanks}:{})});
// PostgreSQL JSONB may reorder object keys without changing their values.
const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
const signature=v=>JSON.stringify(ordered(v));
const geometry=i=>signature([i.item_id,i.blank_axis,i.blank_vent??null,i.blank_ceiling_step??null,
 ...['x','z','rotation','elevation_mm','width','height','depth','blank_length_mm','blank_width_mm','blank_thickness_mm'].map(k=>i[k]==null?null:Number(i[k])),
 i.blank_binding?Object.fromEntries(Object.entries(i.blank_binding).filter(([key])=>key!=='mounting')):null]);
export const sameAssistantSpec=(a,b)=>signature(a)===signature(b);
export const assistantStamp=adapter=>JSON.stringify([adapter.projectId,adapter.room,adapter.items,adapter.state?.kitchenShelfFixing,adapter.state?.kitchenParameters]);

const secondLegraboxC=spec=>spec.drawerBanks?.some(bank=>bank?.kind==='external'&&bank.faces?.[1]?.system==='legrabox-c');

export function selectedCarcass(adapter,{reviewUpper=false}={}){
 const metadata=adapter.selected?.assistant_carcass;
 if(!metadata)return null;
 const items=splitPlinths(adapter.items).filter(i=>i.assistant_carcass?.group_id===metadata.group_id);
 if(items.some(item=>item.draft_execution))
  throw Error('Размеры этого эскиза задаются при создании исполнения в разделе «Готовые решения».');
 const prefix=metadata.name??items.map(it=>it.name).find(n=>n.endsWith(' · Боковина правая')||n.endsWith(' · Боковина левая'))?.split(' · ').slice(0,-1).join(' · ')??'Корпус ИИ';
 let matchingItems,standard,buildError;
 const byId=new Map(items.map(p=>[p.item_id,p]));
 const identical=expected=>items.length===expected.length&&expected.every(i=>geometry(byId.get(i.item_id)??{})===geometry(i));
 const matches=(options={})=>{
  let expected;
  try{expected=placeCarcass(buildCarcass(metadata.spec,{idPrefix:metadata.group_id,name:prefix,...options}),metadata.position);}
  catch(error){buildError??=error;return false;}
  standard??=expected;
  if(!identical(expected))return false;
  matchingItems=expected;return true;
 };
 // Recognise earlier layouts only when the entire saved assembly matches.
 const surround=metadata.spec.surround;
 if(!matches()&&!(surround?.cap&&matches({legacyCapSetback:true}))&&
    !(surround?.cap?.fit==='visible'&&(surround.left||surround.right)&&matches({legacyTrimPosts:true}))&&
    !(metadata.spec.kitchenModel&&secondLegraboxC(metadata.spec)&&matches({legacyLegraboxC:true}))&&
    !(metadata.spec.kitchenModel&&matches({legacyCaps:true}))&&!(metadata.spec.drawerBanks&&matches({legacyDrawers:true}))&&
    !(items.some(i=>/^[468]\//.test(i.blank_shelf))&&matches({legacyGlassGap:true}))&&
    !((metadata.spec.front?.topProfile||metadata.spec.front?.division?.gola||items.some(i=>i.blank_gola_runs?.length))&&
       !items.some(i=>i.blank_binding?.gola_flush)&&matches({legacyGolaShelves:true}))){
  if(!['wall-swing','wall-dryer'].includes(metadata.spec.kitchenModel))
   throw Error('Геометрия этого корпуса изменена вручную. Продолжите редактировать детали в параметрах или создайте новый корпус.');
 }
 if(items.some(i=>signature(i.assistant_carcass)!==signature(metadata)))throw Error('Параметры деталей корпуса различаются. Продолжите ручное редактирование.');
 if(matchingItems)return {metadata,items,originalItems:matchingItems};

 // The anchor of a saved upper can lag behind a move. Accept a different
 // origin only if every panel, cut and binding matches at that origin.
 const left=metadata.group_id+':left',side=byId.get(left),ref=standard?.find(p=>p.item_id===left);
 if(side&&ref&&side.rotation===ref.rotation&&['x','z','elevation_mm'].some(k=>side[k]!==ref[k])){
  const position={...metadata.position};
  for(const k of ['x','z','elevation_mm'])position[k]+=side[k]-ref[k];
  const spec={...metadata.spec,elevation:position.elevation_mm};
  const moved=placeCarcass(buildCarcass(spec,{idPrefix:metadata.group_id,name:prefix}),position);
  if(identical(moved))return {metadata:{...metadata,spec,position},items,originalItems:moved};
 }
 if(!reviewUpper)throw Error(buildError&&!standard?buildError.message:'Геометрия этого корпуса изменена вручную. Откройте карточку шкафа и проверьте отличия.');
 // Inspecting a card may show a proposed repair, but normal updates, imports
 // and other cabinets still require an exact match.
 const expected=new Map(standard?.map(p=>[p.item_id,p]));
 const changed=items.filter(p=>geometry(p)!==geometry(expected.get(p.item_id)??{}));
 const missing=standard?.filter(p=>!byId.has(p.item_id))??[];
 const blocked=!standard?buildError?.message||'Проверьте размеры корпуса.':
  changed.some(p=>!expected.has(p.item_id))?'Есть дополнительные детали. Проверьте их вручную перед пересборкой.':'';
 return {metadata,items,originalItems:standard??[],review:{blocked,changed,missing}};
}

// Apply reviewed geometry only on an isolated draft. Keep the saved finish,
// production notes and edges. A second strict check guards the rebuilt group.
export function reviewedUpperItems(adapter,current,stamp){
 if(!current?.review||current.review.blocked||assistantStamp(adapter)!==stamp||
   adapter.selected?.assistant_carcass?.group_id!==current.metadata.group_id)
  throw Error('Проверьте выбранный шкаф и заново откройте его карточку.');
 const reference=new Map(current.originalItems.map(it=>[it.item_id,it]));
 const changed=new Set(current.review.changed.map(it=>it.item_id));
 const items=adapter.items.map(saved=>{
  if(!changed.has(saved.item_id))return saved;
  const it={...saved},ref=reference.get(saved.item_id);
  for(const k of ['blank_axis','blank_vent','x','z','rotation','elevation_mm','width','height','depth','blank_length_mm','blank_width_mm','blank_thickness_mm','blank_binding']){
   if(ref[k]==null)delete it[k];else it[k]=structuredClone(ref[k]);
  }
  return it;
 });
 for(const part of current.review.missing){
  if(items.some(i=>i.item_id===part.item_id))throw Error('Идентификатор детали занят в другом шкафу.');
  items.push({...part,assistant_carcass:current.metadata});
 }
 selectedCarcass({items,selected:adapter.selected});
 return items;
}

// Update only verified, generated geometry when opening an older kitchen. Preserve part-specific
// finishes, markings, operations and shared plinths stored on the actual scene items.
export function fitSavedKitchenDrawers(items){
 const groups=new Map();
 for(const it of items){
  const meta=it.assistant_carcass,s=meta?.spec;
  if(!s?.kitchenModel)continue;
  const caps=[...Object.values(s.front?.handles??{}),...(s.drawerBanks?.[0]?.faces??[]).map(f=>f.handle),{article:s.kitchenBasket?.pull}];
  if(secondLegraboxC(s)||s.kitchenStandard===2&&hasWorkshopDrawers(s.kitchenModel)&&s.drawerBanks?.some(Boolean)||
     s.kitchenModel==='base-drawer-unit'&&!s.front?.topProfile||caps.some(h=>edgeHandleSetback(h,h?.edge)))
   groups.set(meta.group_id,it);
 }
 const replacements=new Map();
 for(const [id,selected] of groups){
  let current;
  try{current=selectedCarcass({items,selected});}catch{continue;}
  const {metadata,originalItems}=current,spec={...metadata.spec};
  if(spec.kitchenStandard===2&&hasWorkshopDrawers(spec.kitchenModel))spec.kitchenStandard=3;
  const bank=spec.drawerBanks?.[0];
  if(spec.kitchenModel==='base-drawer-unit'&&bank&&!bank.layout&&!spec.front?.topProfile){
   const sum=bank.faces.reduce((total,row)=>total+row.height,0),max=spec.height-(bank.bottomOffset??0);
   if(sum===Math.floor(max-4.5-3*(bank.faces.length-1))){
    const faces=bank.faces.map((row,index)=>index<bank.faces.length-1?row:{...row,height:row.height+max-3*bank.faces.length-sum});
    spec.drawerBanks=[{...bank,faces}];
   }
  }
  if(metadata.spec.kitchenStandard===2&&spec.kitchenModel==='base-oven'&&spec.front?.topProfile){
   const heights=workshopDrawerHeights(spec);
   if(heights.length){
    const bank=spec.drawerBanks[0];
    spec.drawerBanks=[{...bank,faces:[{...bank.faces[0],height:heights[0]}]}];
   }else delete spec.drawerBanks;
  }
  let rebuilt;
  try{
   const built=buildCarcass(spec,{idPrefix:id,name:metadata.name});
   if(built.drawerIssues.length)continue;
   rebuilt=new Map(placeCarcass(built,metadata.position).map(it=>[it.item_id,it]));
  }catch{continue;}
  if(sameAssistantSpec(metadata.spec,spec)&&rebuilt.size===originalItems.length&&originalItems.every(it=>geometry(it)===geometry(rebuilt.get(it.item_id)??{})))continue;
  const removed=new Set(originalItems.filter(it=>!rebuilt.has(it.item_id)).map(it=>it.item_id));
  const reserved=items.some(it=>{
   if(removed.has(it.blank_binding?.left_id)||removed.has(it.blank_binding?.right_id))return true;
   return removed.has(it.item_id)&&(it.production_note||it.blank_machining?.length||it.blank_cutouts?.length||it.blank_hook||
    it.name!==originalItems.find(old=>old.item_id===it.item_id)?.name);
  });
  if(reserved)continue;
  const meta={...metadata,spec};
  for(const old of originalItems){
   const next=rebuilt.get(old.item_id);
   if(!next){replacements.set(old.item_id,null);continue;}
   const patch={assistant_carcass:meta};
   for(const key of ['x','z','elevation_mm','width','height','depth','body_height','blank_length_mm','blank_width_mm','blank_thickness_mm','blank_gola_runs']){
    if(signature(next[key])!==signature(old[key]))patch[key]=next[key];
   }
   if(signature(next.blank_binding)!==signature(old.blank_binding)){
    const binding=current.items.find(it=>it.item_id===old.item_id).blank_binding;
    patch.blank_binding=next.blank_binding&&{...next.blank_binding,mounting:binding?.mounting??next.blank_binding.mounting};
   }
   replacements.set(old.item_id,patch);
  }
 }
 if(replacements.size){
  const next=items.flatMap(it=>!replacements.has(it.item_id)?[it]:replacements.get(it.item_id)?[{...it,...replacements.get(it.item_id)}]:[]);
  items.splice(0,items.length,...next);
 }
 return replacements.size>0;
}

// Previous lower-corner defaults ignored lowerHinge. Only replace the factory
// AKS 18845 in a verified cabinet. Other AKS versions were chosen explicitly.
export function fitSavedBlindHinges(items,preferences){
 if(preferences?.lowerHinge!=='71B3550')return false;
 const seen=new Set(),patched=new Map();
 for(const selected of items){
  const meta=selected.assistant_carcass,s=meta?.spec;
  if(s?.kitchenModel!=='base-corner'||!(s.kitchenStandard>=4)||seen.has(meta.group_id)||s.kitchenOverrides?.includes('hinge'))continue;
  seen.add(meta.group_id);
  const key='door-'+s.front?.swing;
  if(s.front?.hinges?.[key]?.article!=='18845')continue;
  const hinges={...s.front.hinges,[key]:{article:lowerBlindHinge(preferences.lowerHinge)}};
  const spec={...s,front:{...s.front,hinges}};
  try{
   const {items:parts}=selectedCarcass({items,selected});
   const door=parts.find(it=>it.item_id===meta.group_id+':'+key);
   if(!door||!doorHinges({...door,assistant_carcass:{...meta,spec}},parts).length)continue;
   patched.set(meta.group_id,{...meta,spec});
  }catch{continue;}
 }
 for(const item of items){
  const meta=patched.get(item.assistant_carcass?.group_id);
  if(meta)item.assistant_carcass=meta;
 }
 return patched.size>0;
}

function validateWardrobePlan(adapter,next,items){
 const owned=new Set(items.map(item=>item.item_id)),group=items[0].assistant_carcass.group_id;
 const previous=new Map(adapter.items.map(item=>[item.item_id,item]));
 for(const item of next){
  const old=previous.get(item.item_id);
  const checkMaterial=owned.has(item.item_id)||item.blank_plinth_run?.includes(group)||item.blank_cap_run?.includes(group)||!old||
   item.body_variant_id!==old.body_variant_id||item.blank_thickness_mm!==old.blank_thickness_mm;
  const error=adapter.validate(item,next,{checkMaterial});
  if(error)throw Error(item.name+': '+error);
 }
}

export function fillingSummary(built){
 const shelves=built.parts.filter(part=>part.key.startsWith('shelf-'));
 const rods=built.rods.length+built.fittings.filter(isFittedRod).length;
 const banks=built.drawerBanks.filter(Boolean);
 const drawers=banks.reduce((count,bank)=>count+bank.faces.length,built.spec.deskHutch?1:0);
 const shelfParts=new Map();
 for(const {item} of shelves){
  const value=item.blank_shelf??defaultShelf;
  shelfParts.set(value,(shelfParts.get(value)??0)+1);
 }
 return [
  ...(built.spec.coupeMS161?['Купе MS '+(built.spec.coupeMS161.profile??'161')+' · '+built.spec.coupeMS161.leaves.length+' ств. · '+built.spec.coupeMS161.finish]:[]),
  'Наполнение · полок '+shelves.length+' · штанг '+rods+' · шуфляд '+drawers,
  ...[...shelfParts].map(([value,count])=>'Полки '+count+' шт. · '+shelfDescription(choice(value,built.spec.thickness),count)),
  ...built.rods.map(rod=>'Секция '+(rod.section+1)+' · штанга AKS '+rodLabel(rod.article)+' · арт. '+rod.article+
   ' · '+rod.cut+' мм · 2 держателя'),
  ...banks.map(bank=>{
   const split=built.spec.nicheSplits?.find(zone=>zone.section===bank.section&&zone.level===levelOf(bank.slot));
   const column=split?.columns?.length>2?' · колонка '+(bankColumn(bank.slot)+1):split?' · '+(isRightBank(bank.slot)?'справа':'слева'):'';
   const guides=new Map();
   for(const face of bank.faces){
    const rail=face.rail??bank.rail,metal=face.metal;
    const name=metal?metal.product.name+(metal.size?.label?' · '+metal.size.label:''):
     rail.family==='concealed'?'PRIME by AKS · скрытый монтаж · '+(rail.opening==='push'?'Push to open':'с доводчиком'):
      'PRIME by AKS · шариковые Soft Close';
    const article=metal?metal.kit.hardware.find(part=>part.article)?.article:rail.article;
    const label=name+' · '+(metal?.kit.length??rail.length)+' мм'+(article?' · арт. '+article:'');
    guides.set(label,(guides.get(label)??0)+1);
   }
   return 'Секция '+(bank.section+1)+' · ниша '+(levelOf(bank.slot)+1)+column+' · шуфляд '+bank.faces.length+
    ' · направляющие '+[...guides].map(([label,count])=>label+' × '+count+' компл.').join(' / ');
  }),
  ...built.fittings.map(fitting=>'Секция '+(fitting.section+1)+' · '+fitting.p.name)
 ];
}

export function findAssistantCabinetPosition(adapter,spec,box){
 const envelope={module_type:'blank',item_id:'assistant-envelope',name:spec.label??'Корпус',width:box.width,height:box.height-box.minY,depth:box.depth,
  x:0,z:0,rotation:0,elevation_mm:spec.elevation+box.minY,base:'wall',body_height:spec.height,base_height:0,worktop_thickness:0};
 if(spec.kitchenModel)Object.assign(envelope,cabinetEnvelope({group_id:envelope.item_id,name:envelope.name,spec,
  position:{x:0,z:0,rotation:0,elevation_mm:spec.elevation}},undefined,box));
 const occupied=spec.kitchenModel?kitchenPlacementItems(adapter.items):adapter.items;
 const selectedGroup=adapter.selected?.assistant_carcass?.group_id;
 const anchor=occupied.find(it=>it.item_id===selectedGroup)??adapter.selected;
 const position=findSpace(envelope,occupied,adapter.room,anchor,{wallOffset:envelope.assemblyWallOffset??0,autoRotate:false});
 if(!position)throw Error('Для корпуса нет свободного места. Проверьте размеры помещения.');
 return {...position,elevation_mm:spec.elevation};
}

export function bodyReferenceBoard(current){
 const options=current?.metadata?.spec?.partFits;
 const left=current?.items.find(i=>i.item_id.endsWith(':left'));
 if(!left&&current?.metadata?.spec?.builtIn){
  const t=current.metadata.spec.thickness;
  return current.items.find(i=>i.blank_thickness_mm===t&&!options?.[i.item_id.split(':').at(-1)]?.material&&i.body_variant_id);
 }
 if(!options?.left?.material&&!glueLayers(current?.metadata?.spec,'left')?.face)return left;
 return current.items.find(i=>{
  const key=i.item_id.slice(current.metadata.group_id.length+1);
  return ['right','bottom','top'].includes(key)&&!options?.[key]?.material&&!glueLayers(current.metadata.spec,key)?.face;
 })??left;
}

export function prepareAssistantPlan(adapter,plan,{id=crypto.randomUUID(),defaultMaterial=null,cabinetName,selectedMaterials={},bodyMaterialId,backMaterialId,frontMaterialId,drawerMaterialId,metalMaterialId,previousPartKeys,partLabels,resetSideEdges=false,resetShelfMaterials=false,rowPosition,row,finishPanel,widthAnchor='left'}={}){
 if(!['create','update'].includes(plan.action)||!plan.spec)throw Error('Нет предложения для применения.');
 const current=plan.action==='update'?selectedCarcass(adapter):null;
 if(plan.action==='update'&&!current)throw Error('Выберите деталь корпуса, созданного помощником.');
 const prefix=current?.metadata.group_id||id;
 const first=bodyReferenceBoard(current);
 const bodyId=bodyMaterialId!==undefined?bodyMaterialId:selectedMaterials.body??(blankStockThickness(first)===plan.spec.thickness?first.body_variant_id:plan.spec.thickness===18?defaultMaterial:null);
 const material=key=>adapter.material?.(key);
 const spec=withUprightSheets(cleanSpec(plan.spec),plan.spec.surround?.cap?.fit==='visible'&&bodyId?material(bodyId):null,
  bodyMaterialId===undefined?current:null,material);
 if(spec.coupeMS161)msCabinetPlan(spec);
 if(!current||!sameAssistantSpec(spec,current.metadata.spec)){
  spec.shelfGap=designShelfGap(spec);
  spec.shelfSetback=designShelfSetback(spec);
 }
 const names=wardrobeNames(adapter.items);
 const groupName=cabinetName?.trim()||names.get(prefix)||nextCabinetName(adapter.items,spec.desk?'Письменный стол':spec.dresser?'Комод':'Шкаф');
 const built=buildCarcass(spec,{idPrefix:prefix,name:groupName,
  bodyMaterialId:bodyId,
  frontMaterialId:frontMaterialId??selectedMaterials.front??current?.items.find(i=>i.blank_axis==='front'||surroundFace(i.item_id.split(':').at(-1),current.metadata.spec))?.body_variant_id,
  drawerMaterialId:drawerMaterialId??(spec.thickness===18?bodyMaterialId??selectedMaterials.body:selectedMaterials.drawer)??current?.items.find(i=>i.blank_thickness_mm===18&&drawerMember(i.item_id,'\\d+-side-(?:left|right)'))?.body_variant_id??(spec.thickness===18?bodyId:null),
  metalMaterialId:metalMaterialId??selectedMaterials.metal,
  backMaterialId:backMaterialId??selectedMaterials.back??current?.items.find(i=>(i.item_id===prefix+':back'||i.item_id.startsWith(prefix+':back-grid-'))&&i.blank_thickness_mm===(spec.backThickness||3))?.body_variant_id??(spec.backThickness?null:CARCASS_BACK_MATERIAL_ID)});
 if(spec.drawerBanks?.some(bank=>bank?.layout))spec.drawerBanks=built.spec.drawerBanks;
 if(built.drawerIssues.length)throw Error(built.drawerIssues.join(' '));
 let position=rowPosition??(current?{...current.metadata.position,elevation_mm:spec.elevation}:null);
 const joined=current&&!rowPosition&&resizedKitchenCorner(adapter,current,spec,built.envelope);
 if(joined){
  position={...position,x:joined.position.x,z:joined.position.z};
 }else if(current&&!rowPosition){
  // Existing projects keep their left edge unless the operator chooses another datum.
  const previous=surroundLayout(current.metadata.spec);
  const offset=spec.kitchenModel?kitchenWallOffset(spec,built.envelope)-kitchenWallOffset(current.metadata.spec,previous):0;
  const direction=spec.kitchenModel?1:widthAnchor==='right'?-1:widthAnchor==='center'?0:1;
  const delta=worldPoint({x:direction*(built.width-previous.width)/2,z:(built.depth-previous.depth)/2+offset},position.rotation);
  position.x+=delta.x;position.z+=delta.z;
 }
 if(!position)position=findAssistantCabinetPosition(adapter,built.spec,built.envelope);
 position=Object.fromEntries(['x','z','elevation_mm','rotation'].map(k=>[k,position[k]??0]));
 if(!current&&spec.kitchenModel==='base-dishwasher'){
  const rotation=position.rotation,room=adapter.room,half=(rotation%180?room.depth:room.width)/2;
  const x=localPoint(position,rotation).x,limit=half-spec.width/2-spec.thickness;
  if(limit<0)throw Error('Для посудомойки с двумя боковинами нужно '+(spec.width+2*spec.thickness)+' мм.');
  if(Math.abs(x)>limit&&Math.abs(x)<=half-spec.width/2+.01){
   const delta=worldPoint({x:Math.sign(x)*limit-x,z:0},rotation);
   position.x+=delta.x;position.z+=delta.z;
  }
 }
 const metadata={group_id:prefix,name:groupName,spec,position};
 if(current?.metadata.placementGroup)metadata.placementGroup=current.metadata.placementGroup;
 if(row??current?.metadata.row)metadata.row={...(row??current.metadata.row)};
 const movedIds=new Map();
 for(const [key,original] of previousPartKeys??[]){
  const nextId=prefix+':'+key;if(original!==nextId)movedIds.set(original,nextId);
 }
 const shapeChanged=current&&(spec.back!==current.metadata.spec.back||spec.backThickness!==current.metadata.spec.backThickness||spec.topFit!==current.metadata.spec.topFit||spec.bottomFit!==current.metadata.spec.bottomFit);
 const originalItems=current?.originalItems??[];
 const previousSides=shapeChanged?originalItems.filter(i=>['left','right','top','bottom'].includes(i.item_id.slice(prefix.length+1))):[];
 const retained=new Set();
 const items=placeCarcass(built,position).map(generated=>{
  const previousId=previousPartKeys?previousPartKeys.get(generated.item_id.slice(prefix.length+1)):generated.item_id;
  const old=current?.items.find(i=>i.item_id===previousId);
  const item={...old,...generated,blank_binding:generated.blank_binding??null,assistant_carcass:metadata};
  if(old?.blank_grain&&generated.blank_axis==='front'&&!spec.kitchenModel&&!spec.dresser&&!spec.desk&&!spec.coupeMS161){
   if(old.blank_grain.grid){
    if(generated.blank_front_frame||generated.blank_front_material)
     throw Error('Разъедините общий рисунок перед заменой фасада на рамку или стекло.');
    item.blank_grain=old.blank_grain;
   }else if(generated.blank_front_frame||generated.blank_front_material)delete item.blank_grain;
  }
  if(old){
   retained.add(previousId);
   const original=originalItems.find(i=>i.item_id===previousId);
   const customName=original?.name!==old.name;
   if(customName)item.name=old.name;
    const generatedCuts=generated.blank_machining??[];
    const manualCuts=spec.kitchenModel==='base-drawer-unit'?old.blank_machining?.filter(op=>{
     const key=signature(op);
     return ![...(original?.blank_machining??[]),...generatedCuts].some(cut=>signature(cut)===key);
    }):null;
    if(manualCuts?.length)item.blank_machining=[...generatedCuts,...manualCuts];
    else if(!generated.blank_machining)delete item.blank_machining;
    if(!generated.blank_cutouts){delete item.blank_cutouts;delete item.blank_opening_review;}
   if(!generated.blank_shelf)delete item.blank_shelf;
   if(!generated.blank_vent)delete item.blank_vent;
   if(!generated.blank_ceiling_step)delete item.blank_ceiling_step;
   delete item.blank_plinth_notch;
   if(!generated.blank_lamination)delete item.blank_lamination;
   if(!generated.blank_backing_variant_id)delete item.blank_backing_variant_id;
   if(!generated.blank_front_frame)delete item.blank_front_frame;
   if(!generated.blank_front_material)delete item.blank_front_material;
   if(!generated.blank_edge_pull)delete item.blank_edge_pull;
   if(!generated.blank_gola_runs)delete item.blank_gola_runs;
   if(!generated.drawer_kit)delete item.drawer_kit;
   if(!old.blank_shelf&&!generated.blank_shelf&&old.blank_binding?.mounting&&item.blank_binding)item.blank_binding={...item.blank_binding,mounting:old.blank_binding.mounting};
   item.body_variant_id=retainedBlankMaterial(generated,old,id=>adapter.material?.(id));
   if(spec.edging&&original&&generated.blank_thickness_mm>=10&&(!generated.blank_shelf||generated.blank_shelf.startsWith('board/'))){
    const reset=resetSideEdges&&[prefix+':left',prefix+':right'].includes(item.item_id);
    if(reset)delete item.blank_edge_overrides;
    const saved=reset?'----':old.blank_edge_overrides??[...old.blank_edge_code].map((bit,i)=>bit===original.blank_edge_code[i]?'-':bit).join('');
    if(/[01]/.test(saved)){
     item.blank_edge_overrides=saved;
     item.blank_edge_code=[...generated.blank_edge_code].map((bit,i)=>saved[i]==='-'?bit:saved[i]).join('');
    }
   }else if(!old.blank_shelf?.match(/^[468]\//)&&!generated.blank_shelf?.match(/^[468]\//)&&spec.edgePolicy===current.metadata.spec.edgePolicy){
    const oldSide=previousSides.find(i=>i.item_id===old.item_id);
    const recalculate=resetSideEdges&&[prefix+':left',prefix+':right'].includes(item.item_id);
    if(!recalculate&&(!oldSide||oldSide.blank_edge_code!==old.blank_edge_code)){
     const previousRequired=blankEdgeCode(old,'0000');
     // When a groove moves or a loose shelf becomes fixed, release only its old compulsory edges.
     item.blank_edge_code=[...old.blank_edge_code].map((bit,i)=>previousRequired[i]==='1'?generated.blank_edge_code[i]:bit).join('');
    }
   }
   if(spec.edgeThickness===current.metadata.spec.edgeThickness&&
      (original?.blank_edge_thickness_mm!==old.blank_edge_thickness_mm||JSON.stringify(spec.edging?.groups)===JSON.stringify(current.metadata.spec.edging?.groups)))
    item.blank_edge_thickness_mm=old.blank_edge_thickness_mm;
   const mv=/^drawer-(\d+)-(\d+)-(bottom|rear|side-left|side-right)$/.exec(generated.item_id.slice(prefix.length+1));
   if(mv){
    const kit=s=>s.drawerBanks?.[+mv[1]]?.faces?.[+mv[2]]?.system;
    const before=kit(current.metadata.spec),after=kit(spec);
    if(before!==after&&[before,after].some(key=>key?.match(/^(blum|tb|lb|mb)-/))){
     if(old.blank_edge_overrides?.match(/[01]/)||old.blank_edge_materials?.some(Boolean)||
        original&&(original.blank_edge_code!==old.blank_edge_code||original.blank_edge_thickness_mm!==old.blank_edge_thickness_mm)||
        manualCuts?.length)throw Error('Blum · проверьте ручную кромку или обработку перед заменой короба.');
     item.blank_edge_code=generated.blank_edge_code;
     item.blank_edge_thickness_mm=generated.blank_edge_thickness_mm;
    }
   }
  }
  if(old&&generated.item_id.startsWith(prefix+':trim-')){
   const key=generated.item_id.slice(prefix.length+1);
   const edge=a=>key.startsWith('trim-lower-')?a?.lower?.edge:key==='trim-cap-strip-top'?a?.cap?.stripSettings?.edge:
    key.startsWith('trim-cap-')?a?.cap?.edge:null;
   if(edge(current.metadata.spec.surround)!==edge(spec.surround)){
    item.blank_edge_code=generated.blank_edge_code;delete item.blank_edge_overrides;
   }
  }
  if(!old&&current){
   const firstSegment=generated.item_id.replace(/(:trim-(?:left|right))-\d+-(face|return|end)$/,'$1-$2');
   const donor=firstSegment!==generated.item_id&&current.items.find(it=>it.item_id===firstSegment);
   if(donor)item.body_variant_id=retainedBlankMaterial(generated,donor,id=>adapter.material?.(id));
  }
  if(generated.item_id===prefix+':bottom'&&spec.kitchenModel==='base-corner'&&!spec.workshop.sink&&item.worktop_fixture?.kind==='sink')delete item.worktop_fixture;
  if(generated.blank_front_frame||generated.blank_front_material){
   item.blank_edge_code='0000';item.body_variant_id=null;delete item.blank_edge_overrides;delete item.blank_edge_pull;
  }
  else if(generated.item_id.includes(':fold-return-door-')){
   item.blank_edge_code='1111';item.blank_edge_thickness_mm=1;
   if(frontMaterialId!==undefined)item.body_variant_id=frontMaterialId;
  }
  else if(generated.blank_axis==='front'){item.blank_edge_code=generated.blank_edge_code;item.blank_edge_thickness_mm=old?.blank_axis==='front'&&old.blank_edge_code==='1111'&&old.blank_edge_thickness_mm===2?2:generated.blank_edge_thickness_mm;if(frontMaterialId!==undefined)item.body_variant_id=frontMaterialId;}
  else if(generated.blank_thickness_mm===18&&spec.thickness!==18&&/:niche-\d+-\d+(?:-\d+)?-divider$/.test(generated.item_id)){
   const retained=old?.body_variant_id;
   item.body_variant_id=retained&&old.blank_thickness_mm===18&&Number(material(retained)?.thickness??18)===18?retained:generated.body_variant_id;
  }
  else if(spec.desk&&generated.item_id===prefix+':top'){if(frontMaterialId!==undefined)item.body_variant_id=frontMaterialId;}
  else if(spec.deskHutch&&generated.item_id===prefix+':hutch:back'){if(bodyMaterialId!==undefined)item.body_variant_id=bodyMaterialId;}
  else if(generated.item_id.includes(':trim-cap-board-')&&(spec.surround?.cap?.panel||current?.metadata.spec.surround?.cap?.panel)){
   const stock=material(generated.body_variant_id);
   if(stock?.thickness&&Number(stock.thickness)!==generated.blank_thickness_mm)throw Error('Проверьте толщину материала закладной.');
   item.body_variant_id=generated.body_variant_id;
  }
  else if(current&&generated.item_id.startsWith(prefix+':trim-')&&
    surroundFace(generated.item_id.slice(prefix.length+1),current.metadata.spec)!==surroundFace(generated.item_id.slice(prefix.length+1),spec))
    item.body_variant_id=generated.body_variant_id;
  else if(surroundFace(generated.item_id.slice(prefix.length+1),spec)){if(frontMaterialId!==undefined)item.body_variant_id=frontMaterialId;}
  else if(generated.item_id.startsWith(prefix+':back-section-')||generated.item_id.startsWith(prefix+':back-grid-')){
   const thin=generated.blank_thickness_mm<10;
   const changed=thin?backMaterialId:bodyMaterialId;
   item.body_variant_id=changed??(old?.blank_thickness_mm===generated.blank_thickness_mm?old.body_variant_id:null)??generated.body_variant_id;
   if(thin)item.blank_edge_code='0000';
  }
  else if(generated.item_id.startsWith(prefix+':appliance-back-')){
   item.blank_edge_code='0000';item.body_variant_id=backMaterialId??old?.body_variant_id??generated.body_variant_id;
  }
  else if((generated.item_id.endsWith(':back')||generated.item_id.endsWith(':back-right')||generated.item_id.endsWith(':mezz-back')&&spec.back)){if(!spec.edging)item.blank_edge_code='0000';if(backMaterialId!==undefined)item.body_variant_id=backMaterialId;}
  else if(generated.blank_shelf&&!generated.blank_shelf.startsWith('board/'))item.body_variant_id=null;
  else if(generated.drawer_kit?.system.startsWith('av-77')){
   const manual=old?.blank_thickness_mm===8&&old.body_variant_id&&old.body_variant_id!==defaultThinFloor(old.drawer_kit?.system??'');
   item.body_variant_id=manual?old.body_variant_id:generated.body_variant_id;
  }
  else if(drawerBottom(item.item_id)&&generated.blank_thickness_mm===3)item.body_variant_id=CARCASS_BACK_MATERIAL_ID;
  else if(spec.sinkDrawer&&generated.blank_thickness_mm===16&&generated.item_id.startsWith(prefix+':sink-')){
   item.body_variant_id=generated.body_variant_id;item.blank_edge_code='0000';
  }
  else if(generated.blank_thickness_mm===16&&(drawerMember(item.item_id,'\\d+-(bottom|rear)')||
   drawerMember(item.item_id,'\\d+-(front|side-left|side-right)')&&spec.drawerBanks?.[+item.item_id.split(':drawer-').pop().split('-')[0]]?.faces?.[+item.item_id.split(':drawer-').pop().split('-')[1]]?.system?.startsWith('ht-'))){
   const previousKit=current?.items.find(i=>i.item_id===previousId?.replace(/-rear$/,'-bottom'))?.drawer_kit;
   const automatic=previousKit&&old?.body_variant_id===defaultDrawerBoard(previousKit.system);
   if(metalMaterialId!=null)item.body_variant_id=metalMaterialId;
   else if(old&&old.blank_thickness_mm!==16){
    const rear=current?.items.find(i=>i.item_id===previousId?.replace(/-bottom$/,'-rear')&&i.blank_thickness_mm===16);
    item.body_variant_id=generated.body_variant_id??rear?.body_variant_id??null;
   }
   else if((spec.kitchenModel||automatic)&&generated.body_variant_id)item.body_variant_id=generated.body_variant_id;
  }
  else if(drawerMember(item.item_id,'.+')){if(drawerMaterialId!==undefined)item.body_variant_id=drawerMaterialId;else if(spec.thickness===18&&bodyMaterialId!==undefined)item.body_variant_id=bodyMaterialId;}
  else if(isToe(generated.item_id.slice(prefix.length+1))&&(spec.feet?.plinthMaterial||current?.metadata.spec.feet?.plinthMaterial)){
   item.body_variant_id=generated.body_variant_id;
  }
  else if(bodyMaterialId!==undefined){
   // A global body change must not wipe a compatible individual shelf decor.
   // Use the pre-edit role, including when a shelf has split into two new keys.
   const manual=!resetShelfMaterials&&old?.body_variant_id&&old.body_variant_id!==first?.body_variant_id&&
     !spec.desk&&!spec.dresser&&!spec.kitchenModel&&generated.item_id.startsWith(prefix+':shelf-');
   item.body_variant_id=manual?retainedBlankMaterial({...generated,body_variant_id:bodyMaterialId},old,material):bodyMaterialId;
  }
  if(finishPanel&&!current&&!spec.kitchenModel)finishPanel(item,item.item_id.slice(prefix.length+1));
  if(item.item_id===prefix+':rear-brace'){if(!spec.edging)item.blank_edge_code='1100';item.blank_edge_thickness_mm=1;}
  if(item.item_id===prefix+':plinth')item.blank_edge_code='1111';
  if(drawerMember(item.item_id,'.+')){
   const chosen=drawerPanelFinish(spec,item.item_id.slice(prefix.length+1),generated.blank_thickness_mm);
   const prior=old&&drawerPanelFinish(current.metadata.spec,old.item_id.slice(prefix.length+1),old.blank_thickness_mm);
   if(chosen?.material||prior?.material){
    const next=material(generated.body_variant_id);
    if(next&&Number(next.thickness)!==generated.blank_thickness_mm)throw Error('Проверьте толщину материала короба шуфляды.');
    item.body_variant_id=generated.body_variant_id;
   }
   if(chosen?.edges||prior?.edges){item.blank_edge_code=generated.blank_edge_code;delete item.blank_edge_overrides;}
  }
  if(generated.blank_lamination||old?.blank_lamination){
   const key=generated.item_id.slice(prefix.length+1),layers=glueLayers(spec,key);
   const previous=glueLayers(current?.metadata?.spec,key);
   for(const id of [layers?.face,layers?.backing].filter(Boolean)){
     const selected=material(id);
     if(selected?.thickness&&Number(selected.thickness)!==18)throw Error(item.name+' · для склейки выберите две плиты 18 мм.');
   }
   if(layers?.face||previous?.face)item.body_variant_id=generated.body_variant_id;
   if(layers?.backing)item.blank_backing_variant_id=layers.backing;
   if(layers?.edges!==previous?.edges){
     item.blank_edge_code=generated.blank_edge_code;
     delete item.blank_edge_overrides;
     if(item.blank_edge_materials){
       const keep=item.blank_edge_materials.map((tape,i)=>item.blank_edge_code[i]==='1'?tape:null);
       if(keep.some(Boolean))item.blank_edge_materials=keep;else delete item.blank_edge_materials;
     }
   }
  }
  if(spec.front?.leafMaterials||current?.metadata?.spec?.front?.leafMaterials){
   const chosen=spec.front?.leafMaterials?.[item.item_id.slice(prefix.length+1)];
   const prior=old&&current?.metadata?.spec?.front?.leafMaterials?.[old.item_id.slice(prefix.length+1)];
   if(chosen||prior){
    const stock=material(generated.body_variant_id);
    if(stock?.thickness&&Number(stock.thickness)!==blankStockThickness(generated))throw Error(item.name+' · выберите материал фасада толщиной 18 мм.');
    item.body_variant_id=generated.body_variant_id;
   }
  }
  const restored=previousPartKeys?.returnedPanels?.[generated.item_id.slice(prefix.length+1)];
  if(restored&&!old&&generated.blank_axis==='horizontal'&&generated.item_id.startsWith(prefix+':shelf-')){
   for(const name of ['name','production_note','blank_edge_code','blank_edge_materials','blank_edge_thickness_mm','blank_edge_overrides','blank_grain'])
    if(restored[name]!=null)item[name]=structuredClone(restored[name]);
   if(restored.body_variant_id&&!resetShelfMaterials)item.body_variant_id=restored.body_variant_id;
  }
  if(spec.partFits||current?.metadata?.spec?.partFits){
   const chosen=spec.partFits?.[item.item_id.slice(prefix.length+1)];
   const prior=old&&current.metadata.spec.partFits?.[old.item_id.slice(prefix.length+1)];
   if(chosen?.material||prior?.material){
    const stock=material(generated.body_variant_id);
    if(stock?.thickness&&Number(stock.thickness)!==blankStockThickness(generated))throw Error(item.name+' · проверьте толщину материала.');
    item.body_variant_id=generated.body_variant_id;
   }
   if(chosen?.edges||prior?.edges){item.blank_edge_code=generated.blank_edge_code;delete item.blank_edge_overrides;}
   if(prior?.grain&&!chosen?.grain)delete item.blank_grain;
  }
  const label=partLabels?.get(generated.item_id.slice(prefix.length+1));
  if(label&&label.id===previousId)item.name=label.name;
  item.blank_edge_code=blankEdgeCode(item);
  if(spec.kitchenWorktop&&generated.item_id===prefix+(spec.kitchenModel==='base-dishwasher'?':dishwasher-face':':bottom')){
   item.countertopDepthMm=spec.kitchenWorktop.depth;
   if(spec.kitchenWorktop.thickness!=null)
    return withWorktopThickness(item,spec.kitchenWorktop.thickness,id=>adapter.material?.(id));
  }
  return withDefaultWorktop(item);
 });
 const removed=current?.items.filter(i=>!retained.has(i.item_id))||[];
 const oldIds=new Set(current?.items.map(i=>i.item_id)||[]);
 const outside=splitPlinths(adapter.items).filter(i=>!oldIds.has(i.item_id)).map(it=>{
  const meta=it.assistant_carcass;
  if(meta&&!meta.name&&names.has(meta.group_id))it={...it,assistant_carcass:{...meta,name:names.get(meta.group_id)}};
  const shift=joined?.offsets?.get(meta?.group_id??it.item_id);
  if(shift){
   it={...it,x:it.x+shift.dx,z:it.z+shift.dz};
   if(meta)it.assistant_carcass={...it.assistant_carcass,position:{...meta.position,x:meta.position.x+shift.dx,z:meta.position.z+shift.dz}};
  }
  const b=it.blank_binding;
  if(!b||!movedIds.size)return it;
  return {...it,blank_binding:{...b,left_id:movedIds.get(b.left_id)??b.left_id,right_id:movedIds.get(b.right_id)??b.right_id}};
 });
 const next=fitKitchenTrims(resolveBlankBindings(joinPlinths([...outside,...items])),adapter.room);
 if(!sceneCapacity(next))throw Error('В проекте поддерживается до 100 деталей и модулей.');
 validateWardrobePlan(adapter,next,items);
 for(const shelf of next.filter(i=>i.blank_shelf)){
  const mount=shelfSupportPlan(shelf,next);if(mount.error)throw Error(shelf.name+' · '+mount.error);
 }
 nativeCarcassJoints(next);
 const hinges=items.filter(i=>i.blank_axis==='front').flatMap(it=>doorHinges(it,next));
 const summary=[plan.action==='create'?'Добавить корпус':'Изменить выбранный корпус',
  ...sizeLines(furnitureMeasures(spec,built.envelope)),
  `${spec.sections} секц. · ${items.length} деталей · ЛДСП ${spec.thickness} мм`,
  ...(spec.gluedPanels?.length?['Склейка 18 + 18 мм · готовая толщина 36 мм · широкая кромка в раскрое']:[]),
  ...fillingSummary(built),
  `Базовый зазор съёмных полок: ${spec.shelfGap} мм с каждой стороны`,
  ...(spec.dresser?[spec.dresser.installation==='wall'?'Подвесной комод · низ корпуса на '+spec.elevation+' мм от пола':'Напольный комод']:[]),
  ...(spec.deskHutch?['Надстройка над столешницей · одна шуфляда · общая высота '+built.envelope.height+' мм']:[]),
  ...built.envelope.ceilingNotes.map(n=>n.text),
  ...(spec.surround?.upper?[spec.surround.upper.frame?'Антресоль · рамка Z1, TIP-ON и петли Blum 70T950A.TL.':spec.surround.upper.opening==='swing'?'Антресоль · TIP-ON и беспружинные петли. Модель петель уточняется.':'Антресоль · TIP-ON и газлифты. Модель подъёмного механизма уточняется.']:[]),
  ...(hinges.length?[(hinges.some(h=>h.plate_sku)?'Петли · ':'Петли PRIME · ')+[...new Set(hinges.map(h=>h.article))].join(', ')+' · '+hinges.length+' шт.']:[]),
  spec.backThickness?'Вкладная задняя стенка ЛДСП '+spec.backThickness+' мм · полки короче на '+spec.backThickness+' мм':spec.backMount?backMountLabel(spec.backMount)+' · общая глубина '+built.depth+' мм':spec.back?'Задняя стенка ХДФ 3 мм; общая глубина '+built.depth+' мм':'Без задней стенки',
  ...Array.from({length:spec.thickness===18||spec.dividerJoints?spec.sections-1:0},(_,i)=>{
   const ends=dividerScheme(spec,i);
   return 'Стойка '+(i+1)+' · сверху: '+jointOptions[ends.top]+(spec.bottomFit==='none'?'':' · снизу: '+jointOptions[ends.bottom]);
  }),
  ...(spec.joints&&(spec.assembly?.visibleLeft||spec.assembly?.visibleRight||spec.assembly?.count||spec.assembly?.front||spec.assembly?.rear)?
   ['top','bottom'].filter(k=>!spec.builtIn?.omit.includes(k)&&!(k==='bottom'&&spec.bottomFit==='none')).map(k=>
    (k==='bottom'?'Дно':spec.dresser?'Крышка':'Крыша')+' · '+['left','right'].map(side=>
     (side==='left'?'слева — ':'справа — ')+jointOptions[endMethod(spec,spec.joints[k],side)]).join(', ')):
    spec.joints?[(spec.dresser?'Крышка':'Крыша')+' · '+jointQuantity(spec.joints.top,
    spec.dresser&&spec.depth-backTrim(spec.backMount)<276?compactCamInset(spec.depth-backTrim(spec.backMount)):100),
    ...(spec.bottomFit==='none'?[]:['Дно · '+jointQuantity(spec.joints.bottom)])]:[]),
  ...(spec.bottomFit==='none'&&spec.kitchenDryer?['Нижняя рама сушки вместо дна']:spec.bottomFit==='none'?['Без дна · заднее ребро 100 мм · кромка 1 мм по двум длинным торцам']:[])];
 if(removed.length)summary.push('Будут удалены детали: '+removed.map(i=>i.name+(i.production_note?' (есть примечание)':'')).join(', '));
 if(current&&spec.thickness!==current.metadata.spec.thickness)summary.push('Толщина изменится: выберите соответствующий материал перед экспортом.');
 return {stamp:assistantStamp(adapter),next,items,summary,spec};
}

export function applyAssistantPlan(adapter,pending){
 if(assistantStamp(adapter)!==pending.stamp)throw Error('Проект изменился после подготовки. Подготовьте предложение заново.');
 validateWardrobePlan(adapter,pending.next,pending.items);
 adapter.state.items=structuredClone(pending.next);
 adapter.select(pending.items[0].item_id);adapter.notify();
}
