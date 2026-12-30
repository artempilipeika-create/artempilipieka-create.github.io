import {lightingCut,lightSpans,lightingSystems} from './wardrobe-lighting.mjs';
import {lightPlacement} from './wardrobe-lira-native.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {requireFit} from './hardware-fit.mjs';

const mm=n=>Math.round(n*1000)/1000;
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
// Nominal outside profile widths, same as panelLightMeshes. A through notch
// also needs a workshop depth, which the operator specifies before applying.
function widthOf(cut){
 return cut.lightSystem==='lira-1708'?21:cut.lightSystem==='lira-17.5x6.5'?24.4:cut.width;
}
function hasNotch(p,x,w,far){
 return p.blank_cutouts?.some(c=>{
  if(!['notch','corner'].includes(c.kind)||c.y!==0||c.fromY!==far)return false;
  const start=c.fromX?p.blank_width_mm-c.x-c.w:c.x;
  return start<=x+.001&&start+c.w>=x+w-.001;
 });
}
export function lightCrossings(parts,lighting){
 const result=[];
 for(const part of parts){
  const {key,item:p}=part;
  if(p.blank_axis!=='side'||!lighting?.[key])continue;
  for(const [index,line] of lighting[key].entries()){
   const cut=lightingCut(part,parts,line),mount=lightPlacement(p,cut);
   const from=p.elevation_mm+mount.y,to=from+mount.span;
   const far=line.face===1,bound=far?'right_id':'left_id';
   const width=widthOf(cut),hits=[];
   for(const shelf of parts){
    const it=shelf.item;
    if(!/^(?:mezz-)?shelf-/.test(shelf.key)||it.blank_binding?.[bound]!==p.item_id||
       it.elevation_mm>=to||it.elevation_mm+it.height<=from)continue;
    const axis=p.z+mount.z-it.z+it.blank_width_mm/2;
    const x=mm(Math.max(0,axis-width/2)),end=mm(Math.min(it.blank_width_mm,axis+width/2));
    if(end<=x||hasNotch(it,x,end-x,far))continue;
    hits.push({shelf,far,axis});
   }
   if(hits.length)result.push({part,index,line,hits,width,from,to});
  }
 }
 return result;
}
// Measure the profile edge in each shelf's own coordinates. The panel may
// already have a setback, a recessed back, or a narrower supporting post.
export function shelfClearance(fields,built,crossings){
 const next=structuredClone(fields),limits=new Map();
 for(const {hits,width,line} of crossings)for(const {shelf,axis} of hits){
  const {key,item}=shelf,span=built.depthBounds.get(key);
  if(!span)throw Error(shelf.label+' · для этой полки недоступна индивидуальная глубина.');
  const bounds=limits.get(key)??{shelf,span,lo:0,hi:item.depth};
  if(line.anchor==='back')bounds.lo=Math.max(bounds.lo,mm(axis+width/2));
  else bounds.hi=Math.min(bounds.hi,mm(axis-width/2));
  limits.set(key,bounds);
 }
 const changes=[];
 for(const [key,{shelf,span,lo,hi}] of limits){
  const {item,label}=shelf,before=item.depth,rear=item.z-before/2;
  // Whole millimetres for panel depth, half-millimetres for the front offset.
  const offset=Math.ceil(mm(span.front-rear-hi)*2)/2;
  const depth=Math.floor(mm(span.front-offset-rear-lo));
  if(depth<100)throw Error(label+' · останется меньше 100 мм. Сместите подсветку ближе к торцу.');
  const fit=((next.partFits??={})[key]??={});
  fit.depth=depth;delete fit.offset;
  if(mm(span.front-offset-depth-span.rear)===0)fit.anchor='back';
  else if(!offset)fit.anchor='front';
  else{fit.anchor='offset';fit.offset=offset;}
  changes.push({key,label,before,depth,offset});
 }
 const result=requireFit(buildCarcass(wardrobeSpec(next),{idPrefix:'light-clearance'}));
 const remaining=lightCrossings(result.parts,next.lighting);
 if(remaining.some(r=>crossings.some(c=>c.part.key===r.part.key&&c.index===r.index)))
  throw Error('Профиль всё ещё пересекает полку. Проверьте отступ подсветки.');
 return {fields:next,changes};
}

