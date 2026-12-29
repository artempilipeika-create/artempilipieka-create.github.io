import {canLight} from './wardrobe-lighting.mjs';
import {equipmentKey} from './wardrobe-drawing-layers.mjs';
// Local preferences only. Do not copy display choices into cabinet specifications.
const key='mf.wardrobe.workspace.v1';
const oldStepsKey='mf.wardrobe.compactSteps';
function stepKey(account){
 return account?oldStepsKey+'.'+encodeURIComponent(String(account)):oldStepsKey;
}
let selectedSteps=new Map();
export function compactSteps(account){
 const own=stepKey(account);
 if(selectedSteps.has(own))return selectedSteps.get(own);
 try{return (localStorage.getItem(own)??localStorage.getItem(oldStepsKey))!=='0';}
 catch{return true;}
}
export function saveSteps(account,compact){
 const own=stepKey(account);
 selectedSteps.set(own,compact);
 try{localStorage.setItem(own,compact?'1':'0');return true;}catch{return false;}
}
const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(make('button',text),{type:'button',onclick});
let session;
export function workspaceOptions(value={}){
 return {
  orbit:['left','right','middle'].includes(value?.orbit)?value.orbit:'left',
  width:Number.isFinite(value?.width)?Math.max(300,Math.min(860,Math.round(value.width))):418,
  menus:value?.menus!==false,
  drawing:value?.drawing!==false
 };
}
export function localOptions(){
 if(session)return session;
 try{return workspaceOptions(JSON.parse(localStorage.getItem(key)));}catch{return workspaceOptions();}
}
function save(values){
 session=workspaceOptions({...localOptions(),...values});
 try{localStorage.setItem(key,JSON.stringify(session));return true;}catch{return false;}
}

// Preserve the primary button for selecting items. Only the background's
// OrbitControls action is reassigned in the main editor.
export function orbitBindings(orbit){
 if(orbit==='right')return ['PAN','DOLLY','ROTATE'];
 if(orbit==='middle')return ['PAN','ROTATE','PAN'];
 return ['ROTATE','DOLLY','PAN'];
}
export function bindOrbit(canvas,controls,MOUSE){
 const apply=()=>{
  const orbit=document.body.classList.contains('planner-client')?'left':localOptions().orbit;
  const [a,b,c]=orbitBindings(orbit);
  Object.assign(controls.mouseButtons,{LEFT:MOUSE[a],MIDDLE:MOUSE[b],RIGHT:MOUSE[c]});
 };
 canvas.addEventListener('pointerdown',apply,true);
 apply();
 return ()=>canvas.removeEventListener('pointerdown',apply,true);
}
export function previewAction(button,touch=false){
 if(touch)return 'ROTATE';
 const opt=localOptions();
 if(button===1&&opt.orbit!=='middle')return 'PAN';
 return orbitBindings(opt.orbit)[button];
}
export function cameraHint(){
 const opt=localOptions();
 const name={left:'левая кнопка',right:'правая кнопка',middle:'средняя кнопка'}[opt.orbit];
 return 'Вращение — '+name+'. Масштаб — колесо. Сдвиг — '+(opt.orbit==='right'?'левая':'правая')+' кнопка.';
}

