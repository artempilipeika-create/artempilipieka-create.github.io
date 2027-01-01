import {availableRows,checkRail,railSetting} from './hardware-fit.mjs';
import {showLockChoice} from './wardrobe-lock-choice.mjs';
import {branchDrawerColumns} from './wardrobe-partition.mjs';
import {checkedBank,transferDrawerSettings,copyBoxOptions} from './wardrobe-bank-move.mjs';
import {drawerGuide,guideCode,withGuide,customGuides,railDescription} from './drawer-guides.mjs';
import {wireBankMoves,bankMoveDialog} from './wardrobe-bank-drag.mjs';
import {snapPartField,divideParts,onHalfMm} from './part-size.mjs';
import {cellSlot,openingSlot,columnSlots,splitAt,sectionOf,levelOf,openingBase,returnSide,bankColumn,branchLayout,branchSlot,sectionWidths} from './wardrobe-layout.mjs';
import {nicheOpenings,nicheSlot,trimBanks,mmText,coverClearance,frontEdgeGap,prepareDrawerCovers} from './wardrobe-niches.mjs';
import {wardrobeSpec,automaticSwingPads,searchQuestionnaireMaterials} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {verifyOpening} from './cabinet-openings.mjs';
import {footHeight,deferredFootLift} from './plinth-options.mjs';
import {insertShelves,keysAfterInsertion,cellGeometry,setClearHeight} from './wardrobe-cells.mjs';
import {planRods,sameRodCell} from './wardrobe-rods.mjs';
import {fittingCatalogue,planFitting,isFittedRod} from './wardrobe-fittings.mjs';
import {edgeLabels} from './panel-machining.mjs';
import {blankEdgeCode} from './furniture-core.mjs';
import {drawerWallRoles,drawerWallThickness,minDrawerWall} from './wardrobe-drawers.mjs';

import joinery from './prime-drawer-joinery.json' with {type:'json'};

