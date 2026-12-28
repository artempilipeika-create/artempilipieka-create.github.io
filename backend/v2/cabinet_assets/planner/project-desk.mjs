import {compareRevisions,deskItem,groupDesk} from './project-comparison.mjs';

const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(title,fn)=>{const b=node('button',title,'secondary');b.type='button';b.onclick=fn;return b;};
const date=d=>new Date(d).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('.'):d;
const select=(title,opts)=>{
 const s=node('select');s.setAttribute('aria-label',title);
 for(const [key,label] of opts)s.add(new Option(label,key));
 return s;
};
const error=e=>e?.status===403?'Этот раздел недоступен для текущей учётной записи.':
 e?.status===409||e?.status===404?'Данные изменились. Откройте раздел заново.':'Не удалось получить данные. Повторите попытку.';
function nextPage(page,ui,id){
 const {root,body,status}=page;
 const previous=page.serial=(page.serial||0)+1;
 const valid=()=>root.open&&page.serial===previous&&(!id||ui.engine.meta?.project_id===id);
 body.replaceChildren();status.textContent='Загрузка…';
 return valid;
}
function workspace(ui,key,title){
 const root=ui.dialog(key,title);
 const status=node('p','', 'mf-project-hint'),body=node('div');
 status.setAttribute('role','status');
 root.append(status,body);root.classList.add('mf-desk');
 return {root,status,body};
}

