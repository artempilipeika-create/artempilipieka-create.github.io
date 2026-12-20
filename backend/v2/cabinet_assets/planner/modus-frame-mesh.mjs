import * as THREE from './vendor/three.module.js';
import {sections} from './modus-frame-sections.mjs';
import {handleFor} from './modus-handle.mjs';
import {framePlan} from './modus-frame.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';

export function drawModusFrame(view,group,it,ghost,S){
 const {width:W,height:H,depth:D,blank_front_frame:code}=it;
 const right=installedSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1))==='right';
 const {bars,handle,panes,rails,pull,angle}=framePlan(code,W,H,right,null,handleFor(it));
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
  view.mesh(group,'frame',geo,key,0,0,-D/2,null,ghost);
 }
 for(const p of panes)view.box(group,'glass',p.width,p.height,4,p.x+(p.width-W)/2,p.y+p.height/2,p.z+2-D/2,null,ghost,0);
 if(pull){
  const piece=(x,y,z,w,h,d)=>view.box(group,'frame',w,h,d,pull.x+x+w/2-W/2,pull.y+y+h/2,pull.z+z+d/2-D/2,null,ghost,0);
  piece(0,-9.65,-1.1,80,19.3,1.1);
  if(pull.sku==='MZR 01'){
   for(const x of [0,73])piece(x,-4,0,7,8,21);
   piece(0,-4,21,80,8,7);
  }else{
   piece(0,-4,0,80,2.15,13);
   piece(0,-4,13,80,8,2);
  }
 }
}