const drawerExecutions=[['internal','Внутренние · вкладные фасады'],['external','Наружные фасады']];
const el=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node;};
function action(text,fn){
 const b=el('button',text);b.type='button';b.onclick=fn;return b;
}
function millimetres(parent,title,value,commit,{min=0,max=5000,step=1,refreshFields=false,onFinish=false}={}){
 const label=el('label',title),input=el('input');
 input.type='number';input.step=String(step);input.min=String(min);input.max=String(max);
 input.value=value??'';input.setAttribute('aria-label',title);
 const read=()=>input.value===''?null:input.valueAsNumber;
 function apply(finish){
   if(finish&&step===.5)snapPartField(input);
   if(!input.validity.valid)return;
   const fieldset=input.closest('.assistant-fields');
   commit(read(),finish);
   if(finish&&fieldset&&!input.isConnected){
     const next=[...fieldset.querySelectorAll('input')].find(node=>node.getAttribute('aria-label')===title);
     next?.focus({preventScroll:true});
   }
 }
 input.oninput=()=>{if(!onFinish)apply(refreshFields);};
 if(step===.5){
   input.title='Шаг 0,5 мм';
   input.onchange=()=>{if((snapPartField(input)||onFinish)&&input.isConnected)apply(true);};
 }
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(step===.5)snapPartField(input);if(input.reportValidity())apply(true);}};
 label.append(input);parent.append(label);return input;
}
export function selectShelf(ui,section,index){
 ui.activeSection=section;ui.gapIndex=index;ui.levelIndex=index;ui.interior='shelf';ui.shelfScopes[section]=String(index);ui.step=2;ui.view='sections';ui.render();
 ui.form.querySelector('[data-clear-gap]')?.focus({preventScroll:true});
}
function returnDrawing(parent,b,side){
 const {points,depth}=b.returnFixings[side],left=side==='left',width=left?b.spacerL:b.spacerR;
 const title='Г-образная проставка '+(left?'слева':'справа')+' · '+width+' мм';
 const figure=el('figure');figure.style.margin='10px 0';figure.dataset.returnDrawing=side;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 360 296');svg.setAttribute('role','img');
 svg.setAttribute('aria-label',title+'. Вид сверху и разрез вдоль опоры. Два конфирмата сверху и два снизу, торцы планки свободны.');
 svg.style.cssText='display:block;width:100%;max-width:480px;background:#f5f8f5;border-radius:8px';
 const shape=(tag,attrs,text)=>{
  const node=document.createElementNS(svg.namespaceURI,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  if(text)node.textContent=text;
  svg.append(node);
 };
 const mirror=(x,w=0)=>left?x:176-x-w;
 const rect=(x,y,w,h,fill)=>shape('rect',{x:mirror(x,w),y,width:w,height:h,fill,stroke:'#36564b','stroke-width':.8});
 const label=(x,y,text,fill='#24493d')=>shape('text',{x,y,fill,'font-size':11,'font-family':'system-ui'},text);
 // Local detail, enlarged perpendicular to the guide. Front is below.
 const end=40+Math.max(34,Math.min(72,width*.88));
 rect(25,12,15,99,'#d7e1da');
 rect(end-15,12,15,60,'#85b59e');
 rect(end,18,8,50,'#b0b9bf');
 rect(end+9,13,44,59,'#ebeee9');
 rect(40,72,end-40,15,'#edc279');
 rect(end+2,72,51,15,'#fff');
 if(b.coupeReturn){
  rect(13,107,end-36,14,'#fff');
  rect(end-23,104,16,20,'#9babb0');
 }else{
  rect(24,111,15,29,'#fff');
  rect(40,95,16,19,'#9babb0');
  shape('circle',{cx:mirror(48),cy:110,r:5,fill:'#fff',stroke:'#50717c'});
 }
 shape('path',{d:'M'+mirror(40)+' 91v4m0-2H'+mirror(end)+'m0-2v4',stroke:'#826330',fill:'none'});
 label(180,23,b.coupeReturn?'Вид сверху · купе':'Вид сверху · дверь 90°');
 label(180,45,'Планка '+width+' × 18 мм','#805510');
 label(180,63,'Опора '+depth+' × 18 мм');
 label(180,81,'Высота '+mmText(b.span)+' мм');
 label(180,99,'Отступ от корпуса '+b.inset+' мм');
 label(180,125,b.railSpan==null?'Направляющая '+b.rail.length+' мм':'По глубине '+b.railSpan+' мм');
 const vertical=points.filter(p=>p.vertical),across=points.filter(p=>!p.vertical&&!p.post);
 const front=points.filter(p=>!p.vertical&&p.post);
 const lower=vertical.some(p=>p.throughBottom)?'дно':'нижнюю полку';
 // Section from the drawer bay. Mirror the front edge with the hinge side.
 shape('path',{d:'M12 148H348',stroke:'#c8d6cc'});
 rect(22,169,132,9,'#d7e1da');
 rect(22,268,132,9,'#d7e1da');
 rect(34,178,10,90,'#edc279');
 rect(44,178,100,90,'#cbe1d6');
 for(const p of vertical){
  const x=mirror(44+100*p.fromFront/depth),top=p.fromBase>0,y=top?169:277;
  shape('path',{transform:'translate('+x+' '+y+') scale(1 '+(top?1:-1)+')',
   d:'M-3 0H3L1.5 3V20L0 23L-1.5 20V3Z M0 -14V-3M-3 -7L0 -3L3 -7',
   fill:'#50717c',stroke:'#254e43','stroke-width':1.2,'data-return-bolt':top?'top':'bottom'});
 }
 for(const p of front){
  const y=268-90*p.fromBase/b.span,cam=p.kind==='cam';
  shape('path',{d:'M'+mirror(38)+' '+y+'H'+mirror(cam?54:50),stroke:cam?'#4e596b':'#98631c',
   'stroke-width':cam?1.6:2.5,'data-return-pair':p.kind});
  if(cam)shape('circle',{cx:mirror(54),cy:y,r:2.8,fill:'#fff',stroke:'#4e596b'});
 }
 label(180,168,'Разрез вдоль опоры');
 label(180,188,'2 конфирмата сверху');
 label(180,204,'2 конфирмата снизу');
 label(180,228,'Стык с планкой');
 label(180,245,'2 эксцентрика');
 label(180,261,'2 шканта','#805510');
 label(180,282,'За опорой '+mmText(b.clearDepth-depth)+' мм');
 figure.append(el('strong',title),svg);parent.append(figure);
 const heights=a=>a.map(p=>p.fromBase).sort((a,b)=>a-b).map(mmText).join(' и ');
 const pairs=rows=>'эксцентрики на '+heights(rows.filter(p=>p.kind==='cam'))+' мм, шканты на '+heights(rows.filter(p=>p.kind==='dowel'))+' мм';
 const fixing=across.some(p=>p.kind==='cam')?pairs(across):'два конфирмата на '+heights(across)+' мм';
 parent.append(el('p','От низа планки до осей крепежа. К боковине — '+fixing+'. В передний торец опоры — '+pairs(front)+'.'));
 for(const high of [false,true]){
  const end=vertical.filter(p=>(p.fromBase>0)===high);
  parent.append(el('p',(high?'Сверху через полку':'Снизу через '+lower)+' — два конфирмата в опору, '+
   end.map(p=>p.fromFront).sort((a,b)=>a-b).map(mmText).join(' и ')+' мм от её переднего торца.'));
 }
}

function spacerDrawing(parent,bank,side){
 const depth=bank.supportDepth?.[side]??bank.rail.length,height=bank.span,scale=Math.min(232/depth,118/height);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const points=[[0,0],[depth,0]];
 for(const [lo,hi,cut=60] of bank.cuts?.[side]??[])points.push([depth,lo],[depth-cut,lo],[depth-cut,hi],[depth,hi]);
 points.push([depth,height],[0,height]);
 const polygon=document.createElementNS(svg.namespaceURI,'polygon');
 polygon.setAttribute('points',points.map(([z,y])=>[4+z*scale,4+(height-y)*scale].join(',')).join(' '));
 polygon.setAttribute('fill','#e6dcc9');polygon.setAttribute('stroke','#495b54');
 svg.setAttribute('viewBox','0 0 '+(8+depth*scale)+' '+(8+height*scale));svg.setAttribute('width',String(Math.ceil(8+scale*depth)));
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Проставка, вид сбоку. Передний торец справа.');svg.append(polygon);parent.append(svg);
}
function lengthLock(ui,box,name,length,current,choices,commit){
 const options=[...new Set([...choices,...(length?[length]:[])])].sort((a,b)=>a-b);
 ui.select(box,name,[['auto','Авто'+(!length&&current?' · '+current+' мм':'')],...options.map(n=>[String(n),n+' мм'])],
  length??'auto',value=>commit(value==='auto'?null:Number(value)));
 const lock=action(length?'🔒 Снять фиксацию '+length+' мм':'🔓 Зафиксировать '+(current?current+' мм':'длину'),()=>commit(length?null:current));
 lock.disabled=!length&&!current;lock.setAttribute('aria-pressed',String(!!length));box.append(lock);
}
function railControls(ui,box,bank,set,slot){
 const concealed=bank.railFamily==='concealed';
 const current=ui.previewBuilt?.drawerBanks?.[slot];
 const first=bank.faces.findIndex(f=>!f.system&&!f.guide);
 if(customGuides(bank))box.append(el('small','Настройки блока применяются к деревянным коробам с выбором «Как у блока». Индивидуальные направляющие сохраняются.'));
 const rails=availableRows([['ball','Шариковые'],['concealed','Скрытый монтаж · PRIME by AKS']],concealed?'concealed':'ball',
  family=>checkRail(ui.fields,slot,family),box);
 ui.select(box,'Направляющие',rails,concealed?'concealed':'ball',value=>set(railSetting(bank,value)));
 if(!ui.fields.kitchenModel&&ui.drawerPicker){
  const decor=el('details');
  decor.append(el('summary','Материал коробов 18 мм'+(ui.fields.thickness===18&&ui.drawerInheritsBody?' · В цвет корпуса':'')));
  ui.drawerPicker(decor);box.append(decor);
 }
 if(bank.layout&&!ui.fields.kitchenModel){
  lengthLock(ui,box,'Длина направляющих короба',bank.railLength,customGuides(bank)?current?.faces[first]?.rail?.length:current?.rail?.length,
   concealed?[300,350,400,450,500,550]:[250,300,350,400,450,500,550,600],value=>{
    const next={...bank};
    if(value)next.railLength=value;else delete next.railLength;
    set(next);
   });
  box.append(el('small','Отсчёт от переднего края. При изменении глубины зафиксированная длина сохраняется.'));
 }
 if(!concealed)return;
 const openings=availableRows([['soft','Рукой · с доводчиком'],['push','Нажатием · Push to open']],bank.opening??'soft',
  opening=>checkRail(ui.fields,slot,'concealed',opening),box);
 ui.select(box,'Открывание шуфляд',openings,bank.opening??'soft',value=>set(railSetting(bank,'concealed',value)));
 ui.select(box,'Крепление фасада',[['cam','Боковины и дно · эксцентрик + шкант'],['plank','Передняя планка · 3 шурупа, снизу эксцентрик + шкант']],bank.faceFixing??'cam',value=>set({...bank,faceFixing:value}));
}
function legacyControls(ui,parent,section){
 const fields=ui.fields;
 const box=el('fieldset');box.append(el('legend','Шуфляды'));parent.append(box);
 const banks=trimBanks(fields.drawerBanks??[],fields.sections);
 let bank=banks[nicheSlot(section,0)];
 box.append(action('Рассчитать по выбранной нише',()=>installBank(ui,section,bank.shelvesBelow??0,{...bank,shelvesBelow:undefined,kind:bank.kind,layout:'equal',gap:3,faces:bank.faces.map(face=>({...face,height:null}))},true)));
 function update(value,finished=true){
   bank=value;banks[nicheSlot(section,0)]=value;fields.drawerBanks=banks;ui.changed();
   if(finished)ui.render();
 }
 if(!bank){box.append(action('Добавить шуфляды',()=>update({kind:'internal',faces:[{height:197}]})));return;}
 railControls(ui,box,bank,update,nicheSlot(section,0));
 ui.select(box,'Исполнение шуфляд',ui.fields.coupeMS161?drawerExecutions.slice(0,1):drawerExecutions,bank.kind,value=>update({...bank,kind:value}));
 millimetres(box,bank.kind==='internal'?'От верха дна шкафа до низа блока, мм':'Подъём блока от низа корпуса, мм',bank.bottomOffset??0,(n,finished)=>{
   if(n!=null)update({...bank,bottomOffset:n},finished);
 },{max:3000,refreshFields:true});
 if((bank.bottomOffset||bank.shelvesBelow)&&fields.sectionShelves[section]){
   ui.select(box,'Полок под блоком',Array.from({length:fields.sectionShelves[section]+1},(_,i)=>[i,String(i)]),bank.shelvesBelow??0,
     value=>update({...bank,shelvesBelow:Number(value)}));
 }
 function count(n,finished=true){
   if(!Number.isInteger(n)||n<1||n>24)return;
   update({...bank,faces:Array.from({length:n},(_,i)=>bank.faces[i]??{height:bank.faces.at(-1)?.height??197})},finished);
 }
 millimetres(box,'Количество шуфляд',bank.faces.length,count,{min:1,max:24,refreshFields:true});
 box.append(action('− Шуфляда',()=>count(bank.faces.length-1)),action('+ Шуфляда',()=>count(bank.faces.length+1)));
 const equal=bank.faces.every(f=>f.height!=null&&f.height===bank.faces[0].height);
 const every=millimetres(box,'Одинаковая высота всех фасадов, мм',equal?bank.faces[0].height:null,(n,finished)=>{
  if(n!=null)update({...bank,height:undefined,faces:bank.faces.map(f=>({...f,height:n}))},finished);
 },{min:100,max:3000,step:.5});every.placeholder='Задать всем';
 box.append(el('p','Фасады пронумерованы снизу вверх. Между фасадами 3 мм.'));
 if(bank.faces.some(f=>f.height==null))millimetres(box,'Общая высота блока с зазорами, мм',bank.height,(n,finished)=>{if(n!=null)update({...bank,height:n},finished);},{min:103,max:3000});
 bank.faces.forEach((face,j)=>{
   const row=el('fieldset');row.append(el('legend','Фасад '+(j+1)));box.append(row);
   function replace(changes,finished){update({...bank,faces:bank.faces.map((f,k)=>k===j?{...f,...changes}:f)},finished);}
   millimetres(row,'Высота фасада '+(j+1)+', мм',face.height,(n,finished)=>{if(n!=null)replace({height:n},finished);},{min:100,max:3000,step:.5});
   const width=millimetres(row,'Ширина фасада '+(j+1)+', мм',face.width,(n,finished)=>{
    const next={...bank.faces[j]};if(n==null)delete next.width;else next.width=n;
    update({...bank,faces:bank.faces.map((f,k)=>k===j?next:f)},finished);
   },{min:40,max:1200,step:.5});width.placeholder='По проёму';
   if(face.height!=null)row.append(action('Этот фасад по остатку',()=>{
     const heights=ui.previewBuilt?.drawerBanks?.[nicheSlot(section,0)]?.faces;
     const total=bank.height??bank.faces.reduce((sum,f)=>sum+(f.height??197)+3,0);
     update({...bank,height:total,faces:bank.faces.map((f,k)=>({...f,height:k===j?null:f.height??heights?.[k]?.height??197}))});
   }));
 });
 hardwareDetails(box,ui.previewBuilt?.drawerBanks?.[nicheSlot(section,0)]);
 box.append(action('Убрать блок шуфляд',()=>update(null)));
}

function hardwareDetails(box,current){
 if(current){
   const panel=el('details');panel.append(el('summary','Детали фурнитуры'));box.append(panel);box=panel;
   const {rail}=current,hidden=rail.family==='concealed',push=rail.opening==='push';
   if(current.railSpan!=null){
    box.append(el('strong','Комплекты снизу вверх'));
    for(const [j,row] of current.faces.entries()){
     const title=row.metal?row.metal.product.name+' · '+drawerLengthLabel(row.metal):railDescription(row.rail);
     box.append(el('p','Шуфляда '+(j+1)+' · '+title));
    }
    box.append(el('small','На фото ниже показана серия первой деревянной шуфляды.'));
   }
   const fit=current.faces[0]?.metal;
   if(fit&&current.faces.every(face=>face.metal?.system===fit.system)){
    const {bottom,rear,front}=fit.kit.boards,shelf=fit.product.shelf;
    const wall=shelf?front:rear;
    box.append(el('p',fit.product.name+' · '+drawerLengthLabel(fit)),
     el('p',(shelf?'Полка ':'Дно ')+(current.mountWidth-bottom.deduction)+' × '+bottom.d+' × '+bottom.h+
       (shelf?' мм · передняя планка ':' мм · задняя стенка ')+(current.mountWidth-wall.deduction)+' × '+wall.h+' × '+wall.d+' мм.'));
    if(fit.product.innerBoard)box.append(el('p','Внутренняя панель '+(current.mountWidth-front.deduction)+' × '+front.h+' × 16 мм. Размер с кромкой 1 мм по периметру.'));
    box.append(el('p',shelf?'Комплектация одной полки':'Комплектация одной шуфляды'));
    for(const part of fit.kit.hardware){
     const length=part.cutDeduction!=null?' · в размер '+(current.mountWidth-part.cutDeduction)+' мм':'';
     box.append(el('p',part.name+' · '+part.article+length+' · '+kitPartCount(fit,part,current.mountWidth)+(part.unit==='set'?' компл.':' шт.')));
    }
   }else{
    const sample=hidden?(push?'113663':'113647'):'114797',size=hidden?450:500;
    const title=hidden?'PRIME by AKS · скрытый монтаж · '+(push?'Push to open':'с доводчиком'):'PRIME by AKS · шариковые Soft Close';
    const photo=el('figure'),img=el('img');img.src='/account/planner/hardware-photos/'+sample+'.webp';img.alt=title+' · '+size+' мм · арт. '+sample;img.width=160;img.height=94;img.style.objectFit='contain';
    if(hidden){
     const link=el('a');link.href=rail.photoSource??'';link.target='_blank';link.rel='noopener noreferrer';
     if(link.href&&rail.photoSource){link.append(img);photo.append(link);}
    }
    photo.append(...(img.parentElement?[]:[img]),el('figcaption',title+' · '+rail.length+' мм · арт. '+rail.article+(rail.length===size?'':' (на фото '+size+' мм, арт. '+sample+')')));box.append(photo);
    box.append(el('p',hidden?'Короб '+(current.mountWidth-13)+' мм · боковины и дно ЛДСП 18 мм · боковой зазор 6,5 мм.':'Короб '+(current.mountWidth-27)+' мм · зазор по 13,5 мм на сторону.'));
     }
   if(current.returnFixings){
    if(current.railSpan==null&&current.railBeforeHinges&&current.railBeforeHinges!==rail.length)
     box.append(el('p','Из-за петель направляющая '+current.railBeforeHinges+' мм заменена на '+rail.length+' мм той же серии.'));
    box.append(el('strong','Сборка Г-образной проставки'),
     el('p','Сначала закрепите планку на боковине. Верх и низ планки оставьте свободными. Заведите опору за штоки, сдвиньте к боковине и потяните на себя. Затяните эксцентрики со стороны шуфляд.'),
     el('p','Вкрутите по два конфирмата сверху и снизу до установки направляющих. Оставьте доступ под дном до установки шкафа на цоколь. Если за опорой мало места для обхода штоков, собирайте узел до монтажа задней стенки.'));
   }else if(current.hingeDepthFit)box.append(el('p','Блок утоплен на '+current.hingeSetback+' мм для прохода петель.'+
    (current.railBeforeHinges!=null&&current.railBeforeHinges!==rail.length?' Направляющая '+current.railBeforeHinges+' мм заменена на '+rail.length+' мм той же серии.':'')));
   else if(current.hingeSetback)box.append(el('p','Зазор от закрытой двери до фасадов шуфляд — 5 мм для прохода чашки петли.'));
   if(hidden)box.append(el('p','Задние эксцентрики затягиваются с тыльной стороны. На каждый задний угол ставится один эксцентрик со шкантом, с высоты стенки '+joinery.twoVerticalPairsFrom+' мм — два эксцентрика со шкантом посередине, с '+joinery.secondRearDowelFrom+' мм — два эксцентрика и два шканта. Дно крепится к фасаду на эксцентрик со шкантом в обоих исполнениях.'));
   for(const [side,has] of [['left',current.spacerL],['right',current.spacerR]]){
     if(!has)continue;
     if(current.returnFixings?.[side]){
       returnDrawing(box,current,side);
       continue;
     }
     if(has===50){
       box.append(el('p','Проставка '+(side==='left'?'слева':'справа')+' · 50 мм. Лицевая и задняя планки, опора 18 мм на всю длину направляющей. Саморезы AKS 5×30, арт. 12867, через стойку в планки и через планки в опору.'));
       continue;
     }
     spacerDrawing(box,current,side);
     const axes=current.hingeAxes?.[side]??[];
     if(axes.length)box.append(el('p','Оси петель от низа '+(side==='left'?'левой':'правой')+' проставки, мм — '+axes.map(mmText).join(', ')+'.'));
     const slots=current.cuts?.[side]??[];
     const layers=has>18?' ('+(has/18)+' × 18 мм)':'';
     box.append(el('p','Проставка '+(side==='left'?'слева':'справа')+' · '+has+' мм'+layers+' · '+(slots.length?'вырезы под петли '+slots.map(([lo,hi,depth=60])=>mmText(hi-lo)+' × '+depth+' мм').join(', '):'прямая')+'. Шуруп 5×30, сквозное Ø5 мм в каждом слое и намётка Ø5 × 1 мм в соседней плите. Общая глубина 19 мм.'));
   }
   if(current.hingeWarning)box.append(el('p',current.hingeWarning));
   if(current.internal&&!current.spacerL&&!current.spacerR)box.append(el('p','Направляющие крепятся прямо к стойкам.'));
 }
}

export function selectNiche(ui,section,level){
 ui.activeSection=section;ui.nicheIndex=level;ui.interior='drawer';ui.step=2;ui.view='sections';ui.render();
 ui.form.querySelector('[data-niche-count], [data-add-bank]')?.focus({preventScroll:true});
}

function freezeShelves(fields,section,built){
 const panels=built?.parts?.filter(p=>p.key.startsWith('shelf-'+section+'-'));
 const footCorrection=deferredFootLift(fields);
 const openings=nicheOpenings(built?{...fields,shelfLevels:undefined}:fields,section);
 fields.shelfLevels=fields.sectionShelves.map((n,i)=>Array.from({length:n},(_,j)=>fields.shelfLevels?.[i]?.[j]??null));
 const floor=(fields.elevation??0)+footHeight(fields);
 fields.shelfLevels[section]=fields.shelfLevels[section].map((entry,i)=>({
   mode:'floor',mm:panels?.[i]?panels[i].item.elevation_mm+footCorrection:entry?.mode==='floor'?entry.mm:openings[i].top+floor
 }));
}

function coverForDrawers(f,section,level,requiredFaces,kind,occupied,rise,room=nicheOpenings(f,section)[level]){
 const height=room.top-room.bottom,thickness=f.thickness;
 const minFaceSpace=requiredFaces*100+(requiredFaces-1)*(kind==='internal'?30:3)+(kind==='internal'?coverClearance+frontEdgeGap:3);
 let limit=room.top-60;
 for(const r of occupied.rods)limit=Math.min(limit,r.y+r.product.bounds[0]);
 for(const v of occupied.fittings){
   if(v.p.mount==='bottom')throw Error('Внизу этой ниши установлена гладильная доска. Перенесите её или выберите другую нишу.');
   limit=Math.min(limit,v.box[0][1]);
 }
 const min=Math.ceil(minFaceSpace+rise),max=Math.floor(limit-thickness-room.bottom);
 if(max<min)throw Error('Для установки под полкой требуется '+Math.ceil(minFaceSpace)+' мм в свету. Доступно '+Math.max(0,max-rise)+' мм. Выберите другую нишу, уменьшите количество шуфляд или поднимите наполнение.');
 const target=Math.round((height-thickness)/2);
 const belowHardware=occupied.rods.length||occupied.fittings.length;
 return Math.min(max,Math.max(min,belowHardware?Math.min(target,630+rise):target));
}


export function resizeDrawerFace(fields,slot,index,height,mode){
 const f=structuredClone(fields),current=checkedBank(f).drawerBanks[slot],bank=f.drawerBanks[slot];
 if(!bank?.layout||!current?.faces[index]||!onHalfMm(height)||height<100||height>3000)throw Error('Введите высоту фасада от 100 до 3000 мм с шагом 0,5 мм.');
 const sizes=current.faces.map(v=>v.height),delta=height-sizes[index],n=sizes.length;
 if(!delta)return f;
 if(mode==='block'){
  if(!Number.isInteger(delta))throw Error('Полка перемещается на целые миллиметры. Измените высоту на целое число мм.');
  const section=sectionOf(slot),level=levelOf(slot),cell={section,level};
  if(bank.columnOpening!=null)Object.assign(cell,{column:bankColumn(slot),opening:bank.columnOpening});
  const data=cellGeometry(f,cell);
  setClearHeight(f,cell,data.sizes[data.index]+delta);
 }else if(mode==='others'&&n>1){
  const shares=divideParts(Math.abs(delta),n-1);
  for(let i=0;i<n;i++)if(i!==index)sizes[i]-=Math.sign(delta)*shares.shift();
 }else{
  const other=index+(mode==='above'?1:mode==='below'?-1:n);
  if(sizes[other]==null)throw Error('Нет соседней шуфляды с этой стороны.');
  sizes[other]-=delta;
 }
 sizes[index]=height;
 if(sizes.some(n=>n<100))throw Error('Оставьте не менее 100 мм на каждый фасад. Выберите другой способ перерасчёта.');
 bank.layout='manual';
 const remainder=n===1?0:index===n-1?0:n-1;
 bank.faces.forEach((v,j)=>{v.height=j===remainder?null:sizes[j];});
 const result=checkedBank(f).drawerBanks[slot];
 if(result.faces.some((face,i)=>face.height!==sizes[i]))throw Error('Размер ограничен полками. Проверьте высоту ниши.');
 return f;
}

export function swapDrawerFaces(fields,slot,i,j,sourceKeys=null){
 const f=structuredClone(fields),faces=f.drawerBanks[slot].faces;
 if(!faces[i]||!faces[j])throw Error('Выберите две шуфляды одного блока.');
 [faces[i],faces[j]]=[faces[j],faces[i]];
 const prefix=k=>'drawer-'+slot+'-'+k+'-',a=prefix(i),b=prefix(j);
 const remap=key=>key.startsWith(a)?b+key.slice(a.length):key.startsWith(b)?a+key.slice(b.length):key;
 for(const name of ['lighting','machining','cutouts','partFits'])if(f[name])
  f[name]=Object.fromEntries(Object.entries(f[name]).map(([k,v])=>[remap(k),v]));
 if(f.handleGroups?.drawers?.manual)f.handleGroups.drawers.manual=f.handleGroups.drawers.manual.map(remap);
 checkedBank(f);
 return {fields:f,keys:sourceKeys?new Map([...sourceKeys].map(([k,v])=>[remap(k),v])):sourceKeys};
}

export function setDrawerReveals(fields,slot,{left,right,top,bottom,gap},all=false){
 const f=structuredClone(fields),source=f.drawerBanks[slot];
 if(!source?.layout)throw Error('Выберите блок в нише.');
 for(const [j,bank] of f.drawerBanks.entries()){
  if(!bank?.layout||!all&&slot!==j)continue;
  const perimeter={};
  for(const [key,value] of Object.entries({left,right,top,bottom}))if(value!=null)perimeter[key]=value;
  if(Object.keys(perimeter).length)bank.perimeter=perimeter;
  else delete bank.perimeter;
  if(gap!=null)bank.gap=gap;
  else if(all)bank.gap=source.gap;
  for(const [i,face] of bank.faces.entries()){
   if(gap!=null)delete face.gapAfter;
   else if(all&&j!==slot){
    if(i<source.faces.length-1&&source.faces[i].gapAfter!=null)face.gapAfter=source.faces[i].gapAfter;
    else delete face.gapAfter;
   }
  }
 }
 checkedBank(f);return f;
}

function drawerSizeActions(ui,parent,slot,built,bank){
 if(!built)return;
 const resize=el('details'),note=el('p');
 resize.append(el('summary','Изменить высоту с перерасчётом'));
 const selected={index:0,mode:''};
 const choose=el('div'),fields=el('div');
 function render(){
  const i=selected.index,options=[];
  if(i<bank.faces.length-1)options.push(['above','Изменить соседнюю сверху']);
  if(i>0)options.push(['below','Изменить соседнюю снизу']);
  if(bank.faces.length>2)options.push(['others','Распределить разницу поровну между остальными']);
  options.push(['block','Изменить высоту блока вместе с полкой']);
  selected.mode=options[0][0];fields.replaceChildren();
  const input=millimetres(fields,'Новая высота фасада, мм',built.faces[i].height,()=>{},{min:100,max:3000,step:.5});input.required=true;
  ui.select(fields,'Как пересчитать',options,selected.mode,v=>{selected.mode=v;});
  fields.append(action('Пересчитать высоты',()=>{
   if(!input.reportValidity())return;
   try{ui.fields=resizeDrawerFace(ui.fields,slot,i,input.valueAsNumber,selected.mode);ui.changed(true);}
   catch(e){note.textContent=e.message;}
  }));
 }
 ui.select(choose,'Фасад снизу',built.faces.map((p,i)=>[String(i),(i+1)+' · '+mmText(p.height)+' мм']),'0',v=>{selected.index=Number(v);render();});
 render();resize.append(choose,fields,note);parent.append(resize);
 const panel=el('details'),feedback=el('p'),inputs={};
 panel.append(el('summary','Зазоры блока и всего шкафа'),el('small','Пустое поле оставляет стандартный зазор. Для одинакового зазора между всеми фасадами заполните последнее поле.'));
 for(const [k,label] of [['left','Слева'],['right','Справа'],['top','Сверху'],['bottom','Снизу'],['gap','Одинаковый между фасадами']]){
  const item=millimetres(panel,label+', мм',bank.perimeter?.[k],()=>{},{min:0,max:k==='gap'?3000:100,step:.5});
  item.placeholder=k==='gap'?'По рядам':k==='top'&&bank.kind==='internal'?'30':'1,5';inputs[k]=item;
 }
 const apply=all=>{
  if(Object.values(inputs).some(p=>!p.reportValidity()))return;
  try{
   const values=Object.fromEntries(Object.entries(inputs).map(([k,p])=>[k,p.value===''?null:p.valueAsNumber]));
   ui.fields=setDrawerReveals(ui.fields,slot,values,all);ui.changed(true);
  }catch(e){feedback.textContent=e.message;}
 };
 panel.append(action('Применить к блоку',()=>apply(false)),action('Применить ко всем блокам в нишах',()=>apply(true)),feedback);
 parent.append(panel);
}
export function changeDrawerGuide(fields,slot,index,guide){
 const draft=structuredClone(fields),bank=draft.drawerBanks?.[slot],face=bank?.faces?.[index];
 if(!face||!bank.layout||face.system||face.dryer)throw Error('Выберите деревянную шуфляду в нише.');
 if(guide)face.guide=structuredClone(guide);else delete face.guide;
 if(face.floorGroove&&drawerGuide(bank,index).railFamily==='concealed')
  throw Error('Для PRIME требуется штатное дно ЛДСП 18 мм. Верните накладное дно ЛХДФ в настройках этой шуфляды перед сменой системы.');
 const resolved=drawerGuide(bank,index),concealed=resolved.railFamily==='concealed';
 if((face.rearStock||face.wood16||face.floorStock)&&concealed)
  throw Error('Для PRIME верните стенки 16 мм и дно к штатным толщинам.');
 if(face.panels?.bottom&&face.panels.bottom.thickness!==(concealed?18:3))
  throw Error('Для дна вручную выбран материал другой толщины. Сначала верните настройки дна по умолчанию или оставьте прежние направляющие.');
 if(face.panels?.front&&concealed&&resolved.faceFixing!=='plank')
  throw Error('У передней стенки есть ручные настройки. Выберите переднюю планку или верните материал и кромку стенки по умолчанию.');
 checkedBank(draft);
 return draft;
}
function individualRails(ui,container,slot,index,bank,built){
 const face=bank.faces[index],guide=drawerGuide(bank,index),n=index+1;
 const current=built?.faces[index]?.rail??built?.rail;
 const control=el('div'),status=el('div');
 control.dataset.guideRow=String(index);status.setAttribute('role','status');
 const set=value=>{
  ui.fields=value;ui.drawerDetailSlot=slot;ui.changed(true);
 };
 function choose(next){
  try{set(changeDrawerGuide(ui.fields,slot,index,next));}
  catch(error){
   const snapshot=ui.fields;
   ui.drawerDetailSlot=slot;
   ui.render();ui.output.textContent=error.message;
   const row=ui.form.querySelector('[data-guide-row="'+index+'"]');
   if(!row)return;
   const box=el('fieldset');box.dataset.guideConflict='';
   box.append(el('legend','Шуфляда '+n+' · выбор не применён'),el('p',error.message));
   const offer=(title,g)=>{
    try{
     changeDrawerGuide(snapshot,slot,index,g);
     box.append(action(title,()=>{if(ui.fields===snapshot&&!ui.busy)choose(g);else box.remove();}));
    }catch{}
   };
   if(next?.railLength!=null){
    const automatic={...next};delete automatic.railLength;
    offer('Для этой шуфляды подобрать длину автоматически',automatic);
   }
   if(face.guide)offer('Применить направляющие блока',undefined);
   const keep=action('Оставить как было',()=>{box.remove();ui.output.textContent='';});
   box.append(keep);row.append(box);keep.focus({preventScroll:true});box.scrollIntoView({block:'nearest'});
  }
 }
 ui.select(control,'Направляющие шуфляды '+n,[['inherit','Как у блока'],['ball','Шариковые Soft Close'],
  ['soft','Скрытые PRIME · доводчик'],['push','Скрытые PRIME · Push to open']],face.guide?guideCode(guide):'inherit',
  code=>choose(withGuide(code,guide)));
 if(face.guide){
  const concealed=guide.railFamily==='concealed';
  lengthLock(ui,control,'Длина направляющих шуфляды '+n,guide.railLength,current?.length,
   concealed?[300,350,400,450,500,550]:[250,300,350,400,450,500,550,600],value=>{
    const next={...guide};if(value)next.railLength=value;else delete next.railLength;choose(next);
   });
  if(concealed)ui.select(control,'Крепление фасада шуфляды '+n,[['cam','Эксцентрик + шкант'],['plank','Передняя планка и шурупы']],
   guide.faceFixing,value=>choose({...guide,faceFixing:value}));
 }
 const hidden=guide.railFamily==='concealed';
 const walls=face.wood16?'Слева, справа, спереди и сзади · '+drawerWallRoles.map(k=>drawerWallThickness(face,k)).join(' / ')+' мм':face.rearStock?'Задняя стенка 16 мм, остальные 18 мм':'Стенки 18 мм';
 const structure=hidden?'Боковины, стенки и дно ЛДСП 18 мм.':walls+(face.floorStock?', дно ХДФ 4 мм в пазу.':face.floorGroove?', дно ЛХДФ 3 мм в пазу.':', накладное дно ЛХДФ 3 мм.');
 status.append(el('small',railDescription(current)+(current?' · ':'')+structure));
 control.append(status);container.append(control);
}
export function drawerBoardControls(ui,container,slot,i,bank){
 const face=bank.faces[i],prefix='drawer-'+slot+'-'+i+'-',label='Шуфляда '+(i+1);
 const panel=el('details'),status=el('p');
 panel.open=ui.drawerBoardDetail===prefix;
 panel.ontoggle=()=>{if(panel.isConnected){if(panel.open)ui.drawerBoardDetail=prefix;else if(ui.drawerBoardDetail===prefix)delete ui.drawerBoardDetail;}};
 panel.append(el('summary','Дно, материалы и кромление короба'),status);container.append(panel);
 const apply=change=>{
  try{
   const draft=structuredClone(ui.fields);
   change(draft.drawerBanks[slot].faces[i]);checkedBank(draft);
   ui.drawerBoardDetail=prefix;ui.drawerDetailSlot=slot;ui.fields=draft;ui.changed(true);
  }catch(e){status.textContent=e.message;ui.output.textContent=e.message;}
 };
 if(!face.system&&drawerGuide(bank,i).railFamily!=='concealed'||face.floorGroove){
  const groove=face.floorGroove,group=el('fieldset'),values={};
  const floor=face.floorStock??3;
  group.append(el('legend',face.floorStock?'Дно ХДФ 4 мм в пазу':groove?'Дно ЛХДФ 3 мм в пазу':'Накладное дно ЛХДФ 3 мм'));
  const sketch=document.createElementNS('http://www.w3.org/2000/svg','svg');
  sketch.setAttribute('viewBox','0 0 280 60');sketch.setAttribute('width','100%');
  sketch.setAttribute('role','img');sketch.setAttribute('aria-label','Разрез боковины с накладным дном слева и дном в пазу справа');
  sketch.innerHTML='<g fill="#e0c498" stroke="#60492d"><path d="M22 4h23v32H22Z"/><path d="M162 4h23v13h-8v6h8v13h-23Z"/></g><g fill="#385e58"><rect x="25" y="36" width="82" height="4"/><rect x="178" y="19" width="77" height="4"/></g><g fill="currentColor" font-size="11"><text x="21" y="54">Накладное</text><text x="162" y="54">В пазу</text></g>';
  group.append(sketch,el('small','Пазы в четырёх стенках. Отступ от низа стенки. Проверьте монтажный зазор до дна каждого паза.'));
  for(const [key,text,min,max] of [['width','Ширина',floor,16],['depth','Глубина',2,minDrawerWall(face)-1],['offset','Отступ',1,14]]){
   values[key]=millimetres(group,text+' паза, мм',groove?.[key],()=>{},{min,max});
  }
  values.clearance=millimetres(group,'Монтажный зазор, мм',groove?.clearance??1,()=>{},{min:0,max:16});
  const report=el('small'),profile=document.createElementNS('http://www.w3.org/2000/svg','svg');
  report.setAttribute('role','status');
  profile.setAttribute('viewBox','0 0 280 72');profile.setAttribute('width','100%');
  profile.setAttribute('role','img');profile.setAttribute('aria-label','Разрез паза в задней стенке и посадка дна');
  group.append(profile,report);
  const preview=()=>{
   const {width,offset,depth,clearance}=Object.fromEntries(Object.entries(values).map(([k,input])=>[k,input.valueAsNumber]));
   profile.replaceChildren();profile.style.display='none';
   if(Object.values(values).some(item=>item.value===''||!item.validity.valid)){
    report.textContent='Укажите ширину, глубину, отступ и зазор. Максимальная глубина '+values.depth.max+' мм.';return false;
   }
   if(width+offset>17||clearance>=depth){
    report.textContent=width+offset>17?'Сумма отступа и ширины до 17 мм под направляющей.':'Зазор должен быть меньше глубины паза.';return false;
   }
   const rear=face.rearStock??18,x=10+rear*3,y=65-offset*3;
   profile.style.display='';
   profile.innerHTML='<path fill="#e0c498" stroke="#60492d" d="M10 3H'+x+'V'+(y-width*3)+'h-'+depth*3+'v'+width*3+'h'+depth*3+'V65H10Z"/>'+
    '<rect x="'+(x-(depth-clearance)*3)+'" y="'+(y-floor*3)+'" width="95" height="'+floor*3+'" fill="#385e58"/>'+
    '<g fill="currentColor" font-size="11"><text x="164" y="21">Стенка '+rear+' мм</text><text x="164" y="39">Паз '+width+' × '+depth+' мм</text><text x="164" y="57">Отступ '+offset+' мм</text></g>';
   const side=ui.previewBuilt?.parts?.find(p=>p.key===prefix+'side-left')?.item;
   const back=ui.previewBuilt?.parts?.find(p=>p.key===prefix+'rear')?.item;
   const seat=depth-clearance;
   report.textContent='Дно заходит в паз на '+seat+' мм.'+(side&&back?' Раскрой '+(floor===4?'ХДФ ':'ЛХДФ ')+(back.width+2*seat)+' × '+(side.depth-drawerWallThickness(face,'front')-rear+2*seat)+' × '+floor+' мм.':'');
   return true;
  };
  group.addEventListener('input',preview);preview();
  group.append(action(groove?'Изменить размеры пазов':'Установить дно в паз',()=>{
   if(!preview()){status.textContent=report.textContent;return;}
   apply(row=>{row.floorGroove=Object.fromEntries(Object.entries(values).map(([k,item])=>[k,item.valueAsNumber]));});
  }));
  if(face.floorStock)group.append(el('small','Для накладного дна сначала верните толщину 3 мм в настройках дна.'));
  else if(groove)group.append(action('Вернуть накладное дно',()=>apply(row=>{delete row.floorGroove;})));
  panel.append(group);
 }
 const similar=bank.faces.flatMap((v,j)=>j!==i&&v.system===face.system?[j]:[]);
 const options=[['guide','Направляющие, длина и крепление фасада'],['floorGroove','Паз дна и монтажный зазор'],['box','Высота короба и отступы'],['panels','Выбранные материалы и кромление']].filter(([key])=>face[key]);
 if(similar.length&&options.length){
  const repeat=el('details'),checks=[];
  repeat.append(el('summary','Повторить параметры этого короба'),el('small','Отмеченные настройки заменят прежние. Размеры фасадов и ручки сохранятся.'));
  for(const [key,title] of options){
   const label=el('label',title),check=el('input');check.type='checkbox';check.checked=options.length===1;
   checks.push([key,check]);label.prepend(check);repeat.append(label);
  }
  let target=String(similar[0]);
  const list=similar.map(j=>[String(j),'Шуфляда '+(j+1)+' снизу']);
  if(similar.length>1)list.push(['all','Все остальные с таким же коробом']);
  ui.select(repeat,'Куда перенести настройки короба '+(i+1),list,target,v=>{target=v;});
  repeat.append(action('Скопировать выбранные параметры',()=>{
   try{
    const targets=target==='all'?similar:[Number(target)];
    const selected=checks.filter(([,check])=>check.checked).map(([key])=>key);
    ui.fields=copyBoxOptions(ui.fields,slot,i,targets,selected);
    ui.drawerBoardDetail=prefix;ui.drawerDetailSlot=slot;ui.changed(true);
    ui.output.textContent='Обновлены короба шуфляд снизу · '+targets.map(j=>j+1).join(', ')+'.';
   }catch(error){status.textContent=error.message;ui.output.textContent=error.message;}
  }));
  panel.append(repeat);
 }
 const choices=[['sides','Боковины','side-left'],['side-left','Левая боковина','side-left'],['side-right','Правая боковина','side-right'],['front','Передняя стенка','front'],['rear','Задняя стенка','rear'],['bottom','Дно','bottom']];
 const wood=!face.system&&!face.dryer&&bank.layout&&drawerGuide(bank,i).railFamily!=='concealed';
 const names={sides:'боковин',front:'передней стенки',rear:'задней стенки','side-left':'левой боковины','side-right':'правой боковины',bottom:'дна'};
 if(wood){
  const [l,r,f,b]=drawerWallRoles.map(k=>drawerWallThickness(face,k));
  const scheme=document.createElementNS('http://www.w3.org/2000/svg','svg');
  scheme.setAttribute('viewBox','0 0 280 115');scheme.setAttribute('width','100%');
  scheme.setAttribute('role','img');scheme.setAttribute('aria-label','Короб сверху. Слева '+l+', справа '+r+', спереди '+f+', сзади '+b+' мм');
  scheme.innerHTML='<g stroke="#60492d" fill="#e0c498">'+
    '<rect x="44" y="21" width="'+l+'" height="72"/><rect x="'+(236-r)+'" y="21" width="'+r+'" height="72"/>'+
    '<rect x="'+(44+l)+'" y="21" width="'+(192-l-r)+'" height="'+b+'"/><rect x="'+(44+l)+'" y="'+(93-f)+'" width="'+(192-l-r)+'" height="'+f+'"/></g>'+
    '<g fill="currentColor" text-anchor="middle" font-size="12"><text x="140" y="15">Сзади '+b+' мм</text>'+
    '<text x="140" y="109">Спереди '+f+' мм</text><text x="23" y="61">'+l+'</text><text x="257" y="61">'+r+'</text>'+
    '<text x="140" y="61">Дно '+(face.floorStock??3)+' мм</text></g>';
  panel.append(scheme);
 }
 for(const [role,title,key] of choices){
  const item=ui.previewBuilt?.parts?.find(p=>p.key===prefix+key)?.item;
  if(!item)continue;
  const thickness=role==='sides'?drawerWallThickness(face,'sides'):item.blank_thickness_mm,stored=face.panels?.[role];
  const setting=stored?.thickness===thickness?stored:{thickness};
  const detail=el('details'),results=el('div'),fields=el('div'),input=el('input');
  const old=ui.current?.items?.find(it=>it.item_id===ui.sourceKeys?.get(prefix+key));
  const individual=role.startsWith('side-'),paired=role==='sides'&&(face.panels?.['side-left']||face.panels?.['side-right']);
  const material=setting.material??(individual?face.panels?.sides?.material:null)??(paired?null:(!ui.materialChanged?.drawer&&!ui.materialChanged?.body&&old?.blank_thickness_mm===thickness?old.body_variant_id:null)??item.body_variant_id);
  const chosen=material&&ui.app?.bridge?.material?.(material);
  detail.append(el('summary',title+' · '+thickness+' мм'),el('small',chosen?.name??(setting.material?'Выбран свой материал':'По настройкам шкафа')));
  if(stored&&setting!==stored)detail.append(el('small','Предыдущий выбор сохранён для толщины '+stored.thickness+' мм.'));
  if(paired)detail.append(el('small','Индивидуальные материалы и кромки боковин имеют приоритет над парной настройкой.'));
  if(individual)detail.append(el('small','Без личного выбора применяются настройки пары боковин.'));
  const rear=role==='rear'&&wood,thinFloor=wood&&role==='bottom'&&!!face.floorGroove;
  const variable=wood&&(role!=='bottom'||thinFloor);
  const update=value=>apply(row=>{
   if(rear){
    if(value.thickness===16)row.rearStock=16;
    else delete row.rearStock;
   }
   row.panels={...row.panels};
   if(value.material||value.edges)row.panels[role]=value;
   else delete row.panels[role];
   if(thinFloor){
    if(value.thickness===4&&value.material)row.floorStock=4;else delete row.floorStock;
   }
   if(wood&&!rear&&role!=='bottom'){
    if(role==='sides')for(const side of ['side-left','side-right']){
     const current=row.panels[side];
     if(current&&!current.material)current.thickness=value.thickness;
    }
    if(['side-left','side-right','front','sides'].some(k=>row.panels[k]?.thickness===16))row.wood16=true;
    else delete row.wood16;
   }
   if(!Object.keys(row.panels).length)delete row.panels;
  });
  input.type='search';input.placeholder='Артикул или название';input.setAttribute('aria-label',label+' · '+title+' · материал');
  let serial=0,stock=thickness;
  if(variable){
   ui.select(detail,label+' · толщина '+names[role],thinFloor?[['3','3 мм'],['4','4 мм']]:[['18','18 мм'],['16','16 мм']],String(thickness),v=>{
    ++serial;stock=Number(v);results.textContent=stock===thickness?'':'Выберите материал '+stock+' мм для изменения толщины.';
   });
   detail.append(el('small',thinFloor?'Для ХДФ 4 мм нужен паз шириной от 4 мм. Толщина изменится после выбора материала.':'Толщина меняется после выбора материала. Наружные размеры короба и оси направляющих сохраняются.'));
  }
  const find=action('Найти материал',async()=>{
   const bridge=ui.app.bridge,token=++serial;
   results.textContent='Поиск…';
   try{
    const list=await searchQuestionnaireMaterials(bridge,input.value,stock);
    if(!detail.isConnected||token!==serial)return;
    results.textContent=list.length?'':'Материалы этой толщины по запросу не найдены.';
    for(const entry of list)results.append(action(entry.name+' · '+stock+' мм',()=>{
     if(!detail.isConnected||token!==serial)return;
     bridge.cacheMaterial(entry);update({...setting,thickness:stock,material:entry.variant_id});
    }));
   }catch{if(token===serial)results.textContent='Проверьте подключение к каталогу и повторите поиск.';}
  });
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();find.click();}};
  results.className='assistant-material-results';detail.append(input,find,results);
  if(setting.material)detail.append(action(thinFloor&&face.floorStock?'Вернуть дно 3 мм по умолчанию':variable&&thickness===16&&!individual?'Вернуть материал 18 мм по умолчанию':'Материал по умолчанию',()=>{
   const v={...setting};delete v.material;if(variable)v.thickness=thinFloor?3:individual?drawerWallThickness(face,'sides'):18;update(v);
  }));
  if(individual&&stored)detail.append(action('Вернуть настройки пары',()=>update({thickness})));
  if(thickness>=10){
   const required=blankEdgeCode(item,'0000'),code=paired?setting.edges??'0101':blankEdgeCode(item),checks=[];
   fields.append(el('small','Оклеить торцы'));
   for(const [j,k] of [1,0,2,3].entries()){
    const wrap=el('label',edgeLabels[item.blank_axis][k]),check=el('input');
    check.type='checkbox';check.checked=code[j]==='1';
    if(required[j]==='1'){check.checked=true;check.disabled=true;check.dataset.unavailable='true';}
    checks.push(check);wrap.prepend(check);fields.append(wrap);
   }
   fields.append(action('Применить кромку',()=>update({...setting,edges:checks.map(c=>Number(c.checked)).join('')})));
   if(setting.edges)fields.append(action('Кромка по умолчанию',()=>{const v={...setting};delete v.edges;update(v);}));
   detail.append(fields);
  }
  panel.append(detail);
 }
}

