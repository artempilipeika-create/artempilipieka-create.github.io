import {fitIssue} from './hardware-fit.mjs';
import {lineEditor} from './panel-line-editor.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {hardwareArtwork} from './hardware-photos.mjs';
import {applyLighting,canLight,lightFaces,lightSpans,lightingCut,lightingSystems} from './wardrobe-lighting.mjs';
import {blankEdgeCode} from './furniture-core.mjs';
import {askShelfClearance} from './wardrobe-light-crossings.mjs';

const mm=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function button(text,fn){const node=el('button',text);node.type='button';node.onclick=fn;return node;}
export function pickLightPart(ui,key,index=0){ui.partKey=key;ui.lightIndex=index;ui.render();}
export function lightDirection(axis,face){
 return axis==='side'?(face?'← Влево':'Вправо →'):axis==='back'?(face?'⊙ Вперёд':'⊗ Назад'):(face?'↑ Вверх':'↓ Вниз');
}
// Replace only the chosen run, retaining the original circuit on every segment.
// The measured wire route belongs to a single physical exit.
export function lightSelectedNiches(fields,parts,key,index,levels){
 const next=structuredClone(fields),row=next.lighting[key][index];
 const selected=[...new Set(levels)].sort((a,b)=>a-b);
 if(!selected.length)throw Error('Отметьте хотя бы одну нишу.');
 const pairs=selected.map((_,i)=>row.pairId&&(i?crypto.randomUUID():row.pairId));
 function expand(k,idx){
  const part=parts.find(p=>p.key===k),list=next.lighting[k],line=list?.[idx];
  if(!part||!line)throw Error('Не найдена вторая линия. Разделите настройки боковин.');
  const rooms=lightSpans(part,parts,line.face).rooms;
  const keep=Math.max(0,selected.findIndex(level=>rooms[level]?.key===line.niche));
  const runs=selected.map((level,i)=>{
   if(!rooms[level])throw Error(part.label+' · нет ниши '+(level+1)+'. Проверьте разделение боковин.');
   const run={...line,niche:rooms[level].key};
   delete run.fullPanel;
   if(i!==keep)delete run.route;
   if(pairs[i])run.pairId=pairs[i];
   lightingCut(part,parts,run);return run;
  });
  list.splice(idx,1,...runs);
 }
 expand(key,index);
 if(row.pairId){
  const other=key==='left'?'right':'left';
  expand(other,next.lighting[other]?.findIndex(r=>r.pairId===row.pairId));
 }
 wardrobeSpec(next);
 return next;
}
function lightDiagram(figure,part,parts,config){
 figure.replaceChildren();
 let op;try{op=lightingCut(part,parts,config);}catch(error){figure.append(el('small',error.message));return;}
 const W=part.item.blank_width_mm,L=part.item.blank_length_mm,scale=266/W;
 const width=op.width*scale,lo=22+(op.edge==='x0'?op.offset:W-op.offset-op.width)*scale;
 const right=lo+width,center=(lo+right)/2,back=config.anchor==='back',centered=config.anchor==='center';
 const a=back?22:centered?155:288,b=centered?center:back?lo:right;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 310 91');svg.setAttribute('role','img');svg.setAttribute('aria-label','Отступ '+(centered?'по центру':'до ближнего края паза'));
 svg.innerHTML='<rect x="22" y="44" width="266" height="19" rx="1" fill="#ddccb4" stroke="#62584a"/><rect x="'+lo+'" y="44" width="'+width+'" height="13" fill="#eefaf5" stroke="#175646"/>'+
  '<path d="M'+a+' 33H'+b+' M'+a+' 28v15 M'+b+' 28v15" fill="none" stroke="#246383"/>'+
  '<text x="'+((a+b)/2)+'" y="24" text-anchor="middle" fill="#245872" font-size="12">'+(centered?'По центру':mm(op.offset)+' мм')+'</text>'+
  '<text x="22" y="83" fill="#435248" font-size="12">Задний торец</text><text x="288" y="83" text-anchor="end" fill="#435248" font-size="12">Передний торец</text>';
 if(part.item.blank_axis==='back'){
  const labels=svg.querySelectorAll('text');labels[1].textContent='Верхний торец';labels[2].textContent='Нижний торец';
 }
 const arrow=el('strong',lightDirection(part.item.blank_axis,config.face));
 arrow.dataset.lightDirection=String(config.face);
 figure.append(svg,el('figcaption','Паз '+mm(op.width)+' × '+mm(op.depth)+' мм · длина '+mm(L-(op.start??0)-(op.end??0))+' мм'),arrow);
}
export function lightControls(ui){
 const parts=ui.previewBuilt?.parts??[],eligible=parts.filter(canLight),part=eligible.find(p=>p.key===ui.partKey)??eligible[0];
 if(!part)return;
 const {key,item}=part;ui.partKey=key;
 const box=el('fieldset');box.className='panel-machining';box.append(el('legend','Подсветка'));ui.form.append(box);
 if(!ui.standalone)ui.select(box,'Деталь для подсветки',eligible.map(p=>[p.key,p.label]),key,k=>pickLightPart(ui,k));
 const rows=ui.fields.lighting?.[key]??[];
 const index=Math.min(ui.lightIndex??0,rows.length),current=rows[index];
 if(rows.length)ui.select(box,'Линия подсветки',[...rows.map((r,i)=>[i,(i+1)+' · '+lightingSystems[r.system].label]),[rows.length,'Добавить линию']],index,v=>{ui.lightIndex=Number(v);ui.render();});
 const outerSide=key==='left'||key==='right',other=key==='left'?'right':'left';
 function mirrorRow(row){
  if(!row.pairId||!outerSide)return true;
  const twin=parts.find(p=>p.key===other),copy={...row,face:1-row.face};
  if(row.niche){
   const level=lightSpans(part,parts,row.face).rooms.findIndex(r=>r.key===row.niche);
   const room=lightSpans(twin,parts,copy.face).rooms[level];
   if(!room){ui.output.textContent='Во второй боковине выберите нишу с нужной высотой.';return false;}
   copy.niche=room.key;
  }
  const target=[...(ui.fields.lighting[other]??[])];
  let i=target.findIndex(r=>r.pairId===row.pairId);
  if(i<0)i=target.findIndex(r=>!r.pairId&&r.face===copy.face&&r.niche===copy.niche&&r.anchor===copy.anchor);
  for(const field of ['route','exitEnd','circuit']){
   if(target[i]?.[field]!=null)copy[field]=target[i][field];else delete copy[field];
  }
  target[i<0?target.length:i]=copy;ui.fields.lighting[other]=target;
  return true;
 }
 function write(row,validate=false){
  const saved=validate?structuredClone(ui.fields.lighting):null;
  if(!mirrorRow(row))return false;
  const updated=rows.slice();updated[index]=row;
  (ui.fields.lighting??={})[key]=updated;
  if(validate)try{if(ui.standalone)ui.draft();else wardrobeSpec(ui.fields);}catch(e){
   ui.fields.lighting=saved;ui.render();ui.output.textContent=e.message;return false;
  }
  ui.changed(true);
  if(item.blank_axis==='side'&&(!current||row.system!==current.system||row.pairId&&!current.pairId||
     row.face!==current.face||row.anchor!==current.anchor||row.offset!==current.offset||
     row.start!==current.start||row.end!==current.end||current.niche&&!row.niche))
    askShelfClearance(ui,key,index,Boolean(row.pairId&&!current?.pairId));
  return true;
 }
 const grid=el('div');grid.className='wardrobe-handle-cards';grid.setAttribute('role','group');grid.setAttribute('aria-label','Модель подсветки');
 for(const [system,model] of Object.entries(lightingSystems)){
  const candidate={...current,face:current?.face??(key==='bottom'||item.blank_axis==='back'?1:lightFaces(key)[0]),anchor:current?.anchor??'front',...(current?{}:{offset:50}),system};
  if(!current&&item.blank_width_mm<=50+model.groove_width_mm){candidate.anchor='center';delete candidate.offset;}
  if(current?.system!==system&&fitIssue(()=>lightingCut(part,parts,candidate)))continue;
  const art=hardwareArtwork(null,'vitrine','light_system',system),img=el('img');img.src=art.src;img.alt=model.label;img.width=225;img.height=130;
  const card=button('',()=>write(candidate));
  card.dataset.lightingSystem=system;card.setAttribute('aria-pressed',String(current?.system===system));
  card.append(img,el('span',model.label+' · '+(system==='lira-1708'?'78319 (2 м) / 90607 (3 м)':art.article)),el('small','Паз '+mm(model.groove_width_mm)+' × '+mm(model.groove_depth_mm)+' мм'));grid.append(card);
 }
 box.append(grid);if(!current)return;
 const inspection=ui.cabinetPreview?.inspection;
 if(inspection?.beam){
  ui.select(box,'Просмотр света в 3D',Array.from(inspection.beam.options,o=>[o.value,o.text]),inspection.beam.value,v=>{
   inspection.beam.value=v;inspection.useModel();
  });
  box.append(el('small','Оттенки для сравнения в 3D. У лент каталога фиксированная температура. На комплект и цену просмотр не влияет.'));
 }
 const side=item.blank_axis==='side',back=item.blank_axis==='back',faces=lightFaces(key);
 if(back&&current.system.startsWith('lira'))box.append(el('small','Для этой ориентации планки передача профиля LIRA в БАЗИС пока недоступна.'));
 if(faces.length>1)ui.select(box,'Пласть для подсветки',faces.map(face=>[face,back?(face?'Передняя':'Задняя'):side?(face?'Левая':'Правая'):(face?'Верхняя':'Нижняя')]),current.face,v=>{
  const next={...current,face:Number(v)};delete next.niche;write(next);
 });
 const spans=lightSpans(part,parts,current.face);
 if(side&&spans.rooms.length)ui.select(box,'Участок подсветки',[['all','Вся высота внутри корпуса'],['full','Вся высота детали'],...spans.rooms.map((room,i)=>[room.key,'Ниша '+(i+1)+' снизу · '+mm(room.high-room.low)+' мм'])],current.niche??(current.fullPanel?'full':'all'),v=>{
  const next={...current};delete next.niche;delete next.fullPanel;if(v==='full')next.fullPanel=true;else if(v!=='all')next.niche=v;write(next);
 });
 if(spans.rooms.length>1){
  const choose=el('details');choose.append(el('summary','Несколько ниш'),el('small','Заменить текущую линию отдельными участками. Точки провода останутся на исходной или первой выбранной нише.'));
  const checks=spans.rooms.map((room,i)=>{
   const label=el('label'),input=el('input');input.type='checkbox';input.checked=current.niche===room.key;
   label.append(input,'Ниша '+(i+1)+' снизу · '+mm(room.high-room.low)+' мм');choose.append(label);return input;
  });
  const status=el('small');status.setAttribute('role','status');
  choose.append(button('Применить к выбранным нишам',()=>{
   try{
    const levels=checks.flatMap((c,i)=>c.checked?[i]:[]);
    ui.fields=lightSelectedNiches(ui.fields,parts,key,index,levels);
    ui.changed(true);
   }catch(error){status.textContent=error.message;}
  }),status);box.append(choose);
 }
 ui.select(box,back?'Положение по высоте':'Положение по глубине',[['front',back?'От нижнего торца':'От переднего торца'],['center','По центру'],['back',back?'От верхнего торца':'От заднего торца']],current.anchor,v=>{
  const next={...current,anchor:v};if(v==='center')delete next.offset;else next.offset??=50;write(next);
 });
 const figure=el('figure');figure.className='cut-section';
 const plan=el('div');
 function drawRun(){
   plan.replaceChildren();
   const span=current.niche?spans.rooms.find(room=>room.key===current.niche):null;
   const size=span?span.high-span.low:current.fullPanel?item.blank_length_mm:spans.range[1]-spans.range[0];
   const width=lightingSystems[current.system].groove_width_mm;
   const offset=current.anchor==='center'?(item.blank_width_mm-width)/2:current.offset;
   if(![size,offset,current.start??0,current.end??0].every(Number.isFinite))return;
   lineEditor(plan,{span:size,across:item.blank_width_mm,width,offset,reverse:current.anchor==='front',
     start:current.start,end:current.end,locks:current.dragLocks,near:side?'Снизу':'Слева',far:side?'Сверху':'Справа',light:true},
     values=>{
       const next={...current,...values};
       if(current.anchor==='center'){
         if(offset===values.offset)delete next.offset;else next.anchor='back';
       }
       return write(next,true);
     },locks=>{
       const next={...current};if(locks.length)next.dragLocks=locks;else delete next.dragLocks;write(next);
     });
 }
 function dimension(label,field){
  const wrap=el('label',label),input=el('input');input.type='number';input.min=0;input.max=3000;input.step='any';input.required=true;input.value=current[field]??0;
  input.setAttribute('aria-label',label);input.oninput=()=>{
   current[field]=input.valueAsNumber;mirrorRow(current);ui.changed();lightDiagram(figure,part,parts,current);drawRun();
  };
  if(side)input.onchange=()=>{if(input.validity.valid)askShelfClearance(ui,key,index);};
  wrap.append(input);return wrap;
 }
 if(current.anchor!=='center')box.append(dimension('До ближнего края паза, мм','offset'));
 lightDiagram(figure,part,parts,current);drawRun();box.append(figure,plan);
 const ends=el('details');ends.append(el('summary','Отступы по длине'),dimension(side?'От нижней границы, мм':'От левого края, мм','start'),
  dimension(side?'От верхней границы, мм':'От правого края, мм','end'));box.append(ends);
 if(outerSide){
  if(current.pairId){
   box.append(el('small','Обе боковины · общие размеры подсветки'),button('Разделить настройки боковин',()=>{
    const opposite=ui.fields.lighting[other]?.find(r=>r.pairId===current.pairId);
    if(opposite)delete opposite.pairId;
    const next={...current};delete next.pairId;write(next);
   }));
  }else box.append(button('Зеркально на вторую боковину',()=>write({...current,pairId:crypto.randomUUID()})));
 }
 box.append(button(current.pairId?'Убрать подсветку с обеих боковин':'Убрать подсветку',()=>{
  if(current.pairId&&outerSide){
   const opposite=ui.fields.lighting[other]?.filter(r=>r.pairId!==current.pairId);
   if(opposite?.length)ui.fields.lighting[other]=opposite;else delete ui.fields.lighting[other];
  }
  const remaining=rows.filter((_,i)=>i!==index);
  if(remaining.length)ui.fields.lighting[key]=remaining;else delete ui.fields.lighting[key];
  if(!Object.keys(ui.fields.lighting).length)delete ui.fields.lighting;
  ui.lightIndex=0;ui.changed(true);
 }));
}

