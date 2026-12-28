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
}
export function projectHistory(app){
 if(!app.interaction?.editable())return;
 app.interaction.cancel();app.history.commit();
 const h=app.history,values=h.timeline(),active=h.undoStack.length;
 const rows=[{name:values.length>=h.limit?'Первый доступный шаг':'Открытие проекта',details:values[0]?.before?.name},
  ...values.map(e=>({name:e.label,details:[e.time&&new Date(e.time).toLocaleTimeString('ru-RU'),e.after.scene.items.length+' элементов'].filter(Boolean).join(' · ')}))];
 stepsDialog('История проекта','Последние '+h.limit+' действий в открытом проекте. После перехода можно вернуться вперёд до следующей правки. Сохранённые копии доступны в «Версиях проекта».',
  rows,active,index=>{
   if(h.undoStack.length!==active||h.timeline().some((e,i)=>e!==values[i]))throw Error('Проект изменился. Откройте историю ещё раз.');
   h.jump(index);app.adapter.status('Шаг '+index+' · '+rows[index].name);
  });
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