export function askShelfClearance(ui,key,index,mirror=false){
 const built=ui.previewBuilt,fields=ui.fields,line=fields.lighting?.[key]?.[index];
 if(!built?.spec?.lighting||!line||ui.standalone||ui.isDresser||ui.isDesk||ui.isCoupe||fields.kitchenModel)return;
 let hits=lightCrossings(built.parts,fields.lighting).filter(c=>
  c.part.key===key&&c.index===index||line.pairId&&c.line.pairId===line.pairId);
 if(mirror){
  // A mirrored run can touch the very same shelves. Respect the earlier
  // decision, asking only about shelves in another bay.
  const known=new Set(hits.filter(c=>c.part.key===key).flatMap(c=>c.hits.map(h=>h.shelf.key)));
  hits=hits.map(c=>({...c,hits:c.hits.filter(h=>!known.has(h.shelf.key))})).filter(c=>c.hits.length);
 }
 if(!hits.length)return;
 const dialog=el('dialog'),title='Уменьшить глубину полок под подсветку?';
 dialog.className='light-depth-choice';dialog.setAttribute('aria-label',title);
 const count=new Set(hits.flatMap(c=>c.hits.map(h=>h.shelf.key))).size;
 dialog.append(el('strong',title),el('p',lightingSystems[line.system].label+' · полок на пути профиля — '+count));
 let plan;
 try{
  plan=shelfClearance(fields,built,hits);
  for(const {label,before,depth} of plan.changes)
   dialog.append(el('p',label+' · '+before+' → '+depth+' мм'));
 }catch(error){dialog.append(el('p',error.message));}
 const shorten=action('Уменьшить глубину',()=>{
  if(!plan||ui.busy||fields!==ui.fields)return;
  dialog.close();ui.fields=plan.fields;ui.changed(true);
 });
 shorten.disabled=!plan;
 const keep=action('Оставить как есть',()=>dialog.close());
 dialog.append(shorten,keep);
 dialog.onclose=()=>dialog.remove();
 dialog.onkeydown=e=>e.stopPropagation();
 ui.form.append(dialog);dialog.showModal();
}

function sections(parts,part,line){
 const p=part.item,cut=lightingCut(part,parts,line);
 const low=cut.start??0,high=p.blank_length_mm-(cut.end??0);
 const rooms=lightSpans(part,parts,line.face).rooms;
 if(line.fullPanel&&!line.niche&&(low<rooms[0]?.low||high>rooms.at(-1)?.high))
   throw Error('Для разделения выберите подсветку внутри корпуса.');
 const runs=[];
 for(const {key,low:a,high:b} of rooms){
   const start=Math.max(low,a),end=Math.min(high,b);
   if(end<=start)continue;
   const row=structuredClone(line);
   row.niche=key;
   delete row.fullPanel;delete row.start;delete row.end;
   if(start>a)row.start=mm(start-a);
   if(end<b)row.end=mm(b-end);
   lightingCut(part,parts,row);
   runs.push(row);
 }
 if(!runs.length)throw Error('Для разделения нет свободных участков над или под полкой.');
 return runs;
}
export function resolveLightCrossing(fields,built,cross,mode,dimensions={}){
 const next=structuredClone(fields),{part,index,hits,width,line}=cross;
 if(mode==='split'){
   const rows=sections(built.parts,part,line);
   if(line.pairId){
     const key=part.key==='left'?'right':'left',twin=built.parts.find(p=>p.key===key);
     const list=next.lighting[key],i=list?.findIndex(r=>r.pairId===line.pairId)??-1;
     const twins=twin&&i>=0?sections(built.parts,twin,list[i]):[];
     if(twins.length!==rows.length||twins.some((t,j)=>t.start!==rows[j].start||t.end!==rows[j].end))
       throw Error('Боковины разделены по-разному. Сначала разделите их настройки подсветки.');
     for(let j=1;j<rows.length;j++)rows[j].pairId=twins[j].pairId=crypto.randomUUID();
     list.splice(i,1,...twins);
   }
   next.lighting[part.key].splice(index,1,...rows);
 }else if(mode==='notch'){
   const w=dimensions.width??width,h=dimensions.depth;
   if(!Number.isFinite(w)||w<width||!Number.isFinite(h)||h<=0)throw Error('Задайте ширину не меньше '+width+' мм и глубину выреза в полке.');
   for(const {shelf,far,axis} of hits){
     const it=shelf.item;
     if(it.blank_thickness_mm<10||it.blank_shelf&&!it.blank_shelf.startsWith('board/'))
       throw Error(shelf.label+' · вырез доступен только на плите. Разделите подсветку.');
     const x=mm(Math.max(0,axis-w/2)),end=mm(Math.min(it.blank_width_mm,axis+w/2));
     if(w>=it.blank_width_mm||end<=x)throw Error('Проверьте ширину выреза в полке.');
     const fromX=end===it.blank_width_mm;
     const notch={kind:fromX||!x?'corner':'notch',x:fromX?0:x,y:0,w:mm(end-x),h,fromX,fromY:far};
     const cuts=((next.cutouts??={})[shelf.key]??=[]);
     if(cuts.length>=16)throw Error('В полке уже 16 вырезов.');
     cuts.push(notch);
   }
 }else throw Error('Выберите способ обработки пересечения.');
 buildCarcass(wardrobeSpec(next),{idPrefix:'light-intersection'});
 return next;
}

