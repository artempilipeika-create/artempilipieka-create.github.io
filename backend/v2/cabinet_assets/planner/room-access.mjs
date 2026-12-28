import {bounds,roomObstacles} from './furniture-core.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {contourWalls,wallPieces} from './room-contour.mjs';
import {wallPanels} from './room-plan.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {hingeProduct} from './wardrobe-hinge-layout.mjs';
import {viewingDoor,leafKey} from './wardrobe-clearance.mjs';

// The origin is the external screw head or cam cup on a finished panel.
// Use only the resolved carcass joints. No fasteners or drills are added.
const axes=['x','y','z'];
// The plate catalogue gives the pilot offsets from the hinge origin in
// cabinet space. Check only a resolved plate against its actual host face.
export function plateAxes(parts){
 const result=[],byId=new Map(parts.map(it=>[it.item_id,it]));
 for(const leaf of parts){
  if(leaf.blank_axis!=='front'||!viewingDoor(leaf))continue;
  const front=leaf.assistant_carcass?.spec?.front,key=leafKey(leaf);
  if(!front||key.startsWith('mezz-'))continue;
  const fit=hingeProduct(front,key);
  if(!fit.plate?.pilots?.length||fit.kind==='blind')continue;
  for(const h of doorHinges(leaf,parts)){
   const host=byId.get(h.host_blank_id);
   if(host?.blank_axis!=='side'||!h.position||h.plate_sku!==fit.plate.sku||!['left','right'].includes(h.door_side))continue;
   for(const [dz,dy] of fit.plate.pilots){
    if(!Number.isFinite(dz)||!Number.isFinite(dy))continue;
    const d=worldPoint({x:0,z:-dz},h.rotation);
    result.push({joint_part:'hinge-plate',host_blank_id:host.item_id,joined_panel_id:leaf.item_id,
     joint_roll_deg:h.door_side==='left'?0:180,rotation:h.rotation,plate:fit.plate.sku,
     position:{x:h.position.x+d.x,y:h.position.y+dy,z:h.position.z+d.z}});
   }
  }
 }
 return result;
}
function face(joint,part,host,room){
 if(!part||!host||!joint.position)return;
 const q={...joint.position},roll=joint.joint_roll_deg??0;
 if(![0,90,-90,180].includes(roll))return;
 const vertical=Math.abs(roll)===90,sign=roll===180||roll===-90?-1:1;
 const inward=vertical?{x:0,y:sign,z:0}:{...worldPoint({x:sign,z:0},joint.rotation),y:0};
 let normal,board;
 if(joint.joint_part==='hinge-plate'){
  normal=inward;board=host;
 }else if(joint.joint_part==='confirmat'){
  normal=Object.fromEntries(axes.map(k=>[k,-inward[k]]));
  board=host;
 }else if(joint.joint_part==='cam'){
  if(joint.joint_back_face)return;
  if(vertical&&part.blank_axis==='side')normal={...worldPoint({x:sign,z:0},joint.rotation),y:0};
  else if(!vertical&&part.blank_axis==='horizontal')normal={x:0,y:-1,z:0};
  else return;
  // Same 34 mm cam axis as the installed joint mesh.
  for(const k of axes)q[k]+=34*inward[k];
  board=part;
 }else return;
 const b=bounds(board,room),axis=axes.find(k=>normal[k]);
 if(!axis)return;
 const dir=normal[axis];
 const depth=b['max'+axis.toUpperCase()]-b['min'+axis.toUpperCase()];
 if(Math.abs(depth-board.blank_thickness_mm)>.01)return;
 for(const k of axes){
  const u=k.toUpperCase();
  if(q[k]<b['min'+u]-.01||q[k]>b['max'+u]+.01)return;
 }
 q[axis]=b[(dir>0?'max':'min')+axis.toUpperCase()];
 return {q,axis,dir,normal,board};
}

