/* Native kitchen modules are identified by their source, never an inferred template. */
import {PRODUCTION_MODELS,productionParts,productionShelves,normalizeKitchen,sourceHasBack,sourceFrontProjection,kitchenSettings} from './furniture-core.mjs';
import {appliedKitchenPull} from './kitchen-handles.mjs';
import handles from './wardrobe-handle-catalogue.json' with {type:'json'};

const lower=['swing','draw2','draw3','sink','oven','cargo','dryer'];
const upper=['wall','vitrine','dryer'];
const labels={swing:'Распашной',draw2:'Две шуфляды',draw3:'Три шуфляды',sink:'Под мойку',
 oven:'Под духовку',cargo:'Карго',wall:'С полками',vitrine:'Витрина',dryer:'Сушка'};
const kinds={draw2:'drawers-two',draw3:'drawers-three',cargo:'cargo',dryer:'dryer'};

function model(t){
 const p=PRODUCTION_MODELS[t.id];
 if(!p||!t.production||t.component||!t.source_file||p.source_sha256!==t.source_sha256||
   t.production.source_sha256!==t.source_sha256||p.source_file&&p.source_file!==t.source_file)return null;
 let key,v;
 if(t.module_type==='base_cabinet'&&p.tier==='base'){
  if(p.pullout_dryer){key='dryer';v=p.pullout_dryer;}
  else if(p.cargo&&!p.cargo.waste){key='cargo';v=p.cargo;}
  else if(p.carcass.type==='oven_fixed_niche'){key='oven';v={};}
  else {
   v=globalThis.MF_GOLA.baseChoice(t.id);
   if(v)key=v.purpose==='sink'?'sink':'swing';
   else {
    v=globalThis.MF_DRAWERS.choice(t.id);
    key={two:'draw2',three:'draw3'}[v?.layout];
   }
  }
 }else if(t.module_type==='wall_cabinet'&&p.tier==='wall'){
  v=p.upper??p.modern??p.wall_special;
  if(p.upper||['upper1','upper2'].includes(p.modern?.family))key=v.filling==='dryer'?'dryer':'wall';
  else if(['vitrine1','vitrine2'].includes(p.wall_special?.family))key='vitrine';
 }
 if(!key)return null;
 return {key,t,p,v,side:v.side??v.opening,execution:v.execution??'standard'};
}

function source(adapter,item){
 if(!item?.bazis_id||!item.bazis_file||!item.bazis_sha256||item.assistant_carcass||item.draft_execution)return null;
 const t=adapter?.bridge?.catalogue?.bazisModules?.find(t=>t.id===item.bazis_id);
 return t&&t.module_type===item.module_type&&t.source_file===item.bazis_file&&t.source_sha256===item.bazis_sha256?model(t):null;
}

export function canSwitchSource(adapter,item){
 const current=source(adapter,item);
 if(!current||['oven','cargo'].includes(current.key)||typeof adapter.createDraft!=='function'||typeof adapter.validate!=='function')return false;
 return adapter.bridge.catalogue.bazisModules.some(t=>{
  if(t.module_type!==item.module_type||t.limits?.w&&(item.width<t.limits.w[0]||item.width>t.limits.w[1]))return false;
  const target=model(t);
  return !!target&&target.key!==current.key&&!fixtureConflict(item,target.key);
 });
}

function detail({key,v,p,execution}){
 const doors=v.door_count===1?(p.doors[0]?.side==='right'?'Петли справа':'Петли слева'):'Две двери';
 const style=execution==='gola'?(key==='draw3'?' · Gola L + C':' · Gola'):execution==='push'||v.opening==='push'?' · Нажатие':'';
 if(key==='oven')return '600 мм · ниша 595 мм';
 if(key==='vitrine')return doors+' · стекло Z1';
 if(key==='cargo')return v.brand.toUpperCase()+style;
 if(p.pullout_dryer)return 'Выдвижная сушка и шуфляда'+style;
 if(v.system)return ({ball:'Шариковые',aq:'AQ LineBox',slimbox:'Slimbox Evolution'}[v.system]??v.system)+style;
 return doors+style;
}

// Prefer the original door handing, guide system and execution. Only use
// measured donors with the right number of fronts, never a generic template.
function rank(target,current,item){
 const {v,p,execution}=target;
 let score=0;
 if(v.door_count){
  const count=item.width>600?2:current.p.doors.length||(item.width<500?1:2);
  if(v.door_count!==count)score+=16;
  if(v.door_count===1&&target.side!==(current.v.door_count===1?current.side:'left'))score+=8;
 }
 if(current.execution!==execution)score+=8;
 if(!!p.modern!==!!current.p.modern)score+=4;
 if(v.system&&v.system!==(current.v.system??'ball'))score+=4;
 if(['push','soft'].includes(v.opening)&&v.opening!==(current.v.opening==='push'?'push':'soft'))score+=2;
 if(p.wall_special&&globalThis.MF_WALL_SPECIAL.family(v).default_id!==v.id)score++;
 if(v.allowed_widths&&!v.allowed_widths.includes(item.width))score+=32;
 return score;
}

function copyMaterials(item,current,next,target){
 // A matching panel name alone does not guarantee compatible board thickness.
 if(!Object.keys(item.part_materials??{}).length)return;
 const old=productionParts(item,current.t);
 const fresh=productionParts(next,target.t);
 for(const board of fresh){
  const match=old.find(o=>o.key===board.key&&o.role===board.role&&o.thickness===board.thickness);
  if(match&&item.part_materials[match.key])(next.part_materials??={})[board.key]=item.part_materials[match.key];
 }
}

