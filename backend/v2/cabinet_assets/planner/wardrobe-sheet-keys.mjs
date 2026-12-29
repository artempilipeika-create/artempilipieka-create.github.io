// The SVG is the common address book for both views. Resolve a fresh handle
// after each edit. Never keep a numeric index across an undo or a deletion.
import {editingCommand,drawingCommand,commandKey} from './wardrobe-commands.mjs';
import {sheetCell,partAt,sheetParts} from './wardrobe-sheet-mouse.mjs';
import {symbolInfo} from './wardrobe-drawing-layers.mjs';
import {activeCell,executeNicheAction,mirrorShelfProcessing} from './wardrobe-cells-ui.mjs';
import {toggleWidthLock,shelfAddress} from './wardrobe-cells.mjs';
import {changePartition} from './wardrobe-partition-ui.mjs';
import {postBounds} from './wardrobe-post-height.mjs';
import {placeSheetRod,sheetRodEdit} from './wardrobe-rods-ui.mjs';
import {reflectedFitting} from './wardrobe-fitting-motion.mjs';
import {fittingCatalogue,adjustableHeight} from './wardrobe-fittings.mjs';
import {copySheetDrawer,pasteSheetDrawer} from './wardrobe-sheet-model.mjs';
import {bankCell,checkedBank} from './wardrobe-bank-move.mjs';
import {cellSlot} from './wardrobe-layout.mjs';

const editor='input,textarea,select,[contenteditable]:not([contenteditable=false]),.mf-niche-popup,.drawing-editor';
const blocked='dialog[open],.partition-choice,.mf-measure,.drawing-editor,.moving,.sheet-moving,.mf-shelf-marquee';
export function sheetKey(fields,d){
 return symbolInfo(d,row=>shelfAddress(fields,sheetCell(row))).key;
}
export function arrowDelta(e,width=false){
 if(e.ctrlKey||e.metaKey||e.isComposing)return;
 const [minus,plus]=width?['ArrowLeft','ArrowRight']:['ArrowDown','ArrowUp'];
 if(e.key!==minus&&e.key!==plus)return;
 return e.altKey?0:(e.key===minus?-1:1)*(e.shiftKey?10:1);
}
export function postRequest(f,d,delta){
 const {section,level}=sheetCell(d);
 if(d.branchMove){
  const mm=+d.branchValue+delta;
  const branch={id:+d.nestedIndex,...(d.branchMove==='width'?{leftWidth:mm}:
   {column:+d.branchSide,opening:+d.branchLevel,dragHeight:mm})};
  return {section,level,branch};
 }
 const request={section,level,main:d.mainPost!=null,end:d.postEnd,
  postIndex:d.postIndex==null?null:+d.postIndex,nestedIndex:d.nestedIndex==null?null:+d.nestedIndex};
 return {...request,mm:postBounds(f,request)[d.postEnd]+delta};
}

const equipment=(f,d)=>d.rodId?f.rods?.find(r=>r.id===d.rodId):
 d.fittingId?f.fittings?.find(r=>r.id===d.fittingId):null;
export function moveAxis(fields,d,built,delta){
 let next;
 const edit=sheetRodEdit(fields,d,built,f=>{next=f;});
 if(!edit){
  const item=equipment(fields,d),p=fittingCatalogue[item?.variant];
  if(!p||!adjustableHeight(p)||item.lockHeight)throw Error('Высота механизма зафиксирована.');
  next=structuredClone(fields);
  equipment(next,d).offset+=p.mount==='tray'?delta:-delta;
  checkedBank(next);
  return {fields:next,message:'Смещение · '+delta+' мм'};
 }
 const value=Math.round(edit.value)-delta;
 const result=edit.preview(structuredClone(fields),null,value);
 result.commit();
 return {fields:next,message:result.message};
}

// Use the same part provenance as materials, machining and edge overrides.
// Labels stay in the wizard history until applied to the ordinary item.name.
// A shared source (e.g. two copies) is never enough to guess a new target.
export function sheetLabels(labels,keys){
 const next=new Map();
 if(!labels?.size||!keys)return next;
 for(const [prior,label] of labels){
  if(keys.get(prior)===label.id)next.set(prior,label);
  else{
   const matches=[...keys].filter(([,id])=>id===label.id);
   if(matches.length===1&&!labels.has(matches[0][0]))next.set(matches[0][0],label);
  }
 }
 return next;
}
export function renameSheetPart(ui,key,name){
 const next=new Map(ui.sourceKeys);
 if(ui.sourceKeys?.returnedPanels)next.returnedPanels=ui.sourceKeys.returnedPanels;
 // New, unsaved boards have no prior project item. A local identity lets
 // the usual shelf/row remappers carry their label until the first save.
 if(!next.get(key))next.set(key,crypto.randomUUID());
 ui.layoutUndo.push(ui.rememberLayout());
 if(ui.layoutUndo.length>80)ui.layoutUndo.shift();
 ui.layoutRedo=[];ui.sourceKeys=next;
 ui.sheetLabels=new Map(ui.sheetLabels).set(key,{id:next.get(key),name});
 ui.invalidate();ui.render();
}

