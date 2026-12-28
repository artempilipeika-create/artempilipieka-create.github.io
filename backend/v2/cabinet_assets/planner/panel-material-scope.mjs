import {blankMaterialError,blankStockThickness} from './blanks-model.mjs';
import {sectionOf,fittedPanelKey,gluePartKey} from './wardrobe-layout.mjs';
import {category,edgeEditable,productId} from './part-register.mjs';

const key=item=>item.item_id.slice((item.assistant_carcass?.group_id??'').length+1);
const ordinary=item=>item.blank_axis!=='front'&&!/(^|:)mezz-/.test(item.item_id);
export function sectionOfPanel(item){
 if(!item.assistant_carcass||!ordinary(item))return null;
 const id=key(item);
 const shelf=/^(?:shelf-(?:niche-|base-)?|niche-|back-section-)([0-3])(?:-|$)/.exec(id);
 if(shelf)return Number(shelf[1]);
 const drawer=/^drawer-(\d+)-/.exec(id);
 if(drawer)return sectionOf(Number(drawer[1]));
 return null;
}
export function panelTargets(items,active,scope,selected=[],boundaries=false){
 const group=productId(active),thickness=blankStockThickness(active);
 const section=scope.startsWith('section-')?Number(scope.slice(8)):null;
 const ids=new Set(selected);
 const common=new Set([section===0?'left':'divider-'+(section-1),section===active.assistant_carcass?.spec?.sections-1?'right':'divider-'+section]);
 const eligible=panel=>edgeEditable(panel)&&blankStockThickness(panel)===thickness;
 if(scope==='marked'){
  if(items.filter(it=>ids.has(it.item_id)&&eligible(it)).length!==ids.size)
   throw Error('Для группового назначения выберите плиты одной толщины. Другие материалы сохранены.');
 }
 return items.filter(panel=>{
  if(!eligible(panel))return false;
  if(scope==='marked')return ids.has(panel.item_id);
  if(scope==='one')return active.item_id===panel.item_id;
  if(productId(panel)!==group||!ordinary(panel))return false;
  if(section!=null)return sectionOfPanel(panel)===section||boundaries&&common.has(key(panel));
  return scope==='product'||scope==='group'&&category(panel)===category(active);
 });
}
export function setPanelDecor(items,targets,material){
 if(!material?.variant_id)throw Error('Выберите декор из каталога.');
 const marked=new Set(targets.map(it=>it.item_id)),out=[];
 for(const item of targets){
  if(String(item.body_variant_id)===String(material.variant_id))continue;
  const error=blankMaterialError(item,material);
  if(error)throw Error(error);
  if(Number(material.thickness)!==blankStockThickness(item))throw Error('Сохраните толщину исходного материала.');
  const id=item.blank_grain?.grid?.id;
  if(id&&items.some(v=>v.blank_grain?.grid?.id===id&&!marked.has(v.item_id)))
   throw Error('Выберите весь непрерывный рисунок или разделите группу.');
  out.push({...item,body_variant_id:material.variant_id});
 }
 if(!out.length)throw Error('Нет подходящих деталей для изменения декора.');
 return out;
}

// Part fits are repeated on all panels of an assistant assembly. Synchronise
// them only on an explicit assignment. Preserve all prior geometric options.
export function syncPanelDecor(items,changed,remember=true){
 const updates=new Map(changed.map(it=>[it.item_id,it]));
 const specs=new Map();
 for(const it of changed){
  const meta=it.assistant_carcass,s=meta?.spec,id=meta?.group_id,k=key(it);
  if(s&&it.blank_lamination){
   const role=gluePartKey(s,k);
   if(s.glueLayers?.[role]?.face){
    if(!specs.has(id))specs.set(id,{...s,glueLayers:structuredClone(s.glueLayers)});
    const next=specs.get(id);
    if(role==='bottom'&&s.desk&&items.some(other=>other.assistant_carcass?.group_id===id&&
       /^shelf-base-\d+$/.test(key(other))&&(updates.get(other.item_id)??other).body_variant_id!==it.body_variant_id))
      throw Error('Для склеенного дна тумб выберите оба дна или измените декор в анкете стола.');
    next.glueLayers[role].face=it.body_variant_id;
   }
   continue;
  }
  if(!s||s.kitchenModel||s.desk||s.dresser||s.coupeMS161||!fittedPanelKey(k)||
     !ordinary(it)||!remember&&!s.partFits?.[k]?.material||!it.body_variant_id)continue;
  if(!specs.has(id))specs.set(id,{...s,partFits:{...s.partFits}});
  const parts=specs.get(id).partFits;
  parts[k]={...parts[k],material:it.body_variant_id,stock:blankStockThickness(it)};
  if(Object.keys(parts).length>200)throw Error('Для одного шкафа доступно до 200 отдельных настроек деталей.');
 }
 if(!specs.size)return changed;
 for(const old of items){
  const spec=specs.get(old.assistant_carcass?.group_id);
  if(!spec)continue;
  const it=updates.get(old.item_id)??old;
  updates.set(old.item_id,{...it,assistant_carcass:{...it.assistant_carcass,spec}});
 }
 return [...updates.values()];
}
export function materialScopes(item){
 const options=[['current','Заменить исходный декор в изделиях'],['one','Выбранная деталь'],['marked','Отмеченные детали']];
 if(!ordinary(item))return options;
 options.push(['group','Такие же детали в изделии'],['product','Плиты изделия одной толщины']);
 const s=item.assistant_carcass?.spec;
 if(s&&!s.kitchenModel&&!s.desk&&!s.dresser)
  for(let i=0;i<s.sections;i++)options.push(['section-'+i,'Секция '+(i+1)+' · наполнение']);
 return options;
}
