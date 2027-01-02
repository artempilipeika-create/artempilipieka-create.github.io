// A gesture proposes an entire connected row. No panel or project record is
// edited until all cabinets, their hardware and their joints have been fitted.
import {cabinetPlacementItems} from './wardrobe-surround.mjs';
import {localPoint,worldPoint,resolveBlankBindings} from './blank-bindings.mjs';
import {cornerSpec,dimensionPatch,elevation,kitchenGroup,kitchenSettings,sourceProduction} from './furniture-core.mjs';
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {detachedAdapter,placeGroupPart,refitJoinedCorner,saveKitchen,kitchenMaterials} from './ai-kitchen-project.mjs';
import {prepareAssistantPlan,selectedCarcass} from './assistant-model.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs';
import {fitKitchenTrims,kitchenTrimDatums} from './kitchen-trims.mjs';
import {fixturePlans} from './worktop-fixtures.mjs';
import {kitchenGapValues} from './kitchen-row-space.mjs';
import {layoutJoints} from './corner-layout.mjs';
import {sceneCapacity,upperOpeningMax} from './kitchen-workshop.mjs';
import {pulloutWidths,setBasketWidth,selectedBasket,basketForWidth,basketProduct,basketChange,compatibleBasketWidths} from './kitchen-baskets.mjs';

import {liftWidths,liftFamily,liftSummary} from './aventos-module.mjs';

const equipment=new Map([
 ['base-dishwasher',{key:'dishwasher',steps:[450,600]}],
 ['base-oven',{key:'oven',steps:[600]}],
 ['base-cargo',{key:'cargo',steps:pulloutWidths('base-cargo')}],
 ['base-geo',{key:'geo',steps:pulloutWidths('base-geo')}]
]);
export const kitchenEquipment=model=>equipment.get(model);

// Each catalogue width needs a usable pointer interval. A 150/151 pair
// otherwise occupies less than one pixel when the whole kitchen is visible.
export function kitchenKitDragWidth(steps,start,pixels,unit){
 const sign=Math.sign(pixels),distance=Math.abs(pixels);
 const choices=steps.filter(w=>(w-start)*sign>0);
 if(sign<0)choices.reverse();
 let width=start,threshold=5;
 for(const w of choices){
  if(width!==start){
   const mid=Math.abs((w+width)/2-start)*unit;
   threshold=Math.max(threshold+12,mid-(Math.abs(w-width)===1?2:0));
  }
  if(distance<threshold)break;
  width=w;
 }
 return width;
}

// Both the arrows and + must select the very same SKU and front datum.
export function sizeKitchenKit(f,key){
 if(['cargo','geo','sinkGeo','basket'].includes(key))setBasketWidth(f,f.width);
 const basket=selectedBasket(f);
 const required=key==='dishwasher'||key==='oven'?550:key==='sinkGeo'?basket.depth+18:key==='geo'&&basket.depth>510?550:0;
 if(required>f.depth){
  f.rearGap-=required-f.depth;
  if(f.rearGap<0)throw Error('Для глубины '+required+' мм не хватает '+(-f.rearGap)+' мм за фасадом.');
  f.depth=required;
 }
}

