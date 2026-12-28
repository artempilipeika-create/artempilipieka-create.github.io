import {featureBox,featureWall} from './room-plan.mjs';
import {bounds,overlaps} from './furniture-core.mjs';
import {localPoint} from './blank-bindings.mjs';
import {furniture,shortenDepth} from './furniture-placement.mjs';
import {preparePipeCuts} from './room-pipe-cuts.mjs';

const {pipeCleared}=globalThis.MF_FURNITURE_CORE;
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function obstacle(b){
 return {minX:b.x-b.w/2,maxX:b.x+b.w/2,minY:b.y-b.h/2,maxY:b.y+b.h/2,minZ:b.z-b.d/2,maxZ:b.z+b.d/2};
}

// Reuse the orthographic machining projection. Sockets remain optional
// mounting points, unlike a pipe they never forbid saving just the survey.
export function socketAccess(items,room){
 const sockets=(room.features||[]).filter(f=>f.kind==='socket');
 if(!sockets.length)return [];
 const units=new Map(furniture(items).map(o=>[o.id,o])),rows=[];
 for(const f of sockets){
  const b=featureBox(f,room,1),box=obstacle(b),wall=featureWall(f,room);
  for(const item of items){
   const id=item.assistant_carcass?.group_id,u=units.get(id),panel=bounds(item,room);
   const aligned=u&&['a','b','c','d'][u.r/90]===wall;
   const rear=aligned&&item.blank_axis==='back';
   const penetration=aligned?localPoint(b,u.r).z+(u.r%180?b.w:b.d)/2-u.back:0;
   // A recessed back can cover a socket without touching the projecting frame.
   const access=obstacle(rear&&penetration>=0?featureBox(f,room,Math.max(f.projection,Math.ceil(u.box.depth))):b);
   if(!overlaps(panel,access,0))continue;
   const pipe={...access,kind:'pipe',id:f.id,name:f.label||'Розетка'};
   if(pipeCleared(item,pipe,room))continue;
   const key=JSON.stringify(['socket',f.id,item.item_id]);
   rows.push({item,pipe,key,f,id,unit:u,depth:aligned&&penetration>0?Math.ceil(penetration):0,contact:overlaps(panel,box,0)});
  }
 }
 return rows;
}

export function resolveSockets(adapter,items,room,choices){
 const rows=socketAccess(items,room),reductions=new Map(),cuts=[],margins=new Map();
 const notes=new Set();
 for(const row of rows){
  const c=choices.get(row.key);
  if(!c||!['keep','cut','shorten','move'].includes(c.mode))throw Error('Выберите решение для каждой детали.');
  if(c.mode==='keep')continue;
  if(c.mode==='move'){
   const f=row.f;
   notes.add('Согласовать перенос · '+(f.label||'Розетка')+' · стена '+featureWall(f,room).toUpperCase()+' · отступ '+f.offset+' мм · от пола '+f.elevation+' мм');
   continue;
  }
  if(!Number.isInteger(c.gap)||c.gap<0)throw Error('Введите целый неотрицательный запас в миллиметрах.');
  if(c.mode==='shorten'){
   if(!row.depth||!row.unit)throw Error('Для этой детали измените глубину в анкете изделия.');
   reductions.set(row.id,Math.max(row.depth+c.gap,reductions.get(row.id)||0));
  }else{
   cuts.push(row);margins.set(row.key,c.gap);
  }
 }
 if(cuts.some(row=>reductions.has(row.id)))throw Error('Для одного шкафа выберите уменьшение глубины или вырезы.');
 const prepared=preparePipeCuts(items,room,cuts,margins);
 const draft=Object.create(adapter,{room:{value:room},state:{value:{...adapter.state,room}}});
 const next=reductions.size?shortenDepth(draft,prepared.items,reductions):prepared.items;
 if(reductions.size&&socketAccess(next,room).some(row=>reductions.has(row.id)&&row.contact))
  throw Error('После уменьшения глубины остались пересечения с розеткой. Проверьте запас и другие розетки.');
 const changes=[...prepared.details.map(({item,cut})=>item.name+' · '+cut.w+' × '+cut.h+' мм'),
  ...[...reductions].map(([id,delta])=>{
   const u=rows.find(p=>p.id===id).unit;
   return u.label+' · глубина '+u.spec.depth+' → '+(u.spec.depth-delta)+' мм, передний край сохранён';
  }),...notes];
 return {items:next,changes,notes:[...notes]};
}

export function showSocketAccess(setup,items,room,rows,pipeMargins){
 const box=el('section');box.id='room-socket-access';box.className='room-survey-card';
 box.append(el('h3','Доступ к розеткам'),el('p','Выберите действие для каждой детали. Проверьте кромку и крепёж. При уменьшении глубины передний край корпуса останется на месте.'));
 const choices=new Map(),ok=el('button','Применить и сохранить замер'),result=el('div');
 ok.type='button';result.setAttribute('role','status');
 const check=()=>{
  result.replaceChildren();
  try{
   const plan=resolveSockets(setup.app.adapter,items,room,choices);
   for(const text of plan.changes)result.append(el('p',text));
   ok.disabled=false;
  }catch(e){result.append(el('p',e.message));ok.disabled=true;}
 };
 for(const {item,unit,pipe,key,depth,contact,f} of rows){
  const label=el('label',[pipe.name,'от пола '+f.elevation+' мм',unit?.label,item.name,contact?'пересечение':'перекрыт доступ'].filter(Boolean).join(' · '));
  const select=el('select'),gap=Object.assign(el('input'),{type:'number',step:'1',min:'0',value:'0'});
  const extra=el('label','Запас, мм');extra.append(gap);
  select.add(new Option('Оставить как есть','keep'));
  if(item.module_type==='blank'&&item.blank_axis!=='front')select.add(new Option(item.blank_axis==='back'?'Вырез в задней стенке':'Вырез в детали','cut'));
  if(depth)select.add(new Option('Уменьшить глубину на '+depth+' мм + запас','shorten'));
  select.add(new Option('Отметить перенос в задании','move'));
  const update=()=>{
   extra.hidden=!['cut','shorten'].includes(select.value);
   choices.set(key,{mode:select.value,gap:gap.valueAsNumber});check();
  };
  select.onchange=gap.oninput=update;label.append(select);box.append(label,extra);
  extra.hidden=true;choices.set(key,{mode:'keep',gap:0});
 }
 ok.onclick=()=>setup.commit(pipeMargins,choices);
 box.append(result,ok);setup.pipeEditor=box;setup.dimensions.prepend(box);
 check();box.scrollIntoView({block:'start'});box.querySelector('select').focus({preventScroll:true});
}
