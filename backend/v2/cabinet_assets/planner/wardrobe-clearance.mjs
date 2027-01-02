import {sinkPlan} from './sink-drawer.mjs';
import {jointPath} from './joint-path.mjs';
import {groupAccess,accessText} from './coupe-access.mjs';
import {slidingLayout,fittingAccess,slidingParts} from './coupe-travel.mjs';
// The drawing, the moving meshes and the clearance test share one hinge pivot.
// All dimensions below are millimetres. Operating poses never alter saved parts.
import * as THREE from './vendor/three.module.js';
import {basketLayout} from './kitchen-baskets.mjs';
import {magicLayout,magicOffset,magicStages} from './kitchen-magic-corner.mjs';
import {frameInfo} from './modus-frame.mjs';
import {hingeFace,frameSolids} from './modus-swing.mjs';
import {featureBox,FEATURES,wallPanels,WALLS,roomDoorPose} from './room-plan.mjs';
import {contourWalls,wallPieces} from './room-contour.mjs';
import aks from './aks-wardrobe.json' with {type:'json'};
import {hingeCatalogue,installedSide,requires86} from './wardrobe-hinge-layout.mjs';
import {doorLabel,doorSide} from './wardrobe-door-layout.mjs';
import {drawerKit,metalTravel} from './workshop-drawer-kits.mjs';
import {isVento,ventoPieces} from './vento-preview.mjs';
import {panelFittings,slidesStraight,fittingCatalogue} from './wardrobe-fittings.mjs';
import {assembledRods,hasRods,rodDatum} from './wardrobe-rods.mjs';
import {installedShelfLevels} from './wardrobe-gola-shelves.mjs';
import {drawerGuide} from './drawer-guides.mjs';

const rad=Math.PI/180,zero=[0,0,0],epsilon=.00001;
export const maxOpening=105; // PRIME by AKS 112595, manufacturer opening angle.
export function slidingKey(item){
 const id=item?.item_id??'';
 if(id.endsWith(':tall-cargo-face'))return 'cargo';
 if(id.includes(':sink-')&&item.assistant_carcass?.spec?.sinkDrawer)return 'basket-1';
 const basket=/:basket-face-([1-3])$/.exec(id);
 if(basket)return 'basket-'+basket[1];
 const drawer=/(?::(hutch))?:drawer-(\d+-\d+)-(?:face|front|rear|bottom|side-left|side-right)$/.exec(id);
 if(!drawer)return null;
 return drawer[1]?'hutch':drawer[2];
}
export const leafKey=it=>it?.assistant_carcass?it.item_id.slice(it.assistant_carcass.group_id.length+1):'';

const mezzSide=it=>/^mezz-door-(?:[12]-)?(left|right)$/.exec(leafKey(it))?.[1];
const lifts=it=>it?.assistant_carcass?.spec?.kitchenModel==='wall-loft'&&doorSide(leafKey(it))||
 mezzSide(it)&&(it.assistant_carcass.spec.liftFront??it.assistant_carcass.spec.surround?.upper)?.opening==='lift';
export const viewingDoor=it=>doorSide(leafKey(it))||mezzSide(it);
export const viewingDoorLabel=it=>it.assistant_carcass?.spec?.kitchenSingle?'Blum '+it.assistant_carcass.spec.kitchenSingle.family+(['HS','HL'].includes(it.assistant_carcass.spec.kitchenSingle.family)?' top':''):it.assistant_carcass?.spec?.kitchenHF?'Blum HF top · складной фасад':mezzSide(it)?'Антресоль · '+(mezzSide(it)==='left'?'левый фасад':'правый фасад'):doorLabel(leafKey(it),it.assistant_carcass?.spec?.front);
export function angleLimit(it){
 const compact=it?.assistant_carcass?.spec?.kitchenSingle?.family;
 if(compact==='HK-XS')return 105;
 if(compact==='HK-S'||compact==='HKi')return 107;
 if(it?.assistant_carcass?.spec?.kitchenHF)return 88;
 const choice=it?.assistant_carcass?.spec?.front?.hinges?.[leafKey(it)];
 if(requires86(choice?.article,choice?.plate))return 86;
 if(choice?.limiter)return 92;
 if(frameInfo(choice?.modusFrame)?.factory)return frameInfo(choice.modusFrame).angle;
 if(it?.blank_front_frame==='Z1')return 95;
 if(mezzSide(it)||lifts(it))return 90;
 if(choice?.special?.reversePlate)return 95;
 if(choice?.special?.glassArticle)return 94;
 if(choice?.special?.kind==='fold')return choice.special.main==='170'?170:155;
 return hingeCatalogue[choice?.article]?.angle??maxOpening;
}
// The return is a rigid leaf rotating about the moving corner of the main leaf.
export function foldPose(main,width,degrees){
 const p=hingePose(main,degrees),sign=leafKey(main).endsWith('-left')?1:-1;
 const hingeX=sign*main.width/2,hingeZ=10,x=sign*10,z=width/2;
 const a=p.a-sign*Math.min(60,Math.max(0,degrees))*rad;
 const c=Math.cos(p.a),s=Math.sin(p.a),u=Math.cos(a),v=Math.sin(a);
 return {a,dx:p.dx+(c-1)*hingeX+s*hingeZ+(u-1)*x+v*z,
  dz:p.dz-s*hingeX+(c-1)*hingeZ-v*x+(u-1)*z};
}
import {singlePose} from './aventos-single.mjs';
export function hingePose(it,degrees,downward=false){
 if(it.assistant_carcass?.spec?.kitchenSingle)return singlePose(it.assistant_carcass.spec,degrees);
 // Optional viewing pose only. No hinge or drilling assembly is inferred.
 if(downward){
  const pitch=degrees*rad,z=it.depth/2;
  return {a:0,pitch,dx:0,dy:z*Math.sin(pitch),dz:z*(1-Math.cos(pitch))};
 }
 const side=mezzSide(it);
 if(it.assistant_carcass?.spec?.kitchenHF){
  // Symmetric bi-fold envelope. Top front pivots about the top edge.
  // Both halves share the same hinge axis at the back of the 4 mm seam.
  const a=-Math.min(88,Math.max(0,degrees))*rad,z=it.depth/2,h=it.height;
  const c=Math.cos(a),s=Math.sin(a),dy=h*(1-c)+z*s,dz=z*(1-c)-h*s;
  if(leafKey(it)==='door-upper-left')return {a:0,dx:0,pitch:a,dy,dz};
  const b=-a*.48,C=Math.cos(b),S=Math.sin(b);
  return {a:0,dx:0,pitch:b,dy:dy+h+4-2*c+z*s-(h+2)*C-z*S,dz:dz-2*s-z*c-(h+2)*S+z*C};
 }
 if(lifts(it)){
  const pitch=-degrees*rad,c=Math.cos(pitch),sn=Math.sin(pitch),z=it.depth/2,h=it.height;
  return {a:0,pitch,dx:0,dy:h*(1-c)+z*sn,dz:z*(1-c)-h*sn};
 }
 const sign=(side||installedSide(it.assistant_carcass?.spec?.front,leafKey(it)))==='left'?-1:1;
 const a=sign*degrees*rad,c=Math.cos(a),s=Math.sin(a);
 const x=sign*(it.width/2-1.5),z=hingeFace(it);
 return {a,dx:x*(1-c)-z*s,dz:z*(1-c)+x*s};
}

