import * as THREE from './vendor/three.module.js';
import {partitionPlan,partitionShift} from './modus-partition.mjs';
import {kitAppearance} from './modus-mesh.mjs';

function extrude(b){
  const upright=b.axis==='y';
  const rings=b.section.map(loop=>loop.map(([u,v])=>new THREE.Vector2((upright?u:-u)*.001,(upright?-v:v)*.001)));
  const shape=new THREE.Shape(rings[0]);
  shape.holes=rings.slice(1).map(points=>new THREE.Path(points));
  const mesh=new THREE.ExtrudeGeometry(shape,{depth:b.len*.001,bevelEnabled:false,steps:1});
  return upright?mesh.rotateX(-Math.PI/2):mesh.rotateY(Math.PI/2);
}
export function buildPartition(factory,it,ghost){
  const p=partitionPlan(it.width,it.height,it.modus_partition),group=new THREE.Group();
  group.userData={itemId:it.item_id,ghost,visualApproximation:true};
  const metal={A00:'#b8bdbd',A25:'#333435',A26:'#272927',A21:'#b49156'};
  const paint={frame:metal[p.stamp],glass:'#aeced1',mirror:'#b5c2c8',wood:'#b38b60',
    pull:'#242624',wheel:'#555855',roller:'#525555'};
  for(const b of p.parts){
    const {x,y,z,kind,w,h,d,door}=b;
    let m;
    if(b.axis||kind==='roller'){
      const key=['ts',b.sku,b.flip,b.len].join('/');
      const geometry=factory.acquire(key,()=>b.axis?extrude(b):new THREE.CylinderGeometry(.007,.007,.006,24).rotateX(Math.PI/2));
      m=factory.mesh(group,'frame',geometry,key,x-p.B/2+(b.axis?0:w/2),y+(b.axis?0:h/2),z-p.D/2+(b.axis?0:d/2),null,ghost);
    }else{
      m=factory.box(group,kind==='wood'?'front':kind==='glass'?'glass':'frame',w,h,d,x+w/2-p.B/2,y+h/2,z+d/2-p.D/2,null,ghost);
    }
    m.userData.modus={kind,color:metal[b.tone]||paint[kind],door,home:m.position.x};
  }
  group.partitionOpen=progress=>{
    for(const node of group.children){
      const data=node.userData.modus;
      if(data)node.position.x=data.home+.001*partitionShift(p,data.door,progress);
    }
  };
  kitAppearance(factory,group,'normal');
  factory.position(group,it);
  return group;
}
