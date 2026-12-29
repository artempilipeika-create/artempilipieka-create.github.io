import {lineEditor} from './panel-line-editor.mjs';
import {throughControls} from './panel-openings-ui.mjs';
import {openingZones,openingContacts,contactLabel} from './panel-opening-checks.mjs';
import {fittedPanelKey,panelDepthSpan,panelThickness} from './wardrobe-layout.mjs';
import {wardrobeSpec,searchQuestionnaireMaterials} from './wardrobe-questionnaire.mjs';
import {canLight} from './wardrobe-lighting.mjs';
import {blankEdgeCode} from './furniture-core.mjs';
import {backTrim,canMachine,cutTitles,defaultCut,edgeLabels,faceLabels,panelEdges,panelMachiningPlan,machiningError,checkBackMount,edgeSeat,changeSeat,thinBack,rearFace,backEdges} from './panel-machining.mjs';

function el(tag,text){const node=document.createElement(tag);if(text)node.textContent=text;return node;}
function button(label,click){const node=el('button',label);node.type='button';node.onclick=click;return node;}
const mm=v=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:3});
function measurement(parent,label,value,change,step='any'){
 const wrap=el('label',label),input=el('input');input.type='number';input.min='0';input.step=step;input.required=true;
 input.value=value;input.setAttribute('aria-label',label);input.oninput=()=>change(input.valueAsNumber);wrap.append(input);parent.append(wrap);
 return input;
}
export function dragSection(op,action,dx,dy,item,step=.1){
 const T=item.blank_thickness_mm,across=op.edge[0]==='x'?item.blank_width_mm:item.blank_length_mm;
 const bounded=(n,lo,hi)=>+(Math.min(hi,Math.max(lo,Math.round(n/step)*step))).toFixed(3);
 const inset=op.offset??0;
 if(action==='depth')return {depth:bounded(op.depth+dy*(op.face?1:-1),step,T-step)};
 if(action==='land')return {land:bounded(op.land-dy*(op.face?1:-1),0,T-step)};
 if(action==='offset'&&op.kind==='groove')return {offset:bounded(inset+dx,0,across-op.width-step)};
 if(action==='width')return {width:bounded(op.width+dx,step,across-inset-step)};
 return {};
}
function section(parent,op,item,commit,seat){
 parent.replaceChildren();
 let plan;
 try{plan=panelMachiningPlan(op,item.blank_width_mm,item.blank_length_mm,item.blank_thickness_mm);}
 catch(e){parent.append(el('small',e.message));return;}
 const T=item.blank_thickness_mm,extent=Math.max(T*2,Math.max(...plan.profile.map(p=>p[0]))+T*.75);
 const sx=268/extent,sy=82/T,height=T*sy;
 const point=([x,z])=>(20+x*sx)+','+(108-z*sy);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 310 138');svg.setAttribute('role','img');svg.setAttribute('aria-label','Сечение выбранной обработки');
 const draw=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;};
 draw('rect',{x:20,y:108-height,width:268,height,fill:'#d5bda1',stroke:'#6c5846'});
 if(op.kind==='groove'||op.kind==='rabbet')draw('rect',{x:20,y:108-height,width:item.blank_edge_thickness_mm*sx,height,fill:'#50806b'});
 const profile=draw('polygon',{points:plan.profile.map(point).join(' '),fill:'#d9edf5',stroke:'#236b8a','stroke-width':2});
 if(seat)draw('rect',{x:20+sx*(rearFace(seat)-thinBack(seat)),y:op.face?108-height:108-sy*(op.depth-1),
   width:thinBack(seat)*sx,height:Math.max(0,sy*(op.depth-1)),fill:'#398573','fill-opacity':.62,'pointer-events':'none'});
 draw('text',{x:20,y:Math.max(12,102-height),fill:'#334c40','font-size':12}).textContent=faceLabels[item.blank_axis][1]+' пласть';
 draw('text',{x:20,y:127,fill:'#334c40','font-size':12}).textContent=faceLabels[item.blank_axis][0]+' пласть';
 parent.append(svg);
 const description=op.kind==='miter'?'45° · остаток у края '+mm(op.land)+' мм':
  'Ширина '+mm(op.width)+' мм · глубина '+mm(op.depth)+' мм'+(op.kind==='groove'?' · от края до начала '+mm(op.offset)+' мм':'');
 parent.append(el('figcaption',op.kind==='miter'?description:description+' · ПВХ '+mm(item.blank_edge_thickness_mm)+' мм'));
 if(!commit)return;
 svg.setAttribute('role','group');
 const caption=parent.querySelector('figcaption'),handles=[];
 const step=seat ? .5 : .1;
 const actions=op.kind==='miter'?['land']:op.kind==='groove'?['width','offset','depth']:['width','depth'];
 const labels={offset:'Отступ',width:'Ширина',depth:'Глубина',land:'Остаток'};
 for(const action of actions){
  const horizontal=['offset','width'].includes(action);
  const node=draw('circle',{r:5.2,stroke:'white',fill:action==='offset'?'#9b4b10':'#165e96','stroke-width':1.4,
    tabindex:0,role:'slider','aria-label':labels[action]+' в сечении','data-cut-profile':action,cursor:horizontal?'ew-resize':'ns-resize'});
  drawTitle(node,labels[action]+' · потяните мышью или используйте стрелки');
  handles.push([node,action]);
  node.onkeydown=e=>{
   const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!dir)return;
   e.preventDefault();e.stopPropagation();
   const n=e.shiftKey?1:step;
   commit(dragSection(op,action,dir[0]*n,dir[1]*n,item,step));
   parent.querySelector('[data-cut-profile="'+action+'"]')?.focus({preventScroll:true});
  };
 }
 function drawTitle(node,text){const t=document.createElementNS(ns,'title');t.textContent=text;node.append(t);}
 function preview(draft){
  const p=panelMachiningPlan(draft,item.blank_width_mm,item.blank_length_mm,T);
  profile.setAttribute('points',p.profile.map(point).join(' '));
  const x=20+(draft.offset??0)*sx,end=x+(draft.width??0)*sx,y=draft.face?108-height:108;
  for(const [node,action] of handles){
    const cx=action==='land'?20:action==='offset'?x:action==='depth'?(x+end)/2:end;
    const cy=action==='land'?108-(draft.face?draft.land:T-draft.land)*sy:
      y+(draft.face?1:-1)*(action==='depth'?draft.depth*sy:action==='offset'?-7:4);
    node.setAttribute('cx',cx);node.setAttribute('cy',cy);node.setAttribute('aria-valuenow',draft[action]??0);
  }
 }
 preview(op);
 let drag;
 svg.onpointerdown=e=>{
  const action=e.target.dataset.cutProfile,m=svg.getScreenCTM();if(!action||!m||e.button!==0||drag)return;
  e.preventDefault();svg.setPointerCapture(e.pointerId);
  drag={action,id:e.pointerId,x:e.clientX,y:e.clientY,m};
 };
 svg.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const next=dragSection(op,drag.action,(e.clientX-drag.x)/(drag.m.a*sx),(e.clientY-drag.y)/(drag.m.d*sy),item,step);
  const draft={...op,...next};
  preview(draft);drag.next=next;
  caption.textContent=labels[drag.action]+' '+mm(draft[drag.action])+' мм';
 };
 svg.onpointerup=svg.onlostpointercapture=svg.onpointercancel=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {next}=drag;drag=null;commit(e.type==='pointerup'&&next?next:{});
 };
 parent.append(el('small','Тяните точки в сечении для изменения размера. Горизонтальный и вертикальный масштабы разные.'));
}

