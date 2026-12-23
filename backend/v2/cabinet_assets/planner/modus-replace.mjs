import {frameSetting} from './modus-frame.mjs';
import {colors,selection,finishes} from './modus-options.mjs';
import {resolveKitchenProfile} from './modus-kitchen.mjs';
import models from './modus-kitchen.json' with {type:'json'};
import catalogue from './modus-pulls.json' with {type:'json'};
import {installedProduct} from './modus-install.mjs';
import {modusLabel} from './pull-catalogue.mjs';
import {doorHandle} from './wardrobe-door-hardware.mjs';
import {mountedPlan} from './modus-runs.mjs';

const label=Object.fromEntries(Object.entries(colors).map(([k,[v]])=>[k,v]));
const sourceColor=(from,color)=>from==='all'||from===color||from==='black'&&['A25','A26'].includes(color);
const match=(article,to)=>{
 const p=catalogue[article];
 return p&&Object.values(catalogue).find(q=>q.modus===p.modus&&q.color===to&&q.length===p.length);
};
function manual(s,key){
 return Boolean(s.kitchenOverrides?.includes('handle')||s.kitchenPullMap?.[key]||
   Object.values(s.handleGroups??{}).some(g=>g.manual?.includes(key)));
}
function refs(s){
 const rows=Object.entries(s.front?.handles??{});
 for(const [slot,bank] of (s.drawerBanks??[]).entries())bank?.faces?.forEach((face,i)=>{
  if(face?.handle)rows.push(['drawer-'+slot+'-'+i+'-face',face.handle]);
 });
 if(s.surround?.upper?.handle)rows.push(['mezz-door',s.surround.upper.handle]);
 return rows;
}

// Recolour a draft, never the saved production defaults. No change of cross-section or length.
export function replacementPlan(input,from,to,only=null,schedule=[],kitchenOnly=false){
 if(!Object.hasOwn(label,to)||!['all','black',...Object.keys(label)].includes(from))throw Error('Выберите исходную и новую отделку.');
 const items=structuredClone(input),changes=[],skipped=[],seen=new Set(),available=new Set();
 const update=(host,field,locked,caption,install)=>{
  const article=host?.[field],p=catalogue[article];
  if(!p)return;
  available.add(article);
  if(!sourceColor(from,p.color)||to===p.color||only&&article!==only)return;
  const q=match(article,to);
  if(locked||!q){
   if(caption)skipped.push(caption+' · '+article+' · '+(locked?'индивидуальная настройка':'нет '+to+' для этой длины и серии'));
   return;
  }
  installedProduct(q,install);
  host[field]=q.article;
  if(caption)changes.push(caption+' · '+modusLabel(article,install??null)+' → '+q.finish+' '+q.color);
 };
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g||seen.has(g.group_id))continue;
  seen.add(g.group_id);
  const s=g.spec,caption=g.name||it.name;
  if(kitchenOnly&&!s.kitchenModel)continue;
  const protectedGroup=manual(s,'');
  if(!only)for(const [key,h] of Object.entries(s.front?.hinges??{})){
   const code=h.modusFrame;
   if(!code)continue;
   const {mount,finish,glass}=selection(code,h.modusHandle,h.modusOptions);
   if(finish===to||!sourceColor(from,finish))continue;
   const title=caption+' · '+code+' · '+(key.endsWith('right')?'справа':'слева');
   if(!finishes(code,h.modusHandle).includes(to)){
    skipped.push(title+' · нет '+to+(h.modusHandle?.divs?' для комплекта с разделителями':''));continue;
   }
   const next=frameSetting(code,h.modusHandle,{mount,finish:to,glass:[...glass]});
   changes.push(title+' · '+finish+' → '+to+(next.article!==h.article?' · петля '+next.article:''));
   s.front.hinges[key]={...h,...next};
  }
  for(const [key,h] of refs(s))update(h,'article',manual(s,key),caption,h?.install);
  for(const h of Object.values(s.handleGroups??{}))update(h,'article',protectedGroup,null,h.install);
  for(const h of [s.workshop,s.kitchenBasket])update(h,'pull',protectedGroup,caption,s.kitchenHandlePosition?.install);
  update(s,'kitchenBasePull',protectedGroup,null,s.kitchenHandlePosition?.install);
  update(s.kitchenPenalLowerHandle,'article',protectedGroup,null,s.kitchenPenalLowerHandle?.install);
  for(const fit of [s.kitchenKB,s.kitchenModusFit]){
   if(!fit||only||!sourceColor(from,fit.color)||fit.color===to)continue;
   if(protectedGroup||!models.profiles[fit.sku]?.colors.includes(to)){
    skipped.push(caption+' · '+fit.sku+' · '+(protectedGroup?'индивидуальная настройка':'нет '+to));continue;
   }
   changes.push(caption+' · '+fit.sku+' '+fit.color+' → '+to);fit.color=to;
  }
  // JSON reopens duplicate carcass metadata on every board.
  for(const board of items)if(board.assistant_carcass?.group_id===g.group_id){
   board.assistant_carcass.spec=s;
   const key=board.item_id.slice(g.group_id.length+1);
   update(board.blank_edge_pull,'article',manual(s,key),null,board.blank_edge_pull?.install);
   if(board.blank_axis==='front')doorHandle(board);
  }
 }
 const rows=structuredClone(schedule);
 if(!only)for(const [index,row] of rows.entries()){
  if(row.color===to||!sourceColor(from,row.color))continue;
  const title='Ведомость № '+(index+1)+' · '+row.sku;
  try{
   resolveKitchenProfile(models,{...row,color:to},items);
   changes.push(title+' · '+row.color+' → '+to);
   row.color=to;
  }catch(e){skipped.push(title+' · '+e.message);}
 }
 const warnings=mountedPlan(items).warnings.map(w=>w.message);
 return {items,changes,skipped,available:[...available],warnings,rows};
}

