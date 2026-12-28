import {deferredFootLift,supportsFloorDoor,plinthInset,footHeight,plinthFoot,frontPlinth,rearPlinth,plinthGap,plinthHeight,maxPlinthGap,plinthBoards,plinthReturns,plinthRear} from './plinth-options.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {footPlan} from './wardrobe-feet.mjs';
import {glass as glassTypes,isReeded} from './modus-options.mjs';
import {materialVisual} from './material-visuals.mjs';
import {footPositions,customFeetAllowed,editFoot,addFoot} from './wardrobe-feet.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const number=(box,title,min,max,step,value,save)=>{
 const label=el('label',title),input=el('input');
 Object.assign(input,{type:'number',min,max,step,value,required:true});
 input.setAttribute('aria-label',title);
 input.oninput=()=>{if(input.validity.valid)save(input.valueAsNumber);};
 label.append(input);box.append(label);return input;
};
const action=(title,run)=>Object.assign(el('button',title),{type:'button',onclick:run});
const labelEnd='Торцевая опора М6';
const suggestion=s=>s.feet.article==='118779'?5:10;

const footNames={lf:'Левая передняя',lr:'Левая задняя',rf:'Правая передняя',rr:'Правая задняя',mf:'Средняя передняя',mr:'Средняя задняя',c:'Центральная'};
const footTitle=k=>footNames[k]??'Дополнительная '+k.slice(5);
export function changeFootRow(feet,row,value){
 if(feet[row]===value)return;
 feet[row]=value;
 // A common row input deliberately replaces individual depths for that row.
 for(const [key,p] of Object.entries(feet.positions??{})){
  if(!/^[lmr][fr]$/.test(key)||key[1]!==row[0])continue;
  delete p.z;
  if(!Object.keys(p).length)delete feet.positions[key];
 }
 if(feet.positions&&!Object.keys(feet.positions).length)delete feet.positions;
}
function saveFeet(ui,feet,key){
 if(ui.busy)return;
 if(feet.positions)ui.fields.feet.positions=feet.positions;
 else delete ui.fields.feet.positions;
 ui.footKey=key;
 ui.changed(true);
}
function footMessage(ui,text){
 const message=ui.form.querySelector('[data-foot-message]');
 if(message)message.textContent=text;
}
function selectFoot(ui,key){
 ui.footKey=key;
 ui.draw();
 ui.form.querySelector('[data-foot-editor]')?.scrollIntoView?.({block:'nearest'});
}
function wireFootDrag(ui){
 const root=ui.drawing;
 if(root.dataset.footWired)return;
 root.dataset.footWired='1';
 const active=()=>ui.previewBuilt&&ui.view==='feet'&&ui.step===0&&!ui.busy&&ui.form.querySelector('[data-foot-choice]');
 const point=(s,k)=>footPositions(s).find(p=>p.key===k);
 const offset=(p,dx,dz)=>{
  const patch={};
  if(!p.lockX&&Math.abs(dx)>.24)patch.x=Math.round((p.x+p.sx*dx)*2)/2;
  if(!p.lockZ&&Math.abs(dz)>.24)patch.z=Math.round((p.z+p.sz*dz)*2)/2;
  return patch;
 };
 let drag=null;
 root.addEventListener('pointerdown',e=>{
  const target=e.target.closest?.('[data-move-foot]');
  if(!target||!active()||e.button!==0||drag)return;
  const key=target.dataset.moveFoot,scale=Number(target.dataset.scale),spec=ui.previewBuilt.spec;
  const matrix=target.ownerSVGElement.getScreenCTM()?.inverse();
  if(!matrix)return;
  e.preventDefault();e.stopPropagation();
  const start=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,target,scale,start,matrix,key,spec,p:point(spec,key)};
  root.setPointerCapture(e.pointerId);
 });
 function preview(e){
  if(!drag||drag.id!==e.pointerId||!drag.target.isConnected)return;
  const {matrix,start,p,target,scale}=drag;
  const moved=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
  const patch=offset(p,(moved.x-start.x)/scale,(moved.y-start.y)/scale);
  const x=patch.x??p.x,z=patch.z??p.z;
  target.setAttribute('transform','translate('+((x-p.x)*p.sx*scale)+' '+((z-p.z)*p.sz*scale)+')');
  footMessage(ui,footTitle(p.key)+' · '+x+' × '+z+' мм');
  return patch;
 }
 root.addEventListener('pointermove',preview);
 function finish(e){
  if(!drag||drag.id!==e.pointerId)return;
  const patch=e.type==='pointerup'?preview(e):null;
  const {target,key,spec,x,y}=drag;drag=null;
  target.removeAttribute('transform');
  if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId);
  if(!patch||!active()||spec!==ui.previewBuilt.spec)return;
  if(Math.hypot(e.clientX-x,e.clientY-y)<3||!Object.keys(patch).length)return selectFoot(ui,key);
  try{saveFeet(ui,editFoot(spec,key,patch),key);}
  catch(error){selectFoot(ui,key);footMessage(ui,error.message);}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,finish);
 root.addEventListener('keydown',e=>{
  const key=e.target.closest?.('[data-move-foot]')?.dataset.moveFoot;
  if(!key||!active())return;
  const axis={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
  if(!axis&&e.key!=='Enter'&&e.key!==' ')return;
  e.stopImmediatePropagation();e.preventDefault();
  if(!axis){selectFoot(ui,key);ui.form.querySelector('[data-foot-choice]')?.focus();return;}
  const spec=ui.previewBuilt.spec,step=e.shiftKey?10:1;
  const patch=offset(point(spec,key),axis[0]*step,axis[1]*step);
  if(!Object.keys(patch).length)return;
  try{saveFeet(ui,editFoot(spec,key,patch),key);root.querySelector('[data-move-foot="'+key+'"]')?.focus({preventScroll:true});}
  catch(error){footMessage(ui,error.message);}
 },true);
}
export function drawFootEditor(ui,spec,issue){
 const box=ui.form.querySelector('[data-foot-editor]');
 if(!box||!ui.fields.feet)return;
 box.replaceChildren(el('legend','Положение опор'));
 const reset=action('Вернуть автоматическую расстановку',()=>saveFeet(ui,{},null));
 if(issue||!spec||!customFeetAllowed(spec)){
  if(issue)box.append(el('small',issue));
  if(ui.fields.feet.positions)box.append(reset);
  return;
 }
 wireFootDrag(ui);
 const rows=footPositions(spec),p=rows.find(p=>p.key===ui.footKey)??rows[0];
 if(!p)return;
 const {key}=p,extra=key.startsWith('extra');
 const choice=el('select');choice.dataset.footChoice='';choice.setAttribute('aria-label','Опора на чертеже');
 for(const [i,r] of rows.entries())choice.append(new Option((i+1)+' · '+footTitle(r.key),r.key));
 choice.value=key;choice.onchange=()=>selectFoot(ui,choice.value);
 box.append(el('small','Перетащите опору на виде снизу или задайте отступы от торцов корпуса. '+(p.decor?'Размеры до края площадки.':'Размеры до оси.')),choice);
 const pair=el('div');pair.className='mf-floor-inputs';box.append(pair);
 const group=el('input');group.type='checkbox';
 if(!p.lockX&&/^[lr]/.test(key)){
  const label=el('label');label.append(group,el('span',p.sx===1?'Для обеих левых опор':'Для обеих правых опор'));box.append(label);
 }
 for(const [axis,title,lock,max] of [['x',p.sx===1?'Слева, мм':'Справа, мм',p.lockX,spec.width],['z',p.sz===1?'Сзади, мм':'Спереди, мм',p.lockZ,spec.depth]]){
  const input=number(pair,title,0,max,.5,p[axis],()=>{});
  input.dataset.footAxis=axis;input.readOnly=lock;
  input.oninput=()=>input.setCustomValidity('');
  input.onchange=()=>{
   if(lock||!input.reportValidity()||input.valueAsNumber===p[axis]&&!group.checked)return;
   try{saveFeet(ui,editFoot(spec,key,{[axis]:input.valueAsNumber},{side:group.checked}),key);}
   catch(error){input.setCustomValidity(error.message);footMessage(ui,error.message);input.reportValidity();}
  };
 }
 if(p.lockX)box.append(el('small',spec.feet.article==='118779'?'Ось М6 фиксирована. Меняется только отступ по глубине.':'Боковая площадка привязана к цоколю.'));
 if(p.lockZ)box.append(el('small','Передние ножки держат цоколь. Меняйте общий передний отступ выше.'));
 const message=el('small');message.dataset.footMessage='';message.setAttribute('role','status');box.append(message);
 const axis=el('select');
 if(spec.feet.article==='118779'){
  axis.setAttribute('aria-label','Ось дополнительной опоры М6');
  axis.append(new Option('Левая ось М6','l'),new Option('Правая ось М6','r'));
  if(spec.width>800&&spec.bottomFit!=='none')axis.append(new Option('Центральная ось М6','m'));
  axis.value=spec.feet.positions?.[key]?.axis??(/^[lr]/.test(key)?key[0]:'l');
  box.append(axis);
 }else if(!plinthFoot(spec))box.append(el('small','Дополнительно устанавливается скрытая центральная опора из комплекта выбранной высоты.'));
 box.append(action('Добавить опору',()=>{
  try{const a=addFoot(spec,axis.value);saveFeet(ui,a.feet,a.key);}catch(error){footMessage(ui,error.message);}
 }));
 if(spec.feet.positions?.[key])box.append(action(extra?'Удалить дополнительную опору':'Сбросить отступы этой опоры',()=>{
  try{saveFeet(ui,editFoot(spec,key,null),extra?null:key);}catch(error){footMessage(ui,error.message);}
 }));
 if(spec.feet.positions)box.append(reset);
 box.append(el('small','Всего опор · '+rows.length+'. Основные опоры ('+rows.filter(r=>!r.key.startsWith('extra')).length+') обязательны. Общие отступы выше заменяют индивидуальные по глубине в выбранном ряду. Проверка расстановки учитывает геометрию. Несущую способность уточните у изготовителя.'));
}

