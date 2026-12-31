/* Kitchen type changes are prepared on a detached scene. Only the chosen plan
   is committed, in the caller's ordinary undo transaction. */
import {isVitrine,kitchenFields,kitchenModels} from './ai-kitchen.mjs';
import {kitchenMaterials,materialRole,saveKitchen,standardFields,detachedAdapter} from './ai-kitchen-project.mjs';
import {assistantStamp,selectedCarcass} from './assistant-model.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {setBasketWidth,pulloutWidths,selectedBasket} from './kitchen-baskets.mjs';
import {selectDryerKit,dryerWidthsFor} from './wall-dryer.mjs';
import {canSwitchSource,sourceSwitchOptions} from './kitchen-switch-source.mjs';
import {sharedDrawerGola} from './kitchen-workshop.mjs';
import {enableHood} from './hood-ui.mjs';
import {fitKitchenReplacement} from './kitchen-stretch-model.mjs';
import {splitPlinths} from './wardrobe-plinth-runs.mjs';

const tiers=[
 [
  ['swing','base-swing','Распашная','Дверцы и полки'],
  ['draw2','base-drawer-unit','2 шуфляды','Два выдвижных ящика',2],
  ['draw3','base-drawer-unit','3 шуфляды','Три выдвижных ящика',3],
  ['sink','base-sink','Под мойку','Место для коммуникаций'],
  ['sinkGeo','base-sink','GEO X под мойку','Под чашей и сифоном'],
  ['dishwasher','base-dishwasher','Посудомойка','Проём 450 или 600 мм'],
  ['oven','base-oven','Под духовку','Ниша под духовой шкаф'],
  ['cargo','base-cargo','Карго','Выдвижные корзины'],
  ['geo','base-geo','Контейнеры','GEO X · отдельная тумба'],
  ['baseVitrine','base-vitrine','Витрина','Рамочные фасады']
 ],
 [
  ['wall','wall-swing','Распашной','Дверцы и полки'],
  ['dryer','wall-dryer','Сушка','Комплект под ширину шкафа'],
  ['hood','wall-swing','Вытяжка','Шкаф ВМД2 · короб задаётся в карточке'],
  ['vitrine','wall-vitrine','Витрина','Рамочные фасады']
 ],
 [
  ['tall','tall-storage','Пенал','Дверцы и полки'],
  ['tallOpen','tall-open','Открытый','Полки без фасадов'],
  ['tallVitrine','tall-vitrine','Витрина','Рамочные фасады'],
  ['tallAppliance','tall-appliance','Под технику','Ниша для встраиваемой техники']
 ]
];

const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
function tierFor(it){
 const s=it?.assistant_carcass?.spec;
 if(!s?.kitchenModel||it.draft_execution||s.kitchenVent)return null;
 return tiers.find(tier=>tier.some(([,id])=>id===s.kitchenModel));
}
export function canSwitchModule(adapter,item){
 return item?.assistant_carcass?Boolean(tierFor(item)):canSwitchSource(adapter,item);
}

// Keep previous fillings per project and cabinet in this editing session.
// No extra fields are written into the scene or into the BAZIS records.
const memory=new WeakMap(),plans=new WeakMap(),pending=new WeakMap();
function historyFor(adapter,it){
 let session=memory.get(adapter);
 if(!session||session.project!==adapter.projectId){
  session={project:adapter.projectId,groups:new Map()};
  memory.set(adapter,session);
 }
 const id=owner(it);
 if(!session.groups.has(id))session.groups.set(id,new Map());
 return session.groups.get(id);
}

function currentFields(adapter,current){
 const s=current.metadata.spec;
 const depth=current.items.find(p=>p.countertopDepthMm!=null)?.countertopDepthMm;
 const materials=kitchenMaterials(current);
 // A door may have been recoloured directly on the scene. When all fronts
 // agree, carry that visible finish over to panels with different names.
 const fronts=new Set(current.items.filter(it=>it.blank_thickness_mm===18&&
  materialRole(it.item_id.slice(current.metadata.group_id.length+1),it)==='front').map(it=>it.body_variant_id).filter(Boolean));
 if(fronts.size===1)materials.front=[...fronts][0];
 return {...kitchenFields(s.kitchenModel,s,adapter.state.kitchenShelfFixing,depth),materials};
}

const common=['width','height','depth','elevation','bodyThickness','backMount','backThickness','feet',
 'plinthHeight','worktopDepth','rearGap','worktopThickness','offsets','facadeGaps','build','edging',
 'upperTop','topFiller','mezzanine','hanger','wallFlush','tallAlignment','workRules','kitchenKB',
 'kitchenModusFit','workLight','underAxis'];
