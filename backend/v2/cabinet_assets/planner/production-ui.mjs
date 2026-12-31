import {element as node,button,kitchenProfile,mergeKitchenSettings,useSettings} from './case-settings.mjs';
import {products,categories,profileUrl} from './production-profile.mjs';
import {facadeSelector,kitchenChoices} from './production-kitchen.mjs';
import {productBase,productChoices,choose,group,lengthField} from './production-product.mjs';
import {KITCHEN_PLANNING_DEFAULTS} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
import {articleSearch} from './article-picker.mjs';

const names={case:'Конструктив',joints:'Крепёж',hardware:'Фурнитура'};
const endpoint='/constructor-presets';
function el(tag,cls,text){const n=node(tag,text);n.className=cls;return n;}
function action(text,run,cls='secondary'){const b=button(text,run);b.className=cls;return b;}
function kitchenEditor(parent,initial,api){
 const common=group(parent,'Цоколь, столешница и декор фасадов');
 common.open=true;
 const size=el('div','mp-pair');common.append(size);
 const height=lengthField(size,'Высота цоколя, мм',initial.plinthHeight??100,60,300);
 const thickness=lengthField(size,'Толщина столешницы, мм',initial.worktopThickness??38,12,100);
 const front=facadeSelector(common,initial.frontMaterialId,api);
 const read=kitchenChoices(parent,initial,api,true);
 parent.append(node('small','Зазоры применяются к обычным накладным фасадам. Для техники, рамок и профильных ручек сохраняются монтажные ограничения.'));
 return ()=>{
  const p={...initial,...read(),plinthHeight:height.valueAsNumber,worktopThickness:thickness.valueAsNumber,frontMaterialId:front.read()};
  const lower=p.standards?.lower?.height,top=lower+p.plinthHeight+p.worktopThickness;
  if(lower&&(top<600||top>1200))throw Error('Высота тумбы с опорами и столешницей должна быть от 600 до 1200 мм. Сейчас '+top+' мм.');
  return kitchenProfile(p);
 };
}
function library(root,api){
 const area=el('section','mp-panel'),list=el('div','mp-stack'),tabs=el('div','mp-tabs');
 const form=el('form','mp-line'),q=node('input');q.type='search';q.placeholder='Название изделия или секции';q.maxLength=100;
 q.setAttribute('aria-label','Поиск в моих изделиях');
 let kind='wardrobe',serial=0;
 const find=node('button','Найти');find.type='submit';form.append(q,find);
 form.onsubmit=e=>{e.preventDefault();show(0);};
 for(const [id,title] of [['wardrobe','Шкафы'],['kitchen','Кухонные модули'],['section','Наполнение секций']]){
  const b=action(title,()=>{kind=id;q.value='';show(0);});b.dataset.kind=id;tabs.append(b);
 }
 area.append(tabs,form,list,node('p','Чтобы вставить копию, откройте «Собрать мебель» в конструкторе. Модули кухни доступны в «Собрать кухню» → «Мои модули». Наполнение выбирается в нужной секции шкафа.'));
 root.append(area);
 async function show(offset){
  for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.kind===kind));
  const token=++serial;list.textContent='Загружаем…';
  try{
   const {items,more}=await api('/wardrobe-library?kind='+kind+'&offset='+offset+'&q='+encodeURIComponent(q.value.trim()));
   if(serial!==token||!area.isConnected)return;
   list.replaceChildren(...items.map(r=>el('div','mp-line',r.name)));
   if(!items.length)list.textContent=q.value?'Совпадений нет.':'Здесь появятся сохранённые в конструкторе изделия и секции.';
   const pager=el('div','mp-line');
   if(offset)pager.append(action('Назад',()=>show(Math.max(0,offset-12))));
   if(more)pager.append(action('Далее',()=>show(offset+items.length)));
   list.append(pager);
  }catch(e){if(serial===token)list.textContent=e.message;}
 }
 return show(0);
}
export async function productionPage(root,api,initial,account){
 const tabs=el('div','mp-tabs'),area=node('div'),jump=el('a','mp-jump','В конструктор ↗');
 jump.href='/constructor';jump.target='_blank';jump.rel='noopener';
 const types={...products,library:'Мои изделия',materials:'Свои материалы',modus:'Рамки Modus',personal:'Моя фурнитура'};
 let seq=0,dirty=false,saving=false;
 function leave(){
  if(saving||dirty&&!confirm('Выйти без сохранения изменений варианта?'))return false;
  dirty=false;return true;
 }
 for(const [id,title] of Object.entries(types)){
  const b=action(title,()=>{if(leave())load(id);});b.dataset.product=id;tabs.append(b);
 }
 root.append(tabs,jump,area);
 async function load(product,wanted,notice=''){
  const token=++seq;dirty=false;
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.product===product));
  area.replaceChildren();
  if(product==='library')return library(area,api);
  if(product==='materials'){
   const {materialsEditor}=await import('./personal-materials-ui.mjs');
   if(token===seq)return materialsEditor(area,api,account,(d,b)=>{if(seq===token){dirty=d;saving=b;}});
   return;
  }
  if(product==='personal'){
   const {hardwareEditor}=await import('./personal-hardware-ui.mjs');
   const {directoryPanel}=await import('./mf-directory-ui.mjs');
   if(token===seq)directoryPanel(area,account,api);
   if(token===seq)return hardwareEditor(area,account,(d,b)=>{if(seq===token){dirty=d;saving=b;}});
   return;
  }
  if(product==='modus'){
   const {frameStandards}=await import('./modus-standards.mjs');
   if(token===seq)return frameStandards(area,api,(d,b)=>{if(seq===token){dirty=d;saving=b;}});
   return;
  }
  const state=el('div','mp-status','Загружаем варианты…');state.setAttribute('role','status');
  area.append(state);
  let rows,parts;
  try{
   const data=await Promise.all(['production',...categories].map(k=>api(profileUrl(product,k))));
   if(!area.isConnected||token!==seq)return;
   rows=data[0].items;parts=Object.fromEntries(categories.map((k,i)=>[k,data[i+1].items]));
  }catch(e){
   if(token===seq){state.textContent=e.message;state.append(action('Повторить',()=>load(product,wanted,notice)));}
   return;
  }
  const kitchen=product==='kitchen',merge=kitchen?mergeKitchenSettings:useSettings;
  const base=()=>kitchen?structuredClone(KITCHEN_PLANNING_DEFAULTS):productBase(product);
  const layout=el('div','mp-layout'),side=el('aside','mp-side'),editor=el('section','mp-panel');
  layout.append(side,editor);area.replaceChildren(layout);
  function open(row,copy=false,message=''){
   dirty=false;
   const editing=copy?null:row;
   const fresh=action('+ Новый вариант',()=>{if(leave())open(null);});
   side.replaceChildren(node('h2','Мои варианты'),fresh);
   if(!rows.length)side.append(node('small','Задайте название и сохраните первый вариант.'));
   for(const r of rows){
    const select=action(r.name,()=>{if(leave())open(r);},'mp-item secondary');
    select.setAttribute('aria-pressed',String(editing?.id===r.id));
    if(r.preferred)select.append(node('small','По умолчанию'));
    side.append(select);
   }
   side.append(node('small',kitchen?'В проекте откройте «Параметры кухни» → «Мои варианты».':'В конструкторе откройте «Собрать мебель» → «Корпус» → «Мои варианты».'));
   const form=el('form','mp-stack');form.noValidate=true;
   const head=el('div','mp-line'),label=node('label','Название варианта'),name=node('input');
   Object.assign(name,{type:'text',required:true,maxLength:80,placeholder:kitchen?'Например, кухня с ХДФ в паз':'Например, стандарт 18 мм',
    value:copy?(row.name.slice(0,69)+' · копия'):row?.name??''});
   label.append(name);head.append(label);
   const defaultLabel=el('label','mp-check'),pref=node('input');
   pref.type='checkbox';pref.checked=!!editing?.preferred;
   defaultLabel.append(pref,node('span','По умолчанию для новых изделий'));
   const hint=node('small',kitchen?'Пустые размеры можно задать в проекте. Изменения в заказе не затрагивают этот вариант.':'Размеры задаются в проекте. Сохранение здесь не меняет готовые заказы.');
   const status=el('div','mp-status',message);status.setAttribute('role','status');
   const controls=el('div','mp-stack'),search=node('div');
   form.append(head,defaultLabel,hint,status);
   editor.replaceChildren(form);
   let initial=base(),read;
   if(row)initial=merge(initial,'production',row.settings);
   else for(const k of categories){
    const p=parts[k].find(r=>r.preferred);
    if(p)initial=merge(initial,k,p.settings);
   }
   if(categories.some(k=>parts[k].length)){
    const chooseSaved=group(form,'Загрузить отдельные настройки из конструктора');
    for(const k of categories){
     if(!parts[k].length)continue;
     const s=choose(chooseSaved,names[k],[['','Выберите вариант'],...parts[k].map(p=>[p.id,p.name])],'');
     s.onchange=()=>{
      try{
       const p=parts[k].find(r=>r.id===s.value);if(!p)return;
       const current=merge(base(),'production',read());
       initial=merge(current,k,p.settings);render();
       status.textContent=names[k]+' · загружен вариант «'+p.name+'». Сохраните изменения.';
      }catch(e){status.textContent=e.message;}
      finally{s.value='';}
     };
    }
   }
   form.append(search,controls);
   const actions=el('div','mp-actions'),submit=node('button','Сохранить вариант');
   submit.type='submit';actions.append(submit);
   if(editing){
    actions.append(action('Создать копию',()=>{
     try{open({...editing,name:name.value.trim(),settings:read()},true);}catch(e){status.textContent=e.message;}
    }),action('Удалить',()=>{if(confirm('Удалить вариант «'+editing.name+'»? Готовые заказы сохранятся.'))write(true);},'mp-delete secondary'));
   }
   form.append(actions);
   function render(){
    controls.replaceChildren();search.replaceChildren();
    read=kitchen?kitchenEditor(controls,initial,api):productChoices(controls,initial,product,api);
    articleSearch(search,controls);
   }
   render();
   form.addEventListener('input',e=>{if(e.target.type!=='search'){dirty=true;status.textContent='';}});
   form.addEventListener('change',()=>{dirty=true;});
   function warn(text){status.textContent=text;status.dataset.error='true';status.scrollIntoView({block:'nearest'});}
   async function write(remove){
    if(saving||!form.isConnected)return;
    const url=editing?endpoint+'/'+editing.id+'?version='+editing.version:endpoint;
    try{
     if(!remove){
      const invalid=form.querySelector(':invalid');
      if(invalid){
       for(let p=invalid.closest('details');p;p=p.parentElement.closest('details'))p.open=true;
       invalid.reportValidity();return;
      }
      if(!name.value.trim()){name.focus();warn('Укажите название варианта.');return;}
      if(rows.some(r=>r.id!==editing?.id&&r.name.toLowerCase()===name.value.trim().toLowerCase())){
       name.focus();warn('Такое название уже есть. Укажите другое.');return;
      }
     }
     const data=remove?undefined:{part:'production',product,settings:read(),name:name.value.trim(),preferred:pref.checked};
     saving=true;layout.inert=true;status.textContent='Сохраняем…';
     const result=await api(url,remove?'DELETE':editing?'PUT':'POST',data);
     if(!form.isConnected)return;
     dirty=false;
     await load(product,remove?null:result.id,remove?'Вариант удалён.':'Вариант «'+data.name+'» сохранён.');
     if(area.isConnected)editorTop();
    }catch(e){
     warn(e.status===409?'Список изменился или достигнут лимит. Откройте раздел заново либо сохраните копию.':e.message);
    }finally{saving=false;layout.inert=false;}
   }
   form.onsubmit=e=>{e.preventDefault();write(false);};
  }
  function editorTop(){area.querySelector('.mp-panel')?.scrollIntoView({block:'nearest'});}
  open(rows.find(r=>r.id===wanted)??rows[0]??null,false,notice);
 }
 await load(Object.hasOwn(types,initial)?initial:'kitchen');
}