function rearAssembly(figure,fields,b){
 figure.replaceChildren();
 try{checkBackMount(fields);}catch(e){figure.append(el('small',e.message));return;}
 const t=fields.thickness,trim=backTrim(b),inner=(b.offset??0)+b.width;
 const scale=Math.min(2.3,70/(inner+t)),rear=35,y=z=>rear+z*scale;
 const left=18,right=292,leftEnd=left+t*scale,rightEnd=right-t*scale;
 const leftCut=b.kind==='groove'||b.layout==='both'||b.layout==='left',rightCut=b.kind==='groove'||b.layout==='both'||b.layout==='right';
 const hdfLeft=leftCut?leftEnd-(edgeSeat(b,'left').depth-1)*scale:left+scale;
 const hdfRight=rightCut?rightEnd+(edgeSeat(b,'right').depth-1)*scale:right-scale;
 const rect=(x,top,w,h,fill)=>'<rect x="'+x+'" y="'+top+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="#47594f" stroke-width="0.85"/>';
 const side=(x,cut,isLeft)=>{
  const start=b.kind==='rabbet'&&!cut?trim:0;
  let shape=rect(x,y(start),t*scale,120-y(start),'#dbc8aa');
  const op=edgeSeat(b,isLeft?'left':'right');
  if(cut)shape+=rect(isLeft?leftEnd-op.depth*scale:rightEnd,y(op.offset??0),op.depth*scale,op.width*scale,'#fafaf6');
  return shape;
 };
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 310 134');svg.setAttribute('role','img');svg.setAttribute('aria-label','Посадка ХДФ между боковинами, вид сверху со стороны заднего торца');
 svg.innerHTML='<text x="155" y="18" text-anchor="middle" font-size="12" fill="#35483e">Задний торец · вид сверху</text>'+
  rect(leftEnd,y(trim),rightEnd-leftEnd,120-y(trim),'#ede5d7')+side(left,leftCut,true)+side(rightEnd,rightCut,false)+
  rect(hdfLeft,y(inner-thinBack(fields)),hdfRight-hdfLeft,thinBack(fields)*scale,'#6daba2')+
  '<text x="155" y="114" text-anchor="middle" font-size="12" fill="#35483e">'+(fields.bottomFit==='none'?'Крыша':'Дно и крыша')+'</text>';
 if(b.layout==='perimeter'){
  const a=y(0),c=y(b.offset);
  svg.insertAdjacentHTML('beforeend','<path d="M140 '+a+'h16m-8 0v'+(c-a)+'m-8 0h16" fill="none" stroke="#235c83" stroke-width="1.6"/><text x="164" y="'+(a+13)+'" font-size="11" fill="#235c83">'+mm(b.offset)+' мм</text>');
 }
 const label=fields.bottomFit==='none'?'Глубина крыши':'Глубина дна и крыши';
 figure.append(svg,el('figcaption',label+' '+mm(fields.depth-trim)+' мм · ХДФ '+thinBack(fields)+' мм'));
}

