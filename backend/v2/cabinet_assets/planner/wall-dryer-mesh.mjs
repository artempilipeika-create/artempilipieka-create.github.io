import * as THREE from './vendor/three.module.js';
import {dryerLayout} from './wall-dryer.mjs';

// Each rack is modelled in millimetres around its centre line. The Y datum is
// the fitting datum in the FR3D (the cabinet floor for a framed assembly).
// [plate rack bottom/top, cup rack bottom/top, trays, wire depth, plate pitch]
function dimensions(p){
 switch(p.series){
  case 'MOUNT':return [[33,102],[364,400],[[.2,16]],234,25];
  case 'HUGO':return [[44,96],[307,336],[[24,34]],232,24];
  case 'GRIDLI':return p.profile?[[54,127],[386,411],[[26,42],[352,368]],244,24]:
    [[41,114],[371,396],[[6,22],[337,353]],244,24];
  case 'FOCUS':return [[18,85],[317,361],[[.2,10],[299,309]],248,25];
  case 'NORWIG':return [[47,114],[375,415],[[23,38],[341,355]],244,20];
  default:{
   const bottom=p.holes[0][0],top=p.holes.at(-1)[0];
   return [[top-74,top+12],[bottom-8,bottom+16],[[.2,14]],232,24];
  }
 }
}
const paints={'белый':'#ebeae4','серый':'#a3a6a7','черный':'#303334','графит':'#55585c','инокс':'#bbc4c9'};

// Three shared buffers per assembly, independent of the number of wire loops.
function merged(emit){
 const points=[],normals=[],indices=[];
 function add(shape,x,y,z,rotation){
  if(rotation)shape.applyQuaternion(rotation);
  const a=shape.attributes,index=shape.index.array,base=points.length/3;
  for(let i=0;i<a.position.count;i++){
   points.push((x+a.position.getX(i))*.001,(y+a.position.getY(i))*.001,(z+a.position.getZ(i))*.001);
   normals.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
  }
  for(const n of index)indices.push(base+n);
  shape.dispose();
 }
 const up=new THREE.Vector3(0,1,0);
 function rod(a,b,d=3){
  const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),length=v.length();
  if(!length)return;
  add(new THREE.CylinderGeometry(d/2,d/2,length,8,1,false),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
    new THREE.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 const box=(x,y,z,w,h,d)=>add(new THREE.BoxGeometry(w,h,d),x,y,z);
 emit(rod,box);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 g.setIndex(indices);return g;
}
export function buildDryerMeshes(factory,group,it,ghost){
 const g=it.assistant_carcass;
 if(!g?.spec.kitchenDryer||it.item_id!==g.group_id+':left')return;
 const s=g.spec,{p,front,rear,center,y,offset}=dryerLayout(s),depth=front-rear,span=p.width-2*s.thickness;
 const [plates,cups,trays,rackDepth,pitch]=dimensions(p),half=span/2,end=half-14,z=rackDepth/2;
 const metal=paints[p.finish]??'#c4cbd0';
 function piece(part,color,emit){
  const key=['wall-dryer',p.article,depth,part].join(':');
  const geo=factory.acquire(key,()=>merged(emit));
  const mesh=factory.mesh(group,'drawerMetal',geo,key,offset,y,it.depth/2-s.depth/2+center,null,ghost);
  Object.assign(mesh.userData,{wallDryer:part,article:p.article,dryerColor:color});
  if(part==='racks')mesh.userData.displayRacks=[
    {width:span-30,depth:rackDepth,y:plates[0]+7,upper:false},
    {width:span-30,depth:rackDepth,y:cups[0]+7,upper:true}
  ];
 }
 piece('racks',metal,(rod,box)=>{
  const cross=(h,at,d=4)=>rod([-end,h,at],[end,h,at],d);
  const loop=(x,profile,d=2.6)=>{
   for(let j=1;j<profile.length;j++){
    const [a,b]=profile[j-1],[c,e]=profile[j];
    rod([x,a,b],[x,c,e],d);
   }
  };
  const [lo,hi]=plates,[floor,rim]=cups,drop=lo+5;
  for(const sign of [-1,1]){
   cross(lo+13,sign*z);cross(drop,sign*z*.32);cross(floor+2,sign*z,5);
   cross(rim-2,sign*z);cross(floor+2,sign*z*.38,3);
   loop(sign*end,[[rim-2,-z],[floor+2,-z],[floor+2,z],[rim-2,z]],4);
   loop(sign*end,[[lo+13,-z],[lo+13,z]],5);
  }
  const slots=Math.floor((span-48)/pitch),bars=Math.floor((span-38)/14);
  for(let i=0;i<=slots;i++){
   const x=(i-slots/2)*pitch;
   loop(x,[[lo+13,-z],[hi-8,-.81*z],[hi-2,-.69*z],[hi-2,-.51*z],[drop,-.32*z],
     [drop,.32*z],[hi-2,.51*z],[hi-2,.69*z],[hi-8,.81*z],[lo+13,z]]);
  }
  for(let i=0;i<=bars;i++){
   const x=(i-bars/2)*14;
   loop(x,[[rim-2,-z],[floor+5,-z+5],[floor+5,z-5],[rim-2,z]],2.2);
  }
  for(const [h,dist] of p.holes){
   const at=p.depth/2-dist;
   cross(h,at,6);
   for(const sign of [-1,1])rod([sign*(half-19),h,at],[sign*half,h,at],p.drill[0]===10?16:8);
  }
  if(p.profile)for(const sign of [-1,1])box(0,10.5,sign*(depth/2-9),span-1,21,18);
 });
 piece('mounts',p.drill[0]===10?'#d8dcdd':'#868b8f',(rod,box)=>{
  for(const sign of [-1,1]){
   const x=sign*(half-6);
   if(p.drill[0]===10){
    for(const [h,dist] of p.holes)rod([sign*half,h,p.depth/2-dist],[sign*(half-18),h,p.depth/2-dist],18);
   }else{
    const rows=[p.holes[0][0],p.holes.at(-1)[0]];
    for(const [i,h] of rows.entries()){
     const low=Math.max(0,h-(i?15:16)),height=i&&p.series==='GRIDLI'?54:42;
     box(x,low+height/2,0,12,height,p.depth-14);
     box(sign*(half-15),low+3,0,18,6,p.depth-24);
    }
    if(p.profile)box(x,11,0,12,22,depth);
   }
  }
 });
 piece('trays','#dbe7ea',(rod,box)=>{
  for(const [lo,hi] of trays){
   const w=span-30,d=239;
   box(0,lo+.8,0,w,1.6,d);
   for(const sign of [-1,1]){
    box(0,(lo+hi)/2,sign*(d/2-1),w,hi-lo,2);
    box(sign*(w/2-1),(lo+hi)/2,0,2,hi-lo,d-4);
   }
  }
 });
}
