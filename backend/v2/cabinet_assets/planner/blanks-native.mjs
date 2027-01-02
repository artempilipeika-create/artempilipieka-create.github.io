import {toeNotchNote} from './wardrobe-plinth-link.mjs';
import {grainNote} from './part-grain.mjs';
import {manualTapeNote,tapeIssue} from './panel-tapes.mjs';
import {mountedPlan} from './modus-runs.mjs';
import {kitchenKBPlans,nativeKB} from './kitchen-upper-kb.mjs';
import {choicesFor} from './modus-options.mjs';
import {installedSide as frameSide} from './wardrobe-hinge-layout.mjs';
import {handleFor} from './modus-handle.mjs';
import {frameInfo} from './modus-frame.mjs';
import {seamNote} from './wardrobe-back.mjs';
import {includeSinkDrawers} from './sink-drawer-native.mjs';
import {sinkBoard} from './furniture-core.mjs';
import {retiredCornerBatten} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
import {fitSavedKitchenDrawers,fitSavedBlindHinges} from './assistant-model.mjs?v=20261211-corner-plinth';
import {fitSavedCornerStrips} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {dresserCableMarks} from './dresser-layout.mjs';
import z1 from './wardrobe-z1-data.json' with {type:'json'};
import {worldPoint} from './blank-bindings.mjs';
import {fitSavedMezzanineBacks} from './wardrobe-surround.mjs';
import {alignSavedTrimReturns,nativeTrimRows} from './wardrobe-trim-native.mjs';
import {nativeLiraProfiles} from './wardrobe-lira-native.mjs';
import {lightingSystems} from './wardrobe-lighting.mjs';
import {nativeGrip} from './wardrobe-edge-pulls.mjs';
import {assignCabinetBlocks} from './wardrobe-blocks.mjs';
import {nativeDoorHardware,boardProfileCuts,horizontalProfileCuts,cornerFaceStep} from './wardrobe-door-hardware.mjs';
import {nativeHangers,hangerMachining} from './cabinet-hangers.mjs';
import {nativeDryers} from './wall-dryer.mjs';
import {nativeBaskets} from './kitchen-baskets.mjs';
import {nativeTallCargo} from './tall-cargo.mjs';
import {nativeFittings,fittingCatalogue} from './wardrobe-fittings.mjs';
import {nativeRods} from './wardrobe-rods.mjs';
import {installedCuts,wardrobeHardware} from './wardrobe-aks-native.mjs';
import {hardwareReadiness} from './hardware-readiness.mjs';
import {nativeDoorHinges,doorPush} from './wardrobe-hinges.mjs';
import {isLoftFront,loftHardwareNote,upperLiftNote,planLoftHardware,loftFragmentIssue} from './kitchen-loft-hardware.mjs';
import {nativeFeet} from './wardrobe-feet.mjs?v=20261213-feet-50';
import {normalizeBlank,validateBlank,cuttingSize,detachCornerPlinth,ceilingStepNote} from './blanks-model.mjs?v=20261211-corner-plinth';
import {fitSavedCornerPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {glassShelves} from './shelf-donors.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {nativeShelfSupports} from './sekura.mjs';
import {hookNativeItem} from './blank-hook.mjs';
import {nativeMetalDrawers} from './workshop-drawer-kits.mjs';
import {corniceConflict,kitchenUpperAccessoryPlans} from './kitchen-top-trims.mjs';
import {assertApprovedOpenings} from './panel-opening-export.mjs';
export const BLANK_SOURCES={"0000": {"file": "Заготовка_1.Без ПВХ.fr3d", "sha256": "2d1ab93e53d1691e1db7d058a1001888d3953400a0c6a237a150fa3b3fdd022e"}, "1000": {"file": "Заготовка_2.ПВХ_1000.fr3d", "sha256": "832a1af0a6e126a75af5ab54286c3f24892ed6eddc03e60b60612ca39b373a25"}, "1010": {"file": "Заготовка_3.ПВХ_1010..fr3d", "sha256": "dcc7cdbb5a0555789ca0955bf35fce22242b6a286c5795a27983e9701644989f"}, "1110": {"file": "Заготовка_4.ПВХ_1110..fr3d", "sha256": "a532f5ac5c4a6912e66ce7c9ca43caadf0e7f76a2c1e6ffab208b41511340b10"}, "1011": {"file": "Заготовка_5.ПВХ_1011..fr3d", "sha256": "e07c4d7834c384a3bb7a7e5a12e8c88d97ae238ff011a5db9b75e9c0f10aadfb"}, "1111": {"file": "Заготовка_6.ПВХ_в круг..fr3d", "sha256": "bdd018565b8d860277e5d1dcd6b1312486754f53d67ca63fdc7626f11127a5d3"}};

export function blankNativeItem(it,material,items=[],liraArticles=[],reviews=null){
 const approved=it.blank_cutouts?.length?(reviews??assertApprovedOpenings(items.includes(it)?items:[...items,it])).get(it):null;
 if(it.blank_cutouts?.length&&!approved)throw Error('БАЗИС · подтвердите вырезы детали «'+it.name+'».');
 const error=validateBlank(it);if(error)throw Error(error);
 if(it.blank_lamination)throw Error(it.name+' · для склейки 18 + 18 мм выберите «Раскрой» или скачайте деталировку Excel.');
 const profile=frameInfo(it.blank_front_frame);
 if(profile){
  if(!it.assistant_carcass)throw Error('Для рамки Modus нужен корпус с опорами под петли.');
  const side=frameSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1));
  return {name:it.name,blank_item_id:it.item_id,source_file:profile.file,source_sha256:profile.sha,
   modus_frame:{code:it.blank_front_frame,side,...(choicesFor(it)?{options:choicesFor(it)}:{}),...(handleFor(it)?{handle:handleFor(it)}:{})},target:{width:it.width,height:it.height,depth:it.depth},
   position:{x:it.x,y:it.elevation_mm,z:it.z},rotation:it.rotation||0,production_note:it.production_note||''};
 }
 if(it.blank_front_frame==='Z1'){
  // BAZIS's nominal envelope has 2 mm on each edge of the physical frame.
  const delta=worldPoint({x:0,z:.75},it.rotation||0);
  return {name:it.name,wardrobe_z1_front:true,blank_item_id:it.item_id,source_file:z1.front.source_file,source_sha256:z1.front.sha256,
   source_default:{width:600,height:700,depth:22},target:{width:it.width+4,height:it.height+4,depth:22},elastic_resize:true,
   position:{x:it.x+delta.x,y:it.elevation_mm-2,z:it.z+delta.z},rotation:it.rotation||0,production_note:it.production_note||''};
 }
 if(it.blank_front_material){
  const kind=it.blank_front_material;
  material={name:{glass:'Стекло 6 мм',mirror:'Зеркало 6 мм',mdf:'МДФ 12 мм'}[kind],thickness:it.depth};
 }
 const golaCuts=boardProfileCuts(it,items),shelfCuts=horizontalProfileCuts(it,items),step=cornerFaceStep(it,items);
 const spec=it.assistant_carcass?.spec;
 const cableMarks=spec?.dresser&&it.item_id.endsWith(':back')?dresserCableMarks(spec):[];
 const key=it.item_id.split(':').at(-1);
 const b=normalizeBlank(it),source=it.blank_edge_pull?BLANK_SOURCES['1111']:BLANK_SOURCES[b.code]||BLANK_SOURCES['1111'];
 const tape=material?.auto_edges?.[b.edgeThickness];
 const stock=tape&&b.code.includes('1')&&Number(tape.width)>=b.thickness&&Number(tape.thickness)===b.edgeThickness?tape:null;
 const issue=tapeIssue(it);if(issue)throw Error(issue);
 const auto=[...b.code].some((bit,i)=>bit==='1'&&!it.blank_edge_materials?.[i]);
 const edgeNote=[manualTapeNote(it),material?.auto_edges&&!stock&&auto?'Кромка '+b.edgeThickness+' мм в цвет «'+material.name+'». Точный артикул согласовать.':''].filter(Boolean).join(' ');
 const tab=it.blank_ceiling_step;
 if(approved&&(golaCuts.length||shelfCuts.length||step||b.width!==it.blank_width_mm||b.length!==it.blank_length_mm))
  throw Error('БАЗИС · проверьте контур детали «'+it.name+'».');
 // The donor is centred on the entire stock. Preserve the back edge at all rotations.
 const delta=worldPoint({x:0,z:(tab?.projection??0)/2},it.rotation||0);
 const glassArticle=spec?.front?.hinges?.[key]?.special?.glassArticle;
 const workshopNote=glassArticle?'Закалённое стекло 6 мм · '+glassArticle+' · полировка по периметру. Ø26 насквозь до закалки, новое стекло при изменении отверстий.':
  it.blank_plinth_notch?toeNotchNote(it):tab?ceilingStepNote(it):it.blank_vent?'Сквозной вырез Ø'+it.blank_vent.diameter+' мм · центр по ширине '+it.blank_vent.u+' мм, по длине '+it.blank_vent.v+' мм.':it.blank_front_material==='mdf'?'МДФ 12 мм · EXPANDO T · два Ø10 × 6 на петлю. Окраска плоскостей и торцов.':
  it.blank_front_material?'CRISTALLO · '+material.name+' · полировка четырёх торцов, приклейка площадок без сверления.':
  key.startsWith('fold-return-door-')?'Складная пара · планка 173L6100, присадка 37 мм от ближнего торца.':
  key==='dishwasher-face'?'Присадка фасада по карте выбранной посудомойки. Профиль Gola крепится к соседним корпусам.':
  key==='oven-fixed'?'Неподвижный фасад. Изнутри через планку, 4 шурупа 5×30. Сверить вентиляцию с картой духовки.':
  key==='oven-support'?'Чистая ниша духовки '+(spec?.workshop?.mount?.oven??595)+' мм. Сверить глубину и вентиляцию с монтажной картой прибора.':
  key==='micro-support'&&spec?.workshop?.mount?'Ниша СВЧ '+spec.workshop.mount.micro+' мм. Проверить по карте прибора.':
  key==='tall-cargo-face'?'Колонна PRIME by AKS · арт. '+spec.workshop.cargo+'.':
  key==='bottom'&&spec?.feet?.heightMm!=null?'Высота опор '+spec.feet.heightMm+' мм. Подберите опоры и присадку перед изготовлением.':'';
 const upper=spec?.liftFront??spec?.surround?.upper;
 const loft=isLoftFront(it)?planLoftHardware(it,items):null;
 if(loft?.issue&&!spec.kitchenModel)throw Error(loft.issue);
 const upperNote=loft?(spec.kitchenModel?
  spec.kitchenHK||spec.kitchenHF||spec.kitchenSingle?loftHardwareNote(spec):
  ['Подъёмный фасад · верхние петли PRIME 112602.',loft.issue||loftHardwareNote(spec)].join(' '):
  'Беспружинные петли PRIME 112706. '+upperLiftNote(upper,spec.width)):
  upper&&!upper.handle&&!upper.frame&&!spec.kitchenModel&&/:mezz-door-/.test(it.item_id)?'Беспружинные петли PRIME 3D с планками.':'';

 if(it.blank_shelf&&!it.blank_shelf.startsWith('board/')){
  const donor=glassShelves[b.thickness];
  return {name:it.name,glass_shelf:true,blank_item_id:it.item_id,source_file:donor.file,source_sha256:donor.sha,
   target:{width:it.width,height:it.height,depth:it.depth},position:{x:it.x,y:b.elevation,z:it.z},
   rotation:it.rotation||0,production_note:it.production_note||''};
 }
 if(!material?.name||Number(material.thickness)!==b.thickness)throw Error(it.name+': выберите материал толщиной '+b.thickness+' мм.');
 return {name:it.name,blank_item_id:it.item_id,...(spec?.sinkDrawer&&key==='basket-face-1'?{sink_drawer_face:true}:{}),source_file:source.file,source_sha256:source.sha256,
 source_default:{width:18,height:600,depth:510},elastic_resize:false,
 target:{width:it.width,height:it.height,depth:tab?b.width:it.depth},
 position:{x:it.x+delta.x,y:b.elevation,z:it.z+delta.z},rotation:it.rotation||0,
 material_assignments:{body:material},production_note:[grainNote(it),it.production_note,edgeNote,...(approved?.descriptions??[]),spec?.backDivider!=null&&['back','back-right'].includes(key)?seamNote(spec,key==='back'?0:1):'',upperNote,workshopNote,...cableMarks.map(m=>'Вывод кабеля · секция '+(m.section+1)+'. Центр от левого края корпуса '+m.x+' мм, от низа корпуса '+m.y+' мм.'),...Object.entries(it.assistant_carcass?.spec.doorFittings??{}).filter(([k])=>it.item_id===it.assistant_carcass.group_id+':'+k).map(([,v])=>{const p=fittingCatalogue[v.variant];return p.name+' · AKS '+p.article+' · '+v.quantity+' шт. '+p.manual+' Фрагмент «'+p.file+'».';}),...(it.blank_machining??[]).map((op,i)=>{
  if(!op.lightSystem)return '';
  const m=lightingSystems[op.lightSystem],length=b.length-(op.start??0)-(op.end??0);
  const article=liraArticles[i]??m.profile?.stock.find(s=>s.length_mm>=length)?.article??m.led_article;
  return m.label+(article?' · арт. '+article:'')+' · паз '+op.width+' × '+op.depth+' мм · длина '+length+' мм';
 }),it.blank_edge_pull&&!it.blank_edge_pull.grooveWidth?'Врезная ручка '+(it.blank_edge_pull.article.startsWith('TW ')?'Modus ':'AKS ')+it.blank_edge_pull.article+' · расчётная посадка, проверить на обрезке перед серией.':''].filter(Boolean).join('\n'),
 // Older stations must stop rather than produce a rectangular side without its recess.
 blank:{schema:approved?3:it.blank_plinth_notch?2:1,
   ...(approved?{openings:structuredClone(it.blank_cutouts),openings_confirmed:true}:{}),...(it.blank_plinth_notch?{plinth_notch:it.blank_plinth_notch}:{}),...(tab?{ceiling_step:tab}:{}),...(it.blank_vent?{vent:it.blank_vent}:{}),...((approved||tab||!spec||spec.kitchenHood||spec.kitchenVent||/:drawer-\d+-spacer-(left|right)(?:-layer-[234])?$/.test(it.item_id))&&
   (b.length%1||b.width%1)&&Number.isInteger(2*b.length)&&Number.isInteger(2*b.width)?{size_step_mm:.5}:{}),
 ...(it.blank_edge_materials?{edge_materials:structuredClone(it.blank_edge_materials)}:{}),
 ...(it.blank_grain?.axis?{grain_axis:it.blank_grain.axis}:{}),
 ...(it.blank_front_material?{front_material:it.blank_front_material}:{}),...(stock?{edge_material:stock}:{}),...hangerMachining(it),length:b.length,width:b.width,thickness:b.thickness,axis:b.axis,
 ...(it.blank_machining?.length?{machining:it.blank_machining}:{}),...(it.blank_edge_pull?{edge_grip:nativeGrip(it.blank_edge_pull)}:{}),...(step?{corner_step:step}:{}),
 ...(sinkBoard(it)&&(step||golaCuts.length||shelfCuts.length)?{full_perimeter:true}:{}),edge_code:b.code,edge_thickness:b.edgeThickness,finished_dimensions:true,...(shelfCuts.length?{gola_shelf_cuts:shelfCuts}:{}),...(golaCuts.length?{gola_cuts:golaCuts}:{}),
 ...(/:drawer-\d+-spacer-(left|right)(?:-layer-[234])?$/.test(it.item_id)?{spacer_cuts:installedCuts(it,items)}:{}),cut:cuttingSize(it),edge_elements:[1,3,0,2]}};
}
function topTrimNativeItems(state,lookup){
 const plans=kitchenUpperAccessoryPlans(state.items,state.room,state.kitchenParameters);
 const conflict=corniceConflict(plans);
 if(conflict)throw Error(conflict);
 return plans.map(({item,ends,kb,fit})=>{
  if(item.elevation_mm+item.height>state.room.height)throw Error(item.name+' выше потолка. Проверьте высоту и положение шкафа.');
  const row=blankNativeItem(item,lookup(item.body_variant_id));
  if(kb)row.blank.kb_upper=nativeKB({kb,fit});
  if(ends?.left||ends?.right)row.blank.cornice_mitre=ends;
  if(item.edging)row.edging={...item.edging};
  return row;
 });
}
function nativeItems(items,lookup,liraRows=[]){
 const reviews=assertApprovedOpenings(items);
 const plan=mountedPlan(items);
 const profiles=new Map(kitchenKBPlans(items).filter(p=>!p.falseBottom).map(p=>[p.item.item_id,p]));
 const articles=new Map();
 for(const row of liraRows){
  if(!articles.has(row.host_blank_id))articles.set(row.host_blank_id,[]);
  articles.get(row.host_blank_id)[row.cut_index]=row.article;
 }
 const trim=nativeTrimRows(items,lookup),{rows,suppress}=nativeMetalDrawers(items,lookup);
 includeSinkDrawers(items,lookup,rows,suppress);
 for(const it of items){
  if(it.module_type!=='blank'||suppress.has(it.item_id))continue;
  if(trim.has(it.item_id)){
   const row=trim.get(it.item_id);
   if(row)rows.push(row);
  }else{
   const row=blankNativeItem(it,lookup(it.body_variant_id),items,articles.get(it.item_id),reviews);
   const mounted=plan.parts.get(it.item_id)??[];
   if(mounted.length){
     row.blank.modus_components=mounted.map(({note,...part})=>part);
     row.production_note=[row.production_note,...mounted.map(m=>m.note)].filter(Boolean).join('\n');
   }
   const profile=profiles.get(it.item_id);
   if(profile){
    row.blank.kb_upper=nativeKB(profile);
    row.production_note=[row.production_note,profile.fit.note].filter(Boolean).join('\n');
   }
   rows.push(row);
  }
 }
 for(const [item] of reviews){
  if(rows.filter(row=>row.blank_item_id===item.item_id&&row.blank?.openings?.length===item.blank_cutouts.length).length!==1)
   throw Error('БАЗИС · не удалось передать вырезы детали «'+item.name+'».');
 }
 return rows;
}
import {routeIssue} from './hood-route.mjs';
globalThis.MF_BLANKS_NATIVE={assertApprovedOpenings,routeIssue,hardwareReadiness,retiredCornerBatten,fitSavedKitchenDrawers,fitSavedBlindHinges,fitSavedCornerStrips,fitSavedCornerPlinths,detachCornerPlinth,nativeLiraProfiles,alignSavedTrimReturns,fitSavedMezzanineBacks,assignCabinetBlocks,doorHardwareItems:nativeDoorHardware,rodItems:nativeRods,fittingItems:items=>[...nativeFittings(items),...nativeBaskets(items),...nativeDryers(items),...nativeHangers(items),...nativeTallCargo(items)],drawerItems:wardrobeHardware,hingeItems:items=>items.filter(it=>it.blank_axis==='front').flatMap(it=>{
 if(!isLoftFront(it))return [...nativeDoorHinges(it,items),...doorPush(it,items)];
 const {parts,issue}=planLoftHardware(it,items);
 const invalid=loftFragmentIssue(parts);
 if(invalid)throw Error(invalid);
 if(it.assistant_carcass.spec.kitchenModel)return parts;
 if(issue)throw Error(issue);
 return [...parts,...doorPush(it,items)];
}),footItems:nativeFeet,jointItems:nativeCarcassJoints,supportItems:nativeShelfSupports,hookItems:items=>items.filter(it=>it.module_type==='blank'&&it.blank_hook).flatMap(it=>Array.from({length:it.blank_hook.count??1},(_,i)=>hookNativeItem(it,i))),nativeItems,topTrimNativeItems,blankNativeItem};
