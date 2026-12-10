import {KitchenExecutionUI} from './kitchen-execution.mjs';
import {ExecutionPreviews} from './execution-previews.mjs?v=20261210-horizontal-lift';
import {buttonFamilies,optionDescriptor,previewVariant} from './execution-options.mjs?v=20261210-horizontal-lift';
import {PRODUCTION_MODELS,productionHardware} from './furniture-core.mjs';
import {executionArtwork,installedFillingArtwork} from './execution-artwork.mjs';
import {hardwareArtwork,productionHingeArticles,hingePhotoCard} from './hardware-photos.mjs';
import {MODULE_VIEWS,moduleView,changeModuleView} from './module-view.mjs';
import {doorOptionDrawing} from './door-swing.mjs';
const get=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;};
const makeButton=(text)=>{const b=el('button','secondary',text);b.type='button';return b;};
const families={modern:'modern-cabinet-controls','wall-special':'wall-special-controls',base:'base-options-controls',upper:'upper-options-controls',drawer:'drawer-options-controls',corner:'corner-options-controls',tall:'tall-options-controls',vitrine:'vitrine-options-controls','open-tall':'open-tall-controls',cargo:'cargo-controls',dryer:'pullout-dryer-controls',door:'door-opening-controls',dishwasher:'dishwasher-options'};

