import {personalCatalogue,hardwareTypes,rules,currencies,readAttachment,binary,packCards,unpackCards,maxBackup,checkFit,placementProblem,freePosition} from './personal-hardware.mjs';
import {trialLayout,placeLayout,privateSchemes,measuredStroke} from './personal-trial.mjs';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,action,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b;};
const select=(name,rows,v)=>{
 const control=el('select');control.setAttribute('aria-label',name);
 for(const [key,title] of Object.entries(rows))control.add(new Option(title,key));
 if(v!=null)control.value=v;
 return control;
};
const labeled=(parent,title,control)=>{
 const label=el('label',title);
 control.setAttribute('aria-label',title);label.append(control);parent.append(label);return control;
};
const note=message=>el('small',message);
const dims=c=>[c.width,c.height,c.depth].map(n=>Number(n.toFixed(2))).join(' × ')+' мм';
const money=(n,c)=>n==null?'Стоимость не задана':n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+c.currency;
const usage='Личный каталог хранится в этом браузере для вашей учётной записи. До 300 карточек и 32 МБ в резервной копии. Скачайте копию перед очисткой данных или сменой устройства. Карточки не передаются в заказ, смету и БАЗИС.';
const axes=[['Width','Ширина'],['Height','Высота'],['Depth','Глубина']];
function filters(parent){
 const q=el('input');q.type='search';q.placeholder='Название, артикул, производитель';q.maxLength=140;q.setAttribute('aria-label','Поиск своей фурнитуры');
 const category=select('Категория каталога',{'':'Все категории',...hardwareTypes});
 parent.append(q,category);
 return {q,category,match:c=>(!category.value||c.category===category.value)&&
  [c.name,c.article,c.maker,c.finish].some(t=>t.toLocaleLowerCase('ru').includes(q.value.toLocaleLowerCase('ru').trim()))};
}
async function picture(file,caption,small=true){
 const canvas=el('canvas');canvas.width=small?180:510;canvas.height=small?116:330;
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',caption);
 const image=await createImageBitmap(new Blob([binary(file.data)],{type:file.type}));
 try{
  const k=Math.min(canvas.width/image.width,canvas.height/image.height),w=image.width*k,h=image.height*k;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
 }finally{image.close();}
 return canvas;
}
function preview(parent,file,caption,small){
 if(!file)return;
 const node=el('div');parent.append(node);
 picture(file,caption,small).then(canvas=>node.append(canvas)).catch(()=>node.append(note('Изображение не читается.')));
}
function cardButton(c,open){
 const card=btn('',open,'mp-item mf-hardware-card');
 card.setAttribute('aria-label',c.name+' · '+c.article);
 preview(card,c.photo,c.name,true);
 card.append(el('strong',c.name),note(c.maker+' · '+c.article),note([dims(c),c.finish,c.series&&c.photo?'Фото серии':''].filter(Boolean).join(' · ')));
 return card;
}
function backup(rows){
 const blob=new Blob([packCards(rows)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=el('a');
 link.download='MF-hardware-'+new Date().toISOString().slice(0,10)+'.json';
 link.href=url;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
}

export async function hardwareEditor(parent,account,onChange=()=>{},create=null){
 const panel=el('section',null,'mp-panel mp-stack'),bar=el('div',null,'mp-actions'),notice=el('p',null,'mp-status');
 const layout=el('div',null,'mp-layout'),aside=el('aside',null,'mp-side'),main=el('section',null,'mp-panel');
 notice.setAttribute('role','status');
 panel.append(el('h2','Моя фурнитура'),note(usage),bar,notice);layout.append(aside,main);parent.append(panel,layout);
 if(create){bar.remove();aside.remove();}
 let catalog,rows=[],dirty=false,busy=false,active=null;
 const setState=(d,b=false)=>{dirty=d;busy=b;layout.inert=bar.inert=busy;onChange(d,b);};
 const mayLeave=()=>!busy&&(!dirty||confirm('Закрыть карточку без сохранения изменений?'));
 const info=(message,bad=false)=>{notice.textContent=message;notice.classList.toggle('error',bad);};
 const archived=el('input');archived.type='checkbox';
 const {q,category,match}=filters(aside);
 labeled(aside,'Показать архив',archived);
 const list=el('div',null,'mp-stack mf-hardware-list'),more=btn('Показать ещё',()=>{limit+=12;display();});
 let limit=12;aside.append(list,more);
 function display(){
  list.replaceChildren();
  const found=rows.filter(({card:c})=>c.archived===archived.checked&&match(c));
  for(const row of found.slice(0,limit)){
   const tile=cardButton(row.card,()=>{if(mayLeave())edit(row);});
   tile.setAttribute('aria-pressed',String(row.id===active));list.append(tile);
  }
  more.hidden=found.length<=limit;
  if(!found.length)list.append(note(archived.checked?'В архиве нет подходящих карточек.':'Нет подходящих карточек. Проверьте поиск или добавьте модель.'));
 }
 q.oninput=category.onchange=archived.onchange=()=>{limit=12;display();};
 async function update(fn){
  if(busy)return;
  setState(dirty,true);info('Сохраняем в этом браузере…');
  try{
   const {row,message}=await fn();
   rows=await catalog.list();
   if(!panel.isConnected)return;
   if(create){setState(false);create.saved(row);return;}
   archived.checked=!!row?.card.archived;q.value=category.value='';
   edit(row??rows.find(r=>!r.card.archived));info(message);
  }catch(e){if(panel.isConnected){setState(dirty);info(e.message,true);notice.scrollIntoView({block:'nearest'});}}
 }
 function edit(row,copy=false){
  active=copy?null:row?.id;setState(copy);display();info('');
  const c=row?.card??{},saved=!!row&&!copy,files={photo:c.photo,drawing:c.drawing,fragment:c.fragment};
  const form=el('form',null,'mp-stack'),fields={};
  main.replaceChildren(form);
  const title=el('h2',saved?c.name:'Новая карточка фурнитуры');
  form.append(title,note('Справочная карточка. Перед применением на производстве проверьте исходную модель и присадку.'));
  const pair=()=>{const group=el('div',null,'mp-pair');form.append(group);return group;};
  const input=(parent,key,label,kind='text',required=false,max=20000)=>{
   const ctl=el(kind==='textarea'?'textarea':'input');
   if(kind==='textarea'){ctl.rows=3;ctl.maxLength=max;}
   else{
    ctl.type=kind;
    if(kind==='number')Object.assign(ctl,{step:'any',min:0,max});
    else ctl.maxLength=max;
   }
   ctl.name=key;ctl.required=required;ctl.value=copy&&key==='article'?'':c[key]??'';
   return fields[key]=labeled(parent,label,ctl);
  };
  const top=pair();
  fields.category=labeled(top,'Категория',select('Категория',hardwareTypes,c.category??create?.category));
  input(top,'name','Название','text',true,140);
  input(top,'maker','Производитель','text',true,100);
  input(top,'article','Артикул','text',true,100);
  input(top,'finish','Отделка или вариант','text',false,100);
  fields.currency=labeled(top,'Валюта',select('Валюта',Object.fromEntries(currencies.map(v=>[v,v])),c.currency));
  input(top,'price','Стоимость за штуку','number',false,99999999).step='.01';
  input(top,'clearance','Свободное место спереди, мм','number').placeholder='Для выдвижения';
  const travel=input(top,'travelMm','Прямой ход по паспорту, мм','number',false,3000);
  travel.min='1';travel.step='1';travel.placeholder='Только прямое выдвижение';
  form.append(note('Оставьте ход пустым для поворотных и неподвижных изделий. Ход нужен только для проверки перемещения в примерке.'));
  form.append(el('h3','Габариты и ограничения ниши'),note('Размеры в мм. Если минимум не указан, берётся габарит самой модели. Пустой максимум не ограничивает нишу.'));
  for(const [axis,label] of axes){
   const line=el('div',null,'mp-line');form.append(line);
   input(line,axis.toLowerCase(),label+' модели','number',true).min='.1';
   input(line,'min'+axis,label+' ниши от','number');
   input(line,'max'+axis,label+' ниши до','number');
  }
  form.append(el('h3','Пересчёт количества'));
  const how=pair();fields.rule=labeled(how,'Правило',select('Правило',rules,c.rule));
  const qty=input(how,'qty','Количество, шт.','number',false,1000),step=input(how,'step','Шаг, мм','number');
  qty.min=step.min='1';qty.step='1';
  const refresh=()=>{
   for(const [f,on] of [[qty,fields.rule.value==='fixed'],[step,fields.rule.value.startsWith('per')]]){
    f.parentElement.hidden=f.disabled=!on;f.required=on;
   }
  };
  fields.rule.onchange=refresh;refresh();
  form.append(note('При расчёте по шагу размер ниши делится на шаг с округлением вверх. Стоимость и количество видны только в примерке.'));
  form.append(el('h3','Фото, схема и исходная модель'));
  input(form,'source','Источник фотографии · ссылка поставщика или название мастерской','text',false,600);
  const series=el('input');series.type='checkbox';series.checked=!!c.series;labeled(form,'Общая фотография серии',series);
  const attachments=pair();
  for(const [key,caption] of [['photo','Фотография'],['drawing','Схема крепления и присадки'],['fragment','Фрагмент или модель БАЗИС']]){
   const block=el('div',null,'mp-stack'),file=el('input'),view=el('div'),model=key==='fragment';
   file.type='file';file.accept=model?'.fr3d,.b3d':'.jpg,.jpeg,.png';
   labeled(block,caption,file);block.append(note(model?'FR3D или B3D до 12 МБ. Хранится как вложение без запуска.':'JPEG или PNG до 3 МБ.'),view);
   const show=()=>{
    view.replaceChildren();
    if(!files[key])return;
    view.append(note(files[key].name));
    if(!model)preview(view,files[key],caption,false);
    view.append(btn('Убрать вложение',()=>{file.value='';files[key]=null;setState(true);show();}));
   };
   file.onchange=async()=>{
    if(!file.files[0])return;
    setState(true,true);
    try{
     const next=await readAttachment(file.files[0],model);
     if(!model)await picture(next,caption);
     files[key]=next;show();info('');
    }catch(e){info(e.message||'Ошибка чтения файла.',true);view.append(note('Не удалось прикрепить файл. Предыдущее вложение сохранено.'));}
    finally{file.value='';if(form.isConnected)setState(true);}
   };
   show();attachments.append(block);
  }
  input(form,'scheme','Способ крепления и опоры','textarea',false,2400);
  input(form,'drilling','Схема присадки · базы, оси, диаметры, глубины','textarea',false,2400);
  input(form,'notes','Особенности монтажа и ограничения','textarea',false,2000);
  const actions=el('div',null,'mp-actions'),save=el('button','Сохранить карточку');
  save.type='submit';actions.append(save);
  if(saved){
   actions.append(btn('Сделать копию',()=>{if(mayLeave())edit(row,true);}),
    btn('Скачать карточку',()=>backup([row])),
    btn(c.archived?'Вернуть из архива':'В архив',()=>{
     if(mayLeave())update(async()=>({row:await catalog.save({...c,archived:!c.archived},row),message:c.archived?'Карточка восстановлена.':'Карточка в архиве.'}));
    }));
  }
  form.append(actions);
  form.oninput=()=>{if(!busy)setState(true);};
  form.onsubmit=e=>{
   e.preventDefault();
   const values={...files,series:series.checked,archived:saved&&c.archived};
   for(const [key,ctl] of Object.entries(fields)){
    if(ctl.disabled)continue;
    values[key]=ctl.type==='number'?(ctl.value===''?null:ctl.valueAsNumber):ctl.value;
   }
   update(async()=>({row:await catalog.save(values,saved?row:null),message:'Карточка сохранена в личном каталоге.'}));
  };
 }
 try{
  catalog=personalCatalogue(account);rows=await catalog.list();if(!panel.isConnected)return;
 }catch(e){info(e.message,true);return;}
 if(create){edit();return;}
 const file=el('input');file.type='file';file.accept='.json';file.hidden=true;
 file.onchange=async()=>{
  const selected=file.files[0];file.value='';if(!selected||!mayLeave())return;
  setState(dirty,true);
  try{
   if(selected.size>maxBackup)throw Error('Размер архива не должен превышать 32 МБ.');
   const contents=await selected.text(),incoming=unpackCards(contents);
   if(!panel.isConnected||!confirm('Добавить карточки из файла? Найдено '+incoming.length+'. Совпадающие производитель, артикул и отделка будут пропущены.'))return;
   setState(dirty);
   await update(async()=>{
    const result=await catalog.restore(contents);
    return {row:result.writes[0],message:'Добавлено '+result.writes.length+' · оставлено без изменения '+result.skipped+'.'};
   });
  }catch(e){info(e.message,true);}
  finally{if(panel.isConnected&&busy)setState(dirty);}
 };
 bar.append(btn('Добавить фурнитуру',()=>{if(mayLeave()){archived.checked=false;edit();}}),
  btn('Скачать весь каталог',async()=>{try{backup(await catalog.list());}catch(e){info(e.message,true);}}),
  btn('Загрузить из JSON',()=>file.click()),file);
 edit(rows.find(row=>!row.card.archived));
}

// The fitting board is temporary. It takes measured dimensions, never the
// editable assembly, and cannot produce blanks, orders or drilling operations.
export async function hardwareFitting(parent,account,room,trial=null){
 const go=el('a','Добавить фурнитуру в «Моё производство» ↗');
 go.href='/account#production-personal';go.target='_blank';go.rel='noopener';
 const heading=el('strong','Ниша · '+dims(room)),intro=note('Серым показаны установленные штанги и механизмы AKS. '+(trial?'В 3D видны габариты личных моделей. Для прямого хода можно проверить угол дверей. ':'')+'Поворотные траектории проверьте отдельно. Личные схемы остаются в этом браузере и не попадают в проект, смету, присадку или БАЗИС.');
 const root=el('section',null,'mf-private-fit');
 root.append(heading,intro,go);parent.append(root);
 const owner=account(),catalogue=personalCatalogue(account);
 const cards=(await catalogue.list()).filter(r=>!r.card.archived);
 if(!root.isConnected||account()!==owner)return;
 const {q,category,match}=filters(root),clearance=el('input'),only=el('input');
 const create=btn('Добавить модель для примерки',async()=>{
  if(account()!==owner){paint();return;}
  const dialog=el('dialog',null,'mf-private-create'),host=el('div');
  let dirty=false,saving=false;
  const mayClose=()=>!saving&&(!dirty||confirm('Закрыть новую карточку без сохранения?'));
  const close=btn('Вернуться к примерке',()=>{if(mayClose())dialog.close();});
  dialog.setAttribute('aria-label','Новая личная фурнитура');
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.append(close,host);document.body.append(dialog);
  const observer=new MutationObserver(()=>{if(!root.isConnected||account()!==owner)dialog.close();});
  observer.observe(document.body,{childList:true,subtree:true});
  dialog.oncancel=e=>{if(!mayClose())e.preventDefault();};
  dialog.onclose=()=>{observer.disconnect();dialog.remove();};
  dialog.showModal();
  await hardwareEditor(host,account,(d,b)=>{dirty=d;saving=b;close.disabled=b;},{
   category:category.value||undefined,
   saved(row){
    dialog.close();
    if(!root.isConnected||owner!==account())return;
    cards.unshift(row);category.value=row.card.category;q.value='';only.checked=false;
    current=row;results=12;display();
    status.textContent='Карточка сохранена в личном каталоге. Нажмите на неё для примерки.';
   }
  });
 });
 root.append(create,note('Выберите категорию и добавьте свою модель. Её можно примерить сразу, без выхода из шкафа. Для выпуска нужна подтверждённая схема монтажа.'));
 Object.assign(clearance,{type:'number',min:0,max:20000,step:'any',value:room.clearance??'',placeholder:'Укажите для выдвижных моделей'});
 labeled(root,'Свободно перед шкафом, мм',clearance);
 only.type='checkbox';labeled(root,'Только подходящие по габаритам',only);
 const grid=el('div',null,'wardrobe-handle-cards'),detail=el('div'),board=el('canvas'),status=el('p'),controls=el('div');
 Object.assign(board,{width:540,height:360});board.setAttribute('role','img');
 board.setAttribute('aria-label','Примерка фурнитуры · вид спереди');status.setAttribute('role','status');
 let results=12,selected=-1,drag=null,boxes=[],current=null,distance=0,stopped=false;
 const slot=()=>({...room,clearance:clearance.value===''?null:clearance.valueAsNumber});
 const more=btn('Ещё модели',()=>{results+=12;display();});
 root.append(grid,more,detail,note('Нажмите на карточку для примерки или перетащите её на схему. Отсчёт от левого края, снизу и от передней плоскости.'),board,status,controls);
 const saved=el('details'),name=el('input'),choice=el('select'),log=el('p');
 saved.append(el('summary','Мои схемы примерки'),note('Сохраняются ссылки на личные карточки и положение моделей. В другой нише можно добавить схему с теми же отступами или отразить положения. Перед добавлением проверяются текущие размеры.'));
 name.maxLength=90;name.placeholder='Например, обувницы слева';
 labeled(saved,'Название личной схемы',name);
 const save=btn('Сохранить схему у себя',()=>persist('add'));
 saved.append(save);labeled(saved,'Сохранённая схема',choice);
 const apply=btn('Добавить схему в нишу',()=>restore(false));
 const mirror=btn('Добавить отражённую схему',()=>restore(true));
 const remove=btn('Удалить сохранённую схему',()=>persist('remove'));
 saved.append(apply,mirror,remove,log);root.append(saved);
 let plans=[],store;
 async function persist(action){
  try{
   if(account()!==owner)throw Error('Учётная запись изменилась. Откройте каталог заново.');
   const selectedName=choice.value;
   store??=privateSchemes(account);save.disabled=remove.disabled=true;
   let info='';
   if(action==='add'){
    const data=trialLayout(name.value,boxes,cards,slot());
    plans=await store.save(data);info='Схема сохранена в этом браузере.';
   }else if(action==='remove'){
    if(!confirm('Удалить личную схему «'+selectedName+'» из этого браузера?'))return;
    plans=await store.remove(selectedName);info='Схема удалена. Карточки фурнитуры сохранены.';
   }else plans=await store.list();
   choice.replaceChildren(...plans.map(p=>new Option(p.name+' · '+p.size.join(' × ')+' мм · '+p.refs.length+' шт.',p.name)));
   if(action==='add')choice.value=name.value.trim();
   log.textContent=info||(!plans.length?'Сохранённых схем пока нет.':'');
  }catch(error){log.textContent=error.message;}
  finally{save.disabled=false;remove.disabled=choice.disabled=apply.disabled=mirror.disabled=!plans.length;}
 }
 async function restore(reflect){
  try{
   if(account()!==owner)throw Error('Учётная запись изменилась. Откройте каталог заново.');
   const layout=plans.find(p=>p.name===choice.value);
   const fresh=await catalogue.list();
   if(!root.isConnected)return;
   if(cards.some(c=>fresh.find(f=>f.id===c.id)?.revision!==c.revision))
    throw Error('Карточки изменились. Откройте каталог заново.');
   const out=placeLayout(layout,cards,slot(),boxes,reflect);
   boxes=out.boxes;selected=boxes.length-1;status.textContent='';
   log.textContent='Добавлено моделей · '+layout.refs.length+(out.changed.length?' · пересчитаны по обновлённым карточкам '+out.changed.join(', '):'');
   update();
  }catch(error){log.textContent=error.message;}
 }
 saved.ontoggle=()=>{if(saved.open)persist('list');};
 remove.disabled=apply.disabled=mirror.disabled=true;
 if(trial)trial.refresh=()=>update();
 const scale=Math.min(466/room.width,286/room.height),w=room.width*scale,h=room.height*scale,x0=270-w/2,y0=178+h/2;
 function paint(){
  if(account()!==owner){trial?.dispose();root.replaceChildren(note('Учётная запись изменилась. Откройте каталог заново.'));return;}
  const ctx=board.getContext('2d');ctx.clearRect(0,0,540,360);
  ctx.strokeStyle='#49625b';ctx.lineWidth=3;ctx.fillStyle='#f3f6f1';
  ctx.fillRect(x0,y0-h,w,h);ctx.strokeRect(x0,y0-h,w,h);
  ctx.font='18px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#193c32';
  ctx.fillText(room.width+' мм',270,340);
  ctx.save();ctx.translate(16,178);ctx.rotate(-Math.PI/2);ctx.fillText(room.height+' мм',0,0);ctx.restore();
  for(const b of room.occupied??[]){
   const x=x0+b.x*scale,y=y0-(b.y+b.card.height)*scale,width=b.card.width*scale,height=b.card.height*scale;
   ctx.fillStyle='#aab4bb';ctx.fillRect(x,y,width,height);
   if(width>=70&&height>=18){ctx.fillStyle='#193c32';ctx.fillText(String(b.card.article),x+width/2,y+height/2);}
  }
  for(const [i,b] of boxes.entries()){
   const x=x0+b.x*scale,y=y0-(b.y+b.card.height)*scale,width=b.card.width*scale,height=b.card.height*scale;
   ctx.fillStyle=checkFit(b.card,slot()).errors.length?'#e7a28b':i===selected?'#9acbb3':'#d7c6a9';
   ctx.fillRect(x,y,width,height);ctx.lineWidth=i===selected?3:1;ctx.strokeRect(x,y,width,height);
   if(width>=18&&height>=18){ctx.fillStyle='#193c32';ctx.fillText(String(i+1),x+width/2,y+height/2);}
  }
  trial?.paint(boxes,selected,distance,stopped);
 }
 function update(){
  distance=0;stopped=false;trial?.reset();
  if(only.checked)display();else paint();
  controls.replaceChildren();
  if(!boxes.length)return;
  const b=boxes[selected],pick=select('Модель на схеме',Object.fromEntries(boxes.map((it,i)=>[i,(i+1)+' · '+it.card.article])),selected);
  pick.onchange=()=>{selected=Number(pick.value);update();};controls.append(pick);
  const fields=el('div',null,'mf-private-axes');controls.append(fields);
  for(const [k,title] of [['x','Слева'],['y','Снизу'],['z','Спереди']]){
   const input=el('input');
   Object.assign(input,{type:'number',min:0,step:'any',value:Number(b[k].toFixed(3)),required:true});
   input.onchange=()=>{move({...b,[k]:input.valueAsNumber});update();};
   labeled(fields,title+', мм',input);
  }
  controls.append(btn('Отзеркалить положение',()=>{move({...b,x:room.width-b.x-b.card.width});update();}),
   btn('Копировать',()=>put(b.card)),btn('Убрать со схемы',()=>{
    boxes.splice(selected,1);selected=boxes.length-1;status.textContent='';update();
   }));
  controls.append(note('На схеме '+boxes.length+' шт. Для монтажа требуется проверка конструктором.'));
  if(trial){
   controls.append(note('В 3D выбранная модель обозначена синим контуром. Зелёным видны остальные габариты. Геометрия из вложенного файла не запускается.'));
   if(b.card.travelMm){
    const group=el('fieldset'),angle=el('input'),report=el('p'),slider=el('input'),readout=el('output');
    group.append(el('legend','Проверка прямого хода · '+b.card.travelMm+' мм'));
    Object.assign(angle,{type:'number',min:0,max:180,step:1,value:trial.angle,required:true});
    if(!trial.coupe)labeled(group,'Угол для проверки, °',angle);
    else group.append(note('Двери займут доступное положение с учётом дорожек и ограничителей.'));
    Object.assign(slider,{type:'range',min:0,max:b.card.travelMm,step:.1,value:0,disabled:true});
    const project=()=>{
     distance=slider.valueAsNumber||0;readout.textContent=distance.toLocaleString('ru-RU')+' мм';
     paint();
    };
    const run=()=>{
     if(!angle.reportValidity()||!clearance.reportValidity()){
      slider.value=0;slider.disabled=true;trial.reset();report.textContent='Проверьте угол и свободное место перед шкафом.';project();return;
     }
     trial.angle=angle.valueAsNumber;
     try{
      const issue=placementProblem(b.card,slot(),b,boxes.filter(x=>x!==b));
      if(issue)throw Error(issue);
      const r=measuredStroke(b,slot(),trial.test);
      stopped=!!r.obstacle;
      report.textContent=r.label+' · ход '+r.travel.toLocaleString('ru-RU')+' из '+r.stroke+' мм'+
       (stopped?' · мешает '+r.obstacle:'')+(slot().clearance==null?' · свободное место перед нишей не введено':'');
      slider.max=r.travel;slider.value=r.travel;slider.disabled=!r.travel;
     }catch(error){slider.disabled=true;slider.value=0;stopped=true;trial.reset();report.textContent=error.message;}
     project();
    };
    group.append(btn('Проверить ход в 3D',run));angle.onchange=run;
    slider.oninput=project;labeled(group,'Выдвижение в примерке, мм',slider);
    group.append(readout,report,btn('Задвинуть и завершить проверку',update));
    controls.append(group);
   }else controls.append(note('Прямой ход не задан. Проверяются размеры в закрытом состоянии.'));
  }
 }
 function move(box){
  const issue=placementProblem(box.card,slot(),box,boxes.filter((_,i)=>i!==selected));
  status.textContent=issue;
  if(!issue){boxes[selected]=box;paint();}
 }
 function put(card,point){
  if(boxes.length>=24){status.textContent='На схеме можно одновременно проверить до 24 деталей.';return;}
  const free=point?(!placementProblem(card,slot(),point,boxes)&&point):freePosition(card,slot(),boxes);
  if(!free){status.textContent=point?placementProblem(card,slot(),point,boxes):'Нет свободного места. Уточните размеры или переместите модель на схеме.';return;}
  boxes.push({...free,card});selected=boxes.length-1;status.textContent='';update();
 }
 function describe(row){
  current=row;detail.replaceChildren();if(!row)return;
  const c=row.card,{errors,qty,total}=checkFit(c,slot());
  detail.append(el('strong',c.name+' · '+c.article),note(c.maker+' · '+dims(c)+' · '+money(c.price,c)));
  if(c.travelMm)detail.append(note('Прямой ход по паспорту · '+c.travelMm+' мм'));
  detail.append(note('Ниша · '+axes.map(([k,label])=>label.toLowerCase()+' '+c['min'+k]+'–'+(c['max'+k]??'∞')).join(' · ')+' мм'));
  detail.append(note(errors.length?errors.join('. '):!freePosition(c,slot(),boxes)?'Нет свободного места для установки и выдвижения.':'По габаритам подходит. По правилу карточки '+qty+' шт. · '+money(total,c)));
  for(const [label,value] of [['Крепление',c.scheme],['Присадка',c.drilling],['Ограничения',c.notes],['Фото',c.source],['Модель',c.fragment?.name]]){
   if(value)detail.append(note(label+' · '+value));
  }
  if(c.drawing)preview(detail,c.drawing,'Схема крепления',false);
 }
 const point=(e,card)=>{
  const rect=board.getBoundingClientRect();
  const x=(e.clientX-rect.left)*540/rect.width,y=(e.clientY-rect.top)*360/rect.height;
  const clamp=(n,max)=>Math.max(0,Math.min(max,Math.round(n*2)/2));
  return {x:clamp((x-x0)/scale-card.width/2,room.width-card.width),
   y:clamp((y0-y)/scale-card.height/2,room.height-card.height),z:0};
 };
 board.onpointerdown=e=>{
  if(e.button!==0)return;
  const rect=board.getBoundingClientRect(),x=((e.clientX-rect.left)*540/rect.width-x0)/scale,y=(y0-(e.clientY-rect.top)*360/rect.height)/scale;
  const i=boxes.findLastIndex(b=>x>=b.x&&x<=b.x+b.card.width&&y>=b.y&&y<=b.y+b.card.height);
  if(i<0)return;
  selected=i;distance=0;stopped=false;trial?.reset();drag={id:e.pointerId,x:e.clientX,y:e.clientY,box:boxes[i]};
  board.setPointerCapture(e.pointerId);paint();
 };
 board.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const {box:b}=drag,rect=board.getBoundingClientRect();
  const x=b.x+(e.clientX-drag.x)*540/rect.width/scale,y=b.y-(e.clientY-drag.y)*360/rect.height/scale;
  move({...b,x:Math.round(x*2)/2,y:Math.round(y*2)/2});
 };
 board.onpointerup=board.onpointercancel=e=>{
  if(e.pointerId!==drag?.id)return;
  if(e.type==='pointercancel')boxes[selected]=drag.box;
  drag=null;update();
 };
 const mime='application/x-mf-personal-fitting';
 board.ondragover=e=>{if(e.dataTransfer?.types.includes(mime))e.preventDefault();};
 board.ondrop=e=>{
  e.preventDefault();const row=cards.find(it=>it.id===e.dataTransfer.getData(mime));if(!row)return;
  describe(row);put(row.card,point(e,row.card));
 };
 function display(){
  grid.replaceChildren();
  const list=cards.filter(({card:c})=>match(c)&&(!only.checked||freePosition(c,slot(),boxes)));
  for(const row of list.slice(0,results)){
   const c=row.card,{errors}=checkFit(c,slot());
   const b=cardButton(c,()=>{
    describe(row);
   if(!errors.length)put(c);else status.textContent=errors.join('. ');
   });
   b.title=errors.join('. ');b.draggable=!errors.length;
   b.ondragstart=e=>{if(!errors.length)e.dataTransfer.setData(mime,row.id);};
   if(errors.length)b.append(note('Проверить ограничения'));
   grid.append(b);
  }
  more.hidden=list.length<=results;
  if(!list.length)grid.append(note(cards.length?'Нет подходящих моделей.':'В этой учётной записи в браузере пока нет активных карточек.'));
  describe(current);paint();
 }
 q.oninput=category.onchange=only.onchange=()=>{results=12;current=null;display();};
 clearance.oninput=()=>{update();if(!only.checked)display();status.textContent=boxes.some(b=>checkFit(b.card,slot()).errors.length)?'Не хватает места перед шкафом.':'';};
 display();
}
