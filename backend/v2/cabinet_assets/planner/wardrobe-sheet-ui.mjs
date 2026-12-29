import {columnSlots,cellSlot,bankColumn,sectionOf,levelOf,nicheSlot,splitAt} from './wardrobe-layout.mjs';
import {bankCell,checkedBank,destinations,cellTitle} from './wardrobe-bank-move.mjs';
import {installBank,swapDrawerFaces,reshapeDrawerBand,resizeDrawerFace} from './wardrobe-interior-ui.mjs';
import {changePartition,choose,stepDistance} from './wardrobe-partition-ui.mjs';
import {narrowRow} from './wardrobe-sheet-width.mjs';
import {copySheetDrawer,pasteSheetDrawer,shelfInfo,setSheetFixing,widenSheetRow,moveSheetRow,drawerDock,dockSheetDrawer,attachedCover,detachSheetDrawer} from './wardrobe-sheet-model.mjs';
import {wireSheetKeys} from './wardrobe-sheet-keys.mjs';
import {shelfAddress,insertShelves,keysAfterInsertion,cellGeometry} from './wardrobe-cells.mjs';
import {joinDrawer,drawerReturn,drawerReturnPlan} from './wardrobe-drawer-return.mjs';
import {jointPhotos} from './hardware-photos.mjs';
import {fixedMethod} from './case-fasteners.mjs';
import {footHeight} from './plinth-options.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {drawingCellEdit} from './wardrobe-cells-ui.mjs';
import {editDimension} from './drawing-editor.mjs';
import {clickKey,doublePress,partAt,sheetCell as address} from './wardrobe-sheet-mouse.mjs';
import {sheetRodEdit,placeSheetRod} from './wardrobe-rods-ui.mjs';
import {rodLabel,sameRodCell} from './wardrobe-rods.mjs';
import rodPhotos from './rod-photos/sources.json' with {type:'json'};
import {fittingCatalogue,isFittedRod} from './wardrobe-fittings.mjs';
import {editingCommand} from './wardrobe-commands.mjs';
import {postBounds} from './wardrobe-post-height.mjs';
import {deleteSheetPart,selectSheetPart} from './wardrobe-sheet-selection.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(title,fn){
 const b=element('button',title);b.type='button';b.onclick=fn;return b;
}


// Project only the proposed panels on the existing drawing. A hover or
// keyboard focus changes the dashed outlines without touching the model.
function returnPreview(ui,box,slot,options){
 const root=ui.drawing,old=ui.previewBuilt?.parts;
 const target='drawer-'+slot+'-0-face';
 const face=old?.find(p=>p.key===target)?.item;
 const rect=root.querySelector('[data-layout-panel="'+target+'"] rect');
 if(!rect||!face?.width)return;
 const scale=Number(rect.getAttribute('width'))/face.width;
 if(!(scale>0))return;
 const x=Number(rect.getAttribute('x'))-(face.x-face.width/2)*scale;
 const y=Number(rect.getAttribute('y'))+(face.elevation_mm+face.height)*scale;
 const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
 const group=svg('g');group.dataset.drawerReturnPreview='';
 group.setAttribute('pointer-events','none');group.setAttribute('aria-hidden','true');
 rect.parentNode.parentNode.append(group);
 const samePanel=(a,b)=>a.x===b.x&&a.width===b.width&&a.height===b.height&&a.elevation_mm===b.elevation_mm;
 function show(option){
  group.replaceChildren();
  if(!option)return;
  for(const {key,item} of option.parts){
   if(!key.startsWith('shelf-')&&!key.endsWith('-divider')&&!key.startsWith('divider-')&&key!==option.faceKey)continue;
   if(old.some(p=>samePanel(p.item,item)))continue;
   const node=svg('rect'),board=key!==option.faceKey;
   const attrs={x:x+(item.x-item.width/2)*scale,y:y-(item.elevation_mm+item.height)*scale,
    width:item.width*scale,height:item.height*scale,fill:'#19885c','fill-opacity':board?'.30':'.08',
    stroke:'#07683f','stroke-width':'1.1','stroke-dasharray':'3 1.8'};
   for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
   group.append(node);
  }
 }
 for(const [i,button] of [...box.querySelectorAll('button')].entries()){
  button.onpointerenter=button.onfocus=()=>show(options[i]);
 }
 box.addEventListener('click',()=>group.remove(),true);
 show(options[0]);
}

