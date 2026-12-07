import {newDesk,newDeskHutch,maxDeskWidth,deskSpec} from './desk-layout.mjs';
import {hasDoor,hasDrawers,hasShelves,newDresser,setDresserLayout,syncDresser} from './dresser-layout.mjs';
import {tvDresser} from './furniture-picker.mjs';
import {photoFurniturePlans,photoNames} from './photo-layouts.mjs';
import {furnitureMeasures,measureAxes,resizePhotoBody,sizeLines} from './photo-dimensions.mjs';
import {applyAssistantPlan,fillingSummary} from './assistant-model.mjs';
import {buildCarcass,CARCASS_BACK_MATERIAL_ID} from './carcass-model.mjs';
import {preparePhotoAssembly} from './photo-assembly.mjs';
import {wardrobeDrawing} from './wardrobe-drawing.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {nicheSlot} from './wardrobe-layout.mjs';
import {fitRodDepth,newRod,rodRoom} from './wardrobe-rods.mjs';
import {photoWardrobeFields,photoWardrobeFront} from './photo-wardrobe.mjs';
import {checkDrawerHandle,doorHardware,drawerFacades,handlePlacement} from './wardrobe-door-layout.mjs';
import {newWardrobe,searchQuestionnaireMaterials,wardrobeSpec} from './wardrobe-questionnaire.mjs';

const el=(tag,label='')=>Object.assign(document.createElement(tag),{textContent:label});
const maxFileSize=12*1024*1024,maxPreparedSize=1024*1024;
const allowedTypes=['image/jpeg','image/png','image/webp'];
const imageSlots=[['exterior','Внешний вид'],['interior','Наполнение']];
const photoExample='/ui/showroom/wardrobe-open.webp';
const photoPullArticle='127170';
const centeredPull=()=>({article:photoPullArticle,edge:'top',from:'center',offset:0,inset:0,centerHeight:true});
const dimensionFields=[['width','Ширина, мм'],['height','Высота, мм'],['depth','Глубина, мм']];
const action=(text,run)=>Object.assign(el('button',text),{type:'button',onclick:run});

function typedCabinets(input){
 const lines=input.trim().split(/\n+/).map(line=>line.trim()).filter(Boolean);
 if(lines.length>8)throw Error('Укажите размеры не более восьми корпусов.');
 return lines.map((line,i)=>{
  const parts=line.replace(/\s*мм\s*/gi,'').split(/\s*[xх×*]\s*/i);
  const limits=[[200,2400],[200,3000],[200,1200]];
  if(parts.length>3||parts.some((part,j)=>!/^\d+$/.test(part)||Number(part)<limits[j][0]||Number(part)>limits[j][1]))
   throw Error('Размеры корпуса '+(i+1)+' укажите как ширину или Ш × В × Г в миллиметрах.');
  return Object.fromEntries(parts.map((part,j)=>[dimensionFields[j][0],Number(part)]));
 });
}

export function referenceFields(fields,plan){
 const draft=photoFields(fields,plan);
 return Object.assign(draft,plan.dimensions);
}

