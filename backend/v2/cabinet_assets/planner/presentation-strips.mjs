import {lightBeam} from './cabinet-inspection.mjs';
import * as THREE from './vendor/three.module.js';
import {lightPlacement} from './wardrobe-lira-native.mjs';

export const stripModes=[['original','Как в проекте'],['off','Погасить'],['k2700','2700 К'],['k3000','3000 К'],['k4000','4000 К'],['k5000','5000 К'],['k6500','6500 К']];
export const hasStrips=items=>items.some(it=>it.blank_machining?.some(c=>c.lightSystem));
export const stripCaption='Цвет для показа. До четырёх источников освещают соседние поверхности, остальные линии светятся. Заказ и настройки ленты сохраняются.';

// For stills, integrate the visible length of a line instead of treating a
// two-metre diffuser as one point. All lengths below are in world metres.
const LIGHT_LIMIT=8,BLOCKER_LIMIT=16;
const lineShader=`
uniform int mfRunCount;
uniform vec4 mfRuns[${LIGHT_LIMIT}];
uniform vec4 mfAxes[${LIGHT_LIMIT}];
uniform vec4 mfDirections[${LIGHT_LIMIT}];
uniform int mfBoxCount;
uniform vec3 mfLo[${BLOCKER_LIMIT}];
uniform vec3 mfHi[${BLOCKER_LIMIT}];
uniform vec3 mfLampColour;
varying vec3 mfSurface;
// Clip the ray to each solid board. A closed front hides its own light,
// while the narrow gap between the front and the shelf can still shine.
bool mfBlocked(vec3 p,vec3 ray){
  vec3 inv=1./mix(ray,vec3(1e-6),lessThan(abs(ray),vec3(1e-6)));
  for(int j=0;j<${BLOCKER_LIMIT};j++){
    if(j>=mfBoxCount)break;
    vec3 a=(mfLo[j]-p)*inv,b=(mfHi[j]-p)*inv;
    vec3 lo=min(a,b),hi=max(a,b);
    if(max(0.,max(lo.x,max(lo.y,lo.z)))<min(1.,min(hi.x,min(hi.y,hi.z))))return true;
  }
  return false;
}
float mfLightAt(vec3 p,vec3 n) {
  float light=0.;
  for(int i=0;i<${LIGHT_LIMIT};i++){
    if(i>=mfRunCount)break;
    vec3 a=mfAxes[i].xyz, direction=mfDirections[i].xyz;
    vec3 v=p-mfRuns[i].xyz;
    float reach=dot(v,direction), h=mfRuns[i].w;
    if(reach < -.002 || reach>mfDirections[i].w)continue;
    float along=dot(v,a);
    vec3 across=v-a*along;
    float d=length(across);
    if(d>1.55 || abs(along)>h+.14)continue;
    float soft=d+.065;
    float span=atan((h-along)/soft)+atan((h+along)/soft);
    float endFade=1.-smoothstep(.004,.14,abs(along)-h);
    float emit=.16+.84*clamp((reach+.015)/(d+.016),0.,1.);
    vec3 ray=v-a*clamp(along,-max(0.,h-.08),max(0.,h-.08));
    float incidence=-dot(n,ray)/max(.001,length(ray));
    if(incidence<-.04||mfBlocked(p,-ray))continue;
    float graze=max(0.,dot(n,direction))*exp(-d*20.);
    float bounce=(.12+.65*max(0.,incidence))*emit;
    light+=mfAxes[i].w*span*endFade*(bounce+.24*graze)
        * (1.-smoothstep(.75,1.55,d)) / (.145+d*1.6);
  }
  return 3.2*(1.-exp(-light/3.2));
}`;

const projectedRadius=(v,dir)=>Math.abs(v.x*dir.x)+Math.abs(v.y*dir.y)+Math.abs(v.z*dir.z);
const solidBoard=item=>!item.blank_front_frame&&!/^(?:4|6|8)\//.test(item.blank_shelf??'');
function panelVolume(item,group){
  group.updateWorldMatrix(true,false);
  const w=item.width/2000,d=item.depth/2000;
  const box=new THREE.Box3(new THREE.Vector3(-w,0,-d),new THREE.Vector3(w,item.height/1000,d)).applyMatrix4(group.matrixWorld);
  return {item,group,center:box.getCenter(new THREE.Vector3()),half:box.getSize(new THREE.Vector3()).multiplyScalar(.5),
    box:box.expandByScalar(-.0008)};
}

