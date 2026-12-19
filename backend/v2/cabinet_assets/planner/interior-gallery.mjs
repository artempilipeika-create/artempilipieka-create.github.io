import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {loadInterior,interiorGeometry} from './interior-models.mjs';
import {PROPS} from './interior-catalog.mjs';

const $=q=>document.querySelector(q);
const keys=Object.keys(PROPS),select=$('select'),status=$('output');
async function galleryRenderer(canvas){
  try{
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(context){
      const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      return renderer;
    }
  }catch{/* A partially initialized WebGL canvas cannot be reused for 2D. */}
  const {CanvasRenderer}=await import('./canvas-renderer.mjs');
  const replacement=canvas.cloneNode(false);
  canvas.replaceWith(replacement);
  return new CanvasRenderer(replacement);
}
async function openGallery(){
  const renderer=await galleryRenderer($('canvas')),canvas=$('canvas');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,1,.005,30);
  if(!renderer.isWebGLRenderer)scene.background=new THREE.Color('#eef0e9');
  const orbit=new OrbitControls(camera,canvas);
  orbit.enablePan=false;orbit.minDistance=.4;orbit.maxDistance=5;
  orbit.maxPolarAngle=Math.PI*.90;
  scene.add(new THREE.HemisphereLight('#fffef6','#dad5ca',1.62));
  const light=new THREE.DirectionalLight('#fffdfa',1.8);
  light.position.set(-2,4,3);scene.add(light);
  const rim=new THREE.DirectionalLight('#f0f8ff',1.2);
  rim.position.set(3,3,-4);scene.add(rim);
  let pending=false;
  const draw=()=>{
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;renderer.render(scene,camera);});
  };
  orbit.addEventListener('change',draw);
  const size=()=>{
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);draw();
  };
  new ResizeObserver(size).observe(canvas);size();
  const pack=await loadInterior();
  status.hidden=true;
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.72});
  let mesh,selected;
  function show(id){
    const p=PROPS[id];if(!p)return;
    selected=id;select.value=p.kind;
    if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
    mesh=new THREE.Mesh(interiorGeometry(pack.get(id)),mat);
    mesh.userData.interiorModel=id;
    const f=1/Math.hypot(p.w,p.h,p.d);
    mesh.scale.set(p.w*f,p.h*f,p.d*f);mesh.position.y=-p.h*f/2;
    scene.add(mesh);camera.position.set(.66,.38,1.58);
    if(p.kind==='plumbing'&&id.startsWith('sink'))camera.position.y=1.25;
    if(['coat','shirt','jacket','blouse','trousers'].includes(id))camera.position.set(1.58,.23,.55);
    camera.position.multiplyScalar(Math.max(1,1/camera.aspect));
    orbit.target.set(0,0,0);orbit.update();draw();
    $('h2').textContent=p.label;
    $('#dimensions').textContent=p.w+' × '+p.h+' × '+p.d+' мм · Ш × В × Г';
    canvas.setAttribute('aria-label',p.label+' · 3D');
    const nav=$('nav');
    if(nav.dataset.kind!==p.kind){
      nav.dataset.kind=p.kind;nav.replaceChildren();
      keys.forEach((key,i)=>{
        if(PROPS[key].kind!==p.kind)return;
        const b=document.createElement('button'),num=document.createElement('span');
        num.textContent=String(i+1).padStart(2,'0');b.append(num,PROPS[key].label);
        b.dataset.model=key;b.onclick=()=>show(key);nav.append(b);
      });
    }
    for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.model===id));
    const active=nav.querySelector('[aria-pressed=true]');
    if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft+=active.getBoundingClientRect().left-nav.getBoundingClientRect().left;
    history.replaceState(null,'','#'+id);
  }
  const step=n=>show(keys[(keys.indexOf(selected)+keys.length+n)%keys.length]);
  $('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
  canvas.onkeydown=e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1);};
  select.onchange=()=>show(keys.find(k=>PROPS[k].kind===select.value));
  const start=location.hash.slice(1);
  show(Object.hasOwn(PROPS,start)?start:keys[0]);
  window.addEventListener('hashchange',()=>{
    const id=location.hash.slice(1);
    if(Object.hasOwn(PROPS,id)&&id!==selected)show(id);
  });
}
openGallery().catch(()=>{status.hidden=false;status.textContent='Не удалось открыть коллекцию. Проверьте подключение и обновите страницу.';});
