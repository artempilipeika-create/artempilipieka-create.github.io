import {drawingCellEdit,editCellSize} from './wardrobe-cells-ui.mjs';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {snapPartField} from './part-size.mjs';
import {newBay,bayNames,hasDoor,hasDrawers,hasShelves,hasPartition,dresserSteps,dresserPresets,dresserCableMarks,defaultDresserFoot,defaultDresserOverhang,setDresserLayout,resizeDresser,setDresserWidth,syncDresser} from './dresser-layout.mjs';
import {jointOptions} from './carcass-joints.mjs';
import {nicheSlot,sectionWidths,panelThickness} from './wardrobe-layout.mjs';
import {sectionSpans} from './wardrobe-door-layout.mjs';
import {facadeHandleControls} from './wardrobe-door-ui.mjs';
import {hangerPicker} from './cabinet-hanger-ui.mjs';
import {defaultBackMount} from './panel-machining.mjs';
import {backMountControls} from './panel-machining-ui.mjs';
import {footHeight,plinthPanel,plinthFoot,plinthBoards} from './plinth-options.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {layoutPreview,showroomSnapshot} from './questionnaire-showroom.mjs';

export {dresserSteps};
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
const list=(low,high)=>Array.from({length:high-low+1},(_,i)=>[low+i,String(low+i)]);
const mm=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
function number(parent,label,value,min,max,change,{optional=false,step=1}={}){
 const wrap=el('label',label),input=el('input');
 Object.assign(input,{type:'number',value:value??'',min,max,step,required:!optional});
 input.setAttribute('aria-label',label);if(optional)input.placeholder='Автоматически';
 input.onchange=()=>{if(step===.5)snapPartField(input);if(input.reportValidity())change(input.value===''?null:input.valueAsNumber);};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
 wrap.append(input);parent.append(wrap);
}
function options(ui,parent,label,entries,value,save){
 return ui.select(parent,label,entries,value,v=>{save(v);ui.changed(true);});
}
function group(parent,title){
 const box=el('fieldset');box.append(el('legend',title));parent.append(box);return box;
}
function begin(ui,step){ui.step=step;ui.view=step===3?'fronts':step===0?'body':'sections';ui.render();}
// The grip is centred on the installed panel. Keep its hit area in viewBox
// units so a thin shelf remains easy to grab on a small drawing.
function moveGrip(axis,section,level,k,x,y,length,label){
 const vertical=axis==='width';
 const grip=vertical?'M -4 0 H4 M -1 -3 L-4 0 L-1 3 M1 -3 L4 0 L1 3':'M0 -4 V4 M-3 -1 L0 -4 L3 -1 M-3 1 L0 4 L3 1';
 const w=vertical?14:length,h=vertical?length:14;
 return '<g role="button" tabindex="0" aria-label="'+label+', секция '+(section+1)+'" data-dresser-drag="'+axis+
  '" data-section="'+section+'" data-level="'+level+'" data-scale="'+k+'" transform="translate('+x+' '+y+')">'+
  '<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="transparent"/>'+
  '<path d="'+(vertical?'M0 '+(-h/2)+'v'+h:'M'+(-w/2)+' 0h'+w)+'" stroke="currentColor" stroke-width="2"/>'+
  '<rect x="-7" y="-7" width="14" height="14" rx="4" fill="currentColor"/>'+
  '<path d="'+grip+'" fill="none" stroke="white" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></g>';
}
function drawing(built,active=-1,interactive=false,closed=true){
 const s=built.spec,w=s.width,h=s.height,leg=footHeight(s);
 const suspended=s.dresser.installation==='wall',gap=suspended?Math.min(s.elevation,h*.8):0;
 const k=Math.min(412/w,226/(h+leg+gap));
 const x=width=>28+width*k,y=height=>24+(h-height)*k;
 const rect=(left,bottom,width,height,fill,stroke='#665c50')=>'<rect x="'+x(left)+'" y="'+y(bottom+height)+'" width="'+width*k+'" height="'+height*k+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>';
 const line=(x1,y1,x2,y2,extra='')=>'<path d="M '+x(x1)+' '+y(y1)+' L '+x(x2)+' '+y(y2)+'" fill="none" stroke="#726b5b" '+extra+'/>';
 const label=(cx,cy,t)=>'<text x="'+x(cx)+'" y="'+y(cy)+'" text-anchor="middle" dominant-baseline="central" font-size="10" fill="#30483e">'+t+'</text>';
 let svg=rect(0,0,w,h,'#eeeae3');
 const plinth=plinthPanel(s);
 if(plinth){
   const left=s.feet.left==='side'?s.thickness:0,right=s.feet.right==='side'?s.thickness:0;
   for(const p of plinthBoards(s,plinth))svg+=rect(w/2+p.x-p.width/2,-leg,p.width,p.height,'#c6bbac');
   if(left)svg+=rect(0,-leg,left,leg,'#eeeae3');if(right)svg+=rect(w-right,-leg,right,leg,'#eeeae3');
 }
 else if(leg)for(const edge of [25,w-50])svg+=rect(edge,-leg,25,leg,'#8b8275');
 const widths=sectionWidths(s),spans=sectionSpans(s);
 let start=panelThickness(s,'left'),grips='',dimensions='';
 const base=panelThickness(s,'bottom'),roof=h-panelThickness(s,'top');
 spans.forEach((span,i)=>{
   const bay=s.dresser.bays[i],width=widths[i],lo=start;
   svg+=rect(lo,base,width,roof-base,'#fcfaf6');
   for(const p of built.parts.filter(p=>p.key.startsWith('shelf-'+i+'-'))){
     svg+=rect(lo,p.item.elevation_mm-s.elevation-leg,width,p.item.height,'#e3e2dd');
   }
   const bank=built.drawerBanks[nicheSlot(i,0)];
   for(const face of bank?.faces??[]){
     const left=face.x+w/2-face.width/2;
     svg+=rect(left,face.y,face.width,face.height,'#e1d7cb');
     if(interactive&&face.height*k>17&&width*k>49)svg+=label(left+face.width/2,face.y+face.height/2,mm(face.height));
   }
   for(const d of built.doors.filter(d=>closed&&d.section===i)){
     svg+=rect(d.left,d.bottom,d.width,d.height,'#e1d7cb');
     const hinge=d.side==='left'?d.left:d.left+d.width,free=d.side==='left'?d.left+d.width:d.left;
     svg+=line(free,d.bottom,hinge,d.bottom+d.height/2,'stroke-dasharray="4 3"')+line(hinge,d.bottom+d.height/2,free,d.bottom+d.height,'stroke-dasharray="4 3"');
   }
   if(bay.kind==='media')for(const m of dresserCableMarks(s).filter(m=>m.section===i))svg+='<circle cx="'+x(m.x)+'" cy="'+y(m.y)+'" r="3.5" fill="#365448"/>';
   if(interactive){
     const width=(span.right-span.left)*k;
     svg+='<g role="button" tabindex="0" aria-label="Выбрать секцию '+(i+1)+'" data-dresser-section="'+i+'"><rect x="'+x(span.left)+'" y="'+y(h)+'" width="'+width+'" height="'+h*k+'" fill="transparent" stroke="'+(active===i?'#23795c':'none')+'" stroke-width="2"/></g>';
     const center=(span.left+span.right)/2;
     const measure=(axis,level,yy,value)=>'<g data-mm="'+axis+'" data-section="'+i+'" data-level="'+level+'" role="button" tabindex="0" aria-label="'+
      (axis==='height'?'Высота':'Ширина')+' в свету '+mm(value)+' мм"><rect x="'+(x(center)-17)+'" y="'+(y(yy)-7)+'" width="34" height="14" rx="3" fill="#ecf8f2" stroke="#78a08b"/>'+label(center,yy,mm(value))+'</g>';
     if(!closed&&i<widths.length-1)
      grips+=moveGrip('width',i,0,k,x(span.right),y((base+roof)/2),(roof-base)*k,'Переместить стойку '+(i+1));
     if(width>35)dimensions+=widths.length>1?measure('width',0,-leg-14/k,widths[i]):label(center,-leg-14/k,mm(widths[i])+' мм');
     if(!closed&&s.sectionShelves[i]){
      const rooms=measuredRooms(s,i,0,null,built.installedLevels);
      rooms.forEach(({bottom,top},level)=>{
       if(level+1<rooms.length){
        const label=!level&&hasPartition(bay)?'Переместить горизонтальную перегородку':'Переместить полку '+(level+1);
        grips+=moveGrip('height',i,level,k,x(lo+widths[i]/2),y((top+rooms[level+1].bottom)/2),Math.max(14,widths[i]*k-4),label);
       }
       if(width<=35)return;
       const cx=center-18/k;
       svg+=line(cx,bottom,cx,top)+line(cx-2/k,bottom,cx+2/k,bottom)+line(cx-2/k,top,cx+2/k,top);
       dimensions+=measure('height',level,(bottom+top)/2,top-bottom);
      });
     }
   }
   start+=width+s.thickness;
 });
 svg+=grips+dimensions;
 if(suspended){
   const floor=-gap,tickWidth=Math.min(20,w*.04),datum=gap>0?Math.min(w*.68,w-6/k):w*.5;
   svg+=line(-10/k,floor,w+10/k,floor,'stroke-dasharray="3 2"');
   if(gap*k>23){
     svg+=line(datum,0,datum,floor)+line(datum-tickWidth,0,datum+tickWidth,0)+line(datum-tickWidth,floor,datum+tickWidth,floor);
     if(s.elevation>gap)svg+=line(datum-tickWidth,-gap/2-4/k,datum+tickWidth,-gap/2+4/k);
   }
   svg+=label(w*.5,floor-(interactive&&gap*k<32?30:12)/k,'От пола '+mm(s.elevation)+' мм');
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(56+w*k)+' '+(52+(h+leg+gap)*k+(suspended&&interactive&&gap*k<32?16:0))+'" role="'+(interactive?'group':'img')+'" aria-label="Вид спереди">'+svg+'</svg>';
}
// The SVG can be replaced during the gesture. Capture on the stable wrapper
// and validate a clone with the same rules as typing a clear dimension.
function wireDresserMoves(ui,graph,built){
 const hint=el('div','Тяните зелёные метки или нажмите размер.');
 hint.className='dresser-move-hint';hint.setAttribute('role','status');
 const draw=model=>{graph.innerHTML=drawing(model,ui.activeSection,true,false);};
 const announce=(text,invalid=false)=>{hint.textContent=text;hint.toggleAttribute('data-invalid',invalid);};
 let drag;
 graph.onpointerdown=e=>{
  const target=e.target.closest('[data-dresser-drag]');
  if(!target||drag||ui.busy||e.button!==0||e.isPrimary===false)return;
  const {section,level,scale,dresserDrag:axis}=target.dataset;
  const cell={section:Number(section),level:Number(level),column:null},width=axis==='width';
  const matrix=target.ownerSVGElement.getScreenCTM();
  if(!matrix)return;
  const factor=Number(scale)*(width?matrix.a:matrix.d);
  if(!(factor>0))return;
  const edit=drawingCellEdit(ui,cell,width);
  if(!edit)return;
  const controller=new AbortController(),options={signal:controller.signal};
  drag={cell,width,edit,factor,id:e.pointerId,x:e.clientX,y:e.clientY,source:ui.fields,
   rect:target.getBoundingClientRect(),controller};
  graph.setPointerCapture(e.pointerId);
  window.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   event.preventDefault();event.stopPropagation();finish(true);
  },{...options,capture:true});
  ui.dialog.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();finish(true);},{...options,capture:true});
  ui.dialog.addEventListener('close',()=>finish(true),options);
  window.addEventListener('blur',()=>finish(true),options);
 };
 function update(e){
  const d=drag,dist=d.width?e.clientX-d.x:d.y-e.clientY;
  if(!d.moved&&Math.abs(dist)<3)return;
  const delta=Math.round(dist/d.factor);
  if(d.delta===delta)return;
  d.delta=delta;d.moved=true;d.next=null;
  try{
   if(!delta){draw(built);announce('Исходное положение');return;}
   const next=d.edit.preview(structuredClone(d.source),'resize',d.edit.value+delta);
   draw(next.built);
   d.next=next;
   const i=d.width?d.cell.section:d.cell.level;
   announce((d.width?'Слева и справа':'Снизу и сверху')+' в свету · '+next.values.slice(i,i+2).join(' / ')+' мм');
  }catch(error){draw(built);announce(error.message,true);}
 }
 function finish(cancel){
  if(!drag)return;
  const d=drag;drag=null;d.controller.abort();
  if(graph.hasPointerCapture(d.id))graph.releasePointerCapture(d.id);
  if(!graph.isConnected||d.source!==ui.fields)return;
  if(cancel||ui.busy){draw(built);announce('Перемещение отменено.');return;}
  if(!d.moved){editCellSize(ui,d.rect,d.cell,d.width);return;}
  if(!d.next)return;
  ui.activeSection=d.cell.section;
  d.next.commit();
 }
 graph.onpointermove=e=>{if(e.pointerId===drag?.id)update(e);};
 graph.onpointerup=e=>{if(e.pointerId===drag?.id){update(e);finish(false);}};
 graph.onlostpointercapture=graph.onpointercancel=e=>{if(e.pointerId===drag?.id)finish(true);};
 graph.onkeydown=e=>{
  const grip=e.target.closest('[data-dresser-drag]');
  if(!grip||!['Enter',' '].includes(e.key))return;
  e.stopPropagation();e.preventDefault();
  const {section,level,dresserDrag}=grip.dataset;
  editCellSize(ui,grip.getBoundingClientRect(),{section:Number(section),level:Number(level),column:null},dresserDrag==='width');
 };
 ui.drawing.append(hint);
}
export function drawDresser(ui,preview){
 const {built,error}=preview;ui.previewBuilt=built??null;
 const presets=ui.form.querySelector('.dresser-presets');
 if(presets)presets.dataset.pose=ui.dresserClosed?'closed':'open';
 ui.figureTitle.textContent=ui.dresserClosed?'Фасады · вид спереди':'Наполнение · вид спереди';
 if(!built){ui.livePreview?.hide();ui.drawing.replaceChildren();ui.description.textContent=error?.message??'Проверьте размеры секций.';ui.dimensions.textContent='';ui.railNotice.hidden=true;return;}
 const layers=el('div');layers.className='wardrobe-subsections';
 for(const [closed,name] of [[true,'С фасадами'],[false,'Вид наполнения']]){
   const b=button(name,()=>{ui.dresserClosed=closed;drawDresser(ui,preview);
     if(ui.livePreview?.studio?.mode!=='drawing')ui.livePreview?.studio?.choose(closed?'front':'inside',true);
   });
   b.setAttribute('aria-pressed',String(ui.dresserClosed===closed));layers.append(b);
 }
 const graph=el('div');graph.className='dresser-front-view';graph.innerHTML=drawing(built,ui.activeSection,true,ui.dresserClosed);
 ui.drawing.replaceChildren(layers,graph);
 if(graph.querySelector('[data-dresser-drag]'))wireDresserMoves(ui,graph,built);
 else if(built.spec.sections>1||built.spec.sectionShelves.some(Boolean)){
  const hint=el('div','Чтобы двигать полки и перегородки, откройте «Вид наполнения».');
  hint.className='dresser-move-hint';ui.drawing.append(hint);
 }
 ui.updateRailNotice(built);
 const s=built.spec;
 ui.dimensions.textContent='Корпус '+s.width+' × '+s.height+' × '+s.depth+' мм'+(s.dresser.installation==='wall'?' · низ на '+s.elevation+' мм от пола':' · с опорами '+(s.height+footHeight(s))+' мм');
 ui.description.textContent=built.drawerIssues.join(' ');
 const slot=nicheSlot(ui.activeSection,0);
 try{ui.livePreview?.sync(built,slot,ui.mode.value==='update'?ui.current:null,ui.materialChanged);}
 catch{ui.livePreview?.release();}
}
function dresserImage(id,installation,open){
 return '/account/planner/wardrobe-layout-images/studio-dresser-'+id+(installation==='wall'?'-wall':'')+'-'+(open?'open':'closed')+'.webp';
}
function previewLayout(ui,host,kinds,count,singleDoors){
 const fields=structuredClone(ui.fields);setDresserLayout(fields,kinds,count,singleDoors);
 const built=buildCarcass(wardrobeSpec(syncDresser(fields)),{idPrefix:'dresser-preview'});
 const photo=el('div'),fig=el('div'),toggle=button('Показать закрытый вариант',()=>{open=!open;render();});let open=true;
 photo.className='questionnaire-photo';fig.className='dresser-scheme';toggle.className='questionnaire-pose';
 function render(){
   photo.replaceChildren(showroomSnapshot(built,ui,{open}));fig.innerHTML=drawing(built,-1,false,!open);
   toggle.textContent=open?'Показать закрытый вариант':'Открыть наполнение';
 }
 render();host.append(layoutPreview(photo,fig,toggle));
 return built;
}
function routes(ui){
 const route=ui.dresserRoute,box=group(ui.form,'Как собрать комод'),nav=el('div');nav.className='wardrobe-subsections';
 for(const [id,name] of [['manual','Собрать самому'],['survey','Пройти опрос'],['ready','Выбрать готовое наполнение']]){
   const b=button(name,()=>{ui.dresserRoute=id;if(id==='manual')begin(ui,1);else ui.render();});
   b.setAttribute('aria-pressed',String(route===id));nav.append(b);
 }
 box.append(nav);
 function apply(kinds,count,singleDoors){
   const next=structuredClone(ui.fields);
   try{setDresserLayout(next,kinds,count,singleDoors);const candidate=buildCarcass(wardrobeSpec(syncDresser(next)));if(candidate.drawerIssues.length)throw Error(candidate.drawerIssues.join(' '));}
   catch(e){ui.output.textContent=e.message;return;}
   ui.fields=next;ui.activeSection=0;ui.nicheIndex=0;ui.dresserRoute=null;
   ui.step=2;ui.view='sections';ui.changed(true);
 }
 if(route==='ready'){
   const cards=el('div');cards.className='dresser-cards dresser-presets';cards.dataset.pose=ui.dresserClosed?'closed':'open';
   for(const preset of dresserPresets){
     const card=button('',()=>{ui.dresserPick=preset.id;ui.render();});
     card.setAttribute('aria-label',preset.name);card.setAttribute('aria-pressed',String(ui.dresserPick===preset.id));
     const pic=el('span'),img=el('img'),closed=el('img');
     for(const shot of [img,closed]){
       shot.alt='';shot.width=680;shot.height=510;shot.loading='lazy';shot.decoding='async';
       shot.src=dresserImage(preset.id,ui.fields.dresser.installation,shot===img);
     }
     pic.className='dresser-preset-photos';closed.className='dresser-closed';pic.append(img,closed);card.append(pic);
     card.append(el('strong',preset.name));cards.append(card);
   }box.append(cards);
   const selected=dresserPresets.find(v=>v.id===ui.dresserPick);
   if(selected){
     try{previewLayout(ui,box,selected.kinds,undefined,selected.singleDoors);
       box.append(button('Применить наполнение',()=>apply(selected.kinds,undefined,selected.singleDoors)));}
     catch(e){box.append(el('p',e.message));}
   }
 }
 if(route==='survey'){
   const a=ui.dresserAnswers??={count:3,shelves:true,media:false};
   ui.select(box,'Сколько нужно шуфляд?',list(0,6),a.count,v=>{a.count=Number(v);ui.render();});
   for(const [key,label] of [['shelves','Полки за дверцей'],['media','Открытая ниша для техники']]){
     const wrap=el('label'),input=el('input');input.type='checkbox';input.checked=a[key];
     input.onchange=()=>{a[key]=input.checked;ui.render();};wrap.append(input,document.createTextNode(label));box.append(wrap);
   }
   const kinds=[...(a.count?['drawers']:[]),...(a.media?['media']:[]),...(a.shelves?['shelves']:[])];
   if(!kinds.length){box.append(el('p','Выберите хотя бы один вид наполнения.'));return;}
   try{previewLayout(ui,box,kinds,a.count);box.append(button('Применить результат опроса',()=>apply(kinds,a.count)));}
   catch(e){box.append(el('p',e.message));}
 }
}
function body(ui){
 const f=ui.fields,wrap=el('label','Название изделия'),name=el('input');name.value=ui.cabinetName;name.maxLength=120;
 name.setAttribute('aria-label','Название изделия');name.oninput=()=>{ui.cabinetName=name.value;ui.invalidate();};wrap.append(name);ui.form.append(wrap);
 const box=group(ui.form,'Установка');
 options(ui,box,'Тип установки',[['floor','Напольный'],['wall','Подвесной']],f.dresser.installation,v=>{
   if(v==='wall'){f.hanger='116404';ui.dresserFeet=f.feet;delete f.feet;f.elevation=ui.dresserElevation??300;}
   else{delete f.hanger;ui.dresserElevation=f.elevation;f.elevation=0;f.feet=ui.dresserFeet??defaultDresserFoot();}
   f.dresser.installation=v;
 });
 ui.number('width','Ширина, мм',200,2400);ui.number('height','Высота корпуса, мм',200,3000);ui.number('depth','Глубина корпуса, мм',200,1200);
 ui.finishedDimensionControls();
 if(f.dresser.installation==='wall')ui.number('elevation','От пола до низа корпуса, мм',0,5000);
 routes(ui);
 const shell=group(ui.form,'Конструкция корпуса');
 options(ui,shell,'Толщина корпуса, мм',f.gluedPanels?.length?[[18,'18 мм']]:[[16,'16 мм'],[18,'18 мм']],f.thickness,v=>{
   f.thickness=Number(v);
   ui.serial.body++;ui.materials.body=null;ui.materialChanged.body=true;
 });
 number(shell,'Выступ крышки от фасадов, мм',f.dresser.topOverhang??defaultDresserOverhang,1,200,v=>{
   f.dresser.topOverhang=v;ui.changed(true);
 });
 options(ui,shell,'Дно',[['inset','Между боковинами'],['overlay','Накладная панель']],f.bottomFit??'inset',v=>{if(v==='inset')delete f.bottomFit;else f.bottomFit=v;});
 const back=f.backMount?.layout;
 options(ui,shell,'Задняя стенка',[['overlay','Накладная ХДФ'],['sides','В пазах боковин'],['perimeter','В пазу по кругу'],['rabbet','В четверти']],
   f.backMount?(f.backMount.kind==='groove'?back:'rabbet'):'overlay',v=>{if(v==='overlay')delete f.backMount;else f.backMount=defaultBackMount(v==='rabbet'?'both':v);});
 if(f.backMount)backMountControls(ui);
 if(f.dresser.installation==='wall')hangerPicker(ui.form,f,v=>{f.hanger=v||null;ui.render();});
 ui.gluePanelControls(shell);
 const mounting=el('details');mounting.append(el('summary','Крепёж крышки, корпуса и стоек'));
 ui.jointQuestionnaire(mounting);ui.form.append(mounting);
 if(f.dresser.installation==='floor'){ui.footControls();if(plinthFoot(f))ui.plinthControls();}
}
function sections(ui){
 const f=ui.fields;
 options(ui,ui.form,'Количество секций',list(1,4),f.sections,v=>{resizeDresser(f,Number(v));ui.activeSection=Math.min(ui.activeSection,f.sections-1);});
 if(f.sections<2)return;
 const widths=sectionWidths(f);
 widths.forEach((w,i)=>number(ui.form,'Ширина секции '+(i+1)+' в свету, мм',w,100,f.width,n=>{
   try{setDresserWidth(f,i,n);ui.changed(true);}catch(e){ui.output.textContent=e.message;}
 }));
 ui.form.append(button('Распределить ширину поровну',()=>{delete f.dividerPositions;ui.changed(true);}));
}
import {drawerSystemCards} from './drawer-system-cards.mjs';

