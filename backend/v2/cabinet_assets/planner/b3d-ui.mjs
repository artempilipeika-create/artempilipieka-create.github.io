const style=document.createElement('link');
style.rel='stylesheet';
style.href='/account/planner/b3d-ui.css';
document.head.append(style);
const root='/api/v2/b3d/jobs';
const labels={
  queued:'В очереди',checking:'Проверяем фрагменты',building:'БАЗИС собирает модель',
  saving:'Сохраняем .b3d',reopening:'Открываем сохранённый файл',uploading:'Передаём файл в кабинет'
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
      400:'Не удалось прочитать данные проекта.',
      404:'Этот проект недоступен. Откройте свой проект и повторите выгрузку.',
      422:'Не удалось подготовить элементы для БАЗИС. Проверьте состав проекта.',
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
function comparison(report,partial=false){
  if(report.status==='pending')return el('p','Сверяем сохранённую модель с проектом и листом А4…','b3d-muted');
  const box=el('details',null,'b3d-check');
  const ok=report.status==='matched'&&!partial;
  const title=ok?'Проверенные позиции совпали':report.status==='differences'?'Есть расхождения':'Нужна ручная сверка';
  box.dataset.result=ok?'ok':'check';
  box.open=!ok;
  box.append(el('summary','Сверка с проектом и А4 · '+title));
  const s=report.stats;
  if(s){
    const grid=el('dl');
    const count=(label,n,total)=>{
      const value=el('dd',total==null?String(n):n+' из '+total);
      if(total!=null&&n!==total)value.className='b3d-problem';
      grid.append(el('dt',label),value);
    };
    count('Детали по габаритам',s.panels,s.expected);
    count('Декоры',s.materials,s.expected);
    count('Крепёж и фурнитура',s.hardware,s.expected_hardware);
    count('Пазы и вырезы',s.cuts,s.expected_cuts);
    count('Отверстия в деталях',s.holes);
    if(s.expected_pairs)count('Конфирмат + шкант · 32 мм',s.pairs,s.expected_pairs);
    if(s.expected_inserts)count('Вставки дверей купе',s.inserts,s.expected_inserts);
    box.append(grid);
  }
  for(const [label,rows] of [['Расхождения',report.issues],['Проверить вручную',report.notes]]){
    if(!rows?.length)continue;
    const ul=el('ul');
    for(const note of rows)ul.append(el('li',note));
    box.append(el('strong',label),ul);
  }
  if(s)box.append(el('p','Сверка охватывает шкафы в проекте. Допуск по размерам 0,05 мм. Перед сверлением сверьте карту присадки.','b3d-muted'));
  return box;
}

function localComparison(generate){
  const area=el('details',null,'b3d-check'),file=el('input'),run=el('button','Сверить файл'),result=el('div');
  file.type='file';file.accept='.b3d';
  file.setAttribute('aria-label','Сохранённый файл БАЗИС');
  result.setAttribute('aria-live','polite');
  run.type='button';run.disabled=true;
  area.append(el('summary','Сверить свой файл .b3d с проектом'),
    el('p','Для распашного шкафа и купе. Выберите сохранённую модель. Сайт проверит её без изменения проекта и без запуска станции.'),
    file,run,result);
  file.onchange=()=>{run.disabled=!file.files[0];result.replaceChildren();};
  run.onclick=async()=>{
    const model=file.files[0];if(!model)return;
    run.disabled=file.disabled=true;
    result.textContent='Сверяем позиции, декоры, крепёж и присадку…';
    try{
      if(!/\.b3d$/i.test(model.name)||!model.size||model.size>96*1024*1024)
        throw Error('Выберите файл .b3d размером до 96 МБ.');
      const snapshot=new TextEncoder().encode(await generate());
      if(!area.isConnected)return;
      const length=new DataView(new ArrayBuffer(4));length.setUint32(0,snapshot.length);
      const response=await fetch('/api/v2/b3d/inspect',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/octet-stream'},body:new Blob([length.buffer,snapshot,model])});
      if(!response.ok)throw Error(({401:'Войдите в кабинет.',403:'Нет доступа к проверке модели.',
        413:'Слишком большой проект или файл.',422:'Проверьте параметры шкафа и доступность сборочного листа А4.',
        429:'Уже идёт проверка модели. Повторите чуть позже.'})[response.status]||
        'Не удалось прочитать модель. Проверьте формат БАЗИС 2025 и выбранный проект.');
      result.replaceChildren(comparison(await response.json()));
    }catch(error){result.textContent=error.message;}
    finally{run.disabled=file.disabled=false;}
  };
  return area;
}

export function openB3d(generate,{target='',verified=true,labels:canLabel=false,wardrobes=false}={}){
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
  const mailHint=el('p','','b3d-muted');
  if(generate){
    dialog.append(build,mailHint);
    if(wardrobes)dialog.append(localComparison(generate));
  }
  else{
    const design=el('a','Открыть конструктор →');
    design.href='/constructor';
    dialog.append(design);
  }
  if(canLabel){
    const link=el('a','Бирки БАЗИС · загрузить проверенную модель ↗');
    link.href='/birki';link.target='_blank';link.rel='noopener';
    const row=el('p');row.append(link);dialog.append(row);
  }
  dialog.append(notice,el('h3','Мои модели'),list,
    el('p','Модель создана в БАЗИС-Мебельщике 2025. В версии 2024 и более ранних она может не открыться.','b3d-muted'),
    el('p','Файлы хранятся 72 часа. Перед производством проверьте конструкцию и присадку.','b3d-muted'));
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
      link.download=job.sample?'Martin-Forest-25.b3d':'MF-'+(name||'project')+'-'+job.id.slice(0,8)+(job.partial?'-partial':'')+'.b3d';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(address),60000);
      notice.textContent=job.partial?'Скачивается неполная модель. Подробности указаны рядом с файлом.':
        'Модель готова. Если загрузка не началась, нажмите «Скачать .b3d».';
    }catch(error){notice.textContent=error instanceof TypeError?'Не удалось получить модель. Повторите скачивание.':error.message;}
    finally{transferring=false;}
  }
  function display({jobs,station:mode}){
    station.textContent=mode==='waiting'?'Станция готова к сборке.':
      mode==='busy'?'Станция занята. Модели собираются по очереди.':
      'Станция выключена. Задание будет ждать до 72 часов. Готовые модели можно скачать сейчас.';
    station.dataset.mode=mode;
    build.textContent=mode==='off'?'Поставить в очередь':'Собрать и скачать .b3d';
    const offline=jobs.find(job=>job.id===follow)?.queued_offline??(mode==='off');
    mailHint.textContent=offline?(verified?
      'Пришлём два письма. Первое — о постановке в очередь, второе — о результате сборки.':
      'Подтвердите почту в кабинете, чтобы получать уведомления о сборке.'):
      'Файл скачается автоматически в этом окне. Писем не будет.';
    if(follow&&!jobs.some(job=>job.id===follow)){
      follow='';
      notice.textContent='Задание больше не доступно. При необходимости отправьте проект заново.';
    }
    build.disabled=busy||!!follow;
    const signature=JSON.stringify(jobs);
    if(signature===previous)return;
    previous=signature;
    list.replaceChildren();
    if(target){
      const selected=jobs.find(job=>job.id===target);
      if(selected)jobs=[selected,...jobs.filter(job=>job.id!==target)];
      else notice.textContent='Задание из письма недоступно. Проверьте аккаунт и срок хранения модели.';
    }
    if(!jobs.length)list.append(el('p','Здесь появятся ваши модели.','b3d-muted'));
    for(const job of jobs){
      const row=el('article'),desc=el('div'),detail=el('p');
      if(job.id===target){
        row.className='b3d-selected';
        desc.append(el('small','Задание из письма'));
      }
      desc.append(el('strong',job.name),el('small',date(job.created)),detail);
      row.append(desc);
      list.append(row);
      if(job.partial){
        const warnings=el('details',null,'b3d-problem');
        warnings.append(el('summary',job.state==='ready'?'Неполная модель':'Ограничения выгрузки'));
        const reasons=el('ul');
        for(const reason of job.warnings||[])reasons.append(el('li',reason));
        warnings.append(reasons);
        warnings.open=true;
        desc.append(warnings);
      }
      if(job.state==='ready'){
        if(job.audit)desc.append(comparison(job.audit,job.partial));
        const s=job.stats;
        detail.textContent=[s.panels+' пан.',s.hardware+' креп.',s.holes+' отв.',(job.bytes/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МБ'].join(' · ');
        desc.append(el('small','Скачать до '+date(job.expires)));
        const link=el('a','Скачать .b3d','b3d-link');
        link.href=root+'/'+encodeURIComponent(job.id)+'/file';
        link.download='';
        link.onclick=event=>{event.preventDefault();download(job,link.href);};
        link.title='Доступно до '+date(job.expires);
        row.append(link);
        if(follow===job.id){
          follow='';
          build.disabled=false;
          link.click();
        }
      }else if(job.state==='failed'){
        detail.textContent=job.reason==='queue_expired'?'Станция не приступила к сборке за 72 часа. Отправьте проект повторно.':
          job.reason==='expired'?'Истекло время ожидания. Повторите сборку.':
          'Не удалось создать файл БАЗИС. Проверьте исходные элементы проекта.';
        detail.className='b3d-problem';
        if(follow===job.id){follow='';build.disabled=false;notice.textContent='Сборка остановлена.';}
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
      mailHint.textContent='';
      build.disabled=true;
      list.replaceChildren();
      previous='';
    }
    if(v===version&&dialog.open)timer=setTimeout(refresh,follow&&station.dataset.mode!=='off'?2500:10000);
  }
  build.disabled=true;
  build.onclick=async()=>{
    if(busy||follow)return;
    busy=build.disabled=true;
    notice.textContent='Подготавливаем модель…';
    try{
      const json=await generate();
      if(!dialog.open)return;
      const job=await request(json);
      follow=job.id;
      notice.textContent=job.queued_offline?'Задание принято. Окно можно закрыть и забрать файл позже в кабинете.':
        'Скачивание начнётся автоматически. Окно можно закрыть и забрать файл позже в кабинете.';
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