const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function layer(it){
 const model=it.assistant_carcass?.spec.kitchenModel;
 if(!model)return it.assistant_carcass||it.kitchen_trim?null:kitchenGroup(it);
 return model==='wall-loft'?'loft':model.startsWith('wall-')?'upper':model.startsWith('tall-')?'tall':'lower';
}
function limits(adapter,it,parts,lock,active){
 const s=it.assistant_carcass?.spec,model=s?.kitchenModel,p=sourceProduction(it);
 const template=!s&&adapter.bridge?.template?.(it);
 const bounds=template?.limits?.w;
 let min=Math.max(200,bounds?.[0]??(s?200:300)),max=Math.min(1200,bounds?.[1]??1200);
 const corner=model?.endsWith('-corner')||p?.corner;
 const unknownSource=it.bazis_id&&(!p||!template||p.source_sha256!==it.bazis_sha256||
   template.source_sha256!==it.bazis_sha256||template.source_file!==it.bazis_file);
 // A kit may be resized explicitly, never used to supply an arbitrary
 // part of another cabinet's delta. A corner always anchors the other leg.
 const special=active&&!it.bazis_id&&!lock?.width&&!parts.some(t=>t.draft_execution)&&it.bazis_resize!==false;
 const kit=!special?null:model==='base-basket'?{steps:compatibleBasketWidths(s.kitchenBasket)}:kitchenEquipment(model);
 if(kit?.steps.length>1){
  const steps=kit.steps;
  return {steps,min:steps[0],max:steps.at(-1),fixed:false,reason:'',positionLocked:!!lock?.position};
 }
 if(special&&corner&&s?.workshop&&!s.workshop.magicCorner){
  const cornerSide=cornerSpec(it)?.side,blind=s.workshop.blind;
  if(cornerSide&&Number.isFinite(blind)){
   min=Math.ceil(blind+300);max=Math.min(max,Math.floor(blind+upperOpeningMax(s.workshop)));
   return {cornerSide,min,max,fixed:min>=max,reason:'',positionLocked:!!lock?.position};
  }
 }
 const pantry=model==='tall-storage'&&s?.kitchenSample==='pantry'&&active;
 const microwave=s?.kitchenSample==='microwave';
 if(pantry){min=Math.max(450,min);max=Math.min(max,600);}
 if(s?.kitchenSample==='drawer-doors')min=Math.max(min,450);
 const fixedKit=microwave||unknownSource||parts.some(t=>t.draft_execution)||it.bazis_resize===false||template?.resize===false||
   p?.constraints?.fixed_width_mm||p?.dishwasher||p?.cargo||p?.pullout_dryer||p?.carcass?.type==='oven_fixed_niche'||
   p?.modern?.filling==='dryer'||p?.upper?.filling==='dryer'||p?.dryer||p?.wall_special?.fixed_native||
   ['dryer','cargo'].includes(it.kitchenFilling?.kind)||s?.kitchenHood||s?.kitchenVent||s?.kitchenBasket||
   s?.kitchenDryer||s?.drawerBanks?.some(b=>b?.faces?.some(f=>f?.dryer))||
   model&&!pantry&&!['base-swing','base-sink','base-vitrine','base-drawer-unit','wall-swing','wall-vitrine','wall-loft'].includes(model);
 const range=liftWidths(s);
 if(range){min=Math.max(min,range.min);max=Math.min(max,range.max);}
 const fixture=parts.find(t=>t.worktop_fixture)?.worktop_fixture;
 if(fixture)min=Math.max(min,fixture.width+2*Math.abs(fixture.offset_x??0));
 if(model==='base-sink')min=Math.max(min,s?.sinkDrawer?600:500);
 if(model==='base-drawer-unit')min=Math.max(min,400);
 if(model==='wall-loft'&&s.surround?.upper?.leaves===2)min=Math.max(min,326);
 if(p?.doors?.length===1||template?.front?.kind==='doors'&&template.front.count===1)max=Math.min(max,600);
 const reason=lock?.width?'Ширина закреплена. Снимите замок.':
   corner?'Для угла задайте размеры в карточке шкафа.':
   microwave?'Ширина шкафа под СВЧ 600 мм. Стрелки перемещают шкаф.':
   layer(it)==='tall'&&!pantry?'Пенал сохраняет ширину.':
   unknownSource?'Проверьте исходный модуль БАЗИС.':
   fixedKit||min>=max?'Ширину задаёт комплект. Измените его в карточке модуля.':'';
 // Existing compatible non-standard widths can always be retained.
 return {min:reason?it.width:Math.min(it.width,min),max:reason?it.width:Math.max(it.width,max),
  fixed:Boolean(reason),reason,positionLocked:Boolean(lock?.position||corner||parts.some(t=>t.draft_execution))};
}
function member(adapter,item,parts,locks,active=false){
 const {x,z,height,depth,width,rotation=0,item_id:id}=item;
 const p=localPoint(item,rotation),offset=item.assemblyWallOffset??kitchenSettings(item)?.rearServiceGapMm??0;
 return {id,item,x,z,height,depth,width,rotation,elevation:elevation(item,adapter.room),
   back:p.z-depth/2-offset,front:p.z+depth/2,axis:p.z,start:p.x-width/2,end:p.x+width/2,
   ...limits(adapter,item,parts,locks.get(id),active)};
}

