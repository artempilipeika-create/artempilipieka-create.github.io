import {bounds,roomObstacles} from './furniture-core.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {worldPoint,localPoint} from './blank-bindings.mjs';
import {nativeRods,rodCatalogue,hasRods} from './wardrobe-rods.mjs';
import {openingPoints} from './panel-openings.mjs';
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
// Hole centres are measured in the original holder. The opposite holder is
// turned 180° about Y in wardrobe-rod-mesh. No drilling depth is inferred.
export function rodAxes(parts){
 if(!parts.some(p=>hasRods(p.assistant_carcass?.spec)))return [];
 const rows=[];
 for(const rod of nativeRods(parts)){
  const product=rodCatalogue[rod.article];
  for(const right of [false,true])for(const [dy,dz] of product.holes??[]){
   const off=worldPoint({x:right?rod.span_mm:0,z:right?-dz:dz},rod.rotation);
   rows.push({joint_part:'rod-holder',article:product.holderArticle,
    host_blank_id:right?rod.joined_panel_id:rod.host_blank_id,
    joined_panel_id:right?rod.host_blank_id:rod.joined_panel_id,
    rotation:rod.rotation,joint_roll_deg:right?180:0,
    position:{x:rod.position.x+off.x,y:rod.position.y+dy,z:rod.position.z+off.z}});
  }
 }
 return rows;
}

