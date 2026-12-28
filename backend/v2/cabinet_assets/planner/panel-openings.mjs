/** Additional through cuts. Same origin as the existing machining and BAZIS panels. */
export const openingTitles={rect:'Прямоугольный вырез',corner:'Г-образный вырез',notch:'П-образный вырез',circle:'Круглое отверстие',oval:'Овальное отверстие'};
export function bounds(op,W,L){
 const x=op.fromX?W-op.x-op.w:op.x,y=op.fromY?L-op.y-op.h:op.y;
 return [x,y,x+op.w,y+op.h];
}
export function openingError(item){
 const cuts=item.blank_cutouts;if(!cuts?.length)return '';
 if(!Array.isArray(cuts)||cuts.length>16||item.blank_thickness_mm<10||item.blank_front_material||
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
     x+w>=W||y+h>=L||kind==='circle'&&w!==h||r<0||r>Math.min(w,h)/2||kind!=='rect'&&r)
   return 'Проверьте габариты, радиус и отступы выреза. Он должен помещаться в детали.';
  const touched=Number(x===0)+Number(y===0);
  if(touched!==(kind==='corner'?2:kind==='notch'?1:0))return 'Укажите точные отступы. Для выреза в углу нужны два нулевых отступа, для П-образного — один.';
  const [a,b,c,d]=bounds(op,W,L);
  if(used.some(([i,j,k,l])=>a<=k&&c>=i&&b<=l&&d>=j))return 'Зоны вырезов пересекаются. Разнесите их.';
  used.push([a,b,c,d]);
 }
 return '';
}
export function openingPoints(op,W,L){
 const [x,y,a,b]=bounds(op,W,L),{w,h,r=0}=op;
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
  outline:pts.map((p,i)=>({line:[...p,...pts[(i+1)%pts.length]]}))};
}
