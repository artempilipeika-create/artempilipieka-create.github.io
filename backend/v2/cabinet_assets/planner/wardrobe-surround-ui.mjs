import {gripSelector,pullSetting} from './handle-groups.mjs';
import {lockAlternatives,lockedUpperChoices,showLockChoice} from './wardrobe-lock-choice.mjs';
import {snapPartField} from './part-size.mjs';
import {plateControls} from './wardrobe-hinge-ui.mjs';
import {hingeCatalogue,withMountingPlate} from './wardrobe-hinge-layout.mjs';
import {footHeight,plinthExtension,trimWidth} from './plinth-options.mjs';
import {availableRows} from './hardware-fit.mjs';
import {loftSpringOptions,upperLiftNote,upperLeaves,upperLiftPlan} from './kitchen-loft-hardware.mjs';
import {liftDetails} from './opening-envelope.mjs';
import {trimSides,upperPush,upperLayout,independentLift,upperShelfLevels,validateUpperShelves} from './wardrobe-surround.mjs';
import {defaultBackMount} from './panel-machining.mjs';
import {bodyWidthEquation,lowerBodyHeight,savedTrimExtension} from './wardrobe-trim-layout.mjs';
import {aksPushProductControls} from './wardrobe-push-product-ui.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {newRod,upperRodRoom,planRods,rodCatalogue,rodLabel,rodLimits,rodWarnings} from './wardrobe-rods.mjs';
import {mountDetails} from './rod-mounts.mjs';
import {rodLightRuns} from './wardrobe-lighting.mjs';
import {depthDiagram} from './wardrobe-rods-ui.mjs';
import rodPhotos from './rod-photos/sources.json' with {type:'json'};
import {refitFrontWidths} from './wardrobe-row-fronts.mjs';
import {prepareHeightFields,updateBodySize} from './wardrobe-trim-layout.mjs';

