import {articleChoices} from './article-picker.mjs';
import {mountDetails} from './rod-mounts.mjs';
import photos from './rod-photos/sources.json' with {type:'json'};
import {newRod,planRods,rodCatalogue,rodFinish,rodLabel,rodLimits,rodRoom,sameRodCell,rodDatums,resolvedRod,rodWarnings} from './wardrobe-rods.mjs';
import {fitIssue} from './hardware-fit.mjs';
import {fittingControls} from './wardrobe-fitting-ui.mjs';
import {wireFittingDrag} from './wardrobe-fitting-drag.mjs';
import {cellLabel,bridgeTarget,chooseHardwareSlot} from './wardrobe-hardware-bays.mjs';
import {rodLightRuns} from './wardrobe-lighting.mjs';
import {fittingCatalogue,isFittedRod,planFitting,planFittings,touchingStandardRod,supportedFame,defaultFitting} from './wardrobe-fittings.mjs';
import {checkedFitting,checkFameMounts,fittingLimits,snapFameOffset,fameAxisDrop} from './wardrobe-fitting-motion.mjs';

const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const button=(text,run)=>Object.assign(el('button',text),{type:'button',onclick:run});
const groupNames={round:'Круглая Ø25',oval:'Овальная 30×15'};
const order=['22109','72536','22111','113181','23007','57975','14066'];
function fit(value,min,max){return Math.min(max,Math.max(min,value));}
export function depthDiagram(box,rod,room,datum,limit,edit){
 const figure=el('figure'),row=el('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const caption=el('figcaption');
 const span=room.usableDepth,W=280;
 let side=true,value=rod.fromBack??span/2;
 const setView=flag=>{side=flag;paint();};
 const chooseSide=button('Вид сбоку',()=>setView(true)),chooseTop=button('Вид сверху',()=>setView(false));
 row.append(chooseSide,chooseTop);svg.setAttribute('viewBox','0 0 310 105');svg.setAttribute('width','100%');
 svg.setAttribute('aria-label','Переместить ось штанги по глубине');svg.style.touchAction='none';
 function paint(){
   chooseSide.setAttribute('aria-pressed',String(side));chooseTop.setAttribute('aria-pressed',String(!side));
   const x=15+value*W/span;
   svg.innerHTML='<rect x="15" y="12" width="280" height="62" fill="#f3f5ef" stroke="#698171"/>'+
    '<path d="M15 42H295" stroke="#698171" stroke-dasharray="3 4"/>'+
    '<path d="M'+x+' 7V78" stroke="#2276a4" stroke-width="1"/>'+
    (side?'<circle cx="'+x+'" cy="42" r="9" fill="#286d8f"/>':'<rect x="'+(x-4)+'" y="13" width="8" height="60" rx="3" fill="#286d8f"/>')+
    '<text x="15" y="94" font-size="12">Сзади</text><text x="295" y="94" text-anchor="end" font-size="12">Спереди</text>';
   caption.textContent='От задней стенки '+value+' мм · от переднего торца '+(datum.front-value)+' мм';
 }
 if(!rod.lockDepth){
   const move=e=>{
     const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
     value=fit(Math.round((point.x-15)*span/W),limit.near,limit.far);paint();
   };
   svg.style.cursor='ew-resize';
   svg.onpointerdown=e=>{if(e.button===0){svg.setPointerCapture(e.pointerId);move(e);}};
   svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))move(e);};
   svg.onpointerup=e=>{
     if(!svg.hasPointerCapture(e.pointerId))return;
     svg.releasePointerCapture(e.pointerId);
     edit(rod.frontMm!=null?{frontMm:datum.front-value}:{fromBack:value});
     value=rod.fromBack??span/2;paint();
   };
   svg.onpointercancel=()=>{value=rod.fromBack??span/2;paint();};
 }
 figure.append(row,svg,caption);box.append(figure);paint();
}
function checkPlacement(fields,rod,levels){
 const planned=planRods({...fields,rods:[rod]},levels);
 const inCell=(fields.fittings??[]).filter(v=>sameRodCell(v,rod));
 if(inCell.some(v=>touchingStandardRod(planFitting(fields,v,levels),planned)))throw Error('Штанга пересекается с установленной фурнитурой. Измените высоту или положение по глубине.');
 for(const other of planRods({...fields,rods:(fields.rods??[]).filter(r=>r.id!==rod.id)},levels)){
   const warnings=rodWarnings([planned[0],other],fields.thickness);
   if(warnings.length)throw Error(warnings[0]);
 }
}
export function placeSheetRod(f,cell,article,built,source=null){
 const levels=built?.installedLevels,room=rodRoom(f,cell,levels);
 const classic=!!rodCatalogue[article],p=fittingCatalogue[article];
 if(classic&&(f.rods?.length??0)>=128)throw Error('В шкафу уже 128 штанг.');
 const item=classic?{...newRod(cell,room),article}:defaultFitting(article,cell);
 if(source){
  // Keep the new id and destination, including nested and bridge openings.
  const {id,section,level,column,opening,bridge,nested,...settings}=source;
  Object.assign(item,structuredClone(settings));
 }
 const limits=classic?rodLimits(room,article,item.anchor):fittingLimits(p,room);
 const axes=[...planRods(f,levels).filter(r=>sameRodCell(r,cell)).map(r=>room.high-r.y),
  ...planFittings(f,levels).filter(r=>sameRodCell(r,cell)&&isFittedRod(r)).map(r=>room.high-r.y+fameAxisDrop(r.p.mount))];
 // Try the biggest unused vertical interval first without disturbing existing rails.
 const edges=[0,...axes.sort((a,b)=>a-b),room.high-room.low];
 const candidates=axes.length?edges.slice(1).map((end,i)=>({gap:end-edges[i],axis:(edges[i]+end)/2}))
   .sort((a,b)=>b.gap-a.gap).map(v=>v.axis):[item.offset+(classic?0:fameAxisDrop(p.mount))];
 if(source){
  const wanted=classic&&source.anchor==='bottom'?room.high-room.low-item.offset:item.offset+(classic?0:(fameAxisDrop(p.mount)??0));
  if(!axes.length||item.lockHeight)candidates.length=0;
  if(!sameRodCell(source,cell)||!axes.length||item.lockHeight)candidates.unshift(wanted);
 }
 let error;
 for(const axis of candidates){
  try{
   if(classic){
    const offset=Math.round(item.anchor==='bottom'?room.high-room.low-axis:axis);
    item.offset=Math.max(limits.min,Math.min(limits.max,offset));
    if(item.lockHeight&&item.offset!==source.offset)throw Error('Для этой фиксации не хватает высоты ниши.');
    if(item.floorMm!=null)item.floorMm=rodDatums(f,room).floor+item.offset;
    if(item.roofMm!=null)item.roofMm=rodDatums(f,room).roof+item.offset;
    checkPlacement(f,item,levels);
    (f.rods??=[]).push(item);
   }else{
    if(p.mount==='spanSide')item.offset=snapFameOffset(axis-fameAxisDrop(p.mount),limits);
    if(item.lockHeight&&item.offset!==source.offset)throw Error('Проверьте зафиксированную высоту механизма.');
    const {fittings}=checkedFitting(f,item,levels,built?.parts,true);
    checkFameMounts(f,planFittings({...f,fittings},levels),planRods(f,levels),built?.parts);
    f.fittings=fittings;
   }
   return item;
  }catch(e){error=e;}
 }
 throw error;
}

