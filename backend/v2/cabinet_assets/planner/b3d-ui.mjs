const style=document.createElement('link');
style.rel='stylesheet';
style.href='/account/planner/b3d-ui.css';
document.head.append(style);
const root='/api/v2/b3d/jobs';
const labels={
  queued:'В очереди',checking:'Проверяем фрагменты',building:'БАЗИС собирает модель',
  saving:'Сохраняем .b3d',reopening:'Сверяем модель после открытия',uploading:'Передаём файл в кабинет'
};
function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
async function request(body){
  const response=await fetch(root,{
    credentials:'same-origin',cache:'no-store',
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body}:{})
  });
  if(!response.ok){
    throw Error(({
      401:'Войдите в кабинет заново.',403:'Нет доступа к файлам БАЗИС.',
      400:'Проверьте фрагменты и материалы. Сборка доступна только для полного проекта.',
      413:'Проект превышает допустимый размер.',
      429:'Очередь или архив заполнены. Дождитесь окончания сборки или освобождения места.',
      507:'На сервере недостаточно места для новой модели.'
    })[response.status]||'Кабинет временно недоступен. Повторите попытку.');
  }
  return response.json();
}
function date(seconds){
  return new Date(seconds*1000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
}
export function openB3d(generate){
  if(document.getElementById('mf-b3d'))return;
  const dialog=el('dialog'),heading=el('h2','Модели БАЗИС'),close=el('button','×','b3d-close');
  dialog.id='mf-b3d';
  heading.id='mf-b3d-title';
  dialog.setAttribute('aria-labelledby',heading.id);
  close.type='button';
  close.setAttribute('aria-label','Закрыть');
  close.onclick=()=>dialog.close();
  const station=el('p','Проверяем связь с компьютером…','b3d-station');
  const build=el('button','Собрать и скачать .b3d','b3d-build');
  build.type='button';
  const notice=el('p','','b3d-notice'),list=el('section');
  notice.setAttribute('role','status');
  dialog.append(close,heading,station);
  if(generate)dialog.append(build);
  else{
    const design=el('a','Открыть конструктор →');
    design.href='/constructor';
    dialog.append(design);
  }
  dialog.append(notice,el('h3','Последние сборки'),list,
    el('p','Готовые файлы доступны в этом кабинете 72 часа. Для скачивания станция может быть выключена.','b3d-muted'));
  document.body.append(dialog);
  dialog.showModal();
  let timer,follow='',busy=false,version=0,previous='';
  let transferring=false;
  async function download(job,url){
    if(transferring)return;
    transferring=true;
    notice.textContent='Загружаем «'+job.name+'» и проверяем файл…';
    try{
      const response=await fetch(url,{credentials:'same-origin',cache:'no-store'});
      if(!response.ok)throw Error('Файл недоступен. Проверьте вход в кабинет и срок хранения модели.');
      const bytes=await response.arrayBuffer();
      const checksum=await crypto.subtle.digest('SHA-256',bytes);
      const hash=Array.from(new Uint8Array(checksum),b=>b.toString(16).padStart(2,'0')).join('');
      if(job.bytes!==bytes.byteLength||hash!==job.hash)throw Error('Файл передан не полностью. Повторите скачивание.');
      const link=el('a'),address=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      link.href=address;
      const name=job.name.replace(/[^\p{L}\d ._-]/gu,'').trim().slice(0,70);
      link.download=job.name==='Кухня №25'?'Martin-Forest-25.b3d':'MF-'+(name||'project')+'-'+job.id.slice(0,8)+'.b3d';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(address),60000);
      notice.textContent='Файл проверен. Если браузер не начал скачивание, нажмите «Скачать .b3d».';
    }catch(error){notice.textContent=error instanceof TypeError?'Не удалось получить модель. Повторите скачивание.':error.message;}
    finally{transferring=false;}
  }
  function display({jobs,station:mode}){
    station.textContent=mode==='waiting'?'Станция на ПК готова к сборке.':
      mode==='busy'?'Станция на ПК собирает модель.':
      'Станция не на связи. Для новой сборки запустите её на основном ПК и оставьте БАЗИС открытым.';
    station.dataset.mode=mode;
    build.disabled=busy||!!follow||mode==='off';
    const signature=JSON.stringify(jobs);
    if(signature===previous)return;
    previous=signature;
    list.replaceChildren();
    if(!jobs.length)list.append(el('p','Здесь появятся проверенные модели.','b3d-muted'));
    for(const job of jobs){
      const row=el('article'),desc=el('div'),detail=el('p');
      desc.append(el('strong',job.name),el('small',date(job.created)),detail);
      row.append(desc);
      list.append(row);
      if(job.state==='ready'){
        const s=job.stats;
        detail.textContent=[s.panels+' пан.',s.hardware+' креп.',s.holes+' отв.',(job.bytes/1048576).toFixed(1)+' МБ'].join(' · ');
        const link=el('a','Скачать .b3d','b3d-link');
        link.href=root+'/'+encodeURIComponent(job.id)+'/file';
        link.download='';
        link.onclick=event=>{event.preventDefault();download(job,link.href);};
        link.title='Доступно до '+date(job.expires);
        row.append(link);
        if(follow===job.id){
          follow='';
          build.disabled=mode==='off';
          link.click();
        }
      }else if(job.state==='failed'){
        detail.textContent=job.reason==='expired'?'Истекло время ожидания. Повторите сборку.':
          'Станция не подтвердила комплектность. Проверьте фрагменты и журнал сборки на ПК.';
        detail.className='b3d-problem';
        if(follow===job.id){follow='';build.disabled=mode==='off';notice.textContent='Сборка остановлена.';}
      }else{
        detail.textContent=labels[job.state]||'Ожидаем станцию';
      }
    }
  }
  async function refresh(){
    clearTimeout(timer);
    const v=++version;
    try{
      const data=await request();
      if(v!==version||!dialog.open)return;
      display(data);
    }catch(e){
      if(v!==version||!dialog.open)return;
      station.textContent=e.message;
      station.dataset.mode='off';
      build.disabled=true;
      list.replaceChildren();
      previous='';
    }
    if(v===version&&dialog.open)timer=setTimeout(refresh,follow?2500:6000);
  }
  build.disabled=true;
  build.onclick=async()=>{
    if(busy||follow)return;
    busy=build.disabled=true;
    notice.textContent='Проверяем проект…';
    try{
      const json=await generate();
      if(!dialog.open)return;
      const job=await request(json);
      follow=job.id;
      notice.textContent='После проверки файла загрузка начнётся автоматически. Окно можно закрыть и скачать файл позже.';
    }catch(e){notice.textContent=e.message;}
    finally{
      busy=false;
      previous='';
      if(dialog.open)refresh();
    }
  };
  dialog.addEventListener('close',()=>{++version;clearTimeout(timer);dialog.remove();},{once:true});
  refresh();
}
