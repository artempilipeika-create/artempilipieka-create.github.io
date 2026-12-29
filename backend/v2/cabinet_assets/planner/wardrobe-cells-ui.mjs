import {wireSheetMouse} from './wardrobe-sheet-mouse.mjs';
import {sameRodCell} from './wardrobe-rods.mjs';
import {cellLockChoices,shelfInsertionChoices,showLockChoice} from './wardrobe-lock-choice.mjs';
import {applyDrawingLayers} from './wardrobe-drawing-layers.mjs';
import {prepareMove,moveConflict} from './wardrobe-move-guides.mjs';
import {changePartition} from './wardrobe-partition-ui.mjs';
import {nicheKeySettings,wireNicheCommands,drawingCommand,editingCommand,commandKey} from './wardrobe-commands.mjs';
import {panelEditor,nicheVolume} from './wardrobe-custom-panel.mjs';
import {wireOwnPanels} from './wardrobe-custom-commands.mjs';
import {mirrorOpening} from './panel-openings.mjs';
import {toggleWidthLock,widthLocked,copyShelf,pasteShelf,deleteShelf,shelfAddress,distributeShelves} from './wardrobe-cells.mjs';
import {extendShelf,wirePartition,preciseDrag} from './wardrobe-partition-ui.mjs';
import {editDimension,describe} from './drawing-editor.mjs';
import {evenOpenings,storedOpenings} from './opening-heights.mjs';
import {changeOpening,verifyOpening} from './cabinet-openings.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {hasPartition,setDresserWidth,syncDresser} from './dresser-layout.mjs';
import {cellGeometry,heightLimits,writeHeights,insertShelves,keysAfterInsertion,minimumClearWidth,resizeSections,setClearHeight,setClearWidth,toggleHeightLock} from './wardrobe-cells.mjs';
import {cellSlot,openingSlot,nicheSlot,sectionOf,splitAt} from './wardrobe-layout.mjs';
import {installBank} from './wardrobe-interior-ui.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';

const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
function button(text,run){
 const b=el('button',text);b.type='button';b.onclick=run;return b;
}
export function activeCell(ui){
 const section=ui.activeSection,level=ui.nicheIndex,zone=splitAt(ui.fields,section,level);
 const column=zone?Math.min(ui.column??0,(zone.columns?.length??2)-1):null;
 return {section,level,column,opening:Math.max(0,Math.min(ui.gapIndex??0,(zone?.columns?.[column]?.gaps.length??1)-1))};
}
function validateDrawing(f){
 const spec=wardrobeSpec(f.dresser?syncDresser(f):f);
 const built=buildCarcass(spec,{idPrefix:'measure-preview'});
 verifyOpening(built);
 return built;
}
function resolveCellLock(ui,cell,width,mm,adjustment=0,cancel){
 if(ui.isDesk||ui.isDresser)return false;
 const choices=cellLockChoices(ui.fields,cell,width,mm-adjustment,adjustment);
 return showLockChoice(ui,(width?'Ширина':'Высота')+' в свету '+mm+' мм затрагивает фиксацию',choices,{cancel:cancel??(()=>ui.draw())});
}
export function drawingCellEdit(ui,cell,width){
 const levels=ui.previewBuilt?.installedLevels;
 const raw=cellGeometry(ui.fields,cell);
 const shown=cellGeometry(ui.fields,cell,levels);
 const index=width?raw.widthIndex:raw.index;
 const values=width?shown.widths:shown.sizes;
 if(values.length<2)return false;
 const adjustment=width?0:values[index]-raw.sizes[index];
 return {value:values[index],width,locked:!width&&raw.locks.includes(index),
  ...(!ui.isDresser&&!ui.isDesk?{resolve:mm=>resolveCellLock(ui,cell,width,mm,adjustment)}:{}),
  preview(f,action,mm){
   const data=cellGeometry(f,cell);
   if(width)(f.dresser?setDresserWidth:setClearWidth)(f,f.dresser?cell.section:cell,mm);
   else if(f.dresser){
    const {section}=cell,b=f.dresser.bays[section];
    const plan=changeOpening(data,index,action,mm);
    const gaps=storedOpenings(plan.sizes,plan.locks).gaps;
    f.gapLocks??=f.sectionShelves.map(()=>[]);f.gapLocks[section]=plan.locks;
    f.topGaps??=Array(f.sections).fill(null);f.topGaps[section]=gaps.at(-1);
    if(hasPartition(b)){
     // Partition height also controls the drawer faces and can't be null.
     b.clearHeight=plan.sizes[0];
     if(gaps[0]==null)f.topGaps[section]=null;
    }
    const row=gaps.slice(hasPartition(b)?1:0,-1);
    if(row.some(g=>g!=null))b.shelfGaps=row;else delete b.shelfGaps;
   }else if(action==='lock')toggleHeightLock(f,cell);
   else if(action==='even'){
    const {sizes,column,locks}=data;
    const next=evenOpenings(sizes,locks);
    for(const [i,v] of next.entries())if(v!==sizes[i]&&f.drawerBanks?.[nicheSlot(cell.section,i)])throw Error('Закрепите размер ниши с шуфлядами.');
    writeHeights(f,cell.section,column,next,locks);
   }else setClearHeight(f,cell,mm-adjustment);
   const built=validateDrawing(f),newData=cellGeometry(f,cell,built.installedLevels);
   const next=width?newData.widths:newData.sizes;
   if(action==='resize'&&Math.abs(next[index]-mm)>.01)throw Error('Положение ограничено установленной фурнитурой.');
   return {message:describe(next),built,values:next,commit(){
    ui.fields=f;ui.changed(true);
    const preview=ui.isCoupe?ui.coupePreview:ui.cabinetPreview;
    preview?.choose('drawing');
   }};
  }};
}
export function editCellSize(ui,rect,cell,width){
 const edit=drawingCellEdit(ui,cell,width);
 if(!edit)return false;
 editDimension(ui,rect,edit);
 return true;
}
function change(ui,operation,after){
 try{
   const fields=structuredClone(ui.fields);
   operation(fields);wardrobeSpec(fields);
   ui.fields=fields;after?.();ui.changed(true);return true;
 }catch(error){ui.output.textContent=error.message;return false;}
}