const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
const sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rotate=(p,c,s)=>[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c];
const point=(p,c,s,origin)=>add(rotate(p,c,s),origin);
const unitAxes=[[1,0,0],[0,1,0],[0,0,1]];
function projection(points,axis){
 let lo=Infinity,hi=-Infinity;
 for(const p of points){const x=dot(p,axis);lo=Math.min(lo,x);hi=Math.max(hi,x);}
 return [lo,hi];
}
// Continuous separating-axis interval for a convex object translated along v.
// This also detects a drawer passing entirely through a thin, partly open door.
function hitTime(a,b,v){
 let lo=0,hi=1;
 function separate(axis){
  const size=Math.hypot(...axis);if(size<epsilon)return false;
  const tolerance=epsilon*size,[amin,amax]=projection(a.p,axis),[bmin,bmax]=projection(b.p,axis);
  const velocity=dot(v,axis);
  if(Math.abs(velocity)<tolerance){
   if(amax<bmin-tolerance||bmax<amin-tolerance)return true;
   if(amax-amin>tolerance&&bmax-bmin>tolerance&&(amax<=bmin+tolerance||bmax<=amin+tolerance))return true;
   return false;
  }
  let enter=(bmin-amax)/velocity,leave=(bmax-amin)/velocity;
  if(enter>leave)[enter,leave]=[leave,enter];
  lo=Math.max(lo,enter);hi=Math.min(hi,leave);
  return lo>hi+1e-9;
 }
 for(const n of a.normals)if(separate(n))return null;
 for(const n of b.normals)if(separate(n))return null;
 for(const u of a.edges)for(const w of b.edges)if(separate(cross(u,w)))return null;
 if(a.p.length===3&&b.p.length===3){
  // Coplanar triangles also need axes in their plane.
  for(const e of [...a.edges,...b.edges])if(separate(cross(a.normals[0],e)))return null;
 }
 return hi<=epsilon&&dot(v,v)>epsilon?null:lo;
}
function triangle(a,b,c){
 const edges=[sub(b,a),sub(c,b),sub(a,c)],n=cross(edges[0],edges[1]);
 return Math.hypot(...n)>epsilon?{p:[a,b,c],edges,normals:[n]}:null;
}
const frontMeshes=new WeakMap(),mountedMeshes=new WeakMap();
function fronts(group,mounted=false){
 const meshCache=mounted?mountedMeshes:frontMeshes;
 if(!group)return [];
 if(meshCache.has(group))return meshCache.get(group);
 group.updateWorldMatrix(true,true);
 const inverse=group.matrixWorld.clone().invert(),wood=new THREE.Box3(),solids=[];
 group.traverse(m=>{
  if(!m.isMesh)return;
  const hinge=m.userData.hingePart===(mounted?'body':'cup');
  const metal=hinge||!mounted&&m.userData.frontAccessory&&m.userData.article;
  if(!metal&&(mounted||m.userData.role!=='front'))return;
  const transform=inverse.clone().multiply(m.matrixWorld),g=m.geometry;
  if(!g?.attributes?.position)return;
  if(!g.boundingBox)g.computeBoundingBox();
  const rect=g.boundingBox.clone().applyMatrix4(transform);
  if(!metal){wood.union(rect);return;}
  const v=new THREE.Vector3(),attr=g.attributes.position,pts=[];
  for(let i=0;i<attr.count;i++)pts.push(v.fromBufferAttribute(attr,i).applyMatrix4(transform).multiplyScalar(1000).toArray());
  solids.push({lo:rect.min.multiplyScalar(1000).toArray(),hi:rect.max.multiplyScalar(1000).toArray(),
   label:(hinge?'Петля ':'Ручка ')+m.userData.article,vertices:pts,indices:g.index?.array});
 });
 if(!wood.isEmpty())solids.unshift({lo:wood.min.multiplyScalar(1000).toArray(),hi:wood.max.multiplyScalar(1000).toArray()});
 meshCache.set(group,solids);return solids;
}
function placed(name,local,yaw,origin,pitch=0){
 const c=Math.cos(yaw),s=Math.sin(yaw),{lo,hi}=local,p=[];
 const cp=Math.cos(pitch),sp=Math.sin(pitch);
 const tilt=pitch?([x,y,z])=>[x,y*cp-z*sp,y*sp+z*cp]:v=>v;
 for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])p.push(point(tilt([x,y,z]),c,s,origin));
 const axes=unitAxes.map(a=>rotate(tilt(a),c,s)),extent=unitAxes.map(a=>projection(p,a));
 const body={name,p,edges:axes,normals:axes,extent};
 if(local.vertices){
  body.facets=()=>{
   if(body.tris)return body.tris;
   const pts=local.vertices.map(v=>point(tilt(v),c,s,origin)),idx=local.indices,n=idx?.length??pts.length;
   const tris=[];for(let i=0;i<n;i+=3){const t=triangle(pts[idx?.[i]??i],pts[idx?.[i+1]??i+1],pts[idx?.[i+2]??i+2]);if(t)tris.push(t);}
   body.tris=tris;return tris;
  };
 }
 return body;
}
// Clip in three dimensions so that curved or asymmetric handles mark the
// actual metal contact. An empty space inside the handle is valid clearance.
function clip(poly,normal,bound,sign){
 const result=[],tol=epsilon*Math.hypot(...normal);
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],dp=sign*(dot(normal,p)-bound),dq=sign*(dot(normal,q)-bound);
  if(dp>=-tol)result.push(p);
  if(dp*dq<0)result.push(add(p,sub(q,p),dp/(dp-dq)));
 }
 return result;
}
const average=poly=>poly.reduce((sum,p)=>add(sum,p,1/poly.length),zero);
function facetContact(a,b,v,t){
 const movingTriangle=a.p.length===3,movable=movingTriangle?a:b,other=movingTriangle?b:a;
 let poly=movable.p.map(p=>movingTriangle?add(p,v,t):p);
 const points=other.p.map(p=>movingTriangle?p:add(p,v,t));
 if(points.length===3){
  const n=other.normals[0],level=dot(n,points[0]);
  poly=clip(clip(poly,n,level,1),n,level,-1);
  for(let i=0;i<3;i++){
   const normal=cross(n,other.edges[i]);
   poly=clip(poly,normal,dot(normal,points[i]),Math.sign(dot(normal,sub(points[(i+2)%3],points[i]))));
  }
 }else for(const n of other.normals){
  const [lo,hi]=projection(points,n);poly=clip(clip(poly,n,lo,1),n,hi,-1);
 }
 return poly.length?average(poly):null;
}
function meet(a,b,v){
 for(let i=0;i<3;i++){
  const [lo,hi]=a.extent[i],[otherLow,otherHigh]=b.extent[i];
  if(hi+Math.max(v[i],0)<otherLow-epsilon||lo+Math.min(v[i],0)>otherHigh+epsilon)return null;
 }
 const broad=hitTime(a,b,v);if(broad===null)return null;
 let time=Infinity,facetA,facetB;
 if(!a.facets&&!b.facets)time=broad;
 else{
  const aa=a.facets?a.facets():[a],bb=b.facets?b.facets():[b];
  for(const u of aa){
   if(aa.length>1&&bb.length>1&&hitTime(u,b,v)===null)continue;
   for(const w of bb){
    const t=hitTime(u,w,v);
    if(t!==null&&t<time){time=t;facetA=u;facetB=w;}
    if(time===0)break;
   }
   if(time===0)break;
  }
 }
 if(!Number.isFinite(time))return null;
 if(facetA){
  const p=facetContact(facetA,facetB,v,time);
  if(p)return {time,point:p,moving:a.name,obstacle:b.name};
 }
 // Clip the two oriented rectangles in plan. The marker sits in their shared
 // contact area, including at a room corner or along a rotated drawer edge.
 const corners=body=>[body.p[0],body.p[1],body.p[5],body.p[4]];
 let poly=corners(a).map(p=>add(p,v,time));
 for(const normal of [b.normals[0],b.normals[2]]){
  const [low,high]=projection(b.p,normal);
  poly=clip(clip(poly,normal,low,1),normal,high,-1);
 }
 const [ay,by]=[projection(a.p,unitAxes[1]),projection(b.p,unitAxes[1])];
 const center=poly.length?average(poly):add(a.p[0],v,time);
 center[1]=(Math.max(ay[0],by[0])+Math.min(ay[1],by[1]))/2;
 return {time,point:center,moving:a.name,obstacle:b.name};
}
function shapes(it,angle=0,slide=0,group,frame,downward=false){
 const door=viewingDoor(it),base=-(it.rotation||0)*rad;
 const pose=door?hingePose(it,angle,downward):{a:0,dx:0,dz:0};
 const origin=point([pose.dx,pose.dy??0,pose.dz+slide],Math.cos(base),Math.sin(base),[it.x,it.elevation_mm??0,it.z]);
 const drawer=slidingKey(it);
 const name=door?viewingDoorLabel(it):drawer==='hutch'?'Шуфляда над столешницей':
  drawer?.startsWith('basket-')?'Корзина '+drawer.slice(7):drawer&&drawer!=='cargo'?'Шуфляда '+(Number(drawer.split('-')[1])+1):it.name||'Соседний корпус';
 // Use the same physical pieces before and after the WebGL mesh is loaded.
 // Hinge arms and plates have their own mounting/clearance checks.
 const local=frame??(it.blank_axis==='front'?fronts(group):[]);
 const stock={lo:[-it.width/2,0,-it.depth/2],hi:[it.width/2,it.height,it.depth/2]};
 return (local.length&&local.some(p=>!p.vertices)?local:[stock,...local]).map(part=>({
  ...placed(part.label||name,part,base+pose.a,origin,pose.pitch),itemId:it.item_id
 }));
}
function roomSolids(room,installation){
 const solids=[];if(!room?.width||!room.depth||!room.height)return solids;
 if(installation){
  const W=room.width/2,D=room.depth/2,H=room.height;
  solids.push(placed('Потолок',{lo:[-W,H,-D],hi:[W,H+5000,D]},0,zero));
 }
 for(const f of room.features??[])if(f.kind==='door'&&f.door_leaf){
  const {width:w,height:h,thickness:d,yaw,x,y,z}=roomDoorPose(f,room);
  solids.push(placed((f.label||'Межкомнатная дверь')+' · '+f.door_leaf.angle+'°',
    {lo:[-w/2,-h/2,-d/2],hi:[w/2,h/2,d/2]},yaw,[x,y,z]));
 }
 if(room.measurements?.contour){
  for(const edge of contourWalls(room)){
   const {wall,dx,dz,length,x,z}=edge;
   for(const p of wallPieces(edge,wall?wallPanels(room,wall):[],room)){
    const u=p.offset-length/2;
    solids.push(placed(wall?'Стена '+WALLS[wall]:'Стена № '+(edge.i+1),
      {lo:[u,p.elevation,-1],hi:[u+p.width,p.elevation+p.height,0]},-Math.atan2(dz,dx),[x,0,z]));
   }
  }
  return solids;
 }
 for(const wall of Object.keys(WALLS))for(const p of wallPanels(room,wall)){
  const xwall=wall==='b'||wall==='d',sign=wall==='a'||wall==='d'?-1:1;
  const wallAxis=(xwall?room.width:room.depth)*sign/2;
  const along=p.offset-(xwall?room.depth:room.width)/2;
  // Continue the solid outside the room. A leaf cannot tunnel through a thin
  // plane at the end of its swing. Wall cutouts retain their measured heights.
  const near=Math.min(wallAxis,wallAxis+10000*sign),far=Math.max(wallAxis,wallAxis+10000*sign);
  const lo=xwall?[near,p.elevation,along]:[along,p.elevation,near];
  const hi=xwall?[far,p.elevation+p.height,along+p.width]:[along+p.width,p.elevation+p.height,far];
  solids.push(placed('Стена '+WALLS[wall],{lo,hi},0,zero));
 }
 return solids;
}
export function contactAdvice(contact,drawer){
 if(!contact)return '';
 const label=String(contact.obstacle??'').toLocaleLowerCase('ru');
 if(label.includes('пантограф'))return ' Сначала поднимите пантограф или измените его отступ в нише.';
 if(label.includes('ручк'))return ' Проверьте выступ и положение ручки. Попробуйте изменить угол соседней двери.';
 if(/петл|планка петли/.test(label))return ' Проверьте ось петли и направляющей, ширину проставки и зазор над фасадом.';
 if(/перегород|стойк|боковин|простав/.test(label))return ' Проверьте ширину ниши, боковые зазоры и проставку со стороны петель.';
 if(/шуфляд|ящик/.test(label))return ' Задвиньте соседнюю шуфляду или проверьте высоту и зазор фасадов.';
 if(/стен|потолок|закладн/.test(label))return ' Проверьте монтажный зазор и положение шкафа в помещении.';
 return drawer?' Попробуйте увеличить угол двери и проверьте боковые зазоры.':' Уменьшите угол или закройте соседний фасад.';
}

