import {isFluted} from './modus-options.mjs';
import {frameReview,needsReview,mf60Overlay} from './wardrobe-frame-review.mjs';
import {fitIssue,fitNotice} from './hardware-fit.mjs';
import {action,tag,frameSample,fitSample,templateTools,preferredFrame} from './modus-templates.mjs';
import {dividerEditor} from './modus-divider-editor.mjs';
import {frameLoad,kg,loadSummary} from './modus-load.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import {factoryInfo,allowedGlass} from './modus-options.mjs';
import {factoryNote} from './modus-factory.mjs';
import {allFrameCodes as frameCodes,frameInfo,framePlan,frameSetting} from './modus-frame.mjs';
import {frameWorkshop} from './modus-workshop.mjs';
import {sections} from './modus-frame-sections.mjs';
import {dividerSeats} from './modus-handle.mjs';
import {adaptOptions,colors,finishes,glass,mountNames,resolveAxes,selection} from './modus-options.mjs';
import {widthBands,rowFrontMode,rowInnerHinge} from './wardrobe-row-fronts.mjs';
import {hingeCatalogue,installedSide,hingeProduct,onDivider,dividerAxes,middleDivider} from './wardrobe-hinge-layout.mjs';

// Only mirror between the two outer leaves of the same horizontal band.
export function mirrorKey(front,key){
 const keys=widthBands(front).find(b=>b.keys.includes(key))?.keys;
 if(!keys)return;
 if(keys[0]===key)return keys.at(-1);
 if(keys.at(-1)===key)return keys[0];
}

export function mirrorSetting(front,source,target){
 const active=front.hinges?.[source.key],code=active?.modusFrame;
 if(!code||!target||mirrorKey(front,source.key)!==target.key)
  throw Error('Выберите парную створку Modus в этом же ряду.');
 if([source,target].some(d=>onDivider(front,d.key)||hingeProduct(front,d.key).kind==='inset'))
  throw Error('Для отражения нужны накладные петли на наружных боковинах.');
 const option=structuredClone(active.modusHandle);
 // Copy only manufacturing choices. Each leaf owns its geometry and bores.
 for(const d of [source,target])
  framePlan(code,d.width,d.height,installedSide(front,d.key)==='right',front.massKg,option);
 return frameSetting(code,option,structuredClone(active.modusOptions));
}

export function checkMirror(built,source,target){
 if(built.hingeConflicts.length)throw Error(built.drawerIssues.join(' ')||'Проверьте положение петель и шуфляд.');
 for(const d of [source,target]){
  const actual=built.doors.find(p=>p.key===d.key);
  // MF 10 changes only the outside reveals from 1.5 to 2 mm. Keep the
  // meeting edge fixed, including for a pair of different widths.
  if(actual&&d===target){
   const ten=p=>Number(factoryInfo(p.frame)?.factory==='MF 10');
   const delta=(ten(actual)-ten(d))*.5;
   if(delta){
    const shift=target.left<source.left?delta:0;
    const rise=actual.bottom-d.bottom,drop=d.height-actual.height-rise;
    if(actual.left===d.left+shift&&actual.width===d.width-delta&&
       [0,delta].includes(rise)&&[0,delta].includes(drop))continue;
   }
  }
  if(!actual||actual.width!==d.width||actual.height!==d.height)
   throw Error('Изменились размеры фасадов. Проверьте зазоры и примените ширины ещё раз.');
 }
}

function mirrorControl(area,front,leaf,{leaves,apply}){
 const key=mirrorKey(front,leaf.key);
 if(!key)return;
 const target=leaves.find(p=>p.key===key);
 const row=document.createElement('div'),button=document.createElement('button'),hint=document.createElement('small');
 row.style.cssText='display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin:10px 0';
 button.type='button';button.textContent='Отзеркалить фасад';button.dataset.modusMirror=key;
 hint.style.flex='1 1 175px';hint.setAttribute('role','status');
 const side=key.endsWith('left')?'левую':'правую';
 const name=key.startsWith('door-section-')?'крайнюю '+side:side;
 try{
  const setting=mirrorSetting(front,leaf,target);
  hint.textContent='Заменить '+name+' створку · '+target.width+' × '+target.height+' мм. '+(factoryInfo(setting.modusFrame)?.factory==='MF 10'||factoryInfo(target.frame)?.factory==='MF 10'?'Внешние зазоры пересчитаются по профилю.':'Размеры сохранятся.');
  button.onclick=()=>{
   try{apply(target,setting);}
   catch(error){hint.setAttribute('role','alert');hint.textContent=error.message;}
  };
 }catch(error){
  button.dataset.unavailable='true';button.disabled=true;
  hint.textContent=(target?target.width+' × '+target.height+' мм. ':'')+error.message;
 }
 row.append(button,hint);area.append(row);
}

