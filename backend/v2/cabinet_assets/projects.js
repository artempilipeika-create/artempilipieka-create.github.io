'use strict';
// Private desk. All user-supplied strings go through textContent or form properties.
function projectGallery({items,section,list,bar,q,panel,fields,kind,sort,team,kinds,number,status,manager,client,dateTime,draw}){
 const labels={kitchen:'Кухня',wardrobe:'Распашной шкаф',coupe:'Шкаф-купе',dressing:'Гардеробная',other:'Другая мебель'};
 const type=i=>Object.hasOwn(kinds,i.product_kind)?i.product_kind:'other';
 const library=t=>'/ui/forest/'+(Object.hasOwn(kinds,t)?t:'other')+'.webp';
 const path=i=>'/3d-projects/'+encodeURIComponent(i.project_id);
 const editor=i=>'/constructor?project='+encodeURIComponent(i.project_id);
 const imageUrl=(i,alt=false)=>'/api/v2'+path(i)+'/cover?version='+i.version+(alt?'&alternate=true':'');
 const preset=i=>i.cover?.preset||'auto';
 const source=i=>preset(i)==='auto'?(i.cover?.ready?imageUrl(i):library(type(i))):library(preset(i));
 const favorite=i=>!!i.cover?.favorite;
 const toolbar=node('div',undefined,'pg-toolbar'),tabs=node('div',undefined,'pg-tabs');
 const ink=(name)=>{
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('aria-hidden','true');svg.setAttribute('class','pg-icon');
   const use=document.createElementNS(svg.namespaceURI,'use');use.setAttribute('href','#pg-'+name);svg.append(use);return svg;
 };
 function btn(title,icon,action,cls='',small=false){
   const b=node('button',small?undefined:title,cls);b.type='button';b.title=title;b.setAttribute('aria-label',title);
   if(icon)b.prepend(ink(icon));b.onclick=action;return b;
 }
 function picture(src,alt='',eager=false,fallback=''){
   const img=node('img');img.alt=alt;img.decoding='async';img.loading=eager?'eager':'lazy';
   if(fallback)img.onerror=()=>{img.onerror=null;img.src=fallback;img.title='Пример изделия';};
   img.src=src;return img;
 }
 const headingRow=node('div',undefined,'pg-heading'),heading=content.querySelector('h1');
 content.querySelector('.eyebrow')?.remove();
 headingRow.append(heading,btn('Новый проект','Plus',create,'pg-new'));
 section.prepend(headingRow,toolbar);
 const blank=node('p','', 'pg-empty');blank.hidden=true;section.append(blank);
 const all=node('div',undefined,'pg-tools'),search=node('div',undefined,'pg-search');
 q.placeholder='Поиск по проектам';q.title=team?'Название, номер, клиент или менеджер':'Название или номер';
 search.append(ink('Search'),q);
 const filters=btn('Фильтры','SlidersHorizontal',()=>{panel.open=!panel.open;},'pg-filters');
 panel.ontoggle=()=>filters.setAttribute('aria-expanded',String(panel.open));
 filters.setAttribute('aria-expanded','false');
 const sorter=node('label',undefined,'pg-sort');sorter.append(ink('ArrowDownWideNarrow'),sort);
 const grid=btn('Плитка','LayoutGrid',()=>mode(false),'',true),lines=btn('Список','List',()=>mode(true),'',true);
 const views=node('div',undefined,'pg-switch');views.append(grid,lines);
 function mode(rows){
   section.classList.toggle('pg-rows',rows);
   grid.setAttribute('aria-pressed',String(!rows));lines.setAttribute('aria-pressed',String(rows));
 }
 mode(false);
 all.append(search,filters,sorter,views);bar.append(all);toolbar.append(tabs,bar);
 const nav=$('account-nav'),top=document.querySelector('body>header');
 for(const e of document.querySelectorAll('.pg-navitem,.pg-present'))e.remove();
 const iconMap={'customer-projects':'Box',orders:'PackageOpen','my-production':'Factory','estimate-settings':'Percent','material-prices':'ClipboardList',profile:'UserRound','language-preferences':'Settings2','three-d-link':'Boxes','commercial-cut-link':'FileText'};
 for(const [id,name] of Object.entries(iconMap)){
   const target=$(id);if(target&&!target.querySelector('.pg-icon'))target.prepend(ink(name));
 }
 const starred=btn('Избранное','Star',()=>{favorites=!favorites;draw();},'pg-navitem');
 const count=node('span');starred.append(count);
 const bin=btn('Корзина проектов','Trash2',()=>run(customerProjectBin),'pg-navitem');
 nav.querySelector('.pg-sketch')?.before(starred,bin);
 const present=btn('Режим показа','Presentation',()=>viewer(visible[0],false,true),'pg-present');
 top.querySelector('nav').before(present);
 let favorites=false,category='',visible=[];
 const fits=(i,k)=>!k||type(i)===k||(k==='wardrobe'&&type(i)==='coupe');
 const groups=[['','Все'],['kitchen','Кухни'],['wardrobe','Шкафы'],['dressing','Гардеробные'],['other','Другие']];
 function refresh(result){
   visible=result;
   count.textContent=items.filter(favorite).length;
   starred.setAttribute('aria-pressed',String(favorites));present.disabled=!visible.length;
   heading.textContent=favorites?'Избранное':'Мои 3D-проекты';
   filters.classList.toggle('pg-on',Array.from(fields.querySelectorAll('input,select')).some(f=>!!f.value));
   sorter.title=sort.selectedOptions[0].textContent;
   blank.hidden=visible.length>0;
   blank.textContent=!items.length?'Сохранённых 3D-проектов пока нет. Нажмите «Новый проект», чтобы начать.':
      favorites&&!items.some(favorite)?'Нажмите звезду на обложке, чтобы добавить проект в избранное.':'Проектов не найдено.';
   if(items.length&&!visible.length)blank.append(btn('Показать все проекты','RotateCcw',()=>fields.querySelector('button').click(),'pg-link'));
   for(const tab of tabs.children){
     const key=tab.dataset.kind,n=items.filter(i=>(!favorites||favorite(i))&&fits(i,key)).length;
     tab.lastChild.textContent=n;
     tab.setAttribute('aria-pressed',String(category===key));
   }
 }
 for(const [key,title] of groups){
   if(key==='other'&&!items.some(i=>fits(i,key)))continue;
   const tab=btn(title,null,()=>{category=key;kind.value='';draw();});
   tab.dataset.kind=key;tab.append(node('span'));tabs.append(tab);
 }
 kind.onchange=()=>{category='';draw();};
 const modal=node('dialog',undefined,'pg-modal');section.append(modal);
 modal.addEventListener('click',e=>{if(e.target===modal&&!modal.classList.contains('pg-working'))modal.close();});
 modal.oncancel=e=>{if(modal.classList.contains('pg-working'))e.preventDefault();};
 function show(title,extra=''){
   modal.className='pg-modal '+extra;
   modal.onkeydown=null;modal.setAttribute('aria-label',title);
   const area=node('div',undefined,'pg-dialog'),head=node('div',undefined,'pg-modalhead');
   head.append(node('h2',title),btn('Закрыть','X',()=>modal.close(),'pg-close',true));
   area.append(head);modal.replaceChildren(area);
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;return area;
 }
 async function wait(fn){
   if(modal.classList.contains('pg-working'))return;
   const root=modal.firstChild;
   root.querySelector('.pg-error')?.remove();modal.classList.add('pg-working');
   root.inert=true;
   try{await fn();}catch(e){
     const msg=node('p',e.message||'Не удалось выполнить действие. Повторите попытку.','pg-error');
     msg.setAttribute('role','alert');root.append(msg);msg.scrollIntoView({block:'nearest'});
   }finally{modal.classList.remove('pg-working');root.inert=false;}
 }
 function choices(record,selected,onchange,options=labels){
   const box=node('div',undefined,'pg-options');
   for(const [key,label] of Object.entries(options)){
     const b=btn(label,null,()=>{
       for(const entry of box.children)entry.setAttribute('aria-pressed',String(entry===b));
       onchange(key);
     });
     b.setAttribute('aria-pressed',String(key===selected));
     if(key==='auto'&&!record?.cover?.ready)b.prepend(ink('Camera'));
     else b.prepend(picture(key==='auto'?imageUrl(record):library(key),'',true));
     box.append(b);
   }
   return box;
 }
 function create(){
   const area=show('Новый проект','pg-create'),form=node('form'),details=node('div',undefined,'pg-inputs');
   let product='kitchen',last='',requestId;
   const input=(parent,label,placeholder,limit)=>{
     const l=node('label',label),f=node('input');f.type='text';f.maxLength=limit;f.placeholder=placeholder;
     l.append(f);parent.append(l);return f;
   };
   const name=input(details,'Название проекта','Например, кухня с островом',200);
   name.required=true;name.pattern='.*\\S.*';name.autocomplete='off';
   const clientField=team?input(details,'Клиент','Необязательно',160):null;
   const order=team?input(details,'Номер заказа','Необязательно',80):null;
   const size=node('div',undefined,'pg-size'),room={};
   for(const [key,label,initial,min,max] of [['width','Длина',4200,1500,12000],['depth','Глубина',3200,1500,12000],['height','Высота',2700,2000,5000]]){
     const f=input(size,label+' · мм','',5);f.type='number';f.min=min;f.max=max;f.required=true;f.value=initial;f.step=1;
     room[key]=f;
   }
   const cover=node('select');cover.add(new Option('Автоматически из 3D-проекта','auto'));
   for(const [key,title] of Object.entries(labels))cover.add(new Option('Martin Forest · '+title,key));
   const l=node('label','Обложка');l.append(cover);
   const send=btn('Создать и открыть в 3D','Plus',null,'pg-new');send.type='submit';
   form.append(details,node('b','Что проектируем'),choices(null,product,k=>{product=k;}),node('b','Размеры комнаты'),size,l,send);
   form.onsubmit=event=>{
     event.preventDefault();
     const scene={schema_version:2,items:[],view_mode:'3d',room:{setup_complete:true,features:[]},
       displaySettings:{renderRoomId:1,usePaletteFloor:true,usePaletteLight:true,forestLight:{mode:'day',shadow:54,power:0,kelvin:3500,exposure:100}}};
     for(const [key,f] of Object.entries(room))scene.room[key]=f.valueAsNumber;
     const payload={name:name.value.trim(),scene,desk:{product_kind:product,preset:cover.value,
       client_name:clientField?.value.trim()||'',order_reference:order?.value.trim()||''}};
     const key=JSON.stringify(payload);
     if(last!==key){last=key;requestId=crypto.randomUUID();}
     wait(async()=>{
       send.textContent='Создаём проект…';
       try{
         const created=await api('/3d-projects','POST',{...payload,request_id:requestId});
         send.disabled=true;send.textContent='Открываем Студию…';
         location.assign(editor(created)+'&start=desk&product='+product);
       }catch(e){send.textContent='Создать и открыть в 3D';throw e;}
     });
   };
   area.append(form);name.focus();
 }
 function chooseCover(i,paint){
   const area=show('Обложка проекта','pg-pick');
   let choice=preset(i);
   const note=node('p',i.cover?.ready?'Снимок обновляется при сохранении проекта. Выбранная обложка Martin Forest сохранится, пока вы не вернёте автоматический режим.':
      'Снимок появится после открытия и сохранения проекта с мебелью. До этого показываем пример из коллекции Martin Forest.');
   const save=btn('Сохранить обложку','Check',()=>wait(async()=>{
     const result=await api(path(i)+'/cover','PATCH',{preset:choice});
     Object.assign(i.cover,result);paint();modal.close();
   }),'pg-new');
   area.append(node('b',i.name),choices(i,choice,key=>{choice=key;},{auto:'Из 3D-проекта',...labels}),note,save);
 }
 function viewer(i,alternate=false,showcase=false){
   if(!i)return;
   let index=visible.indexOf(i);
   function go(step){
     index=(index+step+visible.length)%visible.length;i=visible[index];alternate=false;paint();
   }
   function paint(){
     const title=showcase?labels[type(i)]+'   ·   '+(index+1)+' / '+visible.length:i.name;
     const area=show(title,'pg-viewer'),sourceUrl=alternate?imageUrl(i,true):source(i);
     const img=picture(sourceUrl,title,true,library(type(i)));
     const frame=node('div',undefined,'pg-frame');frame.append(img);
     if(visible.length>1)frame.append(btn('Предыдущий проект','ChevronLeft',()=>go(-1),'pg-prev',true),
       btn('Следующий проект','ChevronRight',()=>go(1),'pg-next',true));
     const controls=node('div',undefined,'pg-viewtools');
     controls.append(node('span',alternate?'Вид спереди':preset(i)!=='auto'||!i.cover.ready?'Коллекция Martin Forest':'Снимок из 3D-проекта'));
     if(i.cover.alternate)controls.append(btn(alternate?'К обложке':'Вид спереди','Layers',()=>{alternate=!alternate;paint();},'pg-link'));
     if(!showcase)controls.append(link('Открыть проект',editor(i),'pg-open'));
     area.append(frame,controls);
     modal.onkeydown=e=>{
       if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(e.key==='ArrowRight'?1:-1);}
     };
     area.querySelector('.pg-close').focus({preventScroll:true});
   }
   paint();
 } function add(i,row){
   i.cover??={};
   const info=node('div',undefined,'pg-info'),hero=node('div',undefined,'pg-hero');
   const grade=node('span',status(i),'pg-status');
   grade.dataset.phase=/соглас|готов|выдан|заверш/i.test(status(i))?'done':/черновик/i.test(status(i))?'draft':'work';
   const preview=btn('Увеличить · '+i.name,null,()=>viewer(i),'pg-zoom',true);
   const more=btn('Действия · '+i.name,'Ellipsis',actions,'pg-more',true);
   const title=node('div',undefined,'pg-title');
   title.append(link(i.name,editor(i),'pg-name'),more);
   const stamp=i.updated_at?new Date(i.updated_at).toLocaleDateString('ru-RU',{timeZone:'Europe/Minsk'}):'';
   const meta=node('p',['№ '+number(i),i.sales_card?.client_name||labels[type(i)],stamp].filter(Boolean).join(' · '),'pg-meta');
   meta.title=meta.textContent;
   const star=btn('В избранное','Star',()=>run(async()=>{
     const result=await api(path(i)+'/cover','PATCH',{favorite:!favorite(i)});
     Object.assign(i.cover,result);paintStar();draw();
   }),'pg-star',true);
   function paintStar(){
     star.setAttribute('aria-pressed',String(favorite(i)));
     star.title=favorite(i)?'Убрать из избранного':'В избранное';
     star.setAttribute('aria-label',star.title+' · '+i.name);
   }
   function paint(){
     const auto=preset(i)==='auto'&&i.cover.ready;
     preview.replaceChildren(picture(source(i),auto?'Снимок проекта '+i.name:'Обложка Martin Forest',false,library(type(i))));
     preview.title=auto?'Снимок проекта · увеличить':'Обложка Martin Forest · увеличить';
     hero.replaceChildren(preview,grade,star);
     if(auto&&i.cover.alternate)hero.append(btn('Вид спереди','Layers',()=>viewer(i,true),'pg-angle'));
     else if(!auto)hero.append(btn(preset(i)==='auto'?'Пример':'Martin Forest','Image',()=>chooseCover(i,paint),'pg-angle'));
   }
   paint();paintStar();
   const foot=node('div',undefined,'pg-foot'),amount=node('div',undefined,'pg-amount');
   const details=node('div',undefined,'pg-business');
   function price(prices){
     i.project_prices=prices;
     amount.replaceChildren(node('b',projectMoney(prices.with_hardware,prices.currency)),
       node('small',prices.complete?'с фурнитурой':'предварительно'));
     amount.title='Без фурнитуры — '+projectMoney(prices.without_hardware,prices.currency);
   }
   if(i.project_prices)price(i.project_prices);
   else if(i.has_items)amount.append(button('Показать стоимость',async()=>{
     price(await api(path(i)+'/prices?version='+i.version));
   },true));
   else amount.append(node('small','Нет модулей'));
   foot.append(amount,link('Открыть проект',editor(i),'pg-open'));
   info.append(title,meta);
   const c=i.sales_card;
   if(c?.contact_at&&!c.contact_done){
     const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Minsk'});
     const date=/([+-]\d\d:\d\d|Z)$/.test(c.contact_at)?day.format(new Date(c.contact_at)):c.contact_at.slice(0,10);
     const reminder=node('p',date.split('-').reverse().join('.')+' · '+(c.contact_note||'Связаться с клиентом'),'pg-reminder');
     if(date<day.format(new Date()))reminder.classList.add('late');
     info.append(reminder);
   }
   info.append(foot);row.append(hero,info);
   function actions(){
     const area=show(i.name,'pg-actions');
     area.append(node('p','№ '+number(i)+' · '+kinds[type(i)]+' · '+status(i),'pg-meta'));
     if(team)area.append(node('p','Клиент · '+client(i)+'     /     Менеджер · '+manager(i)));
     area.append(node('p','Создан · '+dateTime(i.created_at)+'     /     Обновлён · '+dateTime(i.updated_at)));
     const edit=node('div',undefined,'pg-act');
     edit.append(btn('Сменить обложку','Image',()=>chooseCover(i,paint)),
       btn('Создать копию','Copy',()=>wait(async()=>{
         const copy=await api(path(i)+'/duplicate','POST',{});
         modal.close();await run(customerProjects);
         message('Создана копия «'+copy.name+'».');
       })));
     area.append(edit);
     const p=i.project_prices;
     if(p)area.append(node('p','С фурнитурой — '+projectMoney(p.with_hardware,p.currency)+' · Без фурнитуры — '+
        projectMoney(p.without_hardware,p.currency)+(p.complete?'':' · Предварительный расчёт')));
     area.append(details);
     const footer=node('div',undefined,'pg-act');
     footer.append(btn('В корзину','Trash2',()=>{
       if(!confirm('Переместить «'+i.name+'» в корзину? Доступ по выданным ссылкам будет приостановлен.'))return;
       wait(async()=>{await api(path(i),'DELETE');modal.close();await run(customerProjects);});
     },'pg-remove'),link('Открыть проект',editor(i),'pg-open'));
     area.append(footer);
   }
   return details;
 }
 return {add,refresh,match:i=>(!favorites||favorite(i))&&fits(i,category),reset:()=>{favorites=false;category='';}};
}
