import set0 from './blum-case-0-meshes.json' with {type:'json'};
import set1 from './blum-case-1-meshes.json' with {type:'json'};
import set2 from './blum-case-2-meshes.json' with {type:'json'};
import set3 from './blum-case-3-meshes.json' with {type:'json'};
const chunks=[set0,set1,set2,set3];

import * as THREE from './vendor/three.module.js';
import pieces from './blum-case-index.json' with {type:'json'};
import {meshReady} from './mesh-source.mjs';
import {checkedPlan,opened} from './blum-case.mjs';

const decode=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer;
function component(data,dir){
 const v=new Int16Array(decode(data[0])),positions=new Float32Array(v.length);
 for(let i=0;i<v.length;i+=3){
  positions[i]=dir*v[i+1]/10000;
  positions[i+1]=-dir*v[i+2]/10000;
  positions[i+2]=-v[i]/10000;
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(positions,3));
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(decode(data[1])),1));
 g.computeVertexNormals();
 return g;
}

export function buildCase(factory,it,ghost){
 const plan=checkedPlan(it),{origin,dir,k}=plan,group=new THREE.Group();
 group.userData={itemId:it.item_id,ghost};
 const part=(poly,y,h,role,material)=>{
  const key='angled:'+JSON.stringify([poly,h]);
  const geometry=factory.acquire(key,()=>{
   const shape=new THREE.Shape(poly.map(p=>new THREE.Vector2(p.x/1000,-p.z/1000)));
   shape.closePath();
   const g=new THREE.ExtrudeGeometry(shape,{depth:h/1000,bevelEnabled:false});
   g.rotateX(-Math.PI/2);
   const colors=new Float32Array(g.attributes.position.count*3).fill(1);
   g.setAttribute('color',new THREE.BufferAttribute(colors,3));return g;
  });
  return factory.mesh(group,role,geometry,key,origin.x,y,origin.z,material,ghost);
 };
 for(const b of plan.body)part(b.poly,b.y,b.high,b.id==='shelf'?'shelf':'body',it.body_variant_id);
 const front=part(it.doors_open?opened(plan,k.swing):plan.leaf,1.5,plan.h,
   k.kind==='glass'?'glass':k.kind==='mirror'?'hinge':'front',it.front_variant_id);
 front.userData.frontAccessory=plan.thickness===6;
 // Source geometry represents the assembled, closed hinge only.
 if(!ghost&&!it.doors_open)for(const [id,[x,y,z],i] of pieces[it.blum_case.key]){
  if(!meshReady(factory,chunks[i]))continue;
  const key='blum-angle:'+dir+':'+id;
  for(const a of plan.axes)factory.mesh(group,'hinge',factory.acquire(key,()=>component(chunks[i][id],dir)),
    key,origin.x+dir*y,a+1.5-dir*z,origin.z+(k.shift||0)-x,null,ghost);
 }
 factory.updateAppearance(group,it);factory.position(group,it);
 return group;
}
