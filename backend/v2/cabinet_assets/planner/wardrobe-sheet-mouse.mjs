import {splitAt} from './wardrobe-layout.mjs';
import {heightLimits,widthLocked} from './wardrobe-cells.mjs';
import {adjustableHeight,fittingCatalogue,isFittedRod} from './wardrobe-fittings.mjs';
import {arrow} from './wardrobe-sheet-art.mjs';

export const sheetParts='.shelf-target,.divider-handle,[data-post-end],[data-branch-move],[data-bridge-gap],[data-sheet-drawer],[data-rod-id],[data-fitting-id]';
export const partAt=target=>target?.closest?.(sheetParts);
export const sheetCell=d=>({section:Number(d.section),level:Number(d.niche??d.shelfIndex),column:d.column==null?null:Number(d.column),opening:Number(d.opening??0)});

// Selecting a detail can rebuild the entire SVG between the two clicks.
// Compare the physical address, including the opening and the individual face.
export function clickKey(hit){
 const d=hit.dataset;
 return JSON.stringify([d.section,d.niche,d.column,d.opening,d.shelfIndex,d.dragMm,d.postEnd,
  d.mainPost,d.postIndex,d.nestedIndex,d.branchMove,d.branchSide,d.branchLevel,d.supportIndex,
  d.supportEnd,d.bridgeGap,d.rodId,d.fittingId,d.sheetDrawer,d.row]);
}
export function doublePress(previous,current){
 return previous&&previous.key===current.key&&previous.fields===current.fields&&
  current.at>=previous.at&&(current.detail===2||current.at-previous.at<=440)&&
  Math.hypot(current.x-previous.x,current.y-previous.y)<=5;
}

// A spanning board or rail only changes length with a real internal support.
// Always drive the opening immediately LEFT of that post. This keeps the
// opposite end fixed even when the user pulls the left edge of a middle bay.
export function sideSupport(f,cell,dir){
 if(cell.bridge||cell.nested!=null)return null;
 const {section,level,column}=cell,local=column!=null;
 const zone=local&&splitAt(f,section,level);
 if(local&&(!zone?.columns||zone.kind!=='shelves'))return null;
 const i=(local?column:section)-(dir<0?1:0);
 if(i<0||i+1>=(local?zone.columns.length:f.sections))return null;
 const post=local?{section,level,column:i,opening:0}:{section:i,level:0,column:null,opening:0};
 if(local?zone.columnLocks?.includes(i+1):f.widthLocks?.some(v=>v!=null)||f.front?.widthMode&&f.dividerPositions)return null;
 return widthLocked(f,post)?null:post;
}
export function nearEnd(x,width){
 const grip=Math.min(14,width*.21);
 return width<32||x<0||x>width?0:x<grip?-1:x>width-grip?1:0;
}
function support(root,fields,cell,dir,mid){
 const post=sideSupport(fields,cell,dir);
 if(!post)return;
 const key='.divider-handle[data-section="'+post.section+'"]'+(post.column==null?':not([data-column])':
  '[data-niche="'+post.level+'"][data-column="'+post.column+'"]');
 const handle=root.querySelector(key);
 if(!handle||handle.closest('[visibility=hidden]'))return;
 const box=handle.getBoundingClientRect();
 if(mid>=box.top&&mid<=box.bottom)return handle;
}
function movement(ui,hit){
 const f=ui.fields,d=hit.dataset,cell=sheetCell(d);
 if(d.sheetDrawer!=null)return {drawer:true,hint:'Шуфляда '+(+d.row+1)+' · за середину перемещайте, за край меняйте размер'};
 if(d.postEnd)return {y:true,grip:true,hint:(d.postEnd==='top'?'Верх':'Низ')+' перегородки · потяните по высоте'};
 if(d.branchMove||d.bridgeGap!=null){
  const x=d.branchMove==='width';
  return {x,y:!x,hint:x?'Вложенная перегородка · ширина слева':'Полка · высота проёма под полкой'};
 }
 if(d.dragMm==='width'){
  const x=!!sideSupport(f,cell,1);
  return {x,grip:true,hint:x?'Перегородка · за середину меняйте ширину проёмов, за концы — высоту':'Положение перегородки зафиксировано'};
 }
 if(d.shelfIndex!=null){
  const {reason}=heightLimits(f,cell);
  return {cell,y:!reason,hint:reason||'Полка · тяните вверх или вниз. Щелчок открывает крепёж'};
 }
 const side=d.rodId?'rods':'fittings';
 const item=f[side]?.find(v=>v.id===(d.rodId??d.fittingId));
 if(!item||!d.rodId&&!isFittedRod(item))return;
 const fixed=!d.rodId&&!adjustableHeight(fittingCatalogue[item.variant]);
 return {cell:item,y:!fixed&&!item.lockHeight,hint:fixed?'Штанга · высоту задают держатели':
  item.lockHeight?'Штанга · высота зафиксирована':'Штанга · перемещайте по высоте или в другую нишу'};
}