// Use the real cabinet envelopes, not panel centres. An open gap, another
// elevation or a turn ends this run. Fixed appliances can be translated
// between adjacent donors but never get narrower or wider.
function discover(adapter,item,locks){
 const id=owner(item);
 if(!id||!layer(item))return null;
 const all=cabinetPlacementItems(adapter.items),unit=all.find(i=>i.item_id===id);
 if(!unit||!layer(unit))return null;
 const tier=layer(unit),byId=new Map();
 for(const part of adapter.items){
  const key=owner(part);
  if(!byId.has(key))byId.set(key,[]);
  byId.get(key).push(part);
 }
 const seed=member(adapter,unit,byId.get(id),locks,true);
 const candidates=all.filter(it=>it!==unit&&(it.rotation||0)===seed.rotation&&
   (layer(it)===tier||tier==='lower'&&layer(it)==='tall'||
    seed.item.assistant_carcass?.spec.kitchenSample==='pantry'&&layer(it)==='lower'))
 .map(it=>member(adapter,it,byId.get(it.item_id),locks))
 .filter(m=>Math.abs(seed.elevation-m.elevation)<1&&
   (Math.abs(seed.back-m.back)<=2||Math.abs(seed.front-m.front)<=2||Math.abs(seed.axis-m.axis)<=2));
 const members=[seed];
 for(const dir of [-1,1]){
  let tail=seed;
  for(;;){
   const next=candidates.find(m=>Math.abs(dir<0?m.end-tail.start:m.start-tail.end)<.01);
   if(!next)break;
   if(dir<0)members.unshift(next);else members.push(next);
   tail=next;
  }
 }
 return {seed,members,all};
}
export function kitchenStretchInfo(adapter,item,locks=new Map()){
 const row=discover(adapter,item,locks);
 if(!row)return null;
 const {seed,members}=row;
 return {...seed,members,keep:members.length>1};
}

// For a fixed kit, translate the intact cabinet only within its free interval.
// Never relax source identity, a position lock or an attached corner to gain space.
export function planKitchenShift(adapter,item,{shift,locks=new Map(),partial=false,keep}={}){
 const row=discover(adapter,item,locks);
 if(!row||!row.seed.fixed||!Number.isFinite(shift)||!Number.isInteger(shift))throw Error('Выберите модуль фиксированной ширины.');
 const {seed,members,all}=row;
 if(seed.positionLocked||locks.get(seed.id)?.width)throw Error('Модуль закреплён. Проверьте замки и стык угла.');
 if(members.length>1&&(keep??true))throw Error('Длина ряда закреплена. Отключите «Сохранять длину» для перемещения.');
 if(layoutJoints(all,adapter.room).some(j=>j.kind==='corner'&&(j.a===seed.id||j.b===seed.id))||
    adapter.items.some(t=>t.kitchen_trim?.cabinet_id===seed.id&&t.kitchen_trim.mount==='wall'))
  throw Error('Перемещение нарушит примыкание к углу или стене.');
 const space=kitchenGapValues(adapter.room,seed.item,all,adapter.state.kitchenRowMargins);
 const free=shift<0?space.left:space.right;
 if(!Number.isFinite(free))throw Error('Не удалось определить свободное место.');
 const amount=Math.sign(shift)*Math.min(Math.abs(shift),Math.max(0,Math.floor(free)));
 const reason=amount===shift?'':'Дальше нет свободного места для перемещения.';
 if(reason&&!partial)throw Error(reason);
 const delta=worldPoint({x:amount,z:0},seed.rotation);
 const placements=members.map(m=>({...m,newWidth:m.width,...(m===seed?{x:m.x+delta.x,z:m.z+delta.z}:{})}));
 return {id:seed.id,width:seed.width,shift:amount,exact:amount===shift,reason,placements,keep,locks,original:adapter.items};
}

