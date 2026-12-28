// Measured room data. Independent of cabinet manufacturing and display presets.
import {FRIDGE_KINDS,REFRIGERATORS,floorEquipment} from './refrigerators.mjs';
import {contourError,contourWalls,missingSurface} from './room-contour.mjs';
export const ROOM_APPLIANCES=Object.freeze(['radiator','gas_cooker','gas_boiler','water_heater',...FRIDGE_KINDS]);
export const WALLS=Object.freeze({a:'A · задняя',b:'B · правая',c:'C · передняя',d:'D · левая'});
export const ORIGINS=Object.freeze({a:'угла A–D',b:'угла A–B',c:'угла C–D',d:'угла A–D'});
export const FEATURES=Object.freeze({window:['Окно','#68a6b8'],door:['Дверь','#ac8253'],socket:['Розетка','#d7a83c'],switch:['Выключатель','#c49b42'],water:['Вода','#4188ba'],sewer:['Канализация','#737c9a'],gas:['Газ','#bf8855'],ventilation:['Вентиляция','#7d9987'],meter:['Счётчик','#a87997'],radiator:['Радиатор','#c67d65'],gas_cooker:['Газовая плита','#788b8c'],gas_boiler:['Газовый котёл','#b89473'],water_heater:['Бойлер','#8cacc0'],column:['Выступ / колонна','#91948d'],shaft:['Вентшахта','#899284'],
  sill:['Подоконник','#87a9ac'],power_panel:['Электрощиток','#6c937d'],pipe:['Труба','#b78056'],
  beam:['Балка','#979285'],baseboard:['Напольный плинтус','#987e65'],coving:['Потолочный плинтус','#9aa596'],
  stretch_ceiling:['Натяжной потолок','#c1ccce'],curtain_rail:['Карниз','#906854'],curtain:['Штора','#ab9791'],
  ...Object.fromEntries(FRIDGE_KINDS.map(kind=>[kind,[REFRIGERATORS[kind].label,'#748d95']]))});