function photoFields(fields,plan){
 const sections=plan.sections?.length?plan.sections:[{}];
 if(plan.product==='desk'){
  const desk=newDesk(plan.desk_layout??'straight');
  if(plan.desk_hutch){
   desk.deskHutch=newDeskHutch();
   desk.deskHutch.depth=Math.max(280,Math.min(desk.deskHutch.depth,(plan.dimensions?.depth??desk.depth)-140));
   desk.deskHutch.handle=centeredPull();
  }
  return desk;
 }
 if(['dresser','tv','bench'].includes(plan.product)){
  const dresser=plan.product==='tv'?tvDresser(newDresser()):newDresser();
  if(plan.product==='bench'){
   dresser.height=450;dresser.depth=400;dresser.width=800;
  }
  if(plan.product==='tv'&&!plan.sections?.length)return dresser;
  const kinds=sections.map(section=>section.drawers?section.doors?'mixed':'drawers':
    section.doors===0?section.shelves?'open':'media':plan.product==='bench'?'open':'shelves');
  dresser.width=Math.max(dresser.width,sections.length*360);
  setDresserLayout(dresser,kinds);
  dresser.dresser.bays.forEach((bay,i)=>{
   const section=sections[i];
   if(hasShelves(bay)&&section.shelves!=null)bay.shelves=Math.min(section.shelves,bay.kind==='mixed'?5:9);
   if(bay.shelves)dresser.height=Math.max(dresser.height,bay.shelves*82+120);
   if(hasDoor(bay)&&section.doors)bay.swing=section.doors===2?'pair':i<sections.length/2?'left':'right';
   if(hasDrawers(bay)&&section.drawers)bay.drawers=section.drawers;
   if(bay.kind==='media'&&plan.product==='tv')bay.cable='center';
   if(bay.kind==='mixed'){
    bay.clearHeight=bay.drawers*120;
    dresser.height=Math.max(dresser.height,bay.clearHeight+bay.shelves*82+210);
   }
  });
  return dresser;
 }
 if(plan.wardrobe_layout)return photoWardrobeFields(fields,plan);
 const doors=plan.door_count??Math.min(4,sections.reduce((count,section)=>count+(section.doors??0),0)),sectionShelves=sections.map(section=>
   Math.max(section.shelves??0,section.drawers&&(section.drawer_kind!=='external'||section.rail)?1:0));
 const width=doors===1?600:doors===2?Math.max(860,sections.length*300):Math.max(800,sections.length*360,(doors??0)*430);
 Object.assign(fields,{width,...plan.dimensions,
   sections:sections.length,sectionShelves,clearLayout:true});
 photoWardrobeFront(fields,doors);
 const placedRods=[];
 for(const [section,{drawers,drawer_kind,rail}] of sections.entries()){
  if(drawers){
   const kind=drawer_kind??(doors>0?'internal':'external');
   (fields.drawerBanks??=[])[nicheSlot(section,0)]={kind,layout:'equal',gap:3,faces:Array.from({length:drawers},()=>({height:null}))};
   if(fields.sectionShelves[section]){
    const levels=(fields.shelfLevels??=fields.sectionShelves.map(n=>Array(n).fill(null)));
    levels[section][0]={mode:'floor',mm:Math.max(250,drawers*115+60)};
   }
  }
  if(rail){
   const cell={section,level:drawers?1:0};
   const spec={...fields,shelves:Math.max(...fields.sectionShelves)};
   // Keep the draft editable even when an entered dimension needs correcting.
   let rod={id:crypto.randomUUID(),...cell,article:'22109',anchor:'top',offset:100};
   try{
    const room=rodRoom(spec,cell);
    rod=newRod(cell,room);
    const result=fitRodDepth(spec,rod,room,placedRods);
    if(result){rod=result.rod;placedRods.push(result.fitted);}
   }catch{/* The normal questionnaire will show the dimensional conflict. */}
   (fields.rods??=[]).push(rod);
  }
 }
 if(fields.drawerBanks)fields.drawerBanks=Array.from(fields.drawerBanks,bank=>bank??null);
 return fields;
}

export function seedPhotoHandles(fields,built){
 let changed=false;
 for(const leaf of built.doors){
  if(leaf.frame||fields.front?.handles?.[leaf.key])continue;
  const pull={article:photoPullArticle,edge:leaf.side==='left'?'right':'left',from:'center',offset:0,inset:Math.min(40,leaf.width/2)};
  try{handlePlacement(leaf,pull);}catch{continue;}
  (fields.front.handles??={})[leaf.key]=pull;
  changed=true;
 }
 for(const face of drawerFacades(built.spec,built.drawerBanks)){
  const raw=fields.drawerBanks[face.slot].faces[face.index];
  if(raw.handle||Math.max(face.width,face.height)<doorHardware[photoPullArticle].length)continue;
  const pull=face.width>=doorHardware[photoPullArticle].length?centeredPull():
   {article:photoPullArticle,edge:'left',from:'center',offset:0,inset:face.width/2};
  try{checkDrawerHandle(face,pull,built.doors);}catch{continue;}
  raw.handle=pull;changed=true;
 }
 return changed;
}

function proposedFilling(plan,option){
 if(plan.interior||plan.product==='desk'||plan.wardrobe_layout)return plan;
 const bays=plan.sections?.length?plan.sections:[{}];
 const first=bays[0];
 if(plan.product==='wardrobe'){
  const door_count=plan.door_count??Math.min(4,Math.max(1,Math.ceil(plan.dimensions.width/600)));
  const sections=bays.map((bay,i)=>{
   let target=i===0?{rail:true,shelves:1}:{shelves:4};
   if(option==='shelves')target={rail:false,shelves:4};
   if(option==='rail')target={rail:true,shelves:1};
   if(option==='drawers')target={rail:false,shelves:2,drawers:2,drawer_kind:'internal'};
   if(option==='empty')target={rail:false,shelves:0,drawers:0};
   return {...target,...Object.fromEntries(Object.entries(bay).filter(([,value])=>value!=null))};
  });
  return {...plan,door_count,sections};
 }
 if(option==='suggested'){
  if(plan.product==='tv'&&!plan.sections?.length)return plan;
  return {...plan,sections:bays.map(bay=>{
   const doors=bay.doors??(bay.drawers||plan.product==='bench'?0:1);
   const shelves=bay.shelves??(bay.drawers?0:plan.product==='bench'?1:2);
   return {...bay,doors,shelves};
  })};
 }
 const section=option==='drawers'?{shelves:1,drawers:2,doors:plan.product==='bench'?0:1}:
  option==='empty'?{shelves:0,doors:0}:{shelves:plan.product==='bench'?1:2,doors:plan.product==='bench'?0:first.doors??1};
 return {...plan,sections:bays.map(bay=>({...section,...(bay.drawers?{drawers:bay.drawers,doors:bay.doors}:{} )}))};
}