function arrayLight(panel,op,panels){
  const {item,group}=panel;
  const {x,y,z,vertical,back,sign,span}=lightPlacement(item,op);
  if(!(span>0))return;
  const mid=new THREE.Vector3(x,y,z).multiplyScalar(.001);
  const axis=vertical?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);
  const normal=new THREE.Vector3(vertical?sign:0,back||vertical?0:sign,back?sign:0);
  mid.addScaledVector(axis,span/2000).applyMatrix4(group.matrixWorld);
  axis.transformDirection(group.matrixWorld);normal.transformDirection(group.matrixWorld);
  const cross=new THREE.Vector3().crossVectors(normal,axis);
  // Stop at the next shelf or upright, never brighten a neighbouring bay.
  let reach=1.55;
  for(const other of panels){
    if(other===panel||other.item.blank_axis!==({side:'side',horizontal:'horizontal',back:'front'})[item.blank_axis])continue;
    if(!solidBoard(other.item))continue;
    const delta=other.center.clone().sub(mid);
    if(Math.abs(delta.dot(axis))>projectedRadius(other.half,axis)+.001||
       Math.abs(delta.dot(cross))>projectedRadius(other.half,cross)+.001)continue;
    const distance=delta.dot(normal)-projectedRadius(other.half,normal);
    if(distance>.001)reach=Math.min(reach,distance+.002);
  }
  return {mid,axis,normal,half:span/2000,reach,power:op.lightSystem==='aq-4x8'?.78:1};
}

function bindLight(material,runs,colour,boxes){
  const vectors=(name,value)=>runs.map(r=>new THREE.Vector4(...r[name].toArray(),r[value]));
  const positions=vectors('mid','half'),axes=vectors('axis','power'),directions=vectors('normal','reach');
  for(const list of [positions,axes,directions])while(list.length<LIGHT_LIMIT)list.push(new THREE.Vector4());
  const lo=boxes.map(b=>b.min),hi=boxes.map(b=>b.max);
  while(lo.length<BLOCKER_LIMIT){lo.push(new THREE.Vector3());hi.push(new THREE.Vector3());}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      mfRunCount:{value:runs.length},mfRuns:{value:positions},mfAxes:{value:axes},
      mfDirections:{value:directions},mfLampColour:{value:colour},
      mfBoxCount:{value:boxes.length},mfLo:{value:lo},mfHi:{value:hi}
    });
    shader.vertexShader='varying vec3 mfSurface;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n mfSurface=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=lineShader+'\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',
      `#include <lights_fragment_end>
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*mfLampColour*
            mfLightAt(mfSurface,inverseTransformDirection(normal,viewMatrix));`);
  };
  material.customProgramCacheKey=()=>'mf-linear-still-v1';
}

