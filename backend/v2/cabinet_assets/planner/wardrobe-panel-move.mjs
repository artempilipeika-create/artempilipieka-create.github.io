import {handlePlacement} from './wardrobe-door-layout.mjs';

export function panelFrame(p,t){
 return {x:p.left,y:p.floor,w:p.axis==='side'?t:p.length,h:p.axis==='side'?p.length:p.axis==='back'?p.width:t,
  z:p.front,d:p.axis==='back'?t:p.width};
}
const same=(a,b)=>a.section===b.section&&a.level===b.level&&a.column===b.column&&(!Number.isInteger(a.column)||a.opening===b.opening);
const clamp=(v,max)=>Math.min(Math.max(0,v),Math.floor(max));
function axes(p,t,volume,others){
 const b=panelFrame(p,t);
 const xs=new Set([0,Math.floor(volume.width-b.w),Math.round((volume.width-b.w)/2)]);
 const ys=new Set([0,Math.floor(volume.height-b.h),Math.round((volume.height-b.h)/2)]);
 for(const q of others){
  if(q.id===p.id||!same(p,q))continue;
  const a=panelFrame(q,t);
  for(const [targets,i,j,u,v] of [[xs,a.x,a.w,b.w,volume.width],[ys,a.y,a.h,b.h,volume.height]]){
   for(const c of [i-u,i,i+j,i+j-u,i+(j-u)/2,(i-u)/2,(i+j+v-u)/2])if(c>=0&&c+u<=v&&Number.isInteger(c))targets.add(c);
  }
 }
 return {xs,ys,b};
}
// Convert installed datums to the origin of the selected niche. Deriving it
// from its actual board includes feet, individual stock and local dividers.
export function cabinetPanelStops(built,p,volume){
 const result={xs:new Map(),ys:new Map()};
 const source=built?.parts?.find(row=>row.key==='custom-'+p.id)?.item;
 if(!source)return result;
 const left=source.x-source.width/2-p.left,base=source.elevation_mm-p.floor;
 const offer=(values,n,label,max)=>{
  const pos=Math.round(n);
  if(!Number.isFinite(n)||Math.abs(pos-n)>.001||pos<0||pos>max||values.has(pos))return;
  values.set(pos,label);
 };
 const x=(value,label)=>offer(result.xs,value-left-source.width/2,label,volume.width-source.width);
 const y=(value,label)=>offer(result.ys,value-base-source.height/2,label,volume.height-source.height);
 for(const {item,key} of built.parts){
  if(item===source)continue;
  if(item.blank_axis==='front'){
   x(item.x,'Центр фасада');y(item.elevation_mm+item.height/2,'Центр фасада');
   const setting=built.spec.front?.handles?.[key]??(key.startsWith('mezz-door-')?built.spec.surround?.upper?.handle:null);
   if(setting)try{
    const handle=handlePlacement(item,setting,item.elevation_mm);
    x(item.x-item.width/2+handle.x,'Ось ручки');y(item.elevation_mm+handle.y,'Ось ручки');
   }catch{/* Profile pulls without a measured centre do not provide stops. */}
  }
  if(item.blank_axis==='side'||item.blank_axis==='front'){
   if(item.blank_axis==='side')x(item.x,'Ось стойки');
   x(item.x+(source.width-item.width)/2,'Левый торец');
   x(item.x+(item.width-source.width)/2,'Правый торец');
  }
  if(item.blank_axis==='horizontal'||item.blank_axis==='front'){
   if(item.blank_axis==='horizontal')y(item.elevation_mm+item.height/2,'Ось горизонтальной детали');
   y(item.elevation_mm+source.height/2,'Нижний торец');
   y(item.elevation_mm+item.height-source.height/2,'Верхний торец');
  }
 }
 for(const axis of built.hingeLocations??[]){x(axis.x,'Ось петли');y(axis.y,'Ось петли');}
 return result;
}

