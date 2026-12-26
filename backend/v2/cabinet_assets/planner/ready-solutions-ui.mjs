import {buildReadySolution,readySolutions} from './ready-solutions.mjs?v=20261211-stage3-executions';
import {executionDraftReasons,executionInputs,executionReferences,titanInstructions} from './special-executions.mjs?v=20261211-stage3-executions';
import {prepareExecutionEdit,savedExecution} from './special-execution-edit.mjs';
import {planSinkDrawer,sinkLegraboxDimensions,sinkLegraboxFasteners,sinkLegraboxFittings} from './sink-legrabox.mjs';

const element=(tag,label)=>Object.assign(document.createElement(tag),label===undefined?{}:{textContent:label});
function button(label,action){
 const el=element('button',label);
 el.type='button';el.className='secondary';el.onclick=action;
 return el;
}

function showSinkPlanning(form,solution){
 const sizes=element('p'),catalogue=element('details'),fittings=element('ul');
 sizes.setAttribute('aria-live','polite');
 const fasteners=sinkLegraboxFasteners.map(({part,article,diameter,length})=>
  `${part} — ${article?article+' · ':''}Ø${String(diameter).replace('.',',')} × ${length} мм`);
 catalogue.append(element('summary','Комплект Blum DQBONY по каталогу'),
  element('p','Схема Blum с двумя секциями. Комплект для сверки с рабочим образцом.'),fittings,
  element('p',fasteners.join('. ')+'.'));
 form.append(sizes,catalogue);
 function update(){
  const values=Object.fromEntries(new FormData(form));
  fittings.replaceChildren(...sinkLegraboxFittings(Number(values.guideLength)).map(({article,name,quantity,unit})=>
   element('li',`${name} · ${article} · ${quantity} ${unit}`)));
  try{
   const {bottomWidth,bottomDepth,leftWing,rightWing,frontWeb}=planSinkDrawer(executionInputs(solution,values));
   const clearance=[leftWing,rightWing,frontWeb].map(value=>value.toLocaleString('ru-RU')).join(' / ');
   sizes.textContent=`Дно ${bottomWidth} × ${bottomDepth} × ${sinkLegraboxDimensions.bottomThickness} мм. От выреза до края слева, справа и спереди ${clearance} мм.`;
  }catch(error){sizes.textContent=error.message;}
 }
 form.addEventListener('change',update);update();
}

