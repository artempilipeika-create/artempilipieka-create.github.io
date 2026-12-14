import * as THREE from './vendor/three.module.js';
import profiles from './cabinet-hanger-geometry.json' with {type:'json'};
import {hangerPlan} from './cabinet-hangers.mjs';

// Left FR3D meshes, quantised to 0.02 mm. Both sides use a rigid transform
// around their own side panel. Colour variants share a single source mesh.
function words(data,Type){
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 return new Type(bytes.buffer);
}
function nativeShape([coordinates,indices],mirror){
 const points=Float32Array.from(words(coordinates,Int16Array),n=>n/50000);
 const index=words(indices,Uint16Array);
 if(mirror){
  for(let i=0;i<points.length;i+=3)points[i]*=-1;
  for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(points,3));
 geometry.setIndex(new THREE.BufferAttribute(index,1));geometry.computeVertexNormals();
 return geometry;
}
function ear(right){
 const pts=[[0,0],[36,0],[36,16],[18,30],[18,52],[14,52],[14,75],[4,75],[4,52],[0,52]];
 const shape=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2((right?-x:x)*.001,(y-56)*.001)));
 for(const [x,y,r] of [[9,8,2],[9,28,2],[9,48,2],[29,8,2],[9,65,4]]){
  const hole=new THREE.Path();hole.absarc((right?-x:x)*.001,-y*.001,r*.001,0,Math.PI*2);shape.holes.push(hole);
 }
 return new THREE.ExtrudeGeometry(shape,{depth:.001,bevelEnabled:false}).translate(0,0,-.001);
}
export function buildHangers(factory,group,it,ghost){
 const a=hangerPlan(it);if(!a?.side)return;
 const {article,p,originX}=a,right=a.side==='right',sign=right?-1:1;
 const role=({'123814':'123813','126032':'126030'})[article]??article;
 const y=it.height-a.top,z=-it.depth/2+a.fromRear;
 const finish=['123814','126032'].includes(article)?'#899093':'#f1f0eb';
 const paint=(mesh,colour)=>{if(mesh)Object.assign(mesh.userData,{cabinetHanger:article,hangerSide:a.side,wasteColor:colour,visualOnly:true});};
 for(const [i,data] of (profiles[role]??[null]).entries()){
  const key=['hanger',role,a.side,i].join(':');
  const geo=factory.acquire(key,()=>data?nativeShape(data,right):ear(right));
  paint(factory.mesh(group,'drawerMetal',geo,key,originX,y-p.dy,z-p.dz,null,ghost),i||a.external||article==='66754'?'#9ca5a6':finish);
 }
 if(p.mount==='rail'){
  const depth=article==='63467'?11:article==='123813'||article==='123814'?19:14;
  const x=originX+sign*29;
  paint(factory.box(group,'drawerMetal',58,25,2,x,y-22,z-depth,null,ghost),'#939b9e');
  paint(factory.box(group,'drawerMetal',58,3,6,x,y-10,z-depth+3,null,ghost),'#b2b9bc');
 }
}
export function hangerBackShape(factory,group,it,ghost){
 const a=hangerPlan(it);
 if(!a?.windows.length)return false;
 const {width:w,height:h,depth:d}=it,key=JSON.stringify(['hanger-back',w,h,d,a.windows]);
 const geo=factory.acquire(key,()=>{
  const shape=new THREE.Shape();
  shape.moveTo(0,0);shape.lineTo(0,h);shape.lineTo(w,h);shape.lineTo(w,0);shape.closePath();
  for(const {x,y,w:dx,h:dy,r} of a.windows){
   const hole=new THREE.Path();
   if(r)hole.absarc(x,y,r,0,Math.PI*2,false);
   else{hole.moveTo(x,y);hole.lineTo(x+dx,y);hole.lineTo(x+dx,y+dy);hole.lineTo(x,y+dy);hole.closePath();}
   shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:16}).translate(-w/2,0,-d/2).scale(.001,.001,.001);
 });
 factory.mesh(group,'body',geo,key,0,0,0,it.body_variant_id,ghost);
 return true;
}
