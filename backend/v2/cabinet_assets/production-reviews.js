'use strict';

const byId=id=>document.getElementById(id);
const project=byId('review-project'),quote=byId('review-quote'),status=byId('review-status');
const issues=byId('review-issues'),historyList=byId('review-history'),section=byId('review-content');
const native=byId('review-native'),ready=byId('review-ready');
const categories={size:'Размеры',appliance:'Техника',collision:'Коллизия',article:'Артикул',
  edging:'Кромка',manual:'Ручная обработка',price:'Цена',other:'Прочее'};
let revision=0;
const unit=byId('review-unit'),activity=byId('review-activity'),updates=byId('review-updates');
let activityRevision=0,seenVersion=0,unitsKey='';
async function reviewActivity(){
  if(document.hidden||section.hidden||!project.value)return;
  const generation=++activityRevision,base=revision;
  try{
    const r=await fetch('/api/v2/3d-projects/'+encodeURIComponent(project.value)+'/sales/review-activity',{
      method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({unit:unit.value})
    });
    if(!r.ok)throw Error();
    const data=await r.json();
    if(generation!==activityRevision||base!==revision)return;
    const key=JSON.stringify(data.units);
    if(key!==unitsKey){
      const current=unit.value;
      unit.replaceChildren(new Option('Весь проект',''),...Object.entries(data.units).map(([id,name])=>new Option(name,id)));
      unit.value=Object.hasOwn(data.units,current)?current:'';
      unitsKey=key;
    }
    activity.textContent=[data.status,seenVersion&&data.version!==seenVersion?'В проекте новые изменения. Нажмите «Сверить редакции».':''].filter(Boolean).join(' · ');
  }catch{if(generation===activityRevision&&base===revision)activity.textContent='Не удалось обновить сведения о совместной проверке.';}
}
unit.onchange=reviewActivity;
byId('review-refresh').onclick=show;
setInterval(reviewActivity,18000);
document.addEventListener('visibilitychange',reviewActivity);

async function request(path) {
  const response=await fetch('/api/v2'+path,{cache:'no-store'});
  if(!response.ok)throw Error('Не удалось получить данные. Проверьте доступ к проекту и обновите страницу.');
  return response.json();
}

function row(text) {
  const element=document.createElement('li');
  element.textContent=text;
  return element;
}

async function show() {
  const current=++revision;
  activity.textContent='';
  section.hidden=true;
  status.textContent='Проверяем готовность проекта…';
  const endpoint='/3d-projects/'+encodeURIComponent(project.value)+'/sales';
  const selected=quote.value||project.selectedOptions[0]?.dataset.quote||'';
  const query=selected?'?quote_id='+encodeURIComponent(selected):'';
  try {
    const [data,releases]=await Promise.all([request(endpoint+'/readiness'+query),request(endpoint+'/releases')]);
    if(current!==revision)return;
    status.textContent='';
    if(data.quotes?.length){
      quote.replaceChildren(...data.quotes.map(item=>new Option(
        'КП №'+item.number+' · '+item.variant+(item.accepted_at?' · согласовано':''),item.id)));
      quote.value=selected;
    }else quote.replaceChildren();
    quote.hidden=!quote.options.length;
    byId('review-quote-label').hidden=quote.hidden;
    ready.hidden=!data.ready;
    issues.replaceChildren(...data.issues.map(it=>row([
      it.module_mark,categories[it.category],it.reason,it.owner?'Ответственный — '+it.owner:null
    ].filter(Boolean).join(' · '))));
    native.hidden=!data.native_url;
    if(data.native_url)native.href=data.native_url;
    historyList.replaceChildren(...releases.items.map(it=>{
      const link=document.createElement('a');
      link.href=it.download_url;
      link.textContent='Выпуск №'+it.number+' · КП №'+it.quote_number;
      const line=row('');
      line.append(link);
      return line;
    }));
    if(!releases.items.length)historyList.append(row('Выпусков пока нет.'));
    const diff=data.since_release;
    seenVersion=Number(data.live_version||diff?.current)||0;
    updates.hidden=!diff;
    if(diff){
      updates.querySelector('summary').textContent='После выпуска №'+diff.number+' · редакция '+diff.current+
        (diff.changes.length?' · изменений '+diff.changes.length:' · состав прежний');
      updates.querySelector('ul').replaceChildren(...diff.changes.map(row));
      updates.open=Boolean(diff.changes.length);
    }
    section.hidden=false;
    void reviewActivity();
  }catch(error){
    if(current===revision)status.textContent=error.message;
  }
}

