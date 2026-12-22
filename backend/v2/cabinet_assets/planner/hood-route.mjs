import {localPoint} from './blank-bindings.mjs';
import {featureBox} from './room-plan.mjs';
import {hoodDimensions} from './hood-case.mjs';
import {backSideTrim} from './panel-machining.mjs';

export const ventTargets=room=>(room.features??[]).filter(f=>['shaft','ventilation'].includes(f.kind));
export const hoodOwners=items=>items.flatMap(p=>{
 const m=p.assistant_carcass;
 return m?.spec.kitchenHood&&p.item_id===m.group_id+':left'?[m]:[];
});
const fail=message=>{throw Error(message);};
const same=(a,b)=>Math.abs(a-b)<.51;
export function hoodRow(items,owner){
 const src=items.find(i=>i.item_id===owner+':left'),s=src?.assistant_carcass?.spec;
 if(!s?.kitchenHood)fail('Выберите шкаф под вытяжку.');
 const rotation=src.rotation,wall='abcd'[rotation/90];
 const local=p=>localPoint(p,rotation);
 const boxes=[];
 for(const p of items){
  const m=p.assistant_carcass,v=m?.spec;
  if(!v?.kitchenModel?.startsWith('wall-')||p.rotation!==rotation)continue;
  const key=p.item_id.slice(m.group_id.length+1),tier=key==='mezz-left'?'mezz':'body';
  if(key!=='mezz-left'&&key!=='left')continue;
  const {x,z}=local(p),l=x-p.width/2,rear=z-p.depth/2-backSideTrim(v.backMount,'left');
  const top=tier==='mezz'||v.kitchenModel==='wall-loft';
  const base=m.position.elevation_mm+(tier==='mezz'?v.height:0);
  const height=tier==='mezz'?v.surround.upper.height:v.height;
  boxes.push({id:m.group_id,name:m.name,l,r:l+v.width,rear,front:z+p.depth/2,base,top:base+height,tier,loft:top,spec:v});
 }
 const source=boxes.find(b=>b.id===owner&&!b.loft);
 if(!source)fail('Не найдена левая стенка шкафа вытяжки.');
 const row=boxes.filter(b=>b.front>source.rear+.5&&b.rear<source.front-.5).sort((a,b)=>a.l-b.l||a.base-b.base);
 const count=[0,0];
 for(const b of row)b.code=(b.loft?'А':'В')+(++count[Number(b.loft)]);
 return {source,row,wall,rotation};
}