// Each side contributes the nearest usable width first. No fractional
// panel widths are introduced for odd deltas: one side contributes 1 mm more.
function donors(side,sign){
 const slots=[];
 let capacity=0;
 for(const m of side){
  if(m.positionLocked)break;
  if(m.fixed)continue;
  const amount=Math.max(0,Math.floor(sign>0?m.width-m.min:m.max-m.width));
  if(amount){capacity+=amount;slots.push({m,amount});}
 }
 return {capacity,take(n,widths){
   for(const {m,amount} of slots){
    if(!n)break;
    const d=Math.min(n,amount);widths.set(m.id,m.width-sign*d);n-=d;
   }
 }};
}
function freeSide(side,space,sign,pinned){
 const blocked=pinned||side.some(m=>m.positionLocked);
 return {capacity:blocked?0:sign<0?Infinity:Math.max(0,Math.floor(space)),take(){}};
}
function freeRoom(adapter,row,sign,left,right){
 const {all,members,seed}=row;
 const units=members.map(m=>m.item),ids=new Set(members.map(m=>m.id));
 const space=kitchenGapValues(adapter.room,seed.item,all,adapter.state.kitchenRowMargins,{row:units});
 const corners=layoutJoints(all,adapter.room).filter(j=>j.kind==='corner'&&ids.has(j.a)!==ids.has(j.b));
 // A single cabinet on the return can still grow away from the joint.
 const pinned=(m,side)=>corners.some(j=>{
   if(j.a===m.id)return !m.cornerSide||side===m.cornerSide;
   if(j.b!==m.id)return false;
   const corner=all.find(it=>it.item_id===j.a);
   const jointSide=localPoint(corner,m.rotation).x<m.start?'left':'right';
   return jointSide===side;
  })||
   adapter.items.some(t=>t.kitchen_trim?.cabinet_id===m.id&&t.kitchen_trim.side===side&&t.kitchen_trim.mount==='wall');
 return [freeSide(left,space.left,sign,seed.positionLocked||seed.cornerSide==='left'||pinned(members[0],'left')),
         freeSide(right,space.right,sign,seed.cornerSide==='right'||pinned(members.at(-1),'right'))];
}

export function stretchKitLabel(item,width){
 const s=item?.assistant_carcass?.spec;
 if(liftFamily(s)){
  try{return liftSummary({...s,width}).label}catch{return ''}
 }
 if(!s?.kitchenBasket||!['base-cargo','base-geo','base-basket'].includes(s.kitchenModel))return '';
 const p=basketProduct(s.kitchenBasket);
 if(!p)return '';
 const f={id:s.kitchenModel,basketArticle:p.article,basketKey:p.key};
 return basketChange(p,width===s.width?p:basketForWidth(f,width));
}

