import {captureFinishes,captureSection,checkedCabinet,fillSection,finishPanels,isWardrobe,savedFinishes} from './wardrobe-library.mjs';
import {productLabels,productKind,saveTitles,productImage,copyProduct,checkedProduct,productSpec,captureUpper,installUpper} from './library-products.mjs';
import {sectionWidths} from './wardrobe-layout.mjs';
import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs?v=20261211-corner-plinth';
import {questionnaireMaterialError} from './wardrobe-questionnaire.mjs';
import {captureModule,freshModule} from './library-products.mjs';
import {wardrobeDrawing} from './wardrobe-drawing.mjs';
import {cabinetEnvelope,cabinetPlacementItems,surroundLayout} from './wardrobe-surround.mjs';
import {MM_TO_WORLD} from './furniture-core.mjs';
import {snapItem,findSpace} from './placement.mjs';
import {fetchDrawerBoardDefaults} from './drawer-board-defaults.mjs';
import {roomReady} from './room-plan.mjs';

const api='/wardrobe-library';
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,onclick,cls='')=>Object.assign(node('button',text,cls),{type:'button',onclick});
const primary=(text,onclick)=>button(text,onclick,'wl-primary');
const group=(...children)=>{const box=node('div','','wl-actions');box.append(...children);return box;};
const endpoint=r=>api+'/'+r.id+'?version='+r.version;
const labels={body:'Корпус',front:'Фасады',back:'Задняя стенка',drawer:'Шуфляды',metal:'Дно и задняя стенка шуфляд',plinth:'Цоколь'};
const message=e=>({403:'Нужен доступ к конструктору.',409:'Образец изменён или удалён на другом устройстве. Откройте библиотеку заново.',
 413:'Слишком много данных для одного образца.',422:'Проверьте параметры изделия и название образца.'})[e.status]||
 (e.status||e.name==='TypeError'?'Не удалось связаться с библиотекой. Повторите попытку.':e.message);

function validateInputs(ui){
 const invalid=ui.form.querySelector('input:invalid');
 if(invalid){invalid.reportValidity();return false;}
 if(ui.form.querySelector('[data-pending-widths]')){ui.output.textContent='Сначала примените ширины фасадов.';return false;}
 return true;
}

function recordFromEditor(ui,kind,name){
 const spec=ui.spec();
 if(kind==='mezzanine'){checkedCabinet(spec);return {...captureUpper(spec),name};}
 if(kind==='section'){
  checkedCabinet(spec);
  return {...captureSection(spec,ui.activeSection),name};
 }
 const problem=ui.error(4);
 if(problem)throw Error(problem);
 const materials=Object.fromEntries(Object.entries(ui.materials).filter(([,m])=>m?.variant_id).map(([k,m])=>[k,m.variant_id]));
 const options=Object.fromEntries(Object.entries(materials).map(([k,id])=>[k+'MaterialId',id]));
 if(spec.thickness===18)options.drawerMaterialId=materials.body;
 const built=checkedProduct(kind,spec,options);
 const finishes=ui.mode.value==='update'?captureFinishes(ui.current,built,ui.sourceKeys,ui.materialChanged,ui.resetSideEdges)
  :ui.library.finishes();
 return {kind,name,spec,materials,finishes};
}

async function resolveMaterials(bridge,record){
 const resolve=async(id,thickness,role)=>{
  let card=bridge.material(id);
  if(!card){
   try{card=await bridge.request('/catalogue/materials/'+encodeURIComponent(id));}
   catch{throw Error(labels[role]+' · материал образца недоступен. Проверьте каталог и повторите попытку.');}
   bridge.cacheMaterial(card);
  }
  const problem=questionnaireMaterialError(card,thickness);
  if(problem)throw Error(labels[role]+' · '+problem);
  return card;
 };
 const spec=record.spec,materials={};
 const thickness={body:spec.thickness,back:spec.backThickness||3,front:18,drawer:18,metal:16,plinth:18};
 await Promise.all(Object.entries(record.materials).map(async([role,id])=>{
  materials[role]=await resolve(id,thickness[role],role);
 }));
 for(const f of Object.values(record.finishes??{}))if(f.material)await resolve(f.material,f.thickness===36?18:f.thickness,f.role);
 if(!materials.metal&&spec.drawerBanks?.some(b=>b?.faces.some(f=>f.system)))await fetchDrawerBoardDefaults(bridge);
 return materials;
}

