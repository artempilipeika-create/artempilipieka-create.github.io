import {editPartition,snapPartition} from './wardrobe-partition.mjs';
import {columnOpenings,splitAt} from './wardrobe-layout.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {verifyOpening} from './cabinet-openings.mjs';
import {footHeight} from './plinth-options.mjs';

const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
function choose(ui,title,options){
 const root=ui.drawing.parentElement,fields=ui.fields,box=element('div');
 root.querySelector('.partition-choice')?.remove();
 box.className='partition-choice';box.setAttribute('role','group');box.setAttribute('aria-label',title);
 box.append(element('p',title));
 for(const [text,fn] of [...options,['Отмена',()=>ui.draw()]]){
   const b=element('button',text);b.type='button';
   b.onclick=()=>{box.remove();if(ui.fields===fields&&!ui.busy)fn();};box.append(b);
 }
 root.append(box);box.querySelector('button').focus({preventScroll:true});
}
export function changePartition(ui,request){
 if(ui.busy)return;
 const {section,level}=request,zone=splitAt(ui.fields,section,level);
 if(request.remove&&zone?.autoEnds?.length&&request.dropCaps==null){
   choose(ui,'Оставить полки Т-образного соединения?',[
     ['Оставить',()=>changePartition(ui,{...request,dropCaps:false})],
     ['Убрать вместе',()=>changePartition(ui,{...request,dropCaps:true})]]);
   return;
 }
 let result;
 try{
   const assigned=key=>{
     const id=ui.sourceKeys?.get(key);
     if(!id)return null;
     const panel=ui.current?.items.find(i=>i.item_id===id);
     return panel?[panel.body_variant_id,panel.blank_edge_overrides,panel.production_note]:null;
   };
   result=editPartition(ui.fields,{...request,assigned},ui.sourceKeys);
   const built=buildCarcass(wardrobeSpec(result.fields),{idPrefix:'partition-preview'});
   verifyOpening(built);
 }catch(e){
   if(e.chooseSide)choose(ui,e.message,[['Слева',()=>changePartition(ui,{...request,prefer:0})],['Справа',()=>changePartition(ui,{...request,prefer:1})]]);
   else{ui.draw();ui.output.textContent=e.message;ui.description.textContent=e.message;}
   return;
 }
 ui.fields=result.fields;ui.sourceKeys=result.keys;ui.activeSection=section;
 ui.nicheIndex=result.level;ui.gapIndex=request.remove?result.level:0;ui.column=0;
 ui.shelfScopes={};ui.shelfDrafts={};ui.wholeWidth=false;
 ui.interior=request.remove?'cell':'split';ui.output.textContent='';ui.changed(true);
}
export function extendShelf(ui,cell){
 const {section,level,opening}=cell,zone=splitAt(ui.fields,section,level);
 if(zone?.kind!=='shelves')return;
 const {columns}=zone,col=columns[cell.column],room=nicheOpenings(ui.fields,section)[level];
 if(opening>=col.gaps.length-1)return;
 const bounds=columnOpenings(room.bottom,room.top,col,ui.fields.thickness),base={section,level};
 choose(ui,'Продлить полку на всю ширину. Какую часть перегородки оставить?',[
   ['Нижнюю',()=>changePartition(ui,{...base,end:'top',mm:bounds[opening].top})],
   ['Верхнюю',()=>changePartition(ui,{...base,end:'bottom',mm:bounds[opening+1].bottom})]]);
}
export function wirePartition(ui){
 const root=ui.drawing;let drag;
 root.addEventListener('pointerdown',e=>{
   const target=e.target.closest('[data-post-end]');
   if(!target||ui.busy||e.button!==0||drag)return;
   const d=target.dataset,section=Number(d.section),level=Number(d.niche),end=d.postEnd;
   const matrix=target.ownerSVGElement.getScreenCTM();if(!matrix)return;
   const y=nicheOpenings(ui.fields,section)[level][end];
   target.setPointerCapture(e.pointerId);
   drag={target,id:e.pointerId,section,level,end,y,mm:y,scale:Number(d.scale)*matrix.d,start:e.clientY};
 });
 root.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const {section,level,end,y,start,scale,target}=drag;
   if(!drag.moved&&Math.abs(start-e.clientY)<3)return;
   if(!drag.moved){
     drag.moved=true;
     const guide=drag.guide=document.createElementNS('http://www.w3.org/2000/svg','path');
     const c=target.querySelector('circle'),x=Number(c.getAttribute('cx'));
     guide.setAttribute('d','M'+(x-60)+' '+c.getAttribute('cy')+'h120');
     guide.setAttribute('stroke','#1769b5');guide.setAttribute('stroke-dasharray','4 2');guide.setAttribute('pointer-events','none');target.prepend(guide);
   }
   drag.mm=snapPartition(ui.fields,section,level,end,y+(start-e.clientY)/scale,Math.min(70,7/scale));
   target.setAttribute('transform','translate(0 '+((y-drag.mm)*Number(target.dataset.scale))+')');
   target.classList.add('moving');
   ui.description.textContent=(end==='top'?'Верх':'Низ')+' перегородки · '+(drag.mm+footHeight(ui.fields)+(ui.fields.elevation??0))+' мм от пола';
 });
 function finish(e,cancel=false){
   if(!drag||e.pointerId!==drag.id)return;
   const {target,section,level,end,mm,guide,moved,y}=drag;drag=null;
   guide?.remove();target.removeAttribute('transform');target.classList.remove('moving');
   if(cancel||!moved||mm===y){ui.draw();return;}
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   changePartition(ui,{section,level,end,mm});
 }
 root.addEventListener('pointerup',e=>finish(e));
 root.addEventListener('pointercancel',e=>finish(e,true));
 root.addEventListener('lostpointercapture',e=>finish(e,true));
}
