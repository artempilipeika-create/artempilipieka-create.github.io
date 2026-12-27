import {pullPieces} from './modus-swing.mjs';
import * as THREE from './vendor/three.module.js';
import {sections} from './modus-frame-sections.mjs';
import {optionsFor,colors,glass,isFluted} from './modus-options.mjs';
import {handleFor} from './modus-handle.mjs';
import {framePlan} from './modus-frame.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';

// Keep material variants in the scene pool. X-ray and editing can then
// reuse the same geometry without repainting a different door.
export function frameMaterial(view,base,finish,transparent){
 const [color,opacity,pattern,light]=finish;
 const key=['modus',base.uuid,color,opacity,pattern,light,transparent].join(':');
 if(!view.materials.has(key)){
  const material=base.clone();
  material.color.set(color);
  if(opacity!=null&&!transparent){
   material.opacity=opacity;
   if(opacity>.8)material.roughness=.76;
   if(opacity===1){material.transparent=false;material.depthWrite=true;material.metalness=.88;material.roughness=.09;}
  }
  if((pattern==='black-mf60'||pattern==='grip-mf61')&&!transparent){
   const grip=pattern==='grip-mf61';
   material.color.set(grip?'#292b2d':'#202224');
   material.metalness=.68;material.roughness=grip?.39:.51;material.envMapIntensity=grip?.83:.62;
  }
  if(pattern==='fluted'&&!transparent&&material.isMeshPhysicalMaterial)reededGlass(material,light);
  view.materials.set(key,material);
 }
 return view.materials.get(key);
}

export function drawModusFrame(view,group,it,ghost,S){
 const {width:W,height:H,depth:D,blank_front_frame:code}=it;
 const right=installedSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1))==='right';
 const {bars,handle,panes,rails,pull,angle}=framePlan(code,W,H,right,null,handleFor(it));
 const selected=optionsFor(it),metal=[colors[selected.finish][1]];
 if(code==='MF 60'&&selected.finish==='A25'&&selected.glass.some(isFluted))
  metal.push(null,'black-mf60');
 function tint(m,finish){
  if(!m?.material)return;
  m.userData.modusFinish=finish;
  m.material=frameMaterial(view,m.material,finish,ghost);
 }
 for(const [i,p] of [...bars,...rails,...(handle?[handle]:[])].entries()){
  const key=['modus-frame',code,W,H,right,i,p.sku,p.x,p.y,p.length].join(':');
  const geo=view.acquire(key,()=>{
   const [outer,...holes]=sections[p.sku].map(loop=>Array.from({length:loop.length/2},(_,j)=>new THREE.Vector2(loop[2*j],loop[2*j+1])));
   const shape=new THREE.Shape(outer);
   for(const hole of holes)shape.holes.push(new THREE.Path(hole));
   const g=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
   const vertices=g.getAttribute('position');
   for(let j=0;j<vertices.count;j++){
    const u=vertices.getX(j),depth=vertices.getY(j);
    const inset=angle===45&&i<4?Math.max(0,u-p.offset):0;
    const t=inset+vertices.getZ(j)*(p.length-2*inset);
    vertices.setXYZ(j,(p.x-W/2+p.u*t-p.v*u)*S,(p.y+p.v*t+p.u*u)*S,(depth+(p.z??0))*S);
   }
   g.computeVertexNormals();return g;
  });
  tint(view.mesh(group,'frame',geo,key,0,0,-D/2,null,ghost),metal[2]&&p.sku==='MF 61'?[metal[0],null,'grip-mf61']:metal);
 }
 for(const [i,p] of panes.entries()){
  const m=view.box(group,'glass',p.width,p.height,4,p.x+(p.width-W)/2,p.y+p.height/2,p.z+2-D/2,null,ghost,0);
  const id=selected.glass[i];
  tint(m,[...glass[id].slice(1),...(isFluted(id)?['fluted',it.assistant_carcass.spec.front.mf60Light??90]:[])]);
 }
 for(const [x,y,z,w,h,d] of pullPieces(pull))
  tint(view.box(group,'frame',w,h,d,x+w/2-W/2,y+h/2,z+d/2-D/2,null,ghost,0),metal);
}

// Physical transmission samples the opaque scene behind the leaf. The rib
// coordinate is local to the panel in metres, so it follows swing and zoom.
// 12 mm is only a display pitch. It is never used for ordering or machining.
function reededGlass(m,light=90){
 const scatter=(90-light)/45;
 Object.assign(m,{transmission:light/100,ior:1.51,roughness:.075+.22*scatter,thickness:.024,
  transparent:false,opacity:1,depthWrite:true,vertexColors:false,
  metalness:0,specularIntensity:.96,envMapIntensity:1.08,side:THREE.DoubleSide});
 m.color.lerp(new THREE.Color('#fafcf8'),.21);
 m.customProgramCacheKey=()=> 'wardrobe-fluted-4-v2';
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying float mfRib; varying vec3 mfAcross;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    mfRib = position.x / 0.012;
    mfAcross = normalize(normalMatrix * vec3(1.,0.,0.));`);
  shader.fragmentShader='varying float mfRib; varying vec3 mfAcross;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float period = fwidth(mfRib);
    float relief = 1.0 - smoothstep(.22,.65,period);
    float phase = mfRib * 6.2831853;
    // Attenuate the higher harmonics first to avoid shimmer at a distance.
    float harmonic = 1.0 - smoothstep(.11,.34,period);
    float slope = sin(phase) - harmonic*(.39*sin(phase*2.) - .12*sin(phase*3.));
    vec3 tangentRib = mfAcross - normal * dot(mfAcross,normal);
    normal = normalize(normal + tangentRib * (.83 * relief * slope * faceDirection));
    roughnessFactor += .10*(1.0-relief) + .09*abs(slope)*relief;
    diffuseColor.rgb *= .96 + .04*relief*cos(phase);`);
 };
}
