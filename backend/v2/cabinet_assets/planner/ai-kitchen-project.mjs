import {preferredFrame,fitSample} from './modus-templates.mjs';
import {buildCarcass} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {findAssistantCabinetPosition,prepareAssistantPlan,applyAssistantPlan,selectedCarcass,assistantStamp} from './assistant-model.mjs?v=20261211-corner-plinth';
import {boardFixingChoices,fitKitchenDatums,isBase,kitchenBodyRearGap,kitchenFields,kitchenFoot,kitchenFootHeight,kitchenModels,kitchenSpec} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {surroundLayout} from './wardrobe-surround.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {KITCHEN_PARAMETERS,sourceOffsets,sourceHasBack,sourceFrontProjection,upperWorktopTop,kitchenGroup,assembledWorktopMember,cornerReturnPlacement,cornerSpec,dimensionPatch,kitchenSettings,isKitchenModule,placementError,rotateXZ,cornerReveal,handleCorner,elevation,sourceProduction,productionParts,bounds} from './furniture-core.mjs';
import {defaultFixture,fixturePlans} from './worktop-fixtures.mjs';

import {vmud,upperOpeningMax,upperBlind,cornerDesign,cornerWidthRange,isCornerBodyBoard,isTall,resizeDetachedCorner,sceneCapacity} from './kitchen-workshop.mjs?v=20261211-compact-corner';
import {cabinetEnvelope,cabinetPlacementItems,resizedKitchenLayout} from './cabinet-actions.mjs?v=20261211-corner-plinth';
import tallCargo from './tall-cargo-kits.json' with {type:'json'};
import {cargoStorageFits} from './tall-cargo.mjs';
import {anchoredDimensions,connectedReturn,layoutJoints,resizeConnectedLayout,straightLayoutMembers} from './corner-layout.mjs?v=20261211-wall-gap';
import {kitchenRowSpace,kitchenWallGaps,widthObstacles,kitchenGapValues,withApplianceEnds} from './kitchen-row-space.mjs?v=20261211-wall-gap';
import {rowWalls,wallLength} from './wardrobe-row.mjs';
import {rearProjection,projectBackMount} from './panel-machining.mjs';
import {localPoint,worldPoint,resolveBlankBindings} from './blank-bindings.mjs';
import {fitKitchenTrims,putKitchenTrim,isKitchenPenal,sameKitchenTrim,kitchenTrimAnchorId,kitchenTrimDatums} from './kitchen-trims.mjs';
import {kitchenTopTrimPlans} from './kitchen-top-trims.mjs';
import {planKitchenRowAdjustment} from './kitchen-row-adjustment.mjs';
import {alignedPenalFields} from './penal-fronts.mjs?v=20261211-constructive-fixes';
import {kitchenLoftPosition,kitchenLoftSupport} from './kitchen-loft.mjs';
import {KITCHEN_OAK_FRONT,currentKitchenSetup,normalizeKitchenPlanning,projectKitchenFields,projectStockKitchen,stockMount} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
const defaults=()=>globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS;
export function materialRole(key,item){
 if(item.blank_front_frame||item.blank_shelf&&!item.blank_shelf.startsWith('board/'))return null;
 // A thin AvanTech floor must not be copied to the cabinet's per-part
 // overrides or inherited by a replacement kit with a different thickness.
 if(item.blank_thickness_mm===8&&/^drawer-\d+-\d+-bottom$/.test(key))return 'thinFloor';
 if(item.blank_thickness_mm===16&&(/^drawer-\d+-\d+-(bottom|rear)$/.test(key)||key.startsWith('sink-')))return 'drawer';
 const wood=/^drawer-(\d+)-(\d+)-(side-left|side-right|front)$/.exec(key);
 if(wood&&item.blank_thickness_mm===16&&item.assistant_carcass?.spec.drawerBanks?.[+wood[1]]?.faces?.[+wood[2]]?.system?.startsWith('ht-'))return 'drawer';
 if(key==='back'||key.startsWith('appliance-back-')||key==='mezz-back'&&item.blank_thickness_mm<=4||(item.blank_thickness_mm===3&&/^drawer-\d+-\d+-bottom$/.test(key)))return 'back';
 if(key==='plinth')return 'plinth';
 if(isCornerBodyBoard(item.assistant_carcass?.spec,key))return 'body';
 if(key==='corner-strip-edge-face')return 'front';
 return item.blank_axis==='front'?'front':'body';
}
export function resetDrawerFloorOverrides(target,spec,materials){
 if(!materials?.parts||!target)return;
 for(const previous of target.items){
  const key=previous.item_id.slice(target.metadata.group_id.length+1);
  const match=/^drawer-(\d+)-(\d+)-bottom$/.exec(key);
  if(!match||!materials.parts[key]||materials.parts[key]!==previous.body_variant_id)continue;
  const system=spec.drawerBanks?.[+match[1]]?.faces?.[+match[2]]?.system;
  if((previous.blank_thickness_mm===8)!==Boolean(system?.startsWith('av-77')))delete materials.parts[key];
 }
}
export function kitchenMaterials(current){
 const d=defaults(),saved=current?.metadata.spec.kitchenMaterials;
 const m=saved?structuredClone(saved):{body:d.body_variant_id,front:d.front_variant_id,parts:{}};
 if(!current)return m;
 const owned=current.items.map(i=>[i.item_id.slice(current.metadata.group_id.length+1),i]);
 if(!saved){
  for(const role of ['body','front']){
   const tally=new Map();for(const [key,it] of owned)if(materialRole(key,it)===role&&it.body_variant_id)tally.set(it.body_variant_id,(tally.get(it.body_variant_id)??0)+1);
   m[role]=[...tally].sort((a,b)=>b[1]-a[1])[0]?.[0]??m[role];
  }
 }
 for(const [key,it] of owned){
  const role=materialRole(key,it);
  if(role&&it.body_variant_id&&it.body_variant_id!==(m.parts[key]??m[role])){
   if(['body','front'].includes(role)||saved?.parts[key])m.parts[key]=it.body_variant_id;
  }
 }
 return m;
}

