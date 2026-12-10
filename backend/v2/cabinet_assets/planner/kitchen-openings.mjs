import {drawerPullSetting} from './kitchen-handles.mjs';
import {doorHandle} from './wardrobe-door-hardware.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';
import {angleLimit,hingePose,viewingDoor} from './wardrobe-clearance.mjs';
import {handlePlacement} from './wardrobe-door-layout.mjs';
export function integralFront(it){
 if(!viewingDoor(it))return null;
 const upward=Boolean(hingePose(it,1).pitch);
 const side=upward?'up':installedSide(it.assistant_carcass.spec.front,it.item_id.slice(it.assistant_carcass.group_id.length+1));
 return {size:{x:it.width,y:it.height,z:it.depth},position:{x:0,y:it.height/2,z:0},facade:{kind:'door'},hinge_side:side,
  pivot:upward?{x:0,y:it.height,z:it.depth/2}:{x:(side==='left'?-1:1)*(it.width/2-1.5),z:it.depth/2},open_angle:angleLimit(it)};
}
export function nativePullPose(it,p,f,side,cells){
 const drawer=f.kind==='drawer'||f.kind==='drawers';
 if(it.handles!=='handles'||p?.modern?.family==='fridge'||f.w<=140||f.h<=100)return null;
 const paired=cells.some(c=>c!==f&&c.kind==='door'&&Math.abs(c.cy-f.cy)<1&&c.cx!==f.cx);
 const sign=side?(side==='right'?-1:1):paired?(f.cx<0?1:-1):/отк P/.test(it.bazis_file||'')?-1:1;
 const bottom=!drawer&&(p?.tier==='wall'||it.module_type==='wall_cabinet'||p?.tall&&f.cy-f.h/2>=p.tall.row_height);
 return {x:side==='up'||drawer?f.cx:f.cx+sign*(f.w/2-50),y:drawer?f.cy+f.h/2-36:bottom?f.cy-f.h/2+50:f.cy+f.h/2-50,length:drawer?Math.min(160,f.w*.34):80,horizontal:drawer||side==='up'};
}
function fittedBox(h,cx,low,cz,width,depth){
 if(!h?.part.bounds)return [];
 const [lo,hi]=h.part.bounds,c=Math.cos(h.angle*Math.PI/180),s=Math.sin(h.angle*Math.PI/180),xs=[],ys=[],zs=[];
 for(const rawX of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
  const x=h.back?-rawX:rawX;xs.push(cx-width/2+h.x+x*c-y*s);ys.push(low+h.y+x*s+y*c);zs.push(cz+(h.back?-1:1)*(depth/2+z));
 }
 return [{minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys),minZ:Math.min(...zs),maxZ:Math.max(...zs)}];
}
export function pullBoxes(it,production,parts){
 if(it.blank_axis==='front')return fittedBox(doorHandle(it),0,0,0,it.width,it.depth);
 const faces=(parts||[]).filter(p=>p.facade&&!p.fixed);
 return faces.flatMap(part=>{
  const f=part.facade,p=part.position,thickness=part.size.z;
  if(it.kitchenFilling?.pull){const choice=handlePlacement({width:f.w,height:f.h},drawerPullSetting(it.kitchenFilling.pull));return fittedBox(choice,p.x,p.y-f.h/2,p.z,f.w,thickness);}
  const h=nativePullPose(it,production,f,part.hinge_side,faces.map(x=>x.facade));if(!h)return [];
  const z=p.z+thickness/2,dx=h.horizontal?h.length/2:4.5,dy=h.horizontal?4.5:h.length/2;
  const boxes=[{minX:h.x-dx,maxX:h.x+dx,minY:h.y-dy,maxY:h.y+dy,minZ:z+16.5,maxZ:z+25.5}];
  for(const sign of [-1,1]){
   const off=sign*(h.length/2-10),x=h.x+(h.horizontal?off:0),y=h.y+(h.horizontal?0:off);
   boxes.push({minX:x-4,maxX:x+4,minY:y-4,maxY:y+4,minZ:z,maxZ:z+18});
  }
  return boxes;
 });
}
