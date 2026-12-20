import * as THREE from './vendor/three.module.js';
import {sections} from './modus-frame-sections.mjs';
import {framePlan} from './modus-frame.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';

export function drawModusFrame(view,group,it,ghost,S){
 const {width:W,height:H,depth:D,blank_front_frame:code}=it;
 const right=installedSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1))==='right';
 const {bars,handle,glass,angle}=framePlan(code,W,H,right);
 for(const [i,p] of (handle?[...bars,handle]:bars).entries()){
  const key=['modus-frame',code,W,H,right,i].join(':');
  const geo=view.acquire(key,()=>{
   const [outer,...holes]=sections[p.sku].map(loop=>Array.from({length:loop.length/2},(_,j)=>new THREE.Vector2(loop[2*j],loop[2*j+1])));
   const shape=new THREE.Shape(outer);
   for(const hole of holes)shape.holes.push(new THREE.Path(hole));
   const g=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
   const vertices=g.getAttribute('position');
   for(let j=0;j<vertices.count;j++){
    const u=vertices.getX(j),depth=vertices.getY(j);
    const inset=angle===45&&p!==handle?Math.max(0,u-p.offset):0;
    const t=inset+vertices.getZ(j)*(p.length-2*inset);
    vertices.setXYZ(j,(p.x-W/2+p.u*t-p.v*u)*S,(p.y+p.v*t+p.u*u)*S,depth*S);
   }
   g.computeVertexNormals();return g;
  });
  view.mesh(group,'frame',geo,key,0,0,-D/2,null,ghost);
 }
 view.box(group,'glass',glass.width,glass.height,4,glass.x+(glass.width-W)/2,H/2,glass.z+2-D/2,null,ghost,0);
}
