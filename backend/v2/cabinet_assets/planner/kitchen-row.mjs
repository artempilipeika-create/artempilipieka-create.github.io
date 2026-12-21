import {kbChoices} from './kitchen-upper-kb-ui.mjs';
import {assemblyOptions} from './case-controls.mjs';
import {articleSearch,rowPullChoices} from './article-picker.mjs';
import {personalBar,mergeKitchenSettings,newKitchenSettings,kitchenSettingsFor} from './case-settings.mjs';
import {drawerSeriesOptions} from './kitchen-drawer-fit.mjs';
import {drawerSeriesPhoto} from './drawer-system-cards.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';
import {setKitchenJoint} from './kitchen-joint.mjs';
import {pulloutWidths,setBasketWidth} from './kitchen-baskets.mjs';
import {dryerWidths,setDryerWidth} from './wall-dryer.mjs';
import {isTall} from './kitchen-workshop.mjs?v=20261211-compact-corner';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
export {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {kitchenLayouts,applyKitchenLayout} from './kitchen-layouts.mjs?v=20261212-smart-wall';
import {insertKitchenCard,kitchenCards} from './ready-kitchens.mjs?v=20261209-kitchen-parameters';
import {defaultLowerGola} from './kitchen-execution.mjs';
import {localPoint} from './blank-bindings.mjs';
import {kitchenPlacementItems,kitchenWallOffset} from './assistant-model.mjs?v=20261211-corner-plinth';
import {kitchenModels,isBase,kitchenSpec} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {resolveUpperCorner,applyKitchenFacadeMaterial,applyKitchenParameters,fitKitchenRowAdjustment,standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {surroundLayout} from './wardrobe-surround.mjs';
import {DEFAULT_MATERIALS,DEFAULT_WORKTOP_ID,dimensionPatch,kitchenGroup,kitchenSettings,placementError} from './furniture-core.mjs';
import {kitchenOpeningReport} from './project-checks.mjs?v=20261210-loft-hardware';
import {rowWalls} from './wardrobe-row.mjs';
import {addRowTrim,isKitchenPenal} from './kitchen-trims.mjs';
import {kitchenRowCandidates} from './kitchen-row-adjustment.mjs';
import {plinthClearanceMm,plinthFeet,plinthFoot} from './plinth-options.mjs';
import {KITCHEN_PLANNING_DEFAULTS,KITCHEN_HANDLE_DEFAULT,KITCHEN_MEZZANINE_DEFAULT,KITCHEN_OAK_FRONT,KITCHEN_OAK_TEXTURE,kitchenFinishName,fetchKitchenFinishes,startKitchenPlanning,kitchenUpperDimensions} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
import {brandOf} from './pull-catalogue.mjs';
import {kitchenHandleCategories,kitchenHandleCategory,kitchenHandleFamily,kitchenHandleLabel,selectablePulls as kitchenPulls} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {hangerPicker} from './cabinet-hanger-ui.mjs';
import {projectBackMount} from './panel-machining.mjs';
import {edgingControls} from './edging.mjs';
import {DEFAULT_TOP_TRIM} from './kitchen-top-trims.mjs';
import photos from './door-photos/sources.json' with {type:'json'};

const node=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
export class KitchenRowUI{
 constructor(kitchen){
  this.kitchen=kitchen;this.app=kitchen.app;
  this.button=node('button','Собрать кухню');this.button.type='button';this.button.id='kitchen-row-open';this.button.onclick=()=>this.open();
  document.getElementById('reset-view').before(this.button);
  const d=this.dialog=node('dialog');d.id='kitchen-row-gallery';d.className='kitchen-row-dialog';d.setAttribute('aria-label','Собрать кухню');
  const head=node('header');head.append(node('h2','Собрать кухню'));
  const parameters=node('button','Параметры кухни');parameters.type='button';parameters.onclick=()=>this.openParameters();head.append(parameters);this.parameters=parameters;const close=node('button','Закрыть');close.onclick=()=>d.close();head.append(close);
  this.form=node('form');this.form.onsubmit=e=>{e.preventDefault();this.add();};
  this.notes=node('aside');const notes=this.notes;notes.className='kitchen-row-notes';notes.setAttribute('aria-label','Напоминание по исходникам Gola');
  notes.append(node('strong','Добавить два фрагмента БАЗИС с Gola'));
  const pending=node('ul');pending.append(node('li','Нижняя угловая тумба · стык Gola под 45° и примыкание бленды.'),node('li','НШД‑600 под духовку · Gola у нижней шуфляды, ниша 595 мм.'));notes.append(pending,node('small','Для сверки с вашей библиотекой. Обе тумбы уже можно поставить и изменить в каталоге кухни.'));
  const check=node('button','Проверить открывание');check.type='button';check.onclick=()=>this.check();
  this.conflicts=node('div');this.conflicts.setAttribute('aria-live','polite');this.plans=node('section');this.plans.className='kitchen-layouts';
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
  const finish=node('div');finish.className='kitchen-project-finish';
  const swatch=node('img');swatch.src=KITCHEN_OAK_TEXTURE;swatch.alt='Текстура дуба 365 SWN';swatch.width=64;swatch.height=42;
  finish.append(swatch,node('span','Белый корпус BYSPAN 605 PO · фасады '+kitchenFinishName));
  fieldset(general,'Отделка').append(finish);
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
      initial.frontMaterialId=KITCHEN_OAK_FRONT;
      this.app.sync();status.textContent='Декор 365 SWN применён ко всем фасадам кухни.';
     }
    }catch(error){status.textContent=error.message;}finally{recolor.disabled=false;}
   };
  }
  const backRows=[['module','По карточке корпуса'],['overlay','Накладная ХДФ'],['sides','В паз боковин'],['perimeter','В паз по кругу'],['quarter','В четверть обеих боковин']];
  const body=(title,value,row)=>{
   const isLower=row==='lower',penal=['penal','tall'].includes(row),supportsGola=row!=='upper'&&row!=='tall';
   const container=open(title),box=fieldset(container,penal?'Ручка и её положение':'Задняя стенка и положение ручки');
   const back=penal?null:select(box,isLower?'Задняя стенка нижнего ряда':'Задняя стенка верхнего ряда',backRows,value.back);
   const inset=penal?null:mm(box,'От заднего торца до начала паза, мм',value.backOffset??projectBackMount(value.back)?.offset??0,0,1195,.5);
   const handles=kitchenPulls.filter(([,p])=>supportsGola||kitchenHandleCategory(p)!=='gola');
   const categories=Object.entries(kitchenHandleCategories).filter(([id])=>supportsGola||id!=='gola');
   if(penal)categories.unshift(['module','По карточке пенала']);
   const brand=select(box,'Производитель ручек',[['AKS','AKS'],['Modus','Modus']],brandOf(value.pull?.article));
   const hasKB=row==='upper'&&initial.upperKB;
   if(hasKB)brand.value='Modus';
   brand.dataset.pullBrand=row;
   const handleCategory=select(box,'Категория ручки',categories,value.pull?kitchenHandleCategory(handles.find(([sku])=>sku===value.pull.article)?.[1]):'module');
   const handle=select(box,row==='tall'?'Ручка пеналов':penal?'Ручка нижней части пенала':isLower?'Ручка нижнего ряда':'Ручка верхнего ряда',[],null);
   const pull=value.pull??{...KITCHEN_HANDLE_DEFAULT,edge:'top'};
   const ref=node('figure');ref.className='kitchen-parameter-hardware';const photo=node('img'),caption=node('figcaption');photo.alt='';ref.append(photo,caption);box.append(ref);
   const edge=select(box,'Торец ручки',[['free','Свободная сторона фасада'],['top','Сверху'],['bottom','Снизу'],['left','Слева'],['right','Справа']],pull.edge);
   const from=select(box,'Вдоль выбранного торца',[['center','По центру'],['start','От начала'],['end','От конца']],pull.from);
   const offset=mm(box,'От края до первого отверстия, мм',pull.offset,0,2500,.5);
   const handleInset=mm(box,'От торца до оси ручки, мм',pull.inset,0,2500,.5);
   const anchor=select(box,'Отсчёт высоты',[['local','От фасада'],['floor','От чистового пола']],pull.floorHeight!=null?'floor':'local');
   const floor=mm(box,'Центр ручки от пола, мм',pull.floorHeight??(row==='upper'?1550:isLower?750:1000),0,8000,.5);
   const detail=node('small');box.append(detail);
   const drawing=node('canvas');drawing.width=360;drawing.height=100;drawing.setAttribute('role','img');box.append(drawing);
   function fillHandles(previous){
    const category=handleCategory.value;
    const choices=['module','none','kb'].includes(category)?[[category,handleCategory.selectedOptions[0].text]]:
     handles.filter(([sku,p])=>brandOf(sku)===brand.value&&kitchenHandleCategory(p)===category).map(([sku])=>[sku,kitchenHandleLabel(sku)]);
    handle.replaceChildren(...choices.map(([id,text])=>new Option(text,id)));
    if(choices.some(([id])=>id===previous))handle.value=previous;
    handle.disabled=['module','none','kb'].includes(category);
    handle.closest('label').hidden=category==='kb';
   }
   const kb=row==='upper'?kbChoices(box,initial.upperKB):null;
   const wall={hanger:initial.upperHanger??'auto'};
   let hangerUI;
   function refreshHanger(){
    if(row!=='upper')return;
    wall.backMount=projectBackMount(back.value,inset.valueAsNumber);
    hangerUI?.remove();
    hangerUI=hangerPicker(container,wall,v=>{
     wall.hanger=v;
     if(['63467','66754'].includes(v)&&!['perimeter','sides'].includes(back.value))back.value='perimeter';
     if(v==='84457')back.value='overlay';
     backInput(false);
     if(!inset.disabled&&['63467','66754','auto'].includes(v))inset.value=Math.max(Number(inset.value),v==='66754'?16:18);
     refreshHanger();draw();
    });
   }
   function backInput(reset){
    const mount=projectBackMount(back.value),grooved=mount?.kind==='groove';
    inset.disabled=!grooved;inset.closest('label').hidden=!grooved;
    inset.max=isLower&&back.value==='perimeter'?'75.5':'1195';
    if(reset&&row==='upper'&&(!grooved&&['63467','66754'].includes(wall.hanger)||back.value!=='overlay'&&wall.hanger==='84457'))wall.hanger='auto';
    if(reset&&grooved)inset.value=row==='upper'&&['auto','63467','66754'].includes(wall.hanger)?18:mount.offset;
    refreshHanger();
   }
   function categoriesForBrand(reset){
    const category=reset?'applied':handleCategory.value;
    const entries=brand.value==='Modus'?[...(kb?[['kb','В дне · KB 93 / 94 / 97']]:[]),['applied','Накладные RT'],['monblan','Торцевые RP'],['inset','Врезные TW · основа 18 мм'],['none','Без ручки'],...(penal?[['module','По карточке пенала']]:[])]:categories;
    handleCategory.replaceChildren(...entries.map(([key,label])=>new Option(label,key)));
    handleCategory.value=!reset&&hasKB?'kb':category;
    fillHandles(reset?null:pull.article);
    if(reset){edge.value='free';from.value='center';anchor.value='local';}
   }
   rowPullChoices(brand,handleCategory,handle,handles);
   categoriesForBrand(false);
   brand.onchange=()=>categoriesForBrand(true);
   if(back){backInput(false);back.onchange=()=>backInput(true);inset.addEventListener('change',refreshHanger);}
   handleCategory.onchange=()=>{
    fillHandles(handle.value);
    if(['inset','monblan'].includes(handleCategory.value))edge.value=row==='tall'?'free':supportsGola?'top':'bottom';
    if(handleCategory.value==='applied')edge.value='free';
   };
   const draw=()=>{
    if(kb){kb.group.style.display=handle.value==='kb'?'grid':'none';kb.group.disabled=handle.value!=='kb';}
    const article=handle.value,product=handles.find(([sku])=>sku===article)?.[1],mode=kitchenHandleFamily(product);
    const art=Object.values(photos).find(p=>p.pictured_article===article)??Object.values(photos).find(p=>p.shared_image_articles?.includes(article));
    const specific=Boolean(mode)&&mode!=='gola',placed=specific&&mode!=='inset';
    ref.hidden=!art;if(art){photo.src='/account/planner/door-photos/'+art.file;caption.textContent=kitchenHandleLabel(article,art)+((art.pictured_article!==article||art.shared_image_articles?.length>1)?' · фото серии':'');}
    edge.disabled=!specific;from.disabled=!placed;offset.disabled=!placed||from.value==='center';handleInset.disabled=!placed||mode==='monblan';
    edge.closest('label').hidden=!specific;
    for(const input of [from,offset,handleInset])input.closest('label').hidden=!placed;
    const vertical=['left','right','free'].includes(edge.value);
    const adjustable=placed&&(vertical||mode!=='monblan');
    anchor.closest('label').hidden=anchor.disabled=!adjustable;
    floor.closest('label').hidden=floor.disabled=!adjustable||anchor.value!=='floor';
    if(!floor.disabled){
     if(vertical)for(const c of [from,offset])c.closest('label').hidden=c.disabled=true;
     else handleInset.closest('label').hidden=handleInset.disabled=true;
    }
    detail.textContent=product?.modus?(mode==='inset'?'Вычет '+product.edgeRise+' мм · паз '+product.trialGrooveWidth+' × '+product.trialGrooveDepth+' мм':
     'Цеховая проба · '+(mode==='monblan'?'с тыла Ø3 × 3 мм':'сквозное Ø5 мм под М4')):'';
    drawing.hidden=article==='module'||article==='kb';
    const ctx=drawing.getContext('2d');ctx.clearRect(0,0,360,100);ctx.font='12px sans-serif';ctx.fillStyle='#52665a';ctx.save();
    if(back){
     ctx.fillText('Задняя стенка · вид сверху',16,15);
     ctx.fillRect(20,27,9,65);ctx.fillRect(102,27,9,65);
     const position=inset.disabled?{overlay:24,quarter:28,module:37}[back.value]:31+Math.min(46,(inset.valueAsNumber||0)*1.5);
     ctx.fillStyle='#a1896b';ctx.fillRect(back.value==='overlay'?20:26,position,back.value==='overlay'?91:79,4);
     if(!inset.disabled)ctx.fillText(inset.value+' мм',24,98);
    }else ctx.translate(-60,0);
    ctx.fillStyle='#52665a';ctx.fillText('Фасад и ручка',178,15);
    ctx.fillStyle='#ded0b8';ctx.fillRect(184,25,120,67);
    ctx.fillStyle='#315746';
    if(mode==='gola')ctx.fillRect(184,23,120,4);
    else if(mode==='inset'){
     if(['left','right','free'].includes(edge.value))ctx.fillRect(edge.value==='left'?184:301,25,3,67);
     else ctx.fillRect(184,edge.value==='top'?25:89,120,3);
    }
    else if(specific){
     const vertical=['free','left','right'].includes(edge.value);
     const along=from.value==='center'?.5:from.value==='start'?.22:.78;
     if(vertical)ctx.fillRect(edge.value==='left'?192:292,25+67*along-9,3,18);
     else ctx.fillRect(184+120*along-9,edge.value==='top'?31:83,18,3);
    }
    ctx.restore();
    drawing.setAttribute('aria-label',[back?.selectedOptions[0].text,handle.selectedOptions[0].text].filter(Boolean).join(' · '));
   };
   box.addEventListener('change',draw);container.addEventListener('toggle',draw);draw();
   return ()=>({hanger:wall.hanger,back:back?.value,backOffset:inset&&!inset.disabled?inset.valueAsNumber:null,
    kb:handle.value==='kb'?kb.read():undefined,
    pull:handle.value==='kb'?{...KITCHEN_HANDLE_DEFAULT,article:'none',edge:'bottom'}:handle.value==='module'?null:{article:handle.value,edge:edge.value,from:from.value,offset:Number(offset.value),inset:Number(handleInset.value),...(!floor.disabled?{floorHeight:floor.valueAsNumber}:{})}});
  };
  const lower=body('Нижний ряд · корпус и ручка',{back:initial.back,backOffset:initial.backOffset,pull:initial.lowerHandle},'lower');
  const hardware=fieldset(open('Нижний ряд · фурнитура'),'Петли и направляющие');
  const hinge=select(hardware,'Петли нижнего ряда',[
   ['','По модулю'],['112595','AKS PRIME 3D · 112595'],['71B3550','Blum CLIP top BLUMOTION · 71B3550']
  ],initial.lowerHinge??'');
  const hingePreview=node('div');hardware.append(hingePreview);
  const runners=select(hardware,'Система шуфляд нижнего ряда',[['','По модулю'],...drawerSeriesOptions],initial.lowerDrawers??'');
  const runnerBox=node('div'),runnerPreview=node('figure'),img=node('img'),description=node('figcaption');
  runnerPreview.className='kitchen-parameter-hardware';img.alt='';runnerPreview.append(img,description);
  const drawHardware=()=>{
   const card=hingePhotoCard(hinge.value);hingePreview.hidden=!card;
   if(card){card.className='kitchen-parameter-hardware';hingePreview.replaceChildren(card);}
   runnerPreview.hidden=!runners.value;
   if(!runnerPreview.hidden){
    img.src=drawerSeriesPhoto(runners.value==='legrabox'?'legrabox-m':runners.value);
    description.textContent=runners.selectedOptions[0].text+' · фото серии';
   }
  };
  runnerBox.append(runnerPreview);
  hardware.append(runnerBox,node('p','Можно сочетать разные марки. В тумбах с двумя и тремя фасадами высота и длина подбираются автоматически. Ручной выбор сохраняется.'));
  hinge.onchange=runners.onchange=drawHardware;drawHardware();
  const upper=body('Верхний ряд · корпус и ручка',{back:initial.upperBack,backOffset:initial.upperBackOffset,pull:initial.upperHandle},'upper');
  const tall=body('Пеналы · ручки',{pull:initial.tallHandle},'tall');
  const penal=body('Пенал под технику · нижняя ручка',{pull:initial.penalLowerHandle},'penal');
  const edging=edgingControls(construction,initial.edging);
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
  const cabinetOffsets=fieldset(open('Цоколь и отступы фасадов'),'Отступы от переднего края столешницы и фасада');
  const offsets=[
   ['profile','От столешницы до фасада с Gola, мм',200],['surface','От столешницы до фасада с ручкой, мм',200],
   ['plinth','От фасада до цоколя, мм',300]
  ].map(([key,title,max])=>[key,mm(cabinetOffsets,title,initial[key],0,max,.5)]);
  const catalogue=node('button','Модули кухни');catalogue.type='button';
  catalogue.onclick=()=>{
   d.close();
   if(this.dialog.open)this.dialog.close();
   globalThis.MF3D_STUDIO.openKitchenCatalogue();
  };
  const save=node('button','Применить параметры кухни');save.type='submit';save.className='primary';status.setAttribute('role','status');
  actions.append(status,catalogue,save);
  if(draft){name.value=draft.name;joint.value=draft.joint;drawJoint();}
  const builds=[['lower','Нижние тумбы'],['upper','Верхние шкафы'],['tall','Пеналы']].map(([tier,title])=>{
   const read=assemblyOptions(construction,initial.builds?.[tier],{
    title:title+' · конструктив и крепёж',fit:{bottom:true,top:tier!=='lower'},
    rails:tier==='lower',depth:tier==='upper'?317:510,base:tier==='upper'?'inset':'overlay'
   });
   return [tier,read];
  });
  const readValues=()=>{
   const low=lower(),high=upper();return {...initial,builds:Object.fromEntries(builds.map(([tier,read])=>[tier,read()])),
    back:low.back,upperBack:high.back,upperHanger:high.hanger,backOffset:low.backOffset,upperBackOffset:high.backOffset,edging:edging(),
    lowerHinge:hinge.value||undefined,lowerDrawers:runners.value||undefined,
    lowerHandle:low.pull,upperHandle:high.pull,upperKB:high.kb,tallHandle:tall().pull,penalLowerHandle:penal().pull,
    ...heightSettings(),
    ...Object.fromEntries(offsets.map(([k,i])=>[k,i.valueAsNumber]))};
  };
  const account=node('div');construction.prepend(account);
  personalBar(account,this.app.bridge,'kitchen',part=>kitchenSettingsFor(readValues(),part),(part,settings)=>{
   const values=mergeKitchenSettings(readValues(),part,settings);
   d.close();this.openParameters({values,name:name.value,joint:joint.value});
  });
  articleSearch(account,form);
  form.append(scroll,actions);
  form.onsubmit=async e=>{
   e.preventDefault();if(!form.reportValidity()||save.disabled)return;
   const values=readValues();
   save.disabled=true;status.textContent='';
   try{
    values.upperHeight=kitchenUpperDimensions(values,a.room).height;
    await fetchKitchenFinishes(this.app.bridge,values.frontMaterialId,values.lowerDrawers,values.upperKB);
    if(!d.open||a.state!==state)return;
    const ok=this.kitchen.change('Параметры кухни',()=>{
     applyKitchenParameters(a,values,true);
     setKitchenJoint(a,joint.value);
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
  const options=node('div');options.className='kitchen-layout-options';this.sizePlans.replaceChildren(label,options);
  const update=()=>{
   const length=input.valueAsNumber;this.planLength=Number.isFinite(length)?length:null;options.replaceChildren();
   const proposals=input.checkValidity()?kitchenLayouts(length):[];
   if(!proposals.length){options.append(node('p','Для этой длины на выбранной стене нет готовой расстановки. Можно добавить шкафы по одному.'));return;}
   for(const plan of proposals){
    const card=node('article');card.append(node('strong',plan.title));
    for(const [index,units] of [plan.upper,plan.lower].entries()){
     const band=node('div');band.className='kitchen-layout-band';band.setAttribute('aria-label',index?'Нижний ряд':'Верхний ряд');
     units.forEach((unit,i)=>{const slot=node('span',unit?unit.label+' '+unit.width:plan.lower[i].hob?'Вытяжка':'Пенал');slot.style.flexGrow=plan.lower[i].width;slot.classList.toggle('empty',!unit);band.append(slot);});card.append(band);
    }
    card.append(node('small','Доборы слева и справа · '+plan.left+' и '+plan.right+' мм'));
    const choose=node('button','Поставить эту кухню');choose.type='button';choose.onclick=()=>{try{
     const current=kitchenRowSpace(a.items,a.room,this.wall,'base');const ok=this.kitchen.change('Готовая расстановка кухни',()=>{
      startKitchenPlanning(a);return applyKitchenLayout(a,current,plan);
     });
     if(ok){this.dialog.close();this.app.sync();this.app.scene.fit('all');a.status('Кухня установлена. Нажмите на шкаф, чтобы открыть его параметры.');}
    }catch(error){this.conflicts.textContent=error.message;}};card.append(choose);options.append(card);
   }
  };input.oninput=update;update();
 }
 async placeRecipe(plan,feedback){
  if(this.picking)return;
  this.picking=true;
  const app=this.app,a=app.adapter,wall=this.wall,state=a.state;
  const ids=[DEFAULT_MATERIALS.body_variant_id,state.kitchenParameters?.frontMaterialId??KITCHEN_OAK_FRONT,DEFAULT_WORKTOP_ID];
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
  if(['base-basket','base-cargo','base-geo','wall-dryer'].includes(this.model)){
   const widths=this.model==='wall-dryer'?dryerWidths:pulloutWidths(this.model);
   this.width=select('Ширина модуля, мм',widths.map(n=>[n,n]),w,()=>this.update());
  }else{
   this.width=number('Ширина модуля, мм',w,()=>{});this.width.min=100;this.width.max=3000;
  }
  if(draft&&a.template(draft)?.production?.wall_special?.fixed_native)this.width.disabled=true;
  this.turnDepth=null;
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
   this.summary.textContent='Свободно справа '+Math.round(row.remaining)+' мм';
   nextKitchenPosition(row,w,0,0,0,this.center(row));
   if(this.turnDepth){
    const fields=this.cornerForRow(row,w);
    if(!this.turnDepth.checkValidity())throw Error('Укажите глубину следующего верхнего шкафа.');
    kitchenSpec(fields);
    if(fields.workshop.returnReference)this.summary.textContent+=' · по соседнему шкафу '+fields.workshop.returnDepth+' мм';
   }
   this.summary.textContent+=' · после добавления '+Math.round(row.remaining-w-(this.center(row)==null?0:this.center(row)-w/2-row.start))+' мм';this.submit.disabled=false;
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
    const spec=kitchenSpec(fields),box=surroundLayout(spec),position=nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation,center);
    const test={item_id:'row-preview',module_type:'blank',base:'wall',...position,width:box.width,depth:box.depth,height:box.height-box.minY,elevation_mm:spec.elevation+box.minY};
    const issue=placementError(test,kitchenPlacementItems(a.items),a.room);if(issue)throw Error(issue);
    id=saveKitchen(a,{fields,rowPosition:position});
   }
   if(!row.members.length&&Math.abs(start-this.left)<=.5)addRowTrim(a,id,'left',this.left);
   if(Math.abs(start+width-(row.span-this.right))<=.5)addRowTrim(a,id,'right',this.right);
   const key=this.wall+'-'+this.tier;
   a.state.kitchenRowMargins={...a.state.kitchenRowMargins,[key]:{...a.state.kitchenRowMargins?.[key],left:this.left,right:this.right}};
   return true;
  });
  if(done){a.notify();this.app.sync();this.update();this.renderPlans();}
  }catch(e){this.summary.textContent=e.message;}
 }
 check(){
  const a=this.app.adapter,report=kitchenOpeningReport(a.items,a.room,it=>a.template(it));this.conflicts.replaceChildren();
  this.conflicts.append(node('p','Проверено траекторий: '+report.checked+'. Пересечений: '+report.hits.length+'. Требуют ручной проверки: '+report.unknown.length+'.'));
  for(const item of [...report.hits,...report.unknown]){
   const b=node('button',item.name+' · '+item.text);b.type='button';b.onclick=()=>{
    this.dialog.close();a.select(item.id);const picked=a.selected;this.app.scene.cabinetSelection=picked?.assistant_carcass?.group_id??null;this.app.setView('top');this.app.sync();this.app.scene.fit('selected');a.status(item.text);
   };this.conflicts.append(b);
  }
 }
 dispose(){this.button.remove();this.dialog.remove();}
}