function labelFor(ui,key){
 const source=ui.sourceKeys?.get(key);
 return ui.sheetLabels?.get(key)?.name??ui.current?.items.find(i=>i.item_id===source)?.name??
  ui.previewBuilt?.parts.find(p=>p.key===key)?.item.name;
}

function editLabel(ui,key,done){
 const name=labelFor(ui,key);
 if(!name)throw Error('Название фурнитуры берётся из каталога. Для переименования выберите деталь из плиты.');
 const dialog=document.createElement('dialog'),row=document.createElement('div'),fields=ui.fields;
 dialog.className='mf-measure';dialog.setAttribute('aria-label','Переименовать деталь');
 const title=document.createElement('strong');title.textContent='Название детали';
 const input=document.createElement('input');
 input.type='text';input.required=true;input.maxLength=160;input.value=name;
 input.setAttribute('aria-label','Название детали');
 input.oninput=()=>input.setCustomValidity('');
 const apply=Object.assign(document.createElement('button'),{type:'button',textContent:'✓'});
 const cancel=Object.assign(document.createElement('button'),{type:'button',textContent:'×'});
 apply.setAttribute('aria-label','Применить название');cancel.setAttribute('aria-label','Отменить переименование');
 const close=()=>{dialog.close();dialog.remove();};
 cancel.onclick=close;
 apply.onclick=()=>{
  const text=input.value.trim();
  if(!text)input.setCustomValidity('Введите название детали.');
  if(!input.reportValidity())return;
  close();
  if(ui.fields!==fields||!ui.dialog.open)return;
  if(text!==name)renameSheetPart(ui,key,text);
  done();
 };
 dialog.onkeydown=e=>{
  e.stopPropagation();
  if(e.key==='Enter'&&e.target===input&&!e.isComposing){e.preventDefault();apply.click();}
  if(e.key==='Escape'){e.preventDefault();close();}
 };
 dialog.oncancel=e=>{e.preventDefault();close();};
 row.append(input,apply,cancel);dialog.append(title,row);ui.dialog.append(dialog);
 dialog.showModal();input.select();
}