const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
function number(ui,box,label,obj,key,min,max,step='1'){
 const wrap=el('label',label),input=el('input');
 Object.assign(input,{type:'number',min:String(min),max:String(max),step,value:String(obj[key])});
 input.setAttribute('aria-label',label);
 input.oninput=()=>{if(step==='0.5'&&input.validity.stepMismatch)return;obj[key]=input.valueAsNumber;ui.changed();};
 if(key==='massKg')input.onchange=()=>{if(input.validity.valid)ui.render();};
 if(step==='0.5'){
  input.title='Шаг 0,5 мм';
  input.onchange=()=>{if(snapPartField(input))input.oninput();};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
 }
 wrap.append(input);box.append(wrap);return input;
}
function section(parent,title){
 const box=el('fieldset');box.className='surround-section';box.append(el('legend',title));parent.append(box);return box;
}
function toggle(ui,box,label,checked,change){
 const wrap=el('label'),input=el('input');input.type='checkbox';input.checked=checked;input.setAttribute('aria-label',label);
 input.onchange=()=>{change(input.checked);ui.changed(true);};
 wrap.className='surround-toggle';wrap.append(input,el('span',label));box.append(wrap);
}
function select(ui,box,label,options,value,change){
 ui.select(box,label,options,value,next=>{change(next);ui.changed(true);});
}
const mountingNames=[['cam_dowel','Эксцентрик + шкант 8×35'],['confirmat','Конфирмат 7×50'],['bracket','Уголок'],['screw','Шуруп'],['dowel','Шкант 8×35']];
function fastenerControls(ui,box,t,label,native=false){
 const options=native?[['native','По фрагменту · эксцентрик + шкант']]:[];
 options.push(...mountingNames,['manual','Уточнить при сборке']);
 select(ui,box,'Крепёж '+label,options,t.fixing?.kind??(native?'native':'manual'),kind=>{
  if(kind==='native'||!native&&kind==='manual')delete t.fixing;
  else t.fixing={kind};
 });
 if(t.fixing&&t.fixing.kind!=='manual'){
  const pairs=t.fixing.kind==='cam_dowel';
  const count=number(ui,box,(pairs?'Количество пар ':'Количество креплений ')+label,t.fixing,'count',1,100);
  count.placeholder='Уточнить';count.value=t.fixing.count??'';
  count.oninput=()=>{
   if(count.value==='')delete t.fixing.count;else t.fixing.count=count.valueAsNumber;
   ui.changed();
  };
 }
 if(t.fixing||t.lap)box.append(el('small','Количество на всю планку, в том числе при делении. Без автоматической присадки. Проверьте крепление перед изготовлением.'+
  (label==='боковой планки'?' Индивидуальное соединение требует согласования в БАЗИС.':'')));
}
function stripFinish(ui,box,t,place,front){
 select(ui,box,'Материал '+place+' планки',[['body','Как у корпуса'],['front','Как у фасадов']],t.finish??(front?'front':'body'),v=>{
  if(v===(front?'front':'body'))delete t.finish;else t.finish=v;
 });
 select(ui,box,'Кромка '+place+' планки',[['all','По периметру'],['front','По одной длинной стороне'],['none','Без кромки']],t.edge??'all',v=>{
  if(v==='all')delete t.edge;else t.edge=v;
 });
 fastenerControls(ui,box,t,place+' планки');
}
export function chooseUpperJoint(a,fit){
 const c=a?.cap;
 if(!c||!['body','over'].includes(fit))return;
 delete c.length;delete c.sheets;c.fit=fit;
 for(const side of trimSides){
  const t=a[side];
  if(t&&t.heightMode!=='custom'&&(fit==='body'||a.upper&&t.heightMode==='body'))t.heightMode='assembly';
 }
}
function ceilingGap(ui,box){
 const f=ui.fields,ceiling=ui.app?.adapter?.room?.height;
 if(!Number.isFinite(ceiling)||!Number.isFinite(f.overallHeight))return;
 const input=number(ui,box,'Зазор до потолка, мм',{gap:ceiling-f.overallHeight},'gap',0,ceiling-200);
 input.dataset.ceilingGap='';
 input.oninput=()=>{
  if(!input.validity.valid||!Number.isInteger(input.valueAsNumber))return;
  f.overallHeight=ceiling-input.valueAsNumber;
  const overall=ui.form.querySelector('[aria-label="Общая высота шкафа от пола, мм"]');
  if(overall)overall.value=f.overallHeight;
  ui.changed();
 };
 box.append(el('small','Потолок помещения '+ceiling+' мм. При изменении зазора пересчитываются общая высота шкафа и высота корпуса.'));
}
function independentStrips(ui,a){
 const fields=ui.fields,box=section(ui.form,'Верхняя и нижняя фальшпланки');
 if(!a.cap||a.cap.shape==='strip'){
  toggle(ui,box,'Верхняя фальшпланка',Boolean(a.cap),on=>{
   if(on)a.cap={shape:'strip',height:80,fit:'body',finish:'front',inset:0};
   else delete a.cap;
  });
  if(a.cap){
   const c=a.cap;
   number(ui,box,'Высота верхней фальшпланки, мм',c,'height',40,1200);
   number(ui,box,'Отступ верхней фальшпланки, мм',c,'inset',0,1200);
   select(ui,box,'Примыкание верхней планки',[['body','Между боковыми'],['over','Поверх боковых']],c.fit,v=>chooseUpperJoint(a,v));
   stripFinish(ui,box,c,'верхней',false);
   ceilingGap(ui,box);
   box.append(el('small','Прямая планка 18 мм входит в общую высоту. Стык можно выбрать на схеме.'));
  }
 }else box.append(el('small',a.cap.shape?'Верхнюю планку настройте ниже вместе с закладной.':'Лицевая планка входит в штатную закладную.'));
 toggle(ui,box,'Нижняя фальшпланка',Boolean(a.lower),on=>{
  if(!on){delete a.lower;return;}
  const free=(fields.elevation??0)+footHeight(fields);
  a.lower={height:free>=40?Math.min(100,Math.floor(free)):80,gap:0,gapLeft:0,gapRight:0,projection:0};
 });
 const b=a.lower;
 if(!b)return;
 number(ui,box,'Высота нижней фальшпланки, мм',b,'height',40,1200);
 for(const [key,title,max] of [['gap','Зазор до дна, мм',1200],['gapLeft','Отступ нижней планки слева, мм',2400],
   ['gapRight','Отступ нижней планки справа, мм',2400],['projection','Выступ нижней планки вперёд, мм',300]]){
  const input=number(ui,box,title,b,key,0,max);input.value=b[key]??0;
 }
 if(!fields.feet){
  const elevation=number(ui,box,'Отметка низа корпуса от пола, мм',fields,'elevation',0,4800);
  elevation.value=fields.elevation??0;
 }
 const reserve=el('button','Оставить под дном место под планку');reserve.type='button';
 reserve.onclick=()=>{
  const needed=b.height+(b.gap??0)-footHeight(fields);
  if(Number.isInteger(needed)&&needed>(fields.elevation??0)&&needed<=4800){fields.elevation=needed;ui.changed(true);}
 };
 if(!fields.feet)box.append(reserve);
 box.append(el('small','Отдельная деталь 18 мм спереди под дном. Существующий цоколь и его продление сохраняются. Для поднятого корпуса предусмотрите крепление или опоры.'));
 stripFinish(ui,box,b,'нижней',true);
}
const mm=value=>Number(value.toFixed(3)).toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:3});
export function heightControl(ui){
 const width=el('p');width.className='wardrobe-height-result';width.dataset.bodyWidth='';width.setAttribute('aria-live','polite');ui.form.append(width);
 ui.number('overallHeight','Общая высота шкафа от пола, мм',200,5000);
 const result=el('p');result.className='wardrobe-height-result';result.dataset.bodyHeight='';ui.form.append(result);
}
export function updateHeights(ui,built){
 const f=ui.fields,h=lowerBodyHeight(f),body=ui.form.querySelector('[data-body-height]');
 const installed=ui.form.querySelector('[data-installed-depth]');
 if(installed&&document.activeElement!==installed)installed.value=built?.envelope.depth??'';
 const gap=ui.form.querySelector('[data-ceiling-gap]');
 if(gap&&gap!==document.activeElement&&Number.isFinite(f.overallHeight))gap.value=ui.app.adapter.room.height-f.overallHeight;
 const joint=f.surround?.cap&&ui.form.querySelector('[data-ceiling-result]');
 if(joint){
  const g=built?.envelope,notes=g?.ceilingNotes??[];
  joint.hidden=!g||built.spec.surround?.cap?.fit!=='visible';
  joint.dataset.warning=String(notes.some(n=>n.warning));
  joint.textContent=joint.hidden?'':(notes.length?notes.map(n=>n.text).join(' '):
   'Чтобы закрыть торец закладной, отметьте видимую боковину.')+
   ' Длина закладной '+mm(g.capLength)+' мм.'+
   (notes.some(n=>!built.spec.surround.cap.sheets?.[n.side])?' При неизвестном формате принят полезный лист 2780 × 2050 мм.':'');
 }
 const width=ui.form.querySelector('[data-body-width]');
 if(width&&f.overallWidth!=null){
  width.textContent=Number.isFinite(f.width)?
   (f.surround?.left||f.surround?.right?'Ширина корпуса '+bodyWidthEquation(f):'Общая ширина с планками '+mm(f.overallWidth)+' мм'):
   'Введите ширину шкафа и планок.';
 }
 if(body){
  const names=[['установка',f.elevation],['опоры',footHeight(f)],['антресоль',f.surround?.upper?.height],['закладная',f.surround?.cap?.height]].filter(([,n])=>n);
  const extension=savedTrimExtension(f);
  if(extension)names.push(['выступ планки над шкафом',extension]);
  body.textContent=Number.isFinite(h)?'Основной корпус '+mm(h)+' мм'+(names.length?' · '+mm(f.overallHeight)+names.map(([label,n])=>' − '+mm(n)+' ('+label+')').join('')+' = '+mm(h)+' мм':''):'Введите высоту шкафа и его элементов.';
 }
 for(const side of trimSides){
  const result=ui.form.querySelector('[data-trim-result="'+side+'"]'),t=built?.envelope.sides[side];
  if(result)result.textContent=t?'Отметки от пола '+mm(t.bottom+built.spec.elevation)+'–'+mm(t.bottom+t.h+built.spec.elevation)+' мм · в раскрой '+t.pieces.map(p=>mm(p.height)).join(' + ')+' мм'+
   (plinthExtension(built.spec,side)?' · цоколь до стены, ещё '+mm(t.span)+' мм':''):'';
 }
}
export function toggleVisiblePost(ui,side,on){
 const key=side==='left'?'visibleLeft':'visibleRight';
 const assembly=ui.fields.assembly??={};
 const primary=ui.form.querySelector('[data-post-visibility="'+key+'"]');
 const value=on??!assembly[key];
 if(primary){
  primary.checked=value;
  primary.dispatchEvent(new Event('change'));
 }else{
  assembly[key]=value;
  ui.changed(true);
 }
}
function capDimensions(ui,box,a,c){
 const span=()=>ui.fields.width+(c.fit==='over'?trimWidth(a.left)+trimWidth(a.right):0);
 const max=()=>span()-(c.gapLeft??0),length=()=>max()-(c.gapRight??0);
 const size=number(ui,box,'Длина закладной от левого отступа, мм',{length:length()},'length',100,max());
 size.oninput=null;
 size.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();size.blur();}};
 for(const [key,title] of [['gapLeft','Отступ слева, мм'],['gapRight','Отступ справа, мм'],['inset','Отступ от переднего края, мм']]){
  const n=number(ui,box,title,c,key,0,key==='inset'?1200:2400);
  n.value=c[key]??0;
  if(key!=='inset'){
   const update=n.oninput;
   n.oninput=()=>{update();size.max=max();size.value=length();};
  }
  if(key==='gapRight')size.onchange=()=>{
   if(!size.value||!size.reportValidity()||max()-size.valueAsNumber>2400){size.value=length();return;}
   c.gapRight=max()-size.valueAsNumber;n.value=c.gapRight;ui.changed();
  };
 }
}
function capMaterial(ui,box,c){
 const choices=[['body','Как у корпуса'],['front','Как у фасадов']];
 if(ui.materialPicker)for(const t of c.shape==='double'?[18]:[16,18,25])choices.push([String(t),'Из каталога · '+t+' мм']);
 const mode=ui.capPick??c.stock??c.finish??'body';
 const height=()=>{if(c.shape==='flat')c.height=Math.max(c.stock??18,c.stripHeight??0);};
 select(ui,box,'Материал закладной',choices,mode,v=>{
  if(ui.serial)ui.serial.cap=(ui.serial.cap??0)+1;
  if(ui.materials)delete ui.materials.cap;
  ui.capPick=Number(v)||null;
  if(ui.capPick)return;
  delete c.panel;delete c.stock;
  if(v==='front')c.finish=v;else delete c.finish;
  height();
 });
 if(!Number(mode)||!ui.materialPicker)return;
 if(ui.capPick)box.append(el('small','Толщина изменится после выбора декора.'));
 ui.materialPicker('cap','Отдельная плита закладной',Number(mode),box,m=>{
  const target=ui.fields.surround?.cap;
  if(!target||target.shape!==c.shape||Number(m.thickness)!==Number(mode))return;
  ui.capPick=null;delete target.finish;target.panel=m.variant_id;target.stock=Number(mode);
  if(target.shape==='flat')target.height=Math.max(target.stock,target.stripHeight??0);
 });
}

