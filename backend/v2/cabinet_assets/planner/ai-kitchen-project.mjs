import {prepareAssistantPlan,applyAssistantPlan,selectedCarcass,assistantStamp} from './assistant-model.mjs';
import {boardFixingChoices,isBase,kitchenFields,kitchenFoot,kitchenModels,kitchenSpec} from './ai-kitchen.mjs';
import {splitPlinths,joinPlinths} from './wardrobe-plinth-runs.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {assemblyRearGap,dimensionPatch,kitchenSettings,rotateXZ} from './furniture-core.mjs';
import {defaultFixture,fixturePlans} from './worktop-fixtures.mjs';

import {isTall} from './kitchen-workshop.mjs';
const defaults=()=>globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS;
export function materialRole(key,item){
 if(item.blank_front_frame||item.blank_shelf&&!item.blank_shelf.startsWith('board/'))return null;
 if(key==='back'||(item.blank_thickness_mm===3&&/^drawer-\d+-\d+-bottom$/.test(key)))return 'back';
 if(key==='plinth')return 'plinth';
 return item.blank_axis==='front'?'front':'body';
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
// Each row is a connected set along the same rear datum and rotation.
// Height is deliberately absent so a previously edited neighbour can be realigned.
export function lowerMembers(items){
 return items.flatMap(it=>{
  const m=it.assistant_carcass;
  if(m?!isBase(m.spec.kitchenModel)||it.item_id!==m.group_id+(m.spec.kitchenModel==='base-dishwasher'?':dishwasher-face':':bottom'):!kitchenSettings(it))return [];
  const rot=it.rotation??0,p=rotateXZ(it.x,it.z,-rot);
  if(m?.spec.kitchenModel==='base-dishwasher'){const s=m.spec;return [{id:m.group_id,itemId:it.item_id,name:m.name,rotation:rot,back:p.z-it.depth/2-s.depth-assemblyRearGap(s,18,it.countertopDepthMm),lo:p.x-s.width/2,hi:p.x+s.width/2,height:s.height+kitchenFoot(s.feet.article).height,topThickness:38}];}
  return [{id:m?.group_id??it.item_id,itemId:it.item_id,name:m?.name??it.name,rotation:rot,
   back:m?p.z+it.depth/2-m.spec.depth-assemblyRearGap(m.spec,surroundLayout(m.spec).maxZ-m.spec.depth/2,it.countertopDepthMm):p.z-it.depth/2-kitchenSettings(it).rearServiceGapMm,lo:p.x-it.width/2,hi:p.x+it.width/2,
   height:m?m.spec.height+kitchenFoot(m.spec.feet.article).height:it.height,topThickness:m?38:kitchenSettings(it).countertopThicknessMm}];
 });
}
export function kitchenRow(members,id){
 const seed=members.find(c=>c.id===id);if(!seed)return [];
 const matches=members.filter(c=>c.rotation===seed.rotation&&Math.abs(c.back-seed.back)<=1);
 const found=new Set([seed]);
 for(const x of found)for(const y of matches)if(Math.abs(x.lo-y.hi)<=1||Math.abs(x.hi-y.lo)<=1)found.add(y);
 return [...found].sort((a,b)=>a.lo-b.lo);
}
export function standardFields(adapter,id){
 const f=kitchenFields(id,null,adapter.state.kitchenShelfFixing),members=lowerMembers(adapter.items);
 const active=adapter.selected?.assistant_carcass?.group_id??adapter.selected?.item_id;
 const datum=(members.find(x=>x.id===active)??members.at(-1))?.height??820;
 if(isBase(id)){f.height=datum-kitchenFoot(f.feet).height;f.handle='118124';}
 else if(!isTall(id))f.elevation=datum+38+600;
 if(id==='tall-appliance')f.handle='118124';
 if(['tall-open','tall-fridge'].includes(id))f.handle='none';
 f.materials=kitchenMaterials(null);
 const recent=adapter.items.findLast(it=>it.assistant_carcass?.spec.kitchenMaterials)?.assistant_carcass.spec.kitchenMaterials;
 if(recent)Object.assign(f.materials,{body:recent.body,front:recent.front});
 return f;
}
export function saveKitchen(adapter,{fields,current=null,heightIds=[],materialRoles=[],wholeKitchen=false,projectFixing=null,fixture,stamp,rowPosition}){
 if(stamp!==undefined&&stamp!==assistantStamp(adapter))throw Error('Проект изменился. Откройте карточку шкафа заново.');
 const original=adapter.selected?.item_id,state={...adapter.state,items:structuredClone(adapter.items)};
 let selected=original;
 const draft=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(it=>it.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
 const owned=current?.metadata.group_id;
 if(owned&&adapter.selected?.assistant_carcass?.group_id!==owned)throw Error('Выбран другой шкаф. Откройте его карточку.');
 function apply(spec,update,name,fit){
  const m=spec.kitchenMaterials??kitchenMaterials(null);
  const target=selectedCarcassIfUpdating(update);
  if(!update){const used=new Set(draft.items.map(it=>it.assistant_carcass?.name));let i=1;const stem='ИИ · '+kitchenModels.find(x=>x.id===spec.kitchenModel).name;while(used.has(stem+' '+i))i++;name=stem+' '+i;}
  const plan=prepareAssistantPlan(draft,{action:update?'update':'create',spec},{cabinetName:name??target?.metadata.name,
   rowPosition:update?undefined:rowPosition,defaultMaterial:m.body,bodyMaterialId:m.body,frontMaterialId:m.front});
  const gid=plan.items[0].assistant_carcass.group_id;
  const segments=splitPlinths(plan.next);
  for(const it of segments){
   if(it.assistant_carcass?.group_id!==gid)continue;
   const key=it.item_id.slice(gid.length+1),role=materialRole(key,it);
   if(role&&m.parts[key])it.body_variant_id=m.parts[key];
   else if(['back','plinth'].includes(role)){
    const previous=target?.items.find(p=>p.item_id===it.item_id);
    if(previous&&!target.metadata.spec.kitchenMaterials?.parts?.[key])it.body_variant_id=previous.body_variant_id;
   }
   if(key==='bottom'&&(['base-sink','base-oven','base-drawer-unit'].includes(spec.kitchenModel)||spec.kitchenModel==='base-corner'&&spec.workshop?.sink)){
    const kind=spec.kitchenModel==='base-oven'?'hob':spec.kitchenModel==='base-drawer-unit'?null:'sink';
    const sink=fit===undefined?(!update&&kind?defaultFixture(kind):it.worktop_fixture):fit;
    if(sink)it.worktop_fixture={...sink};else delete it.worktop_fixture;
   }
  }
  plan.next=joinPlinths(segments);applyAssistantPlan(draft,plan);return gid;
 }
 function selectedCarcassIfUpdating(id){
  if(!id)return null;
  draft.select(draft.items.find(it=>it.assistant_carcass?.group_id===id)?.item_id);
  return selectedCarcass(draft);
 }
 const activeFields=projectFixing?{...fields,shelfFixing:projectFixing,shelfChoices:boardFixingChoices(fields.shelfChoices,projectFixing)}:fields;
 const active=apply(kitchenSpec(activeFields),owned,current?.metadata.name,fixture),activeItem=selected;
 const datum=isBase(fields.id)?fields.height+kitchenFoot(fields.feet).height:null;
 const targets=new Set(heightIds.filter(id=>id!==active));
 const kitchenGroups=new Map(draft.items.filter(p=>p.assistant_carcass?.spec.kitchenModel).map(p=>[p.assistant_carcass.group_id,p.assistant_carcass]));
 for(const [id,meta] of kitchenGroups){
  const fixShelves=Boolean(projectFixing&&meta.spec.kitchenModel!=='base-sink');
  const changeFinish=wholeKitchen&&materialRoles.length>0;
  if(id===active||!(targets.has(id)||changeFinish||fixShelves))continue;
  const c=selectedCarcassIfUpdating(id),materials=kitchenMaterials(c);
  if(changeFinish)for(const role of materialRoles)materials[role]=fields.materials[role];
  const spec={...meta.spec,kitchenMaterials:materials};
  let rebuiltShelves=false;
  if(fixShelves){
   spec.kitchenShelfFixing=projectFixing;
   const before=spec.shelfChoices?.[0]??Array(spec.shelves).fill('board/95388');
   const after=boardFixingChoices(before,projectFixing);
   rebuiltShelves=after.some((v,i)=>v!==before[i]);
   if(rebuiltShelves)spec.shelfChoices=[after];
  }
  const resize=targets.delete(id);
  if(resize||rebuiltShelves){
   if(resize)spec.height=datum-kitchenFoot(spec.feet.article).height;
   apply(spec,id,meta.name);
  }else{
   const metadata={...meta,spec};
   draft.state.items=draft.items.map(it=>{
    if(it.assistant_carcass?.group_id!==id)return it;
    const key=it.item_id.slice(id.length+1),role=materialRole(key,it);
    return {...it,assistant_carcass:metadata,body_variant_id:changeFinish&&materialRoles.includes(role)?materials.parts[key]??materials[role]:it.body_variant_id};
   });
  }
 }
 for(let i=0;i<draft.items.length;i++){
  const item=draft.items[i];if(!targets.has(item.item_id)||!kitchenSettings(item))continue;
  const next=dimensionPatch(item,{height:datum},draft.room);draft.items[i]=next;
  const err=draft.validate(next,draft.items);if(err)throw Error(item.name+' · '+err);
 }
 if(owned&&datum!=null&&(!state.upperMountingRule||state.upperMountingRule==='worktop600')){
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
 const issue=fixturePlans(draft.items,draft.room).find(f=>f.error);if(issue)throw Error(issue.error);
 adapter.state.items=draft.items;
 if(projectFixing)adapter.state.kitchenShelfFixing=projectFixing;
 adapter.select(activeItem);adapter.notify();return active;
}