function prepareColumnBank(f,keys,cell,kind,count,heightMm=null,position='bottom'){
 const {section,level,column,opening}=cell,slot=cellSlot(f,cell);
 const {zone,sizes,index:selected}=cellGeometry(f,cell);
 let index=selected;
 if(!zone?.columns?.[column]||slot<0||!sizes[index])throw Error('Выберите проём между перегородками.');
 if(f.drawerBanks?.[slot])throw Error('В этом проёме уже установлен блок шуфляд.');
 if(zone.postStock)throw Error('Для шуфляд выберите перегородки ниши 18 мм.');
 if(zone.branches?.some(b=>b.parent==null&&b.column===column&&b.opening===selected))
  throw Error('Проём разделён вложенной перегородкой. Выберите свободный проём между полками.');
 const rods=(f.rods??[]).filter(r=>sameRodCell(r,cell)),fittings=(f.fittings??[]).filter(r=>sameRodCell(r,cell));
 if(rods.length||fittings.length){
   if(position!=='bottom'||fittings.some(v=>!isFittedRod(v)))throw Error('Проём занят. Переместите фурнитуру или выберите другой проём.');
   const room=cellGeometry(f,cell).rooms[index];
   const occupied={rods:planRods({...f,rods}),fittings:fittings.map(v=>planFitting(f,v))};
   heightMm??=coverForDrawers(f,section,level,count??1,kind,occupied,0,room);
   if(heightMm>=sizes[index])throw Error('Оставьте место для штанги над блоком.');
 }
 if(heightMm!=null){
   if(!Number.isInteger(heightMm)||heightMm<103||heightMm>3000)throw Error('Высота проёма под блок от 103 до 3000 мм.');
   const cap=index===sizes.length-1?f.thickness+60:0;
   const free=sizes[index]-heightMm;
   if(free<cap||free!==0&&free<f.thickness+60)throw Error('Для блока и новой полки недостаточно места. Доступно '+Math.max(0,sizes[index]-f.thickness-60)+' мм под блок. Оставьте высоту пустой для автоматического расчёта.');
   if(position==='top'&&free>cap){
    const gap=free-cap-f.thickness;
    if(gap<60)throw Error('Для установки под верхней полкой оставьте от 60 мм в свету под блоком.');
    insertShelves(f,cell,1,gap);keys=keysAfterInsertion(keys,cell,1);
    cell={...cell,opening:++index};
   }
   if(cellGeometry(f,cell).sizes[index]!==heightMm){
    insertShelves(f,cell,1,heightMm);keys=keysAfterInsertion(keys,cell,1);
   }
 }else if(index===sizes.length-1){
   const gap=Math.min(sizes[index]-f.thickness-60,Math.max((count??1)*130+2,Math.round((sizes[index]-f.thickness)/2)));
   insertShelves(f,cell,1,gap);keys=keysAfterInsertion(keys,cell,1);
 }
 const gap=kind==='internal'?30:3;
 const height=cellGeometry(f,cell).sizes[index];
 count??=Math.max(1,Math.min(3,Math.floor((height-2)/(100+gap))));
 if(count<1||count>24||!Number.isInteger(count))throw Error('Выберите от одной до 24 шуфляд.');
 const system=f.savedSystems?.[kind],banks=trimBanks(f.drawerBanks??[],f.sections);
 banks[slot]={kind,layout:'equal',gap,columnOpening:index,faces:Array.from({length:count},()=>({height:null,...(system?{system}:{})}))};
 if(kind==='internal'&&!f.coupeMS161&&!f.desk&&!f.dresser&&!f.kitchenModel)banks[slot].swingPads={};
 f.drawerBanks=trimBanks(banks,f.sections);
 const built=checkedBank(f);
 return {fields:f,keys,section,level,column,index,built};
}
function applyColumnBank(ui,{fields,keys,section,level,column,index}){
 ui.fields=fields;ui.sourceKeys=keys;ui.activeSection=section;ui.nicheIndex=level;ui.column=column;ui.gapIndex=index;ui.interior='drawer';ui.changed(true);
}
// A change of addresses must be a one-to-one relabelling before the drawer
// is added. In particular a shelf spanning two new columns must not silently
// move, change its drilling, or lose a personal decoration or light.
export function planBranchBank(source,request,sourceKeys){
 const {section,level,opening,count,height,position}=request;
 const before=checkedBank(structuredClone(source));
 const names=new Map(before.parts.map(p=>[p.key,p.key]));
 for(const key of sourceKeys?.keys()??[])names.set(key,key);
 const {fields,column,keys,released,keptWidth}=branchDrawerColumns(source,request,names);
 const after=checkedBank(fields);
 const previous=new Map(before.parts.map(p=>[p.key,p.item]));
 const oldId=id=>id&&id.slice(0,id.indexOf(':')+1)+keys.get(id.slice(id.indexOf(':')+1));
 const geometry=['x','z','elevation_mm','width','height','depth','blank_axis','blank_shelf',
    'blank_edge_code','blank_edge_thickness_mm','blank_grain','blank_cutouts','blank_machining'];
 const mismatch='Не удаётся сохранить положения и крепёж всех полок. Выберите другой проём или проверьте опорные полки.';
 for(const {key,item} of after.parts){
  const former=keys.get(key),old=previous.get(former);
  if(!old||geometry.some(k=>JSON.stringify(old[k])!==JSON.stringify(item[k])))throw Error(mismatch);
  for(const hand of ['left_id','right_id'])if(old.blank_binding?.[hand]!==oldId(item.blank_binding?.[hand]))throw Error(mismatch);
  previous.delete(former);
 }
 if(previous.size||keys.size!==names.size)throw Error(mismatch);
 const mapped=sourceKeys&&new Map([...keys].filter(([,old])=>sourceKeys.has(old)).map(([key,old])=>[key,sourceKeys.get(old)]));
 const result=prepareColumnBank(fields,mapped,{section,level,column,opening},'internal',count,height,position);
 for(const property of ['machining','lighting','cutouts','partFits'])for(const [key,value] of Object.entries(fields[property]??{}))
   if(value&&(!Array.isArray(value)||value.length)&&!result.built.spec[property]?.[key])
    throw Error('Размер несовместим с настройкой детали «'+key+'». Проверьте её перед установкой шуфляд.');
 return {...result,released,keptWidth};
}
export function installBank(ui,section,level,template,convert=false,kind=template?.kind??'internal',options={}){
 try{
   const f=structuredClone(ui.fields),cell={section,level},zone=splitAt(f,section,level);
   let slot=nicheSlot(section,level,zone?.kind==='drawers'?ui.column??0:0),keys=ui.sourceKeys;
   const first=nicheSlot(section,0);
   const legacy=f.drawerBanks?.[first]&&!f.drawerBanks[first].layout;
   if(legacy&&!convert)throw Error('Привяжите существующий блок целевой секции к нише перед копированием.');
   if(convert){freezeShelves(f,section,ui.previewBuilt);f.drawerBanks[first]=null;}
   if(options.column!=null)return applyColumnBank(ui,prepareColumnBank(f,keys,{section,level,column:options.column,opening:options.opening??0},kind,options.count,options.height,options.position));
   if(options.moveFrom!=null){
    if(f.drawerBanks?.[slot])throw Error('Для переноса выберите свободную нишу.');
    f.drawerBanks[options.moveFrom]=null;
   }
   if(zone?.kind==='shelves'){
     if(zone.columns.length>2)throw Error('Для шуфляд выберите нишу с одной перегородкой или без неё.');
     if(!options.pair||!emptyDivider(f,zone))throw Error('Выберите свободную нишу для блока шуфляд.');
     f.nicheSplits=f.nicheSplits.filter(z=>z!==zone);
   }
   const sameOpening=r=>r.section===section&&r.level===level;
   if(options.replaceContents){
     for(const key of ['rods','fittings']){
       if(f[key])f[key]=f[key].filter(v=>!sameOpening(v));
       if(!f[key]?.length)delete f[key];
     }
   }
   const occupied={rods:planRods({...f,rods:(f.rods??[]).filter(sameOpening)}),
     fittings:(f.fittings??[]).filter(sameOpening).map(v=>planFitting(f,v))};
   const upper=options.origin==='top',raised=options.origin==='offset';
   if(upper||raised){
     if(zone||f.drawerBanks?.[slot]||occupied.rods.length||occupied.fittings.length)throw Error('Для установки по высоте выберите свободную нишу.');
     if(!Number.isInteger(options.height)||options.height<103)throw Error('Задайте высоту блока, мм.');
     const roof=level===f.sectionShelves[section];
     const lower=upper?cellGeometry(f,cell).sizes[level]-f.thickness-options.height-(roof?60+f.thickness:0):options.offset;
     if(!Number.isInteger(lower)||lower<60)throw Error('Под новой полкой нужно оставить не менее 60 мм.');
     insertShelves(f,cell,1,lower);keys=keysAfterInsertion(keys,cell,1);
     cell.level=++level;slot=nicheSlot(section,level);
   }
   const insert=level===f.sectionShelves[section]||occupied.rods.length>0||occupied.fittings.length>0||options.height!=null&&!upper;
   const rise=level===0&&f.bottomFit==='none'?openingBase({...f,drawerBanks:{[first]:true}},section)-openingBase(f,section):0;
   if(insert){
     const gap=options.height!=null?options.height+rise:coverForDrawers(f,section,level,options.count??template?.faces.length??1,kind,occupied,rise);
     insertShelves(f,cell,1,gap);
   }
   if(rise)freezeShelves(f,section,insert?null:ui.previewBuilt);
   const opening=nicheOpenings(f,section)[level];
   const inside=kind==='internal',gap=inside?30:3;
   const usable=(inside?opening.top-opening.bottom-coverClearance-frontEdgeGap:opening.overlayTop-opening.overlayBottom-3);
   const capacity=Math.floor((usable-rise+gap)/(100+gap));
   const count=options.count??Math.max(1,Math.min(3,capacity));
   if(!template&&count>capacity)throw Error('Секция '+(section+1)+', ниша '+(level+1)+'. Для выбранных шуфляд мало высоты. Помещается '+Math.max(0,capacity)+'.');
   const banks=trimBanks(f.drawerBanks??[],f.sections);
   banks[slot]=template?structuredClone(template):{kind,layout:'equal',gap,faces:Array.from({length:count},()=>({height:null}))};
   if(!template&&inside&&!f.coupeMS161&&!f.desk&&!f.dresser&&!f.kitchenModel)banks[slot].swingPads={};
   const system=f.savedSystems?.[kind];
   if(!template&&system)for(const face of banks[slot].faces)face.system=system;
   delete banks[slot].height;delete banks[slot].bottomOffset;delete banks[slot].shelvesBelow;
   if(options.pair){
     f.nicheSplits.push({kind:'drawers',section,level,edge:'open',...(zone.leftWidth!=null?{leftWidth:zone.leftWidth}:{})});
     banks[nicheSlot(section,level,1)]=structuredClone(banks[slot]);
   }
   f.drawerBanks=trimBanks(banks,f.sections);
   if(insert)keys=keysAfterInsertion(keys,cell,1);
   const source=options.moveFrom??options.copyFrom;
   if(source!=null)keys=transferDrawerSettings(f,keys,insert&&sectionOf(source)===section&&levelOf(source)>level?
     nicheSlot(section,levelOf(source)+1):source,slot,options.moveFrom!=null);
   if(upper||raised||source!=null)checkedBank(f);
   else{
     const prepared=wardrobeSpec(f);
     f.sectionShelves=prepared.sectionShelves;f.shelfChoices=prepared.shelfChoices;f.shelfLevels=prepared.shelfLevels;f.drawerBanks=prepared.drawerBanks;
   }
   ui.sourceKeys=keys;
   ui.fields=f;ui.activeSection=section;ui.nicheIndex=level;ui.interior='drawer';ui.changed(true);
 }catch(e){
   if(ui.interior==='cell'){ui.interior='drawer';ui.render();}
   ui.output.textContent=e.message;
   const note=ui.form?.querySelector('[data-drawer-feedback]');if(note)note.textContent=e.message;
 }
}

