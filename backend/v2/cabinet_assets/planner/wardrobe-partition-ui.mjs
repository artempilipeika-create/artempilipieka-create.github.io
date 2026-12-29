import {editSheetPost} from './wardrobe-sheet-model.mjs';
import {supportPreview} from './wardrobe-sheet-art.mjs';
import {splitRailBay,editPartition,snapPartition,partitionLevels} from './wardrobe-partition.mjs';
import {branchShelf,columnOpenings,columnWidths,sectionWidths,splitAt,postLayout,postBridge,dividerKey} from './wardrobe-layout.mjs';
import {postBounds} from './wardrobe-post-height.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {verifyOpening} from './cabinet-openings.mjs';
import {footHeight} from './plinth-options.mjs';
import {enteredDistance,quantize,stepPicker} from './drawing-precision.mjs';

const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
export function choose(ui,title,options){
 const root=ui.drawing.parentElement,fields=ui.fields,box=element('div');
 root.querySelector('.partition-choice')?.remove();
 box.className='partition-choice';box.setAttribute('role','group');box.setAttribute('aria-label',title);
 box.append(element('p',title));
 for(const [text,fn] of [...options,['Отмена',()=>ui.draw()]]){
   const b=element('button',text);b.type='button';
   b.onclick=()=>{
    box.remove();if(ui.fields===fields&&!ui.busy)fn();
    if(ui.sheetActions&&document.activeElement===document.body){
     ui.drawing.tabIndex=-1;ui.drawing.focus({preventScroll:true});
    }
   };box.append(b);
 }
 root.append(box);box.querySelector('button').focus({preventScroll:true});return box;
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
   const physical=request.main||request.end&&request.nestedIndex==null&&request.postIndex==null&&zone?.kind==='shelves'&&!zone.postRanges&&!zone.branches?.length;
   result=(request.rodSide!=null?splitRailBay:physical?editSheetPost:editPartition)(ui.fields,{...request,assigned},ui.sourceKeys);
   const spec=wardrobeSpec(result.fields);
   if(request.branch||request.end||request.resetHeights)for(const property of ['machining','lighting','cutouts','partFits'])
    for(const [key,setting] of Object.entries(result.fields[property]??{}))
     if(setting&&(!Array.isArray(setting)||setting.length)&&!spec[property]?.[key])
      throw Error('Размер несовместим с настройкой детали «'+key+'». Проверьте её перед изменением ниши.');
   const built=buildCarcass(spec,{idPrefix:'partition-preview'});
   verifyOpening(built);
 }catch(e){
   if(e.chooseSide)choose(ui,e.message,[['Слева',()=>changePartition(ui,{...request,prefer:0})],['Справа',()=>changePartition(ui,{...request,prefer:1})]]);
   else{
    if(request.postIndex!=null||request.resetHeights){
      ui.render();
      const detail=ui.form?.querySelector?.('[data-post-ranges]');
      if(detail)detail.open=true;
    }else ui.draw();
    ui.output.textContent=e.message;ui.description.textContent=e.message;
     if(request.main||e.occupied||request.rodSide!=null)choose(ui,e.message,[]);
   }
   return;
 }
 ui.fields=result.fields;ui.sourceKeys=result.keys;ui.activeSection=result.section??section;
  if(request.main){ui.step=2;ui.view='sections';}
 ui.nicheIndex=result.level;ui.gapIndex=request.remove?result.level:0;ui.column=result.column??0;
 ui.shelfScopes={};ui.shelfDrafts={};ui.wholeWidth=false;
 ui.interior=request.remove?'cell':'split';ui.output.textContent='';ui.changed(true);
 // Removing a grip or its numeric popup can leave focus outside the dialog.
 // Keep keyboard undo on the drawing, unless another control took focus.
 if(request.end&&ui.sheetActions&&ui.drawing?.isConnected&&document.activeElement===document.body){
   ui.drawing.tabIndex=-1;ui.drawing.focus({preventScroll:true});
 }
 if(request.bridgeGap!=null||request.bridgeCount!=null||request.equalBridge){
   const detail=ui.form?.querySelector?.('[data-post-ranges]');
   if(detail)detail.open=true;
 }
 if(request.branch){
   const sub=ui.form?.querySelector?.('[data-branch-controls]');
   if(sub){
     sub.open=true;
     const id=request.branch.add?splitAt(ui.fields,section,level).branches.at(-1).id:request.branch.id;
     const target=sub.querySelector('[data-branch-index="'+id+'"]');
     if(target)target.open=true;
     (target??sub).scrollIntoView?.({block:'nearest'});
   }
 }
 if(request.postIndex!=null){
   const detail=ui.form?.querySelector?.('[data-post-ranges]');
   if(detail)detail.open=true;
 }
}
export function extendShelf(ui,cell){
 const {section,level,opening}=cell,zone=splitAt(ui.fields,section,level);
 if(zone?.kind!=='shelves')return;
 if(zone.postRanges){ui.output.textContent='Для продления через все колонки сначала верните перегородки на высоту ниши.';return;}
 const {columns}=zone,col=columns[cell.column],room=nicheOpenings(ui.fields,section)[level];
 if(opening>=col.gaps.length-1)return;
 const bounds=columnOpenings(room.bottom,room.top,col,ui.fields.thickness),base={section,level};
 choose(ui,columns.length>2?'Продлить полку через все колонки. Какую часть перегородок оставить?':'Продлить полку на всю ширину. Какую часть перегородки оставить?',[
   ['Нижнюю',()=>changePartition(ui,{...base,end:'top',mm:bounds[opening].top})],
   ['Верхнюю',()=>changePartition(ui,{...base,end:'bottom',mm:bounds[opening+1].bottom})]]);
}
// Dimensions in the existing production model are whole millimetres. Keep the
// step a property of the drawing tool, outside serialized wardrobe settings.
export function stepDistance(raw,step){
 return quantize(raw,step);
}
export function distanceInput(text,direction){
 return enteredDistance(text,direction);
}
export function preciseDrag(ui,drag,preview,finish){
 const doc=ui.drawing.ownerDocument;
 let text='',direction=1,active=true;
 const message=value=>{
   if(ui.moveReadout){ui.moveReadout.textContent=value;ui.moveReadout.hidden=!value;}
 };
 function move(raw,alt){
   drag.raw=raw;drag.alt=alt;
   if(!text&&raw)direction=Math.sign(raw);
   const exact=text?distanceInput(text,direction):null;
   drag.typed=exact!=null;
   drag.invalid=!!text&&exact==null;
   if(drag.invalid){message('Смещение '+text+' · введите целые мм');return;}
   const delta=exact??stepDistance(raw,ui.moveStep);
   const applied=preview(delta,alt||!!text);
   message((applied>0?'+':'')+applied+' мм · '+(text?'Enter — применить':'цифры + Enter')+' · Esc');
 }
 function key(e){
   if(!active||e.ctrlKey||e.metaKey||e.isComposing)return;
   if(e.key==='Alt'){
     if(drag.moved&&!drag.through)move(drag.raw??0,e.type==='keydown');
     return;
   }
   if(e.type!=='keydown')return;
   if(!/^[0-9+.,-]$/.test(e.key)&&!['Escape','Enter','Backspace','Delete'].includes(e.key))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(drag.through&&e.key!=='Escape')return;
   if(e.key==='Escape'||e.key==='Enter'){
     if(e.key==='Enter'&&(!drag.moved||drag.invalid))return;
     // Keyboard completion precedes the physical release. The click following
     // that release must not select another shelf or reopen the post editor.
     ui.endedDrawingPointer=drag.id;
     finish({pointerId:drag.id},e.key==='Escape');
     return;
   }
   if(e.key==='Backspace')text=text.slice(0,-1);
   else if(e.key==='Delete')text='';
   else if(e.key==='-'||e.key==='+')text=e.key+text.replace(/^[+-]/,'');
   else if(text.length<10)text+=e.key;
   drag.moved=true;
   move(drag.raw??0,drag.alt);
 }
 const cancel=()=>finish({pointerId:drag.id},true);
 const release=e=>{
   // A render can detach the captured SVG node before pointerup.
   if(e.pointerId===drag.id&&!ui.drawing.contains(e.target))cancel();
 };
 doc.addEventListener('keydown',key,true);doc.addEventListener('keyup',key,true);
 doc.addEventListener('pointerup',release,true);doc.addEventListener('pointercancel',release,true);
 doc.defaultView.addEventListener('blur',cancel);
 drag.stop=()=>{
   active=false;message('');
   doc.removeEventListener('keydown',key,true);doc.removeEventListener('keyup',key,true);
   doc.removeEventListener('pointerup',release,true);doc.removeEventListener('pointercancel',release,true);
   doc.defaultView.removeEventListener('blur',cancel);
   if(drag.target.hasPointerCapture(drag.id))drag.target.releasePointerCapture(drag.id);
 };
 drag.move=move;
}