export function planKitchenStretch(adapter,item,settings={}){
 // A grab on the wall or joint side of a kit still changes its size.
 // Keep that edge pinned and move the free one. An explicit anchor,
 // a lock or a manually fixed run must never be overridden.
 if(settings.autoEdge&&settings.dir!=='both'&&!settings.locks?.size&&(kitchenStretchInfo(adapter,item)?.steps?.length>1||liftFamily(item?.assistant_carcass?.spec))){
  const plan=planWidth(adapter,item,{...settings,partial:true},false);
  if(plan.exact)return plan;
  const other=settings.dir==='left'?'right':'left';
  const alternative=planWidth(adapter,item,{...settings,dir:other,partial:true},false);
  if(alternative.exact)return alternative;
  let best=Math.abs(alternative.width-settings.width)<Math.abs(plan.width-settings.width)?alternative:plan;
  if(plan.keep){
   // Try both neighbours together before changing the overall length.
   for(const [dir,keep] of [['both',true],[settings.dir,false],[other,false]]){
    const candidate=planWidth(adapter,item,{...settings,dir,keep,partial:true},false);
    if(candidate.exact)return candidate;
    if(Math.abs(candidate.width-settings.width)<Math.abs(best.width-settings.width))best=candidate;
   }
  }
  if(settings.partial)return best;
 }
 return planWidth(adapter,item,settings,false);
}
function planWidth(adapter,item,{width,dir='both',keep,locks=new Map(),partial=false},replacing){
 const row=discover(adapter,item,locks);
 if(!row)throw Error('Выберите кухонный модуль.');
 const {seed,members}=row;
 // A replacement body has already passed its own kit checks. Only the old
 // body's hardware restriction goes away. User locks still take precedence.
 if(replacing&&width!==seed.width){
  if(locks.get(seed.id)?.width)throw Error('Ширина закреплена. Снимите замок.');
  seed.min=seed.max=width;
 }
 if(!Number.isFinite(width)||!partial&&!Number.isInteger(width)||!['left','right','both'].includes(dir))
  throw Error('Введите ширину в целых миллиметрах.');
 keep??=members.length>1;
 const index=members.indexOf(seed),left=members.slice(0,index).reverse(),right=members.slice(index+1);
 const steps=!replacing&&seed.steps;
 if(steps&&!steps.includes(width)){
  if(!partial)throw Error('Выберите ширину '+steps.join(' / ')+' мм.');
  width=steps.reduce((n,w)=>Math.abs(w-width)<Math.abs(n-width)?w:n,seed.width);
 }
 const target=clamp(Math.round(width),seed.min,seed.max);
 const sign=target<seed.width?-1:1,requested=Math.abs(target-seed.width);
 const [l,r]=keep?[donors(seed.positionLocked||seed.cornerSide==='left'?[]:left,sign),donors(seed.cornerSide==='right'?[]:right,sign)]:freeRoom(adapter,row,sign,left,right);
 const lc=dir==='right'?0:l.capacity,rc=dir==='left'?0:r.capacity;
 let amount=Math.min(requested,lc+rc);
 if(steps&&amount<requested){
  const available=steps.map(n=>(n-seed.width)*sign).filter(n=>n>0&&n<=amount);
  amount=Math.max(0,...available);
 }
 const dl=clamp(Math.floor(amount/2),Math.max(0,amount-rc),Math.min(amount,lc)),dr=amount-dl;
 const next=seed.width+sign*amount,exact=next===width;
 const reason=exact?'':seed.reason||(target!==Math.round(width)?'Допустимая ширина '+seed.min+'–'+seed.max+' мм.'+(liftFamily(item?.assistant_carcass?.spec)?' Проверьте вес фасада и подбор подъёмника через «+».':''):
  keep?'У соседей не хватает свободной ширины. Проверьте замки или потяните с другой стороны.':
  'Недостаточно места в ряду. Проверьте границы и замки.');
 if(!partial&&!exact)throw Error(reason);
 const widths=new Map([[seed.id,next]]);
 l.take(dl,widths);r.take(dr,widths);
 let shift=keep?0:-sign*dl;
 const placements=members.map(m=>{
  const newWidth=widths.get(m.id)??m.width,delta=newWidth-m.width;
  const offset=worldPoint({x:shift+delta/2,z:0},m.rotation);
  const position={...m,newWidth,x:m.x+offset.x,z:m.z+offset.z};
  shift+=delta;
  return position;
 });
 return {id:seed.id,width:next,exact,reason,placements,keep,dir,locks,original:adapter.items};
}

// The standard questionnaire chooses a second door above 600 mm. Reuse its
// hinge and handle rules without resetting custom settings on other parts.
function resizedSpec(spec,width){
 const s=structuredClone(spec);s.width=width;
 if(width>600&&['base-swing','wall-swing','base-sink','base-vitrine','wall-vitrine'].includes(s.kitchenModel)&&s.front?.swing!=='pair'){
  const f=kitchenFields(s.kitchenModel,s);
  f.swing='pair';
  const pair=kitchenSpec(f);
  s.front=pair.front;
  if(s.surround?.upper&&pair.surround?.upper)s.surround.upper.leaves=pair.surround.upper.leaves;
  if(pair.kitchenPullMap)s.kitchenPullMap=pair.kitchenPullMap;
 }
 return s;
}

function rebuild(adapter,parts,p){
 const {id,item,width,newWidth,x,z,rotation}=p;
 if(!item.assistant_carcass)
  return [{...(newWidth===width?item:dimensionPatch(item,{width:newWidth},adapter.room)),x,z}];
 if(newWidth===width)return parts.map(it=>placeGroupPart(it,item,p));
 // Rebuild each changed body independently at the target coordinates so the
 // old neighbour cannot collide with it part way through a single operation.
 const draft=detachedAdapter(adapter,parts,parts[0].item_id);
 const meta=item.assistant_carcass,spec=resizedSpec(meta.spec,newWidth);
 const rebuilt=prepareAssistantPlan(draft,{action:'update',spec},{cabinetName:meta.name,
   rowPosition:{x,z,rotation,elevation_mm:meta.position.elevation_mm}});
 const out=rebuilt.items;
 const box=cabinetPlacementItems(out)[0];
 if(box.item_id!==id||box.width!==newWidth||box.depth!==item.depth||box.height!==item.height)
  throw Error('Нельзя изменить ширину без изменения остальных габаритов.');
 return out;
}

