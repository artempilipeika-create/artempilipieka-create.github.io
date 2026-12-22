import models from './modus-kitchen.json' with {type:'json'};
import catalogue from './modus-pulls.json' with {type:'json'};
import {installedProduct} from './modus-install.mjs';
import {modusLabel} from './pull-catalogue.mjs';
import {doorHandle} from './wardrobe-door-hardware.mjs';
import {mountedPlan} from './modus-runs.mjs';

const label={A25:'Чёрный браш',A26:'Чёрный',A21:'Латунь',A00:'Серебро',A11:'Белый матовый',A16:'Белый глянец',A18:'Титан',A04:'Инокс'};
const sourceColor=(from,color)=>from===color||from==='black'&&['A25','A26'].includes(color);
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
export function replacementPlan(input,from,to,only=null){
 if(!Object.hasOwn(label,to)||!['black',...Object.keys(label)].includes(from))throw Error('Выберите исходную и новую отделку.');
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
  const protectedGroup=manual(s,'');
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
 const warnings=mountedPlan(items).warnings.map(w=>w.message);
 return {items,changes,skipped,available:[...available],warnings};
}

export function projectReplacement(parent,app,initial,close,canApply){
 const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const box=node('details'),head=node('summary','Заменить отделку ручек Modus во всём проекте');
 head.style.cssText='font-weight:bold;cursor:pointer;color:var(--green)';
 box.append(head);parent.append(box);
 const form=node('div');form.className='row';box.append(form);
 function choice(title,values){
  const label=node('label',title),select=node('select');
  for(const [k,v] of values)select.add(new Option(v,k));
  select.setAttribute('aria-label',title);label.append(select);form.append(label);return select;
 }
 const colors=Object.entries(label).map(([k,v])=>[k,v+' '+k]);
 const from=choice('Было',[['black','Чёрные A25 и A26'],...colors]);
 const to=choice('Стало',colors);to.value='A21';
 const filter=choice('Серия и размер',[['','Все ручки и профили KB']]);
 const button=node('button','Применить замену'),summary=node('p'),list=node('div');
 button.type='button';button.className='save';button.disabled=true;
 summary.setAttribute('role','status');
 list.style.cssText='max-height:210px;overflow:auto;line-height:1.55';
 box.append(node('p','Размеры, присадка и индивидуальные назначения сохранятся. Замена действует только на установленные ручки проекта.'),summary,list,button);
 let draft,stamp;
 function review(){
  button.disabled=true;list.replaceChildren();
  try{
   stamp=JSON.stringify(initial.items);
   draft=replacementPlan(initial.items,from.value,to.value,filter.value);
   if(filter.options.length===1)for(const article of draft.available)filter.add(new Option(modusLabel(article),article));
   summary.textContent='Изменений '+draft.changes.length+' · пропущено '+draft.skipped.length;
   for(const text of [...draft.skipped,...draft.changes,...draft.warnings])list.append(node('div',text));
   button.disabled=!draft.changes.length;
  }catch(e){summary.textContent=e.message;}
 }
 form.onchange=review;box.ontoggle=()=>{if(box.open)review();};
 button.onclick=()=>{
  if(app.bridge.state()!==initial||app.workspace?.isClient()||!app.bridge.productionTools()||stamp!==JSON.stringify(initial.items)){
   button.disabled=true;summary.textContent='Проект изменился. Откройте расчёт повторно.';return;
  }
  if(!canApply()){summary.textContent='Сначала примените изменения ведомости или отмените правку.';return;}
  app.interaction?.cancel();
  app.history.run('Замена отделки Modus',()=>{initial.items=draft.items;});
  app.bridge.refresh();app.sync?.();close();
 };
}
