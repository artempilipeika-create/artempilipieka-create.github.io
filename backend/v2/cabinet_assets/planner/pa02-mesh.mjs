import {buildContents} from './pa02-fill-mesh.mjs';
import * as THREE from './vendor/three.module.js';
import {paPlan,paPoint,paMetal} from './pa02-plan.mjs';
import {kitAppearance} from './modus-mesh.mjs';

// PA 02 in profile coordinates (mm), outer contour followed by the two cavities.
const section=[[[18.06,0.0],[18.48,0.09],[18.83,0.32],[19.06,0.67],[19.15,1.1],[19.06,1.52],[18.83,1.87],[18.48,2.1],[18.06,2.19],[13.45,2.19],[13.45,6.76],[36.64,6.76],[36.64,2.19],[32.09,2.19],[31.66,2.1],[31.32,1.87],[31.08,1.52],[31.0,1.1],[31.08,0.67],[31.32,0.32],[31.66,0.09],[32.09,0.0],[48.91,0.0],[49.33,0.09],[49.68,0.32],[49.91,0.67],[50.0,1.1],[50.0,5.46],[49.86,5.79],[49.54,5.93],[49.21,5.79],[49.07,5.46],[49.05,4.8],[47.99,4.79],[47.97,5.83],[47.66,6.23],[47.12,6.53],[46.91,6.55],[46.33,6.35],[46.21,6.45],[46.08,7.09],[45.73,7.4],[45.38,7.43],[45.07,7.29],[44.14,7.29],[44.14,17.71],[45.07,17.71],[45.38,17.57],[45.73,17.6],[46.08,17.91],[46.19,18.41],[46.37,18.67],[46.91,18.45],[47.12,18.47],[47.66,18.77],[47.97,19.17],[47.99,20.21],[49.05,20.2],[49.07,19.54],[49.21,19.21],[49.54,19.07],[49.86,19.21],[50.0,19.54],[50.0,23.9],[49.91,24.33],[49.68,24.68],[49.33,24.91],[48.91,25.0],[32.09,25.0],[31.66,24.91],[31.32,24.68],[31.08,24.33],[31.0,23.9],[31.08,23.48],[31.32,23.13],[31.66,22.9],[32.09,22.81],[36.64,22.81],[36.64,18.24],[13.45,18.24],[13.45,22.81],[18.06,22.81],[18.48,22.9],[18.83,23.13],[19.06,23.48],[19.15,23.9],[19.06,24.33],[18.83,24.68],[18.48,24.91],[18.06,25.0],[1.09,25.0],[0.67,24.91],[0.32,24.68],[0.09,24.33],[0.0,23.9],[0.0,1.1],[0.09,0.67],[0.32,0.32],[0.67,0.09],[1.09,0.0]],[[42.72,13.34],[42.78,6.3],[43.15,5.92],[44.84,5.86],[44.94,5.51],[45.15,5.22],[45.45,5.02],[46.66,4.94],[46.82,4.17],[47.17,3.75],[47.66,3.49],[48.21,3.4],[48.21,1.58],[38.27,1.58],[38.27,7.58],[38.21,7.9],[38.03,8.16],[37.78,8.34],[37.46,8.4],[7.42,8.4],[7.42,16.6],[37.46,16.6],[37.78,16.66],[38.03,16.84],[38.21,17.1],[38.27,17.42],[38.27,23.52],[48.21,23.52],[48.21,21.52],[47.71,21.5],[47.28,21.38],[46.95,21.06],[46.75,20.67],[46.66,20.06],[45.45,19.98],[45.15,19.78],[44.94,19.49],[44.84,19.14],[43.15,19.08],[42.78,18.7]],[[5.79,7.58],[5.85,7.26],[6.02,7.0],[6.28,6.83],[6.6,6.76],[11.82,6.76],[11.82,1.58],[1.81,1.58],[1.81,23.52],[11.82,23.52],[11.82,18.24],[6.6,18.24],[6.28,18.17],[6.02,18.0],[5.85,17.74],[5.79,17.42]]];

function profile(length,arm,corner){
  const paths=section.map(loop=>loop.map(([u,v])=>new THREE.Vector2((v-12.5)/1000,((arm?50:25)-u)/1000)));
  const shape=new THREE.Shape(paths[0]);
  shape.holes=paths.slice(1).map(loop=>new THREE.Path(loop));
  const g=new THREE.ExtrudeGeometry(shape,{depth:length/1000,steps:1,bevelEnabled:false});
  if(corner){
    const points=g.attributes.position;
    for(let i=0;i<points.count;i++)if(points.getZ(i)>0)
      points.setZ(i,length/1000+(arm?points.getY(i)-.05:-.025-points.getY(i)));
    g.computeVertexNormals();
  }
  return arm?g:g.rotateX(-Math.PI/2);
}
function transition(){
  const shape=new THREE.Shape([[-10,28],[10,28],[25,84],[-25,84]].map(([z,y])=>new THREE.Vector2(z/1000,y/1000)));
  return new THREE.ExtrudeGeometry(shape,{depth:.025,steps:1,bevelEnabled:false}).translate(0,0,-.0125).rotateY(Math.PI/2);
}
export function buildPA02(factory,it,ghost){
  const p=paPlan(it.width,it.height,it.depth,it.modus_pa02),group=new THREE.Group();
  group.userData={itemId:it.item_id,ghost,visualApproximation:true};
  const color=paMetal[it.modus_pa02.finish];
  for(const post of p.posts){
    const run=p.runs[post.row],yaw=-Math.atan2(run.basis[3],run.basis[2]),axis=run.depth/2;
    const add=(id,make,y,z=axis)=>{
      const key='pa02/'+id,geo=factory.acquire(key,make),at=paPoint(run,post.u,z);
      const m=factory.mesh(group,'frame',geo,key,at.x-p.W/2,y,at.z-p.D/2,null,ghost);
      m.rotation.y=yaw;
      m.userData.modus={kind:'frame',color,door:-1,home:m.position.x};
    };
    const pad=(r,h,y)=>add(['pad',r,h],()=>new THREE.CylinderGeometry(r/1000,r/1000,h/1000,24),y+h/2);
    const block=(h,d,y,z)=>add(['seat',h,d],()=>new THREE.BoxGeometry(.025,h/1000,d/1000),y+h/2,z);
    add(['upright',post.height,p.wall],()=>profile(post.height,false,p.wall),84);
    pad(22,5,0);pad(10,3,5);pad(4,16,8);pad(6,4,24);add('cover',transition,0);
    if(p.wall){
      add(['arm',post.arm],()=>profile(post.arm,true,true),p.H-50,13);
      block(76,3,p.H-76,1.5);block(50,10,p.H-50,8);
    }else if(p.top==='KPP 03'){
      block(10,50,p.H-31,axis);pad(4,15,p.H-21);pad(20,6,p.H-6);
    }else{
      block(10,50,p.H-13,axis);block(3,76,p.H-3,axis);
    }
  }
  buildContents(factory,group,p,color,ghost);
  kitAppearance(factory,group,'normal');
  factory.position(group,it);
  return group;
}
