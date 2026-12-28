import {archiveKey,archiveEnabled,setArchiveEnabled,clearArchivedSteps,listArchivedSteps,readArchivedStep,restoreArchivedStep,sortedSteps} from './history-archive.mjs';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(label,run){return Object.assign(el('button',label),{type:'button',onclick:run});}
function stepsDialog(title,caption,rows,index,run,container=document.body){
 const dialog=el('dialog'),heading=el('h2',title),list=el('ol'),info=el('p',caption),status=el('p');
 dialog.className='mf-history-dialog';dialog.setAttribute('aria-label',title);
 status.setAttribute('role','status');
 const search=el('input');search.type='search';search.placeholder='Найти действие';
 search.setAttribute('aria-label','Найти действие');
 const controls=el('div'),jump=button('Перейти к шагу',()=>{
  try{run(Number(list.dataset.index));dialog.close();}catch(e){status.textContent=e.message;}
 });
 controls.append(button('Закрыть',()=>dialog.close()),jump);
 const select=n=>{
  list.dataset.index=String(n);jump.disabled=n===index;
  for(const [i,li] of [...list.children].entries())li.firstChild.setAttribute('aria-pressed',String(i===n));
 };
 for(const [i,row] of rows.entries()){
  const li=el('li'),b=button(i+'. '+row.name,()=>select(i));
  const tag=el('small',[i===index?'Текущий шаг':'',row.details].filter(Boolean).join(' · '));
  if(i===index)b.setAttribute('aria-current','step');
  b.append(tag);li.append(b);list.append(li);
 }
 search.oninput=()=>{
  const text=search.value.toLocaleLowerCase().trim();
  for(const li of list.children)li.hidden=!li.textContent.toLocaleLowerCase().includes(text);
  if(list.children[Number(list.dataset.index)].hidden)select(index);
 };
 select(index);
 dialog.append(heading,info,search,list,status,controls);container.append(dialog);
 dialog.onclose=()=>dialog.remove();dialog.showModal();
 list.children[index]?.scrollIntoView({block:'center'});
 return dialog;
}
async function localActions(app,parent){
 const archive=app.history.archive,key=archiveKey(app.bridge);
 const dialog=el('dialog'),heading=el('h2','Шаги на этом устройстве'),info=el('p'),list=el('ol'),status=el('p'),actions=el('div'),paging=el('div');
 dialog.className='mf-history-dialog mf-history-archive';dialog.setAttribute('aria-label',heading.textContent);
 status.setAttribute('role','status');
 const search=el('input');search.type='search';search.placeholder='Название, действие или дата';
 search.setAttribute('aria-label','Найти сохранённый шаг');
 const current=()=>dialog.open&&parent.open&&key===archiveKey(app.bridge);
 let rows=[],page=0;const limit=40;
 const restore=async row=>{
  if(!current())return;
  try{
   const doc=await readArchivedStep(key,row.id);
   if(!current()||!confirm('Вернуть «'+row.label+'» от '+row.date+'? Текущую правку можно будет вернуть через Ctrl+Z. Проект сохранится автоматически.'))return;
   restoreArchivedStep(app,key,doc);
   dialog.close();parent.close();
   app.adapter.status('Шаг восстановлен · '+row.label);
  }catch(e){status.textContent=e.message;}
 };
 function draw(){
  const q=search.value.toLocaleLowerCase().trim();
  const filtered=rows.filter(r=>[r.label,r.name,r.date].join(' ').toLocaleLowerCase().includes(q));
  const end=Math.min(filtered.length,(page+1)*limit);
  list.replaceChildren();paging.replaceChildren();
  for(const row of filtered.slice(page*limit,end)){
   const li=el('li'),b=button(row.label,()=>restore(row));
   b.append(el('small',[row.date,row.name,row.count+' элементов'].join(' · ')));li.append(b);list.append(li);
  }
  const previous=button('Назад',()=>{page--;draw();}),next=button('Далее',()=>{page++;draw();});
  previous.disabled=!page;next.disabled=end>=filtered.length;
  paging.append(previous,el('small',filtered.length?(page*limit+1)+'–'+end+' из '+filtered.length:'Шагов нет'),next);
  list.scrollTop=0;
 }
 search.oninput=()=>{page=0;draw();};
 const toggle=button('',async()=>{
  if(!current())return;
  try{
   const enabled=!archiveEnabled(key);
   setArchiveEnabled(key,enabled);
   if(enabled)archive.start(app.history);
   await refresh();
  }catch{status.textContent='Браузер запрещает сохранять шаги.';}
 });
 const clear=button('Удалить местные шаги',async()=>{
  if(!current()||!confirm('Удалить историю этого проекта из браузера и выключить её запись? Проект и его версии на сервере сохранятся.'))return;
  try{
   setArchiveEnabled(key,false);await archive.writing;
   await clearArchivedSteps(key);archive.errors.delete(key);await refresh();
  }catch{status.textContent='Не удалось удалить шаги. Проверьте доступ к памяти браузера.';}
 });
 async function refresh(){
  toggle.disabled=clear.disabled=true;
  status.textContent='Загрузка шагов…';
  try{
   await archive.writing;
   const records=await listArchivedSteps(key);
   if(!current())return;
   rows=sortedSteps(records).map(r=>({...r,date:new Date(r.time).toLocaleString('ru-RU')}));
   toggle.textContent=archiveEnabled(key)?'Остановить запись':'Записывать шаги';
   toggle.disabled=false;clear.disabled=!rows.length&&!archiveEnabled(key);
   const mb=rows.reduce((total,row)=>total+row.bytes,0)/1048576;
   status.textContent=(archiveEnabled(key)?'Запись включена':'Запись выключена')+' · '+mb.toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ'+(archive.errors.has(key)?'. Не все шаги сохранены. Проверьте свободное место.':'');
   page=0;draw();
  }catch{status.textContent='В этом браузере хранилище истории недоступно.';}
 }
 info.textContent='Запись сохраняет доступные и последующие шаги этого проекта вместе с материалами, пометками и ценами. Используйте её только на личном устройстве. После очистки данных браузера эти шаги исчезнут. Ключевые этапы сохраняйте в версиях проекта.';
 actions.append(toggle,clear,button('Закрыть',()=>dialog.close()));
 dialog.append(heading,info,status,actions,search,list,paging);document.body.append(dialog);
 dialog.onclose=()=>dialog.remove();parent.addEventListener('close',()=>dialog.close(),{once:true});
 dialog.showModal();
 if(!key){toggle.disabled=clear.disabled=true;status.textContent='Сохраните проект и откройте историю ещё раз.';return;}
 await refresh();
}
export function projectHistory(app){
 if(!app.interaction?.editable())return;
 app.interaction.cancel();app.history.commit();
 const h=app.history,values=h.timeline(),active=h.undoStack.length;
 const rows=[{name:values.length>=h.limit?'Первый доступный шаг':'Открытие проекта',details:values[0]?.before?.name},
  ...values.map(e=>({name:e.label,details:[e.time&&new Date(e.time).toLocaleTimeString('ru-RU'),e.after.scene.items.length+' элементов'].filter(Boolean).join(' · ')}))];
 const dialog=stepsDialog('История проекта','Последние '+h.limit+' действий в открытом проекте. После перехода можно вернуться вперёд до следующей правки. Сохранённые копии доступны в «Версиях проекта».',
  rows,active,index=>{
   if(h.undoStack.length!==active||h.timeline().some((e,i)=>e!==values[i]))throw Error('Проект изменился. Откройте историю ещё раз.');
   h.jump(index);app.adapter.status('Шаг '+index+' · '+rows[index].name);
  });
 dialog.lastElementChild.prepend(button('Шаги на этом устройстве',()=>localActions(app,dialog)));
}
const titles={sections:'Секции',sectionShelves:'Полки',shelfChoices:'Тип полки',shelfLevels:'Положение полок',topGaps:'Высоты ниш',
 gapLocks:'Фиксация размеров',nicheSplits:'Перегородки',drawerBanks:'Шуфляды',dividerPositions:'Положение стоек',
 dividerJoints:'Крепёж перегородок',drawerFixing:'Крепёж шуфляд',rods:'Штанги',fittings:'Фурнитура',doorFittings:'Фурнитура фасадов',
 lighting:'Подсветка',lightKit:'Комплект подсветки',surround:'Обрамление',machining:'Обработка',widthLocks:'Фиксация ширины',nichePanels:'Свои детали',
 cutouts:'Вырезы',width:'Ширина',height:'Высота',elevation:'Отметка от пола',overallWidth:'Общая ширина',overallHeight:'Общая высота'};
export function layoutHistory(ui){
 const active=ui.layoutUndo.length,values=[...ui.layoutUndo,ui.rememberLayout(),...ui.layoutRedo.slice().reverse()];
 const rows=values.map((entry,i)=>{
  const f=entry.fields;
  const labels=i?Object.keys(titles).filter(k=>JSON.stringify(values[i-1].fields[k])!==JSON.stringify(f[k])).map(k=>titles[k]):[];
  return {name:i?labels.join(', ')||'Изменение':'Первый доступный шаг',details:[f.width+' × '+f.height+' мм','секция '+((entry.section??0)+1)].join(' · ')};
 });
 stepsDialog('История чертежа','Изменения компоновки текущего шкафа. Последующие шаги доступны до следующей правки.',
  rows,active,index=>{
   const target=values[index];
   ui.layoutUndo=values.slice(0,index);ui.layoutRedo=values.slice(index+1).reverse();
   ui.restoreLayout(target);
  },ui.dialog);
}