export function rodControls(ui,parent,cell){
 const f=ui.fields;
 const box=el('fieldset');box.className='rod-editor';
 box.append(el('legend','Штанги · '+cellLabel(cell)));parent.append(box);
 chooseHardwareSlot(ui,box,cell);
 let room;
 try{room=rodRoom(f,cell,ui.previewBuilt?.installedLevels);}catch(e){box.append(el('p',e.message));return;}
 const list=(f.rods??[]).filter(r=>sameRodCell(r,cell));
 const fitted=(f.fittings??[]).filter(v=>sameRodCell(v,cell)&&isFittedRod(v));
 const saved=list.find(r=>r.id===ui.rodId)??list[0];
 if(!ui.rodDraft||!sameRodCell(ui.rodDraft,cell))ui.rodDraft=newRod(cell,room);
 const rod=resolvedRod(f,saved??ui.rodDraft,room),datum=rodDatums(f,room);
 ui.rodId=saved?.id??null;
 const height=room.high-room.low;
 box.append(el('p','Внутри '+room.width+' × '+height+' мм · ширина × высота'));
 const message=el('p');message.className='rod-message';message.setAttribute('role','status');
 const edit=(delta)=>{
   const candidate=resolvedRod(f,{...rod,...delta},room);
   if(!rodCatalogue[candidate.article]?.lightSystem)delete candidate.circuit;
   for(const key of ['floorMm','roofMm','frontMm','fromBack','lockHeight','lockDepth'])if(candidate[key]==null)delete candidate[key];
   try{if(saved)checkPlacement(f,candidate,ui.previewBuilt?.installedLevels);else planRods({...f,rods:[candidate]},ui.previewBuilt?.installedLevels);}
   catch(e){message.textContent=e.message;return;}
   if(saved){f.rods=f.rods.map(r=>r.id===candidate.id?candidate:r);ui.changed(true);}
   else{ui.rodDraft=candidate;ui.render();}
 };
 const family=rodCatalogue[rod.article].family;
 const families=el('div');families.className='rod-families';
 const fame=ui.rodFamily==='fame'||(!ui.rodFamily&&!saved&&fitted.length>0);
 for(const [key,name] of Object.entries(groupNames)){
   const example=family===key?rod.article:key==='round'?'22109':'57975';
   const p=photos[example],img=el('img');
   img.src='/account/planner/rod-photos/'+p.file;img.alt=name+' · '+rodFinish[rodCatalogue[example].finish]+' · AKS '+example;
   const b=button('',()=>{ui.rodFamily='classic';if(key!==family)edit({article:example});else if(fame)ui.render();});
   b.append(img,el('strong',name+' мм'),el('small',rodFinish[rodCatalogue[example].finish]+' · арт. '+example));
   b.setAttribute('aria-pressed',String(!fame&&key===family));families.append(b);
 }
 const shown=fittingCatalogue[(fitted.find(v=>v.id===ui.fameId)??fitted[0])?.variant??'113750-side'];
 const fameButton=button('',()=>{ui.rodFamily='fame';ui.render();});fameButton.setAttribute('aria-label','Прямоугольная FAME');
 const picture=el('img');picture.src='/account/planner/wardrobe-fitting-photos/'+shown.photo+'.webp';picture.alt='';
 fameButton.append(picture,el('strong','Прямоугольная FAME'),el('small',shown.name.split(' · ')[0].replace('Штанга FAME ','')+' · арт. '+shown.article));
 fameButton.setAttribute('aria-pressed',String(Boolean(fame)));families.append(fameButton);
 articleChoices(families,order.map(code=>[code,'Штанга '+rodLabel(code),()=>{ui.rodFamily='classic';edit({article:code});}]));
 box.append(families);
 if(fame){fittingControls(ui,box,cell,true);return;}
 if(list.length>1)ui.select(box,'Штанга в нише',list.map((r,i)=>[r.id,'Штанга '+(i+1)+' · '+r.offset+' мм '+(r.anchor==='top'?'от верха':'от низа')]),rod.id,v=>{ui.rodId=v;ui.render();});
 ui.select(box,'Исполнение штанги AKS',order.filter(id=>rodCatalogue[id].family===family&&(id===rod.article||!fitIssue(()=>checkPlacement(f,{...rod,article:id},ui.previewBuilt?.installedLevels)))).map(id=>[id,rodFinish[rodCatalogue[id].finish]+' · '+String(rodCatalogue[id].wallMm).replace('.',',')+' мм · '+id]),rod.article,v=>edit({article:v}));
 const src=el('a','Фото поставщика · AKS '+rod.article+' ↗');src.href=photos[rod.article].source;src.target='_blank';src.rel='noopener noreferrer';src.className='rod-source';box.append(src);
 const selectedProduct=rodCatalogue[rod.article];
 const [light]=rodLightRuns({rods:[{...rod,product:selectedProduct,cut:room.width-selectedProduct.cutAllowance}]});
 box.append(el('small','Держатели AKS '+selectedProduct.holderArticle+' × 2 · труба '+(room.width-selectedProduct.cutAllowance)+' мм'));
 const fittedRod=ui.previewBuilt?.rods?.find(v=>v.id===saved?.id);
 if(fittedRod)mountDetails(box,fittedRod,ui.previewBuilt?.parts,f);
 // Suggest a complete source-supported replacement, never a new midpoint
 // drilling on the existing tube. The existing choice remains until a card
 // is explicitly chosen by the user.
 if(ui.previewBuilt?.parts?.length&&!saved?.lockHeight&&!saved?.lockDepth){
  const {installedLevels,parts}=ui.previewBuilt;
  const keys=supportedFame(f,cell,installedLevels);
  const candidate={...f,rods:list.length&&saved?f.rods.filter(r=>r.id!==saved.id):f.rods};
  for(const key of keys){
   let alternative;
   try{
    const item=defaultFitting(key,cell);
    if(saved){
     const [old]=planRods({...f,rods:[saved]},installedLevels);
     item.frontInset=Math.round(old.rear+old.usableDepth-old.z);
    }
    alternative=checkedFitting(candidate,item,installedLevels,parts,true);
    checkFameMounts(f,planFittings({...candidate,fittings:alternative.fittings},installedLevels),planRods(candidate,installedLevels),parts);
   }catch{continue;}
   box.append(el('small','Для этой трубы проходной держатель не указан. Для проёма '+room.width+
    ' мм доступен отдельный комплект FAME с промежуточной опорой. Крепление · '+alternative.labels.join(', ')+'.'),
    button('Посмотреть замену с держателем FAME/2',()=>{
     ui.rodFamily='fame';ui.fameId=null;ui.replaceRodId=saved?.id??null;ui.fameMount='spanTop';ui.render();
    }));
   break;
  }
 }
 box.append(el('small',light?'Подсветка '+light.system+' · '+light.length+' мм входит в расчёт при установке.':'В каталоге для этой трубы нет совместимой подсветки.'));
 const pos=el('div');pos.className='rod-position';
 const reference=rod.floorMm!=null?'floor':rod.roofMm!=null?'roof':rod.anchor;
 const shift=datum[reference]??0;
 const ref=ui.select(pos,'Отсчёт до оси',[['top','От верха ниши'],['bottom','От низа ниши'],['roof','От низа крыши'],['floor','От пола']],reference,v=>{
   const anchor=['floor','bottom'].includes(v)?'bottom':'top';
   const offset=rod.anchor===anchor?rod.offset:height-rod.offset;
   edit({anchor,offset,floorMm:v==='floor'?offset+datum.floor:null,roofMm:v==='roof'?offset+datum.roof:null});
 });
 if(ref)ref.disabled=!!rod.lockHeight;
 function numeric(parent,label,initial,min,max,save){
   const wrap=el('label',label),input=el('input');Object.assign(input,{type:'number',inputMode:'numeric',step:1,value:initial,min,max});
   input.setAttribute('aria-label',label);input.onchange=()=>save(input.valueAsNumber);
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};wrap.append(input);parent.append(wrap);return input;
 }
 const limit=rodLimits(room,rod.article,rod.anchor);
 const field=numeric(pos,'Размер до оси, мм',rod.offset+shift,limit.min+shift,limit.max+shift,v=>
    edit({[reference==='floor'?'floorMm':reference==='roof'?'roofMm':'offset']:v}));
 field.dataset.rodOffset='';field.readOnly=!!rod.lockHeight;
 pos.append(button(rod.lockHeight?'Снять фиксацию высоты':'Зафиксировать высоту',()=>edit({lockHeight:rod.lockHeight?null:true})));
 if(saved)pos.lastElementChild.dataset.rodAction='height';
 box.append(pos,el('small','До противоположной границы ниши · '+(height-rod.offset)+' мм'));
 const depth=el('details');depth.append(el('summary','Положение по глубине'));
 const auto=el('label'),check=el('input');check.type='checkbox';check.checked=rod.fromBack==null;
 check.disabled=!!rod.lockDepth;
 check.onchange=()=>edit({frontMm:null,fromBack:check.checked?null:Math.round(room.usableDepth/2)});
 auto.append(check,document.createTextNode('По центру глубины'));depth.append(auto);
 if(rod.fromBack==null)depth.append(el('small','До оси от заднего края внутри · '+(room.usableDepth/2)+' мм'));
 else{
   const front=rod.frontMm!=null;
   const choice=ui.select(depth,'Отсчёт по глубине',[['back','От заднего края внутри'],['front','От переднего торца корпуса']],front?'front':'back',
     value=>edit({frontMm:value==='front'?datum.front-rod.fromBack:null}));
   if(choice)choice.disabled=!!rod.lockDepth;
   const input=front?numeric(depth,'От переднего торца корпуса, мм',rod.frontMm,datum.front-limit.far,datum.front-limit.near,v=>edit({frontMm:v})):
     numeric(depth,'От заднего края внутри, мм',rod.fromBack,limit.near,limit.far,v=>edit({fromBack:v}));
   input.readOnly=!!rod.lockDepth;
   depth.append(button(rod.lockDepth?'Снять фиксацию глубины':'Зафиксировать глубину',()=>edit({lockDepth:rod.lockDepth?null:true})));
   if(saved)depth.lastElementChild.dataset.rodAction='depth';
 }
 depthDiagram(depth,rod,room,datum,limit,edit);
 depth.open=!!ui.rodDepthExpanded;
 depth.ontoggle=()=>{if(depth.isConnected)ui.rodDepthExpanded=depth.open;};
 box.append(depth);
 if(f.depth<500){
   const hint=el('p','Глубина корпуса '+f.depth+' мм. Для плечиков предусмотрено от 500 мм. Проверьте, закроется ли фасад.');
   hint.className='rod-warning';hint.setAttribute('role','status');box.append(hint);
 }
 const actions=el('div');actions.className='rod-actions';
 actions.append(button(saved?'Ещё штангу':'Добавить штангу',()=>{
   if((f.rods?.length??0)>=128){message.textContent='В шкафу уже 128 штанг.';return;}
   const next={...rod,id:crypto.randomUUID()};
   if(saved){
     delete next.lockHeight;delete next.floorMm;delete next.roofMm;
     const axes=list.map(r=>r.anchor==='top'?room.high-r.offset:room.low+r.offset).sort((a,b)=>a-b),edges=[room.low,...axes,room.high];
     let widest=-1,axis=0;
     for(let i=1;i<edges.length;i++)if(edges[i]-edges[i-1]>widest){widest=edges[i]-edges[i-1];axis=(edges[i]+edges[i-1])/2;}
     next.offset=Math.round(next.anchor==='top'?room.high-axis:axis-room.low);
   }
   try{checkPlacement(f,next,ui.previewBuilt?.installedLevels);}catch(e){message.textContent=e.message;return;}
   (f.rods??=[]).push(next);ui.rodId=next.id;ui.changed(true);
 }));
 if(saved)actions.lastElementChild.dataset.rodAction='duplicate';
 if(saved)box.append(el('small','Перетяните штангу в другой проём. Удерживайте Ctrl в начале переноса для копирования.'));
 if(saved)actions.append(button('Убрать штангу',()=>{
   f.rods=f.rods.filter(r=>r.id!==rod.id);if(!f.rods.length)delete f.rods;
   ui.rodId=null;ui.rodDraft=null;ui.changed(true);
 }));
 if(saved)actions.lastElementChild.dataset.rodAction='remove';
 box.append(el('small','В комплекте два держателя. Труба в размер · '+(room.width-rodCatalogue[rod.article].cutAllowance)+' мм.'),actions,message);
 const issues=el('p');issues.className='rod-warning';issues.dataset.rodIssues='';issues.hidden=true;box.append(issues);
}

