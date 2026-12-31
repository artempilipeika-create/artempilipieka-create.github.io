import {bounds,overlaps,rotateXZ,roomObstacles} from './furniture-core.mjs';
import {blankItem,validateBlank} from './blanks-model.mjs';
import {contourWalls} from './room-contour.mjs';
import {featureBox,FEATURES} from './room-plan.mjs';
import {nicheEnvelope,nichePlacement} from './room-niche.mjs';

export const installKinds={strip:'Крепёжная планка',rail:'Монтажная рейка',block:'Брусок',support:'Закладная'};
export const installWalls=['a','b','c','d'];
export function installationBox(parts,room){
 const boxes=parts.map(p=>bounds(p,room));
 const box={};
 for(const a of ['X','Y','Z']){
  box['min'+a]=Math.min(...boxes.map(b=>b['min'+a]));
  box['max'+a]=Math.max(...boxes.map(b=>b['max'+a]));
 }
 const owner=parts.find(p=>p.assistant_carcass)?.assistant_carcass;
 // Plinth feet and adjustable feet may be hardware, not scene boards.
 if(owner?.spec?.feet)box.minY=Math.min(box.minY,owner.position.elevation_mm??owner.spec.elevation??0);
 return box;
}

export function cabinetParts(items,it){
 const id=it?.assistant_carcass?.group_id;
 return id?items.filter(p=>p.assistant_carcass?.group_id===id):it?[it]:[];
}

export function wallFrame(wall,room,box){
 const index=installWalls.indexOf(wall);
 if(index<0)throw Error('Выберите стену помещения.');
 const rotation=index*90,front=index%2?room.width:room.depth;
 const local=(x,z)=>rotateXZ(x,z,-rotation);
 const a=local(box.minX,box.minZ),b=local(box.maxX,box.maxZ);
 const lo=Math.min(a.x,b.x),hi=Math.max(a.x,b.x);
 const rear=Math.min(a.z,b.z),depth=Math.abs(a.z-b.z);
 return {rotation,lo,hi,rear,depth,gap:rear+front/2,wallZ:-front/2,front,local,
  low:box.minY,high:box.maxY,height:box.maxY-box.minY};
}

function wallCovers(room,wall,frame,left,right){
 if(!room.measurements?.contour)return true;
 const edges=contourWalls(room).filter(e=>e.wall===wall).map(e=>{
  const [a,b]=[e.a,e.b].map(([x,z])=>frame.local(x-room.width/2,z-room.depth/2).x);
  return [Math.min(a,b),Math.max(a,b)];
 }).sort((a,b)=>a[0]-b[0]);
 for(const [a,b] of edges)if(a<=left+.001)left=Math.max(left,b);
 return left>=right-.001;
}

function measuredObstacles(room,includeOpenings=false){
 const result=roomObstacles(room,includeOpenings);
 // Service fittings have their own face when installed on a column or
 // shaft. Use the same coordinates as the measured-room renderer.
 for(const f of room.features??[]){
  if(!['socket','switch','water','sewer','gas','ventilation','meter'].includes(f.kind))continue;
  const b=featureBox(f,room,includeOpenings?1:0);
  if(!(b.w>0&&b.d>0&&b.h>0))continue;
  result.push({id:f.id,name:f.label||FEATURES[f.kind][0],minX:b.x-b.w/2,maxX:b.x+b.w/2,
    minY:b.y-b.h/2,maxY:b.y+b.h/2,minZ:b.z-b.d/2,maxZ:b.z+b.d/2});
 }
 return result;
}

export function installationBoard(room,parts,items,input){
 const {kind,wall,vertical,length,width,thickness,offset,rise,gap,material}=input;
 if(!parts.length||!Object.hasOwn(installKinds,kind))throw Error('Выберите изделие и вид монтажной детали.');
 if(![length,width,thickness,offset,rise,gap].every(Number.isInteger)||Math.min(offset,rise,gap)<0)
  throw Error('Размеры и отступы укажите в целых миллиметрах.');
 if(length<100||length>3000||width<40||width>1200||thickness<10||thickness>40)
  throw Error('Длина от 100 до 3000 мм, ширина от 40 до 1200 мм, толщина от 10 до 40 мм.');
 const f=wallFrame(wall,room,installationBox(parts,room));
 const w=vertical?width:length,h=vertical?length:width;
 const left=Math.ceil(f.lo*2)/2+offset,y=Math.ceil(f.low)+rise;
 if(gap+thickness>f.gap+.001)throw Error('Между изделием и стеной не хватает места. Измените отступ или расположение изделия.');
 if(left+w>f.hi+.001||y+h>f.high+.001)throw Error('Монтажная деталь выходит за габарит выбранного изделия.');
 if(!wallCovers(room,wall,f,left,left+w))throw Error('На выбранном участке нет сплошной стены. Проверьте контур комнаты.');
 const pos=rotateXZ(left+w/2,f.wallZ+gap+thickness/2,f.rotation);
 const item=blankItem({name:installKinds[kind]+' · стена '+wall.toUpperCase(),axis:vertical?'side':'back',
  ...pos,elevation:y,rotation:(f.rotation+(vertical?90:0))%360,length,partWidth:width,thickness,
  edges:'0000',blank_install:{kind,wall},body_variant_id:material??null});
 const error=validateBlank(item,room);
 if(error)throw Error(error);
 const volume=bounds(item,room);
 for(const obstacle of measuredObstacles(room,true)){
  if(overlaps(volume,obstacle,0))throw Error('На пути планки находится объект «'+obstacle.name+'». Проверьте отступы.');
 }
 for(const other of items)if(overlaps(volume,bounds(other,room),0))
  throw Error('Монтажная деталь пересекает «'+other.name+'». Проверьте отступы.');
 return item;
}