function builtPhotoFields(fields,seed){
 const spec=()=>{
  if(fields.desk){
   const spec=deskSpec(fields);fields.drawerBanks=spec.drawerBanks??null;return spec;
  }
  return wardrobeSpec(fields.dresser?syncDresser(fields):fields);
 };
 let built=buildCarcass(spec());
 if(seed&&seedPhotoHandles(fields,built))built=buildCarcass(spec());
 if(built.drawerIssues.length)throw Error(built.drawerIssues.join(' '));
 return built;
}

export function preparePhotoModel(plan,basis='finished',option='suggested',doorCount=plan.door_count){
 const filling=proposedFilling({...plan,door_count:doorCount},option);
 const make=dimensions=>referenceFields(newWardrobe(),{...filling,dimensions});
 let fields=make(plan.dimensions);
 const body=resizePhotoBody(fields,plan.dimensions,basis);
 if(measureAxes.some(key=>body[key]!=null&&body[key]!==fields[key]))fields=make(body);
 const built=builtPhotoFields(fields,true);
 const measures=furnitureMeasures(built.spec,built.envelope);
 const actual=basis==='finished'?measures.finished:measures.body;
 if(measureAxes.some(key=>plan.dimensions[key]!=null&&plan.dimensions[key]!==actual[key]))
  throw Error('Эта компоновка меняет заданные габариты. Проверьте размеры и конструкцию.');
 return {fields,built,measures};
}

function frontOptions(plan){
 const count=plan.door_count;
 return plan.product==='wardrobe'&&!plan.interior&&!plan.wardrobe_layout&&count!==0?
  [...new Set([count,...[2,3,4].filter(n=>n>(count??1))])]:[count];
}

function photoChoices(entry,basis){
 const choices=[],failures=new Map();
 for(const doors of frontOptions(entry.plan)){
  try{
   const model=preparePhotoModel({...entry.plan,dimensions:entry.sizes},basis,entry.option,doors);
   const doorCount=doors??model.built.doors.length;
   if(!choices.some(choice=>choice.doors===doorCount))choices.push({...model,doors:doorCount});
  }catch(error){failures.set(doors,error);}
 }
 if(!choices.length)throw failures.get(entry.doors)??failures.values().next().value??Error('Проверьте габариты и число корпусов.');
 const ready=choices.filter(choice=>!choice.built.rodIssues.length);
 return ready.length?ready:choices;
}

function copyReference(element){
 if(!element)return null;
 const canvas=element.cloneNode();
 canvas.getContext('2d').drawImage(element,0,0);
 return canvas;
}

