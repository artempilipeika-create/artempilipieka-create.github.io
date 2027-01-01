import {singleChoice} from './aventos-single.mjs';
import * as THREE from './vendor/three.module.js';
import {loftHardwarePoints} from './kitchen-loft-hardware.mjs';

const mm=.001,axis=new THREE.Vector3(1,0,0),up=new THREE.Vector3(0,1,0);

export function buildLoftHardware(factory,group,door,rows,ghost){
 if(!rows.length&&door.assistant_carcass?.spec?.kitchenSingle?.family!=='HKi')return;
 const attach=(mesh,article)=>{
  Object.assign(mesh.userData,{article,visualOnly:true});
  mesh.raycast=()=>{};
  return mesh;
 };
 if(rows[0]?.kitchen_loft_hardware==='compact'||door.assistant_carcass?.spec?.kitchenSingle?.family==='HKi'){
  const spec=door.assistant_carcass.spec,r=singleChoice(spec);
  const box=(article,mat,...dims)=>attach(factory.box(group,mat,...dims,null,ghost),article);
  const links=[];
  for(const side of r.sides){
   const sign=side==='left'?-1:1;
   const x=sign*(spec.width/2-(r.ki?12:r.xs?33.5:30.5)),h=door.height;
   const fixed=box(r.lift,'shelfSupport',r.ki?16:r.xs?12:24,r.ki?120:r.xs?48:93,r.ki?265:r.xs?26:164,x,h-(r.ki?79:r.xs?169:67),r.ki?-143:r.xs?-47:-93);
   const moving=box(r.ki?'24K42E1':r.xs?'20K4101':'175H3100','slideSteel',13,r.ki?75:47,7,x,h-(r.ki?83.5:r.xs?157.5:92),-13);
   const main=box(r.lift,'slideSteel',8,1000,10,0,0,0);
   links.push({fixed,moving,main,rod:null,shift:0,base:fixed.position.clone(),face:moving.position.clone()});
  }
  for(const x of r.axes)box('71B3550','slideSteel',49,37,8,x,door.height-22.5,-12);
  group.userData.loftHardware=links;poseLoftHardware(group,0,0,0);return;
 }
 if(rows[0].kitchen_loft_hardware==='single-top'){
  const spec=door.assistant_carcass.spec,r=singleChoice(spec);
  const box=(article,mat,...dims)=>attach(factory.box(group,mat,...dims,null,ghost),article);
  const links=[];
  for(const sign of [-1,1]){
   const x=sign*(spec.width/2-30.5);
   const fixed=box(r.lift,'shelfSupport',25,101,255,x,spec.height-20-96,-142);
   const moving=box('20S4201','slideSteel',19,116,7,x,spec.height-20-r.z-48,-13);
   const main=box(r.arm,'slideSteel',10,1000,14,0,0,0);
   links.push({fixed,moving,main,rod:null,shift:0,base:fixed.position.clone(),face:moving.position.clone(),hf:true});
  }
  if(r.bar){
   const bar=box('22Q1076U','slideSteel',r.bar,13,13,0,spec.height-35,-70);
   group.userData.liftBar={bar,rest:bar.position.clone()};
  }
  group.userData.loftHardware=links;poseLoftHardware(group,0,0,0);return;
 }
 if(rows[0].kitchen_loft_hardware==='hf-top'){
  const spec=door.assistant_carcass.spec,high=spec.height>=520;
  const box=(article,mat,...dims)=>attach(factory.box(group,mat,...dims,null,ghost),article);
  const links=[];
  for(const row of rows){
   const key=row.hf_part;
   if(key==='hinge'||key==='centre'){
    const a=-(door.rotation??0)*Math.PI/180;
    const x=(row.position.x-door.x)*Math.cos(a)-(row.position.z-door.z)*Math.sin(a);
    box(row.article,'slideSteel',51,38,7,x,door.height-22.5,-12);
    if(key==='hinge')box('173L6100','slideSteel',49,39,6,x,37,-12);
   }else if(key.startsWith('arm')){
    const sign=row.loft_side==='left'?1:-1,x=-sign*(spec.width/2-30.5);
    const lift=rows.find(p=>p.loft_side===row.loft_side&&!p.hf_part.startsWith('arm'));
    const fixed=box(lift?.article??row.hf_generated,'shelfSupport',25,101,256,x,spec.height-20-(high?140:117),-144);
    const moving=box('175H3100','slideSteel',18,46,8,x,door.height+2-(high?205:186),-13);
    const main=box(row.article,'slideSteel',10,1000,14,0,0,0);
    const rod=box(row.article,'shelfSupport',14,1000,19,0,0,0);
    links.push({fixed,moving,main,rod,shift:0,barrel:.19,base:fixed.position.clone(),face:moving.position.clone(),hf:true});
   }
  }
  group.userData.loftHardware=links;poseLoftHardware(group,0,0,0);return;
 }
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
 const stab=group.userData.liftBar;
 if(stab){
  stab.bar.position.copy(stab.rest).sub(offset).applyAxisAngle(axis,-pitch);
  stab.bar.rotation.x=-pitch;
 }
 for(const h of hardware){
  h.fixed.position.copy(h.base).sub(offset).applyAxisAngle(axis,-pitch);
  h.fixed.rotation.x=-pitch;
  base.copy(h.base);base.x+=h.shift;
  if(h.hf){base.z+=.123;base.y-=.03;}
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
