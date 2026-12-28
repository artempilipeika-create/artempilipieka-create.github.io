import {bounds,overlaps,roomObstacles} from './furniture-core.mjs';
import {bounds as openingBounds,openingError,openingTitles} from './panel-openings.mjs';
import {edgeLabels,panelEdges} from './panel-machining.mjs';
import {mountingMarks,openingWarning} from './panel-opening-hardware.mjs';
import {capKey,trimRole} from './wardrobe-cap-link.mjs';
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

// Preserve the measured box and outward rounding from pipeCut, including
// on rotated items. The four additions are local panel coordinates.
export function pipeProfile(item,pipe,room,choice){
 const margin=typeof choice==='number'?choice:choice?.gap;
 const diameter=choice?.diameter??0,shape=choice?.shape??'auto';
 const extras=panelEdges.map(k=>choice?.extra?.[k]??0);
 if(![margin,...extras].every(n=>Number.isFinite(n)&&n>=0))throw Error('Для каждой детали укажите запас от 0 мм.');
 if(!Number.isFinite(diameter)||diameter<0)throw Error('Проверьте диаметр фрезы.');
 if(!['auto','circle','oval'].includes(shape)||diameter&&shape!=='auto')throw Error('Проверьте форму выреза и диаметр фрезы.');
 const W=item.blank_width_mm,L=item.blank_length_mm,r=diameter/2;
 const gap=margin+r*(1-Math.SQRT1_2);
 const initial=pipeCut(item,pipe,room,gap);
 if(!initial)return null;
 const frame=openingBounds(initial,W,L);
 for(const [i,n] of extras.entries()){
  if(!n)continue;
  const index=[0,2,1,3][i];
  frame[index]=openingBounds(pipeCut(item,pipe,room,gap+n),W,L)[index];
 }
 const [u,v,a,b]=frame,w=a-u,h=b-v;
 if(shape!=='auto'){
  // The actual pipe cross section is not inferred. Inscribe the entire
  // clearance rectangle in the chosen round or elliptical opening.
  const circle=shape==='circle',d=Math.ceil(Math.hypot(w,h));
  const width=circle?d:Math.ceil(w*Math.SQRT2),height=circle?d:Math.ceil(h*Math.SQRT2);
  const x=(u+a-width)/2,y=(v+b-height)/2;
  if(x<=0||y<=0||x+width>=W||y+height>=L)throw Error('Отверстие выходит на торец. Для прохода с края выберите автоматическую форму.');
  return {x,y,w:width,h:height,kind:shape,fromX:false,fromY:false};
 }
 const fromX=a===W,fromY=b===L,x=fromX?0:u,y=fromY?0:v;
 return {x,y,w,h,fromX,fromY,kind:!x&&!y?'corner':!x||!y?'notch':'rect',...(diameter?{r,cutterDiameter:diameter}:{})};
}

// A single cutter path for several pipes is opt-in. Combine only the new
// profiles; never enlarge, move or replace a cut already in the project.
export function pipeGroups(rows,margins){
 const result=[],merged=new Map();
 for(const row of rows){
  if(margins.get(row.key)?.together!==true){result.push([row]);continue;}
  if(!merged.has(row.item.item_id)){
   const group=[];result.push(group);merged.set(row.item.item_id,group);
  }
  merged.get(row.item.item_id).push(row);
 }
 return result;
}

function sharedCut(group,room,margins){
 const {item,pipe,key}=group[0],choice=margins.get(key);
 if(group.length===1)return pipeProfile(item,pipe,room,choice);
 const diameter=choice.diameter??0,W=item.blank_width_mm,L=item.blank_length_mm;
 const boxes=group.map(row=>{
  const c=margins.get(row.key);
  if((c.shape??'auto')!=='auto'||(c.diameter??0)!==diameter)
   throw Error('Для одного выреза выберите автоматическую форму и одинаковый диаметр фрезы.');
  const cut=pipeProfile(item,row.pipe,room,c);
  if(!cut)throw Error('Пересечение изменилось. Повторите замер.');
  return openingBounds(cut,W,L);
 });
 const [u,v,a,b]=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...boxes.map(p=>p[i])));
 const fromX=a===W,fromY=b===L,x=fromX?0:u,y=fromY?0:v;
 return {x,y,w:a-u,h:b-v,fromX,fromY,kind:!x&&!y?'corner':!x||!y?'notch':'rect',
  ...(diameter?{r:diameter/2,cutterDiameter:diameter}:{})};
}

