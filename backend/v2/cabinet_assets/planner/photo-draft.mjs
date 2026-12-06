import {newDesk,newDeskHutch} from './desk-layout.mjs';
import {hasDoor,hasDrawers,hasShelves,newDresser,setDresserLayout} from './dresser-layout.mjs';
import {nicheSlot} from './wardrobe-layout.mjs';
import {newRod,rodRoom} from './wardrobe-rods.mjs';
import {setRowFront} from './wardrobe-door-ui.mjs';

const el=(tag,label='')=>Object.assign(document.createElement(tag),{textContent:label});
const maxFileSize=12*1024*1024,maxPreparedSize=1024*1024;
const allowedTypes=['image/jpeg','image/png','image/webp'];
const imageSlots=[['exterior','Внешний вид'],['interior','Наполнение']];

export function referenceFields(fields,plan){
 const sections=plan.sections?.length?plan.sections:[{}];
 if(plan.product==='desk'){
  const desk=newDesk(plan.desk_layout??'straight');
  if(plan.desk_hutch)desk.deskHutch=newDeskHutch();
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
 const doors=plan.door_count,sectionShelves=sections.map(section=>
   Math.max(section.shelves??0,section.drawers&&(section.drawer_kind!=='external'||section.rail)?1:0));
 const width=doors===1?600:doors===2?Math.max(860,sections.length*300):Math.max(800,sections.length*360,(doors??0)*430);
 Object.assign(fields,{width,
   sections:sections.length,sectionShelves,clearLayout:true});
 if(doors>0&&doors<3)fields.front={swing:doors===1?'left':'pair',offset:90,autoHinges:true};
 if(doors===3||doors===4)setRowFront(fields,doors===3?'triple':'four');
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
   (fields.rods??=[]).push(newRod(cell,rodRoom({...fields,shelves:Math.max(...fields.sectionShelves)},cell)));
  }
 }
 if(fields.drawerBanks)fields.drawerBanks=Array.from(fields.drawerBanks,bank=>bank??null);
 return fields;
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

export function photoDraftDialog(ui){
 const dialog=el('dialog');dialog.className='assistant-wizard furniture-choice-dialog photo-draft-dialog';
 dialog.setAttribute('aria-labelledby','photo-draft-title');
 const head=el('header');head.className='assistant-head';const title=el('h2','Сделать по фото');title.id='photo-draft-title';
 const close=el('button','Закрыть');close.type='button';close.onclick=()=>dialog.close();head.append(title,close);
 const form=el('form');form.className='photo-draft-form';
 const slots=el('div');slots.className='photo-draft-slots';
 const photos=new Map();
 const submit=el('button','Создать черновик');submit.type='submit';submit.className='assistant-primary';submit.disabled=true;
 const limit=el('small'),output=el('p');output.setAttribute('role','status');
 let request=0,busy=false;
 const sync=()=>{
  submit.disabled=busy||!ui.available||ui.photoRemaining<=0||![...photos.values()].some(slot=>slot.file);
  limit.hidden=!ui.available;
  limit.textContent='Пробных распознаваний по фото осталось: '+ui.photoRemaining+'.';
 };
 for(const [key,name] of imageSlots){
  const label=el('label',name),input=el('input'),preview=el('span');
  input.type='file';input.accept=allowedTypes.join(',');preview.hidden=true;
  const slot={input,preview,file:null,prepared:null};photos.set(key,slot);
  input.onchange=()=>{
   const file=input.files[0]??null;
   slot.file=file;slot.prepared=null;output.textContent='';preview.replaceChildren();preview.hidden=true;
   if(file){
    slot.prepared=preparePhoto(file).then(({canvas,encoded})=>{
     if(slot.file===file){preview.replaceChildren(canvas);preview.hidden=false;}
     return encoded;
    }).catch(error=>{
     if(slot.file===file){slot.file=null;input.value='';output.textContent=error.message;sync();}
     return null;
    });
   }
   sync();
  };
  label.append(input,preview);slots.append(label);
 }
 form.append(el('p','Добавьте снимок мебели снаружи, изнутри или оба. По фото откроется черновик с редактируемыми размерами и секциями.'),
   slots,el('small','По кнопке изображения отправляются на распознавание.'),limit,output,submit);
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  const version=++request;busy=true;sync();output.textContent='Распознаю мебель и наполнение…';
  for(const slot of photos.values())slot.input.disabled=true;
  try{
   const entries=[...photos].filter(([,slot])=>slot.file);
   const images=await Promise.all(entries.map(async ([key,{prepared}])=>[key,await prepared]));
   if(version!==request)return;
   if(images.some(([,encoded])=>!encoded))return;
   const result=await ui.app.bridge.request('/3d-assistant/photo-draft','POST',
    {request_id:crypto.randomUUID(),...Object.fromEntries(images)},{timeoutMs:50000});
   if(version!==request||!dialog.open)return;
   ui.photoRemaining=result.remaining??ui.photoRemaining;
   if(result.state!=='ready')throw Error(result.message||'Черновик не создан.');
   if(result.plan.product==='unknown')throw Error('Мебель не удалось распознать. Попробуйте фото, где изделие видно целиком.');
   ui.open('create',result.plan.product,null,result.plan);
   dialog.close();
  }catch(error){if(version===request)output.textContent=error.message;}
  finally{
   if(version===request){busy=false;for(const slot of photos.values())slot.input.disabled=false;sync();}
  }
 };
 function reset(){
  request++;busy=false;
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
 return {dialog,show(){reset();dialog.showModal();photos.get('exterior').input.focus();},
  dispose(){reset();dialog.remove();}};
}