export function projectReplacement(parent,app,initial,close,canApply){
 const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const box=node('details'),head=node('summary','Единая отделка Modus · рамки, ручки и профили');
 head.style.cssText='font-weight:bold;cursor:pointer;color:var(--green)';
 box.append(head);parent.append(box);
 const form=node('div');form.className='row';box.append(form);
 function choice(title,values){
  const label=node('label',title),select=node('select');
  for(const [k,v] of values)select.add(new Option(v,k));
  select.setAttribute('aria-label',title);label.append(select);form.append(label);return select;
 }
 const shades=Object.entries(label).map(([k,v])=>[k,v+' '+k]);
 const scope=choice('Где применить',[['kitchen','Кухня и ведомость'],['project','Весь проект']]);
 const from=choice('Было',[['all','Все отделки'],['black','Чёрные A25 и A26'],...shades]);
 const to=choice('Стало',shades);to.value='A21';
 const swatch=node('span');swatch.setAttribute('aria-hidden','true');
 swatch.style.cssText='display:inline-block;vertical-align:middle;border:1px solid #84968f;border-radius:4px;width:28px;height:13px;margin-left:6px';
 to.before(swatch);
 const filter=choice('Серия и размер',[['','Все совместимые позиции']]);
 const button=node('button','Применить замену'),summary=node('p'),list=node('div');
 button.type='button';button.className='save';button.disabled=true;
 summary.setAttribute('role','status');
 list.style.cssText='max-height:210px;overflow:auto;line-height:1.55';
 box.append(node('p','Выберите отделку и проверьте список. Размеры, стёкла, посадка петель и индивидуальные назначения ручек сохранятся. Шаблоны в кабинете не изменятся.'),summary,list,button);
 let draft,stamp;
 function review(){
  button.disabled=true;list.replaceChildren();swatch.style.backgroundColor=colors[to.value][1];
  try{
   stamp=JSON.stringify([initial.items,initial.kitchenModus]);
   draft=replacementPlan(initial.items,from.value,to.value,filter.value,initial.kitchenModus,scope.value==='kitchen');
   const chosen=filter.value;filter.options.length=1;
   for(const article of draft.available)filter.add(new Option(modusLabel(article),article));
   if(chosen&&draft.available.includes(chosen))filter.value=chosen;
   summary.textContent='Изменений '+draft.changes.length+' · пропущено '+draft.skipped.length;
   for(const text of [...draft.skipped,...draft.changes,...draft.warnings])list.append(node('div',text));
   button.disabled=!draft.changes.length;
  }catch(e){summary.textContent=e.message;}
 }
 scope.onchange=()=>{filter.value='';};form.onchange=review;box.ontoggle=()=>{if(box.open)review();};
 button.onclick=()=>{
  if(app.bridge.state()!==initial||app.workspace?.isClient()||!app.bridge.productionTools()||stamp!==JSON.stringify([initial.items,initial.kitchenModus])){
   button.disabled=true;summary.textContent='Проект изменился. Откройте расчёт повторно.';return;
  }
  if(!canApply()){summary.textContent='Сначала примените изменения ведомости или отмените правку.';return;}
  app.interaction?.cancel();
  app.history.run('Замена отделки Modus',()=>{
   initial.items=draft.items;
   if(initial.kitchenModus)initial.kitchenModus=draft.rows;
  });
  app.bridge.refresh();app.sync?.();close();
 };
}