// An explicit whole-kitchen finish replaces per-front overrides in this project.
export function applyKitchenFacadeMaterial(adapter,front){
 const groups=new Map();
 let count=0;
 for(const it of adapter.items){
  const meta=it.assistant_carcass;
  if(!meta?.spec.kitchenModel)continue;
  if(!groups.has(meta.group_id))groups.set(meta.group_id,{meta,items:[],faces:new Set()});
  const group=groups.get(meta.group_id),key=it.item_id.slice(meta.group_id.length+1);
  group.items.push(it);
  if(it.blank_thickness_mm===18&&materialRole(key,it)==='front')group.faces.add(key);
 }
 for(const group of groups.values()){
  if(!group.faces.size)continue;
  const {meta,faces}=group,materials=kitchenMaterials({metadata:meta,items:group.items});
  materials.front=front;
  for(const key of faces)delete materials.parts[key];
  const spec={...meta.spec,kitchenMaterials:materials};
  if(spec.kitchenOverrides)spec.kitchenOverrides=spec.kitchenOverrides.filter(key=>key!=='front');
  group.meta={...meta,spec};
  count+=faces.size;
 }
 const next=adapter.items.map(it=>{
  const id=it.assistant_carcass?.group_id,group=groups.get(id);
  if(group?.faces.size){
   return {...it,assistant_carcass:group.meta,
    body_variant_id:group.faces.has(it.item_id.slice(id.length+1))?front:it.body_variant_id};
  }
  if(id||!kitchenGroup(it))return it;
  const source=sourceProduction(it);
  const parts=source?productionParts(it,{production:source})??[]:[];
  const faces=parts.filter(p=>p.type==='panel'&&p.role==='front'&&p.thickness===18&&!p.optical_material);
  if(!faces.length){
   if(source||it.bazis_file)return it;
   count++;
   return {...it,front_variant_id:front};
  }
  count+=faces.length;
  const recolored={...it,front_variant_id:front};
  if(it.part_materials){
   recolored.part_materials={...it.part_materials};
   for(const face of faces)delete recolored.part_materials[face.key];
  }
  return recolored;
 });
 if(!count)return 0;
 adapter.state.items=next;
 const p=adapter.state.kitchenParameters;
 if(p?.lowerHeight!=null)adapter.state.kitchenParameters={...p,frontMaterialId:front};
 return count;
}
// Each row is a connected set along the same rear datum and rotation.
// Height is deliberately absent so a previously edited neighbour can be realigned.
export function lowerMembers(items){
 return items.flatMap(item=>{
  const member=assembledWorktopMember(item,items),it=member??item,k=kitchenSettings(it,Boolean(member));
  if(!k)return [];
  const m=it.assistant_carcass,rot=it.rotation??0,p=rotateXZ(it.x,it.z,-rot);
  return [{id:m?.group_id??it.item_id,itemId:it.item_id,name:m?.name??it.name,rotation:rot,
   back:p.z-it.depth/2-k.rearServiceGapMm,lo:p.x-it.width/2,hi:p.x+it.width/2,
   height:it.height,topThickness:k.countertopThicknessMm,front:p.z+it.depth/2+(member?.assemblyFrontProjection??sourceFrontProjection(item))}];
 });
}
export function kitchenRow(members,id){
 const seed=members.find(c=>c.id===id);if(!seed)return [];
 const matches=members.filter(c=>c.rotation===seed.rotation&&Math.abs(c.back-seed.back)<=1);
 const found=new Set([seed]);
 for(const x of found)for(const y of matches)if(Math.abs(x.lo-y.hi)<=1||Math.abs(x.hi-y.lo)<=1)found.add(y);
 return [...found].sort((a,b)=>a.lo-b.lo);
}
// Batch on detached state. Keep each worktop's rear datum and the old cabinet ids.
export function applyKitchenParameters(adapter,parameters,existing){
 const planned=parameters.lowerHeight!=null,p=planned?normalizeKitchenPlanning(parameters):{...parameters};
 if(!['profile','surface','plinth'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=(k==='plinth'?300:200)&&Number.isInteger(2*p[k]))||
     !['module','overlay','sides','perimeter','quarter'].includes(p.back))throw Error('Проверьте параметры нижних корпусов.');
 if(!existing){adapter.state.kitchenParameters=p;adapter.notify();return;}
 const old=cabinetPlacementItems(adapter.items),byId=new Map(old.map(it=>[it.item_id,it]));
 const joints=layoutJoints(old,adapter.room).filter(j=>j.kind==='corner');
 const cornerIds=new Set(joints.flatMap(j=>[j.a,j.b]));
 const parts=splitPlinths(adapter.items),groups=new Map(),updated=new Map(),rebuilt=new Map();
 for(const it of parts){
  const g=it.assistant_carcass;
  if(g?.spec.kitchenModel&&(planned||g.spec.kitchenModel.startsWith('base-'))){
   if(!groups.has(g.group_id))groups.set(g.group_id,[]);
   groups.get(g.group_id).push(it);
  }
 }
 const specs=new Map();
 for(const [id,group] of groups){
  const meta=group[0].assistant_carcass,carrier=group.find(b=>b.countertopDepthMm!=null);
  const fields=kitchenFields(meta.spec.kitchenModel,meta.spec,adapter.state.kitchenShelfFixing,carrier?.countertopDepthMm);
  const checkWorktop=isBase(fields.id)&&cornerIds.has(id)&&carrier?.countertopEnabled!==false;
  try{
   let spec;
   if(planned){
    fields.materials=kitchenMaterials({metadata:meta,items:group});
    const next=plannedCabinetFields(adapter,fields,p,carrier);
    const cornerBlindPinned=cornerIds.has(id);
    spec=kitchenSpec({...next,cornerBlindPinned});
    if(checkWorktop&&next.handle!==fields.handle&&worktopFitFromSpec(spec).overhang<0){
     spec=kitchenSpec({...next,rearGap:fields.rearGap,cornerBlindPinned});
    }
   }else{
    spec=structuredClone(meta.spec);
    if(p.back!=='module'&&spec.back&&!spec.backThickness){
     const b=projectBackMount(p.back,p.backOffset);
     if(b)spec.backMount=b;else delete spec.backMount;
    }
    fitKitchenDatums(spec,carrier?.countertopDepthMm??spec.kitchenWorktop?.depth??600,p,null);
   }
   if(checkWorktop)validateCornerWorktopFit(worktopFitFromSpec(spec),fields,'Столешница');
   specs.set(id,spec);
  }catch(e){throw Error(meta.name+' · '+e.message);}
 }
 for(const source of old){
  if(source.assistant_carcass)continue;
  const k=kitchenSettings(source);
  if(!k){
   if(planned&&['lower','upper','tall'].includes(kitchenGroup(source)))updated.set(source.item_id,projectStockKitchen(source,p,adapter.room,id=>adapter.material(id),adapter.state.kitchenParameters??{}));
   continue;
  }
  const next=planned?projectStockKitchen(source,p,adapter.room,id=>adapter.material(id),adapter.state.kitchenParameters??{}):sourceOffsets(source,p);
  if(p.back!=='module'&&(next.kitchenFilling||sourceHasBack(next))){
   const b=stockMount(p,'lower');
   if(next.kitchenFilling){
    next.kitchenFilling={...next.kitchenFilling};
    if(b)next.kitchenFilling.backMount=b;else delete next.kitchenFilling.backMount;
   }else if(b)next.kitchenBackMount=b;else delete next.kitchenBackMount;
  }
  next.rearServiceGapMm=kitchenSettings(next).rearServiceGapMm;
  if(next.rearServiceGapMm<0||next.rearServiceGapMm>300)throw Error(next.name+' · проверьте глубину столешницы и отступ фасада.');
  updated.set(source.item_id,anchoredDimensions(source,next));
 }
 if(planned)for(const it of updated.values())if(it.module_type==='wall_cabinet'&&adapter.state.upperMountingRule==='worktop600')
  it.upper_mount_offset_mm=it.elevation_mm-upperWorktopTop(it,[...updated.values()])-600;
 for(const joint of joints){
  const root=specs.get(joint.a),mate=specs.get(joint.b),loose=updated.get(joint.b);
  if(root?.kitchenModel==='wall-corner'&&root.workshop.blindMode==='auto'&&(mate||loose)){
   const depth=mate?mate.depth+(vmud(root)?rearProjection(mate):0):loose.depth;
   const o=root.workshop;
   o.returnDepth=depth;o.returnProjection=mate?surroundLayout(mate).depth-depth:sourceFrontProjection(loose);
   o.blind=upperBlind({workshop:o,depth:root.depth});
   if(root.width-o.blind<300||root.width-o.blind>upperOpeningMax(o))throw Error('Проверьте ширину верхнего угла при глубине примыкания '+depth+' мм.');
   continue;
  }
  if(root?.kitchenModel!=='base-corner'||!mate&&!loose)continue;
  const depth=mate?.depth??loose.depth,projection=mate?worktopFitFromSpec(mate).projection:sourceFrontProjection(loose);
  const rear=mate?.kitchenWorktop.rearGap??loose.rearServiceGapMm;
  const blind=rear+depth+projection+cornerReveal(root);
  if(root.width-blind<300||root.width-blind>600)throw Error('Глубина примыкания оставляет дверной проём '+(root.width-blind)+' мм. Проверьте ширину угловой тумбы.');
  Object.assign(root.workshop,{blind,returnDepth:depth,returnProjection:projection});
 }
 for(const [id,spec] of specs){
  if(spec.kitchenModel==='wall-loft'){
   const host=kitchenLoftSupport(adapter,byId.get(id));
   if(host){
    const generated=specs.get(host.id),stock=updated.get(host.id);
    if(generated)spec.elevation=generated.elevation+generated.height;
    else if(stock)spec.elevation=stock.elevation_mm+stock.height;
   }
  }
  const source=byId.get(id),subset=groups.get(id).map(it=>placeGroupPart(it,source,{...source,x:0,z:0}));
  const temp=detachedAdapter(adapter,subset,subset[0].item_id);
  const m=spec.kitchenMaterials;
  const plan=prepareAssistantPlan(temp,{action:'update',spec},{cabinetName:source.assistant_carcass.name,rowPosition:{x:0,z:0,rotation:source.rotation,elevation_mm:spec.elevation},
   bodyMaterialId:m?.body,frontMaterialId:m?.front,metalMaterialId:m?.drawer});
  if(planned)applyKitchenFinishes(plan.next,id,m);
  const footprint=cabinetPlacementItems(plan.next)[0];
  rebuilt.set(id,{footprint,parts:plan.next});
  updated.set(id,anchoredDimensions(source,footprint));
 }
 const done=new Set();
 for(const joint of joints){
  if(done.has(joint.a)||!updated.has(joint.a))continue;
  const moves=resizeConnectedLayout(byId.get(joint.a),updated.get(joint.a),old,adapter.room,updated);
  for(const it of moves??[]){updated.set(it.item_id,it);done.add(it.item_id);}
 }
 const envelopes=old.map(it=>updated.get(it.item_id)??it);
 for(const it of updated.values()){const issue=placementError(it,envelopes,adapter.room);if(issue)throw Error(it.name+' · '+issue);}
 const next=parts.flatMap(it=>{
  const id=it.assistant_carcass?.group_id??it.item_id;
  if(rebuilt.has(id))return [];
  if(!updated.has(id))return [it];
  return [it.assistant_carcass?placeGroupPart(it,byId.get(id),updated.get(id)):updated.get(id)];
 });
 for(const [id,group] of rebuilt)for(const it of group.parts)next.push(placeGroupPart(it,group.footprint,updated.get(id)));
 const linked=planned?refitPlannedPenals(adapter,next,p):next;
 const result=fitKitchenTrims(resolveBlankBindings(joinPlinths(linked)),adapter.room);
 const invalidTopTrim=kitchenTopTrimPlans(result,adapter.room,p).find(({item})=>item.elevation_mm+item.height>adapter.room.height);
 if(invalidTopTrim)throw Error(invalidTopTrim.item.name+' выше потолка на '+(invalidTopTrim.item.elevation_mm+invalidTopTrim.item.height-adapter.room.height)+' мм. Уменьшите высоту.');
 for(const it of result){const error=adapter.validate(it,result);if(error)throw Error(it.name+' · '+error);}
 const issue=fixturePlans(result,adapter.room).find(f=>f.error);if(issue)throw Error(issue.error);
 adapter.state.items=result;adapter.state.kitchenParameters=p;adapter.notify();
}

// Recognise existing projects by geometry. Only a continuous, wall-to-wall run
// with actual fillers on both ends can safely absorb a change of measurement.
export function kitchenRoomAdjustment(adapter,room,preferred='right'){
 const {items,room:before}=adapter;
 if(before.width===room.width&&before.depth===room.depth)return null;
 const trims=items.filter(it=>it.kitchen_trim?.mount==='wall'&&!it.kitchen_trim.component&&it.kitchen_trim.part!==-1);
 if(trims.length<2)return null;
 const rotation=trims[0].rotation||0,wall=Object.keys(rowWalls).find(key=>rowWalls[key]===rotation);
 if(!wall)return null;
 const {span,cross,members}=kitchenRowSpace(items,before,wall,'base');
 if(!members.length||members.some((m,i)=>i&&m.start!==members[i-1].end))return null;
 const ids=new Set(members.map(m=>m.id));
 for(const tier of ['wall','mezzanine'])
  for(const m of kitchenRowSpace(items,before,wall,tier).members)ids.add(m.id);
 if(items.some(it=>kitchenTrimAnchorId(it)&&!ids.has(kitchenTrimAnchorId(it))||
   it.assistant_carcass?.spec.kitchenModel?.endsWith('-corner')||sourceProduction(it)?.corner))return null;
 const current={left:members[0].start,right:span-members.at(-1).end};
 for(const [side,edge] of [['left',members[0]],['right',members.at(-1)]]){
  const fitted=trims.filter(it=>it.kitchen_trim.side===side);
  if(!fitted.some(it=>it.kitchen_trim.cabinet_id===edge.id))return null;
  const sign=side==='left'?-1:1;
  if(fitted.some(it=>it.width!==current[side]||sign*localPoint(it,rotation).x+it.width/2!==span/2))return null;
 }
 const delta=wallLength(room,wall)-span,depth=(rotation%180?room.width:room.depth)-cross;
 const other=preferred==='right'?'left':'right';
 const next={...current};
 next[preferred]=Math.min(1200,Math.max(40,current[preferred]+delta));
 next[other]+=delta-(next[preferred]-current[preferred]);
 if(next[other]<40||next[other]>1200)
  return {error:'Для этой расстановки нужны два добора от 40 до 1200 мм. Проверьте замер или измените состав кухни.'};
 // The room origin is its centre. Keep offsets relative to the measured walls.
 const shift=worldPoint({x:next.left-current.left-delta/2,z:-depth/2},rotation);
 return {wall,ids,current,next,shift};
}

function moveFittedKitchen(items,{ids,next,shift}){
 const moved=items.map(it=>{
  if(!ids.has(kitchenTrimAnchorId(it)))return it;
  const trim=it.kitchen_trim;
  if(trim)return trim.mount==='wall'&&trim.width_mm!=null?
   {...it,kitchen_trim:{...trim,width_mm:next[trim.side]}}:it;
  const origin=it.assistant_carcass?.position??it;
  return placeGroupPart(it,origin,{...origin,x:origin.x+shift.x,z:origin.z+shift.z});
 });
 return resolveBlankBindings(moved);
}