export function wireSheetMouse(ui,start){
 const root=ui.drawing;
 let last,guide,caption;
 function clear(){
  if(!last)return;
  guide?.remove();guide=null;
  last.hit.removeAttribute('data-sheet-cursor');
  last.post?.removeAttribute('data-sheet-support');
  if(caption&&ui.description.textContent===caption.value)ui.description.textContent=caption.original;
  last=null;caption=null;
 }
 function identify(e){
  if(!ui.sheetActions||ui.view!=='sections'||ui.busy||ui.pending||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const hit=partAt(e.target);
  if(!hit?.closest('svg[data-view=sections]'))return;
  const d=hit.dataset;
  if(d.scale==null)return;
  let part;
  try{part=last?.hit===hit?last.part:movement(ui,hit);}catch{return;}
  if(!part)return;
  let dir=0,post;
  if(part.cell){
   const box=hit.getBoundingClientRect();
   dir=nearEnd(e.clientX-box.left,box.width);
   if(dir)post=support(root,ui.fields,part.cell,dir,box.top+box.height/2);
  }
  const grip=e.target.closest('[data-row-width],[data-row-height],[data-row-bottom]');
  return {hit,part,post,dir,grip};
 }
 function hover(e){
  if(e.buttons||e.pointerType==='touch'){clear();return;}
  const focus=identify(e);
  if(!focus){clear();return;}
  const {hit,part,post,dir,grip}=focus;
  if(last?.hit===hit&&last.post===post&&last.grip===grip)return;
  clear();last=focus;
  const x=!!(post||part.x||grip?.dataset.rowWidth),y=!x&&!!(part.y||grip);
  const hint=post?'Ширина вместе с перегородкой · '+(dir<0?'левый':'правый')+' край':grip?
   (x?'Ширина шуфляды':'Высота фасада')+' · '+(x?(grip.dataset.rowWidth<0?'левый':'правый'):grip.hasAttribute('data-row-bottom')?'нижний':'верхний')+' край':part.hint;
  const original=ui.description.textContent;
  if(original===sheetHint&&root.clientWidth>440){
   const value=hint+'. Двойной щелчок — точный размер.';
   ui.description.textContent=value;caption={original,value};
  }
  if(!grip)hit.dataset.sheetCursor=x?'x':y?'y':part.drawer?'move':'fixed';
  if(post)post.dataset.sheetSupport='';
  const svg=hit.ownerSVGElement,rect=hit.querySelector('rect')?.getBBox(),k=svg.getScreenCTM()?.a;
  if(!rect||!k||grip||part.grip)return;
  const m=rect.x+rect.width/2,cy=rect.y+rect.height/2;
  const r=Math.min(5.2,10/k,rect.width*.19);
  const arrowX=post?m+dir*(rect.width/2-r-1):m;
  if(!x&&!y&&!part.drawer)return;
  guide=document.createElementNS(svg.namespaceURI,'g');
  guide.setAttribute('pointer-events','none');guide.setAttribute('aria-hidden','true');
  guide.setAttribute('data-sheet-guide',post?'edge':x?'width':y?'height':'move');
  guide.innerHTML=arrow(arrowX,cy,y,r,part.drawer);
  svg.append(guide);
 }
 // Intercept only a genuine edge. The original drag code owns capture,
 // snapping, fixed dimensions, validation, undo and the final recalculation.
 root.addEventListener('pointerdown',e=>{
  if(e.button!==0){clear();return;}
  const focus=identify(e);clear();
  if(!focus?.post)return;
  e.stopImmediatePropagation();
  start(e,focus.post,focus.hit);
 },true);
 root.addEventListener('pointermove',hover);
 root.addEventListener('pointerleave',clear);
 root.addEventListener('wheel',clear,{passive:true});
 ui.dialog.addEventListener('close',clear);
 return clear;
}
export const sheetHint='+ добавить · Двойной щелчок или Enter для размера · Стрелки 1 мм, с Shift 10 мм · Пробел 3D · Delete удалить · Ctrl + Z отменить';
