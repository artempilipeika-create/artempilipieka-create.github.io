'use strict';
(()=>{
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const {presets,tex,clamp,round,clone,label,initial,limits,width,seam,canMove,move}=StudioDesign;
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
const projects={ward:initial('ward'),kit:initial('kit')},history={ward:{undo:[],redo:[]},kit:{undo:[],redo:[]}};
let s=projects.ward,ready=false,guide=null,ptr=null,demo=null,frame=0,transition=null,noteTimer=0,oldRange=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const opt={model:false,night:false,yaw:21,pitch:9,separate:0,drag:null,guides:true,offsets:[0,0,0],phase:[0,0,0]};
const now=()=>performance.now(),current=()=>s.sections.find(o=>o.id===s.selected),index=()=>s.sections.indexOf(current()),hist=()=>history[s.type];
function btn(parent,cls,attrs={}){
 const b=document.createElement('button');b.type='button';b.className=cls;
 for(const [k,v] of Object.entries(attrs))b.setAttribute(k,v);
 parent.append(b);return b
}
function pressure(el,active){el.setAttribute('aria-pressed',String(!!active))}
const slots=[0,1,2].map(n=>{
 let b=btn($('#switchSection'),'slot');b.onclick=()=>{stopDemo();s.selected=s.sections[n].id;sync();draw()};return b
});
const tags=[0,1,2].map(n=>btn(pointLayer,'measurement',{'data-slot':n}));
const grips=[0,1].map(n=>{
 const b=btn(pointLayer,'edge',{'aria-label':'Стык секций '+(n+1)+' и '+(n+2)+'. Потяните или используйте клавиши влево и вправо','data-edge':n,title:'Тяните, чтобы изменить ширину соседних секций'});
 icon(b,'grip');b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();edit(()=>seam(s,n,(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?50:10)))});
 return b;
});
const swatches=tex.map(([url,name,code],n)=>{
 const b=btn($('#palette'),'sample',{'aria-label':name+' · EGGER '+code,title:name+' · EGGER '+code});const i=document.createElement('i');b.append(i);icon(i,'check');
 b.style.backgroundImage='url(/ui/studio/'+url+')';b.onclick=()=>edit(()=>{current().show=true;current().mat=n});return b
});
function title(b,t){b.title=t;b.setAttribute('aria-label',t)}
function note(t,ms=2000){
 const n=$('.note');clearTimeout(noteTimer);n.hidden=!t;n.textContent=t;
 if(t&&ms)noteTimer=setTimeout(()=>{n.hidden=true},ms);
}
function help(){
 $('#hint').textContent=opt.model?'Тяните за фон, чтобы повернуть модель. Секции можно менять местами.':s.type==='kit'?'Меняйте ширину тумб за круглые ручки. Тумба под мойкой остаётся справа.':'Перетащите секцию за середину или потяните за круглую ручку на стыке.';
}
function sync(){
 const sel=current(),i=index(),L=presets[s.type],kit=s.type==='kit';
 $$('[data-view]').forEach(b=>pressure(b,(b.dataset.view==='model')===opt.model));
 $$('[data-product]').forEach(b=>pressure(b,b.dataset.product===s.type));
 $('.start').href='/constructor?product='+L.product;
 $('#position').textContent=(kit?'Нижняя тумба ':'Секция ')+(i+1)+' из 3';
 $('#name').textContent=L.titles[sel.id];
 $('#totalTitle').textContent=kit?'Ширина нижнего ряда':'Общая ширина';
 $('#total').textContent=label(s.sections.reduce((sum,o)=>sum+o.w,0))+' мм';
 const [lo,hi]=limits(s,sel.id);
 if(document.activeElement!==$('#width'))$('#width').value=sel.w;
 const range=$('#range');range.min=lo;range.max=hi;range.value=sel.w;range.setAttribute('aria-valuetext',sel.w+' мм');
 range.style.setProperty('--value',(100*(sel.w-lo)/(hi-lo))+'%');
 $('#lo').textContent=label(lo);$('#hi').textContent=label(hi)+' мм';
 $('#minus').disabled=sel.w<=lo;$('#plus').disabled=sel.w>=hi;
 $('#left').disabled=!canMove(s,i,i-1);$('#right').disabled=!canMove(s,i,i+1);
 $('#facade').setAttribute('aria-checked',String(sel.show));$('#toggleText').textContent=sel.show?'Видны':'Скрыты';
 swatches.forEach((b,j)=>pressure(b,sel.show&&sel.mat===j));
 $('#material').textContent=!sel.show?'Выберите декор для секции':sel.mat<0?'Матовая олива · пример':tex[sel.mat][1]+' · EGGER '+tex[sel.mat][2];
 $('#all').disabled=s.sections.every(x=>x.show===sel.show&&(!x.show||x.mat===sel.mat));
 $('#all').lastChild.textContent=sel.show?'Применить ко всем секциям':'Скрыть все фасады';
 $('#undo').disabled=!hist().undo.length;$('#redo').disabled=!hist().redo.length;
 $('#modelTools').hidden=!opt.model;
 pressure($('#night'),opt.night);pressure($('#dims'),opt.guides);pressure($('#explode'),opt.separate>.5);title($('#explode'),opt.separate?'Собрать секции':'Раздвинуть секции');
 const aria=kit?'Кухня, нижние тумбы':'Гардеробная';
 canvas.setAttribute('aria-label',aria+'. '+s.sections.map(x=>L.titles[x.id]+' '+x.w+' мм').join(', ')+'.');
 s.sections.forEach((x,j)=>{
  let b=slots[j];b.style.flex=x.w+' 1 0px';b.textContent=label(x.w);
  const t=L.titles[x.id]+', '+x.w+' мм';title(b,t);pressure(b,x.id===sel.id);
  tags[j].textContent=label(x.w)+' мм';title(tags[j],t);pressure(tags[j],x.id===sel.id);
 });
 if(!demo)help();
}
function swapTo(next){projects[next.type]=s=clone(next)}
function checkpoint(prev){
 if(JSON.stringify(prev.sections)===JSON.stringify(s.sections))return;
 hist().undo.push(prev);if(hist().undo.length>48)hist().undo.shift();hist().redo=[];
}
function snap(){s.sections.forEach(o=>opt.phase[o.id]=o.show?1:0);opt.offsets=[0,0,0];transition=null}
function animate(prev){
 if(reduced){snap();return}
 let sum=0;const start={},initial=opt.phase.slice();for(const o of prev.sections){start[o.id]=sum;sum+=o.w}
 sum=0;const moves=[0,0,0];
 for(const o of s.sections){moves[o.id]=(start[o.id]-sum);sum+=o.w}
 const shifted=s.sections.some((x,i)=>x.id!==prev.sections[i].id);
 const t=now();
 transition=()=>{const f=clamp((now()-t)/330,0,1),v=1-(1-f)**3;
   for(const o of s.sections){opt.phase[o.id]=initial[o.id]+(Number(o.show)-initial[o.id])*v;opt.offsets[o.id]=shifted?moves[o.id]*(1-v):0}
   if(f>=1)snap();
 };
}
function edit(fn){
 stopDemo();const prev=clone(s);snap();fn();checkpoint(prev);animate(prev);sync();draw()
}
function restore(action){
 stopDemo();if(!hist()[action].length)return;
 const prev=clone(s);hist()[action==='undo'?'redo':'undo'].push(prev);swapTo(hist()[action].pop());animate(prev);sync();draw()
}
function draw(){
 if(!frame&&ready)frame=requestAnimationFrame(render);
}
function render(){
 frame=0;if(!ready)return;if(demo)demoStep();if(transition)transition();
 guide=renderer.render(s,opt);
 if(!guide)return;
 const {W,H,boxes,edges}=guide;
 const packed=opt.model&&boxes.some((b,i)=>i>0&&b.pos[0]-boxes[i-1].pos[0]<(W<600?68:90));
 pointLayer.classList.toggle('moving',!!opt.drag);
 for(let i=0;i<3;i++){
  const box=boxes[i],t=tags[i];t.hidden=!opt.guides;
  if(!t.hidden){
   t.style.left=(packed?W*(.5+(i-1)*.28):clamp(box.pos[0],39,W-39))+'px';
   t.style.top=(packed?Math.max(...boxes.map(b=>b.pos[1])):clamp(box.pos[1],50,H-17))+'px';
   const compact=packed?W<358:box.x1[0]-box.x0[0]<83;
   t.textContent=label(box.sec.w)+(compact?'':' мм');
   t.style.zIndex=box.sec.id===s.selected?2:1;
  }
 }
 grips.forEach((b,i)=>{
  b.hidden=!opt.guides;
  b.style.left=edges[i][0]+'px';b.style.top=edges[i][1]+'px';
  b.classList.toggle('dragging',ptr?.kind==='edge'&&ptr.n===i);
  b.style.zIndex=3;
 });
 if(transition||demo)draw();
}
function changeType(type){
 stopDemo();if(type===s.type)return;
 s=projects[type];snap();opt.drag=null;ptr=null;opt.separate=0;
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
function pointerStart(e){
 if(!ready||!guide||ptr||e.button!==0||e.target.closest('.tools,#modelTools,.note'))return;
 const [x,y]=local(e),el=e.target.closest('button');
 if(demo){stopDemo();return}
 const edge=el?.dataset.edge,slot=el?.dataset.slot;
 const n=slot!=null?Number(slot):hitBox(x,y);let kind=edge!=null?'edge':n>=0?'piece':opt.model?'orbit':'';
 if(!kind)return;
 snap();if(kind==='piece')s.selected=s.sections[n].id;
 if(kind==='edge'&&index()!==Number(edge)&&index()!==Number(edge)+1)s.selected=s.sections[Number(edge)].id;
 ptr={pid:e.pointerId,x,y,n:kind==='edge'?Number(edge):n,kind,old:clone(s),delta:0,oct:opt.yaw,at:opt.pitch,sx:guide.sx,target:n,centers:guide.boxes.map(b=>b.mid[0])};
 stage.setPointerCapture(e.pointerId);e.preventDefault();sync();draw()
}
function pointerMove(e){
 if(!ready||!guide)return;
 const [x,y]=local(e);
 if(!ptr){
  const n=hitBox(x,y);canvas.style.cursor=n>=0?(s.type==='kit'&&n===2?'pointer':'grab'):opt.model?'grab':'default';return;
 }
 if(ptr.pid!==e.pointerId)return;
 const dx=x-ptr.x,dy=y-ptr.y;ptr.delta=Math.max(ptr.delta,Math.abs(dx),Math.abs(dy));
 if(ptr.delta<4)return;
 if(ptr.kind==='orbit'){
  opt.yaw=clamp(ptr.oct+dx*.29,-58,58);opt.pitch=clamp(ptr.at+dy*.2,0,35);canvas.style.cursor='grabbing';draw();return
 }
 if(ptr.kind==='edge'){
  swapTo(ptr.old);seam(s,ptr.n,dx/ptr.sx);canvas.style.cursor='ew-resize';
 }else if(ptr.kind==='piece'){
  if(s.type==='kit'&&ptr.n===2){note('Тумба под мойкой закреплена справа.');return}
  let to=ptr.n,cx=ptr.centers[ptr.n]+dx;
  for(let i=0;i<ptr.centers.length;i++)if(Math.abs(cx-ptr.centers[i])<Math.abs(cx-ptr.centers[to]))to=i;
  if(s.type==='kit')to=Math.min(1,to);
  if(to!==ptr.target){ptr.target=to;swapTo(ptr.old);move(s,ptr.n,to)}
  opt.drag={id:s.selected,cx};canvas.style.cursor='grabbing';
 }
 sync();draw();
}
function pointerEnd(e,cancel=false){
 if(!ptr||ptr.pid!==e.pointerId)return;
 const p=ptr;ptr=null;opt.drag=null;canvas.style.cursor='';
 if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
 if(cancel)swapTo(p.old);else if(p.kind!=='orbit')checkpoint(p.old);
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
 $('#play span').textContent='Остановить';icon($('#play i'),'stop');draw()
}
function demoStep(){
 const d=demo,t=(now()-d.time)/1000;
 if(t>=8.6){stopDemo();return}
 const a=t<3.6?0:t<6.45?1:2;
 if(a!==d.phase){
  d.phase=a;swapTo(initial(s.type));snap();
  if(a===2){current().mat=s.type==='kit'?2:0;current().show=true}
  $('#hint').textContent=['Потяните за стык. Ширина соседних секций изменится вместе.','Потяните за середину и поменяйте секции местами.','Выберите материал. Фасады можно показать или скрыть.'][a];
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
$('#minus').onclick=()=>edit(()=>width(s,current().w-10));
$('#plus').onclick=()=>edit(()=>width(s,current().w+10));
$('#width').onchange=e=>{let v=Number(e.target.value.trim());if(Number.isFinite(v)&&v>0)edit(()=>width(s,v));e.target.value=current().w};
$('#width').onkeydown=e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){e.target.value=current().w;e.target.blur()}};
$('#range').oninput=e=>{let v=e.target.value;stopDemo();if(!oldRange)oldRange=clone(s);width(s,v);sync();draw()};
$('#range').onchange=()=>{if(oldRange){checkpoint(oldRange);oldRange=null;sync();draw()}};
$('#left').onclick=()=>edit(()=>move(s,index(),index()-1));$('#right').onclick=()=>edit(()=>move(s,index(),index()+1));
$('#facade').onclick=()=>edit(()=>current().show=!current().show);
$('#all').onclick=()=>edit(()=>{const sel=current();for(let x of s.sections){x.show=sel.show;if(sel.show)x.mat=sel.mat}});
$('#night').onclick=()=>{stopDemo();opt.night=!opt.night;icon($('#night i'),opt.night?'moon':'sun');title($('#night'),opt.night?'Дневной свет':'Вечерний свет');sync();draw()};
$('#dims').onclick=()=>{stopDemo();opt.guides=!opt.guides;sync();draw()};
$('#expand').onclick=()=>{const active=document.body.classList.toggle('expanded');icon($('#expand i'),active?'shrink':'expand');pressure($('#expand'),active);title($('#expand'),active?'Свернуть сцену':'Развернуть сцену');resize()};
$('#undo').onclick=()=>restore('undo');$('#redo').onclick=()=>restore('redo');
$('#reset').onclick=()=>{edit(()=>{swapTo(initial(s.type));opt.yaw=21;opt.pitch=s.type==='kit'?17:9;opt.separate=0;opt.guides=true;opt.night=false;icon($('#night i'),'sun');title($('#night'),'Вечерний свет')});note('Исходный вид восстановлен',1300)};
$('#play').onclick=runDemo;
for(const [id,by] of [['rotL',-18],['rotR',18]])$('#'+id).onclick=()=>{stopDemo();opt.yaw=clamp(opt.yaw+by,-58,58);if(opt.pitch===0)opt.pitch=s.type==='kit'?17:9;draw()};
$('#front').onclick=()=>{stopDemo();opt.yaw=0;opt.pitch=0;draw()};
$('#explode').onclick=()=>{stopDemo();opt.separate=1-opt.separate;title($('#explode'),opt.separate?'Собрать секции':'Раздвинуть секции');sync();draw()};
window.addEventListener('keydown',e=>{
 if(moduleDemo.open||e.target.matches('input,select,textarea'))return;
 if(e.key==='Escape'){if(demo)stopDemo();else if(document.body.classList.contains('expanded'))$('#expand').click()}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey?'redo':'undo')}
});
function resize(){renderer.size();draw()}
new ResizeObserver(resize).observe(stage);
sync();resize();
StudioScene.load().then(()=>{ready=true;snap();stage.classList.add('fitted');$('#loading').hidden=true;resize()}).catch(e=>{console.error(e);$('#loading').textContent='Не удалось загрузить интерьер. Обновите страницу.'});
})();
