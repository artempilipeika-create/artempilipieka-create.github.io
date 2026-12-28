/** Additional through cuts. Same origin as the existing machining and BAZIS panels. */
export const openingTitles={rect:'Прямоугольный вырез',corner:'Г-образный вырез',notch:'П-образный вырез',circle:'Круглое отверстие',oval:'Овальное отверстие',slope:'Скос под углом'};
export function bounds(op,W,L){
 const x=op.fromX?W-op.x-op.w:op.x,y=op.fromY?L-op.y-op.h:op.y;
 return [x,y,x+op.w,y+op.h];
}
// X0/X1 and Y0/Y1 are the low/high sides of the opening in blank coordinates.
// Each radius is a real segment. A circle or oval has one continuous edge.
export const openingTape=[0.4,0.8,1,2,3];
export function openingSegments(op,W,L){
 const {kind,w,h,r=0}=op;
 if(![op.x,op.y,w,h,r,W,L].every(Number.isFinite)||w<=0||h<=0||r<0||2*r>Math.min(w,h))return [];
 const [x,y,a,b]=bounds(op,W,L);
 if(kind==='slope')return [{id:'slope',points:[[op.fromX?x:a,op.fromY?b:y],[op.fromX?a:x,op.fromY?y:b]]}];
 if(kind==='circle'||kind==='oval'){
  const points=openingPoints(op,W,L);
  return [{id:'loop',points:[...points,points[0]]}];
 }
 const result=[];
 function side(id,start,end){
  const horizontal=id[0]==='Y',atPanelEdge=horizontal?op.y===0:op.x===0;
  if(atPanelEdge&&Number(id[1])===Number(horizontal?op.fromY:op.fromX))return;
  if((horizontal?w:h)>2*r)result.push({id,points:[start,end]});
 }
 function corner(id,cx,cy,quarter){
  if(!r)return;
  const points=Array.from({length:9},(_,i)=>{
   const t=(quarter+i/8)*Math.PI/2;
   return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
  });
  result.push({id,points});
 }
 side('Y0',[x+r,y],[a-r,y]);
 corner('X1Y0',a-r,y+r,3);
 side('X1',[a,y+r],[a,b-r]);
 corner('X1Y1',a-r,b-r,0);
 side('Y1',[a-r,b],[x+r,b]);
 corner('X0Y1',x+r,b-r,1);
 side('X0',[x,b-r],[x,y+r]);
 corner('X0Y0',x+r,y+r,2);
 return result;
}

export function mirrorOpening(op,axis){
 const copy={...op,['from'+axis]:!op['from'+axis]};
 if(op.bands)copy.bands=Object.fromEntries(Object.entries(op.bands).map(([id,tape])=>
   [id.replace(/([XY])([01])/g,(part,letter,end)=>letter===axis?letter+(1-Number(end)):part),tape]));
 return copy;
}