export function refitKitchenAfterRoomChange(adapter,room,adjustment=kitchenRoomAdjustment(adapter,room)){
 if(adjustment?.error)throw Error(adjustment.error);
 const items=adjustment?moveFittedKitchen(adapter.items,adjustment):adapter.items;
 const settings=adapter.state.kitchenParameters;
 const resizeUpper=room.height!==adapter.room.height&&
    (settings?.upperLevelMode==='ceiling'||!settings?.upperLevelMode&&settings?.upperTop==='ceiling')&&
    items.some(it=>it.module_type==='wall_cabinet'||it.assistant_carcass?.spec.kitchenModel?.startsWith('wall-'));
 if(!adjustment&&!resizeUpper)return fitKitchenTrims(items,room);
 const draft=detachedAdapter(adapter,items,adapter.selected?.item_id);
 draft.state.room=room;
 if(resizeUpper)applyKitchenParameters(draft,settings,true);
 else{
  draft.state.items=fitKitchenTrims(items,room);
  for(const it of draft.items){
   const error=draft.validate(it,draft.items,{checkMaterial:false});
   if(error)throw Error(it.name+' · '+error);
  }
  const issue=fixturePlans(draft.items,room).find(f=>f.error);if(issue)throw Error(issue.error);
 }
 return draft.items;
}

export function fitKitchenRowAdjustment(adapter,settings){
 const plan=planKitchenRowAdjustment(adapter,settings);
 const parts=splitPlinths(adapter.items),replacements=new Map();
 const anchor=plan.placements.find(p=>p.id===plan.anchor).item;
 const separateLoft=anchor.assistant_carcass?.spec.kitchenModel==='wall-loft';
 const tier=settings.tier==='mezzanine'&&!separateLoft?'mezzanine':isKitchenPenal(anchor)?'tall':'body';
 const trim={cabinet_id:plan.anchor,side:settings.side,tier,mount:settings.mount,
   width_mm:settings.mount==='wall'?settings.width:null,height_mm:null,
   projection_mm:settings.mount==='overlay'?settings.projection:0,
   ...(tier==='tall'?{start:settings.start??'plinth',joints_mm:settings.joints??[]}:{} )};
 const oldTrim=parts.find(it=>it.kitchen_trim&&!it.kitchen_trim.component&&sameKitchenTrim(it.kitchen_trim,trim)&&(it.kitchen_trim.part??0)===0);
 for(const {item,id,width,newWidth,x,z} of plan.placements){
  if(width===newWidth&&x===item.x&&z===item.z)continue;
  const meta=item.assistant_carcass;
  if(!meta){
   const next={...dimensionPatch(item,{width:newWidth},adapter.room),x,z};
   const issue=adapter.validate(next,[next]);
   if(issue)throw Error(item.name+' · '+issue);
   replacements.set(id,[next]);
  }else if(width===newWidth){
   replacements.set(id,parts.filter(it=>it.assistant_carcass?.group_id===id).map(it=>placeGroupPart(it,item,{...item,x,z})));
  }else{
   const subset=parts.filter(it=>it.assistant_carcass?.group_id===id).map(it=>placeGroupPart(it,item,{...item,x:0,z:0}));
   const temp=detachedAdapter(adapter,subset,subset[0].item_id);
   const spec={...meta.spec,width:newWidth};
   const resized=prepareAssistantPlan(temp,{action:'update',spec},{cabinetName:meta.name,
    rowPosition:{x:0,z:0,rotation:item.rotation,elevation_mm:spec.elevation}});
   const footprint=cabinetPlacementItems(resized.next)[0];
   replacements.set(id,resized.next.map(it=>placeGroupPart(it,footprint,{...footprint,x,z})));
  }
 }
 let result=parts.filter(it=>!replacements.has(it.assistant_carcass?.group_id??it.item_id)&&
    !(it.kitchen_trim&&sameKitchenTrim(it.kitchen_trim,trim)));
 result.push(...[...replacements.values()].flat());
 result=fitKitchenTrims(resolveBlankBindings(joinPlinths(result)),adapter.room);
 if(settings.width){
  const draft=detachedAdapter(adapter,result,adapter.selected?.item_id);
  const style={blank_thickness_mm:settings.thickness};
  if(oldTrim&&oldTrim.blank_thickness_mm===settings.thickness){
   style.body_variant_id=oldTrim.body_variant_id;style.blank_edge_code=oldTrim.blank_edge_code;
   style.blank_edge_thickness_mm=oldTrim.blank_edge_thickness_mm;style.item_id=oldTrim.item_id;
  }
  result=putKitchenTrim(draft,trim,style).next;
 }
 if(!sceneCapacity(result))throw Error('Достигнут предел деталей и модулей проекта.');
 const changed=new Set([...replacements.values()].flat().map(i=>i.item_id));
 for(const it of result.filter(i=>changed.has(i.item_id))){
  const issue=adapter.validate(it,result);if(issue)throw Error(it.name+' · '+issue);
 }
 const issue=fixturePlans(result,adapter.room).find(f=>f.error);if(issue)throw Error(issue.error);
 return {...plan,result};
}

function applyKitchenFinishes(items,id,materials){
 for(const it of items){
  if(it.assistant_carcass?.group_id!==id)continue;
  const key=it.item_id.slice(id.length+1),role=materialRole(key,it);
  const rules=it.assistant_carcass.spec.workRules;
  if(materials.parts[key])it.body_variant_id=materials.parts[key];
  else if(rules?.rear?.material&&role==='back'&&!key.startsWith('drawer-')&&rules.rear.thickness===it.blank_thickness_mm)it.body_variant_id=rules.rear.material;
  else if(it.blank_thickness_mm!==8&&rules?.drawer?.bottom&&/^drawer-\d+-\d+-bottom$/.test(key)&&!it.assistant_carcass.spec.kitchenOverrides?.includes('drawers'))it.body_variant_id=rules.drawer.bottom;
  else if((it.blank_thickness_mm===18||role==='body'&&it.assistant_carcass.spec.thickness===16&&it.blank_thickness_mm===16)&&['body','front'].includes(role))it.body_variant_id=materials[role];
 }
}

export function plannedCabinetFields(adapter,fields,prefs,carrier){
 return projectKitchenFields(fields,prefs,adapter.room,{feet:kitchenFootHeight(fields),
  worktop:carrier?.countertopThicknessMm??38,previous:adapter.state.kitchenParameters});
}

function refitPlannedPenals(adapter,items,preferences){
 const draft=detachedAdapter(adapter,items,null);
 draft.state.kitchenParameters=preferences;
 const groups=new Map(items.flatMap(it=>{
  const g=it.assistant_carcass;
  return isTall(g?.spec.kitchenModel)?[[g.group_id,g]]:[];
 }));
 for(const [id,g] of groups){
  draft.select(draft.items.find(it=>it.assistant_carcass?.group_id===id)?.item_id);
  const current=selectedCarcass(draft);
  const fields=kitchenFields(g.spec.kitchenModel,g.spec);
  saveOneKitchen(draft,{current,fields});
 }
 return draft.items;
}

export function standardFields(adapter,id){
 const f=kitchenFields(id,null,adapter.state.kitchenShelfFixing),members=lowerMembers(adapter.items);
 const active=adapter.selected?.assistant_carcass?.group_id??adapter.selected?.item_id;
 const datum=(members.find(x=>x.id===active)??members.at(-1))?.height??820;
 if(isBase(id)){
  const parameters=adapter.state.kitchenParameters??KITCHEN_PARAMETERS;
  f.height=datum-kitchenFootHeight(f);f.handle='118124';
  f.autoPlinth=true;f.offsets={profile:parameters.profile,surface:parameters.surface,plinth:parameters.plinth};
  if(!['module','overlay'].includes(parameters.back))f.backMount=projectBackMount(parameters.back,parameters.backOffset);
 }
 else if(!isTall(id))f.elevation=datum+38+600;
 if(isTall(id))f.handle='none';
 if(id==='base-swing'&&active){
  const footprints=cabinetPlacementItems(adapter.items),selected=footprints.find(it=>it.item_id===active);
  const arm=selected&&connectedReturn(selected,footprints,adapter.room);
  if(arm){
   const previous=fieldsForGroup(adapter,active);
   if(previous?.id==='base-swing')Object.assign(f,{depth:previous.depth,worktopDepth:previous.worktopDepth,rearGap:previous.rearGap,handle:previous.handle,offsets:previous.offsets??f.offsets});
  }
 }
 f.materials=kitchenMaterials(null);
 f.materials.front=KITCHEN_OAK_FRONT;
 const prefs=currentKitchenSetup(adapter);
 if(id==='wall-corner'){
  Object.assign(f,{width:1000,depth:300,height:820,hinge:'18845',autoShelves:false,shelves:1});
  Object.assign(f.workshop,{cornerFinish:'vmud',blindMode:'auto'});
  if(!f.shelfFixing)f.shelfChoices=boardFixingChoices(f.shelfChoices,'confirmat');
 }
 const next=plannedCabinetFields(adapter,f,prefs?.lowerHeight==null?prefs:normalizeKitchenPlanning(prefs));
 if(id==='wall-corner'){
  resolveUpperCorner(adapter,next);
  const blind=next.workshop.blind;
  next.width=Math.min(1200,Math.max(blind+300,Math.min(next.width,blind+upperOpeningMax(next.workshop))));
 }else if(['wall-swing','wall-vitrine','wall-dryer'].includes(id)){
  const s=adapter.selected?.assistant_carcass?.spec;
  if(vmud(s)&&s.workshop.returnDepth!=null){
   next.depth=s.workshop.returnDepth-rearProjection({...next,back:true});
  }
  if(s?.kitchenModel==='wall-corner'&&prefs?.lowerHeight==null){next.height=s.height;next.elevation=s.elevation;}
 }
 if(id==='wall-vitrine'||id==='base-vitrine'){
  const sample=preferredFrame('kitchen');
  if(sample){
   try{
    const draft=structuredClone(next);
    const leaves=()=>buildCarcass(kitchenSpec(draft)).doors;
    // Inset fronts can have different finished dimensions from Z1.
    for(let i=0;i<2;i++){
     draft.hingeSettings=Object.fromEntries(leaves().map(d=>[d.key,fitSample(sample,d,['overlay','inset'])]));
    }
    const model=buildCarcass(kitchenSpec(draft));
    if(!model.hingeConflicts?.length)return draft;
   }catch{/* Leave the standard vitrine available. The picker flags Z1. */}
  }
 }
 return next;
}
export function kitchenCargoPlacement(adapter,fields,current=null,rowPosition=null){
 const {items,room}=adapter,floor=kitchenFootHeight(fields);
 const kit=tallCargo[fields.workshop.cargo],minimum=kit.openMin+36,maximum=Math.min(3000,room.height-floor);
 // Reserve the usual vertical footprint during click placement; the same
 // horizontal position is used when the height is then fitted to the row.
 const candidate={...fields,height:Math.min(maximum,Math.max(minimum,fields.height||2000)),workshop:{...fields.workshop,
  cargoMode:'center',...(fields.workshop.cargoFloor?{cargoAuto:true}:{})}};
 const owned=current?.metadata.group_id;
 const spec=kitchenSpec(candidate),box=surroundLayout(spec);
 const position=rowPosition??current?.metadata.position??findAssistantCabinetPosition(adapter,spec,box);
 const members=cabinetPlacementItems(items);
 const reference=fields.workshop.cargoAlign??'auto',rotation=position.rotation??0;
 const subject=cabinetEnvelope({group_id:'cargo-placement',name:'Пенал с выдвижной колонной',spec,position},undefined,box);
 const local=it=>rotateXZ(it.x,it.z,-rotation),anchor=local(subject);
 const rear=anchor.z-subject.depth/2,expected=rear-subject.assemblyWallOffset;
 const candidates=members.flatMap(it=>{
  const model=it.assistant_carcass?.spec.kitchenModel;
  const tall=isTall(model)||it.module_type==='tall_cabinet',wall=model?.startsWith('wall-')||it.module_type==='wall_cabinet';
  if(it.item_id===owned||(!tall&&!wall)||(it.rotation??0)!==rotation)return [];
  const at=local(it),peerRear=at.z-it.depth/2,peerDatum=peerRear-(it.assemblyWallOffset??0);
  const distance=Math.max(0,Math.abs(at.x-anchor.x)-(it.width+subject.width)/2);
  if(distance>1200||Math.min(Math.abs(rear-peerRear),Math.abs(expected-peerDatum))>80)return [];
  const top=elevation(it,room)+it.height-(it.assistant_carcass?.spec.surround?.cap?.height??0),height=Math.round(top-position.elevation_mm-floor);
  if(height<minimum||height>maximum||Math.abs(height+position.elevation_mm+floor-top)>.01)return [];
  const test={...subject,height:height+floor};
  if(placementError(test,members.filter(x=>x.item_id!==owned),room))return [];
  return [{id:it.item_id,name:it.name,height,top,distance,tall,x:at.x}];
 }).sort((a,b)=>a.distance-b.distance||Number(b.tall)-Number(a.tall)||
  Math.abs(a.height-fields.height)-Math.abs(b.height-fields.height)||a.x-b.x);
 const automatic=reference==='auto';
 const chosen=candidates.find(it=>it.id===(automatic?fields.workshop.cargoReference:reference))??(automatic?candidates[0]:null);
 const workshop={...fields.workshop};
 if(automatic&&chosen)workshop.cargoReference=chosen.id;
 else delete workshop.cargoReference;
 return {fields:{...fields,height:chosen?.height??fields.height,workshop},position,candidates,chosen};
}