function photoCards(ui,variants,options,reference,onBack,onDone){
 const section=el('section');section.className='photo-review';
 const title=el('h3','Корпуса по фото');
 const header=el('div');header.className='photo-review-tools';
 header.append(title,action('К фото и размерам',onBack));
 const deck=el('div');deck.className='photo-review-grid';
 const footer=el('div');footer.className='photo-review-tools';
 const output=el('p');output.setAttribute('role','status');
 const finish=action('Добавить в проект',add);
 const dimensions=el('p');
 footer.append(dimensions,finish);
 section.append(header,deck,footer,output);
 const failed=[];
 const drafts=variants.map(list=>{
  const counted={};
  return list.map((plan,i)=>{
   const label=photoNames[plan.product],number=(counted[label]??0)+1;counted[label]=number;
   const suffix=' · '+label.toLowerCase()+' '+number;
   const name=options.name?(list.length===1?options.name:options.name.slice(0,120-suffix.length)+suffix):
    list.length===1?label:label+' '+number;
   const entry={plan,name,position:i+1,sizes:{...plan.dimensions},option:'suggested',fields:null,
    materials:{...options.materials},edited:new Set()};
   try{entry.choices=photoChoices(entry,options.basis);entry.doors=entry.choices[0].doors;}
   catch(error){failed.push(name+' · '+error.message);entry.error=error.message;}
   return entry;
  });
 }).filter(list=>list.every(entry=>!entry.error));
 if(!drafts.length)throw Error(failed[0]+' Проверьте размеры и количество корпусов в форме.');
 let current=0,busy=false;
 const list=()=>drafts[current];
 if(drafts.length>1){
  const line=el('label','Разбиение ряда'),select=el('select');
  select.setAttribute('aria-label','Разбиение ряда');
  for(const [i,draft] of drafts.entries())select.append(Object.assign(el('option',draft.length+' корпуса'),{value:i}));
  select.onchange=()=>{current=select.selectedIndex;render();};line.append(select);header.append(line);
 }
 function totals(){
  const total=list().reduce((sum,entry)=>sum+(entry.sizes.width??0),0);
  dimensions.textContent='Общая ширина '+total+' мм'+(options.dimensions.width!=null&&options.dimensions.width!==total?
   ' · В исходной форме '+options.dimensions.width+' мм':'');
 }
 function draw(entry,art,alert,edit,detail,filling){
  let built;
  if(!entry.fields){
   entry.choices??=photoChoices(entry,options.basis);
   const chosen=entry.choices.find(choice=>choice.doors===entry.doors)??entry.choices[0];
   entry.doors=chosen.doors;entry.fields=chosen.fields;built=chosen.built;
  }
  built??=builtPhotoFields(entry.fields,false);
  const measures=furnitureMeasures(built.spec,built.envelope);
  entry.sizes={...(options.basis==='finished'?measures.finished:measures.body)};
  entry.spec=built.spec;entry.error=built.rodIssues.join(' ');
  art.innerHTML=wardrobeDrawing(built,entry.fields.desk?'body':'sections').svg;
  art.setAttribute('aria-label','Вид спереди. '+entry.name);
  detail.replaceChildren(...sizeLines(measures).map(line=>el('li',line)));
  filling.replaceChildren(...fillingSummary(built).map(line=>el('li',line)));
  const doorNote=entry.doors!=null&&entry.plan.door_count!=null&&entry.doors!==entry.plan.door_count?
   'Створок на фото '+entry.plan.door_count+'. Для заданной ширины подходит вариант · '+entry.doors+' створки.':
   entry.plan.groupingNote??'';
  alert.textContent=entry.error||doorNote;
  edit.disabled=busy;
 }
 function render(){
  output.textContent='';deck.replaceChildren();
  for(const entry of list()){
   const card=el('article');card.className='photo-cabinet-card';
   const heading=el('h4',entry.name),art=el('div');art.className='photo-cabinet-drawing';
   const description=el('p',entry.plan.interior?'Наполнение по фото':'Предложенное наполнение');
   const detail=el('ul');detail.className='photo-cabinet-measures';
   const filling=el('ul');filling.className='photo-cabinet-measures';
   const contents=el('details');contents.append(el('summary','Состав и фурнитура'),filling);
   const frontChoices=el('label','Количество створок'),frontPicker=el('select');
   frontPicker.setAttribute('aria-label','Количество створок');frontChoices.append(frontPicker);
   const sizes=el('div');sizes.className='photo-cabinet-dimensions';
   const alert=el('small');alert.setAttribute('role','status');
   const edit=action('Настроить',()=>{
    const type=['tv','bench'].includes(entry.plan.product)?'dresser':entry.plan.product;
    ui.open('create',type,entry.plan.product==='tv'?'tv':null,{
     ...entry.plan,basis:options.basis,dimensions:{...entry.sizes},name:entry.name,fields:entry.fields,
     materials:entry.materials,reference:copyReference(reference),
     onDraftSave(fields,materials,name){
      for(const key of measureAxes)if(fields[key]!==entry.fields[key])entry.edited.add(key);
      Object.assign(entry,{fields,materials,name,customized:true,choices:null});render();
     }
    });
   });
   const update=()=>{
    try{draw(entry,art,alert,edit,detail,filling);}
    catch(error){entry.error=error.message;alert.textContent=entry.error;art.replaceChildren();detail.replaceChildren();filling.replaceChildren();edit.disabled=true;}
    const choices=entry.choices??[];
    frontChoices.hidden=choices.length<2;
    frontPicker.replaceChildren(...choices.map(choice=>Object.assign(el('option',String(choice.doors)),{value:choice.doors})));
    if(choices.length)frontPicker.value=entry.doors;
    totals();finish.disabled=busy||list().some(unit=>unit.error);
   };
   update();
   const sizing=el('fieldset');sizing.className='photo-cabinet-sizing';
   sizing.append(el('legend',options.basis==='finished'?'Габариты готового изделия':'Размеры корпуса'),sizes);
   for(const [key,label] of dimensionFields){
    const rough=entry.plan['estimated'+key[0].toUpperCase()+key.slice(1)]&&!entry.edited.has(key);
    const wrap=el('label',label+(rough?' ≈':''));
    const input=Object.assign(el('input'),{type:'number',step:1,min:200,max:key==='depth'?1200:key==='height'?3000:2400,value:entry.sizes[key]??''});
    input.setAttribute('aria-label',label);
    function resize(){
     if(!input.value||!input.validity.valid){input.reportValidity();return;}
     entry.sizes[key]=input.valueAsNumber;entry.edited.add(key);wrap.firstChild.nodeValue=label;
     entry.choices=null;
     if(entry.customized&&entry.fields){
      const body=resizePhotoBody(entry.fields,entry.sizes,options.basis);
      if(entry.fields.overallHeight!=null)entry.fields.overallHeight+=body.height-entry.fields.height;
      Object.assign(entry.fields,body);
     }else entry.fields=null;
     update();
    }
    input.onchange=resize;
    input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();resize();}};
    wrap.append(input);sizes.append(wrap);
   }
   card.append(heading,art,description,sizing,detail,contents);
   if(!entry.plan.interior&&!entry.plan.wardrobe_layout&&entry.plan.product!=='desk'){
    const selector=el('label','Выбрать наполнение'),select=el('select');
    select.setAttribute('aria-label','Выбрать наполнение');
    const choices=[['suggested','Предложенное'],['shelves','Полки'],...(entry.plan.product==='wardrobe'?[['rail','Штанга и полка']]:[]),
     ['drawers','Полки и шуфляды'],['empty','Пустые секции']];
    for(const [key,label] of choices)select.append(Object.assign(el('option',label),{value:key}));
    select.value=entry.option;
    select.onchange=()=>{entry.option=select.value;entry.fields=null;entry.choices=null;entry.customized=false;update();};
    selector.append(select);card.append(selector);
   }
   frontPicker.onchange=()=>{entry.doors=Number(frontPicker.value);entry.fields=null;entry.customized=false;update();};
   card.append(frontChoices,alert,edit);deck.append(card);
  }
  totals();
 }
 async function add(){
  if(busy||list().some(entry=>entry.error))return;
  if(!ui.app.interaction.editable()){output.textContent='Сначала задайте размеры помещения. Черновики можно настроить в карточках.';return;}
  busy=true;section.querySelectorAll('button,input,select').forEach(control=>control.disabled=true);
  output.textContent='Проверяю детали, фурнитуру и место в помещении…';
  try{
   const defaults=new Map();
   const models=await Promise.all(list().map(async entry=>{
    const materials={...entry.materials};
    const standard={body:DEFAULT_MATERIALS.body_variant_id,front:DEFAULT_MATERIALS.front_variant_id,back:CARCASS_BACK_MATERIAL_ID};
    await Promise.all(Object.entries(standard).map(async ([role,id])=>{
     if(materials[role])return;
     if(!defaults.has(id))defaults.set(id,ui.app.bridge.material(id)??ui.app.bridge.request('/catalogue/materials/'+encodeURIComponent(id)));
     const material=await defaults.get(id);
     ui.app.bridge.cacheMaterial(material);materials[role]=material;
    }));
    return {name:entry.name,spec:entry.spec,materials};
   }));
   if(!section.isConnected||!section.closest('dialog')?.open)return;
   const pending=preparePhotoAssembly(ui.app.adapter,models);
   if(!ui.app.interaction.change('Мебель по фото',()=>applyAssistantPlan(ui.app.adapter,pending)))
    throw Error('Проверьте сообщение конструктора и попробуйте ещё раз.');
   ui.app.scene.cabinetSelection=ui.app.adapter.selected?.assistant_carcass?.group_id;
   ui.app.sync();ui.app.scene.fit(models.length>1?'all':'selected');
   ui.app.adapter.status('Мебель по фото добавлена. Корпусов: '+models.length+'.');onDone();
  }catch(error){busy=false;header.querySelectorAll('button,select').forEach(control=>control.disabled=false);render();output.textContent=error.message;}
 }
 render();return section;
}

