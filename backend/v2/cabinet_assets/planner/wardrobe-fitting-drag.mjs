import {adjustableHeight,fittingCatalogue as products,isFittedRod,planFitting,horizontalLimits} from './wardrobe-fittings.mjs';
import {alternativeFame,fameAxisDrop,fittingLimits,fittingPlacement} from './wardrobe-fitting-motion.mjs';
import {sameRodCell} from './wardrobe-rods.mjs';
import {splitAt} from './wardrobe-layout.mjs';
import {bridgeTarget,cellLabel} from './wardrobe-hardware-bays.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});
export const components=p=>(p.components??[]).map(c=>{
 const name=c.name.match(/FAME\/[123]/)?.[0]??c.name;
 return name+' · '+c.sku+' × '+c.qty;
}).join(' · ');
function apply(ui,result){
 const {item,fit}=result;
 ui.fields={...ui.fields,fittings:result.fittings};
 ui.hardwareBridge=item.bridge||item.nested!=null?item:null;
 ui.activeSection=item.section;ui.nicheIndex=item.level;ui.column=item.column??0;ui.gapIndex=item.opening??item.level;
 ui.interior=isFittedRod(item)?'rod':'fitting';
 if(ui.interior==='rod'){ui.rodFamily='fame';ui.fameId=item.id;ui.fameMount=fit.p.mount;ui.replaceRodId=null;}
 else ui.fittingCategory=fit.p.category;
 ui.chosenShelf=null;ui.wholeWidth=false;
 ui.changed(true);
 ui.output.textContent=cellLabel(item)+' · AKS '+fit.p.article+(fit.p.category==='rods'?' · '+components(fit.p):'');
}
function pickAlternative(ui,source,target,request,options,reason){
 const dialog=element('dialog'),f=ui.fields,stamp=JSON.stringify(f);
 dialog.className='mf-fitting-choice';dialog.setAttribute('aria-label','Выбор подходящего комплекта FAME');
 dialog.append(element('h3',cellLabel(target)),element('p',reason),element('small','Можно заменить артикул с сохранением отделки. Исходная комплектация сохранится до выбора.'));
 for(const {fit,labels} of options){
  const p=fit.p,b=button('AKS '+p.article+' · '+p.name,()=>{
   dialog.close();
   if(f!==ui.fields||JSON.stringify(f)!==stamp||ui.busy){ui.output.textContent='Ниша изменилась. Выберите штангу ещё раз.';return;}
   try{apply(ui,fittingPlacement(f,source,target,{...request,variant:fit.variant},ui.previewBuilt?.installedLevels,ui.previewBuilt?.parts));}
   catch(e){ui.output.textContent=e.message;}
  });
  b.append(element('small',components(p)),element('small','Опоры · '+labels.join(', ')));
  dialog.append(b);
 }
 dialog.append(button('Оставить как есть',()=>dialog.close()));
 const close=()=>dialog.close();
 ui.dialog.addEventListener('close',close,{once:true});
 dialog.addEventListener('close',()=>{ui.dialog.removeEventListener('close',close);dialog.remove();},{once:true});
 ui.dialog.append(dialog);dialog.showModal();
}
export function moveFitting(ui,source,target,request={}){
 const {installedLevels:levels,parts}=ui.previewBuilt??{};
 try{apply(ui,fittingPlacement(ui.fields,source,target,request,levels,parts));}
 catch(error){
  const options=alternativeFame(ui.fields,source,target,request,levels,parts);
  if(options.length)pickAlternative(ui,source,target,request,options,error.message);
  else ui.output.textContent=error.message;
 }
}
function hitCell(ui,e){
 for(const el of document.elementsFromPoint(e.clientX,e.clientY)){
  const hit=el.closest('.niche-target,.mf-rod-bay');if(!hit||!ui.drawing.contains(hit))continue;
  if(hit.dataset.bridgeSlot)return {hit,cell:bridgeTarget(hit.dataset)};
  const d=hit.dataset,section=Number(d.section),level=Number(d.niche),zone=splitAt(ui.fields,section,level);
  if(zone&&d.column==null)continue;
  return {hit,cell:{section,level,...(zone?{column:Number(d.column),opening:Number(d.opening??0)}:{})}};
 }
}
export function wireFittingDrag(ui){
 const root=ui.drawing;let drag;
 const clear=()=>{
  if(!drag)return;
  const {mark,frame,id}=drag;drag=null;
  mark?.classList.remove('mf-fitting-target');frame.remove();
  if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
 };
 root.addEventListener('pointerdown',e=>{
  const hit=e.target.closest('[data-fitting-id]');
  if(!hit||ui.busy||e.button!==0||ui.step!==2||ui.view!=='sections'||drag)return;
  const source=ui.fields.fittings?.find(v=>v.id===hit.dataset.fittingId);
  const matrix=hit.parentNode.getScreenCTM()?.inverse();
  if(!source||!matrix||!Number.isFinite(matrix.d))return;
  let fit;try{fit=planFitting(ui.fields,source,ui.previewBuilt?.installedLevels);}catch{return;}
  const frame=document.createElementNS('http://www.w3.org/2000/svg','rect');
  for(const [i,key] of ['x','y','width','height'].entries())frame.setAttribute(key,hit.dataset.bounds.split(' ')[i]);
  frame.setAttribute('pointer-events','none');frame.setAttribute('data-fitting-shadow','');
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,matrix,source,frame,hit,scale:Number(hit.dataset.scale),
   fields:ui.fields,axis:fit.y,placementX:fit.x,copy:e.ctrlKey||e.metaKey};
  hit.setPointerCapture(e.pointerId);
 },true);
 function request(e){
  const {matrix:m,axis,scale,copy}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  const deltaY=m.b*dx+m.d*dy;
  const deltaX=m.a*dx+m.c*dy;
  return {dx:deltaX,dy:deltaY,params:{axis:axis-deltaY/scale,snapFameAxis:true,x:drag.placementX+deltaX/scale,copy:copy||e.ctrlKey||e.metaKey}};
 }
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
  drag.moved=true;
  const {dx,dy,params}=request(e),target=hitCell(ui,e),{frame,source}=drag;
  if(!frame.isConnected)drag.hit.parentNode.append(frame);
  frame.setAttribute('transform','translate('+dx+' '+dy+')');
  if(drag.mark!==target?.hit){drag.mark?.classList.remove('mf-fitting-target');drag.mark=target?.hit;drag.mark?.classList.add('mf-fitting-target');}
  try{
   if(!target)throw Error('Перетащите механизм внутрь проёма.');
   const {fit}=fittingPlacement(ui.fields,source,target.cell,params,ui.previewBuilt?.installedLevels,ui.previewBuilt?.parts);
   const shift=adjustableHeight(fit.p)?' · '+(fit.p.mount==='tray'?'снизу ':'сверху ')+(fit.offset+(fameAxisDrop(fit.p.mount)??0))+' мм':'';
   ui.description.textContent=(params.copy?'Копия · ':'')+cellLabel(fit)+' · '+fit.p.article+shift;
   frame.dataset.valid='yes';
  }catch(error){frame.dataset.valid='no';ui.description.textContent=error.message;}
 });
 root.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {source,fields,moved}=drag,{params}=request(e),target=hitCell(ui,e);
  clear();if(!moved)return;
  ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
  if(fields!==ui.fields||ui.busy)return;
  if(!target){ui.output.textContent='Перенос отменён. Выберите свободный проём.';return;}
  if(!params.copy&&sameRodCell(source,target.cell)&&!horizontalLimits(products[source.variant],0)&&(!adjustableHeight(products[source.variant])||source.lockHeight)){
   ui.output.textContent=source.lockHeight?'Сначала снимите фиксацию высоты.':'Высоту задаёт опорная плита. Для переноса выберите другой проём.';return;
  }
  moveFitting(ui,source,target.cell,params);
 });
 for(const type of ['pointercancel','lostpointercapture'])root.addEventListener(type,e=>{if(drag?.id===e.pointerId)clear();});
 ui.dialog.addEventListener('close',clear);
 ui.dialog.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();clear();}},true);
}