export function snapPanel(p,t,volume,others,dx,dy,limit,stops){
 const {xs,ys}=axes(p,t,volume,others);
 for(const pos of stops?.xs.keys()??[])xs.add(pos);
 for(const pos of stops?.ys.keys()??[])ys.add(pos);
 const adjust=(set,from,delta)=>{
   if(!delta)return 0;
   let best=limit,out=delta;
   for(const x of set){
     const n=x-from,dist=Math.abs(n-delta);
     if(n&&dist<best){best=dist;out=n;}
   }
   return out;
 };
 return {dx:adjust(xs,p.left,dx),dy:adjust(ys,p.floor,dy)};
}
export function moveOptions(p,t,volume,others,dx,dy,valid){
 const {xs,ys,b}=axes(p,t,volume,others);
 if(volume.width<b.w||volume.height<b.h)return [];
 const x=clamp(b.x+dx,volume.width-b.w),y=clamp(b.y+dy,volume.height-b.h);
 xs.add(x);ys.add(y);xs.add(b.x);ys.add(b.y);
 const choices=[];
 const blockers=others.filter(q=>same(q,p)).map(q=>panelFrame(q,t)).filter(a=>a.z<b.z+b.d&&b.z<a.z+a.d);
 for(const left of xs)for(const floor of ys){
  if(!Number.isInteger(left)||!Number.isInteger(floor)||left<0||floor<0||left+b.w>volume.width||floor+b.h>volume.height)continue;
  if(left===b.x&&floor===b.y)continue;
  if(blockers.some(a=>left<a.x+a.w&&left+b.w>a.x&&floor<a.y+a.h&&floor+b.h>a.y))continue;
  choices.push({left,floor,dx:left-b.x,dy:floor-b.y,dist:Math.hypot(left-x,floor-y)});
 }
 choices.sort((a,b)=>a.dist-b.dist);
 const out=[];
 for(const option of choices.slice(0,12)){
  if(valid(option))out.push(option);
  if(out.length>=3)break;
 }
 return out;
}
export function panelClearance(p,v,t,dx,dy,resize,edge){
 const {x,y,w,h}=panelFrame(p,t),a=resize?x:x+dx,b=resize?y:y+dy;
 const show=(label,from,to)=>label+' '+from+(from!==to?' → '+to:'');
 return [show('Слева',x,edge==='left'?a+dx:a),show('справа',v.width-x-w,v.width-x-w-(edge==='left'?0:dx)),
  show('снизу',y,edge==='bottom'?b+dy:b),show('сверху',v.height-y-h,v.height-y-h-(edge==='bottom'?0:dy))].join(' · ')+' мм';
}

// Legal common displacements for a rigid selection. Each part keeps its
// own niche, depth and clearances. Resize grows from the lower left corner.
export function panelDragChoices(panels,boxes,others,t,drag,valid){
 const {size,copy,dx,dy,edge}=drag;
 if(!panels.length||size&&panels.length!==1||!size&&!copy&&panels.some(p=>p.positionLocked))return [];
 if(size&&(edge==='left'||edge==='bottom')){
  if(panels[0].positionLocked||!boxes[0])return [];
  const horizontal=edge==='left',v=boxes[0];
  const reflect=p=>{
   const b=panelFrame(p,t);
   return horizontal?{...p,left:Math.floor(v.width)-b.x-b.w}:{...p,floor:Math.floor(v.height)-b.y-b.h};
  };
  const inverse=q=>({...q,dx:horizontal?-q.dx:q.dx,dy:horizontal?q.dy:-q.dy});
  const mirrored={...inverse(drag),edge:horizontal?'right':'top'};
  return panelDragChoices(panels.map(reflect),boxes,others.map(reflect),t,mirrored,q=>valid(inverse(q))).map(inverse);
 }
 const moving=new Set(panels.map(p=>p.id));
 const barriers=[],xs=new Set([0,dx]);
 let x0=-Infinity,x1=Infinity,y0=-Infinity,y1=Infinity;
 for(const [index,p] of panels.entries()){
  const b=panelFrame(p,t),v=boxes[index];
  if(!v)return [];
  const width=!size||p.axis!=='side'&&edge!=='top',height=!size||p.axis!=='horizontal'&&edge!=='right';
  x0=Math.max(x0,width?size?1-b.w:-b.x:0);
  y0=Math.max(y0,height?size?1-b.h:-b.y:0);
  x1=Math.min(x1,width?Math.floor(v.width-b.x-b.w):0);
  y1=Math.min(y1,height?Math.floor(v.height-b.y-b.h):0);
  for(const other of others){
   if(!copy&&moving.has(other.id)||!same(p,other))continue;
   const a=panelFrame(other,t);
   if(a.z>=b.z+b.d||b.z>=a.z+a.d)continue;
   if(size&&(a.x+a.w<=b.x||a.y+a.h<=b.y))continue;
   const l=a.x-b.x-b.w,r=size?Infinity:a.x+a.w-b.x;
   const bottom=a.y-b.y-b.h,top=size?Infinity:a.y+a.h-b.y;
   xs.add(l);xs.add(r);barriers.push({l,r,bottom,top});
  }
 }
 if(x0>x1||y0>y1)return [];
 xs.add(x0);xs.add(x1);
 const choices=[];
 // Each collision excludes an open interval. Exact contact is valid.
 for(const x of xs){
  if(x<x0||x>x1||!Number.isInteger(x))continue;
  const blocked=barriers.filter(a=>x>a.l&&x<a.r).sort((a,b)=>a.bottom-b.bottom);
  const addRange=(start,end)=>{
   if(start>end)return;
   for(const y of new Set([start,end,Math.max(start,Math.min(end,dy)),0])){
    if(y<start||y>end||!Number.isInteger(y)||!x&&!y)continue;
    choices.push({dx:x,dy:y,dist:Math.hypot(x-dx,y-dy)});
   }
  };
  let start=y0;
  for(const a of blocked){
   if(a.top<=start)continue;
   addRange(start,Math.min(y1,a.bottom));start=Math.max(a.top,start);
   if(start>y1)break;
  }
  addRange(start,y1);
 }
 choices.sort((a,b)=>a.dist-b.dist||Math.abs(a.dx-dx)-Math.abs(b.dx-dx));
 const allowed=[];
 for(const q of choices.slice(0,16)){
  if(valid(q))allowed.push(q);
  if(allowed.length===3)break;
 }
 return allowed;
}
