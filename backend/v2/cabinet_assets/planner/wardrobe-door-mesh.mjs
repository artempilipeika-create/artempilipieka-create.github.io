import {notchOutline} from './wardrobe-plinth-link.mjs';
import * as THREE from './vendor/three.module.js';
import meshes from './wardrobe-handle-meshes.json' with {type:'json'};
import {doorHardware} from './wardrobe-door-layout.mjs';
import {doorHandle,panelProfiles,fittedParts,cornerFaceStep,cornerStepOutline,boardProfileCuts,golaOutline,ceilingStepOutline,horizontalProfileCuts,gripShelfOutline} from './wardrobe-door-hardware.mjs';

import profiles from './modus-kitchen.json' with {type:'json'};
function modusMesh(h){
 const p=h.part,s=profiles.profiles[p.series],length=h.span??p.length;
 // Native sections are drawn for the bottom edge. Keep depth facing out on all four edges.
 const sectionYZ=s.section[0].map(([y,z])=>h.edgePull?[s.sub-y,z-p.backOffset-18]:
  h.back?[1.27-y,z-1.35]:[y-s.width/2,z]);
 return profileMesh({article:h.article,span:length,sectionYZ}).translate(-length*.0005,0,0);
}
function handleMesh(sku){
 const [xyz,idx,normals]=meshes[sku].map(v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(Float32Array.from(new Int16Array(xyz),n=>n*.0001),3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(Float32Array.from(new Int8Array(normals),n=>n/127),3));
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx),1));return g;
}
function profileMesh(run){
 const section=run.sectionYZ??doorHardware[run.article].sectionYZ,shape=new THREE.Shape();
 section.forEach(([y,z],i)=>{if(i)shape.lineTo(-z*.001,y*.001);else shape.moveTo(-z*.001,y*.001);});shape.closePath();
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:run.span*.001,bevelEnabled:false}).rotateY(Math.PI/2);
 if(run.mitre){
  const positions=geometry.attributes.position,left=run.mitre==='left';
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i);
   if(Math.abs(x-(left?0:run.span*.001))<1e-6){
    const shift=.0268+positions.getZ(i);
    positions.setX(i,left?x+shift:x-shift);
   }
  }
  geometry.computeVertexNormals();
 }
 return geometry;
}
export function addFacadePull(factory,group,item,h,ghost,origin={x:0,y:0,z:0}){
  const geometryArticle=h.part.mesh??h.article;
  const key='wardrobe-handle:'+geometryArticle+(h.edgePull?':'+h.span:h.part.install?.kind==='cut'?':'+h.part.length:'');
  const role=h.part.finishKey?'pull-'+h.part.finishKey:'frame';
  const mesh=factory.mesh(group,role,factory.acquire(key,()=>h.part.modus?modusMesh(h):h.edgePull?profileMesh(h).translate(-h.span*.0005,0,0):handleMesh(geometryArticle)),key,origin.x+h.x-item.width/2,origin.y+h.y,origin.z+(h.back?-1:1)*item.depth/2,null,ghost);
  if(h.back&&!h.part.modus)mesh.rotateY(Math.PI);
  mesh.rotateOnWorldAxis(new THREE.Vector3(0,0,1),h.angle*Math.PI/180);
  Object.assign(mesh.userData,{frontAccessory:true,article:h.article});
  if(h.cap)for(const sign of [-1,1]){
   const k='tw06-cap:'+h.cap;
   const end=factory.mesh(group,role,factory.acquire(k,()=>new THREE.BoxGeometry(h.cap*.001,.028,.0206)),k,0,0,0,null,ghost);
   end.position.copy(mesh.position);end.quaternion.copy(mesh.quaternion);
   end.translateX(sign*(h.span+h.cap)*.0005);end.translateY(.014);end.translateZ(-.009425);
   Object.assign(end.userData,{frontAccessory:true,article:h.article});
  }
}
// A closed shape may have inner walls. Do not fill the hollow mounting chambers.
function kbSection(piece,a,dy=0,dz=0){
 const vertical=Boolean(a.side),tw=Boolean(a.edge);
 const paths=piece.section.map((path,i)=>{
  const line=i?new THREE.Path():new THREE.Shape();
  for(const [index,[u,v]] of path.entries()){
   const x=vertical?(a.sku==='KB 82'?-a.side:a.side)*u:-(v+dz);
   const y=vertical?(a.sku==='KB 80'?piece.depth-v:v):tw?(a.edge==='top'?1:-1)*(piece.sub-u):u+dy-piece.width;
   line[index?'lineTo':'moveTo'](x*.001,y*.001);
  }
  line.closePath();return line;
 });
 paths[0].holes=paths.slice(1);
 const g=new THREE.ExtrudeGeometry(paths[0],{depth:a.span*.001,bevelEnabled:false});
 if(vertical)return g.rotateX(-Math.PI/2);
 g.rotateY(Math.PI/2);
 if(a.mitre){
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   const left=pos.getX(i)<a.span*.0005;
   if(a.mitre==='both'||a.mitre===(left?'left':'right')){
    const shift=pos.getZ(i);
    pos.setX(i,left?shift:a.span*.001-shift);
   }
  }
  g.computeVertexNormals();
 }
 return g;
}
function addInstalled(factory,group,item,ghost){
 const shade={A00:'#bdbdbd',A25:'#242527',A26:'#212121',A11:'#ececea',A16:'#fafafa',A21:'#bb995e',A18:'#7e756e',A04:'#949899'};
 for(const a of fittedParts(item,factory.adapter.items||[])){
   const p=profiles.profiles[a.sku];
   function add(section,dy,dz,color){
    const key=['kb',a.sku,a.side,a.edge,a.span,a.mitre,dy,dz].join(':');
    const m=factory.mesh(group,'frame',factory.acquire(key,()=>kbSection(section,a,dy,dz)),key,a.x,a.y,a.z,null,ghost);
    const matKey='installed-modus:'+color;
    if(!ghost){
     if(!factory.materials.has(matKey))factory.materials.set(matKey,new THREE.MeshStandardMaterial({color,metalness:.45,roughness:.43,side:THREE.DoubleSide}));
     m.material=factory.materials.get(matKey);
    }
    Object.assign(m.userData,{article:a.sku+' '+a.color,productionPart:a.note,frontAccessory:Boolean(a.edge)});
   }
   add(p,0,0,shade[a.color]);
   if(a.light)for(const diffuser of p.diffusers){
    add(diffuser,diffuser.at[0]-p.width+diffuser.width,diffuser.at[1],'#f4f4ec');
   }
   if(a.edge){
    const sheet=factory.box(group,'glass',item.width,a.glassHeight,4,0,a.glassHeight/2+(a.edge==='bottom'?1.3:0),10,null,ghost,.1);
    sheet.userData.frontAccessory=true;
   }
   a.ends?.forEach((value,i)=>{
    if(!value.startsWith('cap'))return;
    factory.box(group,'frame',2,p.width,p.depth,a.x+(i?a.span+1:-1),a.y-p.width/2,a.z+p.depth/2,null,ghost,.3);
   });
 }
}
export function buildDoorHardware(factory,group,item,ghost){
 if(item.assistant_carcass?.spec?.kitchenModusFit)addInstalled(factory,group,item,ghost);
 const h=doorHandle(item);if(h)addFacadePull(factory,group,item,h,ghost);
 for(const run of panelProfiles(item,factory.adapter.items||[])){
  if(run.installedKB)continue;
  const key='wardrobe-profile:'+run.article+':'+run.span+':'+(run.mitre??'square');
  const mesh=factory.mesh(group,'frame',factory.acquire(key,()=>profileMesh(run)),key,run.x,run.y,run.z,null,ghost);
  Object.assign(mesh.userData,{golaProfile:run.kind,article:run.article});
  const bracketKey='gola-mount:118236';
  for(const direction of [1,-1]){
   const x=run.mountX+(direction<0?run.mountSpan:0);
   const bracket=factory.mesh(group,'handle',factory.acquire(bracketKey,bracketGeometry),bracketKey,x,run.y-31,run.z-run.mountDepth,null,ghost);
   bracket.scale.x=direction;Object.assign(bracket.userData,{golaMount:run.kind,article:'118236'});
  }
 }
}
export function shapedProfilePanel(factory,group,item,ghost){
 const step=cornerFaceStep(item,factory.adapter.items||[]);
 if(step){
  const {width:w,height:h,depth:d}=item,key='corner-face:'+JSON.stringify([w,h,d,step]);
  const geometry=factory.acquire(key,()=>{
   const shape=new THREE.Shape(cornerStepOutline(w,h,step).map(([x,y])=>new THREE.Vector2((x-w/2)*.001,y*.001)));
   return new THREE.ExtrudeGeometry(shape,{depth:d*.001,bevelEnabled:false}).translate(0,0,-d*.0005);
  });
  factory.mesh(group,'body',geometry,key,0,0,0,item.body_variant_id,ghost);return true;
 }
 const shelves=horizontalProfileCuts(item,factory.adapter.items||[]);
 if(shelves.length){
  const w=item.width,d=item.depth,h=item.height,key='wardrobe-shelf-grip:'+JSON.stringify([w,d,h,shelves]);
  const geometry=factory.acquire(key,()=>{
   const path=gripShelfOutline(d,w,shelves);
   const shape=new THREE.Shape(path.map(({line})=>new THREE.Vector2((line[0]-d/2)*.001,(line[1]-w/2)*.001)));
   return new THREE.ExtrudeGeometry(shape,{depth:h*.001,bevelEnabled:false}).rotateY(-Math.PI/2).rotateZ(-Math.PI/2);
  });
  factory.mesh(group,'body',geometry,key,0,0,0,item.body_variant_id,ghost);return true;
 }
 const cuts=boardProfileCuts(item,factory.adapter.items||[]),tab=item.blank_ceiling_step;
 if(!cuts.length&&!tab&&!item.blank_plinth_notch)return false;
 const {width:w,height:h,depth:d}=item,key='wardrobe-cut:'+JSON.stringify([w,h,d,cuts,tab,item.blank_plinth_notch]);
 const shape=new THREE.Shape(),path=notchOutline(tab?ceilingStepOutline(item.blank_width_mm,h,tab,cuts):golaOutline(d,h,cuts),d,item.blank_plinth_notch);
 const v=(x,y)=>new THREE.Vector2((x-d/2)*.001,y*.001);
 const first=path[0].line;shape.moveTo((first[0]-d/2)*.001,first[1]*.001);
 for(const segment of path){
   if(segment.line){const p=v(segment.line[2],segment.line[3]);shape.lineTo(p.x,p.y);continue;}
   const [x,y,m,n,a,b]=segment.arc;
   const p=v(x,y),q=v(m,n),r=v(a,b);
   // Radius-five fillets in these corner cuts are circular, including clipped ends.
   const ax=q.x-p.x,ay=q.y-p.y,bx=r.x-p.x,by=r.y-p.y;
   const det=2*(ax*by-ay*bx),u=ax*ax+ay*ay,t=bx*bx+by*by;
   const cx=p.x+(by*u-ay*t)/det,cy=p.y+(ax*t-bx*u)/det;
   shape.absarc(cx,cy,Math.hypot(p.x-cx,p.y-cy),Math.atan2(p.y-cy,p.x-cx),Math.atan2(r.y-cy,r.x-cx),det<0);
 }
 const geometry=factory.acquire(key,()=>new THREE.ExtrudeGeometry(shape,{depth:w*.001,curveSegments:8,bevelEnabled:false}).rotateY(-Math.PI/2).translate(w*.0005,0,0));
 factory.mesh(group,'body',geometry,key,0,0,0,item.body_variant_id,ghost);return true;
}


