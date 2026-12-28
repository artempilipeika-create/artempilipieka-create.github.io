/** Additional through cuts. Same origin as the existing machining and BAZIS panels. */
export const openingTitles={rect:'Прямоугольный вырез',corner:'Г-образный вырез',notch:'П-образный вырез',circle:'Круглое отверстие',oval:'Овальное отверстие',slope:'Скос под углом',round:'Скругление угла',polygon:'Контур по точкам'};
export const radiusAllowed=op=>['rect','corner','notch','polygon'].includes(op.kind);
export const radiusLimit=op=>op.kind==='polygon'?polygonCorners(op).limit:Math.min(op.w/(op.x===0?1:2),op.h/(op.y===0?1:2));

// Only convex turns of the cutout are internal corners of the remaining board.
// The tangency distance is R tan(turn/2), including on oblique segments.
function polygonCorners(op){
 const vertices=op.vertices;
 if(polygonError(vertices))return {limit:0,corners:[]};
 const n=vertices.length,at=i=>vertices[(i+n)%n];
 const sign=Math.sign(vertices.reduce((sum,[x,y],i)=>sum+x*at(i+1)[1]-y*at(i+1)[0],0));
 const corners=vertices.map(([x,y],i)=>{
  const [a,b]=at(i-1),[c,d]=at(i+1),len=Math.hypot(x-a,y-b),next=Math.hypot(c-x,d-y);
  const u=(x-a)/len,v=(y-b)/len,p=(c-x)/next,q=(d-y)/next;
  const turn=Math.atan2(u*q-v*p,u*p+v*q);
  const factor=turn*sign>0?Math.tan(Math.abs(turn)/2):0;
  return {x,y,u,v,p,q,turn,factor,next};
 });
 let limit=Infinity;
 for(const [i,c] of corners.entries()){
  const total=c.factor+corners[(i+1)%n].factor;
  if(total)limit=Math.min(limit,c.next/total);
  if(!c.factor)continue;
  // Keep the triangle removed at this turn clear of nonincident sides.
  for(const [j,s] of corners.entries()){
   if(i===j||i===(j+1)%n)continue;
   const dx=c.x-s.x,dy=c.y-s.y,t=Math.max(0,Math.min(s.next,dx*s.p+dy*s.q));
   limit=Math.min(limit,Math.hypot(dx-t*s.p,dy-t*s.q)/c.factor);
  }
 }
 return {limit:Math.round(limit*1e8)/1e8,corners};
}
function roundedSegments(op,W,L){
 const {r}=op,{corners,limit}=polygonCorners(op);
 if(!r||r>limit)return [];
 const arcs=corners.map(({x,y,u,v,p,q,turn,factor})=>{
  if(!factor)return [[x,y]];
  const d=factor*r,a=x-u*d,b=y-v*d,side=Math.sign(turn);
  const cx=a-v*side*r,cy=b+u*side*r,start=Math.atan2(b-cy,a-cx);
  const n=Math.max(2,Math.ceil(Math.abs(turn)*16/Math.PI));
  return Array.from({length:n+1},(_,k)=>{
   if(!k)return [a,b];
   if(k===n)return [x+p*d,y+q*d];
   const phi=start+turn*k/n;
   return [cx+Math.cos(phi)*r,cy+Math.sin(phi)*r];
  });
 }).map(row=>row.map(point=>anchored(op,W,L,point)));
 const result=[];
 for(const [i,points] of arcs.entries()){
  if(points.length>1)result.push({id:'A'+(i+1),points});
  const a=points.at(-1),b=arcs[(i+1)%arcs.length][0];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])>1e-8)result.push({id:'P'+(i+1),points:[a,b]});
 }
 return result;
}
const radiusAt=(op,i,j)=>(op.x===0&&i===Number(op.fromX)||op.y===0&&j===Number(op.fromY))?0:op.r??0;
const anchored=(op,W,L,[x,y])=>[op.fromX?W-op.x-x:op.x+x,op.fromY?L-op.y-y:op.y+y];
export function polygonError(points){
 if(!Array.isArray(points)||points.length<3||points.length>24||points.some(p=>!Array.isArray(p)||p.length!==2||
    p.some(v=>!Number.isFinite(v)||v<0||v>3000)))return 'Для контура нужны от 3 до 24 пар координат в миллиметрах.';
 const n=points.length,at=i=>points[i%n];
 const turn=([a,b],[c,d],[x,y])=>Math.sign((c-a)*(y-b)-(d-b)*(x-a));
 const overlaps=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d));
 for(let i=0;i<n;i++){
  const a=at(i),b=at(i+1);
  if(!turn(a,b,at(i+2)))return 'Уберите повторяющиеся точки и точки в середине прямых участков.';
  for(let j=i+2;j<n;j++){
   if(i===0&&j===n-1)continue;
   const c=at(j),d=at(j+1);
   if([0,1].every(k=>overlaps(a[k],b[k],c[k],d[k]))&&turn(a,b,c)*turn(a,b,d)<=0&&turn(c,d,a)*turn(c,d,b)<=0)
    return 'Участки контура пересекаются. Измените порядок точек.';
  }
 }
 return '';
}
export function tracedOpening(op,points){
 const message=polygonError(points);if(message)throw Error(message);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 return {...op,x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y,vertices:points.map(([a,b])=>[a-x,b-y])};
}
export function bounds(op,W,L){
 const x=op.fromX?W-op.x-op.w:op.x,y=op.fromY?L-op.y-op.h:op.y;
 return [x,y,x+op.w,y+op.h];
}
// X0/X1 and Y0/Y1 are the low/high sides of the opening in blank coordinates.
// Each radius is a real segment. A circle or oval has one continuous edge.
export const openingTape=[0.4,0.8,1,2,3];
export function openingSegments(op,W,L){
 const {kind,w,h,r=0}=op;
 if(![op.x,op.y,w,h,r,W,L].every(Number.isFinite)||w<=0||h<=0||r<0||r>radiusLimit(op))return [];
 const [x,y,a,b]=bounds(op,W,L);
 if(kind==='round')return [{id:'round',points:openingPoints(op,W,L).slice(1)}];
 if(kind==='polygon'){
  if(r)return roundedSegments(op,W,L);
  const points=openingPoints(op,W,L);
  return points.map((p,i)=>({id:'P'+(i+1),points:[p,points[(i+1)%points.length]]}));
 }
 if(kind==='slope')return [{id:'slope',points:[[op.fromX?x:a,op.fromY?b:y],[op.fromX?a:x,op.fromY?y:b]]}];
 if(kind==='circle'||kind==='oval'){
  const points=openingPoints(op,W,L);
  return [{id:'loop',points:[...points,points[0]]}];
 }
 const result=[];
 function side(id,start,end){
  const horizontal=id[0]==='Y',atPanelEdge=horizontal?op.y===0:op.x===0;
  if(atPanelEdge&&Number(id[1])===Number(horizontal?op.fromY:op.fromX))return;
  if(Math.hypot(start[0]-end[0],start[1]-end[1])>1e-8)result.push({id,points:[start,end]});
 }
 function corner(id,cx,cy,quarter,r){
  if(!r)return;
  const points=Array.from({length:9},(_,i)=>{
   const t=(quarter+i/8)*Math.PI/2;
   return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
  });
  result.push({id,points});
 }
 const ll=radiusAt(op,0,0),rl=radiusAt(op,1,0),rh=radiusAt(op,1,1),lh=radiusAt(op,0,1);
 side('Y0',[x+ll,y],[a-rl,y]);
 corner('X1Y0',a-rl,y+rl,3,rl);
 side('X1',[a,y+rl],[a,b-rh]);
 corner('X1Y1',a-rh,b-rh,0,rh);
 side('Y1',[a-rh,b],[x+lh,b]);
 corner('X0Y1',x+lh,b-lh,1,lh);
 side('X0',[x,b-lh],[x,y+ll]);
 corner('X0Y0',x+ll,y+ll,2,ll);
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
  if(kind==='polygon'){
   const issue=polygonError(op.vertices);if(issue)return issue;
   if([w,h].some((v,i)=>Math.min(...op.vertices.map(p=>p[i]))!==0||Math.abs(Math.max(...op.vertices.map(p=>p[i]))-v)>.00001))
    return 'Габариты не совпадают с точками контура.';
  }else if(op.vertices!=null)return 'Координаты вершин доступны только для контура по точкам.';
  if(op.cutterDiameter!=null&&(!radiusAllowed(op)||!Number.isFinite(op.cutterDiameter)||op.cutterDiameter<=0||op.cutterDiameter>2*r))
   return 'Радиус внутреннего угла должен быть не меньше половины диаметра выбранной фрезы.';
  if(!Object.hasOwn(openingTitles,kind)||typeof op.fromX!=='boolean'||typeof op.fromY!=='boolean'||
     ![x,y,w,h,r,W,L].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||
     (kind==='slope'?w>W||h>L||w===W&&h===L:x+w>=W||y+h>=L)||['circle','round'].includes(kind)&&w!==h||r<0||r>radiusLimit(op)||!radiusAllowed(op)&&r)
   return 'Проверьте габариты, радиус и отступы выреза. Он должен помещаться в детали.';
  const touched=Number(x===0)+Number(y===0);
  if(touched!==(['corner','slope','round'].includes(kind)?2:kind==='notch'?1:0))return 'Проверьте отступы. Для угла и скоса нужны два нулевых отступа, для П-образного выреза — один.';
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
 if(op.kind==='polygon'){
  if(r>0&&r<=radiusLimit(op))return roundedSegments(op,W,L).flatMap(s=>s.points.slice(0,-1));
  return (op.vertices??[]).map(p=>anchored(op,W,L,p));
 }
 if(op.kind==='round')return [[0,0],...Array.from({length:17},(_,i)=>{
   const t=i*Math.PI/32;return [w*(1-Math.sin(t)),w*(1-Math.cos(t))];
 })].map(p=>anchored(op,W,L,p));
 if(op.kind==='slope')return [[x,y],[a,y],[a,b],[x,b]].filter(([u,v])=>u===(op.fromX?a:x)||v===(op.fromY?b:y));
 if(op.kind==='circle'||op.kind==='oval')return Array.from({length:48},(_,i)=>{
  const t=i*Math.PI/24;return [x+w*(1+Math.cos(t))/2,y+h*(1+Math.sin(t))/2];
 });
 if(!r)return [[x,y],[a,y],[a,b],[x,b]];
 const arc=(cx,cy,i,r)=>Array.from({length:r?9:1},(_,j)=>{
   const t=(i+j/8)*Math.PI/2;return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
 });
 const ll=radiusAt(op,0,0),rl=radiusAt(op,1,0),rh=radiusAt(op,1,1),lh=radiusAt(op,0,1);
 const loop=[...arc(a-rh,b-rh,0,rh),...arc(x+lh,b-lh,1,lh),...arc(x+ll,y+ll,2,ll),...arc(a-rl,y+rl,3,rl)]
  .filter(([u,v],i,pts)=>!i||Math.hypot(u-pts[i-1][0],v-pts[i-1][1])>1e-8);
 if(Math.hypot(loop[0][0]-loop.at(-1)[0],loop[0][1]-loop.at(-1)[1])<1e-8)loop.pop();
 return loop;
}
export function workshopOpening(op,W,L){
 const pts=openingPoints(op,W,L);
 return {kind:'manual-opening',title:openingTitles[op.kind]+(op.cutterDiameter?' · фреза Ø'+op.cutterDiameter+' мм':''),form:op.kind,radius:op.kind==='round'?op.w:op.r||0,bounds:bounds(op,W,L),
  ...(op.bands?{bands:openingSegments(op,W,L).filter(s=>Object.hasOwn(op.bands,s.id))
    .map(s=>({...s,thickness:op.bands[s.id]}))}:{}),
  outline:pts.map((p,i)=>({line:[...p,...pts[(i+1)%pts.length]]}))};
}