function emptyDivider(f,zone){
 const prefix='niche-'+zone.section+'-'+zone.level+'-';
 return !zone.branches?.length&&!zone.postStock&&zone.columns.every(c=>c.gaps.length===1&&!c.locks?.length)&&
   ![...(f.rods??[]),...(f.fittings??[])].some(v=>v.section===zone.section&&v.level===zone.level)&&
   ![...Object.keys(f.machining??{}),...Object.keys(f.cutouts??{}),...Object.keys(f.lighting??{})].some(k=>k.startsWith(prefix)||k.startsWith('shelf-'+prefix));
}

function copyControls(ui,box,section,level){
 const f=ui.fields,options=[];
 for(let i=0;i<f.sections;i++)for(let n=0;n<=f.sectionShelves[i];n++){
   const slot=nicheSlot(i,n);
   if(splitAt(f,i,n)||i===section&&n===level)continue;
   options.push([slot,'Секция '+(i+1)+' · ниша '+(n+1)+(f.drawerBanks?.[slot]?' · занята':'')]);
 }
 if(!options.length)return;
 const group=el('details');group.append(el('summary',f.sections>1?'Скопировать в другую секцию':'Перенести или скопировать в другую нишу'));
 let target=options.find(([slot])=>levelOf(slot)===level)?.[0]??options[0][0];
 const go=action('',()=>installBank(ui,sectionOf(target),levelOf(target),f.drawerBanks[nicheSlot(section,level)],false,undefined,{copyFrom:nicheSlot(section,level)}));
 const move=action('Перенести блок',()=>installBank(ui,sectionOf(target),levelOf(target),f.drawerBanks[nicheSlot(section,level)],false,undefined,{moveFrom:nicheSlot(section,level)}));
 const caption=()=>{go.textContent=f.drawerBanks?.[target]?'Заменить шуфляды в выбранной нише':'Скопировать шуфляды';move.disabled=!!f.drawerBanks?.[target];};
 ui.select(group,'Куда скопировать',options,target,v=>{target=Number(v);caption();});
 caption();group.append(go,move);box.append(group);
}

