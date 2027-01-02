'use strict';
(()=>{
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const {presets,tex,clamp,round,clone,label,initial,limits,width,seam,canMove,move}=StudioDesign;
const {total,adjustable,tracks,resize:resizeTotal,bounds,dimensions,setDimension}=StudioDesign;
const icons={
 image:'M4 3.5h16a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V5A1.5 1.5 0 0 1 4 3.5ZM3 17l5-5 3.5 3.5 4-5 6 6M8 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3Z',
 cube:'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm0 10 9.2-5M12 12 2.8 7M12 12v10',
 undo:'M3.5 10 8 5.5M3.5 10 8 14.5M4 10h10.5c4.3 0 6 2.2 6 5.4 0 2.1-.9 3.3-2.2 4.1',
 redo:'M20.5 10 16 5.5m4.5 4.5L16 14.5M20 10H9.5c-4.3 0-6 2.2-6 5.4 0 2.1.9 3.3 2.2 4.1',
 reset:'M3.3 4.7V10h5.3M3.4 10C4.8 4 11 1.3 16.3 4.3a8.8 8.8 0 1 1-12 11',
 sun:'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10ZM12 1.5v2.3M12 20.2v2.3M1.5 12h2.3m16.4 0h2.3M4.6 4.6l1.6 1.6m11.6 11.6 1.6 1.6M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6',
 moon:'M21 13A9 9 0 1 1 11 3a7.1 7.1 0 0 0 10 10Z',
 measure:'M3 16.5 16.5 3 22 8.5 8.5 22 3 16.5Zm4-4L9.5 15M10 9.5l1.5 1.5M13 6.5 15.5 9',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
 shrink:'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
 hand:'M6.5 13.5v-8a1.6 1.6 0 0 1 3.2 0V12 3.5a1.6 1.6 0 1 1 3.2 0V12 5a1.6 1.6 0 0 1 3.2 0v7.5-5a1.6 1.6 0 1 1 3.2 0v8c0 3.5-2.5 6.5-6.3 6.5h-1c-2.5 0-4.2-1.4-5.3-3L3 13.5c-.9-1.8 1.1-3.4 2.4-2Z',
 play:'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 1 0 0-19ZM10 8l6 4-6 4Z',
 stop:'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 1 0 0-19ZM9 9h6v6H9Z',
 check:'m4.5 12 5 5 10-10',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 back:'m14.5 5-7 7 7 7',next:'m9.5 5 7 7-7 7',
 apply:'M7 3h14v14h-3M3 7h14v14H3Zm4 7 2 2 4-4',
 grip:'M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4',
 rotL:'M6 4 2 8l4 4M2 8h11c5.5 0 8.5 1.5 8.5 4.5S16.4 18 12 18s-8.5-1.6-9-3',
 rotR:'m18 4 4 4-4 4m4-4H11c-5.5 0-8.5 1.5-8.5 4.5S7.6 18 12 18s8.5-1.6 9-3',
 split:'M3 5.5h6v13H3Zm12 0h6v13h-6ZM12 3v18'
};
function icon(el,key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[key]);svg.append(path);el.replaceChildren(svg);
}
$$('[data-icon]').forEach(i=>icon(i,i.dataset.icon));
const stage=$('#stage'),canvas=$('#scene'),pointLayer=$('#points'),renderer=StudioScene.create(canvas);
const menu=$('.mf-menu'),moduleDemo=$('#moduleDemo');
let viewerReady=false;
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false});
document.addEventListener('focusin',e=>{if(!menu.contains(e.target))menu.open=false});
$('#moduleDetails').addEventListener('click',async()=>{
 stopDemo();
 moduleDemo.showModal();
 moduleDemo.scrollTop=0;
 if(viewerReady)return;
 // Keep the native viewer off the first screen's loading path.
 try{
  await import('/ui/showroom/viewer.mjs');
  const gl=document.createElement('canvas').getContext('webgl2');
  if(gl){
   gl.getExtension('WEBGL_lose_context')?.loseContext();
   $('#showroom-start').disabled=false;
  }else{
   $('#showroom-start').hidden=true;
   $('.mf-scene-settings').hidden=true;
   $('#showroom-status').textContent='Для вращения нужен WebGL 2. Можно рассмотреть фасады, корпус и детали на фото.';
  }
  viewerReady=true;
 }catch{
  $('#showroom-status').textContent='Модель временно недоступна. Закройте окно и попробуйте ещё раз.';
 }
});
moduleDemo.addEventListener('click',e=>{
 if(e.target!==moduleDemo)return;
 const r=moduleDemo.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)moduleDemo.close();
});
const D=StudioDesign,projects={},history={};
for(const name of Object.keys(presets)){projects[name]=D.prepare(initial(name));history[name]={undo:[],redo:[]}}
const sliding=()=>s.type==='slide'&&!opt.inside;
const closed=a=>a.offset?.join()===tracks(a).home.join();
const money=v=>label(v)+' BYN';
// Public-facing links select only an example. No saved notes or user data go into the URL.
const query=new URLSearchParams(location.search);
const first=Object.keys(presets).find(key=>presets[key].product===query.get('interior'))||'slide';
const titles={},notes={},saved={},autoFailed=new Set();
function applyText(data){
 const type=data.design.type;
 const defaultName=presets[type].name+' '+total(data.design);
 titles[type]=data.project===defaultName?'':data.project;notes[type]=data.note;
}
for(const type of Object.keys(presets)){
 const item=StudioProjects.read(type);
 if(item){saved[type]=item;projects[type]=D.prepare(clone(item.design));applyText(item)}
}
if(first==='slide'&&query.get('open')==='drawers'){
 const check=Furniture.access(projects.slide);
 if(check.fits)projects.slide.offset=check.positions;
}
let s=projects[first],ready=false,guide=null,ptr=null,demo=null,last=0,frame=0,transition=null,noteTimer=0,oldRange=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const opt={inside:false,model:false,night:false,yaw:21,pitch:first==="kit"?17:9,separate:0,drag:null,guides:true,offsets:Array(6).fill(0),phase:Array(6).fill(0),upperId:null};
const editor=studioEditor({currentState:()=>s,opt,edit,refresh:()=>{snap();sync();draw()},stopDemo,note});
const now=()=>performance.now(),current=()=>s.sections.find(o=>o.id===s.selected),index=()=>s.sections.indexOf(current()),hist=()=>history[s.type];
function btn(parent,cls,attrs={}){
 const b=document.createElement('button');b.type='button';b.className=cls;
 for(const [k,v] of Object.entries(attrs))b.setAttribute(k,v);
 parent.append(b);return b
}
function pressure(el,active){el.setAttribute('aria-pressed',String(!!active))}
const order=[0,1,2,3,4,5];
const slots=order.map(n=>{
 let b=btn($('#switchSection'),'slot');b.onclick=()=>{stopDemo();s.selected=s.sections[n].id;sync();draw()};return b
});
const tags=order.map(n=>btn(pointLayer,'measurement',{'data-slot':n}));
const grips=order.slice(0,-1).map(n=>{
 const b=btn(pointLayer,'edge',{'aria-label':'Стык секций '+(n+1)+' и '+(n+2)+'. Потяните или используйте клавиши влево и вправо','data-edge':n,title:'Тяните, чтобы изменить ширину соседних секций'});
 icon(b,'grip');b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();edit(()=>seam(s,n,(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?50:10)))});
 return b;
});
const swatches=tex.map(([url,name,code],n)=>{
 const b=btn($('#palette'),'sample',{'aria-label':Furniture.material(n),title:Furniture.material(n)});const i=document.createElement('i');b.append(i);icon(i,'check');
 b.style.backgroundImage='url(/ui/studio/'+url+')';b.onclick=()=>edit(()=>{if(sliding())s.doors[s.pick]=n;else{if(s.type!=='rack')current().show=true;current().mat=n}});return b
});
function title(b,t){b.title=t;b.setAttribute('aria-label',t)}
function note(t,ms=2000){
 const n=$('.note');clearTimeout(noteTimer);n.hidden=!t;n.textContent=t;
 if(t&&ms)noteTimer=setTimeout(()=>{n.hidden=true},ms);
}
function help(){
 if(sliding()){$('#hint').textContent=opt.model?'Тяните за фон, чтобы повернуть шкаф. Дверь двигается по направляющей.':'Потяните дверь в сторону. Для настройки наполнения выберите «Секции».';return}
 $('#hint').textContent=opt.model?'Тяните за фон, чтобы повернуть модель. Секции можно менять местами.':s.type==='kit'?'Перетащите верхний или нижний шкаф. Тумба под мойкой закреплена справа.':'Тяните полку или ящик вверх и вниз. Перетащите секцию за середину или измените ширину на стыке.';
}
function sync(){
 const sel=current(),i=index(),L=presets[s.type],kit=s.type==='kit';
 $$('[data-view]').forEach(b=>pressure(b,(b.dataset.view==='model')===opt.model));
 $$('[data-product]').forEach(b=>pressure(b,b.dataset.product===s.type));

 $('#position').textContent=(kit?'Нижняя тумба ':'Секция ')+(i+1)+' из '+s.sections.length;
 $('#height').parentNode.firstChild.textContent=kit?'Высота низа':'Высота';
 const wide=total(s),track=tracks(s),size=dimensions(s),rangeMM=bounds(s);
 $('#sizing').hidden=!adjustable(s);
 if(adjustable(s)){
  for(const [axis,input] of dimensionFields){
   if(document.activeElement!==input)input.value=size[axis];
   const [min,max]=rangeMM[axis];input.min=min;input.max=max;input.title=label(min)+'–'+label(max)+' мм';
  }
  const [minW,maxW]=rangeMM.width;
  $('#narrower').disabled=wide<=minW;$('#wider').disabled=wide>=maxW;
  const scale=$('#sizeScale');scale.min=minW;scale.max=maxW;scale.value=wide;scale.setAttribute('aria-valuetext',wide+' мм');
  scale.style.setProperty('--value',(100*(wide-minW)/(maxW-minW))+'%');
  $('#position').textContent+=' · '+sizeText(s);
 }
 $('#whole').textContent=label(wide)+' мм';
 $('#name').textContent=D.sectionName(s,sel);
 $('#totalTitle').textContent=kit?'Ширина нижнего ряда':'Общая ширина';
 $('#total').textContent=label(s.sections.reduce((sum,o)=>sum+o.w,0))+' мм';
 const [lo,hi]=limits(s,sel.id);
 if(document.activeElement!==$('#width'))$('#width').value=sel.w;
 const range=$('#range');range.min=lo;range.max=hi;range.value=sel.w;range.setAttribute('aria-valuetext',sel.w+' мм');
 range.disabled=$('#width').disabled=lo===hi;
 range.style.setProperty('--value',(hi===lo?100:100*(sel.w-lo)/(hi-lo))+'%');
 $('#lo').textContent=label(lo);$('#hi').textContent=label(hi)+' мм';
 $('#minus').disabled=sel.w<=lo;$('#plus').disabled=sel.w>=hi;
 $('#left').disabled=!canMove(s,i,i-1);$('#right').disabled=!canMove(s,i,i+1);
 const isCoupe=s.type==='slide',rack=s.type==='rack',doors=sliding(),m=doors?s.doors[s.pick]:sel.mat;
 $('#doorTabs').hidden=!isCoupe;
 $('#doorSettings').hidden=!doors;
 $('#clearance').hidden=!isCoupe||doors;
 if(isCoupe&&!doors){
  const check=Furniture.access(s);
  $('#access').hidden=!!check.custom;
  $('#accessText').textContent=check.custom?'Проверьте доступ к ящикам вручную, сдвинув двери в режиме «Фасады».':check.fits?'Фасад ящика '+label(check.width)+' мм проходит в проём '+check.clear+' мм.':'Дверь перекроет ящики. Измените ширину или положение секции. Свободный проём — '+check.clear+' мм.';
  if(check.moveToCenter)$('#accessText').textContent='При этой ширине ящики сбоку не откроются. Их можно перенести в среднюю секцию.';
  $('#access').textContent=check.fits?'Открыть доступ к ящикам':check.moveToCenter?'Перенести ящики в центр':'Подогнать секции под двери';
  $('#clearance').classList.toggle('conflict',!check.fits);
 }
 $('#interior').hidden=doors;
 $('#explode').hidden=s.type!=='ward';
 $('#explode').previousElementSibling.hidden=$('#explode').hidden;
 pressure($('#fronts'),doors);pressure($('#inside'),!doors);
 if(doors){
  $('#position').textContent=sizeText(s);
  $('#name').textContent=L.name;
  $$('[data-door]').forEach((b,j)=>pressure(b,j===s.pick));
  const tr=$('#travel');
  tr.min=s.pick===2?s.offset[0]+track.leaf:0;
  tr.max=s.pick===0?s.offset[2]-track.leaf:track.end;
  tr.value=s.offset[s.pick];tr.setAttribute('aria-valuetext',tr.value+' мм от левого края');
  $('#shut').textContent=closed(s)?'Показать ящики':'Закрыть все';
 }
 $('#facade').hidden=isCoupe||rack;
 $('#facade').setAttribute('aria-checked',String(sel.show));$('#toggleText').textContent=sel.show?'Есть':'Нет';
 $('#finishTitle').textContent=doors?'Отделка двери':rack?'Декор секции':'Фасады';
 $('.finishes').hidden=isCoupe&&!doors;
 title($('#palette'),doors?'Отделка двери':rack?'Декор секции':'Декор фасадов');
 swatches.forEach((b,j)=>{b.hidden=j===5&&!doors;pressure(b,(doors||rack||sel.show)&&m===j)});
 $('#material').textContent=doors||rack||sel.show?Furniture.material(m):'Выберите декор, чтобы добавить фасады';
 $('#all').disabled=doors?s.doors.every(v=>v===m):s.sections.every(x=>rack?x.mat===m:x.show===sel.show&&(!x.show||x.mat===sel.mat));
 $('#all').lastChild.textContent=doors?'Применить ко всем дверям':sel.show||rack?'Применить ко всем секциям':'Убрать все фасады';
 $('#priceTop strong').textContent=$('#price').textContent=money(Furniture.quote(s).total);
 $('#manage').disabled=$('#exports').disabled=$('#native').disabled=!!demo;
 $('#download').disabled=!!demo||$('#download').hasAttribute('aria-busy');
 $('#estimate').disabled=!!demo;
 $('#undo').disabled=!hist().undo.length;$('#redo').disabled=!hist().redo.length;
 $('#modelTools').hidden=!opt.model;
 pressure($('#night'),opt.night);pressure($('#dims'),opt.guides);pressure($('#explode'),opt.separate>.5);title($('#explode'),opt.separate?'Собрать секции':'Раздвинуть секции');
 const aria=L.name;
 canvas.setAttribute('aria-label',aria+'. '+s.sections.map(x=>D.sectionName(s,x)+' '+x.w+' мм').join(', ')+'.');
 s.sections.forEach((x,j)=>{
  let b=slots[j];b.style.flex=x.w+' 1 0px';b.textContent=label(x.w);
  const t=D.sectionName(s,x)+', '+x.w+' мм';title(b,t);pressure(b,x.id===sel.id);
  tags[j].textContent=label(x.w)+' мм';title(tags[j],t);pressure(tags[j],x.id===sel.id);
 });
 slots.forEach((v,j)=>v.hidden=j>=s.sections.length);
 editor.sync(s,doors);
 if(!demo)help();
}
function swapTo(next){projects[next.type]=s=D.prepare(clone(next))}
const stateText=()=>({title:titles[s.type]||'',note:notes[s.type]||''});
function checkpoint(prev,text=null){
 const signature=a=>JSON.stringify([a.sections,a.doors,a.offset,a.height,a.depth,a.plan]);
 if(!text&&signature(prev)===signature(s))return;
 if(s.type==='slide'&&query.has('open'))showProductURL();
 autosave();
 hist().undo.push({design:prev,text});if(hist().undo.length>48)hist().undo.shift();hist().redo=[];
}
let movingDoors=null;
function snap(){movingDoors=null;s.sections.forEach(o=>opt.phase[o.id]=o.show?1:0);opt.offsets=Array(6).fill(0);transition=null}
function animate(prev){
 if(reduced||total(prev)!==total(s)||prev.sections.length!==s.sections.length||s.sections.some(a=>!prev.sections.some(b=>a.id===b.id))){snap();return}
 let sum=0;const start={},initial=opt.phase.slice();for(const o of prev.sections){start[o.id]=sum;sum+=o.w}
 sum=0;const moves=Array(6).fill(0);
 for(const o of s.sections){moves[o.id]=(start[o.id]-sum);sum+=o.w}
 const shifted=s.sections.some((x,i)=>x.id!==prev.sections[i].id);
 const slidingChange=sliding()&&prev.offset&&prev.offset.some((v,i)=>v!==s.offset[i]);
 const t=now();
 transition=()=>{const f=clamp((now()-t)/(slidingChange?470:330),0,1),v=1-(1-f)**3;
   if(slidingChange) movingDoors=prev.offset.map((x,i)=>x+(s.offset[i]-x)*f*f*(3-2*f));
   for(const o of s.sections){opt.phase[o.id]=initial[o.id]+(Number(o.show)-initial[o.id])*v;opt.offsets[o.id]=shifted?moves[o.id]*(1-v):0}
   if(f>=1)snap();
 };
}
function edit(fn){
 stopDemo();const prev=clone(s);snap();fn();
 if(!D.validDesign(s)){swapTo(prev);note('Проверьте размеры и наполнение секции.')}
 checkpoint(prev);animate(prev);sync();draw()
}
function restore(action){
 stopDemo();if(!hist()[action].length)return;
 const prev=clone(s),entry=hist()[action].pop();
 hist()[action==='undo'?'redo':'undo'].push({design:prev,text:entry.text?stateText():null});
 if(entry.text){titles[s.type]=entry.text.title;notes[s.type]=entry.text.note;}
 swapTo(entry.design);autosave();animate(prev);sync();draw()
}
function draw(){
 if(!frame&&ready)frame=requestAnimationFrame(render);
}
function render(){
 frame=0;if(!ready)return;if(demo)demoStep();if(transition)transition();
 guide=renderer.render(movingDoors?{...s,offset:movingDoors}:s,opt);
 if(!guide)return;
 const {W,H,boxes,edges}=guide;
 const whole=$('#whole');
 whole.hidden=!opt.guides||!sliding();
 if(!whole.hidden){whole.style.top=clamp(Math.max(...boxes.map(b=>b.pos[1])),54,H-(opt.model?W<600?68:86:20))+'px'}
 const packed=opt.model&&boxes.some((b,i)=>i>0&&b.pos[0]-boxes[i-1].pos[0]<(W<600?68:90));
 pointLayer.classList.toggle('moving',!!opt.drag);
 for(let i=0;i<tags.length;i++){
  const box=boxes[i],t=tags[i];t.hidden=!box||!opt.guides||sliding();
  if(!t.hidden){
   t.style.left=(packed?W*(i+.5)/boxes.length:clamp(box.pos[0],39,W-39))+'px';
   t.style.top=(packed?Math.max(...boxes.map(b=>b.pos[1])):clamp(box.pos[1],50,H-17))+'px';
   const compact=packed?W<358:box.x1[0]-box.x0[0]<83;
   t.textContent=label(box.sec.w)+(compact?'':' мм');
   t.style.zIndex=box.sec.id===s.selected?2:1;
  }
 }
 grips.forEach((b,i)=>{
  b.hidden=!edges[i]||!opt.guides||sliding()||[s.sections[i],s.sections[i+1]].some(a=>D.isGas(s,a?.id));
  if(b.hidden)return;
  b.style.left=edges[i][0]+'px';b.style.top=edges[i][1]+'px';
  b.classList.toggle('dragging',ptr?.kind==='edge'&&ptr.n===i);
  b.style.zIndex=3;
 });
 if(transition||demo)draw();
}
function showProductURL(){
 const url=new URL(location.href);
 url.searchParams.set('interior',presets[s.type].product);
 url.searchParams.delete('open');
 if(url.href!==location.href)try{window.history.replaceState(null,'',url)}catch{}
}
function changeType(type){
 stopDemo();if(type===s.type)return;
 s=projects[type];startScene();showProductURL();$('.panel-content').scrollTop=0;opt.inside=false;snap();opt.drag=null;ptr=null;opt.separate=0;
 opt.yaw=21;opt.pitch=type==='kit'?17:9;
 sync();draw()
}
function changeView(isModel){
 stopDemo();opt.model=isModel;opt.drag=null;ptr=null;
 opt.separate=0;opt.yaw=21;opt.pitch=s.type==='kit'?17:9;
 stage.classList.toggle('model',isModel);sync();draw()
}
function local(e){let r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function hitBox(x,y){
 if(!guide)return -1;
 for(const box of guide.boxes){
  const [a,b,,d]=box.q,dx=b[0]-a[0],dy=b[1]-a[1],u=(x-a[0])/dx;
  if(u>=0&&u<=1&&y>=a[1]+u*dy&&y<=d[1]+u*dy)return box.slot;
 }
 return -1;
}
function findUpper(x,y){
 return guide.upper?.find(a=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h);
}
function pickPart(n,x,y,top){
 if(opt.model||sliding()||(!top&&n<0))return;
 const q=top||guide.boxes[n],sec=top?top.sec:q.sec,unit=top?sec:D.lower(s,sec.id);
 if(!unit||sec.show&&!(s.type==='kit'&&!top&&unit.items.every(a=>a.k==='drawer')))return;
 const a=top?q.y:q.q[0][1],h=top?q.h:q.q[3][1]-a;
 const bottom=top?0:s.type==='kit'?100:0,cap=top?s.plan.upperH:s.type==='kit'?s.height-38:s.height;
 const sy=h/(cap-bottom);
 const i=unit.items.findIndex(p=>Math.abs(a+h-(p.y+p.h/2-bottom)*sy-y)<=Math.max(7,p.k==='drawer'?p.h*sy/2:5));
 if(i>=0)return {i,id:sec.id,upper:!!top,sy,oldY:unit.items[i].y};
}
function pointerStart(e){
 if(!ready||!guide||ptr||e.button!==0||e.target.closest('.tools,#modelTools,.note'))return;
 const [x,y]=local(e),el=e.target.closest('button');
 if(demo){stopDemo();return}
 const edge=el?.dataset.edge,slot=el?.dataset.slot;
 const n=slot!=null?Number(slot):hitBox(x,y);let kind=edge!=null?'edge':n>=0?'piece':opt.model?'orbit':'';
 if(sliding()&&n>=0){
  const u=(x-guide.boxes[0].q[0][0])/guide.sx;
  const id=[1,2,0].find(i=>u>=s.offset[i]&&u<=s.offset[i]+tracks(s).leaf);
  if(id===undefined)return;
  s.pick=id;kind='door'
 }
 const top=!el&&findUpper(x,y),part=!el&&pickPart(n,x,y,top);
 if(top)kind='upper';
 if(part)kind='part';
 if(!kind)return;
 snap();
 if(top)opt.upperId=top.sec.id;
 else if(kind==='piece'||kind==='part'||kind==='edge')opt.upperId=null;
 if(kind==='piece'||kind==='part'&&!top)s.selected=s.sections[n].id;
 if(kind==='part'||top||kind==='piece')editor.changeTab('parts');
 if(kind==='edge'&&index()!==Number(edge)&&index()!==Number(edge)+1)s.selected=s.sections[Number(edge)].id;
 ptr={pid:e.pointerId,x,y,part,n:top?top.i:kind==='edge'?Number(edge):n,kind,old:clone(s),delta:0,oct:opt.yaw,at:opt.pitch,sx:guide.sx,target:n,centers:guide.boxes.map(b=>b.mid[0])};
 stage.setPointerCapture(e.pointerId);e.preventDefault();sync();draw()
}
function pointerMove(e){
 if(!ready||!guide)return;
 const [x,y]=local(e);
 if(!ptr){
  const n=hitBox(x,y),up=findUpper(x,y);canvas.style.cursor=pickPart(n,x,y,up)?'ns-resize':up||n>=0?(s.type==='kit'&&s.sections[n]?.id===2?'pointer':'grab'):opt.model?'grab':'default';return;
 }
 if(ptr.pid!==e.pointerId)return;
 const dx=x-ptr.x,dy=y-ptr.y;ptr.delta=Math.max(ptr.delta,Math.abs(dx),Math.abs(dy));
 if(ptr.delta<4)return;
 if(ptr.kind==='door'){
  Furniture.slide(s,s.pick,ptr.old.offset[s.pick]+dx/ptr.sx);
  canvas.style.cursor='grabbing';sync();draw();return
 }
 if(ptr.kind==='orbit'){
  opt.yaw=clamp(ptr.oct+dx*.29,-58,58);opt.pitch=clamp(ptr.at+dy*.2,0,35);canvas.style.cursor='grabbing';draw();return
 }
 if(ptr.kind==='part'&&Math.abs(dx)>Math.abs(dy)*1.6){
  ptr.kind=ptr.part.upper?'upper':'piece';
  swapTo(ptr.old);
 }
 if(ptr.kind==='part'){
  swapTo(ptr.old);
  const a=ptr.part,unit=a.upper?s.plan.upper.find(b=>b.id===a.id):D.lower(s,a.id);
  D.changePart(s,unit,'place',a.i,a.oldY-dy/a.sy,a.upper);
  canvas.style.cursor='ns-resize';
 }else if(ptr.kind==='upper'){
  const dest=findUpper(x,ptr.y);
  if(dest&&dest.i!==ptr.target){
   swapTo(ptr.old);const row=s.plan.upper;row.splice(dest.i,0,row.splice(ptr.n,1)[0]);ptr.target=dest.i;
  }
  canvas.style.cursor='grabbing';
 }else if(ptr.kind==='edge'){
  swapTo(ptr.old);seam(s,ptr.n,dx/ptr.sx);canvas.style.cursor='ew-resize';
 }else if(ptr.kind==='piece'){
  if(s.type==='kit'&&s.sections[ptr.n].id===2){note('Тумба под мойкой закреплена справа.');return}
  let to=ptr.n,cx=ptr.centers[ptr.n]+dx;
  for(let i=0;i<ptr.centers.length;i++)if(Math.abs(cx-ptr.centers[i])<Math.abs(cx-ptr.centers[to]))to=i;
  if(s.type==='kit')to=Math.min(s.sections.length-2,to);
  if(to!==ptr.target){ptr.target=to;swapTo(ptr.old);move(s,ptr.n,to)}
  opt.drag={id:s.selected,cx};canvas.style.cursor='grabbing';
 }
 sync();draw();
}
function pointerEnd(e,cancel=false){
 if(!ptr||ptr.pid!==e.pointerId)return;
 const p=ptr;ptr=null;opt.drag=null;canvas.style.cursor='';
 if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
 if(cancel||!D.validDesign(s))swapTo(p.old);
 else if(p.kind!=='orbit'){
  if(p.kind==='door'&&p.delta>=4){
   const {leaf,end,home}=tracks(s),stops=[0,end,home[s.pick]];
   if(s.pick===0)stops.push(s.offset[2]-leaf);
   if(s.pick===2)stops.push(s.offset[0]+leaf);
   const closest=stops.find(x=>Math.abs(s.offset[s.pick]-x)<=15);
   if(closest!==undefined)Furniture.slide(s,s.pick,closest);
  }
  checkpoint(p.old);
 }
 sync();draw()
}
function stopDemo(){
 if(!demo)return;
 const backup=demo;demo=null;swapTo(backup.orig);Object.assign(opt,backup.oldOpts);snap();note('');
 $('#play span').textContent='Показать как';icon($('#play i'),'play');sync();draw()
}
function runDemo(){
 if(!ready)return;if(demo)return stopDemo();
 snap();demo={orig:clone(s),oldOpts:clone(opt),time:now(),phase:-1};opt.guides=true;opt.separate=0;
 $('#play span').textContent='Остановить';icon($('#play i'),'stop');sync();draw()
}
function demoStep(){
 const d=demo,t=(now()-d.time)/1000;
 if(sliding()){
  if(t>4.5){stopDemo();return}
  const {home,end}=tracks(s);
  s.pick=1;s.offset=[0,Math.round(home[1]+(end-home[1])*Math.pow(Math.sin(Math.PI*t/4.5),2)),end];
  sync();$('#hint').textContent='Средняя дверь движется по передней направляющей.';return;
 }
 if(t>=8.6){stopDemo();return}
 const a=t<3.6?0:t<6.45?1:2;
 if(a!==d.phase){
  d.phase=a;swapTo(initial(s.type));snap();
  if(a===2){if(s.type==='slide')return stopDemo();current().mat=s.type==='kit'?2:0;current().show=s.type!=='rack'}
  $('#hint').textContent=['Потяните за стык. Ширина соседних секций изменится вместе.','Потяните за середину и поменяйте секции местами.',s.type==='rack'?'Подберите декор полок и ящиков.':'Выберите материал. Фасады можно добавить или убрать.'][a];
  sync();
 }
 const smooth=t=>(1-Math.cos(Math.PI*clamp(t,0,1)))/2;
 if(a===0){
  swapTo(initial(s.type));seam(s,0,-200*(smooth((t-.3)/1.3)-smooth((t-2.05)/1.1)));sync();
 }else if(a===1){
  const f=smooth((t-4)/1.7);swapTo(initial(s.type));
  if(f>.5)move(s,1,0);
  let u=(s.type==='kit'?900:1000);
  opt.offsets[1]=u*((f>.5?1:0)-f);opt.offsets[0]=1000*(f-(f>.5?1:0));sync();
 }else{opt.phase[1]=smooth((t-6.55)/.54);if(opt.model)opt.yaw=clamp(d.oldOpts.yaw-13*smooth((t-6.55)/1.8),-58,58)}
}
stage.addEventListener('pointerdown',pointerStart);
stage.addEventListener('pointermove',pointerMove);
stage.addEventListener('pointerup',e=>pointerEnd(e));
stage.addEventListener('pointercancel',e=>pointerEnd(e,true));
stage.addEventListener('lostpointercapture',e=>pointerEnd(e,true));
tags.forEach((b,i)=>b.onclick=e=>{if(!e.detail){stopDemo();s.selected=s.sections[i].id;sync();draw()}});
$$('[data-product]').forEach(b=>b.onclick=()=>changeType(b.dataset.product));
$$('[data-view]').forEach(b=>b.onclick=()=>changeView(b.dataset.view==='model'));
$('#narrower').onclick=()=>edit(()=>resizeTotal(s,total(s)-10));
$('#wider').onclick=()=>edit(()=>resizeTotal(s,total(s)+10));
function sizeText(state){
 const {width,height,depth}=dimensions(state);
 return [width,D.fullHeight(state),depth].map(label).join(' × ')+' мм';
}
const dimensionFields=[['width',$('#overall')],['height',$('#height')],['depth',$('#depth')]];
for(const [axis,input] of dimensionFields){
 const hint=$('#sizeHint');
 function showLimits(){
  const [lo,hi]=bounds(s)[axis];
  hint.hidden=false;hint.textContent=label(lo)+'–'+label(hi)+' мм · шаг '+(axis==='width'?10:1)+' мм';
 }
 input.onfocus=showLimits;
 input.onblur=()=>{hint.hidden=true;input.value=dimensions(s)[axis]};
 input.onchange=()=>{
  const value=input.valueAsNumber,[lo,hi]=bounds(s)[axis];
  if(!Number.isFinite(value)||value<lo||value>hi){
   note('Укажите размер от '+label(lo)+' до '+label(hi)+' мм.',3200);
  }else{
   edit(()=>setDimension(s,axis,value));
   if(value!==dimensions(s)[axis])note('Размер округлён до '+label(dimensions(s)[axis])+' мм.');
  }
  input.value=dimensions(s)[axis];
 };
 input.onkeydown=e=>{
  if(e.key==='Escape'){input.value=dimensions(s)[axis];input.blur()}
  if(e.key==='Enter')input.blur()
 };
}

$('#sizeScale').oninput=e=>{
 const v=Number(e.target.value);stopDemo();
 if(!oldRange)oldRange=clone(s);
 swapTo(oldRange);snap();resizeTotal(s,v);sync();draw()
};
$('#sizeScale').onchange=()=>{if(oldRange){checkpoint(oldRange);oldRange=null;sync();draw()}};
$('#minus').onclick=()=>edit(()=>width(s,current().w-10));
$('#plus').onclick=()=>edit(()=>width(s,current().w+10));
$('#width').onchange=e=>{let v=Number(e.target.value.trim());if(Number.isFinite(v)&&v>0)edit(()=>width(s,v));e.target.value=current().w};
$('#width').onkeydown=e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){e.target.value=current().w;e.target.blur()}};
$('#range').oninput=e=>{let v=e.target.value;stopDemo();if(!oldRange)oldRange=clone(s);width(s,v);sync();draw()};
$('#range').onchange=()=>{if(oldRange){checkpoint(oldRange);oldRange=null;sync();draw()}};
$('#left').onclick=()=>edit(()=>move(s,index(),index()-1));$('#right').onclick=()=>edit(()=>move(s,index(),index()+1));
$('#facade').onclick=()=>edit(()=>current().show=!current().show);
$('#all').onclick=()=>edit(()=>{if(sliding()){s.doors.fill(s.doors[s.pick]);return}const sel=current();for(let x of s.sections){if(D.isGas(s,x.id))continue;x.show=sel.show;if(sel.show||s.type==='rack')x.mat=sel.mat}});
$('#night').onclick=()=>{stopDemo();opt.night=!opt.night;icon($('#night i'),opt.night?'moon':'sun');title($('#night'),opt.night?'Дневной свет':'Вечерний свет');sync();draw()};
$('#dims').onclick=()=>{stopDemo();opt.guides=!opt.guides;sync();draw()};
$('#expand').onclick=()=>{const active=document.body.classList.toggle('expanded');icon($('#expand i'),active?'shrink':'expand');pressure($('#expand'),active);title($('#expand'),active?'Свернуть сцену':'Развернуть сцену');resize()};
$('#undo').onclick=()=>restore('undo');$('#redo').onclick=()=>restore('redo');
$('#reset').onclick=()=>{edit(()=>{opt.inside=false;swapTo(initial(s.type));editor.reset(s);opt.yaw=21;opt.pitch=s.type==='kit'?17:9;opt.separate=0;opt.guides=true;opt.night=false;icon($('#night i'),'sun');title($('#night'),'Вечерний свет')});note('Исходный вид восстановлен',1300)};
$('#play').onclick=runDemo;
for(const [id,by] of [['rotL',-18],['rotR',18]])$('#'+id).onclick=()=>{stopDemo();opt.yaw=clamp(opt.yaw+by,-58,58);if(opt.pitch===0)opt.pitch=s.type==='kit'?17:9;draw()};
$('#front').onclick=()=>{stopDemo();opt.yaw=0;opt.pitch=0;draw()};
$('#explode').onclick=()=>{stopDemo();opt.separate=1-opt.separate;title($('#explode'),opt.separate?'Собрать секции':'Раздвинуть секции');sync();draw()};
function setInside(value){
 stopDemo();opt.inside=value;opt.separate=0;
 snap();sync();draw()
}
$('#inside').onclick=()=>setInside(true);
$('#access').onclick=()=>{
 stopDemo();const check=Furniture.access(s);
 if(!check.fits){
  edit(()=>Furniture.fitDrawers(s));
  note('Секции подогнаны. Общая ширина '+label(total(s))+' мм.',2100);return
 }
 edit(()=>{s.offset=check.positions;opt.inside=false;s.pick=1})
};
$('#fronts').onclick=()=>setInside(false);
$$('[data-door]').forEach((b,i)=>b.onclick=()=>{stopDemo();s.pick=i;sync();draw()});
$('#travel').oninput=e=>{
 const value=Number(e.target.value);
 stopDemo();if(!oldRange)oldRange=clone(s);
 Furniture.slide(s,s.pick,value);sync();draw();
};
$('#travel').onchange=()=>{if(oldRange){checkpoint(oldRange);oldRange=null;sync();draw()}};
$('#shut').onclick=()=>{
 stopDemo();
 if(!closed(s)){edit(()=>{s.offset=tracks(s).home});return}
 const check=Furniture.access(s);
 if(check.custom){setInside(true);return}
 if(!check.fits){
  s.selected=1;setInside(true);
  note('Дверь перекроет ящики. Подгоните ширину секций.',3000);
  return
 }
 edit(()=>{s.offset=check.positions;s.pick=1})
};
const offer=$('#offer');
const fileName=state=>'Martin_Forest_'+presets[state.type].product+'_'+[total(state),D.fullHeight(state),state.depth].join('x')+'_'+state.sections.map(a=>a.w).join('-');
function download(data,type,filename){
 const blob=new Blob([data],{type}),a=document.createElement('a'),url=URL.createObjectURL(blob);
 a.download=filename;a.href=url;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),20000)
}
$('#download').onclick=async()=>{
 if(demo)return;
 const state=clone(s),b=$('#download');exportsDialog.close();
 b.disabled=true;b.setAttribute('aria-busy','true');
 try{
  const bytes=await StudioGLB.file(state);
  download(bytes,'model/gltf-binary',fileName(state)+'.glb');
  note(state.type==='slide'&&opt.inside?'GLB включает раздвижные двери и наполнение.':'Модель GLB готова.',2800);
 }catch(e){note('Не удалось собрать модель. Проверьте подключение и повторите.',4400)}
 finally{b.disabled=!!demo;b.removeAttribute('aria-busy')}
};