function filling(adapter,item,next,target,saved){
 const kind=kinds[target.key],before=item.kitchenFilling;
 const back=sourceHasBack(item)?before?.backMount??item.kitchenBackMount:
  next.kitchenFilling?.backMount??next.kitchenBackMount;
 delete next.kitchenBackMount;
 if(!kind||saved&&!saved.kitchenFilling){
  if(back&&sourceHasBack(next))next.kitchenBackMount=structuredClone(back);
  return;
 }
 const previous=saved?.kitchenFilling??before;
 const pull=previous?.pull??(!previous&&adapter.state?.kitchenParameters?.lowerHandle?.article);
 const o=next.kitchenFilling={kind};
 if(back&&sourceHasBack(next))o.backMount=structuredClone(back);
 if(previous?.plinthEnabled===false)o.plinthEnabled=false;
 if(pull&&target.execution!=='gola'&&target.v.opening!=='push'&&
   appliedKitchenPull(handles[pull])&&handles[pull].length<=item.width-3)o.pull=pull;
}

// Both the countertop run and the plinth use offsets measured from the front.
// The native front may project 18 or 20 mm. Adjust its offsets, never the body.
function keepRun(item,next,target,saved){
 const settings=kitchenSettings(item);
 if(!settings)return;
 const gap=settings.rearServiceGapMm;
 if(!item.kitchenOffsets){
  if(kitchenSettings(next).rearServiceGapMm!==gap)throw Error('Для этого исполнения нужно изменить задний зазор ряда.');
  return;
 }
 const projection=sourceFrontProjection(next),offset=settings.countertopDepthMm-item.depth-projection-gap;
 const plinth=item.kitchenOffsets.plinth+projection-sourceFrontProjection(item);
 if(offset<0||offset>200||plinth<0||plinth>300)throw Error('Не получится сохранить линию столешницы и цоколя.');
 next.kitchenOffsets={...saved?.kitchenOffsets??item.kitchenOffsets,plinth,
  [target.execution==='gola'?'profile':'surface']:offset};
}

function fixtureConflict(item,key){
 if(item.worktop_fixture?.kind==='sink'&&key!=='sink')return 'Сначала уберите мойку со столешницы.';
 if(item.worktop_fixture?.kind==='hob'&&!['oven','draw2','draw3'].includes(key))return 'Сначала уберите варочную панель.';
 return '';
}

const common=['item_id','x','z','rotation','width','height','depth','base','base_height','worktop_thickness',
 'elevation_mm','upper_mount_offset_mm','kitchenMezzanine','legHeightMm','kitchenOffsets','countertopEnabled',
 'countertopDepthMm','countertopStockLengthMm','countertopThicknessMm','countertopJoint','countertopMaterialId',
 'body_variant_id','back_variant_id','plinthMaterialId','edging','production_note','worktop_fixture'];

function candidate(adapter,item,current,target,saved){
 const {t,key,p}=target;
 const conflict=fixtureConflict(item,key);
 if(conflict)throw Error(conflict);
 let next=saved?structuredClone(saved):adapter.createDraft({bazis:t.id});
 if(next.bazis_id!==t.id||next.bazis_sha256!==t.source_sha256||next.bazis_file!==t.source_file)
  throw Error('Исходник не совпадает с каталогом БАЗИС.');
 for(const k of common){
  if(item[k]!==undefined)next[k]=structuredClone(item[k]);
  else delete next[k];
 }
 next.body_height=item.height-(item.legHeightMm??item.base_height??p.base_height);
 if(key==='vitrine')next.front_variant_id=null;
 else if(current.key!=='vitrine')next.front_variant_id=item.front_variant_id;
 if(!saved&&kinds[key]&&p.tier==='base')next.name=key==='dryer'?'Выдвижная сушка':labels[key];
 if(p.tier==='base'){
  filling(adapter,item,next,target,saved);
  keepRun(item,next,target,saved);
 }
 if(p.tier==='wall'&&!saved)next.shelves=productionShelves(next,p);
 next=normalizeKitchen(next);
 copyMaterials(item,current,next,target);
 const error=adapter.validate(next);
 if(error)throw Error(error);
 return next;
}

export function sourceSwitchOptions(adapter,item,prior){
 const current=source(adapter,item);
 if(!current||['oven','cargo'].includes(current.key))return [];
 const group=current.p.tier==='wall'?upper:lower;
 const all=adapter.bridge.catalogue.bazisModules.filter(t=>t.module_type===item.module_type).map(model).filter(Boolean);
 return group.flatMap(key=>{
  const label=key==='dryer'&&group===lower?'Выдвижная сушка':labels[key];
  if(key===current.key)return [{key,label,detail:detail(current),current:true,disabled:'',next:item,sharedC:key==='draw3'&&current.execution==='gola'}];
  const saved=prior?.(key),original=saved?.item_id===item.item_id&&saved?.module_type===item.module_type&&source(adapter,saved);
  const choices=all.filter(m=>m.key===key).sort((a,b)=>rank(a,current,item)-rank(b,current,item));
  if(original?.key===key)choices.unshift(original);
  if(!choices.length)return [];
  let reason='';
  for(const target of choices){
   try{
    const next=candidate(adapter,item,current,target,target===original?saved:null);
    return [{key,label,detail:detail(target),current:false,disabled:'',next,sharedC:key==='draw3'&&target.execution==='gola'}];
   }catch(error){reason||=error.message||'Нет подходящего исходника для этих размеров.';}
  }
  return [{key,label,detail:detail(choices[0]),current:false,disabled:reason,next:null}];
 });
}