export function preparePipeCuts(items,room,rows,margins){
 const edits=new Map(),templates=new Map(),details=[];
 for(const group of pipeGroups(rows,margins)){
  const {item}=group[0],cut=sharedCut(group,room,margins),name=item.name||'Модуль';
  const row=item.assistant_carcass?.row,boardKey=item.item_id.split(':').at(-1);
  if(item.blank_cap_run||item.blank_plinth_run||row?.plinth==='shared'&&boardKey==='plinth'||
     row?.capLimit&&capKey(boardKey)||row?.trimRuns?.[trimRole(boardKey)])
   throw Error(name+' · для выреза сначала разделите общую планку в настройках ряда.');
  if(!cut||item.draft_execution||item.kitchen_trim||item.drawer_kit||
     item.blank_axis==='front'&&(item.assistant_carcass||item.blank_front_material||item.blank_front_frame||item.blank_edge_pull))
    throw Error(name+' · для этого элемента автоматический вырез недоступен. Измените расположение или конструкцию.');
  const cuts=[...(edits.get(item)??item.blank_cutouts??[]),cut];
  const error=openingError({...item,blank_cutouts:cuts});
  if(error)throw Error(name+' · '+error);
  if(group.some(({pipe})=>!pipeCleared({...item,blank_cutouts:cuts},pipe,room)))throw Error(name+' · проверьте радиус и запас под трубу.');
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
  details.push({cut,item,keys:group.map(r=>r.key)});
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
 const margins=new Map(),labels=new Map(),result=el('p'),ok=el('button','Создать вырезы и сохранить замер');
 const counts=new Map();
 for(const row of rows)counts.set(row.item.item_id,1+(counts.get(row.item.item_id)??0));
 if([...counts.values()].some(n=>n>1))box.append(el('small','Для близких труб на одной детали можно отметить один общий вырез. Материал между выбранными трубами тоже будет снят.'));
 const marks=new Map(),groups=new Set(rows.map(r=>r.item.assistant_carcass?.group_id).filter(Boolean));
 const review=new Set();
 for(const id of groups){
  const group=items.filter(i=>i.assistant_carcass?.group_id===id);
  const {marks:known,unchecked}=mountingMarks(group);
  for(const [key,points] of known)marks.set(key,points);
  for(const label of unchecked)review.add(label);
 }
 if(review.size)box.append(el('small','Сверьте вручную непроверенные оси — '+[...review].join(', ')+'.'));
 ok.type='button';result.setAttribute('role','status');
 const check=()=>{
  let blocked=false;
  for(const group of pipeGroups(rows,margins)){
   const report=(message,issue)=>{
    for(const {key} of group){
     const label=labels.get(key);
     label.textContent=message;
     label.className=issue?'opening-issue':'';
    }
   };
   try{
    const {cut,item}=preparePipeCuts(items,room,group,margins).details[0];
    const [u,v]=openingBounds(cut,item.blank_width_mm,item.blank_length_mm);
    const warning=openingWarning(item,cut,marks.get(item.item_id));
    const title=group.length>1?'Общий вырез · труб '+group.length+' · ':'';
    report(title+openingTitles[cut.kind]+' · '+cut.w+' × '+cut.h+' мм · X '+u+' / Y '+v+(cut.r?' · R'+cut.r:'')+(warning?' · '+warning:''),warning);
   }catch(error){report(error.message,true);blocked=true;}
  }
  if(blocked){result.textContent='Проверьте отмеченные детали. Остальные вырезы показаны для сверки.';ok.disabled=true;return;}
  try{
   const plan=preparePipeCuts(items,room,rows,margins);
   result.textContent='Пересечений '+rows.length+' · новых вырезов '+plan.details.length;ok.disabled=false;
  }catch(error){result.textContent=error.message;ok.disabled=true;}
 };
 for(const {item,pipe,key} of rows){
  const label=el('label',[pipe.name,item.assistant_carcass?.name,item.name,'Запас, мм'].filter(Boolean).join(' · '));
  const input=Object.assign(el('input'),{type:'number',step:'any',min:'0',value:'0'});
  const tool=el('label','Диаметр фрезы, мм · '+item.name);
  const diameter=Object.assign(el('input'),{type:'number',step:'any',min:'0',placeholder:'Без скругления'});
  const more=el('details'),shape=el('select'),extra={};
  const together=Object.assign(el('input'),{type:'checkbox'});
  more.append(el('summary','Форма и дополнительный запас по торцам'));
  shape.setAttribute('aria-label','Форма выреза под трубу · '+item.name);
  for(const [code,name] of [['auto','Автоматически'],['circle','Круглое отверстие'],['oval','Овальное отверстие']])shape.append(new Option(name,code));
  more.append(shape,el('small','В круг и овал вписывается весь прямоугольный габарит с запасом. Дополнительные значения прибавляются к общему запасу.'));
  const update=()=>{
   diameter.disabled=shape.value!=='auto';
   margins.set(key,{gap:input.valueAsNumber,shape:shape.value,together:together.checked,diameter:diameter.disabled||diameter.value===''?0:diameter.valueAsNumber,
     extra:Object.fromEntries(Object.entries(extra).map(([k,node])=>[k,node.valueAsNumber]))});check();
  };
  for(const [i,edge] of (edgeLabels[item.blank_axis]??[]).entries()){
   const wrap=el('label',edge+' торец, мм'),node=Object.assign(el('input'),{type:'number',step:'any',min:'0',value:'0'});
   extra[panelEdges[i]]=node;node.oninput=update;wrap.append(node);more.append(wrap);
  }
  margins.set(key,0);input.oninput=diameter.oninput=shape.onchange=update;
  const text=el('small');labels.set(key,text);label.append(input);tool.append(diameter);box.append(label,tool);
  if(counts.get(item.item_id)>1){
   const wrap=el('label');wrap.append(together,' Общий вырез на этой детали');box.append(wrap);together.onchange=update;
  }
  box.append(more,text);
 }
 ok.onclick=()=>setup.commit(margins);
 box.append(result,ok);setup.pipeEditor=box;setup.dimensions.prepend(box);
 check();box.scrollIntoView({block:'start'});box.querySelector('input').focus({preventScroll:true});
}