export function sectionChoices(ui,parent){
 const choices=el('div');choices.className='assistant-cards section-count';choices.setAttribute('role','group');choices.setAttribute('aria-label','Деление корпуса');
 const warning=el('div');warning.className='section-warning';warning.hidden=true;
 for(const [i,name] of ['Одна секция','Две секции','Три секции','Четыре секции'].entries()){
   const n=i+1;
   const apply=()=>{
     const ok=change(ui,f=>resizeSections(f,n),()=>{
     ui.activeSection=Math.min(ui.activeSection,n-1);ui.nicheIndex=0;ui.gapIndex=0;ui.column=0;
       ui.shelfScopes={};ui.shelfDrafts={};
     });
     if(!ok){warning.textContent=ui.output.textContent;warning.hidden=false;}
   };
   const pick=button('',()=>{
     if(n===ui.fields.sections)return;
     if(ui.fields.rods?.some(r=>r.section>=n)||ui.fields.sectionShelves.slice(n).some(Boolean)||ui.fields.nicheSplits?.some(z=>z.section>=n)||ui.fields.drawerBanks?.some((b,slot)=>b&&sectionOf(slot)>=n)){
       warning.hidden=false;warning.replaceChildren(el('p','В удаляемых секциях есть наполнение.'),button('Убрать секции с наполнением',apply),button('Оставить',()=>{warning.hidden=true;}));
     }else apply();
   });
   const icon=el('span');icon.className='assistant-section-icon';icon.setAttribute('aria-hidden','true');
   for(let j=0;j<n;j++)icon.append(el('i'));
   pick.append(icon,el('span',name));pick.setAttribute('aria-pressed',String(n===ui.fields.sections));choices.append(pick);
 }
 parent.append(choices,warning);
}

function sizeField(ui,parent,{axis,cell,value,min,max,reason,near,adjustment=0,neighbor=null}){
 const width=axis==='width',label=width?'Ширина в свету, мм':'Высота в свету, мм';
 const box=el('div');box.className='cell-dimension';
 const wrap=el('label',label),input=el('input');
 const conflict=reason&&!ui.isDresser&&!ui.isDesk&&/фиксац|зафиксирован|свободными секциями/.test(reason);
 Object.assign(input,{type:'number',inputMode:'numeric',step:'1',min,max,value,readOnly:Boolean(reason&&!conflict)});input.dataset.cellSize=axis;input.setAttribute('aria-label',label);
 wrap.append(input);box.append(wrap);
 const note=el('small',reason||near||'');note.id='cell-size-'+axis+'-hint';input.setAttribute('aria-describedby',note.id);
 if(!reason||conflict){
   const allowed=()=>{
     if(adjustment&&input.validity.stepMismatch){
       const lo=min+Math.floor(input.valueAsNumber-min);
       if(lo>=min&&lo+1<=max)return 'Для этого стыка Gola ближайшие размеры — '+lo.toLocaleString('ru-RU')+' и '+(lo+1).toLocaleString('ru-RU')+' мм.';
     }
     return 'Допустимо от '+min.toLocaleString('ru-RU')+' до '+max.toLocaleString('ru-RU')+' мм с шагом 1 мм.';
   };
   const save=()=>{
     if(!Number.isFinite(input.valueAsNumber)||!input.validity.valid){note.textContent=allowed();return;}
     if(!change(ui,f=>(width?setClearWidth:setClearHeight)(f,cell,input.valueAsNumber-adjustment))){
       if(resolveCellLock(ui,cell,width,input.valueAsNumber,adjustment,()=>{
        input.value=value;note.textContent=reason||near||'';input.removeAttribute('aria-invalid');
       }))return;
       note.textContent=ui.output.textContent;input.setAttribute('aria-invalid','true');
     }
   };
   const apply=button('Применить',save);apply.setAttribute('aria-label','Применить '+(width?'ширину':'высоту'));
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};
   input.oninput=()=>{
     input.removeAttribute('aria-invalid');
     if(!input.value||!input.validity.valid){note.textContent=allowed();return;}
     note.textContent=near.replace(/[\d.]+ мм$/,String((neighbor??max+min-value)+value-input.valueAsNumber)+' мм');
   };
   box.append(apply);
 }
 box.append(note);parent.append(box);
}