export function mousePreferences(parent){
 const dialog=make('dialog');dialog.className='mf-controls-dialog';dialog.setAttribute('aria-label','Чертёж и мышь');
 const settings=localOptions(),orbit=make('select'),help=make('small'),status=make('small');
 for(const [name,value] of [['Левая кнопка','left'],['Правая кнопка','right'],['Нажатое колесо','middle']])
   orbit.add(new Option(name,value));
 orbit.value=settings.orbit;
 const label=make('label','Вращение 3D');label.append(orbit);
 const stages=make('select'),stepLabel=make('label','Анкета распашного шкафа');
 const planner=globalThis.MF_PLANNER,account=planner?.bridge?.userId?.();
 stages.add(new Option('5 шагов · Полки отдельно','5'));
 stages.add(new Option('4 шага · Полки в наполнении','4'));
 stages.value=compactSteps(account)?'4':'5';
 stages.onchange=()=>{
  const enabled=stages.value==='4',wizard=planner?.assistant;
  status.textContent=saveSteps(account,enabled)?'Сохранено в этом браузере для вашей учётной записи.':'Выбор действует до закрытия страницы.';
  if(wizard?.dialog?.open&&wizard.sheetActions){
   wizard.configureSteps();
   if(enabled&&wizard.step===1){wizard.step=2;wizard.interior='shelf';}
   wizard.render();
  }
 };
 stepLabel.append(stages,make('small','Корпус · Наполнение · Фасады · Материалы. В четырёх шагах управление полками находится в «Наполнении».'));
 const checkbox=(option,title)=>{
  const label=make('label'),input=make('input');input.type='checkbox';input.checked=settings[option];
  input.onchange=()=>update({[option]:input.checked});
  label.append(input,document.createTextNode(title));return label;
 };
 const describe=()=>{help.textContent=cameraHint()+' В общей сцене тяните за свободное место. На чертеже колесо всегда сдвигает вид при нажатии.';};
 function update(change){
  status.textContent=save(change)?'Сохранено в этом браузере.':'Настройка действует до закрытия страницы.';
  describe();
 }
 describe();orbit.onchange=()=>update({orbit:orbit.value});
 status.setAttribute('role','status');
 dialog.append(make('h2','Чертёж и мышь'),stepLabel,label,help,
   checkbox('menus','Быстрое меню при выборе на чертеже'),
   checkbox('drawing','Начинать новый распашной шкаф с пустого чертежа'),
   status,action('Готово',()=>dialog.close()));
 dialog.onclose=()=>dialog.remove();parent.append(dialog);dialog.showModal();
}

export function panelWidth(requested,available){
 return Math.max(300,Math.min(860,Math.floor(available*.55),Math.round(requested)));
}

export function expandedControls(stage){
 const {ui,bar}=stage,{dialog,form}=ui,grid=form.parentElement;
 if(!grid)return;
 const grip=make('div');grip.className='mf-form-resizer';grip.tabIndex=0;
 grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');
 grip.setAttribute('aria-label','Ширина панели настроек');
 grip.title='Изменить ширину настроек. Двойной щелчок возвращает обычную ширину.';
 const show=action('Свернуть настройки',()=>setCollapsed(!dialog.hasAttribute('data-fields-hidden')));
 show.className='mf-fields-toggle';bar.append(show);grid.append(grip);
 function setCollapsed(collapsed){
  dialog.toggleAttribute('data-fields-hidden',collapsed);
  show.textContent=collapsed?'Показать настройки':'Свернуть настройки';
  show.setAttribute('aria-expanded',String(!collapsed));
  stage.live.invalidate();
 }
 let width=localOptions().width;
 function resize(value,persist=false){
  const max=panelWidth(860,grid.clientWidth);
  width=panelWidth(value,grid.clientWidth);
  dialog.style.setProperty('--mf-fields-size',width+'px');
  for(const [key,n] of Object.entries({min:300,max,now:width}))grip.setAttribute('aria-value'+key,String(n));
  if(persist)save({width});
 }
 let drag;
 grip.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();grip.focus({preventScroll:true});
  drag={id:e.pointerId,x:e.clientX,width:form.getBoundingClientRect().width};
  grip.setPointerCapture(e.pointerId);
 };
 grip.onpointermove=e=>{if(drag?.id===e.pointerId)resize(drag.width+drag.x-e.clientX);};
 grip.onpointerup=e=>{if(drag?.id===e.pointerId){resize(drag.width+drag.x-e.clientX,true);drag=null;}};
 grip.onlostpointercapture=grip.onpointercancel=()=>{if(drag)resize(drag.width);drag=null;};
 grip.ondblclick=()=>resize(418,true);
 grip.onkeydown=e=>{
  const increment=e.shiftKey?50:10;
  const value={ArrowLeft:width+increment,ArrowRight:width-increment,Home:300,End:860}[e.key];
  if(value!=null){e.preventDefault();e.stopPropagation();resize(value,true);}
 };
 const widthChange=()=>{if(dialog.hasAttribute('data-edit-expanded'))resize(localOptions().width);};
 const observer=new ResizeObserver(widthChange);
 stage.toggleFields=visible=>setCollapsed(!visible);
 stage.expandFields=on=>{
  const enabled=on&&!ui.isCoupe&&!ui.isDresser&&!ui.isDesk;
  dialog.toggleAttribute('data-edit-expanded',enabled);
  // Expanding the drawing has always used the full available area.
  // Open the resizable panel only on demand, including on desktop.
  observer.disconnect();setCollapsed(Boolean(enabled));
  if(enabled){resize(localOptions().width);observer.observe(grid);}
 };
 dialog.addEventListener('close',()=>stage.expandFields(false));
}

