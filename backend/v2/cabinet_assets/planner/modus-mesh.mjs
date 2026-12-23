import * as THREE from './vendor/three.module.js';
import {msPlan,finishes,inserts} from './modus-ms161.mjs';
import {sections} from './modus-sections.mjs';

import {materialVisual} from './material-visuals.mjs';

// The fixed 10 mm Modus recipe is independent of the selected 18 mm drawer front.
// Pinned to the actual BYSPAN image in materials/user-textures.json. Its scan scale is approximate.
export const oakInsert={
  article:'376 WML (10мм)',thickness:10,
  visual:{texture_url:'/account/planner/materials/user-4bee8fc831ca27665cfabb04.jpg',texture_size_mm:[1345.8574,1000]}
};
export const usesOakInsert=()=>inserts.wood[1]===oakInsert.article&&inserts.wood[2]===oakInsert.thickness;

// Orient each extrusion like its counterpart on the station. Lengths stay in
// millimetres until the final conversion to Three.js world units.
function extrude(s,sku,orientation,length){
  const upright=orientation==='left'||orientation==='right';
  const turn=['110','140','160'].includes(sku);
  const points=sections[sku].map(loop=>{
    const ring=[];
    for(let i=0;i<loop.length;i+=2){
      const x=loop[i],y=loop[i+1];
      if(upright){
        ring.push(new THREE.Vector2((turn?y:x)*(orientation==='left'?1:-1)*.001,-(turn?x:y)*.001));
      }else{
        const height=orientation==='top'?s.topH:s.lowH;
        const a=['210','220','238','225N'].includes(sku)?height-x:x;
        const b=sku==='215N'?25.7-y:y;
        ring.push(new THREE.Vector2(-b*.001,a*(orientation==='top'?-1:1)*.001));
      }
    }
    return ring;
  });
  const shape=new THREE.Shape(points[0]);
  shape.holes=points.slice(1).map(r=>new THREE.Path(r));
  const geo=new THREE.ExtrudeGeometry(shape,{depth:length*.001,bevelEnabled:false,steps:1});
  return upright?geo.rotateX(-Math.PI/2):geo.rotateY(Math.PI/2);
}

