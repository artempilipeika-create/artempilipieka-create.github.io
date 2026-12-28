import {enteredDistance,quantize,stepPicker} from './drawing-precision.mjs';
// Coordinates are measured from the selected edge and from the start/end
// of the run. The two margins remain independent when the panel changes size.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const round=v=>Math.round(v*10)/10;
const fmt=v=>round(v).toLocaleString('ru-RU');
export function dragLine(config,action,dx,dy){
 const {span,across,width,locks=[],reverse=false}=config;
 let {start=0,end=0,offset=0}=config;
 const max=span-1;
 if(action==='line'){
   if(!locks.includes('start')&&!locks.includes('end')){
     const shift=clamp(round(dx),-start,end);
     start=round(start+shift);end=round(end-shift);
   }
   if(!locks.includes('offset')&&!config.fixed)offset=clamp(round(offset+(reverse?-dy:dy)),0,Math.floor((across-width-.01)*10)/10);
 }else if(action==='start'&&!locks.includes(action))start=clamp(round(start+dx),0,max-end);
 else if(action==='end'&&!locks.includes(action))end=clamp(round(end-dx),0,max-start);
 return {start,end,offset};
}
function tag(name,text){const node=document.createElement(name);if(text!=null)node.textContent=text;return node;}
const svgNS='http://www.w3.org/2000/svg';
function shape(tag,attributes){
 const node=document.createElementNS(svgNS,tag);
 for(const [k,v] of Object.entries(attributes))node.setAttribute(k,v);
 return node;
}
export function lineEditor(parent,config,save,setLocks){
 const {span,across,width,reverse=false,locks=[]}=config;
 if(![span,across,width].every(n=>Number.isFinite(n)&&n>0)||width>=across)return;
 const box=tag('figure');box.className='panel-line-editor';
 const height=Math.min(158,Math.max(76,284*across/span)),sx=284/span,sy=height/across;
 const svg=shape('svg',{viewBox:'0 0 320 '+(height+48),role:'group','aria-label':'Положение и длина обработки'});
 svg.append(shape('rect',{x:18,y:22,width:284,height,fill:'#eadbc8',stroke:'#9d8c75',rx:2}));
 const names=[config.near??'Начало',config.far??'Конец'];
 for(const [i,name] of names.entries()){
   const t=shape('text',{x:i?302:18,y:14,'text-anchor':i?'end':'start','font-size':11,fill:'#405c52'});t.textContent=name;svg.append(t);
 }
 const path=shape('path',{stroke:config.light?'#fff5b4':'#175848','stroke-width':Math.max(3,sy*width),'pointer-events':'none'});
 const border=shape('path',{stroke:'#436a62','stroke-width':Math.max(5,sy*width+2),'pointer-events':'none'});
 const original=shape('path',{stroke:'#6f614a','stroke-width':2,'stroke-dasharray':'5 3','pointer-events':'none',visibility:'hidden'});
 const hit=shape('path',{stroke:'transparent','stroke-width':16,'data-edit-line':'line'});
 const dot=(key)=>shape('circle',{r:5.5,stroke:'#fff','stroke-width':1.5,fill:locks.includes(key)?'#757c7b':'#1769b5','data-edit-line':key});
 const start=dot('start'),end=dot('end'),caption=tag('figcaption');
 svg.append(original,border,path,hit,start,end);box.append(svg,caption);parent.append(box);
 function show({start:a=0,end:b=0,offset=0}){
   const x=18+sx*a,right=302-sx*b,y=22+sy*((reverse?across-offset-width:offset)+width/2);
   for(const p of [border,path,hit])p.setAttribute('d','M'+x+' '+y+'H'+right);
   for(const [c,v] of [[start,x],[end,right]]){c.setAttribute('cx',v);c.setAttribute('cy',y);}
   caption.textContent='Длина '+fmt(span-a-b)+' мм · отступы '+fmt(a)+' / '+fmt(b)+' мм'+(config.fixed?'':' · от края '+fmt(offset)+' мм');
 }
 show(config);
 original.setAttribute('d',path.getAttribute('d'));
 const picker=stepPicker(.1);picker.setAttribute('aria-label','Шаг обработки, мм');
 const label=tag('label','Шаг обработки ');label.append(picker);
 box.append(label,tag('small','Тяните линию или её концы. При движении введите смещение и нажмите Enter. Стрелки · 1 мм, Shift · 10 мм, Alt · 0,1 мм.'));
 let drag=null;
 for(const [part,title] of [[hit,'Линия'],[start,'Начало линии'],[end,'Конец линии']]){
   part.setAttribute('tabindex','0');part.setAttribute('role','button');part.setAttribute('aria-label',title);
   part.addEventListener('keydown',e=>{
    if(drag||e.ctrlKey||e.metaKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const horizontal=e.key==='ArrowRight'||e.key==='ArrowLeft',d=(e.altKey?.1:e.shiftKey?10:1)*(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);
    const action=part.dataset.editLine,next=dragLine(config,action,horizontal?d:0,horizontal?0:d);
    if(save(next)!==false){
     const root=parent.isConnected?parent:document.querySelector('#planner-assistant-dialog[open] .panel-machining');
     root?.querySelector('[data-edit-line="'+action+'"]')?.focus({preventScroll:true});
    }
   });
 }
 function update(){
  const {xMm,yMm,action}=drag;
  const transverse=action==='line'&&(locks.includes('start')||locks.includes('end')||Math.abs(yMm)>Math.abs(xMm))&&!config.fixed;
  const distance=transverse?yMm:xMm;
  if(!drag.text){drag.axis=transverse;drag.sign=Math.sign(distance)||1;}
  const typed=enteredDistance(drag.text,drag.sign,true);
  drag.invalid=!!drag.text&&typed==null;
  if(drag.invalid){caption.textContent='Смещение '+drag.text+' · укажите число с шагом 0,1 мм';return;}
  const q=n=>quantize(n,Number(picker.value),.1);
  let dx=typed==null?q(xMm):drag.axis?0:typed,dy=typed==null?q(yMm):drag.axis?typed:0;
  let next=dragLine(config,action,dx,dy);
  if(!drag.alt&&typed==null&&action==='line'&&!locks.includes('offset')&&!config.fixed){
   const centered=round((across-width)/2);
   if(Math.abs(next.offset-centered)*sy*drag.m.d<5)next.offset=centered;
  }
  drag.next=next;original.setAttribute('visibility','visible');show(next);
  if(typed!=null){
   const actual=drag.axis?(next.offset-config.offset)*(config.reverse?-1:1):
    action==='end'?(config.end??0)-next.end:next.start-(config.start??0);
   drag.invalid=Math.abs(actual-typed)>.001;
   caption.textContent+=drag.invalid?' · смещение выходит за границы или закреплено':' · '+drag.text+' мм · Enter';
  }
 }
 function keyboard(e){
  if(!drag||e.ctrlKey||e.metaKey||e.isComposing)return;
  if(!/^[0-9+.,-]$/.test(e.key)&&!['Escape','Enter','Backspace','Delete'].includes(e.key))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.key==='Escape'||e.key==='Enter'){
   if(e.key==='Enter'&&(!drag.next||drag.invalid))return;
   finish({pointerId:drag.id},e.key==='Escape');return;
  }
  if(e.key==='Backspace')drag.text=drag.text.slice(0,-1);
  else if(e.key==='Delete')drag.text='';
  else if(e.key==='-'||e.key==='+')drag.text=e.key+drag.text.replace(/^[+-]/,'');
  else if(drag.text.length<10)drag.text+=e.key;
  update();
 }
 function cancelDrag(){if(drag)finish({pointerId:drag.id},true);}
 svg.addEventListener('pointerdown',e=>{
   const action=e.target.dataset.editLine,m=svg.getScreenCTM();if(!action||!m||e.button!==0||drag)return;
   e.preventDefault();svg.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,m,action,text:'',sign:1,xMm:0,yMm:0};
   document.addEventListener('keydown',keyboard,true);window.addEventListener('blur',cancelDrag);
 });
 svg.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.next&&Math.hypot(dx,dy)<2)return;
   drag.xMm=dx/(sx*drag.m.a);drag.yMm=dy/(sy*drag.m.d);drag.alt=e.altKey;update();
 });
 function finish(e,cancel){
   if(!drag||drag.id!==e.pointerId)return;
   const {next,invalid,id}=drag;drag=null;
   document.removeEventListener('keydown',keyboard,true);window.removeEventListener('blur',cancelDrag);
   if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
   original.setAttribute('visibility','hidden');
   if(cancel||invalid||!next||save(next)===false)show(config);
 }
 svg.addEventListener('pointerup',e=>finish(e,false));
 svg.addEventListener('pointercancel',e=>finish(e,true));
 svg.addEventListener('lostpointercapture',e=>finish(e,true));
 if(setLocks){
   const group=tag('div');group.className='wardrobe-subsections';box.append(group);
   for(const [key,title] of [['start','Начало'],['end','Конец'],['offset','Отступ']]){
     const active=locks.includes(key),b=tag('button',title+(active?' · закреплено':''));
     b.type='button';b.setAttribute('aria-pressed',String(active));b.title=active?'Снять фиксацию':'Зафиксировать при перетаскивании';
     b.onclick=()=>setLocks(active?locks.filter(k=>k!==key):[...locks,key]);group.append(b);
   }
 }
}
