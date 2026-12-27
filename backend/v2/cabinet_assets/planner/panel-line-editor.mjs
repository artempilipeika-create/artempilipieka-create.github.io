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
 const hit=shape('path',{stroke:'transparent','stroke-width':16,'data-edit-line':'line'});
 const dot=(key)=>shape('circle',{r:5.5,stroke:'#fff','stroke-width':1.5,fill:locks.includes(key)?'#757c7b':'#1769b5','data-edit-line':key});
 const start=dot('start'),end=dot('end'),caption=tag('figcaption');
 svg.append(border,path,hit,start,end);box.append(svg,caption);parent.append(box);
 function show({start:a=0,end:b=0,offset=0}){
   const x=18+sx*a,right=302-sx*b,y=22+sy*((reverse?across-offset-width:offset)+width/2);
   for(const p of [border,path,hit])p.setAttribute('d','M'+x+' '+y+'H'+right);
   for(const [c,v] of [[start,x],[end,right]]){c.setAttribute('cx',v);c.setAttribute('cy',y);}
   caption.textContent='Длина '+fmt(span-a-b)+' мм · отступы '+fmt(a)+' / '+fmt(b)+' мм'+(config.fixed?'':' · от края '+fmt(offset)+' мм');
 }
 show(config);
 box.append(tag('small','Тяните линию для перемещения, синие точки — для изменения длины.'));
 let drag=null;
 svg.addEventListener('pointerdown',e=>{
   const action=e.target.dataset.editLine,m=svg.getScreenCTM();if(!action||!m||e.button!==0||drag)return;
   e.preventDefault();svg.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,m,action};
 });
 svg.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.next&&Math.hypot(dx,dy)<2)return;
   drag.next=dragLine(config,drag.action,dx/(sx*drag.m.a),dy/(sy*drag.m.d));show(drag.next);
 });
 function finish(e,cancel){
   if(!drag||drag.id!==e.pointerId)return;
   const {next}=drag;drag=null;
   if(cancel||!next||save(next)===false)show(config);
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