function individualBackCuts(ui,group){
 const s=ui.fields,b=s.backMount;
 if(s.kitchenModel||s.desk||s.dresser||s.coupeMS161)return;
 const holder=el('details');holder.className='mf-edge-seats';holder.open=!!ui.rearSeatKey;
 const labels={left:'Левая боковина',right:'Правая боковина',top:'Крыша',bottom:'Дно'};
 holder.append(el('summary','Отдельные размеры выборок'+(b.edges?' · '+Object.keys(b.edges).length:'')));
 group.append(holder);
 const keys=backEdges(s);
 const key=keys.includes(ui.rearSeatKey)?ui.rearSeatKey:keys[0];
 if(!key)return;
 ui.select(holder,'Деталь с выборкой',keys.map(k=>[k,labels[k]+(b.edges?.[k]?' · свой размер':'')]),key,v=>{
  ui.rearSeatKey=v;ui.render();
 });
 const side=key==='left'||key==='right';
 const item={blank_axis:side?'side':'horizontal',blank_edge_thickness_mm:s.edgeThickness??1,
  blank_thickness_mm:panelThickness(s,key),blank_length_mm:side?s.height:s.width,blank_width_mm:s.depth};
 const draft={...edgeSeat(b,key),edge:'x0',kind:b.kind,face:key==='right'||key==='bottom'?1:0};
 const fields={},figure=el('figure'),feedback=el('small');feedback.setAttribute('role','status');
 figure.className='cut-section';
 const render=()=>{
   feedback.textContent='';
   section(figure,draft,item,next=>{
    for(const [k,v] of Object.entries(next)){draft[k]=v;fields[k].value=v;}
    render();
   },s);
   try{changeSeat(s,key,draft);}catch(e){feedback.textContent=e.message;}
 };
 holder.append(el('small','Зелёным показана ХДФ. Её положение задают общие размеры. Отдельная выборка должна вмещать весь лист по толщине.'));
 for(const [field,title] of [['width','Ширина'],['depth','Глубина'],...(b.kind==='groove'?[['offset','Отступ']]:[])])
  fields[field]=measurement(holder,title+' · '+labels[key]+', мм',draft[field],v=>{draft[field]=v;render();},'.5');
 const apply=seat=>{
   try{
    const backMount=seat==='reset'?{...b}:changeSeat(s,key,seat);
    if(seat==='reset')delete backMount.edges;
    wardrobeSpec({...s,backMount});
    s.backMount=backMount;ui.rearSeatKey=key;ui.changed(true);
   }catch(e){feedback.textContent=e.message;}
 };
 render();holder.append(figure,feedback,button('Применить к детали',()=>apply(draft)));
 if(b.edges?.[key])holder.append(button('Вернуть общий размер детали',()=>apply(null)));
 if(b.edges)holder.append(button('Снять все отдельные размеры выборок',()=>apply('reset')));
}
export function backMountControls(ui){
 const b=ui.fields.backMount;if(!b)return;
 const group=el('fieldset');group.append(el('legend','Посадка задней стенки'));
 const figure=el('figure');figure.className='cut-section';
 const board={blank_axis:'side',blank_edge_thickness_mm:ui.fields.edgeThickness??1,blank_thickness_mm:ui.fields.thickness,blank_length_mm:ui.fields.height,blank_width_mm:ui.fields.depth};
 if(b.layout){
  const redraw=()=>{ui.changed();rearAssembly(figure,ui.fields,b);};
  if(b.kind==='rabbet')ui.select(group,'Боковина с четвертью',[['left','Левая'],['right','Правая'],['both','С обеих сторон']],b.layout,v=>{
   if(Object.keys(b.edges??{}).some(k=>v!=='both'&&k!==v)){ui.render();ui.output.textContent='Сначала снимите индивидуальную выборку с отключаемой боковины.';return;}
   b.layout=v;ui.changed(true);
  });
  let inset;
  if(b.layout==='sides'){
   inset=measurement(group,'Утопление задней стенки, мм',backTrim(b),v=>{b.offset=v-b.width;redraw();},'.5');
   group.append(el('small','От заднего торца боковины до плоскости ХДФ, к которой прилегают дно и крыша.'));
  }
  const settings=el('details');settings.append(el('summary','Размеры выборки'));
  measurement(settings,'Ширина выборки, мм',b.width,v=>{b.width=v;if(inset)b.offset=inset.valueAsNumber-v;redraw();},'.5');
  measurement(settings,'Глубина в плиту, мм',b.depth,v=>{b.depth=v;redraw();},'.5');
  if(b.layout==='perimeter')measurement(group,'От заднего торца до начала паза, мм',b.offset,v=>{b.offset=v;redraw();},'.5');
  rearAssembly(figure,ui.fields,b);group.append(figure,settings);individualBackCuts(ui,group);ui.form.append(group);return;
 }
 const preview=()=>section(figure,{...b,edge:'x0',face:1},board);
 for(const [key,label] of [['width','Ширина выборки, мм'],['depth','Глубина в плиту, мм'],...(b.kind==='groove'?[['offset','От заднего торца до начала паза, мм']]:[])]){
  measurement(group,label,b[key],v=>{b[key]=v;ui.changed();preview();},'.5');
 }
 preview();group.append(figure);
 group.append(el('small',b.kind==='groove'?'ХДФ входит в пазы боковин, крыши и установленного дна.':'Правая стойка закрывает торец ХДФ. Размер стенки следует за четвертью.'));
 ui.form.append(group);
}

