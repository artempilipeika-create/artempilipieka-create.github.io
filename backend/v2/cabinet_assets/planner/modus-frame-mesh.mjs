import {pullPieces} from './modus-swing.mjs';
import * as THREE from './vendor/three.module.js';
import {sections} from './modus-frame-sections.mjs';
import {optionsFor,colors,glass,isReeded,REED_PITCH_MM} from './modus-options.mjs';
import {handleFor} from './modus-handle.mjs';
import {framePlan} from './modus-frame.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';

// Keep material variants in the scene pool. X-ray and editing can then
// reuse the same geometry without repainting a different door.
export function frameMaterial(view,base,finish,transparent){
 const [color,opacity,ribs]=finish;
 const key=['modus',base.uuid,color,opacity,transparent,ribs].join(':');
 if(!view.materials.has(key)){
  const material=base.clone();
  material.color.set(color);
  // THREE.Material.clone does not retain the per-pane Fresnel shader.
  if(opacity!=null&&opacity<.8&&!transparent&&base.customProgramCacheKey?.()==='mf-glass-edge-fresnel-v1'){
   material.onBeforeCompile=base.onBeforeCompile;
   material.customProgramCacheKey=base.customProgramCacheKey;
  }
  if(ribs){
   // The front face of the glass is ribbed vertically. Retain the actual
   // four-millimetre blank and its mounting plane for every pane.
   const data=new Uint8Array(64*4);
   for(let i=0;i<64;i++){
    // Keep a bright and dark half-period when reduced to two texels per rib.
    const phase=(i+.5)*Math.PI/32,shade=184+71*Math.sin(phase);
    data.set([shade,shade,shade,255],i*4);
   }
   const map=new THREE.DataTexture(data,64,1,THREE.RGBAFormat);
   map.wrapS=THREE.RepeatWrapping;map.repeat.x=ribs;
   map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
   map.needsUpdate=true;material.map=map;material.bumpMap=map;material.bumpScale=.035;
   material.roughness=.28;
  }
  if(opacity!=null&&!transparent){
   material.opacity=opacity;
   if(opacity>.8)material.roughness=.76;
   if(opacity===1){material.transparent=false;material.depthWrite=true;material.metalness=.88;material.roughness=.09;}
  }
  view.materials.set(key,material);
 }
 return view.materials.get(key);
}

export function drawModusFrame(view,group,it,ghost,S){
 const {width:W,height:H,depth:D,blank_front_frame:code}=it;
 const right=installedSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1))==='right';
 const {bars,handle,panes,rails,pull,angle}=framePlan(code,W,H,right,null,handleFor(it));
 const selected=optionsFor(it),metal=[colors[selected.finish][1]];
 function tint(m,finish){
  if(!m?.material)return;
  m.userData.modusFinish=finish;
  m.material=frameMaterial(view,m.material,finish,ghost);
 }
 for(const [i,p] of [...bars,...rails,...(handle?[handle]:[])].entries()){
  const key=['modus-frame',code,W,H,right,i,p.sku,p.x,p.y,p.length].join(':');
  const geo=view.acquire(key,()=>{
   const [outer,...holes]=sections[p.sku].map(loop=>Array.from({length:loop.length/2},(_,j)=>new THREE.Vector2(loop[2*j],loop[2*j+1])));
   const shape=new THREE.Shape(outer);
   for(const hole of holes)shape.holes.push(new THREE.Path(hole));
   const g=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
   const vertices=g.getAttribute('position');
   for(let j=0;j<vertices.count;j++){
    const u=vertices.getX(j),depth=vertices.getY(j);
    const inset=angle===45&&i<4?Math.max(0,u-p.offset):0;
    const t=inset+vertices.getZ(j)*(p.length-2*inset);
    vertices.setXYZ(j,(p.x-W/2+p.u*t-p.v*u)*S,(p.y+p.v*t+p.u*u)*S,(depth+(p.z??0))*S);
   }
   g.computeVertexNormals();return g;
  });
  tint(view.mesh(group,'frame',geo,key,0,0,-D/2,null,ghost),metal);
 }
 for(const [i,p] of panes.entries()){
  const id=selected.glass[i],reeded=isReeded(id);
  // Physical UVs are in metres. Align V with the uprights so the relief
  // varies along U across the pane, on both its front and its back.
  const m=view.box(group,'glass',p.width,p.height,4,p.x+(p.width-W)/2,p.y+p.height/2,p.z+2-D/2,null,ghost,0,reeded?{axis:'y'}:null);
  tint(m,[...glass[id].slice(1),...(reeded?[1000/REED_PITCH_MM]:[])]);
 }
 for(const [x,y,z,w,h,d] of pullPieces(pull))
  tint(view.box(group,'frame',w,h,d,x+w/2-W/2,y+h/2,z+d/2-D/2,null,ghost,0),metal);
}