function optionControls(ui,area,code,option,leaf,value,change,mounts,withZ1){
 const {finish,mount,glass:panes,article,black}=value;
 const save=patch=>change(code,option,{finish,mount,glass:panes,...patch});
 const add=(name,rows,current,key,apply)=>{
  const input=ui.select(area,name,rows,current,apply);
  input.dataset[key]='';
  return input;
 };
 const list=finishes(code,option);
 add('Отделка профиля',list.map(id=>[id,colors[id][0]+' · '+id]),finish,'modusFinish',v=>save({finish:v}));
 const hint=document.createElement('small');
 hint.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0 10px';
 const chip=document.createElement('span');
 chip.style.cssText='flex:none;width:24px;height:24px;border:1px solid #87958f;border-radius:4px;background:'+colors[finish][1];
 const text=(option?.divs?'Рамка и '+(option.style==='MZS'?'разделители':'ручка с разделителями')+' · '+finish+'. Доступны общие отделки. ':'')+
  (factoryInfo(code)?'Петли Modus · '+factoryInfo(code).factory:article.endsWith('-ONS')?'Петли и планки · чёрный оникс.':black?'Для этой посадки доступны петли и планки в никеле.':'Петли и планки · никель.');
 hint.append(chip,text);area.append(hint);
 add('Посадка фасада',mounts.map(k=>[k,mountNames[k]]),mount,'modusMount',v=>save({mount:v}));
 if(!factoryInfo(code)&&!mounts.includes('half')&&code!=='MZ 07'&&!ui.modusStandalone&&!rowFrontMode(ui.fields.front.swing)&&!withZ1){
  const note=document.createElement('small');note.textContent='Для полунакладной петли нужны парные двери и внутренняя перегородка.';area.append(note);
 }
 if(!ui.modusStandalone&&['inner','half'].includes(mount)&&!rowFrontMode(ui.fields.front.swing)){
  const axes=dividerAxes(ui.fields);
  add('Общая стойка',axes.map((x,i)=>[String(i),'Перегородка '+(i+1)+' · '+x+' мм от левого края']),
      String(middleDivider(ui.fields).index),'modusPost',id=>{ui.fields.front.hingeDivider=Number(id);ui.changed(true);});
 }
 if(code==='MZ 07'){
  const note=document.createElement('small');note.textContent='Для MZ 07 предусмотрена только накладная петля 71B950A.';area.append(note);
 }
 const wardrobe=!withZ1&&!ui.isDesk&&!ui.isDresser&&!ui.fields.kitchenModel&&(!ui.modusStandalone||ui.modusProduct==='wardrobe');
 const items=Object.entries(glass).filter(([id])=>allowedGlass(code,id)&&(wardrobe||!isFluted(id)))
  .map(([id,[label]])=>[id,label+(isFluted(id)?', 4 мм':' · 4 мм')]);
 for(const [i,id] of panes.entries()){
  const input=add(panes.length===1?'Заполнение':'Вставка '+(i+1)+' снизу',items,id,'modusGlass',v=>save({glass:panes.map((old,j)=>j===i?v:old)}));
  input.dataset.modusGlass=String(i+1);
 }
 if(panes.some(id=>!isFluted(id)&&!['clear','mirror','tempered'].includes(id))){
  const note=document.createElement('small');note.textContent='Графит, бронза и сатин · ориентир 39 BYN/м². Раскрой отдельно.';area.append(note);
 }
 if(panes.includes('mirror')&&['MZ 07','MZ 10','MZ 12','MZ 17'].includes(code)){
  const note=document.createElement('small');note.textContent='Для вклейки зеркала проверьте совместимость клея с защитным покрытием.';area.append(note);
 }
}

