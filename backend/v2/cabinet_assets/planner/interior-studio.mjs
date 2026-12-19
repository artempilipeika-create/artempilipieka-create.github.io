import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/room-loaders.mjs';
import {releaseRoom} from './render-rooms.mjs';
import {PROPS} from './interior-catalog.mjs';
import {simplify,encodePack,readPack} from './interior-pack.mjs';

const $=id=>document.getElementById(id);
const jobs=[],output=new Map();
const patterns=[
 /espresso/,/kettle/,/multicooker/,/washing machine|washer/,/dryer/,/toaster/,/mixer/,/drip coffee|coffee maker/,
 /stacked.*plates/,/tumbler|glasses/,/saucepan|pot\b/,/chopping|cutting board/,/jar/,/mug/,/porcelain.*plates|upright.*plates/,/bowl/,
 /coat/,/jacket/,/dress shirt|cotton shirt/,/blouse/,/trouser|pants/,/jeans/,/sweater/,/t.shirt/,/sneaker/,/boot/,
 /oak dining chair|wooden dining chair/,/graphite|black.*chair/,/upholstered.*chair|taupe.*chair/,/oak.*stool|saddle/,/ivory.*stool|upholstered.*stool/,/armchair/,/round.*table/,/rectangular.*table/,
 /peperomia|houseplant/,/ficus/,/stoneware.*vase|sculptural.*vase/,/lamp/,/artwork|abstract art/,/eucalyptus|branches/,
 /undermount|rectangular.*sink/,/circular|round.*sink/,/drainboard|ribbed.*sink/,/chrome|gooseneck/,/black.*faucet/
];
function guess(name){
 const keys=Object.keys(PROPS),s=name.toLowerCase().replace(/\.glb$/,'');
 if(keys.includes(s.replace(/^mf_/,'')))return s.replace(/^mf_/,'');
 return keys[patterns.findIndex(p=>p.test(s.replaceAll('_',' ')))]||'';
}
function paint(mesh,canvas){
 const ctx=canvas.getContext('2d'),n=canvas.width=canvas.height=240;
 ctx.fillStyle='#e7e6da';ctx.fillRect(0,0,n,n);
 const depth=new Float32Array(n*n).fill(-1),v=mesh.vertices;
 for(let i=0;i<v.length;i+=6){
   const x=Math.round(15+v[i]*.80),y=Math.round(220-v[i+1]*.80),k=y*n+x;
   if(depth[k]>v[i+2])continue;
   depth[k]=v[i+2];ctx.fillStyle='rgb('+v.slice(i+3,i+6).join(',')+')';ctx.fillRect(x-2,y-2,5,5);
 }
}
function sampleTexture(m){
 const im=m.map?.image;
 if(!im)return null;
 const canvas=document.createElement('canvas'),n=canvas.width=canvas.height=1024,ctx=canvas.getContext('2d');
 ctx.drawImage(im,0,0,n,n);
 return ctx.getImageData(0,0,n,n).data;
}
const rgb=x=>Math.round(255*Math.max(0,Math.min(1,x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055)));
async function processFile(file){
 if(!file.size||file.size>200*1024*1024)throw Error('Размер GLB должен быть до 200 МБ');
 const bytes=await file.arrayBuffer(),header=new DataView(bytes);
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw Error('Нужен файл GLB 2.0');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,header.getUint32(12,true))));
 if([...(doc.images||[]),...(doc.buffers||[])].some(d=>d.uri))throw Error('Нужна встроенная текстура');
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('Внешняя ссылка');return url;});
 const {scene}=await new GLTFLoader(manager).parseAsync(bytes,'');
 try{
  scene.updateMatrixWorld(true);
  const meshes=[];let n=0,ni=0;
  scene.traverse(m=>{if(!m.isMesh)return;meshes.push(m);n+=m.geometry.attributes.position.count;ni+=m.geometry.index?.count||m.geometry.attributes.position.count;});
  if(n<3||n>6000000||ni>18000000)throw Error('Проверьте сетку GLB');
  const xyz=new Float32Array(n*3),color=new Uint8Array(n*3),faces=new Uint32Array(ni);
  let base=0,j=0;
  for(const m of meshes){
   const g=m.geometry,{position,uv,color:vc}=g.attributes,mat=m.material;
   const pixels=uv&&sampleTexture(mat),p=new THREE.Vector3(),c=mat.color||new THREE.Color(1,1,1);
   const basic=[rgb(c.r),rgb(c.g),rgb(c.b)];
   for(let i=0;i<position.count;i++){
    const at=(base+i)*3;
    p.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld);
    xyz[at]=p.x;xyz[at+1]=p.y;xyz[at+2]=p.z;
    if(pixels){
     const u=Math.floor((uv.getX(i)%1+1)%1*1024),v=Math.floor((uv.getY(i)%1+1)%1*1024);
     const o=(v*1024+u)*4;
     for(let k=0;k<3;k++)color[at+k]=pixels[o+k]*basic[k]/255;
    }else if(vc){
     color[at]=rgb(vc.getX(i));color[at+1]=rgb(vc.getY(i));color[at+2]=rgb(vc.getZ(i));
    }else color.set(basic,at);
   }
   for(let i=0;i<(g.index?.count||position.count);i++)faces[j++]=base+(g.index?g.index.getX(i):i);
   base+=position.count;
  }
  return simplify(xyz,color,faces);
 }finally{scene.traverse(o=>o.material?.map?.image?.close?.());releaseRoom(scene);}
}
function status(){
 let total=0;for(const m of output.values())total+=m.vertices.byteLength+m.faces.byteLength;
 $('report').textContent='Готово '+output.size+' из '+jobs.length+' · '+(total/1048576).toFixed(2)+' МБ';
 $('save').disabled=!output.size;
 $('prepare').disabled=jobs.length===0||jobs.some(j=>!j.select.value)||new Set(jobs.map(j=>j.select.value)).size!==jobs.length;
}
$('models').onchange=()=>{
 for(const file of $('models').files){
  if(jobs.some(j=>j.file.name===file.name&&j.file.size===file.size))continue;
  const row=document.createElement('article'),title=document.createElement('span'),canvas=document.createElement('canvas');
  const select=document.createElement('select'),info=document.createElement('span');
  select.setAttribute('aria-label',file.name);
  select.add(new Option('Укажите модель',''));
  for(const [id,p] of Object.entries(PROPS))select.add(new Option(p.label,id));
  select.value=guess(file.name);
  title.textContent=file.name;info.textContent=(file.size/1048576).toFixed(1)+' МБ';
  select.onchange=status;row.append(canvas,title,select,info);$('items').append(row);
  jobs.push({file,select,info,canvas});
 }
 $('models').value='';status();
};
$('prepare').onclick=async()=>{
 $('models').disabled=$('prepare').disabled=$('save').disabled=true;
 jobs.forEach(j=>j.select.disabled=true);output.clear();
 for(const j of jobs){
  j.info.textContent='Обработка…';
  try{
   j.mesh??=await processFile(j.file);paint(j.mesh,j.canvas);
   output.set(j.select.value,j.mesh);
   j.info.textContent=j.mesh.faces.length/3+' граней';
  }catch(e){j.info.textContent='Ошибка · '+e.message;}
  $('report').textContent='Обработано '+output.size+' из '+jobs.length;
 }
 $('models').disabled=false;jobs.forEach(j=>j.select.disabled=false);status();
};
$('save').onclick=()=>{
 const raw=encodePack(output),count=readPack(raw).size;
 const link=document.createElement('a');link.download='mf-interior-'+count+'.bin';
 link.href=URL.createObjectURL(new Blob([raw],{type:'application/octet-stream'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