export function pickMachiningPart(ui,key){
 const selected=ui.previewBuilt?.parts.find(p=>p.key===key);
 if(selected)ui.showMachiningFronts=selected.item.blank_axis==='front';
 ui.partKey=key;ui.cutIndex=null;ui.cutDraft=null;ui.partFitOpen=key;ui.render();
}

export function updatePanelFit(fields,key,patch){
 if(!fittedPanelKey(key))throw Error('Выберите боковину, дно, крышу, перегородку или полку.');
 const f=structuredClone(fields);
 const value={...f.partFits?.[key],...patch};
 for(const [k,v] of Object.entries(value))if(v==null)delete value[k];
 if(patch&&Object.keys(value).length)(f.partFits??={})[key]=value;
 else if(f.partFits)delete f.partFits[key];
 if(f.partFits&&!Object.keys(f.partFits).length)delete f.partFits;
 wardrobeSpec(f);
 return f;
}

// Positive displacement is towards the front. A dragged end must leave the
// opposite end in place. Do not quantize an automatic board or its supports.
export function shiftPanelDepth(base,{rear,front},handle,delta){
 const current=panelDepthSpan(base,rear,front);
 if(!Number.isFinite(delta)||!['front','back','move'].includes(handle))throw Error('Проверьте смещение по глубине.');
 const before=front-current.z-current.depth/2,after=current.z-current.depth/2-rear;
 const motion=handle==='move'?Math.round(2*delta)/2:Math.round(delta);
 if(!motion)return base;
 const depth=current.depth+(handle==='move'?0:handle==='front'?motion:-motion);
 const offset=before-(handle==='back'?0:motion);
 const anchor=offset===0?'front':after+(handle==='front'?0:motion)===0?'back':'offset';
 const value={depth,anchor,offset:anchor==='offset'?offset:null};
 panelDepthSpan(value,rear,front);
 return value;
}