export function buildKitchenStretch(adapter,plan){
 if(plan.original!==adapter.items)throw Error('Проект изменился. Выберите модуль заново.');
 const target=plan.placements.find(p=>p.id===plan.id);
 if(target.steps&&plan.width!==target.width){
  const panel=adapter.items.find(it=>owner(it)===plan.id);
  const draft=detachedAdapter(adapter,adapter.items,panel.item_id);
  const current=selectedCarcass(draft),{spec,name}=current.metadata;
  const depth=current.items.find(p=>p.countertopDepthMm!=null)?.countertopDepthMm;
  const f=kitchenFields(spec.kitchenModel,spec,draft.state.kitchenShelfFixing,depth);
  f.width=plan.width;f.materials=kitchenMaterials(current);
  sizeKitchenKit(f,f.id==='base-basket'?'basket':kitchenEquipment(f.id).key);
  return fitKitchenFields(draft,current,f,name,plan).previewItems;
 }
 return assembleRow(adapter,plan);
}

export function fitKitchenFields(adapter,current,fields,name,settings){
  const {metadata}=current;
  const fixture=current.items.find(it=>it.worktop_fixture)?.worktop_fixture;
  const subset=splitPlinths(adapter.items).filter(p=>owner(p)===metadata.group_id);
  const scratch=detachedAdapter(adapter,structuredClone(subset),adapter.selected.item_id);
  // Never validate an isolated appliance's temporary end panels against a
  // neighbour or a column. The completed row is checked in the actual room.
  scratch.state.room={...adapter.room,width:5000,depth:5000,features:[]};
  const state=selectedCarcass(scratch);
  saveKitchen(scratch,{current:{...state,metadata:{...state.metadata,name}},fields,
   rowPosition:{...metadata.position,x:0,z:0},fixture:fixture??null});
  const built=scratch.items.filter(p=>owner(p)===metadata.group_id);
  const oldTop=current.items.find(it=>it.countertopDepthMm!=null),newTop=built.find(it=>it.countertopDepthMm!=null);
  if(oldTop&&newTop)for(const k of ['countertopMaterialId','countertopEnabled','countertopStockLengthMm','countertopJoint'])
   if(oldTop[k]!=null)newTop[k]=oldTop[k];
  const fit=fitKitchenReplacement(adapter,adapter.selected,built,settings);
  const next=fit.items.find(p=>p.item_id===adapter.selected.item_id)??fit.items.find(p=>owner(p)===metadata.group_id);
  if(!next||next.assistant_carcass.spec.kitchenModel!==fields.id)throw Error('Не удалось собрать выбранный модуль.');
  const depth=metadata.spec.depth===fields.depth?'':'Глубина '+metadata.spec.depth+' → '+fields.depth+' мм';
  return {next,previewItems:fit.items,changedIds:fit.changedIds,impact:[fit.impact,depth].filter(Boolean).join(' · ')};
}