project.onchange=()=>{
  unit.value='';unitsKey='';
  quote.replaceChildren();
  void show();
};
quote.onchange=show;
function surveyResponse(entry){
  const box=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='Передать замер владельцу';box.append(summary);
  const label=(title,input)=>{
    const el=document.createElement('label');el.textContent=title;el.append(input);box.append(el);
    return input;
  };
  const size=label('Размеры и привязки, мм',document.createElement('textarea'));
  size.maxLength=600;size.placeholder='Стена А · ширина … мм, высота слева … мм, справа … мм';
  const note=label('Комментарий',document.createElement('textarea'));note.maxLength=1200;
  const photo=label('Снимок JPG, PNG или WebP до 8 МБ',document.createElement('input'));
  photo.type='file';photo.accept='image/jpeg,image/png,image/webp';
  const send=document.createElement('button'),message=document.createElement('p');
  message.setAttribute('role','status');send.type='button';send.textContent='Передать замер';
  box.append(message,send);
  let reportId=null;
  for(const field of [size,note,photo])field.oninput=()=>{reportId=null;message.textContent='';};
  send.onclick=async()=>{
    if(send.disabled)return;
    if(!/\d/.test(size.value)){message.textContent='Введите размеры в миллиметрах.';size.focus();return;}
    const file=photo.files[0];
    if(file?.size>8388608){message.textContent='Выберите фото до 8 МБ.';return;}
    if(!confirm('Передать замер по документу «'+entry.name+'» владельцу проекта?'+(file?' Фотография будет передана целиком, включая данные файла.':'')))return;
    for(const field of [size,note,photo,send])field.disabled=true;
    message.textContent='Передача замера…';
    try{
      reportId??=crypto.randomUUID();
      const body={report_id:reportId,version:entry.version,measured_size:size.value.trim(),comment:note.value.trim()};
      if(file){
        const data=await new Promise((ok,fail)=>{
          const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);
          reader.onerror=fail;reader.readAsDataURL(file);
        });
        body.photo={file_id:reportId,name:file.name,data};
      }
      const response=await fetch('/api/v2/workshop-files/'+encodeURIComponent(entry.id)+'/measurements',{
        method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
      });
      if(!response.ok){
        const code=(await response.json().catch(()=>({})))?.detail?.code;
        if(code==='CARD_FILE_LIMIT'||code==='MEASUREMENT_LIMIT')message.textContent='Достигнут лимит карточки. Свяжитесь с владельцем проекта.';
        else message.textContent=response.status===422?'Проверьте размеры и формат фотографии.':'Проверьте доступ и версию документа. Скопируйте замер перед обновлением страницы.';
        return;
      }
      const saved=await response.json();
      if(saved.id!==reportId)throw Error();
      size.value=note.value=photo.value='';reportId=null;
      message.textContent='Замер передан владельцу проекта. Размеры модели сохранены без изменений.';
    }catch{message.textContent='Не удалось подтвердить передачу. Повторите с прежними данными.';}
    finally{for(const field of [size,note,photo,send])field.disabled=false;}
  };
  return box;
}

request('/workshop-files').then(data=>{
  const box=byId('assigned-files');
  if(!box)return;
  if(!data?.items?.length){box.dataset.empty='true';if(box.dataset.waiting)box.querySelector('ul').append(row('У вас пока нет назначенных документов.'));return;}
  const titles={measure:'Замер',factory:'Производство',assembly:'Сборка',install:'Монтаж'};
  for(const entry of data.items){
    const item=row(titles[entry.work_type]+' · версия '+entry.version+' · ');
    const link=document.createElement('a');
    link.textContent=entry.name+' · '+Math.ceil(entry.size/1024)+' КБ';
    link.href='/api/v2/workshop-files/'+encodeURIComponent(entry.id);
    link.download=entry.name;
    item.append(link);box.querySelector('ul').append(item);
    if(entry.work_type==='measure'&&entry.allow_measurement===true)item.append(surveyResponse(entry));
  }
  box.hidden=false;
}).catch(()=>{
  const box=byId('assigned-files');
  if(box){box.hidden=false;box.querySelector('ul').append(row('Не удалось проверить документы. Обновите страницу.'));}
});
request('/production-reviews').then(data=>{
  if(data.document_task){
    for(const a of document.querySelectorAll('header a[href="/staff"]'))a.href='/account';
    document.querySelector('header nav a').textContent='Личный кабинет';
    const titles={measure:'Замеры',factory:'Производство',assembly:'Сборка',install:'Монтаж'};
    document.title=(titles[data.document_task]||'Документы')+' | Martin Forest';
    document.querySelector('main h1').textContent=titles[data.document_task]||'Документы';
    project.hidden=true;
    document.querySelector('label[for="review-project"]').hidden=true;
    status.textContent='Доступ к документам действует до смены редакции проекта или отзыва назначения.';
    const box=byId('assigned-files');box.hidden=false;
    if(box.dataset.empty)box.querySelector('ul').append(row('У вас пока нет назначенных документов.'));
    box.dataset.waiting='true';
    return;
  }
  for(const item of data.items){
    const option=new Option(item.name,item.id);
    if(item.quote_id)option.dataset.quote=item.quote_id;
    project.add(option);
  }
  if(project.options.length){
    project.hidden=false;
    return show();
  }
  status.textContent='Назначенных проектов пока нет.';
}).catch(error=>{status.textContent=error.message;});