export function selectRod(ui,id){
 const r=ui.fields.rods?.find(r=>r.id===id);if(!r)return;
 ui.hardwareBridge=r.bridge||r.nested!=null?r:null;
 ui.zoomDiagram(false);ui.activeSection=r.section;ui.nicheIndex=r.level;ui.column=r.column??0;
 ui.gapIndex=r.column==null?r.level:r.opening;ui.rodId=id;ui.rodFamily='classic';ui.interior='rod';ui.step=2;ui.view='sections';ui.render();
}
export function movedRod(spec,rod,cell,axis,levels){
 if(rod.lockHeight)throw Error('Сначала снимите фиксацию высоты штанги.');
 const target={...rod,section:cell.section,level:cell.level};
 if(cell.bridge)target.bridge=cell.bridge;else delete target.bridge;
 if(cell.nested!=null)target.nested=cell.nested;else delete target.nested;
 if(cell.column==null){delete target.column;delete target.opening;}
 else{target.column=cell.column;target.opening=cell.opening??0;}
 const room=rodRoom(spec,target,levels),bounds=rodLimits(room,rod.article,rod.anchor);
 if(bounds.min>bounds.max)throw Error('Для держателей штанги недостаточно высоты.');
 const datum=rodDatums(spec,room);
 target.offset=fit(Math.round(target.anchor==='top'?room.high-axis:axis-room.low),bounds.min,bounds.max);
 if(target.floorMm!=null)target.floorMm=datum.floor+target.offset;
 if(target.roofMm!=null)target.roofMm=datum.roof+target.offset;
 const moved=resolvedRod(spec,target,room);
 checkPlacement(spec,moved,levels);return moved;
}
export function stepRod(spec,rod,delta,levels){
 const initialRoom=rodRoom(spec,rod,levels);
 const position=r=>r.anchor==='top'?initialRoom.high-r.offset:initialRoom.low+r.offset;
 const actual=position(resolvedRod(spec,rod,initialRoom));
 const moved=movedRod(spec,rod,rod,actual+delta,levels);
 if(Math.abs(position(moved)-actual-delta)>.0001)throw Error('Для такого сдвига штанги не хватает места.');
 return moved;
}