export function buildKit(factory,it,ghost){
  const g=new THREE.Group(),p=msPlan(it.width,it.height,it.modus_ms161),finish=finishes[p.finish][1];
  g.userData={itemId:it.item_id,ghost,visualApproximation:true};
  const paint=(piece,kind,color,door)=>{
    piece.userData.modus={kind,color,door};
    return piece;
  };
  const rect=(x,y,z,w,h,d,kind='rail',color=finish,door=-1)=>
    paint(factory.box(g,kind==='wood'?'front':kind==='glass'?'glass':'frame',w,h,d,x+w/2-p.B/2,y+h/2,z+d/2-40,null,ghost,.35),kind,color,door);
  rect(0,p.T-1.6,0,p.B,1.6,79.8);
  for(const z of [0,39.1,78.2])rect(0,p.T-40,z,p.B,38.4,1.6);
  const s=p.series;
  rect(0,0,s.trackZ-11.45,p.B,2,62);
  for(const z of [s.trackZ,s.trackZ+39.1])rect(0,2,z-1.6,p.B,4.1,3.2);
  for(const [i,l] of p.leaves.entries()){
    const x=l.x,z=l.lane*39.1+s.inset;
    const member=(sku,orientation,length,dx,dy,dz)=>{
      const key=['ms-section',sku,orientation,length].join('/');
      const geo=factory.acquire(key,()=>extrude(s,sku,orientation,length));
      paint(factory.mesh(g,'frame',geo,key,x+dx-p.B/2,15+dy,z+dz-40,null,ghost),'frame',finish,i);
    };
    member(s.sku,'left',p.H,0,0,0);
    member(s.sku,'right',p.H,p.W,0,0);
    member(s.lower,'base',p.cut,s.shorten/2,0,s.slot-s.slotZ);
    member(s.upper,'top',p.cut,s.shorten/2,p.H,s.slot-s.slotZ);
    for(const y of l.dividers)member(s.divider,'split',p.cut,s.shorten/2,y-s.splitH/2,s.slot-s.dividerZ);
    for(const b of l.pieces){
      const tint={wood:'#b38b60',board:'#f0f0ec',glass:'#acccce',mirror:'#bdc7d0'}[b.kind];
      rect(x+b.x,15+b.y,z+s.slot-b.t/2,b.w,b.h,b.t,b.kind,tint,i);
    }
    for(const side of [-1,1]){
      const key='modus-bottom-roller';
      const geo=factory.acquire(key,()=>new THREE.CylinderGeometry(.013,.013,.008,24).rotateX(Math.PI/2));
      paint(factory.mesh(g,'frame',geo,key,x+(side===-1?42:p.W-42)-p.B/2,19,l.lane*39.1+s.trackZ-40,null,ghost),'wheel','#585957',i);
      if(!p.devices.some(d=>d.i===i&&(d.kind==='closer'||d.kind==='plate')&&(d.side===side||d.side===0))){
        rect(x+(side===-1?4:p.W-19),15+p.H,z+5,15,12,24,'wheel','#70716e',i);
      }
    }
    for(const dev of p.devices.filter(d=>d.i===i&&d.kind==='closer')){
      const w=Math.min(160,p.W*.39),left=dev.side===0?(p.W-w)/2:dev.side<0?20:p.W-20-w;
      rect(x+left,15+p.H,z+10,w,12,14,'wheel','#545854',i);
    }
  }
  for(const a of p.pulls){
    const tone={A26:'#252626',A00:'#c8c8c8',A21:'#b49459'}[a.color];
    if(a.sku==='RTS 02'){
      const key='modus-rts02',shape=new THREE.Shape();
      shape.absarc(0,0,.05,0,2*Math.PI,false);
      const hole=new THREE.Path();hole.absarc(0,0,.04,0,2*Math.PI,true);shape.holes.push(hole);
      const geo=factory.acquire(key,()=>new THREE.ExtrudeGeometry(shape,{depth:.0115,bevelEnabled:false,curveSegments:36}));
      paint(factory.mesh(g,'frame',geo,key,a.x+50-p.B/2,a.y+50,a.z-40,null,ghost),'frame',tone,a.i);
    }else{
      for(const dx of [0,a.w-5])rect(a.x+dx,a.y,a.z,5,a.h,a.d,'frame',tone,a.i);
      for(const dy of [0,a.h-5])rect(a.x+5,a.y+dy,a.z,a.w-10,5,a.d,'frame',tone,a.i);
    }
  }
  const o=p.opening;
  if(o.panels.length){
    for(const node of g.children){
      node.position.x+=(o.left-o.right)*.0005;
      node.position.y+=o.bottom*.001;
    }
    for(const a of o.panels)rect(a.x+(p.B-it.width)/2,a.y,a.z-10,a.w,a.h,a.d,'board','#eeeeea');
  }
  g.markBlocked=doors=>{
    if((g.blocked??[]).join()===doors.join())return;
    g.blocked=doors;kitAppearance(factory,g,g.kitMode);
  };
  kitAppearance(factory,g,'normal');factory.position(g,it);
  return g;
}

export function kitAppearance(factory,g,mode){
  g.kitMode=mode;
  const ghost=g.userData.ghost,inspect=['xray','inspection'].includes(mode);
  let changed=false;
  for(const m of g.children){
    if(!m.userData.modus)continue;
    const {kind,door,variant}=m.userData.modus;
    if(variant){
      const mat=factory.material('body',variant,ghost,inspect);
      if(m.material!==mat||!m.visible)changed=true;
      m.material=mat;m.visible=true;factory.xrayOutline(m,inspect);
      continue;
    }
    const color=kind==='frame'&&g.blocked?.includes(door)?'#ed3228':m.userData.modus.color;
    const key=['ms161',color,kind,ghost,inspect].join('/');
    if(!factory.materials.has(key)){
      const mirror=kind==='mirror',glass=kind==='glass',metal=kind==='frame'||kind==='rail';
      const opacity=ghost?.46:inspect?.26:glass?.36:1;
      const mat=new THREE.MeshStandardMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,
        metalness:mirror?.9:metal?.5:.03,roughness:mirror?.07:glass?.16:metal?.36:.68,side:THREE.DoubleSide});
      // Both the editor and the questionnaire build these very same leaves.
      // Keep glass, profiles, x-ray mode and placement ghosts independent.
      if(kind==='wood'&&!ghost&&!inspect&&usesOakInsert()&&typeof document!=='undefined'){
        const visual=materialVisual(oakInsert);
        Object.assign(mat.userData,{fallbackColor:color,visualSource:visual.source,visualStatus:visual.status,insertArticle:oakInsert.article});
        factory.mapSurface(mat,visual);
      }
      factory.materials.set(key,mat);
    }
    const mat=factory.materials.get(key),visible=mode!=='facadesHidden'||door===-1;
    if(m.material!==mat||m.visible!==visible)changed=true;
    m.material=mat;m.visible=visible;
    factory.xrayOutline(m,inspect);
  }
  return changed;
}
