import {editingCommand,commandKey,drawingCommand} from './wardrobe-commands.mjs';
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
export function adjustPanel(p,dx,dy,resize){
 if(!resize){p.left+=dx;p.floor+=dy;}
 else if(p.axis==='side')p.length+=dy;
 else{p.length+=dx;if(p.axis==='back')p.width+=dy;}
}

export function wireOwnPanels(ui,{apply,validate,edit,active,clearShelves}){
 const root=ui.drawing,selector='[data-own-panel]';
 let ids=[],drag=null;
 const hit=e=>e.target.closest(selector);
 const nodes=()=>[...root.querySelectorAll(selector)];
 const parts=()=>ui.fields?.nichePanels??[];
 const chosen=()=>parts().filter(p=>ids.includes(p.id));
 const enabled=()=>!ui.busy&&!ui.pending&&ui.step===2&&ui.view==='sections'&&ui.dialog.open&&
  !ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure');
 const mark=()=>{for(const n of nodes())n.setAttribute('aria-pressed',String(ids.includes(n.dataset.ownPanel)));};
 const reset=()=>{ids=[];mark();};
 new MutationObserver(mark).observe(root,{childList:true});
 ui.dialog.addEventListener('close',()=>{ids=[];drag=null;ui.ownClip=null;});
 const take=e=>{e.preventDefault();e.stopImmediatePropagation();};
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
  if(type!=='click'||e.detail===0){
   ids=[target.dataset.ownPanel];clearShelves();describe();
   if(type!=='click')edit(chosen()[0]);
  }
 },true);
 root.addEventListener('pointerdown',e=>{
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
  drag={target,size,scale,id:e.pointerId,x:e.clientX,y:e.clientY,copy:!size&&(e.ctrlKey||e.metaKey),text:'',dx:0,dy:0};
  target.setPointerCapture(e.pointerId);
 },true);
 const mutate=(f,d)=>{
  if(d.copy)return pastePanels(f,copyPanels(f,ids),null,[d.dx,d.dy]);
  for(const p of f.nichePanels)if(ids.includes(p.id))adjustPanel(p,d.dx,d.dy,d.size);
  return ids;
 };
 function end(commit){
  const d=drag;drag=null;
  if(d.target.hasPointerCapture(d.id))d.target.releasePointerCapture(d.id);
  if(commit&&d.moved&&d.valid!==false&&(d.dx||d.dy)){
   let selection;
   if(apply(f=>{selection=mutate(f,d);}))ids=selection;
  }else if(d.moved){ui.draw();if(commit&&d.error)ui.output.textContent=d.error;}
  if(d.moved)mark();
 }
 function preview(){
  const d=drag,p=chosen()[0],k=+d.target.dataset.scale;
  if(d.text){
   const vertical=d.size?p.axis==='side':Math.abs(d.dy)>=Math.abs(d.dx);
   const v=enteredDistance(d.text,vertical?d.dy:d.dx);
   if(v==null){d.valid=false;ui.description.textContent='Укажите целое число миллиметров · '+d.text;return;}
   d.dx=vertical?0:v;d.dy=vertical?v:0;
  }
  if(d.size&&p.axis==='side')d.dx=0;
  if(d.size&&p.axis==='horizontal')d.dy=0;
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
    r.setAttribute('width',Math.max(1,b.width+d.dx*k));r.setAttribute('height',Math.max(1,b.height+d.dy*k));
    r.setAttribute('y',b.y-d.dy*k);
   }else n.setAttribute('transform','translate('+d.dx*k+' '+(-d.dy*k)+')');
   r.style.stroke=error?'#b32c20':'#126c8d';r.style.fill=error?'#ef6a6280':'#439adb80';
  }
  ui.description.textContent=(d.copy?'Копия':d.size?'Изменение размера':'Перенос')+' · X '+d.dx+' мм · Y '+d.dy+' мм'+(error?' · '+error:'');
 }
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||drag.text)return;
  take(e);
  const x=e.clientX-drag.x,y=drag.y-e.clientY;
  if(!drag.moved&&Math.hypot(x,y)<3)return;
  drag.moved=true;
  const step=e.altKey?1:readStep();
  drag.dx=quantize(x/drag.scale,step);drag.dy=quantize(y/drag.scale,step);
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
  if(drawingCommand(e)==='hide'){
   take(e);if(!e.repeat){ui.shelfVisibility('hide',ids.map(ownKey));reset();}return;
  }
  if(e.key==='Escape'){take(e);reset();return;}
  if(e.key==='Enter'||action==='rename'){take(e);if(!e.repeat)edit(sel[0]);return;}
  if(!e.ctrlKey&&!e.metaKey&&/^Arrow(Up|Down|Left|Right)$/.test(e.key)){
   take(e);const step=e.shiftKey?10:1;
   apply(f=>mutate(f,{dx:e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,dy:e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0}));return;
  }
  if(!['copy','duplicate','remove','all'].includes(action))return;
  take(e);if(e.repeat)return;
  if(action==='all'){ids=nodes().filter(n=>n.getAttribute('visibility')!=='hidden').map(n=>n.dataset.ownPanel);describe();}
  else if(action==='copy'){
   ui.ownClip=copyPanels(ui.fields,ids);ui.shelfClip=null;
   ui.output.textContent='Скопировано деталей · '+ids.length+'. Выберите нишу и нажмите '+commandKey('paste')+'.';
  }else if(action==='duplicate'){
   let added;
   if(apply(f=>{added=pastePanels(f,copyPanels(f,ids));})){ids=added;describe();}
  }else if(apply(f=>removePanels(f,ids)))reset();
 },true);
}