// Intersect a rectangular wall patch with the cylindrical tool envelope.
// In the vertical direction the nearest point of the wall segment determines
// clearance. For a horizontal drive, clip the segment to the available chord.
function wallDistance(edge,p,room,q,axis,dir,radius){
 const ax=edge.a[0]-room.width/2-q.x,az=edge.a[1]-room.depth/2-q.z;
 const lo=p.offset,hi=lo+p.width,low=p.elevation-q.y,high=low+p.height;
 if(axis==='y'){
  const u=Math.max(lo,Math.min(hi,-ax*edge.dx-az*edge.dz));
  if(Math.hypot(ax+u*edge.dx,az+u*edge.dz)>radius+.001)return Infinity;
  return dir===1?(high<=0?Infinity:Math.max(0,low)):(low>=0?Infinity:Math.max(0,-high));
 }
 const dy=Math.max(0,low,-high);
 if(dy>radius+.001)return Infinity;
 const span=Math.sqrt(Math.max(0,radius*radius-dy*dy));
 const [a,b,da,db]=axis==='x'?[ax,az,edge.dx,edge.dz]:[az,ax,edge.dz,edge.dx];
 let start=lo,end=hi;
 if(Math.abs(db)<1e-8){
  if(Math.abs(b)>span+.001)return Infinity;
 }else{
  const u=(-span-b)/db,v=(span-b)/db;
  start=Math.max(lo,Math.min(u,v));end=Math.min(hi,Math.max(u,v));
  if(start>end+.001)return Infinity;
 }
 const x=(a+da*start)*dir,y=(a+da*end)*dir;
 return Math.max(x,y)<-.001?Infinity:Math.max(0,Math.min(x,y));
}
export function approachGaps(items,room,parts,joints=nativeCarcassJoints(parts),tool=null){
 const radius=(tool?.diameter??0)/2,tip=tool?.tip??0;
 if(!Number.isFinite(radius)||radius<0||!Number.isFinite(tip)||tip<0)throw Error('Проверьте диаметр инструмента и вылет биты.');
 const byId=new Map(parts.map(it=>[it.item_id,it]));
 const obstacles=items.filter(it=>tool||!byId.has(it.item_id)).map(it=>({...bounds(it,room),id:it.item_id,
  name:byId.has(it.item_id)?it.name||'Наполнение':it.assistant_carcass?.name||it.name||'Модуль'}));
 obstacles.push(...roomObstacles(room));
 const walls=contourWalls(room).map(e=>({...e,panels:wallPieces(e,e.wall?wallPanels(room,e.wall):[],room)}));
 const results=[];
 for(const j of joints){
  const f=face(j,byId.get(j.joined_panel_id),byId.get(j.host_blank_id),room);if(!f)continue;
  const {q,axis,dir,board}=f;
  let gap=Infinity,obstacle='';
  const hit=(distance,name)=>{
   if(distance>=-.01&&distance<gap){gap=Math.max(0,distance);obstacle=name;}
  };
  if(axis==='y')hit(dir===1?room.height-q.y:q.y,dir===1?'Потолок':'Пол');
  if(axis!=='y'&&radius>0&&(q.y<radius||room.height-q.y<radius))hit(tip,q.y<radius?'Пол':'Потолок');
  for(const e of walls)for(const p of e.panels){
   const label='Стена '+(e.wall?.toUpperCase()||'№ '+(e.i+1));
   // The bit runs on the axis. The larger chuck begins at the bit projection.
   if(axis!=='y'&&Math.abs(axis==='x'?e.dz:e.dx)>1e-8)hit(wallDistance(e,p,room,q,axis,dir,0),label);
   if(radius>0){
    const bodyStart={...q,[axis]:q[axis]+tip*dir};
    hit(tip+wallDistance(e,p,room,bodyStart,axis,dir,radius),label);
   }
  }
  for(const b of obstacles){
   if(b.id===board.item_id)continue;
   const across=axes.filter(k=>k!==axis).map(k=>Math.max(0,b['min'+k.toUpperCase()]-q[k],q[k]-b['max'+k.toUpperCase()]));
   const offset=Math.hypot(...across);
   if(offset>radius+.001)continue;
   const s=axis.toUpperCase();
   const start=offset>.001?tip:0;
   if((b[(dir>0?'max':'min')+s]-q[axis])*dir<=start+.001)continue;
   hit(Math.max(start,(b[(dir>0?'min':'max')+s]-q[axis])*dir),b.name);
  }
  results.push({part:board,gap,obstacle,kind:j.joint_part==='hinge-plate'?'Ответная планка '+j.plate:j.joint_part==='cam'?'Эксцентрик':'Конфирмат',point:q});
 }
 return results;
}

