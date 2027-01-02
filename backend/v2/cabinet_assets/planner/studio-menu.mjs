import {liftFamilies} from './aventos-module.mjs';
// The same scene, project history and production actions serve both workspaces.
import {kitchenFields,visibleKitchenModels} from './ai-kitchen.mjs';
import {saveKitchen,kitchenMaterials} from './ai-kitchen-project.mjs';
import {selectedCarcass} from './assistant-model.mjs';
import {cabinetPlacementItems} from './wardrobe-surround.mjs';
import {selectedBasket} from './kitchen-baskets.mjs';
import {icons} from './studio-icons.mjs';

export function installStudioMenu(a){
const lifetime=new AbortController(),{signal}=lifetime,observers=[];
const observe=(el,fn,opts)=>{if(el){const ob=new MutationObserver(fn);ob.observe(el,opts);observers.push(ob)}};
const on=(el,event,fn,capture=false)=>el?.addEventListener(event,fn,{capture,signal});
const preference='mf-studio-all-tools';
let classic=false;
try{classic=sessionStorage.getItem(preference)==='yes'}catch{}
let palette=[],loading=false,off,restoreStart;
const by=id=>document.getElementById(id),one=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[c]),ic=k=>icons[k]||'',txt=m=>String(Math.round(m*10)/10).replace('.',','),act=(k,label,cls='',tip='')=>'<button type="button" class="lb-btn '+cls+'" data-lab="'+esc(k)+'" '+(tip?'title="'+esc(tip)+'" aria-label="'+esc(tip)+'"':'')+'>'+label+'</button>',btn=(k,g,t,c='',tip='')=>act(k,ic(g)+'<span>'+t+'</span>',c,tip),mini=(k,g,t,c='')=>act(k,ic(g),'lb-mini '+c,t),gap='<i class="lb-gap"></i>',arrow='<i class="lb-chevron">›</i>';
const phaseMenu=[['Комната','box'],['Расстановка','layout-grid'],['Наполнение','panels-top-left'],['Фасады','door-open'],['Материалы','swatch-book'],['Проверка','list-checks']];
const settings=[['size','Размеры','ruler'],['body','Корпус','box'],['inside','Наполнение','layers-3'],['handles','Ручки и Gola','move'],['hardware','Фурнитура','settings-2'],['light','Подсветка','sparkles'],['materials','Материалы','swatch-book']];
let lib,props,stage,nav,tools,modes,dialog,wait,step=1,prior='',priorRight='',warm=false,shown='all',mobilePanel='',search='';
let drawerData=[],quickMode='normal',lastGroup;
function notice(message){
 const box=by('lb-note');if(!box)return;box.textContent=message;box.hidden=false;clearTimeout(wait);wait=setTimeout(()=>box.hidden=true,4500)
}
const nativeButton=id=>{const b=id==='kitchen-opening-alert'?one('.kitchen-opening-alert'):by(id);if(b&&!b.hidden&&!b.disabled)return b.click();notice(b?.title||'Выберите подходящий модуль на сцене.')};
const model=m=>m?.assistant_carcass?.spec?.kitchenHood?'wall-hood':m?.assistant_carcass?.spec?.kitchenModel;
const groupId=m=>m?.assistant_carcass?.group_id||m?.item_id;
const dims=m=>[m.width,m.height,m.depth].map(txt).join(' × ');
const tier=m=>model(m)?.split('-')[0]||'other';
const names={'wall-corner':'Верхний угловой','wall-swing':'Верхний распашной','base-corner':'Нижний угловой','base-swing':'Нижний распашной'};
function cover(id){
 const lift=liftFamilies.find(m=>m.id===id);
 if(lift)return '<img alt="'+esc(lift.name)+'" src="'+esc(lift.photo)+'">';
 if(!id||!visibleKitchenModels().some(m=>m.id===id))return '<span class="lb-fallback">'+ic('box')+'</span>';
 let src;
 if(['base-cargo','base-geo','base-basket'].includes(id))src=selectedBasket(kitchenFields(id))?.photo;
 return '<img alt="" src="/account/planner/'+esc(src||('module-card-images/studio-'+id+'.webp'))+'">';
}
function pane(which){window.MF3D_STUDIO.showPane(which);a.workspace.panel('left',true,{focus:true})}
const cabinet=()=>{try{return selectedCarcass(a.adapter,{reviewUpper:true})}catch{return null}};
function select(id){
 const part=a.adapter.items.find(i=>groupId(i)===id);if(!part)return;
 a.interaction.cancel();a.scene.selectionScope='module';a.scene.cabinetSelection=part.assistant_carcass?.group_id||null;a.adapter.select(part.item_id);a.sync();
 if(quickMode!=='normal')a.scene.setDisplayMode?.(quickMode);
 if(innerWidth<990)side('right');refresh(true);
}
function getFields(current){
 const s=current.metadata.spec,f=kitchenFields(s.kitchenModel,s,a.adapter.state.kitchenShelfFixing,current.items.find(i=>i.countertopDepthMm!=null)?.countertopDepthMm);
 f.materials=kitchenMaterials(current);return f
}
function edit(tab='size',all=false){
 const r=a.adapter.selected;if(!r)return gallery();
 if(model(r)||r.kitchenFilling)return a.aiKitchen.edit(tab,all);
 if(r.assistant_carcass||r.draft_execution)return nativeButton('cabinet-edit');
 a.workspace.panel('right',true,{manual:true,focus:true});
}
function quick(k,value){
 const c=cabinet();if(!c?.metadata.spec.kitchenModel)return;
 const f=getFields(c),label={shelves:'Количество полок',width:'Ширина шкафа',height:'Высота корпуса',depth:'Глубина корпуса',elevation:'Высота установки',swing:'Открывание',gap:'Зазоры фасадов',paint:'Цвет фасадов',copy:'Копия шкафа'}[k];
 if(k==='gap'){
  const n=Number(value);f.facadeGaps=n===1.5?undefined:{side:n,top:n,bottom:n,between:n*2};f.kitchenOverrides=[...new Set([...(f.kitchenOverrides||[]),'gaps'])];
 }else if(k==='paint'){
  const card=palette[+value];if(!card||Number(card.thickness)!==18)return;
  a.bridge.cacheMaterial(card);f.materials.front=card.variant_id;
  for(const key in f.materials.parts)if(/^door-|^drawer-.*-face$/.test(key))delete f.materials.parts[key];
  f.kitchenOverrides=[...new Set([...(f.kitchenOverrides||[]),'front'])];
 }else if(k==='swing'){f.swing=value;f.hingeSettings=null;f.frontWidths=null}
 else if(k!=='copy'){
  if(value===''||!Number.isFinite(+value)){refresh(true);return}
  f[k]=+value;
  if(k==='shelves'){f.autoShelves=false;delete f.shelfLayout}
  else if(['width','depth','height'].includes(k))f.kitchenOverrides=[...new Set([...(f.kitchenOverrides||[]),k])];
 }
 let id;
 const success=a.interaction.change(label,()=>{id=saveKitchen(a.adapter,{fields:f,current:k==='copy'?null:c})});
 if(success){a.scene.cabinetSelection=id||c.metadata.group_id;a.sync();if(k==='copy')a.scene.fit('kitchen')}
 else notice(by('status')?.textContent||'Проверьте параметры шкафа');
 refresh(true)
}
function side(which){mobilePanel=which;document.body.dataset.lbPanel=which}
function phase(p){
 step=p;side('');refresh(true);
 if(p===0)return a.roomSetup.open();
 if(p===1){a.scene.setDisplayMode?.('normal');quickMode='normal';if(!a.adapter.items.length)return gallery();if(innerWidth<990)side('left');refresh(true);return}
 if(p===5)return nativeButton('project-checks');
 if(!a.adapter.selected)return gallery();
 if(p===2){quickMode='inspection';a.scene.setDisplayMode?.(quickMode);a.sync()}
 else if(quickMode!=='normal'){quickMode='normal';a.scene.setDisplayMode?.('normal');a.sync()}
 if(p===3){if(!model(a.adapter.selected))return edit('size');loadPalette();props.scrollTop=0;if(innerWidth<990)side('right');return refresh(true)}
 return edit(p===2?'inside':'materials');
}
async function loadPalette(){
 if(loading||palette.length)return;
 loading=true;
 try{
  const {items}=await a.bridge.request('/catalogue/materials?thickness=18&family=sheet&limit=100&personal=1&q=');
  if(signal.aborted)return;
  palette=items.filter(m=>m.variant_id&&Number(m.thickness)===18&&(!m.family||m.family==='ldsp')&&(m.color_hex||m.visual?.texture_url)).slice(0,12);
  if(step===3)refresh(true);
 }catch{notice('Для поиска отделки откройте «Выбрать материал».')}finally{loading=false}
}
function paintSwatches(){
 for(const swatch of props.querySelectorAll('[data-paint-index]')){
  const m=palette[Number(swatch.dataset.paintIndex)];
  if(/^#[a-f0-9]{6}$/i.test(m.color_hex))swatch.style.backgroundColor=m.color_hex;
  const url=m.visual?.texture_url;
  if(url&&/^\/(?!\/)/.test(url))swatch.style.backgroundImage='url("'+encodeURI(url).replaceAll('"','%22')+'")';
 }
}
const body=document.body,workspace=by('planner-workspace'),head=one('.mf3d-top'),actions=one('.mf3d-top-actions');
const brand=one('.mf3d-brand'),logo=brand.innerHTML;
const orderButton=by('presentation-open'),orderText=orderButton.textContent;
const exportButton=one('#planner-exports>summary'),exportText=exportButton.textContent;
const oldIcon=(el,label)=>{el.textContent=label;el.removeAttribute('aria-label');el.removeAttribute('title')};
function labelIcon(el,icon,label,tip){
 el.innerHTML=ic(icon)+'<span>'+esc(label)+'</span>';
 el.setAttribute('aria-label',label);el.title=tip||label;
}
function decorate(){
 const bazis=by('b3d-download');
 if(bazis&&!bazis.querySelector('svg'))labelIcon(bazis,'box','БАЗИС .b3d');
 const estimate=by('estimate-open');
 if(estimate&&estimate.title!==estimate.textContent)estimate.title=estimate.textContent;
}
function workspaceMode(full,remember=true){
 classic=full;
 if(remember){try{sessionStorage.setItem(preference,full?'yes':'no')}catch{}}
 body.classList.toggle('lb-classic-on',full);
 body.classList.toggle('lb-active',!full);
 if(full){
  brand.innerHTML=logo;
  oldIcon(orderButton,orderText);oldIcon(exportButton,exportText);
  const bazis=by('b3d-download');if(bazis?.querySelector('svg'))oldIcon(bazis,'БАЗИС .b3d');
 }else{
  brand.innerHTML='<b>MF</b><em>Martin Forest</em>';
  labelIcon(orderButton,'files','Заказ','Сборочные чертежи, альбомы и фоторендер');
  labelIcon(exportButton,'download',exportText);
  decorate();
 }
 side('');body.classList.remove('lb-clean');
 a.workspace.manualInspectorClosed=!full;
 if(remember||!full)a.workspace.closePanels();
 a.workspace.resize();if(!full)refresh(true);
}
function init(){
 const shell=one('.mf3d-shell');
 const starter=by('studio-first-module'),oldStart=starter.onclick;
 restoreStart=()=>{starter.onclick=oldStart};
 starter.onclick=e=>{if(classic||!a.adapter.room.setup_complete)return oldStart?.(e);gallery().catch(err=>notice(err.message))};
 on(by('room-setup'),'close',()=>{if(!classic&&a.adapter.room.setup_complete&&a.workspace.left&&by('tab-catalog').getAttribute('aria-selected')==='true')a.workspace.closePanels()});
 one('.studio-project-title').insertAdjacentHTML('afterend','<div class="lb-head lb-ui">'+mini('do:new-project','plus','Создать проект')+mini('do:planner-undo','undo-2','Отменить действие')+mini('do:planner-redo','redo-2','Повторить действие')+'</div>');
 actions.insertAdjacentHTML('beforeend','<div class="lb-head lb-ui lb-more">'+mini('options','menu','Проект и инструменты')+'</div>');
 actions.insertAdjacentHTML('afterbegin','<div class="lb-ui lb-back">'+btn('classic','corner-up-left','Новое меню','lb-paper','Новое меню')+'</div>');
 one('#planner-exports>.studio-menu-panel').insertAdjacentHTML('beforeend','<button type="button" class="secondary lb-new" data-lab="render">Сохранить ракурс · PNG</button><button type="button" class="secondary lb-new" data-lab="download">Проект · JSON</button><button type="button" class="secondary lb-new" data-lab="import">Открыть копию из JSON</button><button type="button" class="secondary lb-new" data-lab="csv">Состав проекта · CSV</button>');
 head.insertAdjacentHTML('afterend','<nav id="lb-phases" class="lb-ui lb-new" aria-label="Этапы проектирования"></nav>');nav=by('lb-phases');
 nav.innerHTML=phaseMenu.map(([t,g],i)=>btn('phase:'+i,g,t)).join('')+gap+btn('decor','sparkles','Оживить интерьер','lb-outline')+btn('classic','layout-grid','Все инструменты','lb-classic');
 shell.insertAdjacentHTML('beforeend','<aside id="lb-lib" class="lb-ui lb-panel lb-new" aria-label="Библиотека и модули"></aside><aside id="lb-props" class="lb-ui lb-panel lb-new" aria-label="Карточка шкафа"></aside>');
 lib=by('lb-lib');props=by('lb-props');stage=one('.mf3d-stage');
 stage.insertAdjacentHTML('beforeend','<div class="lb-ui lb-new" id="lb-tools"></div><div class="lb-ui lb-new" id="lb-modes"></div>');
 tools=by('lb-tools');modes=by('lb-modes');
 tools.innerHTML=mini('side:left','menu','Библиотека и модули','lb-mobile')+'<div class="lb-seg">'+['3D','Спереди','Сверху'].map((l,i)=>act('view:'+['3d','front','top'][i],l)).join('')+'</div>'+gap+btn('dims','ruler','Размеры','lb-compact')+mini('overview','scan','Вся кухня')+mini('panels','panel-left-close','Скрыть или вернуть панели','lb-desktop')+btn('full','maximize','На весь экран','lb-compact')+mini('side:right','settings-2','Свойства модуля','lb-mobile');
 modes.innerHTML='<div class="lb-seg">'+['Обычный','Наполнение','Без фасадов'].map((x,i)=>act('mode:'+['normal','inspection','facadesHidden'][i],x)).join('')+'</div>'+mini('xray','layers','Рентген всей кухни')+btn('doors','door-open','Открывание','lb-compact');
 body.insertAdjacentHTML('beforeend','<dialog class="lb-ui" id="lb-dialog" aria-labelledby="lb-title"></dialog><div class="lb-ui" hidden id="lb-note" role="status"></div><input hidden type="file" id="lb-import" accept="application/json,.json,.mfstudio">');
 dialog=by('lb-dialog');dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}});
 by('lb-import').onchange=importLocal;
 on(document,'click',e=>{
  const b=e.target.closest?.('[data-lab]');if(!b||a.workspace.isReadOnlyClient())return;
  if(b.closest('#planner-exports'))by('planner-exports').open=false;
  e.preventDefault();e.stopPropagation();run(b.dataset.lab,e).catch(err=>{console.warn('Studio menu',err);notice(err.message||'Проверьте настройки проекта')});
 },true);
 on(document,'pointerdown',e=>{if(innerWidth<990&&!e.target.closest?.('.lb-ui,dialog'))side('')},true);
 on(document,'keydown',e=>{if(e.key==='Escape'&&!one('dialog[open]'))side('');if(e.key==='Enter'&&e.target.matches('[data-lb-field]'))e.target.blur()},true);
 on(props,'change',e=>{const k=e.target.dataset.lbField;if(k)quick(k,e.target.value)});
 on(props,'focusin',e=>{if(e.target.matches('input'))e.target.select()});
 const tick=()=>{if(!warm&&!classic){warm=true;requestAnimationFrame(()=>{warm=false;refresh()})}};
 off=a.bridge.subscribe(reason=>{
  if(reason==='project'){step=1;quickMode='normal';side('');requestAnimationFrame(()=>{if(!classic&&!signal.aborted)a.scene.fit(a.adapter.items.length?'kitchen':'room')})}
  tick()
 });
 observe(by('scene-dimensions'),tick,{childList:true});
 observe(one('.mf3d-stagebar'),tick,{attributes:true,childList:true,subtree:true,attributeFilter:['hidden','disabled','aria-pressed']});
 observe(actions,()=>{if(!classic)decorate()},{childList:true,subtree:true});
 on(document,'close',()=>requestAnimationFrame(()=>refresh(true)),true);
 on(document,'fullscreenchange',()=>refresh(true));on(window,'resize',tick);
 workspaceMode(classic,false);
 requestAnimationFrame(()=>{if(!classic&&!signal.aborted){a.workspace.resize();a.scene.fit(a.adapter.items.length?'kitchen':'room')}});
}
function refresh(force=false){
 if(classic||signal.aborted||a.workspace.isClient())return;
 const sel=a.adapter.selected,gid=groupId(sel),rows=cabinetPlacementItems(a.adapter.items),m=rows.find(x=>x.item_id===gid);
 if(lastGroup!==gid){lastGroup=gid;if(!sel||a.scene.displayItemId!==sel?.item_id)quickMode='normal'}
 const hit=one('.kitchen-opening-alert'),status=hit&&!hit.hidden?hit.textContent:'';
 const key=JSON.stringify([gid,step,status,rows.map(r=>[r.item_id,r.name,r.width,r.height,r.depth,model(r)]),a.adapter.room.width,a.adapter.room.depth]);
 if(prior!==key||force){
  prior=key;
  const rowsHtml=[['wall','Верхние'],['base','Нижние'],['tall','Пеналы'],['other','Остальные']].map(([t,label])=>{
   const items=rows.filter(q=>tier(q)===t).sort((a,b)=>a.rotation-b.rotation||a.x-b.x||a.z-b.z);if(!items.length)return '';
   return '<div class="lb-tier">'+label+' <span>'+items.length+'</span></div>'+items.map(x=>act('select:'+x.item_id,cover(model(x))+'<span>'+esc(names[model(x)]||x.name)+'<small>'+dims(x)+' мм</small></span>','lb-mod'+(x.item_id===gid?' lb-sel':''))).join('')
  }).join('');
  const top=lib.scrollTop;
  lib.innerHTML='<div class="lb-kicker">Библиотека'+gap+mini('side:','x','Закрыть библиотеку','lb-mobile')+'</div>'+
  btn('gallery','panels-top-left','Кухня'+gap+ic('plus'),'lb-link lb-main')+btn('do:planner-assistant','armchair','Собрать мебель','lb-link')+btn('catalog','book-open','Каталог','lb-link')+btn('do:planner-ready-solutions','layout-template','Готовые решения','lb-link')+
  '<div class="lb-line"></div><div class="lb-kicker">В проекте <em>'+rows.length+'</em>'+gap+mini('projects','folder-open','Сохранённые проекты')+'</div>'+(rowsHtml||'<p class="lb-soft">Подберите шкафы в разделе «Кухня» или соберите ряд целиком.</p>')+
  '<div class="lb-tail">'+btn('row','layout-grid','Собрать кухню','lb-outline lb-link')+btn('parameters','settings-2','Параметры кухни','lb-link')+'</div>';
  lib.scrollTop=top;
 }
 const space=one('.dimension-summary')?.innerText?.split('\n')?.find(t=>t.includes('Свободно'))||(by('cabinet-free-space')?.textContent?.includes('Свободно')?by('cabinet-free-space').textContent:'');
 const s=m?.assistant_carcass?.spec,rkey=JSON.stringify([key,space,s?.shelves,s?.front?.swing,s?.elevation,s?.kitchenMaterials,a.scene.wardrobeMotion?.open,by('cabinet-drawers')?.textContent]);
 if(force||priorRight!==rkey&&!props.contains(document.activeElement)){priorRight=rkey;const pos=props.scrollTop;props.innerHTML=inspector(m,status,rows,space);paintSwatches();props.scrollTop=pos}
 for(const b of nav.querySelectorAll('[data-lab^="phase:"]'))b.setAttribute('aria-pressed',String(b.dataset.lab==='phase:'+step));
 for(const b of tools.querySelectorAll('[data-lab^="view:"]'))b.setAttribute('aria-pressed',String(b.dataset.lab==='view:'+a.scene.mode));
 for(const b of modes.querySelectorAll('[data-lab^="mode:"]'))b.setAttribute('aria-pressed',String(b.dataset.lab==='mode:'+(a.scene.displayMode||'normal')&&!a.scene.xrayEnabled));
 one('[data-lab="dims"]').setAttribute('aria-pressed',String(a.dimensions.enabled&&!a.scene.xrayEnabled));one('[data-lab="xray"]').setAttribute('aria-pressed',String(!!a.scene.xrayEnabled));
 one('[data-lab="full"] span').textContent=document.fullscreenElement?'Выйти из полного экрана':'На весь экран';
 one('[data-lab="decor"]').setAttribute('aria-pressed',by('planner-interior')?.getAttribute('aria-pressed')||'false');
 const open=by('cabinet-drawers');
 one('#lb-modes [data-lab="doors"] span').textContent=open&&!open.hidden?open.textContent:'Открывание';
 for(const id of ['planner-undo','planner-redo'])one('[data-lab="do:'+id+'"]').disabled=!!by(id)?.disabled;
 const free=by('cabinet-free-space')?.textContent;if(free?.includes('Свободно')&&one('.lb-free')&&one('.lb-free').textContent!==free)one('.lb-free').textContent=free;
}
function inspector(m,status,rows,space){
 const title='<div class="lb-kicker">'+(m?'Выбранный модуль':'Свойства проекта')+gap+mini('side:','x','Закрыть свойства','lb-mobile')+'</div>';
 if(!m){const r=a.adapter.room;return title+'<h2>Комната</h2><p class="lb-soft">'+[r.width,r.depth,r.height].map(txt).join(' × ')+' мм</p>'+btn('phase:0','box','Изменить комнату','lb-link lb-outline')+btn('gallery','plus','Добавить модуль','lb-main lb-link')+btn('do:planner-ready-solutions','layout-template','Готовые решения','lb-link')+btn('projects','folder-open','Мои проекты','lb-link')+btn('do:planner-project-hardware','layers','Фурнитура проекта','lb-link')}
 const s=m.assistant_carcass?.spec,k=s?.kitchenModel,ordinary=['wall-swing','base-swing'].includes(k)&&!s.kitchenHood&&!s.kitchenSample&&!s.kitchenBasket;
 const heading=title+'<h2>'+esc(m.name)+'</h2><div class="lb-modsize">'+dims(m)+' мм</div>';
 const field=(k,l,v,min=0)=>'<label>'+l+'<input data-lb-field="'+k+'" type="number" step="0.5" min="'+min+'" value="'+esc(v)+'"></label>';
 const basic=k&&!s.kitchenSample?'<div class="lb-kicker">Корпус, мм</div><div class="lb-fields">'+field('width','Ширина',s.width,1)+field('height','Высота',s.height,1)+field('depth','Глубина',s.depth,1)+'</div>':'';
 let fine='';
 if(ordinary){
  const swing=s.front?.swing;
  if(step===3)fine+='<div class="lb-label">Фасады</div><div class="lb-seg lb-swings">'+(s.width>600?[['pair','Две двери']]:[['left','Левая'],['right','Правая'],['pair','Две']]).map(([v,t])=>act('swing:'+v,t,v===swing?'lb-sel':'')).join('')+'</div><p class="lb-soft">'+(s.width>600?'При ширине больше 600 мм конструктор ставит две двери.':'Выберите сторону открывания.')+'</p>'+btn('edit:handles','move','Ручки и профиль Gola','lb-link lb-outline');
  else fine+='<div class="lb-shelves"><b>Полки</b>'+gap+mini('shelves:-1','minus','Убрать полку')+'<strong>'+esc(s.shelves||0)+'</strong>'+mini('shelves:1','plus','Добавить полку')+'</div>';
 }
 if(step===3&&k&&!s.kitchenSample){
  const sg=s.facadeGaps?.side??1.5;
  fine+='<div class="lb-label">Зазоры фасадов, мм</div><div class="lb-seg lb-swings">'+[1,1.5,2,3].map(v=>act('gap:'+v,txt(v),sg===v?'lb-sel':'')).join('')+mini('gaps','settings-2','Настроить зазоры по сторонам')+'</div>';
  if(ordinary){
   if(palette.length)fine+='<div class="lb-label">Отделка фасадов</div><div class="lb-paints">'+palette.map((b,i)=>act('paint:'+i,'<i data-paint-index="'+i+'"></i>',s.kitchenMaterials?.front===b.variant_id?'lb-sel':'',[b.article,b.name].filter(Boolean).join(' · '))).join('')+'</div>';
  }
  fine+=btn('edit:materials','swatch-book','Выбрать материал','lb-link lb-outline')
 }
 const conflict=status?btn('do:kitchen-opening-alert','list-checks',esc(status)+arrow,'lb-link lb-warn'):'';
 const open=k?settings.filter(([key])=>!(key==='light'&&['base-oven','base-dishwasher','tall-fridge'].includes(k))&&(!s.kitchenSample||['size','materials'].includes(key))).map(([key,l,g])=>btn('edit:'+key,g,l+arrow,'lb-link lb-sub')).join(''):btn('edit:size','settings-2','Параметры модуля'+arrow,'lb-link lb-sub');
 return heading+(space&&k?'<div class="lb-free">'+esc(space)+'</div>':'')+'<div class="lb-inline">'+btn('copy','copy','Копия','lb-outline')+mini('fit','scan','Приблизить модуль','lb-outline')+mini('remove','trash-2','Удалить модуль','lb-outline lb-danger')+'</div>'+conflict+basic+fine+
 btn('edit:'+(step===2?'inside':step===4?'materials':'size'),'edit','Редактировать модуль','lb-main lb-link')+
 (k?btn('switch','split','Заменить тип модуля','lb-link'):'')+'<div class="lb-line"></div>'+open+'<div class="lb-line"></div>'+btn('do:planner-project-hardware','layers','Фурнитура проекта','lb-link')+(k?btn('all','swatch-book','Материалы всей кухни','lb-link'):'');
}