export function wirePanelMenu(ui,edit){
 const enabled=()=>!ui.isDesk&&!ui.isDresser&&!ui.isCoupe&&!ui.pending&&!ui.busy;
 ui.openBoardSettings=(key,mode)=>{
  const part=ui.previewBuilt?.parts.find(p=>p.key===key);
  if(!enabled()||!part)return;
  ui.cabinetPreview.toggleFields?.(true);
  if(mode==='lighting'){
   if(!canLight(part)){ui.output.textContent='У этой детали нет доступной стороны для подсветки.';return;}
   ui.step=0;ui.view='lighting';ui.wardrobePanels.pickLightPart(ui,key,0);
  }else{
   ui.partFitOpen=key;
   edit(key);
   if(mode==='depth'){
    const fit=ui.form.querySelector('[data-part-fit]');
    if(fit?.dataset.partFit!==key)return;
    fit.open=true;
    const grip=fit.querySelector('[data-depth-grip="move"]')??fit.querySelector('input');
    grip?.focus({preventScroll:true});fit.scrollIntoView({block:'nearest'});
   }
  }
 };
 ui.boardDepthMenu=(key,add)=>{
  if(!ui.fields.kitchenModel&&ui.previewBuilt?.depthBounds?.has(key)&&!key.startsWith('custom-'))
   add('Глубина и отделка',()=>ui.openBoardSettings(key,'depth'));
 };
 const open=(key,event,from3d,hardware)=>{
  if(!enabled()||event.shiftKey||event.ctrlKey||event.altKey||event.metaKey||ui.suppressDiagramClick)return false;
  const stage=ui.cabinetPreview,inspection=stage.inspection;
  const item=hardware??ui.previewBuilt?.parts.find(p=>p.key===key)?.item;
  if(!item||!inspection)return false;
  const mode=stage.mode,fields=ui.fields,stamp=ui.dialog;
  const show=()=>{
   if(!enabled()||fields!==ui.fields)return;
   stage.toggleFields?.(true);
   if(hardware){
    ui.pickShelf(event);
    ui.form.querySelector('[data-rod-offset]')?.focus({preventScroll:true});
   }else if(item.blank_thickness_mm>=10){
    ui.openBoardSettings(key,'machining');
    if(from3d)stage.choose(mode==='both'?'both':mode==='front'?'front':'inside');
   }else if(key.startsWith('back')){
    ui.step=0;ui.view='back';ui.render();
   }else if(item.blank_axis==='front'){
    ui.step=3;ui.view='fronts';ui.selectedDoor=key;ui.render();
   }else{
    const shelf=/^shelf-(\d+)-(\d+)$/.exec(key);
    if(shelf){ui.activeSection=Number(shelf[1]);ui.nicheIndex=Number(shelf[2]);ui.step=2;ui.interior='shelf';ui.view='sections';ui.render();}
   }
  };
  const context=event.button===2||event.type==='contextmenu';
  if(!context&&event.type==='dblclick'){show();return true;}
  if(!context&&!localOptions().menus)return false;
  if(!context&&(event.detail===0||['machining','lighting'].includes(ui.view)&&!from3d&&event.target.closest('[data-cut-part]')))return false;
  if(!context&&from3d&&item.blank_axis==='front')return false;
  // A single pick in the filling preview keeps keyboard focus on the
  // selected part. The context menu and double click still open processing.
  if(!context&&from3d&&!ui.sheetKeys?.selected().includes(key))show();
  if(!context&&!from3d){
   stage.toggleFields?.(true);
   if(!hardware&&!event.target.closest('[data-door-id],[data-body-part],[data-cut-part]')&&
      item.blank_thickness_mm>=10&&!key.startsWith('drawer-'))show();
  }
  if(context&&hardware)show();
  if(typeof HTMLElement.prototype.showPopover!=='function')return false;
  event.preventDefault();
  const menu=make('div');menu.popover='manual';menu.className='mf-niche-popup';menu.dataset.quick='';
  menu.setAttribute('role','group');menu.setAttribute('aria-label','Действия с деталью');
  menu.append(make('strong',item.name));
  const close=()=>{if(menu.matches(':popover-open'))menu.hidePopover();};
  const add=(name,fn)=>menu.append(action(name,()=>{close();if(enabled()&&fields===ui.fields)fn();}));
  const visibility=kind=>{
   ui.shelfVisibility?.(kind,[key]);
   ui.livePreview.invalidate();
  };
  if(hardware){
   add('Редактировать',show);
   if(hardware.rod&&ui.rodId===hardware.rod.id){
    for(const node of ui.form.querySelectorAll('[data-rod-action]')){
     const name=node.dataset.rodAction;
     add(name==='duplicate'?'Дублировать в нише':node.textContent,()=>{
      if(node.isConnected&&ui.rodId===hardware.rod.id)node.click();
     });
    }
   }
  }else{
   add(item.blank_thickness_mm>=10?'Обработка детали':'Настроить',show);
   ui.boardDepthMenu(key,add);
   if(canLight({key,item}))add('Подсветка детали',()=>ui.openBoardSettings(key,'lighting'));
   ui.boardProcessingMenu?.(key,add);
  }
  add('Скрыть',()=>visibility('hide'));
  add('Только выбранное',()=>visibility('isolate'));
  add('Показать всё',()=>visibility('showAll'));
  if(key.startsWith('door-')||key.startsWith('drawer-')&&key.endsWith('-face')){
   add('Настроить фасад',()=>{stage.toggleFields?.(true);ui.step=3;ui.view='fronts';ui.selectedDoor=key;ui.render();});
  }
  menu.append(action('Закрыть',close));
  const dismiss=new AbortController();
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},{capture:true,signal:dismiss.signal});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
   else if(!menu.contains(e.target))close();
  },{capture:true,signal:dismiss.signal});
  stamp.addEventListener('close',close,{signal:dismiss.signal});
  menu.ontoggle=e=>{if(e.newState==='closed'){dismiss.abort();menu.remove();}};
  stamp.querySelectorAll('.mf-niche-popup:popover-open').forEach(p=>p.hidePopover());
  stamp.append(menu);menu.showPopover();
  const rect=menu.getBoundingClientRect();
  const left=event.clientX+rect.width+14>innerWidth?event.clientX-rect.width-12:event.clientX+12;
  menu.style.left=Math.max(6,left)+'px';menu.style.top=Math.max(6,Math.min(event.clientY-10,innerHeight-rect.height-6))+'px';
  if(context)menu.querySelector('button').focus({preventScroll:true});
  return true;
 };
 ui.livePreview.onInspect=(key,event)=>open(key,event,true);
 const panel=e=>{
  if(e.defaultPrevented||!enabled())return;
  const part=e.target.closest('[data-layout-panel],[data-cut-part],[data-door-id],[data-rod-id],[data-fitting-id],[data-spacer]');
  if(!part)return;
  const d=part.dataset,key=d.layoutPanel??d.cutPart??d.doorId??d.spacer;
  const equipment=equipmentKey(d);
  if(equipment){
   const rod=d.rodId&&ui.fields.rods?.find(r=>r.id===d.rodId);
   const fitting=d.fittingId&&ui.fields.fittings?.find(f=>f.id===d.fittingId);
   if(rod||fitting)open(equipment,e,false,{name:rod?'Штанга AKS '+rod.article:part.getAttribute('aria-label')||'Фурнитура',rod});
   return;
  }
  open(key,e,false);
 };
 for(const name of ['contextmenu','click','dblclick'])ui.drawing.addEventListener(name,panel);
}