export function surroundControls(ui){
 const fields=ui.fields,a=fields.surround??={};
 wireSurroundDrag(ui);
 ui.number('overallWidth','Общая ширина с планками, мм',200,4800);
 heightControl(ui);
 const grid=el('div');grid.className='surround-sides';ui.form.append(grid);
 for(const side of trimSides){
  const box=section(grid,side==='left'?'Слева':'Справа'),t=a[side];
  select(ui,box,'Исполнение '+(side==='left'?'слева':'справа'),[['none','Без планки'],['filler','Г-образная фальшпланка'],['end','Торцевая стойка']],t?.kind??'none',v=>{
   if(v==='none'){delete a[side];return;}
   const placement=t?{heightMode:t.heightMode,bottom:t.bottom,start:t.start,split:t.split,...(t.heightMode==='custom'?{height:t.height}:{})}
    :{heightMode:'assembly',start:'floor',split:'auto',bottom:0};
   a[side]=v==='end'?{kind:v,depth:100,projection:20,...placement}:{kind:v,width:100,...placement};
  });
  if(!t)continue;
  if(t.kind==='filler'){
   number(ui,box,t.lap?'Ширина с возвратом, мм':'Ширина лица, мм',t,'width',t.lap?58:40,1200);
   const offset=number(ui,box,'Смещение от фасада, мм',t,'faceOffset',-300,300);
   offset.value=t.faceOffset??0;
   const depth=number(ui,box,'Глубина возврата, мм',t,'returnDepth',40,1182);
   depth.value=t.returnDepth??82;
   box.append(el('small','0 — вровень с фасадом. Плюс выдвигает планку вперёд. Ширину можно тянуть за край на чертеже.'));
   if(!fields.kitchenModel){
    select(ui,box,'Соединение планки',[['face','Лицо перекрывает возврат'],['return','Лицо встык к возврату']],t.lap??'face',v=>{
     if(v==='face')delete t.lap;else t.lap=v;
    });
    if(t.lap)box.append(el('small','Возврат занимает 18 мм общей ширины. Лицевая деталь примыкает к нему сбоку.'));
    select(ui,box,'Материал лица',[['front','Как у фасадов'],['body','Как у корпуса']],t.faceFinish??'front',v=>{
     if(v==='body')t.faceFinish=v;else delete t.faceFinish;
    });
    select(ui,box,'Материал возврата',[['body','Как у корпуса'],['front','Как у фасадов']],t.returnFinish??'body',v=>{
     if(v==='front')t.returnFinish=v;else delete t.returnFinish;
    });
    fastenerControls(ui,box,t,'боковой планки',!t.lap);
   }
  }
  else{
   number(ui,box,'Глубина торцевой стойки, мм',t,'depth',40,1200);
   number(ui,box,'Выступ от переднего торца боковины, мм',t,'projection',0,300);
  }
  select(ui,box,'Нижний край планки',[['floor','От пола'],['plinth','От корпуса'],['plinthEdge','По верхней кромке цоколя'],['facade','По нижней кромке фасада'],['custom','Своя отметка от пола']],t.start,v=>{
   if(v==='custom'){
    const previous=ui.previewBuilt?.envelope.sides[side];
    t.bottom=previous?previous.bottom+(fields.elevation??0):t.bottom??0;
   }else t.bottom=0;
   t.start=v;
  });
  if(t.start==='custom')number(ui,box,'Нижняя отметка от пола, мм',t,'bottom',0,4900,'0.5');
  select(ui,box,'Высота боковой детали',[['assembly','По высоте шкафа в сборе'],['body','До крыши основного шкафа'],['full','До верха корпуса с антресолью'],['custom','Своя высота']],t.heightMode,v=>{
   if(v==='custom')t.height=ui.previewBuilt?.envelope.sides[side]?.h??Math.max(100,fields.height);else delete t.height;
   t.heightMode=v;
  });
  if(t.heightMode==='custom')number(ui,box,'Высота детали, мм',t,'height',100,5000,'0.5');
  select(ui,box,'Стык планки',[['auto','Авто · цельная до 2780 мм'],['joint','По стыку с антресолью',!a.upper],['equal','На равные части']],t.split,v=>{t.split=v;});
  const result=el('p');result.dataset.trimResult=side;box.append(result);
 }
 if(!fields.kitchenModel&&!fields.coupeMS161)independentStrips(ui,a);
 const upper=section(ui.form,'Антресоль сверху');
 toggle(ui,upper,'Добавить отдельный модуль антресоли',Boolean(a.upper),on=>{
  if(on)a.upper={height:540,divider:false,leaves:2,side:'left',opening:fields.width/2-3>600?'lift':'swing',push:upperPush()};else{delete a.upper;for(const side of trimSides)if(a[side]?.split==='joint')a[side].split='auto';}
 });
 if(a.upper){
  const u=a.upper;
  const height=number(ui,upper,'Высота модуля, мм',u,'height',150,1500);
  if(!fields.kitchenModel){
   select(ui,upper,'Боковины антресоли',[['separate','Отдельный корпус'],['shared','Общие боковины · 18 + 18 мм',!!(u.bodyDepth||u.groove||u.projection!=null||fields.topFit==='overlay'||fields.gluedPanels?.length)]],u.sharedSides?'shared':'separate',v=>{
    if(v==='shared')u.sharedSides=true;else delete u.sharedSides;
   });
   select(ui,upper,'При изменении высоты антресоли',[['total','Сохранить общую высоту'],['body','Зафиксировать основной корпус'],['upper','Зафиксировать антресоль']],u.heightLock??'total',v=>{
    if(v==='total')delete u.heightLock;else u.heightLock=v;
   });
   height.readOnly=u.heightLock==='upper';
   const base=fields.overallHeight-u.height;
   height.oninput=()=>{
    if(!height.checkValidity()||!height.value)return;
    u.height=height.valueAsNumber;
    if(u.heightLock==='body')fields.overallHeight=base+u.height;
    ui.changed();
   };
   // changed() already updates the drawing and height readouts. Replacing
   // the form on blur can swallow the next click or discard keyboard focus.
   // Rebuild only when another editor depends on the new upper height.
   if(u.heightLock==='body'||u.shelfCounts?.some(Boolean)||u.rods?.length){
    height.onchange=()=>queueMicrotask(()=>{if(height.isConnected&&height.validity.valid)ui.render();});
   }
   if(!u.sharedSides){
    toggle(ui,upper,'Своя глубина антресоли',u.bodyDepth!=null,on=>{if(on)u.bodyDepth=fields.depth;else delete u.bodyDepth;});
    if(u.bodyDepth!=null)number(ui,upper,'Глубина от заднего края, мм',u,'bodyDepth',100,1200);
    if(fields.back&&!fields.backThickness||u.groove){
     select(ui,upper,'Паз задней стенки',[['inherit','Как у основного шкафа'],['sides','В боковинах'],['perimeter','По периметру']],u.groove?.layout??'inherit',v=>{
      if(v==='inherit')delete u.groove;else u.groove=defaultBackMount(v);
     });
     if(u.groove){
      number(ui,upper,'Отступ паза, мм',u.groove,'offset',0,1100);
      number(ui,upper,'Ширина паза, мм',u.groove,'width',3,40);
      number(ui,upper,'Глубина паза, мм',u.groove,'depth',2,17);
     }
    }
   }
   upperInterior(ui,upper,u);
  }else if(u.leaves<=2)select(ui,upper,'Перегородка',[['no','Без перегородки'],['yes','По центру']],u.divider?'yes':'no',v=>{u.divider=v==='yes';});
  const rear=fields.back?(fields.backThickness?'вкладная ЛДСП '+fields.backThickness+' мм':'ХДФ 3 мм'):'вкладная ЛДСП 18 мм в цвет корпуса';
  upper.append(el('p',(u.sharedSides?'Две цельные боковины. Крыша шкафа 18 мм и дно антресоли 18 мм. ':'Отдельные дно, стойки, крыша и задняя стенка. ')+'Задняя стенка антресоли — '+rear+'.'));
 }
 const cap=section(ui.form,'Закладная под потолок');
 if(!fields.kitchenModel){
  for(const [key,name] of [['visibleLeft','Видимая боковина слева'],['visibleRight','Видимая боковина справа']]){
   const label=el('label'),input=el('input');input.type='checkbox';input.checked=Boolean(fields.assembly?.[key]);
   input.dataset.surroundVisibility=key;input.setAttribute('aria-label',name);
   input.onchange=()=>toggleVisiblePost(ui,key==='visibleLeft'?'left':'right',input.checked);
   label.className='surround-toggle';label.append(input,el('span',name));cap.append(label);
  }
  cap.append(el('small','В 3D нажмите на боковину, чтобы изменить её видимость. Видимая стойка получает скрытый крепёж. Для подъёма до потолка выберите автоматическую длину закладной.'));
 }
 toggle(ui,cap,'Добавить потолочную закладную',Boolean(a.cap&&a.cap.shape!=='strip'),on=>{
  ui.capPick=null;
  if(on){
   const strip=a.cap;
   a.cap=strip?.shape==='strip'?{shape:'flat',fit:strip.fit,height:strip.height,depth:100,inset:(strip.inset??0)+18,
    gapLeft:0,gapRight:0,stripHeight:strip.height,stripInset:strip.inset??0,
    stripSettings:Object.fromEntries(Object.entries(strip).filter(([k])=>['finish','edge','fixing'].includes(k)))}:{height:80};
  }else if(a.cap?.stripHeight){
   const c=a.cap;
   a.cap={...(c.stripSettings??{finish:'front'}),shape:'strip',fit:c.fit,height:c.stripHeight,inset:c.stripInset??0};
  }else delete a.cap;
 });
 if(a.cap?.shape==='strip')return;
 if(a.cap&&!fields.kitchenModel){
  const c=a.cap;
  ceilingGap(ui,cap);
  select(ui,cap,'Конструкция закладной',[['native','Штатная · три детали'],['flat','Горизонтальная '+(c.stock??18)+' мм'],
   ['vertical','Вертикальная'],['angle','Г-образная'],['double','Сдвоенная 18 + 18 мм']],c.shape??'native',shape=>{
   ui.capPick=null;
   if(shape==='native'){a.cap=ui.originalCap??{height:80};return;}
   if(!c.shape)ui.originalCap=structuredClone(c);
   const next=c.shape?{...c}:{fit:'body',inset:0,gapLeft:0,gapRight:0};
   next.shape=shape;
   if(shape==='double'&&next.stock!==18){delete next.panel;delete next.stock;}
   const flat={flat:next.stock??18,double:36}[shape];
   next.height=flat?Math.max(flat,c.stripHeight??0):Math.max(40,c.height);
   if(shape==='vertical')delete next.depth;
   else next.depth=Math.max(shape==='angle'?40+(next.stock??18):40,c.depth??100);
   a.cap=next;
  });
  if(c.shape){
   const flat={flat:c.stock??18,double:36}[c.shape];
   if(!flat)number(ui,cap,'Высота закладной, мм',c,'height',40,1200);
   if(c.shape!=='vertical')number(ui,cap,'Глубина закладной, мм',c,'depth',c.shape==='angle'?40+(c.stock??18):40,1200);
   select(ui,cap,'Длина закладной',[['body','По корпусу'],['over','Поверх боковых планок']],c.fit,v=>chooseUpperJoint(a,v));
   fastenerControls(ui,cap,c,'закладной');
   capDimensions(ui,cap,a,c);
   capMaterial(ui,cap,c);
   select(ui,cap,'Кромка закладной',[['all','По периметру'],['front','По одной длинной стороне'],['none','Без кромки']],c.edge??'all',v=>{
    if(v==='all')delete c.edge;else c.edge=v;
   });
   toggle(ui,cap,'Разделить закладную на две части',c.seam!=null,on=>{
    if(on)c.seam=Math.floor((ui.previewBuilt?.envelope.capLength??fields.width)/2);else delete c.seam;
   });
   if(c.seam!=null)number(ui,cap,'Стык от левого края закладной, мм',c,'seam',100,2900);
   toggle(ui,cap,'Верхняя фальшпланка',c.stripHeight!=null,on=>{
    if(on){
     c.stripHeight=flat?80:c.height;c.stripInset=0;c.stripSettings={finish:'front'};
     if(c.inset<18)c.inset=18;
     if(flat)c.height=c.stripHeight;
    }else{delete c.stripHeight;delete c.stripInset;delete c.stripSettings;if(flat)c.height=flat;}
   });
   if(c.stripHeight!=null){
    const height=number(ui,cap,'Высота верхней фальшпланки, мм',c,'stripHeight',40,1200);
    if(flat)height.oninput=()=>{c.height=c.stripHeight=height.valueAsNumber;ui.changed();};
    number(ui,cap,'Отступ верхней фальшпланки, мм',c,'stripInset',0,1200);
    if(c.stripSettings)stripFinish(ui,cap,c.stripSettings,'верхней',false);
   }
   cap.append(el('small','Отступы в глубину считаются от плоскости закрытых фасадов. Закладная и верхняя фальшпланка входят в общую высоту. Плита закладной '+(c.stock??18)+' мм. Крепление и присадку уточните при сборке.'));
   return;
  }
 }
 if(a.cap){
  number(ui,cap,'Высота закладной, мм',a.cap,'height',40,1200);
  select(ui,cap,'Длина закладной',[['auto','Авто · видимые стойки до потолка'],['body','Между планками · по ширине корпуса'],['over','Поверх боковых планок'],['custom','Своя длина по центру']],a.cap.fit==='visible'?'auto':a.cap.fit??(a.cap.length==null?'auto':'custom'),v=>{
   if(v==='custom')a.cap.length=ui.previewBuilt?.envelope.capLength??fields.width;else delete a.cap.length;
   if(v==='over'||v==='body')chooseUpperJoint(a,v);else delete a.cap.fit;
  });
  if(a.cap.length!=null)number(ui,cap,'Длина по центру шкафа, мм',a.cap,'length',100,3000);
  const result=el('p');result.className='wardrobe-height-result';result.dataset.ceilingResult='';result.setAttribute('role','status');
  cap.append(result,el('p',!a.cap.length&&(!a.cap.fit||a.cap.fit==='visible')?
   'Закладная вровень с закрытыми фасадами. Верхний выступ видимой стойки закрывает торец закладной. Стойка с выступом должна помещаться на листе целиком с учётом обрезки по 10 мм с каждой стороны.':
   a.upper?'На крыше антресоли, лицевая планка вровень с закрытыми фасадами.':'На крыше основного шкафа, лицевая планка вровень с закрытым фасадом.'));
 }
}
export function upperFrontTabs(ui){
 const nav=el('nav');nav.className='wardrobe-subsections';nav.setAttribute('aria-label','Фасады шкафа');
 for(const [view,label] of [['fronts','Основной шкаф'],['upper-fronts','Антресоль']]){
  const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(ui.view===view));
  b.onclick=()=>{ui.view=view;ui.render();};nav.append(b);
 }
 ui.form.append(nav);
}
// Spring and leaf choices can add or remove a support. Try the entire edit
// before changing the questionnaire so a failed placement keeps its settings.
function upperChoice(ui,box,u,label,options,value,edit){
 if(!u.rods?.length)return select(ui,box,label,options,value,v=>edit(u,v));
 ui.select(box,label,options,value,v=>{
  try{
   const next=structuredClone(ui.fields);
   edit(next.surround.upper,v);
   const spec=wardrobeSpec(next);
   validateUpperRods(spec);
   const was=upperLayout(ui.fields).bays,now=upperLayout(spec).bays;
   for(const r of u.rods){
    const b=was[r.section],a=now[r.section];
    if(b&&a&&(r.lockDepth||r.lockHeight)&&(a.x!==b.x||a.width!==b.width))
     throw Error('Изменится проём штанги в секции '+(r.section+1)+'. Сначала снимите фиксацию или сохраните прежнее положение стоек.');
   }
   ui.fields=next;ui.changed(true);
  }catch(error){ui.render();ui.output.textContent=error.message;}
 });
}
function liftSettings(ui,box,u){
 upperChoice(ui,box,u,'Сторона газлифта на каждой створке',[['auto','Авто по усилию'],['left','Слева'],['right','Справа'],['both','С двух сторон']],
  u.springSide??'auto',(a,v)=>{if(v==='auto')delete a.springSide;else a.springSide=v;});
 const prior=Number.isFinite(u.massKg)?u.massKg:undefined;
 toggle(ui,box,'Расчёт массы по составляющим',Boolean(u.liftMass),on=>{
  if(on){
   u.liftMass={...(prior!=null?{panelG:Math.round(prior*1000)}:{density:700}),glassG:0,profileG:0,handleG:0,extraG:0};delete u.massKg;
  }else delete u.liftMass;
 });
 if(u.liftMass){
  const p=u.liftMass;
  const measure=(text,key,min,max)=>{
   const field=number(ui,box,text,p,key,min,max);
   field.onchange=()=>{if(field.validity.valid)ui.render();};
  };
  select(ui,box,'Основа створки',[['density','Плотность плиты 18 мм'],['panelG','Взвешенная основа, г']],p.density!=null?'density':'panelG',v=>{
   if(v==='density'){delete p.panelG;p.density=700;}
   else{p.panelG=Math.max(0,Math.round((ui.fields.width/u.leaves-3)*(u.height-3)*18*p.density/1e6));delete p.density;}
  });
  if(p.density!=null)measure('Плотность плиты, кг/м³','density',1,5000);
  else measure('Основа без добавок, г','panelG',0,22000);
  for(const [key,text] of [['glassG','Стекло'],['profileG','Профиль'],['handleG','Ручка'],['extraG','Остальные детали']])measure(text+', г',key,0,22000);
  box.append(el('small','На одну створку. Укажите только то, что не вошло в массу основы. Для вставок задайте взвешенную основу без них. Поля массы не добавляют рамку, ручку или присадку.'));
 }else{
  toggle(ui,box,'Указать массу одной створки',u.massKg!=null,on=>{if(on)u.massKg=Math.min(22,Math.max(.1,Math.round((ui.fields.width/u.leaves-3)*(u.height-3)*.000126)/10));else delete u.massKg;});
  if(u.massKg!=null)number(ui,box,'Масса створки, кг',u,'massKg',.1,22,'.1');
  else box.append(el('small','Оценка для плиты 18 мм с плотностью 700 кг/м³. Для другой плотности включите расчёт по составляющим.'));
 }
 const angle=el('label','Угол проверки в 3D, °'),input=el('input');
 Object.assign(input,{type:'number',min:'1',max:'90',step:'1',value:String(u.liftAngle??90),required:true});
 input.onchange=()=>{
  if(!input.validity.valid){input.reportValidity();return;}
  if(input.valueAsNumber===90)delete u.liftAngle;else u.liftAngle=input.valueAsNumber;
  ui.changed(true);
 };
 angle.append(input);box.append(angle);
 liftDetails(box,u,ui.fields.width,article=>{
  if(upperLeaves(ui.fields.width,u).some(d=>!upperLiftPlan({...u,spring:article},d.width))){
   ui.output.textContent='Размеры изменились. Проверьте подбор заново.';return;
  }
  u.spring=article;ui.changed(true);
 });
}
export function upperFrontControls(ui){
 const own=!!ui.fields.liftFront||!ui.fields.surround?.upper,box=section(ui.form,'Фасады антресоли');
 if(own){
  const saved=ui.current?.metadata;
  toggle(ui,box,'Подъёмные фасады на газлифтах',!!ui.fields.liftFront,on=>{
   if(on){
    const config=ui.cachedLift?.id===saved?.group_id?ui.cachedLift?.front:null;
    ui.fields.liftFront=independentLift(ui.fields.height,config??{leaves:ui.fields.width>1203?2:1});
   }else{
    ui.cachedLift={id:saved?.group_id,front:structuredClone(ui.fields.liftFront)};
    delete ui.fields.liftFront;
   }
  });
  if(!ui.fields.liftFront)return;
  ui.fields.liftFront.height=ui.fields.height;
 }
 const u=own?ui.fields.liftFront:ui.fields.surround.upper;
 if(!own&&!ui.fields.kitchenModel){
  if(u.sharedSides||u.sharedFront){
   toggle(ui,box,'Общий фасад шкафа и антресоли',!!u.sharedFront,on=>{
    if(on){u.sharedFront=true;u.openFront=true;}
    else delete u.sharedFront;
   });
   if(u.sharedFront){
    box.append(el('p','Основные створки доходят до крыши антресоли. Размеры и нагрузка на петли проверяются на всю высоту. Чтобы вернуть отдельные створки, снимите общий фасад и отключите открытую антресоль.'));
    return;
   }
  }else box.append(el('small','Для общего фасада шкафа и антресоли выберите общие боковины в настройках корпуса.'));
  toggle(ui,box,'Открытая антресоль без фасадов',!!u.openFront,on=>{if(on)u.openFront=true;else delete u.openFront;});
  if(u.openFront){box.append(el('p','Створки и их фурнитура сняты. Настройки сохраняются для повторной установки.'));return;}
 }
 upperChoice(ui,box,u,'Количество створок',[[1,'Одна'],[2,'Две'],...(own||ui.fields.kitchenModel||u.frame?[]:[[3,'Три'],[4,'Четыре']])],u.leaves,(a,v)=>{a.leaves=Number(v);if(a.leaves>2)a.divider=false;});
 if(!own)upperChoice(ui,box,u,'Как открываются',[['swing','Распашные'],['lift','Вверх на газлифтах']],u.opening,(a,v)=>{a.opening=v;if(v==='lift'){if(a.handle){delete a.handle;a.push=upperPush();}delete a.frame;delete a.plate;}else{delete a.spring;delete a.massKg;delete a.liftMass;delete a.springSide;delete a.liftAngle;}});
 if(u.opening==='swing'&&u.leaves===1)select(ui,box,'Петли',[['left','Слева'],['right','Справа']],u.side,v=>{u.side=v;});
 if(u.opening==='swing'&&u.leaves<=2)select(ui,box,'Тип фасада антресоли',[['board','Глухой фасад'],['Z1','Витрина · алюминиевая рамка Z1']],u.frame??'board',v=>{if(v==='Z1'){u.frame='Z1';if(u.handle){delete u.handle;u.push=upperPush();}}else{delete u.frame;delete u.plate;}});
 if(u.opening==='lift'&&!ui.fields.kitchenModel){
  const springs=availableRows(loftSpringOptions,u.spring,article=>{
   if(upperLeaves(ui.fields.width,u).some(d=>!upperLiftPlan({...u,spring:article},d.width)))throw Error('Газлифт '+article+' не подходит по высоте или усилию. Выберите другой или включите автоподбор.');
  },box);
  upperChoice(ui,box,u,'Газлифт AKS',[['auto','Авто · по массе и высоте'],...springs],u.spring??'auto',(a,v)=>{if(v==='auto')delete a.spring;else a.spring=v;});
  liftSettings(ui,box,u);
 }
 if(!u.frame&&u.opening==='swing'&&!ui.fields.kitchenModel){
  const handles=el('details');handles.open=Boolean(u.handle);
  handles.append(el('summary',u.handle?'Ручки антресоли · '+u.handle.article:'Ручки антресоли · вместо открывания нажатием'));
  const read=gripSelector(handles,u.handle,'bottom',false,false,upperLeaves(ui.fields.width,u).map(d=>({width:d.width,height:u.height-3})));
  const set=el('button','Применить к антресоли');set.type='button';
  set.onclick=()=>{
   try{
    const p=read();
    if(p.article==='none'){delete u.handle;u.push??=upperPush();}
    else {u.handle=pullSetting({},p.article,p.floorHeight,'bottom',p.install);delete u.push;}
    ui.changed(true);
   }catch(e){ui.output.textContent=e.message;}
  };
  handles.append(set);box.append(handles);
  if(u.handle){
   const reset=el('button','Вернуть открывание нажатием');reset.type='button';
   reset.onclick=()=>{delete u.handle;u.push=upperPush();ui.changed(true);};
   box.append(el('p','Накладная ручка на каждой створке · петли PRIME 3D с пружиной.'),reset);
   return;
  }
 }
 box.append(el('p',u.frame?'TIP-ON · беспружинная Blum CLIP top 95° для узких рамок · арт. 70T950A.TL.':
  u.opening==='swing'?'Открывание нажатием · беспружинные петли PRIME 3D · накладная 112706, на общей стойке полунакладная 112708.':
  'PRIME 112706 на крыше, типон на дне. Подбор газлифта по массе. '+upperLiftNote(u,ui.fields.width)));
 if(u.frame)plateControls(box,withMountingPlate(hingeCatalogue['70T950A.TL'],u.plate),plate=>{u.plate=plate;ui.changed(true);});
 aksPushProductControls(ui,box,u.push,next=>{u.push=next;ui.changed(true);});
}

