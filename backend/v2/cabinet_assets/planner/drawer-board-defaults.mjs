// Select only real 16 mm catalogue variants; a manual panel assignment wins.
import {blumBoxes} from './blum-boxes.mjs';
import {hettichDrawers} from './hettich-drawers.mjs';
import catalogue from './workshop-drawer-kits.json' with {type:'json'};

const defaults=new Map();
const requests=new WeakMap();
const identity=m=>[m?.brand,m?.manufacturer,m?.name,m?.article,m?.decor,m?.code,m?.texture].filter(Boolean).join(' ');
export function drawerBoardFinish(system){
 if(system==='sink-white')return 'white';
 if(system==='sink-grey'||system==='sink-black')return 'grey';
 if(blumBoxes[system]?.stock===18)return null;
 const finish=(hettichDrawers[system]??blumBoxes[system]??catalogue[system])?.finish||'';
 return /орион|серый|графит|антрацит|серебристый|карбон/i.test(finish)?'grey':/белый/i.test(finish)?'white':null;
}
export function chooseDrawerBoard(items,finish){
 if(!['white','grey'].includes(finish))return null;
 const score=m=>{
  const s=identity(m);
  if(!m?.variant_id||Number(m.thickness)!==16||!/лдсп|дсп|chipboard/i.test(s))return 0;
  if(finish==='white'){
   if(!/\bEGGER\b/i.test(s))return 0;
   return /\bW960\s*SM\b/i.test(s)?2:/\bW960\s*ST9\b/i.test(s)?1:0;
  }
  if(/дуб|мрамор|бетон|камень|гранит|ясень|орех|сосн|oak|marble|concrete/i.test(s))return 0;
  if(!/сер(?:ый|ая|ое)|графит|gr[ae]y|graphite/i.test(s))return 0;
  return /(?:\b612\b|\bU7(?:08|32)\b)/i.test(s)?3:/серый|gr[ae]y/i.test(s)?2:1;
 };
 const candidates=items.filter(score);
 candidates.sort((a,b)=>score(b)-score(a)||String(a.variant_id).localeCompare(String(b.variant_id)));
 return candidates[0]??null;
}
export function defaultDrawerBoard(system){
 return defaults.get(drawerBoardFinish(system))?.variant_id??null;
}
const thinStock=['LNEDS08M.100.S02','LNEDS08M.423.S01','LNEDS08M.419.S01'];
export function defaultThinFloor(system){
 const i=system.startsWith('av-77-a')?1:system.startsWith('av-77-s')?2:0;
 return defaults.get(thinStock[i])?.variant_id??null;
}
export async function fetchThinFloors(bridge){
 if(thinStock.every(code=>defaults.has(code))){
  for(const code of thinStock)bridge.cacheMaterial(defaults.get(code));
  return;
 }
 await Promise.all(thinStock.map(async code=>{
  const result=await bridge.request('/catalogue/materials?q='+encodeURIComponent(code)+'&thickness=8&limit=100&personal=0');
  const hits=(result.items??[]).filter(m=>!m.personal&&m.variant_id&&m.article===code&&Number(m.thickness)===8);
  if(hits.length!==1)return;
  bridge.cacheMaterial(hits[0]);defaults.set(code,hits[0]);
 }));
}
export async function fetchDrawerBoardDefaults(bridge){
 if(requests.has(bridge))return requests.get(bridge);
 const pending=(async()=>{
  await Promise.all([['white',['W960','960']],['grey',['серый','графит','grey']]].map(async ([finish,queries])=>{
   if(defaults.has(finish)){bridge.cacheMaterial(defaults.get(finish));return;}
   for(const q of queries){
    const result=await bridge.request('/catalogue/materials?q='+encodeURIComponent(q)+'&thickness=16&limit=100&personal=0');
    const material=chooseDrawerBoard((result.items||[]).filter(card=>!card.personal),finish);
    if(!material)continue;
    bridge.cacheMaterial(material);defaults.set(finish,material);break;
   }
  }));
  return defaults;
 })();
 requests.set(bridge,pending);
 try{return await pending;}catch(error){requests.delete(bridge);throw error;}
}

globalThis.MF_DRAWER_BOARD_DEFAULTS={defaultDrawerBoard,fetchDrawerBoardDefaults};