function convertedFields(adapter,from,[key,id,,,count],prior,width,settings){
 const same=from.id===id&&(!count||from.workshop?.drawers===count)&&
  !!from.kitchenHood===(key==='hood')&&(id!=='base-sink'||!!from.basketKey===(key==='sinkGeo'));
 const saved=same?structuredClone(from):prior(key),f=saved??standardFields(adapter,id);
 const restoreDepth=saved&&!same&&from.id==='base-dishwasher'&&saved.depth<550&&from.depth===550&&
  from.depth+from.rearGap===saved.depth+saved.rearGap?{depth:saved.depth,rearGap:saved.rearGap}:null;
 for(const field of common)f[field]=structuredClone(from[field]);
 if(restoreDepth)Object.assign(f,restoreDepth);
 f.width=width;
 f.materials={...from.materials,parts:{...f.materials?.parts,...from.materials.parts}};
 const own=['drawers','shelf','hinge','lift'];
 f.kitchenOverrides=[...from.kitchenOverrides.filter(k=>!own.includes(k)),...(f.kitchenOverrides??[]).filter(k=>own.includes(k))];
 if(!saved){
  f.handle=isVitrine(id)&&from.handle!=='118124'?'none':from.handle;
  f.handlePosition=f.handle==='none'?null:from.handlePosition;
 }
 if(['base-swing','base-sink','wall-swing','wall-dryer'].includes(id))
  f.swing=f.width>600?'pair':saved?.swing??from.swing;
 if(count)f.workshop.drawers=count;
 if(key==='sinkGeo'){
  f.sinkDrop=settings?.sinkDrop??from.sinkDrop;
  if(!Number.isInteger(f.sinkDrop)||f.sinkDrop<1)throw Error('Укажите расстояние от низа столешницы до нижней точки чаши с сифоном, мм.');
 }
 if(['cargo','geo','sinkGeo'].includes(key))setBasketWidth(f,f.width);
 const basket=selectedBasket(f);
 const required=key==='dishwasher'?550:key==='sinkGeo'?basket.depth+18:key==='geo'&&basket.depth>510?550:0;
 if(required>f.depth){
  f.rearGap-=required-f.depth;
  if(f.rearGap<0)throw Error('Для глубины '+required+' мм не хватает '+(-f.rearGap)+' мм за фасадом.');
  f.depth=required;
 }
 if(key==='hood'&&!f.kitchenHood)enableHood(f);
 if(id==='wall-dryer')selectDryerKit(f,f.width);
 return f;
}

function draftScene(adapter){
 const state={...adapter.state,items:structuredClone(adapter.items)};
 let selected=adapter.selected.item_id;
 return new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
}

function footprint(it){
 const {spec,position}=it.assistant_carcass??{spec:it,position:it};
 return JSON.stringify([spec.width,spec.height,spec.depth,position.x,position.z,position.rotation,
  position.elevation_mm,spec.feet?.heightMm]);
}
function assertSamePlace(adapter,draft){
 const updated=new Map(draft.items.map(it=>[owner(it),it]));
 for(const [id,it] of new Map(adapter.items.map(it=>[owner(it),it]))){
  if(!updated.has(id)||footprint(it)!==footprint(updated.get(id)))
   throw Error('Для этого типа нужно изменить габариты или положение модулей.');
 }
}