function details(state){
 const l=presets[state.type],desc=state.sections.map(o=>{
  const finish=state.doors?'':o.show||state.type==='rack'?' · '+Furniture.material(o.mat):' · без фасадов';
  const unit=D.lower(state,o.id);
  if(D.isGas(state,o.id))return 'Газовая плита · 600 мм · без стоимости техники';
  const parts=unit.items.map(v=>D.partNames[v.k]+' '+v.y).join(', ');
  return D.sectionName(state,o)+' · '+label(o.w)+' мм'+finish+(parts?' · '+parts+' мм':'')+(unit.light?' · LED '+['','слева','справа','с двух сторон'][unit.light]:'');
 });
 const p=state.plan;
 desc.push('Корпус · '+Furniture.material(p.body),p.back?(p.back===4?'ДВП 4':'ДСП 18')+' мм · '+Furniture.material(p.rear):'Без задней стенки',
  'Фурнитура · '+p.supplier+' · '+D.runnerNames[p.runner]+' · '+D.handles[p.handle]+(p.soft?' · с доводчиком':''));
 p.upper.forEach((a,i)=>desc.push('Верхний шкаф '+(i+1)+' · '+a.w+' × '+p.upperH+' × '+p.upperD+' мм · '+(a.show?Furniture.material(a.mat):'без фасадов')+' · полок '+a.items.length+(a.light?' · LED':'')));
 if(state.doors&&!Furniture.access(state).fits)desc.push('Проверьте доступ к ящикам.');
 if(state.doors)desc.push('Двери слева направо — '+state.doors.map(Furniture.material).join(', '));
 return desc
}
function payload(){
 return {...StudioProjects.encode(s,titles[s.type],notes[s.type]),composition:details(s),demoEstimate:Furniture.quote(s)};
}
function readLocal(){return StudioProjects.read(s.type,true)}
function autosave(){
 if(demo)return;
 const data=StudioProjects.encode(s,titles[s.type],notes[s.type]);
 if(StudioProjects.write(data)){
  saved[s.type]=data;autoFailed.delete(s.type)
 }else{
  if(!autoFailed.has(s.type))note('Автосохранение недоступно. Скачайте проект в меню «Проект».',5000);
  autoFailed.add(s.type)
 }
}
function displayOffer(){
 const L=presets[s.type],quote=Furniture.quote(s);
 $('#offerTitle').textContent=L.name;
 $('#offerSize').textContent=sizeText(s)+' · Ш × В × Г';
 const ul=$('#config');ul.replaceChildren();
 for(const desc of details(s)){const li=document.createElement('li');li.textContent=desc;ul.append(li)}
 const lines=$('#lines');lines.replaceChildren();
 for(const [name,n] of [...quote.rows,['Итого',quote.total]]){
  const line=document.createElement('div'),lab=document.createElement('span'),val=document.createElement('strong');
  line.className=name==='Итого'?'finalLine':'quoteLine';lab.textContent=name;val.textContent=money(n);line.append(lab,val);lines.append(line)
 }
 $('#feedback').textContent='';
 $('#draft').hidden=$('#save').hidden=$('#copy').hidden=true;$('#prepare').hidden=false;
 $('#previous').hidden=!readLocal();
 $('#projectName').value=titles[s.type]||L.name+' '+total(s);
 $('#projectNote').value=notes[s.type]||'';
 if(!offer.open)offer.showModal();offer.scrollTop=0
}
$('#estimate').onclick=()=>{stopDemo();displayOffer()};
$('#close').onclick=()=>offer.close();
offer.addEventListener('click',e=>{if(e.target===offer){const r=offer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)offer.close()}});
$('#prepare').onclick=()=>{
 $('#draft').hidden=$('#save').hidden=$('#copy').hidden=false;$('#prepare').hidden=true;
 $('#projectName').focus({preventScroll:true});offer.scrollTop=offer.scrollHeight;
};
$('#projectName').oninput=e=>{titles[s.type]=e.target.value;autosave();$('#feedback').textContent=''};
$('#projectNote').oninput=e=>{notes[s.type]=e.target.value;autosave();$('#feedback').textContent=''};
$('#save').onclick=()=>{
 const data=payload();
 try{
  if(!StudioProjects.write(data,true))throw Error('Storage disabled');
  autosave();
  $('#feedback').textContent='Черновик сохранён в этом браузере. Заявка не отправлена.';
  $('#previous').hidden=false;
 }catch{$('#feedback').textContent='Браузер ограничил хранение. Скачайте черновик в JSON.'}
 offer.scrollTop=offer.scrollHeight
};
$('#copy').onclick=()=>download(JSON.stringify(payload(),null,2),'application/json',fileName(s)+'_draft.json');
$('#previous').onclick=()=>{
 const d=readLocal();if(!d){$('#feedback').textContent='Черновик недоступен.';return}
 openProject(d)
};

