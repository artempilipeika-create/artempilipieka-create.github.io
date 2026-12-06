import {newDesk,newDeskHutch,maxDeskWidth} from './desk-layout.mjs';
import {hasDoor,hasDrawers,hasShelves,newDresser,setDresserLayout} from './dresser-layout.mjs';
import {nicheSlot} from './wardrobe-layout.mjs';
import {newRod,rodRoom} from './wardrobe-rods.mjs';
import {photoWardrobeFields,photoWardrobeFront} from './photo-wardrobe.mjs';
import {checkDrawerHandle,doorHardware,drawerFacades,handlePlacement} from './wardrobe-door-layout.mjs';
import {newWardrobe,searchQuestionnaireMaterials,wardrobeSpec} from './wardrobe-questionnaire.mjs';

const el=(tag,label='')=>Object.assign(document.createElement(tag),{textContent:label});
const maxFileSize=12*1024*1024,maxPreparedSize=1024*1024;
const allowedTypes=['image/jpeg','image/png','image/webp'];
const imageSlots=[['exterior','Внешний вид'],['interior','Наполнение']];
const photoPullArticle='127170';
const centeredPull=()=>({article:photoPullArticle,edge:'top',from:'center',offset:0,inset:0,centerHeight:true});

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
 if(plan.product==='dresser'){
  const dresser=newDresser();
  const kinds=sections.map(section=>section.drawers?section.doors?'mixed':'drawers':
    section.doors===0?section.shelves?'open':'media':'shelves');
  dresser.width=Math.max(dresser.width,sections.length*360);
  setDresserLayout(dresser,kinds);
  dresser.dresser.bays.forEach((bay,i)=>{
   const section=sections[i];
   if(hasShelves(bay)&&section.shelves!=null)bay.shelves=Math.min(section.shelves,bay.kind==='mixed'?5:9);
   if(bay.shelves)dresser.height=Math.max(dresser.height,bay.shelves*82+120);
   if(hasDoor(bay)&&section.doors)bay.swing=section.doors===2?'pair':i<sections.length/2?'left':'right';
   if(hasDrawers(bay)&&section.drawers)bay.drawers=section.drawers;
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
 for(const [section,{drawers,drawer_kind,rail}] of sections.entries()){
  if(drawers){
   const kind=drawer_kind??(doors>0?'internal':'external');
   (fields.drawerBanks??=[])[nicheSlot(section,0)]={kind,layout:'equal',gap:3,faces:Array.from({length:drawers},()=>({height:null}))};
   if(fields.sectionShelves[section]){
    const levels=(fields.shelfLevels??=fields.sectionShelves.map(n=>Array(n).fill(null)));
    levels[section][0]={mode:'floor',mm:Math.max(300,drawers*125+54)};
   }
  }
  if(rail){
   const cell={section,level:drawers?1:0};
   const spec={...fields,shelves:Math.max(...fields.sectionShelves)};
   // Keep the draft editable even when an entered dimension needs correcting.
   let rod={id:crypto.randomUUID(),...cell,article:'22109',anchor:'top',offset:100};
   try{rod=newRod(cell,rodRoom(spec,cell));}catch{/* The normal questionnaire will show the dimensional conflict. */}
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
 for(const [id,title] of [['','Определить по фото'],['wardrobe','Шкаф'],['dresser','Комод или ТВ-тумба'],['desk','Письменный стол']]){
  const option=el('option',title);option.value=id;type.append(option);
 }
 kind.append(type);
 const nameLabel=el('label','Название изделия'),name=el('input');
 name.maxLength=120;name.placeholder='Например, шкаф в прихожую';nameLabel.append(name);
 const details=el('div');details.className='photo-draft-inputs';details.append(kind,nameLabel);
 const dimensionGroup=el('fieldset');dimensionGroup.className='photo-draft-measurements';
 const measurements=el('div');measurements.className='photo-draft-inputs';
 const dimensions=[['width','Ширина, мм'],['height','Высота, мм'],['depth','Глубина, мм']].map(([key,title])=>{
  const label=el('label',title),value=el('input');value.type='number';value.step='1';value.placeholder='По умолчанию';
  label.append(value);measurements.append(label);return [key,value];
 });
 const updateRanges=()=>{
  const ranges=type.value==='desk'?[[950,maxDeskWidth],[720,800],[450,750]]:[[200,2400],[200,3000],[200,1200]];
  dimensions.forEach(([,input],i)=>{[input.min,input.max]=ranges[i];});
 };
 type.onchange=()=>{updateRanges();forgetAnalysis();};updateRanges();
 dimensionGroup.append(el('legend','Размеры корпуса'),measurements);
 const notesLabel=el('label','Что учесть в наполнении'),notes=el('textarea');
 notes.rows=2;notes.maxLength=300;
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
  submit.disabled=busy||(!recognized&&(!ui.available||ui.photoRemaining<=0))||![...photos.values()].some(slot=>slot.file);
  submit.textContent=recognized?'Пересобрать черновик':'Создать черновик';
  limit.hidden=!ui.available;
  limit.textContent='Пробных распознаваний по фото осталось: '+ui.photoRemaining+'.';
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
 controls.append(details,slots,dimensionGroup,materialRow,notesLabel);
 const content=el('div');content.className='photo-draft-content';
 content.append(el('p','Загрузите один или два снимка. Укажите известные параметры, чтобы они сразу попали в черновик.'),
   controls,el('small','Накладные ручки ставятся сразу. Снимки отправляются на распознавание по кнопке.'));
 const footer=el('div');footer.className='photo-draft-footer';footer.append(output,submit,limit);
 form.append(content,footer);
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  const requested=Object.fromEntries(dimensions.filter(([,input])=>input.value!=='').map(([key,input])=>[key,input.valueAsNumber]));
  const options={dimensions:requested,name:name.value.trim(),materials:Object.fromEntries(
   Object.entries(materials).filter(([,picker])=>picker.value).map(([role,picker])=>[role,picker.value]))};
  const layoutNotes=notes.value.trim();
  const instructions={...(type.value?{requested_type:type.value}:{}),
   ...(Object.keys(requested).length?{dimensions:requested}:{}),...(layoutNotes?{layout_notes:layoutNotes}:{})};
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
    recognized=result.plan;
   }
   const plan={...recognized,...options};
   if(plan.product==='wardrobe'&&plan.wardrobe_layout){
    plan.fields=referenceFields(newWardrobe(),plan);
    wardrobeSpec(plan.fields);
    const slot=photos.get('interior').file?photos.get('interior'):photos.get('exterior');
    plan.reference=slot.preview.querySelector('canvas');
    plan.reference?.setAttribute('aria-label','Загруженное фото наполнения');
   }
   ui.open('create',plan.product,null,plan);
   dialog.close();
  }catch(error){if(version===request)output.textContent=error.message;}
  finally{
   if(version===request){busy=false;controls.disabled=false;sync();}
  }
 };
 function reset(){
  request++;busy=false;recognized=null;controls.disabled=false;form.reset();updateRanges();
  for(const picker of Object.values(materials))picker.reset();
  for(const slot of photos.values()){
   slot.prepared=null;slot.file=null;slot.input.value='';slot.input.disabled=false;
   slot.preview.replaceChildren();slot.preview.hidden=true;
  }
  output.textContent=ui.available?(ui.photoRemaining>0?'':'Пробные распознавания по фото закончились.'):
    'Распознавание по фото пока недоступно.';
  sync();
 }
 dialog.addEventListener('close',reset);
 dialog.append(head,form);document.body.append(dialog);
 return {dialog,show(){reset();dialog.showModal();content.scrollTop=0;photos.get('exterior').input.focus({preventScroll:true});},
  dispose(){reset();dialog.remove();}};
}
