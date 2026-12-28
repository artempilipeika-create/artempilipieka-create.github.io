import {buildCarcass} from './carcass-model.mjs';
import {copyWardrobe,checkedCabinet} from './wardrobe-library.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {deskDrawerSystem,defaultDeskOverhang,deskSpec} from './desk-layout.mjs';
import {syncDresser} from './dresser-layout.mjs';
import {prepareHeightFields,updateBodySize} from './wardrobe-trim-layout.mjs';

export const productLabels={wardrobe:'Шкафы',dresser:'Комоды и тумбы',desk:'Столы',mezzanine:'Антресоли',module:'Отдельные модули'};
export const saveTitles={wardrobe:'Сохранить шкаф',dresser:'Сохранить комод',desk:'Сохранить стол',mezzanine:'Сохранить антресоль',module:'Сохранить модуль'};
export const productKind=ui=>ui.isDresser?'dresser':ui.isDesk?'desk':'wardrobe';
export function captureModule(adapter){
 const current=adapter.selected;
 if(!current)throw Error('Выберите в проекте отдельный модуль или плиту.');
 const item=adapter.persistent(current);
 const linked=['draft_execution','assistant_carcass','blank_binding','kitchen_trim','blank_plinth_notch','blank_gola_runs',
  'blank_plinth_run','blank_cap_run','blank_plinth_joint','drawer_kit'];
 if(linked.some(k=>item[k]!=null)||item.blank_grain?.grid)
  throw Error('Выберите самостоятельный модуль или плиту. Связанные детали сохраняйте в образце целого изделия.');
 for(const key of [...linked,'item_id','x','z','rotation','elevation_mm','installation_checks'])delete item[key];
 return item;
}

export async function freshModule(record,bridge){
 const item=structuredClone(record.item);
 const ids=new Set(['body_variant_id','back_variant_id','front_variant_id','plinthMaterialId','countertopMaterialId'].map(k=>item[k]));
 for(const id of ids){
  if(!id||bridge.material(id))continue;
  const card=await bridge.request('/catalogue/materials/'+encodeURIComponent(id));
  if(card?.variant_id!==id)throw Error('Выбранный материал недоступен. Проверьте каталог.');
  bridge.cacheMaterial(card);
 }
 return {...item,item_id:crypto.randomUUID(),x:0,z:0,rotation:0};
}

export function checkedProduct(kind,spec,options={}){
 if(kind==='wardrobe')return checkedCabinet(spec,options);
 if(!['desk','dresser'].includes(kind)||!spec[kind]||spec.kitchenModel||spec.workshop)throw Error('Проверьте тип изделия.');
 const built=buildCarcass(spec,{idPrefix:'library',...options});
 const issues=[...built.drawerIssues,...built.rodIssues];
 if(issues.length)throw Error(issues.join(' '));
 return built;
}
export function copyProduct(record){
 if(record.kind==='wardrobe')return copyWardrobe(record);
 const f=structuredClone(record.spec);
 f.sectionShelves??=Array(f.sections).fill(f.shelves);
 if(record.kind==='desk'){
  f.deskDrawerSystem=deskDrawerSystem(f);
  f.deskOverhang??=defaultDeskOverhang;
 }else if(record.kind!=='dresser')throw Error('Выберите комод или стол.');
 return f;
}
export function productSpec(kind,fields){
 if(kind==='desk')return deskSpec(fields);
 return wardrobeSpec(kind==='dresser'?syncDresser(fields):fields);
}

const upperParts=key=>key.startsWith('mezz-');
const processes=['lighting','cutouts','machining'];
export function captureUpper(spec){
 const upper=spec.surround?.upper;
 if(!upper)throw Error('Сначала настройте антресоль в анкете шкафа.');
 const record={kind:'mezzanine',width:spec.width,depth:spec.depth,upper};
 for(const k of processes)record[k]=Object.fromEntries(Object.entries(spec[k]??{}).filter(([id])=>upperParts(id)));
 return structuredClone(record);
}
export function installUpper(fields,record){
 if(record.kind!=='mezzanine'||!record.upper||fields.desk||fields.dresser||fields.kitchenModel||fields.coupeMS161)
  throw Error('Откройте анкету распашного шкафа и выберите образец антресоли.');
 const f=structuredClone(fields),a=structuredClone(record);
 prepareHeightFields(f);
 f.surround={...f.surround,upper:a.upper};
 for(const k of processes){
  const kept=Object.entries(f[k]??{}).filter(([id])=>!upperParts(id));
  const parts=Object.entries(a[k]??{});
  if(parts.some(([id])=>!upperParts(id)))throw Error('В образце есть обработка основного шкафа.');
  if(kept.length||parts.length)f[k]=Object.fromEntries([...kept,...parts]);
  else delete f[k];
 }
 // Let the same height and section rules as in the questionnaire reject
 // incompatible templates before the in-progress draft is touched.
 updateBodySize(f);
 const spec=wardrobeSpec(f),built=checkedCabinet(spec);
 for(const k of processes)for(const id of Object.keys(a[k]??{})){
  if(!spec[k]?.[id]||!built.parts.some(p=>p.key===id))throw Error('Не удалось перенести обработку детали '+id+'.');
 }
 return {fields:f,built};
}

// Show the actual generated front elevation, with panels in depth order.
export function productImage(built){
 const box=document.createElement('div');box.className='wl-image';
 const svg=(tag,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  return el;
 };
 const items=built.parts.map(p=>p.item).sort((a,b)=>a.z-b.z);
 const left=Math.min(...items.map(i=>i.x-i.width/2)),right=Math.max(...items.map(i=>i.x+i.width/2));
 const base=Math.min(...items.map(i=>i.elevation_mm)),top=Math.max(...items.map(i=>i.elevation_mm+i.height));
 const view=svg('svg',{viewBox:[left-12,-top-12,right-left+24,top-base+24].join(' '),'aria-hidden':'true'});
 for(const p of items)view.append(svg('rect',{x:p.x-p.width/2,y:-p.elevation_mm-p.height,width:p.width,height:p.height,
   fill:p.blank_axis==='front'?'#dceae2':'#efe6d6',stroke:'#35654e','stroke-width':Math.max(1,(right-left)/240)}));
 box.append(view);return box;
}