export function fittingDepth(ui,box,v,fit,edit){
 const {p,room}=fit,limit=fittingLimits(p,room);
 const group=element('details'),caption=element('p'),row=element('div');
 group.open=ui.fittingDepth===v.id;
 group.ontoggle=()=>{if(group.isConnected){if(group.open)ui.fittingDepth=v.id;else if(ui.fittingDepth===v.id)delete ui.fittingDepth;}};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 let front=fit.depth,side=ui.fittingTop!==v.id;
 const setView=flag=>{side=flag;ui.fittingTop=side?null:v.id;paint();};
 const left=button('Вид сбоку',()=>setView(true)),above=button('Вид сверху',()=>setView(false));
 row.append(left,above);
 svg.setAttribute('viewBox','0 0 300 102');svg.setAttribute('width','100%');
 svg.setAttribute('aria-label','Глубина установки AKS '+p.article);
 svg.dataset.fittingDepth=v.id;
 const d=room.usableDepth,k=260/d;
 function paint(){
  const x=20+(d-front)*k,X=x+(p.bounds[0][2]-p.anchor[2])*k,W=(p.bounds[1][2]-p.bounds[0][2])*k;
  const height=side?room.high-room.low:room.width;
  const low=side?fit.box[0][1]-room.low:fit.box[0][0]-room.left;
  const high=side?fit.box[1][1]-room.low:fit.box[1][0]-room.left;
  left.setAttribute('aria-pressed',String(side));above.setAttribute('aria-pressed',String(!side));
  svg.innerHTML='<rect x="20" y="12" width="260" height="62" fill="#eef5f1" stroke="#688171"/>'+
   '<rect x="'+X+'" y="'+(12+62*(1-high/height))+'" width="'+W+'" height="'+Math.max(3,62*(high-low)/height)+'" fill="#256951"/>'+
   '<path d="M'+x+' 7V78" stroke="#1769b5" stroke-width="2"/><circle cx="'+x+'" cy="42" r="6" fill="#1769b5"/>'+
   '<g font-size="12"><text x="20" y="95">Сзади</text><text x="280" y="95" text-anchor="end">Спереди</text></g>';
  caption.textContent='До точки установки от переднего края '+front+' мм · сзади '+(d-front)+' мм';
 }
 if(!v.lockDepth){
  const pick=e=>{
   const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   front=Math.max(limit.near,Math.min(limit.far,Math.round((280-point.x)/k)));paint();
  };
  svg.onpointerdown=e=>{if(e.button===0){svg.setPointerCapture(e.pointerId);pick(e);}};
  svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))pick(e);};
  svg.onpointerup=e=>{
   if(!svg.hasPointerCapture(e.pointerId))return;
   pick(e);svg.releasePointerCapture(e.pointerId);edit({frontInset:front});front=fit.depth;paint();
  };
  svg.onpointercancel=()=>{front=fit.depth;paint();};
 }
 group.append(element('summary','Положение по глубине'),row,svg,caption);
 if(!v.lockDepth&&v.frontInset!=null)group.append(button('Вернуть штатную глубину',()=>edit({frontInset:null})));
 box.append(group);paint();
}
