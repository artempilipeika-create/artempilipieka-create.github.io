import * as THREE from './vendor/three.module.js';
import {roomSurfaceTexture} from './studio-environment.mjs';

// Optional presentation materials. Reuse the same calibrated oak scan as the
// floor and the existing plaster noise; no furniture material is substituted.
export function finishSurface(mesh,finish,w,h,refresh,manager){
 if(!mesh||!finish)return;
 const mat=mesh.material;
 mat.color.set(finish.color);
 mat.roughness=finish.texture==='plaster'?.96:finish.texture==='oak'?.76:.85;
 if(finish.texture==='matte')return;
 if(finish.texture==='oak'){
  const tex=new THREE.TextureLoader(manager).load('/account/planner/materials/egger-h1180-st37.jpg',()=>refresh?.(),undefined,()=>{
   if(mat.map===tex){mat.map=null;mat.needsUpdate=true;tex.dispose();refresh?.();}
  });
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(w/1300,h/2800);
  mat.map=tex;
 }else{
  const tex=roomSurfaceTexture(w/1000,h/1000),data=tex.image.data;
  for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=Math.min(255,104+data[i]);
  mat.map=tex;mat.bumpMap=tex;mat.bumpScale=.002;
 }
 mesh.userData.ownMap=true;
 mat.needsUpdate=true;
}