export function lightForStill(scene,mode,style){
  const swaps=[],copies=new Map();
  const clear=()=>{
    for(const [mesh,old,current] of swaps)if(mesh.material===current)mesh.material=old;
    for(const map of copies.values())for(const material of map.values())material.dispose();
    swaps.length=0;copies.clear();
  };
  if(mode==='off')return previewStrips(scene,'off');
  if(!scene.entries?.get||!hasStrips(scene.adapter.items))return clear;
  try{
    const kits=new Map();
    for(const item of scene.adapter.items){
      const group=scene.entries.get(item.item_id)?.group;
      if(!group?.visible||!item.blank_axis)continue;
      const id=item.assistant_carcass?.group_id??item.item_id;
      if(!kits.has(id))kits.set(id,[]);
      kits.get(id).push(panelVolume(item,group));
    }
    const power=({evening:1.18,catalog:.58,premium:.78})[style]??.75;
    for(const panels of kits.values()){
      const lights=panels.flatMap(p=>(p.item.blank_machining??[]).filter(op=>op.lightSystem)
        .map(op=>arrayLight(p,op,panels)).filter(Boolean));
      if(!lights.length)continue;
      const lamp=new THREE.Color(({k2700:0xffb46a,k3000:0xffcb89,k5000:0xffedd9,k6500:0xfdfdff})[mode]??0xffdfb8);
      const colour=lamp.clone().multiplyScalar(power);
      const occluders=panels.filter(p=>!p.box.isEmpty()&&solidBoard(p.item)).map(p=>p.box);
      for(const {group,center} of panels){
        const nearest=lights.length<=LIGHT_LIMIT?lights:[...lights]
          .sort((a,b)=>a.mid.distanceToSquared(center)-b.mid.distanceToSquared(center)).slice(0,LIGHT_LIMIT);
        const boxes=occluders.length<=BLOCKER_LIMIT?occluders:[...occluders]
          .sort((a,b)=>a.distanceToPoint(center)-b.distanceToPoint(center)).slice(0,BLOCKER_LIMIT);
        const key=boxes===occluders?nearest:group;
        if(!copies.has(key))copies.set(key,new Map());
        const cache=copies.get(key);
        group.traverseVisible(mesh=>{
          const old=mesh.material;
          if(!mesh.isMesh||!old?.isMeshStandardMaterial||old.transparent||mesh.isInstancedMesh)return;
          const strip=mesh.userData.wardrobeLight&&['led','liraScreen'].includes(mesh.userData.role);
          if(!strip&&!old.userData.variantId&&!['body','shelf','back','front'].includes(mesh.userData.role))return;
          if(!cache.has(old)){
            const copy=old.clone();
            if(strip){copy.color.copy(lamp);copy.emissive.copy(lamp);copy.emissiveIntensity=3.5*power;}
            else bindLight(copy,nearest,colour,boxes);
            cache.set(old,copy);
          }
          const current=cache.get(old);
          swaps.push([mesh,old,current]);mesh.material=current;
        });
      }
    }
    return clear;
  }catch(error){clear();throw error;}
}

// Keep the shapes, light kit and per-board machining untouched. Clones are
// scoped to the current presentation, including exceptional exit from a capture.
export function previewStrips(scene,mode){
 const lamps=[],materials=new Map(),swaps=[];
 const clear=()=>{
  for(const lamp of lamps){lamp.removeFromParent();lamp.target.removeFromParent();lamp.dispose();}
  for(const [mesh,old,current] of swaps)if(mesh.material===current)mesh.material=old;
  for(const mat of materials.values())mat.dispose();
  lamps.length=swaps.length=0;materials.clear();
 };
 if(!mode||mode==='original'||!stripModes.some(([key])=>key===mode)||!scene.entries?.get)return clear;
 try{
  for(const item of scene.adapter.items){
   const lines=item.blank_machining?.filter(c=>c.lightSystem);
   const group=scene.entries.get(item.item_id)?.group;
   if(!lines?.length||!group?.visible)continue;
   const source=mode==='off'?null:lightBeam(item,lines[0],mode);
   if(mode!=='off'&&!source)continue;
   group.traverseVisible(mesh=>{
    const data=mesh.userData,old=mesh.material;
    if(!mesh.isMesh||!data?.wardrobeLight||!['led','liraScreen'].includes(data.role)||!old?.emissive)return;
    if(!materials.has(old)){
     const m=old.clone();
     if(source){m.color.copy(source.color);m.emissive.copy(source.color);}
     else{m.color.set('#bec4c2');m.emissive.set(0);}
     m.emissiveIntensity=source?1.35:0;
     materials.set(old,m);
    }
    const current=materials.get(old);swaps.push([mesh,old,current]);mesh.material=current;
   });
   if(!source)continue;
   if(lamps.length===4){source.dispose();continue;}
   for(const [i,line] of lines.entries()){
    if(lamps.length>=4)break;
    const lamp=i?lightBeam(item,line,mode):source;
    if(lamp){lamps.push(lamp);group.add(lamp,lamp.target);}
   }
  }
  return clear;
 }catch(error){clear();throw error;}
}