const railCards=[['ball','Шариковые · с доводчиком','114797'],['soft','Скрытые PRIME · с доводчиком','113647'],['push','Скрытые PRIME · Push to open','113663']];
function rails(ui,p,b){
 const g=group(p,'Направляющие'),cards=el('div');cards.className='dresser-cards';
 for(const [id,label,art] of railCards){
   const c=button('',()=>{delete b.drawerSystem;b.rail=id;ui.changed(true);});c.setAttribute('aria-label',label);c.setAttribute('aria-pressed',String(!b.drawerSystem&&(b.rail??'ball')===id));
   const img=el('img');img.src='/account/planner/hardware-photos/'+art+'.webp';img.alt='';
   c.append(img,el('strong',label),el('small','Фото серии · AKS '+art));cards.append(c);
 }g.append(cards);
 drawerSystemCards(g,{selected:b.drawerSystem,wood:false,apply:system=>{
  b.drawerSystem=system;delete b.rail;ui.changed(true);
  ui.form.querySelector('.drawer-system-cards')?.setAttribute('open','');
 }});
 const bank=ui.previewBuilt?.drawerBanks[nicheSlot(ui.activeSection,0)];
 if(bank)g.append(el('p','В проекте '+bank.rail.length+' мм · арт. '+bank.rail.article+' · '+bank.faces.length+' компл.'));
}
function swing(ui,p,b){
 options(ui,p,'Дверцы секции',[['auto','Автоматически по ширине'],['left','Одна · петли слева'],['right','Одна · петли справа'],['pair','Две створки']],b.swing??'auto',v=>{b.swing=v;});
}
function interior(ui){
 const f=ui.fields,i=ui.activeSection,b=f.dresser.bays[i];ui.sectionTabs();
 const box=group(ui.form,'Заполнить секцию '+(i+1));
 options(ui,box,'Наполнение секции',Object.entries(bayNames),b.kind,v=>{if(v!==b.kind)f.dresser.bays[i]=newBay(v);});
 if(hasDrawers(b)){
   options(ui,box,'Количество шуфляд',list(1,24),b.drawers,v=>{b.drawers=Number(v);if(b.heights)b.heights=b.heights.slice(0,b.drawers);});
   number(box,'Зазор между фасадами, мм',b.gap??3,0,100,v=>{b.gap=v;ui.changed(true);},{step:.5});
   const custom=el('details');custom.open=Boolean(b.heights?.some(v=>v!=null));custom.append(el('summary','Высоты фасадов шуфляд'));
   const bank=ui.previewBuilt?.drawerBanks[nicheSlot(i,0)];if(bank)custom.append(el('p','Снизу вверх · '+bank.faces.map(v=>mm(v.height)).join(' / ')+' мм'));
   for(let j=b.drawers-1;j>=0;j--)number(custom,'Фасад '+(j+1)+' снизу, мм',b.heights?.[j],100,3000,v=>{
     b.heights=Array.from({length:b.drawers},(_,k)=>k===j?v:b.heights?.[k]??null);
     if(b.heights.every(x=>x==null))delete b.heights;ui.changed(true);
   },{optional:true,step:.5});
   box.append(custom);rails(ui,box,b);
 }
 if(hasShelves(b)){
   options(ui,box,hasDoor(b)?'Количество полок за дверцей':'Количество открытых полок',list(0,b.kind==='mixed'?9:10),b.shelves,v=>{b.shelves=Number(v);if(b.shelfGaps)b.shelfGaps=b.shelfGaps.slice(0,b.shelves);});
   if(b.shelves)options(ui,box,'Крепление полок',[['board/95388','Полкодержатели'],['board/cam_dowel',jointOptions.cam_dowel],['board/confirmat',jointOptions.confirmat]],b.fixing??'board/95388',v=>{b.fixing=v;});
   if(b.shelves){
     const levels=el('details');levels.open=Boolean(b.shelfGaps?.some(v=>v!=null));levels.append(el('summary','Расстояния между полками'));
     for(let j=0;j<b.shelves;j++)number(levels,'Проём под полкой '+(j+1)+', мм',b.shelfGaps?.[j],60,2900,v=>{
       b.shelfGaps=Array.from({length:b.shelves},(_,k)=>j===k?v:b.shelfGaps?.[k]??null);
       if(b.shelfGaps.every(g=>g==null))delete b.shelfGaps;ui.changed(true);
     },{optional:true});
     box.append(levels);
   }
   if(hasDoor(b))swing(ui,box,b);
 }
 if(b.kind==='mixed'||b.kind==='media')number(box,b.kind==='mixed'?'Высота нижней ниши для шуфляд, мм':'Высота открытой ниши в свету, мм',b.clearHeight,60,2900,v=>{
   if(v==null)delete b.clearHeight;else b.clearHeight=v;ui.changed(true);
 },{optional:true});
 if(hasPartition(b)){
   const saved=f.shelfChoices?.[i]?.[0];
   options(ui,box,'Крепёж перегородки',[['cam_dowel',jointOptions.cam_dowel],['confirmat',jointOptions.confirmat]],
    b.partitionFixing??(saved==='board/confirmat'?'confirmat':'cam_dowel'),v=>{b.partitionFixing=v;});
 }
 if(b.kind==='media')options(ui,box,'Вывод кабелей в задней стенке',[['none','Без вывода'],['left','Слева'],['center','По центру'],['right','Справа']],b.cable??'none',v=>{if(v==='none')delete b.cable;else b.cable=v;});
}
function fronts(ui){
 const b=ui.fields.dresser.bays[ui.activeSection];ui.sectionTabs();
 if(hasDoor(b))swing(ui,ui.form,b);
 if(hasDoor(b)||hasDrawers(b))facadeHandleControls(ui,ui.activeSection);
 if(b.kind==='open')ui.form.append(el('p','Полки в этой секции открыты.'));
 if(b.kind==='media')ui.form.append(el('p','Секция открыта для техники.'));
}
export function dresserControls(ui){
 if(ui.step===0)body(ui);else if(ui.step===1)sections(ui);else if(ui.step===2)interior(ui);else fronts(ui);
}
