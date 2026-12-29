import {editingCommand,commandKey,drawingCommand} from './wardrobe-commands.mjs';
import {localOptions} from './cabinet-workspace.mjs';
import {snapPanel,moveOptions,panelClearance,panelDragChoices,cabinetPanelStops} from './wardrobe-panel-move.mjs';
import {quantize,readStep,enteredDistance} from './drawing-precision.mjs';

const settings=['lighting','machining','cutouts','partFits'];
const ownKey=id=>'custom-'+id;
export function copyPanels(fields,ids){
 return (fields.nichePanels??[]).filter(p=>ids.includes(p.id)).map(panel=>{
  const data={};
  for(const key of settings)if(fields[key]?.[ownKey(panel.id)]!=null)data[key]=fields[key][ownKey(panel.id)];
  return structuredClone({panel,data});
 });
}
export function removePanels(fields,ids){
 fields.nichePanels=(fields.nichePanels??[]).filter(p=>!ids.includes(p.id));
 if(!fields.nichePanels.length)delete fields.nichePanels;
 for(const id of ids)for(const key of settings)if(fields[key])delete fields[key][ownKey(id)];
}
const sameCell=(a,b)=>a.section===b.section&&a.level===b.level&&(a.column??null)===(b.column??null)&&(!Number.isInteger(b.column)||a.opening===b.opening);
export function pastePanels(fields,rows,target,delta){
 if(!rows.length)throw Error('Выберите собственную деталь.');
 if(target&&rows.some(r=>!sameCell(r.panel,rows[0].panel)))throw Error('Для вставки в одну нишу выберите детали из одной исходной ниши.');
 const source=rows.map(r=>r.panel),t=fields.thickness;
 if(!delta){
  const sideways=source.every(p=>p.axis==='side');
  const span=sideways?Math.max(...source.map(p=>p.left+t))-Math.min(...source.map(p=>p.left)):
   Math.max(...source.map(p=>p.floor+(p.axis==='side'?p.length:p.axis==='back'?p.width:t)))-Math.min(...source.map(p=>p.floor));
  const step=target&&!sameCell(source[0],target)?0:span+10;
  delta=sideways?[step,0]:[0,step];
 }
 return rows.map(({panel,data})=>{
  const p={...panel,id:crypto.randomUUID().replaceAll('-','').slice(0,10),left:panel.left+delta[0],floor:panel.floor+delta[1]};
  if(target){
   p.section=target.section;p.level=target.level;p.opening=target.opening??0;
   if(target.column==null)delete p.column;else p.column=target.column;
  }
  (fields.nichePanels??=[]).push(p);
  for(const key of settings)if(data[key]!=null)(fields[key]??={})[ownKey(p.id)]=structuredClone(data[key]);
  return p.id;
 });
}
export function adjustPanel(p,dx,dy,resize,edge){
 if(p.positionLocked&&(!resize||edge==='left'||edge==='bottom'))throw Error('Положение детали «'+p.name+'» зафиксировано. Снимите фиксацию на чертеже.');
 if(resize&&edge==='left'){p.left+=dx;p.length-=dx;return;}
 if(resize&&edge==='bottom'){p.floor+=dy;if(p.axis==='side')p.length-=dy;else p.width-=dy;return;}
 if(!resize){p.left+=dx;p.floor+=dy;}
 else if(p.axis==='side')p.length+=dy;
 else{p.length+=dx;if(p.axis==='back')p.width+=dy;}
}

