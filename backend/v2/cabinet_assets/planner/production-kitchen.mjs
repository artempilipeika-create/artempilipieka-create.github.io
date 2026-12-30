import {fittingEditor} from './modus-install-ui.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import profiles from './modus-kitchen.json' with {type:'json'};
import {kbChoices,kbFinishes} from './kitchen-upper-kb-ui.mjs';
import {assemblyOptions} from './case-controls.mjs';
import {rowPullChoices} from './article-picker.mjs';
import {drawerSeriesOptions} from './kitchen-drawer-fit.mjs';
import {drawerSeriesPhoto} from './drawer-system-cards.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';
import {KITCHEN_OAK_FRONT,KITCHEN_OAK_TEXTURE,KITCHEN_HANDLE_DEFAULT,kitchenFinishName} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
import {brandOf} from './pull-catalogue.mjs';
import {kitchenHandleCategories,kitchenHandleCategory,kitchenHandleFamily,kitchenHandleLabel,selectablePulls as kitchenPulls} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {hangerPicker} from './cabinet-hanger-ui.mjs';
import {projectBackMount} from './panel-machining.mjs';
import {workshop} from './forest-workshop.mjs';
import {edgingControls} from './edging.mjs';
import photos from './door-photos/sources.json' with {type:'json'};
import {gapControls} from './facade-gaps.mjs';
const node=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
import {standardsEditor} from './standards-editor.mjs';
function runChoices(parent,tall,initial,slot){
 const group=document.createElement('fieldset');
 group.style.gridColumn='1/-1';parent.append(group);
 const make=(name,rows,v)=>{
  const label=document.createElement('label'),input=document.createElement('select');
  input.setAttribute('aria-label',name);label.append(name,input);group.append(label);
  for(const [key,text] of rows)input.add(new Option(text,key));
  if(v)input.value=v;
  return input;
 };
 const sku=make('Профиль Modus',tall?[['KB 81','KB 81 · между пеналами'],['KB 82','KB 82 · крайний']]:
  [['KB 92','KB 92 / 91'],['KB 96','KB 96 / 95 · LED']],initial?.sku);
 const color=make('Отделка профиля',[],null);
 const side=make(tall?'Сторона зазора':'Вывод LED',[['left','Слева'],['right','Справа']],tall?initial?.side:initial?.feed);
 const led=make('Подсветка профиля',[['off','Без ленты'],['on','Лента и рассеиватель']],initial?.light?'on':'off');
 function render(){
  const p=profiles.profiles[sku.value],shade=color.value||initial?.color;
  color.replaceChildren(...p.colors.map(k=>new Option(k+' · '+kbFinishes[k][0],k)));
  if(p.colors.includes(shade))color.value=shade;
  if(!group.disabled)sectionPicker(sku,{title:'Профиль ряда',slot:slot+'-kb'});
  led.parentElement.hidden=led.disabled=!p.led;
  side.parentElement.hidden=side.disabled=!tall&&(!p.led||led.value!=='on');
 }
 sku.onchange=led.onchange=render;render();
 return {group,render,read:()=>({sku:sku.value,color:color.value,...(tall?{side:side.value}:
  !led.disabled&&led.value==='on'?{light:true,feed:side.value}:{light:false})})};
}
export function kitchenChoices(construction,initial,request,account=false){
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
  const bodies={};
  const backRows=[['module','По карточке корпуса'],['overlay','Накладная ХДФ'],['sides','В паз боковин'],['perimeter','В паз по кругу'],['quarter','В четверть обеих боковин']];
  const body=(title,value,row)=>{
   const isLower=row==='lower',penal=['penal','tall'].includes(row),supportsGola=row!=='upper'&&row!=='tall';
   const container=open(title),box=fieldset(container,penal?'Ручка и её положение':'Задняя стенка и положение ручки');
   const back=penal?null:select(box,isLower?'Задняя стенка нижнего ряда':'Задняя стенка верхнего ряда',backRows,value.back);
   const inset=penal?null:mm(box,'От заднего торца до начала паза, мм',value.backOffset??projectBackMount(value.back)?.offset??0,0,1195,.5);
   if(!penal)bodies[row]={back,inset,box};
   const handles=kitchenPulls.filter(([,p])=>supportsGola||kitchenHandleCategory(p)!=='gola');
   const categories=Object.entries(kitchenHandleCategories).filter(([id])=>supportsGola||id!=='gola');
   if(penal)categories.unshift(['module','По карточке пенала']);
   const brand=select(box,'Производитель ручек',[['AKS','AKS'],['Modus','Modus']],brandOf(value.pull?.article));
   const hasKB=initial[row+'KB'];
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
   const fitting=fittingEditor(box,pull,undefined,handle);
   function fillHandles(previous){
    const category=handleCategory.value;
    const choices=['module','none','kb'].includes(category)?[[category,handleCategory.selectedOptions[0].text]]:
     handles.filter(([sku,p])=>brandOf(sku)===brand.value&&kitchenHandleCategory(p)===category).map(([sku])=>[sku,kitchenHandleLabel(sku)]);
    handle.replaceChildren(...choices.map(([id,text])=>new Option(text,id)));
    if(choices.some(([id])=>id===previous))handle.value=previous;
    handle.disabled=['module','none','kb'].includes(category);
    fitting.show(handle.value);
    sectionPicker(handle,{title:'Ручка Modus',slot:row});
    handle.closest('label').hidden=category==='kb';
   }
   const kb=row==='upper'?kbChoices(box,initial.upperKB):isLower||row==='tall'?runChoices(box,row==='tall',hasKB,row):null;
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
    const entries=brand.value==='Modus'?[...(kb?[['kb',isLower?'В ряду · KB 92 / 96':row==='tall'?'Вертикальный · KB 81 / 82':'В дне · KB 93 / 94 / 97']]:[]),['applied','Накладные RT'],['monblan','Торцевые RP'],['inset','Врезные TW · основа 18 мм'],['none','Без ручки'],...(penal?[['module','По карточке пенала']]:[])]:categories;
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
    if(kb){kb.group.style.display=handle.value==='kb'?'grid':'none';kb.group.disabled=handle.value!=='kb';if(!kb.group.disabled)kb.render?.();else if(kb.render)kb.group.querySelector('.mf-section-picker')?.remove();}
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
    detail.textContent=product?.modus&&!['TW 06','RT'].includes(product.series)&&!product.series.startsWith('RP ')?(mode==='inset'?'Вычет '+product.edgeRise+' мм · паз '+product.trialGrooveWidth+' × '+product.trialGrooveDepth+' мм':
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
   handle.addEventListener('change',()=>fitting.show(handle.value));
   box.addEventListener('change',draw);container.addEventListener('toggle',draw);draw();
   return ()=>({hanger:wall.hanger,back:back?.value,backOffset:inset&&!inset.disabled?inset.valueAsNumber:null,
    kb:handle.value==='kb'?kb.read():undefined,
    pull:handle.value==='kb'?{...KITCHEN_HANDLE_DEFAULT,article:isLower?'118124':'none',edge:isLower?'top':'bottom'}:handle.value==='module'?null:{...fitting.read(),article:handle.value,edge:edge.value,from:from.value,offset:Number(offset.value),inset:Number(handleInset.value),...(!floor.disabled?{floorHeight:floor.valueAsNumber}:{})}});
  };
  const entry=node('div');entry.className='forest-entry';construction.append(entry);
  const standards=standardsEditor(construction,initial.standards,request,account);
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
  construction.lastElementChild.querySelector('summary').textContent='Кромление · общее правило и пеналы';
  const cabinetOffsets=fieldset(open('Цоколь и отступы фасадов'),'Отступы от переднего края столешницы и фасада');
  const offsets=[
   ['profile','От столешницы до фасада с Gola, мм',200],['surface','От столешницы до фасада с ручкой, мм',200],
   ['plinth','От фасада до цоколя, мм',300]
  ].map(([key,title,max])=>[key,mm(cabinetOffsets,title,initial[key],0,max,.5)]);
  const readRows=workshop(entry,initial,edging,bodies,cabinetOffsets,offsets);
  const builds=[['lower','Нижние тумбы'],['upper','Верхние шкафы'],['tall','Пеналы']].map(([tier,title])=>{
   const read=assemblyOptions(construction,initial.builds?.[tier],{
    title:title+' · конструктив и крепёж',fit:{bottom:true,top:tier!=='lower'},
    rails:tier==='lower',depth:tier==='upper'?317:510,base:tier==='upper'?'inset':'overlay'
   });
   return [tier,read];
  });
  const gaps=[['lower','Нижние тумбы'],['upper','Верхние шкафы'],['tall','Пеналы']].map(([key,title])=>
   [key,gapControls(construction,title+' · зазоры фасадов',initial.facadeGaps?.[key])]);
  return ()=>{
   const low=lower(),high=upper(),rules=standards();
   for(const [k,selection] of [['lower',low],['upper',high]]){
    const tier=rules[k],r=tier?.rear;
    if(r&&selection.back==='perimeter'&&k==='lower'&&selection.backOffset+r.width>=80)throw Error('Паз нижнего ряда выходит за ширину царги 80 мм.');
    if(tier?.body&&selection.kb&&tier.body.thickness!==(selection.kb.sku==='KB 94'?16:18))throw Error('Толщина корпуса несовместима с '+selection.kb.sku+'.');
   }
   return {standards:rules,builds:Object.fromEntries(builds.map(([tier,read])=>[tier,read()])),
    back:low.back,upperBack:high.back,upperHanger:high.hanger,backOffset:low.backOffset,upperBackOffset:high.backOffset,edging:edging(),...readRows(),
    lowerHinge:hinge.value||undefined,lowerDrawers:runners.value||undefined,
    lowerHandle:low.pull,upperHandle:high.pull,upperKB:high.kb,lowerKB:low.kb,tallKB:tall().kb,tallHandle:tall().pull,penalLowerHandle:penal().pull,
    facadeGaps:Object.fromEntries(gaps.map(([key,read])=>[key,read()])),
    ...Object.fromEntries(offsets.map(([k,i])=>[k,i.valueAsNumber]))};
  };
}
export function facadeSelector(parent,initial,request){
 let id=initial??KITCHEN_OAK_FRONT,sequence=0;
 const display=node('div'),image=node('img'),label=node('span'),field=node('label','Фасады · ЛДСП 18 мм'),
  input=node('input'),find=node('button','Найти декор'),list=node('div');
 display.className='kitchen-project-finish';image.alt='';image.width=56;image.height=42;
 display.append(image,label);input.type='search';input.placeholder='Артикул или название';
 find.type='button';field.append(input);list.className='production-matches';
 parent.append(display,field,find,list);
 function set(card){
  id=card.variant_id;
  const url=card.visual?.preview_url||card.visual?.texture_url;
  if(url)image.src=url;image.hidden=!url;label.textContent=card.name;
 }
 function reset(){
  ++sequence;list.replaceChildren();input.value='';
  set({variant_id:KITCHEN_OAK_FRONT,name:'Фасады '+kitchenFinishName,visual:{preview_url:KITCHEN_OAK_TEXTURE}});
 }
 if(id===KITCHEN_OAK_FRONT)reset();else{
  image.hidden=true;label.textContent='Загружаем декор…';
  request('/catalogue/materials/'+encodeURIComponent(id)).then(c=>{
   if(id===c.variant_id)set(c);
  }).catch(()=>{if(id===initial)label.textContent='Декор недоступен. Выберите другой материал.';});
 }
 find.onclick=async()=>{
  const token=++sequence;list.textContent='Ищем…';
  try{
   const res=await request('/catalogue/materials?thickness=18&family=sheet&limit=100&personal=1&q='+encodeURIComponent(input.value.trim()));
   if(token!==sequence||!parent.isConnected)return;
   list.replaceChildren();
   for(const c of res.items.filter(c=>Number(c.thickness)===18&&c.variant_id&&(!c.family||c.family==='board')&&!/МДФ|MDF|фанера|столешница/i.test(c.name))){
    const b=node('button',c.name+' · '+(c.article??'18 мм'));b.type='button';b.className='secondary';
    const src=c.visual?.preview_url||c.visual?.texture_url;
    if(src){const img=node('img');img.src=src;img.width=36;img.height=36;img.alt='';b.prepend(img);}
    b.onclick=()=>{set(c);list.replaceChildren();input.value='';input.dispatchEvent(new Event('change',{bubbles:true}));};
    list.append(b);
   }
   if(!list.childElementCount)list.textContent='Подходящие плиты 18 мм не найдены.';
  }catch{if(token===sequence)list.textContent='Не удалось загрузить каталог. Повторите поиск.';}
 };
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find.click();}};
 return {read:()=>id,reset};
}