const mm=n=>String(Math.floor(10*n)/10).replace('.',',');
export function accessMessages(results,length=0){
 const warnings=new Map();
 for(const r of results)if(r.gap<length||r.gap<=.01){
  const key=[r.part.item_id,r.kind,r.obstacle].join('|');
  if(!warnings.has(key)||warnings.get(key).gap>r.gap)warnings.set(key,r);
 }
 return [...warnings.values()].map(r=>({item:r.part,message:r.kind+' · '+r.part.name+' · '+r.obstacle+
  '. Свободно по оси '+mm(r.gap)+' мм. Проверьте порядок сборки до установки.'}));
}
export function accessControl(app){
 const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const box=el('details'),label=el('label','Необходимое место по оси, мм'),input=el('input');
 Object.assign(input,{type:'number',step:'any',min:'0',placeholder:'Длина инструмента с битой'});
 const button=el('button','Проверить крепёж'),result=el('div');button.type='button';button.className='secondary';
 result.setAttribute('role','status');
 label.append(input);
 const diameter=el('input'),tip=el('input'),barrel=el('label','Диаметр корпуса инструмента, мм'),bit=el('label','Вылет биты, мм');
 for(const field of [diameter,tip])Object.assign(field,{type:'number',step:'any',min:'0',placeholder:'0'});
 barrel.append(diameter);bit.append(tip);
 box.append(el('summary','Доступ к крепежу'),label,barrel,bit,button,result);
 button.onclick=()=>{
  const length=input.value===''?0:input.valueAsNumber;
  const {items,room,selected}=app.adapter,id=selected?.assistant_carcass?.group_id;
  result.replaceChildren();
  try{
   if(!Number.isFinite(length)||length<0)throw Error('Укажите длину инструмента в мм.');
   const tool={diameter:diameter.value===''?0:diameter.valueAsNumber,tip:tip.value===''?0:tip.valueAsNumber};
   if(tool.tip>length||tool.diameter>0&&!length)throw Error('Укажите полную длину инструмента с битой.');
   const parts=items.filter(p=>p.assistant_carcass?.group_id===id);
   const joints=nativeCarcassJoints(parts);
   try{joints.push(...plateAxes(parts));}
   catch(error){result.append(el('p','Проверьте доступ к ответным планкам вручную. '+error.message));}
   const rows=approachGaps(items,room,parts,joints,tool);
   if(!rows.length)throw Error('У этого шкафа нет доступных осей для автоматической проверки. Проверьте крепёж вручную.');
   const messages=accessMessages(rows,length);
   for(const issue of messages)result.append(el('p',issue.message));
   const nearest=rows.slice().sort((a,b)=>a.gap-b.gap)[0];
   result.append(el('p','Проверено осей — '+rows.length+'. '+(Number.isFinite(nearest.gap)?'Минимальный просвет '+mm(nearest.gap)+' мм · '+nearest.obstacle+'.':'На линии доступа нет препятствий.')));
   const count=rows.filter(r=>r.kind.startsWith('Ответная планка')).length;
   result.append(el('small','Учитываются конфирматы, доступные эксцентрики и оси ответных планок по каталогу ('+count+'). Бита проверяется по оси, корпус инструмента по диаметру. Можно увеличить диаметр на запас для руки. Вырезы, положение руки и остальные крепления проверьте отдельно.'));
  }catch(error){result.textContent=error.message;}
 };
 const clear=()=>{result.textContent='';};
 input.oninput=diameter.oninput=tip.oninput=clear;
 return {box,clear};
}
