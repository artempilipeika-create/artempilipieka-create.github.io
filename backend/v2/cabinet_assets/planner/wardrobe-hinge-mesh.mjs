import {meshReady,containsMesh} from './mesh-source.mjs';
import * as THREE from './vendor/three.module.js';
import cornerMeshes from './kitchen-corner-hinge-meshes.json' with {type:'json'};
import overlay from './prime-hinge-mesh.json' with {type:'json'};
import models from './wardrobe-prime-meshes.json' with {type:'json'};

import applicationMeshes from './blum-application-meshes.json' with {type:'json'};
import z1 from './wardrobe-z1-meshes.json' with {type:'json'};
import batch0 from './blum-fittings-1-meshes.json' with {type:'json'};
import batch1 from './blum-fittings-2-meshes.json' with {type:'json'};
import batch2 from './blum-fittings-3-meshes.json' with {type:'json'};
import batch3 from './blum-fittings-4-meshes.json' with {type:'json'};
import batch4 from './blum-fittings-5-meshes.json' with {type:'json'};
import batch5 from './blum-fittings-6-meshes.json' with {type:'json'};
import batch6 from './blum-fittings-7-meshes.json' with {type:'json'};
import batch7 from './blum-fittings-8-meshes.json' with {type:'json'};
import batch8 from './blum-fittings-9-meshes.json' with {type:'json'};
import batch9 from './blum-fittings-10-meshes.json' with {type:'json'};
import batch10 from './blum-fittings-11-meshes.json' with {type:'json'};
import batch11 from './blum-fittings-12-meshes.json' with {type:'json'};
const blumAssets=[applicationMeshes,batch11,batch10,batch0,batch1,batch2,batch3,batch4,batch5,batch6,batch7,batch8,batch9];
import blind0 from './blum-blind-1-meshes.json' with {type:'json'};
import blind1 from './blum-blind-2-meshes.json' with {type:'json'};
import blind2 from './blum-blind-3-meshes.json' with {type:'json'};
import blind3 from './blum-blind-4-meshes.json' with {type:'json'};
import blind4 from './blum-blind-5-meshes.json' with {type:'json'};
import blind5 from './blum-blind-6-meshes.json' with {type:'json'};
const blindAssets=[cornerMeshes,blind5,blind0,blind1,blind2,blind3,blind4];
const parts=new Map();
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
export function hingeReady(factory,asset){
 if(parts.has(asset)||asset==='112595')return true;
 for(const source of [...blindAssets,...blumAssets]){
  if(containsMesh(source,asset))return meshReady(factory,source);
 }
 return meshReady(factory,containsMesh(z1,asset,'meshes')?z1:models);
}
function hingeParts(asset){
 if(parts.has(asset))return parts.get(asset);
 const current=[...blindAssets,...blumAssets].find(source=>source[asset])?.[asset];
 if(current){
  const mesh={};
  for(const [role,[v,f]] of Object.entries(current)){
   mesh[role]={positions:Float32Array.from(new Int16Array(decode(v)),n=>n*.0001),indices:new Uint16Array(decode(f))};
  }
  parts.set(asset,mesh);return mesh;
 }
 if(z1.meshes?.[asset]){
  const result={};
  for(const [kind,ids] of Object.entries(z1.meshes[asset])){
   const verts=[],faces=[];
   for(const id of ids){
    const [v,f]=z1.parts[id],offset=verts.length/3;
    for(const n of new Uint16Array(decode(f)))faces.push(offset+n);
    for(const n of new Int16Array(decode(v)))verts.push(n*.0001);
   }
   result[kind]={positions:new Float32Array(verts),indices:new Uint32Array(faces)};
  }
  parts.set(asset,result);return result;
 }
 const [v,f]=asset==='112595'?overlay:models[asset];
 const points=new Int16Array(decode(v)),indices=new Uint16Array(decode(f));
 const parent=Array.from({length:points.length/3},(_,i)=>i);
 function root(i){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
  return i;
 }
 for(let t=0;t<indices.length;t+=3){
  const a=root(indices[t]);parent[root(indices[t+1])]=a;parent[root(indices[t+2])]=a;
 }
 // Only the cup enters the door. Its frontmost vertex identifies the entire
 // welded component, independent of face order or faceting in each native mesh.
 let tip=0;
 for(let i=1;i<parent.length;i++)if(points[3*i]<points[3*tip])tip=i;
 const cup=root(tip),groups={cup:[],body:[]};
 for(const i of indices)groups[root(i)===cup?'cup':'body'].push(i);
 const result={};
 for(const [key,faces] of Object.entries(groups)){
  const used=[...new Set(faces)],local=new Map(used.map((v,i)=>[v,i]));
  result[key]={positions:Float32Array.from(used.flatMap(i=>[points[i*3],points[i*3+1],points[i*3+2]]),v=>v*.0001),
   indices:Uint16Array.from(faces,i=>local.get(i))};
 }
 parts.set(asset,result);return result;
}

export function hingeGeometry(asset,side,part){
 const data=hingeParts(asset)[part],g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(data.positions.slice(),3));
 g.setIndex(new THREE.BufferAttribute(data.indices,1));
 if(blindAssets.some(m=>m[asset])){
  // Source +Z is the arm, source −Z is the cup bore. Cabinet fronts face +Z.
  if(side===1)g.rotateY(Math.PI);
  else g.rotateX(Math.PI);
 }
 else{g.rotateY(Math.PI/2);g.rotateZ(-side*Math.PI/2);}
 g.computeVertexNormals();return g;
}
