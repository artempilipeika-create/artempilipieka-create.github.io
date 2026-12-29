import {bounds,openingPoints,openingSegments} from './panel-openings.mjs';
import {edgeLabels,faceLabels,panelEdges,panelMachiningPlan} from './panel-machining.mjs';

const eps=1e-5,mm=x=>String(+x.toFixed(2)).replace('.',',');
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const coordinates=({u,v})=>'X '+mm(u)+' · Y '+mm(v)+' мм';

// All measurements are from the finished blank. X0 is the SECOND long edge
// in the stored PVC code. A through opening reaches either face of a groove.
export function openingZones(item,firstIndex=0){
 const {blank_width_mm:W,blank_length_mm:L,blank_thickness_mm:T,blank_axis:axis}=item;
 const zones=[];
 function zone(edge,lo,hi,start,end,fields){
  const alongY=edge[0]==='x',size=alongY?W:L;
  if(edge[1]==='1')[lo,hi]=[size-hi,size-lo];
  const rect=alongY?[lo,start,hi,end]:[start,lo,end,hi];
  const side=edgeLabels[axis]?.[panelEdges.indexOf(edge)]??edge;
  zones.push({...fields,edge,rect,name:fields.name+' · '+side.toLowerCase()+' торец'});
 }
 for(const [index,cut] of (item.blank_machining??[]).entries()){
  const {name,profile,line}=panelMachiningPlan(cut,W,L,T);
  const a=cut.edge[0]==='x'?1:0;
  zone(cut.edge,profile[0][0],profile[1][0],Math.min(line[a],line[a+2]),Math.max(line[a],line[a+2]),{
   type:'machining',index,name:(cut.lightSystem?'Паз подсветки':name)+' №'+(firstIndex+index+1)+' · '+faceLabels[axis][cut.face].toLowerCase()+' пласть'});
 }
 for(const [i,edge] of ['x1','x0','y0','y1'].entries()){
  if(item.blank_edge_code?.[i]!=='1')continue;
  const t=item.blank_edge_materials?.[i]?.thickness??item.blank_edge_thickness_mm??1;
  if(t>0)zone(edge,0,t,0,i<2?L:W,{type:'edge',name:'Кромка ПВХ '+mm(t)+' мм'});
 }
 return zones;
}

function projection([x,y],[a,b],u,v){
 const dx=a-x,dy=b-y;
 const t=clamp(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1),0,1);
 return [x+t*dx,y+t*dy];
}
export function hitOpening(points,{u,v,r=0}){
 let inside=false;
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[(i+1)%points.length],[x,y]=p,[a,b]=q;
  const [s,t]=projection(p,q,u,v);
  if(Math.hypot(u-s,v-t)<=r+eps)return true;
  if((y>v)!==(b>v)&&u<x+(a-x)*(v-y)/(b-y))inside=!inside;
 }
 return inside;
}

// Nearest point of an ellipse to the drilling axis. The bounding rectangle
// and the chords used for display both give wrong answers near tangency.
function ellipseHit([x,y,a,b],{u,v,r=0}){
 const w=(a-x)/2,h=(b-y)/2,dx=Math.abs(u-x-w),dy=Math.abs(v-y-h);
 if(w===h)return Math.hypot(dx,dy)<=w+r+eps;
 const f=t=>(dx*w/(w*w+t))**2+(dy*h/(h*h+t))**2;
 if(f(0)<=1)return true;
 if(!r)return false;
 let low=0,high=Math.hypot(dx*w,dy*h);
 for(let i=0;i<48;i++){
  const mid=(low+high)/2;
  if(f(mid)>1)low=mid;else high=mid;
 }
 return Math.hypot(dx*high/(w*w+high),dy*high/(h*h+high))<=r+eps;
}

