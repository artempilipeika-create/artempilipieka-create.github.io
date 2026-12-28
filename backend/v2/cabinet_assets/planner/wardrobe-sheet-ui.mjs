import {bankColumn,sectionOf,levelOf,nicheSlot,splitAt} from './wardrobe-layout.mjs';
import {bankCell,checkedBank,destinations,cellTitle} from './wardrobe-bank-move.mjs';
import {installBank,swapDrawerFaces,reshapeDrawerBand,resizeDrawerFace} from './wardrobe-interior-ui.mjs';
import {changePartition,choose,stepDistance} from './wardrobe-partition-ui.mjs';
import {shelfInfo,setSheetFixing,widenSheetRow,moveSheetRow} from './wardrobe-sheet-model.mjs';
import {insertShelves,keysAfterInsertion} from './wardrobe-cells.mjs';
import {joinDrawer,drawerReturn,restoreDrawer} from './wardrobe-drawer-return.mjs';
import {jointPhotos} from './hardware-photos.mjs';
import {fixedMethod} from './case-fasteners.mjs';
import {footHeight} from './plinth-options.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {placeSheetRod} from './wardrobe-rods-ui.mjs';
import {rodLabel} from './wardrobe-rods.mjs';
import rodPhotos from './rod-photos/sources.json' with {type:'json'};
import {fittingCatalogue} from './wardrobe-fittings.mjs';
import {editingCommand} from './wardrobe-commands.mjs';
import {deleteSheetPart,selectSheetPart} from './wardrobe-sheet-selection.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(title,fn){
 const b=element('button',title);b.type='button';b.onclick=fn;return b;
}
const address=d=>({section:Number(d.section),level:Number(d.niche??d.shelfIndex),column:d.column==null?null:Number(d.column),opening:Number(d.opening??0)});
const slotOf=cell=>nicheSlot(cell.section,cell.level,cell.column??0);