export function projectDesk(ui,menu){
 const archive=workspace(ui,'project-bin','Корзина проектов');
 const bin=button('Корзина проектов',async()=>{
   ui.show(archive.root);
   const valid=nextPage(archive,ui);
   const {body,status}=archive;
   try{
     const data=await ui.bridge.request('/3d-project-archive');
     if(!valid())return;
     status.textContent=data.items.length?'Восстановление вернёт проект в список вместе с его редакциями.':'Корзина пуста.';
     const list=node('div',null,'mf-version-list');
     body.append(list);
     for(const p of data.items){
       const row=node('article',null,'mf-version-row'),info=node('div');
       info.append(node('strong',p.name),node('small','В корзине с '+date(p.archived_at)+' · версия '+p.version));
       if(p.links)info.append(node('small','При возврате станут доступны ранее выданные ссылки на проект и предложения. Всего '+p.links+'.','mf-desk-alert'));
       const recover=button('Восстановить',async()=>{
         if(p.links&&!confirm('Вернуть «'+p.name+'» и снова открыть доступ по ранее выданным ссылкам? Количество ссылок — '+p.links+'.'))return;
         recover.disabled=true;
         try{
           await ui.bridge.request('/3d-projects/'+p.project_id+'/recover','POST',{version:p.version,archived_at:p.archived_at,links:p.links});
           if(valid()){
             row.remove();
             status.textContent='Проект «'+p.name+'» восстановлен. Текущий чертёж остался открытым.';
             if(!list.children.length)list.append(node('p','Корзина пуста.'));
           }
           try{await ui.bridge.reloadProjects();}catch{if(valid())status.textContent='Проект восстановлен. Обновите список проектов.';}
         }catch(e){if(valid()){status.textContent=error(e);recover.disabled=false;}}
       });
       row.append(info,recover);
       if(p.may_dispose===true){
         const remove=button('Удалить навсегда',async()=>{
           const value=prompt('Черновик «'+p.name+'» и его история будут удалены без возможности восстановления из корзины. Для подтверждения введите точное название черновика.');
           if(value===null)return;
           if(value!==p.name){status.textContent='Название не совпало. Черновик остался в корзине.';return;}
           if(!valid()||recover.disabled)return;
           remove.disabled=recover.disabled=true;
           try{
             await ui.bridge.request('/3d-projects/'+p.project_id+'/dispose','POST',
              {version:p.version,archived_at:p.archived_at,confirm_name:value});
             if(!valid())return;
             row.remove();status.textContent='Черновик удалён.';
             if(!list.children.length)list.append(node('p','Корзина пуста.'));
           }catch(e){if(valid()){status.textContent=error(e);remove.disabled=recover.disabled=false;}}
         });
         info.append(node('small','Ваш неопубликованный черновик. Удаление доступно администратору.'));
         const actions=node('div');actions.append(recover,remove);row.append(actions);
       }
       list.append(row);
     }
   }catch(e){if(valid())status.textContent=error(e);}
 });
 bin.id='project-archive';menu.append(bin);
 if(ui.bridge.quickEstimateAccess?.()){
   const page=workspace(ui,'project-desk','Рабочий стол менеджера');
   const start=button('Рабочий стол менеджера',async()=>{
     if(ui.app.workspace?.isClient())return;
     ui.show(page.root);
     const valid=nextPage(page,ui),{body,status}=page;
     try{
       const data=await ui.bridge.request('/3d-project-desk');
       if(!valid())return;
       const list=data.items.map(row=>deskItem(row)),controls=node('div',null,'mf-desk-tools');
       const search=node('input');search.type='search';search.placeholder='Клиент, адрес или заказ';search.setAttribute('aria-label','Поиск по проектам');
       const by=select('Группировка',[['','Без группировки'],['client','По клиентам'],['address','По адресам'],['order','По заказам'],['manager','По менеджерам'],['status','По этапам'],['day','По дате изменения'],['next','По ближайшей дате']]);
       const filter=select('События',[['','Все проекты'],['open','В работе'],['orders','Текущие заказы'],['measure_date','Ближайшие замеры'],['pending','Ожидают согласования'],['production_due','Производство'],['installation_date','Монтажи'],['contact_at','Контакты'],['overdue','Просрочено']]);
       controls.append(search,filter,by);
       const result=node('div'),counters=node('div',null,'mf-desk-tools');
       const render=()=>{
         const groups=groupDesk(list,{filter:filter.value,by:by.value,query:search.value});
         result.replaceChildren();
         let found=0;
         for(const [owner,projects] of groups){
           found+=projects.length;
           result.append(node('h3',(['day','next'].includes(by.value)?day(owner):owner)+' · '+projects.length));
           for(const it of projects){
             const article=node('article',null,'mf-version-row mf-desk-item'),info=node('div');
             info.append(node('strong',[it.order&&'№ '+it.order,it.name,it.client].filter(Boolean).join(' · ')));
             info.append(node('small',[it.status,it.address,it.manager,it.proposal&&('КП № '+it.proposal+(it.accepted_at?' · принято':' · ожидает решения'))].filter(Boolean).join(' · ')));
             const dates=node('div',null,'mf-desk-dates');
             for(const t of it.tasks){
               dates.append(node('span',t.title+' · '+(t.field==='contact_at'&&it.card.contact_at.includes('T')?date(it.card.contact_at):day(t.day))+(t.done?' ✓':t.overdue?' · просрочено':''),t.overdue?'mf-desk-alert':''));
             }
             info.append(dates);
             const navigate=async card=>{
               if(!valid())return;
               page.root.close();
               if(ui.bridge.projectId()!==it.project_id)await ui.bridge.open(it.project_id);
               if(card&&ui.bridge.projectId()===it.project_id){ui.app.projectSales?.sync();ui.app.projectSales?.open();}
             };
             const buttons=node('div',null,'mf-desk-tools');
             buttons.append(button('Открыть',()=>navigate(false)),button('Карточка',()=>navigate(true)));
             article.append(info,buttons);result.append(article);
           }
         }
         status.textContent='Мои проекты · '+found+' из '+list.length+'. Сначала ближайшие сроки. Даты и этапы меняются в карточке.';
         if(!found)result.append(node('p','По этим условиям проектов нет.'));
       };
       for(const [value,title] of [['overdue','Просрочено'],['measure_date','Замеры'],['pending','Согласование'],['production_due','Производство'],['installation_date','Монтажи']]){
         const count=[...groupDesk(list,{filter:value}).values()][0]?.length||0;
         counters.append(button(title+' · '+count,()=>{filter.value=value;render();}));
       }
       search.oninput=filter.onchange=by.onchange=render;
       body.append(counters,controls,result);render();
     }catch(e){if(valid())status.textContent=error(e);}
   });
   start.id='project-manager-desk';menu.append(start);
 }
 const history=workspace(ui,'project-audit','Журнал изменений');
 const log=button('Журнал изменений',async()=>{
   const id=ui.engine.meta?.project_id;
   ui.show(history.root);
   const valid=nextPage(history,ui,id),{body,status}=history;
   if(!id){status.textContent='Сохраните проект, чтобы открыть его журнал.';return;}
   let offset=0;
   const more=button('Показать ещё',async()=>{
     more.disabled=true;
     try{
       const data=await ui.bridge.request('/3d-projects/'+id+'/history?offset='+offset);
       if(!valid())return;
       for(const event of data.items){
         const row=node('article',null,'mf-version-row'),info=node('div');
         info.append(node('strong',event.action),node('small',date(event.created_at)+' · '+event.actor+(event.version?' · версия '+event.version:'')));
         row.append(info);body.insertBefore(row,more);
       }
       offset+=data.items.length;
       more.hidden=!data.more;status.textContent=offset?'События сохранения на сервере. Детали старых правок могут быть недоступны.':'Пока нет событий.';
     }catch(e){if(valid())status.textContent=error(e);}
     finally{more.disabled=false;}
   });
   body.append(more);more.click();
 });
 log.id='project-history';ui.versionForm.after(log);
 const compare=node('div');compare.id='project-compare';log.after(compare);
 return compare;
}