import {drawerSystemCards,updateDrawerSystemFits} from './drawer-system-cards.mjs';
import {fitMetalDrawer,drawerLengthLabel,metalDrawerSystems,kitPartCount} from './workshop-drawer-kits.mjs';

function nicheDrawerFit(bank,system,guideLength){
 if(!bank)throw Error('Проверьте размеры ниши.');
 return fitMetalDrawer(system,{clearDepth:bank.clearDepth,mountWidth:bank.mountWidth,guideLength,
  facadeHeight:Math.min(...bank.faces.map(face=>face.height)),inside:bank.internal});
}

// Isolate a horizontal band using real fixed shelves and ordinary drawer
// banks. Every intermediate operation is performed on a disposable draft.
export function reshapeDrawerBand(fields,{section,level,column=0,index,mode,leftWidth=null},sourceKeys=null,releaseRow=false){
 const f=structuredClone(fields),zone=splitAt(f,section,level),wide=mode==='wide',single=mode==='single';
 const slot=(at,side=0)=>nicheSlot(section,at,side);
 const banks=[0,1].map(side=>f.drawerBanks?.[slot(level,side)]),picked=banks[column];
 if(!picked||!Number.isInteger(index)||!picked.faces[index]||!['wide','pair','left','right','single'].includes(mode)||
    (wide?zone?.kind!=='drawers':!!zone)||f.kitchenModel||f.dresser||f.desk)
  throw Error('Выберите шуфляду в обычном блоке шкафа.');
 if(!releaseRow&&(zone?.lockedLeft||zone?.lockedRight!=null))throw Error('Снимите фиксацию ширины этой перегородки.');
 const count=picked.faces.length;
 const cuts=Number(index>0)+Number(index<count-1);
 if(releaseRow&&cuts&&f.gapLocks?.[section]?.includes(level))
  f.gapLocks[section]=f.gapLocks[section].filter(i=>i!==level);
 if(f.bottomFit==='none'&&level===0&&(cuts||mode==='right'))throw Error('Для перестройки нижнего ряда без дна нужна отдельная опорная полка.');
 if(banks.some(b=>b&&(!b.layout||b.kind!==picked.kind||b.faces.length!==count||b.columnOpening!=null||
    wide&&b.faces.some(face=>face.width!=null))))throw Error('Нужны одинаковое число рядов, одинаковое исполнение и ширина по проёму. Ручные размеры сохранены.');
 if(wide&&banks[0]&&banks[1]&&banks[0].faces.slice(0,-1).some((face,i)=>
   (face.gapAfter??banks[0].gap)!==(banks[1].faces[i].gapAfter??banks[1].gap)))
  throw Error('Совместите зазоры между рядами левого и правого блоков.');
 const room=nicheOpenings(f,section)[level],usable=room.top-room.bottom-cuts*f.thickness;
 const manualSizes=banks.some(b=>b?.layout==='manual'||b?.perimeter)?checkedBank(structuredClone(f)).drawerBanks:null;
 const rows=manualSizes?.[slot(level,column)]?.faces,others=manualSizes?.[slot(level,1-column)]?.faces;
 if(others&&rows.some((v,i)=>v.height!==others[i].height||v.y!==others[i].y))
   throw Error('Совместите границы фасадов в соседних блоках перед объединением ряда.');
 const boundary=i=>rows?Math.round(usable*rows.slice(0,i).reduce((sum,v)=>sum+v.height,0)/rows.reduce((sum,v)=>sum+v.height,0)):Math.round(usable*i/count);
 const ranges=[[0,index],[index,index+1],[index+1,count]].filter(([a,b])=>b>a);
 const band=ranges.findIndex(([a])=>a===index),target=level+band;
 const divider='niche-'+section+'-'+level+'-divider';
 const originalSlots=[slot(level),slot(level,1)];
 const related=key=>key===divider||originalSlots.some(n=>key.startsWith('drawer-'+n+'-'));
 if(!wide&&leftWidth!=null&&(!Number.isInteger(leftWidth)||leftWidth<100))throw Error('Для левой колонки укажите целое число от 100 мм.');
 const detached=[],mapped=new Set();
 for(const name of ['lighting','machining','cutouts','partFits'])for(const [key,value] of Object.entries(f[name]??{})){
  if(!related(key))continue;
  detached.push({name,key,value});delete f[name][key];
 }
 function preserve(before,after){
  for(const {name,key,value} of detached)if(key.startsWith(before)){
   (f[name]??={})[after+key.slice(before.length)]=structuredClone(value);
   mapped.add(key);
  }
 }
 if(f.nichePanels?.some(p=>p.section===section&&p.level===level))
  throw Error('Перенесите дополнительную деталь из ниши перед изменением ряда.');
 if((f.rods??[]).concat(f.fittings??[]).some(v=>v.section===section&&v.level===level))
  throw Error('Перед перестройкой перенесите штангу или механизм из этой ниши.');
 if(zone)f.nicheSplits=f.nicheSplits.filter(z=>z!==zone);
 for(const n of originalSlots)if(f.drawerBanks[n])f.drawerBanks[n]=null;
 let keys=sourceKeys?new Map([...sourceKeys].filter(([key])=>!related(key))):null;
 const manual=f.handleGroups?.drawers?.manual;
 let handles=manual?new Map(manual.filter(key=>!related(key)).map(key=>[key,true])):null;
 for(let j=0;j<cuts;j++){
  const [a,b]=ranges[j],cell={section,level:level+j};
  const gap=boundary(b)-boundary(a);
  insertShelves(f,cell,1,gap);
  for(const p of f.nichePanels??[])if(p.section===section&&p.level>cell.level)p.level++;
  keys=keysAfterInsertion(keys,cell,1);
  handles=keysAfterInsertion(handles,cell,1);
 }
 for(const [j,[a,b]] of ranges.entries()){
  const at=level+j,chosen=j===band,paired=chosen?!wide&&!single:wide;
  if(paired){
   const split=chosen?{kind:'drawers',section,level:at,edge:'open'}:{...zone,level:at};
   if(chosen&&leftWidth!=null)split.leftWidth=leftWidth;
   if(chosen&&mode!=='pair')split.emptySide=mode==='left'?'right':'left';
   (f.nicheSplits??=[]).push(split);
   if(sourceKeys?.has(divider))keys.set('niche-'+section+'-'+at+'-divider',sourceKeys.get(divider));
  }
  for(const side of paired?[0,1]:[0]){
   if(chosen&&(mode==='left'&&side===1||mode==='right'&&side===0))continue;
   const from=chosen?column:side,old=banks[from];if(!old)continue;
   const next=structuredClone(old),to=slot(at,side);
   next.faces=next.faces.slice(a,b);
   if(next.layout==='manual'){
    const opening=nicheOpenings(f,section)[at],inside=next.kind==='internal';
    const span=inside?opening.top-opening.bottom:opening.overlayTop-opening.overlayBottom;
    const remaining=span-(next.perimeter?.top??(inside?30:1.5))-(next.perimeter?.bottom??1.5)-
      next.faces.slice(0,-1).reduce((sum,v)=>sum+(v.gapAfter??next.gap),0);
    const heights=rows.slice(a,b).map(v=>v.height),change=remaining-heights.reduce((s,n)=>s+n,0);
    const adjustment=divideParts(Math.abs(change),heights.length);
    for(const [k,face] of next.faces.entries()){
     const value=heights[k]+Math.sign(change)*adjustment[k];
     if(value<100)throw Error('После установки полок остаётся менее 100 мм на фасад. Увеличьте высоту ряда.');
     face.height=k===next.faces.length-1?null:value;
    }
   }
   preserve('drawer-'+slot(level,from)+'-spacer-','drawer-'+to+'-spacer-');
   for(const [key,value] of sourceKeys??[]){
    const prefix='drawer-'+slot(level,from)+'-spacer-';
    if(key.startsWith(prefix))keys.set('drawer-'+to+'-spacer-'+key.slice(prefix.length),value);
   }
   if(next.faces.every(p=>p.system)){delete next.railLength;delete next.railFamily;delete next.opening;delete next.faceFixing;}
   f.drawerBanks[to]=next;
   for(let k=a;k<b;k++){
    const oldPrefix='drawer-'+slot(level,from)+'-'+k+'-',newPrefix='drawer-'+to+'-'+(k-a)+'-';
    preserve(oldPrefix,newPrefix);
    for(const [key,value] of sourceKeys??[])if(key.startsWith(oldPrefix))keys.set(newPrefix+key.slice(oldPrefix.length),value);
    if(manual?.includes(oldPrefix+'face'))handles.set(newPrefix+'face',true);
   }
  }
 }
 if(detached.some(({key})=>!mapped.has(key)))throw Error('На удаляемой шуфляде или перегородке есть индивидуальная обработка или подсветка. Сначала перенесите её.');
 if(handles)f.handleGroups.drawers.manual=[...handles.keys()];
 if(!f.nicheSplits?.length)delete f.nicheSplits;
 f.drawerBanks=trimBanks(f.drawerBanks,f.sections);
 const spec=wardrobeSpec(f),built=buildCarcass(spec,{idPrefix:'resize-drawer'});
 if(built.drawerIssues.length)throw Error(built.drawerIssues[0]);
 verifyOpening(built);
 for(const key of ['drawerBanks','shelfChoices','shelfLevels','drawerFixing'])if(spec[key]!=null)f[key]=spec[key];
 return {fields:f,keys,level:target,column:mode==='right'?1:0,built};
}