export function wireSheet(ui){
 const root=ui.drawing;
 let panel,drag,selected;
 function close(){
  panel?.remove();panel=null;selected?.removeAttribute('data-sheet-picked');selected=null;
  if(ui.sheetActions)ui.chosenShelf=null;
  ui.livePreview?.invalidate();
 }
 ui.dismissSheet=()=>{ui.clearSheetGuide?.();if(selected&&!selected.isConnected)close();};
 ui.dialog.addEventListener('close',close);
 ui.dialog.addEventListener('pointerdown',e=>{
  if(!selected||panel?.contains(e.target))return;
  const shelf=ui.chosenShelf;close();
  if(e.shiftKey)ui.chosenShelf=shelf;
 },true);
 ui.sheetKeys=wireSheetKeys(ui,{current:()=>selected,pick,close,exact,apply,resize,dragging:()=>!!drag,remove});
 root.addEventListener('wheel',close,{passive:true});
 ui.dialog.addEventListener('keydown',e=>{
  // The fixing popover may cover the adjacent shelf during a Shift pick.
  if(e.target.closest('dialog')!==ui.dialog)return;
  if(e.key==='Shift'&&panel&&selected===e.target&&selected.dataset.shelfIndex!=null){
   panel.remove();panel=null;
  }
  if(e.key==='Escape'&&(selected||drag)){
   e.preventDefault();e.stopImmediatePropagation();
   if(drag)finish({pointerId:drag.id,type:'pointercancel'});
   close();return;
  }
  // In the filling step only the focused part may be deleted. In particular
  // a Tab to another handle must never delete the last pointer selection.
  if(ui.step===2&&ui.view==='sections')return;
  if(!ui.sheetActions||!selected?.isConnected||!selected.getClientRects().length||ui.pending||ui.busy||drag||
    e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),.mf-niche-popup')||
    ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.drawing-editor,.moving')||
    editingCommand(e)!=='remove'||selected.dataset.sheetAdd!=null)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  remove(selected);
  // The selected SVG node was replaced. Keep keyboard undo in this dialog.
  if(!ui.dialog.querySelector('dialog[open],.partition-choice')){
   root.tabIndex=-1;root.focus({preventScroll:true});
  }
 },true);
 function remove(hit){
  close();attempt(()=>deleteSheetPart(ui,hit,apply));
 }
 function pick(hit,model=false){
  close();selected=hit;
  if(!hit)return;
  if(hit.dataset.shelfIndex!=null)ui.chosenShelf=shelfAddress(ui.fields,address(hit.dataset));
  hit.dataset.sheetPicked='';
  const label=ui.sheetKeys.label(hit);
  if(label)ui.description.textContent=label+' · F2 для переименования';
  (model?ui.livePreview.canvas:hit).focus({preventScroll:true});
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
  ui.activeDrawer=part==='drawer'?{slot:cellSlot(ui.fields,cell),index}:null;
  ui.output.textContent='';ui.changed(true);
 }
 function attempt(fn){
  try{
   fn();
   if(document.activeElement===document.body&&root.isConnected){
    root.tabIndex=-1;root.focus({preventScroll:true});
   }
  }
  catch(e){close();ui.output.textContent=e.message;choose(ui,e.message,[]);}
 }
 function addMenu(hit){
  const cell=address(hit.dataset),{section,level,column,opening}=cell;
  const box=pop(hit,'Добавить в нишу');
  const list=element('div');box.append(list);
  const action=(title,fn)=>list.append(button(title,()=>attempt(()=>{
   if(ui.busy)return;close();select(cell,'cell');fn();
  })));
  action('Перегородка',()=>{
   const f=ui.fields,z=splitAt(f,section,level);
   // A clear full-height cell can become a peer column with its own end grips.
   const peer=column!=null&&z?.columns?.[column]?.gaps.length===1&&z.columns.length<20&&!z.postRanges&&
    !z.columnLocks?.includes(column)&&!z.lockedLeft&&z.lockedRight==null&&!z.branches?.length&&
    !columnSlots(f,section,level,column).length&&!f.nichePanels?.some(p=>p.section===section&&p.level===level)&&
    ![...(f.rods??[]),...(f.fittings??[])].some(r=>r.section===section&&r.level===level&&r.column===column);
   const request={section,level,...(column==null?{through:level}:peer?{addColumn:column}:{branch:{add:true,column,opening}})};
   if(f.rods?.some(r=>sameRodCell(r,cell))||f.fittings?.some(r=>isFittedRod(r)&&sameRodCell(r,cell)))
    choose(ui,'На какой стороне оставить штанги?',['Слева','Справа'].map((label,rodSide)=>[label,()=>changePartition(ui,{...request,rodSide})]));
   else changePartition(ui,request);
  });
  list.append(button('Штанга',()=>rodMenu(hit,cell)));
  action('Шуфляда',()=>{
   const before=ui.fields;
   installBank(ui,section,level,null,false,'internal',{count:1,...(column==null?{}:{column,opening})});
   if(before===ui.fields&&ui.output.textContent)choose(ui,ui.output.textContent,[]);
   else{ui.activeDrawer={slot:cellSlot(ui.fields,cell),index:0};ui.draw();}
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
  const plan=drawerReturnPlan(ui.fields,slot,index,ui.sourceKeys,width,result=>{
   if(height!=null){
    const bank=result.fields.drawerBanks[record.origin];
    result.fields=resizeDrawerFace(result.fields,record.origin,record.row,height,record.row+1<bank.faces.length?'above':'block');
    checkedBank(result.fields);
   }
   return result;
  });
  if(plan.result){afterDrawer(plan.result,plan.result.index);return true;}
  close();
  const stamp=JSON.stringify(ui.fields);
  const box=choose(ui,plan.title,plan.options.map(({label,result})=>[label,()=>attempt(()=>{
   if(stamp!==JSON.stringify(ui.fields))throw Error('Размеры изменились. Сузьте шуфляду ещё раз.');
   afterDrawer(result,result.index);
  })]));
  box.dataset.drawerReturnChoice='';
  box.querySelector('p').after(element('p',plan.note));
  const cancel=box.lastElementChild;
  box.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel.click();}
  };
  returnPreview(ui,box,slot,plan.options);
  box.scrollIntoView({block:'nearest'});
  return true;
 }
 ui.returnDrawerWidth=(slot,index,width)=>{
  if(ui.busy||!ui.sheetActions||!drawerReturn(ui.fields,slot,index)||width==null)return false;
  let handled=true;
  attempt(()=>{handled=narrow(slot,index,width);});
  return handled;
 };
 function narrowMenu(slot,index,dir,width){
  const built=ui.previewBuilt.drawerBanks[slot],face=built.faces[index],side=dir<0?'слева':'справа';
  const commit=(mode,pad)=>{
   const result=narrowRow(ui.fields,slot,index,dir,width,mode,ui.sourceKeys,pad);
   afterDrawer(result,result.index);
  };
  const pads=both=>{
   const field=element('input');field.type='number';field.min='50';field.max='1200';field.step='1';field.required=true;
   field.value=Math.max(50,Math.round((face.width-width+(both?built.spacerL+built.spacerR:dir<0?built.spacerL:built.spacerR))/(both?2:1)));
   const label=element('label',both?'Ширина каждой проставки, мм ':'Ширина проставки '+side+', мм ');label.append(field);
   const confirm=()=>attempt(()=>commit(both?'both':'one',field.valueAsNumber));
   const box=choose(ui,'Г-образн'+(both?'ые проставки с двух сторон':'ая проставка '+side),[['Установить',confirm]]);
   box.querySelector('button').before(label);
   field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('button').click();}};
   field.focus({preventScroll:true});field.select();
  };
  const cell=bankCell(ui.fields,slot);
  const title=cell.column==null?'Поставить перегородку':'Сдвинуть перегородку';
  const options=[[title,()=>attempt(()=>commit('post'))]];
  if(built.internal)options.push(['Проставка '+side,()=>pads(false)],['Проставки с двух сторон',()=>pads(true)]);
  const hint=cell.column==null&&face.width-width<118?' Для перегородки оставлю проём от 100 мм.':'';
  choose(ui,'Шуфляда '+(index+1)+' · уменьшить '+side+' до '+width+' мм.'+hint,options);
 }
 function resize(slot,index,height,width,bottom=false){
  const bank=ui.previewBuilt.drawerBanks[slot],face=bank.faces[index];
  if(width<face.width&&narrow(slot,index,width,height!==face.height?height:null))return;
  const fields=height===face.height?structuredClone(ui.fields):resizeDrawerFace(ui.fields,slot,index,height,bottom?'below':index+1<bank.faces.length?'above':'block');
  if(width!==face.width)fields.drawerBanks[slot].faces[index].width=width;
  checkedBank(fields);
  apply({fields,keys:ui.sourceKeys},bankCell(fields,slot),'drawer',index);
 }
 function detach(slot,index,gap){
  const result=detachSheetDrawer(ui.fields,slot,index,ui.sourceKeys,gap);
  afterDrawer(result,result.index);
 }
 function drawerMenu(hit,bottom=false){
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
  const save=()=>attempt(()=>{
   if(w.reportValidity()&&h.reportValidity())resize(slot,index,h.valueAsNumber,w.valueAsNumber,bottom);
  });
  w.onkeydown=h.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};
  list.append(button('Применить',save));
  const link=attachedCover(ui.fields,slot,index);
  if(link)box.append(button(link.mode==='row'?'Вернуть в нижний блок':'Вернуть свою полку · '+link.gap+' мм',()=>attempt(()=>detach(slot,index))));
  const restore=drawerReturn(ui.fields,slot,index);
  if(restore)box.append(button('Вернуть перегородку · '+restore.width+' мм',()=>attempt(()=>narrow(slot,index,restore.width))));
  for(const handle of hit.querySelectorAll('[data-across=true]')){
   const dir=Number(handle.dataset.rowWidth);
   box.append(button(dir<0?'Расширить влево до боковины':'Расширить вправо до боковины',()=>{close();attempt(()=>widen(slot,index,dir));}));
  }
 }
 function postMenu(hit){
  const {section,level}=address(hit.dataset),main=hit.dataset.mainPost!=null,end=hit.dataset.postEnd;
  const d=hit.dataset,postIndex=d.postIndex==null?null:Number(d.postIndex),nestedIndex=d.nestedIndex==null?null:Number(d.nestedIndex);
  const request={section,level,main,end,postIndex,nestedIndex},bounds=postBounds(ui.fields,request);
  const base=footHeight(ui.fields)+(ui.fields.elevation??0),top=end==='top',anchor=base+(top?bounds.bottom:bounds.top);
  const box=pop(hit,nestedIndex!=null?'Вложенная перегородка '+(nestedIndex+1):'Перегородка '+((postIndex??section)+1));
  const list=element('div');
  const field=(title,value,min)=>{
   const label=element('label',title),input=element('input');
   input.type='number';input.step='1';input.min=min;input.value=value;input.required=true;
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply();}};
   label.append(input);list.append(label);return input;
  };
  const edge=field((top?'Верх':'Низ')+' от пола, мм',bounds[end]+base,0);
  const height=field('Высота, мм',bounds.top-bounds.bottom,postIndex!=null||nestedIndex!=null?100:60);
  edge.oninput=()=>{height.value=edge.value===''?'':(edge.valueAsNumber-anchor)*(top?1:-1);};
  height.oninput=()=>{edge.value=height.value===''?'':anchor+height.valueAsNumber*(top?1:-1);};
  const apply=()=>{
   if(!edge.reportValidity()||!height.reportValidity())return;
   const mm=edge.valueAsNumber-base;close();
   if(mm!==bounds[end])changePartition(ui,{...request,mm});
  };
  list.append(button('Применить',apply));box.append(list);
 }
 function exact(hit){
  const d=hit.dataset,rect=hit.getBoundingClientRect();
  const focus=input=>{input?.focus({preventScroll:true});input?.select();};
  if(d.sheetDrawer!=null){
   drawerMenu(hit,heightGrip==='bottom');
   const fields=panel?.querySelectorAll('input');
   focus(fields?.[heightGrip?1:0]);
   return;
  }
  if(d.postEnd){
   postMenu(hit);focus(panel?.querySelector('input'));return;
  }
  close();
  if(d.rodId!=null||d.fittingId!=null){
   const edit=sheetRodEdit(ui.fields,d,ui.previewBuilt,fields=>{
    ui.fields=fields;ui.changed(true);
    (ui.isCoupe?ui.coupePreview:ui.cabinetPreview)?.choose('drawing');
   });
   if(edit)editDimension(ui,rect,edit);
   return;
  }
  const cell=address(d);
  if(d.branchMove||d.bridgeGap!=null){
   const width=d.branchMove==='width',value=Number(d.branchValue);
   const title=width?'Ширина слева, мм':'Высота под полкой, мм';
   const box=pop(hit,title),row=element('div'),input=element('input');
   input.type='number';input.min=width?100:60;input.step=1;input.required=true;
   input.value=value;input.setAttribute('aria-label',title);
   const save=()=>{
    if(!input.reportValidity())return;
    const mm=input.valueAsNumber;close();if(mm===value)return;
    const target=d.bridgeGap!=null?{postIndex:+d.supportIndex,end:d.supportEnd,bridgeGap:+d.bridgeGap,mm}:
     {branch:{id:+d.nestedIndex,...(width?{leftWidth:mm}:{column:+d.branchSide,opening:+d.branchLevel,dragHeight:mm})}};
    changePartition(ui,{section:cell.section,level:cell.level,...target});
   };
   input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();save();}};
   row.append(input,button('Применить',save));box.append(row);focus(input);return;
  }
  const width=d.dragMm==='width',edit=drawingCellEdit(ui,cell,width);
  if(edit)editDimension(ui,rect,{...edit,title:width?'Ширина слева в свету, мм':'Высота под полкой в свету, мм'});
 }
 let previous,heightGrip,edited;
 ui.dialog.addEventListener('close',()=>{previous=edited=null;});
 ui.dialog.addEventListener('keydown',()=>{previous=null;},true);
 // A handled second click must not reopen the equipment inspector and
 // steal focus from the on-drawing editor on the following dblclick.
 root.addEventListener('dblclick',e=>{
  const hit=partAt(e.target);
  if(hit&&edited===clickKey(hit)){e.preventDefault();e.stopImmediatePropagation();}
  edited=null;
 },true);
 root.addEventListener('pointerdown',e=>{
  heightGrip=e.target.closest('[data-row-bottom]')?'bottom':e.target.closest('[data-row-height]')?'top':null;
  edited=null;
  if(e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||!partAt(e.target))previous=null;
 },true);
 root.addEventListener('wheel',()=>{previous=null;},{passive:true});
 function detail(e){
  const hit=partAt(e.target);
  if(!hit?.closest('svg[data-view=sections]')||e.type!=='click'||!e.detail||e.button!==0||ui.pending||
    hit.dataset.fittingId&&!ui.fields.fittings?.some(v=>v.id===hit.dataset.fittingId&&isFittedRod(v))){
   previous=null;return false;
  }
  const current={key:clickKey(hit),at:e.timeStamp,x:e.clientX,y:e.clientY,detail:e.detail,fields:ui.fields};
  if(!doublePress(previous,current)){previous=current;return false;}
  previous=null;edited=current.key;e.preventDefault();e.stopImmediatePropagation();
  attempt(()=>exact(hit));
  return true;
 }
 function click(e){
  if(ui.busy||!ui.sheetActions||ui.suppressDiagramClick||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(detail(e))return;
  if(!e.target.closest?.('[data-post-end]')&&selectSheetPart(ui,e,pick))return;
  const hit=e.target.closest?.('[data-sheet-add],[data-sheet-drawer],.shelf-target,[data-post-end]');
  if(!hit||!hit.closest('[data-view=sections]'))return;
  e.preventDefault();e.stopImmediatePropagation();
  attempt(()=>{
   const d=hit.dataset;
   if(d.sheetAdd!=null)addMenu(hit);
   else if(d.sheetDrawer!=null)drawerMenu(hit,e.type==='click'&&heightGrip==='bottom');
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
  const mode=handle?'width':e.target.closest('[data-row-bottom]')?'bottom':e.target.closest('[data-row-height]')?'height':'move';
  const record=drawerReturn(ui.fields,slot,index);
  const oldSide=record&&(bankColumn(record.origin)>0||sectionOf(record.origin)>sectionOf(slot)?-1:1);
  hit.setPointerCapture(e.pointerId);
  const copy=mode==='move'&&(e.ctrlKey||e.metaKey);
  const dock=copy||mode==='bottom'?null:drawerDock(ui.fields,slot,index,mode);
  const board=dock&&root.querySelector('[data-layout-panel="'+dock.target+'"] rect');
  const link=!copy&&mode!=='width'&&mode!=='bottom'&&attachedCover(ui.fields,slot,index);
  const cell=link&&cellGeometry(ui.fields,bankCell(ui.fields,slot));
  drag={copy,dock,board,link,span:cell&&cell.sizes[cell.index],panelX:Number(hit.querySelector('rect').getAttribute('x')),id:e.pointerId,x:e.clientX,y:e.clientY,slot,index,hit,mode,matrix,scale:Number(d.scale)*matrix.a,
   across:handle?.dataset.across==='true',dir:Number(handle?.dataset.rowWidth),rect:hit.firstElementChild.nextElementSibling.getBoundingClientRect(),
   restore:oldSide===Number(handle?.dataset.rowWidth)?record:null,face:ui.previewBuilt.drawerBanks[slot].faces[index],fields:ui.fields};
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {x,y,mode,dir,hit,face,scale,rect,matrix,across}=drag;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(!drag.moved&&(mode==='move'?Math.hypot(dx,dy):Math.abs(mode==='width'?dx:dy))<4)return;
  previous=null;
  drag.moved=true;
  hit.classList.add('sheet-moving');
  const {dock,board,link}=drag;
  drag.preview?.remove();drag.preview=null;drag.release=false;
  if(dock){
   const rise=-dy/scale,limit=dock.travel-ui.fields.thickness-60;
   const above=(rect.top-e.clientY)/scale-dock.gap;
   drag.snap=dy<0&&(mode==='height'?rise>=Math.max(1,limit):
    e.clientX>=rect.left&&e.clientX<=rect.right&&above>=0&&above<=dock.travel+ui.fields.thickness);
   if(board)board.style.fill=drag.snap?'#128560':'';
   if(drag.snap){
    const shift=-dock.travel*scale/matrix.d;
    (mode==='move'?hit:hit.querySelector('[data-row-height]')).setAttribute('transform','translate(0 '+shift+')');
    ui.description.textContent=dock.merge?'Присоединить к верхнему блоку':'Привязать к верхней полке · убрать полку блока';
    return;
   }
  }
  if(link&&dy>=4&&Math.abs(dx)<dy&&e.clientX>=rect.left-4&&e.clientX<=rect.right+4){
   drag.release=true;
   // Pull the face to recover its original height. With the height grip
   // the user can also choose a new level, snapping to the stored position.
   const drop=stepDistance(dy/scale,ui.moveStep),t=ui.fields.thickness;
   const wanted=drag.span-Math.max(drop,t+60);
   const free=mode==='height'&&link.mode==='cover'&&wanted>=drag.span-face.height+100;
   drag.gap=free&&Math.abs(wanted-link.gap)>Math.max(4,Math.round(4/scale))?wanted:link.gap;
   if(link.mode==='row'){
    hit.setAttribute('transform','translate(0 '+dy/matrix.d+')');
    ui.description.textContent='Вернуть шуфляду в нижний блок под её полку';
   }else{
    const panel=hit.querySelector('rect'),unit=scale/matrix.d;
    const clearance=link.before.perimeter?.top??(link.before.kind==='internal'?30:1.5);
    const delta=link.mode==='cover'?drag.span-drag.gap:face.height+(link.before.perimeter?.bottom??1.5)+clearance-drag.gap;
    const y=Number(panel.getAttribute('y'))+delta*unit;
    const rectNode=panel.cloneNode(false);
    rectNode.setAttribute('y',y-(t+clearance)*unit);rectNode.setAttribute('height',t*unit);
    rectNode.setAttribute('fill','#b5ddce');rectNode.setAttribute('stroke','#126348');
    rectNode.setAttribute('pointer-events','none');rectNode.setAttribute('data-return-cover','');
    hit.parentNode.append(rectNode);drag.preview=rectNode;
    hit.removeAttribute('transform');
    hit.querySelector('[data-row-height]').setAttribute('transform','translate(0 '+(y-Number(panel.getAttribute('y')))+')');
    ui.description.textContent='Отделить от верхней полки · вернуть свою полку · проём '+drag.gap+' мм';
   }
   return;
  }
  if(mode==='move'){
   if(link)hit.querySelector('[data-row-height]').removeAttribute('transform');
   hit.setAttribute('transform','translate('+dx/matrix.a+' '+dy/matrix.d+')');
   ui.description.textContent=drag.copy?'Отпустите над свободной нишей для копирования шуфляды.':'Отпустите над другой шуфлядой для обмена или над свободной нишей для переноса.';
  }else if(mode==='height'||mode==='bottom'){
   const bottom=mode==='bottom',delta=stepDistance((bottom?dy:-dy)/scale,ui.moveStep);
   drag.height=face.height+delta;
   const shift=(bottom?1:-1)*delta*scale/matrix.d;
   hit.querySelector(bottom?'[data-row-bottom]':'[data-row-height]').setAttribute('transform','translate(0 '+shift+')');
   const outline=hit.querySelector('rect').cloneNode(false);
   outline.setAttribute('pointer-events','none');
   outline.setAttribute('height',Math.max(1,drag.height*scale/matrix.d));
   if(!bottom)outline.setAttribute('y',Number(outline.getAttribute('y'))+shift);
   outline.setAttribute('fill','none');outline.setAttribute('stroke-dasharray','3 1.5');
   outline.setAttribute('stroke',drag.height<100?'#b43022':'#126348');
   outline.setAttribute('stroke-width','1.2');outline.setAttribute('data-face-preview','');
   hit.parentNode.append(outline);drag.preview=outline;
   ui.description.textContent='Высота фасада · '+drag.height+' мм';
  }else{
   drag.wide=across&&dir*(e.clientX-(dir<0?rect.left:rect.right))>Math.max(4,ui.fields.thickness*scale/2);
   drag.width=face.width+stepDistance(dir*dx/scale,ui.moveStep);
   // Snap at the old face edge. The handle sits slightly inside the face.
   if(drag.restore&&drag.width<face.width&&drag.width<=drag.restore.width+Math.max(3,Math.round(4/scale))){
    drag.width=drag.restore.width;
    ui.description.textContent='Вернуть перегородку и разделить полку · '+drag.width+' мм';
   }else ui.description.textContent=drag.wide?'До боковины · общая полка сверху, перегородка над полкой':'Ширина фасада · '+drag.width+' мм';
   const change=(Math.max(40,drag.width)-face.width)*scale/matrix.a;
   const panel=hit.querySelector('rect');
   panel.setAttribute('width',rect.width/matrix.a+change);
   if(dir<0)panel.setAttribute('x',drag.panelX-change);
   hit.querySelector('[data-row-width="'+dir+'"]').setAttribute('transform','translate('+dir*change+' 0)');
   for(const node of hit.querySelectorAll(':scope > path,[data-row-height],[data-row-bottom]'))node.setAttribute('transform','translate('+dir*change/2+' 0)');
  }
 });
 function finish(e){
  if(!drag||e.pointerId!==drag.id)return;
  const {copy,slot,index,hit,mode,moved,width,height,wide,dir,face,fields,snap,restore,board,release,gap,preview}=drag;drag=null;
  preview?.remove();
  if(!moved)return;
  const under=document.elementsFromPoint(e.clientX??0,e.clientY??0).filter(v=>root.contains(v)&&!hit.contains(v));
  const other=under.map(v=>v.closest('[data-sheet-drawer]')).find(Boolean);
  const cell=under.map(v=>v.closest('.niche-target')).find(Boolean);
  if(board)board.style.fill='';
  hit.classList.remove('sheet-moving');hit.removeAttribute('transform');
  for(const v of hit.querySelectorAll('[data-row-height],[data-row-bottom],[data-row-width]'))v.removeAttribute('transform');
  ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
  ui.draw();
  if(fields!==ui.fields||e.type!=='pointerup'||ui.busy)return;
  attempt(()=>{
   if(copy){
    if(!cell||other)throw Error('Для копии выберите свободную нишу.');
    const clip=copySheetDrawer(fields,slot,index,ui.sourceKeys);
    return afterDrawer(pasteSheetDrawer(fields,clip,address(cell.dataset),ui.sourceKeys));
   }
   if(release)return detach(slot,index,gap);
   if(snap){
    const result=dockSheetDrawer(fields,slot,index,mode,ui.sourceKeys,ui.current);
    return afterDrawer(result,result.index);
   }
   if(wide)return widen(slot,index,dir);
   if(mode==='width'&&width<face.width){
    if(restore&&width<=restore.width)return narrow(slot,index,restore.width);
    return narrowMenu(slot,index,dir,width);
   }
   if(mode!=='move')return resize(slot,index,height??face.height,width??face.width,mode==='bottom');
   if(other&&Number(other.dataset.sheetDrawer)===slot){
    const target=Number(other.dataset.row);
    apply(swapDrawerFaces(fields,slot,index,target,ui.sourceKeys),bankCell(fields,slot),'drawer',target);
   }else if(cell)relocate(slot,index,address(cell.dataset));
  });
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,finish);
}