async function preparePhoto(file){
 if(!allowedTypes.includes(file.type)||file.size>maxFileSize)
  throw Error('Выберите JPG, PNG или WebP до 12 МБ.');
 let bitmap;
 try{bitmap=await createImageBitmap(file);}
 catch{throw Error('Это фото не открывается. Выберите другой файл.');}
 try{
  const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height)),canvas=el('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
  if(!blob||blob.size>maxPreparedSize)throw Error('Фото слишком большое. Попробуйте снимок меньшего размера.');
  const encoded=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Не удалось прочитать фото.'));
   reader.readAsDataURL(blob);
  });
  return {canvas,encoded};
 }finally{bitmap.close();}
}

function photoMaterial(bridge,title){
 const box=el('fieldset');box.className='photo-material';
 const selected=el('p','По умолчанию');
 const label=el('label','Артикул или декор'),input=el('input');input.type='search';
 const find=el('button','Найти');find.type='button';
 const matches=el('div');matches.className='assistant-material-results';matches.setAttribute('aria-live','polite');
 let material=null,serial=0;
 find.onclick=async()=>{
  const search=++serial;find.disabled=true;matches.textContent='Поиск…';
  try{
   const results=await searchQuestionnaireMaterials(bridge,input.value,18);
   if(search!==serial)return;
   matches.replaceChildren();
   for(const result of results){
    const choice=el('button',result.name+' · '+result.thickness+' мм');choice.type='button';
    choice.onclick=()=>{
     material=result;bridge.cacheMaterial(result);selected.textContent=choice.textContent;
     matches.replaceChildren();find.focus();
    };
    matches.append(choice);
   }
   if(!results.length)matches.textContent='Подходящие материалы 18 мм не найдены.';
  }catch{if(search===serial)matches.textContent='Не удалось загрузить каталог. Попробуйте ещё раз.';}
  finally{if(search===serial)find.disabled=false;}
 };
 input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();find.click();}};
 const clear=el('button','По умолчанию');clear.type='button';clear.onclick=reset;
 function reset(){serial++;material=null;selected.textContent='По умолчанию';input.value='';find.disabled=false;matches.replaceChildren();}
 label.append(input);box.append(el('legend',title),selected,label,find,clear,matches);
 return {box,reset,get value(){return material;}};
}