function normalizeFaces(feet){
 if(feet.toeSkipFront&&!feet.toeRear&&!feet.toeReturns){
  delete feet.toeSkipFront;feet.toeMode='none';
 }
}
function enableRear(s,feet){
 const minimum=s.thickness+Math.max(30,plinthFoot(s).radius);
 // Keep manually placed feet. A conflict at one of their pads rejects the change.
 feet.toeRear=true;feet.rear=Math.max(feet.rear,minimum);
}
function checkPlinth(f){
 const built=buildCarcass(wardrobeSpec(f),{idPrefix:'toe-edit'});
 const issue=built.drawerIssues?.[0]||built.rodIssues?.[0];
 if(issue)throw Error(issue);
}
export function positionedToe(fields,inset){
 if(!frontPlinth(fields)||!Number.isFinite(inset)||inset<0||!Number.isInteger(2*inset))
  throw Error('Введите неотрицательный отступ с шагом 0,5 мм.');
 const draft=structuredClone(fields);
 changeFootRow(draft.feet,'front',Number(draft.thickness)+30+inset);
 checkPlinth(draft);
 return draft;
}
export function toeDepthSvg(s){
 const leg=plinthFoot(s);if(!leg||s.feet.toeMode==='none')return '';
 const {depth:d,width:w,thickness:t}=s;
 const k=Math.min(302/w,132/d),left=(340-w*k)/2,y=24,bottom=y+d*k;
 const side=Math.min(292/d,58/leg.height),x=(340-d*side)/2,base=bottom+94;
 const feet=footPlan(s),inset=plinthInset(s),height=plinthHeight(s),top=base-side*height;
 const rect=(x,y,w,h,fill,stroke='#426655')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".7"/>';
 const text=(x,y,label)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#204839" font-size="12">'+label+'</text>';
 const control=(view,scale,art)=>'<g data-toe-depth="'+view+'" data-scale="'+scale+'" role="slider" tabindex="0" aria-label="Отступ цоколя · '+(view==='top'?'вид сверху':'вид сбоку')+'" aria-valuenow="'+inset+'" aria-valuemin="0" aria-valuemax="'+(d-s.feet.rear-90-t)+'" aria-orientation="'+(view==='top'?'vertical':'horizontal')+'"><title>Отступ '+inset+' мм · потяните планку или нажмите стрелку</title>'+art+'</g>';
 const board=b=>rect(left+k*((w-b.width)/2+b.x),y+k*((d-(b.depth??t))/2+b.z),k*b.width,k*(b.depth??t),b.depth?'#ce965a':b.key==='plinth-rear'?'#47759b':'#28755d');
 let art=text(170,14,'Сверху · задний край')+rect(left,y,w*k,d*k,'#ebf2ed');
 for(const p of feet)art+='<circle cx="'+(left+(w/2+p.x)*k)+'" cy="'+(y+(p.z+d/2)*k)+'" r="'+(leg.radius*k)+'" fill="#d2c8a9" stroke="#766444" stroke-width=".7"/>';
 art+=[...plinthRear(s),...plinthReturns(s)].map(board).join('');
 if(frontPlinth(s))art+=control('top',k,plinthBoards(s).map(board).join('')+rect(left,bottom-(inset+t/2)*k-7,w*k,14,'transparent','none'));
 art+=text(170,bottom+16,frontPlinth(s)?'Передний край · отступ '+inset+' мм':'Без передней планки');
 art+=rect(x,base-leg.height*side-t*side,d*side,t*side,'#d7c6a9');
 for(const p of feet)art+=rect(x+(d/2-p.z-12)*side,base-leg.height*side,24*side,leg.height*side,'#afbcc6');
 if(rearPlinth(s))art+=rect(x+(d-t)*side,top,t*side,height*side,'#47759b');
 if(frontPlinth(s))art+=control('side',side,rect(x+inset*side,top,t*side,height*side,'#28755d')+rect(x+(inset+t/2)*side-8,top,16,height*side,'transparent','none'));
 art+=text(170,base+17,'Сбоку · перед слева · планка '+height+' мм');
 return '<svg viewBox="0 0 340 '+(base+23)+'" xmlns="http://www.w3.org/2000/svg" aria-label="Цоколи и опоры">'+art+'</svg>';
}
function wireToeDepth(ui,host){
 const update=(v,view)=>{
  try{
   ui.fields=positionedToe(ui.fields,v);ui.changed(true);
   ui.form.querySelector('[data-toe-depth="'+view+'"]')?.focus({preventScroll:true});
  }catch(e){ui.output.textContent=e.message;}
 };
 host.addEventListener('keydown',e=>{
  const hit=e.target.closest?.('[data-toe-depth]');if(!hit||ui.busy)return;
  const dir={ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(!dir)return;
  e.preventDefault();e.stopPropagation();
  update(plinthInset(ui.fields)+dir*(e.shiftKey?10:e.altKey?.5:1),hit.dataset.toeDepth);
 });
 host.addEventListener('pointerdown',e=>{
  const hit=e.target.closest?.('[data-toe-depth]'),spec=ui.previewBuilt?.spec;
  if(!hit||ui.busy||!spec||e.button!==0)return;
  const view=hit.dataset.toeDepth,k=Number(hit.dataset.scale),inv=hit.ownerSVGElement.getScreenCTM().inverse();
  const at=p=>{const a=new DOMPoint(p.clientX,p.clientY).matrixTransform(inv);return view==='top'?-a.y:a.x;};
  const origin=at(e),old=plinthInset(spec);
  let value=old,issue='';
  e.preventDefault();e.stopPropagation();host.setPointerCapture(e.pointerId);
  const move=p=>{
   if(p.pointerId!==e.pointerId)return;
   value=Math.max(0,old+Math.round(2*(at(p)-origin)/k)/2);
   const preview={...spec,feet:structuredClone(spec.feet)};
   changeFootRow(preview.feet,'front',spec.thickness+30+value);
   try{host.innerHTML=toeDepthSvg(preview);issue='';}catch(err){issue=err.message;}
   ui.output.textContent=issue||'Отступ цоколя '+value+' мм · до оси опор '+preview.feet.front+' мм';
  };
  const end=p=>{
   if(p.pointerId!==e.pointerId)return;
   host.removeEventListener('pointermove',move);host.removeEventListener('pointerup',end);
   host.removeEventListener('pointercancel',end);host.removeEventListener('lostpointercapture',end);
   host.innerHTML=toeDepthSvg(spec);ui.output.textContent='';
   if(p.type==='pointerup'&&value!==old)update(value,view);
  };
  host.addEventListener('pointermove',move);host.addEventListener('pointerup',end);
  host.addEventListener('pointercancel',end);host.addEventListener('lostpointercapture',end);
 });
}

export function plinthSettings(ui,parent){
 const s=ui.fields,feet=s.feet;
 if(!plinthFoot(s)||ui.isDresser||ui.isDesk)return;
 const pair=el('div');pair.className='mf-floor-inputs';parent.append(pair);
 const inset=number(pair,'Отступ цоколя от корпуса, мм',0,Math.max(0,Number(s.depth)-feet.rear-90-s.thickness),.5,plinthInset(s),v=>{
   changeFootRow(feet,'front',Number(s.thickness)+30+v);ui.changed();
 });
 pair.append(action('Заподлицо',()=>{
   inset.value='0';inset.oninput();
 }));
 const axis=el('small');axis.dataset.floorAxis='';parent.append(axis);
 if(!s.kitchenModel&&!s.coupeMS161&&feet.toeMode!=='none'){
  const editor=el('div');editor.className='mf-toe-editor';editor.dataset.toePlan='';
  parent.append(editor);wireToeDepth(ui,editor);
  const controls=el('div');controls.className='mf-floor-inputs';parent.append(controls);
  const apply=change=>{
    try{
     const clone=structuredClone(s);change(clone.feet);
     checkPlinth(clone);ui.fields=clone;ui.changed(true);
    }catch(error){ui.render();ui.output.textContent=error.message;}
  };
  const check=(name,key,on,modify)=>{
   const label=el('label'),input=el('input');input.type='checkbox';input.checked=on;input.dataset.toeFace=key;
   input.onchange=()=>apply(values=>modify(values,input.checked));label.append(input,el('span',name));controls.append(label);
  };
  check('Передний','front',frontPlinth(s),(f,on)=>{
   if(on)delete f.toeSkipFront;else f.toeSkipFront=true;
   normalizeFaces(f);
  });
  check('Задний','rear',rearPlinth(s),(f,on)=>{
   if(on)enableRear(s,f);else delete f.toeRear;
   normalizeFaces(f);
  });
  const all=action('По всему периметру',()=>apply(f=>{delete f.toeSkipFront;f.toeReturns='both';enableRear(s,f);}));
  all.dataset.toePerimeter='';parent.append(all);
  const gapRow=el('div');gapRow.className='mf-floor-inputs';parent.append(gapRow);
  const gap=number(gapRow,'Зазор над цоколем, мм',3,maxPlinthGap(s),1,plinthGap(s),()=>{});
  const setGap=(f,v)=>{if(v===3)delete f.toeGap;else f.toeGap=v;};
  gap.onchange=()=>{if(gap.reportValidity())apply(f=>setGap(f,gap.valueAsNumber));};
  gapRow.append(action('Вернуть 3 мм',()=>apply(f=>setGap(f,3))));
  parent.append(el('small','Минимум 3 мм под выступ опоры. Зазор меняет высоту планок и не поднимает корпус.'));
  ui.select(parent,'Боковые цоколи',[['none','Нет'],['left','Слева'],['right','Справа'],['both','С двух сторон']],
   feet.toeReturns??'none',value=>{
    apply(f=>{
     if(value==='none'){delete f.toeReturns;delete f.toeJoint;}
     else f.toeReturns=value;
     normalizeFaces(f);
    });
   });
  if(feet.toeReturns&&frontPlinth(s)){
   const group=el('div');group.className='mf-floor-inputs';group.setAttribute('role','group');group.setAttribute('aria-label','Стык цоколей');
   for(const sides of [false,true]){
    const b=action('',()=>{if(sides)feet.toeJoint='sides';else delete feet.toeJoint;ui.changed(true);});
    const left=feet.toeReturns!=='right',right=feet.toeReturns!=='left',h=sides?36:28;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 100 44');svg.setAttribute('height','44');svg.setAttribute('aria-hidden','true');
    const bar=(x,y,w,height,fill)=>{
     const r=document.createElementNS(svg.namespaceURI,'rect');
     for(const [key,v] of Object.entries({x,y,width:w,height,fill}))r.setAttribute(key,v);
     svg.append(r);
    };
    if(left)bar(5,4,8,h,'#bb8251');if(right)bar(87,4,8,h,'#bb8251');
    bar(sides&&left?13:5,32,90-(sides&&left?8:0)-(sides&&right?8:0),8,'#28755d');
    b.setAttribute('aria-pressed',String((feet.toeJoint==='sides')===sides));
    b.append(svg,el('span',sides?'Передний между боковыми':'Передний на всю ширину'));
    b.style.display='grid';b.style.height='auto';b.style.whiteSpace='normal';
    if((feet.toeJoint==='sides')===sides)b.style.borderColor='#28755d';
    group.append(b);
   }
   parent.append(el('small','Стык цоколей · вид сверху'),group);
  }
 }
 colorSetting(ui,parent);
}
export function colorSetting(ui,parent){
 const s=ui.fields,feet=s.feet;
 const choice=feet.plinthMaterial;
 const custom=choice&&choice!=='front';
 const mode=custom||ui.customToe?'pick':choice||'body';
 ui.select(parent,'Цвет цоколя',[['body','В цвет корпуса'],['front','В цвет материала фасадов',Number(s.thickness)!==18],['pick','Отдельный материал из каталога']],mode,v=>{
  ui.customToe=v==='pick';
  if(v!=='pick'){
   if(v==='front')feet.plinthMaterial='front';else delete feet.plinthMaterial;
   ui.serial.plinth++;delete ui.materials.plinth;
   ui.materialChanged.plinth=true;
  }
  ui.changed(true);
 });
 if(mode==='pick')ui.materialPicker('plinth','Материал цоколя',Number(s.thickness),parent);
 else{
  const mat=ui.materials[mode==='front'?'front':'body'];
  const caption=el('small',mat?.name||'Материал выбирается в разделе «Материалы».');
  caption.dataset.toeCaption=mode;parent.append(caption);
 }
}
export function floorControls(ui){
 const f=ui.fields;
 if(ui.isDesk||ui.isDresser||f.coupeMS161)return;
 const on=!!f.front&&f.feet?.floorGap!=null;
 if(!supportsFloorDoor(f)){
  if(ui.step===3&&f.front){
   ui.form.append(action('Фасад в пол · выбрать опоры',()=>{ui.step=0;ui.view='feet';ui.render();}));
  }
  return;
 }
 const foot=footHeight(f),leg=plinthFoot(f),box=el('fieldset');
 box.className='mf-floor-settings';ui.form.append(box);
 box.append(el('legend',leg?'Фасад и цоколь':labelEnd+' и фасад'));
 if(f.front){
  ui.select(box,'Нижний край фасада',[['body','По корпусу'],['floor','В пол · регулируемый зазор']],on?'floor':'body',v=>{
   if(v==='floor')f.feet.floorGap=suggestion(f);else delete f.feet.floorGap;
   ui.changed(true);
  });
  if(on){
   const inputs=el('div'),range=el('input');inputs.className='mf-floor-inputs';
   const gap=number(inputs,'Зазор от пола, мм',1,foot,1,f.feet.floorGap,v=>{
    range.value=String(v);f.feet.floorGap=v;ui.changed();
   });
   Object.assign(range,{type:'range',min:1,max:foot,step:1,value:f.feet.floorGap});
   range.setAttribute('aria-label','Регулировка зазора от пола');
   range.oninput=()=>{gap.value=range.value;gap.oninput();};
   inputs.append(range);box.append(inputs);
  }
 }else box.append(action('Выбрать распашные двери',()=>ui.go(3)));
 if(leg&&ui.step===3)box.append(action('Отступ и цвет цоколя',()=>{ui.step=0;ui.view='plinth';ui.render();}));
 const sheet=el('div');sheet.className='mf-floor-art';sheet.dataset.floorDiagram='';
 const summary=el('small');summary.dataset.floorSummary='';summary.setAttribute('aria-live','polite');
 box.append(sheet,summary);
}
export function drawFloor(ui,built){
 const plan=ui.form.querySelector('[data-toe-plan]');
 if(plan&&built?.spec?.feet)plan.innerHTML=toeDepthSvg(built.spec);
 const root=ui.form.querySelector('[data-floor-diagram]');
 if(!root?.dataset||root.dataset.floorDiagram===undefined)return;
 const s=ui.fields;
 if(!supportsFloorDoor(s))return;
 const leg=plinthFoot(s),p=footHeight(s),g=s.front&&s.feet.floorGap!=null?s.feet.floorGap:suggestion(s);
 const inset=leg?plinthInset(s):s.feet.front,showToe=frontPlinth(s);
 const text=ui.form.querySelector('[data-floor-summary]');
 const axis=ui.form.querySelector('[data-floor-axis]');
 if(axis)axis.textContent='От края корпуса до оси передних ножек '+mm(s.feet.front)+'. '+(showToe?'Перетяните зелёную планку сверху или сбоку. Опоры и присадка сместятся вместе.':'Передняя планка отключена.');
 const surface=ui.form.querySelector('[data-toe-caption]');
 const choice=s.feet.plinthMaterial;
 const mat=choice==='front'?ui.materials.front:choice?ui.materials.plinth:ui.materials.body;
 if(surface&&mat)surface.textContent=mat.name;
 if(!Number.isFinite(inset)||inset<0||!Number.isFinite(g)){
  root.replaceChildren();text.textContent='Проверьте положение передних опор.';return;
 }
 const doors=built?.doors??[];
 const lower=doors.filter(d=>d.bottom<=10);
 const leaf=lower.find(d=>d.key===ui.selectedDoor)??lower[0];
 const option=s.front?.hinges?.[leaf?.key??'door-left'];
 const id=option?.modusOptions?.glass?.[0]??(option?.modusFrame||option?.frame?'clear':null);
 const material=isReeded(id)?'reeded':id?'clear':'solid';
 const mode=s.front&&s.feet.floorGap!=null;
 const normal=!mode&&leaf?leaf.bottom:(leaf?.frame?1.5:s.facadeGaps?.bottom??1.5);
 const active=mode?g:p+normal;
 const body=materialVisual(ui.materials.front).color;
 const toe=materialVisual(mat).color;
 const ink=glassTypes[id]?.[1]??body;
 if(ink)root.style.setProperty('--pane',ink);else root.style.removeProperty('--pane');
 if(toe)root.style.setProperty('--toe',toe);else root.style.removeProperty('--toe');
 const svg=(w,h,caption,art)=>'<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+caption+'" xmlns="http://www.w3.org/2000/svg">'+art+'</svg>';
 root.innerHTML=svg(306,358,'Сравнение нижнего края распашных дверей',elevation(306,358,p,g,normal,showToe,s,built,body))+
   svg(358,358,'Разрез сбоку для варианта в пол',leg?section(358,358,p,g,material,inset,Number(s.thickness),showToe,plinthGap(s)):regulator(358,358,g,inset,s.bottomFit));
 const detail=leg&&!showToe?'Без передней планки · опоры '+mm(p):leg?'Цоколь '+mm(plinthHeight(s))+' · зазор сверху '+mm(plinthGap(s))+' · '+(inset?'отступ '+mm(inset):'заподлицо'):labelEnd+' · 10 мм · без цоколя';
 text.textContent=(s.front?'Выбрано «'+(mode?'В пол':'По корпусу')+'» · от пола '+mm(active)+(mode?' · ниже дна на '+mm(p-g):'')+'. ':'Пример для распашных дверей. ')+detail+(id&&showToe?' · Через стекло может быть виден цоколь.':'');
}
  const mm=n=>String(+Number(n).toFixed(1)).replace('.',',')+' мм';
  const paint=c=>c.startsWith('--')?'var('+c+')':c;
  const box=(x,y,w,h,fill,edge='none',weight=1,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+paint(fill)+'" stroke="'+paint(edge)+'" stroke-width="'+weight+'"/>';
  const path=(d,c='--edge',weight=1,fill='none',extra='')=>'<path d="'+d+'" stroke="'+paint(c)+'" stroke-width="'+weight+'" fill="'+paint(fill)+'" '+extra+'/>';
  const dot=(x,y,c='--ink')=>'<circle cx="'+x+'" cy="'+y+'" r="2" fill="'+paint(c)+'"/>';
  const line=(x,y,X,Y,c='--edge',w=1)=>path('M'+x+' '+y+'L'+X+' '+Y,c,w);
  const label=(x,y,t,cls='',a='middle')=>'<text class="'+cls+'" x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+t+'</text>';
  const floor=(x,end,y,pitch=8)=>{
    let d='';
    for(let i=x+6;i<end;i+=pitch)d+='M'+i+' '+(y+1)+'l-5 5';
    return path(d,'--rule',.85)+line(x,y,end,y,'--edge',1.25);
  };
  function defs(id){
    const grad=(name,list)=>'<linearGradient id="'+id+name+'">'+list.map(([p,color])=>'<stop offset="'+p+'%" stop-color="'+paint(color)+'"/>').join('')+'</linearGradient>';
    return '<defs>'+
      grad('pane',[[0,'--pane'],[30,'color-mix(in srgb,var(--face) 19%,var(--paper))'],[75,'color-mix(in srgb,var(--face) 6%,var(--paper))'],[100,'--pane']])+
      grad('rib',[[0,'color-mix(in srgb,var(--face) 38%,var(--paper))'],[26,'--pane'],[72,'color-mix(in srgb,var(--face) 3%,var(--paper))'],[100,'color-mix(in srgb,var(--face) 19%,var(--paper))']])+
      grad('metal',[[0,'--edge'],[35,'--rule'],[60,'--tick'],[100,'--al']])+
      '<pattern id="'+id+'reed" width="4.4" height="8" patternUnits="userSpaceOnUse">'+box(0,0,4.4,8,'url(#'+id+'rib)')+'</pattern>'+
      '<pattern id="'+id+'hat" width="6" height="6" patternUnits="userSpaceOnUse">'+box(0,0,6,6,'--toe')+path('M-1 1L1 -1M0 6L6 0M5 7L7 5','--base',.8)+'</pattern>'+
      '<pattern id="'+id+'board" width="8" height="8" patternUnits="userSpaceOnUse">'+box(0,0,8,8,'--shade')+path('M-1 1L1 -1M0 8L8 0M7 9L9 7','--rule',.7)+'</pattern></defs>';
  }
// Both elevations share the same leaves, centre lines, glass and shelf levels.
// Only the lower edge changes. Keep the entire height visible on small screens.
function elevation(w,h,p,g,normal,leg,s,built,boardColor){
 const doors=built?.doors??[],spec=built?.spec??s;
 const H=Number(spec.height)+p||2200,W=Number(spec.width)||900;
 const bh=h-76,bw=Math.max(65,Math.min(w/2-24,bh*W/H));
 const sx=bw/W,sy=bh/H,floorY=35+bh,datum=floorY-p*sy;
 const leaves=doors.length?doors:[0,1].map(i=>({key:i?'door-right':'door-left',side:i?'right':'left',bottom:1.5,
  height:H-p-3,width:W/2-3,left:W*i/2+1.5}));
 const shelves=(built?.parts??[]).filter(p=>p.key.startsWith('shelf-')).map(p=>p.item);
 let out=defs('mfDoorF');
 for(let mode=0;mode<2;mode++){
  const mid=w*(mode?.75:.25),x=mid-bw/2,right=x+bw,top=35;
  out+=label(mid,17,mode?'В пол':'По корпусу','mf-title');
  out+=box(x,top,bw,datum-top,'--shade','--edge',1);
  if(leg){
   const l=s.feet.left==='side'?3:0,r=s.feet.right==='side'?3:0;
   out+=box(x+l,datum+.4,bw-l-r,Math.max(0,floorY-datum-.4),'url(#mfDoorFhat)','--base',.75);
   for(const [a,width] of [[x,l],[right-r,r]])if(width)out+=box(a,datum,width,floorY-datum,'--shade','--edge',.6);
  }else for(const a of [x,right-4])out+=box(a,datum,4,floorY-datum,'--al');
  for(const d of leaves){
   const opt=s.front?.hinges?.[d.key],glass=!!(d.frame||opt?.modusFrame||opt?.frame);
   const upper=datum-(d.bottom+d.height)*sy;
   const low=d.bottom<=10?floorY-(mode?g:p+normal)*sy:datum-d.bottom*sy;
   const l=x+d.left*sx+.35,r=x+(d.left+d.width)*sx-.35;
   if(low<=upper||r<=l)continue;
   out+=box(l,upper,r-l,low-upper,glass?'--hilt':boardColor||'--shade','--hilt',.95);
   if(glass){
    const fr=Math.min(3,(r-l)*.12,(low-upper)*.14);
    const b=l+fr,t=upper+fr,iw=r-l-2*fr,ih=low-fr-t;
    const ids=opt?.modusOptions?.glass??['clear'];
    const axes=opt?.modusHandle?.divs??[];
    for(const [i,id] of ids.entries()){
     const ratio=n=>n===0?0:n===ids.length?1:opt?.modusHandle?.even?n/ids.length:Math.min(1,(axes[n-1]??d.height*n/ids.length)/d.height);
     const py=t+ih*(1-ratio(i+1)),ph=ih*(ratio(i+1)-ratio(i));
     if(ph<=0)continue;
     out+=box(b,py,iw,ph,glassTypes[id]?.[1]??'--pane');
     if(id!=='mirror'){
      let inside='';
      for(const shelf of shelves){
       const y=datum-(shelf.elevation_mm-spec.elevation-(p-deferredFootLift(spec)))*sy;
       const a=Math.max(b,mid+(shelf.x-shelf.width/2)*sx),c=Math.min(b+iw,mid+(shelf.x+shelf.width/2)*sx);
       if(y>py+2&&y<py+ph&&c>a)inside+=box(a,y-2,c-a,2,'--hilt');
      }
      if(leg&&mode&&py+ph>datum)inside+=box(b,Math.max(py,datum),iw,py+ph-Math.max(py,datum),'--toe');
      out+='<g opacity="'+(isReeded(id)?.34:.54)+'">'+inside+'</g>';
     }
     if(isReeded(id))out+='<g opacity=".54" data-reeded-pane="true">'+box(b,py,iw,ph,'url(#mfDoorFreed)')+'</g>';
     if(i)out+=line(b,py+ph,b+iw,py+ph,'--hilt',2);
    }
    out+=path('M'+b+' '+(t+ih*.32)+'l'+iw+' '+(-Math.min(ih*.24,iw*.63))+'v'+(ih*.09)+'l'+(-iw)+' '+Math.min(ih*.24,iw*.63)+'Z','none',0,'color-mix(in srgb,var(--paper) 27%,transparent)');
   }else{
    const hx=d.side==='right'?l+3:r-3,hy=(low+upper)/2;
    const pull=Math.min((low-upper)*.24,32);
    out+=box(hx-1.4,hy-pull/2,2.8,pull,'--ink','--paper',.35,1);
   }
   if(d.bottom<=10)out+=line(l,low,r,low,'--face',1.8);
  }
  out+=floor(x-8,right+8,floorY,7);
  out+=label(mid,floorY+27,'От пола '+mm(mode?g:p+normal),'mf-note');
 }
 return out;
}
  function section(w,h,p,g,material,inset,thickness,showToe,clearance){
    const glass=material!=='solid';
    const y=h-41,scale=Math.min((h-157)/p,(w-157)/(103+Math.min(inset,72)),1.83);
    const s=scale,base=y-s*p,end=y-s*g,left=75+(w-310)*.045,th=18*s;
    const body=left+th+3*s,pl=body+Math.min(72,inset)*s,ax=pl+(thickness+30)*s,dim=w-57,back=dim-12;
    const top=base-thickness*s,boardRight=back-3,glassX=left+th*.46;
    let z=defs('mfDoorC');
    z+=label(w/2,17,'В пол · разрез сбоку','mf-title');
    z+=box(body,top,boardRight-body,thickness*s,'url(#mfDoorCboard)','--edge');
    z+=path('M'+boardRight+' '+(top-2)+'v'+(th+4),'--paper',3);
    z+=path('M'+boardRight+' '+top+'l-3 '+(th/3)+'l5 '+(th/3)+'l-2 '+(th/3),'--edge');
    z+=box(body,top,2.5,thickness*s,'--rule','--edge',.7);
    const px=ax-27*s;
    z+=box(px,base,54*s,5*s,'--edge','--al',.9,1);
    z+=box(ax-19*s,base+5*s,38*s,6*s,'--edge','--al',1);
    z+=box(ax-13*s,base+11*s,26*s,(p-28)*s,'url(#mfDoorCmetal)','--al');
    z+=box(ax-14*s,y-27*s,28*s,17*s,'--edge','--al');
    for(let i=12;i<=25;i+=3)z+=line(ax-14*s,y-i*s,ax+14*s,y-(i+.8)*s,'--al',.7);
    z+=box(ax-18*s,y-11*s,36*s,6*s,'--edge','--al',.9,1);
    z+=box(ax-23*s,y-5*s,46*s,5*s,'--al','--al',.9,1);
    if(showToe)z+=box(pl+thickness*s,base+.5*p*s,17*s,6*s,'--rule','--edge',.8);
    if(showToe)z+=box(pl,base+clearance*s,thickness*s,(p-clearance)*s,'url(#mfDoorChat)','--base',1.2);
    const jump=glass?glassX:left+th/2;
    if(glass){
      const bot=end-22*s;
      z+=box(glassX-2*s,39,4*s,bot-39,'--pane','--face',1.3);
      z+=line(glassX,40,glassX,bot,'--face',.65);
      z+=box(left,bot,th,end-bot,'--pane','--hilt',1.4);
      z+=box(left+2.4*s,bot+8*s,th-4.8*s,11.5*s,'--paper','--face',.9,1);
      z+=box(glassX-3.1*s,bot,6.2*s,6*s,'--face','--hilt',.6);
      z+=line(glassX,bot,glassX,bot+5*s,'--pane',2.2*s);
    }else{
      z+=box(left,39,th,end-39,'--pane','--hilt',1.1);
      z+=line(left+2.2,40,left+2.2,end-1,'--face',1);
    }
    z+=line(left,end,left+th,end,'--face',2);
    z+=label(left-9,58,'Фасад','mf-note','end')+line(left-5,54,jump,54,'--edge')+dot(jump,54,'--face');
    const guide=top-40;
    if(showToe){
    z+=label(body+8,guide-8,inset?'Отступ '+mm(inset):'Заподлицо','mf-note','start');
    z+=path('M'+body+' '+guide+'V'+top+'M'+pl+' '+guide+'V'+(base+2*s),'--tick',.85,'none','stroke-dasharray="3 3"');
    z+=line(body,guide,pl,guide,'--ink')+dot(body,guide)+dot(pl,guide);
    }
    const bx=body+(boardRight-body)*.63;
    z+=label(bx,top-19,'Дно корпуса','mf-note')+line(bx,top-13,bx,top+th/2)+dot(bx,top+th/2,'--edge');
    z+=floor(9,w-9,y,8);
    const tick=(x,yy)=>line(x-3.5,yy+3.5,x+3.5,yy-3.5,'--ink',1.1);
    const span=(x,a,b)=>line(x,a-3,x,b+3,'--tick',.85)+tick(x,a)+tick(x,b);
    const dx=left-14;
    z+=path('M'+(dx-5)+' '+base+'H'+body,'--edge',.95,'none','stroke-dasharray="4 3"');
    z+=line(dx-5,end,left,end,'--face')+span(dx,base,end)+line(dx,end,dx,y,'--tick')+tick(dx,y);
    z+=label(dx-8,Math.min((base+end)/2-5,y-37),'Свес','mf-note','end')+label(dx-8,Math.min((base+end)/2+11,y-21),mm(p-g),'mf-value','end');
    z+=label(dx-8,y-Math.max((y-end)/2-4,5),mm(g),'mf-value','end');
    z+=label(dx-8,y+24,'Зазор','mf-note','end');
    z+=line(boardRight,base,dim+4,base,'--edge')+span(dim,base,y);
    z+=label(dim+8,(base+y)/2-4,'Опора','mf-note','start')+label(dim+8,(base+y)/2+12,mm(p),'mf-note','start');
    if(showToe)z+=label(pl+th/2,y+26,'Цоколь','mf-note')+line(pl+th/2,y-13,pl+th/2,y+12,'--base')+dot(pl+th/2,y-13,'--base');
    z+=label(w-12,y+25,'Пол','mf-note','end');
    return z;
  }
// Enlarged toe detail for an end-mounted adjuster. For an overlay bottom
// the socket is bored into the bottom face instead of a side-panel end.
function regulator(w,h,g,inset,bottomFit){
 const y=h-51,base=y-64,ax=218,edge=y-6.4*g,dx=81;
 const host=bottomFit==='overlay'?'Дно':'Боковина';
 let z=defs('mfe')+label(179,19,'В пол · разрез сбоку','mf-title');
 const top=bottomFit==='overlay'?base-114:62;
 z+=box(120,top,168,base-top,'url(#mfeboard)','--edge');
 z+=box(90,62,24,edge-62,'--pane','--hilt',1.25);
 z+=line(90,edge,114,edge,'--face',2);
 z+=label(77,98,'Фасад','mf-note','end')+line(80,94,100,94)+dot(100,94,'--face');
 z+=label(205,top+23,host,'mf-note');
 z+=box(ax-14,base-72,28,72,'--rule','--edge',1.2);
 z+=box(ax-9,base-66,18,102,'url(#mfemetal)','--edge');
 for(let i=-62;i<33;i+=6)z+=line(ax-9,base+i,ax+9,base+i+2,'--al',.9);
 z+=box(ax-23,y-34,46,16,'--edge','--al',1,3);
 z+=box(ax-39,y-19,78,19,'--al','--al',1,4);
 z+=label(ax,base-91,'Ø8 × 16 мм','mf-note');
 z+=floor(12,w-12,y);
 const ticks=(x,a,b)=>line(x,a,x,b)+path('M'+(x-4)+' '+(a+4)+'l8 -8M'+(x-4)+' '+(b+4)+'l8 -8');
 z+=line(288,base,309,base)+ticks(304,base,y)+label(310,base+35,'10 мм','mf-note','start');
 z+=line(dx-6,edge,90,edge)+ticks(dx,edge,y)+label(dx-10,y-7,'Зазор '+mm(g),'mf-note','end');
 z+=label(185,y+29,'Ось опоры от переднего края '+mm(inset),'mf-note');
 return z;
}
