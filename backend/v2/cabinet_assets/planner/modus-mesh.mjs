import * as THREE from './vendor/three.module.js';
import {msPlan,finishes} from './modus-ms161.mjs';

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
  rect(0,0,17.1,p.B,2,62);
  for(const z of [27,66.1])rect(0,2,z,p.B,4.1,3.2);
  for(const [i,l] of p.leaves.entries()){
    const x=l.x,z=l.lane*39.1+3.35;
    for(const offset of [0,p.W-13])rect(x+offset,15,z,13,p.H,34,'frame',finish,i);
    rect(x+12.5,15,z+6.71,p.cut,51.5,25.5,'frame',finish,i);
    rect(x+12.5,p.H-1,z+6.71,p.cut,16,25.5,'frame',finish,i);
    for(const y of l.dividers)rect(x+12.5,15+y-8,z+7.335,p.cut,16,25.3,'frame',finish,i);
    for(const b of l.pieces){
      const tint={wood:'#b38b60',glass:'#acccce',mirror:'#bdc7d0'}[b.kind];
      rect(x+b.x,15+b.y,z+12.835-b.t/2,b.w,b.h,b.t,b.kind,tint,i);
    }
    for(const side of [-1,1]){
      const key='modus-bottom-roller';
      const geo=factory.acquire(key,()=>new THREE.CylinderGeometry(.013,.013,.008,24).rotateX(Math.PI/2));
      paint(factory.mesh(g,'frame',geo,key,x+(side===-1?42:p.W-42)-p.B/2,19,z+25.2-40,null,ghost),'wheel','#585957',i);
      if(!p.devices.some(d=>d.i===i&&(d.kind==='closer'||d.kind==='plate')&&(d.side===side||d.side===0))){
        rect(x+(side===-1?4:p.W-19),15+p.H,z+5,15,12,24,'wheel','#70716e',i);
      }
    }
    for(const dev of p.devices.filter(d=>d.i===i&&d.kind==='closer')){
      const w=Math.min(160,p.W*.39),left=dev.side===0?(p.W-w)/2:dev.side<0?20:p.W-20-w;
      rect(x+left,15+p.H,z+10,w,12,14,'wheel','#545854',i);
    }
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
    const {kind,door}=m.userData.modus;
    const color=kind==='frame'&&g.blocked?.includes(door)?'#ed3228':m.userData.modus.color;
    const key=['ms161',color,kind,ghost,inspect].join('/');
    if(!factory.materials.has(key)){
      const mirror=kind==='mirror',glass=kind==='glass',metal=kind==='frame'||kind==='rail';
      const opacity=ghost?.46:inspect?.26:glass?.36:1;
      const mat=new THREE.MeshStandardMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,
        metalness:mirror?.9:metal?.5:.03,roughness:mirror?.07:glass?.16:metal?.36:.68,side:THREE.DoubleSide});
      factory.materials.set(key,mat);
    }
    const mat=factory.materials.get(key),visible=mode!=='facadesHidden'||door===-1;
    if(m.material!==mat||m.visible!==visible)changed=true;
    m.material=mat;m.visible=visible;
    factory.xrayOutline(m,inspect);
  }
  return changed;
}
