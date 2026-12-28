import {category,isPanel} from './part-register.mjs';

// Keep the ordinary importer path intact. These options apply only to a copy
// assembled by the regular exporter after its stock, source and fitting checks.
const labels={body:'Корпус',front:'Фасады',toe:'Цоколь',trim:'Фальшпланки',light:'Подсветка',hardware:'Фурнитура'};
export function arrangeBlocks(payload,items){
 const panels=new Map(items.map(p=>[p.item_id,p]));
 for(const row of payload.items){
  const block=row.cabinet_block;
  // Do not split a drawer, mezzanine, hutch or other existing native assembly.
  if(!block||block.drawer_key||block.module_key)continue;
  const panel=panels.get(row.blank_item_id);
  const group=panel?category(panel):'';
  const key=row.wardrobe_trim?'trim':row.light_system?'light':
   !panel?'hardware':['front','toe','trim'].includes(group)?group:'body';
  block.module_key='section-'+key;
  block.module_name=labels[key];
 }
 return payload;
}
export function detachable(p){
 return isPanel(p)&&!p.bazis_file&&!p.blank_cutouts?.length&&!p.blank_site_trim&&
  !p.blank_lamination&&!p.blank_glass&&!p.blank_hook&&!p.blank_edge_pull&&!p.blank_front_frame&&
  !p.blank_machining?.some(c=>c.lightSystem)&&!p.draft_execution;
}
export const panelWarning='Отдельная панель без сопряжённой фурнитуры и присадки от крепежа. Только для сверки. Для изготовления передайте изделие целиком.';
export function detachPanel(payload,item){
 const matches=payload.items.filter(r=>r.blank_item_id===item?.item_id);
 const row=matches[0];
 if(!detachable(item)||matches.length!==1||!row?.blank||!row.source_file||!row.source_sha256||
   row.metal_drawer_materials||row.wardrobe_trim||row.sink_kit||row.glass_shelf||
   row.blank.modus_components||row.blank.edge_grip||row.blank.kb_upper||row.wardrobe_z1_front||
   row.blank.front_material||row.blank.machining?.some(c=>c.lightSystem)){
   throw Error('Эта деталь входит в специальный комплект. Передайте всё изделие.');
 }
 const entry={...row,index:1};
 // Preserve source identity, actual placement, machining, material and mark.
 return {format:payload.format,minimum_importer:payload.minimum_importer,
  exported_at:payload.exported_at,production_schema:payload.production_schema,
  facade_gap_mm:payload.facade_gap_mm,hierarchical_positions:false,
  project_name:payload.project_name+' · '+row.name+' · для сверки',project_note:panelWarning,
  technical_notes:[panelWarning],room:{width:payload.room.width,height:payload.room.height,depth:payload.room.depth},
  skipped_non_bazis:[],wall_finishes:{panels:[],lights:[]},kitchen_production:{runs:[],native_accessories_supported:false},
  items:[entry]};
}

// Only already-exported plain panels may be isolated for review. Each source
// is checked by the single-panel export and the native payload is never edited.
export function panelDelta(groups,last){
 if(!last)return [];
 const changes=[];
 for(const group of groups){
  if(!Object.hasOwn(last,group.key))continue;
  const prior=new Map(last[group.key].map(p=>[p.item_id,p]));
  for(const p of group.items){
   const old=prior.get(p.item_id);
   if(!old||!detachable(p))continue;
   const direct=it=>{
    const {assistant_carcass,...fields}=it;
    return signature(fields);
   };
   if(direct(p)!==direct(old))changes.push({group:group.key,title:group.name,item:p});
  }
 }
 return changes;
}
export function panelSet(payload,items){
 if(!items.length||items.some(p=>!p?.item_id)||new Set(items.map(p=>p.item_id)).size!==items.length)
  throw Error('Выберите изменённые детали без повторов.');
 const parts=items.map(p=>detachPanel(payload,p));
 return {...parts[0],project_name:payload.project_name+' · Выбранные детали для сверки · '+items.length,
  items:parts.map((p,i)=>({...p.items[0],index:i+1}))};
}

// No cross-tab store of project contents. Only the current tab and signed-in
// project can recall a previous export after a refresh. Unsaved scenes stay in memory.
const transient=new WeakMap();
const cacheKey=(user,project)=>'mf-exchange:v1:'+JSON.stringify([String(user),String(project)]);
export function exportHistory(scene,owner,project,getStore=()=>globalThis.sessionStorage){
 const key=owner&&project?cacheKey(owner,project):null;
 const local=transient.get(scene);
 let last=local?.key===key?local.last:undefined;
 if(key)try{
  const record=JSON.parse(getStore().getItem(key)||'null');
  if(record&&typeof record==='object'&&!Array.isArray(record)&&
    Object.values(record).every(rows=>Array.isArray(rows)&&rows.length&&rows.every(p=>typeof p?.item_id==='string')))last=record;
 }catch{}
 return {last,save(snapshot){
  transient.set(scene,{key,last:snapshot});
  if(!key)return false;
  try{
   const store=getStore();
   store.removeItem(key);
   const raw=JSON.stringify(snapshot);
   // Leave space for the editor's draft even with large wardrobes.
   if(raw.length>1200000)return false;
   store.setItem(key,raw);return true;
  }catch{return false;}
 }};
}

