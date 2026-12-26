import {meshReady} from './mesh-source.mjs';
import * as THREE from './vendor/three.module.js';
import profiles from './cabinet-hanger-geometry.json' with {type:'json'};
import {hangerPlan,hangerProduct,aksRailPair,aksRailSections} from './cabinet-hangers.mjs';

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
// PKM-01 (84457): profile and slot from the supplied FR3D, relative
// to the top outside corner. The hanger eye projects above the roof.
function ear(right){
 const shape=new THREE.Shape(),slot=new THREE.Path(),sx=right?-.001:.001;
 const arc=(path,x,y,r,a,b)=>path.absarc(x*sx,y*.001,r*.001,
  right?Math.PI-a:a,right?Math.PI-b:b,right?b>a:b<a);
 const slope=Math.atan2(19.26,18.34)-Math.PI/2;
 arc(shape,13,-53.2,3,-Math.PI/2,0);
 arc(shape,19,-31.4,3,Math.PI,Math.PI+slope);
 arc(shape,33,-8,3,slope,0);
 arc(shape,33,15.8,3,0,Math.PI/2);
 arc(shape,3,15.8,3,Math.PI/2,Math.PI);
 arc(shape,3,-53.2,3,Math.PI,Math.PI*1.5);shape.closePath();
 arc(slot,30,.8,1,-Math.PI/2,0);
 arc(slot,30,11.8,1,0,Math.PI/2);
 arc(slot,8,11.8,1,Math.PI/2,Math.PI);
 arc(slot,8,.8,1,Math.PI,Math.PI*1.5);slot.closePath();shape.holes.push(slot);
 for(const [down,x] of hangerProduct('84457').drills){
  const hole=new THREE.Path();hole.absarc(sx*x,-down*.001,.002,0,Math.PI*2);shape.holes.push(hole);
 }
 return new THREE.ExtrudeGeometry(shape,{depth:.001,bevelEnabled:false}).translate(0,0,-.001);
}
function railGeometry(section){
 const shape=new THREE.Shape(section.outline.map(([x,y])=>new THREE.Vector2(x,y)));
 shape.closePath();
 for(const [a,b] of section.openings??[]){
  const slot=new THREE.Path(),left=a+2.5,right=b-2.5;
  if(left===right)slot.absarc(left,9.5,2.5,0,Math.PI*2);
  else{
   slot.absarc(left,9.5,2.5,Math.PI/2,Math.PI*1.5);
   slot.absarc(right,9.5,2.5,-Math.PI/2,Math.PI/2);slot.closePath();
  }
  shape.holes.push(slot);
 }
 const geo=new THREE.ExtrudeGeometry(shape,{depth:section.length,bevelEnabled:false,curveSegments:12});
 if(section.across)geo.rotateY(Math.PI/2);
 return geo.translate(...section.at).scale(.001,.001,.001);
}
export function buildHangers(factory,group,it,ghost){
 const a=hangerPlan(it);if(!a?.side||!meshReady(factory,profiles))return;
 const {article,p,originX}=a,right=a.side==='right';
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
  const rail=aksRailPair(article,a.span,a.fromRear-p.dz)[right?1:0];
  const at=rail.origin_mm;
  for(const [i,piece] of aksRailSections().entries()){
   const key='aks-123728-'+i;
   const geo=factory.acquire(key,()=>railGeometry(piece));
   const mesh=factory.mesh(group,'drawerMetal',geo,key,
    originX+at.x-(right?a.span:0),y-p.dy+at.y,z-p.dz+at.z,null,ghost);
   paint(mesh,'#a8b2bc');
   if(mesh)Object.assign(mesh.userData,{hangerRail:rail.article,railSide:rail.side});
  }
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