// The references are whole cabinets, never the individual panels in a grouped carcass.
export function upperCornerTargets(adapter,current){
 const skip=current?.metadata?.group_id;
 return cabinetPlacementItems(adapter.items).flatMap(it=>{
  const g=it.assistant_carcass;
  if(it.item_id===skip||cornerSpec(it)||!(g?['wall-swing','wall-dryer','wall-vitrine'].includes(g.spec.kitchenModel):it.module_type==='wall_cabinet'))return [];
  const depth=g?.spec.depth??it.depth;
  const rear=g?rearProjection(g.spec):0;
  return [{id:it.item_id,name:g?.name??it.name,depth,projection:g?it.depth-depth:sourceFrontProjection(it),
   bodyDepth:depth+rear,faceOffset:g?it.depth-depth-rear:sourceFrontProjection(it),rotation:it.rotation??0,it}];
 });
}
// Match in the corner's local axes. A parallel cabinet can set the side depth,
// but only the facing row on the chosen return can set the second fascia.
export function resolveUpperCorner(adapter,f,current=null,rowPosition=null){
 const targets=upperCornerTargets(adapter,current),o=f.workshop;
 if(!vmud(f))return alignUpperCorner(f,targets);
 // Only the envelope participates in matching. A provisional door width must
 // never reject the neighbour that would make the actual door fit.
 const probe={kitchenModel:f.id,kitchenStandard:2,workshop:{...o},thickness:18,front:{swing:f.swing},
  width:f.width||1000,height:f.height,depth:f.depth,elevation:f.elevation,back:true,backThickness:f.backThickness,backMount:f.backMount};
 const locate=()=>{
  const box=surroundLayout(probe);
  let position=rowPosition??current?.metadata.position;
  if(!position){
   try{position=findAssistantCabinetPosition(adapter,probe,box);}catch{return null;}
  }
  const root=cabinetEnvelope({spec:probe,group_id:'turn',position:{...position,elevation_mm:f.elevation}},undefined,box);
  return current?anchoredDimensions(cabinetEnvelope(current.metadata),root):root;
 };
 const peers=targets.filter(t=>Math.abs(elevation(t.it,adapter.room)-f.elevation)<.6);
 const root=locate(),rot=root?.rotation??0,sign=f.swing==='left'?1:-1;
 const delta=(it,base)=>rotateXZ(it.x-base.x,it.z-base.z,-rot);
 const nearest=fn=>peers.map(t=>[t,fn(t)]).filter(([,gap])=>gap>=-.6).sort((a,b)=>a[1]-b[1])[0]?.[0];
 const main=root&&nearest(({it,rotation})=>{
  const d=delta(it,root);
  if(rotation===rot&&Math.abs(d.z+(root.depth-it.depth)/2)<.6)return sign*d.x-(root.width+it.width)/2;
 });
 if(main){
  o.wallReference=main.id;f.depth=probe.depth=main.depth;
 }else delete o.wallReference;
 const turn=main?locate():root;
 const arm=turn&&nearest(({it,rotation})=>{
  const p=cornerReturnPlacement(turn,it);
  if(!p||rotation!==p.rotation)return;
  const d=delta(it,p);
  if(Math.abs(d.x)<.6)return d.z;
 });
 if(arm)o.returnReference=arm.id;
 else if(o.returnReference){
  delete o.returnReference;delete o.returnDepth;delete o.returnProjection;
 }
 return alignUpperCorner(f,targets);
}
export function alignUpperCorner(f,targets){
 const o=f.workshop,main=targets.find(t=>t.id===o.wallReference),arm=targets.find(t=>t.id===o.returnReference);
 if(main)f.depth=main.depth;
 if(arm){
  o.returnDepth=vmud(f)?arm.bodyDepth:arm.depth;
  o.returnProjection=vmud(f)?arm.faceOffset:arm.projection;
 }else if(o.returnDepth==null)o.returnProjection=vmud(f)?18:main?.projection??18;
 o.blind=vmud(f)&&o.returnDepth==null?303+18+50:upperBlind(f);
 return f;
}
export function tallAlignmentTargets(adapter,current=null,position=null){
 const {items,room}=adapter,at=position??current?.metadata.position;
 const rotation=at?.rotation??0,anchor=at?localPoint(at,rotation).x:0;
 const top=[],seen=new Set();
 for(const it of items){
  const g=it.assistant_carcass;
  if(g?!g.spec.kitchenModel?.startsWith('wall-'):it.module_type!=='wall_cabinet')continue;
  const id=g?.group_id??it.item_id;
  if(seen.has(id))continue;
  seen.add(id);
  const d=kitchenTrimDatums(it,'left',items,room);
  top.push({id,name:g?.name??it.name,top:d.top,rotation:d.rotation,x:d.x+(g?.spec.width??it.width)/2});
 }
 const wall=-(rotation%180?room.width:room.depth)/2;
 const front=lowerMembers(items).filter(m=>m.rotation===rotation).map(m=>({...m,x:(m.lo+m.hi)/2,fromWall:m.front-wall}));
 const nearest=(a,b)=>Number(b.rotation===rotation)-Number(a.rotation===rotation)||Math.abs(a.x-anchor)-Math.abs(b.x-anchor);
 return {top:top.sort(nearest),front:front.sort(nearest)};
}

function sideDepthForFront(spec,target){
 const box=surroundLayout(spec);
 // Size in whole millimetres. Keep any fractional clearance behind the back.
 const depth=Math.floor(target.fromWall-box.frontProjection+box.minZ+spec.depth/2+.00001);
 if(depth<200||depth>1200)throw Error('Для этой линии фасадов нужна глубина '+depth+' мм. Выберите тумбу у той же стены.');
 return depth;
}

export function alignedTallSize(fields,targets){
 const refs=fields.tallAlignment;
 if(!refs)return fields;
 const result={...fields};
 const upper=targets.top.find(t=>t.id===refs.top),lower=targets.front.find(t=>t.id===refs.front);
 if(upper){
  result.height=upper.top-kitchenFootHeight(fields);
  if(!Number.isInteger(result.height)||result.height<200||result.height>3000)
   throw Error('Высота корпуса по выбранному шкафу '+result.height+' мм. Проверьте опоры и высоту верхнего шкафа.');
 }
 if(lower){
  result.wallFlush=true;
  result.depth=sideDepthForFront(kitchenSpec(result),lower);
 }
 return result;
}

export function alignTallFields(fields,targets,axis,id){
 if(!isTall(fields.id)||!['top','front'].includes(axis)||!targets[axis].some(t=>t.id===id))
  throw Error('Выберите шкаф для выравнивания пенала.');
 const next={...fields,workshop:structuredClone(fields.workshop),tallAlignment:{...fields.tallAlignment,[axis]:id}};
 if(axis==='top'){
  // A chosen roof supersedes automatic cargo height or an appliance's door reference.
  if(fields.id==='tall-cargo'){
   next.workshop.cargoAlign='manual';delete next.workshop.cargoReference;
  }
  const link=next.workshop.alignment;
  if(link?.upper){
   delete link.upper;delete link.upperTop;
   if(!link.lower)delete next.workshop.alignment;
  }
 }
 const result=alignedTallSize(next,targets);
 kitchenSpec(result);
 return result;
}

// Keep the kitchen front line while extending an adjacent tall cabinet's sides to the wall.
function flushTallCabinet(adapter,spec,position){
 const rotation=position.rotation??0,at=rotateXZ(position.x,position.z,-rotation);
 const box=surroundLayout(spec),rear=-(rotation%180?adapter.room.width:adapter.room.depth)/2;
 if(spec.kitchenTallAlignment?.front){
  const target=tallAlignmentTargets(adapter,null,position).front.find(t=>t.id===spec.kitchenTallAlignment.front);
  if(!target)return null;
  const depth=sideDepthForFront(spec,target);
  const next={...spec,kitchenWallFlush:true,depth},fitted=surroundLayout(next);
  const xyz=rotateXZ(at.x,target.front-depth/2-fitted.frontProjection+fitted.centerZ,rotation);
  return {spec:next,position:{...position,...xyz,elevation_mm:spec.elevation}};
 }
 if(Math.abs(at.z-box.depth/2-rear)>120)return null;
 const neighbour=lowerMembers(adapter.items).find(it=>it.rotation===rotation&&Math.abs(it.back-rear)<=1.01&&
  Math.min(Math.abs(it.lo-at.x-box.width/2),Math.abs(it.hi-at.x+box.width/2))<=1.01);
 if(!neighbour)return null;
 if(spec.kitchenSample==='pantry'){
  // Keep the tested back and slide clearances. Move the rigid unit to the row face.
  const xyz=rotateXZ(at.x,neighbour.front-box.depth/2,rotation);
  return {spec,position:{...position,...xyz,elevation_mm:spec.elevation}};
 }
 const next={...spec,kitchenWallFlush:true};
 if(next.back&&!next.backMount)next.backMount=projectBackMount('perimeter');
 const provisional=surroundLayout(next);
 next.depth=Math.floor(neighbour.front-rear-(provisional.maxZ-spec.depth/2));
 const fitted=surroundLayout(next);
 const xyz=rotateXZ(at.x-box.width/2+fitted.width/2,rear+next.depth/2+fitted.centerZ,rotation);
 return {spec:next,position:{...position,...xyz,elevation_mm:spec.elevation}};
}

