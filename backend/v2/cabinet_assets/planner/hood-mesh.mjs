import * as THREE from './vendor/three.module.js';
import {planHood,hoodOwners} from './hood-route.mjs';
import {hoodDimensions} from './hood-case.mjs';

// The chase and its cuts are production panels. Display the appliance envelope
// and duct separately so they cannot become extra boards in a cutting list.
export function drawHoodDucts(factory,root,items,room){
 if(!room)return;
 for(const {group_id:id,spec:s} of hoodOwners(items)){
  let m;
  try{m=planHood(items,room,id,s.kitchenVent);}catch{continue;}
  const h=s.kitchenHood,r=h.diameter/2,{z}=hoodDimensions(s);
  const g=new THREE.Group(),start=m.source.base+h.rise,depth=m.source.rear+z;
  g.rotation.y=-m.rotation*Math.PI/180;g.userData={hood:id,visualOnly:true};
  root.add(g);
  const width=h.bay-2*s.thickness-4,length=h.deviceDepth??(s.depth-s.thickness-18);
  factory.box(g,'frame',width,24,length,m.origin,m.source.base+12,m.source.rear+length/2+5);
  factory.box(g,'frame',Math.min(width-20,280),h.rise-24,Math.min(length-12,2*z-8),m.origin,m.source.base+h.rise/2+12,depth);
  const points=[[m.origin,start,depth],[m.origin,m.cy,depth]];
  if(m.selected){
   if(m.end!==m.origin)points.push([m.end,m.cy,depth]);
   if(!m.shaft)points.push([m.end,m.cy,-(m.rotation%180?room.width:room.depth)/2]);
  }
  const rel=points.map(([x,y,z])=>new THREE.Vector3(x-m.origin,y-start,z-depth));
  const key='hood:'+r+':'+JSON.stringify(rel);
  const geo=factory.acquire(key,()=>{
   const curve=new THREE.CurvePath();
   let prev=rel[0];
   for(let i=1;i<rel.length;i++){
    const at=rel[i],next=rel[i+1];
    if(!next){curve.add(new THREE.LineCurve3(prev,at));break;}
    const bend=Math.min(r+4,prev.distanceTo(at)*.95,next.distanceTo(at)/(i+2<rel.length?2:1));
    const a=prev.clone().sub(at).setLength(bend).add(at);
    const b=next.clone().sub(at).setLength(bend).add(at);
    if(prev.distanceTo(a)>.001)curve.add(new THREE.LineCurve3(prev,a));
    curve.add(new THREE.QuadraticBezierCurve3(a,at,b));prev=b;
   }
   return new THREE.TubeGeometry(curve,Math.ceil(curve.getLength()/9),r,48,false).scale(.001,.001,.001);
  });
  factory.mesh(g,'frame',geo,key,m.origin,start,depth,null,false);
 }
}