// Removing a single divider segment may release a lock only for that row.
// The surviving upper and lower pieces inherit the original locked width.
export function drawerBandLockChoice(fields,request,keys){
 const {section,level,column=0}=request,zone=splitAt(fields,section,level);
 const bank=fields.drawerBanks?.[nicheSlot(section,level,column)];
 const changes=[];
 if(zone?.lockedLeft||zone?.lockedRight!=null)
  changes.push('Ширина '+(zone.lockedLeft?'слева '+zone.leftWidth:'справа '+zone.lockedRight)+' мм. В других рядах ширина останется зафиксированной');
 if(bank?.faces.length>1&&fields.gapLocks?.[section]?.includes(level))
  changes.push('Фиксация высоты ниши '+(level+1)+' в секции '+(section+1)+'. Между рядами появятся полки');
 if(!changes.length)return null;
 const result=reshapeDrawerBand(fields,request,keys,true);
 return {result,choice:{fields:result.fields,note:changes.join('. ')+'.',label:'Снять фиксацию для изменения ряда'}};
}

function resizeDrawerControls(ui,box,section,level,column,bank,shared){
 const panel=el('details');panel.dataset.drawerBandOptions='';panel.append(el('summary',shared?'Продлить шуфляду на всю ширину':'Разделить ряд шуфляд'));box.append(panel);
 const pending=ui.pendingDrawerBand;delete ui.pendingDrawerBand;
 let index=pending?.index??0,mode=shared?'wide':pending?.mode??'pair';
 let leftWidth=pending?.leftWidth??null;
 panel.open=!!pending;
 ui.select(panel,'Ряд снизу',bank.faces.map((_,i)=>[String(i),String(i+1)]),String(index),v=>{index=Number(v);});
 if(!shared)ui.select(panel,'Что оставить в выбранном ряду',[['pair','Две шуфляды'],['left','Шуфляда слева, ниша справа'],['right','Ниша слева, шуфляда справа']],mode,v=>{mode=v;});
 const width=!shared&&millimetres(panel,'Ширина левого проёма, мм',leftWidth,v=>{leftWidth=v;},{min:100});
 if(width)width.placeholder='Поровну';
 const note=el('p');note.setAttribute('role','status');
 const neighbor=shared&&ui.fields.drawerBanks?.[nicheSlot(section,level,1-column)];
 panel.append(el('small',(bank.faces.length>1?'Новые полки займут часть высоты. ':'')+'Фасады и короба пересчитаются.'+(neighbor?' Вторая шуфляда выбранного ряда будет удалена.':'')),note);
 const confirm=action('Применить изменение ряда',()=>{
  const apply=result=>{
   ui.fields=result.fields;ui.sourceKeys=result.keys;ui.nicheIndex=result.level;ui.column=result.column;
   ui.shelfScopes={};ui.shelfDrafts={};ui.changed(true);
  };
  try{
   if(width&&!width.reportValidity())return;
   const request={section,level,column,index,mode,leftWidth};
   const plan=drawerBandLockChoice(ui.fields,request,ui.sourceKeys);
   if(plan){
    showLockChoice(ui,'Изменение ряда '+(index+1)+' затронет фиксацию'+(neighbor?' и удалит соседнюю шуфляду этого ряда':''),[plan.choice],{host:panel,commit:()=>apply(plan.result)});
    return;
   }
   apply(reshapeDrawerBand(ui.fields,request,ui.sourceKeys));
  }catch(e){note.textContent=e.message;ui.output.textContent=e.message;}
 });
 panel.append(confirm);
}

// Drop opens a choice. Until the manager confirms, the paired drawer,
// current material assignments and source keys all remain untouched.
export function wireDrawerBand(ui){
 wireBankMoves(ui);
 const root=ui.drawing;
 function choose(node,delta,leftWidth=null){
  const slot=Number(node.dataset.drawerBand);
  ui.activeSection=sectionOf(slot);ui.nicheIndex=levelOf(slot);ui.column=bankColumn(slot);
  ui.interior='drawer';ui.pendingDrawerBand={index:Number(node.dataset.row),mode:delta<-3?'left':delta>3?'right':'pair',leftWidth};
  ui.render();
  ui.form.querySelector('[data-drawer-band-options]')?.scrollIntoView({block:'nearest'});
  ui.form.querySelector('[data-drawer-band-options] select')?.focus();
 }
 root.addEventListener('keydown',e=>{
  const node=e.target.closest?.('[data-drawer-band]');
  if(!node||ui.busy||!['Enter',' '].includes(e.key))return;
  e.preventDefault();e.stopPropagation();choose(node,0);
 });
 root.addEventListener('pointerdown',e=>{
  const node=e.target.closest?.('[data-drawer-band]');
  if(!node||ui.busy||e.button!==0)return;
  const matrix=node.parentNode.getScreenCTM();if(!matrix)return;
  e.preventDefault();e.stopPropagation();root.setPointerCapture(e.pointerId);
  const slot=Number(node.dataset.drawerBand),initial=ui.fields,inverse=matrix.inverse();
  const rows=[...node.ownerSVGElement.querySelectorAll('[data-drawer-band="'+slot+'"]')];
  const point=p=>new DOMPoint(p.clientX,p.clientY).matrixTransform(inverse);
  const vertical=p=>Math.abs(p.clientY-e.clientY)>Math.max(6,Math.abs(p.clientX-e.clientX));
  const hovered=p=>{
   const {x,y}=point(p);
   return rows.find(row=>{
    const [left,top,right,bottom]=row.dataset.rowBox.split(' ').map(Number);
    return x>=left&&x<=right&&y>=top&&y<=bottom;
   });
  };
  let mark;
  const move=p=>{
   if(p.pointerId!==e.pointerId)return;
   const delta=point(p),start=point(e),swap=vertical(p);
   node.setAttribute('transform',swap?'translate(0 '+(delta.y-start.y)+')':'translate('+(delta.x-start.x)+' 0)');
   mark?.removeAttribute('data-row-drop');mark=swap?hovered(p):null;
   if(mark&&mark!==node)mark.setAttribute('data-row-drop','');
  };
  const done=p=>{
   if(p.pointerId!==e.pointerId)return;
   root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',done);root.removeEventListener('pointercancel',done);
   root.removeEventListener('lostpointercapture',done);
   mark?.removeAttribute('data-row-drop');
   node.removeAttribute('transform');
   if(p.type==='pointerup'&&initial===ui.fields&&node.isConnected){
    if(vertical(p)){
     const target=hovered(p);
     if(!target||target===node)return;
     const from=Number(node.dataset.row),to=Number(target.dataset.row);
     try{
      const next=swapDrawerFaces(ui.fields,slot,from,to,ui.sourceKeys);
      ui.fields=next.fields;ui.sourceKeys=next.keys;ui.changed(true);
      ui.output.textContent='Шуфляды '+(from+1)+' и '+(to+1)+' поменялись местами.';
     }catch(error){ui.output.textContent=error.message;}
     return;
    }
    const dx=p.clientX-e.clientX;
    const width=Math.round((point(p).x-Number(node.dataset.left))/Number(node.dataset.scale)-9);
    choose(node,dx,Math.abs(dx)>3&&Number.isFinite(width)?Math.max(width,100):null);
   }
  };
  root.addEventListener('lostpointercapture',done);
  root.addEventListener('pointermove',move);root.addEventListener('pointerup',done);root.addEventListener('pointercancel',done);
 });
}

// Check the automatic sizes first. Retain every lock that still fits when
// the whole assembly is rebuilt, including its hinges and spacer depths.
export function depthGuidePlan(fields){
 const locks=[];
 for(const [slot,bank] of (fields.drawerBanks??[]).entries()){
  if(!bank?.layout)continue;
  const place='Секция '+(sectionOf(slot)+1)+' · ниша '+(levelOf(slot)+1)+(bank.columnOpening!=null?' · колонка '+(bankColumn(slot)+1)+' · проём '+(bank.columnOpening+1):'');
  if(bank.railLength!=null)locks.push({slot,index:null,key:'railLength',length:bank.railLength,title:place+' · блок'});
  for(const [index,face] of bank.faces.entries()){
   const length=face.guide?.railLength??face.guideLength;
   if(length!=null)locks.push({slot,index,key:face.guide?'railLength':'guideLength',length,title:place+' · шуфляда '+(index+1)});
  }
 }
 if(!locks.length)return null;
 const owner=(f,{slot,index,key})=>{
  const b=f.drawerBanks[slot];return index==null?b:key==='guideLength'?b.faces[index]:b.faces[index].guide;
 };
 const check=draft=>{try{return checkedBank(structuredClone(draft));}catch{return null;}};
 if(check(fields))return null;
 const draft=structuredClone(fields);
 for(const lock of locks)delete owner(draft,lock)[lock.key];
 let built=check(draft);
 if(!built)return null;
 const changes=[];
 for(const lock of locks){
  const setting=owner(draft,lock);
  setting[lock.key]=lock.length;
  const fitted=check(draft);
  if(fitted)built=fitted;
  else{delete setting[lock.key];changes.push(lock);}
 }
 if(!changes.length)return null;
 for(const change of changes){
  const bank=built.drawerBanks[change.slot],f=change.index==null?null:bank.faces[change.index];
  const rows=f?[f]:bank.faces.filter((_,i)=>!draft.drawerBanks[change.slot].faces[i].guide&&!draft.drawerBanks[change.slot].faces[i].system);
  change.result=[...new Set(rows.map(v=>v.metal?.kit?.length??v.rail?.length??bank.rail?.length).filter(Boolean))];
 }
 return {fields:draft,changes};
}

export function wireDepthGuideChoice(ui,input,wrap){
 if(!ui.fields.drawerBanks?.some(Boolean))return;
 let prior=ui.fields.depth,box;
 input.addEventListener('input',()=>box?.remove());
 input.addEventListener('change',()=>{
  if(!input.isConnected||!input.validity.valid||!Number.isInteger(input.valueAsNumber)||input.valueAsNumber!==ui.fields.depth)return;
  if(ui.previewBuilt){prior=ui.fields.depth;return;}
  const plan=depthGuidePlan(ui.fields);
  if(!plan)return;
  const stamp=JSON.stringify(ui.fields);
  const apply=next=>{
   if(!input.isConnected||ui.busy)return;
   if(stamp!==JSON.stringify(ui.fields)){box.remove();ui.output.textContent='Анкета изменилась. Проверьте глубину ещё раз.';return;}
   ui.fields=next;ui.changed(true);
  };
  box=el('fieldset');box.dataset.depthGuideChoice='';
  box.append(el('legend','Длина направляющих зафиксирована'),el('p','Для глубины '+ui.fields.depth+' мм возможен автоматический подбор. Замки пока сохранены.'));
  for(const c of plan.changes)box.append(el('p',c.title+' · '+c.length+' мм → '+(c.result.length?c.result.join(' / ')+' мм':'авто')));
  if(prior!==ui.fields.depth&&Number.isInteger(prior))
   box.append(action('Вернуть глубину '+prior+' мм и сохранить замки',()=>apply({...ui.fields,depth:prior})));
  box.append(action('Снять перечисленные замки и подобрать длину',()=>apply(plan.fields)));
  wrap.after(box);
 });
}

// A change of box can discard both a personal length and the block lock.
// Compare the previous and proposed forms before committing either of them.
export function drawerSystemLocks(bank,next){
 if(!next||!bank?.faces||next.faces.length!==bank.faces.length)return [];
 const lost=[];
 for(const [i,old] of bank.faces.entries()){
  const face=next.faces[i];
  if(old.system===face.system)continue;
  const length=old.guideLength??old.guide?.railLength;
  if(length!=null&&length!==(face.guideLength??face.guide?.railLength))
   lost.push('Шуфляда '+(i+1)+' снизу · '+length+' мм');
 }
 if(bank.railLength!=null&&next.railLength==null&&next.faces.some((face,i)=>face.system!==bank.faces[i].system))
  lost.push('Длина направляющих блока · '+bank.railLength+' мм');
 return lost;
}