export class ExecutionUI{
 constructor(app){
  this.app=app;this.proxies=[];this.failedArtwork=new Set();
  this.root=el('section','mf3d-control-card execution-hero');this.root.id='module-execution-preview';this.root.hidden=true;
  this.root.append(el('h3','','Выбранное исполнение'));
  this.visual=el('div','execution-hero-visual');this.canvas=el('canvas','execution-canvas');this.canvas.setAttribute('role','img');this.visual.append(this.canvas);this.root.append(this.visual);
  this.caption=el('p','execution-caption');this.caption.setAttribute('aria-live','polite');this.root.append(this.caption);
  const views=el('div','execution-views');views.setAttribute('role','group');views.setAttribute('aria-label','Вид модуля на сцене и в предпросмотре');this.viewButtons=[];
  for(const [key,title]of MODULE_VIEWS){const b=makeButton(title);b.dataset.executionView=key;this.viewButtons.push(b);views.append(b);app.listen(b,'click',()=>changeModuleView(app,key));}this.root.append(views);
  document.body.classList.add('module-view-unified');
  this.note=el('p','studio-hint execution-preview-note','Вид конструкции в выбранных размерах. Материалы — на основной сцене.');this.root.append(this.note);
  get('base-options-controls').before(this.root);
  this.hinges=el('div','production-hinge-photos');get('production-hardware-summary')?.after(this.hinges);
  for(const [family,id]of Object.entries(families)){const root=get(id);if(root)root.classList.add('execution-family');}
  for(const [family,selector,keyAttr]of [['cargo','[data-cargo-option]','cargoOption'],['dryer','[data-dryer-option]','dryerOption']])for(const select of get(families[family]).querySelectorAll(selector))this.proxy(select,family,select.dataset[keyAttr]);
  this.proxy(get('vitrine-light-system'),'vitrine','light_system');
  this.generic=el('section','mf3d-control-card execution-family');this.generic.id='execution-generic-grip';this.generic.append(el('h3','','Фасады'));get('door-opening-controls').after(this.generic);
  this.proxy(get('handles'),'generic','handles',this.generic);
  this.configuration=el('section','mf3d-control-card');this.configuration.id='module-configuration';
  this.configuration.append(el('h3','','Наполнение и фасады'));this.root.after(this.configuration);
  this.installed=el('figure','execution-installed');this.installed.hidden=true;
  this.installedPhoto=el('img');this.installedPhoto.decoding='async';this.installedPhoto.loading='lazy';this.installedPhoto.alt='';
  this.installed.append(this.installedPhoto,el('figcaption','','Выбранное исполнение в стандартном размере'));this.configuration.append(this.installed);
  for(const id of Object.values(families)){const section=get(id);if(section)this.configuration.append(section);}
  this.configuration.append(this.generic);this.kitchenExecution=new KitchenExecutionUI(app,this.configuration);
  get('vitrine-light-system').closest('label').dataset.productionOnly='';
  for(const node of document.querySelectorAll('[data-open-tall-option="light_system"]'))node.closest('label')?.classList.add('production-option');
  this.onSourceChange=()=>this.sync();app.listen(get('item-controls'),'change',this.onSourceChange);
 }
 proxy(select,family,key,host=null){
  const label=host||select.closest('label'),group=el('div',key==='width'?'execution-widths':'execution-grid');group.setAttribute('role','group');group.setAttribute('aria-label',family==='generic'?'Ручки фасада':(label.childNodes[0]?.textContent||key).trim());
  select.classList.add('execution-source-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true');if(host)host.append(group);else select.after(group);
  this.proxies.push({select,family,key,group,label,buttons:new Map()});
 }
 ensureRenderer(){const owner=this.app.scene;if(owner?.isFallback||!owner?.renderer){this.renderer?.dispose();this.renderer=null;return null;}if(this.renderer?.owner!==owner){this.renderer?.dispose();this.renderer=new ExecutionPreviews(owner);}return this.renderer;}
 decorate(button,descriptor){
  if(!button.querySelector(':scope > .execution-visual')){
   for(const child of [...button.childNodes]){if(child.nodeType===3){const wrap=el('span','execution-original');wrap.textContent=child.textContent;child.replaceWith(wrap);}else child.classList.add('execution-original');}
   button.classList.add('execution-choice');const visual=el('span','execution-visual');visual.setAttribute('aria-hidden','true');visual.append(el('canvas','execution-canvas'));button.append(visual,el('strong','execution-title'),el('small','execution-hint'),el('small','execution-reason'));
  }
  const visual=button.querySelector(':scope > .execution-visual');button.querySelector('.execution-title').textContent=descriptor.title;button.querySelector('.execution-hint').textContent=descriptor.hint;
  button.setAttribute('aria-label',descriptor.title+' · '+descriptor.hint);
  visual.classList.toggle('execution-tall',Boolean(descriptor.tall&&!descriptor.focus));
  if(!descriptor.swing&&visual.dataset.swing){visual.querySelector('.door-opening-picture')?.remove();delete visual.dataset.swing;}
  if(descriptor.swing){
   visual.querySelector('img')?.remove();
   if(visual.dataset.swing!==descriptor.swing){visual.querySelector('.door-opening-picture')?.remove();visual.insertAdjacentHTML('beforeend',doorOptionDrawing(descriptor.swing));visual.dataset.swing=descriptor.swing;}
   visual.querySelector('canvas').hidden=true;
  }else if(descriptor.art||descriptor.photo){let img=visual.querySelector('img');if(!img){img=el('img','execution-photo');img.alt='';img.loading='lazy';img.decoding='async';visual.append(img);}const src=descriptor.art||globalThis.MF_CHOICE_CARDS.image(descriptor.photo);if(img.getAttribute('src')!==src)img.src=src;img.classList.toggle('execution-tripo-photo',Boolean(descriptor.art&&!descriptor.hardware));img.classList.toggle('execution-hardware-photo',Boolean(descriptor.hardware));visual.querySelector('canvas').hidden=true;}
  else{visual.querySelector('img')?.remove();visual.querySelector('canvas').hidden=false;}
  button.classList.toggle('execution-hardware-choice',Boolean(descriptor.hardware));
  let action=visual.querySelector('.execution-action');if(descriptor.action){if(!action){action=el('span','execution-action');visual.append(action);}action.textContent=descriptor.action;}else action?.remove();
  button.parentElement.classList.add('execution-grid');return visual;
 }
 update(button,it,family,key,value,sourceDisabled=false){
  const descriptor=optionDescriptor(family,key,value);if(PRODUCTION_MODELS[it.bazis_id]?.open_tall?.wall)descriptor.tall=false;let target,error='';
  try{target=previewVariant(it,family,key,value,this.app.bridge.catalogue.bazisModules);}catch(e){error=e.message;}
  if(target&&!descriptor.swing){const hardware=hardwareArtwork(target,family,key,value);if(hardware){descriptor.art=hardware.src;descriptor.hardware=hardware;descriptor.hint=hardware.hint;}else{const art=executionArtwork(it,family,key,value,target);if(art&&!this.failedArtwork.has(art))descriptor.art=art;}}
  const visual=this.decorate(button,descriptor);
  if(target&&family==='cargo'&&key==='brand'&&!descriptor.hardware){const kit=globalThis.MF_CARGO.kit(target);descriptor.hint=(value==='norwing'?'Хром':'Графит')+' · '+(kit?.mounting==='side_left'?'крепление слева':'крепление снизу')+(kit?.article?' · '+kit.article:'');button.querySelector('.execution-hint').textContent=descriptor.hint;button.setAttribute('aria-label',descriptor.title+' · '+descriptor.hint);}
  if(sourceDisabled&&!error)error=button.title||'Недоступно для выбранного исполнения';
  button.disabled=Boolean(error);button.title=error;button.querySelector('.execution-reason').textContent=error;button.querySelector('.execution-reason').hidden=!error;
  const canvas=visual.querySelector('canvas');visual.classList.toggle('execution-unavailable',Boolean(error));
  if(target&&!descriptor.swing&&!descriptor.photo&&!descriptor.art){const renderer=this.ensureRenderer();if(renderer)renderer.request(canvas,target,descriptor);else visual.classList.add('execution-failed');}
  else{this.renderer?.cancel(canvas);if(error){canvas.width=1;canvas.height=1;delete canvas.dataset.previewReady;}}
  if(descriptor.art){visual.classList.remove('execution-failed');const img=visual.querySelector('img');img.alt=descriptor.hardware?descriptor.title+' · '+descriptor.hardware.article:'';
   img.onerror=()=>{if(descriptor.hardware){img.alt='Фото недоступно · '+descriptor.hardware.article;return;}this.failedArtwork.add(descriptor.art);img.remove();canvas.hidden=false;delete descriptor.art;this.ensureRenderer()?.request(canvas,target,descriptor);};}
 }
 syncProxies(it){
  for(const row of this.proxies){
   const {select,family,key,group,buttons}=row;if(family==='generic'&&this.generic.hidden)continue;
   if(family!=='generic'&&get(families[family]).hidden)continue;
   const values=new Set([...select.options].map(o=>o.value));for(const [value,b]of buttons)if(!values.has(value)){b.remove();buttons.delete(value);}
   for(const option of select.options){
    let b=buttons.get(option.value);if(!b){b=makeButton('');b.dataset.executionProxy=family+':'+key+':'+option.value;group.append(b);buttons.set(option.value,b);this.app.listen(b,'click',()=>{if(b.disabled||select.value===option.value)return;select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));});}
    b.setAttribute('aria-pressed',String(select.value===option.value));
    if(key==='width'){b.classList.add('execution-chip');b.textContent=option.value+' мм';b.disabled=option.disabled;b.title=option.disabled?'Недоступно для выбранной фурнитуры':'';}
    else this.update(b,it,family,key,option.value,option.disabled);
   }
  }
 }
 sync(){
  if(this.closed)return;const it=this.app.adapter.selected,p=PRODUCTION_MODELS[it?.bazis_id];this.root.hidden=!it||!p;
  const handles=get('handles');handles.classList.toggle('execution-source-select',Boolean(p));handles.closest('label').classList.toggle('execution-proxied-label',Boolean(p));if(p){handles.tabIndex=-1;handles.setAttribute('aria-hidden','true');}else{handles.removeAttribute('tabindex');handles.removeAttribute('aria-hidden');}
  this.configuration.hidden=!it;this.kitchenExecution.sync(it);
  if(!it||!p){this.generic.hidden=true;this.hinges.hidden=true;return;}
  const installed=installedFillingArtwork(it);
  this.installed.hidden=!installed;
  if(installed&&this.installedPhoto.getAttribute('src')!==installed)this.installedPhoto.src=installed;
  const hingeArticles=productionHingeArticles(productionHardware(it,p)),hingeKey=hingeArticles.join('|');
  if(this.hinges.dataset.articles!==hingeKey){
    this.hinges.dataset.articles=hingeKey;this.hinges.replaceChildren(...hingeArticles.map(hingePhotoCard));
  }
  this.hinges.hidden=!hingeArticles.length;
  const state=moduleView(it,this.app.scene?.displayMode);
  this.viewButtons.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.executionView===state.view));b.disabled=Boolean(this.app.scene?.isFallback||b.dataset.executionView==='open'&&!state.canOpen);b.title=b.dataset.executionView==='open'&&!state.canOpen?'У этого модуля нет распашных дверей':'';});
  this.caption.textContent=`${it.width} × ${it.height} × ${it.depth} мм · ${state.view==='inside'?'внутри':state.view==='open'?'открытые двери':'снаружи'}`;
  this.canvas.setAttribute('aria-label',it.name+' · '+this.caption.textContent);
  const options={...state.preview,tall:p.tier==='tall'},renderer=this.ensureRenderer();this.visual.hidden=!renderer;this.note.textContent=renderer?'Выбранные материалы показаны на сцене и в предпросмотре. В режиме «Внутри» стенки и фасады полупрозрачны.':'3D-предпросмотр недоступен. Выбор параметров работает ниже.';renderer?.request(this.canvas,it,options);
  this.generic.hidden=get('handles').disabled||get('handles').parentElement.hidden||Boolean(p.modern||p.wall_special||p.tall?.execution==='gola'||globalThis.MF_GOLA.baseInfo(it)||globalThis.MF_UPPERS.info(it)||globalThis.MF_DRAWERS.familyInfo(it)||globalThis.MF_CARGO.info(it)||globalThis.MF_PULLOUT_DRYERS.info(it)||p.dishwasher);
  this.syncProxies(it);
  for(const family of buttonFamilies){
   const root=get(families[family]);if(!root||root.hidden)continue;
   for(const b of root.querySelectorAll('[data-'+family+'-option]')){
    if(b.hidden)continue;const key=b.getAttribute('data-'+family+'-option'),value=b.getAttribute('data-'+family+'-value');
    if(key==='row_height'||key==='return_depth'){b.classList.add('execution-number-choice');continue;}
    this.update(b,it,family,key,value);
   }
  }
  const doors=get('door-opening-controls');if(!doors.hidden)for(const b of doors.querySelectorAll('[data-door-side]'))this.update(b,it,'door','opening',b.dataset.doorSide);
  const dish=get('dishwasher-options');if(dish&&!dish.hidden)for(const b of dish.querySelectorAll('[data-variant]'))this.update(b,it,'dishwasher','execution',b.dataset.variant);
  document.body.classList.add('execution-cards-ready');
 }
 dispose(){this.closed=true;this.renderer?.dispose();this.root.remove();this.hinges.remove();this.generic.remove();for(const p of this.proxies){p.group.remove();p.select.classList.remove('execution-source-select');p.select.removeAttribute('aria-hidden');p.select.removeAttribute('tabindex');}document.body.classList.remove('execution-cards-ready','module-view-unified');}
}
