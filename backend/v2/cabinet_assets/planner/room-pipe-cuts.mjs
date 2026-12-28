import {bounds,overlaps,roomObstacles} from './furniture-core.mjs';
import {bounds as openingBounds,openingError,openingTitles} from './panel-openings.mjs';
const {pipeCut,pipeCleared}=globalThis.MF_FURNITURE_CORE;
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});

// Every accepted change is an ordinary through cut, including its copy in
// the questionnaire. Old cuts and machining never get removed automatically.
export function pipeIntersections(items,room){
 const pipes=roomObstacles(room).filter(p=>p.kind==='pipe'),rows=[];
 if(!pipes.length)return rows;
 for(const item of items){
  const box=bounds(item,room);
  for(const pipe of pipes){
   if(!overlaps(box,pipe,0)||pipeCleared(item,pipe,room))continue;
   rows.push({item,pipe,key:JSON.stringify([item.item_id,pipe.id])});
  }
 }
 return rows;
}

function touchesMachining(item,cut){
 const W=item.blank_width_mm,L=item.blank_length_mm;
 const [x,y,a,b]=openingBounds(cut,W,L);
 return item.blank_machining?.find(op=>{
  const along=op.edge.startsWith('x'),width=op.width??item.blank_thickness_mm;
  const near=op.edge.endsWith('0'),offset=op.offset??0;
  const p=along?(near?offset:W-offset-width):op.start||0;
  const q=along?op.start||0:(near?offset:L-offset-width);
  return x<(along?p+width:W-(op.end||0))&&a>p&&y<(along?L-(op.end||0):q+width)&&b>q;
 });
}

export function preparePipeCuts(items,room,rows,margins){
 const edits=new Map(),templates=new Map(),details=[];
 for(const {item,pipe,key} of rows){
  const choice=margins.get(key),margin=typeof choice==='number'?choice:choice?.gap;
  const diameter=choice?.diameter??0;
  if(!Number.isFinite(margin)||margin<0)throw Error('Для каждой детали укажите запас от 0 мм.');
  if(!Number.isFinite(diameter)||diameter<0)throw Error('Проверьте диаметр фрезы.');
  const radius=diameter/2;
  // The straight sides need additional space so the filed radius clears
  // the specified rectangular envelope, including its corner allowances.
  const cut=pipeCut(item,pipe,room,margin+radius*(1-Math.SQRT1_2)),name=item.name||'Модуль';
  if(!cut||item.draft_execution||item.kitchen_trim||item.drawer_kit||item.blank_axis==='front')
    throw Error(name+' · для этого элемента автоматический вырез недоступен. Измените расположение или конструкцию.');
  if(diameter){cut.r=radius;cut.cutterDiameter=diameter;}
  const cuts=[...(edits.get(item)??item.blank_cutouts??[]),cut];
  const error=openingError({...item,blank_cutouts:cuts});
  if(error)throw Error(name+' · '+error);
  if(!pipeCleared({...item,blank_cutouts:cuts},pipe,room))throw Error(name+' · проверьте радиус и запас под трубу.');
  const prior=touchesMachining(item,cut);
  if(prior)throw Error(name+' · вырез пересекает '+(prior.lightSystem?'паз подсветки':'обработку')+'. Сверьте деталь на чертеже.');
  edits.set(item,cuts);
  const owner=item.assistant_carcass;
  if(owner){
   const part=item.item_id.slice(owner.group_id.length+1);
   if(!/^[a-z][a-z0-9-]{0,64}$/.test(part))throw Error(name+' · проверьте вырез в конструкторе.');
   if(!templates.has(owner.group_id))templates.set(owner.group_id,{...owner.spec.cutouts});
   const spec=templates.get(owner.group_id);
   spec[part]=structuredClone(cuts);
   if(Object.keys(spec).length>100)throw Error('Доступно до 100 деталей с вырезами на шкаф.');
  }
  details.push({cut,item});
 }
 return {details,items:items.map(item=>{
  const owner=item.assistant_carcass,cutouts=templates.get(owner?.group_id);
  if(!edits.has(item)&&!cutouts)return item;
  const next={...item};
  if(edits.has(item))next.blank_cutouts=edits.get(item);
  if(cutouts)next.assistant_carcass={...owner,spec:{...owner.spec,cutouts}};
  return next;
 })};
}

export function showPipeCuts(setup,items,room,rows){
 const box=el('section');box.id='room-pipe-cuts';box.className='room-survey-card';
 box.append(el('h3','Вырезы под трубы · '+rows.length),
   el('p','Запас задаётся для каждой детали со всех сторон от габарита трубы. Границы округляются наружу до миллиметра. Проверьте крепёж и кромку на чертеже. Передача с вырезами в БАЗИС требует согласования с цехом.'));
 box.append(el('small','Диаметр фрезы укажите по данным цеха. Пустое поле оставляет прямой угол. При скруглении вырез расширяется, чтобы сохранить запас в углах.'));
 const margins=new Map(),labels=[],result=el('p'),ok=el('button','Создать вырезы и сохранить замер');
 ok.type='button';result.setAttribute('role','status');
 const check=()=>{
  labels.forEach(label=>label.textContent='');
  try{
   const next=preparePipeCuts(items,room,rows,margins);
   next.details.forEach(({cut,item},i)=>{
    const [u,v]=openingBounds(cut,item.blank_width_mm,item.blank_length_mm);
    labels[i].textContent=openingTitles[cut.kind]+' · '+cut.w+' × '+cut.h+' мм · X '+u+' / Y '+v+(cut.r?' · R'+cut.r:'');
   });
   result.textContent='';ok.disabled=false;
  }catch(error){result.textContent=error.message;ok.disabled=true;}
 };
 for(const {item,pipe,key} of rows){
  const label=el('label',[pipe.name,item.assistant_carcass?.name,item.name,'Запас, мм'].filter(Boolean).join(' · '));
  const input=Object.assign(el('input'),{type:'number',step:'any',min:'0',value:'0'});
  const tool=el('label','Диаметр фрезы, мм · '+item.name);
  const diameter=Object.assign(el('input'),{type:'number',step:'any',min:'0',placeholder:'Без скругления'});
  margins.set(key,0);input.oninput=diameter.oninput=()=>{
   margins.set(key,{gap:input.valueAsNumber,diameter:diameter.value===''?0:diameter.valueAsNumber});check();
  };
  const text=el('small');labels.push(text);label.append(input);tool.append(diameter,text);box.append(label,tool);
 }
 ok.onclick=()=>setup.commit(margins);
 box.append(result,ok);setup.pipeEditor=box;setup.dimensions.prepend(box);
 check();box.scrollIntoView({block:'start'});box.querySelector('input').focus({preventScroll:true});
}