export function nearestOpeningSegment(segments,x,y,limit){
 let best=null;
 for(const {id,points} of segments){
  for(let n=1;n<points.length;n++){
   const [u,v]=points[n-1],dx=points[n][0]-u,dy=points[n][1]-v;
   const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
   const d=Math.hypot(x-u-t*dx,y-v-t*dy);
   if(d<limit){limit=d;best=id;}
  }
 }
 return best;
}
export function openingError(item){
 const cuts=item.blank_cutouts;if(!cuts?.length)return '';
 const rear=item.blank_axis==='back'&&[3,4].includes(item.blank_thickness_mm)&&item.blank_edge_code==='0000'&&
   /:back(?:-grid-[0-5]-[0-5]|-section-[0-3]|-right)?$/.test(item.item_id);
 if(rear&&Array.isArray(cuts)&&cuts.some(c=>c?.bands))return 'Вырезы ХДФ выполняются без кромления.';
 if(!Array.isArray(cuts)||cuts.length>16||!rear&&item.blank_thickness_mm<10||item.blank_front_material||
    item.blank_front_frame||item.blank_shelf&&!item.blank_shelf.startsWith('board/'))
  return 'Можно добавить до 16 вырезов на одной детали из плиты.';
 const W=item.blank_width_mm,L=item.blank_length_mm,used=[];
 if(item.blank_vent){
  const {u,v,diameter}=item.blank_vent,r=diameter/2;used.push([u-r,v-r,u+r,v+r]);
 }
 for(const op of cuts){
  const {kind,x,y,w,h,r=0}=op;
  if(!Object.hasOwn(openingTitles,kind)||typeof op.fromX!=='boolean'||typeof op.fromY!=='boolean'||
     ![x,y,w,h,r,W,L].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||
     (kind==='slope'?w>W||h>L||w===W&&h===L:x+w>=W||y+h>=L)||kind==='circle'&&w!==h||r<0||r>Math.min(w,h)/2||kind!=='rect'&&r)
   return 'Проверьте габариты, радиус и отступы выреза. Он должен помещаться в детали.';
  const touched=Number(x===0)+Number(y===0);
  if(touched!==(['corner','slope'].includes(kind)?2:kind==='notch'?1:0))return 'Проверьте отступы. Для угла и скоса нужны два нулевых отступа, для П-образного выреза — один.';
  if(op.bands!==undefined){
   const valid=new Set(openingSegments(op,W,L).map(s=>s.id));
   if(!op.bands||typeof op.bands!=='object'||Array.isArray(op.bands)||!Object.keys(op.bands).length||
      Object.entries(op.bands).some(([id,tape])=>!valid.has(id)||tape!==0&&!openingTape.includes(tape)))
    return 'Проверьте кромку выреза. Укажите толщину только для существующих участков контура.';
  }
  const [a,b,c,d]=bounds(op,W,L);
  if(used.some(([i,j,k,l])=>a<=k&&c>=i&&b<=l&&d>=j))return 'Зоны вырезов пересекаются. Разнесите их.';
  used.push([a,b,c,d]);
 }
 return '';
}
export function openingPoints(op,W,L){
 const [x,y,a,b]=bounds(op,W,L),{w,h,r=0}=op;
 if(op.kind==='slope')return [[x,y],[a,y],[a,b],[x,b]].filter(([u,v])=>u===(op.fromX?a:x)||v===(op.fromY?b:y));
 if(op.kind==='circle'||op.kind==='oval')return Array.from({length:48},(_,i)=>{
  const t=i*Math.PI/24;return [x+w*(1+Math.cos(t))/2,y+h*(1+Math.sin(t))/2];
 });
 if(!r)return [[x,y],[a,y],[a,b],[x,b]];
 const arc=(cx,cy,i)=>Array.from({length:9},(_,j)=>{
   const t=(i+j/8)*Math.PI/2;return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
 });
 const loop=[...arc(a-r,b-r,0),...arc(x+r,b-r,1),...arc(x+r,y+r,2),...arc(a-r,y+r,3)]
  .filter(([u,v],i,pts)=>!i||Math.hypot(u-pts[i-1][0],v-pts[i-1][1])>1e-8);
 if(Math.hypot(loop[0][0]-loop.at(-1)[0],loop[0][1]-loop.at(-1)[1])<1e-8)loop.pop();
 return loop;
}
export function workshopOpening(op,W,L){
 const pts=openingPoints(op,W,L);
 return {kind:'manual-opening',title:openingTitles[op.kind],form:op.kind,radius:op.r||0,bounds:bounds(op,W,L),
  ...(op.bands?{bands:openingSegments(op,W,L).filter(s=>Object.hasOwn(op.bands,s.id))
    .map(s=>({...s,thickness:op.bands[s.id]}))}:{}),
  outline:pts.map((p,i)=>({line:[...p,...pts[(i+1)%pts.length]]}))};
}
