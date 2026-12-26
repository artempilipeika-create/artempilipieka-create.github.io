import {meshReady} from './mesh-source.mjs';
import * as THREE from './vendor/three.module.js';
import source from './kitchen-basket-meshes.json' with {type:'json'};
import {magicLayout} from './kitchen-magic-corner.mjs';
import magicMeshes from './kitchen-magic-meshes.json' with {type:'json'};
import rackMeshes from './lower-dryer-meshes.json' with {type:'json'};
import {basketLayout,lowerDryerLayout} from './kitchen-baskets.mjs';

function part(factory,group,ghost,b,id,role,y,z){
 const catalog=b.variant?magicMeshes:b.drawer?rackMeshes:source;
 if(!meshReady(factory,catalog))return;
 const key='kitchen-basket:'+id;
 const geometry=factory.acquire(key,()=>{
  const [points,indices]=catalog[id].map(v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer);
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(new Int16Array(points),v=>v*.0001),3));
  mesh.setIndex(new THREE.BufferAttribute(new Uint16Array(indices),1));mesh.computeVertexNormals();return mesh;
 });
 const piece=factory.mesh(group,role,geometry,key,b.x,y,z,null,ghost);
 if(b.variant){
  piece.userData.article=b.p.article;
  piece.userData.magicCorner={role:b.role,sign:b.sign,x:piece.position.x,z:piece.position.z};
  return;
 }
 Object.assign(piece.userData,{article:b.p.article,basket:b.index+1,basketMount:b.p.mount});
 if(!b.p.attached&&id===b.p.mesh)piece.userData.innerBasket={key:'inner-basket-'+(b.index+1),closed:piece.position.z};
}
export function buildBasketMeshes(factory,group,it,ghost){
 const g=it.assistant_carcass;
 if(g?.spec.workshop?.magicCorner&&it.item_id===g.group_id+':bottom'){
  const b=magicLayout(g.spec);
  for(const role of ['base','carrier','near','far'])
   part(factory,group,ghost,{...b,role},b.variant.key+'-'+role,'pull-graphite',it.height-.096,it.depth/2);
  return;
 }
 if(!g?.spec.kitchenBasket&&g?.spec.kitchenModel!=='base-drawer-unit')return;
 const key=it.item_id.slice(g.group_id.length+1),bottom=key==='bottom';
 if(!bottom&&!key.startsWith('basket-face-')&&!/^drawer-0-[01]-face$/.test(key))return;
 for(const b of [...basketLayout(g.spec),...lowerDryerLayout(g.spec)]){
  const role=b.p.finish==='хром'?'chromeFoot':b.p.finish==='чёрный'?'pull-black':'pull-graphite';
  if(bottom){
   part(factory,group,ghost,b,b.p.rails,'chromeFoot',b.y,it.depth/2);
   if(!b.p.attached)part(factory,group,ghost,b,b.p.mesh,role,b.y,it.depth/2);
  }else if(key===(b.drawer?'drawer-0-'+b.index+'-face':'basket-face-'+(b.index+1))){
   // The moving basket shares the fascia transform. Its guides stay on the carcass.
   part(factory,group,ghost,b,b.p.mesh,role,b.y-b.low,-it.depth/2);
  }
 }
}