function branchBankControls(ui,box,zone,column){
 const {section,level}=zone,source=ui.fields,preferred=ui.branchDrawerTarget;
 delete ui.branchDrawerTarget;
 const room=nicheOpenings(source,section)[level];
 const tree=branchLayout(zone,room,source.thickness,sectionWidths(source)[section]),targets=[];
 for(const {b,root} of tree.nodes)for(const side of [0,1]){
   const {w,rooms}=tree.cells.get(branchSlot(b.id,side));
   rooms.forEach(({bottom,top},opening)=>{
    if(zone.branches.some(p=>p.parent===b.id&&p.column===side&&p.opening===opening))return;
    const text='Ниша '+(b.id+1)+(side?' справа':' слева')+' · проём '+(opening+1)+' снизу · '+w+' × '+(top-bottom)+' мм';
    targets.push({root,id:b.id,side,opening,text,parentOpening:b.parent==null?b.opening:null});
   });
 }
 if(!targets.length)return;
 let selected=targets.findIndex(t=>t.id===preferred?.id&&t.side===preferred.side&&(preferred.opening==null||t.opening===preferred.opening));
 if(selected<0)selected=targets.findIndex(t=>t.root===column&&t.parentOpening===(ui.gapIndex??0));
 const active=selected>=0;
 if(!active)selected=Math.max(0,targets.findIndex(t=>t.root===column));
 const group=el('details');group.open=active;group.dataset.branchDrawers='';
 group.append(el('summary','Внутренние шуфляды во вложенной нише'));
 const preview=el('div');preview.setAttribute('role','status');
 const clear=()=>preview.replaceChildren();
 let count=null,position='bottom';
 ui.select(group,'Вложенный проём',targets.map((t,i)=>[i,t.text]),selected,v=>{selected=Number(v);clear();});
 ui.select(group,'Шуфляд во вложенном проёме',[['auto','По высоте проёма'],...Array.from({length:24},(_,i)=>[i+1,String(i+1)])],'auto',v=>{count=v==='auto'?null:Number(v);clear();});
 const height=millimetres(group,'Высота проёма под шуфляды, мм',null,clear,{min:103,max:3000});
 height.placeholder='По выбранному проёму';height.addEventListener('input',clear);
 ui.select(group,'Положение шуфляд во вложенном проёме',[['bottom','От нижней границы'],['top','Под верхней полкой']],position,v=>{position=v;clear();});
 group.append(el('small','Перегородка получит собственные границы на прежнем месте. Левая и правая части станут отдельными колонками. Полки у блока закрепятся по настройкам шуфляд. Если верхней полки нет, она добавится.'));
 const check=action('Проверить размеры и опоры',()=>{
   if(ui.busy||!height.reportValidity())return;
   clear();
   try{
    const stamp=JSON.stringify(source),request={...targets[selected],section,level,count,position,height:height.value===''?null:height.valueAsNumber};
    const plan=planBranchBank(source,{...request,releaseParentLocks:true},ui.sourceKeys),slot=openingSlot(plan.fields,section,level,plan.column,plan.index);
    const bank=plan.built.drawerBanks[slot],fitted=plan.fields.drawerBanks[slot];
    if(plan.keptWidth)preview.append(el('p','Ширины обеих новых колонок будут зафиксированы. Общая ширина сохранится.'));
    if(plan.released.length)preview.append(el('p','Для новой схемы нужно снять замки высоты родительской колонки. Размеры останутся прежними. Затронуты '+plan.released.join(', ')+'.'));
    const confirm=action(plan.released.length?'Снять указанные замки и поставить шуфляды':'Поставить шуфляды во вложенную нишу',()=>{
     if(ui.busy)return;
     if(ui.fields!==source||stamp!==JSON.stringify(source)){
       preview.textContent='Анкета изменилась. Проверьте размеры и опоры повторно.';return;
     }
     ui.shelfScopes={};ui.shelfDrafts={};ui.wholeWidth=false;
     applyColumnBank(ui,plan);
    });
    const method=fitted.coverFixing==='confirmat'?'конфирмат':'эксцентрик и шкант';
    preview.append(el('p','Колонка '+(plan.column+1)+' · шуфляд '+bank.faces.length+' · ширина между опорами '+(bank.right-bank.left)+' мм · высота проёма '+fitted.height+' мм. До верхней полки останется 30 мм. Крепление полок у блока — '+method+'.'),
      confirm,action('Оставить как было',clear));
   }catch(error){preview.textContent=error.message;ui.output.textContent=error.message;}
 });
 group.append(check,preview);box.append(group);
}
export function drawerControls(ui,parent,section){
 const f=ui.fields,level=Math.min(ui.nicheIndex??0,f.sectionShelves[section]),zone=splitAt(f,section,level),shared=zone?.kind==='drawers';
 const column=Math.min(ui.column??0,(zone?.columns?.length??2)-1),local=zone?.kind==='shelves'&&zone.columns.some((_,c)=>columnSlots(f,section,level,c).length);
 if(zone)ui.column=column;
 const openingIndex=Math.min(ui.gapIndex??0,(zone?.columns?.[column]?.gaps.length??1)-1);
 const slot=local?openingSlot(f,section,level,column,openingIndex):nicheSlot(section,level,shared?column:0);
 const legacy=f.drawerBanks?.[nicheSlot(section,0)];
 if(legacy&&!legacy.layout){legacyControls(ui,parent,section);return;}
 const box=el('fieldset');box.className='niche-editor';box.append(el('legend','Шуфляды · секция '+(section+1)+' · ниша '+(level+1)));parent.append(box);
 const levels=Array.from({length:f.sectionShelves[section]+1},(_,i)=>[i,'Ниша '+(i+1)+(i===0?' · нижняя':'')]);
 if(levels.length>1)ui.select(box,'Ниша снизу вверх',levels,level,v=>selectNiche(ui,section,Number(v)));
 const pair=zone?.kind==='shelves';
 const multi=zone?.columns?.length>2;
 if(zone?.postStock){
   box.append(el('p','Для крепления направляющих выберите в этой нише перегородки 18 мм.'),
     action('Настроить толщину перегородок',()=>{ui.interior='split';ui.render();}));return;
 }
 if(multi&&f.bottomFit==='none'){
   box.append(el('p','Выберите нишу обычного шкафа с дном.'),
     action('Настроить перегородку и полки',()=>{ui.interior='split';ui.render();}));return;
 }
 if(pair&&zone.branches?.length)try{branchBankControls(ui,box,zone,column);}catch(e){box.append(el('p',e.message));}
 if(local){
   const choices=zone.columns.flatMap((col,c)=>col.gaps.map((_,j)=>[c+'-'+j,
     (multi?'Колонка '+(c+1):c?'Справа':'Слева')+' · проём '+(j+1)+' снизу'+(f.drawerBanks?.[openingSlot(f,section,level,c,j)]?' · шуфляды':'')]));
   ui.select(box,'Блок шуфляд',choices,column+'-'+openingIndex,v=>{[ui.column,ui.gapIndex]=v.split('-').map(Number);ui.render();});
 }
 if(pair&&!f.drawerBanks?.[slot]){
   const group=el('details');group.open=true;
   group.append(el('summary','Один блок между полками'));
   let side=column,opening=Math.min(ui.gapIndex??0,zone.columns[column].gaps.length-1),count=null,kind='internal';
   const targets=zone.columns.flatMap((col,c)=>col.gaps.flatMap((_,j)=>
     f.drawerBanks?.[openingSlot(f,section,level,c,j)]||zone.branches?.some(b=>b.parent==null&&b.column===c&&b.opening===j)?[]:[[c+'-'+j,(multi?'Колонка '+(c+1):c?'Справа':'Слева')+' · проём '+(j+1)+' снизу']]));
   if(!targets.some(t=>t[0]===side+'-'+opening)){
     box.append(el('p','Здесь есть вложенная перегородка. Выберите проём слева или справа от неё.'));
     return;
   }
   ui.select(group,'Выбранный проём',targets,side+'-'+opening,v=>{[side,opening]=v.split('-').map(Number);});
   ui.select(group,'Тип фасада',f.coupeMS161||multi?drawerExecutions.slice(0,1):drawerExecutions,kind,v=>{kind=v;});
   ui.select(group,'Количество в проёме',[['auto','По высоте проёма'],...Array.from({length:24},(_,i)=>[i+1,String(i+1)])],'auto',v=>{count=v==='auto'?null:Number(v);});
   const height=millimetres(group,'Высота проёма под блок, мм',null,()=>{},{min:103,max:3000});
   height.placeholder='По выбранному проёму';
   let position='bottom';
   ui.select(group,'Расположение блока в проёме',[['bottom','От нижней границы'],['top','Под верхней полкой']],position,v=>{position=v;});
   group.append(el('small','Если высота меньше проёма, отдельная полка ограничит блок. В верхнем проёме над блоком остаётся закрывающая полка.'));
   group.append(action('Вставить шуфляды в этот проём',()=>{
    if(!height.reportValidity())return;
    installBank(ui,section,level,null,false,kind,{column:side,opening,count,height:height.value===''?null:height.valueAsNumber,position});
   }));
   box.append(group);
 }
 if(multi&&!local)return;
 if(pair&&!local&&!emptyDivider(f,zone)){
   box.append(el('p','В этой нише перегородка с наполнением. Для двух блоков шуфляд с общей стойкой освободите обе колонки или выберите другую секцию.'),
     action('Настроить перегородку и полки',()=>{ui.interior='split';ui.render();}));return;
 }
 if(shared)ui.select(box,'Блок шуфляд',multi?zone.columns.map((_,c)=>[String(c),'Колонка '+(c+1)]):[['0','Левый блок'],['1','Правый блок']],column,v=>{ui.column=Number(v);ui.render();});
 let bank=f.drawerBanks?.[slot];
 if(!bank&&shared&&zone.emptySide){
  if(!f.coupeMS161&&!f.desk&&!f.dresser&&!f.kitchenModel)box.append(action('Повторить соседний блок в этой половине',()=>bankMoveDialog(ui,nicheSlot(section,level,1-column),{copy:true,to:{section,level,column,opening:0}})));
  box.append(el('p','Эта половина оставлена свободной.'),action('Вернуться к шуфляде',()=>{ui.column=1-column;ui.render();}));return;
 }
 if(!bank){
   if(local)return;
   let kind='internal',count=null,height=null;
   ui.select(box,'Исполнение шуфляд',ui.fields.coupeMS161?drawerExecutions.slice(0,1):drawerExecutions,kind,value=>{kind=value;});
   ui.select(box,'Сколько шуфляд поставить',[['auto','По высоте ниши'],...Array.from({length:24},(_,i)=>[i+1,String(i+1)])],'auto',value=>{count=value==='auto'?null:Number(value);});
   let origin='bottom',offset=null;
   if(!pair){
     const extra=el('div');extra.hidden=true;
     ui.select(box,'Расположение блока',[['bottom','От дна или нижней полки'],['top','От верхней полки вниз'],['offset','На заданной высоте']],origin,v=>{origin=v;extra.hidden=v!=='offset';});
     millimetres(box,'Высота блока до новой полки, мм',null,n=>{height=n;},{min:103,max:3000}).placeholder='По нише';
     millimetres(extra,'Просвет под новой нижней полкой, мм',null,n=>{offset=n;},{min:60,max:3000});
     extra.append(el('small','Высота отсчитывается от дна выбранной ниши. Обе полки будут добавлены автоматически.'));
     box.append(extra);
   }
   const note=el('p');note.dataset.drawerFeedback='';note.setAttribute('role','status');
   const add=action(pair?'Поставить шуфляды слева и справа':'Добавить шуфляды',()=>{
     if([...box.querySelectorAll('input:invalid')].some(input=>!input.closest('[hidden]')&&!input.reportValidity()))return;
     installBank(ui,section,level,null,false,kind,{count,pair,height,origin,offset});
   });add.dataset.addBank='';
   box.append(add,note);
   const occupied=[...(f.rods??[]),...(f.fittings??[])].filter(v=>v.section===section&&v.level===level);
   if(occupied.length){
     const replace=el('details');replace.append(el('summary','Заменить наполнение этой ниши шуфлядами'));
     const names=occupied.map(v=>v.variant?fittingCatalogue[v.variant].name:'Штанга AKS '+v.article);
     replace.append(el('p','Будут сняты из ниши '+(level+1)+' секции '+(section+1)+' — '+names.join(', ')+'.'),
       action('Заменить перечисленное шуфлядами',()=>installBank(ui,section,level,null,false,kind,{count,replaceContents:true})));
     box.append(replace);
   }
   return;
 }
 function set(next,finished=true){
   if(next?.faces.some((face,i)=>face.floorGroove&&(face.system||drawerGuide(next,i).railFamily==='concealed'))){
     ui.render();ui.output.textContent='Перед сменой системы верните накладное дно у шуфляд с пазами.';return;
   }
   if(next?.faces.some((face,i)=>(face.rearStock||face.wood16||face.floorStock)&&(face.system||drawerGuide(next,i).railFamily==='concealed'))){
     ui.render();ui.output.textContent='Перед сменой системы верните штатные стенки 18 мм и накладное дно.';return;
   }
   const locked=drawerSystemLocks(bank,next);
   if(locked.length){
     const draft=structuredClone(f);
     draft.drawerBanks[slot]=structuredClone(next);
     try{checkedBank(draft);}
     catch(error){ui.render();ui.output.textContent='Длина направляющих сохранена. '+error.message;return;}
     if(!window.confirm('Смена короба снимет фиксацию длины.\n'+locked.join('\n')+
       '\n\nСнять эти замки и установить выбранный короб? При отмене сохранятся прежние настройки.')){
      ui.render();ui.output.textContent='Короба и фиксация длины сохранены.';return;
     }
   }
   if(!local&&bank?.kind==='internal'&&next?.kind!=='internal'&&f.thickness!==18&&f.shelfChoices?.[section]){
     f.shelfChoices[section][level]='board/95388';
   }
   const updateCover=next?.kind==='internal'&&(bank?.kind!==next.kind||next.coverFixing!==bank?.coverFixing);
   const banks=trimBanks(f.drawerBanks,f.sections);banks[slot]=next;f.drawerBanks=trimBanks(banks,f.sections);bank=next;
   if(shared&&next&&f.drawerBanks[nicheSlot(section,level,ui.column===1?0:1)]){
     const other=f.drawerBanks[nicheSlot(section,level,ui.column===1?0:1)];
     if(other.kind!==next.kind&&next.kind==='internal'&&canReturn&&!other.swingReturn)other.swingPads??={};
     other.kind=next.kind;if(next.kind==='external')delete other.coverFixing;
   }
   if(updateCover){
     try{prepareDrawerCovers(f);}catch(e){ui.changed(finished);ui.output.textContent=e.message;return;}
   }
   ui.changed(finished);
 }
 const built=ui.previewBuilt?.drawerBanks?.[slot];
 const canReturn=!f.coupeMS161&&!f.desk&&!f.dresser&&!f.kitchenModel;
 if(canReturn&&bank.layout){
  const move=action('Переместить или скопировать блок',()=>bankMoveDialog(ui,slot));
  move.dataset.drawerBlockMove='';
  box.append(el('small','На чертеже тяните за зелёный крест. Для копии удерживайте Ctrl.'),move);
  if(!local)box.append(el('small','Синюю стрелку тяните вбок для изменения ширины или на другой ряд для обмена шуфлядами.'));
 }
 if(canReturn&&!local)resizeDrawerControls(ui,box,section,level,shared?column:0,bank,shared);
 if(canReturn)drawerSizeActions(ui,box,slot,built,bank);
 const execution=ui.select(box,'Исполнение шуфляд',ui.fields.coupeMS161||multi?drawerExecutions.slice(0,1):drawerExecutions,bank.kind,value=>{
   const next={...bank,kind:value,faces:bank.faces.map(({system,guideLength,...face})=>face)};
   if(value==='external')delete next.coverFixing;
   else if(canReturn&&!next.swingReturn)next.swingPads??={};
   set(next);
 });
 if(execution)execution.dataset.drawerKind='';
 if(!bank.faces.every(face=>face.system))railControls(ui,box,bank,set,slot);
 drawerSystemCards(box,{inside:bank.kind==='internal',byLength:canReturn&&!!bank.layout&&!customGuides(bank),
  fit:(system,length)=>nicheDrawerFit(built,system,length??bank.faces[0]?.guideLength),selected:bank.faces[0]?.system,apply:(system,length)=>{
  if(system&&customGuides(bank)){
   ui.output.textContent='Есть индивидуальные направляющие. Для общей смены системы сначала выберите «Как у блока» или меняйте короб каждой шуфляды отдельно.';return;
  }
  const next={...bank,faces:bank.faces.map(({system:old,guideLength,box,...face})=>system?{...face,system,...(length||guideLength?{guideLength:length??guideLength}:{})}:{...face,...(box?{box}:{})})};
  if(system){delete next.railFamily;delete next.opening;delete next.faceFixing;delete next.railLength;}
  set(next);
  ui.form.querySelector('.drawer-system-cards')?.setAttribute('open','');
 }});
 if(bank.kind==='internal'){
   box.append(el('small','Полки у шуфляд · '+(f.drawerFixing==='confirmat'?'конфирматы':'эксцентрик + шкант')));
   box.append(el('small','От верха верхнего фасада до низа полки — '+mmText(bank.perimeter?.top??30)+' мм.'));
   if(f.coupeMS161){
    box.append(action('Настроить проставки под профиль',()=>{
     const panel=ui.coupePanel,group=panel?.querySelector('[data-bank-slot="'+slot+'"]');
     if(!group||panel.hidden)return;
     const open=group.querySelector('[data-pad-options]');
     if(open.getAttribute('aria-expanded')!=='true')open.click();
     const choice=group.querySelector('select[aria-label="Вариант исправления"]');
     choice.value='manual';choice.dispatchEvent(new Event('change'));
     group.scrollIntoView({block:'nearest'});
    }));
    if(bank.coupeReturn)box.append(action('Снять Г-образные проставки',()=>{
     const next={...bank};
     if(bank.coupeReturn.left)delete next.coupeLeft;
     if(bank.coupeReturn.right)delete next.coupeRight;
     delete next.coupeReturn;set(next);
    }));
   }else if(!f.front)box.append(el('small','В открытом шкафу направляющие крепятся к стойкам. При выборе двери проставка появится со стороны петель.'));
 }
 if(canReturn&&bank.kind==='internal'&&f.front){
   if(automaticSwingPads(f,bank)){
    const pads=bank.swingPads??{},options=el('div');options.className='niche-inputs';
    const put=(key,value,done=true)=>{
     const next={...bank.swingPads};
     if(value==null)delete next[key];else next[key]=value;
     for(const side of ['left','right']){
      if(key===side&&value!=='return'||key===side+'Width'&&value==null)
       delete next[side==='left'?'extraLeft':'extraRight'];
     }
     set({...bank,swingPads:next},done);
    };
    for(const side of ['left','right']){
     const width=side==='left'?built?.spacerL:built?.spacerR;
     if(built&&(!width||built.mirrorSide===side))continue;
     const hand=side==='left'?'слева':'справа';
     ui.select(options,'Проставка '+hand,[['auto','Авто'+(width?' · '+(width===18?'18 мм':'Г-образная'):'')],['straight','Прямая 18 мм'],['return','Г-образная']],pads[side]??'auto',v=>put(side,v==='auto'?null:v));
     if(!built||returnSide(built,side)||pads[side]==='return'){
      const input=millimetres(options,'Ширина планки '+hand+', мм',pads[side+'Width'],(n,done)=>put(side+'Width',n,done),{min:50,max:1200});
      input.placeholder=width?'Авто · '+width+' мм':'Авто';
     }
     const depth=millimetres(options,'Глубина опоры '+hand+', мм',pads[side+'Depth'],(n,done)=>put(side+'Depth',n,done),{min:200,max:1200});
     depth.placeholder=built?.supportDepth?.[side]?'Авто · '+built.supportDepth[side]+' мм':'По направляющей';
    }
    if(!built||built.swingReturn||pads.inset!=null){
     const inset=millimetres(options,'Отступ за петлями, мм',pads.inset,(n,done)=>put('inset',n,done),{min:65,max:300});
     inset.placeholder=built?.inset?'Авто · '+built.inset+' мм':'Авто';
    }
    if(options.childElementCount)box.append(options,el('small','Проставки этого блока идут до полки. Оставьте размеры пустыми для авторасчёта.'));
    if(pads.mirror||!built||!!built.spacerL!==!!built.spacerR){
     const mirror=action(pads.mirror?'Снять зеркальную проставку':'Отзеркалить проставку',()=>put('mirror',pads.mirror?null:true));
     mirror.setAttribute('aria-pressed',String(!!pads.mirror));box.append(mirror);
    }
   }else if(!bank.swingReturn&&!f.defaultSwingReturn){
    box.append(action('Заменить проставки на Г-образные',()=>set({...bank,swingReturn:{}})));
   }else{
    const options=el('div');options.className='niche-inputs';
    for(const side of ['left','right']){
     const width=side==='left'?built?.spacerL:built?.spacerR;
     if(built&&!width)continue;
     const input=millimetres(options,'Г-образная проставка '+(side==='left'?'слева':'справа')+', мм',bank.swingReturn?.[side],(n,done)=>{
      const swingReturn={...bank.swingReturn};
      if(n==null)delete swingReturn[side];else swingReturn[side]=n;
      set({...bank,swingReturn},done);
     },{max:1200});
     input.placeholder=width?'Авто · '+width+' мм':'Авто';
    }
    if(options.childElementCount)box.append(options,el('small','Оставьте ширину пустой для автоматического расчёта. Схема и присадка в разделе «Детали фурнитуры».'));
   }
 }
 if(canReturn&&bank.kind==='internal'&&f.front&&!automaticSwingPads(f,bank))box.append(action('Рассчитать проставки этого блока по петлям',()=>{
  const next={...bank,swingPads:{}};
  for(const side of ['left','right'])if(bank.swingReturn?.[side]){
   next.swingPads[side]='return';next.swingPads[side+'Width']=bank.swingReturn[side];
  }
  delete next.swingReturn;set(next);
 }));
 const mode=el('div');mode.className='wardrobe-subsections';
 for(const [key,label] of [['equal','Одинаковые'],['manual','Разные']]){
   const b=action(label,()=>{
     if(key===bank.layout)return;
     const heights=ui.previewBuilt?.drawerBanks?.[slot]?.faces.map(p=>p.height)??[];
     set({...bank,layout:key,faces:bank.faces.map((face,i)=>({...face,height:key==='equal'||i===bank.faces.length-1?null:(heights[i]??face.height??100)}))});
   });b.setAttribute('aria-pressed',String(key===bank.layout));mode.append(b);
 }
 box.append(mode);
 const row=el('div');row.className='niche-inputs';box.append(row);
 const countInput=millimetres(row,'Количество шуфляд',bank.faces.length,(n,done)=>{
   if(!Number.isInteger(n)||n<1||n>24)return;
   const old=bank.faces;
   const faces=Array.from({length:n},(_,i)=>({...old[i],height:bank.layout==='equal'||i===n-1?null:(old[i]?.height??built?.faces[i]?.height??100)}));
   set({...bank,faces},done);
 },{min:1,max:24,refreshFields:true});countInput.required=true;countInput.dataset.nicheCount='';
 if(bank.faces.length>1){
   const gap=millimetres(row,'Зазор между фасадами, мм',bank.gap,(n,done)=>{if(n!=null)set({...bank,gap:n},done);},{max:3000,step:.5});gap.required=true;
 }
 if(bank.layout==='manual'){
   bank.faces.forEach((face,i)=>{
     if(face.height==null)return;
     const input=millimetres(box,'Высота фасада '+(i+1)+' снизу, мм',face.height,(n,done)=>{
       if(n!=null)set({...bank,faces:bank.faces.map((p,j)=>i===j?{...p,height:n}:p)},done);
     },{min:100,max:3000,step:.5});input.required=true;
   });
 }
 const result=el('p');result.className='niche-result';result.dataset.bankResult=String(slot);result.setAttribute('role','status');box.append(result);
 const settings=el('details');settings.append(el('summary','Ширина фасадов'));box.append(settings);
 bank.faces.forEach((face,i)=>{
   const onFinish=i===0&&bank.faces.length===1&&f.drawerReturns?.some(r=>r.slot===slot);
   const input=millimetres(settings,'Ширина фасада '+(i+1)+', мм',face.width,(n,done)=>{
     if(done&&onFinish&&ui.returnDrawerWidth?.(slot,i,n)){
      // The drawing may still be waiting for a choice. Keep the saved value
      // visible when the proposal is cancelled or the input is invalid.
      if(input.isConnected)input.value=face.width??'';
      return;
     }
     const faces=bank.faces.map((p,j)=>{const item={...p};if(i===j){if(n==null)delete item.width;else item.width=n;}return item;});
     set({...bank,faces},done);
   },{min:40,max:1200,step:.5,onFinish});input.placeholder='По проёму';
 });
 const separate=el('details');separate.append(el('summary','Отдельные шуфляды и зазоры'));box.append(separate);
 separate.open=ui.drawerDetailSlot===slot;
 separate.ontoggle=()=>{if(separate.isConnected)ui.drawerDetailSlot=separate.open?slot:null;};
 for(const [i,face] of bank.faces.entries()){
  const panel=el('fieldset');panel.append(el('legend','Шуфляда '+(i+1)+' снизу'));separate.append(panel);
  if(canReturn)drawerBoardControls(ui,panel,slot,i,bank);
  const change=(modify,done=true)=>{
   const next={...bank,faces:bank.faces.map(v=>({...v}))};
   modify(next.faces[i],next);
   if(next.faces.every(f=>f.system)){
    delete next.railFamily;delete next.opening;delete next.faceFixing;delete next.railLength;
   }
   set(next,done);
  };
  if(bank.faces.length>1){
   ui.select(panel,'Переместить шуфляду '+(i+1)+' на место',bank.faces.map((_,j)=>[String(j),String(j+1)]),String(i),v=>{
    try{
     const r=swapDrawerFaces(ui.fields,slot,i,Number(v),ui.sourceKeys);
     ui.fields=r.fields;ui.sourceKeys=r.keys;ui.changed(true);
    }catch(error){ui.render();ui.output.textContent=error.message;}
   });
   if(i<bank.faces.length-1){
    const gap=millimetres(panel,'Зазор над фасадом '+(i+1)+', мм',face.gapAfter,(n,done)=>change(row=>{
     if(n==null)delete row.gapAfter;else row.gapAfter=n;
    },done),{max:3000,step:.5});gap.placeholder='Как у блока · '+bank.gap+' мм';
   }
   if(bank.layout==='manual'&&face.height!=null&&built)panel.append(action('Считать этот фасад по остатку',()=>{
    set({...bank,faces:bank.faces.map((v,j)=>({...v,height:i===j?null:built.faces[j].height}))});
   }));
  }
  const systems=Object.entries(metalDrawerSystems).filter(([,p])=>!p.hiddenOnly&&p.inside===(bank.kind==='internal'));
  ui.select(panel,'Короб шуфляды '+(i+1),[['wood','Деревянный короб'],...systems.map(([id,p])=>[id,p.photo?p.name+' · '+p.finish:p.name])],face.system??'wood',v=>change(row=>{
   if(v==='wood'){delete row.system;delete row.guideLength;}
   else{row.system=v;delete row.box;delete row.guide;}
  }));
  if(face.system){
   const lengths=metalDrawerSystems[face.system]?.sizes.flatMap(size=>size.kits.filter(k=>!k.missing).map(k=>k.length))??[];
   lengthLock(ui,panel,'Длина направляющих шуфляды '+(i+1),face.guideLength,built?.faces[i]?.metal?.kit?.length,lengths,
    v=>change(row=>{if(v)row.guideLength=v;else delete row.guideLength;}));
  }else{
   if(bank.layout&&!f.kitchenModel&&!f.desk&&!f.dresser)individualRails(ui,panel,slot,i,bank,built);
   const mode=face.box?.height!=null?'height':face.box?'offset':'auto';
   ui.select(panel,'Высота короба '+(i+1),[['auto','Авто'],['height','Задать высоту'],['offset','Отступы от фасада']],mode,v=>change(row=>{
    if(v==='auto')delete row.box;
    else row.box=v==='height'?{height:Math.max(70,Math.floor((built?.faces[i]?.height??130)-40))}:{top:10};
   }));
   const controls=mode==='height'?[['height','Высота боковины',63,1]]:mode==='offset'?[['top','Сверху',10,1],['bottom','Снизу',0,.5]]:[];
   for(const [key,title,min,step] of controls){
    const input=millimetres(panel,title+' · короб '+(i+1)+', мм',face.box[key],(n,done)=>change(row=>{
     row.box={...row.box};if(n!=null)row.box[key]=n;else delete row.box[key];
    },done),{min,max:3000,step});input.placeholder='Авто';
   }
  }
 }
 const hardware=el('div');hardware.dataset.nicheHardware='';box.append(hardware);
 if(!shared){
   if(!local)copyControls(ui,box,section,level);
   box.append(action('Убрать блок шуфляд',()=>set(null)));
 }
}