// Checking a weighed sample never silently repositions the project's axes.
function loadPanel(area,code,leaf,right,massKg,option){
 const panel=document.createElement('div');
 panel.dataset.modusLoad=leaf.key;
 panel.style.cssText='grid-column:1/-1;margin:10px 0;padding:12px;border-radius:9px;font-size:14px;line-height:1.45;overflow-wrap:anywhere';
 area.append(panel);
 const append=(el,tag,text)=>{
  const part=document.createElement(tag);part.textContent=text;el.append(part);return part;
 };
 let plan;
 try{plan=framePlan(code,leaf.width,leaf.height,right,massKg,option);}
 catch(e){panel.style.background='#fce7da';append(panel,'strong',e.message);return;}
 const {glassKg,profileKg,calculated,count,mass}=plan.load;
 append(panel,'strong','Вес створки ≈ '+kg(calculated)+'   ·   Петель в расчёте — '+count);
 append(panel,'div','Стекло '+kg(glassKg)+'   ·   Алюминий '+kg(profileKg));
 append(panel,'small','Без крепежа, уплотнителей и отдельной ручки.').style.display='block';
 const details=append(panel,'details','');
 const summary=append(details,'summary','Проверить вес готовой створки');
 summary.style.cssText='cursor:pointer;padding:6px 0;color:#15543f';
 const label=append(details,'label','С фурнитурой, кг');
 const input=append(label,'input','');
 input.inputMode='decimal';input.placeholder='Например, 7,5';
 input.style.cssText='display:block;width:100%;max-width:180px;padding:7px;margin:4px 0';
 append(details,'small','Пробная проверка действует до изменения параметров. Число петель и присадка в проекте сохраняются.');
 const feedback=append(panel,'div','');
 feedback.setAttribute('role','status');
 function update(){
  const raw=input.value.trim().replace(',','.');
  const sample=Number(raw);
  feedback.replaceChildren();
  if(raw&&(!/^\d{1,3}(?:\.\d{1,3})?$/.test(raw)||sample<=0)){
   input.setAttribute('aria-invalid','true');
   feedback.textContent='Укажите положительный вес в кг с точностью до 0,001.';
   panel.style.background='#fff1db';return;
  }
  input.removeAttribute('aria-invalid');
  const data=frameLoad(plan.def,leaf.height,glassKg,profileKg,Math.max(sample,mass),count);
  panel.dataset.loadState=data.state;
  const over=data.state==='over';
  panel.style.background=over?'#fce7da':data.state==='within'&&!plan.def.factory?'#eaf4ef':'#fff4df';
  if(raw||mass>calculated)append(feedback,'div','Для проверки взято '+kg(data.mass)+(raw&&sample<mass?' · нижняя граница по проекту':''));
  append(feedback,'strong',loadSummary(data)).style.color=over?'#8c2c12':'#163b32';
  append(feedback,'div',data.advice);
 }
 input.addEventListener('input',update);update();
}
// Validate the built leaf, including the model's own reveals (MF 10 etc.).
// Do not test a module width against limits for a single door.
export function fittingFrames(front,leaf,probe){
 const setup=front.hinges?.[leaf.key],inner=rowFrontMode(front.swing)&&rowInnerHinge(front,leaf.key);
 const results=new Map();
 for(const id of frameCodes){
  if(inner&&(id==='MZ 07'||factoryInfo(id)))continue;
  const test=keep=>{
   const handle=keep&&Object.hasOwn(dividerSeats,id)&&setup?.modusHandle?.divs?setup.modusHandle:undefined;
   const mount=inner?'half':'overlay';
   const opt=keep?setup?.modusOptions:undefined;
   const options=opt||inner?adaptOptions(id,handle,opt,id==='MZ 07'?'overlay':opt?.mount??mount):undefined;
   const setting=frameSetting(id,handle,options);
   if(probe)probe(setting);
   else framePlan(id,leaf.width,leaf.height,false,front.massKg,handle);
   results.set(id,setting);
  };
  if(fitIssue(()=>test(true))&&setup?.modusFrame&&id!==setup.modusFrame)fitIssue(()=>test(false));
 }
 return results;
}
export function framePicker(ui,box,code,applyChange,leaf,withZ1=false,mirror,probe){
 const front=ui.fields.front,setup=front.hinges?.[leaf.key];
 const option=resolveAxes(code,leaf.height,setup?.modusHandle);
 const row=rowFrontMode(front.swing),inner=row&&rowInnerHinge(front,leaf.key);
 const supportsPost=ui.modusProduct==='wardrobe'||!withZ1&&!row&&ui.fields.sections>1&&!!mirrorKey(front,leaf.key);
 const mounts=inner?['half','inset']:supportsPost?['overlay','half','inset','inner']:['overlay','inset'];
 const change=(next,handle,override)=>{
  if(next==='Z1')return applyChange(next);
  const old=setup?.modusOptions;
  if(!old&&!override&&!inner)return applyChange(next,handle);
  const value=override??adaptOptions(next,handle,old,next==='MZ 07'?'overlay':old?.mount??mounts[0]);
  applyChange(next,handle,value);
 };
 const choices=fittingFrames(front,leaf,probe);
 const options=Array.from(choices.keys(),id=>[id,id==='MF 60'&&!withZ1&&!ui.fields.kitchenModel?'MODUS MF 60/61/62':'Modus '+id]);
 const invalid=code!=='Z1'&&!choices.has(code);
 if(invalid)options.unshift(['','Выберите замену для '+code,true]);
 if(withZ1)options.unshift(['Z1','Z1 · алюминиевая рамка']);
 const area=document.createElement('fieldset');
 box.append(area);
 if(invalid)fitNotice(area,code+' не подходит для текущей створки. Выбор в проекте сохранён. '+(probe?fitIssue(()=>probe(setup)):''));
 if(!choices.size)fitNotice(area,'Нет подходящих рамок Modus. Проверьте ширину, высоту, вес и крепление створки. Можно изменить количество дверей.');
 const picker=ui.select(area,'Профиль рамки',options,invalid?'':code,next=>{
  if(next==='Z1')return change(next);
  const fit=choices.get(next);
  if(fit)applyChange(next,fit.modusHandle,fit.modusOptions);
 });
 if(invalid)picker.options[0].disabled=true;
 picker.dataset.modusFrame='';
 sectionPicker(picker,{title:'Рамка Modus',open:code!=='Z1'});
 if(!ui.modusStandalone){
  const product=withZ1?'kitchen':'wardrobe';
  templateTools(area,product,code==='Z1'?null:()=>frameSample(code,option,setup?.modusOptions,leaf),settings=>{
   const fit=fitSample(settings,leaf,mounts,front.massKg);
   probe?.(fit);
   change(fit.modusFrame,fit.modusHandle,fit.modusOptions);
  },settings=>{const fit=fitSample(settings,leaf,mounts,front.massKg);probe?.(fit);});
  if(code==='Z1'&&preferredFrame(product)){
   const hint=document.createElement('small');
   hint.textContent='Выбрана Z1. Проверьте совместимость основного варианта в «Мои рамки Modus».';
   area.append(hint);
  }
 }
 const def=frameInfo(code);
 if(!def||invalid)return;
 const {freeStile,grip}=def;
 const selected=selection(code,option,setup?.modusOptions);
 const {article,finish}=selected;
 optionControls(ui,area,code,option,leaf,selected,change,def.factory||code==='MZ 07'?['overlay']:mounts,withZ1);
 const right=installedSide(front,leaf.key)==='right';
 if(mirror)mirrorControl(area,front,leaf,mirror);
 if(ui.app?.adapter){
  const check=tag(area,'div');
  check.style.cssText='grid-column:1/-1;background:#edf4ef;border-radius:10px;padding:10px;margin:6px 0';
  const btn=action(check,'Проверить открывание рамки',async()=>{
   btn.disabled=true;
   result.textContent='Проверяем ход створки…';
   try{
    const {checkFrameDraft,reportFrame}=await import('./modus-check.mjs');
    if(!check.isConnected)return;
    const host=withZ1?ui.frameHost:ui.mode?.value==='update'?ui.current:null;
    const report=checkFrameDraft(withZ1?ui.frameSpec():ui.spec(),leaf.key,ui.app.adapter,host?.metadata);
    result.textContent=reportFrame(report);
    const track=tag(result,'div');
    track.setAttribute('aria-hidden','true');
    track.style.cssText='height:6px;border-radius:4px;background:#d18b3b;margin:8px 0 2px;overflow:hidden';
    const bar=tag(track,'div');
    bar.style.cssText='height:100%;background:#20654d;width:'+100*(report.hit?.degrees??report.limit)/report.limit+'%';
    check.style.background=report.hit||report.conflicts.length?'#fff0dd':'#edf4ef';
   }catch(e){result.textContent=e.message;check.style.background='#fff0dd';}
   finally{btn.disabled=false;}
  });
  btn.dataset.frameOpening='';
  const result=tag(check,'div');
  result.setAttribute('role','status');result.style.cssText='font-size:13px;line-height:1.55;overflow-wrap:anywhere';
 }
 if(!withZ1&&!ui.modusStandalone&&mf60Overlay(ui.fields,setup)){
  const gap=ui.select(area,'Зазоры накладных MF 60',[
   ['auto','Стандартные · 1,5 мм на сторону'],
   ['2','По карте проекта · 2 мм на сторону']
  ],front.mf60GapMm?'2':'auto',v=>{
   if(v==='2')front.mf60GapMm=2;else delete front.mf60GapMm;
   ui.changed(true);
  });
  gap.dataset.mf60Gap='';
  tag(area,'small','Для пары MF 60 по карте получается 4 мм в центре. При закрытом цоколе нижний край задаёт зазор до пола.');
 }
 if(!withZ1&&needsReview(ui.fields,leaf.key)){
  const box=tag(area,'div');box.dataset.modusLoad=leaf.key;
  box.style.cssText='grid-column:1/-1;background:#f9f1df;color:#483a23;border-radius:10px;padding:12px;line-height:1.5;font-size:14px;overflow-wrap:anywhere';
  const review=frameReview(ui.fields,leaf.key,leaf.width,leaf.height,right);
  const {plan,kg:actual}=review;
  if(isFluted(review.glass)){
   const light=ui.select(box,'Прозрачность рифлёного стекла в 3D',[
    ['90','Светлое · 90 %'],['70','Умеренное · 70 %'],['45','Рассеянное · 45 %']
   ],String(review.light),v=>{
    if(v==='90')delete front.mf60Light;else front.mf60Light=Number(v);
    ui.changed(true);
   });
   light.dataset.mf60Light='';
  }
  tag(box,'strong').textContent='MF 60/61/62 · '+review.finish+' · '+leaf.width+' × '+leaf.height+' мм';
  tag(box,'div').textContent='MF 60 сверху и снизу, MF 62 '+(right?'справа':'слева')+', MF 61 со стороны ручки.';
  tag(box,'div').textContent='Стекло '+plan.glass.width+' × '+plan.glass.height+' мм · '+kg(plan.load.glassKg)+'. Рама ≈ '+kg(plan.load.profileKg)+'. Вместе ≈ '+kg(plan.load.calculated)+' без крепежа.';
  tag(box,'div','Предел створки 550 × 2500 мм. Запас по ширине '+(550-leaf.width)+' мм, по высоте '+(2500-leaf.height)+' мм.');
  const label=tag(box,'label');label.textContent='Фактическая масса этой створки с фурнитурой, кг';
  const input=tag(label,'input');Object.assign(input,{type:'number',step:'any',min:'0.01',max:'22',value:actual??'',placeholder:'После взвешивания'});
  input.dataset.leafWeight=leaf.key;
  const feedback=tag(box,'div');feedback.setAttribute('role','status');
  input.onchange=()=>{
   const value=input.valueAsNumber;
   if(!input.validity.valid||input.value&&value<plan.load.glassKg){
    feedback.textContent='Проверьте массу. Значение меньше массы стекла или выше расчётного диапазона библиотеки (22 кг).';
    feedback.textContent+=' Значение не сохранено.';
    input.value=actual??'';return;
   }
   if(input.value)(front.leafWeights??={})[leaf.key]={kg:value,width:leaf.width,height:leaf.height,article,finish,glass:review.glass};
   else if(front.leafWeights){delete front.leafWeights[leaf.key];if(!Object.keys(front.leafWeights).length)delete front.leafWeights;}
   ui.changed(true);
  };
  input.oninput=()=>input.setCustomValidity('');
  if(review.recorded&&actual==null)feedback.textContent='Размер или комплектация изменились. Старое взвешивание не применяется.';
  tag(box,'div','Кандидат Blum '+article+' с планкой 175H3100. Допуск по массе и совместимость с MF 62 не подтверждены. '+review.note);
  if(isFluted(review.glass)&&!review.rates?.glass)tag(box,'small','Flutes · ориентир 214 BYN/м². Согласуйте цену и оттенок партии.');
  offerEditor(ui,box,front,review);
  return;
 }
 loadPanel(area,code,leaf,right,front.massKg,option);
 if(code==='MZ 13-01'||Object.hasOwn(dividerSeats,code))handlePicker(ui,area,leaf,code,option,change,right,selected);
 const sku=grip?.sku??freeStile.sku;
 const content=document.createElement('div');
 content.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px';
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 const coords=sections[sku].flat();
 const xs=coords.filter((_,i)=>!(i%2)),ys=coords.filter((_,i)=>i%2);
 const bounds=axis=>[Math.min(...axis)-2,Math.max(...axis)-Math.min(...axis)+4];
 const [x,w]=bounds(xs),[y,h]=bounds(ys);
 svg.setAttribute('viewBox',[x,y,w,h].join(' '));
 svg.setAttribute('width',108);svg.setAttribute('height',86);
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Сечение '+freeStile.sku);
 path.setAttribute('fill-rule','evenodd');path.setAttribute('fill',colors[finish][1]);path.setAttribute('stroke','#69756c');path.setAttribute('stroke-width','.13');
 path.setAttribute('d',sections[sku].map(loop=>'M'+loop.join(' ')+'Z').join(' '));
 svg.append(path);
 if(def.factory){
  const photo={'MF 10':'10','MF 20':'20-chernyj','MF 50':'50-chernyj-latun'}[def.factory];
  content.append(svg);
  if(photo){
   const source=document.createElement('a');
   source.href='https://modusline.by/catalog/furnitura/furnitura-dlya-fasadnyh-profilej/petli-dlya-fasadov/komplekt-petel-serii-mf-'+photo+'.html';
   source.target='_blank';source.rel='noreferrer';
   source.textContent='Фото серии Modus ↗';content.append(source);
  }
  const desc=document.createElement('div');desc.style.flex='1 1 155px';
  desc.textContent='Modus '+def.factory+' · '+def.angle+'° · '+(code==='MF 70'?'PIN':'верхняя и нижняя')+' · '+finish;
  content.append(desc);area.append(content);
  const info=document.createElement('p');
  info.textContent='Ширина '+def.minW+'–'+def.maxW+' мм, высота '+def.minH+'–'+def.maxH+' мм. '+factoryNote(code,def)+
    (code==='MF 70'?' Стекло от 37 BYN/м², ориентир.':'')+' Цена петель по запросу. До выпуска проверьте посадку на образце.';
  info.dataset.modusWorkshop=code;area.append(info);
  return;
 }
 const img=document.createElement('img');img.src=hingeCatalogue[article].photo;
 img.alt='Петля Blum '+article;img.width=88;img.height=80;img.style.objectFit='contain';
 const desc=document.createElement('div');desc.style.flex='1 1 155px';
 let quantity='';
 try{
  const plan=framePlan(code,leaf.width,leaf.height,right,front.massKg,option);
  quantity=' × '+plan.count;
  desc.textContent=(plan.panes.length===1?'Стекло 4 мм':'Стёкла 4 мм снизу вверх')+' · '+plan.panes.map(p=>p.width+' × '+p.height).join(' / ')+' мм. ';
 }catch{desc.textContent='Стекло 4 мм. ';}
 desc.textContent+='Blum '+article+quantity+' и прямая планка 175H3100. Створка до '+def.maxW+' × '+def.maxH+' мм.';
 const hint=document.createElement('small');
 hint.textContent=mountNames[selected.mount]+' 18 мм. '+(def.bias?'Стык 90°. ':'Запил 45°. ')+
  (['MZ 07','MZ 17'].includes(code)?'Зону склейки сделать непрозрачной. ':['MZ 10','MZ 12'].includes(code)?'Обработать торцы стекла и вклеить. ':'')+
  'Смета включает сборку и обработку под каждую петлю. Ориентировочные цены отмечены. В новой сборке .b3d станция формирует выборки и зенковки по осям крепежа.';
 content.append(svg,img,desc);area.append(content,hint);
 const ops=frameWorkshop(code,def,leaf.width,leaf.height,right,[],option?.divs??[]);
 const details=document.createElement('details'),label=document.createElement('summary');
 details.dataset.modusWorkshop=code;
 label.textContent='Обработка рамки · '+code;
 details.append(label);
 const corner=ops.bores.filter(b=>b.kind==='corner'||b.kind==='self'),joint=corner[0];
 const lines=[
  def.article==='71T950A-ONS'?'Blum · вырез 16,5 × 14 мм, боковое окно 10 × 42,1 мм, R5. Шаг 28 мм, зенковка Ø7.':
  article==='71B950A'?'Blum · выборка R17,6, боковое окно 11,9 × 52,5 мм, R3. Шаг 44 мм.':
  'Blum · чашка Ø35, центр в 23 мм от края, крепление Ø2 с шагом 45 мм.',
  (def.bias?'Саморезы 3,5 × 30':'Уголки '+ops.fittings[0].sku+' · 4 шт.')+
   ' Отверстия Ø'+String(joint.dia).replace('.',',')+' · '+corner.length+' шт. Зенковка Ø'+joint.rim+' × '+joint.angle+'°.'+
   (joint.reference?' Размеры под выбранные винты расчётные. Проверьте посадку на образце.':''),
  'В проекте проверьте открывание до стены, соседней мебели и наполнения.'
 ];
 if(option?.divs?.length)lines.splice(2,0,'На каждый MZS · 2 × Ø6 с фаской Ø7,5, 2 × Ø5 без фаски, 4 × Ø5,8 с фаской Ø8. Оси снизу в 17,5 и 26 мм от торцов.');
 for(const text of lines){const row=document.createElement('p');row.textContent=text;details.append(row);}
 area.append(details);
}