function wirePanelDepth(svg,span,scale,read,set,edit,commit,notice){
 let drag;
 const grip=target=>target?.dataset?.depthGrip;
 const focus=id=>svg.querySelector('[data-depth-grip="'+id+'"]')?.focus({preventScroll:true});
 const move=(initial,mode,delta)=>{
  try{
   const next=shiftPanelDepth(initial,span,mode,delta);
   set(next);notice.textContent='';
  }catch(error){set(initial);notice.textContent=error.message;}
  focus(mode);
 };
 svg.style.touchAction='none';
 svg.ondblclick=e=>{
  const target=grip(e.target)?e.target:document.elementFromPoint(e.clientX,e.clientY);
  if(!drag&&target&&svg.contains(target)&&grip(target))edit(grip(target));
 };
 svg.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.isComposing)return;
  const mode=grip(e.target);
  if(!mode||drag||!['ArrowLeft','ArrowRight','Enter'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='Enter'){if(!e.repeat)commit();return;}
  if(e.altKey&&mode!=='move'){notice.textContent='Глубина задаётся в целых миллиметрах.';return;}
  move(read(),mode,(e.key==='ArrowRight'?1:-1)*(e.altKey?.5:e.shiftKey?10:1));
 };
 const finish=cancel=>{
  if(!drag)return;
  const {initial,mode,id}=drag;drag=null;
  document.removeEventListener('keydown',escape,true);window.removeEventListener('blur',abort);
  if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
  if(cancel){set(initial);notice.textContent='';}
  focus(mode);
 };
 function abort(){finish(true);}
 function escape(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();abort();}}
 svg.onpointerdown=e=>{
  const mode=grip(e.target),sx=svg.getScreenCTM()?.a;
  if(drag||!mode||!sx||e.button!==0)return;
  e.preventDefault();svg.setPointerCapture(e.pointerId);
  drag={mode,id:e.pointerId,x:e.clientX,initial:read(),k:scale*sx};
  document.addEventListener('keydown',escape,true);window.addEventListener('blur',abort);
 };
 svg.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<3)return;
  drag.moved=true;
  move(drag.initial,drag.mode,dx/drag.k);
 };
 svg.onpointerup=svg.onlostpointercapture=svg.onpointercancel=e=>{
  if(drag?.id===e.pointerId)finish(e.type!=='pointerup');
 };
}