export function drawerStroke(items,id,key){
 if(key==='magic')return magicStages[0];
 if(key?.startsWith('inner-basket-')){
  const spec=items.find(it=>it.item_id===id+':bottom')?.assistant_carcass?.spec;
  return spec?.kitchenBasket?.article==='115611'&&Number(key.slice(13))<=spec.kitchenBasket.count?Math.min(400,spec.depth-30):0;
 }
 if(key?.startsWith('basket-')){
  const face=items.find(it=>it.item_id===id+':basket-face-'+key.slice(7));
  if(!face)return 0;
  const s=face.assistant_carcass.spec;
  if(s.sinkDrawer)return sinkPlan(s).nl;
  return Math.min(s.kitchenBasket.article.startsWith('12284')?440:400,s.depth-30);
 }
 if(key==='cargo'){
  const cargo=items.find(it=>it.item_id===id+':tall-cargo-face');
  return cargo?Math.min(500,cargo.assistant_carcass.spec.depth-30):0;
 }
 if(key==='hutch')return items.find(it=>it.item_id===id+':hutch:drawer-0-0-side-left')?.depth??0;
 if(/^0-[01]$/.test(key)){
  const s=items.find(it=>it.item_id===id+':drawer-'+key+'-face')?.assistant_carcass?.spec;
  if(s?.drawerBanks?.[0]?.faces?.[Number(key.at(-1))]?.dryer)return Math.min(400,s.depth-30);
 }
 const floor=items.find(it=>it.item_id===id+':drawer-'+key+'-bottom');
 if(floor?.drawer_kit){
  const {system,depth,height}=floor.drawer_kit;
  const length=drawerKit(system,depth,height).kit?.length??0;
  // Partial-extension preview only. Never shorten the stock or mounting depth.
  return /^(blum-tandem-55[01]|mb-)/.test(system)?length*.75:length;
 }
 const side=items.find(it=>it.assistant_carcass?.group_id===id&&it.item_id===id+':drawer-'+key+'-side-left');
 if(!side)return 0;
 // The enumerated PRIME rails are full extension. Unspecified old assemblies
 // keep their historical display travel; their hardware cannot be identified.
 const [slot,index]=key.split('-');
 if(drawerGuide(side.assistant_carcass.spec?.drawerBanks?.[Number(slot)],index)?.railFamily==='concealed')return side.depth+10;
 return aks.rails[side.depth]&&side.assistant_carcass.spec?.drawerBanks?.[Number(key.split('-')[0])]?side.depth:side.depth*.82;
}