// The value on the elevation is always the centreline measured from the
// top of this opening. Keep the rod's original anchor, depth and article.
export function sheetRodEdit(fields,d,built,commit){
 const classic=d.rodId!=null,levels=built.installedLevels;
 const item=classic?fields.rods?.find(r=>r.id===d.rodId):fields.fittings?.find(r=>r.id===d.fittingId);
 if(!item||!classic&&!isFittedRod(item))return null;
 const room=rodRoom(fields,item,levels),height=room.high-room.low;
 const product=!classic&&fittingCatalogue[item.variant],drop=classic?0:fameAxisDrop(product.mount);
 if(drop==null)return null;
 const placed=classic?resolvedRod(fields,item,room):planFitting(fields,item,levels);
 const value=classic&&placed.anchor!=='top'?height-placed.offset:placed.offset+drop;
 const limits=classic?rodLimits(room,item.article,'top'):fittingLimits(product,room);
 const fixed=!classic&&product.mount!=='spanSide',locked=!!item.lockHeight||fixed;
 const min=Math.ceil(limits.min+drop),max=Math.floor(limits.max+drop);
 const title='От верха ниши до оси '+(classic?'штанги':'FAME')+', мм'+(fixed?' · по держателям':'');
 return {value,title,locked,tools:false,preview(f,action,mm){
   if(mm===value)return {message:'Ось · '+value+' мм',commit(){}};
   if(locked)throw Error('Высота штанги зафиксирована.');
   if(!Number.isInteger(mm)||mm<min||mm>max)throw Error('Введите целое число от '+min+' до '+max+' мм.');
   if(classic){
    const rod=movedRod(f,item,item,room.high-mm,levels);
    if((rod.anchor==='top'?rod.offset:height-rod.offset)!==mm)throw Error('Проверьте положение держателей.');
    f.rods=f.rods.map(r=>r.id===item.id?rod:r);
   }else{
    const next={...item,offset:mm-drop};
    f.fittings=checkedFitting(f,next,levels,built.parts).fittings;
   }
   if(f.fittings?.length)checkFameMounts(f,planFittings(f,levels),planRods(f,levels),built.parts);
   return {commit:()=>commit(f),message:'Ось · '+mm+' мм'+(classic?'':' · отступ '+String(mm-drop).replace('.',',')+' мм')};
 }};
}