// Actual solid geometry from AKS 118236, with the left inner side face as its origin.
function bracketGeometry() {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute([0,0,-47,0,0,-9,2,0,-9,2,0,-47,0,-12,-47,0,-12,-9,2,-12,-9,2,-12,-47,47,0,0,47,0,-2,9,0,-2,9,0,0,47,-12,0,47,-12,-2,9,-12,-2,9,-12,0,9,-2.9203,0,9,-2.9203,-2,2,-2.9203,-2,2,-2.9203,-9,0,-2.9203,-9,0,-2.9203,-3.0321,0.0373,-2.9203,-2.5578,0.1484,-2.9203,-2.0952,0.3305,-2.9203,-1.6556,0.5791,-2.9203,-1.2499,0.8881,-2.9203,-0.8881,1.2499,-2.9203,-0.5791,1.6556,-2.9203,-0.3305,2.0952,-2.9203,-0.1484,2.5578,-2.9203,-0.0373,3.0321,-2.9203,0,9,-9.0797,0,9,-9.0797,-2,2,-9.0797,-2,2,-9.0797,-9,0,-9.0797,-9,0,-9.0797,-3.0321,0.0373,-9.0797,-2.5578,0.1484,-9.0797,-2.0952,0.3305,-9.0797,-1.6556,0.5791,-9.0797,-1.2499,0.8881,-9.0797,-0.8881,1.2499,-9.0797,-0.5791,1.6556,-9.0797,-0.3305,2.0952,-9.0797,-0.1484,2.5578,-9.0797,-0.0373,3.0321,-9.0797,0], 3));
  indexed.setIndex([1,3,0,5,4,7,3,1,2,7,6,5,0,5,1,0,4,5,1,6,2,1,5,6,2,7,3,2,6,7,3,4,0,3,7,4,9,11,8,13,12,15,11,9,10,15,14,13,8,13,9,8,12,13,9,14,10,9,13,14,10,15,11,10,14,15,11,12,8,11,15,12,17,31,16,33,32,47,31,29,30,47,46,45,29,27,28,45,44,43,27,25,26,43,42,41,25,23,24,41,40,39,23,21,22,39,38,37,21,19,20,37,36,35,18,31,17,34,33,47,31,27,29,47,45,43,27,23,25,43,41,39,23,19,21,39,37,35,18,27,31,34,47,43,27,19,23,43,39,35,19,27,18,35,34,43,16,33,17,16,32,33,17,34,18,17,33,34,18,35,19,18,34,35,19,36,20,19,35,36,20,37,21,20,36,37,21,38,22,21,37,38,22,39,23,22,38,39,23,40,24,23,39,40,24,41,25,24,40,41,25,42,26,25,41,42,26,43,27,26,42,43,27,44,28,27,43,44,28,45,29,28,44,45,29,46,30,29,45,46,30,47,31,30,46,47,31,32,16,31,47,32]);
  // Solid faces keep their own normals on metal edges.
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry.scale(.001,.001,.001);
}
