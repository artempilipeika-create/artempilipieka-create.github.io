import {angleDocument,anglePlan,frontNote,wedgeName} from './blum-angled.mjs';
import {blankItem} from './blanks-model.mjs';
import {blankNativeItem} from './blanks-native.mjs';
const radians=a=>a*Math.PI/180;
const half=x=>Math.floor(2*x+1e-7)/2;
const mm=x=>String(Math.round(x*1000)/1000).replace('.',',');
export function spin(p,angle){
 const c=Math.cos(radians(angle)),s=Math.sin(radians(angle));
 return {x:c*p.x-s*p.z,z:s*p.x+c*p.z};
}
const add=(a,b)=>({x:a.x+b.x,z:a.z+b.z});
const rect=(x,z,u,v)=>[{x,z},{x:u,z},{x:u,z:v},{x,z:v}];
export function gap(a,b){
 let best=-Infinity;
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],r=Math.hypot(p.x-q.x,p.z-q.z);
  const x=(p.z-q.z)/r,z=(q.x-p.x)/r;
  const u=a.map(v=>v.x*x+v.z*z),v=b.map(v=>v.x*x+v.z*z);
  best=Math.max(best,Math.min(...u)-Math.max(...v),Math.min(...v)-Math.max(...u));
 }
 return best;
}
// Shop dimensions refer to the longest finished edge. The datum is the inner
// front arris of the hinge side. Handing is reflected before room rotation.
export function casePlan(input){
 const a=anglePlan(input);
 const {k,height:H,depth,wallRun,leaf,side,dir,axes}=a;
 const theta=radians(k.angle),t=Math.tan(theta),c=Math.cos(theta);
 const W=input.span-16,rear=wallRun-depth,far=W+18,shift=k.shift||0;
 const dx=18*Math.abs(t);
 const opposing=half(-rear+shift+Math.max(W*t,far*t)-3/c);
 const short=opposing-dx;
 const nearZ=Math.min(-1,shift-3/c);
 const cover=half(-rear+nearZ+Math.max(0,W*t));
 const shortCover=half(-rear+nearZ+Math.min(0,W*t));
 const shelf=!!input.shelf;
 if(depth<200)throw Error('Глубина углового шкафа от 200 мм.');
 if(Math.min(shortCover,short,depth-wallRun,depth-18*Math.tan(radians(k.bevel||0)))<(shelf?200:156))
   throw Error('Короткая сторона мала. Увеличьте глубину стойки или уменьшите проекцию. Нужна глубина от '+(shelf?200:156)+' мм на коротком краю.');
 if(Math.max(cover,opposing)>1200)throw Error('Глубина длинной стороны больше 1200 мм. Уменьшите проекцию или глубину.');
 const x=u=>dir*u;
 const opposite=side==='left'?'right':'left';
 const body=[];
 function part(id,name,axis,l,w,u,y,z,poly,note,detail={}){
  body.push({id,name,axis,l,w,x:x(u),y,z,poly,note,high:axis==='horizontal'?18:l,...detail});
 }
 const wallNote=(k.bevel?'Скос снаружи '+k.bevel+'°. ':k.reverseBevel?'Скос изнутри '+k.reverseBevel+'°. ':'')+
 'Ось '+k.plate+' на '+mm(k.axis)+' мм от переднего торца изнутри, шаг 32 мм.';
 part(side,'Стойка петель','side',H,depth,-9,0,rear+depth/2,a.wall,wallNote);
 const z0=rear+opposing-Math.max(0,18*t),z1=rear+opposing+Math.min(0,18*t);
 const end=[{x:x(W),z:rear},{x:x(W),z:z0},{x:x(far),z:z1},{x:x(far),z:rear}];
 part(opposite,'Ответная стойка','side',H,opposing,W+9,0,rear+opposing/2,end,
   'Скос '+Math.abs(k.angle)+'° '+(t>0?'изнутри':'снаружи')+'. Короткая пласть '+mm(short)+' мм.',{opposite:true});
 const ties=[];
 const fixing=(key,hand,z,y)=>ties.push({key,hand,x:hand===side?0:x(W),y,z});
 function level(id,name,y,inset,retreat){
  const max=cover-inset-retreat,min=shortCover-inset-retreat;
  const left=t>0?min:max,right=t>0?max:min;
  const lo=rear+inset,hi=lo+max;
  const poly=[{x:0,z:lo},{x:0,z:lo+left},{x:x(W),z:lo+right},{x:x(W),z:lo}];
  const ends=dir===1?[left,right]:[right,left];
  part(id,name,'horizontal',W,max,W/2,y,(lo+hi)/2,poly,
    'Трапеция. От задней кромки слева '+mm(ends[0])+' мм, справа '+mm(ends[1])+' мм. Скос спереди. Взгляд на шкаф спереди.',{ends});
  // Allow for the screw entering the sloping panel by 32 mm.
  for(const [hand,l] of [[side,left],[opposite,right]]){
   const f=Math.max(50,Math.ceil(36*Math.abs(t))+12);
   for(const pos of [44,l-f])fixing(id,hand,lo+pos,y+9);
  }
 }
 level('bottom','Дно',0,0,0);
 level('top','Крыша',H-18,0,0);
 part('rear','Задняя стенка','front',H-36,W,W/2,18,rear+9,rect(0,rear,x(W),rear+18),'Между стойками, дном и крышей. ЛДСП 18 мм.');
 for(const hand of [side,opposite])for(const y of H>950?[70,Math.floor(H/2),H-70]:[70,H-70])fixing('rear',hand,rear+9,y);
 if(shelf){
  const y=Math.floor(H/2)-9-(axes.length===3?70:0);
  if(axes.some(v=>Math.abs(v+1.5-y-9)<44))throw Error('Полка попадает на петлю. Измените высоту или уберите полку.');
  level('shelf','Закреплённая полка',y,18,18);
 }
 const bounds=body.flatMap(p=>p.poly).concat(leaf);
 const l=Math.min(...bounds.map(p=>p.x)),r=Math.max(...bounds.map(p=>p.x));
 const front=Math.max(...bounds.map(p=>p.z));
 const width=Math.ceil(r-l-1e-6),envelope=Math.ceil(front-rear-1e-6);
 if(envelope>1200)throw Error('Полная глубина с фасадом больше 1200 мм.');
 const origin={x:-(l+r)/2,z:-rear-envelope/2};
 const result={...a,body,ties,opposite,opposing,cover,shortCover,origin,breadth:width,envelope};
 if(body.some(p=>gap(p.poly,leaf)<.5))throw Error('Закрытый фасад касается корпуса. Проверьте угол и толщину.');
 return result;
}
export function opened(plan,degrees){
 const p=plan.leaf[3];
 return plan.leaf.map(q=>add(p,spin({x:q.x-p.x,z:q.z-p.z},plan.dir*degrees)));
}
export function toWorld(it,plan,p){
 return add(it,spin(add(plan.origin,p),it.rotation));
}
export function swingCheck(plan,item,items=[],room=null){
 const {k,body,origin}=plan,obstacles=body.map(p=>({poly:p.poly,name:p.name}));
 const local=p=>{const q=spin({x:p.x-item.x,z:p.z-item.z},-item.rotation);return {x:q.x-origin.x,z:q.z-origin.z}};
 for(const it of items){
  if(it.item_id===item.item_id)continue;
  const y=it.elevation_mm||0,b=item.elevation_mm||0;
  if(y>=b+plan.height-1.5||y+it.height<=b+1.5)continue;
  const poly=rect(-it.width/2,-it.depth/2,it.width/2,it.depth/2).map(p=>local(add(it,spin(p,it.rotation))));
  obstacles.push({poly,name:it.name});
 }
 const core=globalThis.MF_FURNITURE_CORE;
 if(room&&core)for(const o of core.roomObstacles(room)){
  const bottom=item.elevation_mm||0;
  if(o.minY>=bottom+plan.height-1.5||o.maxY<=bottom+1.5)continue;
  obstacles.push({name:o.name,poly:rect(o.minX,o.minZ,o.maxX,o.maxZ).map(local)});
 }
 let min=Infinity;
 for(let a=0;a<=k.swing;a++){
  const poly=opened(plan,a);
  for(const o of obstacles){
   const d=gap(poly,o.poly);
   if(d<.05)return {limit:Math.max(0,a-1),hit:o.name,min};
   min=Math.min(min,d);
  }
  if(room&&poly.some(v=>{const p=toWorld(item,plan,v);return Math.abs(p.x)>room.width/2+.01||Math.abs(p.z)>room.depth/2+.01}))
   return {limit:Math.max(0,a-1),hit:'стена',min};
 }
 return {limit:k.swing,min};
}
export function caseError(it,items,room){
 const plan=checkedPlan(it),result=swingCheck(plan,it,items,room);
 return result.hit?'Открывание до '+result.limit+'° из '+plan.k.swing+'°. Мешает «'+result.hit+'». Переставьте шкаф или смените навеску.':'';
}
export function caseItem(input,previous={}){
 const {key,span,side,height,depth,body,face}=input;
 const blum_case={key,span,side,height,depth,shelf:!!input.shelf};
 const p=casePlan(blum_case);
 return {...previous,module_type:'blum_case',item_id:previous.item_id||crypto.randomUUID(),
   name:'Угловой шкаф Blum · '+p.k.article+' · '+p.k.angle+'° · №'+p.k.number,
   width:p.breadth,height,body_height:height,countertopEnabled:false,depth:p.envelope,base:'wall',base_height:0,worktop_thickness:0,
   elevation_mm:input.elevation??previous.elevation_mm??0,layout:'doors',drawers:0,handles:'handleless',shelves:[],
   x:previous.x??0,z:previous.z??0,rotation:previous.rotation??0,body_variant_id:body,
   front_variant_id:p.thickness===6?null:face,blum_case};
}
export function checkedPlan(it){
 const p=casePlan(it.blum_case);
 if(!it.body_variant_id||(!it.front_variant_id)!==(p.thickness===6)||p.breadth!==it.width||p.height!==it.height||p.envelope!==it.depth)
  throw Error('Повторите расчёт углового шкафа. Изменены габариты или материал.');
 return p;
}
export function caseNative(it,lookup,number=1){
 const p=checkedPlan(it),k=p.k,id=it.item_id;
 const body=lookup(it.body_variant_id),face=p.thickness===6?body:lookup(it.front_variant_id);
 if(!body||!face||[body,face].some(m=>+m.thickness!==18))throw Error('Для углового шкафа выберите материал 18 мм.');
 const [wall,door,...hinges]=angleDocument(it.blum_case,body,face,it.name,id).items;
 const rows=p.body.map(part=>{
  if(part.id===p.side)return {...wall,name:part.name,production_note:part.note};
  const b=blankItem({item_id:id+':'+part.id,name:part.name,axis:part.axis,length:part.l,partWidth:part.w,
   x:part.x,z:part.z,elevation:part.y,thickness:18,edges:'1111',blank_edge_thickness_mm:1,body_variant_id:it.body_variant_id});
  const native=blankNativeItem(b,body);
  native.production_note=part.note;
  if(part.ends)native.blum_slope=part.ends;
  if(part.opposite)native.blum_opposite=k.sha;
  return native;
 });
 rows.push(door,...hinges);
 for(const t of p.ties){
  rows.push({name:'Конфирмат 7×50 · '+p.body.find(i=>i.id===t.key).name,joint_part:'confirmat',
    source_file:'Конфермат.fr3d',source_sha256:'af876819d041ee19ab0217cc9d266210c70480206a1de1652847c12d7af65783',
    host_blank_id:id+':'+t.hand,joined_panel_id:id+':'+t.key,rotation:t.hand==='left'?0:180,
    position:{x:t.x,y:t.y,z:t.z},elastic_resize:false});
 }
 for(const [i,row] of rows.entries()){
  row.position={...toWorld(it,p,row.position),y:row.position.y+(it.elevation_mm||0)};
  row.rotation=(row.rotation+it.rotation)%360;
  row.index=i+1;row.blum_case_sha=k.sha;
  row.cabinet_block={id,name:it.name,part_name:row.name};
  row.assembly_module={number,name:it.name,width:it.width,part:row.blank?i+1:null,item:row.blank_item_id??row.host_blank_id};
 }
 return rows;
}
// The server and the planner share the dimensions and the drilling table.
export function caseSchedule(it){
 const p=checkedPlan(it),k=p.k,n=p.axes.length,thin=p.thickness===6,hardware=[],holes=[];
 const buy=(article,name,qty)=>hardware.push({article,name,qty,unit:'pcs'});
 const drill=(diameter,count,kind='blind')=>holes.push({diameter,count,kind});
 buy(k.article,'Blum · петля '+k.article,n);
 buy(k.plate,'Blum · планка '+k.plate+' H'+k.high,n);
 if(k.wedge)buy(k.wedge,'Blum · клин '+k.wedge,n*(k.wedges||1));
 if(k.kind==='mirror')buy('70T4568C-500SANI','Blum · площадка CRISTALLO для зеркала',n);
 if(k.kind==='glass'){
  buy('84.4140','Blum · колпачок стеклянной двери',n);
  drill(26,n,'through');
 }else if(!thin){drill(k.bore??35,n);drill(2,2*n)}
 drill(k.diameter,2*n);
 const screws=2*n*((thin?0:1)+(k.diameter===2?1:0));
 if(screws)buy('20646','Саморез 3,5×16 мм · петли и планки Blum',screws);
 buy('73116','Конфирмат 7×50',p.ties.length);
 drill(8,p.ties.length,'through');drill(5,p.ties.length,'end');
 const door={name:'Фасад',axis:'front',id:'door-'+p.side,l:p.h,w:p.width,note:
   k.article+' · '+frontNote(k)+(k.leafBevel?' Скос с тыльной стороны '+k.leafBevel+'°.':'')+
   ' Оси от низа '+p.axes.map(mm).join(' / ')+' мм.'};
 const panels=[...p.body,door].map(q=>{
  const face=q===door,glass=face&&thin,cuts=[],edges=[],length=q.l,width=q.w;
  const bevel=face?k.leafBevel:q.opposite?Math.abs(k.angle):q.id===p.side?k.bevel||k.reverseBevel:0;
  if(bevel)cuts.push({key:'blum-bevel-'+bevel,name:'Скос торца '+bevel+'°',mm:length});
  const slope=q.ends?Math.round(Math.hypot(length,q.ends[0]-q.ends[1])*1000)/1000:0;
  if(slope)cuts.push({key:'curveCut',mm:slope,name:'Раскрой трапеции по наклонному краю'});
  if(!glass)for(const span of ['length','width'])for(const side of [0,1]){
    const distance=span==='length'?(slope&&!side?slope:length):q.ends?.[side]??width;
    edges.push({side,span,mm:distance,thick:1,clip:true});
  }
  return {id:it.item_id+':'+q.id,name:q.name,length,width,role:face?'front':'body',
   thickness:face?p.thickness:18,variant:face?it.front_variant_id:it.body_variant_id,glass,edges,cuts,
   materialName:glass?frontLabelText(k):null,angleGlass:glass?k.kind:null,productionNote:q.note};
 });
 return {panels,hardware,holes};
}
function frontLabelText(k){return k.kind==='glass'?'Стекло 6 мм':'Зеркало 6 мм'}

if(typeof window!=='undefined')globalThis.MF_BLUM_CASE={caseNative,caseError};