function panelFitControls(ui,box,part){
 const {key,item}=part;
 if(!fittedPanelKey(key)||ui.fields.coupeMS161||ui.isDesk||ui.isDresser||ui.fields.kitchenModel)return;
 const built=ui.previewBuilt,span=built.depthBounds?.get(key);
 if(!span)return;
 const saved=ui.fields.partFits?.[key]??{},panel=el('details'),notice=el('p');
 panel.dataset.partFit=key;
 panel.open=ui.partFitOpen===key;
 panel.ontoggle=()=>{if(panel.isConnected)ui.partFitOpen=panel.open?key:null;};
 const custom=key.startsWith('custom-');
 panel.append(el('summary',custom?'Отделка своей детали':'Глубина и отделка · '+mm(item.depth)+' мм'));
 box.append(panel);notice.setAttribute('role','status');
 const apply=patch=>{
  try{
   const next=updatePanelFit(ui.fields,key,patch);
   ui.fields=next;ui.partFitOpen=key;ui.changed(true);
  }catch(e){notice.textContent=ui.output.textContent=e.message;}
 };
 const dims=el('div'),plot=el('figure'),caption=el('small');
 const startOffset=span.front-item.z-item.depth/2;
 let anchor=saved.anchor??(item.z-item.depth/2===span.rear?'back':startOffset===0?'front':'offset');
 const depth=measurement(dims,'Глубина детали, мм',saved.depth??item.depth,redraw,1);
 depth.min='100';depth.max='1200';
 const align=ui.select(dims,'Выровнять по опорам',[['front','Передний торец'],['back','Задний торец'],['center','По центру'],['offset','Отступ спереди']],anchor,v=>{anchor=v;redraw();});
 const offset=measurement(dims,'Отступ от переднего края, мм',saved.offset??(anchor==='offset'?startOffset:0),redraw,.5);
 const graphic=document.createElementNS('http://www.w3.org/2000/svg','svg');
 graphic.setAttribute('width','100%');graphic.setAttribute('viewBox','0 0 300 67');
 graphic.setAttribute('role','group');graphic.setAttribute('aria-label','Положение детали по глубине. Задний край слева, фасады справа.');
 const read=()=>({depth:depth.valueAsNumber,anchor,offset:anchor==='offset'?offset.valueAsNumber:null});
 const set=value=>{
  depth.value=value.depth;align.value=anchor=value.anchor;
  if(anchor==='offset')offset.value=value.offset;
  redraw();
 };
 const edit=mode=>{
  if(mode==='move'){
   const {z,depth:d}=panelDepthSpan(read(),span.rear,span.front);
   set({depth:d,anchor:'offset',offset:span.front-z-d/2});
   offset.select();offset.focus();
  }else{depth.select();depth.focus();}
 };
 function redraw(){
  offset.parentElement.hidden=anchor!=='offset';offset.required=!offset.parentElement.hidden;
  graphic.replaceChildren();
  try{
   const {z,depth:d}=panelDepthSpan({anchor,depth:depth.valueAsNumber,offset:offset.valueAsNumber},span.rear,span.front);
   const k=268/built.spec.depth,x=t=>150+k*t;
   const start=z-d/2,end=z+d/2,free=span.front-span.rear;
   graphic.innerHTML='<g fill="currentColor" font-size="10"><text x="16" y="12">Сзади</text><text x="284" y="12" text-anchor="end">Спереди</text></g>'+
    '<rect x="16" y="20" width="268" height="32" fill="#d5dddf"/><rect x="'+x(span.rear)+'" y="20" width="'+(free*k)+'" height="32" fill="#e1caa4"/>'+
    '<rect data-depth-grip="move" tabindex="0" role="button" aria-label="Передвинуть по глубине" cursor="move" x="'+x(start)+'" y="25" width="'+(k*d)+'" height="22" rx="2" fill="#275f54"/>'+
    '<text x="'+x(z)+'" y="40" font-size="10" text-anchor="middle" pointer-events="none" fill="#fff">'+d+'</text>'+
    [['back',start,'Задний'],['front',end,'Передний']].map(([mode,v,name])=>
     '<rect data-depth-grip="'+mode+'" tabindex="0" role="button" aria-label="'+name+' край детали" cursor="ew-resize" x="'+(x(v)-5)+'" y="23" width="10" height="26" rx="3" stroke="#fff" fill="#99501e"/>').join('');
   caption.textContent='Доступно по опорам '+mm(free)+' мм. Отступ спереди '+mm(span.front-end)+' мм, сзади '+mm(start-span.rear)+' мм.';
  }catch(e){caption.textContent=e.message;}
 }
 const commit=()=>apply(read());
 for(const field of [depth,offset])field.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!e.repeat)commit();}
 };
 plot.append(graphic,caption,el('small','Тяните за середину или за край. Стрелки ← → двигают на 1 мм, Shift на 10 мм, Alt за середину на 0,5 мм. Двойной щелчок открывает ввод. Enter применяет размер.'));
 redraw();
 if(!custom)wirePanelDepth(graphic,span,268/built.spec.depth,read,set,edit,commit,notice);
 if(custom)panel.append(notice);
 else panel.append(plot,dims,button('Применить глубину',commit),
  button('По конструкции',()=>apply({depth:null,anchor:null,offset:null})),notice);
 if(canMachine(item)&&!item.blank_lamination){
  const finish=el('details'),t=item.blank_thickness_mm;
  if(custom)finish.open=true;
  const source=ui.sourceKeys?.get(key);
  const old=ui.current?.items?.find(i=>i.item_id===source);
  const id=saved.material??old?.body_variant_id??item.body_variant_id;
  const label=id&&ui.app?.bridge?.material?.(id)?.name;
  finish.append(el('summary','Материал, кромка и текстура · '+t+' мм'),el('small',label||(saved.material?'Свой материал':'Материал корпуса')));
  const input=el('input'),hits=el('div');input.type='search';input.placeholder='Артикул или название';
  let stock=t;
  if(['left','right','top','bottom'].includes(key)){
   ui.select(finish,'Толщина выбранной детали, мм',[...new Set([16,18,25,t])].map(v=>[v,v+' мм']),t,v=>{
    ++serial;stock=Number(v);hits.replaceChildren();
    hits.textContent='Выберите подходящую плиту '+stock+' мм. До выбора декора размеры сохранятся.';
   });
   finish.append(el('small','После выбора декора пересчитаются размеры проёмов, положение опор и цоколя. Проверьте крепёж и отступы на чертеже.'));
  }
  input.setAttribute('aria-label','Материал выбранной детали');hits.className='assistant-material-results';
  let serial=0;
  const find=button('Найти материал',async()=>{
   const current=++serial;
   hits.textContent='Поиск…';
   try{
    const list=await searchQuestionnaireMaterials(ui.app.bridge,input.value,stock);
    if(current!==serial||!panel.isConnected)return;
    hits.textContent=list.length?'':'Нет совпадений для толщины '+stock+' мм.';
    for(const entry of list)hits.append(button(entry.name+' · '+stock+' мм',()=>{
      if(!panel.isConnected)return;
      ui.app.bridge.cacheMaterial(entry);apply({material:entry.variant_id,stock});
    }));
   }catch{hits.textContent='Не удалось загрузить каталог. Повторите поиск.';}
  });
  input.onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();e.preventDefault();find.click();}};
  finish.append(input,find,hits);
  if(saved.material)finish.append(button('Вернуть материал корпуса',()=>apply({material:null,stock:null})));
  const required=blankEdgeCode(item,'0000'),code=saved.edges??old?.blank_edge_code??blankEdgeCode(item),checks=[];
  finish.append(el('small','Торцы с кромкой'));
  for(const [i,j] of [1,0,2,3].entries()){
   const label=el('label',edgeLabels[item.blank_axis][j]),cb=el('input');
   cb.type='checkbox';cb.checked=code[i]==='1';
   if(required[i]==='1'){cb.disabled=true;cb.checked=true;cb.dataset.unavailable='true';}
   checks.push(cb);label.prepend(cb);finish.append(label);
  }
  finish.append(button('Применить кромку',()=>apply({edges:checks.map(n=>Number(n.checked)).join('')})));
  if(saved.edges)finish.append(button('Кромка по настройкам шкафа',()=>apply({edges:null})));
  ui.select(finish,'Направление текстуры',[['length','По длине'],['width','По ширине']],saved.grain??old?.blank_grain?.axis??'length',v=>apply({grain:v}));
  panel.append(finish);
 }
 if(canLight(part))panel.append(button('Подсветка на этой детали',()=>{ui.view='lighting';ui.lightIndex=0;ui.render();}));
 if(ui.jointQuestionnaire&&/^(left|right|top|bottom|divider-\d+)$/.test(key)){
  const joints=el('details');joints.append(el('summary','Крепёж корпуса и перегородок'));
  joints.ontoggle=()=>{if(joints.open&&joints.children.length===1)ui.jointQuestionnaire(joints);};
  panel.append(joints);
 }
 if(Object.keys(saved).length)panel.append(button('Убрать индивидуальные настройки детали',()=>apply(null)));
}
export function machiningControls(ui){
 const built=ui.previewBuilt,parts=built?.parts.filter(p=>canMachine(p.item)||fittedPanelKey(p.key)&&!ui.fields.coupeMS161&&!ui.isDesk&&!ui.isDresser)??[];
 if(!parts.length&&ui.fields.partFits){
  const box=el('fieldset');box.append(el('legend','Индивидуальные настройки деталей'));
  for(const key of Object.keys(ui.fields.partFits))box.append(button('Снять настройку · '+key,()=>{
   delete ui.fields.partFits[key];if(!Object.keys(ui.fields.partFits).length)delete ui.fields.partFits;
   ui.changed(true);
  }));
  ui.form.append(box);return;
 }
 if(!parts.length){ui.form.append(el('p','Для обработки нужна деталь из плиты.'));return;}
 const part=parts.find(p=>p.key===ui.partKey)??parts[0],{item,key}=part;
 ui.partKey=key;
 const box=el('fieldset');box.className='panel-machining';box.append(el('legend','Обработка детали'));ui.form.append(box);
 ui.select(box,'Деталь шкафа',parts.map(p=>[p.key,p.label]),key,v=>pickMachiningPart(ui,v));
 panelFitControls(ui,box,part);
 if(!canMachine(item)){
  box.append(el('small','Для стекла задайте глубину и привязку. Вид стекла и полкодержатели выбираются при настройке полки.'));
  return;
 }
 if(built.parts.some(p=>p.item.blank_axis==='front')){
  const toggle=button(ui.showMachiningFronts?'Показать корпус':'Показать фасады',()=>{ui.showMachiningFronts=!ui.showMachiningFronts;ui.render();});box.append(toggle);
 }
 const saved=ui.fields.machining?.[key]??[];
 throughControls(ui,box,part,parts.filter(p=>canMachine(p.item)));
 const sources=parts.filter(p=>p.key!==key&&ui.fields.machining?.[p.key]?.length);
 if(sources.length){
  const copy=el('details');copy.append(el('summary','Скопировать обработку с другой детали'));
  let source=sources[0].key;
  ui.select(copy,'Откуда скопировать',sources.map(p=>[p.key,p.label]),source,v=>{source=v;});
  const flip=el('input');flip.type='checkbox';
  const mirror=el('label','Отразить на противоположную пласть');mirror.prepend(flip);copy.append(mirror);
  const message=el('small');message.setAttribute('role','status');
  copy.append(button('Добавить копию обработки',()=>{
    const keep=ui.fields.machining[source].map(op=>flip.checked?{...op,face:1-op.face}:{...op});
    const additions=keep.filter(op=>!saved.some(v=>JSON.stringify(v)===JSON.stringify(op)));
    if(!additions.length){message.textContent='Эта обработка уже есть на детали.';return;}
    const error=machiningError({...item,blank_machining:[...(item.blank_machining??[]),...additions]});
    if(error){message.textContent=error;return;}
    ui.fields.machining[key]=[...saved,...additions];ui.cutIndex=null;ui.cutDraft=null;ui.changed(true);
  }),message);box.append(copy);
 }
 const generated=(item.blank_machining??[]).filter(op=>op.lightSystem);
 const extra=(item.blank_machining?.length??0)-saved.length-generated.length;
 if(generated.length)box.append(button('Паз подсветки · изменить',()=>{ui.view='lighting';ui.lightIndex=0;ui.render();}));
 if(extra>0)box.append(button('Посадка ХДФ · изменить в задней стенке',()=>{ui.view='back';ui.render();}));
 const index=ui.cutIndex;
 for(const [i,op] of saved.entries()){
  const row=el('div');row.className='cut-row';
  row.append(button(cutTitles[op.kind]+' · '+edgeLabels[item.blank_axis][panelEdges.indexOf(op.edge)]+' торец',()=>{ui.cutIndex=i;ui.cutDraft={...op};ui.render();}),
   button('Удалить',()=>{saved.splice(i,1);if(!saved.length)delete ui.fields.machining[key];ui.cutIndex=null;ui.cutDraft=null;ui.changed(true);}));
  box.append(row);
 }
 const op=ui.cutDraft??=defaultCut('groove','x0',key==='left'?0:1);
 const figure=el('figure');figure.className='cut-section';
 const feedback=el('small');feedback.setAttribute('role','status');
 const plan=el('div'),fields={};
 function redraw(){
   feedback.textContent='';section(figure,op,item,next=>{
     for(const [field,value] of Object.entries(next)){op[field]=value;fields[field].value=value;}
     redraw();
   });plan.replaceChildren();
   let draft;
   try{draft=openingZones({...item,blank_machining:[op],blank_edge_code:'0000'},Math.max(0,extra)+(index??saved.length));}
   catch{return;}
   const conflicts=(item.blank_cutouts??[]).flatMap((cut,i)=>
    openingContacts(item,cut,[],draft).map(c=>part.label+' · вырез №'+(i+1)+' · '+contactLabel(c)));
   if(conflicts.length)feedback.textContent='Проверьте выбранную обработку. '+conflicts.join(' / ');
   if(op.kind==='miter')return;
   const along=op.edge.startsWith('x');
   const span=along?item.blank_length_mm:item.blank_width_mm,across=along?item.blank_width_mm:item.blank_length_mm;
   const labels=edgeLabels[item.blank_axis],i=along?2:0;
   lineEditor(plan,{...op,span,across,fixed:op.kind==='rabbet',reverse:op.edge.endsWith('1'),near:labels[i]+' торец',far:labels[i+1]+' торец'},next=>{
     for(const k of Object.keys(next))if(fields[k]){
       fields[k].value=next[k];if(next[k]||k==='offset')op[k]=next[k];else delete op[k];
     }
     redraw();
   });
 }
 ui.select(box,'Операция',Object.entries(cutTitles),op.kind,v=>{ui.cutDraft=defaultCut(v,op.edge,op.face);ui.render();});
 ui.select(box,'Торец детали',panelEdges.map((v,i)=>[v,edgeLabels[item.blank_axis][i]]),op.edge,v=>{op.edge=v;redraw();});
 ui.select(box,'Обрабатываемая пласть',faceLabels[item.blank_axis].map((s,i)=>[i,s]),op.face,v=>{op.face=Number(v);redraw();});
 if(op.kind==='groove'||op.kind==='rabbet')box.append(el('small','Наружный торец со стороны выборки оклеивается ПВХ.'));
 if(op.kind==='miter')box.append(button('Перевернуть скос',()=>{op.face=1-op.face;ui.render();}));
 const dimensions=op.kind==='miter'?[['land','Оставить у края, мм']]:[
  ['width','Ширина выборки, мм'],['depth','Глубина в плиту, мм'],...(op.kind==='groove'?[['offset','От края до начала паза, мм']]:[])];
 if(op.kind!=='miter')dimensions.push(['start','Отступ от начала, мм'],['end','Отступ от конца, мм']);
 for(const [field,label] of dimensions)fields[field]=measurement(box,label,op[field]??0,v=>{
   if(!v&&Number.isFinite(v)&&['start','end'].includes(field))delete op[field];else op[field]=v;redraw();
 });
 redraw();box.append(figure,plan,feedback);
 box.append(button(index==null?'Добавить обработку':'Сохранить обработку',()=>{
  const cuts=[...saved];cuts[index??cuts.length]={...op};
  const error=machiningError({...item,blank_machining:[...(item.blank_machining??[]).slice(0,Math.max(0,extra)),...cuts,...generated]});
  if(error){feedback.textContent=error;return;}
  (ui.fields.machining??={})[key]=cuts;ui.cutIndex=null;ui.cutDraft=null;ui.changed(true);
 }));
 if(index!=null)box.append(button('Отмена',()=>{ui.cutIndex=null;ui.cutDraft=null;ui.render();}));
}