function handlePicker(ui,area,leaf,code,option,change,right,selected){
 const {width:W,height:H}=leaf;
 const integrated=code==='MZ 13-01',base=integrated?'MZ 13':code;
 const style=integrated?code:option?.style??'';
 const choices=[['','Без ручки · цельное стекло'],['MZS','Разделители без ручки'],['MZR 02','На разделителе · зацеп MZR 02 · 80 мм'],
  ['MZR 01','На разделителе · скоба MZR 01 · 80 мм'],['MZ 13-01','В стойке · MZ 13-01 · 250 мм · цельное стекло']];
 const input=ui.select(area,'Ручка Modus',choices,style,value=>{
  if(value==='MZ 13-01')return change(value);
  if(!value)return change(base);
  change(base,{style:value,divs:option?.divs??[Math.round(H/2)],...(option?.even?{even:true}:{}),
   ...(value==='MZS'?{}:{row:option?.row??1})});
 });
 input.dataset.modusHandle='';
 sectionPicker(input,{title:'Ручка и разделитель',open:Boolean(style),frame:base});
 const hint=document.createElement('small');
 if(!style){
  hint.textContent='MZR делит стекло. Для цельного стекла с ручкой выберите стойку MZ 13-01.';
  area.append(hint);return;
 }
 const body=document.createElement('div'),fields=document.createElement('div'),message=document.createElement('small');
 body.style.cssText='display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0';
 fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;flex:1 1 220px';
 hint.style.display=message.style.display='block';
 message.style.marginTop='4px';
 body.append(fields);area.append(body,hint,message);
 const set=values=>{
  const result={...option,style,...values};
  if(!result.even)delete result.even;
  change(code,resolveAxes(code,H,result));
 };
 function dimension(title,value,apply){
  const label=document.createElement('label'),field=document.createElement('input');
  label.textContent=title;field.type='number';field.step='0.001';field.required=true;field.min='0';field.max='2500';
  field.setAttribute('aria-label',title);field.value=value;
  field.onchange=()=>{if(field.reportValidity())apply(field.valueAsNumber);else field.value=value;};
  label.append(field);fields.append(label);
 }
 if(integrated){
  const mode=option?.center==null?'auto':'manual';
  ui.select(fields,'Высота ручки',[['auto','По центру'],['manual','Задать от низа']],mode,
    v=>change(code,v==='auto'?undefined:{style,center:H/2}));
  if(mode==='manual')dimension('Центр хвата от низа, мм',option.center,center=>set({center}));
  hint.textContent='Стойка MZ 13-01 '+(right?'слева':'справа')+' · '+selected.finish+'. Центр хвата '+(option?.center??H/2)+' мм от низа. Диапазон '+Math.max(170,H-1425)+'–'+Math.min(H-170,1425)+' мм.';
 }else{
  const {divs,row}=option;
  const list=n=>Array.from({length:n},(_,i)=>[String(i+1),String(i+1)]);
  const max=Math.min(12,Math.max(divs.length,1+Math.floor((H-2*(dividerSeats[code][0]+44))/40)));
  ui.select(fields,'Разделители, шт.',list(max),String(divs.length),v=>set({
   divs:Array.from({length:+v},(_,i)=>Math.round(H*(i+1)/(+v+1))),...(style==='MZS'?{}:{row:Math.min(row,+v)})}));
  const spacing=ui.select(fields,'Распределение вставок',[['manual','Задать оси вручную'],['even','Равные вставки']],option.even?'even':'manual',
   v=>set({even:v==='even'}));
  spacing.dataset.modusSpacing='';
  if(style!=='MZS'&&divs.length>1)ui.select(fields,'Ручка на № снизу',list(divs.length),String(row),v=>set({row:+v}));
  if(!option.even)divs.forEach((y,i)=>dimension('Ось '+(i+1)+' от низа, мм',y,v=>set({divs:divs.map((old,j)=>j===i?v:old)})));
  hint.textContent='MZS 01 и накладка MZS 02 · '+selected.finish+'. '+(option.even?'При изменении высоты вставки останутся равными. Оси от низа '+divs.join(' / ')+' мм.':'Высоты задаются снизу вверх.');
 }
 try{
  const {rails,pull,handle,panes}=framePlan(code,W,H,right,null,option);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('width','108');svg.setAttribute('height','148');svg.setAttribute('viewBox',[-8,-8,W+16,H+16].join(' '));
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Вид спереди. Ручка '+style+(right?' слева':' справа'));
  const box=(x,y,w,h,fill)=>{
   const p=document.createElementNS(ns,'rect');
   for(const [k,v] of Object.entries({x,y:H-y-h,width:w,height:h,fill}))p.setAttribute(k,v);
   svg.append(p);
  };
  const B=dividerSeats[base][0];
  const tone=colors[selected.finish][1];
  box(0,0,W,H,tone);
  for(const [i,p] of panes.entries())box(B,p.y,W-2*B,p.height,glass[selected.glass[i]][1]);
  for(const p of rails)if(p.sku==='MZS 01')box(p.x,p.y,p.length,19.3,tone);
  if(handle)box(right?0:W-B,(option?.center??H/2)-125,B,250,'#c45b12');
  if(pull)box(pull.x,pull.y-15,80,30,'#c45b12');
  if(option?.divs)dividerEditor(body,code,W,H,right,option,selected,next=>set({...next,even:false}));
  else body.prepend(svg);
  message.textContent=(style==='MZS'?'Без ручки. ':'Ручка выделена на схеме. ')+'Петли '+(right?'справа.':'слева.');
  if(pull||style==='MZS'){
   const length=sku=>rails.reduce((sum,p)=>sum+(p.sku===sku?p.length:0),0)
    .toLocaleString('ru-BY',{maximumFractionDigits:3})+' мм';
   const count=option.divs.length;
   message.textContent+=(pull?' Выступ ручки '+pull.projection+' мм. На створку учтены '+style+' · 1 шт., ':' На створку учтены ')+
    'MZS 01 · '+length('MZS 01')+', MZS 02 · '+length('MZS 02')+', крепления с винтами · '+(2*count)+
    ' шт., отверстия · '+(8*count)+' шт., из них с зенковкой · '+(6*count)+' шт.';
  }else if(handle)message.textContent+=' Ручка входит в стоимость стойки MZ 13-01.';
 }catch(e){message.textContent=e.message;message.setAttribute('role','alert');}
}