// List only independent motions with a known axis or user-entered stroke.
// Hidden paired fronts, special kitchens and sliding tracks retain their
// own sequencing and remain available through the normal controls.
export function jointOptions(items,motion){
 const own=items.filter(it=>it.assistant_carcass?.group_id===motion.id);
 const spec=own[0]?.assistant_carcass?.spec;
 if(!spec||spec.coupeMS161||spec.kitchenModel||spec.workshop?.magicCorner||spec.kitchenBasket||spec.sinkDrawer)return [];
 const rows=[];
 const add=(kind,key,label,start,end)=>rows.push({kind,key,label,start,end,token:kind+':'+key});
 for(const it of own.filter(viewingDoor)){
  const key=it.item_id,current=motion.degrees(key);
  if(motion.downward?.has(key)||spec.front?.hinges?.[leafKey(it)]?.special?.kind==='fold')continue;
  const limit=lifts(it)?(spec.liftFront??spec.surround?.upper)?.liftAngle??90:angleLimit(it);
  add('door',key,viewingDoorLabel(it)+(current?' · закрыть':' · открыть'),current,current?0:limit);
 }
 for(const it of own){
  const key=slidingKey(it);
  if(!key||!/^\d+-\d+$/.test(key)||!it.item_id.endsWith('-face'))continue;
  const [slot,index]=key.split('-').map(Number),bank=spec.drawerBanks?.[slot];
  if(!bank||bank.hidden)continue;
  const side=own.find(p=>p.item_id===motion.id+':drawer-'+key+'-side-left');
  const kit=own.find(p=>p.item_id===motion.id+':drawer-'+key+'-bottom')?.drawer_kit;
  if(!kit&&(!side||!aks.rails[side.depth]&&drawerGuide(bank,index)?.railFamily!=='concealed'))continue;
  const travel=drawerStroke(own,motion.id,key);
  if(travel>0)add('drawer',key,'Шуфляда '+(index+1)+' · блок '+(slot+1),0,travel);
 }
 for(const [i,f] of (spec.fittings??[]).entries()){
  const p=fittingCatalogue[f.variant];
  if(!p)continue;
  const name='№ '+(i+1)+' · AKS '+p.article;
  if(isVento(f))add('vento',f.id,'VENTO '+name,0,90);
  else if(slidesStraight(p)&&Number.isInteger(f.travelMm)&&f.travelMm>0)add('pullout',f.id,'Выдвижение '+name,0,f.travelMm);
 }
 return rows;
}

