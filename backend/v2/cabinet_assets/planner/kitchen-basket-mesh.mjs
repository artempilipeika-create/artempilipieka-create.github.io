import * as THREE from './vendor/three.module.js';
import source from './kitchen-basket-meshes.json' with {type:'json'};
import {basketLayout} from './kitchen-baskets.mjs';
export function buildBasketMeshes(factory,group,it,ghost){
 const g=it.assistant_carcass;if(!g?.spec.kitchenBasket||it.item_id!==g.group_id+':bottom')return;
 for(const b of basketLayout(g.spec)){
  const key='kitchen-basket:'+b.p.article;
  const geom=factory.acquire(key,()=>{
   const [points,indices]=source[b.p.article].map(v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer);
   const mesh=new THREE.BufferGeometry();mesh.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(new Int16Array(points),v=>v*.0001),3));
   mesh.setIndex(new THREE.BufferAttribute(new Uint16Array(indices),1));mesh.computeVertexNormals();return mesh;
  });
  const piece=factory.mesh(group,'pull-graphite',geom,key,b.x,b.y,it.depth/2,null,ghost);
  Object.assign(piece.userData,{article:b.p.article,basket:b.index+1});
 }
}