function offerEditor(ui,box,front,review){
 const area=tag(box,'details');
 tag(area,'summary','Закупочные цены MF 60 · BYN').style.cursor='pointer';
 tag(area,'p','Одна котировка на шкаф для створок того же размера, профиля, оттенка, стекла и петли. Пустое поле оставляет ориентир или запрос цены.');
 if(front.mf60Offer&&!review.rates)tag(area,'p','Есть котировка на другую комплектацию. Новая заменит её.');
 const fields={};
 for(const [key,title] of Object.entries({
  glass:'Стекло за м²','MF 60':'MF 60 за м','MF 61':'MF 61 за м','MF 62':'MF 62 за м',
  screw:'Саморез 3,5 × 30 за шт.',assembly:'Сборка рамы с запилами за створку',
  seal:'Уплотнение за створку',hinges:'Комплект петель с планками за створку',
  processing:'Доп. обработка за створку'
 })){
  const label=tag(area,'label',title);
  const el=fields[key]=tag(label,'input');
  Object.assign(el,{type:'number',step:'any',min:'0.0001',max:'1000000',value:review.rates?.[key]??'',placeholder:'Нет цены'});
  el.dataset.mf60Rate=key;
 }
 tag(area,'small','Цена комплекта не разрешает присадку. По MF 60 учитываются шесть саморезов, отдельные уголки не добавлены.');
 const save=action(area,'Применить цены',()=>{
  const rates={};
  for(const [k,el] of Object.entries(fields)){
   if(!el.reportValidity())return;
   if(el.value)rates[k]=el.valueAsNumber;
  }
  if(Object.keys(rates).length)front.mf60Offer={...review.build,rates};
  else if(review.rates)delete front.mf60Offer;
  ui.changed(true);
 });
 save.dataset.mf60Save='';
}
