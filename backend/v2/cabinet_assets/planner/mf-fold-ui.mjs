import * as T from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {defaults,planFold,foldDocument} from './mf-fold.mjs';
import {atProgress,travel,neighbourPull} from './mf-fold-motion.mjs';

export function showFold(preset=defaults){
 const dialog=document.createElement('dialog');
 dialog.className='mf-fold';
 if(location.protocol!=='file:'&&!document.getElementById('mf-workshop-style')){
  const sheet=document.createElement('link');
  Object.assign(sheet,{id:'mf-workshop-style',rel:'stylesheet',href:'/account/planner/mf-workshop.css'});
  document.head.append(sheet);
 }
 dialog.innerHTML=`
 <header><strong>Martin Forest　 /　 Угловая тумба</strong><button data-close>Закрыть</button></header>
 <div class="fbody"><div class="fview"><div class="fbar"><b>Дверь-книжка</b><button data-reset>Перспектива</button><button data-top>Сверху</button><label><input type="checkbox" data-lid> Без верха</label></div>
 <div class="fscene"></div>
 <div class="fbar"><button class="accent" data-play>Открыть фасады</button><span data-angle></span></div>
 <input data-progress type="range" min="0" max="1000" value="0" aria-label="Ход фасадов">
 <small>Вращайте модель мышью. Серым отмечены соседние модули, синим — проверяемая ручка. Жёлтые метки показывают оси крепления.</small></div>
 <aside><div class="fnum"></div><label>Основные петли<select name="hand"><option value="a">На стороне А</option><option value="b">На стороне Б</option></select></label>
 <label><input type="checkbox" name="shelf" checked> Закреплённая полка</label>
 <details><summary>Ручка соседнего модуля</summary>
 <label><input data-neighbour type="checkbox"> Учитывать при открывании</label>
 <small>Со стороны основных петель. Размеры в мм, начальные значения для примера. В БАЗИС ручка не выгружается.</small>
 <label>От стыка до центра ручки<input data-offset type="number" value="150"></label>
 <div class="fnum"><label>Ширина в плане<input data-width type="number" value="20"></label><label>Выступ<input data-projection type="number" value="40"></label></div></details>
 <output></output><small data-info></small><article><b>Комплект Blum</b><br>71B7550 + 175H3100　× 3<br>79T8500 + 173L6100　× 3<br>Опоры AKS 86502　× 6</article>
 <div class="fmsg"></div>
 </aside></div><footer><small>Проверочная сборка. Белый 605 PO и дуб 365 SWN, 18 мм. Столешница 600 × 38 мм. Положение для выгрузки всегда закрытое.</small>
 <button data-load>Открыть JSON</button><input type="file" hidden accept=".json"><button class="accent" data-export>Выгрузить в БАЗИС</button></footer>`;
 const $=s=>dialog.querySelector(s),host=$('.fscene'),slider=$('[data-progress]'),play=$('[data-play]'),download=$('[data-export]'),msg=$('.fmsg');
 for(const [k,name,min,max] of [['a','Стена А, мм',850,1060],['b','Стена Б, мм',850,1060],['h','Высота, мм',680,850],['rear','Отступ, мм',30,90]]){
  const label=document.createElement('label'),i=document.createElement('input');Object.assign(i,{type:'number',name:k,min,max});
  label.append(name,i);$('.fnum').append(label);
 }
 document.body.append(dialog);dialog.showModal();
 const render=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 render.setPixelRatio(Math.min(2,window.devicePixelRatio));host.append(render.domElement);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,1,12000),orbit=new OrbitControls(camera,render.domElement);
 orbit.minDistance=400;orbit.maxDistance=5500;orbit.maxPolarAngle=Math.PI*.499;
 scene.add(new T.HemisphereLight(0xfffdf4,0xdedacc,1.8));
 const sun=new T.DirectionalLight(0xfff9ef,2.1);sun.position.set(1,2,1.4);scene.add(sun);
 const group=new T.Group();scene.add(group);
 const frames=[],leaves=[];let plan,limit,raf,tops=[],ghosts=[],pull,dimensions;
 const draw=()=>render.render(scene,camera);
 orbit.addEventListener('change',draw);
 function fit(top=false){
  const d=1750*Math.max(1,1.16/Math.max(.4,camera.aspect));
  orbit.target.set(600,415,600);
  camera.position.copy(orbit.target).add((top?new T.Vector3(0,1,.0005):new T.Vector3(1,.68,1.16)).normalize().multiplyScalar(d*1.35));
  orbit.update();draw();
 }
 const resize=new ResizeObserver(()=>{camera.aspect=host.clientWidth/Math.max(host.clientHeight,1);camera.updateProjectionMatrix();render.setSize(host.clientWidth,host.clientHeight,false);fit()});resize.observe(host);
 function clear(){
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});group.clear();frames.length=leaves.length=0;tops=[];ghosts=[];
 }
 function mesh(geo,x,y,z,color,opacity=1){
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.72,transparent:opacity<1,opacity,depthWrite:opacity===1}));m.position.set(x,y,z);
  const line=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0x263e35,transparent:true,opacity:.27*opacity}));m.add(line);group.add(m);return m;
 }
 const box=(w,h,d,x,y,z,c,o)=>mesh(new T.BoxGeometry(w,h,d),x,y+h/2,z,c,o);
 function setup(){
  const {params:{a,b,h,rear},f}=plan;
  for(const i of plan.items){
   const {x,y,z}=i.position;
   if(i.article==='86502'){mesh(new T.CylinderGeometry(23,24,100,24),x,50,z,0x26312f);continue}
   if(!i.target)continue;
   const {width:w,depth:d,height:t}=i.target,top=i.bazis_id,door=i.name.includes('Фасад');
   let m;
   if(i.blank?.openings){
    const {w:q,h:s}=i.blank.openings[0],shape=new T.Shape();
    const pts=[[0,0],[w,0],[w,d-q],[w-s,d-q],[w-s,d],[0,d]];
    pts.forEach(([u,v],j)=>shape[j?'lineTo':'moveTo'](u-w/2,d/2-v));shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:t,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    m=mesh(geo,x,y,z,0xe4e3d8);
   }else{
    m=box(w,t,d,x,y,z,door?(leaves.length?0xba8561:0xd3a677):top?0x9f9e96:i.name.includes('Цоколь')?0x596861:0xe9e9df);
    m.rotation.y=-i.rotation*Math.PI/180;
   }
   if(top||i.name==='Крыша')tops.push(m);
   if(door)leaves.push(m);
  }
  for(const y of [191.5,100+Math.ceil(h/2)+.5,100+h-91.5]){
   for(let j=0;j<2;j++)frames.push(mesh(new T.CylinderGeometry(9,9,38,12),0,y,0,0xe5a526));
  }
  if(pull){
   const [[x,z],,[u,v]]=pull;
   box(u-x,110,v-z,(x+u)/2,h-70,(z+v)/2,0x236899);
  }
  ghosts.push(box(597,h,f+18-rear,a+300,100,(rear+f+18)/2,0xa0aaa6,.16),box(f+18-rear,h,597,(rear+f+18)/2,100,b+300,0xa0aaa6,.16));
 }
 function move(){
  if(!plan)return;
  const p=atProgress(plan,limit,+slider.value/1000);
  [p.main,p.other].forEach((poly,j)=>{
   const m=leaves[j],[[x,z],,[u,v]]=poly;
   m.position.x=(x+u)/2;m.position.z=(z+v)/2;
   m.rotation.y=(plan.params.hand==='b'?90-p.angle-(j?p.fold:0):p.angle+(j?p.fold:0))*Math.PI/180;
  });
  frames.forEach((m,j)=>{[m.position.x,m.position.z]=p.hinges[j%2]});
  tops.forEach(m=>m.visible=!$('[data-lid]').checked);
  $('[data-angle]').textContent='Сгиб '+Math.round(p.fold)+'°　·　Дверь '+Math.round(p.angle)+'°';
  play.textContent=+slider.value>500?'Закрыть фасады':'Открыть фасады';
  draw();
 }
 function rebuild(){
  cancelAnimationFrame(raf);clear();plan=null;download.disabled=play.disabled=slider.disabled=true;
  try{
   const values=Object.fromEntries([...dialog.querySelectorAll('[name]')].map(i=>[i.name,i.type==='checkbox'?i.checked:i.name==='hand'?i.value:i.valueAsNumber]));
   plan=planFold(values);
   dimensions=$('[data-neighbour]').checked?Object.fromEntries(['offset','width','projection'].map(k=>[k,$('[data-'+k+']').valueAsNumber])):null;
   pull=neighbourPull(plan,dimensions);limit=travel(plan,pull);setup();move();
   $('output').textContent='А × Б　'+values.a+' × '+values.b+' мм';
   $('[data-info]').textContent='Боковины '+plan.d+' мм. Фасады '+String(plan.main).replace('.',',')+' и '+plan.other+' мм. Высота фасадов '+(values.h-3)+' мм.';
   msg.textContent='Расчётное открытие до '+limit+'° после складывания на 60°. '+(pull?'С ручкой. Без неё до '+travel(plan)+'°. ':'')+(limit<90?'До 90° не хватает хода с запасом. Измените навеску или положение ручки. ':'')+'Проверьте рычаги и зазоры на образце.';
   download.disabled=limit<90;play.disabled=slider.disabled=false;
  }catch(e){plan=null;clear();draw();$('output').textContent='';$('[data-info]').textContent='';msg.textContent=e.message}
 }
 function load(values,handle=null){
  const p=planFold(values),params=p.params;
  neighbourPull(p,handle);
  $('[data-neighbour]').checked=!!handle;
  if(handle)for(const k of ['offset','width','projection'])$('[data-'+k+']').value=handle[k];
  for(const i of dialog.querySelectorAll('[name]'))if(i.type==='checkbox')i.checked=params[i.name];else i.value=params[i.name];
  slider.value=0;rebuild();
 }
 for(const i of dialog.querySelectorAll('[name],details input'))i.oninput=()=>{if(i.closest('details')&&i.type==='number')$('[data-neighbour]').checked=true;rebuild()};
 $('[data-lid]').onchange=move;
 $('[data-top]').onclick=()=>{$('[data-lid]').checked=true;move();fit(true)};
 $('[data-reset]').onclick=()=>{$('[data-lid]').checked=false;move();fit()};
 slider.oninput=()=>{cancelAnimationFrame(raf);move()};
 play.onclick=()=>{
  cancelAnimationFrame(raf);const start=performance.now(),from=+slider.value,to=from>500?0:1000;
  function tick(now){const t=Math.min(1,(now-start)/1800);slider.value=from+(to-from)*t*t*(3-2*t);move();if(t<1)raf=requestAnimationFrame(tick)}
  raf=requestAnimationFrame(tick);
 };
 const file=$('input[type=file]');$('[data-load]').onclick=()=>file.click();
 file.onchange=async()=>{try{const f=file.files[0];if(!f||f.size>300000)throw Error();const v=JSON.parse(await f.text());if(!v.mf_corner)throw Error();load(v.mf_corner,v.mf_neighbour_pull)}catch{msg.textContent='Выберите выгрузку этой тумбы.'}finally{file.value=''}};
 download.onclick=async()=>{
  if(!plan||limit<90)return;
  const snapshot=plan;
  if(location.protocol!=='file:'){
   download.disabled=true;
   try{
    const response=await fetch('/api/v2/auth/me',{cache:'no-store'});
    if(!response.ok)throw Error();
    const user=await response.json();
    if(!(user.capabilities?.constructor_bazis_export??globalThis.MF_CONSTRUCTOR_ACCESS?.canExport(user)))throw Error();
    if(user.roles?.includes('client')&&!(await fetch('/api/v2/3d-bazis-export/access',{cache:'no-store'})).ok)throw Error();
   }catch{msg.textContent='Для выгрузки нужен доступ к экспорту БАЗИС.';return}
   finally{download.disabled=!plan||limit<90}
  }
  if(snapshot!==plan||!dialog.open)return;
  const doc=foldDocument(plan.params),a=document.createElement('a');
  if(dimensions)doc.mf_neighbour_pull=dimensions;
  a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.download='MF-'+plan.params.hand+'-'+plan.params.a+'x'+plan.params.b+'.mf-bazis.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 $('[data-close]').onclick=()=>dialog.close();dialog.onclose=()=>{cancelAnimationFrame(raf);resize.disconnect();clear();orbit.dispose();render.dispose();dialog.remove()};
 load(preset);
 return dialog;
}