export function cellControls(ui,parent){
 const cell=activeCell(ui),f=ui.fields,{section,level}=cell;
 let h,w;
 const widthCell=ui.wholeWidth?{...cell,column:null}:cell;
 try{h=heightLimits(f,cell);w=cellGeometry(f,widthCell);}catch(e){parent.append(el('p',e.message));return;}
 const {index,zone,column}=h,levels=ui.previewBuilt?.installedLevels;
 const sizes=levels?.size?cellGeometry(f,cell,levels).sizes:h.sizes;
 const adjustment=sizes[index]-h.sizes[index],neighbor=sizes[h.other];
 const min=h.min+Math.max(0,Math.ceil(-adjustment))+adjustment;
 const max=h.max+Math.min(0,Math.floor((neighbor??0)-(h.sizes[h.other]??0)))+adjustment;
 const box=el('fieldset');box.className='cell-editor';
 box.append(el('legend','Секция '+(section+1)+' · ниша '+(level+1)+(zone?.columns?.length>2?' · колонка '+(ui.column+1):zone?(ui.column===1?' · справа':' · слева'):'')+(column&&sizes.length>1?' · проём '+(index+1):'')));
 sizeField(ui,box,{axis:'height',cell,value:sizes[index],min,max,adjustment,neighbor,reason:h.reason,
   near:h.other>=0?'Соседний проём '+sizes[h.other]+' мм':''});
 if(sizes.length>1){
   const locked=h.locks.includes(index);
   const lock=button(locked?'Снять фиксацию высоты':'Зафиксировать высоту',()=>change(ui,next=>toggleHeightLock(next,cell)));
   lock.className='cell-lock';lock.setAttribute('aria-pressed',String(locked));box.append(lock);
 }
 const widths=w.widths,i=w.widthIndex,other=i<widths.length-1?i+1:i-1,minWidth=minimumClearWidth(f,w.local);
 sizeField(ui,box,{axis:'width',cell:widthCell,value:widths[i],min:minWidth,max:other<0?widths[i]:widths[i]+widths[other]-minWidth,
   reason:other<0?'Ширину задают боковины корпуса.':widthLocked(f,widthCell)?'Размер зафиксирован.':!w.local&&f.widthLocks?'Остаток распределяется между свободными секциями.':'',near:other<0?'':'Соседняя ширина '+widths[other]+' мм'});
 if(other>=0&&!ui.isDresser&&!ui.isDesk){
   const locked=widthLocked(f,widthCell);
   const lock=button(locked?'Снять фиксацию ширины':'Зафиксировать ширину',()=>change(ui,next=>toggleWidthLock(next,widthCell)));
   lock.className='cell-lock';lock.setAttribute('aria-pressed',String(locked));box.append(lock);
 }
 const bank=f.drawerBanks?.[cellSlot(f,cell)];
 if(column?bank?.columnOpening!==index:!zone&&!bank){
   const row=el('div');row.className='cell-insert';let count=1;
   const max=Math.min(10-sizes.length+1,Math.floor((sizes[index]-60)/(60+f.thickness)));
   if(max>0){
     ui.select(row,'Добавить полок в нишу',Array.from({length:max},(_,i)=>[i+1,String(i+1)]),1,v=>{count=Number(v);});
     row.append(button('Добавить полки',()=>{
       const amount=count;
       const remember=()=>{
        ui.sourceKeys=keysAfterInsertion(ui.sourceKeys,cell,amount);ui.shelfScopes={};ui.shelfDrafts={};
       };
       if(h.locks.includes(index)&&showLockChoice(ui,'Проём зафиксирован. Добавление полок · '+amount,
         shelfInsertionChoices(ui.fields,cell,amount),{commit:next=>{remember();ui.fields=next;ui.changed(true);}}))return;
       change(ui,next=>insertShelves(next,cell,amount),remember);
     }));
     box.append(row);
   }
 }
 if((!zone||column)&&!bank)box.append(button('Выбрать штангу',()=>{ui.interior='rod';ui.render();}));
 if(!zone&&!f.drawerBanks?.[nicheSlot(section,level)]){
   box.append(button('Добавить шуфляды',()=>installBank(ui,section,level)));
 }
 const divided=zone?.branches?.some(b=>b.parent==null&&b.column===cell.column&&b.opening===index);
 if(column&&divided&&!bank&&!zone.postStock)
   box.append(button('Шуфляды во вложенной нише',()=>{ui.interior='drawer';ui.render();}));
 if(column&&!bank&&!divided&&(zone.columns.length===2||f.bottomFit!=='none'))
   box.append(button('Шуфляды в выбранном проёме',()=>{ui.interior='drawer';ui.render();}));
 if(!zone)box.append(button('Разделить нишу перегородкой',()=>{ui.interior='split';ui.render();}));
 if(column&&bank?.columnOpening!==index&&f.bottomFit!=='none'&&!ui.isDresser&&!ui.isDesk&&!f.coupeMS161){
   const nested=zone.branches?.find(b=>b.parent==null&&b.column===cell.column&&b.opening===index);
   if(!nested)box.append(button('Перегородка только в этом проёме',()=>changePartition(ui,{section,level,
     branch:{add:true,column:cell.column,opening:index}})));
   else box.append(button('Настроить вложенные ниши',()=>{
     ui.interior='split';ui.render();
     const sub=ui.form.querySelector('[data-branch-controls]');
     if(sub){sub.open=true;sub.querySelector('[data-branch-index="'+nested.id+'"]').open=true;}
   }));
 }
 if(column&&index<sizes.length-1)box.append(button('Продлить полку через перегородку',()=>extendShelf(ui,cell)));
 if(!ui.isDresser&&!ui.isDesk&&(!zone||column)){
   const actions=el('details');actions.className='cell-shelf-actions';
   const hasShelf=index<sizes.length-1;
   actions.append(el('summary',hasShelf?'Полка над нишей':'Вставка полки'));
   actions.append(el('small','Shift + щелчок по полкам на чертеже выделяет их для распределения, копирования и удаления.'));
   if(hasShelf){
     actions.append(button('Копировать полку',()=>shelfAction(ui,'copy',cell)),button('Удалить полку',()=>shelfAction(ui,'remove',cell)));
     for(const [view,label] of [['lighting','Подсветка полки'],['machining','Обработка полки']])actions.append(button(label,()=>{
       ui.partKey=shelfAddress(f,cell);ui.cutDraft=null;ui.cutIndex=null;ui.lightIndex=0;
       if(view==='machining')ui.partFitOpen=ui.partKey;
       ui.view=view;ui.step=0;ui.render();
     }));
   }
   const paste=button('Вставить полку',()=>shelfAction(ui,'paste',cell));paste.disabled=!ui.shelfClip;
   paste.dataset.pasteShelf='';actions.append(paste);
   if(hasShelf||ui.shelfClip)box.append(actions);
   if(!ui.isCoupe){
     box.append(button('Добавить деталь',()=>executeNicheAction(ui,'custom')));
     nicheKeySettings(ui,box);
   }
 }
 parent.append(box);
}
function shelfAction(ui,action,cell,source=ui.shelfClip){
 if(ui.busy||ui.isDresser||ui.isDesk)return;
 if(action==='copy'){
   try{
    ui.shelfClip=copyShelf(ui.fields,cell,ui.sourceKeys);
    ui.ownClip=ui.partClip=null;
    ui.output.textContent='Полка скопирована. Выберите нишу и нажмите '+commandKey('paste')+'.';
    const b=ui.form.querySelector('[data-paste-shelf]');if(b)b.disabled=false;
   }catch(e){ui.output.textContent=e.message;}
   return;
 }
 let keys;
 change(ui,fields=>{
   keys=action==='remove'?deleteShelf(fields,cell,ui.sourceKeys):pasteShelf(fields,cell,source,ui.sourceKeys);
   validateDrawing(fields);
 },()=>{
   ui.sourceKeys=keys;ui.shelfScopes={};ui.shelfDrafts={};ui.activeSection=cell.section;
   ui.nicheIndex=cell.level;ui.column=cell.column??0;ui.gapIndex=cell.column==null?cell.level:cell.opening;
   ui.interior='cell';ui.output.textContent='';ui.chosenShelf=null;
 });
}