const exportsDialog=$('#exportDialog');
let accessSeq=0;
function studioRequest(){
 const {design,project,note}=payload();
 return JSON.stringify({studio:{design,project,note}});
}
async function checkExportAccess(){
 const seq=++accessSeq;
 $('#importer').removeAttribute('href');
 const msg=$('#accessMessage'),build=$('#b3d');
 msg.textContent='Проверяем доступ…';
 build.disabled=true;
 $('#nativeLogin').hidden=$('#exchange').hidden=$('#importer').hidden=true;
 try{
  const result=await fetch('/api/v2/auth/me',{credentials:'same-origin',cache:'no-store'});
  if(!result.ok&&![401,403].includes(result.status))throw Error();
  const account=result.ok?await result.json():null;
  if(seq!==accessSeq||!exportsDialog.open)return;
  const canBuild=account?.capabilities?.constructor_b3d===true;
  const canImport=account?.capabilities?.constructor_bazis_export===true;
  build.disabled=!canBuild;build.hidden=!canBuild;
  $('#nativeLogin').hidden=!!account;
  if(canImport)$('#importer').href='/account/planner/bazis-drawers-import.js?v=9.9.105';
  $('#exchange').hidden=$('#importer').hidden=!canImport;
  msg.textContent=!account?'Войдите в аккаунт с доступом к БАЗИС. После входа вернитесь к этой вкладке.':
   !canBuild?'Для сборки .b3d нужен отдельный доступ в кабинете.':
   'Файл собирает станция БАЗИС. Если она выключена, задание останется в очереди до 72 часов.';
  if(canBuild)build.onclick=async()=>{
   build.disabled=true;
   try{
    const {openB3d}=await import('/account/planner/b3d-ui.mjs');
    if(!exportsDialog.open||seq!==accessSeq)return;
    const body=studioRequest();
    exportsDialog.close();
    openB3d(async()=>body,{verified:account.email_verified,labels:false});
   }catch{msg.textContent='Не удалось открыть окно БАЗИС. Повторите попытку.'}
   finally{build.disabled=false}
  };
 }catch{
  if(seq===accessSeq){msg.textContent='Не удалось проверить доступ. Откройте выгрузку повторно.';build.hidden=true}
 }
}
function openExports(nativeOnly){
 stopDemo();
 $('#fileOptions').hidden=nativeOnly;
 $('#exportTitle').textContent=nativeOnly?'Выгрузка в БАЗИС':'Скачать модель';
 $('#exportInfo').textContent=presets[s.type].name+' · '+sizeText(s);
 const note=s.type==='slide'?'Двери в файле закрыты. Для исходного купе сохранена штатная сборка. Состав и ограничения .b3d смотрите у готового файла.':
  s.type==='rack'?'Стойки показаны условно, без креплений.':'Корпуса и полки передаются со штатным крепежом.';
 $('#nativeNotes').textContent=note+' Перед изготовлением проверьте присадку, кромки и зазоры. Для совместимых дверей применяются карты AKS или Blum, для ящиков — AKS. Исключения перечислены в файле. Штанги, опоры, ручки, подсветка и техника не выгружаются.'+(total(s)>3000&&['kit','slide'].includes(s.type)?' Детали длиннее 3 м разделены по стыку секций.':'');
 exportsDialog.showModal();exportsDialog.scrollTop=0;checkExportAccess();
}
$('#priceTop').onclick=()=>$('#estimate').click();
$('#exports').onclick=()=>openExports(false);
$('#native').onclick=()=>openExports(true);
$('#dismissExport').onclick=()=>exportsDialog.close();
window.addEventListener('focus',()=>{if(exportsDialog.open&&!$('#nativeLogin').hidden)checkExportAccess()});
$('#exchange').onclick=async()=>{
 const b=$('#exchange'),msg=$('#accessMessage');b.disabled=true;
 const filename=fileName(s)+'.mf-bazis.json';
 try{
  const response=await fetch('/api/v2/b3d/studio-import',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json'},body:studioRequest()});
  if(!response.ok)throw Error(({401:'Войдите заново.',403:'Нет доступа к импорту.',422:'Проверьте размеры и состав модели.',429:'Сервис занят. Повторите через минуту.'})[response.status]);
  const data=await response.json();
  if(!data.items?.length||!data.format?.startsWith('martin-forest-bazis-native-'))throw Error();
  download(JSON.stringify(data,null,2),'application/json',filename);
  msg.textContent='Запустите скрипт импорта в БАЗИС-Мебельщике и выберите скачанный файл. Нужна библиотека заготовок Martin Forest.';
 }catch(e){msg.textContent=e instanceof TypeError||!e.message?'Ошибка выгрузки. Повторите запрос.':e.message}
 finally{b.disabled=false}
};

const archive=$('#archive');
function openProject(data){
 if(offer.open)offer.close();if(archive.open)archive.close();
 stopDemo();changeType(data.design.type);
 const prev=clone(s),priorText=stateText();
 applyText(data);opt.inside=false;opt.separate=0;
 swapTo(data.design);editor.reset(s);snap();checkpoint(prev,priorText);showProductURL();
 $('.panel-content').scrollTop=0;sync();draw();
 note('Открыт проект «'+data.project+'».',2700)
}
function manage(){
 stopDemo();
 $('#fileWarning').textContent='';
 $('#fileInfo').textContent=(titles[s.type]||presets[s.type].name)+' · '+sizeText(s);
 $('#saveState').textContent=autoFailed.size?'Для части проектов автосохранение недоступно. Скачайте проект в файл.':'Правки сохраняются автоматически для каждого изделия. Чтобы перенести проект на другое устройство, скачайте файл JSON.';
 const list=$('#savedItems');list.replaceChildren();
 const versions=Object.keys(presets).flatMap(type=>[false,true].map(manual=>({item:StudioProjects.read(type,manual),manual}))).filter(v=>v.item);
 versions.sort((a,b)=>Date.parse(b.item.savedAt)-Date.parse(a.item.savedAt));
 for(const {item,manual} of versions){
  const b=btn(list,'restoreItem'),div=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('span'),action=document.createElement('b');
  name.textContent=item.project||presets[item.design.type].name;
  meta.textContent=(manual?'Черновик':'Автосохранение')+' · '+label(total(item.design))+' мм · '+new Date(item.savedAt).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  action.textContent='Открыть';div.append(name,meta);b.append(div,action);
  b.onclick=()=>openProject(item)
 }
 archive.showModal();archive.scrollTop=0;
}
$('#manage').onclick=manage;
$('#dismiss').onclick=()=>archive.close();
$('#backup').onclick=()=>download(JSON.stringify(payload(),null,2),'application/json',fileName(s)+'_project.json');
$('#import').onclick=()=>$('#sourceFile').click();
$('#sourceFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>131072)throw Error();
  const data=StudioProjects.decode(await file.text());
  if(!data)throw Error();
  if(archive.open)openProject(data);
 }catch{$('#fileWarning').textContent='Не удалось прочитать файл. Выберите проект JSON из Студии дизайнера. Текущая модель сохранена без изменений.'}
};
window.addEventListener('keydown',e=>{
 if(offer.open||archive.open||moduleDemo.open||exportsDialog.open||document.getElementById('mf-b3d')?.open)return;
 if(e.target.matches('input'))return;
 if(e.key==='Escape'){if(demo)stopDemo();else if(document.body.classList.contains('expanded'))$('#expand').click()}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey?'redo':'undo')}
});
function resize(){renderer.size();draw()}
new ResizeObserver(resize).observe(stage);
sync();resize();
let loadNumber=0;
async function startScene(){
 const sequence=++loadNumber,indicator=$('#loading');
 ready=false;guide=null;indicator.hidden=false;stage.classList.remove('fitted');
 indicator.textContent='Загружаем интерьер…';
 try{
  await StudioScene.load(s.type);if(sequence!==loadNumber)return;ready=true;snap();stage.classList.add('fitted');indicator.hidden=true;resize();
  if(sequence===1&&saved[first])note('Восстановлен проект «'+saved[first].project+'».',3000);
 }catch{
  if(sequence!==loadNumber)return;
  indicator.textContent='Не удалось загрузить интерьер.';
  const retry=btn(indicator,'');retry.textContent='Повторить загрузку';retry.onclick=startScene;
 }
}
startScene();
})();
