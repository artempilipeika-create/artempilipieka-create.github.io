import * as T from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {defaults,planFold,foldDocument} from './mf-fold.mjs';
import {atProgress,travel} from './mf-fold-motion.mjs';

export function showFold(preset=defaults){
 const dialog=document.createElement('dialog');
 dialog.className='mf-fold';
 dialog.innerHTML=`<style>
 .mf-fold{border:0;border-radius:16px;padding:0;width:min(1140px,96vw);max-width:96vw;max-height:94vh;overflow:auto;color:#163f35;background:white;font:15px/1.45 system-ui,sans-serif}
 .mf-fold [hidden]{display:none!important}.mf-fold::backdrop{background:#152c28a1}.mf-fold *{box-sizing:border-box}.mf-fold header,.mf-fold footer,.mf-fold .fbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 .mf-fold header{padding:16px 22px;background:#123e34;color:white}.mf-fold header strong{font:24px Georgia,serif}.mf-fold .fbody{display:grid;grid-template-columns:1fr 340px}
 .mf-fold aside,.mf-fold .fview{padding:18px;min-width:0}.mf-fold .fview{background:#f3f5ef;display:flex;flex-direction:column;gap:10px}
 .mf-fold .fscene{min-height:clamp(340px,49vh,540px);position:relative;flex:1}.mf-fold canvas{width:100%;height:100%;position:absolute;inset:0;display:block}
 .mf-fold .fnum{display:grid;grid-template-columns:1fr 1fr;gap:10px}.mf-fold input:not([type=checkbox]),.mf-fold select{display:block;width:100%;padding:8px 6px;font:inherit;border:1px solid #afc5b9;border-radius:7px;margin:4px 0}
 .mf-fold input[type=range]{accent-color:#1d644b;padding:4px 0}.mf-fold input{accent-color:#1d644b}
 .mf-fold button{font:inherit;background:white;color:#1b483f;cursor:pointer;border:1px solid #c6d6c9;border-radius:7px;padding:8px 12px}.mf-fold button.accent{background:#145a43;color:white;border:1px solid #145a43}.mf-fold button:disabled{opacity:.5;cursor:default}
 .mf-fold .fbar button{font-size:13px}.mf-fold label{font-size:14px;display:block}.mf-fold output{display:block;color:#17513c;font-weight:600;margin:12px 0}.mf-fold article{border-top:1px solid #dfe6dc;padding:12px 0;margin-top:12px;font-size:14px}
 .mf-fold small{display:block;color:#506960;margin:6px 0;font-size:13px}.mf-fold .fmsg{background:#fff3dc;color:#744f16;padding:10px 12px;font-size:13px;border-radius:8px}
 .mf-fold footer{padding:13px 20px;border-top:1px solid #dbe5d9}.mf-fold footer small{max-width:560px}.mf-fold .fbar span{font-variant-numeric:tabular-nums}
 @media(max-width:820px){.mf-fold .fbody{display:flex;flex-direction:column}.mf-fold .fscene{min-height:320px}.mf-fold .fview,.mf-fold aside{padding:12px}.mf-fold header strong{font-size:18px}}
 </style>
 <header><strong>Martin Forest　 /　 Угловая тумба</strong><button data-close>Закрыть</button></header>
 <div class="fbody"><div class="fview"><div class="fbar"><b>Дверь-книжка</b><button data-reset>Перспектива</button><button data-top>Сверху</button><label><input type="checkbox" data-lid> Без верха</label></div>
 <div class="fscene"></div>
 <div class="fbar"><button class="accent" data-play>Открыть фасады</button><span data-angle></span></div>
 <input data-progress type="range" min="0" max="1000" value="0" aria-label="Ход фасадов">
 <small>Вращайте модель мышью. Серым отмечены соседние модули без ручек. Жёлтые метки показывают оси крепления.</small></div>
 <aside><div class="fnum"></div><label>Основные петли<select name="hand"><option value="a">На стороне А</option><option value="b">На стороне Б</option></select></label>
 <label><input type="checkbox" name="shelf" checked> Закреплённая полка</label>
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
 const frames=[],leaves=[];let plan,limit,raf,tops=[],ghosts=[];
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
  ghosts.push(box(245,h,f+18-rear,a+124,100,(rear+f+18)/2,0xa0aaa6,.16),box(f+18-rear,h,245,(rear+f+18)/2,100,b+124,0xa0aaa6,.16));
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
   plan=planFold(values);limit=travel(plan);setup();move();
   $('output').textContent='А × Б　'+values.a+' × '+values.b+' мм';
   $('[data-info]').textContent='Боковины '+plan.d+' мм. Фасады '+String(plan.main).replace('.',',')+' и '+plan.other+' мм. Высота фасадов '+(values.h-3)+' мм.';
   msg.textContent='Расчётное открытие до '+limit+'° после складывания на 60°. '+(limit<90?'Выберите другую сторону петель. ':'')+'Ход рычагов и зазоры с ручками проверьте на образце.';
   download.disabled=limit<90;play.disabled=slider.disabled=false;
  }catch(e){plan=null;clear();draw();$('output').textContent='';$('[data-info]').textContent='';msg.textContent=e.message}
 }
 function load(values){
  const params=planFold(values).params;
  for(const i of dialog.querySelectorAll('[name]'))if(i.type==='checkbox')i.checked=params[i.name];else i.value=params[i.name];
  slider.value=0;rebuild();
 }
 for(const i of dialog.querySelectorAll('[name]'))i.oninput=rebuild;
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
 file.onchange=async()=>{try{const f=file.files[0];if(!f||f.size>300000)throw Error();const v=JSON.parse(await f.text());if(!v.mf_corner)throw Error();load(v.mf_corner)}catch{msg.textContent='Выберите выгрузку этой тумбы.'}finally{file.value=''}};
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
  a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.download='MF-'+plan.params.hand+'-'+plan.params.a+'x'+plan.params.b+'.mf-bazis.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 $('[data-close]').onclick=()=>dialog.close();dialog.onclose=()=>{cancelAnimationFrame(raf);resize.disconnect();clear();orbit.dispose();render.dispose();dialog.remove()};
 load(preset);
 return dialog;
}