function clearUpperLevels(u,i){
 if(!u.shelfHeights)return;
 delete u.shelfHeights[i];
 if(!Object.keys(u.shelfHeights).length)delete u.shelfHeights;
}
export function moveUpperPost(fields,i,value){
 const next=structuredClone(fields),u=next.surround?.upper,own='mezz-divider-own-'+i;
 if(!Number.isInteger(i)||u?.postOffsets?.[i]==null||!Number.isInteger(value))
   throw Error('Выберите отдельную перегородку антресоли и укажите ось в целых мм.');
 const hosts=s=>upperLayout(s).bays.map(b=>b.rightId);
 const old=hosts(fields);
 if(!old.includes(own))throw Error('Эта опора удерживает фасад. Выберите отдельную перегородку антресоли.');
 u.postOffsets[i]=value;
 const updated=hosts(next);
 if(old.length!==updated.length||old.some((k,j)=>k!==updated[j]))
   throw Error('Ставьте перегородку между соседними опорами, не пересекая стыки фасадов.');
 const spec=wardrobeSpec(next);
 for(const key of ['lighting','machining','cutouts','partFits'])for(const [id,settings] of Object.entries(fields[key]??{}))
   if(id.startsWith('mezz-')&&settings&&(!Array.isArray(settings)||settings.length)&&!spec[key]?.[id])
    throw Error('Для этой ширины проверьте настройки детали антресоли '+id+'.');
 validateUpperRods(spec);
 return next;
}
export function moveUpperShelf(fields,i,j,value){
 const next=structuredClone(fields),u=next.surround.upper,levels=upperShelfLevels(u,i);
 if(levels[j]==null)throw Error('Выберите существующую полку антресоли.');
 levels[j]=value;(u.shelfHeights??={})[i]=levels;
 validateUpperShelves(u);validateUpperRods(wardrobeSpec(next));return next;
}
function validateUpperRods(s){
 const warnings=rodWarnings(planRods(s,null,true),18);
 if(warnings.length)throw Error(warnings.join(' '));
}
export function moveUpperRod(fields,id,height){
 const next=structuredClone(fields),r=next.surround.upper.rods.find(item=>item.id===id);
 if(!r||r.lockHeight)throw Error('Сначала снимите замок высоты штанги.');
 const room=upperRodRoom(next,r),y=next.height+18+height;
 r.offset=r.anchor==='top'?room.high-y:y-room.low;
 validateUpperRods(wardrobeSpec(next));return next;
}
function upperRodControls(ui,box,u,bays){
 const s=ui.fields,rods=u.rods??[],cells=[];
 if(!rods.length&&!u.openFront&&u.projection!=null)return;
 bays.forEach((b,section)=>{
  for(let level=0;level<=(u.shelfCounts?.[section]??0);level++)
   cells.push([section+'-'+level,'Секция '+(section+1)+' · проём '+(level+1)+' снизу']);
 });
 const panel=section(box,'Штанги антресоли');
 if(!u.openFront&&u.opening==='lift'){
   panel.append(el('small','Для газлифтов и петель перед держателем остаётся 120 мм. Опоры зависят от веса створки и стороны установки газлифтов.'));
 }else if(!u.openFront||u.sharedFront)panel.append(el('small','Оставьте спереди 120 мм под фурнитуру фасада.'));
 if(cells.length&&rods.length<32){
  let cell=cells[0][0];
  ui.select(panel,'Куда поставить штангу',cells,cell,value=>{cell=value;});
  const add=el('button','Добавить штангу в антресоль');add.type='button';
  add.onclick=()=>{
   try{
    const [section,level]=cell.split('-').map(Number),loc={section,level},room=upperRodRoom(s,loc);
    const rod=newRod(loc,room),limit=rodLimits(room,rod.article,rod.anchor);
    if(limit.far<room.usableDepth/2)rod.fromBack=limit.far;
    const next=structuredClone(s);(next.surround.upper.rods??=[]).push(rod);
    validateUpperRods(wardrobeSpec(next));ui.fields=next;ui.changed(true);
   }catch(error){ui.output.textContent=error.message;}
  };
  panel.append(add);
 }
 rods.forEach((r,index)=>{
  const row=section(panel,'Штанга '+(index+1)+' · AKS '+r.article);
  const photo=rodPhotos[r.article];
  if(photo){
   const img=el('img');img.src='/account/planner/rod-photos/'+photo.file;img.width=100;img.alt='Штанга AKS '+r.article;row.append(img);
  }
  if(!r.lockHeight&&!r.lockDepth)upperChoice(ui,row,u,'Проём штанги',cells,r.section+'-'+r.level,(a,v)=>{[a.rods[index].section,a.rods[index].level]=v.split('-').map(Number);});
  else row.append(el('small','Секция '+(r.section+1)+' · проём '+(r.level+1)+' снизу. Для переноса снимите фиксацию.'));
  select(ui,row,'Профиль штанги',Object.keys(rodCatalogue).map(key=>[key,rodLabel(key)+' · '+key]),r.article,v=>{
   r.article=v;if(!rodCatalogue[v].lightSystem)delete r.circuit;
  });
  let room,limit;
  try{
   room=upperRodRoom(s,r);limit=rodLimits(room,r.article,r.anchor);
   const product=rodCatalogue[r.article],cut=room.width-product.cutAllowance;
   const fittedRod=ui.previewBuilt?.upperRods?.find(v=>v.id===r.id);
   if(fittedRod)mountDetails(row,fittedRod,ui.previewBuilt?.parts,s);
   const [light]=rodLightRuns({upperRods:[{...r,product,cut}]});
   if(light)row.append(el('small','Подсветка штанги · '+mm(light.length)+' мм. Включена в общую смету и группы питания.'));
   row.append(el('small','Рез '+mm(room.width-rodCatalogue[r.article].cutAllowance)+' мм · два держателя '+rodCatalogue[r.article].holderArticle+'. До оси от '+limit.min+' до '+limit.max+' мм, от задней стенки от '+limit.near+' до '+limit.far+' мм.'));
  }catch(e){row.append(el('small',e.message));}
  toggle(ui,row,'Зафиксировать высоту штанги',!!r.lockHeight,v=>{if(v)r.lockHeight=true;else delete r.lockHeight;});
  if(!r.lockHeight)select(ui,row,'Отсчёт до оси',[['top','Сверху'],['bottom','Снизу']],r.anchor,v=>{if(room)r.offset=room.high-room.low-r.offset;r.anchor=v;});
  number(ui,row,r.anchor==='top'?'От верха проёма, мм':'От низа проёма, мм',r,'offset',0,1500).disabled=!!r.lockHeight;
  toggle(ui,row,'Зафиксировать глубину штанги',!!r.lockDepth,v=>{if(v)r.lockDepth=true;else delete r.lockDepth;});
  if(!r.lockDepth&&room)toggle(ui,row,'По центру глубины',r.fromBack==null,v=>{if(v)delete r.fromBack;else r.fromBack=Math.round(room.usableDepth/2);});
  if(r.fromBack!=null)number(ui,row,'Ось от задней стенки, мм',r,'fromBack',0,1200).disabled=!!r.lockDepth;
  if(room&&limit&&limit.far>=limit.near)depthDiagram(row,r,room,{front:room.usableDepth},limit,change=>{
   try{
    const candidate=structuredClone(s);
    Object.assign(candidate.surround.upper.rods[index],change);
    validateUpperRods(wardrobeSpec(candidate));
    ui.fields=candidate;ui.changed(true);
   }catch(error){ui.output.textContent=error.message;}
  });
  const remove=el('button','Удалить штангу '+(index+1));remove.type='button';
  remove.onclick=()=>{rods.splice(index,1);if(!rods.length)delete u.rods;ui.changed(true);};row.append(remove);
 });
}
function upperInterior(ui,box,u){
 const s=ui.fields,mode=u.followDividers?'lower':u.postOffsets?'own':u.divider?'yes':'no';
 select(ui,box,'Перегородка',[['no','Без перегородки'],['yes','По центру'],['lower','По стойкам нижнего шкафа'],['own','Своё расположение']],mode,v=>{
  u.divider=v==='yes';
  if(v==='lower')u.followDividers=true;else delete u.followDividers;
  if(v==='own')u.postOffsets=[Math.round(s.width/2)];else delete u.postOffsets;
 });
 if(u.postOffsets){
  select(ui,box,'Количество своих стоек',[[1,'Одна'],[2,'Две'],[3,'Три']],u.postOffsets.length,v=>{
   u.postOffsets=Array.from({length:Number(v)},(_,i)=>Math.round(s.width*(i+1)/(Number(v)+1)));
  });
  box.append(el('small','На виде обрамления потяните синюю точку перегородки влево или вправо. Опоры стыков створок остаются на месте.'));
  u.postOffsets.forEach((value,i)=>{
   const axis=number(ui,box,'Ось '+(i+1)+' от левого края, мм',u.postOffsets,i,127,2400);
   axis.onchange=()=>ui.render();
  });
 }
 if(!u.openFront&&u.leaves>1)box.append(el('small','Опоры петель и газлифтов добавляются по стыкам створок.'));
 let bays=[];
 try{bays=upperLayout(s).bays}catch(e){box.append(el('p',e.message))}
 for(let i=0;i<Math.max(bays.length,u.shelfCounts?.length??0);i++){
  const title=bays[i]?'Полки · секция '+(i+1)+' · '+mm(bays[i].width)+' мм':'Лишняя секция '+(i+1)+' · уберите полки';
  select(ui,box,title,Array.from({length:9},(_,j)=>[j,String(j)]),u.shelfCounts?.[i]??0,v=>{
   const counts=Array.from({length:Math.max(i+1,u.shelfCounts?.length??0)},(_,j)=>u.shelfCounts?.[j]??0);
   counts[i]=Number(v);
   clearUpperLevels(u,i);
   while(counts.length&&!counts.at(-1))counts.pop();
   if(counts.length)u.shelfCounts=counts;else delete u.shelfCounts;
  });
  if(!bays[i]||!u.shelfCounts?.[i])continue;
  const levels=upperShelfLevels(u,i),details=el('details');
  details.append(el('summary','Высоты полок · секция '+(i+1)),el('small','От верха дна антресоли до низа полки. На чертеже тяните полку вверх или вниз. При изменении количества полки секции снова распределятся равномерно.'));
  levels.forEach((value,j)=>{
   const label='Секция '+(i+1)+' · полка '+(j+1)+' от дна, мм';
   const input=number(ui,details,label,levels,j,40,1406);
   input.dataset.upperLevel=i+'-'+j;
   input.oninput=()=>{levels[j]=input.valueAsNumber;(u.shelfHeights??={})[i]=levels.slice();ui.changed();};
  });
  const reset=el('button','Распределить полки поровну');reset.type='button';
  reset.onclick=()=>{clearUpperLevels(u,i);ui.changed(true);};details.append(reset);box.append(details);
 }
 upperRodControls(ui,box,u,bays);
}