export function showLightCrossings(ui,built,editing){
 const list=lightCrossings(built.parts,ui.fields.lighting);
 const cross=editing?list.find(v=>v.part.key===ui.partKey&&v.index===(ui.lightIndex??0)):list[0];
 if(!cross)return;
 const {part,index,line,hits,width}=cross;
 const fields=ui.fields,box=el('details');box.dataset.lightCrossings='';
 box.className='light-shelf-choice';
 const signature=JSON.stringify(list.map(c=>[c.part.key,c.index,c.hits.map(h=>h.shelf.key)]));
 box.open=editing||ui.lightCrossingChoice!==signature;
 box.append(el('summary',part.label+' · линия '+(index+1)+' пересекает полки ('+hits.length+')'));
 if(list.length>1&&!editing){
   const label=el('label','Линия для обработки'),select=el('select');
   list.forEach((v,i)=>select.append(new Option(v.part.label+' · '+(v.index+1),String(i))));
   select.onchange=()=>{
    const chosen=list[select.selectedIndex];
    ui.partKey=chosen.part.key;ui.lightIndex=chosen.index;ui.step=0;ui.view='lighting';ui.render();
   };
   label.append(select);box.append(label);
 }
 box.append(el('p',lightingSystems[line.system].label+' · '+hits.map(h=>h.shelf.label).join(', ')));
 const note=el('p');note.setAttribute('role','status');
 function apply(mode,dimensions){
  if(fields!==ui.fields||ui.busy)return;
  try{
   ui.fields=resolveLightCrossing(fields,built,cross,mode,dimensions);
   ui.lightCrossingChoice=null;ui.changed(true);
  }catch(e){note.textContent=e.message;}
 }
 box.append(action('Разделить линию по нишам',()=>apply('split')));
 if(line.pairId)box.append(el('small','Разделение применяется к обеим связанным боковинам.'));
 const details=el('details');details.append(el('summary','Сделать вырезы в полках'));
 function field(text,min,value){
  const label=el('label',text),input=el('input');
  Object.assign(input,{type:'number',step:'any',min,required:true,value});
  label.append(input);details.append(label);return input;
 }
 const across=field('Ширина выреза, мм',width,width),depth=field('Глубина от торца полки, мм',.01,'');
 details.append(el('small','Вырезы сохранятся в обработке каждой полки. После переноса подсветки проверьте их положение.'),
  action('Добавить вырезы',()=>{
    if(across.reportValidity()&&depth.reportValidity())apply('notch',{width:across.valueAsNumber,depth:depth.valueAsNumber});
  }));
 box.append(details,action('Оставить как есть',()=>{ui.lightCrossingChoice=signature;box.open=false;}),note);
 ui.drawing.parentElement.append(box);
}
