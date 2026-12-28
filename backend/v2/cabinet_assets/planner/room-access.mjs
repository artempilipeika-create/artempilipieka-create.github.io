import {bounds,roomObstacles} from './furniture-core.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {contourWalls,wallPieces} from './room-contour.mjs';
import {wallPanels} from './room-plan.mjs';

// The origin is the external screw head or cam cup on a finished panel.
// Use only the resolved carcass joints. No fasteners or drills are added.
const axes=['x','y','z'];
function face(joint,part,host,room){
 if(!part||!host||!joint.position)return;
 const q={...joint.position},roll=joint.joint_roll_deg??0;
 if(![0,90,-90,180].includes(roll))return;
 const vertical=Math.abs(roll)===90,sign=roll===180||roll===-90?-1:1;
 const inward=vertical?{x:0,y:sign,z:0}:{...worldPoint({x:sign,z:0},joint.rotation),y:0};
 let normal,board;
 if(joint.joint_part==='confirmat'){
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

export function approachGaps(items,room,parts,joints=nativeCarcassJoints(parts)){
 const byId=new Map(parts.map(it=>[it.item_id,it]));
 const obstacles=items.filter(it=>!byId.has(it.item_id)).map(it=>({...bounds(it,room),name:it.assistant_carcass?.name||it.name||'Модуль'}));
 obstacles.push(...roomObstacles(room));
 const walls=contourWalls(room).map(e=>({...e,panels:wallPieces(e,e.wall?wallPanels(room,e.wall):[],room)}));
 const results=[];
 for(const j of joints){
  const f=face(j,byId.get(j.joined_panel_id),byId.get(j.host_blank_id),room);if(!f)continue;
  const {q,axis,dir,normal,board}=f;
  let gap=Infinity,obstacle='';
  const hit=(distance,name)=>{
   if(distance>=-.01&&distance<gap){gap=Math.max(0,distance);obstacle=name;}
  };
  if(axis==='y')hit(dir===1?room.height-q.y:q.y,dir===1?'Потолок':'Пол');
  else for(const e of walls){
   const divisor=normal.x*e.dz-normal.z*e.dx;
   if(Math.abs(divisor)<1e-8)continue;
   const x=e.a[0]-room.width/2-q.x,z=e.a[1]-room.depth/2-q.z;
   const distance=(x*e.dz-z*e.dx)/divisor;
   const along=(x*normal.z-z*normal.x)/divisor;
   if(e.panels.some(p=>along>=p.offset-.01&&along<=p.offset+p.width+.01&&q.y>=p.elevation&&q.y<=p.elevation+p.height))
     hit(distance,'Стена '+(e.wall?.toUpperCase()||'№ '+(e.i+1)));
  }
  for(const b of obstacles){
   if(axes.some(k=>k!==axis&&(q[k]<b['min'+k.toUpperCase()]||q[k]>b['max'+k.toUpperCase()])))continue;
   const s=axis.toUpperCase();
   if((b[(dir>0?'max':'min')+s]-q[axis])*dir<=0)continue;
   hit(Math.max(0,(b[(dir>0?'min':'max')+s]-q[axis])*dir),b.name);
  }
  results.push({part:board,gap,obstacle,kind:j.joint_part==='cam'?'Эксцентрик':'Конфирмат',point:q});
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
 box.append(el('summary','Доступ к крепежу'),label,button,result);
 button.onclick=()=>{
  const length=input.value===''?0:input.valueAsNumber;
  const {items,room,selected}=app.adapter,id=selected?.assistant_carcass?.group_id;
  result.replaceChildren();
  try{
   if(!Number.isFinite(length)||length<0)throw Error('Укажите длину инструмента в мм.');
   const rows=approachGaps(items,room,items.filter(p=>p.assistant_carcass?.group_id===id));
   if(!rows.length)throw Error('У этого шкафа нет доступных осей для автоматической проверки. Проверьте крепёж вручную.');
   const messages=accessMessages(rows,length);
   for(const issue of messages)result.append(el('p',issue.message));
   const nearest=rows.slice().sort((a,b)=>a.gap-b.gap)[0];
   result.append(el('p','Проверено осей — '+rows.length+'. '+(Number.isFinite(nearest.gap)?'Минимальный просвет '+mm(nearest.gap)+' мм · '+nearest.obstacle+'.':'На линии доступа нет препятствий.')));
   result.append(el('small','Учитываются наружные конфирматы и доступные эксцентрики, соседние изделия, оборудование и помещение. Сверьте диаметр инструмента и внутреннее наполнение вручную.'));
  }catch(error){result.textContent=error.message;}
 };
 input.oninput=()=>result.replaceChildren();
 return {box,clear(){result.replaceChildren();}};
}