import {kitchenSamples} from './kitchen-samples.mjs';
function nextKitchenName(items,modelId,key,hf=false,single=null,hk=false){
 const stem=hk?'Верхний шкаф Blum HK top':single?'Верхний шкаф Blum '+single.family+(['HS','HL'].includes(single.family)?' top':''):hf?'Складной шкаф HF top':kitchenSamples[key]?.title??kitchenModels.find(model=>model.id===modelId).name;
 const used=new Set(items.map(item=>item.assistant_carcass?.name?.replace(/^ИИ · /u,'')));
 let index=1;
 while(used.has(stem+' '+index))index++;
 return stem+' '+index;
}
export function assignWorktop(items,id,fields,material){
 const part=fields.id==='base-dishwasher'?'dishwasher-face':'bottom';
 const it=items.find(v=>v.item_id===id+':'+part&&v.assistant_carcass?.spec.kitchenModel===fields.id);
 if(!it||!isBase(fields.id)||it.countertopEnabled===false||!material.variant_id||
    !(Number(material.thickness)===(it.countertopThicknessMm??38)&&Number(material.width)>=fields.worktopDepth&&
      Number(material.length)-20>=fields.width))
  throw Error('Размеры столешницы изменились. Подберите формат заново.');
 it.countertopMaterialId=material.variant_id;
 it.countertopStockLengthMm=Number(material.length);
}
function saveOneKitchen(adapter,{fields,current=null,replaceSource=null,heightIds=[],materialRoles=[],wholeKitchen=false,projectFixing=null,fixture,stamp,rowPosition,worktopChoice}){
 if(stamp!==undefined&&stamp!==assistantStamp(adapter))throw Error('Проект изменился. Откройте карточку шкафа заново.');
 const original=adapter.selected?.item_id,state={...adapter.state,items:structuredClone(adapter.items)};
 if(replaceSource){
  if(replaceSource.item_id!==original||!state.items.some(p=>p.item_id===original&&p.kitchenFilling?.kind?.startsWith('drawers-')))
   throw Error('Выберите исходную тумбу с шуфлядами.');
  state.items=state.items.filter(it=>it.item_id!==original);
  rowPosition={x:replaceSource.x,z:replaceSource.z,elevation_mm:0,rotation:replaceSource.rotation};
  fixture=replaceSource.worktop_fixture;
 }
 let selected=original;
 const draft=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(it=>it.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
 const owned=current?.metadata.group_id;
 if(owned&&adapter.selected?.assistant_carcass?.group_id!==owned)throw Error('Выбран другой шкаф. Откройте его карточку.');
 function apply(spec,update,name,fit,requestedPosition){
  const m=spec.kitchenMaterials??kitchenMaterials(null);
  const target=selectedCarcassIfUpdating(update);
  if(!update&&!replaceSource)name=nextKitchenName(draft.items,spec.kitchenModel,spec.kitchenSample,spec.kitchenHF,spec.kitchenSingle,spec.kitchenHK);
  if(isTall(spec.kitchenModel)){
   const box=surroundLayout(spec);
   const fitAt=requestedPosition??target?.metadata.position??findAssistantCabinetPosition(draft,spec,box);
   // Don't reselect a neighbour when the user detaches the front or edits only the top.
   const refs=spec.kitchenTallAlignment,previous=target?.metadata.spec;
   const keepDepth=previous&&!refs?.front&&(refs?.top||previous.kitchenTallAlignment?.front||
    (spec.kitchenWallFlush&&spec.depth!==previous.depth));
   const flush=keepDepth?null:flushTallCabinet(draft,spec,fitAt);
   if(flush){spec=flush.spec;requestedPosition=flush.position;}
  }
  resetDrawerFloorOverrides(target,spec,m);
  const plan=prepareAssistantPlan(draft,{action:update?'update':'create',spec},{cabinetName:replaceSource?.name??name??target?.metadata.name,
   ...(replaceSource&&!update?{id:replaceSource.item_id}:{}),
   rowPosition:requestedPosition,defaultMaterial:m.body,bodyMaterialId:m.body,frontMaterialId:m.front,metalMaterialId:m.drawer,
   backMaterialId:spec.backThickness?(m.parts.back??m.body):undefined});
  const gid=plan.items[0].assistant_carcass.group_id;
  const segments=splitPlinths(plan.next);
  if(draft.state.kitchenParameters?.lowerHeight!=null||spec.kitchenMaterials?.front===KITCHEN_OAK_FRONT)applyKitchenFinishes(segments,gid,m);
  for(const it of segments){
   if(it.assistant_carcass?.group_id!==gid)continue;
   const key=it.item_id.slice(gid.length+1),role=materialRole(key,it);
   if(role&&m.parts[key])it.body_variant_id=m.parts[key];
   else if(isCornerBodyBoard(spec,key)||key==='corner-strip-edge-face')it.body_variant_id=m[role];
   else if(['back','plinth'].includes(role)){
    const previous=target?.items.find(p=>p.item_id===it.item_id);
    if(previous&&!target.metadata.spec.kitchenMaterials?.parts?.[key]&&previous.blank_thickness_mm===it.blank_thickness_mm&&!(role==='back'&&(spec.workRules?.rear?.material||spec.workRules?.drawer?.bottom)))it.body_variant_id=previous.body_variant_id;
   }
   if(isBase(spec.kitchenModel)&&draft.state.countertopSettings?.joint&&
      key===(spec.kitchenModel==='base-dishwasher'?'dishwasher-face':'bottom'))
    it.countertopJoint=draft.state.countertopSettings.joint;
   if(key==='bottom'&&spec.kitchenModel==='tall-fridge'){
    const previous=target?.items.find(p=>p.item_id===it.item_id)?.appliance_details;
    if(previous)it.appliance_details=structuredClone(previous);
   }
   if(key==='bottom'&&(['base-sink','base-oven','base-drawer-unit'].includes(spec.kitchenModel)||spec.kitchenModel==='base-corner'&&spec.workshop?.sink)){
    if(replaceSource&&!update){
     for(const property of ['countertopMaterialId','countertopEnabled','countertopThicknessMm','countertopStockLengthMm','countertopJoint','production_note'])
      if(replaceSource[property]!=null)it[property]=replaceSource[property];
    }
    const kind=spec.kitchenModel==='base-oven'?'hob':spec.kitchenModel==='base-drawer-unit'?null:'sink';
    // A compact oven may be narrower than the stock hob. Do not invent
    // a cutout or shrink a real fitting previously chosen by the user.
    const suggested=!update&&kind?defaultFixture(kind):it.worktop_fixture;
    const sink=fit!==undefined?fit:!update&&kind==='hob'&&suggested.width>it.width?null:suggested;
    if(sink)it.worktop_fixture={...sink};else delete it.worktop_fixture;
   }
  }
  plan.next=joinPlinths(segments);
  if(spec.kitchenModel==='wall-loft'&&kitchenTopTrimPlans(plan.next,draft.room,draft.state.kitchenParameters)
   .some(({item})=>item.elevation_mm+item.height>draft.room.height))throw Error('Над антресолью недостаточно места под карниз. Уменьшите высоту.');
  applyAssistantPlan(draft,plan);return gid;
 }
 function selectedCarcassIfUpdating(id){
  if(!id)return null;
  draft.select(draft.items.find(it=>it.assistant_carcass?.group_id===id)?.item_id);
  return selectedCarcass(draft);
 }
 if(fields.id==='wall-corner'&&fields.workshop.cornerFinish){
  fields=resolveUpperCorner(draft,structuredClone(fields),current,rowPosition);
  if(vmud(fields)&&!Number.isInteger(fields.workshop.returnDepth))throw Error('Укажите глубину следующего верхнего шкафа в разделе «Размеры».');
 }
 if(fields.tallAlignment)fields=alignedTallSize(fields,tallAlignmentTargets(draft,current,rowPosition));
 const input=projectFixing?{...fields,shelfFixing:projectFixing,dryerFixings:Array(5).fill(projectFixing),shelfChoices:boardFixingChoices(fields.shelfChoices,projectFixing)}:fields;
 const cargo=input.id==='tall-cargo'?kitchenCargoPlacement(draft,input,current,rowPosition):null;
 if(cargo&&!owned)rowPosition=cargo.position;
 const activeFields=cargo?.fields??(input.id==='tall-appliance'&&input.workshop.alignment?
  alignedPenalFields(input,draft.items,kitchenFootHeight(input),owned):input);
 const activeSpec=kitchenSpec(activeFields);
 if(activeFields.id==='wall-loft'&&!owned&&(!(activeFields.hk||activeFields.hf||activeFields.single)||activeFields.loftHost))rowPosition=kitchenLoftPosition(draft,activeFields.loftHost,activeSpec);
 const active=apply(activeSpec,owned,current?.metadata.name,fixture,owned&&replaceSource?undefined:rowPosition),activeItem=selected;
 if(worktopChoice)assignWorktop(draft.items,active,fields,worktopChoice);
 const datum=isBase(fields.id)?fields.height+kitchenFootHeight(fields):null;
 const targets=new Set(heightIds.filter(id=>id!==active));
 const kitchenGroups=new Map(draft.items.filter(p=>p.assistant_carcass?.spec.kitchenModel).map(p=>[p.assistant_carcass.group_id,p.assistant_carcass]));
 for(const [id,meta] of kitchenGroups){
  const fixShelves=Boolean(projectFixing&&!meta.spec.kitchenSample&&meta.spec.kitchenModel!=='base-sink');
  // Only propagate sheet choices to cabinets built from the same thickness.
  const roles=wholeKitchen?materialRoles.filter(role=>role!=='body'||meta.spec.thickness===activeSpec.thickness):[];
  const changeFinish=roles.length>0;
  if(id===active||!(targets.has(id)||changeFinish||fixShelves))continue;
  const c=selectedCarcassIfUpdating(id),materials=kitchenMaterials(c);
  if(changeFinish)for(const role of roles)materials[role]=fields.materials[role];
  const spec={...meta.spec,kitchenMaterials:materials};
  let rebuiltShelves=false;
  if(fixShelves){
   spec.kitchenShelfFixing=projectFixing;
   const before=spec.shelfChoices?.[0]??Array(spec.shelves).fill('board/95388');
   const after=boardFixingChoices(before,projectFixing);
   rebuiltShelves=after.some((v,i)=>v!==before[i]);
   if(rebuiltShelves)spec.shelfChoices=[after];
   if(spec.kitchenDryer?.side){
    const d=spec.kitchenDryer;
    if((d.fixings??Array(d.count).fill('95388')).some(code=>code!==projectFixing)){
     spec.kitchenDryer={...d,fixings:Array(d.count).fill(projectFixing)};
     if(projectFixing==='95388')delete spec.kitchenDryer.fixings;
     rebuiltShelves=true;
    }
   }
  }
  const resize=targets.delete(id);
  if(resize||rebuiltShelves||changeFinish&&roles.includes('drawer')&&!materials.drawer&&(spec.drawerBanks?.length||spec.sinkDrawer)){
   if(resize)spec.height=datum-(spec.feet.heightMm??kitchenFoot(spec.feet.article).height);
   apply(spec,id,meta.name);
  }else{
   const metadata={...meta,spec};
   draft.state.items=draft.items.map(it=>{
    if(it.assistant_carcass?.group_id!==id)return it;
    const key=it.item_id.slice(id.length+1),role=materialRole(key,it);
    return {...it,assistant_carcass:metadata,body_variant_id:changeFinish&&roles.includes(role)?materials.parts[key]??materials[role]:it.body_variant_id};
   });
  }
 }
 for(let i=0;i<draft.items.length;i++){
  const item=draft.items[i];if(!targets.has(item.item_id)||!kitchenSettings(item))continue;
  const next=dimensionPatch(item,{height:datum},draft.room);draft.items[i]=next;
  const err=draft.validate(next,draft.items);if(err)throw Error(item.name+' · '+err);
 }
 if(owned&&datum!=null&&state.kitchenParameters?.lowerHeight==null&&(!state.upperMountingRule||state.upperMountingRule==='worktop600')){
  const before=lowerMembers(adapter.items),after=new Map(lowerMembers(draft.items).map(p=>[p.id,p]));
  const shifted=new Map();
  for(const [id] of kitchenGroups){
   const m=draft.items.find(it=>it.assistant_carcass?.group_id===id)?.assistant_carcass;
   if(!m?.spec.kitchenModel?.startsWith('wall-'))continue;
   const {rotation,x,z}=m.position,pos=rotateXZ(x,z,-rotation),width=m.spec.width;
   const back=pos.z-surroundLayout(m.spec).depth/2;
   const below=before.filter(c=>c.rotation===rotation&&Math.abs(c.back-back)<=1&&c.lo<pos.x+width/2-1&&c.hi>pos.x-width/2+1);
   if(!below.length)continue;
   const mount=members=>Math.max(...members.map(c=>c.height+c.topThickness))+600;
   const old=mount(below),next=mount(below.map(c=>after.get(c.id)??c));
   if(old!==m.position.elevation_mm||old===next)continue;
   shifted.set(id,{delta:next-old,meta:{...m,spec:{...m.spec,elevation:next},position:{...m.position,elevation_mm:next}}});
  }
  if(shifted.size){
   draft.state.items=draft.items.map(it=>{
    const change=shifted.get(it.assistant_carcass?.group_id);
    return change?{...it,elevation_mm:it.elevation_mm+change.delta,assistant_carcass:change.meta}:it;
   });
   for(const it of draft.items)if(shifted.has(it.assistant_carcass?.group_id)){
    const error=draft.validate(it,draft.items);if(error)throw Error(it.name+' · '+error);
   }
  }
 }
 if(activeSpec.kitchenModel.startsWith('wall-')){
  const targets=upperCornerTargets(draft);
  for(const [id,meta] of kitchenGroups){
   const o=meta.spec.workshop;
   if(id===active||meta.spec.kitchenModel!=='wall-corner'||!o.cornerFinish)continue;
   const linked=layoutJoints(cabinetPlacementItems(draft.items),draft.room).find(j=>j.kind==='corner'&&j.a===id&&j.b===active);
   const f=kitchenFields('wall-corner',meta.spec);
   if(vmud(f)){
    const installed=draft.items.find(it=>it.assistant_carcass?.group_id===id).assistant_carcass;
    resolveUpperCorner(draft,f,{metadata:installed});
    if(!f.workshop.returnDepth||![f.workshop.returnReference,f.workshop.wallReference].includes(active))continue;
   }else if(!linked&&o.wallReference!==active&&o.returnReference!==active)continue;
   if(linked&&o.blindMode==='auto')f.workshop.returnReference=active;
   const next=kitchenSpec(alignUpperCorner(f,targets));
   if(next.depth!==meta.spec.depth||JSON.stringify(o)!==JSON.stringify(next.workshop))apply(next,id,meta.name);
  }
 }
 const linked=new Map(draft.items.filter(it=>it.assistant_carcass?.spec.workshop?.alignment).map(it=>[it.assistant_carcass.group_id,it.assistant_carcass]));
 for(const [id,meta] of linked){
  if(id===active)continue;
  const alignment=meta.spec.workshop.alignment;
  const watched=[alignment.lower,alignment.upper].filter(Boolean);
  const changed=watched.some(key=>{
   const snapshot=items=>items.filter(p=>(p.assistant_carcass?.group_id??p.item_id)===key)
    .map(p=>[p.item_id,p.elevation_mm,p.width,p.height,p.bazis_id]);
   return JSON.stringify(snapshot(adapter.items))!==JSON.stringify(snapshot(draft.items));
  });
  if(!changed)continue;
  const linkedFields=kitchenFields('tall-appliance',meta.spec),next=alignedPenalFields(linkedFields,draft.items,kitchenFootHeight(linkedFields),id);
  apply(kitchenSpec(next),id,meta.name);
 }
 // Update the linked column when a neighbouring kitchen cabinet changes.
 // A link that has no fitting reference keeps the last valid cabinet height.
 for(const [id,meta] of kitchenGroups){
  const align=meta.spec.workshop?.cargoAlign;
  if(id===active||!align||align==='manual'||align!=='auto'&&align!==active)continue;
  const selected=selectedCarcassIfUpdating(id);
  const fields=kitchenFields('tall-cargo',selected.metadata.spec);
  const fitted=kitchenCargoPlacement(draft,fields,selected);
  if(!fitted.chosen||fitted.fields.height===fields.height)continue;
  if(!fields.workshop.cargoAuto&&fields.workshop.cargoMode!=='center'&&
     !cargoStorageFits(fitted.fields.height,18,fields.workshop.cargo,fields.workshop.cargoMode,fields.workshop.cargoFloor))
   continue;
  apply(kitchenSpec(fitted.fields),id,meta.name);
 }
 // Follow the two explicit datums independently, including a moved upper row.
 // A removed target never silently switches the tower to another neighbour.
 for(const [id,meta] of kitchenGroups){
  const refs=meta.spec.kitchenTallAlignment;
  if(!refs||id===active)continue;
  const before=tallAlignmentTargets(adapter,null,meta.position),after=tallAlignmentTargets(draft,null,meta.position);
  const changed=['top','front'].some(axis=>{
   const value=targets=>targets[axis].find(t=>t.id===refs[axis])?.[axis];
   return refs[axis]&&value(after)!=null&&value(after)!==value(before);
  });
  if(!changed)continue;
  const selected=selectedCarcassIfUpdating(id),s=selected.metadata.spec;
  const next=alignedTallSize(kitchenFields(s.kitchenModel,s),after);
  apply(kitchenSpec(next),id,meta.name);
 }
 const recolored=wholeKitchen&&materialRoles.includes('front')&&applyKitchenFacadeMaterial(draft,fields.materials.front);
 const issue=fixturePlans(draft.items,draft.room).find(f=>f.error);if(issue)throw Error(issue.error);
 adapter.state.items=draft.items;
 if(recolored)adapter.state.kitchenParameters=draft.state.kitchenParameters;
 if(projectFixing)adapter.state.kitchenShelfFixing=projectFixing;
 adapter.select(activeItem);adapter.notify();return active;
}

// A return is identified by its closed fronts and touching sides, including in an older saved scene.
function connectedCorner(adapter,id){
 const members=cabinetPlacementItems(adapter.items);
 return layoutJoints(members,adapter.room).find(j=>j.kind==='corner'&&(j.a===id||j.b===id));
}
function fieldsForGroup(adapter,id){
 const parts=adapter.items.filter(p=>p.assistant_carcass?.group_id===id);
 const s=parts[0]?.assistant_carcass.spec;
 if(!s?.kitchenModel)return null;
 return kitchenFields(s.kitchenModel,s,adapter.state.kitchenShelfFixing,parts.find(p=>p.countertopDepthMm!=null)?.countertopDepthMm);
}
export function cornerReturnFields(adapter,corner){
 const joint=connectedCorner(adapter,corner);
 const fields=joint&&joint.a===corner?fieldsForGroup(adapter,joint.b):null;
 if(joint&&!fields)return {library:true};
 return {id:joint?.b??null,fields:fields??standardFields(adapter,'base-swing'),worktopEnabled:cornerWorktopEnabled(adapter,joint?.b)};
}

// The new module and the saved module must measure the same opening. Use
// the actual placement envelope (including fillers), not a sum of widths.
// Wall openings delimit the usable row only at the elevation of the opening.
export function previewKitchenSpace(adapter,current,spec,box,replace=null){
 const {room}=adapter,old=current?.metadata;
 const members=cabinetPlacementItems(adapter.items.filter(it=>!it.kitchen_trim));
 const source=old?members.find(it=>it.item_id===old.group_id):replace;
 let position=old?.position??replace;
 if(!position){
  try{position=findAssistantCabinetPosition(adapter,spec,box);}
  catch{
   position=findAssistantCabinetPosition(adapter,spec,{...box,width:Math.min(100,box.width)});
   const delta=rotateXZ((box.width-Math.min(100,box.width))/2,0,position.rotation);
   position={...position,x:position.x+delta.x,z:position.z+delta.z};
  }
 }
 const original={x:position.x,z:position.z,rotation:position.rotation??0,elevation_mm:spec.elevation};
 const target=cabinetEnvelope({spec,group_id:source?.item_id??'measuring',position:original},spec.kitchenWorktop?.depth,box);
 const it=source?anchoredDimensions(source,target):target;
 const moved=old&&source&&(isBase(spec.kitchenModel)||spec.kitchenModel.startsWith('wall-'))?resizedKitchenLayout(source,target,members,room):null;
 const row=moved?.filter(p=>p.rotation===it.rotation)??[it];
 const previousRow=source?members.filter(p=>row.some(r=>r.item_id===p.item_id)):row;
 const projected=new Map(members.map(p=>[p.item_id,p]));
 for(const p of moved??[it])projected.set(p.item_id,p);
 const measured=unit=>withApplianceEnds(unit,adapter.items);
 const peers=[...projected.values()].map(measured),margins=adapter.state.kitchenRowMargins;
 const roomForWidth=kitchenGapValues(room,measured(it),peers,margins,{row:row.map(measured),original:previousRow.map(measured)});
 const gaps=row.length===1?roomForWidth:kitchenGapValues(room,measured(it),peers,margins,{original:[measured(source??it)]});
 const after=cornerSpec(target)?.side==='right'?roomForWidth.left:roomForWidth.right;
 return {...gaps,after,available:Math.floor(spec.width+after+.001)};
}

export function previewKitchenWallGaps(adapter,current,spec,box,returnFields){
 const {room}=adapter,meta=current.metadata;
 const members=cabinetPlacementItems(adapter.items.filter(it=>!it.kitchen_trim));
 const source=members.find(it=>it.item_id===meta.group_id);
 if(!source)return [];
 const target=cabinetEnvelope({...meta,spec},spec.kitchenWorktop?.depth,box);
 const joints=layoutJoints(members.map(it=>{
  const id=it.assistant_carcass?.spec.kitchenModel;
  return id?.startsWith('wall-')?{...it,module_type:'wall_cabinet'}:isTall(id)?{...it,module_type:'tall_cabinet'}:it;
 }),room);
 const editedReturn=joints.find(j=>j.kind==='corner'&&j.a===source.item_id);
 const arm=editedReturn&&members.find(it=>it.item_id===editedReturn.b);
 let returnTarget;
 if(returnFields){
  const returnMeta=arm?.assistant_carcass??{group_id:'return-width-preview',position:{x:0,z:0,elevation_mm:0,rotation:0}};
  const returnSpec=kitchenSpec(returnFields);
  returnTarget=cabinetEnvelope({...returnMeta,spec:returnSpec},returnSpec.kitchenWorktop?.depth);
 }
 const resized=returnTarget?resizeConnectedLayout(source,target,members,room,arm?new Map([[arm.item_id,returnTarget]]):undefined):
     (isBase(spec.kitchenModel)||spec.kitchenModel.startsWith('wall-'))?resizedKitchenLayout(source,target,members,room):null;
 const projected=new Map(members.map(it=>[it.item_id,it]));
 for(const it of resized??[anchoredDimensions(source,target)])projected.set(it.item_id,it);
 const ids=new Set((resized??[target]).map(it=>it.item_id));
 let corner=joints.find(j=>j.kind==='corner'&&ids.has(j.a)&&ids.has(j.b));
 if(returnTarget&&!arm){
  const placed=cornerReturnPlacement(projected.get(source.item_id),returnTarget);
  if(placed){projected.set(placed.item_id,placed);corner={a:source.item_id,b:placed.item_id};}
 }
 const measured=unit=>withApplianceEnds(unit,adapter.items);
 for(const [key,unit] of projected)projected.set(key,measured(unit));
 const saved=new Map(members.map(it=>[it.item_id,measured(it)])),features=widthObstacles(room);
 return (corner?[corner.a,corner.b]:[source.item_id]).map(id=>{
  const row=straightLayoutMembers(id,joints);
  const subjects=resized?row:new Set([id]);
  const obstacles=[...features,...members.filter(it=>!ids.has(it.item_id)&&!subjects.has(it.item_id)).map(it=>({...bounds(measured(it),room),name:it.name}))];
  return kitchenWallGaps(room,projected.get(id),[...row].map(member=>projected.get(member)),{
   original:[...subjects].map(member=>saved.get(member)).filter(Boolean),subjects:[...subjects].map(member=>projected.get(member)),obstacles
  });
 });
}
function cornerWorktopEnabled(adapter,id){
 return adapter.items.find(p=>p.item_id===id+':bottom')?.countertopEnabled!==false;
}
export function cornerWorktopFit(fields,requestedOverhang=0){
 return worktopFitFromSpec(kitchenSpec({...fields,shelves:0,shelfChoices:[]}),requestedOverhang);
}
// Never spend the service void without showing the new wall datum.
export function magicFitChoices(f,fit){
 const rear=kitchenBodyRearGap(f),delta=fit.depth-f.depth,top=f.worktopDepth??600;
 const choices=[],size=fit.width+' × '+fit.height+' × '+fit.depth+' мм';
 const choice=(gap,depth)=>{
  const fields={...fit,rearGap:gap,worktopDepth:depth};
  const {overhang}=cornerWorktopFit({...f,...fields,workshop:{...f.workshop,magicCorner:null}});
  if(overhang<0)return;
  choices.push({fields,label:size+' · столешница '+depth+' · сзади '+gap+' · свес '+overhang+' мм'});
 };
 if(delta>0&&rear>=delta)choice(rear-delta,top);
 if(top+delta<=1200)choice(rear,top+delta);
 return choices;
}
// Corner depth edits use the same wall datum on both legs. The front
// allowance includes the closed door (600 top / 510 side / 50 rear).
// Apply only to an explicit edit, never when loading an existing project.
export const CORNER_REAR_GAP=50;
export function setCornerDepth(fields,key,value,{rear=CORNER_REAR_GAP,front=40}={}){
 fields[key]=value;
 if(!Number.isInteger(value)||value<100||!Number.isFinite(rear+front))return;
 if(key==='worktopDepth')fields.depth=Math.floor(value-rear-front);
 else fields.worktopDepth=Math.ceil(value+rear+front);
 fields.rearGap=rear;
 fields.kitchenOverrides=[...new Set([...(fields.kitchenOverrides??[]),'depth','worktopDepth'])];
}
// A shallower return shortens the blind panel. Keep the overall width
// where possible, moving only as far as the 300–600 mm door opening needs.
export function cornerWidthForReturn(root,mate,width=root.width){
 const {min,max}=cornerWidthRange(blindFromReturn(root,mate));
 return Math.min(max,Math.max(min,width));
}
function worktopFitFromSpec(spec,requestedOverhang=0){
 const {depth:worktopDepth,rearGap}=spec.kitchenWorktop;
 const projection=Math.max(spec.kitchenModel==='base-oven'?18:0,surroundLayout(spec).frontProjection);
 const front=rearGap+spec.depth+projection;
 const maxBodyDepth=Math.floor(worktopDepth-rearGap-projection-requestedOverhang);
 return {front,projection,rearGap,worktopDepth,overhang:worktopDepth-front,maxBodyDepth,bodyDepth:spec.depth};
}
function validateCornerWorktop(fields,previous,label){
 validateCornerWorktopFit(cornerWorktopFit(fields),previous,label);
}
function validateCornerWorktopFit(next,previous,label){
 if(next.overhang>=0)return;
 // Let an existing project keep its old dimensions when an unrelated property is edited.
 const before=previous&&cornerWorktopFit(previous);
 if(before&&before.worktopDepth===next.worktopDepth&&before.front===next.front&&before.bodyDepth===next.bodyDepth&&before.rearGap===next.rearGap)return;
 throw Error(label+' не доходит до закрытого фасада на '+Number((-next.overhang).toFixed(2))+' мм. Уменьшите глубину корпуса или задний отступ либо увеличьте столешницу.');
}
// Measure perpendicular to the row from the back of the worktop to the closed door.
export function returnFrontFromWall(fields){
 return cornerWorktopFit(fields).front;
}
export function blindFromReturn(corner,mate){
 return returnFrontFromWall(mate)+cornerReveal(cornerDesign(corner));
}
export function fitCornerOpening(fields,blind,mate){
 const opening=fields.width-blind;
 if(!Number.isFinite(blind)||blind<150||blind>900)throw Error('Глухая часть угла должна быть 150–900 мм.');
 const {min,max}=cornerWidthRange(blind);
 if(opening<300||opening>600)throw Error('Глухая часть '+blind+' мм, проём двери '+opening+' мм. При текущем примыкании задайте ширину корпуса от '+min+' до '+max+' мм.');
 const workshop={...fields.workshop,blind};
 if(mate){
  workshop.returnDepth=mate.depth;
  workshop.returnProjection=returnFrontFromWall(mate)-kitchenBodyRearGap(mate)-mate.depth;
 }
 return {...fields,workshop};
}

export function detachedAdapter(adapter,items,selectedId){
 const state={...adapter.state,items};
 let selected=selectedId;
 return new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
}
function rebuildCornerStrips(adapter,items,group,spec){
 const draft=detachedAdapter(adapter,items,group+':corner-strip-edge-face'),current=selectedCarcass(draft);
 const materials=kitchenMaterials(current),original=new Map(current.items.map(it=>[it.item_id,it]));
 const {next}=prepareAssistantPlan(draft,{action:'update',spec},{cabinetName:current.metadata.name,bodyMaterialId:materials.body,frontMaterialId:materials.front});
 for(const it of next){
  const kept=original.get(it.item_id);
  if(!kept)continue;
  it.body_variant_id=kept.body_variant_id;
  if(kept.blank_machining)it.blank_machining=kept.blank_machining;
  const error=draft.validate(it,next);if(error)throw Error(error);
 }
 return next;
}
// Rebuild the old single-strip joint on its original body datum and move only the touching return.
export function fitSavedCornerStrips(items,room,bridge){
 const warnings=[];
 const candidates=items.filter(it=>{
  const g=it.assistant_carcass;
  return g&&it.item_id===g.group_id+':corner-strip-edge-face'&&[4,5].includes(g.spec.kitchenStandard)&&handleCorner(g.spec);
 });
 for(const candidate of candidates){
  try{
   const {spec:old,group_id:id}=candidate.assistant_carcass,spec=structuredClone(old);
   const worktopDepth=items.find(it=>it.item_id===id+':bottom')?.countertopDepthMm;
   if(spec.kitchenWorktop&&Number.isFinite(worktopDepth))spec.kitchenWorktop.depth=worktopDepth;
   spec.kitchenStandard=6;
   const members=cabinetPlacementItems(items),joint=layoutJoints(members,room).find(j=>j.kind==='corner'&&j.a===id);
   if(joint){
    const mate=members.find(it=>it.item_id===joint.b);
    spec.workshop.blind+=cornerReveal(spec)-cornerReveal(old);
    spec.workshop.returnDepth=mate.assistant_carcass?.spec.depth??mate.depth;
    spec.workshop.returnProjection=mate.assemblyFrontProjection??sourceFrontProjection(mate);
   }
   const next=rebuildCornerStrips({state:{room},bridge},items,id,spec);
   items.splice(0,items.length,...next);
  }catch(error){warnings.push(candidate.assistant_carcass.name+' · '+error.message);}
 }
 return {updated:candidates.length-warnings.length,warnings};
}
// A catalogue fragment has no questionnaire fields. Measure its installed side in the corner's coordinates.
export function fitSourceCornerStrips(adapter,items,changed){
 const sources=changed.filter(it=>!it.assistant_carcass&&isKitchenModule(it));
 if(!sources.length||!items.some(it=>it.assistant_carcass?.spec.kitchenStandard===6||vmud(it.assistant_carcass?.spec)))return items;
 const previous=cabinetPlacementItems(adapter.items),oldJoints=layoutJoints(previous,adapter.room);
 for(const source of sources){
  const members=cabinetPlacementItems(items),mate=members.find(p=>p.item_id===source.item_id);
  const live=layoutJoints(members,adapter.room).find(j=>j.kind==='corner'&&j.b===mate.item_id);
  const old=previous.find(p=>p.item_id===mate.item_id);
  const resized=old&&(old.depth!==mate.depth||old.width!==mate.width||sourceFrontProjection(old)!==sourceFrontProjection(mate));
  const joint=live||(resized&&oldJoints.find(j=>j.kind==='corner'&&j.b===mate.item_id));
  const root=joint&&members.find(p=>p.item_id===joint.a),s=root?.assistant_carcass?.spec;
  if(vmud(s)){
   if(live)items=refitJoinedCorner(adapter,items,root.item_id);
   continue;
  }
  if(s?.kitchenStandard!==6||!handleCorner(s))continue;
  const sign=s.front.swing==='left'?1:-1,at=rotateXZ(mate.x-root.x,mate.z-root.z,-root.rotation);
  if(mate.rotation!==(root.rotation+(sign>0?270:90))%360||
     Math.abs(at.z+root.assemblyCenter.z-mate.width/2-s.depth/2-s.thickness-cornerReveal(s))>.6)continue;
  const projection=sourceFrontProjection(mate);
  const blind=Math.round((s.width/2+sign*(at.x+root.assemblyCenter.x)+mate.depth/2+projection+cornerReveal(s))*2)/2;
  if(s.workshop.blind===blind&&s.workshop.returnDepth===mate.depth&&s.workshop.returnProjection===projection)continue;
  items=rebuildCornerStrips(adapter,items,root.item_id,{...s,workshop:{...s.workshop,blind,returnDepth:mate.depth,returnProjection:projection}});
 }
 return items;
}
export function placeGroupPart(item,source,target){
 if(!source||!target)return item;
 const turn=(target.rotation-source.rotation+360)%360;
 if(!turn&&source.x===target.x&&source.z===target.z)return item;
 const delta=rotateXZ(item.x-source.x,item.z-source.z,turn);
 const result={...item,x:target.x+delta.x,z:target.z+delta.z,rotation:((item.rotation||0)+turn)%360};
 if(item.assistant_carcass){
  const m=item.assistant_carcass;
  result.assistant_carcass={...m,position:{...m.position,x:target.x,z:target.z,rotation:target.rotation}};
 }
 return result;
}
// Build both cabinets before testing the room. An intermediate full-depth body must not block a valid shallow corner.
function saveCornerPair(adapter,options,corner,cornerFields,mate,mateFields){
 const before=cabinetPlacementItems(adapter.items),old=new Map(before.map(p=>[p.item_id,p]));
 const parts=splitPlinths(adapter.items);
 const replacements=new Map(),rebuilt=new Map();
 function build(id,fields,fixture){
  const subset=id?parts.filter(p=>p.assistant_carcass?.group_id===id):[];
  const scratch=detachedAdapter(adapter,subset,subset[0]?.item_id);
  // Size the group independently of its old position against a wall.
  const source=id?old.get(id):null;
  if(source)scratch.state.items=subset.map(p=>placeGroupPart(p,source,{...source,x:0,z:0}));
  const current=id?selectedCarcass(scratch):null;
  const gid=saveOneKitchen(scratch,{current,fields,fixture,rowPosition:{x:0,z:0,rotation:source?.rotation??0,elevation_mm:source?.assistant_carcass?.position.elevation_mm??0}});
  const footprint=cabinetPlacementItems(scratch.items)[0];
  rebuilt.set(gid,{parts:scratch.items,footprint});
  replacements.set(gid,source?{...footprint,x:source.x,z:source.z}:footprint);
  return gid;
 }
 const selected=options.current.metadata.group_id;
 build(corner,cornerFields,selected===corner?options.fixture:undefined);
 const joined=build(mate,mateFields,selected===mate?options.fixture:undefined);
 const placed=resizeConnectedLayout(old.get(corner),replacements.get(corner),before,adapter.room,replacements);
 const targets=new Map(placed.map(p=>[p.item_id,p]));
 if(!mate){
  const first=cornerReturnPlacement(targets.get(corner),replacements.get(joined));
  if(!first)throw Error('Боковина примыкающей тумбы не достаёт до фальшпланки.');
  targets.set(joined,first);
 }
 const envelopes=[...before.filter(p=>!targets.has(p.item_id)),...targets.values()];
 for(const value of targets.values()){const problem=placementError(value,envelopes,adapter.room);if(problem)throw Error(value.name+' · '+problem);}
 // Keep the new cabinet name unique in the real project, including after several corner additions.
 if(!mate){
  const name=nextKitchenName(parts,mateFields.id);
  for(const part of rebuilt.get(joined).parts){
   const previous=part.assistant_carcass.name;
   if(part.name?.startsWith(previous+' · '))part.name=name+part.name.slice(previous.length);
   part.assistant_carcass={...part.assistant_carcass,name};
  }
 }
 const next=parts.flatMap(p=>{
  const id=p.assistant_carcass?.group_id??p.item_id;
  return rebuilt.has(id)?[]:placeGroupPart(p,old.get(id),targets.get(id));
 });
 for(const [id,group] of rebuilt)for(const p of group.parts)next.push(placeGroupPart(p,group.footprint,targets.get(id)));
 const result=fitKitchenTrims(resolveBlankBindings(joinPlinths(next)),adapter.room);
 if(!sceneCapacity(result))throw Error('В проекте поддерживается до 100 деталей и модулей.');
 for(const p of result){const error=adapter.validate(p,result);if(error)throw Error(p.name+' · '+error);}
 const issue=fixturePlans(result,adapter.room).find(f=>f.error);if(issue)throw Error(issue.error);
 if(options.worktopChoice)assignWorktop(result,selected,selected===corner?cornerFields:mateFields,options.worktopChoice);
 const draft=detachedAdapter(adapter,result,result.find(p=>p.assistant_carcass?.group_id===selected).item_id);
 if(options.heightIds?.length||options.wholeKitchen||options.projectFixing)
  saveOneKitchen(draft,{...options,current:selectedCarcass(draft),stamp:undefined,fields:selected===corner?cornerFields:mateFields});
 adapter.state.items=draft.items;
 if(options.projectFixing)adapter.state.kitchenShelfFixing=options.projectFixing;
 adapter.select(draft.selected.item_id);adapter.notify();return selected;
}
// Refit a newly snapped pair from its two real bodies before publishing the edit.
export function refitJoinedCorner(adapter,items,member){
 const draft=detachedAdapter(adapter,items,items.find(it=>it.assistant_carcass?.group_id===member)?.item_id);
 const joint=connectedCorner(draft,member);
 if(!joint)return items;
 const root=fieldsForGroup(draft,joint.a),mate=fieldsForGroup(draft,joint.b);
 if(vmud(root)){
  const s=items.find(it=>it.assistant_carcass?.group_id===joint.a).assistant_carcass.spec;
  root.workshop.returnReference=joint.b;
  const next=kitchenSpec(alignUpperCorner(root,upperCornerTargets(draft)));
  if(JSON.stringify(s.workshop)===JSON.stringify(next.workshop))return items;
  return rebuildCornerStrips(adapter,items,joint.a,{...s,workshop:next.workshop});
 }
 if(root?.id!=='base-corner')return items;
 if(!mate){
  const source=items.find(it=>it.item_id===joint.b);
  return source?fitSourceCornerStrips(adapter,items,[source]):items;
 }
 const blind=blindFromReturn(root,mate);
 if(root.workshop.blind===blind&&root.workshop.returnDepth===mate.depth&&
   root.workshop.returnProjection===returnFrontFromWall(mate)-kitchenBodyRearGap(mate)-mate.depth)return items;
 draft.select(items.find(it=>it.assistant_carcass?.group_id===joint.a).item_id);
 saveCornerPair(draft,{current:selectedCarcass(draft)},joint.a,fitCornerOpening(root,blind,mate),joint.b,mate);
 return draft.items;
}
export function saveKitchen(adapter,options){
 const {current,returnFields,stamp}=options;
 let {fields}=options;
 if(!current){
  if(fields.id==='base-corner'&&options.replaceSource?.countertopEnabled!==false)validateCornerWorktop(fields,null,'Основная столешница');
  if(!isBase(fields.id)||!adapter.items.some(it=>it.assistant_carcass?.spec.kitchenModel==='base-corner'))return saveOneKitchen(adapter,options);
  const draft=detachedAdapter(adapter,adapter.items,adapter.selected?.item_id);
  const created=saveOneKitchen(draft,options);
  const members=cabinetPlacementItems(draft.items),added=members.find(it=>it.item_id===created);
  if(connectedReturn(added,members,draft.room)&&cornerWorktopEnabled(draft,created))validateCornerWorktop(fields,null,'Примыкающая столешница');
  adapter.state.items=refitJoinedCorner(draft,draft.items,created);
  adapter.select(draft.selected.item_id);adapter.notify();return created;
 }
 if(stamp&&stamp!==assistantStamp(adapter))throw Error('Проект изменился. Откройте карточку шкафа ещё раз.');
 const id=current.metadata.group_id;
 if(adapter.selected?.assistant_carcass?.group_id!==id)throw Error('Выбран другой шкаф. Откройте его карточку.');
 const joined=fields.id==='base-corner'?cornerReturnFields(adapter,id):null;
 if(joined?.library)fields={...fields,cornerBlindPinned:true};
 else if(joined&&!joined.id&&!returnFields)fields=resizeDetachedCorner(fields,current.metadata.spec.width);
 const previous=fieldsForGroup(adapter,id);
 const mainWorktop=fields.id==='base-corner'&&cornerWorktopEnabled(adapter,id);
 if(joined&&(returnFields||fields.swing===current.metadata.spec.front.swing)){
  const mate=returnFields??(joined.id?joined.fields:null);
  if(returnFields&&joined.library)throw Error('Размеры библиотечного модуля задаются в его собственной карточке.');
  if(returnFields&&joined.worktopEnabled)validateCornerWorktop(returnFields,joined.id?joined.fields:null,'Примыкающая столешница');
  if(mate){
   const blind=blindFromReturn(fields,mate);
   const fitted=fitCornerOpening(fields,blind,mate);
   if(mainWorktop)validateCornerWorktop(fitted,previous,'Основная столешница');
   return saveCornerPair(adapter,options,id,fitted,joined.id,mate);
  }
 }
 if(mainWorktop)validateCornerWorktop(fields,previous,'Основная столешница');
 if(isBase(fields.id)&&fields.id!=='base-corner'&&previous){
  if(previous.depth!==fields.depth||previous.worktopDepth!==fields.worktopDepth||previous.rearGap!==fields.rearGap||previous.handle!==fields.handle){
   const members=cabinetPlacementItems(adapter.items),edited=members.find(it=>it.item_id===id);
   if(connectedReturn(edited,members,adapter.room)&&cornerWorktopEnabled(adapter,id))validateCornerWorktop(fields,previous,'Примыкающая столешница');
   const joint=connectedCorner(adapter,id),root=joint?.b===id?fieldsForGroup(adapter,joint.a):null;
   if(root?.id==='base-corner'){
    if(options.linkCornerDepth)root.width=cornerWidthForReturn(root,fields);
    const blind=blindFromReturn(root,fields);
    if(blind!==root.workshop.blind||root.workshop.returnDepth!==fields.depth||previous.handle!==fields.handle)
     return saveCornerPair(adapter,options,joint.a,fitCornerOpening(root,blind,fields),id,fields);
   }
  }
 }
 return saveOneKitchen(adapter,{...options,fields});
}
