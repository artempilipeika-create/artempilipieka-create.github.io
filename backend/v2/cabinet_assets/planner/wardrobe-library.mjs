// Library records contain editable construction inputs, never a scene or its coordinates.
import {buildCarcass} from './carcass-model.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {prepareHeightFields} from './wardrobe-trim-layout.mjs';
import {clearSection,layoutSourceKeys,sectionContents} from './wardrobe-ready-layouts.mjs';
import {sectionOf,levelOf,nicheSlot,isRightBank,sectionWidths} from './wardrobe-layout.mjs';
import {trimBanks} from './wardrobe-niches.mjs';
import {shelfRows} from './shelf-choices.mjs';
import {rodRoom,planRods,fitRodDepth} from './wardrobe-rods.mjs';
import {surroundFace} from './wardrobe-surround.mjs';

export const isWardrobe=s=>Boolean(s&&['shelves','divided'].includes(s.recipe)&&!s.kitchenModel&&!s.workshop&&!s.dresser&&!s.desk);
export function checkedCabinet(spec,options={}){
 if(!isWardrobe(spec))throw Error('Выберите распашной шкаф.');
 if(spec.drawerBanks?.some(b=>b&&!b.layout))throw Error('Привяжите шуфляды к нишам в разделе «Наполнение».');
 const built=buildCarcass(spec,{idPrefix:'library',...options});
 const issues=[...built.drawerIssues,...built.rodIssues];
 if(issues.length)throw Error(issues.join(' '));
 return built;
}

function roleOf(item,key,spec){
 if(['back','back-right','mezz-back'].includes(key))return 'back';
 if(item.blank_axis==='front'||surroundFace(key,spec))return 'front';
 if(/^drawer-\d+-\d+-(bottom|rear)$/.test(key)&&item.blank_thickness_mm===16)return 'metal';
 if(spec.thickness!==18&&/^drawer-\d+-\d+-/.test(key))return 'drawer';
 return 'body';
}

// Compare hand-edited parts with their original generated values, not with their
// current world coordinates. Store only transferable overrides on surviving parts.
export function captureFinishes(current,built,sourceKeys,changed={},resetSides=false){
 if(!current)return {};
 const byId=new Map(current.items.map(i=>[i.item_id,i]));
 const generated=new Map(current.originalItems.map(i=>[i.item_id,i]));
 const finishes={};
 for(const {key,item} of built.parts){
  const id=sourceKeys?sourceKeys.get(key):current.metadata.group_id+':'+key;
  const old=byId.get(id),base=generated.get(id);
  if(!old||!base||old.blank_thickness_mm!==item.blank_thickness_mm||old.blank_shelf?.split('/')[0]!==item.blank_shelf?.split('/')[0])continue;
  const role=roleOf(item,key,built.spec),p={};
  if(old.name!==base.name)p.name=old.name;
  if(old.production_note)p.production_note=old.production_note;
  if(!changed[role]&&old.body_variant_id&&old.body_variant_id!==item.body_variant_id)p.material=old.body_variant_id;
  if(old.blank_binding?.mounting&&old.blank_binding.mounting!==base.blank_binding?.mounting)p.mounting=old.blank_binding.mounting;
  if(!(resetSides&&['left','right'].includes(key))){
   const edges=old.blank_edge_overrides??[...old.blank_edge_code].map((v,i)=>v===base.blank_edge_code[i]?'-':v).join('');
   if(/[01]/.test(edges))p.edges=edges;
   if(old.blank_edge_thickness_mm!==base.blank_edge_thickness_mm&&old.blank_edge_thickness_mm!=null)p.edge_mm=old.blank_edge_thickness_mm;
  }
  if(Object.keys(p).length)finishes[key]={role,thickness:item.blank_thickness_mm,...p};
 }
 return finishes;
}

export function savedFinishes(finishes,keys,changed={},resetSides=false){
 const result={};
 for(const [key,original] of keys??Object.keys(finishes).map(k=>[k,k])){
  if(!Object.hasOwn(finishes,original))continue;
  const p={...finishes[original]};
  if(changed[p.role]||p.role==='drawer'&&changed.body)delete p.material;
  if(resetSides&&['left','right'].includes(key)){delete p.edges;delete p.edge_mm;}
  result[key]=p;
 }
 return result;
}

export function finishPanels(finishes){
 return (item,key)=>{
  const p=finishes?.[key];
  if(!p||p.thickness!==item.blank_thickness_mm)return;
  if(p.name)item.name=p.name;
  if(p.production_note)item.production_note=p.production_note;
  if(p.material&&!item.blank_front_material&&!item.blank_front_frame&&(!item.blank_shelf||item.blank_shelf.startsWith('board/')))item.body_variant_id=p.material;
  if(p.mounting&&item.blank_binding&&!item.blank_shelf)item.blank_binding={...item.blank_binding,mounting:p.mounting};
  if(item.blank_front_frame||item.blank_front_material||item.blank_thickness_mm<10)return;
  if(p.edges&&item.blank_axis!=='front'){
   item.blank_edge_overrides=p.edges;
   item.blank_edge_code=[...item.blank_edge_code].map((v,i)=>p.edges[i]==='-'?v:p.edges[i]).join('');
  }
  if(p.edge_mm!=null)item.blank_edge_thickness_mm=p.edge_mm;
 };
}

export function copyWardrobe(record){
 if(record.kind!=='wardrobe'||!isWardrobe(record.spec))throw Error('Выберите распашной шкаф из библиотеки.');
 const f=structuredClone(record.spec);
 f.sectionShelves??=Array(f.sections).fill(f.shelves);
 for(const key of ['rods','fittings'])for(const row of f[key]??[])row.id=crypto.randomUUID();
 prepareHeightFields(f);
 f.drawerFixing??=f.drawerBanks?.find(b=>b?.coverFixing)?.coverFixing??'cam_dowel';
 f.clearLayout=true;
 return f;
}

