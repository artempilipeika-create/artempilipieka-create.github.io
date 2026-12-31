import modus from './modus-kitchen.json' with {type:'json'};
import {ovenLevel,ovenBottomRecess} from './kitchen-workshop.mjs';
import {ovenHeight,microHeight} from './appliance-installation.mjs';
import {drawerPullSetting} from './kitchen-handles.mjs';
import {doorHandle} from './wardrobe-door-hardware.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';
import {angleLimit,hingePose,viewingDoor,slidingKey,drawerStroke,leafKey} from './wardrobe-clearance.mjs';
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
 // Same local section and origin as the extruded mesh, including the RP rear lip.
 if(h?.part?.modus){
  const p=h.part,s=modus.profiles[p.series],points=[];
  const half=(h.span??p.length)/2+(h.cap??0);
  const c=Math.cos(h.angle*Math.PI/180),sn=Math.sin(h.angle*Math.PI/180);
  for(const x of [-half,half])for(const [u,v] of s.section[0]){
   const y=h.edgePull?s.sub-u:h.back?1.27-u:u-s.width/2;
   const z=h.edgePull?v-p.backOffset-18:h.back?v-1.35:v;
   points.push([cx-width/2+h.x+x*c-y*sn,low+h.y+x*sn+y*c,cz+(h.back?-1:1)*depth/2+z]);
  }
  const min=i=>Math.min(...points.map(a=>a[i])),max=i=>Math.max(...points.map(a=>a[i]));
  return [{minX:min(0),maxX:max(0),minY:min(1),maxY:max(1),minZ:min(2),maxZ:max(2),label:'ручка '+(p.install?.kind==='cut'?p.series+' '+p.length+' мм':p.modus)}];
 }
 if(!h?.part?.bounds)return [];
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


// Virtual fronts for the motion solver only. Their local origin is the
// supporting board or the existing facade, never a new manufacturing blank.
export function cookingFronts(it){
 const s=it.assistant_carcass?.spec;
 if(leafKey(it)!=='bottom')return [];
 if(s?.kitchenSample==='microwave'){
  // Check a conservative full-width envelope. The fitted device opens on the left.
  const z=it.depth/2+9.5;
  return [{name:'СВЧ',facade:{kind:'door'},size:{x:594,y:382,z:19},position:{x:0,y:191,z},
   hinge_side:'left',open_angle:90,pivot:{x:-297,y:0,z:z+9.5},grips:[]}];
 }
 if(!['base-oven','tall-appliance'].includes(s?.kitchenModel))return [];
 const z=(s.depth+ovenBottomRecess(s))/2,w=s.width-5;
 const panel=(name,base,h,micro=false)=>{
  const hand=micro?(s.workshop.mount?.microHand??'left'):'down';
  const pull=Math.min(360,w-60)/2;
  return {name,facade:{kind:'door'},size:{x:w,y:h-3,z:13},position:{x:0,y:base+h/2,z:z+9},
   hinge_side:hand,open_angle:90,pivot:{x:hand==='left'?-w/2:w/2,y:base,z:z+15.5},
   grips:[{minX:-pull,maxX:pull,minY:base+h-74,maxY:base+h-62,minZ:z+15.5,maxZ:z+46}]};
 };
 const bottom=ovenLevel(s);
 return [panel('Духовка',bottom,ovenHeight(s)),...(s.workshop.microwave?
  [panel('СВЧ',bottom+ovenHeight(s)+s.thickness,microHeight(s),true)]:[])];
}
export function machineBoxes(it){
 return cookingFronts(it).flatMap(({size:s,position:p,grips,name})=>[
  {minX:-s.x/2,maxX:s.x/2,minY:p.y-s.y/2,maxY:p.y+s.y/2,minZ:p.z-s.z/2,maxZ:p.z+s.z/2,label:name},
  ...grips.map(b=>({...b,label:'ручка · '+name}))]);
}
export function workshopFronts(it,items){
 const g=it.assistant_carcass;
 if(!g?.spec.kitchenModel)return null;
 const key=leafKey(it);
 if(key==='bottom')return cookingFronts(it);
 if(it.blank_axis!=='front')return null;
 const part={size:{x:it.width,y:it.height,z:it.depth},position:{x:0,y:it.height/2,z:0},facade:{kind:'door'}};
 if(key==='dishwasher-face')return [{...part,name:'Посудомойка',hinge_side:'down',open_angle:86.4,pivot:{y:0,z:0}}];
 if(/^fridge-(upper|lower)$/.test(key)){
  const side=g.spec.workshop?.mount?.hand;
  if(!side)return null;
  return [{...part,name:'Холодильник',hinge_side:side,open_angle:90,pivot:{x:(side==='left'?-1:1)*it.width/2,z:it.depth/2}}];
 }
 if(key==='oven-fixed'||/^corner-(blind|strip|filler)/.test(key)||key==='hood-face')return [];
 const slide=slidingKey(it);
 if(slide)return [{...part,facade:{kind:'drawer'},travel:drawerStroke(items,g.group_id,slide)}];
 return null;
}