export function withSiteTrim(item,length,width){
 const next={...item};
 if(length===0&&width===0)delete next.blank_site_trim;
 else next.blank_site_trim={length_mm:length,width_mm:width};
 const issue=validateBlank(next);
 if(issue)throw Error(issue);
 return next;
}

export function nicheTrimFor(item,items,room){
 const owner=item?.assistant_carcass;
 if(!owner)return null;
 const wall=installWalls[(owner.position.rotation??0)/90];
 const n=room.measurements?.walls?.find(w=>w.wall===wall)?.niche;
 if(!n||item.blank_axis!=='back'||!new RegExp('^trim-'+n.lean_side+'-(?:[0-9]+-)?face$').test(item.item_id.split(':').at(-1)))return null;
 const box=installationBox(cabinetParts(items,item),room);
 if(!nichePlacement(room,wall,box))return null;
 // Only suggest the measured differential. Do not silently resize the face.
 return nicheEnvelope(n).trim.allowance||null;
}

// A conservative check of the swept side elevation. Start on the back of
// the cabinet, with the top toward the wall. As the cabinet is raised the
// rear top corner stays on its vertical line and the base slides on the floor.
// In the wall frame, an upright point at depth z and height y follows
// u=(H-y)sin(t)+z cos(t), v=y cos(t)+z sin(t). t=0 is upright.
function separation(H,D,o,t){
 const c=Math.cos(t),s=Math.sin(t),a=H*s*c,b=H*s*s;
 // Two world axes and the two rotated axes of the moving rectangle.
 return Math.max(o.near-H*s-D*c,-o.far,o.low-H*c-D*s,-o.high,
   o.near*c+o.low*s-a-D,a-o.far*c-o.high*s,
   -o.far*s+o.low*c+b-H,-b+o.near*s-o.high*c);
}
export function liftIntersects(H,D,o){
 const radius=Math.hypot(H,D);
 if(o.far<=0||o.high<=0||o.near>=radius||o.low>=radius)return false;
 // At each midpoint the separation is a separating-axis lower bound on
 // distance. No point travels farther than radius * half the angle. Refine
 // only ambiguous intervals, treating sub-millimetre near misses as warnings.
 function sweep(a,b){
  const t=(a+b)/2,d=separation(H,D,o,t);
  if(d<0)return true;
  const travel=radius*(b-a)/2;
  if(d>travel)return false;
  if(travel<=.25)return true;
  return sweep(a,t)||sweep(t,b);
 }
 return sweep(0,Math.PI/2);
}

function contourLimits(room,frame){
 if(!room.measurements?.contour)return [];
 const blocks=[];
 for(const e of contourWalls(room)){
  const [a,b]=[e.a,e.b].map(([x,z])=>frame.local(x-room.width/2,z-room.depth/2));
  if(Math.max(a.x,b.x)<=frame.lo+.001||Math.min(a.x,b.x)>=frame.hi-.001)continue;
  const dx=b.x-a.x,dz=b.z-a.z;
  const p=dx?(frame.lo-a.x)/dx:0,q=dx?(frame.hi-a.x)/dx:1;
  const points=[Math.max(0,Math.min(p,q)),Math.min(1,Math.max(p,q))].map(u=>a.z+u*dz-frame.rear);
  const near=Math.min(...points),far=Math.max(...points);
  if(far<=.001)continue;
  blocks.push({name:'Стена контура '+(e.i+1),near,far:Math.max(far,near+.01),low:0,high:room.height});
 }
 return blocks;
}

// This early warning checks the cabinet envelope. The room tool also checks nearby obstacles.
export function liftHeadroom(height,depth,ceiling){
 const diagonal=Math.ceil(Math.hypot(height,depth));
 return {diagonal,missing:Math.max(0,diagonal-Math.floor(ceiling))};
}
export function checkLift(room,parts,items,wall,ceiling=room.height){
 const box=installationBox(parts,room),f=wallFrame(wall,room,box);
 const {height:H,depth:D}=f,{diagonal}=liftHeadroom(H,D,ceiling);
 const headroom=Math.floor(Math.min(ceiling,room.height)-f.low),run=Math.floor(f.front-f.gap);
 const problems=[],obstacles=[];
 if(!Number.isFinite(diagonal)||!H||!D)throw Error('Недостаточно данных о габаритах для проверки подъёма.');
 if(diagonal>headroom)problems.push('по высоте не хватает '+(diagonal-headroom)+' мм');
 if(diagonal>run)problems.push('до противоположной стены не хватает '+(diagonal-run)+' мм');
 const seen=new Set(parts.map(p=>p.item_id));
 const blocks=contourLimits(room,f);
 function append(other,name,id){
  const b=wallFrame(wall,room,other);
  if(b.hi<=f.lo||b.lo>=f.hi)return;
  blocks.push({name,id,near:b.rear-f.rear,far:b.rear+b.depth-f.rear,low:b.low-f.low,high:b.high-f.low});
 }
 for(const ob of measuredObstacles(room))append(ob,ob.name,ob.id);
 for(const it of items){
  if(seen.has(it.item_id))continue;
  const group=it.assistant_carcass;
  append(bounds(it,room),group?.name??it.name,group?.group_id??it.item_id);
 }
 const marked=new Set();
 for(const obstacle of blocks){
  const id=obstacle.id??obstacle.name;
  if(marked.has(id)||!liftIntersects(H,D,obstacle))continue;
  marked.add(id);obstacles.push(obstacle.name);
 }
 if(obstacles.length)problems.push('на пути подъёма · '+obstacles.slice(0,4).join(', ')+(obstacles.length>4?' и ещё '+(obstacles.length-4):''));
 return {diagonal,headroom,run,problems,obstacles};
}