export function updateNicheResult(ui,built,error=''){
 if(ui.step!==2)return;
 const node=ui.form.querySelector('[data-bank-result]');if(!node)return;
 const slot=Number(node.dataset.bankResult),b=built?.drawerBanks?.[slot],bank=ui.fields.drawerBanks?.[slot];
 if(!b||!bank){node.textContent=error;return;}
 const cards=node.closest('.niche-editor')?.querySelector('.drawer-system-cards');
 if(cards)updateDrawerSystemFits(cards,(system,length)=>nicheDrawerFit(b,system,length??bank.faces[0]?.guideLength));
 const hardware=ui.form.querySelector('[data-niche-hardware]');
 if(hardware){
   if(b.railSpan!=null){
    if(hardware.dataset.guideRows!==JSON.stringify(b.faces.map(v=>v.rail?.article??v.metal?.system))){
     delete hardware.dataset.signature;
     hardware.dataset.guideRows=JSON.stringify(b.faces.map(v=>v.rail?.article??v.metal?.system));
    }
   }else if(hardware.dataset.guideRows){delete hardware.dataset.guideRows;delete hardware.dataset.signature;}
   const signature=JSON.stringify([b.rail.article,b.clearDepth,b.faces[0]?.metal?.system,b.mountWidth,b.span,b.internal,b.spacerL,b.spacerR,b.cuts,b.hingeAxes,b.hingeWarning,b.hingeSetback,b.railBeforeHinges,b.returnFixings,b.inset,b.supportDepth]);
   if(hardware.dataset.signature!==signature){
     const open=hardware.querySelector('details')?.open;
     hardware.replaceChildren();hardwareDetails(hardware,b);hardware.dataset.signature=signature;
     if(open)hardware.querySelector('details').open=true;
   }
 }
 const sizes=b.faces.map(f=>f.height);
 const remainder=bank.faces.findIndex(f=>f.height==null);
 const heights=bank.layout!=='equal'?(remainder===sizes.length-1?'Верхний фасад':'Фасад '+(remainder+1))+' по остатку '+mmText(sizes[remainder]):
   sizes.every(h=>h===sizes[0])?'Высота каждого фасада '+mmText(sizes[0]):
   'Фасады снизу вверх '+sizes.map(mmText).join(' / ');
 node.textContent=(b.returnFixings?'Проём '+mmText(b.right-b.left)+' − '+[b.spacerL,b.spacerR].filter(Boolean).join(' − ')+' = '+mmText(b.mountWidth)+' мм'+
  (b.faces[0]?.metal?'':' · фасад '+[...new Set(b.faces.map(f=>mmText(f.width)))].join(' / ')+' мм')+'. ':'')+'Ниша '+mmText(b.span)+' мм · '+heights+' мм'+(b.faces[0]?.metal?' · '+drawerLengthLabel(b.faces[0].metal):b.rail.family==='concealed'?' · PRIME '+b.rail.length+' мм · арт. '+b.rail.article:'');
}
