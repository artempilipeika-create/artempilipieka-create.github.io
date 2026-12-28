// Coordinates are in millimetres, relative to A–D. This keeps the dimensions
// and origin of the original project even if the surveyed outline is concave.
export const rounded=value=>Math.round(value*1000)/1000;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b,c)=>(a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1]);
function meet(a,b,c,d){
 for(const i of [0,1])if(Math.max(Math.min(a[i],b[i]),Math.min(c[i],d[i]))>Math.min(Math.max(a[i],b[i]),Math.max(c[i],d[i])))return false;
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
}
export function presetContour({width:w,depth:d},key){
 const u=Math.round(w*.32),v=Math.round(d*.48),a=[0,0],b=[w,0],c=[w,d],e=[0,d];
 const variants={
   rectangle:[a,b,c,e],single:[a,b],corner:[a,b,c],alcove:[e,a,b,c],
   l:[a,b,[w,v],[w-u,v],[w-u,d],e],u:[a,b,c,[w-u,d],[w-u,v],[u,v],[u,d],e],
   niche:[a,[u,0],[u,v],[w-u,v],[w-u,0],b,c,e],
 };
 if(!Object.hasOwn(variants,key))throw Error('Выберите форму помещения.');
 return {points:variants[key],closed:!['single','corner','alcove'].includes(key)};
}
export function segments({points,closed}){
 return points.slice(0,points.length-(closed?0:1)).map((a,i)=>{
   const b=points[(i+1)%points.length],prev=points[(i+points.length-1)%points.length];
   const radians=Math.atan2(b[1]-a[1],b[0]-a[0]);
   const angle=i||closed?Math.atan2(Math.abs(cross(prev,a,b)),dot(prev,a,b))*180/Math.PI:null;
   return {i,a,b,radians,angle,turn:cross(prev,a,b)>=0?'right':'left',length:length(a,b)};
 });
}
export function nextPoint(points,distance,angle,turn='right'){
 const a=points.at(-1),b=points.at(-2);
 if(!a||!Number.isFinite(distance)||distance<1||!Number.isFinite(angle)||angle<0||angle>360||b&&(angle===0||angle>180))throw Error('Проверьте длину и угол.');
 const theta=b?Math.atan2(a[1]-b[1],a[0]-b[0])+(turn==='left'?-1:1)*(180-angle)*Math.PI/180:angle*Math.PI/180;
 return [rounded(a[0]+distance*Math.cos(theta)),rounded(a[1]+distance*Math.sin(theta))];
}
export function contourError(contour,room){
 if(!contour)return '';
 const {points,closed}=contour;
 if(!Array.isArray(points)||typeof closed!=='boolean'||points.length<(closed?3:2))return closed?'Для замыкания нужны хотя бы три точки.':'Добавьте начало и конец стены.';
 if(points.length>64)return 'Можно задать до 64 точек.';
 if(points.some(p=>!Array.isArray(p)||p.length!==2||p.some((v,i)=>!Number.isFinite(v)||v<0||v>(i?room.depth:room.width))))return 'Стена вышла за пределы плана. Измените габариты комнаты или координаты.';
 const sides=segments(contour);
 for(const {a,b,i,length}of sides){
   if(length<1)return 'Минимальная длина стены 1 мм.';
   const prev=sides.at(i-1).a;
   if((i||closed)&&Math.abs(cross(prev,a,b))<1e-6&&dot(prev,a,b)>0)return 'Соседние стены наложились друг на друга.';
   for(let j=0;j<i-1;j++){
     if(closed&&i===sides.length-1&&j===0)continue;
     if(meet(a,b,sides[j].a,sides[j].b))return 'Пересеклись стены '+(i+1)+' и '+(j+1)+'.';
   }
 }
 if(closed&&Math.abs(area(contour))<1)return 'Проверьте площадь помещения.';
 return '';
}
export function area(contour){
 return segments(contour).reduce((sum,{a,b})=>sum+a[0]*b[1]-b[0]*a[1],0)/2;
}
export function referenceWall({a,b},r){
 if(a[1]===b[1])return a[1]===0?'a':a[1]===r.depth?'c':null;
 if(a[0]===b[0])return a[0]===0?'d':a[0]===r.width?'b':null;
 return null;
}
export function contourWalls(r){
 const contour=r.measurements?.contour||presetContour(r,'rectangle');
 const flip=contour.closed&&area(contour)<0;
 return segments(contour).map(edge=>{
   const wall=referenceWall(edge,r);
   const rev=wall?(['a','b'].includes(wall)?1:-1)*(wall==='a'||wall==='c'?edge.b[0]-edge.a[0]:edge.b[1]-edge.a[1])<0:flip;
   const a=rev?edge.b:edge.a,b=rev?edge.a:edge.b;
   const dx=(b[0]-a[0])/edge.length,dz=(b[1]-a[1])/edge.length;
   return {...edge,wall,a,b,dx,dz,x:(a[0]+b[0]-r.width)/2,z:(a[1]+b[1]-r.depth)/2};
 });
}
export function missingSurface(room){
 if(!room.measurements?.contour)return '';
 const sides=contourWalls(room);
 const fits=(wall,start,span)=>sides.some(s=>{
   if(s.wall!==wall)return false;
   const i=wall==='a'||wall==='c'?0:1,lo=Math.min(s.a[i],s.b[i]);
   return start>=lo-.001&&start+span<=lo+s.length+.001;
 });
 for(const f of room.features||[]){
   if(!f.mount_id&&!fits(f.wall,f.offset,f.width))return 'На контуре нет участка стены '+f.wall.toUpperCase()+' для объекта «'+(f.label||f.kind)+'». Перенесите его или исправьте контур.';
 }
 for(const s of room.measurements.walls||[]){
   if(s.niche&&!fits(s.wall,s.niche.offset_mm,Math.max(...s.niche.widths_mm)))return 'Ниша должна находиться на построенной стене '+s.wall.toUpperCase()+'.';
   if(s.levels.some(p=>!fits(s.wall,p.offset_mm,0)))return 'Проверьте точки перепада на стене '+s.wall.toUpperCase()+'.';
 }
 return '';
}
export function wallPieces(edge,panels,room){
 if(!edge.wall)return [{offset:0,width:edge.length,height:room.height,elevation:0}];
 const i=['a','c'].includes(edge.wall)?0:1,x0=edge.a[i],sgn=edge.b[i]>x0?1:-1;
 return panels.flatMap(p=>{
   const start=(p.offset-x0)*sgn,end=(p.offset+p.width-x0)*sgn;
   const left=Math.max(0,Math.min(start,end)),right=Math.min(edge.length,Math.max(start,end));
   return right<=left?[]:[{...p,offset:left,width:right-left}];
 });
}