export function selectCell(ui,{section,level,column=0,opening=0},axis,wholeWidth=false){
 const preview=ui.isCoupe?ui.coupePreview:ui.cabinetPreview;
 const fromDrawing=ui.step<=1&&preview?.mode==='drawing';
 const keepPair=preview?.mode==='both';
 if(ui.step===1)ui.interior='cell';
 if(ui.dialog.hasAttribute('data-edit-expanded'))preview?.toggleFields?.(true);
 else ui.zoomDiagram(false);
 ui.activeSection=section;ui.nicheIndex=level;ui.column=column;ui.gapIndex=splitAt(ui.fields,section,level)?.columns?opening:level;
 ui.levelIndex=level;ui.shelfScopes[section]=String(level);ui.step=2;ui.view='sections';ui.wholeWidth=wholeWidth;
 if(!ui.pending)ui.output.textContent='';
 const rods=ui.fields.rods?.filter(r=>sameRodCell(r,activeCell(ui)))??[];
 const bank=ui.fields.drawerBanks?.[openingSlot(ui.fields,section,level,column,opening)];
 if(axis)ui.interior='cell';
 else if(bank?.columnOpening===opening||bank&&bank.columnOpening==null||ui.interior==='drawer'&&!splitAt(ui.fields,section,level)?.columns)ui.interior='drawer';
 else if(ui.interior!=='fitting')ui.interior=rods.length||ui.interior==='rod'?'rod':'cell';
 ui.render();
 // Selecting an opening in the elevation also enters the filling step.
 if(fromDrawing)preview.choose('drawing');
 if(keepPair)preview.choose('both');
 const field=ui.form.querySelector(axis?'[data-cell-size="'+axis+'"]':'.cell-editor legend, .niche-editor legend');
 if(axis){field?.focus({preventScroll:true});if(field&&!field.readOnly)field.select();}
 else if(field){field.tabIndex=-1;field.focus({preventScroll:true});}
 if(field&&matchMedia('(max-width:640px)').matches)field.scrollIntoView({block:'nearest'});
}

