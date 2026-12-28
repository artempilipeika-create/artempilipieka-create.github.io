import {fitIssue,fitNotice} from './hardware-fit.mjs';
import {adjustableHeight,defaultFitting,fittingCatalogue,isFittedRod,planFitting,planFittings,touchingStandardRod,supportedFame} from './wardrobe-fittings.mjs';
import {planRods,sameRodCell,rodRoom} from './wardrobe-rods.mjs';
import {fittingTransfer,oppositeFitting} from './wardrobe-fittings.mjs';
import {splitAt} from './wardrobe-layout.mjs';
import {fameAxisDrop,fameAxisRange,snapFameOffset,fittingLimits,fittingSupport,occupiedHardware,checkFameMounts,reflectedFitting} from './wardrobe-fitting-motion.mjs';
import {mountDetails} from './rod-mounts.mjs';
import {verifiedInstallation} from './fitting-installation.mjs';
import {components,fittingDepth,moveFitting} from './wardrobe-fitting-drag.mjs';
import {rodLightRuns} from './wardrobe-lighting.mjs';
import {bridgeTarget,cellLabel,freeSlots,chooseHardwareSlot} from './wardrobe-hardware-bays.mjs';
import {horizontalLimits,slidesStraight,travelCheck} from './wardrobe-fittings.mjs';
import {footHeight} from './plinth-options.mjs';
import {fittingSweep} from './swing-view.mjs';
import {slidingNotice} from './coupe-travel.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
function card(key,p,select){
 const b=button('',select);b.dataset.fittingVariant=key;b.dataset.sku=p.article;b.setAttribute('aria-label',p.name+' · AKS '+p.article);
 const img=new Image();img.src='/account/planner/wardrobe-fitting-photos/'+p.photo+'.webp';img.alt='';img.loading='lazy';
 const photos=el('span');photos.className='wardrobe-fitting-photos';photos.append(img);
 for(const component of p.components??[])if(component.photo){
   const holder=new Image();holder.src='/account/planner/wardrobe-fitting-photos/'+component.photo+'.webp';
   holder.alt=component.name+' · '+component.sku;holder.title=holder.alt;holder.loading='lazy';photos.append(holder);
 }
 b.append(photos,el('span',p.name),el('small','AKS '+p.article+(p.seriesPhoto?' · Фото серии':'')));return b;
}
function setFixed(input,locked){
 input.disabled=!!locked;
 if(locked)input.dataset.unavailable='true';
}
function number(box,label,value,max,save){
 const field=el('label',label),input=el('input');input.type='number';input.min=0;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',label);
 input.onchange=()=>{if(input.value!==''&&input.reportValidity())save(input.valueAsNumber);};field.append(input);box.append(field);
 return input;
}
const categories=[
 ['lifts','Пантографы VENTO'],['hangers','Выдвижные вешалки GRIDLI и BRUNO'],
 ['trousers','Брючницы GRIDLI и BRUNO'],['ties','Вешалки для галстуков BRUNO'],
 ['trays','Полки-органайзеры BRUNO'],['ironing','Гладильные доски']
];
export function fittingControls(ui,parent,cell,fame=false){
 const f=ui.fields,message=el('p');message.setAttribute('role','status');const installed=el('div');
 if(cell.bridge||cell.nested!=null)parent.append(el('p',cellLabel(cell)));
 if(!fame)chooseHardwareSlot(ui,parent,cell);
 const inCell=(f.fittings??[]).filter(x=>sameRodCell(x,cell)&&isFittedRod(x)===fame);
 const selected=fame&&ui.fameId!==null?(inCell.find(x=>x.id===ui.fameId)??inCell[0]):null;
 if(selected)ui.fameId=selected.id;
 const levels=ui.previewBuilt?.installedLevels;
 const clearanceCell=cellLabel(cell);
 if(ui.clearanceCell!==clearanceCell){
  ui.freeInFrontMm=null;ui.clearanceCell=clearanceCell;ui.checkCompanion='';
 }
 let sweep;
 function checkExit(plan){
  const check=travelCheck(plan,ui.previewBuilt?.fittings??[],ui.previewBuilt?.rods??[],ui.freeInFrontMm);
  if(!check)return null;
  const [a,b]=plan.box,base=(f.elevation??0)+footHeight(f);
  for(const h of ui.previewBuilt?.hingeLocations??[]){
   if(h.x>=a[0]-.05&&h.x<=b[0]+.05&&h.y-base>=a[1]-.05&&h.y-base<=b[1]+.05)
    check.warnings.push('В проекции выдвижения ось петли '+h.article+'. Проверьте угол открытия и проставки.');
  }
  if(plan.travelMm&&ui.previewBuilt?.items?.length){
   try{
    sweep??=fittingSweep(ui,ui.checkDoorAngle??90);
    const {travel,contact,coupeTarget}=sweep.session.pullout(plan);
    check.summary=sweep.label+' · доступно '+travel.toLocaleString('ru-RU')+' мм'+slidingNotice(coupeTarget);
    if(contact)check.warnings.push('На пути '+contact.obstacle+'. Проверьте '+(coupeTarget?'ход створок':'угол')+' и положение механизма.');
    if(coupeTarget&&coupeTarget.status!=='ok'&&!contact)check.warnings.push('Проверьте запас между дверями купе и механизмом.');
    if(!f.coupeMS161&&ui.checkCompanion&&ui.checkCompanion!=='pullout:'+plan.id){
     const joint=sweep.together(plan,ui.checkCompanion);
     check.summary+=' · совместно до '+(Math.floor(plan.travelMm*joint.limit*10)/10).toLocaleString('ru-RU')+' мм';
     if(joint.contact)check.warnings.push('Общая остановка · '+joint.contact.moving+' и '+joint.contact.obstacle+'.');
    }
   }catch(error){check.warnings.push('Ход не проверен. '+error.message);}
  }
  return check;
 }
 const strokeSummary=el('p');
 if(!fame){
  const row=el('label','Свободно перед нишей, мм'),input=el('input');
  Object.assign(input,{type:'number',step:1,min:0,max:20000,value:ui.freeInFrontMm??'',placeholder:'Для проверки выдвижения'});
  input.setAttribute('aria-label','Свободно перед нишей, мм');
  input.onchange=()=>{if(input.reportValidity()){ui.freeInFrontMm=input.value===''?null:input.valueAsNumber;ui.render();}};
  row.append(input);parent.append(row,el('small','Укажите свободное место перед открытой нишей. Проверка по полному габариту учитывает заданный угол, соседние модели и проекции осей петель. Ручки и петли уточните в проверке открывания после загрузки 3D.'));
  const strokes=ui.fittingStrokes??=new Map(),check=el('details');
  check.append(el('summary','Проверить выдвижение перед установкой'));
  if(!f.coupeMS161)number(check,'Угол распашных дверей, °',ui.checkDoorAngle??90,180,n=>{
   ui.checkDoorAngle=n;ui.strokeExpanded=true;ui.render();
  });
  check.append(el('small',f.coupeMS161?'Для купе проверяется лучший доступный проём с учётом дорожек и ограничителей.':'Только для проверки. Каждая дверь откроется до указанного угла или раньше остановится у препятствия или ограничителя.'));
  const models=Object.entries(fittingCatalogue).filter(([,p])=>slidesStraight(p)&&p.mount!=='door');
  if(!models.some(([key])=>key===ui.strokeVariant))ui.strokeVariant=models[0]?.[0];
  const variant=ui.strokeVariant;
  check.open=!!ui.strokeExpanded;
  check.ontoggle=()=>{if(check.isConnected)ui.strokeExpanded=check.open;};
  ui.select(check,'Модель для проверки хода',models.map(([key,p])=>[key,'AKS '+p.article+' · '+p.name]),variant,key=>{
   ui.strokeVariant=key;ui.strokeExpanded=true;ui.render();
  });
  const size=number(check,'Ход выбранной модели, мм',strokes.get(variant)??'',3000,()=>{});
  size.min=1;size.placeholder='По паспорту';
  size.onchange=()=>{
   if(!size.reportValidity())return;
   if(size.value==='')strokes.delete(variant);else strokes.set(variant,size.valueAsNumber);
   ui.strokeExpanded=true;ui.fittingCategory=fittingCatalogue[variant].category;ui.render();
  };
  const toggle=el('label'),limit=el('input');limit.type='checkbox';limit.checked=!!ui.filterStroke;
  if(!f.coupeMS161&&ui.previewBuilt?.items?.length){
   // Render the choices lazily: the normal card list should not trigger
   // a full room sweep when no stroke has been entered.
   const companion=el('div');check.append(companion);
   const refresh=()=>{
    if(companion.childElementCount)return;
    try{
     sweep??=fittingSweep(ui,ui.checkDoorAngle??90);
     if(!sweep.options.length){ui.checkCompanion='';return;}
     if(!sweep.options.some(r=>r.token===ui.checkCompanion))ui.checkCompanion='';
     ui.select(companion,'Проверять вместе с',[['','Только выбранная модель'],...sweep.options.map(r=>[r.token,r.label])],ui.checkCompanion,key=>{
      ui.checkCompanion=key;ui.strokeExpanded=true;ui.render();
     });
     companion.append(el('small','Оба движения идут на одну долю хода. Открытая дверь при совместной проверке закрывается. При встрече остановятся оба механизма.'));
    }catch(error){companion.textContent=error.message;}
   };
   if(check.open||ui.checkCompanion)refresh();
   check.addEventListener('toggle',()=>{if(check.open&&check.isConnected)refresh();});
  }
  limit.onchange=()=>{ui.filterStroke=limit.checked;ui.strokeExpanded=true;ui.render();};
  toggle.append(limit,document.createTextNode('Скрыть варианты с препятствием или нехваткой места'));
  const measured=el('label'),strict=el('input');strict.type='checkbox';strict.checked=!!ui.checkedTravelOnly;
  strict.onchange=()=>{ui.checkedTravelOnly=strict.checked;ui.strokeExpanded=true;ui.render();};
  measured.append(strict,document.createTextNode('Среди выдвижных показывать только модели с проверенным прямым ходом'));
  check.append(measured,el('small','Для отбора задайте ход по паспорту. Если перед нишей указано свободное место, оно также ограничит ход. Пантографы и доски проверяются отдельно.'));
  check.append(toggle,el('small','Ход сохраняется в новой модели при установке. Действующие механизмы сохраняют прежние значения. У моделей без указанного хода проверяется только габарит.'));
  check.append(strokeSummary);parent.append(check);
 }
 function transfer(v,target,action){
  try{
   if(action==='reflect'||action==='reflectCopy'){
    const result=reflectedFitting(f,v,target,action==='reflectCopy',levels,ui.previewBuilt?.parts);
    commit(result.fittings,result.id);return;
   }
   if(action==='move'||action==='copy'){moveFitting(ui,v,target,{copy:action==='copy'});return;}
   const next=fittingTransfer(f,v,target,action,levels);
   commit(next.fittings,next.id);
  }catch(e){message.textContent=e.message;ui.output.textContent=e.message;}
 }
 function draggable(node,v,action){
  if(!ui.drawing?.addEventListener)return;
  node.draggable=true;
  for(const image of node.querySelectorAll('img'))image.draggable=false;
  node.ondragstart=e=>{
   const ctrl=new AbortController(),options={signal:ctrl.signal};
   e.dataTransfer.effectAllowed=action==='move'?'move':'copy';
   e.dataTransfer.setData('application/x-mf-fitting',v.variant);
   let last=null;
   const clear=()=>{last?.classList.remove('mf-fitting-target');last=null;};
   const stop=()=>{clear();ctrl.abort();};
   node.addEventListener('dragend',stop,options);
   ui.drawing.addEventListener('dragover',ev=>{
    const hit=ev.target.closest?.('.niche-target[data-section][data-niche],.mf-rod-bay');
    if(hit!==last){clear();last=hit;hit?.classList.add('mf-fitting-target');}
    if(hit){ev.preventDefault();ev.dataTransfer.dropEffect=action==='move'?'move':'copy';}
   },options);
   ui.drawing.addEventListener('drop',ev=>{
    const hit=ev.target.closest?.('.niche-target[data-section][data-niche],.mf-rod-bay');
    stop();if(!hit||!node.isConnected)return;
    ev.preventDefault();ev.stopPropagation();
    const d=hit.dataset;
    const target={section:Number(d.section),level:Number(d.niche)};
    if(d.column!=null){target.column=Number(d.column);target.opening=Number(d.opening??0);}
    transfer(v,d.bridgeSlot?bridgeTarget(d):target,action);
   },options);
  };
 }
 if(!fame&&ui.app?.bridge?.userId?.()){
  const personal=el('details'),head=el('summary','Моя фурнитура · примерка'),area=el('div');
  personal.append(head,el('small','Собственные карточки для обувниц, корзин, держателей ремней, выдвижных зеркал, сетчатых полок и других механизмов.'),area);parent.append(personal);
  let trial;
  personal.ontoggle=async()=>{
   if(!personal.open){trial?.dispose();return;}
   if(area.childElementCount){trial?.refresh?.();return;}
   try{
    const room=rodRoom(f,cell,levels);
    const [{hardwareFitting},{privateOverlay}]=await Promise.all([import('./personal-hardware-ui.mjs'),import('./personal-overlay.mjs')]);
    if(!personal.open||!personal.isConnected)return;
    trial=privateOverlay(ui,room,personal);
    if(personal.isConnected)await hardwareFitting(area,()=>ui.app.bridge.userId(),{
     width:room.width,height:room.high-room.low,depth:room.usableDepth,occupied:occupiedHardware(f,cell,levels),clearance:ui.freeInFrontMm
    },trial);
   }catch(e){area.textContent=e.message;}
  };
 }
 let replaceRod=ui.replaceRodId??'';
 if(!fame||selected||!f.rods?.some(r=>sameRodCell(r,cell)&&r.id===replaceRod))replaceRod='';
 function commit(next,selectedId){
   try{
     const rods=(f.rods??[]).filter(r=>r.id!==replaceRod);
     const spec={...f,fittings:next,rods},planned=planFittings(spec,levels);
     const active=planned.find(v=>v.id===selectedId);
     if(active){
       fittingSupport(active,ui.previewBuilt?.parts,f);
       if(active.p.series==='FAME')checkFameMounts(f,planned,planRods(spec,levels),ui.previewBuilt?.parts);
       if(rods.length&&touchingStandardRod(active,planRods(spec,levels)))throw Error('На этом месте установлена штанга. Измените отступ или высоту.');
       ui.hardwareBridge=active.bridge||active.nested!=null?active:null;
       ui.activeSection=active.section;ui.nicheIndex=active.level;ui.column=active.column??0;ui.gapIndex=active.opening??active.level;
     }
     if(replaceRod){if(rods.length)f.rods=rods;else delete f.rods;}
     if(next.length)f.fittings=next;else delete f.fittings;
     if(fame){ui.fameId=selectedId;ui.replaceRodId=null;}
     ui.changed(true);
   }catch(e){message.textContent=e.message;ui.output.textContent=e.message;}
 }
 if(fame&&inCell.length){
   ui.select(parent,'Штанга FAME в нише',[...inCell.map((v,i)=>[v.id,(i+1)+'. '+fittingCatalogue[v.variant].name]),['new','Добавить ещё одну штангу']],
     selected?.id??'new',id=>{ui.fameId=id==='new'?null:id;ui.render();});
 }
 const ordinary=(f.rods??[]).filter(v=>sameRodCell(v,cell));
 if(fame&&!selected&&ordinary.length)ui.select(parent,'Как установить FAME',[['','Добавить отдельной штангой'],
   ...ordinary.map((v,i)=>[v.id,'Заменить штангу '+(i+1)+' · AKS '+v.article])],replaceRod,value=>{ui.replaceRodId=value;ui.render();});
 for(const v of fame?(selected?[selected]:[]):inCell){
   const p=fittingCatalogue[v.variant],box=el('fieldset');box.dataset.installedFitting=v.variant;
   box.append(el('legend',p.name+' · '+p.article));
   const edit=patch=>{
    const changed={...v,...patch};
    for(const k of Object.keys(patch))if(patch[k]==null)delete changed[k];
    commit(f.fittings.map(x=>x.id===v.id?changed:x),v.id);
   };
   let plan;
   try{plan=planFitting(f,v,levels);}catch(e){message.textContent=e.message;}
   const limits=plan&&fittingLimits(p,plan.room);
   const adjustment=adjustableHeight(p),axis=fameAxisDrop(p.mount);
   if(plan){
    try{
     verifiedInstallation(plan);
     if(!fame){
      const labels=fittingSupport(plan,ui.previewBuilt?.parts,f);
      if(labels.length)box.append(el('small','Крепление · '+labels.join(', ')+'. Штатный фрагмент AKS '+p.article+'.'));
     }
    }catch(error){fitNotice(box,'Только для примерки. '+error.message);}
   }
   if(p.components?.length)box.append(el('small',components(p)));
   if(fame&&plan){
    try{
     const labels=fittingSupport(plan,ui.previewBuilt?.parts,f);
     box.append(el('small','Опоры · '+labels.join(', ')+'. Присадка по штатному фрагменту. Перед сверлением проверьте его в БАЗИС.'));
     mountDetails(box,plan,ui.previewBuilt?.parts,f);
    }catch(error){box.append(el('small',error.message));}
    const [light]=rodLightRuns({fittings:[plan]});
    box.append(el('small',light?'Подсветка '+light.system+' · '+light.length+' мм входит в расчёт.':'В каталоге для этой штанги нет совместимой подсветки.'));
   }
   if(adjustment){
    const offset=number(box,p.mount==='tray'?'От низа ниши, мм':'От верха ниши, мм',v.offset,limits?.max??3000,n=>edit({offset:n}));
    offset.min=limits?.min??0;setFixed(offset,v.lockHeight);
    if(fame){
     offset.step=.5;
     const value=v.offset+axis,range=fameAxisRange(limits,value);
     const pos=number(box,'От верха ниши до оси FAME, мм',value,range.max,n=>edit({offset:n-axis}));
     pos.min=range.min;pos.step=range.step;setFixed(pos,v.lockHeight);
     pos.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();pos.blur();}};
    }
    box.append(button(v.lockHeight?'Снять фиксацию высоты':'Зафиксировать высоту',()=>edit({lockHeight:v.lockHeight?null:true})));
   }else if(fame)box.append(el('small','От опорной плиты до оси FAME · '+axis+' мм. Высота задана держателями.'));
   const depth=number(box,'От переднего края, мм',v.frontInset??plan?.depth??0,limits?.far??1200,n=>edit({frontInset:n}));
   depth.min=limits?.near??0;setFixed(depth,v.lockDepth);
   if(plan){
    const horizontal=horizontalLimits(p,plan.width);
    if(horizontal&&horizontal.max>=horizontal.min){
     const x=plan.x-plan.room.left;
     const axis=number(box,'Ось от левого края ниши, мм',x,horizontal.max,n=>edit({axisX:n}));
     axis.min=horizontal.min;
     if(x%1)axis.step='any';
     const mirror=plan.width-x;
     if(mirror!==x&&Number.isInteger(mirror)&&mirror>=horizontal.min&&mirror<=horizontal.max)
      box.append(button('Отразить положение по ширине',()=>edit({axisX:mirror})));
     if(v.axisX!=null)box.append(button('Вернуть по центру',()=>edit({axisX:null})));
     box.append(el('small','Потяните за модель по горизонтали. Точка отсчёта — ось штатного монтажного фрагмента.'));
    }
    if(slidesStraight(p)){
     const travel=number(box,'Ход по паспорту, мм',v.travelMm??'',3000,n=>edit({travelMm:n}));
     travel.min=1;travel.placeholder='Укажите длину хода';
     travel.onchange=()=>{if(travel.reportValidity())edit({travelMm:travel.value===''?null:travel.valueAsNumber});};
     const check=checkExit(plan);
     if(check.needed!=null)box.append(el('small','Требуется перед нишей · '+check.needed+' мм.'));
     if(check.summary)box.append(el('small',check.summary));
     for(const text of check.warnings)fitNotice(box,text);
     if(!check.warnings.length&&check.needed!=null&&ui.freeInFrontMm!=null)
      box.append(el('small','По введённым размерам прямому выдвижению хватает места.'));
    }
    box.append(button(v.lockDepth?'Снять фиксацию глубины':'Зафиксировать глубину',()=>edit({lockDepth:v.lockDepth?null:true,frontInset:plan.depth})));
    fittingDepth(ui,box,v,plan,edit);
    box.append(el('small','Для переноса потяните за модель на чертеже. Ctrl создаёт копию.'));
   }
   if(!replaceRod){
    const pair=oppositeFitting(v.variant);
    if(pair)box.append(button('Отзеркалить · '+fittingCatalogue[pair].article+(p.article===fittingCatalogue[pair].article?' · '+fittingCatalogue[pair].name:''),()=>transfer(v,cell,'mirror')));
    const dock=el('details');dock.append(el('summary','Скопировать или переместить'));
    const options=[];
    for(let section=0;section<f.sections;section++)for(let level=0;level<=(f.sectionShelves?.[section]??0);level++){
     const zone=splitAt(f,section,level);
     const add=target=>{
      if(sameRodCell(v,target))return;
      options.push({target,title:cellLabel(target)});
     };
     if(!zone)add({section,level});
     else if(zone.columns)freeSlots(zone).forEach(add);
     zone?.postRanges?.forEach((range,column)=>{
      for(const bridge of ['top','bottom'])if(range?.[bridge]!=null){
       const count=range[bridge==='top'?'above':'below']??0;
       for(let opening=0;opening<=count;opening++){
        const target={section,level,column,opening,bridge};
        if(!fitIssue(()=>rodRoom(f,target,levels)))add(target);
       }
      }
     });
    }
    if(options.length){
     const where=el('select');where.setAttribute('aria-label','Ниша для '+p.article);
     for(const [i,opt] of options.entries())where.add(new Option(opt.title,String(i)));
     dock.append(where);
     for(const [action,label] of [['copy','Копировать'],['move','Переместить']]){
      const b=button(label,()=>transfer(v,options[Number(where.value)].target,action));
      draggable(b,v,action);dock.append(b);
     }
     if(pair||horizontalLimits(p,plan?.width??0)){
      dock.append(button('Копировать зеркально',()=>transfer(v,options[Number(where.value)].target,'reflectCopy')),
       button('Переместить зеркально',()=>transfer(v,options[Number(where.value)].target,'reflect')),
       el('small',(pair?'Ответная сборка · AKS '+fittingCatalogue[pair].article+'. ':'')+'Размер от левого края переносится от правого края выбранной ниши.'));
     }
     dock.append(el('small','Выберите проём выше или перетащите кнопку на нишу чертежа.'));
     box.append(dock);
    }
   }
   box.append(button('Убрать из ниши',()=>commit(f.fittings.filter(x=>x.id!==v.id))));installed.append(box);
 }
 parent.append(installed,message);
 if(!fame)parent.append(button('Штанги FAME',()=>{ui.interior='rod';ui.rodFamily='fame';ui.fameId=undefined;ui.render();}));
 if(!selected&&!replaceRod)parent.append(el('small','Модель можно перетащить в другую нишу на чертеже. Перед установкой проверяются размеры этого проёма.'));
 const groups=fame?[['spanSide','FAME · крепление к боковинам'],['spanTop','FAME · крепление под полкой или крышей']]:categories;
 const supported=fame?supportedFame(f,cell,levels):[];
 const offer=el('div');if(supported.length)parent.append(offer);
 for(const [id,name] of groups){
   const group=el('details');group.append(el('summary',name));
   group.open=id===(fame?(ui.fameMount??(selected?fittingCatalogue[selected.variant].mount:'spanSide')):ui.fittingCategory);
   group.ontoggle=()=>{if(group.isConnected&&group.open){if(fame)ui.fameMount=id;else ui.fittingCategory=id;}};
   const grid=el('div');grid.className='wardrobe-handle-cards';
   const matches=Object.entries(fittingCatalogue).filter(([,p])=>fame?p.category==='rods'&&p.mount===id:p.category===id);
   const declined=[];
   for(const [key,p] of matches.sort((a,b)=>a[1].name.localeCompare(b[1].name,'ru',{numeric:true}))){
     const candidate=()=>{
       if(!selected&&(f.fittings?.length??0)>=128)throw Error('В шкафу уже 128 механизмов.');
       const item=defaultFitting(key,cell);
       if(slidesStraight(p)&&ui.fittingStrokes?.has(key))item.travelMm=ui.fittingStrokes.get(key);
       if(selected){
         item.id=selected.id;
         if(selected.lockHeight&&p.mount!==fittingCatalogue[selected.variant].mount)throw Error('Для смены крепления снимите фиксацию высоты.');
         if(selected.lockHeight)item.lockHeight=true;
         if(selected.lockDepth)item.lockDepth=true;
         if(selected.circuit&&p.lightSystem)item.circuit=selected.circuit;
         if(selected.frontInset!=null)item.frontInset=selected.frontInset;
         if(p.mount===fittingCatalogue[selected.variant].mount)item.offset=selected.offset;
       }else if(fame&&replaceRod){
         const old=planRods({...f,rods:ordinary.filter(v=>v.id===replaceRod)},levels)[0];
         if(old.circuit&&p.lightSystem)item.circuit=old.circuit;
         if(p.mount==='spanSide')item.offset=old.high-old.y-fameAxisDrop(p.mount);
         item.frontInset=Math.round(old.rear+old.usableDepth-old.z);
       }else if(fame&&inCell.length){
         const previous=ui.previewBuilt?.fittings?.filter(v=>sameRodCell(v,cell)&&v.p.category==='rods')??[];
         if(p.mount==='spanSide')item.offset=Math.max(item.offset,...previous.map(v=>v.room.high-v.box[0][1]))+100;
         else if(previous.length)item.frontInset=Math.max(20,Math.min(...previous.map(v=>v.depth))-55);
       }
       if(!selected&&p.mount==='spanSide'){
         const limits=fittingLimits(p,rodRoom(f,item,levels));
         if(replaceRod||(item.offset>=limits.min&&item.offset<=limits.max))item.offset=snapFameOffset(item.offset,limits);
       }
       if(fame&&!selected&&!replaceRod&&ordinary.length&&p.mount==='spanSide'){
         const rods=planRods({...f,rods:ordinary},levels);
         for(let i=0;i<rods.length;i++){
           const placed=planFitting(f,item,levels),hit=touchingStandardRod(placed,rods);
           if(!hit)break;
           item.offset+=Math.ceil(placed.box[1][1]-hit.y-hit.product.bounds[0])+1;
         }
       }
       const next=selected?f.fittings.map(v=>v.id===selected.id?item:v):[...(f.fittings??[]),item];
       const spec={...f,fittings:next,rods:(f.rods??[]).filter(r=>r.id!==replaceRod)};
       const plans=planFittings(spec,levels),planned=plans.find(x=>x.id===item.id);
       fittingSupport(planned,ui.previewBuilt?.parts,f);
       if(fame)checkFameMounts(f,plans,planRods(spec,levels),ui.previewBuilt?.parts);
       if(spec.rods.length&&touchingStandardRod(planned,planRods(spec,levels)))throw Error('Проём занят штангой. Измените положение.');
       return {next,item,planned};
     };
     const issue=fitIssue(candidate);
     if(issue){
      if(!fame&&key===ui.strokeVariant&&ui.strokeExpanded)strokeSummary.textContent='AKS '+p.article+' · '+issue;
      declined.push(p.article+' · '+issue);
      if(selected?.variant===key)fitNotice(group,p.article+' · '+issue);
      continue;
     }
     const pick=card(key,p,()=>{
       const {next,item}=candidate();
       if(fame)ui.fameMount=id;else ui.fittingCategory=id;
       commit(next,item.id);
     });
     const fitted=candidate().planned;
     if(!selected&&!replaceRod)draggable(pick,{variant:key,travelMm:fitted.travelMm},'add');
     const size=fitted.box[1].map((n,i)=>Number((n-fitted.box[0][i]).toFixed(2))).join(' × ')+' мм';
     pick.append(el('small',size));
     const exit=checkExit(fitted);
     if(exit){
      const summary=exit.needed==null?'Ход не задан':('Ход '+fitted.travelMm+' мм · нужно перед нишей '+exit.needed+' мм'+(exit.summary?' · '+exit.summary:''));
      pick.append(el('small',summary));
      if(key===ui.strokeVariant&&ui.strokeExpanded)strokeSummary.textContent='AKS '+p.article+' · '+[summary,...exit.warnings].join(' ');
      if(ui.checkedTravelOnly&&(!exit.summary||exit.warnings.length)){
       declined.push(p.article+' · '+(exit.warnings.join(' ')||(!fitted.travelMm?'Задайте ход по паспорту.':'Дождитесь проверки в 3D.')));
       continue;
      }
      if(ui.filterStroke&&exit.warnings.length){
       declined.push(p.article+' · '+exit.warnings.join(' '));
       continue;
      }
     }
     if(exit?.warnings.length)pick.append(el('small',exit.warnings.join(' ')));
     if(p.components?.length)pick.append(el('small',components(p)));
     if(fame)pick.setAttribute('aria-pressed',String(key===selected?.variant));
     if(supported.includes(key)){
       const {planned}=candidate();
       const holder=p.components.find(c=>c.name.includes('FAME/2'));
       const support=planned.host==='top'?'к крыше':'к верхней полке';
       if(!offer.childElementCount){
         offer.append(el('p','Проём '+planned.width+' мм. Есть комплект с промежуточной опорой FAME/2. Крепление '+support+'.'),
           button('Показать комплекты с промежуточной опорой',()=>{
             group.open=true;group.scrollIntoView({block:'nearest'});pick.focus({preventScroll:true});
           }));
       }
       pick.append(el('small','Проходной держатель · '+holder.sku+' × '+holder.qty));
       pick.dataset.fameSupport=holder.sku;
     }
     grid.append(pick);
   }
   if(!grid.childElementCount)group.append(el('small','Для этой ниши подходящих моделей нет. Проверьте ширину, высоту, глубину и уже установленную фурнитуру.'));
   group.append(grid);parent.append(group);
   if(declined.length){
    const limits=el('details');limits.append(el('summary','Какие модели не подходят · '+declined.length));
    for(const note of declined)limits.append(el('p',note));
    group.append(limits);
   }
 }
}
export function doorFittingControls(ui,parent,leaf,framed){
 const f=ui.fields,key=leaf.key,old=f.doorFittings?.[key];
 if(framed&&!old)return;
 const group=el('details');group.open=Boolean(old);group.append(el('summary','Выравниватель фасада FLAT'));
 const grid=el('div');grid.className='wardrobe-handle-cards';
 function set(value){
   const records={...f.doorFittings};if(value)records[key]=value;else delete records[key];
   if(Object.keys(records).length)f.doorFittings=records;else delete f.doorFittings;
   ui.changed(true);
 }
 for(const [variant,p] of Object.entries(fittingCatalogue).filter(([,v])=>v.mount==='door')){
   const b=card(variant,p,()=>set({variant,quantity:old?.quantity??1}));b.setAttribute('aria-pressed',String(old?.variant===variant));b.disabled=framed;grid.append(b);
 }
 group.append(grid);
 if(old){
   const p=fittingCatalogue[old.variant];group.append(el('p',p.manual+' Артикул и количество входят в закупку.'));
   ui.select(group,'Количество на створку',[[1,'1 шт.'],[2,'2 шт.']],old.quantity,v=>set({...old,quantity:Number(v)}));
   group.append(button('Убрать выравниватель',()=>set(null)));
 }
 parent.append(group);
}