export function revisionChoices(ui,versions,id,compareId){
 const panel=ui.comparison;
 panel.replaceChildren();
 if(!versions.length)return;
 const items=[['','Текущая версия'],...versions.map(v=>[v.version_id,v.label+' · v'+v.project_version])];
 const a=select('Первая версия',items),b=select('Вторая версия',items);
 a.value=compareId||versions[0].version_id;
 const result=node('div'),run=button('Сравнить',async()=>{
   if(id!==ui.engine.meta?.project_id||!run.isConnected)return;
   run.disabled=true;a.disabled=true;b.disabled=true;
   result.replaceChildren(node('p','Загрузка двух сохранённых редакций…'));
   const url='/3d-projects/'+id+'/version-view';
   const read=async s=>ui.bridge.request(s.value?url+'?version_id='+s.value:url);
   try{
     if(a.value===b.value){result.replaceChildren(node('p','Выберите разные редакции.'));return;}
     const [first,second]=await Promise.all([read(a),read(b)]);
     if(!run.isConnected||id!==ui.engine.meta?.project_id||!ui.versionsDialog.open)return;
     const controls=node('div',null,'mf-desk-tools'),filter=select('Категория отличий',[['','Все отличия'],...['Итоги','Состав','Размеры и положение','Материалы и кромка','Фурнитура и наполнение','Конструкция'].map(c=>[c,c])]);
     const table=node('table',null,'mf-compare-table'),header=node('tr');
     for(const txt of ['Параметр',a.selectedOptions[0].textContent+' · '+first.version,b.selectedOptions[0].textContent+' · '+second.version])header.append(node('th',txt));
     const head=node('thead'),body=node('tbody');
     head.append(header);table.append(head,body);
     const update=()=>{
       const rows=compareRevisions(first,second);
       filter.onchange=()=>{
         body.replaceChildren();
         const list=filter.value?rows.filter(r=>r.category===filter.value):rows;
         let offset=0;
         const more=button('Показать ещё',()=>{
           for(const row of list.slice(offset,offset+100)){
             const tr=node('tr'),name=node('th',row.name);
             name.scope='row';tr.append(name,node('td',row.first),node('td',row.last));body.append(tr);
           }
           offset+=100;more.hidden=offset>=list.length;
         });
         result.querySelector('[data-next-rows]')?.remove();more.dataset.nextRows='';result.append(more);more.click();
         if(!list.length){const tr=node('tr'),td=node('td','Нет отличий');td.colSpan=3;tr.append(td);body.append(tr);}
       };
       filter.onchange();
     };
     const label=node('p','Стоимость по сохранённым сметам. В сумму не входит монтаж.','mf-project-hint');
     controls.append(filter);
     if(ui.bridge.estimateAccess?.()){
       const current=button('Сравнить по текущим ценам',async()=>{
         current.disabled=true;
         try{
           const quote=async view=>(await ui.bridge.request('/3d-estimates/preview','POST',view.scene,{timeoutMs:60000})).project_prices;
           const prices=await Promise.all([quote(first),quote(second)]);
           first.price=prices[0];second.price=prices[1];
           label.textContent='Обе редакции пересчитаны по текущим ценам без монтажа. Сохранённые сметы не менялись.';update();
         }catch{label.textContent='Пересчёт недоступен. Сохранённые суммы остались без изменений.';current.disabled=false;}
       });
       controls.append(current);
     }
     result.replaceChildren(controls,label,table);
     update();
   }catch(e){result.replaceChildren(node('p',error(e)));}
   finally{run.disabled=false;a.disabled=false;b.disabled=false;}
 });
 const controls=node('div',null,'mf-desk-tools');
 a.onchange=b.onchange=()=>result.replaceChildren();
 controls.append(a,b,run);panel.append(controls,result);
 if(compareId)run.click();
}
