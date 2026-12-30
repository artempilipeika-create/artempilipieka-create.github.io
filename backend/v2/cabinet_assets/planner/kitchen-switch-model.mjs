/* Kitchen type changes are prepared on a detached scene. Only the chosen plan
   is committed, in the caller's ordinary undo transaction. */
import {isVitrine,kitchenFields,kitchenModels} from './ai-kitchen.mjs';
import {kitchenMaterials,materialRole,saveKitchen,standardFields} from './ai-kitchen-project.mjs';
import {assistantStamp,selectedCarcass} from './assistant-model.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {setBasketWidth} from './kitchen-baskets.mjs';
import {selectDryerKit} from './wall-dryer.mjs';
import {canSwitchSource,sourceSwitchOptions} from './kitchen-switch-source.mjs';
import {sharedDrawerGola} from './kitchen-workshop.mjs';

const tiers=[
 [
  ['swing','base-swing','Распашная','Дверцы и полки'],
  ['draw2','base-drawer-unit','2 шуфляды','Два выдвижных ящика',2],
  ['draw3','base-drawer-unit','3 шуфляды','Три выдвижных ящика',3],
  ['sink','base-sink','Под мойку','Место для коммуникаций'],
  ['oven','base-oven','Под духовку','Ниша под духовой шкаф'],
  ['cargo','base-cargo','Карго','Выдвижные корзины'],
  ['baseVitrine','base-vitrine','Витрина','Рамочные фасады']
 ],
 [
  ['wall','wall-swing','Распашной','Дверцы и полки'],
  ['dryer','wall-dryer','Сушка','Комплект под ширину шкафа'],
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
 if(!s?.kitchenModel||it.draft_execution||s.kitchenHood||s.kitchenVent)return null;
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
function convertedFields(adapter,from,[key,id,,,count],prior){
 const saved=prior(key),f=saved??standardFields(adapter,id);
 for(const field of common)f[field]=structuredClone(from[field]);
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
 if(id==='base-cargo')setBasketWidth(f,f.width);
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

function prepareCarcass(adapter,current,fields){
 const fixture=current.items.find(it=>it.worktop_fixture)?.worktop_fixture;
 if(fixture&&!(fixture.kind==='hob'&&['base-oven','base-drawer-unit'].includes(fields.id)))
  throw Error('Сначала снимите установленную технику или мойку со столешницы.');
 const draft=draftScene(adapter),{metadata}=current;
 const oldName=kitchenModels.find(m=>m.id===metadata.spec.kitchenModel)?.name;
 const replacement=kitchenModels.find(m=>m.id===fields.id).name;
 const suffix=metadata.name?.startsWith(oldName)&&metadata.name.slice(oldName.length);
 const name=suffix&&/^ \d+$/.test(suffix)?replacement+suffix:metadata.name;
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

export function moduleSwitchOptions(adapter,item){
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
  options=tier.map(target=>{
   const [key,id,label,detail,count]=target,current=id===s.kitchenModel&&(!count||count===drawers);
   const option={key,label,detail,current,disabled:'',next:null};
   try{
    const plan=current?{next:item}:prepareCarcass(adapter,cabinet,convertedFields(adapter,from,target,prior));
    const sharedC=sharedDrawerGola(plan.next.assistant_carcass.spec);
    return {...option,...plan,sharedC,detail:sharedC?'Сверху Gola L, между нижними — C':detail};
   }
   catch(e){return {...option,disabled:e.message};}
  });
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