export function fastenerFace(joint,part,host,room){
 if(!part||!host||!joint.position)return;
 const q={...joint.position},roll=joint.joint_roll_deg??0;
 if(![0,90,-90,180].includes(roll))return;
 const vertical=Math.abs(roll)===90,sign=roll===180||roll===-90?-1:1;
 const inward=vertical?{x:0,y:sign,z:0}:{...worldPoint({x:sign,z:0},joint.rotation),y:0};
 let normal,board;
 if(joint.joint_part==='hinge-plate'||joint.joint_part==='rod-holder'){
  normal=inward;board=host;
 }else if(joint.joint_part==='confirmat'){
  normal=Object.fromEntries(axes.map(k=>[k,-inward[k]]));
  board=host;
 }else if(joint.joint_part==='cam'){
  if(joint.joint_back_face){
   if(part.blank_axis!=='back')return;
   normal={...worldPoint({x:0,z:-1},part.rotation),y:0};
  }else if(vertical&&part.blank_axis==='side')normal={...worldPoint({x:sign,z:0},joint.rotation),y:0};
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

// A through cut only clears a perpendicular tool when its entire round
// section fits. For curved edges use the inscribed polygon, never the box.
export function toolPasses(item,q,axis,radius){
 if(!item?.blank_cutouts?.length)return false;
 const {x,z}=localPoint({x:q.x-item.x,z:q.z-item.z},item.rotation);
 const W=item.blank_width_mm,L=item.blank_length_mm,y=q.y-item.elevation_mm;
 const normal=item.blank_axis==='horizontal'?'y':
  (item.blank_axis==='side')===!(item.rotation%180)?'x':'z';
 if(axis!==normal)return false;
 const uv={side:[z+W/2,y],horizontal:[z+W/2,x+L/2],front:[x+W/2,y],back:[W-y,x+L/2]}[item.blank_axis];
 if(!uv||!uv.every(Number.isFinite))return false;
 const [u,v]=uv;
 return item.blank_cutouts.some(op=>{
  if(op.kind==='round'||op.kind==='polygon'&&op.r)return false;
  const points=openingPoints(op,W,L);
  let inside=false;
  for(let i=0;i<points.length;i++){
   const [x,y]=points[i],[a,b]=points[(i+1)%points.length],dx=a-x,dy=b-y;
   const t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1)));
   if(Math.hypot(u-x-t*dx,v-y-t*dy)<=radius+.001)return false;
   if((y>v)!==(b>v)&&u<x+dx*(v-y)/dy)inside=!inside;
  }
  return inside;
 });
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
function envelopes(tool){
 const radius=(tool?.diameter??0)/2,tip=tool?.tip??0,bit=(tool?.bitDiameter??0)/2;
 const hand=(tool?.handDiameter??0)/2,start=tool?.gripStart??0;
 if(![bit,radius,tip,hand,start].every(n=>Number.isFinite(n)&&n>=0))
  throw Error('Проверьте диаметр инструмента, вылет биты и запас для руки.');
 const sections=[{start:0,radius:bit,label:bit?'Бита':'Ось'}];
 if(radius>bit)sections.push({start:tip,radius,label:'Корпус инструмента'});
 if(hand>0){
  if(hand<=Math.max(radius,bit)||start<tip)throw Error('Для руки нужен диаметр больше инструмента. Укажите начало хвата после биты.');
  sections.push({start,radius:hand,label:'Место для руки'});
 }
 return sections;
}
export function approachGaps(items,room,parts,joints=nativeCarcassJoints(parts),tool=null){
 const sections=envelopes(tool);
 const byId=new Map(parts.map(it=>[it.item_id,it]));
 const obstacles=items.filter(it=>tool||!byId.has(it.item_id)).map(it=>({...bounds(it,room),id:it.item_id,item:it,
  name:byId.has(it.item_id)?it.name||'Наполнение':[it.assistant_carcass?.name,it.name].filter(Boolean).join(' · ')||'Модуль'}));
 obstacles.push(...roomObstacles(room));
 const walls=contourWalls(room).map(e=>({...e,panels:wallPieces(e,e.wall?wallPanels(room,e.wall):[],room)}));
 const results=[];
 for(const j of joints){
  const f=fastenerFace(j,byId.get(j.joined_panel_id),byId.get(j.host_blank_id),room);if(!f)continue;
  const {q,axis,dir,board}=f;
  let gap=Infinity,obstacle='',blocker,contact='';
  const hit=(distance,name,section,item)=>{
   if(distance>=-.01&&distance<gap){gap=Math.max(0,distance);obstacle=name;contact=section;blocker=item;}
  };
  if(axis==='y')hit(dir===1?room.height-q.y:q.y,dir===1?'Потолок':'Пол',sections[0].label);
  for(const {start,radius,label} of sections){
   if(start>=gap)continue;
   if(axis!=='y'&&radius>0&&(q.y<radius||room.height-q.y<radius))hit(start,q.y<radius?'Пол':'Потолок',label);
   const from={...q,[axis]:q[axis]+start*dir};
   for(const e of walls)for(const p of e.panels){
    if(!radius&&(axis==='y'||Math.abs(axis==='x'?e.dz:e.dx)<1e-8))continue;
    const wall='Стена '+(e.wall?.toUpperCase()||'№ '+(e.i+1));
    hit(start+wallDistance(e,p,room,from,axis,dir,radius),wall,label);
   }
   for(const b of obstacles){
    if(b.id===board.item_id)continue;
    const s=axis.toUpperCase();
    if((b[(dir>0?'max':'min')+s]-q[axis])*dir<=start+.001)continue;
    const distance=Math.max(start,(b[(dir>0?'min':'max')+s]-q[axis])*dir);
    if(distance>=gap)continue;
    const across=axes.filter(k=>k!==axis).map(k=>Math.max(0,b['min'+k.toUpperCase()]-q[k],q[k]-b['max'+k.toUpperCase()]));
    if(Math.hypot(...across)>radius+.001||toolPasses(b.item,q,axis,radius))continue;
    hit(distance,b.name,label,b.item);
   }
  }
  const kind=j.joint_part==='hinge-plate'?'Ответная планка '+j.plate:j.joint_part==='rod-holder'?'Держатель штанги '+j.article:
   j.joint_part==='cam'?'Эксцентрик':'Конфирмат';
  results.push({part:board,gap,obstacle,kind,point:q,axis,dir,contact,blocker});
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
 return [...warnings.values()].map(r=>{
  const neighbor=r.blocker?.assistant_carcass;
  const hint=neighbor&&neighbor.group_id!==r.part.assistant_carcass?.group_id?
   'Проверьте возможность затянуть крепёж до установки соседнего шкафа.':'Проверьте порядок сборки до установки.';
  return {item:r.part,blocker:r.blocker,message:r.kind+' · '+r.part.name+' · '+r.obstacle+
   '. Свободно по оси '+mm(r.gap)+' мм.'+(r.contact?' '+r.contact+' · высота от пола '+mm(r.point.y)+' мм. ':' ')+hint};
 });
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
 const extra=el('details');extra.append(el('summary','Бита и запас для руки'));
 const optional=title=>{
  const label=el('label',title),node=Object.assign(el('input'),{type:'number',step:'any',min:'0',placeholder:'Не учитывать'});
  label.append(node);extra.append(label);return node;
 };
 const bitDiameter=optional('Диаметр биты, мм'),handDiameter=optional('Габарит с рукой, диаметр в мм'),gripStart=optional('Начало хвата от крепежа, мм');
 const all=Object.assign(el('input'),{type:'checkbox'}),scope=el('label');
 scope.append(all,' Все шкафы в проекте');
 box.append(el('summary','Доступ к крепежу'),label,barrel,bit,extra,scope,button,result);
 button.onclick=()=>{
  const length=input.value===''?0:input.valueAsNumber;
  const {items,room,selected}=app.adapter,id=selected?.assistant_carcass?.group_id;
  result.replaceChildren();
  try{
   if(!Number.isFinite(length)||length<0)throw Error('Укажите длину инструмента в мм.');
   const tool={diameter:diameter.value===''?0:diameter.valueAsNumber,tip:tip.value===''?0:tip.valueAsNumber};
   for(const [key,field] of Object.entries({bitDiameter,handDiameter,gripStart}))tool[key]=field.value===''?0:field.valueAsNumber;
   if(tool.tip>length||tool.gripStart>length||(tool.diameter||tool.bitDiameter||tool.handDiameter)&&!length)
    throw Error('Укажите полную длину инструмента с битой и проверьте начало хвата.');
   if(tool.handDiameter&&gripStart.value==='')throw Error('Укажите начало хвата от крепежа.');
   envelopes(tool);
   const groups=new Map();
   for(const it of items){
    const key=it.assistant_carcass?.group_id;
    if(!key||!all.checked&&key!==id)continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(it);
   }
   if(!groups.size)throw Error('Выберите шкаф для проверки.');
   let number=0;
   for(const parts of groups.values()){
    number++;
    if(all.checked)result.append(el('strong',number+'. '+(parts[0].assistant_carcass.name||'Шкаф')));
    const joints=[];
    for(const [title,axes] of [['корпуса',nativeCarcassJoints],['ответных планок',plateAxes],['держателей штанг',rodAxes]]){
     try{joints.push(...axes(parts));}catch(error){result.append(el('p','Проверьте крепёж '+title+' вручную. '+error.message));}
    }
    const rows=approachGaps(items,room,parts,joints,tool);
    if(!rows.length){result.append(el('p','Нет подтверждённых осей. Проверьте крепёж вручную.'));continue;}
    for(const issue of accessMessages(rows,length))result.append(el('p',issue.message));
    const nearest=rows.slice().sort((a,b)=>a.gap-b.gap)[0];
    result.append(el('p','Проверено осей — '+rows.length+'. '+(Number.isFinite(nearest.gap)?'Минимальный просвет '+mm(nearest.gap)+' мм · '+nearest.obstacle+'.':'На линии доступа нет препятствий.')));
    const skipped=joints.filter(j=>['cam','confirmat','rod-holder','hinge-plate'].includes(j.joint_part)).length-rows.length;
    if(skipped)result.append(el('p','Проверьте отдельно оси с неподтверждённым направлением доступа — '+skipped+'.'));
   }
   result.append(el('small','Проверены конфирматы, эксцентрики и известные оси ответных планок и держателей штанг. Диаметры отсчитываются от оси инструмента. Учитываются сквозные вырезы поперёк подхода. Сложные контуры, положение руки и другой крепёж проверьте отдельно.'));
  }catch(error){result.textContent=error.message;}
 };
 const clear=()=>{result.textContent='';};
 input.oninput=diameter.oninput=tip.oninput=all.onchange=handDiameter.oninput=gripStart.oninput=bitDiameter.oninput=clear;
 return {box,clear};
}