export function photoDraftDialog(ui){
 const dialog=el('dialog');dialog.id='planner-photo-dialog';
 dialog.setAttribute('aria-labelledby','photo-draft-title');
 const head=el('div');head.className='assistant-head';const title=el('h2','Сделать по фото');title.id='photo-draft-title';
 const close=el('button','Закрыть');close.type='button';close.onclick=()=>dialog.close();head.append(title,close);
 const form=el('form');form.className='photo-draft-form';
 const controls=el('fieldset');controls.className='photo-draft-controls';
 const kind=el('label','Тип изделия'),type=el('select');
 type.setAttribute('aria-label','Тип изделия');
 for(const [id,title] of [['','Определить по фото'],...Object.entries(photoNames)]){
  const option=el('option',title);option.value=id;type.append(option);
 }
 kind.append(type);
 const nameLabel=el('label','Название изделия'),name=el('input');
 name.maxLength=120;name.placeholder='Например, шкаф в прихожую';nameLabel.append(name);
 const countLabel=el('label','Количество корпусов'),count=el('select');
 count.setAttribute('aria-label','Количество корпусов');
 for(const [value,title] of [['','Авто по фото'],...Array.from({length:8},(_,i)=>[String(i+1),String(i+1)])])
  count.append(Object.assign(el('option',title),{value}));
 countLabel.append(count);
 const details=el('div');details.className='photo-draft-inputs';details.append(kind,countLabel,nameLabel);
 const dimensionGroup=el('fieldset');dimensionGroup.className='photo-draft-measurements';
 const basisLabel=el('label','Размеры заданы для'),basis=el('select'),basisNote=el('small');
 basis.setAttribute('aria-label','Размеры заданы для');
 for(const [value,title] of [['finished','Готового изделия'],['carcass','Корпуса']])
  basis.append(Object.assign(el('option',title),{value}));
 basisLabel.append(basis);
 const measurements=el('div');measurements.className='photo-draft-inputs';
 const dimensions=dimensionFields.map(([key,title])=>{
  const label=el('label',title),value=el('input');value.type='number';value.step='1';value.placeholder='Оценить по фото';
  label.append(value);measurements.append(label);return [key,value];
 });
 const updateRanges=()=>{
  const carcass=basis.value==='carcass';
  const ranges=type.value==='desk'?(carcass?[[950,maxDeskWidth],[720,800],[450,750]]:[[950,maxDeskWidth],[720,1200],[450,980]]):
   [[200,12000],[200,3000],[200,1200]];
  dimensions.forEach(([,input],i)=>{[input.min,input.max]=ranges[i];});
  basisNote.textContent=carcass?'Прибавки к корпусу будут показаны рядом с готовыми габаритами.':
   'Опоры, фасады и задняя стенка учитываются внутри заданных габаритов.';
 };
 type.onchange=()=>{updateRanges();forgetAnalysis();};updateRanges();
 basis.onchange=updateRanges;
 const perCabinet=el('details'),listLabel=el('label','Корпуса слева направо, по одному в строке'),cabinetSizes=el('textarea');
 cabinetSizes.placeholder='900 × 2200 × 580\n750 × 2200 × 580';
 cabinetSizes.rows=3;cabinetSizes.maxLength=240;listLabel.append(cabinetSizes);
 perCabinet.append(el('summary','Размеры каждого корпуса'),listLabel,
  el('small','Можно ввести только ширину или Ш × В × Г в миллиметрах.'));
 dimensionGroup.append(el('legend','Общие размеры'),basisLabel,basisNote,measurements,perCabinet);
 const notesLabel=el('label','Что учесть в наполнении'),notes=el('textarea');
 notes.rows=2;notes.maxLength=500;
 notes.placeholder='Например, шкаф справа. Слева полки, справа штанга, внизу две шуфляды.';
 notes.oninput=()=>forgetAnalysis();
 notesLabel.append(notes);
 const materialRow=el('div');materialRow.className='photo-draft-materials';
 const materials={body:photoMaterial(ui.app.bridge,'Корпус'),front:photoMaterial(ui.app.bridge,'Фасады')};
 materialRow.append(materials.body.box,materials.front.box);
 const slots=el('div');slots.className='photo-draft-slots';
 const photos=new Map();
 const submit=el('button','Создать черновик');submit.type='submit';submit.className='assistant-primary';submit.disabled=true;
 const limit=el('small'),output=el('p');output.setAttribute('role','status');
 let request=0,busy=false,recognized=null;
 const sync=()=>{
  submit.disabled=busy||(!recognized&&(!ui.available||!ui.photoUnlimited&&ui.photoRemaining<=0))||![...photos.values()].some(slot=>slot.file);
  submit.textContent=recognized?'Пересобрать черновик':'Создать черновик';
  limit.hidden=!ui.available||ui.photoUnlimited;
  limit.textContent=limit.hidden?'':'Пробных распознаваний по фото осталось: '+ui.photoRemaining+'.';
 };
 function forgetAnalysis(){recognized=null;output.textContent='';sync();}
 for(const [key,name] of imageSlots){
  const label=el('label',name),input=el('input'),preview=el('span');
  input.type='file';input.accept=allowedTypes.join(',');preview.hidden=true;
  const slot={input,preview,file:null,prepared:null};photos.set(key,slot);
  input.onchange=()=>{
   const file=input.files[0]??null;
   slot.file=file;slot.prepared=null;preview.replaceChildren();preview.hidden=true;
   if(file){
    slot.prepared=preparePhoto(file).then(({canvas,encoded})=>{
     if(slot.file===file){preview.replaceChildren(canvas);preview.hidden=false;}
     return encoded;
    }).catch(error=>{
     if(slot.file===file){slot.file=null;input.value='';output.textContent=error.message;sync();}
     return null;
    });
   }
   forgetAnalysis();
  };
  label.append(input,preview);slots.append(label);
 }
 const photoHelp=el('div');photoHelp.className='photo-upload-help';
 const sample=el('details'),figure=el('figure'),image=el('img');
 image.src=photoExample;image.alt='Открытый шкаф, снятый целиком спереди. Видны полки, штанги и шуфляды.';
 image.loading='lazy';figure.append(image,el('figcaption','Снимите мебель целиком спереди. Для наполнения откройте двери, чтобы были видны полки, штанги и шуфляды.'));
 sample.append(el('summary','Пример подходящего снимка'),figure);
 photoHelp.append(el('p','JPG, PNG или WebP · до 12 МБ на снимок'),sample);
 controls.append(details,slots,photoHelp,dimensionGroup,materialRow,notesLabel);
 const content=el('div');content.className='photo-draft-content';
 const instructionsText=el('p','Загрузите внешний вид, наполнение или оба фото.');
 content.append(instructionsText,controls);
 const footer=el('div');footer.className='photo-draft-footer';footer.append(output,submit,limit);
 form.append(content,footer);
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  let explicit;
  try{explicit=typedCabinets(cabinetSizes.value);}
  catch(error){output.textContent=error.message;cabinetSizes.focus();return;}
  const requested=Object.fromEntries(dimensions.filter(([,input])=>input.value!=='').map(([key,input])=>[key,input.valueAsNumber]));
  const options={dimensions:requested,basis:basis.value,cabinetCount:count.value?Number(count.value):null,name:name.value.trim(),materials:Object.fromEntries(
   Object.entries(materials).filter(([,picker])=>picker.value).map(([role,picker])=>[role,picker.value]))};
  const layoutNotes=notes.value.trim();
  const instructions={...(type.value?{requested_type:type.value}:{}),
   ...(options.cabinetCount?{cabinet_count:options.cabinetCount}:{}),
   ...(Object.keys(requested).length||explicit.length?{dimension_basis:options.basis}:{}),
   ...(Object.keys(requested).length?{dimensions:requested}:{}),...(layoutNotes?{layout_notes:layoutNotes}:{}),
   ...(explicit.length?{cabinet_dimensions:explicit}:{})};
 const version=++request;busy=true;controls.disabled=true;sync();
 output.textContent=recognized?'Собираю наполнение по заданным размерам…':'Распознаю секции, полки, штанги и шуфляды…';
  try{
   const entries=[...photos].filter(([,slot])=>slot.file);
   const images=await Promise.all(entries.map(async ([key,{prepared}])=>[key,await prepared]));
   if(version!==request)return;
   if(images.some(([,encoded])=>!encoded))return;
   if(!recognized){
    const result=await ui.app.bridge.request('/3d-assistant/photo-draft','POST',
     {request_id:crypto.randomUUID(),...Object.fromEntries(images),...instructions},{timeoutMs:80000});
    if(version!==request||!dialog.open)return;
    ui.photoRemaining=result.remaining??ui.photoRemaining;
    if(result.state!=='ready')throw Error(result.message||'Черновик не создан.');
    if(result.plan.product==='unknown')throw Error('Мебель не удалось распознать. Попробуйте фото, где изделие видно целиком.');
    recognized={...result.plan,cabinet_dimensions:explicit.length?[]:result.plan.cabinet_dimensions};
   }
   const interior=photos.get('interior').file!=null;
   const slot=interior?photos.get('interior'):photos.get('exterior');
   const reference=slot.preview.querySelector('canvas');
   reference?.setAttribute('aria-label',interior?'Загруженное фото наполнения':'Загруженное фото внешнего вида');
   const variants=photoFurniturePlans(recognized,requested,explicit.length?explicit:(recognized.cabinet_dimensions??[]),interior,options);
   if(variants.length!==1||variants[0].length!==1||!interior||variants[0][0].groupingNote){
    const cards=photoCards(ui,variants,options,reference,()=>{
     cards.remove();footer.hidden=controls.hidden=instructionsText.hidden=false;
     output.textContent='';submit.focus();
    },()=>dialog.close());
    footer.hidden=controls.hidden=instructionsText.hidden=true;
    content.append(cards);content.scrollTop=0;cards.querySelector('button').focus();
    return;
   }
   const plan={...variants[0][0],name:options.name,materials:options.materials,basis:options.basis};
   const model=preparePhotoModel(plan,options.basis);
   plan.fields=model.fields;plan.measures=model.measures;plan.reference=copyReference(reference);
   ui.open('create',['tv','bench'].includes(plan.product)?'dresser':plan.product,plan.product==='tv'?'tv':null,plan);
   dialog.close();
  }catch(error){if(version===request)output.textContent=error.message;}
  finally{
   if(version===request){busy=false;controls.disabled=false;sync();}
  }
 };
 function reset(){
  request++;busy=false;recognized=null;controls.disabled=false;form.reset();updateRanges();
  content.querySelector('.photo-review')?.remove();footer.hidden=controls.hidden=instructionsText.hidden=false;perCabinet.open=false;
  for(const picker of Object.values(materials))picker.reset();
  for(const slot of photos.values()){
   slot.prepared=null;slot.file=null;slot.input.value='';slot.input.disabled=false;
   slot.preview.replaceChildren();slot.preview.hidden=true;
  }
  output.textContent=ui.available?(ui.photoUnlimited||ui.photoRemaining>0?'':'Пробные распознавания по фото закончились.'):
    'Распознавание по фото пока недоступно.';
  sync();
 }
 dialog.addEventListener('close',reset);
 dialog.append(head,form);document.body.append(dialog);
 return {dialog,show(){reset();dialog.showModal();content.scrollTop=0;photos.get('exterior').input.focus({preventScroll:true});},
  dispose(){reset();dialog.remove();}};
}