function prepareCarcass(adapter,current,fields,settings,sized){
 const fixture=current.items.find(it=>it.worktop_fixture)?.worktop_fixture;
 if(fixture&&!(fixture.kind==='hob'&&['base-oven','base-drawer-unit'].includes(fields.id))&&
   !(fixture.kind==='sink'&&fields.id==='base-sink'))
  throw Error('Сначала снимите установленную технику или мойку со столешницы.');
 if(fixture?.kind==='sink'&&fields.width<fixture.width+2*Math.abs(fixture.offset_x??0))
  throw Error('Установленная мойка не помещается в тумбу '+fields.width+' мм. Выберите более широкую тумбу или поставьте контейнеры рядом.');
 const {metadata}=current;
 const oldName=kitchenModels.find(m=>m.id===metadata.spec.kitchenModel)?.name;
 const replacement=kitchenModels.find(m=>m.id===fields.id).name;
 const suffix=metadata.name?.startsWith(oldName)&&metadata.name.slice(oldName.length);
 const name=suffix&&/^ \d+$/.test(suffix)?replacement+suffix:metadata.name;
 if(sized){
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
 const draft=draftScene(adapter);
 saveKitchen(draft,{current:{...current,metadata:{...metadata,name}},fields,rowPosition:{...metadata.position},fixture:fixture??null});
 assertSamePlace(adapter,draft);
 const next=draft.items.find(it=>it.item_id===adapter.selected.item_id)??draft.selected;
 if(owner(next)!==metadata.group_id||next.assistant_carcass.spec.kitchenModel!==fields.id)
  throw Error('Не удалось собрать выбранный модуль.');
 // saveKitchen appends the regenerated panels. Retain the cabinet's place in
 // the list as well as on the floor, including after switching back.
 const own=it=>owner(it)===metadata.group_id;
 const previewItems=draft.items.filter(it=>!own(it));
 previewItems.splice(adapter.items.findIndex(own),0,...draft.items.filter(own));
 return {next,previewItems};
}

function kitWidths(key,from){
 switch(key){
  case 'dishwasher':return [450,600];
  case 'cargo':return pulloutWidths('base-cargo');
  case 'geo':case 'sinkGeo':return pulloutWidths('base-geo');
  case 'dryer':return dryerWidthsFor(from.dryerArticle);
  case 'hood':return [...new Set([600,900,...(from.width>=300?[from.width]:[])])].sort((a,b)=>a-b);
 }
 const n=from.width;
 if(['base-cargo','base-dishwasher','base-geo','wall-dryer'].includes(from.id)||from.basketKey||from.kitchenHood){
  if(['swing','wall','draw2','draw3','sink','vitrine','baseVitrine'].includes(key)){
   const min=key==='sink'?(from.id==='base-sink'?200:500):['swing','wall'].includes(key)?200:400;
   return [...new Set([400,450,500,600,700,800,900,n].filter(w=>w>=min))].sort((a,b)=>a-b);
  }
 }
}
export function moduleSwitchOptions(adapter,item,settings){
 if(!item||owner(item)!==owner(adapter.selected))return [];
 const history=historyFor(adapter,item),prior=key=>structuredClone(history.get(key)??null);
 const stamp=assistantStamp(adapter);
 let options,from;
 if(item.assistant_carcass){
  const tier=tierFor(item);
  if(!tier)return [];
  const cabinet=selectedCarcass(adapter),s=cabinet.metadata.spec;
  from=currentFields(adapter,cabinet);
  const drawers=s.workshop?.drawers??s.drawerBanks?.[0]?.faces?.length??2;
  const oldKey=tier.find(([key,id,,,count])=>id===s.kitchenModel&&(!count||count===drawers)&&
   (id!=='wall-swing'||!!s.kitchenHood===(key==='hood'))&&(id!=='base-sink'||!!s.kitchenBasket===(key==='sinkGeo')))?.[0];
  options=tier.filter(([key])=>(key!=='sinkGeo'||from.id==='base-sink')&&(!settings?.onlyKey||settings.onlyKey===key)).map(target=>{
   const [key,id,label,detail]=target;
   const widths=kitWidths(key,from),requested=settings?.widths?.[key];
   const preferred=key==='cargo'?200:['geo','sinkGeo'].includes(key)?400:600;
   const width=widths?(requested??(!settings||widths.includes(from.width)||oldKey===key?from.width:preferred)):from.width;
   const current=key===oldKey&&width===from.width&&!(key==='sinkGeo'&&settings?.sinkDrop!=null&&settings.sinkDrop!==from.sinkDrop);
   const option={key,label,detail,current,disabled:'',next:null,...(widths?{widths,width}:{}),
    ...(key==='sinkGeo'?{sinkDrop:settings?.sinkDrop??from.sinkDrop}:{})};
   try{
    if(widths&&!widths.includes(width)&&!current)throw Error('Выберите ширину '+widths.join(', ')+' мм.');
    const fields=current?from:convertedFields(adapter,from,target,prior,width,settings);
    // The original two-argument API only offers substitutions in the exact
    // existing footprint. The scene picker opts into fitting the whole row.
    const sized=width!==from.width||fields.depth!==from.depth||id==='base-dishwasher'||from.id==='base-dishwasher'||
     settings&&['base-sink','base-vitrine','wall-vitrine'].some(m=>m===id||m===from.id);
    const plan=current?{next:item}:prepareCarcass(adapter,cabinet,fields,settings,sized);
    const sharedC=sharedDrawerGola(plan.next.assistant_carcass.spec);
    const kit=selectedBasket(fields);
    const text=kit?[kit.series,kit.article,kit.litres&&kit.litres+' л'].filter(Boolean).join(' · '):detail;
    return {...option,...plan,sharedC,detail:sharedC?'Сверху Gola L, между нижними — C':text};
   }
   catch(e){return {...option,disabled:e.message};}
  });
  for(const option of options)if(option.next&&!option.current&&!option.disabled)
   plans.set(option,{stamp,key:oldKey,from,id:owner(item)});
  return options;
 }else{
  from=item;
  options=sourceSwitchOptions(adapter,item,prior).map(option=>{
   if(option.current||option.disabled||!option.next)return option;
   return {...option,previewItems:adapter.items.map(it=>it.item_id===item.item_id?option.next:it)};
  });
 }
 const key=options.find(o=>o.current)?.key;
 for(const option of options)if(option.next&&!option.current&&!option.disabled)
  plans.set(option,{stamp,key,from,id:owner(item)});
 return options;
}

export function applyModuleSwitch(adapter,oldItem,option){
 const plan=plans.get(option);
 if(!plan||plan.id!==owner(oldItem)||plan.id!==owner(adapter.selected)||plan.stamp!==assistantStamp(adapter))
  throw Error('Проект изменился. Откройте выбор типа ещё раз.');
 if(oldItem.assistant_carcass){
  adapter.state.items=structuredClone(option.previewItems);
  adapter.select(option.next.item_id);
  adapter.notify();
 }else adapter.replace(structuredClone(option.next));
 pending.set(adapter,plan);
 return adapter.selected;
}

export function rememberModuleSwitch(adapter,oldItem,nextItem){
 const plan=pending.get(adapter);
 pending.delete(adapter);
 if(plan?.key&&plan.id===owner(oldItem)&&plan.id===owner(nextItem))
  historyFor(adapter,oldItem).set(plan.key,structuredClone(plan.from));
}
