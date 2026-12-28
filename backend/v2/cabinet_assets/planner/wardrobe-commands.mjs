import {localOptions} from './cabinet-workspace.mjs';
import {postAddress} from './wardrobe-drawing-layers.mjs';
const commandLabels={
 shelf:'Добавить полку',split:'Перегородка',drawer:'Шуфляда',
 rod:'Выбор штанги',front:'Фасады',lighting:'Подсветка',fitting:'Фурнитура',custom:'Собственная деталь'
};
const names=Object.keys(commandLabels);
const storeKey='mf.wardrobe.niche.shortcuts.v1';
const keyStore='mf.wardrobe.drawing.keys.v1';
const editingStore='mf.wardrobe.edit.keys.v1';
const editDefaults={copy:'Ctrl+KeyC',paste:'Ctrl+KeyV',duplicate:'Ctrl+KeyD',all:'Ctrl+KeyA',remove:'Delete',rename:'F2',undo:'Ctrl+KeyZ',redo:'Ctrl+KeyY'};
const editNames={copy:'Копировать',paste:'Вставить',duplicate:'Дублировать',all:'Выделить все',remove:'Удалить выделенное',rename:'Переименовать собственную деталь',undo:'Отменить действие',redo:'Повторить действие'};
const editCodes=[...Object.values(editDefaults),'F4','F7','F8','F9','Shift+F2','Shift+F4','Shift+F7','Shift+F8','Shift+F9'];
let sessionEdit;
export function editKeys(data){
 const result={},used=new Set();
 for(const name of Object.keys(editDefaults)){
  const code=data?.[name];
  if(used.has(code)||!editCodes.includes(code))return {...editDefaults};
  used.add(code);result[name]=code;
 }
 return result;
}
function readEdit(){
 if(sessionEdit)return sessionEdit;
 try{return editKeys(JSON.parse(localStorage.getItem(editingStore)));}catch{return editKeys();}
}
export function editingCommand(event,bindings=readEdit()){
 if(event.defaultPrevented||event.isComposing||event.altKey)return;
 const code=(event.ctrlKey||event.metaKey?'Ctrl+':'')+(event.shiftKey?'Shift+':'')+(event.code||event.key);
 if(code==='Ctrl+Shift+KeyZ'&&bindings.undo==='Ctrl+KeyZ')return 'redo';
 return Object.keys(bindings).find(key=>bindings[key]===code);
}
export const commandKey=(key,bindings=readEdit())=>bindings[key]?.replace('Key','')??'';
const defaults={fit:'KeyF',hide:'KeyH',mirror:'KeyM',lock:'KeyL',view:'Space'};
const labels={fit:'Показать шкаф целиком',hide:'Скрыть полку · Shift показывает все',mirror:'Отзеркалить обработку полки',lock:'Фиксация высоты ниши',view:'Чертёж или 3D'};
const available=['Space',...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(i+65))];
let sessionKeys,sessionNumbers;
const activeNumbers=ui=>sessionNumbers??ui.nicheKeys??read();
export function drawingKeys(data){
 const codes=Object.keys(defaults).map(k=>data?.[k]);
 if(!codes.every(c=>available.includes(c))||new Set(codes).size!==codes.length)return {...defaults};
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,data[k]]));
}
function readKeys(){
 if(sessionKeys)return sessionKeys;
 try{return drawingKeys(JSON.parse(localStorage.getItem(keyStore)));}catch{return drawingKeys();}
}
export function drawingCommand(e,bindings=readKeys()){
 if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 const action=Object.keys(bindings).find(key=>bindings[key]===e.code);
 return e.shiftKey?action==='hide'?'showAll':undefined:action;
}
export function keySettings(parent){
 const dialog=el('dialog'),grid=el('div'),fields=new Map(),status=el('small');
 dialog.className='case-picker';dialog.setAttribute('aria-label','Мои настройки · Клавиши');
 const settings={...readKeys()},editing={...readEdit()},editFields=new Map();
 function save(){
  sessionKeys={...settings};sessionEdit={...editing};
  for(const [key,field]of fields)field.value=settings[key];
  for(const [key,field]of editFields)field.value=editing[key];
  try{localStorage.setItem(keyStore,JSON.stringify(settings));localStorage.setItem(editingStore,JSON.stringify(editing));status.textContent='Клавиши сохранены в этом браузере.';}
  catch{status.textContent='Клавиши действуют до закрытия страницы.';}
 }
 for(const [key,title] of Object.entries(labels)){
  const label=el('label',title),select=el('select');
  for(const code of available)select.add(new Option(code==='Space'?'Пробел':code.slice(3),code));
  select.value=settings[key];fields.set(key,select);label.append(select);grid.append(label);
  select.onchange=()=>{
   const other=Object.keys(settings).find(id=>settings[id]===select.value);
   if(other)settings[other]=settings[key];settings[key]=select.value;save();
  };
 }
 const editGrid=el('div'),detail=el('details');detail.append(el('summary','Редактирование и история'),editGrid);
 for(const [key,title] of Object.entries(editNames)){
  const label=el('label',title),select=el('select');select.setAttribute('aria-label','Клавиша · '+title);
  for(const code of editCodes)select.add(new Option(code.replace('Key',''),code));
  select.value=editing[key];editFields.set(key,select);label.append(select);editGrid.append(label);
  select.onchange=()=>{
   const other=Object.keys(editing).find(id=>editing[id]===select.value);
   if(other)editing[other]=editing[key];editing[key]=select.value;save();
  };
 }
 dialog.append(el('h2','Клавиши чертежа'),el('p','Работают на этапе наполнения вне полей ввода. При совпадении клавиши меняются местами.'),
   grid,detail,status,action('Вернуть исходные клавиши',()=>{Object.assign(settings,defaults);Object.assign(editing,editDefaults);save();}));
 nicheKeySettings({nicheKeys:sessionNumbers??read()},dialog);
 dialog.append(action('Закрыть',()=>dialog.close()));dialog.onclose=()=>dialog.remove();
 parent.append(dialog);dialog.showModal();
}
export function nicheBindings(value){
 const keys=names.map((_,i)=>String(i+1));
 if(Array.isArray(value)&&value.length===7&&!value.includes('8'))value=[...value,'8'];
 return Array.isArray(value)&&value.length===keys.length&&value.every(k=>keys.includes(k))&&new Set(value).size===keys.length?[...value]:keys;
}
export function nicheCommand(event,bindings){
 if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
 const number=/^(?:Digit|Numpad)([1-8])$/.exec(event.code)?.[1];
 if(number&&event.key===number)return names[nicheBindings(bindings).indexOf(number)];
}
function read(){
 try{return nicheBindings(JSON.parse(localStorage.getItem(storeKey)));}catch{return nicheBindings();}
}
function el(tag,text=''){const node=document.createElement(tag);node.textContent=text;return node;}
function action(text,fn){
 const b=el('button',text);b.type='button';b.onclick=fn;return b;
}
export function nicheKeySettings(ui,box){
 ui.nicheKeys=activeNumbers(ui);
 const details=el('details');details.className='mf-niche-keys';
 details.append(el('summary','Клавиши ниши · 1–8'));
 const grid=el('div'),fields=[];
 const status=el('small','Цифры работают в разделе «Ниша» вне полей ввода. Здесь можно поменять их местами.');
 function set(values){
   ui.nicheKeys=sessionNumbers=nicheBindings(values);
   fields.forEach((v,i)=>{v.value=ui.nicheKeys[i];});
   try{
     localStorage.setItem(storeKey,JSON.stringify(ui.nicheKeys));
     status.textContent='Назначения сохранены в этом браузере.';
   }catch{status.textContent='Назначения действуют до закрытия страницы.';}
 }
 names.forEach((key,i)=>{
   const label=el('label',commandLabels[key]),v=el('select');
   for(const number of nicheBindings())v.append(new Option(number,number));
   v.value=ui.nicheKeys[i];v.setAttribute('aria-label','Клавиша · '+commandLabels[key]);
   v.onchange=()=>{
     const updated=ui.nicheKeys.slice(),j=updated.indexOf(v.value);
     [updated[j],updated[i]]=[updated[i],updated[j]];set(updated);
   };
   fields.push(v);label.append(v);grid.append(label);
 });
 details.append(status,grid,action('Вернуть 1–8',()=>set()));box.append(details);
}
export function wireNicheCommands(ui,commands){
 const enabled=()=>!ui.busy&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe&&ui.step===2&&ui.view==='sections'&&!ui.pending;
 ui.dialog.addEventListener('keydown',e=>{
   if(!enabled()||ui.interior!=='cell'||e.target.closest('input,textarea,select,[contenteditable=true],.mf-niche-popup,.drawing-editor')||
     ui.dialog.querySelector('dialog[open],.partition-choice,.mf-niche-popup:not([data-quick]),.mf-measure'))return;
   const name=nicheCommand(e,activeNumbers(ui));
   if(name){e.preventDefault();e.stopPropagation();commands.run(name);}
 });
 const open=(e,quick)=>{
   if(e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||ui.suppressDiagramClick||typeof HTMLElement.prototype.showPopover!=='function')return;
   if(quick&&(!localOptions().menus||!e.detail||e.button!==0||e.defaultPrevented))return;
   const hit=e.target.closest('[data-shelf-index],.niche-target,[data-post-end],.divider-handle,[data-opening][data-niche]');
   if(!hit||hit.dataset.section==null||hit.dataset.rodId||hit.dataset.fittingId)return;
   const d=hit.dataset,post=d.postEnd!=null||d.dragMm==='width',shelf=d.shelfIndex!=null;
   const address=post?postAddress(d):null;
   const runShelf=key=>commands.run(key,d);
   const cell={section:Number(d.section),level:Number(d.niche??d.shelfIndex),column:Number(d.postIndex??d.column??0),opening:Number(d.opening??0)};
   if(!Number.isInteger(cell.level))return;
   if(!enabled()&&!quick&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe&&!ui.pending&&!ui.busy&&ui.step<=1){
     commands.select(cell,shelf,address);
   }
   if(!enabled()||e.defaultPrevented)return;
   if(quick&&e.detail>=2){
     commands.run(post?(d.splitSection!=null||d.postEnd!=null?'editSplit':'editWidth'):'editHeight');return;
   }
   if(quick&&!post&&!shelf&&ui.interior!=='cell')return;
   const fields=ui.fields;
   e.preventDefault();e.stopPropagation();
   ui.dialog.querySelector('.mf-niche-popup:popover-open')?.hidePopover();
   const menu=el('div');menu.popover='manual';menu.className='mf-niche-popup';
   if(quick)menu.dataset.quick='';
   menu.setAttribute('role','group');
   menu.setAttribute('aria-label','Действия на чертеже');
   const title=(post?'Перегородка':shelf?'Полка '+(Number(d.shelfIndex)+1):'Ниша '+(cell.level+1))+' · секция '+(cell.section+1);
   menu.append(el('strong',title));
   const add=(text,fn)=>menu.append(action(text,()=>{
     menu.hidePopover();
     if(!enabled()||ui.fields!==fields)return;
     ui.cabinetPreview?.toggleFields?.(true);
     commands.select(cell,shelf,address);
     fn();
   }));
   if(post){
     add('Настроить перегородку',()=>commands.run(address.local?'editSplit':'editWidth'));
     if(address.local)add('Переместить по ширине',()=>commands.run('editWidth'));
     const widthCell={...cell,column:address.local?cell.column:null};
     const locked=commands.widthLocked(widthCell);
     if(locked!=null)add(locked?'Снять фиксацию ширины':'Зафиксировать ширину',()=>commands.lockWidth(widthCell));
     const key=address.key;
     ui.boardDepthMenu?.(key,add);
     add('Обработка детали',()=>ui.openBoardSettings?.(key,'machining'));
     add('Подсветка перегородки',()=>ui.openBoardSettings?.(key,'lighting'));
     ui.boardProcessingMenu?.(key,add);
     add('Скрыть перегородку',()=>ui.shelfVisibility('hide',[key]));
     add('Показать только выбранное',()=>ui.shelfVisibility('isolate',[key]));
     if(!quick)menu.append(el('small',address.local?'Высота и удаление доступны в настройках перегородки с проверкой полок.':'Число основных перегородок меняется через деление корпуса.'));
   }else{
     if(!quick||shelf)add('Редактировать',()=>shelf?runShelf('editHeight'):commands.run('editHeight'));
     if(shelf){
       ui.boardDepthMenu?.(commands.shelfBoard?.(d),add);
       add('Копировать',()=>runShelf('copy'));
       add('Дублировать ниже',()=>runShelf('duplicate'));
       if(!quick)add('Переместить по высоте',()=>runShelf('editHeight'));
       add('Отзеркалить обработку',()=>runShelf('mirror'));
       add('Скрыть полку',()=>runShelf('hide'));
       add('Показать только выбранное',()=>runShelf('isolate'));
       add('Фиксация высоты ниши',()=>runShelf('lock'));
       add('Подсветка полки',()=>runShelf('lighting'));
       add('Обработка детали',()=>runShelf('machining'));
       add('Удалить полку',()=>runShelf('remove'));
     }else{
       for(const key of names)add(commandLabels[key],()=>commands.run(key));
     }
     if(ui.shelfClip)add('Вставить полку',()=>commands.run('paste'));
   }
   if(!quick)add('Показать все детали',()=>commands.run('showAll'));
   menu.append(action('Закрыть',()=>menu.hidePopover()));
   const dismiss=new AbortController(),close=()=>{if(menu.matches(':popover-open'))menu.hidePopover();};
   document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))close();},{capture:true,signal:dismiss.signal});
   document.addEventListener('keydown',event=>{
     if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
     else if(quick&&!menu.contains(event.target))close();
   },{capture:true,signal:dismiss.signal});
   ui.dialog.addEventListener('close',close,{signal:dismiss.signal});
   menu.ontoggle=ev=>{if(ev.newState==='closed'){dismiss.abort();menu.remove();}};
   ui.dialog.append(menu);menu.showPopover();
   const b=menu.getBoundingClientRect();
   const x=e.clientX+b.width+20<innerWidth?e.clientX+12:e.clientX-b.width-12;
   menu.style.left=Math.max(6,Math.min(x,innerWidth-b.width-6))+'px';
   menu.style.top=Math.max(6,Math.min(e.clientY-12,innerHeight-b.height-6))+'px';
   if(!quick)menu.querySelector('button').focus({preventScroll:true});
 };
 ui.drawing.addEventListener('contextmenu',e=>open(e,false));
 // The existing click handler opens the full editor first and may redraw its SVG.
 ui.drawing.addEventListener('click',e=>open(e,true));
}