export function resizeBodyEdge(fields,edge,value,roomHeight=5000){
 const next=structuredClone(fields);
 prepareHeightFields(next);
 if(!Number.isInteger(value))throw Error('Для размера нужны целые миллиметры.');
 if(edge==='left'||edge==='right'){
  if(value<200||value>2400)throw Error('Ширина корпуса от 200 до 2400 мм.');
  next.overallWidth+=value-next.width;
 }else{
  if(next.surround?.upper?.heightLock==='body')throw Error('Высота корпуса зафиксирована в настройках антресоли.');
  if(value<200||value>3000)throw Error('Высота корпуса от 200 до 3000 мм.');
  if(edge==='bottom'){
   next.elevation=(next.elevation??0)+next.height-value;
   if(next.elevation<0)throw Error('Дно уже на полу. Для увеличения высоты потяните крышу вверх.');
  }else if(edge==='top')next.overallHeight+=value-next.height;
  else throw Error('Выберите боковину, дно или крышу.');
  if(next.overallHeight>roomHeight)throw Error('Верх шкафа выходит за потолок.');
 }
 updateBodySize(next);refitFrontWidths(next);wardrobeSpec(next);
 return next;
}

function wireUpperShelves(ui,root){
 const context=e=>{
  const hit=e.target.closest?.('[data-upper-drag]');
  if(!hit||ui.busy)return null;
  const [i,j]=hit.dataset.upperDrag.split('-').map(Number),fields=ui.fields,u=fields.surround?.upper;
  if(!u)return null;
  if(hit.dataset.upperPost!=null){
   const index=Number(hit.dataset.upperPost),start=u.postOffsets?.[index];
   if(start==null)return null;
   const clamp=v=>Math.round(v);
   const move=value=>{
    if(fields!==ui.fields||ui.busy||value===start)return;
    try{ui.fields=moveUpperPost(fields,index,value);ui.changed(true);}
    catch(error){ui.output.textContent=error.message;}
   };
   return {hit,start,clamp,move,horizontal:true};
  }
  if(hit.dataset.upperRod){
   const id=hit.dataset.upperRod,rod=u.rods?.find(r=>r.id===id);
   if(!rod||rod.lockHeight)return null;
   const room=upperRodRoom(fields,rod),limit=rodLimits(room,rod.article,'bottom'),base=fields.height+18;
   const start=(rod.anchor==='top'?room.high-rod.offset:room.low+rod.offset)-base;
   const clamp=v=>Math.max(room.low-base+limit.min,Math.min(room.low-base+limit.max,Math.round(v)));
   const move=value=>{
    if(fields!==ui.fields||ui.busy||value===start)return;
    try{ui.fields=moveUpperRod(fields,id,value);ui.changed(true);}catch(error){ui.output.textContent=error.message;}
   };
   return {hit,start,clamp,move};
  }
  const values=upperShelfLevels(u,i),start=values[j];
  if(start==null)return null;
  const min=j?values[j-1]+58:40,max=j+1<values.length?values[j+1]-58:u.height-94;
  const clamp=value=>Math.max(min,Math.min(max,Math.round(value)));
  const move=value=>{
   if(fields!==ui.fields||ui.busy||value===start)return;
   try{ui.fields=moveUpperShelf(fields,i,j,value);ui.changed(true);}
   catch(error){ui.output.textContent=error.message;}
  };
  return {hit,start,clamp,move};
 };
 root.addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  const ctx=context(e);if(!ctx)return;
  if(Boolean(ctx.horizontal)!==['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.ctrlKey||e.metaKey||e.isComposing)return;
  if(e.altKey){ui.output.textContent='Для деталей антресоли используйте целые миллиметры.';return;}
  const next=ctx.start+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*(e.shiftKey?10:1);
  if(ctx.clamp(next)!==next){ui.output.textContent='Для такого сдвига в антресоли не хватает места.';return;}
  ctx.move(next);
  root.querySelector('[data-upper-drag="'+ctx.hit.dataset.upperDrag+'"]')?.focus({preventScroll:true});
 },true);
 root.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const ctx=context(e);if(!ctx)return;
  const {hit,start,clamp,move,horizontal}=ctx,scale=Number(hit.dataset.scale),factor=hit.getScreenCTM()?.[horizontal?'a':'d']*scale;
  if(!(factor>0))return;
  e.preventDefault();e.stopImmediatePropagation();hit.setPointerCapture(e.pointerId);
  const note=el('small',start+' мм');note.setAttribute('role','status');root.parentElement.append(note);
  let value=start;
  const drag=ev=>{
   if(ev.pointerId!==e.pointerId)return;
   value=clamp(start+(horizontal?ev.clientX-e.clientX:e.clientY-ev.clientY)/factor);
   hit.setAttribute('transform','translate('+(horizontal?((value-start)*scale)+' 0':'0 '+((start-value)*scale))+')');
   note.textContent=horizontal?'Ось от левого края антресоли · '+value+' мм':(hit.dataset.upperRod?'Ось штанги':'Низ полки')+' от дна антресоли · '+value+' мм';
  };
  const end=ev=>{
   if(ev.pointerId!==e.pointerId)return;
   hit.removeEventListener('pointermove',drag);
   for(const event of ['pointerup','pointercancel','lostpointercapture'])hit.removeEventListener(event,end);
   hit.removeAttribute('transform');note.remove();
   if(ev.type==='pointerup')move(value);
  };
  hit.addEventListener('pointermove',drag);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])hit.addEventListener(event,end);
 },true);
}
export function wireBodySizing(ui){
 const root=ui.drawing;
 if(!root||root.dataset.bodySizing)return;
 root.dataset.bodySizing='1';
 wireUpperShelves(ui,root);
 const rear=e=>{
  const hit=e.target.closest?.('[data-back-choice-target]');
  if(!hit||ui.busy||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
  const select=ui.form.querySelector('[data-back-choice="'+hit.dataset.backChoiceTarget+'"]');
  if(!select)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(ui.diagramExpanded)ui.zoomDiagram(false);
  select.focus();try{select.showPicker?.();}catch{/* Keyboard selection remains available. */}
 };
 root.addEventListener('click',rear,true);root.addEventListener('keydown',rear,true);
 const horizontal=edge=>edge==='left'||edge==='right';
 const current=edge=>horizontal(edge)?ui.fields.width:ui.fields.height;
 const commit=(edge,value,anchor)=>{
  const max=ui.app?.adapter?.room?.height||5000;
  const propose=f=>resizeBodyEdge(f,edge,value,max);
  const widthAnchor=horizontal(edge)?anchor??(edge==='left'?'right':'left'):ui.widthAnchor;
  const check=next=>{
   if(ui.current?.metadata.row&&!ui.current.metadata.row.arranged&&ui.preparePlan){
    ui.preparePlan('update',wardrobeSpec(next),next,{...ui.materialOptions(),widthAnchor});
   }
  };
  const apply=next=>{
   check(next);
   if(horizontal(edge))ui.widthAnchor=widthAnchor;
   ui.fields=next;ui.changed(true);
  };
  const choices=lockAlternatives(ui.fields,propose,{width:horizontal(edge),body:true,check});
  if(showLockChoice(ui,(horizontal(edge)?'Ширина':'Высота')+' корпуса '+value+' мм несовместима с фиксацией',choices,{commit:apply}))return;
  apply(propose(ui.fields));
 };
 function manual(edge){
  root.parentElement.querySelector('[data-body-edit]')?.remove();
  const box=el('div'),fields=ui.fields,input=el('input'),label=el('label',horizontal(edge)?'Ширина корпуса, мм':'Высота корпуса, мм');
  box.className='partition-choice';box.dataset.bodyEdit=edge;
  Object.assign(input,{type:'number',step:1,min:200,max:horizontal(edge)?2400:3000,value:current(edge),required:true});
  label.append(input);box.append(label);
  let anchor=ui.widthAnchor??(edge==='left'?'right':'left');
  if(horizontal(edge)&&ui.current)ui.select(box,'Сохранить',[['left','Левый край'],['right','Правый край'],['center','Центр']],anchor,v=>{anchor=v;});
  const note=el('p'),ok=el('button','Применить'),cancel=el('button','Отмена');
  ok.type=cancel.type='button';
  ok.onclick=()=>{
   if(ui.busy||fields!==ui.fields){box.remove();return;}
   if(!input.reportValidity())return;
   try{commit(edge,input.valueAsNumber,anchor);box.remove();}catch(e){note.textContent=e.message;}
  };
  cancel.onclick=()=>box.remove();
  input.onkeydown=e=>{
   if(!['Escape','Enter'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();if(e.key==='Escape')box.remove();else ok.click();
  };
  const part=el('button','Глубина и отделка детали');part.type='button';
  part.onclick=()=>{
   if(ui.busy||fields!==ui.fields)return;
   box.remove();ui.step=0;ui.view='machining';ui.partKey=edge;ui.partFitOpen=edge;
   ui.showMachiningFronts=false;ui.cutDraft=null;ui.cutIndex=null;ui.render();
  };
  box.append(ok,cancel,part,note);root.parentElement.append(box);input.focus();input.select();
 }
 root.addEventListener('keydown',e=>{
  const hit=e.target.closest?.('[data-body-edge]');
  if(hit&&!ui.busy&&[' ','Enter'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();manual(hit.dataset.bodyEdge);}
  const panel=e.target.closest?.('[data-body-part]');
  if(!panel||ui.busy)return;
  const edge=panel.dataset.bodyDrag;
  if([' ','Enter'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();ui.pickShelf?.(e);return;
  }
  if(!edge||!(horizontal(edge)?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']).includes(e.key))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.ctrlKey||e.metaKey||e.isComposing)return;
  if(e.altKey){ui.output.textContent='Для габаритов корпуса используйте целые миллиметры.';return;}
  const sign=['left','top'].includes(edge)?-1:1,delta=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
  try{
   commit(edge,current(edge)+sign*delta*(e.shiftKey?10:1));
   root.querySelector('[data-body-drag="'+edge+'"]')?.focus({preventScroll:true});
  }catch(error){ui.description.textContent=error.message;ui.output.textContent=error.message;}
 },true);
 root.addEventListener('pointerdown',e=>{
  const hit=e.target.closest?.('[data-body-edge],[data-body-drag]');
  if(!hit||ui.busy||e.button!==0||e.isPrimary===false)return;
  const matrix=hit.getScreenCTM();if(!matrix)return;
  e.preventDefault();e.stopImmediatePropagation();
  const direct=hit.hasAttribute('data-body-drag'),edge=hit.dataset.bodyEdge??hit.dataset.bodyDrag;
  const x=horizontal(edge),start=x?e.clientX:e.clientY,owner=direct?hit:root;
  const scale=Math.hypot(matrix.a,matrix.b),k=scale*Number(hit.dataset.scale),initial=current(edge);
  const sign=['left','top'].includes(edge)?-1:1;
  const id=e.pointerId,previous=ui.description.textContent;
  let moved=false,value=initial;
  const move=p=>{
   if(p.pointerId!==id)return;
   const d=(x?p.clientX:p.clientY)-start;
   if(!moved&&Math.abs(d)<3)return;
   moved=true;value=Math.round(initial+sign*d/k);
   hit.setAttribute('transform','translate('+(x?d/scale:0)+' '+(x?0:d/scale)+')');
   if(!direct)hit.querySelector('text').textContent=value;
   ui.description.textContent=(x?'Ширина':'Высота')+' корпуса · '+value+' мм';
  };
  const finish=p=>{
   if(p.pointerId!==id)return;
   owner.removeEventListener('pointermove',move);
   for(const event of ['pointerup','pointercancel','lostpointercapture'])owner.removeEventListener(event,finish);
   hit.removeAttribute('transform');if(!direct)hit.querySelector('text').textContent=initial;ui.description.textContent=previous;
   if(p.type!=='pointerup')return;
   if(!moved){if(!direct)manual(edge);return;}
   ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
   try{commit(edge,value);}catch(error){ui.description.textContent=error.message;ui.output.textContent=error.message;}
  };
  owner.setPointerCapture(id);owner.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])owner.addEventListener(event,finish);
 },true);
}
function wireSurroundDrag(ui){
 const root=ui.drawing;
 if(!root||root.dataset.surroundDrag)return;
 root.dataset.surroundDrag='1';
 const choose=e=>{
  const control=e.target.closest?.('[data-trim-joint]');
  if(!control||ui.busy||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  chooseUpperJoint(ui.fields.surround,control.dataset.trimJoint);
  ui.changed(true);
 };
 root.addEventListener('click',choose,true);
 root.addEventListener('keydown',choose,true);
 root.addEventListener('pointerdown',event=>{
  const edge=event.target.closest?.('[data-surround-edge]');
  if(!edge||event.button!==0||ui.busy)return;
  const key=edge.dataset.surroundEdge,f=ui.fields,t=f.surround?.[key],up=key==='upper';
  if(!t||!up&&t.kind!=='filler')return;
  const locked=up&&t.heightLock==='upper';
  const svg=edge.ownerSVGElement,transform=svg.getScreenCTM();
  const scale=Number(edge.dataset.scale)*(transform?Math.hypot(transform.a,transform.b):svg.getBoundingClientRect().width/svg.viewBox.baseVal.width);
  if(!scale)return;
  event.preventDefault();event.stopPropagation();
  const prop=up?'height':'width',before=t[prop],total=f.overallHeight,id=event.pointerId;
  const point=up?event.clientY:event.clientX,previous=ui.description.textContent;
  let proposed=before;
  const move=e=>{
   if(e.pointerId!==id)return;
   const delta=((up?e.clientY:e.clientX)-point)*(key==='right'?-1:1)/scale;
   proposed=Math.min(up?1500:1200,Math.max(up?150:t.lap?58:40,Math.round(before+delta)));
   if(locked){
    edge.setAttribute('transform','translate(0 '+((proposed-before)*Number(edge.dataset.scale))+')');
    ui.description.textContent='Антресоль · '+proposed+' мм. Высота зафиксирована.';
    return;
   }
   t[prop]=proposed;
   if(up&&t.heightLock==='body')f.overallHeight=total+t.height-before;
   ui.changed();
  };
  const finish=e=>{
   if(e.pointerId!==id)return;
   root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',finish);root.removeEventListener('pointercancel',finish);
   if(locked){
    edge.removeAttribute('transform');ui.description.textContent=previous;
    if(e.type!=='pointerup'||ui.busy||ui.fields!==f||proposed===before)return;
    ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
    if(!showLockChoice(ui,'Высота антресоли зафиксирована. Общая высота останется прежней',lockedUpperChoices(f,proposed))){
     ui.output.textContent='Высота антресоли '+proposed+' мм не подходит для текущего наполнения или размеров корпуса. Размеры сохранены.';
    }
    return;
   }
   if(e.type==='pointercancel'){t[prop]=before;f.overallHeight=total;}
   ui.changed(true);
  };
  root.setPointerCapture(id);root.addEventListener('pointermove',move);root.addEventListener('pointerup',finish);root.addEventListener('pointercancel',finish);
 },true);
}

