import {openModules,listKitchenModules,prepareModules} from './kitchen-library.mjs';
import {applySizes} from './workshop-rules.mjs';
import {kitchenChoices,facadeSelector} from './production-kitchen.mjs';
import {articleSearch} from './article-picker.mjs';
import {personalBar,mergeKitchenSettings,newKitchenSettings,kitchenSettingsFor} from './case-settings.mjs';
import {setKitchenJoint} from './kitchen-joint.mjs';
import {pulloutWidths,setBasketWidth} from './kitchen-baskets.mjs';
import {dryerWidths,setDryerWidth} from './wall-dryer.mjs';
import {isTall} from './kitchen-workshop.mjs?v=20261211-compact-corner';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
export {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {kitchenLayoutOpenings,kitchenLayouts,personalKitchenLayouts,layoutCandidate,applyKitchenLayout} from './kitchen-layouts.mjs?v=20261212-smart-wall';
import {insertKitchenCard,kitchenCards} from './ready-kitchens.mjs?v=20261209-kitchen-parameters';
import {defaultLowerGola} from './kitchen-execution.mjs';
import {localPoint} from './blank-bindings.mjs';
import {kitchenPlacementItems,kitchenWallOffset} from './assistant-model.mjs?v=20261211-corner-plinth';
import {draftKitchen} from './hood-project.mjs';
import {selectedCarcass} from './assistant-model.mjs';
import {kitchenModels,kitchenFields,isBase,kitchenSpec} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {CORNER_REAR_GAP,resolveUpperCorner,applyKitchenFacadeMaterial,applyKitchenParameters,fitKitchenRowAdjustment,standardFields,saveKitchen,kitchenMaterials} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {surroundLayout} from './wardrobe-surround.mjs';
import {DEFAULT_MATERIALS,DEFAULT_WORKTOP_ID,dimensionPatch,kitchenGroup,kitchenSettings,placementError} from './furniture-core.mjs';
import {kitchenOpeningReport} from './project-checks.mjs?v=20261210-loft-hardware';
import {rowWalls} from './wardrobe-row.mjs';
import {addRowTrim,isKitchenPenal} from './kitchen-trims.mjs';
import {kitchenRowCandidates} from './kitchen-row-adjustment.mjs';
import {plinthClearanceMm,plinthFeet,plinthFoot} from './plinth-options.mjs';
import {KITCHEN_PLANNING_DEFAULTS,KITCHEN_MEZZANINE_DEFAULT,KITCHEN_OAK_FRONT,kitchenFinishName,currentKitchenSetup,fetchKitchenFinishes,startKitchenPlanning,kitchenUpperDimensions} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
import {DEFAULT_TOP_TRIM} from './kitchen-top-trims.mjs';

const node=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
// The moving part identifies the source of a warning. A selected shelf,
// side or hood cover has the same owner as the cabinet's moving fronts.
export function openingScope(report,selected){
 const owner=selected?.assistant_carcass?.group_id??selected?.item_id;
 const current=report.modules.get(owner),here=[],elsewhere=[];
 for(const item of [...report.hits,...report.unknown]){
  (current&&item.owner===owner?here:elsewhere).push(item);
 }
 const count=current?report.hits.filter(h=>h.owner===owner).length:0;
 const otherOnly=!!current&&!count;
 const label=!current?'Помехи по кухне':otherOnly?'Помехи в других модулях':'Помехи в этом модуле';
 const status=!current?'':count?'Помех при открывании — '+count:
  here.length?'Нужна ручная проверка':current.checked?'При открывании помех нет':'Нет проверенных траекторий';
 return {current,here,elsewhere,otherOnly,status,label:label+' · '+(count||report.hits.length)};
}

// Only recommend swapping hands after building the alternate leaf (including
// the handle and hinge layout) on a detached copy and checking its whole path.
export function openingAdvice(adapter,hit,report){
 const item=adapter.items.find(i=>i.item_id===hit.id),s=item?.assistant_carcass?.spec;
 if(!hit.kind)return {text:'Проверьте механизм и его ход в карточке модуля.'};
 if(s?.kitchenModel==='base-corner'&&s.workshop?.cornerLayout!=='handles'){
  try{
   const draft=draftKitchen(adapter);draft.select(hit.id);
   const current=selectedCarcass(draft);
   const fields=kitchenFields('base-corner',s,draft.state.kitchenShelfFixing,current.items.find(i=>i.countertopDepthMm!=null)?.countertopDepthMm);
   fields.materials=kitchenMaterials(current);
   fields.workshop.cornerLayout='handles';
   saveKitchen(draft,{current,fields});
   const next=kitchenOpeningReport(draft.items,draft.room,it=>draft.bridge.template?.(it));
   const before=item.width,after=draft.items.find(i=>i.item_id===item.item_id)?.width;
   if(after>0&&after!==before&&next.modules.get(hit.owner)?.checked>0&&!next.unknown.some(h=>h.owner===hit.owner)&&
      next.hits.every(h=>h.owner!==hit.owner&&h.targetId!==hit.id&&report.hits.some(old=>old.id===h.id&&old.text===h.text))){
    return {doubleTrim:true,text:'С двойной блендой 50 × 50 мм пересечение исчезает. Фасад '+before+' → '+after+' мм.'+
      (after<450?' Для фасада 450 мм потребуется ещё '+(450-after)+' мм по основной стене.':'')};
   }
  }catch{ /* Keep the original warning if the proposed joint cannot be built. */ }
 }
 if(hit.kind==='drawer')return {text:'Проверьте свободное место перед шуфлядой и длину направляющих.'};
 if(['base-swing','wall-swing','wall-dryer'].includes(s?.kitchenModel)&&
    ['left','right'].includes(s.front?.swing)&&item.item_id===hit.owner+':door-'+s.front.swing){
  try{
   const draft=draftKitchen(adapter);draft.select(hit.id);
   const current=selectedCarcass(draft),side=s.front.swing==='left'?'right':'left';
   const fields=kitchenFields(s.kitchenModel,s,draft.state.kitchenShelfFixing,current.items.find(i=>i.countertopDepthMm!=null)?.countertopDepthMm);
   fields.materials=kitchenMaterials(current);fields.swing=side;fields.hingeSettings=null;
   saveKitchen(draft,{current,fields});
   const next=kitchenOpeningReport(draft.items,draft.room,it=>draft.bridge.template?.(it));
   const swapped=hit.owner+':door-'+side;
   const safe=row=>row.owner!==hit.owner&&row.targetId!==swapped&&
    report.hits.some(h=>h.id===row.id&&h.text===row.text);
   if(draft.items.some(i=>i.item_id===swapped)&&next.modules.get(hit.owner)?.checked===report.modules.get(hit.owner)?.checked&&
      !next.unknown.some(h=>h.owner===hit.owner)&&next.hits.every(safe)){
    const label=side==='right'?'справа':'слева';
    return {side,text:'Поставьте петли '+label+'. При проверке с этой стороны помех нет.'};
   }
  }catch{ /* A failed rebuild cannot establish clearance. Keep the original warning. */ }
 }
 if(hit.tip)return {text:hit.tip+(hit.moving&&hit.fix?.extra?' Для полного открывания добавьте у стены '+hit.fix.wall+' ещё '+hit.fix.extra+' мм.':'')};
 if(hit.fix?.lateral&&hit.fix.extra>0)return {text:'Для полного открывания добавьте у стены '+hit.fix.wall+' ещё '+hit.fix.extra+' мм или проверьте ограничитель угла.'};
 return {text:'Проверьте положение модуля, выступ ручки и направление открывания.'};
}

export class KitchenRowUI{
 constructor(kitchen){
  this.kitchen=kitchen;this.app=kitchen.app;
  this.button=node('button','Собрать кухню');this.button.type='button';this.button.id='kitchen-row-open';this.button.onclick=()=>this.open();
  this.alert=node('button');this.alert.type='button';this.alert.hidden=true;this.alert.className='kitchen-opening-alert';this.alert.setAttribute('aria-live','polite');
  this.alert.onclick=()=>this.openReport();
  document.getElementById('reset-view').before(this.button,this.alert);
  const d=this.dialog=node('dialog');d.id='kitchen-row-gallery';d.className='kitchen-row-dialog';d.setAttribute('aria-label','Собрать кухню');
  const head=node('header');head.append(node('h2','Собрать кухню'));
  const parameters=node('button','Параметры кухни');parameters.type='button';parameters.onclick=()=>this.openParameters();head.append(parameters);
  const mine=node('button','Мои модули');mine.type='button';mine.onclick=()=>openModules(this.kitchen,d);head.append(mine);this.parameters=parameters;const close=node('button','Закрыть');close.onclick=()=>d.close();head.append(close);
  this.form=node('form');this.form.onsubmit=e=>{e.preventDefault();this.add();};
  this.notes=node('aside');const notes=this.notes;notes.className='kitchen-row-notes';notes.setAttribute('aria-label','Напоминание по исходникам Gola');
  notes.append(node('strong','Добавить два фрагмента БАЗИС с Gola'));
  const pending=node('ul');pending.append(node('li','Нижняя угловая тумба · стык Gola под 45° и примыкание бленды.'),node('li','НШД‑600 под духовку · Gola у нижней шуфляды, ниша 595 мм.'));notes.append(pending,node('small','Для сверки с вашей библиотекой. Обе тумбы уже можно поставить и изменить в каталоге кухни.'));
  const check=node('button','Проверить открывание');check.type='button';check.onclick=()=>this.check();
  this.conflicts=node('div');this.conflicts.className='kitchen-opening-list';this.conflicts.setAttribute('aria-live','polite');this.plans=node('section');this.plans.className='kitchen-layouts';
  const manual=node('details');manual.className='kitchen-manual';manual.append(node('summary','Добавить шкафы по одному'),this.form);
  this.bySize=node('details');this.bySize.className='kitchen-by-size';
  this.sizePlans=node('div');this.bySize.append(node('summary','Расстановка по размеру'),this.sizePlans);
  const loft=node('button','Выбрать антресоль');loft.type='button';
  loft.onclick=()=>{d.close();this.kitchen.add('wall-loft');};
  d.append(head,this.plans,this.bySize,manual,loft,check,this.conflicts);document.body.append(d);
 }
 openParameters(draft=null){
  const a=this.app.adapter,state=a.state,d=node('dialog'),initial=draft?.values??(state.kitchenParameters?{...KITCHEN_PLANNING_DEFAULTS,...state.kitchenParameters}:newKitchenSettings(KITCHEN_PLANNING_DEFAULTS));
  const titleField=document.getElementById('project-name'),form=node('form'),status=node('p');
  d.className='kitchen-parameters';d.setAttribute('aria-label','Параметры кухни');
  const head=node('header'),close=node('button','Закрыть');close.type='button';close.onclick=()=>d.close();
  head.append(node('h2','Параметры кухни'),close);
  const scroll=node('div'),grid=node('div'),general=node('div'),construction=node('div'),actions=node('footer');
  scroll.className='kitchen-parameters-scroll';grid.className='kitchen-parameters-grid';
  general.className=construction.className='kitchen-parameters-column';
  scroll.append(grid);grid.append(general,construction);
  const fieldset=(parent,title)=>{const box=node('fieldset');box.append(node('legend',title));parent.append(box);return box;};
  const field=(parent,title,input)=>{
   const label=node('label',title);label.append(input);parent.append(label);input.setAttribute('aria-label',title);return input;
  };
  const mm=(parent,title,value,min,max,step=1)=>field(parent,title,Object.assign(node('input'),{type:'number',step,min,max,value,required:true}));
  const select=(parent,title,rows,value)=>{
   const control=node('select');for(const [id,title] of rows)control.add(new Option(title,id));control.value=value;
   return field(parent,title,control);
  };
  const open=(title,parent=construction)=>{const details=node('details');details.append(node('summary',title));parent.append(details);return details;};
  const project=fieldset(general,'Проект');
  const name=field(project,'Фамилия клиента или название проекта',Object.assign(node('input'),{value:titleField.value,maxLength:200}));
  const priceMode=select(project,'Стоимость для заказчика',[['show','Показывать стоимость'],['hide','Без цен на экране и в PDF']],draft?.priceMode??(state.albumSettings?.hide_prices?'hide':'show'));
  project.append(node('small','Действует в клиентском режиме и альбоме заказчика. Внутренняя смета и закупка сохраняются.'));
  const {width,depth,height}=a.room;
  project.append(node('p','Помещение '+width+' × '+depth+' мм · потолок '+height+' мм'));
  const dimensions=fieldset(general,'Высоты от чистового пола');
  const lowerHeight=mm(dimensions,'Высота до верха столешницы, мм',initial.lowerHeight,600,1200);
  const base=a.items.find(it=>kitchenGroup(it)==='lower'||it.countertopDepthMm!=null&&it.assistant_carcass?.spec.kitchenModel?.startsWith('base-'));
  const floor=base?.assistant_carcass?plinthFoot(base.assistant_carcass.spec)?.height:base?.legHeightMm??base?.base_height;
  let planPlinth=initial.plinthHeight!=null||!base,planWorktop=initial.worktopThickness!=null||!base;
  const plinth=mm(dimensions,'Высота цоколя с опорами, мм',initial.plinthHeight??floor??100,60,300);
  const worktopThickness=mm(dimensions,'Толщина столешницы, мм',initial.worktopThickness??base?.countertopThicknessMm??base?.worktop_thickness??38,12,100);
  const lowerSection=node('output');lowerSection.className='kitchen-base-dimensions';
  lowerSection.setAttribute('aria-live','polite');
  const presetsFor=(control,label,sizes,change)=>{
   const buttons=node('div');buttons.className='ai-presets';
   for(const size of sizes){
    const button=node('button',size+' мм');button.type='button';button.setAttribute('aria-label',label+' '+size+' мм');
    button.onclick=()=>{control.value=size;change();drawDimensions();};buttons.append(button);
   }
   control.parentElement.after(buttons);
   control.addEventListener('input',change);
  };
  presetsFor(plinth,'Цоколь',[100,150],()=>{planPlinth=true;});
  presetsFor(worktopThickness,'Столешница',[20,36,38],()=>{planWorktop=true;});
  dimensions.append(lowerSection);
  const apron=mm(dimensions,'Фартук от столешницы до верхних шкафов, мм',initial.apron,350,1000);
  const presets=node('div');presets.className='ai-presets';
  for(const size of [550,600]){
   const b=node('button',size+' мм');b.type='button';b.onclick=()=>{apron.value=size;drawDimensions();};presets.append(b);
  }
  dimensions.append(presets);
  const joint=select(dimensions,'Соединение столешницы',[
   ['standard','Без еврозапила · прямой стык'],['euro','С еврозапилом']
  ],state.countertopSettings?.joint??base?.countertopJoint??'standard');
  const example=node('img');example.width=174;example.height=86;example.style.objectFit='contain';
  const drawJoint=()=>{
   example.alt=joint.selectedOptions[0].text;
   example.src=globalThis.MF_CHOICE_CARDS?.image?.('countertop-'+joint.value)||
     'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(globalThis.MF_COUNTERTOPS.drawing('left',joint.value));
  };
  joint.onchange=drawJoint;dimensions.append(example);drawJoint();
  const legacyTrim=initial.upperTop==='trim'||initial.upperTop==='filler';
  const trim={...DEFAULT_TOP_TRIM,...initial.upperTrim};
  const previousTrimHeight=initial.upperTrim?.height??(initial.upperLevelMode?0:95);
  const upperLevelMode=select(dimensions,'Общая отметка верха кухни',[
   ['ceiling','До потолка'],['height','Задать высоту верха']
  ],initial.upperLevelMode??(initial.upperTop==='open'||initial.upperTop==='trim'?'height':'ceiling'));
  const upperLine=mm(dimensions,'От пола до верха кухни, мм',initial.upperLine??Math.min(height,initial.lowerHeight+initial.apron+initial.upperHeight+(legacyTrim?(trim.style==='straight'?previousTrimHeight:previousTrimHeight+KITCHEN_CORNICE_THICKNESS):0)),500,height);
  const upperHeight=mm(dimensions,'Высота корпуса верхнего шкафа, мм',initial.upperHeight,200,2000);
  upperHeight.readOnly=true;
  const upperTop=select(dimensions,'Верх шкафов',[
   ['open','Открытый торец'],['trim','Карниз']
  ],legacyTrim?'trim':'open');
  const mezzanine=fieldset(general,'Антресоль');
  const mezzOn=field(mezzanine,'Предусмотреть место для антресоли',Object.assign(node('input'),{type:'checkbox',checked:Boolean(initial.upperMezzanine)}));
  const mezz={...KITCHEN_MEZZANINE_DEFAULT,...initial.upperMezzanine};
  const mezzHeight=mm(mezzanine,'Высота антресоли, мм',mezz.height,150,1500);
  const mezzPosition=select(mezzanine,'Положение фасада антресоли',[
   ['flush','Заподлицо с фасадами верхнего ряда'],['project','С выступом']
  ],mezz.projection?'project':'flush');
  const mezzProjection=mm(mezzanine,'Выступ антресоли, мм',mezz.projection||100,1,300);
  const mezzNote=node('p','Антресоль добавляется вручную из каталога над выбранным верхним шкафом.');
  mezzanine.append(mezzNote);
  const trimControls=fieldset(general,'Карниз на крыше верхнего ряда');
  const trimStyle=select(trimControls,'Конструкция карниза',[['flat','Горизонтальный'],['straight','Прямой вертикальный']],trim.style??'flat');
  const trimHeight=mm(trimControls,'Высота прямого карниза, мм',trim.style==='straight'?trim.height:80,78,600);
  const cutaway=node('canvas');cutaway.width=258;cutaway.height=114;cutaway.setAttribute('role','img');
  trimControls.append(cutaway);
  const trimWidth=mm(trimControls,'Ширина карниза, мм',trim.width,40,250);
  const trimProjection=mm(trimControls,'Выступ карниза от переднего торца, мм',trim.projection,0,232);
  const topTrimValues=()=>trimStyle.value==='straight'?
   {style:'straight',height:trimHeight.valueAsNumber,width:trimWidth.valueAsNumber,projection:0}:
   {width:trimWidth.valueAsNumber,projection:trimProjection.valueAsNumber};
  const heightSettings=()=>({lowerHeight:lowerHeight.valueAsNumber,apron:apron.valueAsNumber,upperTop:upperTop.value,
   plinthHeight:planPlinth?plinth.valueAsNumber:null,worktopThickness:planWorktop?worktopThickness.valueAsNumber:null,
   upperLevelMode:upperLevelMode.value,upperLine:upperLevelMode.value==='height'?upperLine.valueAsNumber:null,
   upperTrim:upperTop.value==='trim'?topTrimValues():initial.upperTrim,
   upperMezzanine:mezzOn.checked?{height:mezzHeight.valueAsNumber,projection:mezzPosition.value==='project'?mezzProjection.valueAsNumber:0}:null});
  const section=document.createElementNS('http://www.w3.org/2000/svg','svg');
  section.setAttribute('viewBox','0 0 640 274');section.setAttribute('role','img');
  section.classList.add('kitchen-height-diagram');dimensions.append(section);
  function drawDimensions(){
   const ground=247,ceiling=33,scale=(ground-ceiling)/height;
   const trimOn=upperTop.value==='trim';
   upperLine.disabled=upperLevelMode.value==='ceiling';upperLine.parentElement.hidden=upperLine.disabled;
   for(const input of [mezzHeight,mezzPosition,mezzProjection]){
    input.disabled=!mezzOn.checked||input===mezzProjection&&mezzPosition.value!=='project';
    input.parentElement.hidden=input.disabled;
   }
   mezzNote.hidden=!mezzOn.checked;
   trimControls.hidden=!trimOn;
   const straight=trimStyle.value==='straight';
   trimHeight.parentElement.hidden=!straight;trimProjection.parentElement.hidden=straight;
   trimHeight.disabled=!trimOn||!straight;trimProjection.disabled=!trimOn||straight;
   trimStyle.disabled=trimWidth.disabled=!trimOn;
   if(trimOn){
    const c=cutaway.getContext('2d'),t=topTrimValues(),h=t.height??18;
    const k=Math.min(1,142/(t.width+18),82/h);
    c.clearRect(0,0,258,114);c.fillStyle='#ddc8a9';c.fillRect(6,87,146,18);
    c.fillStyle='#658673';c.fillRect(152+(t.projection-t.width-(straight?18:0))*k,87-18*k,t.width*k,18*k);
    if(straight){
     c.fillStyle='#94aa9d';c.fillRect(152-36*k,87-(h-20)*k,18*k,(h-38)*k);
     c.fillStyle='#32664d';c.fillRect(152-18*k,87-h*k,18*k,h*k);
    }
    c.fillStyle='#345641';c.font='14px sans-serif';c.fillText(h+' мм',174,68);
    cutaway.setAttribute('aria-label',trimStyle.selectedOptions[0].text+' · высота '+h+' мм');
   }
   const worktop=lowerHeight.valueAsNumber,gap=apron.valueAsNumber,e=worktop+gap;
   const foot=plinth.valueAsNumber,topThickness=worktopThickness.valueAsNumber;
   const validBase=plinth.validity.valid&&worktopThickness.validity.valid&&lowerHeight.validity.valid;
   const body=worktop-foot-topThickness;
   const support=plinthFeet.some(model=>model.height===foot);
   lowerSection.textContent=validBase?
    ('Корпус '+body+' мм · опоры '+foot+' мм · планка цоколя '+(foot-plinthClearanceMm)+' мм.'+
     (support?'':' Для этой высоты подберите опоры перед производством.')):'';
   let layout;
   try{layout=kitchenUpperDimensions(heightSettings(),a.room);}
   catch(error){upperHeight.value='';section.replaceChildren();section.setAttribute('aria-label',error.message);return;}
   const lower=ground-worktop*scale,upper=ground-e*scale,top=upper-layout.height*scale;
   const lowerBodyTop=lower+Math.max(2,topThickness*scale),plinthTop=ground-foot*scale;
   const mezzTop=top-layout.mezzanine*scale,trimTop=ground-layout.top*scale;
   const mark=(y,text)=>`<path d="M296 ${y}h37" stroke="#718a79"/><circle cx="296" cy="${y}" r="2.6" fill="#466752"/><text x="346" y="${y+5}">${text}</text>`;
   section.setAttribute('aria-label','Верх столешницы '+worktop+' мм. Толщина столешницы '+topThickness+
    ' мм. Высота цоколя '+foot+' мм. Фартук '+gap+' мм. Низ верхних шкафов '+e+' мм. Потолок '+height+' мм.');
   section.innerHTML=`<path d="M42 ${ceiling}H296M42 ${ground}H296" fill="none" stroke="#456552" stroke-width="2"/>
    <path d="M70 ${ceiling}V${ground}" stroke="#c3cdbf" stroke-width="2"/>
    ${validBase?'<rect x="76" y="'+plinthTop+'" width="186" height="'+Math.max(0,ground-plinthTop)+'" fill="#a69984"/>'+
    '<rect x="70" y="'+lowerBodyTop+'" width="198" height="'+Math.max(0,plinthTop-lowerBodyTop)+'" fill="#ddc8a9" stroke="#826c50"/>'+
    '<path d="M166 '+lowerBodyTop+'V'+plinthTop+'" stroke="#927c61"/><rect x="66" y="'+lower+'" width="207" height="'+
     (lowerBodyTop-lower)+'" rx="1" fill="#376149"/>':''}
    <rect x="70" y="${top}" width="183" height="${Math.max(0,upper-top)}" fill="#d2bd9b" stroke="#826c50"/>
    <path d="M161 ${top}V${upper}" stroke="#927c61"/>
    ${layout.mezzanine?`<rect x="70" y="${mezzTop}" width="183" height="${top-mezzTop}" fill="#e1cfb1" stroke="#826c50"/>`:''}
    ${trimOn?`<rect x="70" y="${trimTop}" width="183" height="${mezzTop-trimTop}" fill="#f1e4ce" stroke="#b09b7d"/>
    <path d="M66 ${trimTop}h191" stroke="#376149" stroke-width="3"/>`:''}
    <path d="M283 ${upper}V${lower}M278 ${upper}h10M278 ${lower}h10" stroke="#497a5d" stroke-width="1.5"/>
    <g fill="#203d2f" font-size="16" font-family="system-ui,sans-serif">
     ${mark(ceiling,'Потолок · '+height+' мм')}
     ${layout.mezzanine&&top-mezzTop>15?mark((mezzTop+top)/2,'Антресоль · '+layout.mezzanine+' мм'):''}
     ${mark(upper,'Низ верхнего ряда · '+e+' мм')}
     ${mark((upper+lower)/2,'Фартук · '+gap+' мм')}
     ${mark(lower,'Верх столешницы · '+worktop+' мм')}
     ${mark(ground,'Чистовой пол')}
    </g>`;
   upperHeight.value=layout.height;
  }
  for(const field of [dimensions,trimControls,mezzanine]){
   field.addEventListener('input',drawDimensions);field.addEventListener('change',drawDimensions);
  }
  const finish=fieldset(general,'Отделка');
  const facade=facadeSelector(finish,initial.frontMaterialId,path=>this.app.bridge.request(path));
  if(a.items.some(it=>it.assistant_carcass?.spec.kitchenModel||kitchenGroup(it))){
   const recolor=node('button','Применить 365 SWN ко всем фасадам');recolor.type='button';
   finish.append(recolor);
   recolor.onclick=async()=>{
    recolor.disabled=true;status.textContent='';
    try{
     await fetchKitchenFinishes(this.app.bridge);
     if(!d.open||a.state!==state)return;
     const count=this.kitchen.change('Единый декор фасадов кухни',()=>{
      const applied=applyKitchenFacadeMaterial(a,KITCHEN_OAK_FRONT);
      if(!applied)throw Error('Добавьте кухонный модуль с фасадами из ЛДСП.');
      return applied;
     });
     if(count){
      initial.frontMaterialId=KITCHEN_OAK_FRONT;facade.reset();
      this.app.sync();status.textContent='Декор 365 SWN применён ко всем фасадам кухни.';
     }
    }catch(error){status.textContent=error.message;}finally{recolor.disabled=false;}
   };
  }
  const readProduction=kitchenChoices(construction,initial,path=>this.app.bridge.request(path));
  const fillers=fieldset(open('Проставки и зашивки'),'Участок кухни');
  const wallForTrim=select(fillers,'Стена проставки',Object.keys(rowWalls).map(w=>[w,'Стена '+w]),this.wall);
  const tierForTrim=select(fillers,'Ряд проставки',[['base','Нижний'],['wall','Верхний'],['mezzanine','Антресоль']],this.tier);
  const sideForTrim=select(fillers,'Сторона проставки',[['left','Слева'],['right','Справа']],'right');
  const mountForTrim=select(fillers,'Вид проставки',[['wall','Добор до стены'],['overlay','Зашивка на торец · 18 мм']],'wall');
  const widthForTrim=mm(fillers,'Ширина проставки, мм',50,40,1200);
  const projectionForTrim=mm(fillers,'Выступ торцевой зашивки, мм',20,0,300);
  const resizeMode=select(fillers,'Как подогнать ряд',[
   ['spread','Распределить по фасадам'],['single','Уменьшить выбранный шкаф']
  ],'spread');
  const selectedCabinet=select(fillers,'Шкаф для уменьшения',[],'');
  const tallStart=select(fillers,'Начало планки пенала',[['plinth','От верха цоколя'],['floor','От чистового пола']],'plinth');
  const tallJoints=field(fillers,'Отметки стыков пенала, мм от пола',Object.assign(node('input'),{placeholder:'Автоматически'}));
  const preview=node('output'),previewButton=node('button','Показать перерасчёт'),applyTrim=node('button','Применить к ряду'),removeTrim=node('button','Убрать проставку');
  const trimActions=node('div');trimActions.className='kitchen-trim-actions';
  preview.setAttribute('role','status');
  for(const button of [previewButton,applyTrim,removeTrim])button.type='button';
  trimActions.append(previewButton,applyTrim,removeTrim);fillers.append(preview,trimActions);
  const setup=width=>({wall:wallForTrim.value,tier:tierForTrim.value,side:sideForTrim.value,
   mount:mountForTrim.value,width:width??(mountForTrim.value==='wall'?widthForTrim.valueAsNumber:18),
   thickness:18,projection:projectionForTrim.valueAsNumber,method:resizeMode.value,
   cabinetId:selectedCabinet.value,start:tallStart.value,
   joints:tallJoints.value.trim()?tallJoints.value.trim().split(/[\s,;]+/).map(Number):[]});
  const updateTrim=(reload=false)=>{
   preview.textContent='';
   let members=[];
   try{members=kitchenRowCandidates(a,setup()).members;}catch(error){preview.textContent=error.message;}
   if(reload){
    const saved=a.state.kitchenRowMargins?.[wallForTrim.value+'-'+tierForTrim.value];
    widthForTrim.value=Math.max(40,saved?.[sideForTrim.value]??50);
   }
   const chosen=selectedCabinet.value;
   selectedCabinet.replaceChildren(...members.filter(m=>!m.fixed).map(m=>new Option(m.name,m.id)));
   if([...selectedCabinet.options].some(o=>o.value===chosen))selectedCabinet.value=chosen;
   const end=sideForTrim.value==='left'?members[0]:members.at(-1),tall=isKitchenPenal(end?.item);
   for(const [input,visible] of [[selectedCabinet,resizeMode.value==='single'],
      [widthForTrim,mountForTrim.value==='wall'],[projectionForTrim,mountForTrim.value==='overlay'],[tallStart,tall],[tallJoints,tall]]){
    input.disabled=!visible;input.parentElement.hidden=!visible;
   }
   for(const button of [previewButton,applyTrim,removeTrim])button.disabled=!members.length;
  };
  for(const control of [wallForTrim,tierForTrim,sideForTrim])control.onchange=()=>updateTrim(true);
  for(const control of [mountForTrim,resizeMode])control.onchange=()=>updateTrim();
  for(const control of [widthForTrim,projectionForTrim,tallStart,tallJoints,selectedCabinet])control.oninput=()=>{preview.textContent='';};
  previewButton.onclick=()=>{
   try{
    const plan=fitKitchenRowAdjustment(a,setup());
    const lines=plan.placements.map(m=>m.name+' · '+(m.newWidth===m.width?m.width+(m.fixed?' мм, фикс.':' мм'):m.width+' → '+m.newWidth+' мм'));
    preview.replaceChildren(...lines.map(line=>node('div',line)));
   }catch(error){preview.textContent=error.message;}
  };
  const commitTrim=width=>{
   try{
    const plan=fitKitchenRowAdjustment(a,setup(width));
    if(this.kitchen.change('Проставки и зашивки кухни',()=>{
     a.state.items=plan.result;
     a.state.kitchenRowMargins={...a.state.kitchenRowMargins,[plan.key]:plan.margins};
     return true;
    })){
     this.app.sync();this.load();updateTrim();
     preview.textContent=width===0?'Проставка снята.':'Проставка добавлена, размеры ряда пересчитаны.';
    }
   }catch(error){preview.textContent=error.message;}
  };
  applyTrim.onclick=()=>commitTrim();
  removeTrim.onclick=()=>commitTrim(0);
  updateTrim(true);
  const catalogue=node('button','Модули кухни');catalogue.type='button';
  catalogue.onclick=()=>{
   d.close();
   if(this.dialog.open)this.dialog.close();
   globalThis.MF3D_STUDIO.openKitchenCatalogue();
  };
  const save=node('button','Применить параметры кухни');save.type='submit';save.className='primary';status.setAttribute('role','status');
  actions.append(status,catalogue,save);
  if(draft){name.value=draft.name;joint.value=draft.joint;drawJoint();}
  const readValues=()=>({...initial,...readProduction(),...heightSettings(),frontMaterialId:facade.read()});
  const account=node('div');construction.prepend(account);
  if(draft?.applied)account.append(node('strong','Выбран вариант «'+draft.applied+'»'));
  personalBar(account,this.app.bridge,'kitchen',part=>kitchenSettingsFor(readValues(),part),(part,settings,chosen)=>{
   const values=mergeKitchenSettings(readValues(),part,settings);
   if(part==='production'&&values.standards){
    // Leave dimensions already entered for this customer intact.
    const sizes=structuredClone(values.standards);
    if(lowerHeight.valueAsNumber!==initial.lowerHeight&&sizes.lower)delete sizes.lower.height;
    if(apron.valueAsNumber!==initial.apron)delete sizes.apron;
    if(upperLine.valueAsNumber!==initial.upperLine&&initial.upperLine!=null&&sizes.upper)delete sizes.upper.height;
    if(mezzOn.checked!==Boolean(initial.upperMezzanine)||mezzOn.checked&&mezzHeight.valueAsNumber!==initial.upperMezzanine?.height){
     delete sizes.loft;delete sizes.projection;
    }
    Object.assign(values,applySizes({...values,standards:sizes}),{standards:settings.standards});
   }
   d.close();this.openParameters({values,priceMode:priceMode.value,name:name.value,joint:joint.value,applied:chosen??draft?.applied});
  });
  articleSearch(account,form);
  form.append(scroll,actions);
  form.onsubmit=async e=>{
   e.preventDefault();if(!form.reportValidity()||save.disabled)return;
   save.disabled=true;status.textContent='';
   try{
    const values=readValues();
    values.upperHeight=kitchenUpperDimensions(values,a.room).height;
    await fetchKitchenFinishes(this.app.bridge,values.frontMaterialId,values.lowerDrawers,values.upperKB,values.standards);
    if(!d.open||a.state!==state)return;
    const ok=this.kitchen.change('Параметры кухни',()=>{
     applyKitchenParameters(a,values,true);
     setKitchenJoint(a,joint.value);
     a.state.albumSettings={...a.state.albumSettings};
     if(priceMode.value==='hide')a.state.albumSettings.hide_prices=true;
     else delete a.state.albumSettings.hide_prices;
     if(name.value.trim())titleField.value=name.value.trim();
     return true;
    });
    if(ok){d.close();if(this.dialog.open)this.load();this.app.sync();a.status('Параметры кухни применены');}
   }catch(error){status.textContent=error.message;}finally{save.disabled=false;}
  };
  const notes=node('details');notes.className='kitchen-manual';notes.append(node('summary','Служебные заметки'),this.notes.cloneNode(true));
  construction.append(notes);
  d.append(head,form);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();drawDimensions();
 }
 open(){this.wall='A';this.tier='base';this.planLength=null;this.bySize.open=false;this.conflicts.replaceChildren();this.load();this.dialog.showModal();this.parameters.focus();}
 load(){const saved=this.app.adapter.state.kitchenRowMargins?.[this.wall+'-'+this.tier];this.left=saved?.left??0;this.right=saved?.right??0;this.render();this.renderPlans();}
 renderPlans(){
  const a=this.app.adapter,root=this.plans;root.replaceChildren();
  const row=kitchenRowSpace(a.items,a.room,this.wall,'base');
  const label=node('label','Длина кухни, мм'),input=node('input');Object.assign(input,{type:'number',min:1600,max:Math.min(6000,row.remaining),step:1,value:this.planLength??Math.min(3000,Math.floor(row.remaining))});label.append(input);
  const wall=node('select');wall.setAttribute('aria-label','Стена для расстановки');for(const w of Object.keys(rowWalls))wall.add(new Option('Стена '+w,w));wall.value=this.wall;
  wall.onchange=()=>{this.wall=wall.value;this.planLength=null;this.load();};root.append(wall);
  const pictures=node('div');pictures.className='kitchen-recipe-grid';
  const feedback=node('p');feedback.setAttribute('aria-live','polite');
  for(const plan of kitchenCards){
   const card=node('button');card.type='button';card.className='kitchen-recipe-card';card.dataset.kitchenRecipe=plan.id;
   const picture=node('img');picture.alt='';picture.width=864;picture.height=648;picture.decoding='async';picture.loading='lazy';
   picture.src=new URL('./layout-card-images/'+plan.id+'.webp',import.meta.url);
   const caption=node('span');caption.append(node('strong',plan.name),node('small',kitchenFinishName+' · корпус 605 PO'),node('small','Мрамор Кандела F243 ST76 · '+plan.length+' мм'));
   card.append(picture,caption);card.onclick=()=>this.placeRecipe(plan,feedback);
   pictures.append(card);
  }
  root.append(pictures,feedback);
  const options=node('div');options.className='kitchen-layout-options';const source=node('select');source.setAttribute('aria-label','Источник модулей');
  source.add(new Option('Стандартные модули','standard'));source.add(new Option('Сначала мои модули','own'));
  const library=node('div');library.className='kitchen-layout-library';
  const hints=node('p');hints.setAttribute('aria-live','polite');
  const sourceLabel=node('label','Источник модулей');sourceLabel.append(source);
  this.sizePlans.replaceChildren(label,sourceLabel,library,hints,options);
  let rows=null,seq=0;
  source.onchange=async()=>{
   const request=++seq;rows=null;library.replaceChildren();options.replaceChildren();hints.textContent='';
   if(source.value!=='own'){update();return;}
   hints.textContent='Загружаем личные образцы…';
   try{
    const found=await listKitchenModules(this.app.bridge);
    if(request!==seq||!source.isConnected)return;
    rows=found.filter(r=>layoutCandidate(r.spec));
    hints.textContent=rows.length?'★ — копия вашего модуля без изменения размера. Остальные места займут стандартные шкафы. Для одинаковых размеров приоритет у первого выбранного образца.':'Сохраните прямой шкаф через «Сохранить модуль». Углы и вытяжку с каналом ставьте отдельно.';
    for(const r of rows){
     const label=node('label'),check=node('input');check.type='checkbox';check.checked=true;check.onchange=update;
     label.append(check,document.createTextNode(r.name+' · '+[r.spec.width,r.spec.height,r.spec.depth].join(' × ')));library.append(label);
    }
    update();
   }catch(e){if(request===seq)hints.textContent=e.message;}
  };
  const update=()=>{
   const length=input.valueAsNumber;this.planLength=Number.isFinite(length)?length:null;options.replaceChildren();
   const step=currentKitchenSetup(a)?.standards?.step??50;
   const own=source.value==='own';
   if(own&&!rows?.length)return;
   const selected=own?rows.filter((r,i)=>library.children[i].firstChild.checked):[];
   const proposals=!input.checkValidity()?[]:own?personalKitchenLayouts(length,selected,step):kitchenLayouts(length,false,step);
   options.append(node('small','Шаг доборных тумб · '+step+' мм. Размеры техники сохраняются.'));
   if(!proposals.length){options.append(node('p',own?'Нет подходящих образцов для этого участка. Измените выбор, длину или источник модулей.':'Для этой длины на выбранной стене нет готовой расстановки. Можно добавить шкафы по одному.'));return;}
   for(const proposal of proposals){
    const {plan,note,error}=kitchenLayoutOpenings(a,row,proposal);
    if(error){options.append(node('p',proposal.title+' · '+error));continue;}
    const card=node('article');card.append(node('strong',plan.title+(plan.used?' · своих модулей '+plan.used:'')));
    if(note)card.append(node('p',note));
    for(const [index,units] of [plan.upper,plan.lower].entries()){
     const band=node('div');band.className='kitchen-layout-band';band.setAttribute('aria-label',index?'Нижний ряд':'Верхний ряд');
     units.forEach((unit,i)=>{const slot=node('span',unit?unit.label+' '+unit.width:plan.windowSlots?.includes(i)?'Окно':plan.lower[i].hob?'Вытяжка':'Пенал');slot.style.flexGrow=plan.lower[i].width;slot.classList.toggle('empty',!unit);band.append(slot);});card.append(band);
    }
    card.append(node('small','Доборы слева и справа · '+plan.left+' и '+plan.right+' мм'));
    const choose=node('button',note?'Поставить с учётом окна':'Поставить эту кухню');choose.type='button';choose.onclick=async()=>{try{
     if(plan.used){
      choose.disabled=true;const original=JSON.stringify(a.items),bound=a.bridge.projectId?.();
      await prepareModules(this.app.bridge,plan);
      if(!choose.isConnected||!this.dialog.open)return;
      if(original!==JSON.stringify(a.items)||bound!==a.bridge.projectId?.())throw Error('Проект изменился. Откройте расстановку заново.');
     }
     const current=kitchenRowSpace(a.items,a.room,this.wall,'base');const ok=this.kitchen.change('Готовая расстановка кухни',()=>{
      startKitchenPlanning(a);return applyKitchenLayout(a,current,plan);
     });
     if(ok){this.dialog.close();this.app.sync();this.app.scene.fit('all');a.status('Кухня установлена. Нажмите на шкаф, чтобы открыть его параметры.');}
    }catch(error){this.conflicts.textContent=error.message;hints.textContent=error.message;}finally{choose.disabled=false;}};card.append(choose);options.append(card);
   }
  };input.oninput=update;update();
 }
 async placeRecipe(plan,feedback){
  if(this.picking)return;
  this.picking=true;
  const app=this.app,a=app.adapter,wall=this.wall,state=a.state;
  const ids=[DEFAULT_MATERIALS.body_variant_id,currentKitchenSetup(a)?.frontMaterialId??KITCHEN_OAK_FRONT,DEFAULT_WORKTOP_ID];
  feedback.textContent='Загружаем материалы…';
  try{
   await Promise.all(ids.map(async id=>{
    if(a.material(id))return;
    const material=await app.bridge.request('/catalogue/materials/'+encodeURIComponent(id));
    app.bridge.cacheMaterial(material);
   }));
   if(!this.dialog.open||!feedback.isConnected||a.state!==state)return;
   feedback.textContent='';
   if(!this.kitchen.change('Кухня по фотографии',()=>{
    startKitchenPlanning(a);return insertKitchenCard(a,wall,plan.id);
   }))return;
   this.dialog.close();app.sync();
   if(app.scene.mode==='3d'&&app.scene.fitKitchenForClient)app.scene.fitKitchenForClient('threeQuarter',{includeEquipment:true});
   else app.scene.fit('kitchen');
   a.status('Кухня добавлена в текущий проект.');
  }catch(error){
   feedback.textContent=error.message;
   if(this.dialog.open&&feedback.isConnected)feedback.scrollIntoView({block:'nearest'});
  }finally{this.picking=false;}
 }
 render(){
  const f=this.form;f.replaceChildren();
  const select=(title,rows,value,fn)=>{const label=node('label',title),s=node('select');s.setAttribute('aria-label',title);for(const [v,t] of rows)s.add(new Option(t,v));s.value=value??s.options[0]?.value;s.onchange=()=>fn(s.value);label.append(s);f.append(label);return s;};
  const number=(title,value,fn)=>{const l=node('label',title),i=node('input');Object.assign(i,{type:'number',min:0,max:12000,step:1,required:true,value});i.oninput=()=>{fn(i.valueAsNumber);this.update();};l.append(i);f.append(l);return i;};
  select('Стена',Object.keys(rowWalls).map(w=>[w,'Стена '+w]),this.wall,v=>{this.wall=v;this.load();});
  select('Ряд',[['base','Нижний'],['wall','Верхний']],this.tier,v=>{this.tier=v;this.load();});
  number('Добор слева, мм',this.left,n=>this.left=n);number('Добор справа, мм',this.right,n=>this.right=n);
  const a=this.app.adapter,kind=this.tier==='base'?'base_cabinet':'wall_cabinet';
  const native=Object.entries(globalThis.MF_CATALOGUE_ARTWORK).filter(([id])=>this.app.bridge.catalogue.bazisModules.some(t=>t.id===id&&t.module_type===kind));
  const models=kitchenModels.filter(m=>m.id!=='wall-loft'&&(this.tier==='base'?isBase(m.id)||isTall(m.id):m.id.startsWith('wall-')));
  const opts=[...models.map(m=>[m.id,m.name]),...native.map(([id,m])=>[id,m.title+' · БАЗИС'])];
  if(!opts.some(([k])=>k===this.model))this.model=opts[0][0];
  select('Следующий модуль',opts,this.model,v=>{this.model=v;this.render();});
  const src=native.find(([id])=>id===this.model);
  const draft=src?a.createDraft({bazis:this.model}):null;
  const w=this.model==='wall-corner'?1000:draft?.width??models.find(m=>m.id===this.model)?.defaultWidth??600;
  if(['base-basket','base-cargo','base-geo','wall-dryer','base-dishwasher'].includes(this.model)){
   const widths=this.model==='base-dishwasher'?[450,600]:this.model==='wall-dryer'?dryerWidths:pulloutWidths(this.model);
   this.width=select('Ширина модуля, мм',widths.map(n=>[n,n]),w,()=>this.update());
  }else{
   this.width=number('Ширина модуля, мм',w,()=>{});this.width.min=100;this.width.max=3000;
  }
  if(draft&&a.template(draft)?.production?.wall_special?.fixed_native)this.width.disabled=true;
  this.turnDepth=null;
  if(this.model==='base-corner'){
   this.hand=select('Сторона угла',[['left','Левый угол'],['right','Правый угол']],this.state().members.length?'right':'left',()=>this.update());
  }
  if(this.model==='wall-corner'){
   this.hand=select('ВМУД1 · сторона угла',[['left','Влево'],['right','Вправо']],this.state().members.length?'right':'left',()=>{
    this.turnDepth.value='';this.update();
   });
   this.turnDepth=number('Какой глубины будет следующий верхний шкаф? С задней стенкой, без фасада, мм','',()=>{});
   Object.assign(this.turnDepth,{min:200,max:832,placeholder:'Например, 303 или 340'});
  }
  const hobs=a.items.filter(it=>it.worktop_fixture?.kind==='hob'&&(it.rotation||0)===rowWalls[this.wall]);
  this.hob=null;
  if(this.tier==='wall'&&hobs.length)select('Расположение',[['','Справа по ряду'],...hobs.map(it=>[it.item_id,'По оси варочной · '+it.name])],'',id=>{this.hob=hobs.find(it=>it.item_id===id);this.update();});
  this.list=node('ol');this.summary=node('output');this.summary.setAttribute('aria-live','polite');this.submit=node('button','Добавить в ряд');this.submit.type='submit';f.append(this.list,this.summary,this.submit);this.update();
 }
 state(){const a=this.app.adapter;return kitchenRowSpace(a.items,a.room,this.wall,this.tier,this.left,this.right);}
 center(row){return this.hob?localPoint(this.hob,row.rotation).x+row.span/2+this.hob.worktop_fixture.offset_x:null;}
 cornerForRow(row,width){
  const a=this.app.adapter,fields=standardFields(a,'wall-corner');
  fields.width=width;fields.swing=this.hand.value;
  const o=fields.workshop;
  delete o.returnReference;delete o.returnDepth;delete o.returnProjection;
  const at=()=>{
   const spec=kitchenSpec({...fields,width:1000,workshop:{...o,returnDepth:303,returnProjection:18}});
   const box=surroundLayout(spec);
   return nextKitchenPosition(row,width,box.depth,kitchenWallOffset(spec,box),spec.elevation,this.center(row));
  };
  resolveUpperCorner(a,fields,null,at());
  if(o.returnReference)this.turnDepth.value=String(o.returnDepth);
  else if(this.turnDepth.readOnly)this.turnDepth.value='';
  this.turnDepth.readOnly=!!o.returnReference;
  if(!o.returnReference)o.returnDepth=this.turnDepth.valueAsNumber;
  return fields;
 }
 update(){
  this.submit.disabled=true;this.list.replaceChildren();this.summary.textContent='';
  try{const row=this.state(),w=Number(this.width.value);
   for(const m of row.members)this.list.append(node('li',m.name+' · '+Math.round(m.end-m.start)+' мм'));
   const endId=row.members.at(-1)?.id;
   const removable=endId&&this.app.adapter.items.find(p=>p.kitchen_trim?.appliance&&p.kitchen_trim.cabinet_id===endId&&p.kitchen_trim.side==='right');
   this.summary.textContent=removable?'Для следующего модуля '+Math.round(row.remaining)+' мм · при установке вплотную снимется боковина '+removable.blank_thickness_mm+' мм':
     'Свободно справа '+Math.round(row.remaining)+' мм';
   const appliance=this.model==='base-dishwasher',thickness=appliance?(standardFields(this.app.adapter,this.model).bodyThickness??18):0;
   const leftStop=appliance&&!row.members.length&&!this.left?thickness:0;
   const rightStop=appliance&&!(this.right&&Math.abs(row.remaining-w-leftStop)<=.5)?thickness:0;
   if(appliance&&row.remaining<w+leftStop+rightStop)throw Error('Для проёма '+w+' мм и наружных боковин нужно '+(w+leftStop+rightStop)+' мм.');
   if(leftStop+rightStop)this.summary.textContent+=' · боковины до пола +'+(leftStop+rightStop)+' мм';
   nextKitchenPosition(row,w,0,0,0,this.center(row));
   if(this.turnDepth){
    const fields=this.cornerForRow(row,w);
    if(!this.turnDepth.checkValidity())throw Error('Укажите глубину следующего верхнего шкафа.');
    kitchenSpec(fields);
    if(fields.workshop.returnReference)this.summary.textContent+=' · по соседнему шкафу '+fields.workshop.returnDepth+' мм';
   }
   this.summary.textContent+=' · после добавления '+Math.round(row.remaining-w-leftStop-rightStop-(this.center(row)==null?0:this.center(row)-w/2-row.start))+' мм';this.submit.disabled=false;
  }catch(e){this.summary.textContent+=(this.summary.textContent?' · ':'')+e.message;}
 }
 add(){
  if(!this.form.reportValidity()||this.submit.disabled)return;
  const a=this.app.adapter,row=this.state(),width=Number(this.width.value),center=this.center(row),start=center==null?row.start:center-width/2;
  try{const done=this.kitchen.change('Добавить модуль в кухонный ряд',()=>{
   startKitchenPlanning(a);let id;
   if(this.model.startsWith('bazis.')){
    const source=a.createDraft({bazis:this.model});
    const draft=dimensionPatch(a.state.kitchenParameters?.lowerHeight!=null?source:defaultLowerGola(source,a.bridge.catalogue.bazisModules),{width},a.room);
    const position=nextKitchenPosition(row,draft.width,draft.depth,kitchenSettings(draft)?.rearServiceGapMm??0,draft.elevation_mm??0,center);
    if(draft.module_type==='wall_cabinet'&&a.state.kitchenParameters?.lowerHeight==null)delete position.elevation_mm;
    const it={...draft,...position},error=a.validate(it);if(error)throw Error(error);a.insert(it);id=it.item_id;
   }else{
    const fields=this.turnDepth?this.cornerForRow(row,width):standardFields(a,this.model);fields.width=width;if(this.model==='wall-dryer')setDryerWidth(fields,width);if(fields.basketArticle){setBasketWidth(fields,width);if(width===450&&this.model==='base-geo')fields.depth=Math.max(525+(fields.backMount?.offset??0)+(fields.backMount?.width??0),fields.depth);}if(width>600&&!this.model.endsWith('-corner'))fields.swing='pair';
    if(this.model==='base-corner'){fields.swing=this.hand.value;fields.rearGap=CORNER_REAR_GAP;}
    const spec=kitchenSpec(fields),box=surroundLayout(spec),position=nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation,center);
    const test={item_id:'row-preview',module_type:'blank',base:'wall',...position,width:box.width,depth:box.depth,height:box.height-box.minY,elevation_mm:spec.elevation+box.minY};
    const issue=placementError(test,kitchenPlacementItems(a.items),a.room);if(issue)throw Error(issue);
    id=saveKitchen(a,{fields,rowPosition:position});
   }
   if(!row.members.length&&Math.abs(start-this.left)<=.5)addRowTrim(a,id,'left',this.left);
   const leftEnd=a.items.find(p=>p.kitchen_trim?.appliance&&p.kitchen_trim.cabinet_id===id&&p.kitchen_trim.side==='left');
   const actualStart=leftEnd?Math.max(start,leftEnd.blank_thickness_mm):start;
   if(Math.abs(actualStart+width-(row.span-this.right))<=.5)addRowTrim(a,id,'right',this.right);
   const key=this.wall+'-'+this.tier;
   a.state.kitchenRowMargins={...a.state.kitchenRowMargins,[key]:{...a.state.kitchenRowMargins?.[key],left:this.left,right:this.right}};
   return true;
  });
  if(done){a.notify();this.app.sync();this.update();this.renderPlans();}
  }catch(e){this.summary.textContent=e.message;}
 }
 updateOpenings(){
  const a=this.app.adapter;
  if(!a.items.some(it=>it.assistant_carcass?.spec.kitchenModel||kitchenGroup(it))){
   clearTimeout(this.motionTimer);this.motionKey=null;this.motionReport=null;this.alert.hidden=true;return;
  }
  const key=JSON.stringify([a.room,a.items.map(it=>[it.item_id,it.bazis_id,it.bazis_sha256,it.name,it.assistant_carcass?.name,it.x,it.z,it.elevation_mm,it.rotation,it.width,it.depth,it.height,
    it.blank_axis==='front'||it.item_id.endsWith(':bottom')?it.assistant_carcass?.spec:null,it.handles,it.kitchenFilling])]);
  if(key===this.motionKey){
   if(this.motionReport&&this.motionSelection!==a.selected?.item_id)this.paintOpeningAlert();
   return;
  }
  this.motionKey=key;this.motionReport=null;clearTimeout(this.motionTimer);this.alert.hidden=true;
  this.motionTimer=setTimeout(()=>{
   try{
    this.motionReport=kitchenOpeningReport(a.items,a.room,it=>a.template(it));
    this.paintOpeningAlert();
   }catch(e){this.alert.hidden=false;this.alert.classList.remove('other-modules');this.alert.textContent='Проверить открывание';this.alert.title=e.message;}
  },420);
 }
 paintOpeningAlert(){
  const selected=this.app.adapter.selected,r=this.motionReport;
  this.motionSelection=selected?.item_id;
  this.alert.hidden=!r.hits.length;
  if(this.alert.hidden)return;
  const scope=openingScope(r,selected);
  this.alert.classList.toggle('other-modules',scope.otherOnly);
  this.alert.textContent=scope.label;
  const title=scope.current?[scope.current.name+' · '+scope.status]:[];
  this.alert.title=[...title,...[...scope.here,...scope.elsewhere].slice(0,4).map(h=>h.name+' · '+h.text)].join('\n');
 }
 openReport(){
  const dialog=node('dialog'),head=node('header'),close=node('button','Закрыть'),list=node('div');
  dialog.className='kitchen-row-dialog kitchen-opening-dialog';dialog.setAttribute('aria-label','Проверка открывания');
  close.type='button';close.onclick=()=>dialog.close();
  head.append(node('h2','Проверка открывания'),close);list.className='kitchen-opening-list';
  dialog.append(head,list);document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  this.reportDialog?.close();this.reportDialog=dialog;this.check(list,dialog);dialog.showModal();
 }
 check(list=this.conflicts,dialog=this.dialog){
  try{this.showOpenings(list,dialog);}catch(e){list.textContent=e.message;}
 }
 showOpenings(list,dialog){
  const a=this.app.adapter,report=kitchenOpeningReport(a.items,a.room,it=>a.template(it));
  const scope=openingScope(report,a.selected);
  list.replaceChildren();
  const suggestions=new Map();
  const add=item=>{
   const key=item.id+'|'+item.text;
   if(!suggestions.has(key))suggestions.set(key,openingAdvice(a,item,report));
   const advice=suggestions.get(key);
   const card=node('article'),actions=node('div'),locate=node('button','Показать шкаф');
   const select=()=>{
    dialog.close();a.select(item.id);
    const picked=a.selected;
    this.app.scene.selectionScope='module';this.app.scene.pickedInterior=null;
    this.app.scene.cabinetSelection=picked?.assistant_carcass?.group_id??null;
    this.app.sync();this.app.scene.fit('selected');a.status(item.name+' · '+item.text+'. '+advice.text);
    return picked;
   };
   locate.type='button';locate.onclick=select;
   card.append(node('b',item.name),node('span',item.text),node('p',advice.text),actions);
   actions.append(locate);
   const source=a.items.find(it=>it.item_id===item.id);
   if(item.moving?.startsWith('ручка')&&source?.assistant_carcass?.spec.kitchenModel){
    const fix=node('button','Настроить ручку');fix.type='button';
    fix.onclick=()=>{if(select()?.item_id===item.id)this.kitchen.edit('handles');};actions.append(fix);
   }
   if(source?.assistant_carcass?.spec.kitchenModel||source?.kitchenFilling){
    const edit=node('button',advice.doubleTrim?'Примерить бленду 50 × 50':advice.side?'Примерить петли '+(advice.side==='right'?'справа':'слева'):'Открыть параметры');
    edit.type='button';edit.onclick=()=>{
     if(select()?.item_id!==item.id)return;
     this.kitchen.edit('size');
     if(!this.kitchen.dialog.open)return;
     if(advice.doubleTrim){
      this.kitchen.fields.workshop.cornerLayout='handles';
      this.kitchen.render();return;
     }
     if(!advice.side)return;
     const control=this.kitchen.form.elements.namedItem('swing');
     if(!control||control.disabled||!Array.from(control.options).some(o=>o.value===advice.side))return;
     control.value=advice.side;control.dispatchEvent(new Event('change'));
     this.kitchen.form.elements.namedItem('swing')?.focus();
    };actions.append(edit);
   }
   list.append(card);
  };
  if(scope.current){
   list.append(node('strong','Выбрано · '+scope.current.name),node('span',scope.status));
   scope.here.forEach(add);
  }
  if(scope.elsewhere.length){
   list.append(node('strong',scope.current?'Остальные модули':'Вся кухня'));
   scope.elsewhere.forEach(add);
  }
  list.append(node('p','Вся кухня. Проверено траекторий: '+report.checked+'. Пересечений: '+report.hits.length+'. Требуют ручной проверки: '+report.unknown.length+'.'));
 }
 dispose(){clearTimeout(this.motionTimer);this.reportDialog?.close();this.alert.remove();this.button.remove();this.dialog.remove();}
}