export function planHood(items,room,owner,{target='',height=0,cover='box',overrides={},shields={}}={}){
 const layout=hoodRow(items,owner),{source,row,rotation,wall}=layout;
 const spec=source.spec,h=spec.kitchenHood,{x,z}=hoodDimensions(spec);
 const origin=source.l+x,depth=source.rear+z,r=h.diameter/2;
 const selected=ventTargets(room).find(f=>f.id===target);
 const shaft=selected?.kind==='shaft';
 if(target&&!selected)fail('Точка вентиляции удалена. Выберите другую точку или выход вверх.');
 if(selected&&selected.wall!==wall)fail('Точка на другой стене. Угловой маршрут через две стены нужно проверить отдельно.');
 const output=selected&&featureBox(selected,room),pos=output&&localPoint(output,rotation);
 if(selected&&!shaft&&Math.min(selected.width,selected.height)<h.diameter)fail('Размер отверстия в стене меньше заданного диаметра выреза.');
 const end=shaft?pos.x-Math.sign(pos.x-origin)*selected.width/2:pos?.x??origin;
 const right=end>origin,side=right?'right':'left',other=right?'left':'right';
 const above=b=>row.find(v=>v!==b&&same(v.base,b.top)&&v.l<origin&&v.r>origin);
 const upper=above(source);
 const maxTop=upper?.top??source.top;
 let cy=selected?(shaft?height||Math.floor(maxTop-r-130):output.y):maxTop;
 if(shaft&&(cy+r>selected.height||cy-r<0||depth-r<pos.z-selected.projection/2||depth+r>pos.z+selected.projection/2))
  fail('Канал выходит за габарит вентшахты. Проверьте её глубину, высоту и положение.');
 if(2*cy%1||selected&&cy+r>room.height||!selected&&cy>room.height)fail('Над каналом недостаточно места до потолка.');
 if(selected&&cy-r<source.base+h.rise+spec.thickness+8)fail('Вентиляция слишком низко относительно ниши вытяжки.');
 const route=[],jobs=new Map();
 function put(b,entry,exit,ax=origin){
  const ref=b.spec.kitchenVent;
  if(ref&&ref.owner!==owner||b.id!==owner&&b.spec.kitchenHood)fail(b.code+' · место занято другой вытяжкой.');
  const vertical=exit==='top',style=vertical?'box':overrides[b.code]??cover;
  const run={tier:b.tier,entry,exit,x:ax-b.l,z:depth-b.rear,y:vertical?0:cy-b.base,diameter:h.diameter,
   channel:h.channel,coverDepth:source.rear+h.coverDepth-b.rear,cover:style};
  if(!vertical&&(run.y<r+2*b.spec.thickness+8||cy+r>b.top-b.spec.thickness-8))
   fail(b.code+' · Ø'+h.diameter+' попадает на стык ярусов или горизонт. Уточните высоту подключения.');
  if(!Number.isInteger(2*run.coverDepth)||run.z-r<3||run.coverDepth>b.front-b.rear-5)
   fail(b.code+' · изменилась глубина или отступ от стены. Проверьте положение шкафов.');
  const j=jobs.get(b.id)??{owner,target,cover,height:shaft?cy:0,runs:[],...(h.construction?{insertMount:true}:{})};
  if(h.shieldMount){
   j.shieldMount=h.shieldMount;
   const prev=b.id===owner?h:b.spec.kitchenVent;
   const keep=b.id===owner||prev?.owner===owner&&prev.shieldMount===h.shieldMount;
   const custom=shields[b.id]??(keep?prev?.shieldOverrides:null);
   if(custom&&Object.keys(custom).length)j.shieldOverrides={...custom};
  }
  j.runs.push(run);jobs.set(b.id,j);route.push({box:b,run});
 }
 let current=source,entry='hood';
 while(!selected||cy>current.top){
  if(selected&&cy-r<current.top+3)fail(current.code+' · отвод попадает на перекрытие. Проверьте высоту от пола.');
  put(current,entry,'top');
  const next=above(current);
  if(!next){
   if(row.some(b=>b!==current&&b.l<origin+r&&b.r>origin-r&&b.base>=current.top-.5&&(!selected||cy+r>b.base)))
    fail(current.code+' · проверьте стык с антресолью. Нельзя провести воздуховод через разрыв или стойку.');
   break;
  }
  current=next;entry='bottom';
 }
 const outside=selected&&cy>current.top;
 if(selected&&!outside){
  if(!shaft&&Math.abs(origin-end)>.5&&Math.abs(origin-end)<h.diameter)
   fail('Для двух поворотов в одном модуле не хватает расстояния. Совместите оси или проверьте смещение.');
  for(let n=0;n<=row.length;n++){
   const boundary=right?current.r:current.l;
   if(shaft&&same(end,boundary)){put(current,entry,side);break;}
   if(!shaft&&end>current.l&&end<current.r){
    if(Math.min(end-current.l,current.r-end)<r+current.spec.thickness+5)
     fail(current.code+' · выход в стену попадает на стойку.');
    put(current,entry,'back',entry==='left'||entry==='right'?end:origin);
    // The outlet centre may differ from the riser centre inside one box.
    route.at(-1).run.outlet=end-current.l;
    break;
   }
   if((right?end<boundary:end>boundary)||same(end,boundary))fail(current.code+' · выход попадает на стык шкафов.');
   put(current,entry,side,(current.l+current.r)/2);
   if(entry==='bottom'||entry==='hood')route.at(-1).run.x=origin-current.l;
   const next=row.find(b=>b!==current&&same(right?b.l:b.r,boundary)&&b.base<=cy&&b.top>=cy);
   if(!next)fail(current.code+' · до вентиляции есть разрыв ряда. Проверьте соседний шкаф и его высоту.');
   current=next;entry=other;
  }
 }else if(outside){
  for(const b of row)if(b.r>Math.min(end,origin)&&b.l<Math.max(end,origin)&&cy-r<b.top&&cy+r>b.base)
   fail(b.code+' · канал над кухней пересекает соседний модуль.');
 }
 const left=Math.min(origin,end),rightEdge=Math.max(origin,end);
 if(selected)for(const it of items){
  if(row.some(b=>b.id===it.assistant_carcass?.group_id)||it.kitchen_trim)continue;
  const local=localPoint(it,rotation),across=(it.rotation??0)%180===rotation%180;
  const w=(across?it.width:it.depth)/2,b=(across?it.depth:it.width)/2,base=it.elevation_mm??0;
  if(base<cy+r&&base+it.height>cy-r&&local.x+w>left&&local.x-w<rightEdge&&Math.abs(local.z-depth)<b+r)
   fail('На пути воздуховода стоит «'+it.name+'». Выберите другой маршрут.');
 }
 return {...layout,jobs,route,origin,end,cy,outside,shaft,selected};
}

// Never trust an old drawing after room edits, row moves, or deleting a host.
export function routeIssue(items,room){
 const owners=new Map(hoodOwners(items).map(m=>[m.group_id,m]));
 const active=new Map();
 for(const p of items){
  const m=p.assistant_carcass,v=m?.spec.kitchenVent;
  if(!v)continue;
  if(!owners.has(v.owner))return 'Вытяжка удалена. Уберите оставшийся короб.';
  active.set(m.group_id,v);
 }
 for(const [id,m] of owners){
  const v=active.get(id);
  try{
   const {jobs}=planHood(items,room,id,v);
   if(!v&&jobs.size===1)continue;
   for(const [gid,j] of jobs){
    const was=active.get(gid);
    if(was?.owner!==id||j.runs.length!==was.runs.length||
       j.runs.some((run,i)=>Object.entries(run).some(([k,n])=>k!=='cover'&&n!==was.runs[i][k])))
     return 'Изменилось положение вытяжки или вентиляции. Пересчитайте короб.';
   }
   if([...active].some(([gid,a])=>a.owner===id&&!jobs.has(gid)))return 'Изменился состав шкафов. Пересчитайте короб.';
  }catch(error){return error.message;}
 }
 return '';
}