export function wireRodDrag(ui){
 wireFittingDrag(ui);
 const root=ui.drawing;let drag=null;
 root.addEventListener('keydown',e=>{
   const hit=e.target.closest('[data-rod-id]');
   if(!hit||hit.closest('[visibility="hidden"]')||drag||ui.busy||ui.isDesk||ui.isDresser||
      ui.step!==2||ui.view!=='sections'||ui.pending||e.ctrlKey||e.metaKey||e.defaultPrevented||e.isComposing||
      !['ArrowUp','ArrowDown'].includes(e.key)||ui.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.drawing-editor'))return;
   const rod=ui.fields.rods?.find(r=>r.id===hit.dataset.rodId);if(!rod)return;
   e.preventDefault();e.stopPropagation();
   if(e.altKey){ui.output.textContent='Для оси штанги используйте целые миллиметры.';return;}
   try{
    const delta=(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1);
    const moved=stepRod(ui.fields,rod,delta,ui.previewBuilt?.installedLevels);
    ui.fields.rods=ui.fields.rods.map(r=>r===rod?moved:r);
    ui.changed(true);
    [...root.querySelectorAll('[data-rod-id]')].find(n=>n.dataset.rodId===rod.id)?.focus({preventScroll:true});
    ui.description.textContent='Ось штанги · '+moved.offset+' мм '+(moved.anchor==='top'?'от верха':'от низа')+' ниши';
   }catch(error){ui.output.textContent=error.message;}
 });
 root.addEventListener('pointerdown',e=>{
   const target=e.target.closest('[data-rod-id]');if(!target||ui.busy||e.button!==0)return;
   const rod=ui.fields.rods?.find(r=>r.id===target.dataset.rodId),matrix=target.ownerSVGElement?.getScreenCTM();
   if(!rod||!matrix||rod.lockHeight)return;
   const k=Number(target.dataset.scale),room=rodRoom(ui.fields,rod,ui.previewBuilt?.installedLevels);
   const placed=resolvedRod(ui.fields,rod,room);
   drag={id:e.pointerId,rod,copy:e.ctrlKey||e.metaKey?crypto.randomUUID():null,target,start:e.clientY,x:e.clientX,k,scale:k*matrix.d,placed,
     axis:placed.anchor==='top'?room.high-placed.offset:room.low+placed.offset,moved:false};
   target.setPointerCapture(e.pointerId);
 });
 root.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const d=drag,delta=e.clientY-d.start;if(!d.moved&&Math.hypot(delta,e.clientX-d.x)<3)return;
   if(!d.moved){root.setPointerCapture(e.pointerId);d.moved=true;}
   const hit=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest('.niche-target,.mf-rod-bay')).find(n=>n&&root.contains(n));
   const attrs=hit?.dataset;
   const cell=attrs?.bridgeSlot?bridgeTarget(attrs):attrs?{section:+attrs.section,level:+attrs.niche,...(attrs.column!=null?{column:+attrs.column,opening:+attrs.opening}:{})}:null;
   d.target.setAttribute('transform','translate('+((e.clientX-d.x)*d.k/d.scale)+' '+(delta*d.k/d.scale)+')');
   try{
    if(!cell)throw Error('Для переноса выберите проём на чертеже.');
    if(d.copy&&ui.fields.rods.length>=128)throw Error('В шкафу уже 128 штанг.');
    const r=movedRod(ui.fields,d.copy?{...d.rod,id:d.copy}:d.rod,cell,d.axis-delta/d.scale,ui.previewBuilt?.installedLevels);
    d.candidate=r;
    const field=ui.form.querySelector('[data-rod-offset]');if(field&&ui.rodId===d.rod.id)field.value=r.floorMm??r.roofMm??r.offset;
    ui.description.textContent=(d.copy?'Копия · ':'')+cellLabel(r)+' · '+(r.anchor==='top'?'от верха':'от низа')+' до оси '+r.offset+' мм';
   }catch(error){d.candidate=null;d.reason=error.message;ui.description.textContent=d.reason;}
 });
 function finish(e,cancel){
   if(!drag||e.pointerId!==drag.id)return;
   const d=drag;drag=null;if(!d.moved)return;
   if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId);
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   if(cancel){ui.render();return;}
   if(!d.candidate){
     selectRod(ui,d.rod.id);
     const message=ui.form.querySelector('.rod-message');if(message)message.textContent=d.reason;
     return;
   }
   ui.fields.rods=d.copy?[...ui.fields.rods,d.candidate]:ui.fields.rods.map(r=>r.id===d.rod.id?d.candidate:r);
   ui.changed(true);selectRod(ui,d.candidate.id);
 }
 root.addEventListener('pointerup',e=>finish(e,false));
 root.addEventListener('pointercancel',e=>finish(e,true));
}