// Clip a segment to the treatment footprint. Also detect the case where
// neither outline has a vertex inside the other (a narrow crossing groove).
function crossing([x,y],[a,b],[x0,y0,x1,y1]){
 let lo=0,hi=1;
 for(const [p,d,min,max] of [[x,a-x,x0,x1],[y,b-y,y0,y1]]){
  if(!d){if(p<min-eps||p>max+eps)return null;continue;}
  const t=(min-p)/d,s=(max-p)/d;
  lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s));
  if(lo>hi+1e-10)return null;
 }
 return [x+(a-x)*(lo+hi)/2,y+(b-y)*(lo+hi)/2];
}
// For the regular curved shapes keep an exact test and a point towards
// which the distance can only decrease. Free contours use the same path
// as the workshop drawing, including all of its rounded segments.
function openingShape(op,box,points){
 const [x,y,a,b]=box;
 if(op.kind==='circle'||op.kind==='oval')
  return {box,focus:[(x+a)/2,(y+b)/2],hit:p=>ellipseHit(box,p)};
 if(op.kind==='round'){
  const cx=op.fromX?a:x,cy=op.fromY?b:y;
  return {box,focus:[cx,cy],hit({u,v,r=0}){
   const dx=Math.abs(u-cx),dy=Math.abs(v-cy),R=op.w;
   if(dx>R||dy>R)return Math.min(Math.hypot(dx-R,dy),Math.hypot(dx,dy-R))<=r+eps;
   return Math.hypot(R-dx,R-dy)+r+eps>=R;
  }};
 }
 if(op.r&&['rect','notch','corner'].includes(op.kind)){
  const R=op.r,lo=x+(!op.x&&!op.fromX?0:R),hi=a-(!op.x&&op.fromX?0:R);
  const low=y+(!op.y&&!op.fromY?0:R),high=b-(!op.y&&op.fromY?0:R);
  return {box,focus:[(lo+hi)/2,(low+high)/2],hit({u,v,r=0}){
   return Math.hypot(u-clamp(u,lo,hi),v-clamp(v,low,high))<=R+r+eps;
  }};
 }
 return {box,points,hit:p=>hitOpening(points,p)};
}
function zoneContact(shape,rect){
 const {box:[x,y,a,b],points,hit,focus}=shape;
 const l=Math.max(x,rect[0]),r=Math.min(a,rect[2]),d=Math.max(y,rect[1]),t=Math.min(b,rect[3]);
 if(l>r+eps||d>t+eps)return;
 const u=(l+r)/2,v=(d+t)/2;
 if(hit({u,v}))return [u,v];
 if(focus){
  const u=clamp(focus[0],l,r),v=clamp(focus[1],d,t);
  return hit({u,v})?[u,v]:null;
 }
 for(let i=0;i<points.length;i++){
  const match=crossing(points[i],points[(i+1)%points.length],rect);
  if(match)return match;
 }
}

// Explicit PVC on an opening occupies space towards the material. Report
// the strip separately only if the opening itself has missed the obstacle.
function bandContact(segments,rect){
 const [x,y,a,b]=rect;
 for(const {points,tape,id} of segments)for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i];
  const near=([u,v])=>{
   const s=clamp(u,x,a),t=clamp(v,y,b);
   if(Math.hypot(u-s,v-t)<=tape+eps)return [s,t];
  };
  const contact=near(p)||near(q)||near(projection(p,q,x,y))||near(projection(p,q,x,b))||
                near(projection(p,q,a,y))||near(projection(p,q,a,b));
  if(contact)return {id,tape,contact};
 }
}
function bandAtMark(segments,{u,v,r=0}){
 for(const s of segments)for(let i=1;i<s.points.length;i++){
  const [x,y]=projection(s.points[i-1],s.points[i],u,v);
  if(Math.hypot(x-u,y-v)<=s.tape+r+eps)return s;
 }
}
export function openingContacts(item,op,marks=[],zones=openingZones(item)){
 const W=item.blank_width_mm,L=item.blank_length_mm;
 if(![W,L,op.w,op.h].every(n=>Number.isFinite(n)&&n>0)||![op.x,op.y,op.r??0].every(Number.isFinite))return [];
 const points=openingPoints(op,W,L);
 if(points.length<3)return [];
 const shape=openingShape(op,bounds(op,W,L),points);
 const segments=op.bands?openingSegments(op,W,L).filter(s=>op.bands[s.id]>0).map(s=>({...s,tape:op.bands[s.id]})):[];
 const contacts=[];
 for(const zone of zones){
  const point=zoneContact(shape,zone.rect);
  const band=point?null:bandContact(segments,zone.rect);
  if(!point&&!band)continue;
  const [u,v]=point??band.contact;
  contacts.push({type:zone.type,name:zone.name,u,v,zone,band});
 }
 for(const mark of marks??[]){
  const point=mark.rect?zoneContact(shape,mark.rect):shape.hit(mark)?[mark.u,mark.v]:null;
  const band=point?null:mark.rect?bandContact(segments,mark.rect):bandAtMark(segments,mark);
  if(!point&&!band)continue;
  const [u,v]=point??band.contact??[mark.u,mark.v];
  contacts.push({type:'hardware',name:mark.name,u,v,mark,band});
 }
 return contacts;
}
export function contactLabel(c){
 const band=c.band?'ПВХ выреза '+c.band.id+' ('+mm(c.band.tape)+' мм) · ':'';
 return band+(c.mark?'Крепёж · '+c.name:c.name)+' · '+coordinates(c);
}
export function openingWarning(item,op,marks){
 const contacts=openingContacts(item,op,marks);
 return contacts.length?'Проверьте пересечения. '+contacts.map(contactLabel).join(' / ')+'.':'';
}