export function mirrorShelfProcessing(fields,key){
 const flip=row=>{
  if(row.start==null&&row.end==null)return row;
  const {start,end,...rest}=row;
  return {...rest,...(end!=null?{start:end}:{}),...(start!=null?{end:start}:{})};
 };
 if(![fields.machining,fields.cutouts,fields.lighting].some(map=>map?.[key]?.length))
   throw Error('У этой полки нет пазов, вырезов или подсветки для отражения.');
 if(fields.machining?.[key])fields.machining[key]=fields.machining[key].map(row=>
   row.edge==='y0'||row.edge==='y1'?{...row,edge:row.edge==='y0'?'y1':'y0'}:flip(row));
 if(fields.cutouts?.[key])fields.cutouts[key]=fields.cutouts[key].map(op=>mirrorOpening(op,'Y'));
 if(fields.lighting?.[key]){
   if(fields.lighting[key].some(row=>row.niche))throw Error('Для подсветки с привязкой к нише выберите другую нишу вручную.');
   fields.lighting[key]=fields.lighting[key].map(flip);
 }
}
export function executeNicheAction(ui,key,shelf){
 const invalid=ui.form.querySelector('input:invalid');
 if(invalid){invalid.reportValidity();return;}
 // A full shelf over a split niche is distinct from the first shelf inside
 // its left column. Keep the SVG address through the form redraw.
 const cell=shelf?drawingShelf(shelf):activeCell(ui),{section,level,column}=cell;
 if(shelf)ui.chosenShelf=shelfAddress(ui.fields,cell);
 const f=ui.fields,zone=splitAt(f,section,level),bank=f.drawerBanks?.[cellSlot(f,cell)];
 const show=part=>{ui.interior=part;ui.render();};
 if(key==='custom'){
   try{panelEditor(ui,cell,wardrobeSpec(f),fn=>change(ui,next=>{fn(next);validateDrawing(next);}));}
   catch(error){ui.output.textContent=error.message;}
 }else if(key==='mirror'){
   change(ui,next=>{mirrorShelfProcessing(next,shelfAddress(f,cell));validateDrawing(next);});
 }else if(['isolate','hide','showAll'].includes(key)){
   ui.shelfVisibility(key,[shelfAddress(f,cell)]);
 }else if(key==='shelf'){
   if(!ui.form.querySelector('.cell-insert')){show('shelf');return;}
   change(ui,next=>{insertShelves(next,cell,1);validateDrawing(next);},()=>{
     ui.sourceKeys=keysAfterInsertion(ui.sourceKeys,cell,1);ui.shelfScopes={};ui.shelfDrafts={};ui.chosenShelf=null;
   });
 }else if(key==='split'&&!bank&&!zone)changePartition(ui,{section,level,through:level});
 else if(key==='split'||key==='editSplit')show('split');
 else if(key==='drawer'&&!zone&&!bank)installBank(ui,section,level);
 else if(['rod','drawer','fitting'].includes(key))show(key);
 else if(key==='front')ui.go(3);
 else if(key==='lighting'||key==='machining'){
   const chosen=ui.chosenShelf===shelfAddress(f,cell);
   ui.partKey=chosen?ui.chosenShelf:null;ui.cutDraft=null;ui.cutIndex=null;ui.lightIndex=0;
   ui.step=0;ui.view=key;ui.render();
 }else if(key==='editWidth'||key==='editHeight'){
   if(shelf&&ui.chosenShelf!==shelfAddress(f,activeCell(ui))){
    const target=[...ui.drawing.querySelectorAll('[data-shelf-index]')].find(n=>shelfAddress(f,drawingShelf(n.dataset))===ui.chosenShelf);
    if(target)editCellSize(ui,target.getBoundingClientRect(),cell,false);
    return;
   }
   const field=ui.form.querySelector('[data-cell-size="'+(key==='editWidth'?'width':'height')+'"]');
   field?.focus();field?.select();
 }else if(key==='lock'){
   change(ui,next=>toggleHeightLock(next,cell));
 }else if(key==='duplicate'){
   try{shelfAction(ui,'paste',cell,copyShelf(f,cell,ui.sourceKeys));}
   catch(error){ui.output.textContent=error.message;}
 }else if(['copy','paste','remove'].includes(key))shelfAction(ui,key,cell);
}
const drawingShelf=d=>({section:Number(d.section),level:Number(d.niche??d.shelfIndex),column:d.column==null?null:Number(d.column),opening:Number(d.opening??0)});
function multiSelection(ui){
 const root=ui.drawing;
 const selected=new Map();
 let toolbar,fields;
 function clear(){
   for(const node of root.querySelectorAll('[data-multi-shelf]'))node.removeAttribute('data-multi-shelf');
   toolbar?.remove();toolbar=null;selected.clear();fields=null;
 }
 const cells=()=>[...selected.values()].sort((a,b)=>a.section-b.section||a.level-b.level||(a.column??-1)-(b.column??-1)||a.opening-b.opening);
 const clips=()=>cells().map(c=>copyShelf(ui.fields,c,ui.sourceKeys));
 function act(key){
   if(fields!==ui.fields||!selected.size||!toolbar?.isConnected||ui.busy)return;
   try{
     if(key==='copy'){
       ui.shelfClip=clips();
       ui.ownClip=ui.partClip=null;
       ui.output.textContent='Скопировано полок · '+selected.size+'. Выберите нишу и нажмите '+commandKey('paste')+'.';
       const paste=ui.form.querySelector('[data-paste-shelf]');if(paste)paste.disabled=false;
       clear();return;
     }
     let keys=ui.sourceKeys;
     const group=cells();
     change(ui,next=>{
       if(key==='duplicate'){
        const copies=clips();
        for(let i=group.length-1;i>=0;i--)keys=pasteShelf(next,group[i],copies[i],keys);
       }
       else if(key==='remove')for(const c of group.slice().reverse())keys=deleteShelf(next,c,keys);
       else distributeShelves(next,group);
       validateDrawing(next);
     },()=>{
       clear();ui.chosenShelf=null;ui.sourceKeys=keys;ui.shelfScopes={};ui.shelfDrafts={};ui.output.textContent='';
       if(key==='remove'){ui.nicheIndex=0;ui.column=0;ui.gapIndex=0;ui.interior='cell';}
     });
   }catch(error){ui.output.textContent=error.message;}
 }
 function active(){
   if(selected.size&&(ui.fields!==fields||!toolbar?.isConnected))clear();
   return selected.size>0;
 }
 function pick(cell){
   const group=active();
   if(!group){
     fields=ui.fields;
     if(ui.chosenShelf&&ui.chosenShelf!==shelfAddress(fields,cell)){
       const first=[...root.querySelectorAll('[data-shelf-index]')].map(n=>drawingShelf(n.dataset))
        .find(c=>shelfAddress(fields,c)===ui.chosenShelf);
       if(first)selected.set(ui.chosenShelf,first);
     }
   }
   ui.chosenShelf=null;
   const id=shelfAddress(fields,cell);
   if(selected.has(id))selected.delete(id);else selected.set(id,cell);
   if(!selected.size){clear();return;}
   if(!toolbar){
     toolbar=el('fieldset');toolbar.className='cell-editor';toolbar.tabIndex=-1;
     toolbar.append(el('legend'),button('Распределить равномерно',()=>act('even')),
       button('Скопировать выделенные полки',()=>act('copy')),button('Дублировать в нижней выбранной нише',()=>act('duplicate')),
       button('Удалить выделенные полки',()=>act('remove')),button('Снять выделение',clear));
     ui.form.prepend(toolbar);
   }
   toolbar.firstChild.textContent='Выбрано полок · '+selected.size;
   for(const node of root.querySelectorAll('[data-shelf-index]'))node.toggleAttribute('data-multi-shelf',selected.has(shelfAddress(fields,drawingShelf(node.dataset))));
   toolbar.focus({preventScroll:true});toolbar.scrollIntoView({block:'nearest'});
 }
 return {clear,active,pick,act,keys:()=>[...selected.keys()],clip:cell=>active()&&selected.has(shelfAddress(ui.fields,cell))?clips():copyShelf(ui.fields,cell,ui.sourceKeys)};
}
const maps=['machining','cutouts','lighting'];
export function copyBoardProcessing(fields,key,item){
 const payload={};
 for(const map of maps){
  const rows=fields[map]?.[key];
  if(rows?.length)payload[map]=structuredClone(rows);
 }
 if(!Object.keys(payload).length)throw Error('Для этой детали нет индивидуальных операций.');
 if(payload.lighting?.some(op=>op.niche))throw Error('Подсветка относится к конкретной нише. Настройте её в другой нише вручную.');
 return {key,payload,axis:item.blank_axis,width:item.blank_width_mm,length:item.blank_length_mm,thickness:item.blank_thickness_mm};
}
export function pasteBoardProcessing(fields,key,item,clip){
 if(!clip||clip.key===key)throw Error('Выберите другую деталь.');
 if(clip.axis!==item.blank_axis||clip.thickness!==item.blank_thickness_mm||
    clip.length!==item.blank_length_mm||clip.width!==item.blank_width_mm)
   throw Error('Для переноса обработки выберите деталь той же ориентации, толщины и размера.');
 if(maps.some(m=>fields[m]?.[key]?.length)||item.blank_cutouts?.length||item.blank_machining?.length||
    item.blank_ceiling_step||item.blank_plinth_notch||item.blank_vent)
  throw Error('На детали уже есть обработка. Прежние операции сохранены.');
 for(const [name,ops] of Object.entries(clip.payload))(fields[name]??={})[key]=structuredClone(ops);
}
export function wireCellDrag(ui){
 wirePartition(ui);
 wireNicheCommands(ui,{
   select(cell,shelf,post){
     const globalWidth=!!post&&!post.local;
     selectCell(ui,cell,post?'width':'height',globalWidth);
     ui.chosenShelf=shelf?shelfAddress(ui.fields,activeCell(ui)):null;
   },
   widthLocked(cell){try{return widthLocked(ui.fields,cell);}catch{return null;}},
   shelfBoard:d=>shelfAddress(ui.fields,drawingShelf(d)),
   lockWidth:cell=>change(ui,next=>toggleWidthLock(next,cell)),
   run:(key,shelf)=>executeNicheAction(ui,key,shelf)
 });
 const root=ui.drawing,group=multiSelection(ui);let drag=null;
 const ownApply=ui.changeDrawing=fn=>change(ui,next=>{fn(next);validateDrawing(next);});
 let processing;
 ui.dialog.addEventListener('close',()=>{processing=null;});
 ui.boardProcessingMenu=(key,add)=>{
  const item=ui.previewBuilt?.parts.find(p=>p.key===key)?.item;
  if(!item||item.blank_thickness_mm<10||!(/^(left|right|top|bottom|divider-\d+|niche-\d+-\d+(?:-\d+)?-divider|shelf-\d+-\d+)$/.test(key)))return;
  if(maps.some(m=>ui.fields[m]?.[key]?.length)){
   add('Копировать обработку',()=>{
    try{processing=copyBoardProcessing(ui.fields,key,item);ui.output.textContent='Обработка скопирована. Выберите другую деталь того же размера.';}
    catch(e){processing=null;ui.output.textContent=e.message;}
   });
   if(item.blank_axis==='side'||item.blank_axis==='horizontal')
    add(item.blank_axis==='side'?'Отразить обработку по высоте':'Отразить обработку по ширине',()=>ownApply(next=>mirrorShelfProcessing(next,key)));
  }
  if(processing&&processing.key!==key)add('Вставить обработку',()=>ownApply(next=>pasteBoardProcessing(next,key,item,processing)));
 };
 wireOwnPanels(ui,{apply:ownApply,validate:validateDrawing,active:()=>activeCell(ui),
   volume:p=>nicheVolume(wardrobeSpec(ui.fields),p,ui.previewBuilt?.installedLevels),
   mirror:(f,key)=>mirrorShelfProcessing(f,key),
   clearShelves:()=>{group.clear();ui.chosenShelf=null;},
   edit:(p,quiet)=>{if(p)panelEditor(ui,p,wardrobeSpec(ui.fields),ownApply,p,quiet);}
 });
 let hidden=new Set(),isolated=null,owner;
 function visibility(){
   if(owner!==ui.fields){
    if(hidden.size||isolated){
     const ins=ui.cabinetPreview?.inspection;
     if(ins){ins.suppressed.clear();ins.only=ins.onlyGroup=null;ui.livePreview?.invalidate();}
    }
    hidden.clear();isolated=null;owner=ui.fields;
   }
   if(!owner)return;
   const inspection=ui.cabinetPreview?.inspection;
   applyDrawingLayers(root,{hidden:inspection?.hidden??new Set(),suppressed:hidden,only:isolated},
    d=>shelfAddress(ui.fields,drawingShelf(d)));
 }
 ui.refreshDrawingLayers=visibility;
 const observer=new MutationObserver(visibility);observer.observe(root,{childList:true});
 ui.dialog.addEventListener('close',()=>{hidden.clear();isolated=null;owner=null;});
 ui.shelfVisibility=(action,ids)=>{
   owner=ui.fields;
   if(action==='showAll'){hidden.clear();isolated=null;}
   else if(action==='isolate'){isolated=new Set(ids);hidden.clear();}
   else for(const id of ids)hidden.add(id);
   const stage=ui.cabinetPreview,ins=stage?.inspection;
   if(ins){
    if(action==='showAll'||action==='isolate'){
     ins.hidden.clear();stage.visuals.removeAttribute('data-no-measures');
     if(ui.livePreview)ui.livePreview.facesHidden=false;
    }
    ins.suppressed=new Set(hidden);ins.only=isolated?.size===1?[...isolated][0]:null;
    ins.onlyGroup=isolated?.size>1?new Set(isolated):null;
    ui.livePreview?.invalidate?.();
   }
   visibility();
   if(action!=='reset')ui.output.textContent=action==='showAll'?'Все детали показаны.':'Видимость изменена на чертеже. Shift + клавиша скрытия показывает всё.';
 };
 ui.resetDrawingLayers=()=>{hidden.clear();isolated=null;visibility();};
 const targets=()=>[...root.querySelectorAll('[data-shelf-index]')].filter(n=>n.getAttribute('visibility')!=='hidden');
 function mark(nodes,extend=false){
   if(!extend){group.clear();ui.chosenShelf=null;}
   for(const node of nodes){
    const cell=drawingShelf(node.dataset);
    if(!group.keys().includes(shelfAddress(ui.fields,cell)))group.pick(cell);
   }
 }
 ui.shelfGroup={...group,all:()=>mark(targets())};
 let region=null;
 root.addEventListener('pointerdown',e=>{
   if(e.button!==0||ui.step!==2||ui.view!=='sections'||ui.busy||ui.isDresser||ui.isDesk||drag||region||!e.target.closest('.niche-target')||e.target.closest('[data-drag-mm]'))return;
   region={id:e.pointerId,x:e.clientX,y:e.clientY,extend:e.shiftKey};
 });
 root.addEventListener('pointermove',e=>{
   if(!region||e.pointerId!==region.id||!(e.buttons&1))return;
   if(!region.box&&Math.hypot(e.clientX-region.x,e.clientY-region.y)<6)return;
   if(!region.box){
    const box=el('div');box.className='mf-shelf-marquee';ui.dialog.append(box);
    region.box=box;root.setPointerCapture(region.id);
   }
   Object.assign(region.box.style,{left:Math.min(e.clientX,region.x)+'px',top:Math.min(e.clientY,region.y)+'px',
    width:Math.abs(e.clientX-region.x)+'px',height:Math.abs(e.clientY-region.y)+'px'});
 });
 const endRegion=e=>{
   if(!region||e.pointerId!==region.id)return;
   const {box,extend}=region;region=null;if(!box)return;
   const a=box.getBoundingClientRect();box.remove();
   if(e.type!=='pointerup')return;
   const selected=targets().filter(node=>{
    const b=node.getBoundingClientRect(),cy=b.top+b.height/2;
    return b.right>=a.left&&b.left<=a.right&&cy>=a.top&&cy<=a.bottom;
   });
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   if(selected.length)mark(selected,extend);
 };
 ui.dialog.addEventListener('pointerup',endRegion,true);
 ui.dialog.addEventListener('pointercancel',endRegion,true);
 root.addEventListener('pointerleave',()=>{if(!region?.box)region=null;});
 ui.dialog.addEventListener('close',()=>{region?.box?.remove();region=null;});
 root.addEventListener('click',e=>{
   const hit=e.target.closest('[data-shelf-index]'),d=hit?.dataset;
   if(ui.suppressDiagramClick)return;
   if(hit&&e.shiftKey&&ui.step===2&&ui.view==='sections'&&!ui.busy&&!ui.isDesk&&!ui.isDresser){
     e.preventDefault();e.stopImmediatePropagation();group.pick(drawingShelf(d));return;
   }
   group.clear();
   ui.chosenShelf=hit?shelfAddress(ui.fields,drawingShelf(d)):null;
 },true);
 ui.dialog.addEventListener('keydown',e=>{
   if(ui.sheetActions||ui.busy||ui.isDesk||ui.isDresser||ui.step!==2||ui.view!=='sections'||e.altKey||e.defaultPrevented||
       e.target.closest('.mf-niche-popup'))return;
   const cmd=e.ctrlKey||e.metaKey,edit=editingCommand(e);
   const selected=ui.chosenShelf&&ui.chosenShelf===shelfAddress(ui.fields,activeCell(ui));
   const typing=e.target.closest('input,textarea,select,[contenteditable=true]');
   if(!typing&&!drag&&!ui.pending&&!ui.isCoupe&&!e.isComposing&&!ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.drawing-editor')){
     const command=drawingCommand(e);
     const take=()=>{e.preventDefault();e.stopPropagation();};
     if(edit==='all'&&targets().length){take();mark(targets());return;}
     if(command==='fit'||command==='view'){
       if(e.code==='Space'&&e.target.closest('button,summary,[role=button]'))return;
       take();if(e.repeat)return;
       if(command==='fit'){ui.zoomDiagram(false);ui.render();ui.cabinetPreview.choose('drawing');}
       else ui.cabinetPreview.choose(ui.cabinetPreview.mode==='drawing'?'model':'drawing',true);
       return;
     }
     if(command==='hide'&&(selected||group.active())||command==='showAll'){
       take();if(!e.repeat)ui.shelfVisibility(command,group.active()?group.keys():[ui.chosenShelf]);return;
     }
     if(command==='lock'&&ui.interior==='cell'||command==='mirror'&&selected){
       take();if(!e.repeat)executeNicheAction(ui,command);return;
     }
     if(!cmd&&selected&&['ArrowUp','ArrowDown'].includes(e.key)){
       take();
       const cell=activeCell(ui),delta=(e.shiftKey?10:1)*(e.key==='ArrowUp'?1:-1);
       change(ui,next=>{const g=heightLimits(next,cell);setClearHeight(next,cell,g.sizes[g.index]+delta);validateDrawing(next);});
       return;
     }
   }
   if(!typing&&group.active()){
     const command=e.key==='Escape'?'clear':['copy','duplicate','remove'].includes(edit)?edit:null;
     if(command){
       e.preventDefault();e.stopPropagation();
       if(!e.repeat){if(command==='clear')group.clear();else group.act(command);}
       return;
     }
   }
   if(selected&&edit==='duplicate'&&!ui.isCoupe&&!typing){
     e.preventDefault();e.stopPropagation();
     if(!e.repeat)executeNicheAction(ui,'duplicate');
     return;
   }
   if(typing)return;
   const action=edit==='paste'&&ui.shelfClip?'paste':selected&&['copy','remove'].includes(edit)?edit:null;
   if(!action)return;
   e.preventDefault();e.stopPropagation();
   if(!e.repeat)shelfAction(ui,action,activeCell(ui));
 });
 const handleCell=d=>({section:Number(d.section),level:Number(d.niche??d.shelfIndex??0),
   column:d.column==null?null:Number(d.column),opening:Number(d.opening??0)});
 // Only consume arrow keys on the focused drawing handle. Never borrow a
 // stale selection from another section, an editor, or a hidden layer.
 ui.nudgeCell=(target,event,restore=true)=>{
   if(!target||target.closest('[visibility="hidden"]')||drag||ui.busy||ui.isDesk||ui.isDresser||
      ui.step!==2||ui.view!=='sections'||ui.pending||event.ctrlKey||event.metaKey||event.defaultPrevented||
      event.isComposing||ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.drawing-editor'))return;
   const d=target.dataset,width=d.dragMm==='width',cell=handleCell(d);
   if(!(width?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']).includes(event.key))return;
   event.preventDefault();event.stopPropagation();
   if(event.altKey){ui.output.textContent='Для полок и перегородок используйте целые миллиметры.';return;}
   const delta=(event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:1)*(event.shiftKey?10:1);
   try{
    const raw=cellGeometry(ui.fields,cell),value=width?raw.widths[raw.widthIndex]:raw.sizes[raw.index];
    const shown=width?value:cellGeometry(ui.fields,cell,ui.previewBuilt?.installedLevels).sizes[raw.index];
    if(!change(ui,f=>trial(f,{cell,width,value,typed:true},delta))){
     resolveCellLock(ui,cell,width,shown+delta,shown-value);return;
    }
    const restored=[...root.querySelectorAll('[data-drag-mm]')].find(n=>
     ['dragMm','section','column','niche','opening','shelfIndex'].every(key=>n.dataset[key]===d[key]));
    if(restore)restored?.focus({preventScroll:true});
    ui.description.textContent=(width?'Ширина':'Высота')+' в свету · '+(shown+delta)+' мм';
   }catch(error){ui.output.textContent=error.message;}
 };
 root.addEventListener('keydown',event=>ui.nudgeCell(event.target.closest('[data-drag-mm]'),event));
 ui.clearSheetGuide=wireSheetMouse(ui,start);
 root.addEventListener('pointerdown',event=>start(event,event.target.closest('[data-drag-mm]')));
 function start(event,target,picked=target){
   if(!target||ui.busy||event.button!==0||drag)return;
   const d=target.dataset,svg=target.ownerSVGElement,matrix=svg.getScreenCTM();
   if(!matrix)return;
   const cell=handleCell(d);
   const width=d.dragMm==='width';
   try{
     const g=width?cellGeometry(ui.fields,cell):heightLimits(ui.fields,cell);
     const copy=!width&&(event.ctrlKey||event.metaKey)&&!ui.isDesk&&!ui.isDresser;
     if(!width&&g.reason&&!copy&&(!g.locks.some(k=>k===g.index||k===g.other)||ui.isDesk||ui.isDresser))return;
     const value=width?g.widths[g.widthIndex]:g.sizes[g.index];
     const scale=Number(d.scale)*(width?matrix.a:matrix.d);
     picked.setPointerCapture(event.pointerId);
     const shown=width?value:cellGeometry(ui.fields,cell,ui.previewBuilt?.installedLevels).sizes[g.index];
     drag={cell,width,value,shown,scale,start:width?event.clientX:event.clientY,id:event.pointerId,target,moved:false,delta:0,startX:event.clientX,rect:target.getBoundingClientRect(),edge:picked===target?null:picked};
     if(copy){drag.clip=group.clip(cell);drag.through=true;}
     else prepareMove(ui,drag,g);
     preciseDrag(ui,drag,preview,finish);
   }catch(error){
     drag?.cleanup?.();drag=null;
     if(picked.hasPointerCapture(event.pointerId))picked.releasePointerCapture(event.pointerId);
     ui.output.textContent=error.message;
   }
 }
 root.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   const delta=(drag.width?event.clientX:event.clientY)-drag.start;
   const dx=event.clientX-drag.startX,c=drag.cell.column;
   if(drag.clip){
     if(Math.hypot(dx,delta)<4)return;
     const k=Number(drag.target.dataset.scale)/drag.scale;
     drag.target.setAttribute('transform','translate('+(dx*k)+' '+(delta*k)+')');
     drag.moved=true;drag.target.classList.add('moving');ui.description.textContent='Отпустите над нишей, чтобы вставить копию полки.';return;
   }
   if(!drag.width&&c!=null&&Math.abs(dx)>Math.max(Math.abs(delta),6)){
     drag.through=c===0?event.clientX>drag.rect.right:event.clientX<drag.rect.left;
     if(drag.through){
       drag.moved=true;drag.target.classList.add('moving');
       ui.description.textContent='Отпустите полку и выберите, какую часть перегородки оставить.';return;
     }
   }
   drag.through=false;
   if(!drag.moved&&Math.abs(delta)<3)return;
   if(!drag.moved){root.setPointerCapture(event.pointerId);drag.moved=true;}
   drag.move((drag.width?delta:-delta)/drag.scale,event.altKey);
 });
 function preview(delta,free){
   const current=drag;
   return current.update(delta,free,d=>trial(structuredClone(ui.fields),current,d));
 }
 function trial(f,{width,cell,value,typed},delta){
   (width?setClearWidth:setClearHeight)(f,cell,value+delta);
   const built=validateDrawing(f);
   if(typed){
     const position=(fields,levels)=>{
       const g=cellGeometry(fields,cell,levels);
       return width?g.widths[g.widthIndex]:g.rooms[g.index].top;
     };
     const moved=position(f,built.installedLevels)-position(ui.fields,ui.previewBuilt?.installedLevels);
     if(Math.abs(moved-delta)>.01)throw Error('Фурнитура не позволяет переместить деталь точно на заданное расстояние.');
   }
 }
 function finish(event,cancel){
   if(!drag||event.pointerId!==drag.id)return;
   const current=drag,{cell,width,delta,moved,target,through,clip,stop,invalid}=current;
   current.cleanup?.();drag=null;
   stop?.();
   if(!moved)return;
   target.removeAttribute('transform');target.classList.remove('moving');
   if(root.hasPointerCapture(event.pointerId))root.releasePointerCapture(event.pointerId);
   if(cancel||invalid){ui.draw();return;}
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   if(through&&!clip){extendShelf(ui,cell);return;}
   if(clip){
     const hit=document.elementsFromPoint(event.clientX,event.clientY).map(n=>n.closest('.niche-target')).find(n=>n&&root.contains(n));
     if(!hit){ui.draw();return;}
     const d=hit.dataset;
     shelfAction(ui,'paste',{section:Number(d.section),level:Number(d.niche),column:d.column==null?null:Number(d.column),opening:Number(d.opening??0)},clip);
     return;
   }
   const apply=d=>{
    if(change(ui,f=>trial(f,current,d))){
     selectCell(ui,{...cell,column:cell.column??0},width?'width':'height',width&&cell.column==null);return true;
    }
    return false;
   };
   if(!apply(delta)){
    const reason=ui.output.textContent;
    if(current.bounds.locked&&resolveCellLock(ui,cell,width,current.shown+delta,current.shown-current.value))return;
    ui.draw();moveConflict(ui,current,reason,d=>trial(structuredClone(ui.fields),current,d),apply);
   }
 }
 root.addEventListener('pointerup',e=>finish(e,false));root.addEventListener('pointercancel',e=>finish(e,true));
}