export class ReadySolutionsUI{
 constructor(app){
  this.app=app;
  const dialog=this.dialog=element('dialog');dialog.id='ready-solutions';
  dialog.setAttribute('aria-labelledby','ready-solutions-title');
  const head=element('header'),title=element('h2','Готовые решения');title.id='ready-solutions-title';
  const close=button('Закрыть',()=>dialog.close());
  head.append(title,close);
  const tabs=element('nav');tabs.setAttribute('aria-label','Разделы готовых решений');
  this.tabs=new Map([['kitchens','Кухни'],['wardrobes','Шкафы'],['executions','Новые исполнения']].map(([key,label])=>{
   const tab=button(label,()=>this.showCategory(key));tab.setAttribute('aria-controls','ready-solutions-grid');
   tabs.append(tab);return [key,tab];
  }));
  this.grid=element('div');this.grid.id='ready-solutions-grid';
  this.status=element('p');this.status.setAttribute('role','status');
  dialog.addEventListener('cancel',e=>{if(this.pending)e.preventDefault();});
  dialog.append(head,tabs,this.status,this.grid);
  document.body.append(dialog);

  this.openButton=button('Готовые решения',()=>this.open());
  this.openButton.id='planner-ready-solutions';
  document.getElementById('studio-toggle-library').after(this.openButton);
  this.roomButton=button('Готовые решения',()=>this.open());
  this.roomButton.id='room-ready-solutions';
  app.roomSetup.apply.before(this.roomButton);
  for(const opener of [this.openButton,this.roomButton]){
   opener.setAttribute('aria-haspopup','dialog');opener.setAttribute('aria-controls',dialog.id);
  }
  this.grid.dataset.category='kitchens';
 }
 open(){
  if(this.dialog.open)return;
  this.showCategory(this.grid.dataset.category);
  this.dialog.showModal();
 }
 showCategory(category){
  if(this.pending)return;
  for(const [key,tab] of this.tabs)tab.setAttribute('aria-pressed',String(key===category));
  this.status.textContent='';this.grid.dataset.category=category;
  this.grid.replaceChildren(...readySolutions[category].map(solution=>{
   const card=button(undefined,()=>category==='executions'?this.configure(solution):this.load(category,solution.id));
   card.className='ready-solution-card';card.dataset.solution=solution.id;
   const label=element('span');label.append(element('strong',solution.name),element('small',solution.description));
   if(category!=='executions'){
    const photo=element('img');photo.loading='lazy';photo.src=new URL('./ready-solution-images/'+solution.id+'.webp',import.meta.url);
    photo.width=1024;photo.height=1024;photo.alt='';photo.decoding='async';card.append(photo);
   }
   card.append(label);return card;
  }));
 }
 editSelected(){
  const {adapter,interaction}=this.app;
  const saved=savedExecution(adapter.selected);
  if(!saved||!interaction.editable()||this.pending||this.dialog.open)return;
  this.showCategory('executions');
  this.configure(saved.solution,{values:saved.values,groupId:saved.meta.group_id, selectedId:adapter.selected.item_id});
  this.dialog.showModal();
 }
 configure(solution,edit=null){
  const form=element('form'),controls=element('div');controls.className='special-execution-fields';
  form.className='special-execution-form';
  form.append(element('h3',solution.name));
  for(const [title,url] of executionReferences[solution.id]??[]){
   const link=element('a',title);link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   form.append(link);
  }
  for(const field of solution.dimensions){
   const label=element('label',field.name+' (мм)'),input=element(field.choices?'select':'input');
   if(field.choices){
    input.name=field.key;
    for(const choice of field.choices){const option=element('option',String(choice));option.value=choice;input.append(option);}
    input.value=edit?.values[field.key]??field.value;
   }else Object.assign(input,{type:'number',name:field.key,required:true,min:field.min,max:field.max,
    value:edit?.values[field.key]??field.value,step:1});
   label.append(input);controls.append(label);
  }
  if(solution.side){
   const label=element('label','Сторона исполнения'),side=element('select');side.name='side';
   for(const [key,name] of [['left','Левое'],['right','Правое']]){const opt=element('option',name);opt.value=key;side.append(opt);}
   side.value=edit?.values.side??'left';
   label.append(side);controls.append(label);
   if(solution.id==='corner-mechanism'){
    const link=element('a','Монтажная схема производителя');link.target='_blank';link.rel='noopener noreferrer';
    const update=()=>{link.href=titanInstructions[side.value];};side.onchange=update;update();form.append(link);
   }
  }
  const actions=element('div');actions.className='special-execution-actions';
  const submit=element('button',edit?'Применить к модулю':'Создать проект');submit.type='submit';
  actions.append(button(edit?'Отмена':'Назад к исполнениям',()=>edit?this.dialog.close():this.showCategory('executions')),submit);
  const note=executionDraftReasons[solution.id];
  if(note)form.append(element('p',note));
  form.append(controls);
  if(solution.id==='sink-u-drawer'){
   showSinkPlanning(form,solution);
   if(!edit&&this.app.aiKitchen){
    form.append(element('p','Для выгрузки в БАЗИС выберите тумбу под мойку. В разделе «Мойка» доступны П-образная сборка C с планкой и парные секции M или C.'),
     button('Открыть тумбу под мойку',()=>{this.dialog.close();this.app.aiKitchen.open(null,'inside',false,'base-sink');}));
   }
  }
  form.append(actions);
  form.onsubmit=event=>{
   event.preventDefault();
   const values=Object.fromEntries(new FormData(form));
   if(edit)this.applyEdit(edit,values);else this.load('executions',solution.id,values);
  };
  this.status.textContent='';this.grid.replaceChildren(form);
 }
 applyEdit(edit,values){
  const app=this.app;
  try{
   const next=prepareExecutionEdit(app.adapter,edit.groupId,values,edit.selectedId);
   if(!app.interaction.change('Размеры и исполнение',()=>{
    app.adapter.state.items=next.items;app.adapter.select(next.selectedId);app.adapter.notify();
   }))return;
   this.dialog.close();
   app.adapter.status('Исполнение обновлено. Изменение можно отменить одним шагом.');
  }catch(error){this.status.textContent=error.message;}
 }
 async load(category,id,values){
  const app=this.app;
  if(this.pending||app.safety.switching)return;
  this.pending=true;this.grid.inert=true;this.grid.setAttribute('aria-busy','true');
  this.dialog.querySelector('header button').disabled=true;
  this.status.textContent='Открываем проект…';
  let opened=false;
  try{
   const snapshot=buildReadySolution(app.adapter,category,id,values);
   await app.safety.navigate(async()=>{
    await app.bridge.loadSnapshot(snapshot,null);
    opened=true;
   });
   if(!opened){
    this.status.textContent='Не удалось открыть проект. Попробуйте ещё раз.';
    return;
   }
   this.dialog.close();
   app.workspace.closePanels();
   if(category==='wardrobes'){
    app.scene.inspectWardrobe?.(app.adapter.selected,{immediate:true});
    app.scene.fitKitchenForClient?.('front');
   }else app.scene.fitKitchenForClient?.('threeQuarter',{includeEquipment:true});
  }catch(error){
   if(opened)app.adapter.status(error.message);
   else this.status.textContent=error.message;
  }finally{
   this.pending=false;this.grid.inert=false;this.grid.removeAttribute('aria-busy');
   this.dialog.querySelector('header button').disabled=false;
  }
 }
 dispose(){
  this.openButton.remove();this.roomButton.remove();this.dialog.remove();
 }
}
