// Private stock never edits a public card or an existing project's dimensions.
const path='/personal-materials';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
const btn=(text,action,cls='secondary')=>{const n=el('button',text,cls);n.type='button';n.onclick=action;return n;};
const group=(root,cls='mp-pair')=>{const n=el('div','',cls);root.append(n);return n;};
const note=text=>el('small',text);
const dims=card=>[card.length,card.width,card.thickness].join(' × ')+' мм';
const tape=edge=>[edge.article,edge.name,edge.width+' × '+edge.thickness+' мм'].filter(Boolean).join(' · ');
const grains={length:'Вдоль длины',width:'Вдоль ширины',none:'Без направления, разрешить поворот'};
const finishes={matte:'Матовая',satin:'Полуматовая',gloss:'Глянцевая'};
const errors={
 MATERIAL_IMAGE_INVALID:'Проверьте изображения. Подойдут обычные JPEG, PNG или WebP до 3 МБ и 16 мегапикселей.',
 PERSONAL_EDGE_INVALID:'Кромка не найдена или слишком узкая. Выберите по одной ленте каждой толщины.',
 PERSONAL_MATERIAL_LIMIT:'В личном каталоге достигнут предел в 500 карточек или 512 МБ.',
 ACCOUNT_CHANGED:'Сменился аккаунт. Обновите страницу.'
};
function field(parent,title,props,options){
 const label=el('label',title),control=el(options?'select':'input');
 if(options)for(const [v,label] of Object.entries(options))control.add(new Option(label,v));
 Object.assign(control,props);control.setAttribute('aria-label',title);
 label.append(control);parent.append(label);return control;
}
function picture(parent,url,label){
 if(!url)return;
 const image=el('img');image.alt=label;image.loading='lazy';image.src=url;parent.append(image);
}
function artwork(parent,label,previous){
 const host=group(parent,'mp-stack');
 const file=field(host,label,{type:'file',accept:'image/jpeg,image/png,image/webp'});
 const preview=group(host,'mp-sheet-sample');
 let current=0;
 function restore(){preview.replaceChildren();if(previous)picture(preview,previous,label);}
 restore();
 file.onchange=async()=>{
  const token=++current,f=file.files[0];file.setCustomValidity('');restore();
  if(!f)return;
  try{
   if(f.size>3*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error();
   const source=await createImageBitmap(f);
   try{
    if(current!==token)return;
    if(source.width*source.height>16000000||Math.max(source.width,source.height)>8192)throw Error();
    const canvas=el('canvas'),scale=Math.min(1,370/source.width,210/source.height);
    canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
    canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);preview.replaceChildren(canvas);
   }finally{source.close();}
  }catch{
   if(current===token){file.setCustomValidity(errors.MATERIAL_IMAGE_INVALID);preview.textContent=errors.MATERIAL_IMAGE_INVALID;}
  }
 };
 return async()=>{
  const f=file.files[0];if(!f)return null;
  if(f.size>3*1024*1024||!file.checkValidity())throw Error(errors.MATERIAL_IMAGE_INVALID);
  return new Promise((ok,fail)=>{
   const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error('Не удалось прочитать файл.'));
   reader.readAsDataURL(f);
  });
 };
}
function edging(root,api,card,thickness,mark){
 const selected=new Map(Object.entries(card?.auto_edges||{}));
 const box=el('fieldset');box.append(el('legend','Подходящая кромка'));root.append(box);
 box.append(note('Выберите по одной ленте каждой толщины. На чертеже останутся ваши ручные назначения.'));
 const choices=group(box,'mp-stack');
 function update(){
  choices.replaceChildren();
  for(const [size,e] of selected){
   const line=group(choices,'mp-line');
   line.append(el('span',tape(e)),btn('Убрать',()=>{selected.delete(size);mark();update();}));
  }
 }
 update();
 const row=group(box,'mp-line'),q=field(row,'Артикул или название кромки',{type:'search',maxLength:100});
 row.append(btn('Найти',()=>search(0)));
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search(0);}};
 const results=group(box,'article-results');
 let serial=0;
 q.oninput=()=>{serial++;results.replaceChildren();};
 thickness.oninput=q.oninput;
 async function search(offset){
  const token=++serial;
  if(!thickness.reportValidity())return;
  results.textContent='Ищем кромку…';
  try{
   const {items,total}=await api('/catalogue/edges?limit=36&offset='+offset+'&q='+encodeURIComponent(q.value.trim()));
   if(token!==serial||!box.isConnected)return;
   results.replaceChildren();
   for(const e of items){
    const fits=Number(e.width)>=thickness.valueAsNumber;
    const b=btn(tape(e)+(fits?'':' · слишком узкая'),()=>{
     selected.set(String(Number(e.thickness)),e);mark();update();results.replaceChildren();
    });
    b.disabled=!fits;results.append(b);
   }
   if(!items.length)results.textContent='Ничего не найдено.';
   if(offset>0)results.append(btn('Назад',()=>search(offset-36)));
   if(offset+items.length<total)results.append(btn('Далее',()=>search(offset+36)));
  }catch(e){if(token===serial)results.textContent=e.message;}
 }
 return ()=>{
  if([...selected.values()].some(e=>Number(e.width)<thickness.valueAsNumber))throw Error(errors.PERSONAL_EDGE_INVALID);
  return [...selected.values()].map(e=>e.edge_id);
 };
}
export async function materialsEditor(parent,api,account,change=()=>{}){
 const owner=account(),layout=el('div','','mp-layout mp-sheets'),side=el('aside','','mp-side');
 const panel=el('section','','mp-panel mp-stack'),status=el('div','Загружаем личные материалы…','mp-status');
 status.setAttribute('role','status');layout.append(side,panel);parent.append(layout);
 let data,selected,dirty=false,busy=false;
 const active=()=>layout.isConnected&&account()===owner;
 function tell(message,bad=false){status.textContent=message;status.dataset.error=String(bad);}
 function mark(){dirty=true;change(true,busy);}
 function move(fn){
  if(busy||!active()||dirty&&!confirm('Выйти без сохранения материала?'))return;
  dirty=false;change(false,false);tell('');fn();panel.scrollIntoView({block:'nearest'});
 }
 async function save(run,message){
  if(!active()||busy)return;
  const before=dirty;busy=true;layout.inert=true;change(before,true);tell('Сохраняем…');
  try{
   const ref=await run();
   if(active()){dirty=false;await reload(ref.variant_id,message);}
  }catch(e){
   tell(errors[e.code]||e.message,true);status.scrollIntoView({block:'nearest'});
  }finally{busy=false;layout.inert=false;change(dirty,false);}
 }
 side.append(btn('Добавить материал',()=>move(()=>edit()),'mp-save-modus'));
 const q=field(side,'Поиск по своим материалам',{type:'search',placeholder:'Артикул, название, марка'});
 const show=field(side,'Показать архив',{type:'checkbox'}),list=group(side,'mp-stack');
 q.oninput=show.onchange=draw;
 function draw(){
  list.replaceChildren();const term=q.value.trim().toLocaleLowerCase('ru');
  for(const card of data?.items||[]){
   if(card.archived!==show.checked||![card.article,card.manufacturer,card.name].join(' ').toLocaleLowerCase('ru').includes(term))continue;
   const b=btn('',()=>move(()=>detail(card)),'mp-item secondary');
   b.setAttribute('aria-pressed',String(selected===card.variant_id));b.setAttribute('aria-label',card.name+' · '+card.article);
   picture(b,card.visual.preview_url,card.name);
   b.append(el('strong',card.name),note(card.manufacturer+' · '+card.article),note(dims(card)));list.append(b);
  }
  if(!list.children.length)list.append(note(show.checked?'В архиве нет подходящих материалов.':'Материалов по этому запросу нет.'));
 }
 async function reload(id,message=''){
  try{
   const response=await api(path);
   if(!active())return;
   if(!owner||String(response.account_id)!==String(owner))throw Error(errors.ACCOUNT_CHANGED);
   data=response;q.value='';tell(message);
   const card=data.items.find(c=>c.variant_id===id)||data.items.find(c=>!c.archived);
   if(card){show.checked=card.archived;detail(card);}else edit();
  }catch(e){
   tell(e.message,true);panel.replaceChildren(status,btn('Повторить',()=>reload(id,message)));
  }
 }
 function detail(card){
  selected=card.variant_id;draw();
  panel.replaceChildren(el('h2',card.name),status,el('strong',card.manufacturer+' · '+card.article),
   el('span',dims(card)+' · '+finishes[card.finish]+' · '+grains[card.grain]));
  const previews=group(panel);
  const texture=card.visual.texture_url,photo=card.visual.preview_url;
  if(photo&&photo!==texture){const n=group(previews,'mp-sheet-sample');picture(n,photo,'Фотография');n.append(note('Фотография'));}
  if(texture){const n=group(previews,'mp-sheet-sample');picture(n,texture,'Текстура');n.append(note('Текстура листа для 3D'));}
  const edges=Object.values(card.auto_edges);
  panel.append(el('strong','Кромка'));
  if(edges.length)for(const e of edges)panel.append(el('span',tape(e)));
  else panel.append(note('Кромка не выбрана.'));
  if(edges.length<card.edge_ids.length)panel.append(note('Часть кромок недоступна в действующем каталоге.'));
  if(data.can_price){
   const p=card.price;
   panel.append(el('strong',p?Number(p.amount).toLocaleString('ru-RU',{maximumFractionDigits:6})+' '+p.currency+
    ' за '+({sheet:'лист',m2:'м²',m:'м'}[p.unit]):'Цена не задана'));
   const link=el('a','Изменить цену в разделе «Мой прайс»');
   link.href='/account#material-prices';link.target='_blank';link.rel='noopener';panel.append(link);
  }
  panel.append(note(card.archived?'В архиве. Сохранённые проекты по-прежнему используют этот материал.':
   'Для выбора в конструкторе введите артикул или название в поиске материалов. Проверьте толщину детали. Для передачи в цех требуется согласованная позиция производственного каталога.'));
  const actions=group(panel,'mp-actions');
  actions.append(btn('Новый вариант',()=>move(()=>edit(card))),btn(card.archived?'Вернуть из архива':'В архив',()=>{
   save(async()=>{
    await api(path+'/'+card.variant_id+'/visibility','POST',{version:card.version,archived:!card.archived});
    return card;
   },card.archived?'Материал снова доступен для выбора.':'Материал скрыт из поиска. В проектах он сохранён.');
  }));
 }
 function edit(card=null){
  selected=null;draw();
  const form=el('form','','mp-stack');
  panel.replaceChildren(el('h2',card?'Новый вариант материала':'Добавить листовой материал'),status,form);
  if(card)form.append(note('Исходная карточка и старые проекты останутся прежними. Если не выберете новые файлы, перенесём изображения оригинала.'));
  form.oninput=e=>{if(e.target.type!=='search')mark();};
  const text=(where,label,key)=>field(where,label,{value:card?.[key]||'',required:true,maxLength:120});
  const name=text(form,'Название','name'),brand=group(form),manufacturer=text(brand,'Производитель','manufacturer'),article=text(brand,'Артикул','article');
  const sizes=group(form,'mp-sheet-sizes');
  const size=(label,key,min,max,step=1)=>field(sizes,label+', мм',{type:'number',min,max,step,required:true,value:card?.[key]||''});
  const length=size('Длина листа','length',100,12000),width=size('Ширина листа','width',100,6000),thickness=size('Толщина','thickness',1,100,.01);
  const faces=group(form),grain=field(faces,'Рисунок',{value:card?.grain||'length'},grains),finish=field(faces,'Поверхность',{value:card?.finish||'matte'},finishes);
  const images=group(form),visual=card?.visual;
  const photo=artwork(images,'Фотография',visual?.preview_url!==visual?.texture_url?visual.preview_url:null);
  const texture=artwork(images,'Текстура листа',visual?.texture_url);
  form.append(note('Файлы необязательны. JPEG, PNG или WebP до 3 МБ и 16 мегапикселей каждый. Текстура покрывает весь лист, длина по вертикали. Без текстуры для 3D используем средний цвет фото.'));
  let readPrice=()=>null;
  if(data.can_price){
   const prices=group(form,'mp-sheet-sizes'),p=card?.price;
   const amount=field(prices,'Цена',{type:'number',min:0,max:999999999.999999,step:.000001,value:p?.amount||'',placeholder:'Уточнить позже'});
   const unit=field(prices,'За единицу',{value:p?.unit||'m2'},{m2:'м²',sheet:'Лист'});
   const currency=field(prices,'Валюта',{value:p?.currency||data.currency},{BYN:'BYN',EUR:'EUR',USD:'USD',PLN:'PLN',RUB:'RUB'});
   readPrice=()=>amount.value===''?null:{amount:amount.value,currency:currency.value,unit:unit.value};
  }
  const edgeIds=edging(form,api,card,thickness,mark);
  const actions=group(form,'mp-actions'),submit=el('button','Сохранить материал');submit.type='submit';actions.append(submit);
  if(data.items.length)actions.append(btn('Отмена',()=>move(()=>detail(card||data.items[0]))));
  form.onsubmit=e=>{
   e.preventDefault();
   save(async()=>{
    const body={account_id:owner,name:name.value.trim(),article:article.value.trim(),manufacturer:manufacturer.value.trim(),
     length:length.valueAsNumber,width:width.valueAsNumber,thickness:thickness.value,grain:grain.value,finish:finish.value,
     price:readPrice(),edge_ids:edgeIds(),photo:await photo(),texture:await texture(),copy_images_from:card?.variant_id||null};
    if(!active())throw Error(errors.ACCOUNT_CHANGED);
    return api(path,'POST',body);
   },'Материал сохранён. Теперь его можно найти в конструкторе.');
  };
 }
 panel.append(status);await reload();
}