function modal(heading,html,wide=false){
 dialog.classList.toggle('lb-wide',wide);dialog.innerHTML='<header><h2 id="lb-title">'+esc(heading)+'</h2>'+gap+mini('close','x','Закрыть окно')+'</header><div class="lb-db">'+html+'</div>';
 if(!dialog.open)dialog.showModal();
}
const lh=(action,g,label,sub)=>btn(action,g,esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+arrow,'lb-link lb-sub');
async function kitchen(){return a.aiKitchen.load?await a.aiKitchen.load():a.aiKitchen}
async function gallery(){
 await kitchen();a.workspace.closePanels();
 const addon=[
  ...liftFamilies.map(m=>({...m,group:'lift'})),
  ...[['drawer-doors','Шуфляда над двумя дверями','base-swing','LEGRABOX M 450'],['microwave','Верхний шкаф под СВЧ','wall-swing','Ниша 564 × 364 мм'],['pantry','Пенал с внутренними шуфлядами','tall-storage','3 LEGRABOX M 450']].map(([id,name,cover,description])=>({id,name,cover,description,group:'samples'})),
  ...[['drawers-two','Две шуфляды','base-drawer-unit'],['drawers-three','Три шуфляды','base-drawer-unit'],['dryer','Выдвижная сушка','base-drawer-unit'],['cargo','Карго','base-cargo']].map(([id,name,cover])=>({id,name,description:'Нижний модуль',cover,group:'fill'}))
 ];
 drawerData=[...visibleKitchenModels().map(m=>({...m,group:m.id.split('-')[0]})),...addon];
 const tabs=[['all','Все'],['base','Нижние'],['wall','Верхние'],['tall','Пеналы'],['lift','Подъёмники'],['fill','Выдвижные'],['samples','Образцы']];
 modal('Кухонные модули','<div class="lb-catalog-top"><input type="search" aria-label="Поиск модулей" id="lb-find" placeholder="Например, карго или мойка">'+btn('row','layout-grid','Собрать кухню','lb-main')+btn('parameters','settings-2','Параметры кухни','lb-outline')+'</div><div id="lb-tabs">'+tabs.map(([k,t])=>act('tab:'+k,t)).join('')+'</div><div id="lb-grid"></div><footer>Выберите шкаф, чтобы добавить его в проект. Для углового шкафа укажите сторону примыкания.</footer>',true);
 by('lb-find').value=search;by('lb-find').oninput=e=>{search=e.target.value;filter()};filter();
}
function filter(){
 for(const b of by('lb-tabs').children)b.setAttribute('aria-pressed',String(b.dataset.lab==='tab:'+shown));
 const terms=search.toLowerCase().replace(/мойка/g,'мойк').replace(/вытяжка/g,'вытяжк').trim().split(/\s+/);
 const data=drawerData.filter(m=>(shown==='all'||m.group===shown)&&terms.every(t=>(m.name+' '+m.description+' '+m.id+' '+(m.defaultWidth||'')+' '+(m.codes?.join(' ')||'')+' '+(m.group==='lift'?'blum '+m.name.replaceAll('-',' '):'')).toLowerCase().includes(t)));
 by('lb-grid').innerHTML=data.map(m=>act('add:'+m.id,cover(m.cover||m.id)+'<b>'+esc(m.name)+'</b><small>'+esc(m.description)+(m.group==='lift'?'<br>Blum · фото серии · В '+m.height.join('–')+' мм':'')+'</small>','lb-card')).join('')||'<p class="lb-soft">По запросу ничего нет. '+act('reset-filter','Сбросить фильтр','lb-outline')+'</p>';
 by('lb-grid').scrollTop=0;
}
function options(){
 const rows=[
  ['do:new-project','plus','Новый проект'],['projects','folder-open','Мои проекты'],['do:production-brief-button','edit','Задание'],['do:to-order','files','Подготовить заказ'],
  ['do:planner-history','undo','История изменений'],['parameters','settings-2','Параметры кухни'],
  ['do:planner-project-hardware','layers','Фурнитура проекта'],['do:planner-snap','move',a.options.enabled?'Выключить привязку':'Включить привязку']
 ];
 const seen=new Set(rows.map(r=>r[0]));
 for(const el of document.querySelectorAll('.studio-menu>.studio-menu-panel button[id]')){
  if(!el.hidden&&!seen.has('do:'+el.id)&&el.textContent.trim())rows.push(['do:'+el.id,'chevron-right',el.textContent.trim()]);
 }
 modal('Проект и инструменты','<div class="lb-options">'+rows.filter(([k])=>!k.startsWith('do:')||by(k.slice(3))&&!by(k.slice(3)).hidden).map(x=>lh(...x)).join('')+
  '<a href="/account" class="lb-btn lb-link lb-sub">'+ic('folder-open')+'<span>Личный кабинет</span>'+arrow+'</a>'+lh('classic','layout-grid','Все инструменты')+'</div>',true)
}
function download(data,type,ext){
 const link=document.createElement('a');link.download=(by('project-name').value.trim().replace(/[\\/:?*"<>|]/g,'-')||'Кухня')+'.'+ext;link.href=URL.createObjectURL(new Blob([data],{type}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function csv(){
 const q=[['Модуль','Ширина, мм','Высота, мм','Глубина, мм','Модель','X','Z','Поворот, °'],...cabinetPlacementItems(a.adapter.items).map(m=>[m.name,m.width,m.height,m.depth,model(m)||m.bazis_id,m.x,m.z,m.rotation]),[],['Элемент сцены','Длина, мм','Ширина, мм','Толщина, мм','Материал','Кромка','Код модуля'],...a.adapter.items.map(i=>{let b=a.bridge.material(i.body_variant_id);return [i.name,i.blank_length_mm||i.height,i.blank_width_mm||i.width,i.blank_thickness_mm||i.depth,[b?.manufacturer,b?.article,b?.name].filter(Boolean).join(' '),i.blank_edge_code,i.assistant_carcass?.spec.kitchenModel||i.bazis_id]})];
 download('\uFEFF'+q.map(row=>row.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,c=>typeof v==='string'?"'"+c:c).replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8','csv')
}
async function loadCopy(snapshot){
 if(!snapshot?.scene?.room||!Array.isArray(snapshot.scene.items)||!snapshot.scene.items.every(i=>i&&typeof i.item_id==='string'&&[i.width,i.height,i.depth].every(n=>Number.isFinite(n)&&n>=0)))throw Error('Выберите JSON-проект этой версии Студии.');
 if(!window.confirm('Сохранить проект из файла отдельной копией в личном кабинете?'))return;
 await a.safety.flush();
 const row=await a.bridge.saveSnapshot({...snapshot,name:String(snapshot.name).slice(0,200)},null,crypto.randomUUID());
 await a.bridge.reloadProjects();
 await a.bridge.open(row.project_id);
}
async function importLocal(e){
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>35*1024*1024)throw Error('Файл больше 35 МБ');let data=JSON.parse(await file.text());await loadCopy({name:(data.name||file.name)+' · копия',scene:data.scene||data})}catch(err){notice(err.message)}
}
async function run(command,e){
 const [k,...rest]=command.split(':'),v=rest.join(':');
 if(!['tab','reset-filter'].includes(k)&&dialog?.open)dialog.close();
 if(!['side','select','shelves','swing','mode','view','dims','doors','xray','fit'].includes(k))side('');
 switch(k){
 case 'close':return;
 case 'phase':return phase(+v);
 case 'do':nativeButton(v);break;
 case 'side':side(mobilePanel===v?'':v);break;
 case 'gallery':return gallery();
 case 'tab':shown=v;filter();return;
 case 'reset-filter':shown='all';search='';by('lb-find').value='';filter();return;
 case 'add':{
  const c=await kitchen(),m=drawerData.find(x=>x.id===v);search='';step=1;
  if(m.group==='lift')c.open(null,'size',false,v);
  else if(m.group==='fill')await c.filling.add(v);
  else if(v.endsWith('-corner')&&!e.shiftKey)c.chooseTurn(v);
  else await c.add(v,{pair:!e.shiftKey});
  break
 }
 case 'parameters':(await kitchen()).row.openParameters();break;
 case 'row':(await kitchen()).row.open();break;
 case 'catalog':pane('catalog');return;
 case 'projects':pane('projects');return;
 case 'select':return select(v);
 case 'edit':edit(v);break;
 case 'switch':{const ui=await kitchen();ui.moduleSwitch.open(a.adapter.selected);break}
 case 'all':edit('materials',true);break;
 case 'shelves':{const s=cabinet()?.metadata.spec.shelves??0;quick('shelves',Math.max(0,s+(+v)));break}
 case 'swing':case 'paint':case 'gap':quick(k,v);break;
 case 'gaps':edit('body');requestAnimationFrame(()=>{const el=one('#ai-kitchen-dialog .production-gaps');if(el){el.open=true;el.scrollIntoView({block:'center'})}});break;
 case 'doors':if(a.scene.displayMode!=='normal'){quickMode='normal';a.scene.setDisplayMode?.('normal');a.sync()}if(!by('cabinet-drawers')?.hidden)nativeButton('cabinet-drawers');else if(!by('toggle-doors')?.disabled)nativeButton('toggle-doors');else notice('Для этого элемента открывание недоступно.');break;
 case 'remove':a.scene.cabinetSelection=a.adapter.selected?.assistant_carcass?.group_id||null;a.interaction.remove();break;
 case 'copy':if(model(a.adapter.selected))quick('copy');else if(a.adapter.selected?.assistant_carcass)edit();else a.interaction.duplicate();break;
 case 'mode':if(!a.adapter.selected)return notice('Сначала выберите шкаф.');if(a.scene.xrayEnabled)nativeButton('cabinet-xray');quickMode=v;a.scene.setDisplayMode?.(v);a.sync();if(v!=='normal'&&a.scene.cabinetSelection)a.scene.fit('selected');else if(v==='normal')a.scene.fit('kitchen');break;
 case 'xray':nativeButton('cabinet-xray');break;
 case 'dims':if(a.scene.xrayEnabled)nativeButton('cabinet-xray');else nativeButton('planner-dimensions');break;
 case 'view':a.setView(v);break;
 case 'overview':a.scene.fit(a.adapter.items.length?'kitchen':'room');break;
 case 'fit':a.scene.fit('selected');break;
 case 'panels':document.body.classList.toggle('lb-clean');a.workspace.resize();break;
 case 'decor':nativeButton('planner-interior');break;
 case 'classic':workspaceMode(!classic);return;
 case 'full':try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Для полного экрана нажмите F11.')}break;
 case 'options':options();return;
 case 'render':return a.presentation.open({clean:true});
 case 'csv':csv();return;
 case 'download':download(JSON.stringify({format:'Martin Forest Studio',...a.safety.snapshot()}),'application/json','json');return;
 case 'import':by('lb-import').click();return;
 }
 refresh(true)
}
function dispose(){
 signal.aborted||lifetime.abort();off?.();observers.forEach(o=>o.disconnect());clearTimeout(wait);restoreStart?.();
 if(!classic){brand.innerHTML=logo;oldIcon(orderButton,orderText);oldIcon(exportButton,exportText)}
 body.classList.remove('lb-active','lb-classic-on','lb-clean');
 document.querySelectorAll('.lb-head,.lb-new,.lb-back,#lb-dialog,#lb-import,#lb-note').forEach(el=>el.remove());
}
try{init()}catch(error){dispose();throw error}
return dispose;
}