export function clearanceSession(items,entries,room,motion){
 const held=it=>motion.pinned?.get(it.assistant_carcass?.group_id);
 const audit=motion.audit||Boolean(motion.pinned);
 const group=it=>entries?.get(it.item_id)?.group;
 const own=it=>it.assistant_carcass?.group_id===motion.id;
 const leaves=items.filter(viewingDoor);
 const trims=items.filter(it=>leafKey(it).startsWith('trim-')).flatMap(it=>shapes(it));
 const returns=new Map(items.filter(p=>p.item_id.includes(':fold-return-door-')).map(p=>[p.item_id.replace(':fold-return-',':'),p]));
 const frames=new Map();
 for(const it of leaves)if(frameInfo(it.blank_front_frame)){
  try{frames.set(it,frameSolids(it));}
  catch{ /* invalid drafts use the stock envelope until the geometry is corrected */ }
 }
 const downward=it=>(own(it)?motion:held(it))?.downward?.has(it.item_id);
 function movingLeaf(it,angle){
  const parts=shapes(it,angle,0,group(it),frames.get(it),downward(it)),second=returns.get(it.item_id);
  if(second){
   const pose=foldPose(it,second.depth,angle),base=-(it.rotation||0)*rad;
   const origin=point([pose.dx,0,pose.dz],Math.cos(base),Math.sin(base),[second.x,second.elevation_mm,second.z]);
   parts.push(placed('Складной фасад · вторая створка',{lo:[-9,0,-second.depth/2],hi:[9,second.height,second.depth/2]},base+pose.a,origin));
  }
  return parts;
 }
 const sameHF=(a,b)=>a?.assistant_carcass?.spec?.kitchenHF&&a.assistant_carcass.group_id===b?.assistant_carcass?.group_id;
 const doors=(except,skip)=>leaves.filter(it=>it!==except&&!sameHF(except,it)&&!skip?.has('door:'+it.item_id)).flatMap(it=>movingLeaf(it,own(it)?motion.degrees(it.item_id):held(it)?.degrees(it.item_id)??0));
 // Other cabinets may use integrated fronts, rather than individual door blanks.
 const neighboring=items.filter(it=>it.module_type!=='blank'&&!own(it)&&!it.assistant_carcass&&it.width&&it.depth&&it.height);
 const walls=roomSolids(room,audit||Boolean(motion.pinned)||leaves.some(lifts));
 const fixedForFrames=[];
 if(frames.size||audit){
  for(const it of items){
   if(viewingDoor(it)||leafKey(it).startsWith('trim-')||slidingKey(it)||neighboring.includes(it))continue;
   if(![it.width,it.height,it.depth].every(n=>n>0))continue;
   for(const body of shapes(it)){
    body.name=own(it)?'Наполнение · '+it.name:(it.assistant_carcass?.name||'Соседний модуль')+' · '+it.name;
    if(!own(it)||frames.size)fixedForFrames.push({...body,internal:own(it)});
   }
  }
  for(const f of room?.features??[]){
   if(!(f.projection>0)||['window','door'].includes(f.kind))continue;
   const b=featureBox(f,room);
   fixedForFrames.push(placed(f.label||FEATURES[f.kind]?.[0]||'Выступ',
    {lo:[-b.w/2,-b.h/2,-b.d/2],hi:[b.w/2,b.h/2,b.d/2]},0,[b.x,b.y,b.z]));
  }
  for(const b of motion.externalPulls??[])fixedForFrames.push({...placed(b.name,
   {lo:[b.minX,b.minY,b.minZ],hi:[b.maxX,b.maxY,b.maxZ]},0,zero),itemId:b.id});
 }
 // A full check also sweeps the moving fronts against fixed cabinets,
 // handles and measured projections outside the group being edited.
 const external=audit?fixedForFrames.filter(p=>!p.internal):[];
 const metal=new Map();
 for(const it of items)if(it.drawer_kit){
  const box=metalTravel(it);
  if(box)metal.set(it,box);
 }
 function movableShapes(it,slide=0){
  const box=metal.get(it);
  if(!box)return shapes(it,0,slide,group(it));
  const yaw=-(it.rotation||0)*rad;
  const origin=point([box.x,box.low,box.front+slide],Math.cos(yaw),Math.sin(yaw),zero);
  return [placed(it.name,{lo:[-box.width/2,0,-box.length],hi:[box.width/2,box.high-box.low,0]},yaw,origin)];
 }
 const faces=items.filter(it=>slidingKey(it)&&(metal.has(it)||it.item_id.endsWith('-face')||it.item_id.includes(':basket-face-')));
 function heldDistance(it){
  const view=held(it),key=slidingKey(it);
  if(!view||!key)return 0;
  if(view.joint)return view.jointTravel(key);
  const fraction=view.shown===key?view.extension:key==='0-2'?view.innerExtension:0;
  return fraction?drawerStroke(items,view.id,key)*fraction:0;
 }
 const adjacentSlides=audit?items.filter(it=>!own(it)&&!viewingDoor(it)&&slidingKey(it))
  .flatMap(it=>movableShapes(it,heldDistance(it))):[];
 const outsideDrawers=audit?[...external,...adjacentSlides,...neighboring.flatMap(it=>shapes(it)),
  ...items.filter(it=>!own(it)&&leafKey(it).startsWith('trim-')).flatMap(it=>shapes(it))]:[];
 function first(movable,obstacles,v){
  let result=null;
  for(const a of movable)for(const b of obstacles){
   const h=meet(a,b,v);if(h&&(!result||h.time<result.time))result=b.itemId?{...h,targetId:b.itemId}:h;
   if(result?.time===0)return result;
  }
  return result;
 }
 function drawerPieces(key,slide){
  return items.filter(it=>own(it)&&slidingKey(it)===key).flatMap(it=>movableShapes(it,slide));
 }
 // Keep the preview in the actual installed cabinet coordinate system. Check
 // doors, drawers, niche boards, neighbouring cabinets, room and other lifts.
 const installedFittings=[],fittingErrors=[],rails=[];
 function fittingBase(top){
  return [top.x,top.elevation_mm-top.assistant_carcass.spec.height+(top.height??top.assistant_carcass.spec.thickness),top.z];
 }
 function trialRelativeToRoof(top,f){
  const {x,z}=rodDatum(top,{fitting:true});
  return !x&&!z?f:{...f,box:f.box.map(([a,b,c])=>[a-x,b,c-z])};
 }
 function fittingBox(top,f,travel=0){
  const [lo,end]=f.box,hi=[...end];hi[2]+=travel;
  return {...placed(f.p.name,{lo,hi},-(top.rotation||0)*rad,fittingBase(top)),itemId:top.item_id};
 }
 for(const top of items){
  const spec=top.assistant_carcass?.spec;
  if(!top.item_id.endsWith(':top')||!spec)continue;
  const yaw=-(top.rotation||0)*rad,c=Math.cos(yaw),s=Math.sin(yaw);
  const base=fittingBase(top);
  if(hasRods(spec))try{
   const levels=installedShelfLevels(items,top.assistant_carcass.group_id);
   for(const r of assembledRods(spec,levels)){
    const {x,z}=rodDatum(top,{upper:r.upper}),axis=point([-x,0,-z],c,s,base);
    const [below,above,back,front]=r.product.bounds;
    rails.push({...placed('Штанга AKS '+r.article,{lo:[r.left,r.y+below,r.z+back],
     hi:[r.left+r.width,r.y+above,r.z+front]},yaw,axis),itemId:top.item_id});
   }
  }catch(error){fittingErrors.push(error);}
  if(!spec.fittings?.length)continue;
  let fittings;
  try{fittings=panelFittings(top,items);}catch(error){
   // An incompatible saved fitting must not disable the door and drawer views
   // of the other cabinets. Reject the uncertain pantograph test separately.
   fittingErrors.push(error);continue;
  }
  for(const f of fittings){
   const view=own(top)?motion:held(top);
   const state=isVento(f)?view?.vento?.get(f.id):null;
   const pull=view?.pullouts?.get(f.id),travel=Math.max(pull?.target??0,pull?.current??0);
   const pose=angle=>ventoPieces(f,angle).map(piece=>placed('Пантограф VENTO '+f.p.article,
     piece,yaw,point(piece.origin,c,s,base),piece.pitch));
   const stock=fittingBox(top,f,travel);
   installedFittings.push({top,f,pose,state,stock,travel});
  }
 }
 const lowered=installedFittings.flatMap(row=>row.state?.target?row.pose(row.state.target):row.travel?[row.stock]:[]);
 const sliding=new Map(),parked=[];
 function layoutFor(top){
  if(!sliding.has(top))sliding.set(top,slidingLayout(top));
  return sliding.get(top);
 }
 function slidingShapes(layout,shift){
  const {top,plan}=layout,yaw=-(top.rotation||0)*rad;
  const origin=[top.x,top.elevation_mm-plan.T,top.z];
  return slidingParts(layout,shift).map(p=>({...placed(p.name,p,yaw,origin),door:p.i,itemId:top.item_id}));
 }
 // The top panel is the host, not the sliding front. Include the real door
 // positions of adjacent cabinets, including a parked open preview.
 if(audit)for(const it of items){
  if(own(it)||!it.item_id.endsWith(':top')||!it.assistant_carcass?.spec?.coupeMS161)continue;
  try{parked.push(...slidingShapes(layoutFor(it),held(it)?.coupePose));}
  catch(error){fittingErrors.push(error);}
 }
 function parkedOpening(top,fit,target=null){
  if(!top.assistant_carcass.spec.coupeMS161)return {panels:parked};
  const layout=layoutFor(top),row=target??fittingAccess(layout,fit);
  const yaw=-(top.rotation||0)*rad;
  const obstacles=[...walls,...outsideDrawers,...doors(),...parked,...lowered];
  let stop=null,door;
  // Both tracks move by the same fraction, preserving order and user stops.
  // Sweep each moving component against objects outside the cabinet before
  // releasing the selected fitting or drawer.
  for(const piece of slidingShapes(layout,[])){
   const dx=row.shift[piece.door];
   if(!dx)continue;
   const hit=first([piece],obstacles,rotate([dx,0,0],Math.cos(yaw),Math.sin(yaw)));
   if(hit&&(!stop||hit.time<stop.time)){stop=hit;door=piece.door;}
  }
  if(stop){
   const interrupted={...row,interrupted:true,status:'error',contacts:[{i:door}],shift:row.shift.map(x=>x*stop.time)};
   return {panels:parked,coupeTarget:interrupted,blocked:{...stop,time:0}};
  }
  return {panels:[...parked,...slidingShapes(layout,row.shift)],coupeTarget:row};
 }
 // One conservative straight-line envelope, directly in the cabinet's
 // installed axes. A stroke is never inferred from the closed model depth.
 function pullout(candidate){
  if(fittingErrors.length)throw Error('Проверьте установку механизмов. '+fittingErrors[0].message);
  const id=typeof candidate==='string'?candidate:candidate?.id;
  const top=items.find(it=>own(it)&&it.item_id===motion.id+':top');
  const f=typeof candidate==='string'?installedFittings.find(row=>row.top===top&&row.f.id===id)?.f:candidate;
  if(!top||!f?.p||!slidesStraight(f.p))throw Error('Выберите установленный выдвижной механизм.');
  return sweepStroke(top,typeof candidate==='string'?f:trialRelativeToRoof(top,f));
 }
 // Trial geometry only. Do not assign a catalogue variant or a production ID.
 function trialStroke(box,travelMm){
  if(fittingErrors.length)throw Error('Проверьте установку механизмов. '+fittingErrors[0].message);
  const top=items.find(it=>own(it)&&it.item_id===motion.id+':top');
  if(!top||!Array.isArray(box)||box.length!==2||!box.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||
   !box[1].every((v,k)=>v>box[0][k]))throw Error('Проверьте габариты модели в нише.');
  const {stroke,travel,contact,coupeTarget}=sweepStroke(top,trialRelativeToRoof(top,{p:{name:'Примерка фурнитуры'},box,travelMm}));
  return {stroke,travel,contact,coupeTarget};
 }
 function sweepStroke(top,f,skip){
  const id=f.id;
  const stroke=f.travelMm;
  if(!Number.isInteger(stroke)||stroke<1||stroke>3000)throw Error('Задайте ход по паспорту в настройках механизма.');
  const {panels,coupeTarget,blocked}=parkedOpening(top,f);
  if(blocked)return {fit:f,stroke,travel:0,contact:blocked,coupeTarget};
  const obstacles=[...doors(null,skip),...trims,...walls,...rails,...panels];
  for(const it of items){
   if(viewingDoor(it)||leafKey(it).startsWith('trim-')||![it.width,it.height,it.depth].every(n=>n>0))continue;
   if(own(it)&&skip?.has('drawer:'+slidingKey(it)))continue;
   const key=slidingKey(it),fraction=key===motion.shown?motion.extension:key==='0-2'?motion.innerExtension:0;
   const slide=!own(it)?heldDistance(it):key&&fraction?drawerStroke(items,motion.id,key)*fraction:0;
   obstacles.push(...movableShapes(it,slide));
   if(it.blank_axis==='side')for(const p of fronts(group(it),true)){
    obstacles.push({...placed(p.label,p,-(it.rotation||0)*rad,[it.x,it.elevation_mm,it.z]),itemId:it.item_id});
   }
  }
  for(const row of installedFittings)if(row.top!==top||row.f.id!==id&&!skip?.has('vento:'+row.f.id))
   obstacles.push(...(row.state?.target?row.pose(row.state.target):[row.stock]));
  for(const feature of room?.features??[])if(feature.projection>0&&!['window','door'].includes(feature.kind)){
   const b=featureBox(feature,room);
   obstacles.push(placed(feature.label||FEATURES[feature.kind]?.[0]||'Выступ',{lo:[-b.w/2,-b.h/2,-b.d/2],hi:[b.w/2,b.h/2,b.d/2]},0,[b.x,b.y,b.z]));
  }
  for(const b of motion.externalPulls??[])obstacles.push({...placed(b.name,
    {lo:[b.minX,b.minY,b.minZ],hi:[b.maxX,b.maxY,b.maxZ]},0,zero),itemId:b.id});
  const yaw=-(top.rotation||0)*rad;
  const hit=first([fittingBox(top,f)],obstacles,rotate([0,0,stroke],Math.cos(yaw),Math.sin(yaw)));
  const travel=hit?Math.max(0,Math.floor(stroke*hit.time*10+1e-7)/10):stroke;
  return {fit:f,stroke,travel,contact:hit,coupeTarget};
 }
 function vento(id,from,to,skip){
  if(fittingErrors.length)throw Error('Проверьте установку механизмов. '+fittingErrors[0].message);
  const model=installedFittings.find(v=>v.f.id===id&&own(v.top)&&isVento(v.f));
  if(!model||![from,to].every(n=>Number.isFinite(n)&&n>=0&&n<=90))throw Error('Для проверки выберите установленный пантограф VENTO и угол до 90°.');
  const {panels,coupeTarget,blocked}=parkedOpening(model.top,model.f);
  if(blocked)return {degrees:from,contact:blocked,coupeTarget};
  const obstacles=[...doors(null,skip),...trims,...walls,...rails,...panels];
  for(const it of items){
   if(viewingDoor(it)||leafKey(it).startsWith('trim-')||![it.width,it.height,it.depth].every(n=>n>0))continue;
   if(own(it)&&skip?.has('drawer:'+slidingKey(it)))continue;
   const key=slidingKey(it),slide=!own(it)?heldDistance(it):key&&key===motion.shown?drawerStroke(items,motion.id,key)*motion.extension:0;
   obstacles.push(...movableShapes(it,slide));
  }
  for(const row of installedFittings)if(row!==model&&(!own(row.top)||!skip?.has('vento:'+row.f.id)))obstacles.push(...(row.state?.target?row.pose(row.state.target):[row.stock]));
  for(const b of motion.externalPulls??[])obstacles.push({...placed(b.name,
    {lo:[b.minX,b.minY,b.minZ],hi:[b.maxX,b.maxY,b.maxZ]},0,zero),itemId:b.id});
  for(const f of room?.features??[])if(f.projection>0&&!['window','door'].includes(f.kind)){
   const b=featureBox(f,room);
   obstacles.push(placed(f.label||FEATURES[f.kind]?.[0]||'Выступ',{lo:[-b.w/2,-b.h/2,-b.d/2],hi:[b.w/2,b.h/2,b.d/2]},0,[b.x,b.y,b.z]));
  }
  obstacles.push(placed('Пол',{lo:[-30000,-2000,-30000],hi:[30000,0,30000]},0,zero));
  let clear=from;
  const steps=Math.max(1,Math.ceil(Math.abs(to-from)*10));
  for(let i=0;i<=steps;i++){
   const degrees=from+(to-from)*i/steps,contact=first(model.pose(degrees),obstacles,zero);
   if(contact)return {degrees:clear,contact,coupeTarget};
   clear=degrees;
  }
  return {degrees:to,contact:null,coupeTarget};
 }
 // Sweep the actual four basket envelopes and their frames. Use the same
 // piecewise path as WardrobeMotion, including the transverse middle stage.
 function magicTravel(){
  const bottom=items.find(it=>own(it)&&it.item_id===motion.id+':bottom');
  const kit=bottom&&magicLayout(bottom.assistant_carcass.spec);
  if(!kit)return {time:0,obstacle:'Не найдено основание механизма'};
  const yaw=-(bottom.rotation||0)*rad,c=Math.cos(yaw),s=Math.sin(yaw);
  const pivot=point([kit.x,bottom.height-.096,bottom.depth/2],c,s,[bottom.x,bottom.elevation_mm,bottom.z]);
  const stock=items.filter(it=>!viewingDoor(it)&&it.width&&it.height&&it.depth&&
   (!own(it)||/:(left|right|corner-.*)$/.test(it.item_id)));
  const obstacles=[...walls,...doors(),...external,...stock.flatMap(it=>shapes(it,0,heldDistance(it),group(it)))];
  const parts=[...kit.variant.baskets,...kit.variant.frames];
  for(let stage=0;stage<3;stage++){
   let stop=null;
   for(const role of ['near','far']){
    const a=magicOffset(role,kit.sign,stage/3),b=magicOffset(role,kit.sign,(stage+1)/3);
    if(a.x===b.x&&a.z===b.z)continue;
    const origin=point([a.x,0,a.z],c,s,pivot);
    const moving=parts.filter(([r])=>r===role).map(([,lo,hi])=>placed(kit.p.series,{lo,hi},yaw,origin));
    const hit=first(moving,obstacles,rotate([b.x-a.x,0,b.z-a.z],c,s));
    if(hit&&(!stop||hit.time<stop.time))stop=hit;
   }
   if(stop)return {...stop,time:(stage+stop.time)/3};
  }
  return null;
 }
 function drawer(key,skip){
  if(key==='magic')return magicTravel();
  if(key.startsWith('inner-basket-')){
   const bottom=items.find(it=>own(it)&&leafKey(it)==='bottom');
   if(!bottom)throw Error('Для проверки корзины нужно дно.');
   const s=bottom.assistant_carcass.spec;
   const box=basketLayout(s)[Number(key.slice(13))-1];
   if(!box||box.p.attached)throw Error('Проверьте тип внутренней корзины.');
   const yaw=-(bottom.rotation||0)*rad,c=Math.cos(yaw),sn=Math.sin(yaw);
   const origin=point([box.x,box.y,box.z],c,sn,[bottom.x,bottom.elevation_mm,bottom.z]);
   const [lo,hi]=box.p.bounds;
   return first([placed('Внутренняя корзина', {lo,hi},yaw,origin)],[...doors(),...walls,...external,...adjacentSlides,...neighboring.flatMap(it=>shapes(it))],
    rotate([0,0,drawerStroke(items,motion.id,key)],c,sn));
  }
  if(key==='0-2'&&motion.hostKey){
   const stop=drawer(motion.hostKey);
   motion.hostLimit=stop?.time??1;
   const outside=drawerStroke(items,motion.id,motion.hostKey)*motion.hostLimit;
   const inside=drawerStroke(items,motion.id,key);
   return outside<inside?{time:outside/inside,obstacle:stop?.obstacle??'Наружный фасад'}:null;
  }
  const face=items.find(it=>own(it)&&((key==='cargo'||key==='hutch')&&slidingKey(it)===key||it.item_id.endsWith(':drawer-'+key+'-face')||key.startsWith('basket-')&&slidingKey(it)===key))
    ??items.find(it=>own(it)&&metal.has(it)&&slidingKey(it)===key);
  if(!face)return null;
  const travel=drawerStroke(items,motion.id,key),yaw=-(face.rotation||0)*rad;
  let blocked=null;
  if(face.assistant_carcass?.spec?.coupeMS161){
   const row=groupAccess(items.filter(own)).find(r=>r.key===key);
   if(!row)throw Error('Не удалось проверить шуфляду купе Modus.');
   const top=items.find(it=>own(it)&&it.item_id.endsWith(':top'));
   const access=parkedOpening(top,null,row);
   motion.coupeTarget=access.coupeTarget;
   if(access.blocked)return access.blocked;
   if(row.status==='error'&&row.travel<=travel){
    const top=items.find(it=>own(it)&&it.item_id.endsWith(':top'));
    const edge=row.contacts.reduce((a,b)=>a.lane<=b.lane?a:b);
    const x=(edge.lo+edge.hi-face.assistant_carcass.spec.width)/2+face.assistant_carcass.spec.thickness;
    const z=top.depth/2-80+row.stileInset+edge.lane*39.1;
    blocked={time:row.travel/Math.max(travel,1),moving:face.name,obstacle:accessText(row),
     point:point([x,face.height/2,z],Math.cos(yaw),Math.sin(yaw),[top.x,face.elevation_mm,top.z])};
   }
  }
  const fixed=items.filter(it=>own(it)&&it.blank_axis==='side').flatMap(it=>fronts(group(it),true)
   .map(p=>placed(p.label,p,-(it.rotation||0)*rad,[it.x,it.elevation_mm,it.z])));
  const spacers=items.filter(it=>own(it)&&it.item_id.includes('-spacer-')&&(it.blank_axis==='side'||it.item_id.endsWith('-nose'))).flatMap(it=>shapes(it));
  const row=motion.id+':drawer-'+key+'-';
  const posts=items.filter(it=>own(it)&&it.blank_axis==='side'&&!it.item_id.startsWith(row)&&
    /:(?:divider-|post-|custom-|left$|right$)/.test(it.item_id)).flatMap(it=>shapes(it));
  const neighbors=faces.filter(it=>own(it)&&slidingKey(it)!==key&&!skip?.has('drawer:'+slidingKey(it))&&
   !(motion.hostKey&&(key==='0-2'||key===motion.hostKey)&&[motion.hostKey,'0-2'].includes(slidingKey(it))))
   .flatMap(it=>movableShapes(it));
  const stock=skip?installedFittings.filter(row=>own(row.top)&&!skip.has('vento:'+row.f.id)).map(row=>row.stock):[];
  const hit=first(drawerPieces(key,0),[...doors(null,skip),...fixed,...spacers,...walls,...outsideDrawers,...lowered,...posts,...neighbors,...parked,...stock,...(skip?rails:[])],rotate([0,0,travel],Math.cos(yaw),Math.sin(yaw)));
  return blocked&&(!hit||blocked.time<=hit.time)?blocked:hit;
 }
 function wallAllowance(leaf,obstacle,target){
  const wall=Object.keys(WALLS).find(id=>'Стена '+WALLS[id]===obstacle);
  if(!wall||!room?.width||!room?.depth)return null;
  const axis=wall==='b'||wall==='d'?0:2,sign=wall==='a'||wall==='d'?-1:1;
  const border=(axis===0?room.width:room.depth)/2;
  let gap=0;
  // Measure the additional wall clearance for the swept leaf and its pull.
  // Member extents give a conservative bound for an irregular handle.
  for(let i=0;i<=Math.ceil(target);i++){
   for(const body of movingLeaf(leaf,Math.min(i,target))){
    const extent=body.extent[axis];
    gap=Math.max(gap,sign*extent[sign===1?1:0]-border);
   }
  }
  return Math.ceil(gap);
 }
 function swing(leaf,from,to,skip){
  const movingDrawer=motion.shown&&motion.extension>0?drawerPieces(motion.shown,motion.extension*drawerStroke(items,motion.id,motion.shown)):[];
  const closedFaces=faces.filter(it=>own(it)?!skip?.has('drawer:'+slidingKey(it))&&(slidingKey(it)!==motion.shown||!motion.extension):!audit);
  let obstacles=[...doors(leaf,skip),...trims,...walls,...movingDrawer,...adjacentSlides,...closedFaces.flatMap(it=>movableShapes(it)),...neighboring.flatMap(it=>shapes(it,0,0,group(it)))];
  if(!frames.has(leaf)&&external.length)obstacles.push(...external);
  obstacles.push(...lowered,...parked);
  if(downward(leaf)){
   obstacles.push(placed('Пол',{lo:[-30000,-2000,-30000],hi:[30000,0,30000]},0,zero));
   to=Math.min(90,Math.max(0,to));
  }
  if(frames.has(leaf)){
   // Include the cabinet's own fittings and extended internal drawers, not
   // just the other visible doors. Prune distant bodies once per sweep.
   const reach=leaf.width+2*leaf.depth+32,bottom=leaf.elevation_mm??0;
   const otherDrawers=items.filter(it=>(!audit||own(it))&&slidingKey(it)&&!faces.includes(it)&&!skip?.has('drawer:'+slidingKey(it))&&
    !(own(it)&&slidingKey(it)===motion.shown&&motion.extension));
   obstacles.push(...fixedForFrames,...otherDrawers.flatMap(it=>shapes(it)));
   obstacles=obstacles.filter(({extent:[x,y,z]})=>y[1]>bottom&&y[0]<bottom+leaf.height&&
    x[0]<leaf.x+reach&&x[1]>leaf.x-reach&&z[0]<leaf.z+reach&&z[1]>leaf.z-reach);
   if(!obstacles.length)return {degrees:to,contact:null};
  }
  const pair=leaf.assistant_carcass?.spec?.kitchenHF?leaves.filter(p=>sameHF(leaf,p)):[leaf];
  const at=deg=>first(pair.flatMap(p=>movingLeaf(p,deg)),obstacles,zero);
  const distance=to-from;
  if(!distance)return {degrees:to,contact:at(to)};
  // Sample the sweep at sub-millimetre angular increments at the outer corner,
  // then refine the first contact to a hundredth of a degree.
  const steps=Math.ceil(Math.abs(distance)/Math.min(1,60/Math.max(60,lifts(leaf)||downward(leaf)?leaf.height:leaf.width+2*(returns.get(leaf.item_id)?.depth??0))));
  const initial=at(from);
  if(initial&&from===0&&to>0&&(frames.has(leaf)||audit))return {degrees:0,contact:initial};
  let last=from,wasBlocked=Boolean(initial);
  for(let i=1;i<=steps;i++){
   const next=from+distance*i/steps,h=at(next);
   if(!h){wasBlocked=false;last=next;continue;}
   if(wasBlocked)continue; // Allow an existing overlap to be cleared.
   let good=last,bad=next,contact=h;
   while(Math.abs(bad-good)>.01){
    const mid=(good+bad)/2,hit=at(mid);if(hit){bad=mid;contact=hit;}else good=mid;
   }
   return {degrees:Math.abs(good-Math.round(good))<.01?Math.round(good):(distance>0?Math.floor(good*10):Math.ceil(good*10))/10,contact};
  }
  return wasBlocked?{degrees:from,contact:initial}:{degrees:to,contact:null};
 }
 function joint(tokens){
  if(!motion.open||motion.joint||motion.coupeTarget||motion.requested||motion.shown||motion.extension||motion.innerExtension||
    [...motion.vento.values(),...motion.pullouts.values()].some(s=>s.target||s.current))
   throw Error('Сначала верните шуфляды и механизмы в исходное положение.');
  if(fittingErrors.length)throw Error('Проверьте установку механизмов. '+fittingErrors[0].message);
  const selected=new Set(tokens);
  if(selected.size<2)throw Error('Выберите хотя бы два движения.');
  const moves=jointOptions(items,motion).filter(row=>selected.has(row.token));
  if(moves.length!==selected.size)throw Error('Один из механизмов недоступен. Проверьте состав шкафа и ход по паспорту.');
  const actors=moves.map(row=>{
   const {kind,key,start,end}=row;
   let pose,contact,stop=1,translation,pathLength=end,level=true,box;
   const vector=it=>rotate([0,0,end],Math.cos(-(it.rotation||0)*rad),Math.sin(-(it.rotation||0)*rad));
   if(kind==='door'){
    const leaf=leaves.find(p=>p.item_id===key);
    pose=t=>movingLeaf(leaf,start+(end-start)*t);
    const test=swing(leaf,start,end,selected);
    level=!lifts(leaf);
    pathLength=Math.abs(end-start)*rad*((level?leaf.width:leaf.height)+leaf.depth);
    contact=test.contact;
    if(contact)stop=(test.degrees-start)/(end-start);
   }else if(kind==='drawer'){
    const face=items.find(it=>own(it)&&slidingKey(it)===key&&it.item_id.endsWith('-face'));
    pose=t=>drawerPieces(key,t*end);
    translation=vector(face);contact=drawer(key,selected);
    if(contact)stop=contact.time;
   }else{
    const model=installedFittings.find(v=>v.f.id===key&&own(v.top));
    if(!model)throw Error('Не найдена модель фурнитуры для проверки.');
    if(kind==='vento'){
     pose=t=>model.pose(t*end);level=false;
     pathLength=(model.f.box[1][1]-model.f.box[0][1])*end*rad;
     const test=vento(key,0,end,selected);contact=test.contact;
     if(contact)stop=test.degrees/end;
    }else{
     const {top,f}=model;
     box=f.box;translation=vector(top);
     pose=t=>[fittingBox(top,{...f,box:box.map(([x,y,z])=>[x,y,z+end*t])})];
     const test=sweepStroke(top,f,selected);contact=test.contact;
     if(contact)stop=test.travel/end;
    }
   }
   const initial=pose(0);
   if(!initial.length||!Number.isFinite(stop))throw Error('Проверьте геометрию элемента «'+row.label+'».');
   const low=Math.min(...initial.map(b=>b.extent[1][0])),high=Math.max(...initial.map(b=>b.extent[1][1]));
   return {...row,pose,initial,low,high,stop,contact,level,pathLength,box,translation};
  });
  return jointPath(actors,first);
 }
 return {drawer,swing,wallAllowance,vento,pullout,trialStroke,joint};
}