export function wireSheetKeys(ui,{current,pick,close,remove,exact,apply,resize,dragging}){
 const root=ui.drawing,group=ui.shelfGroup;
 const stage=()=>ui.isCoupe?ui.coupePreview:ui.cabinetPreview;
 const active=()=>ui.dialog.open&&ui.sheetActions&&ui.step===2&&ui.view==='sections'&&!ui.busy&&!ui.pending;
 const available=hit=>hit?.isConnected&&!hit.closest('[visibility=hidden],[data-layer-hidden]');
 const handles=()=>[...root.querySelectorAll(sheetParts)].filter(available);
 const match=(key,end)=>handles().find(n=>n.dataset.postEnd===end&&sheetKey(ui.fields,n.dataset)===key);
 const focus=(model,hit)=>{
  const node=model?ui.livePreview.canvas:hit??root;
  if(node===root)node.tabIndex=-1;
  node.focus({preventScroll:true});
 };
 const take=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const restore=(model,hit)=>{
  if(ui.dialog.querySelector(blocked))return;
  if(hit)pick(hit,model);else focus(model);
 };
 const selected=()=>{
  if(!active())return [];
  if(group.active())return group.keys();
  const hit=current();
  if(available(hit))return [sheetKey(ui.fields,hit.dataset)].filter(Boolean);
  return ui.ownSelection.keys();
 };
 // Only point to editable handles that actually exist in this wardrobe.
 // Drawer box panels and guides all resolve to one row, never to its bank.
 function modelPick(key,e){
  if(!active()||ui.dialog.querySelector(blocked))return;
  const extend=e.shiftKey,old=ui.chosenShelf;
  close();
  if(!extend)group.clear();
  if(key?.startsWith('custom-'))ui.ownSelection.pick(key.slice(7),extend);
  else{
   ui.ownSelection.reset();
   const row=/^(drawer-\d+-\d+)-/.exec(key);
   const hit=key&&match(row?row[1]+'-face':key);
   if(hit&&extend&&hit.dataset.shelfIndex!=null){
    ui.chosenShelf=old;group.pick(sheetCell(hit.dataset));
   }else{
    group.clear();
    if(hit)pick(hit,true);
   }
  }
  focus(true);ui.livePreview.invalidate();
 }
 function paste(clip,cell,append){
  if(clip.drawer){
   const result=pasteSheetDrawer(ui.fields,clip.drawer,cell,ui.sourceKeys,append);
   apply(result,cell,'drawer',result.index);
   return 'drawer-'+cellSlot(result.fields,cell)+'-'+result.index+'-face';
  }
  const f=structuredClone(ui.fields),source=clip.item;
  const item=placeSheetRod(f,cell,source.article??source.variant,ui.previewBuilt,source);
  checkedBank(f);
  if(item.article)ui.rodId=item.id;
  else ui.fameId=item.id;
  apply({fields:f,keys:ui.sourceKeys},cell,item.article||fittingCatalogue[item.variant].category==='rods'?'rod':'fitting');
  return (item.article?'rod:':'fitting:')+item.id;
 }
 function command(e,model,hit,action,delta){
  const f=ui.fields,d=hit?.dataset??{},key=hit&&sheetKey(f,d);
  const item=equipment(f,d),drawer=d.sheetDrawer!=null,slot=+d.sheetDrawer,index=+d.row;
  const cell=drawer?bankCell(f,slot):item??(hit?sheetCell(d):activeCell(ui));
  const shelf=d.shelfIndex!=null;
  const done=()=>restore(model,match(key,d.postEnd));
  if(action==='undo'||action==='redo'){
   close();group.clear();ui.ownSelection.reset();
   ui.undoLayout(action==='redo');restore(model);return;
  }
  if(action==='fit'){
   if(model)ui.livePreview.resetView();else ui.fitDrawing();
   return;
  }
  if(action==='view'){
   const next=stage().mode==='drawing'||stage().mode==='both'&&!model;
   stage().choose(next?'inside':'drawing');focus(next,hit);return;
  }
  if(action==='showAll'){ui.shelfVisibility('showAll',[]);return;}
  if(action==='all'){
   if(hit&&!shelf)throw Error('Для группового выделения полок сначала выберите полку или нишу.');
   close();group.all();if(model)focus(true);ui.livePreview.invalidate();return;
  }
  if(action==='escape'||action==='hide'){
   if(action==='hide'){
    const ids=drawer?ui.previewBuilt.parts.map(p=>p.key).filter(k=>k.startsWith('drawer-'+slot+'-'+index+'-')):[key];
    ui.shelfVisibility('hide',group.active()?group.keys():ids);
   }
   group.clear();close();focus(model);return;
  }
  if(group.active()&&['copy','duplicate','remove'].includes(action)){
   group.act(action);restore(model);ui.livePreview.invalidate();return;
  }
  if(action==='remove'){
   remove(hit);restore(model);return;
  }
  if(action==='exact'){
   if(model)stage().choose('drawing');
   exact(hit);return;
  }
  if(action==='arrow'){
   if(!delta){ui.output.textContent='Для этой детали шаг 1 мм, с Shift — 10 мм. В обработке Alt даёт шаг 0,1 мм.';return;}
   if(item){
    const result=moveAxis(f,d,ui.previewBuilt,delta);
    ui.fields=result.fields;ui.changed(true);ui.description.textContent=result.message;
   }else if(drawer){
    const face=ui.previewBuilt.drawerBanks[slot].faces[index];
    resize(slot,index,face.height+delta,face.width);
   }else if(d.branchMove||d.postEnd)changePartition(ui,postRequest(f,d,delta));
   else ui.nudgeCell(hit,e,false);
   done();return;
  }
  if(action==='lock'){
   if(item){
    const fields=structuredClone(f),row=equipment(fields,d);
    if(row.lockHeight)delete row.lockHeight;else row.lockHeight=true;
    ui.fields=fields;ui.changed(true);
    ui.description.textContent=row.lockHeight?'Высота зафиксирована.':'Фиксация высоты снята.';
   }else if(d.dragMm==='width')ui.changeDrawing(next=>toggleWidthLock(next,cell));
   else if(shelf||!hit)executeNicheAction(ui,'lock',shelf?d:null);
   else throw Error('Для фиксации выберите размер ниши, полку, стойку или штангу.');
   done();return;
  }
  if(action==='mirror'){
   if(d.fittingId)ui.changeDrawing(next=>{
    next.fittings=reflectedFitting(next,item,item,false,ui.previewBuilt.installedLevels,ui.previewBuilt.parts).fittings;
   });
   else if(!item)ui.changeDrawing(next=>mirrorShelfProcessing(next,key));
   else throw Error('У этой штанги нет зеркального исполнения.');
   done();return;
  }
  if(action==='rename'){editLabel(ui,key,done);return;}
  if(action==='paste'){
   const target=e.target.closest('[data-sheet-add],.niche-target')?.dataset;
   if(ui.partClip){
    const id=paste(ui.partClip,target?sheetCell(target):cell,false);restore(model,match(id));
   }else{executeNicheAction(ui,'paste',target??(shelf?d:null));restore(model);}
   return;
  }
  if(shelf){
   executeNicheAction(ui,action,d);
   if(action==='duplicate')restore(model);
   return;
  }
  if(!drawer&&!item)throw Error('Перегородка связывает две ниши. Добавьте её в нужном проёме кнопкой «+».');
  const clip=drawer?{drawer:copySheetDrawer(f,slot,index,ui.sourceKeys)}:{item:structuredClone(item)};
  if(action==='copy'){
   ui.ownClip=ui.shelfClip=null;ui.partClip=clip;
   ui.output.textContent='Скопировано. Выберите нишу и нажмите '+commandKey('paste')+'.';
  }else{
   const id=paste(clip,cell,drawer);restore(model,match(id));
  }
 }

 ui.dialog.addEventListener('keydown',e=>{
  if(!ui.sheetActions||ui.busy||ui.pending||e.defaultPrevented||e.isComposing||dragging()||
    e.target.closest('dialog')!==ui.dialog)return;
  const modeButton=e.target.matches('[data-preview-mode],[data-coupe-view]');
  const view=drawingCommand(e);
  if(!active()){
   if(!ui.dialog.open||ui.step>2||!['body','sections'].includes(ui.view)||
     !['view','fit'].includes(view)||e.target.closest(editor)||ui.dialog.querySelector(blocked)||
     !modeButton&&!root.contains(e.target)&&e.target!==ui.livePreview.canvas)return;
   take(e);
   if(!e.repeat)command(e,stage().mode!=='drawing',null,view);
   return;
  }
  if((e.key==='Enter'||e.key==='Escape')&&e.target.closest('.mf-measure,.mf-sheet-popup')){
   // Enter removes the floating input. Keep the next undo inside the wizard.
   setTimeout(()=>{
    if(document.activeElement===document.body&&active()&&!ui.dialog.querySelector(blocked))focus(false);
   },0);
   return;
  }
  if(e.target.closest(editor)||ui.dialog.querySelector(blocked))return;
  const canvas=ui.livePreview.canvas,model=e.target===canvas||modeButton&&stage().mode!=='drawing';
  const onSheet=root.contains(e.target);
  const own=ui.ownSelection.keys().length>0;
  let action=editingCommand(e)??view;
  if(e.code==='Space'&&!modeButton&&!onSheet&&!model&&e.target.closest('button,summary,[role=button]'))return;
  if(own&&!['fit','view','showAll','undo','redo'].includes(action))return;
  const hit=model?partAt(current()):onSheet?partAt(e.target):null;
  const usable=available(hit)&&hit.dataset.bridgeGap==null&&(model||hit.getClientRects().length);
  const d=usable?hit.dataset:{};
  const multi=group.active();
  if(!action&&e.key==='Escape'&&(usable||multi))action='escape';
  // Tab only moves focus. The first Enter activates the existing card.
  // A selected handle (mouse or keyboard) is ready for precise input.
  if(!action&&e.key==='Enter'&&usable&&current()===hit&&!e.ctrlKey&&!e.metaKey&&!e.altKey)action='exact';
  const delta=usable?arrowDelta(e,d.dragMm==='width'||d.branchMove==='width'):undefined;
  if(!action&&delta!=null)action='arrow';
  if(!action)return;
  if(action==='paste'&&!ui.partClip&&!ui.shelfClip)return;
  if(!usable&&!['view','fit','showAll','undo','redo','all','paste'].includes(action)&&
    !(multi&&['hide','escape','copy','duplicate','remove'].includes(action))&&
    !(action==='lock'&&ui.interior==='cell'&&!multi))return;
  if(action==='remove'&&usable&&current()!==hit){
   take(e);ui.output.textContent='Для удаления сначала выберите деталь щелчком.';return;
  }
  if(action!=='arrow'||!d.dragMm)take(e);
  if(e.repeat&&action!=='arrow')return;
  try{command(e,model,usable?hit:null,action,delta);}
  catch(error){ui.output.textContent=error.message;}
  if(action==='arrow')take(e);
 },true);
 ui.dialog.addEventListener('close',()=>{ui.partClip=null;group.clear();});
 return {modelPick,selected,label:hit=>labelFor(ui,sheetKey(ui.fields,hit.dataset))};
}
