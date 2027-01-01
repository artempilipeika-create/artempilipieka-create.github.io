import * as THREE from './vendor/three.module.js';
import {loftHardwarePoints} from './kitchen-loft-hardware.mjs';

const mm=.001,axis=new THREE.Vector3(1,0,0),up=new THREE.Vector3(0,1,0);

export function buildLoftHardware(factory,group,door,rows,ghost){
 if(!rows.length)return;
 const attach=(mesh,article)=>{
  Object.assign(mesh.userData,{article,visualOnly:true});
  mesh.raycast=()=>{};
  return mesh;
 };
 group.userData.loftHardware=rows.map(row=>{
  const {base,face}=loftHardwarePoints(row,door),article=row.article;
  if(row.kitchen_loft_hardware==='hk-top'){
   const fixed=attach(factory.box(group,'shelfSupport',27,72,178,...base,null,ghost),article);
   const moving=attach(factory.box(group,'slideSteel',22,106,4,face[0],face[1],face[2]-2,null,ghost),'20S4201');
   const main=attach(factory.box(group,'slideSteel',8,1000,13,0,0,0,null,ghost),article);
   return {fixed,moving,main,hk:true,base:fixed.position.clone(),face:moving.position.clone(),shift:0,rod:null};
  }
  const hinge=row.kitchen_loft_hardware==='hinge', sign=row.loft_side==='right'?-1:1;
  const fixed=attach(factory.box(group,'shelfSupport',hinge?50:3,hinge?4:24,hinge?23:24,
   base[0],base[1]-(hinge?2:0),base[2],null,ghost),article);
  const moving=attach(factory.box(group,'shelfSupport',hinge?58:19,hinge?26:42,3,
   face[0],face[1],face[2]-1.5,null,ghost),article);
  const cylinder=(role,diameter)=>{
   const key='kitchen-loft-shaft';
   const geometry=factory.acquire(key,()=>new THREE.CylinderGeometry(.5,.5,1,16));
   const part=attach(factory.mesh(group,role,geometry,key,0,0,0,null,ghost),article);
   part.scale.set(diameter*mm,1,diameter*mm);
   return part;
  };
  return {fixed,moving,base:fixed.position.clone(),face:moving.position.clone(),
   main:cylinder('shelfSupport',hinge?12:15),rod:hinge?null:cylinder('slideSteel',6),
   shift:hinge?0:sign*.010,barrel:article==='115817'?.100:.132};
 });
 poseLoftHardware(group,0,0,0);
}

export function poseLoftHardware(group,pitch,dy,dz){
 const hardware=group.userData.loftHardware;
 if(!hardware)return;
 const offset=new THREE.Vector3(0,dy,dz),base=new THREE.Vector3(),tip=new THREE.Vector3(),ray=new THREE.Vector3();
 for(const h of hardware){
  h.fixed.position.copy(h.base).sub(offset).applyAxisAngle(axis,-pitch);
  h.fixed.rotation.x=-pitch;
  base.copy(h.base);base.x+=h.shift;
  base.sub(offset).applyAxisAngle(axis,-pitch);
  tip.copy(h.face);tip.z-=.006;
  ray.copy(tip).sub(base);
  const length=ray.length();
  const link=(object,start,end)=>{
   object.position.copy(base).addScaledVector(ray,(start+end)/2);
   object.scale.y=length*(end-start);
   object.quaternion.setFromUnitVectors(up,ray.clone().normalize());
  };
  const exposed=h.rod?Math.max(.05,1-h.barrel/Math.max(length,.001)):0;
  link(h.main,exposed,1);
  if(h.rod)link(h.rod,0,exposed);
 }
}
