import {buildReadySolution,readySolutions} from './ready-solutions.mjs?v=20261209-compact-tools';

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
  this.tabs=new Map([['kitchens','Кухни'],['wardrobes','Шкафы']].map(([key,label])=>{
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
   const card=button(undefined,()=>this.load(category,solution.id));
   card.className='ready-solution-card';card.dataset.solution=solution.id;
   const photo=element('img');photo.src=new URL('./ready-solution-images/'+solution.id+'.webp',import.meta.url);
   photo.width=1024;photo.height=1024;photo.alt='';photo.decoding='async';photo.loading='lazy';
   const label=element('span');label.append(element('strong',solution.name),element('small',solution.description));
   card.append(photo,label);return card;
  }));
 }
 async load(category,id){
  const app=this.app;
  if(this.pending||app.safety.switching)return;
  this.pending=true;this.grid.inert=true;this.grid.setAttribute('aria-busy','true');
  this.dialog.querySelector('header button').disabled=true;
  this.status.textContent='Открываем проект…';
  let opened=false;
  try{
   const snapshot=buildReadySolution(app.adapter,category,id);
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