export function wireSheet(ui){
 const root=ui.drawing;
 let panel,drag,selected;
 function close(){
  panel?.remove();panel=null;selected?.removeAttribute('data-sheet-picked');selected=null;
  if(ui.sheetActions)ui.chosenShelf=null;
 }
 ui.dismissSheet=()=>{if(selected&&!selected.isConnected)close();};
 ui.dialog.addEventListener('close',close);
 ui.dialog.addEventListener('pointerdown',e=>{if(selected&&!panel?.contains(e.target))close();},true);
 root.addEventListener('wheel',close,{passive:true});
 ui.dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(selected||drag)){
   e.preventDefault();e.stopImmediatePropagation();
   if(drag)finish({pointerId:drag.id,type:'pointercancel'});
   close();return;
  }
  if(!ui.sheetActions||!selected?.isConnected||!selected.getClientRects().length||ui.pending||ui.busy||drag||
    e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),.mf-niche-popup')||
    ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.drawing-editor,.moving')||
    editingCommand(e)!=='remove'||selected.dataset.sheetAdd!=null)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  const hit=selected;close();
  attempt(()=>deleteSheetPart(ui,hit,apply));
  // The selected SVG node was replaced. Keep keyboard undo in this dialog.
  if(!ui.dialog.querySelector('dialog[open],.partition-choice')){
   root.tabIndex=-1;root.focus({preventScroll:true});
  }
 },true);
 function pick(hit){
  close();selected=hit;
  if(hit){hit.dataset.sheetPicked='';hit.focus({preventScroll:true});}
 }
 function pop(hit,title){
  pick(hit);
  const box=panel=element('div');box.className='mf-sheet-popup';
  box.setAttribute('role','group');box.setAttribute('aria-label',title);
  const x=button('×',close);x.setAttribute('aria-label','Закрыть подсказку');
  const head=element('div');head.className='mf-popup-head';head.append(element('strong',title),x);box.append(head);
  const parent=root.parentElement;parent.append(box);
  const anchor=hit.getBoundingClientRect();
  const place=()=>{
   if(!box.isConnected)return;
   const area=root.getBoundingClientRect(),at=parent.getBoundingClientRect();
   const w=box.offsetWidth,h=box.offsetHeight,center=anchor.x+anchor.width/2;
   const top=anchor.bottom+h+15<area.bottom?anchor.bottom+8:anchor.top-h-8;
   box.style.left=(Math.max(area.left+4,Math.min(area.right-w-4,center-w/2))-at.left+parent.scrollLeft)+'px';
   box.style.top=(Math.max(area.top+3,Math.min(area.bottom-h-3,top))-at.top+parent.scrollTop)+'px';
  };
  queueMicrotask(place);
  return box;
 }
 function select(cell,part){
  ui.step=2;ui.view='sections';ui.interior=part;ui.activeSection=cell.section;
  ui.nicheIndex=cell.level;ui.column=cell.column??0;ui.gapIndex=cell.column==null?cell.level:cell.opening;
  ui.levelIndex=cell.level;ui.wholeWidth=false;ui.hardwareBridge=null;
 }
 function apply(result,cell,part,index=0){
  close();ui.fields=result.fields;ui.sourceKeys=result.keys;
  select(cell,part);ui.shelfScopes={};ui.shelfDrafts={};ui.chosenShelf=null;
  ui.activeDrawer=part==='drawer'?{slot:slotOf(cell),index}:null;
  ui.output.textContent='';ui.changed(true);
 }
 function attempt(fn){
  try{fn();}
  catch(e){close();ui.output.textContent=e.message;choose(ui,e.message,[]);}
 }
 function addMenu(hit){
  const cell=address(hit.dataset),{section,level,column,opening}=cell;
  const box=pop(hit,'Добавить в нишу');
  const list=element('div');box.append(list);
  const action=(title,fn)=>list.append(button(title,()=>attempt(()=>{
   if(ui.busy)return;close();select(cell,'cell');fn();
  })));
  action('Перегородка',()=>changePartition(ui,{section,level,...(column==null?{through:level}:{branch:{add:true,column,opening}})}));
  list.append(button('Штанга',()=>rodMenu(hit,cell)));
  action('Шуфляда',()=>{
   const before=ui.fields;
   installBank(ui,section,level,null,false,'internal',{count:1,...(column==null?{}:{column,opening})});
   if(before===ui.fields&&ui.output.textContent)choose(ui,ui.output.textContent,[]);
   else{ui.activeDrawer={slot:slotOf(cell),index:0};ui.draw();}
  });
  action('Полка',()=>{
   const f=structuredClone(ui.fields);insertShelves(f,cell,1);checkedBank(f);
   apply({fields:f,keys:keysAfterInsertion(ui.sourceKeys,cell,1)},cell,'shelf');
  });
 }
 function rodMenu(hit,cell){
  const box=pop(hit,'Штанга в нишу'),list=element('div');box.append(list);
  for(const key of ['22109','57975','113750-side','113673-side']){
   const product=fittingCatalogue[key];
   if(!product&&key.includes('-'))continue;
   const b=button('',()=>attempt(()=>{
    if(ui.busy)return;
    const fields=structuredClone(ui.fields);
    const item=placeSheetRod(fields,cell,key,ui.previewBuilt);
    checkedBank(fields);
    ui.rodId=product?null:item.id;ui.rodFamily=product?'fame':'classic';
    ui.fameId=product?item.id:undefined;ui.fameMount=product?.mount??null;ui.replaceRodId=null;
    apply({fields,keys:ui.sourceKeys},cell,'rod');
    pick(root.querySelector(product?'[data-fitting-id="'+item.id+'"]':'[data-rod-id="'+item.id+'"]'));
   }));
   const img=element('img');img.alt='';
   img.src='/account/planner/'+(product?'wardrobe-fitting-photos/'+product.photo+'.webp':'rod-photos/'+rodPhotos[key].file);
   const label=product?product.name.split(' · ')[0].replace('Штанга ',''):rodLabel(key);
   b.append(img,element('span',label),element('small','AKS '+(product?.article??key)));
   b.dataset.sheetRod=key;list.append(b);
  }
  box.append(button('Все модели и держатели',()=>{close();select(cell,'rod');ui.rodFamily=null;ui.rodId=null;ui.fameId=undefined;ui.render();}));
 }
 function fixingMenu(hit){
  const cell=address(hit.dataset),info=shelfInfo(ui.fields,cell);
  const {key,kind,scheme,fixed}=info;
  const part=ui.previewBuilt?.parts.find(p=>p.key===key)?.item;
  const box=pop(hit,'Крепёж полки'+(part?' · '+part.width+' мм':''));
  if(kind!=='board'){
   box.append(element('p',info.hardware.name),button('Выбрать держатель',()=>{select(cell,'shelf');ui.render();}));return;
  }
  const list=element('div');box.append(list);
  const current=fixedMethod(ui.fields,scheme,key)??'holder';
  for(const [code,title] of [['cam_dowel','Эксцентрик + шкант'],['holder','Полкодержатели'],['confirmat','Конфирмат'],['confirmat_dowel','Конфирмат + шкант']]){
   const b=button('',()=>attempt(()=>{
    const next=setSheetFixing(ui.fields,cell,code,ui.sourceKeys);
    apply(next,cell,'shelf');ui.shelfScopes[cell.section]=String(cell.level);
    ui.chosenShelf=key;ui.render();
   }));
   b.dataset.sheetFixing=code;b.setAttribute('aria-pressed',String(code===current));
   b.disabled=fixed&&code==='holder';
   b.append(jointPhotos(code),element('span',title));list.append(b);
  }
  const visible=ui.fields.assembly?.visibleLeft||ui.fields.assembly?.visibleRight;
  box.append(element('small',(fixed?'Опорная полка. ':'')+(visible?'На видимой боковине остаётся эксцентрик.':'С обеих сторон этой полки.')+' Шаг пары со шкантом 32 мм.'));
 }
 function afterDrawer(result,index=0){
  apply(result,result.cell,'drawer',index);
 }
 function relocate(slot,index,cell){
  afterDrawer(moveSheetRow(ui.fields,slot,index,cell,ui.sourceKeys));
 }
 function widen(slot,index,dir,prefer){
  const f=ui.fields,s=sectionOf(slot),l=levelOf(slot),c=bankColumn(slot),zone=splitAt(f,s,l);
  const shared=zone?.kind==='drawers';
  if(shared&&f.drawerBanks[nicheSlot(s,l,1-c)]){
   choose(ui,'Во второй половине есть шуфляда. Объединить ряд с удалением соседней шуфляды?',[
    ['Объединить ряд',()=>attempt(()=>span())]]);return;
  }
  function span(){
   const result=joinDrawer(f,slot,index,ui.sourceKeys,ui.current,(draft,keys)=>{
    const row=reshapeDrawerBand(draft,{section:s,level:l,column:c,index,mode:'wide'},keys);
    return {...row,cell:{section:s,level:row.level,column:null,opening:0}};
   });
   afterDrawer(result);
  }
  if(shared){span();return;}
  try{afterDrawer(widenSheetRow(f,slot,index,dir,ui.sourceKeys,prefer,ui.current));}
  catch(e){
   if(e.chooseSide)choose(ui,e.message,[['Слева',()=>attempt(()=>widen(slot,index,dir,0))],['Справа',()=>attempt(()=>widen(slot,index,dir,1))]]);
   else if(e.occupied){
    const choices=destinations(f,slot).slice(0,4);
    choose(ui,e.message,choices.map(v=>['Перенести · '+cellTitle(v),()=>attempt(()=>relocate(slot,index,v))]));
   }else throw e;
  }
 }
 function narrow(slot,index,width,height){
  const record=drawerReturn(ui.fields,slot,index);
  if(!record||width==null||width>record.width)return false;
  const result=restoreDrawer(ui.fields,slot,index,ui.sourceKeys,width);
  if(height!=null){
   const bank=result.fields.drawerBanks[record.origin];
   result.fields=resizeDrawerFace(result.fields,record.origin,record.row,height,record.row+1<bank.faces.length?'above':'block');
   checkedBank(result.fields);
  }
  afterDrawer(result,result.index);
  return true;
 }
 ui.returnDrawerWidth=(slot,index,width)=>{
  if(ui.busy||!ui.sheetActions||!drawerReturn(ui.fields,slot,index)||width==null)return false;
  let handled=true;
  attempt(()=>{handled=narrow(slot,index,width);});
  return handled;
 };
 function resize(slot,index,height,width){
  const bank=ui.previewBuilt.drawerBanks[slot],face=bank.faces[index];
  if(width<face.width&&narrow(slot,index,width,height!==face.height?height:null))return;
  const fields=height===face.height?structuredClone(ui.fields):resizeDrawerFace(ui.fields,slot,index,height,index+1<bank.faces.length?'above':'block');
  if(width!==face.width)fields.drawerBanks[slot].faces[index].width=width;
  checkedBank(fields);
  apply({fields,keys:ui.sourceKeys},bankCell(fields,slot),'drawer',index);
 }
 function drawerMenu(hit){
  const slot=Number(hit.dataset.sheetDrawer),index=Number(hit.dataset.row);
  const cell=bankCell(ui.fields,slot),v=ui.previewBuilt.drawerBanks[slot].faces[index];
  ui.activeDrawer={slot,index};select(cell,'drawer');ui.render();
  hit=root.querySelector('[data-sheet-drawer="'+slot+'"][data-row="'+index+'"]');
  if(!hit)return;
  const box=pop(hit,'Шуфляда '+(index+1)),list=element('div');box.append(list);
  const field=(title,value,min)=>{
   const label=element('label',title),input=element('input');input.type='number';input.step='.5';input.min=min;input.required=true;
   input.value=value;label.append(input);list.append(label);return input;
  };
  const w=field('Ширина, мм',v.width,40),h=field('Высота, мм',v.height,100);
  list.append(button('Применить',()=>attempt(()=>{
   if(w.reportValidity()&&h.reportValidity())resize(slot,index,h.valueAsNumber,w.valueAsNumber);
  })));
  const restore=drawerReturn(ui.fields,slot,index);
  if(restore)box.append(button('Вернуть перегородку · '+restore.width+' мм',()=>attempt(()=>narrow(slot,index,restore.width))));
  for(const handle of hit.querySelectorAll('[data-across=true]')){
   const dir=Number(handle.dataset.rowWidth);
   box.append(button(dir<0?'Расширить влево до боковины':'Расширить вправо до боковины',()=>{close();attempt(()=>widen(slot,index,dir));}));
  }
 }
 function postMenu(hit){
  const {section,level}=address(hit.dataset),main=hit.dataset.mainPost!=null,end=hit.dataset.postEnd;
  const rooms=nicheOpenings(ui.fields,section),base=footHeight(ui.fields)+(ui.fields.elevation??0);
  const y=main&&end==='top'?rooms.at(-1).top:rooms[level][end];
  const box=pop(hit,(end==='top'?'Верх':'Низ')+' перегородки от пола, мм');
  const list=element('div'),input=element('input');input.type='number';input.step='1';input.value=y+base;input.required=true;
  const apply=()=>{if(input.reportValidity()){close();changePartition(ui,{section,level,main,end,mm:input.valueAsNumber-base});}};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply();}};
  list.append(input,button('Применить',apply));box.append(list);
 }
 function click(e){
  if(ui.busy||!ui.sheetActions||ui.suppressDiagramClick||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(selectSheetPart(ui,e,pick))return;
  const hit=e.target.closest?.('[data-sheet-add],[data-sheet-drawer],.shelf-target,[data-post-end]:not([data-post-index])');
  if(!hit||!hit.closest('[data-view=sections]'))return;
  e.preventDefault();e.stopImmediatePropagation();
  attempt(()=>{
   const d=hit.dataset;
   if(d.sheetAdd!=null)addMenu(hit);
   else if(d.sheetDrawer!=null)drawerMenu(hit);
   else if(d.postEnd)postMenu(hit);
   else fixingMenu(hit);
  });
 }
 root.addEventListener('click',click,true);
 root.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))click(e);},true);
 root.addEventListener('pointerdown',e=>{
  const hit=e.target.closest('[data-sheet-drawer]');
  if(!hit||drag||ui.busy||e.button!==0)return;
  const matrix=hit.ownerSVGElement.getScreenCTM();if(!matrix)return;
  const d=hit.dataset,handle=e.target.closest('[data-row-width]'),slot=Number(d.sheetDrawer),index=Number(d.row);
  const mode=handle?'width':e.target.closest('[data-row-height]')?'height':'move';
  hit.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,slot,index,hit,mode,matrix,scale:Number(d.scale)*matrix.a,
   across:handle?.dataset.across==='true',dir:Number(handle?.dataset.rowWidth),rect:hit.firstElementChild.nextElementSibling.getBoundingClientRect(),
   restore:drawerReturn(ui.fields,slot,index),face:ui.previewBuilt.drawerBanks[slot].faces[index],fields:ui.fields};
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {x,y,mode,dir,hit,face,scale,rect,matrix,across}=drag;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(Math.hypot(dx,dy)<4&&!drag.moved)return;
  drag.moved=true;
  hit.classList.add('sheet-moving');
  if(mode==='move'){
   hit.setAttribute('transform','translate('+dx/matrix.a+' '+dy/matrix.d+')');
   ui.description.textContent='Отпустите над другой шуфлядой для обмена или над свободной нишей для переноса.';
  }else if(mode==='height'){
   drag.height=face.height+stepDistance(-dy/scale,ui.moveStep);
   hit.querySelector('[data-row-height]').setAttribute('transform','translate(0 '+dy/matrix.d+')');
   ui.description.textContent='Высота фасада · '+drag.height+' мм';
  }else{
   drag.wide=across&&dir*(e.clientX-(dir<0?rect.left:rect.right))>Math.max(4,ui.fields.thickness*scale/2);
   drag.width=face.width+stepDistance(dir*dx/scale,ui.moveStep);
   hit.querySelector('[data-row-width="'+dir+'"]').setAttribute('transform','translate('+dx/matrix.a+' 0)');
   // Snap at the old face edge. The handle sits slightly inside the face.
   if(drag.restore&&drag.width<face.width&&drag.width<=drag.restore.width+Math.max(3,Math.round(4/scale))){
    drag.width=drag.restore.width;
    ui.description.textContent='Вернуть перегородку и разделить полку · '+drag.width+' мм';
   }else ui.description.textContent=drag.wide?'До боковины · общая полка сверху, перегородка над полкой':'Ширина фасада · '+drag.width+' мм';
  }
 });
 function finish(e){
  if(!drag||e.pointerId!==drag.id)return;
  const {slot,index,hit,mode,moved,width,height,wide,dir,face,fields}=drag;drag=null;
  if(!moved)return;
  const under=document.elementsFromPoint(e.clientX??0,e.clientY??0).filter(v=>root.contains(v)&&!hit.contains(v));
  const other=under.map(v=>v.closest('[data-sheet-drawer]')).find(Boolean);
  const cell=under.map(v=>v.closest('.niche-target')).find(Boolean);
  hit.classList.remove('sheet-moving');hit.removeAttribute('transform');
  for(const v of hit.querySelectorAll('[data-row-height],[data-row-width]'))v.removeAttribute('transform');
  ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
  ui.draw();
  if(fields!==ui.fields||e.type!=='pointerup'||ui.busy)return;
  attempt(()=>{
   if(wide)return widen(slot,index,dir);
   if(mode!=='move')return resize(slot,index,height??face.height,width??face.width);
   if(other&&Number(other.dataset.sheetDrawer)===slot){
    const target=Number(other.dataset.row);
    apply(swapDrawerFaces(fields,slot,index,target,ui.sourceKeys),bankCell(fields,slot),'drawer',target);
   }else if(cell)relocate(slot,index,address(cell.dataset));
  });
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,finish);
}