export const signature=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function reviewedProducts(groups,doc){
 const ids=new Set(doc.panels.map(row=>row.item).filter(Boolean));
 return new Set(groups.filter(g=>{
  const panels=g.items.filter(isPanel);
  return panels.length>0&&panels.every(p=>ids.has(p.item_id));
 }).map(g=>g.key));
}

// Compare the two real reports locally. Match panels by ID, never by ordinal
// position. Hole and band ordering may change after a rebuild in BAZIS.
export function compareMaps(reference,returned){
 function index(report){
  if(report?.schema!==1||!Array.isArray(report.panels)||!report.panels.length||report.panels.length>3500)throw Error('Выберите карту присадки БАЗИС версии 1.');
  const result=new Map();
  for(const p of report.panels){
   if(!p||typeof p.item!=='string'||!p.item.trim()||p.item.length>400||result.has(p.item))
    throw Error('Для сравнения карт нужны уникальные идентификаторы всех панелей.');
   if(!Array.isArray(p.size)||p.size.length!==3||!p.size.every(n=>Number.isFinite(n)&&n>0&&n<=10000)||
      typeof p.material!=='string'||typeof p.name!=='string'||typeof p.mark!=='string'||
      !Array.isArray(p.holes)||p.holes.length>2500||
      (p.edges!==undefined&&(!Array.isArray(p.edges)||p.edges.length>1000)))throw Error('Проверьте данные в карте панелей.');
   const holes=p.holes.map(h=>{
    const params=['x','y','z','dx','dy','dz','diameter','depth'].map(k=>h?.[k]);
    if(!params.every(n=>Number.isFinite(n)&&Math.abs(n)<50000)||h.diameter<=0||h.depth<=0)throw Error('Проверьте координаты и размеры отверстий в карте.');
    return params.map(n=>Math.round(n*1e5)/1e5).join(',');
   }).sort();
   const edges=p.edges?.map(e=>{
    if((e?.side!==null&&typeof e?.side!=='string')||!Number.isFinite(e.thickness)||e.thickness<0||typeof e.clip!=='boolean')throw Error('Проверьте кромку в карте.');
    return JSON.stringify([e.side,e.thickness,e.clip]);
   }).sort();
   result.set(p.item,{p,holes,edges});
  }
  return result;
 }
 const source=index(reference),target=index(returned),issues=[];
 let common=0,edges=0;
 for(const [id,before] of source){
  const after=target.get(id),a=before.p,b=after?.p;
  if(!after){issues.push(a.mark+' · '+a.name+' · нет в новой карте');continue;}
  common++;target.delete(id);
  const changes=[];
  if(a.name!==b.name)changes.push('название «'+a.name+'» → «'+b.name+'»');
  if(a.material!==b.material)changes.push('материал «'+a.material+'» → «'+b.material+'»');
  if(a.size.some((n,i)=>Math.abs(n-b.size[i])>.01))changes.push(a.size.join(' × ')+' → '+b.size.join(' × ')+' мм');
  if(signature(before.holes)!==signature(after.holes)){
   changes.push('присадка '+a.holes.length+' → '+b.holes.length+' отв.');
   const count=new Map();
   for(const hole of before.holes)count.set(hole,(count.get(hole)||0)-1);
   for(const hole of after.holes)count.set(hole,(count.get(hole)||0)+1);
   for(const [s,n] of count)if(n){
    const [x,y,z,dx,dy,dz,d,t]=s.split(',');
    changes.push((n<0?'убрано ':'добавлено ')+Math.abs(n)+' × Ø'+d+' глуб. '+t+' мм, XYZ '+[x,y,z].join(' / ')+', ось '+[dx,dy,dz].join(' / '));
   }
  }
  if(before.edges&&after.edges){
   edges++;
   if(signature(before.edges)!==signature(after.edges))changes.push('кромление, толщина или вычет отличаются');
  }
  if(changes.length)issues.push(b.mark+' · '+b.name+' · '+changes.join(' · '));
 }
 if(!common)throw Error('В картах нет общих панелей.');
 for(const {p} of target.values())issues.push(p.mark+' · '+p.name+' · добавлено в новой карте');
 return {issues,common,edges};
}