export const wallLength=(room,wall)=>['a','c'].includes(wall)?room.width:room.depth;
export const roomReady=room=>room.setup_complete!==false; // Legacy projects stay accessible.
export const socketCount=f=>f.socket_count??1;
export const socketBlockWidth=(count,height=82)=>Math.round(height*count);
// Socket offsets are local to the chosen face; elevations stay measured from the room floor.
export function socketSurface(f,r){
  if(f.kind!=='socket'||!f.mount_id)return null;
  const host=(r.features||[]).find(x=>x.id===f.mount_id&&['shaft','column'].includes(x.kind));if(!host)return null;
  const b=featureBox(host,r),horizontal=['a','c'].includes(host.wall),along=horizontal?{x:1,z:0}:{x:0,z:1};
  const normal={a:{x:0,z:1},b:{x:-1,z:0},c:{x:0,z:-1},d:{x:1,z:0}}[host.wall],face=f.mount_face||'front';
  if(face==='front')return {host,wall:host.wall,length:host.width,along,normal,x:b.x+normal.x*host.projection/2-along.x*host.width/2,z:b.z+normal.z*host.projection/2-along.z*host.width/2};
  const sign=face==='start'?-1:1,n={x:along.x*sign,z:along.z*sign};
  return {host,wall:n.x<0?'b':n.x>0?'d':n.z<0?'c':'a',length:host.projection,along:normal,normal:n,x:b.x+along.x*sign*host.width/2-normal.x*host.projection/2,z:b.z+along.z*sign*host.width/2-normal.z*host.projection/2};
}
export const featureWall=(f,r)=>socketSurface(f,r)?.wall||f.wall;
export function dimensionsError(room){
  for(const [key,label,min,max]of [['width','Длина',1500,12000],['depth','Глубина',1500,12000],['height','Высота',2000,5000]])
    if(!Number.isInteger(room[key])||room[key]<min||room[key]>max)return `${label}: укажите целое число от ${min} до ${max} мм.`;
  return '';
}
export function featureError(f,room){
  if(f.door_leaf){
    const {hinge,angle,thickness}=f.door_leaf;
    if(f.kind!=='door'||!['start','end'].includes(hinge)||!Number.isInteger(angle)||angle<0||angle>180||
      !Number.isInteger(thickness)||thickness<1||thickness>300)return 'Укажите угол двери от 0 до 180° и толщину полотна от 1 до 300 мм.';
  }
  if(!FEATURES[f.kind]||!WALLS[f.wall])return 'Выберите объект и стену.';
  if(!f.id||typeof f.id!=='string'||f.id.length>80)return 'Некорректный идентификатор объекта.';
  if((f.label||'').length>100||(f.notes||'').length>500)return 'Сократите название или примечание.';
  for(const [key,label,min,max]of [['offset','Отступ от угла',0,12000],['elevation','Высота от пола',0,5000],['width','Ширина',1,12000],['height','Высота объекта',1,5000],['projection','Выступ в комнату',0,f.kind==='stretch_ceiling'?12000:3000]])
    if(!Number.isInteger(f[key])||f[key]<min||f[key]>max)return `${label}: укажите целое число от ${min} до ${max} мм.`;
  if(!f.mount_id&&f.offset+f.width>wallLength(room,f.wall))return 'Объект выходит за длину выбранной стены.';
  if(f.elevation+f.height>room.height)return 'Объект выходит выше потолка.';
  if(!f.mount_id&&f.projection>(['a','c'].includes(f.wall)?room.depth:room.width))return 'Выступ больше глубины помещения.';
  if(f.kind==='shaft'&&(f.elevation!==0||f.projection<1))return 'Вентшахта начинается от пола и должна иметь глубину выступа не меньше 1 мм.';
  if(f.kind==='door'&&f.elevation!==0)return 'Дверной проём должен начинаться от пола (0 мм).';
  const gap=f.wall_gap??0;if(!Number.isInteger(gap)||gap<0||gap>12000)return 'Отступ от стены: укажите целое число от 0 до 12000 мм.';
  if(gap&&f.kind!=='pipe'&&!ROOM_APPLIANCES.includes(f.kind))return 'Отступ от стены доступен только для оборудования.';
  if(f.kind==='pipe'&&f.projection<1)return 'Укажите глубину трубы не меньше 1 мм.';
  if(gap+f.projection>(['a','c'].includes(f.wall)?room.depth:room.width))return 'Оборудование выходит за границы комнаты.';
  if(floorEquipment(f.kind)&&f.elevation!==0)return FEATURES[f.kind][0]+' стоит на полу. Укажите высоту 0 мм.';
  if(f.kind!=='radiator'&&ROOM_APPLIANCES.includes(f.kind)&&f.projection<1)return 'Укажите глубину оборудования не меньше 1 мм.';
  if(!Number.isInteger(socketCount(f))||socketCount(f)<1||socketCount(f)>4)return 'Выберите от 1 до 4 розеток.';
  if(!['front','start','end'].includes(f.mount_face||'front'))return 'Выберите грань вентшахты.';
  if(f.kind!=='socket'&&(f.mount_id||socketCount(f)!==1||(f.mount_face||'front')!=='front'))return 'Крепление и количество доступны только для розеток.';
  if(f.mount_id){
    if(typeof f.mount_id!=='string'||f.mount_id.length>80)return 'Некорректная поверхность крепления.';
    const surface=socketSurface(f,room);if(!surface)return 'Выберите существующую вентшахту или стену для розетки.';
    if(f.offset+f.width>surface.length)return 'Блок розеток не помещается на выбранной грани вентшахты.';
    if(f.elevation<surface.host.elevation||f.elevation+f.height>surface.host.elevation+surface.host.height)return 'Розетка выходит за высоту вентшахты.';
    const b=featureBox(f,room);if(b.x-b.w/2< -room.width/2-.5||b.x+b.w/2>room.width/2+.5||b.z-b.d/2< -room.depth/2-.5||b.z+b.d/2>room.depth/2+.5)return 'На этой грани нет места: розетка выходит за границы комнаты.';
  }
  if(f.kind==='socket'){
    const b=featureBox(f,room);
    for(const host of room.features||[])if(['shaft','column'].includes(host.kind)&&host.projection>0){const h=featureBox(host,room);
      if(Math.abs(b.x-h.x)<(b.w+h.w)/2-.5&&Math.abs(b.z-h.z)<(b.d+h.d)/2-.5&&Math.abs(b.y-h.y)<(b.h+h.h)/2-.5)return 'Розетка пересекает выступ стены. Выберите свободную грань вентшахты или измените положение.';
    }
  }
  return '';
}
export function roomError(room,complete=true){
  const error=dimensionsError(room);if(error)return error;
  const shapeError=contourError(room.measurements?.contour,room);if(shapeError)return shapeError;
  const features=room.features||[];
  if(features.length>100)return 'В комнате поддерживается до 100 объектов.';
  if(new Set(features.map(f=>f.id)).size!==features.length)return 'Идентификаторы объектов должны быть уникальны.';
  for(const f of features){const e=featureError(f,room);if(e)return (f.label||FEATURES[f.kind]?.[0]||'Объект')+': '+e;}
  if(complete){
    const surface=missingSurface(room);if(surface)return surface;
    // The dimensions-only setup does not claim a utility survey took place.
    if(room.survey!=null&&!['none','present'].includes(room.survey))return 'Некорректное состояние замера.';
    if(room.survey==='present'&&!features.length)return 'Добавьте хотя бы один объект по замеру.';
    if(room.survey==='none'&&features.length)return 'В комнате уже есть объекты. Выберите «Есть» или удалите их.';
  }
  return '';
}
// The measured portal is always clear unless a door leaf has been specified.
// Hinge labels follow the same offset origin as the room feature editor.
export function roomDoorPose(f,r){
  if(f.kind!=='door'||!f.door_leaf)return null;
  const {hinge,angle,thickness}=f.door_leaf;
  const horizontal=['a','c'].includes(f.wall),normal=['a','d'].includes(f.wall)?1:-1;
  const along=horizontal?[1,0]:[0,1],inward=horizontal?[0,normal]:[normal,0];
  const sign=hinge==='start'?1:-1,a=angle*Math.PI/180;
  const axis=along.map((u,i)=>sign*u*Math.cos(a)+inward[i]*Math.sin(a));
  const b=featureBox({...f,projection:0},r);
  const [x,z]=[b.x,b.z].map((c,i)=>c+(axis[i]-sign*along[i])*f.width/2);
  return {x,z,y:b.y,yaw:-Math.atan2(axis[1],axis[0]),thickness,width:f.width,height:f.height};
}
export function featureBox(f,r,minProjection=0){
  const surface=socketSurface(f,r);
  if(surface){const p=Math.max(f.projection,minProjection),horizontal=surface.normal.z!==0;return {x:surface.x+surface.along.x*(f.offset+f.width/2)+surface.normal.x*p/2,y:f.elevation+f.height/2,z:surface.z+surface.along.z*(f.offset+f.width/2)+surface.normal.z*p/2,w:horizontal?f.width:p,h:f.height,d:horizontal?p:f.width};}
  const p=Math.max(f.projection,minProjection),along=-wallLength(r,f.wall)/2+f.offset+f.width/2;
  const gap=f.wall_gap||0;
  const x=f.wall==='b'?r.width/2-p/2-gap:f.wall==='d'?-r.width/2+p/2+gap:along;
  const z=f.wall==='a'?-r.depth/2+p/2+gap:f.wall==='c'?r.depth/2-p/2-gap:along;
  const w=['a','c'].includes(f.wall)?f.width:p,d=['a','c'].includes(f.wall)?p:f.width;
  return {x,y:f.elevation+f.height/2,z,w,h:f.height,d};
}
// Boundary of usable floor: subtract measured solid wall protrusions, including corners.
export function floorOutline(r){
  if(r.measurements?.contour&&!contourError(r.measurements.contour,r))return contourWalls(r).map(({a,b})=>({
    x1:a[0]-r.width/2,z1:a[1]-r.depth/2,x2:b[0]-r.width/2,z2:b[1]-r.depth/2
  }));
  const blocks=(r.features||[]).filter(f=>['shaft','column'].includes(f.kind)&&f.elevation===0&&f.projection>0).map(f=>featureBox(f,r)).filter(b=>Object.values(b).every(Number.isFinite)).map(b=>({x0:Math.max(-r.width/2,b.x-b.w/2),x1:Math.min(r.width/2,b.x+b.w/2),z0:Math.max(-r.depth/2,b.z-b.d/2),z1:Math.min(r.depth/2,b.z+b.d/2)})).filter(b=>b.x1>b.x0&&b.z1>b.z0);
  const xs=[...new Set([-r.width/2,r.width/2,...blocks.flatMap(b=>[b.x0,b.x1])])].sort((a,b)=>a-b),zs=[...new Set([-r.depth/2,r.depth/2,...blocks.flatMap(b=>[b.z0,b.z1])])].sort((a,b)=>a-b);
  const free=zs.slice(1).map((z,j)=>xs.slice(1).map((x,i)=>!blocks.some(b=>(x+xs[i])/2>b.x0&&(x+xs[i])/2<b.x1&&(z+zs[j])/2>b.z0&&(z+zs[j])/2<b.z1))),groups=new Map();
  const add=(axis,line,a,b)=>{const key=axis+':'+line;if(!groups.has(key))groups.set(key,{axis,line,spans:[]});groups.get(key).spans.push([a,b]);};
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++)if(free[j][i]){
    if(!free[j-1]?.[i])add('x',zs[j],xs[i],xs[i+1]);if(!free[j+1]?.[i])add('x',zs[j+1],xs[i],xs[i+1]);
    if(!free[j][i-1])add('z',xs[i],zs[j],zs[j+1]);if(!free[j][i+1])add('z',xs[i+1],zs[j],zs[j+1]);
  }
  const segments=[];for(const {axis,line,spans}of groups.values()){
    const merged=[];for(const span of spans.sort((a,b)=>a[0]-b[0])){const last=merged.at(-1);if(last&&span[0]===last[1])last[1]=span[1];else merged.push([...span]);}
    for(const [a,b]of merged)segments.push(axis==='x'?{x1:a,z1:line,x2:b,z2:line}:{x1:line,z1:a,x2:line,z2:b});
  }return segments;
}
// Subtract window/door openings from a wall, merging neighbouring equal strips.
export function wallPanels(r,wall){
  const openings=(r.features||[]).filter(f=>f.wall===wall&&['window','door'].includes(f.kind));
  const cuts=[...new Set([0,wallLength(r,wall),...openings.flatMap(f=>[f.offset,f.offset+f.width])])].sort((a,b)=>a-b),out=[];
  let previous=new Map();
  for(let i=1;i<cuts.length;i++){
    const x=cuts[i-1],end=cuts[i],middle=(x+end)/2,intervals=openings.filter(f=>middle>f.offset&&middle<f.offset+f.width).map(f=>[f.elevation,f.elevation+f.height]).sort((a,b)=>a[0]-b[0]);
    let y=0;const strips=[];
    for(const [bottom,top]of intervals){if(bottom>y)strips.push([y,bottom]);y=Math.max(y,top);}
    if(y<r.height)strips.push([y,r.height]);const next=new Map();
    for(const [bottom,top]of strips){const key=bottom+':'+top;let p=previous.get(key);if(p)p.width+=end-x;else{p={offset:x,width:end-x,elevation:bottom,height:top-bottom};out.push(p);}next.set(key,p);}previous=next;
  }
  return out;
}
