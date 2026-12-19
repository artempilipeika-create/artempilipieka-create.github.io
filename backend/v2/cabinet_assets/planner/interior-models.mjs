import * as THREE from './vendor/three.module.js';
import {readPack} from './interior-pack.mjs';
import {PROPS} from './interior-catalog.mjs';

export const interiorFile='mf-interior-45.bin';
const srgb=Float32Array.from({length:256},(_,i)=>new THREE.Color(i/255,0,0).convertSRGBToLinear().r);
export function interiorGeometry({vertices,faces}){
  const n=vertices.length/6,pos=new Float32Array(n*3),rgb=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++){
      pos[i*3+k]=vertices[i*6+k]/255-(k===1?0:.5);
      rgb[i*3+k]=srgb[vertices[i*6+3+k]];
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  geo.setIndex(new THREE.BufferAttribute(faces,1));
  geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}

export async function loadInterior(signal){
  const response=await fetch(new URL('./'+interiorFile,import.meta.url),{signal});
  if(!response.ok)throw Error('Missing interior pack');
  const pack=readPack(await response.arrayBuffer());
  if(!Object.keys(PROPS).every(id=>pack.has(id)))throw Error('Incomplete interior pack');
  return pack;
}