// Standalone panels store the real cut, not a fictional one-part wardrobe.
// The same catalogue, manipulator, dimensions and machining checks are reused.
export function looseLightPanel(it,rows){
 const item=structuredClone(it),part={key:'loose-light',label:it.name,item};
 const machining=(item.blank_machining??[]).filter(op=>!op.lightSystem);
 if(machining.length)item.blank_machining=machining;else delete item.blank_machining;
 applyLighting([part],{'loose-light':rows});
 item.blank_edge_code=blankEdgeCode(item);
 return item;
}
export function looseLightControls(register,it,host){
 if(it.module_type!=='blank'||it.assistant_carcass||!['side','back','horizontal'].includes(it.blank_axis))return;
 const part={item:it,key:'loose-light',label:it.name};
 if(!canLight(part))return;
 const rows=(it.blank_machining??[]).filter(c=>c.lightSystem).map(c=>({
  system:c.lightSystem,face:c.face,anchor:c.edge==='x0'?'back':'front',offset:c.offset,start:c.start,end:c.end
 }));
 const section=el('details'),form=el('div'),output=el('p');
 section.dataset.looseLight='';output.setAttribute('role','status');
 section.append(el('summary','Подсветка отдельной детали'),form,output);
 const ui={standalone:true,fields:{lighting:{'loose-light':rows}},previewBuilt:{parts:[part]},form,output,
  draft(){return looseLightPanel(it,this.fields.lighting?.['loose-light']??[]);},
  changed(redraw){output.textContent='';if(redraw)this.render();try{this.draft();}catch(e){output.textContent=e.message;}},
  select(box,title,items,selected,change){
   const label=el('label',title),select=el('select');select.setAttribute('aria-label',title);
   for(const [key,name] of items)select.add(new Option(name,String(key)));
   select.value=String(selected);select.onchange=()=>change(select.value);label.append(select);box.append(label);
  },
  render(){form.replaceChildren();lightControls(this);}
 };
 section.ontoggle=()=>{if(section.open&&!form.childElementCount)ui.render();};
 section.append(el('small','Сохраняются пазы и модели линий. Замки действуют при редактировании. Электрику подберите отдельно.'),
  button('Применить подсветку детали',()=>{
   try{const item=ui.draft();register.edit('Подсветка отдельной детали',()=>[item]);}
   catch(e){output.textContent=e.message;}
  }));
 host.append(section);
}
