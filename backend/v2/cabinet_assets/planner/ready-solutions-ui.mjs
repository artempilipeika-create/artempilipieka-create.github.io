import {buildReadySolution,readySolutions} from './ready-solutions.mjs?v=20261211-references';
import {executionDraftReasons,executionReferences,titanInstructions} from './special-executions.mjs?v=20261211-references';

const element=(tag,label)=>Object.assign(document.createElement(tag),label===undefined?{}:{textContent:label});
function button(label,action){
 const el=element('button',label);
 el.type='button';el.className='secondary';el.onclick=action;
 return el;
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
  this.showCategory('kitchens');
 }
 open(){
  if(this.dialog.open)return;
  this.status.textContent='';this.dialog.showModal();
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
    const photo=element('img');photo.src=new URL('./ready-solution-images/'+solution.id+'.webp',import.meta.url);
    photo.width=1024;photo.height=1024;photo.alt='';photo.decoding='async';photo.loading='lazy';card.append(photo);
   }
   card.append(label);return card;
  }));
 }
 configure(solution){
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
    input.value=field.value;
   }else Object.assign(input,{type:'number',name:field.key,required:true,min:field.min,max:field.max,value:field.value,step:1});
   label.append(input);controls.append(label);
  }
  if(solution.side){
   const label=element('label','Сторона исполнения'),side=element('select');side.name='side';
   for(const [key,name] of [['left','Левое'],['right','Правое']]){const opt=element('option',name);opt.value=key;side.append(opt);}
   label.append(side);controls.append(label);
   if(solution.id==='corner-mechanism'){
    const link=element('a','Монтажная схема производителя');link.target='_blank';link.rel='noopener noreferrer';
    const update=()=>{link.href=titanInstructions[side.value];};side.onchange=update;update();form.append(link);
   }
  }
  const actions=element('div');actions.className='special-execution-actions';
  const submit=element('button','Создать проект');submit.type='submit';
  actions.append(button('Назад к исполнениям',()=>this.showCategory('executions')),submit);
  const note=executionDraftReasons[solution.id];
  if(note)form.append(element('p',note));
  form.append(controls,actions);
  form.onsubmit=event=>{event.preventDefault();this.load('executions',solution.id,Object.fromEntries(new FormData(form)));};
  this.status.textContent='';this.grid.replaceChildren(form);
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