// Fit a fully built replacement at the original closed front. Building
// independently avoids creating a temporary 150 mm drawer or 400 mm PMM.
export function fitKitchenReplacement(adapter,item,parts,settings={}){
 const box=cabinetPlacementItems(parts)[0];
 if(!item.assistant_carcass||box?.item_id!==owner(item))throw Error('Не удалось подобрать корпус.');
 // At a wall reserve space for a dishwasher's outside panel, not taken
 // from the clear appliance opening. Give it back when the PMM is removed.
 const isMachine=box.assistant_carcass.spec.kitchenModel==='base-dishwasher';
 const wasMachine=item.assistant_carcass.spec.kitchenModel==='base-dishwasher';
 const extra=side=>{
  if(isMachine===wasMachine)return 0;
  const end=adapter.items.find(i=>i.kitchen_trim?.cabinet_id===box.item_id&&i.kitchen_trim.side===side);
  const {gap}=kitchenTrimDatums(item,side,adapter.items,adapter.room);
  if(wasMachine)return end?.kitchen_trim.appliance&&Math.abs(gap-end.blank_thickness_mm)<.01?-end.blank_thickness_mm:0;
  return end?0:Math.max(0,Math.ceil(box.assistant_carcass.spec.thickness-gap));
 };
 const left=extra('left'),right=extra('right');
 const plan=planWidth(adapter,item,{width:box.width+left+right,dir:settings.dir,keep:settings.keep,locks:settings.locks},true);
 const target=plan.placements.find(p=>p.id===plan.id);
 if(box.height!==target.height||box.rotation!==target.rotation||box.elevation_mm!==target.item.elevation_mm)
  throw Error('Для этого типа нужно изменить высоту или расположение модуля.');
 const upper=box.assistant_carcass.spec.kitchenModel.startsWith('wall-');
 const delta=worldPoint({x:(left-right)/2,z:(target.depth-box.depth)/2*(upper?-1:1)},target.rotation);
 target.newWidth=box.width;
 const position={...box,x:target.x+delta.x,z:target.z+delta.z};
 const replacement=parts.map(p=>placeGroupPart(p,box,position));
 const items=assembleRow(adapter,plan,replacement);
 const changedIds=plan.placements.filter(p=>p.id===plan.id||p.item.x!==p.x||p.item.z!==p.z||p.width!==p.newWidth).map(p=>p.id);
 const corner=layoutJoints(cabinetPlacementItems(items),adapter.room).find(j=>j.kind==='corner'&&j.b===plan.id);
 if(corner)changedIds.push(corner.a);
 const changed=plan.placements.filter(p=>p.width!==p.newWidth)
  .map(p=>p.width+' → '+p.newWidth);
 const end=left+right;
 const reserve=end?(end>0?'Боковина ПММ +':'Снята боковина ПММ −')+Math.abs(end)+' мм':'';
 return {items,changedIds,impact:[changed.length?'Ряд, мм · '+changed.join(' / '):'',reserve].filter(Boolean).join(' · ')};
}

function assembleRow(adapter,plan,replacement=null){
 if(plan.original!==adapter.items)throw Error('Проект изменился. Выберите модуль заново.');
 const changed=plan.placements.filter(p=>replacement&&p.id===plan.id||p.newWidth!==p.width||p.item.x!==p.x||p.item.z!==p.z);
 if(!changed.length)return adapter.items;
 const parts=splitPlinths(adapter.items),replacements=new Map();
 for(const p of changed)replacements.set(p.id,replacement&&p.id===plan.id?replacement:rebuild(adapter,parts.filter(it=>owner(it)===p.id),p));
 // Replace each cabinet at its old list position, then rejoin the continuous
 // plinths, fitted fillers and any shelves supported by both neighbours.
 const emitted=new Set();
 const next=parts.flatMap(it=>{
  const id=owner(it);
  if(!replacements.has(id))return [it];
  if(emitted.has(id))return [];
  emitted.add(id);return replacements.get(id);
 });
 let result=fitKitchenTrims(resolveBlankBindings(joinPlinths(next)),adapter.room);
 if(replacement)result=refitJoinedCorner(adapter,result,plan.id);
 if(!sceneCapacity(result))throw Error('Достигнут предел деталей и модулей проекта.');
 if(adapter.items.some(t=>t.assistant_carcass?.spec.kitchenModel?.endsWith('-corner')||sourceProduction(t)?.corner)){
  const joins=items=>layoutJoints(cabinetPlacementItems(items),adapter.room).filter(j=>j.kind==='corner');
  const after=joins(result);
  if(joins(adapter.items).some(j=>!after.some(k=>k.a===j.a&&k.b===j.b)))
   throw Error('Размер разрывает угловой стык. Потяните противоположную сторону.');
 }
 for(const it of result){
  const issue=adapter.validate(it,result,{checkMaterial:replacements.has(owner(it))});
  if(issue)throw Error(it.name+' · '+issue);
 }
 const issue=fixturePlans(result,adapter.room).find(f=>f.error);
 if(issue)throw Error(issue.error);
 return result;
}