export function zoomAt(box,x,y,ratio){
 return [x+(box[0]-x)/ratio,y+(box[1]-y)/ratio,box[2]/ratio,box[3]/ratio];
}
function drawingNavigation(ui){
 const root=ui.drawing;
 const controls=element('div'),label=element('label','Шаг '),step=stepPicker(1,n=>{ui.moveStep=n;help();}),reset=element('button');
 controls.className='drawing-navigation';
 ui.moveStep=Number(step.value);
 const precisionNote=element('small','Полки и стойки · от 1 мм');
 function help(){precisionNote.hidden=ui.moveStep>=1;}
 label.title='При движении введите смещение в мм и нажмите Enter. Alt отключает привязку, Esc отменяет перенос. Дробный шаг для пазов и подсветки.';
 label.append(step,precisionNote);help();
 reset.type='button';reset.title='Вписать чертёж. Колесо меняет масштаб, зажатое колесо перемещает чертёж.';
 reset.setAttribute('aria-label','Вписать чертёж');
 const output=ui.moveReadout=element('output');output.hidden=true;
 const group=element('span');group.className='mf-zoom-group';group.setAttribute('role','group');group.setAttribute('aria-label','Масштаб чертежа');
 function zoomButton(factor,caption,text){
   const b=element('button',text);b.type='button';b.dataset.zoomStep=String(factor);
   b.title=caption;b.setAttribute('aria-label',caption);
   b.onclick=()=>{
    if(!svg||ui.busy)return;
    const [x,y,w,h]=box;
    changeScale(x+w/2,y+h/2,factor);
   };
   return b;
 }
 group.append(zoomButton(.8,'Уменьшить чертёж','−'),reset,zoomButton(1.25,'Увеличить чертёж','+'));
 const mode=element('select');mode.setAttribute('aria-label','Размеры на чертеже');
 for(const [key,title] of [['outside','Снаружи'],['inside','В нишах'],['hidden','Скрыть']])mode.add(new Option(title,key));
 mode.onchange=()=>{ui.dimensionMode=mode.value;ui.draw();};
 const history=element('span');history.className='mf-sheet-history';
 for(const [redo,title] of [[false,'Отменить на чертеже'],[true,'Повторить на чертеже']]){
  const b=element('button',redo?'↷':'↶');b.type='button';b.title=title;b.setAttribute('aria-label',title);
  b.onclick=()=>{if(!ui.busy)ui.undoLayout(redo);};history.append(b);
 }
 controls.append(mode,label,group,history,output);
 let svg,base,box,view,pan,pressed;
 const scale=()=>base[2]/box[2];
 const paint=()=>{
   const value=box.join(' ');
   if(svg.getAttribute('viewBox')!==value)svg.setAttribute('viewBox',value);
   const pct=Math.round(scale()*100)+'%';
   if(reset.textContent!==pct)reset.textContent=pct;
 };
 reset.onclick=ui.fitDrawing=()=>{if(svg){box=base;paint();}};
 function changeScale(x,y,factor){
   const next=Math.max(.5,Math.min(12,scale()*factor));
   box=zoomAt(box,x,y,next/scale());paint();
 }
 const sync=()=>{
   const next=root.querySelector(':scope > svg[data-view][viewBox]');
   controls.hidden=!next;
   mode.hidden=history.hidden=next?.dataset.view!=='sections'||!ui.sheetActions;
   history.firstChild.disabled=!ui.layoutUndo?.length;history.lastChild.disabled=!ui.layoutRedo?.length;
   if(!next){view=svg=null;return;}
   svg=next;
   const incoming=svg.getAttribute('viewBox').trim().split(/[ ,]+/).map(Number);
   if(view!==svg.dataset.view||!base||incoming.some((v,i)=>v!==box[i])&&incoming.some((v,i)=>v!==base[i])){
     view=svg.dataset.view;base=box=incoming;
   }
   label.hidden=view!=='sections'||!svg.querySelector('[data-drag-mm],[data-post-end]');
   paint();
 };
 // The existing renderer replaces the artwork and restores its original
 // viewBox on every edit. Reapply the viewport only while on the same view.
 const observer=new MutationObserver(sync);
 observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['viewBox']});
 queueMicrotask(()=>{ui.zoom?.before(controls);sync();});
 root.addEventListener('click',e=>{
   if(ui.endedDrawingPointer!=null&&e.pointerId===ui.endedDrawingPointer){
     delete ui.endedDrawingPointer;e.preventDefault();e.stopImmediatePropagation();
   }
 },true);
 root.addEventListener('wheel',e=>{
   if(!svg||e.ctrlKey||e.metaKey||!e.deltaY||ui.busy)return;
   const m=svg.getScreenCTM();if(!m?.a||!m.d)return;
   e.preventDefault();if(pressed!=null)return;
   const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?200:1);
   changeScale((e.clientX-m.e)/m.a,(e.clientY-m.f)/m.d,Math.exp(-Math.max(-200,Math.min(200,d))*.002));
 },{passive:false});
 root.addEventListener('pointerdown',e=>{
   delete ui.endedDrawingPointer;
   if(!svg||ui.busy||pressed!=null)return;
   pressed=e.pointerId;
   if(e.button!==1)return;
   const m=svg.getScreenCTM();if(!m?.a||!m.d)return;
   e.preventDefault();e.stopPropagation();root.setPointerCapture(e.pointerId);
   pan={x:e.clientX,y:e.clientY,m,box};root.classList.add('drawing-panning');
 },true);
 root.addEventListener('pointermove',e=>{
   if(!pan||pressed!==e.pointerId||!svg)return;
   const [x,y,w,h]=pan.box;
   box=[x+(pan.x-e.clientX)/pan.m.a,y+(pan.y-e.clientY)/pan.m.d,w,h];paint();
 });
 const stop=e=>{
   if(e.type!=='blur'&&e.pointerId!==pressed)return;
   pressed=pan=null;root.classList.remove('drawing-panning');
 };
 for(const type of ['pointerup','pointercancel'])root.ownerDocument.addEventListener(type,stop,true);
 root.ownerDocument.defaultView.addEventListener('blur',stop);
 root.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});
}
export function wirePartition(ui){
 drawingNavigation(ui);
 const root=ui.drawing;let drag;
 const bridgeArgs=d=>({section:Number(d.section),level:Number(d.niche),postIndex:Number(d.supportIndex),
   end:d.supportEnd,bridgeGap:Number(d.bridgeGap)});
 root.addEventListener('keydown',e=>{
   const hit=e.target.closest?.('[data-bridge-gap]');
   if(!hit||drag||ui.busy||e.altKey||e.ctrlKey||e.metaKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopImmediatePropagation();
   const args=bridgeArgs(hit.dataset);
   const mm=Number(hit.dataset.branchValue)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1);
   changePartition(ui,{...args,mm});
   const match=[...root.querySelectorAll('[data-bridge-gap]')].find(el=>{
     const a=bridgeArgs(el.dataset);
     return Object.keys(a).every(k=>a[k]===args[k]);
   });
   match?.focus({preventScroll:true});
 },true);
 root.addEventListener('pointerdown',e=>{
   const target=e.target.closest('[data-post-end],[data-branch-move],[data-bridge-gap]');
   if(!target||ui.busy||e.button!==0||drag)return;
   const d=target.dataset,section=Number(d.section),level=Number(d.niche),end=d.postEnd;
   const matrix=target.ownerSVGElement.getScreenCTM();if(!matrix)return;
   if(d.bridgeGap!=null){
     const y=Number(d.branchValue);
     target.setPointerCapture(e.pointerId);
     drag={target,id:e.pointerId,...bridgeArgs(d),y,mm:y,scale:Number(d.scale)*matrix.d,start:e.clientY};
     preciseDrag(ui,drag,preview,finish);return;
   }
   if(d.branchMove){
     const width=d.branchMove==='width',y=Number(d.branchValue);
     const branch={id:Number(d.nestedIndex),...(width?{}:{column:Number(d.branchSide),opening:Number(d.branchLevel)})};
     target.setPointerCapture(e.pointerId);
     drag={target,id:e.pointerId,section,level,branch,width,y,mm:y,scale:Number(d.scale)*(width?matrix.a:matrix.d),start:width?e.clientX:e.clientY};
     preciseDrag(ui,drag,preview,finish);return;
   }
   const room=nicheOpenings(ui.fields,section)[level],zone=splitAt(ui.fields,section,level);
   const postIndex=d.postIndex==null?null:Number(d.postIndex),nestedIndex=d.nestedIndex==null?null:Number(d.nestedIndex);
   const posts=zone?.postRanges?postLayout(zone,room,ui.fields.thickness).posts:null;
   const main=d.mainPost!=null;
   const stops=main?[section,section+1].flatMap(i=>partitionLevels(ui.fields,i,0,end)):null;
   const bounds=postBounds(ui.fields,{section,level,main,postIndex,nestedIndex}),y=bounds[end];
   target.setPointerCapture(e.pointerId);
   drag={target,id:e.pointerId,section,level,end,postIndex,nestedIndex,room,posts,main,stops,y,mm:y,bounds,scale:Number(d.scale)*matrix.d,start:e.clientY};
   if(nestedIndex!=null||postIndex!=null){
    const stock=zone.postStock??18,span=sectionWidths(ui.fields)[section],k=Number(d.scale);
    const widths=columnWidths(zone,span),x=Number(target.querySelector('circle').getAttribute('cx'));
    const start=x-k*(nestedIndex!=null?bounds.axis:widths.slice(0,postIndex+1).reduce((a,w)=>a+w+stock,0)-stock/2);
    const cap=postIndex==null?null:postBridge(zone,postIndex,end);
    const boardKey=nestedIndex!=null?branchShelf(zone,bounds.slot,bounds.b.opening-(end==='bottom'?1:0)):cap?.key;
    const board=boardKey&&root.querySelector('[data-layout-panel="'+boardKey+'"]');
    const key=dividerKey(zone,nestedIndex!=null?100+nestedIndex:postIndex);
    const post=root.querySelector('[data-layout-panel="'+key+'"] rect');
    const origin=Number(post?.getAttribute('y')),h=Number(post?.getAttribute('height'));
    drag.support=dy=>{
     if(board){
      if(dy)board.setAttribute('transform','translate(0 '+dy+')');else board.removeAttribute('transform');
     }
     if(post){
      post.setAttribute('y',origin+(end==='top'?dy:0));
      post.setAttribute('height',Math.max(0,h+(end==='top'?-dy:dy)));
     }
    };
    drag.span=mm=>{
     if(nestedIndex!=null)return [start+bounds.x*k,bounds.w*k];
     const ranges=zone.postRanges?.slice()??zone.columns.slice(1).map(()=>null);
     ranges[postIndex]={...ranges[postIndex],[end]:mm-room.bottom};
     const {left,right}=postBridge({...zone,postRanges:ranges},postIndex,end);
     return [start+widths.slice(0,left).reduce((x,w)=>x+w+stock,0)*k,widths.slice(left,right).reduce((x,w)=>x+w+stock,-stock)*k];
    };
    if(nestedIndex!=null){
     const host=zone.branches.find(n=>n.id===bounds.b.parent);
     const parent=host?postBounds(ui.fields,{section,level,nestedIndex:host.id}):postLayoutForParent();
     function postLayoutForParent(){return zone.postRanges?postLayout(zone,room,ui.fields.thickness).columns[bounds.root]:room;}
     const col=(host??zone).columns[bounds.b.column],bays=columnOpenings(parent.bottom,parent.top,col,ui.fields.thickness);
     drag.stops=[bays[bounds.b.opening+(end==='top'?1:-1)]?.[end]??parent[end]];
    }
   }else if(!main)drag.support=supportPreview(ui,section,end==='top'?level:level-1,target);
   preciseDrag(ui,drag,preview,finish);
 });
 root.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const {start,scale}=drag;
   const delta=drag.width?e.clientX-start:start-e.clientY;
   if(!drag.moved&&Math.abs(delta)<3)return;
   drag.moved=true;
   drag.move(delta/scale,e.altKey);
 });
 function preview(delta,free){
   const {section,level,end,y,scale,target}=drag;
   if(drag.branch||drag.bridgeGap!=null){
     const offset=delta*Number(target.dataset.scale);
     drag.mm=y+delta;
     target.setAttribute('transform','translate('+(drag.width?offset+' 0':'0 '+(-offset))+')');
     target.classList.add('moving');
     ui.description.textContent=(drag.width?'Ширина слева':'Просвет под полкой')+' · '+y+' → '+drag.mm+' мм';
     return delta;
   }
   if(!drag.guide){
     const guide=drag.guide=document.createElementNS('http://www.w3.org/2000/svg','path');
     const c=target.querySelector('circle'),x=Number(c.getAttribute('cx'));
     const edge=Number(target.dataset.bound??c.getAttribute('cy'));
     const hit=ui.drawing.querySelector('.niche-target[data-section="'+section+'"][data-niche="'+level+'"] rect');
     const left=Number(hit?.getAttribute('x')??(x-60)),w=Number(hit?.getAttribute('width')??120);
     const right=drag.main?ui.drawing.querySelector('.niche-target[data-section="'+(section+1)+'"] rect'):null;
     guide.setAttribute('d','M'+left+' '+edge+'h'+(w+(right?Number(right.getAttribute('width'))+ui.fields.thickness*Number(target.dataset.scale):0)));
     guide.setAttribute('stroke','#68796f');guide.setAttribute('stroke-dasharray','4 2');guide.setAttribute('pointer-events','none');target.before(guide);
   }
   const tolerance=Math.min(70,7/scale);
   if(drag.main||drag.postIndex!=null||drag.nestedIndex!=null){
    const stops=drag.stops??[drag.room[end],...(drag.posts??[]).filter((_,i)=>i!==drag.postIndex).map(p=>p[end])];
    const raw=y+delta,near=stops.reduce((a,b)=>Math.abs(a-raw)<=Math.abs(b-raw)?a:b);
    drag.mm=!free&&Math.abs(raw-near)<=tolerance?near:raw;
   }else drag.mm=free?y+delta:snapPartition(ui.fields,section,level,end,y+delta,tolerance);
   const dy=(y-drag.mm)*Number(target.dataset.scale);
   if(drag.span){
    const [left,w]=drag.span(drag.mm);
    drag.guide.setAttribute('d','M'+left+' '+(target.dataset.bound??target.querySelector('circle').getAttribute('cy'))+'h'+w);
   }
   drag.support?.(dy);
   target.setAttribute('transform','translate(0 '+dy+')');
   target.classList.add('moving');
   const base=footHeight(ui.fields)+(ui.fields.elevation??0);
   const height=end==='top'?drag.mm-drag.bounds.bottom:drag.bounds.top-drag.mm;
   ui.description.textContent=(end==='top'?'Верх':'Низ')+' перегородки · '+(y+base)+' → '+(drag.mm+base)+' мм от пола · высота '+height+' мм';
   return drag.mm-y;
 }
 function finish(e,cancel=false){
   if(!drag||e.pointerId!==drag.id)return;
   drag.support?.(0);
   const {target,section,level,end,mm,guide,moved,y,stop,invalid,postIndex,nestedIndex,branch,width,bridgeGap,main}=drag;drag=null;
   stop();guide?.remove();target.removeAttribute('transform');target.classList.remove('moving');
   if(!moved&&(branch||bridgeGap!=null||ui.sheetActions))return;
   if(cancel||invalid||!moved||mm===y){ui.draw();return;}
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   if(bridgeGap!=null)changePartition(ui,{section,level,postIndex,end,bridgeGap,mm});
   else if(branch)changePartition(ui,{section,level,branch:{...branch,[width?'leftWidth':'dragHeight']:mm}});
   else changePartition(ui,{section,level,end,mm,main,postIndex,nestedIndex});
 }
 root.addEventListener('pointerup',e=>finish(e));
 root.addEventListener('pointercancel',e=>finish(e,true));
 root.addEventListener('lostpointercapture',e=>finish(e,true));
}