export function wireOwnPanels(ui,{apply,validate,edit,active,clearShelves,volume,mirror}){
 const root=ui.drawing,selector='[data-own-panel]';
 let ids=[],drag=null,ignoreClick=false;
 const hit=e=>e.target.closest(selector);
 const nodes=()=>[...root.querySelectorAll(selector)];
 const parts=()=>ui.fields?.nichePanels??[];
 const chosen=()=>parts().filter(p=>ids.includes(p.id));
 const enabled=()=>!ui.busy&&!ui.pending&&ui.step===2&&ui.view==='sections'&&ui.dialog.open&&
  !ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure');
 const mark=()=>{for(const n of nodes())n.setAttribute('aria-pressed',String(ids.includes(n.dataset.ownPanel)));};
 const reset=()=>{ids=[];mark();};
 ui.ownSelection={reset,keys:()=>chosen().map(p=>ownKey(p.id)),pick(id,extend){
  if(!enabled()||!parts().some(p=>p.id===id))return;
  clearShelves();
  ids=extend?(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]):[id];
  describe();
 }};
 new MutationObserver(mark).observe(root,{childList:true});
 ui.dialog.addEventListener('close',()=>{ids=[];drag=null;ui.ownClip=null;});
 const take=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const popup=(x,y,label,quick,actions)=>{
  if(typeof HTMLElement.prototype.showPopover!=='function')return;
  ui.dialog.querySelector('.mf-niche-popup:popover-open')?.hidePopover();
  const menu=document.createElement('div'),title=document.createElement('strong');
  menu.popover='manual';menu.className='mf-niche-popup';menu.dataset.ownMenu='';
  if(quick)menu.dataset.quick='';
  menu.setAttribute('role','group');menu.setAttribute('aria-label','Действия с деталью');
  const fields=ui.fields,selection=ids.join(',');
  title.textContent=label;menu.append(title);
  const ctrl=new AbortController(),close=()=>{ctrl.abort();menu.remove();};
  for(const [text,run] of [...actions,['Закрыть',()=>{}]]){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    b.onclick=()=>{close();if(enabled()&&ui.fields===fields&&selection===ids.join(','))run();};
    menu.append(b);
  }
  const opt={capture:true,signal:ctrl.signal};
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},opt);
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){take(e);close();}
   else if(!menu.contains(e.target))close();
  },opt);
  ui.dialog.addEventListener('close',close,{signal:ctrl.signal});
  menu.ontoggle=e=>{if(e.newState==='closed')close();};
  ui.dialog.append(menu);menu.showPopover();
  const b=menu.getBoundingClientRect();
  menu.style.left=Math.max(6,Math.min(x+15+b.width<innerWidth?x+12:x-b.width-12,innerWidth-b.width-6))+'px';
  menu.style.top=Math.max(6,Math.min(y-12,innerHeight-b.height-6))+'px';
  if(!quick)menu.querySelector('button').focus({preventScroll:true});
 };
 function copy(){
  ui.ownClip=copyPanels(ui.fields,ids);ui.shelfClip=ui.partClip=null;
  ui.output.textContent='Скопировано деталей · '+ids.length+'. Выберите нишу и нажмите '+commandKey('paste')+'.';
 }
 function duplicate(){
  let added;
  if(apply(f=>{added=pastePanels(f,copyPanels(f,ids));})){ids=added;describe();}
 }
 const remove=()=>{if(apply(f=>removePanels(f,ids)))reset();};
 function menu(p,e,quick){
  if(quick&&!localOptions().menus)return;
  const go=view=>{ui.partKey=ownKey(p.id);ui.partFitOpen=ui.partKey;ui.lightIndex=0;
   ui.cutDraft=ui.cutIndex=null;ui.step=0;ui.view=view;ui.render();};
  const actions=[['Редактировать',()=>edit(p)],['Копировать',copy],['Дублировать',duplicate]];
  if(!quick)actions.push(['Переместить',()=>{edit(p);ui.form.querySelector('.mf-own-panel input[data-offset]')?.focus();}],
    [p.positionLocked?'Снять фиксацию положения':'Зафиксировать положение',()=>apply(f=>{
     const q=f.nichePanels.find(row=>row.id===p.id);
     if(q.positionLocked)delete q.positionLocked;else q.positionLocked=true;
    })],
    ['Отзеркалить обработку',()=>apply(f=>mirror(f,ownKey(p.id)))],
    ['Скрыть',()=>{ui.shelfVisibility('hide',[ownKey(p.id)]);reset();}],
    ['Показать только выбранное',()=>ui.shelfVisibility('isolate',[ownKey(p.id)])],
    ['Показать все детали',()=>ui.shelfVisibility('showAll',[])]);
  actions.push(['Обработка детали',()=>go('machining')],['Подсветка',()=>go('lighting')],['Удалить',remove]);
  popup(e.clientX,e.clientY,p.name,quick,actions);
 }
 const describe=()=>{
  mark();
  const a=chosen(),p=a[0];
  if(p)ui.description.textContent=(a.length===1?p.name+' · '+p.length+' × '+p.width+' мм':'Выбрано деталей · '+a.length)+' · Двойной щелчок для размеров · Ctrl и перетаскивание для копии';
 };
 for(const type of ['click','dblclick','contextmenu'])root.addEventListener(type,e=>{
  const target=hit(e);
  if(!target){if(type==='click')reset();return;}
  if(!enabled())return;
  take(e);
  if(type==='click'&&(ignoreClick||e.shiftKey||e.ctrlKey||e.metaKey||ids.length>1&&e.detail))return;
  ids=[target.dataset.ownPanel];clearShelves();describe();
  const p=chosen()[0];if(!p)return;
  if(type!=='contextmenu')edit(p,type==='click'&&!!e.detail);
  if(type==='contextmenu'||type==='click'&&e.detail===1)menu(p,e,type==='click');
 },true);
 root.addEventListener('pointerdown',e=>{
  ignoreClick=false;
  const target=hit(e);
  if(!target){reset();return;}
  if(!enabled()||e.button!==0||drag)return;
  take(e);clearShelves();
  const id=target.dataset.ownPanel,size=e.target.hasAttribute('data-own-resize');
  if(size||!e.shiftKey&&!ids.includes(id))ids=[id];
  else if(e.shiftKey)ids=ids.includes(id)?ids.filter(i=>i!==id):[...ids,id];
  describe();target.focus({preventScroll:true});
  if(!ids.includes(id))return;
  const scale=+target.dataset.scale*target.getScreenCTM().a;
  if(!(scale>0))return;
  let boxes;
  try{boxes=chosen().map(volume);}catch(error){ui.output.textContent=error.message;return;}
  const box=ids.length===1?boxes[0]:null;
  drag={target,size,edge:e.target.dataset.ownResize,scale,id:e.pointerId,x:e.clientX,y:e.clientY,copy:!size&&(e.ctrlKey||e.metaKey),text:'',dx:0,dy:0,box,boxes};
  if(box&&!size)drag.stops=cabinetPanelStops(ui.previewBuilt,chosen()[0],box);
  target.setPointerCapture(e.pointerId);
 },true);
 const mutate=(f,d)=>{
  if(d.copy)return pastePanels(f,copyPanels(f,ids),null,[d.dx,d.dy]);
  for(const p of f.nichePanels)if(ids.includes(p.id))adjustPanel(p,d.dx,d.dy,d.size,d.edge);
  return ids;
 };
 function end(commit){
  const d=drag;drag=null;
  if(!d.box)ui.description.removeAttribute('title');
  ignoreClick=!!d.moved;
  if(d.target.hasPointerCapture(d.id))d.target.releasePointerCapture(d.id);
  if(commit&&d.moved&&d.valid!==false&&(d.dx||d.dy)){
   let selection;
   if(apply(f=>{selection=mutate(f,d);}))ids=selection;
  }else if(d.moved){
   ui.draw();
   if(commit&&d.error){
    ui.output.textContent=d.error;
    if(!d.textInvalid&&(d.size||d.copy||!chosen().some(p=>p.positionLocked))){
     const selected=chosen(),p=selected[0],others=parts().filter(q=>d.copy||q.id!==p.id);
     const valid=offset=>{
      try{const copy=structuredClone(ui.fields);mutate(copy,{...d,...offset});validate(copy);return true;}
      catch{return false;}
     };
     const options=d.box&&!d.size?moveOptions(p,ui.fields.thickness,d.box,others,d.dx,d.dy,valid):
       panelDragChoices(selected,d.boxes,parts(),ui.fields.thickness,d,valid);
     const name=option=>{
      if(d.size){
       const next={...p};adjustPanel(next,option.dx,option.dy,true,d.edge);
       return 'Размер '+next.length+' × '+next.width+' мм';
      }
      if(!d.box)return (d.copy?'Копия':'Перенос')+' · X '+option.dx+' мм · Y '+option.dy+' мм';
      return 'Слева '+option.left+' мм · снизу '+option.floor+' мм';
     };
     if(options.length)popup(d.lastX??d.x,d.lastY??d.y,d.error,false,options.map(option=>[
      name(option),()=>{
       let added;if(apply(f=>{added=mutate(f,{...d,...option});})){ids=added;describe();}
      }]));
    }
   }
  }
  if(d.moved)mark();
 }
 function preview(){
  const d=drag,p=chosen()[0],k=+d.target.dataset.scale;
  d.textInvalid=false;
  if(d.text){
   const vertical=d.size?p.axis==='side'||d.edge==='top'||d.edge==='bottom'||!d.edge&&p.axis==='back'&&Math.abs(d.dy)>Math.abs(d.dx):Math.abs(d.dy)>=Math.abs(d.dx);
   const v=enteredDistance(d.text,vertical?d.dy:d.dx);
   if(v==null){d.valid=false;d.textInvalid=true;d.error='Укажите целое число миллиметров · '+d.text;ui.description.textContent=d.error;return;}
   d.dx=vertical?0:v;d.dy=vertical?v:0;
  }
  if(d.size&&(p.axis==='side'||d.edge==='top'||d.edge==='bottom'))d.dx=0;
  if(d.size&&(p.axis==='horizontal'||d.edge==='left'||d.edge==='right'))d.dy=0;
  let error='';
  try{const copy=structuredClone(ui.fields);mutate(copy,d);validate(copy);}catch(e){error=e.message;}
  d.valid=!error;d.error=error;
  for(const n of nodes())if(ids.includes(n.dataset.ownPanel)){
   const r=n.querySelector('rect');
   if(!d.origin)d.origin=new Map();
   if(!d.origin.has(n)){
    d.origin.set(n,r.getBBox());
    const outline=r.cloneNode();outline.setAttribute('stroke-dasharray','2 2');outline.setAttribute('pointer-events','none');
    outline.setAttribute('stroke','#394a47');
    n.before(outline);
   }
   const b=d.origin.get(n);
   if(d.size){
    r.setAttribute('width',Math.max(1,b.width+(d.edge==='left'?-1:1)*d.dx*k));r.setAttribute('height',Math.max(1,b.height+(d.edge==='bottom'?-1:1)*d.dy*k));
    r.setAttribute('x',b.x+(d.edge==='left'?d.dx*k:0));
    r.setAttribute('y',b.y-(d.edge==='bottom'?0:d.dy*k));
   }else n.setAttribute('transform','translate('+d.dx*k+' '+(-d.dy*k)+')');
   r.style.stroke=error?'#b32c20':'#126c8d';r.style.fill=error?'#ef6a6280':'#439adb80';
  }
  ui.description.textContent=(d.copy?'Копия':d.size?'Изменение размера':'Перенос')+' · X '+d.dx+' мм · Y '+d.dy+' мм'+(error?' · '+error:'');
  if(d.snapHint&&!d.text)ui.description.textContent+=' · '+d.snapHint;
  if(d.box)ui.description.textContent+=' · '+panelClearance(p,d.box,ui.fields.thickness,d.dx,d.dy,d.size,d.edge);
  if(d.size){
   const next={...p};adjustPanel(next,d.dx,d.dy,true,d.edge);
   ui.description.textContent+=' · '+p.length+' × '+p.width+' → '+next.length+' × '+next.width+' мм';
  }
  if(!d.box){
   const summary=chosen().map((part,i)=>part.name+' · '+panelClearance(part,d.boxes[i],ui.fields.thickness,d.dx,d.dy,false));
   ui.description.textContent+=' · '+summary.slice(0,2).join(' / ')+(summary.length>2?' · ещё '+(summary.length-2):'');
   ui.description.title=summary.join('\n');
  }
 }
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||drag.text)return;
  take(e);
  const x=e.clientX-drag.x,y=drag.y-e.clientY;
  if(!drag.moved&&Math.hypot(x,y)<3)return;
  drag.moved=true;
  const step=e.altKey?1:readStep();
  drag.dx=quantize(x/drag.scale,step);drag.dy=quantize(y/drag.scale,step);
  drag.lastX=e.clientX;drag.lastY=e.clientY;
  drag.snapHint='';
  if(!e.altKey&&drag.box&&!drag.size){
   const p=chosen()[0];
   Object.assign(drag,snapPanel(p,ui.fields.thickness,drag.box,parts(),drag.dx,drag.dy,Math.min(30,5/drag.scale),drag.stops));
   drag.snapHint=[drag.dx&&drag.stops.xs.get(p.left+drag.dx),drag.dy&&drag.stops.ys.get(p.floor+drag.dy)].filter(Boolean).join(' · ');
  }
  preview();
 },true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>{
  if(drag&&drag.id===e.pointerId){take(e);end(type==='pointerup');}
 },true);
 ui.dialog.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!enabled()||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  if(drag){
   take(e);
   if(e.key==='Escape')end(false);
   else if(e.key==='Enter')end(true);
   else if(e.key==='Backspace'||/^[0-9+-]$/.test(e.key)){
    drag.moved=true;drag.text=e.key==='Backspace'?drag.text.slice(0,-1):(drag.text+e.key).slice(0,7);preview();
   }
   return;
  }
  const action=editingCommand(e),sel=chosen();
  if(action==='paste'&&ui.ownClip){
   take(e);if(e.repeat)return;
   let added;
   if(apply(f=>{added=pastePanels(f,ui.ownClip,sel.length?null:active());})){clearShelves();ids=added;describe();}
   return;
  }
  if(!sel.length)return;
  const command=drawingCommand(e);
  if(command==='lock'||command==='mirror'){
   take(e);if(e.repeat)return;
   const lock=sel.some(p=>!p.positionLocked);
   apply(f=>{
    for(const p of f.nichePanels)if(ids.includes(p.id)){
     if(command==='mirror')mirror(f,ownKey(p.id));
     else if(lock)p.positionLocked=true;
     else delete p.positionLocked;
    }
   });return;
  }
  if(command==='hide'){
   take(e);if(!e.repeat){ui.shelfVisibility('hide',ids.map(ownKey));reset();}return;
  }
  if(e.key==='Escape'){take(e);reset();return;}
  if(e.key==='Enter'||action==='rename'){take(e);if(!e.repeat)edit(sel[0]);return;}
  if(!e.ctrlKey&&!e.metaKey&&/^Arrow(Up|Down|Left|Right)$/.test(e.key)){
   take(e);
   if(e.altKey){ui.output.textContent='Для перемещения своих деталей используйте целые миллиметры.';return;}
   const step=e.shiftKey?10:1;
   apply(f=>mutate(f,{dx:e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,dy:e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0}));return;
  }
  if(!['copy','duplicate','remove','all'].includes(action))return;
  take(e);if(e.repeat)return;
  if(action==='all'){ids=nodes().filter(n=>n.getAttribute('visibility')!=='hidden').map(n=>n.dataset.ownPanel);describe();}
  else if(action==='copy')copy();
  else if(action==='duplicate')duplicate();
  else remove();
 },true);
}