// Keep niche coordinates local. In particular section 4 does not follow the
// numbering of the first three drawer banks (including their right columns).
export function mapSectionPart(key,from,to){
 if(key==='shelf-base-'+from)return 'shelf-base-'+to;
 const m=/^(shelf-(?:niche-)?|niche-|drawer-)(\d+)(-.*)$/.exec(key);
 if(!m)return null;
 const n=Number(m[2]),drawer=m[1]==='drawer-';
 if((drawer?sectionOf(n):n)!==from)return null;
 return m[1]+(drawer?nicheSlot(to,levelOf(n),Number(isRightBank(n))):to)+m[3];
}
function remapParts(parts,from,to){
 const out={};
 for(const [key,value] of Object.entries(parts??{})){
  const next=mapSectionPart(key,from,to);
  if(next)out[next]=structuredClone(value);
 }
 return out;
}

export function captureSection(spec,i){
 if(!isWardrobe(spec)||!Number.isInteger(i)||i<0||i>=spec.sections)throw Error('Выберите секцию шкафа.');
 if(!sectionContents(spec,i))throw Error('В секции пока нет наполнения. Добавьте полку, штангу, фурнитуру или шуфляды.');
 const count=spec.sectionShelves[i],banks=[];
 for(const [slot,bank] of (spec.drawerBanks??[]).entries()){
  if(!bank||sectionOf(slot)!==i)continue;
  if(!bank.layout)throw Error('Сначала привяжите блок шуфляд к нише.');
  banks.push({level:levelOf(slot),column:Number(isRightBank(slot)),bank});
 }
 const local=prop=>(spec[prop]??[]).filter(v=>v.section===i).map((v,index)=>({...v,section:0,...(v.id?{id:prop+index}:{})}));
 return structuredClone({kind:'section',width:sectionWidths(spec)[i],height:spec.height,depth:spec.depth,count,
  choices:shelfRows(spec)[i],levels:spec.shelfLevels?.[i]??Array(count).fill(null),locks:spec.gapLocks?.[i]??[],
  topGap:spec.topGaps?.[i]??null,splits:local('nicheSplits'),rods:local('rods'),fittings:local('fittings'),banks,
  ...(spec.partFits?{partFits:remapParts(spec.partFits,i,0)}:{}),
  machining:remapParts(spec.machining,i,0),cutouts:remapParts(spec.cutouts,i,0),lighting:remapParts(spec.lighting,i,0)});
}

export function fillSection(fields,i,record,keys){
 if(record.kind!=='section'||!Number.isInteger(i)||i<0||i>=fields.sections||fields.desk||fields.dresser||fields.kitchenModel)
  throw Error('Выберите секцию распашного шкафа.');
 const f=structuredClone(fields),s=structuredClone(record);
 const previous=sectionContents(f,i);
 clearSection(f,i);
 f.sectionShelves[i]=s.count;
 f.clearLayout=true;
 f.shelfChoices=shelfRows(f);f.shelfChoices[i]=s.choices;
 f.shelfLevels??=f.sectionShelves.map(n=>Array(n).fill(null));f.shelfLevels[i]=s.levels;
 f.gapLocks??=f.sectionShelves.map(()=>[]);f.gapLocks[i]=s.locks;
 f.topGaps??=f.sectionShelves.map(()=>null);f.topGaps[i]=s.topGap;
 const notes=[];
 if(s.splits.length) (f.nicheSplits??=[]).push(...s.splits.map(v=>({...v,section:i})));
 for(const {level,column,bank} of s.banks){
  const slot=nicheSlot(i,level,column);
  (f.drawerBanks??=[])[slot]=bank;
  if(bank.coverFixing&&f.drawerFixing&&bank.coverFixing!==f.drawerFixing&&!notes.length)
   notes.push('Крепление полок шуфляд принято по настройке шкафа.');
 }
 if(f.drawerBanks)f.drawerBanks=trimBanks(f.drawerBanks,f.sections);
 for(const key of ['lighting','machining','cutouts','partFits']){
  const entries=remapParts(s[key],0,i);
  if(Object.keys(entries).length)Object.assign(f[key]??={},entries);
 }
 if(s.fittings.length)(f.fittings??=[]).push(...s.fittings.map(v=>({...v,id:crypto.randomUUID(),section:i})));
 const placed=planRods(f);
 for(const saved of s.rods){
  const rod={...saved,section:i,id:crypto.randomUUID()};
  const fit=fitRodDepth(f,rod,rodRoom(f,rod),placed);
  if(!fit)throw Error('Проверьте глубину секции и крепления штанг. Недостаточно места для держателей.');
  if(fit.rod.fromBack!==rod.fromBack)notes.push('Во избежание пересечения креплений ось штанги смещена на глубину '+fit.rod.fromBack+' мм.');
  (f.rods??=[]).push(fit.rod);placed.push(fit.fitted);
 }
 for(const key of ['rods','fittings','nicheSplits'])if(!f[key]?.length)delete f[key];
 if(f.rods?.length>128||f.fittings?.length>128)throw Error('В шкафу может быть до 128 штанг и до 128 механизмов.');
 const spec=wardrobeSpec(f);
 for(const key of ['lighting','machining','cutouts','partFits'])for(const part of Object.keys(remapParts(s[key],0,i))){
  if(!spec[key]?.[part])throw Error('Не удалось перенести обработку детали '+part+'. Проверьте конструкцию секции.');
 }
 const built=checkedCabinet(spec);
 return {fields:f,keys:layoutSourceKeys(keys,[i],f.sections),built,previous,notes};
}