function illustration(built,section=0){
 const box=node('div','','wl-image');box.inert=true;
 box.innerHTML=wardrobeDrawing(built,'sections',section).svg;
 return box;
}

function sectionSummary(record){
 const shelves=record.count+record.splits.reduce((n,x)=>n+(x.columns??[]).reduce((a,c)=>a+c.gaps.length-1,0),0);
 return [['Полки',shelves],['Шуфляды',record.banks.reduce((a,x)=>a+x.bank.faces.length,0)],['Штанги',record.rods.length],
  ['Фурнитура',record.fittings.length],['Перегородки',record.splits.length]].filter(([,n])=>n).map(([k,n])=>k+' · '+n).join('   ');
}

export class WardrobeLibraryUI{
 constructor(ui,footer){
  this.ui=ui;this.app=ui.app;this.token=0;this.supports=spec=>isWardrobe(spec)||Boolean(spec?.desk||spec?.dresser);
  this.style=Object.assign(node('link'),{rel:'stylesheet',href:'/account/planner/wardrobe-library.css'});
  document.head.append(this.style);
  const popup=this.popup=node('dialog');popup.id='wardrobe-library';
  popup.setAttribute('aria-labelledby','wardrobe-library-title');
  popup.addEventListener('close',()=>{if(!popup.open){this.token++;this.endDrag();popup.replaceChildren();}});
  document.body.append(popup);
  const head=this.header=group(button('Мои изделия',()=>this.browse(productKind(ui))),
    button('Сохранить шкаф',()=>this.save(productKind(ui))));
  head.classList.add('wl-header');
  ui.dialog.querySelector('#assistant-title').after(head);
  this.saveProduct=button('Сохранить изделие',()=>this.save(productKind(ui)),'wl-save-product');
  this.createRoom=button('Перейти к созданию помещения',()=>this.measureRoom(),'assistant-primary wl-create-room');
  footer.append(this.saveProduct,this.createRoom);
  this.events=new AbortController();
  const room=this.app.roomSetup?.dialog;
  if(room){
   room.addEventListener('close',()=>this.returnToWardrobe(),{signal:this.events.signal});
   this.intro=group(button('Создать шкаф без помещения',()=>ui.open('create','wardrobe')),
    button('Мои изделия',()=>this.browse('wardrobe')));
   this.intro.classList.add('wl-intro');room.querySelector('header').append(this.intro);
  }
  this.unsubscribe=this.app.bridge.subscribe(reason=>{
   if(reason==='before-project'||reason==='project')this.reset();
  });
  const canvas=this.app.scene.canvas;
  canvas.addEventListener('dragover',e=>this.dragOver(e),{signal:this.events.signal});
  canvas.addEventListener('drop',e=>this.drop(e),{signal:this.events.signal});
  canvas.addEventListener('dragleave',()=>{if(this.drag)this.app.scene.clearPreview();},{signal:this.events.signal});
 }
 reset(){
  if(this.app.roomSetup)delete this.app.roomSetup.dialog.dataset.wardrobeReturn;
  this.token++;this.endDrag();this.popup.close();this.source=null;this.product=null;this.section=null;this.upper=null;
 }
 dispose(){
  this.reset();this.events.abort();this.unsubscribe?.();this.intro?.remove();this.popup.remove();this.style.remove();
 }
 sync(){
  const ui=this.ui;
  this.header.hidden=Boolean(ui.photoPlan?.onDraftSave);
  this.header.lastElementChild.textContent=saveTitles[productKind(ui)];
  for(const b of this.header.children)b.disabled=ui.busy;
  const beforeRoom=!this.header.hidden&&!roomReady(this.app.adapter.room);
  this.saveProduct.hidden=this.header.hidden||ui.step!==4;
  this.createRoom.hidden=this.saveProduct.hidden||!beforeRoom;
  this.saveProduct.disabled=this.createRoom.disabled=ui.busy;
  if(beforeRoom){
   ui.manual.hidden=ui.send.hidden=ui.rowButton.hidden=ui.apply.hidden=true;
   if(ui.step===4){
    ui.remaining.hidden=false;
    ui.remaining.textContent='После замера вы вернётесь к анкете. Сохранить изделие в «Моих изделиях» можно отдельно.';
   }
  }
 }
 measureRoom(){
  const ui=this.ui,setup=this.app.roomSetup;
  if(ui.busy||this.createRoom.hidden||!validateInputs(ui))return;
  if(roomReady(this.app.adapter.room)){ui.controls();return;}
  // Keep the draft in its open wizard. Reuse an existing measurement form
  // (including partially entered dimensions) if it was underneath the wizard.
  const room=setup.dialog;
  room.dataset.wardrobeReturn='';
  if(room.open){
   room.close();
   room.showModal();
   setup.fields.width.focus();
  }else setup.open();
 }
 returnToWardrobe(){
  const ui=this.ui,room=this.app.roomSetup.dialog;
  // A re-shown native dialog can still deliver its previous queued close event.
  if(room.open||!room.hasAttribute('data-wardrobe-return'))return;
  delete room.dataset.wardrobeReturn;
  if(!ui.dialog.open||ui.disposed)return;
  ui.controls();
  const ready=roomReady(this.app.adapter.room);
  if(ready){
   ui.draw();
   ui.output.textContent='Комната создана. Проверьте размеры шкафа перед добавлением в проект.';
  }
  (ready?ui.manual:this.createRoom).focus();
 }
 sectionActions(parent){
  if(this.ui.photoPlan?.onDraftSave)return;
  parent.append(group(button('Мои наполнения',()=>this.browse('section')),
   button('Сохранить наполнение секции',()=>this.save('section'))));
 }
 finishes(){
  const ui=this.ui;
  return savedFinishes(this.source?.finishes??{},ui.sourceKeys,ui.materialChanged,ui.resetSideEdges);
 }
 configure(options){
  if(this.source&&this.ui.mode.value==='create'){
   options.finishPanel=finishPanels(this.finishes());
   options.previousPartKeys=null;
  }
 }
 show(title,side=false){
  const popup=this.popup;
  this.endDrag();this.token++;
  popup.classList.toggle('wl-side',side);
  const h=node('h2',title);h.id='wardrobe-library-title';
  const dismiss=button('Закрыть',()=>popup.close());
  const head=node('header');head.append(h,dismiss);
  this.feedback=node('p','','wl-feedback');this.feedback.setAttribute('role','status');
  this.content=node('div','','wl-content');
  popup.replaceChildren(head,this.feedback,this.content);
  if(!popup.open){if(side)popup.show();else popup.showModal();}
  return this.token;
 }
 async run(fn){
  if(this.popup.hasAttribute('aria-busy'))return;
  const token=this.token;
  this.popup.setAttribute('aria-busy','true');this.feedback.textContent='';
  try{await fn(()=>token===this.token&&this.popup.open&&!this.ui.disposed);}
  catch(e){if(token===this.token){this.feedback.textContent=message(e);this.feedback.scrollIntoView({block:'nearest'});}}
  finally{this.popup.removeAttribute('aria-busy');}
 }
 save(kind){
  if(kind==='wardrobe')kind=productKind(this.ui);
  const ui=this.ui,whole=kind!=='section',index=ui.activeSection;
  if(!validateInputs(ui))return;
  const source=kind==='mezzanine'?this.upper:whole?this.product:this.section?.index===index?this.section:null;
  this.show(whole?saveTitles[kind]:'Сохранить наполнение секции '+(index+1));
  const form=node('form'),label=node('label','Название в «Моих изделиях»'),name=node('input');
  Object.assign(name,{required:true,maxLength:100,value:source?.name??(kind==='mezzanine'?'Антресоль · '+ui.cabinetName:whole?ui.cabinetName:'Секция '+(index+1))});
  label.append(name);
  form.append(label,node('p',kind==='mezzanine'?'Сохранятся конструкция, наполнение, фасады и обработка антресоли. Ширину и материалы задаст новый шкаф.':
   whole?'Сохранятся конструкция, материалы и фурнитура. Расстановка в комнате останется в проекте.':
   'Сохранятся все ниши секции. Корпус, материалы и двери возьмём из шкафа, в который установим наполнение.'));
  const actions=group(),create=primary(source?'Сохранить как новый вариант':'Сохранить',null);
  create.type='submit';actions.append(create);
  const submit=update=>this.run(async active=>{
   if(!name.value.trim())throw Error('Введите название.');
   const payload=recordFromEditor(ui,kind,name.value.trim());
   const result=await this.app.bridge.request(update?endpoint(source):api,update?'PUT':'POST',payload);
   if(!active())return;
   this[kind==='mezzanine'?'upper':whole?'product':'section']={...result,name:payload.name,index};
   this.popup.close();
   ui.output.textContent='«'+payload.name+'» '+(update?'обновлено':'сохранено')+' в личной библиотеке. Проект не изменён.';
  });
  form.onsubmit=e=>{e.preventDefault();submit(false);};
  if(source)actions.append(button('Обновить образец',()=>{
   if(!form.reportValidity())return;
   this.confirm(actions,'Заменить образец «'+source.name+'»? В проектах останутся прежние копии.','Обновить',()=>submit(true));
  }));
  form.append(actions);this.content.append(form);name.focus();name.select();
 }
 confirm(anchor,text,action,accept,art=null){
  this.content.querySelector('.wl-confirm')?.remove();
  const box=node('div','','wl-confirm'),yes=primary(action,accept);
  if(art)box.append(art);
  box.append(node('p',text),group(yes,button('Отмена',()=>box.remove())));
  anchor.after(box);yes.focus({preventScroll:true});box.scrollIntoView({block:'nearest'});
 }
 saveModule(){
  const {adapter,bridge}=this.app;
  let item;
  try{item=captureModule(adapter);}catch(error){this.feedback.textContent=error.message;return;}
  this.show(saveTitles.module,true);
  const form=node('form'),label=node('label','Название в «Моих изделиях»'),name=node('input');
  Object.assign(name,{required:true,maxLength:100,value:item.name.slice(0,100)});
  label.append(name);
  const save=primary('Сохранить',null);save.type='submit';
  form.append(label,node('p','Сохранятся размеры, конструкция и материалы. Координаты и результаты проверок монтажа останутся в проекте.'),
   group(save,button('Назад',()=>this.browse('module'))));
  form.onsubmit=e=>{
   e.preventDefault();
   this.run(async active=>{
    if(!name.value.trim())throw Error('Введите название.');
    await bridge.request(api,'POST',{kind:'module',name:name.value.trim(),item});
    if(active())this.browse('module');
   });
  };
  this.content.append(form);name.focus();name.select();
 }
 placeModule(record){
  this.run(async active=>{
   const {adapter,bridge,interaction,scene}=this.app;
   const draft=await freshModule(record,bridge);
   if(!active()||!interaction.editable())return;
   const item=findSpace(draft,adapter.items,adapter.room,adapter.selected,interaction.options());
   if(!item)throw Error('Нет свободного места для модуля.');
   if(!interaction.change('Модуль из моих изделий',()=>adapter.insert(item)))throw Error('Проверьте размеры и свободное место.');
   this.app.sync();scene.fit('selected');
   this.feedback.textContent='Добавлена копия «'+record.name+'».';
  });
 }
 browse(kind,query='',offset=0){
  const whole=kind!=='section',ui=this.ui;
  const side=whole&&!ui.dialog.open&&roomReady(this.app.adapter.room);
  const token=this.show(whole?'Мои изделия':'Мои наполнения · секция '+(ui.activeSection+1),side);
  if(whole){
   const tabs=group();
   for(const [id,title] of Object.entries(productLabels)){
    const tab=button(title,()=>this.browse(id));tab.setAttribute('aria-pressed',String(kind===id));tabs.append(tab);
   }
   this.content.append(tabs);
   if(kind==='module'){
    if(side)this.content.append(primary('Сохранить модуль',()=>this.saveModule()));
    this.content.append(node('p',side?'Выберите в проекте отдельную плиту или модуль и сохраните образец.':'Откройте «Мои изделия» в комнате для сохранения и размещения отдельных модулей.'));
   }else if(kind==='mezzanine'){
    const ready=ui.dialog.open&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe;
    if(ready&&ui.fields.surround?.upper)this.content.append(primary('Сохранить антресоль',()=>this.save('mezzanine')));
    this.content.append(node('p',ready?'Антресоль устанавливается в габарит текущего шкафа. Материалы берутся из его анкеты.':
     'Для применения откройте анкету распашного шкафа и выберите «Мои изделия» → «Антресоли».'));
   }else this.content.append(node('p',side?'Перетащите изделие в комнату или добавьте его на свободное место.':
    'Откройте независимую копию изделия. Наполнение отдельной секции доступно на шаге «Наполнение».'));
  }
  const search=node('form','','wl-search'),q=node('input');
  Object.assign(q,{type:'search',placeholder:'Поиск по названию',value:query,maxLength:100});
  q.setAttribute('aria-label','Поиск по названию');
  search.onsubmit=e=>{e.preventDefault();this.browse(kind,q.value.trim());};
  const find=button('Найти');find.type='submit';search.append(q,find);
  const list=node('div','','wl-list');this.content.append(search,list);
  this.feedback.textContent='Загружаем…';
  this.app.bridge.request(api+'?kind='+kind+'&offset='+offset+'&q='+encodeURIComponent(query)).then(result=>{
   if(token!==this.token||!this.popup.open)return;
   this.feedback.textContent='';
   if(!result.items.length)list.append(node('p',query?'По этому названию ничего не найдено.':whole?
     'В этой группе пока нет образцов. В анкете нажмите «'+saveTitles[kind]+'».':'Выберите секцию и нажмите «Сохранить наполнение секции».'));
   for(const r of result.items)list.append(this.card(r,side,()=>this.browse(kind,query,offset&&result.items.length===1?Math.max(0,offset-12):offset)));
   const pager=group();
   if(offset)pager.append(button('Назад',()=>this.browse(kind,query,Math.max(0,offset-12))));
   if(result.more)pager.append(button('Далее',()=>this.browse(kind,query,offset+result.items.length)));
   this.content.append(pager);
  }).catch(e=>{if(token===this.token){this.feedback.textContent=message(e);list.append(button('Повторить',()=>this.browse(kind,query,offset)));}});
 }
 card(r,side,reload){
  const card=node('article'),body=node('div','','wl-detail'),actions=group();
  body.append(node('h3',r.name));
  if(r.kind==='module'){
   const {width,height,depth}=r.item;
   body.append(node('p',r.item.name),node('small',[width,height,depth].join(' × ')+' мм'));
   if(side)actions.append(primary('Поставить',()=>this.placeModule(r)));
  }else if(r.kind==='mezzanine'){
   const ui=this.ui,u=r.upper;
   body.append(node('p',[r.width,u.height,u.bodyDepth??r.depth].join(' × ')+' мм'),
     node('small',(u.openFront?'Без фасадов':u.opening==='lift'?'Подъём вверх':'Распашные фасады')+
       ' · полок '+(u.shelfCounts??[]).reduce((a,b)=>a+b,0)+(u.sharedSides?' · общие стойки':'')));
   if(ui.dialog.open&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe){
    try{
     const preview=installUpper(ui.fields,r);
     card.append(illustration(preview.built));
     actions.append(primary('Вставить в шкаф',()=>this.confirm(body,'Применить образец вместо текущей антресоли? Высота нижнего корпуса составит '+
       preview.fields.height+' мм. Общая высота шкафа сохранится.','Применить антресоль',()=>{
       try{
        const plan=installUpper(ui.fields,r);
        ui.fields=plan.fields;this.upper=r;
        if(ui.sourceKeys)ui.sourceKeys=new Map([...ui.sourceKeys].filter(([key])=>!key.startsWith('mezz-')));
        this.popup.close();ui.view='surround';ui.step=0;ui.changed(true);
        ui.output.textContent='Антресоль «'+r.name+'» перенесена. Проверьте проект и примените изменения.';
       }catch(error){this.feedback.textContent=message(error);}
     })));
    }catch(error){body.append(node('p',message(error),'wl-feedback'));}
   }
  }else if(r.kind!=='section'){
   try{
    const built=checkedProduct(r.kind,r.spec);
    card.append(r.kind==='wardrobe'?illustration(built):productImage(built));
    body.append(node('p',[built.width,built.envelope.height,built.depth].join(' × ')+' мм'),
       node('small','Секций · '+r.spec.sections+'   Полок · '+(r.spec.sectionShelves??[]).reduce((a,b)=>a+b,0)));
    if(side){
     actions.append(primary('Поставить',()=>this.place(r)));
     card.draggable=true;
     card.ondragstart=e=>this.startDrag(e,r);
     card.ondragend=()=>this.endDrag();
    }
    const edit=()=>this.openCopy(r);
    actions.append(button('Открыть копию',()=>{
     if(this.ui.dialog.open)this.confirm(body,'Открыть копию по образцу? Несохранённые правки в анкете будут потеряны.','Открыть',edit);
     else edit();
    }));
   }catch(e){body.append(node('p',message(e)));}
  }else{
   const i=this.ui.activeSection;
   body.append(node('p',sectionSummary(r)),node('small','Ширина в свету · '+r.width+' мм'));
   try{
    const plan=fillSection(this.ui.fields,i,r,this.ui.sourceKeys);
    card.append(illustration(plan.built,i));
    const w=sectionWidths(plan.fields)[i];
    body.append(node('p','В выбранной секции · '+w+' мм. '+plan.notes.join(' ')));
    const apply=()=>this.install(r,i);
    actions.append(primary('Применить к секции '+(i+1),()=>{
     if(plan.previous)this.confirm(body,'Заменить наполнение секции '+(i+1)+'? Сейчас в ней '+plan.previous+'.','Заменить наполнение',apply);
     else apply();
    }));
   }catch(e){body.append(node('p','Не подходит. '+message(e),'wl-feedback'));}
  }
  actions.append(button('Удалить',()=>this.confirm(body,'Удалить «'+r.name+'» из библиотеки? Созданные проекты сохранятся.','Удалить образец',()=>this.run(async active=>{
   await this.app.bridge.request(endpoint(r),'DELETE');
   if(active())reload();
  })),'wl-remove'));
  body.append(actions);card.append(body);return card;
 }
 install(record,index){
  const ui=this.ui;
  try{
   if(ui.activeSection!==index)throw Error('Секция изменилась. Откройте библиотеку ещё раз.');
   const plan=fillSection(ui.fields,index,record,ui.sourceKeys);
   this.section={...record,index};
   ui.fields=plan.fields;ui.sourceKeys=plan.keys;
   ui.nicheIndex=0;ui.column=0;ui.gapIndex=0;ui.levelIndex=0;ui.rodId=null;ui.rodDraft=null;ui.fameId=undefined;
   ui.shelfDrafts={};ui.shelfScopes={};ui.view='sections';ui.interior='cell';ui.wholeWidth=false;
   this.popup.close();ui.changed(true);
   ui.output.textContent='«'+record.name+'» · секция '+(index+1)+'. '+plan.notes.join(' ')+' Проверьте шкаф и примените изменения.';
  }catch(e){this.feedback.textContent=message(e);}
 }
 openCopy(record){
  this.run(async active=>{
   const ui=this.ui,fields=copyProduct(record);
   const built=checkedProduct(record.kind,productSpec(record.kind,fields));
   const materials=await resolveMaterials(this.app.bridge,record);
   if(!active())return;
   this.popup.close();await ui.open('create',record.kind,fields.coupeMS161?'ms161':fields.desk??null);
   if(!ui.dialog.open)return;
   // The default material lookup for a new questionnaire must not race the saved decor.
   ui.epoch++;
   this.product=record;this.source=record;
   ui.fields=fields;ui.materials={...ui.materials,...materials};
   ui.sourceKeys=new Map(built.parts.map(p=>[p.key,p.key]));
   ui.view='body';ui.render();ui.dialog.scrollTop=0;
   ui.output.textContent='Копия «'+record.name+'». Размеры и наполнение можно изменить.';
  });
 }
 place(record,position=null){
  this.run(async active=>{
   const {adapter,bridge,interaction,scene}=this.app;
   if(!interaction.editable())throw Error('Сначала задайте размеры помещения.');
   const spec=productSpec(record.kind,copyProduct(record)),box=surroundLayout(spec);
   const excess=box.height+spec.elevation-adapter.room.height;
   if(excess>0)throw Error('До потолка не хватает '+excess+' мм. Откройте копию и уменьшите высоту.');
   const extra=box.width-adapter.room.width;
   if(extra>0)throw Error('По ширине не хватает '+extra+' мм. Откройте копию и уменьшите ширину.');
   await resolveMaterials(bridge,record);
   if(!active()||!interaction.editable())return;
   const pending=prepareAssistantPlan(adapter,{action:'create',spec},{
    selectedMaterials:record.materials,finishPanel:finishPanels(record.finishes),rowPosition:position
   });
   if(!interaction.change('Копия из моих изделий',()=>applyAssistantPlan(adapter,pending)))throw Error('Изделие не добавлено. Проверьте свободное место.');
   scene.cabinetSelection=adapter.selected?.assistant_carcass?.group_id;
   this.app.sync();if(!position)scene.fit('selected');
   this.feedback.textContent='Добавлена копия «'+record.name+'».';
   adapter.status(record.kind==='wardrobe'?'Шкаф добавлен из библиотеки. Действие можно отменить.':'Изделие добавлено из библиотеки. Действие можно отменить.');
  });
 }
 startDrag(event,r){
  const {interaction,scene}=this.app;
  if(!interaction.editable()||this.popup.hasAttribute('aria-busy')){event.preventDefault();return;}
  interaction.cancel();
  const spec=r.spec,position={x:0,z:0,elevation_mm:spec.elevation,rotation:0};
  const item=cabinetEnvelope({spec,position,group_id:'wardrobe-library-preview',name:r.name});
  this.drag={record:r,item,anchors:{}};
  event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/plain',r.name);
  scene.controls.enabled=false;
 }
 dragOver(event){
  const drag=this.drag;if(!drag)return;
  event.preventDefault();event.dataTransfer.dropEffect='copy';
  const {adapter,scene,interaction}=this.app;
  const point=scene.planePoint(event.clientX,event.clientY,scene.makePlane(drag.item));
  if(!point){drag.result=null;scene.clearPreview();return;}
  const item={...drag.item,x:point.x/MM_TO_WORLD,z:point.z/MM_TO_WORLD};
  const result=snapItem(item,cabinetPlacementItems(adapter.items),adapter.room,
   {...interaction.options(),threshold:scene.pixelThreshold(item),allowElevation:false},drag.anchors);
  drag.result=result;drag.anchors=result.anchors;
  scene.showPreview(result.item,result.error,result.guides);
 }
 drop(event){
  if(!this.drag)return;
  this.dragOver(event);
  const {record,result}=this.drag;this.endDrag();
  if(!result||result.error){this.feedback.textContent=result?.error||'Выберите место внутри комнаты.';return;}
  const {x,z,rotation}=result.item;
  this.place(record,{x,z,rotation,elevation_mm:record.spec.elevation});
 }
 endDrag(){
  if(!this.drag)return;
  this.drag=null;this.app.scene.clearPreview();this.app.scene.controls.enabled=true;
 }
}
