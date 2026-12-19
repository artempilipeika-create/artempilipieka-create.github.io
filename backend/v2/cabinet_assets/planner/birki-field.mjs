import {el,button,mm} from './birki-view.mjs';
import {empty,journal,projected,pending,stage,reconcile,resolveMark,enableReader,saved,storePack,forget,fromCode} from './birki-log.mjs';

const api='/api/v2/birki';
const panelName=p=>'№ '+p.pos+(p.count>1?' · '+p.copy+'/'+p.count:'')+' · '+p.role;
const hardwareName=h=>[h.name,h.size,h.sku].filter(Boolean).join(' · ');
const partKey=p=>'p:'+p.pick;
const fitKey=(u,h)=>'h:'+u.pick+':'+h.id;
const unitKey=u=>'m:'+u.pick;
const format=when=>new Date(when).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
const stamp=r=>r?.at?format(r.at):'На устройстве';
const dims=values=>values.map(mm).join(' × ')+' мм';
const row=(...items)=>{const div=el('div','','row');div.append(...items);return div};
function fold(name,open=false){
  const node=el('details');node.open=open;node.append(el('summary',name));return node;
}
function choose(label,entries){
  const menu=el('select');menu.setAttribute('aria-label',label);
  for(const [key,text] of entries)menu.add(new Option(text,String(key)));
  return menu;
}
function service({token,rid}){
  return async(path,data)=>{
    const payload=token?{token,...data}:data;
    const init=payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{};
    const res=await fetch(api+(rid?'/'+rid:'')+path,{...init,credentials:token?'omit':'same-origin',cache:'no-store'});
    if(!res.ok){
      const error=Error(({401:'Войдите в кабинет.',403:'Нет доступа к выпуску.',404:'Доступ к выпуску закрыт.',
        413:'Превышен лимит комплекта или записей. Скачайте листы по модулям.',
        422:'Проверьте состав выпуска. Обновите комплект и повторите.',
        429:'Сервис занят. Повторите через минуту.',503:'В архиве недостаточно данных для полного комплекта.'})[res.status]||
        'Сайт временно недоступен. Повторите позже.');
      error.status=res.status;throw error;
    }
    if(path!=='/sheets/kit')return res.json();
    const pdf=await res.blob(),pages=JSON.parse(res.headers.get('X-MF-Pages'));
    if(!pages?.parts||pdf.type!=='application/pdf'||!pdf.size)throw Error('Не удалось получить PDF.');
    return {pdf,pages,revision:res.headers.get('X-MF-Version')};
  };
}

function statusText(e){
  if(e?.name==='QuotaExceededError')return 'Не хватает места на устройстве. Освободите место или скачайте PDF.';
  if(e instanceof TypeError)return 'Нет связи с сайтом. Проверьте интернет.';
  return e?.message||'Не удалось выполнить действие.';
}

function describe(key,value){
  return key.startsWith('m:')?(value?'Собрано':'Не собрано'):key.startsWith('n:')?
    (value?'Открыто':'Устранено'):value?'Не хватает '+value:'В наличии';
}
function lookup(kit){
  const map=new Map();
  for(const u of kit.units){
    map.set(unitKey(u),[u,'Сборка']);
    for(const p of u.parts)map.set(partKey(p),[u,panelName(p)]);
    for(const h of u.items)map.set(fitKey(u,h),[u,hardwareName(h)]);
  }
  return (key,entry)=>{
    if(!key.startsWith('n:'))return map.get(key)||[null,'Позиция вне текущего комплекта'];
    const unit=kit.units.find(q=>q.pick===Number(key.split(':')[1]));
    const part=unit?.parts.find(p=>p.pick===entry.pick);
    return [unit,(part?panelName(part)+' · ':'')+entry.text];
  };
}

function instructions(unit,parts,pages,href,selected){
  const node=fold('Инструкция и чертежи',!!pages);
  const links=row();
  function link(label,page){
    const tag=el('a',label+' · л. '+page);
    tag.href=href+'#page='+page;tag.target='_blank';tag.rel='noopener';return tag;
  }
  if(pages){
    links.append(link('План',pages.room),link('Сборка',pages.assembly),link('Рентген',pages.xray),link('Шаги',pages.steps));
    if(pages.parts[selected-1])links.prepend(link('Моя деталь',pages.parts[selected-1]));
    node.append(links,el('p','Если телефон открыл обложку, перейдите к указанному номеру листа.','caption'));
  }
  for(const line of unit.install)node.append(el('p',line));
  for(const line of unit.warnings)node.append(el('p',line,'warning'));
  const list=el('ol');
  for(const step of unit.steps){
    const li=el('li');li.append(el('strong',step.title),el('p',step.note));
    const pos=step.parts.map(n=>parts.get(n)).filter(Boolean).map(p=>p.pos);
    if(pos.length)li.append(el('p','Позиции '+[...new Set(pos)].join(', '),'caption'));
    list.append(li);
  }
  node.append(list);
  if(pages){
    const all=fold('Листы всех деталей модуля');
    for(const p of unit.parts)all.append(row(link(panelName(p),pages.parts[p.pick-1])));
    node.append(all);
  }
  return node;
}

export function field(root,options){
  const {token,back,pick,offline}=options;
  const call=service(options);
  const wrap=el('div','','field-log'),head=el('div','','bar'),summary=el('p','','field-total');
  const notice=el('p','','caption'),syncInfo=el('p','','caption'),storage=el('p','','caption');
  const toolbar=row(),issues=el('div'),conflicts=el('div'),body=el('div'),panel=el('div');
  const info=el('div','','field-info');
  notice.setAttribute('role','status');syncInfo.setAttribute('aria-live','polite');
  const warn=e=>{notice.textContent=statusText(e);notice.className='warning'};
  const say=msg=>{notice.textContent=msg;notice.className='caption'};
  const done=button('К чертежам',()=>{
    if(navigator.onLine)return back();
    const guide=body.querySelector('details');
    if(guide){guide.open=true;guide.scrollIntoView({block:'start'})}
  });
  head.append(el('h2','Монтаж · журнал бригады'));if(token)head.append(done);
  let live=true,blocked=false,busy=false,retry=false,timer,kit,state=empty(),values={},pack,objectURL,menu,unit,find;
  let redraw=()=>{},refreshText='',available=true;
  const refresh=button('Обновить',()=>sync());
  const actions=row(refresh,syncInfo);
  const remove=button('Убрать с устройства',()=>action(remove,async()=>{
    if(!confirm('Убрать сохранённый комплект с этого устройства? Отправленные записи останутся на сайте.'))return;
    await forget(kit.job);pack=null;displayPack();say('Копия удалена с устройства.');renderUnit();
  }));
  const download=button('Скачать весь заказ · PDF А3',()=>action(download,async()=>{
    const file=pack?.kit.revision===kit.revision?pack:await fetchBook();
    const a=el('a'),url=URL.createObjectURL(file.pdf);
    a.download='MF-'+kit.job.slice(0,8)+'-A3.pdf';a.href=url;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
    say('Комплект передан браузеру для скачивания.');
  }));
  const save=button('Сохранить без интернета',()=>action(save,async()=>{
    say('Проверяем программу просмотра и собираем чертежи…');
    await enableReader();
    const latest=await call('/kit');
    if(latest.revision!==kit.revision)throw Error('Комплект изменился. Откройте QR повторно.');
    const book=await fetchBook();
    const next={kit,...book,saved:Date.now()};
    await storePack(next);
    if(!live)return;
    pack=next;displayPack();renderUnit();
    say('Сохранено. Откройте любую бирку выпуска в этом же браузере. Для проверки включите авиарежим и перезагрузите страницу.');
  }),'green');
  async function action(b,fn){
    b.disabled=true;
    try{await fn()}catch(e){if(live)warn(e)}finally{b.disabled=false}
  }
  async function fetchBook(){
    const book=await call('/sheets/kit');
    if(book.revision!==kit.revision)throw Error('Выпуск изменился. Обновите страницу для получения свежего комплекта.');
    return book;
  }
  function displayPack(){
    if(objectURL)URL.revokeObjectURL(objectURL);
    objectURL=null;
    const current=pack?.kit.revision===kit.revision;
    if(current)objectURL=URL.createObjectURL(pack.pdf);
    save.textContent=current?'Обновить копию':pack?'Заменить старую копию':'Сохранить без интернета';
    remove.hidden=!pack;
    storage.textContent=!token?'':current?'На устройстве с '+format(pack.saved)+' · '+(pack.pdf.size/1048576).toFixed(1)+' МБ. '+
      'Открывайте QR в этом браузере. Копия останется доступна после отключения ссылки.':
      pack?'На устройстве старая копия. Сохраните изменения перед выездом.':
      'Перед выездом сохраните инструкции и чертежи в этом браузере. При очистке его данных копия и неотправленные записи исчезнут.';
  }
  async function change(fn){
    if(blocked||!available)return false;
    try{
      state=await journal(kit.job,fn);
      if(!live)return true;
      show();sync();return true;
    }catch(e){warn(e);return false}
  }
  async function edit(target,value,details={},op=crypto.randomUUID()){
    const base=values[target]?.op??null;
    return change(s=>stage(s,{op,target,value,base,...details}));
  }
  function report(){
    done.textContent=navigator.onLine?'К чертежам':'К инструкции';
    const pendingCount=state.queue.length;
    syncInfo.textContent=[!navigator.onLine?'Без сети':'',pendingCount?'Не отправлено · '+pendingCount:'',
      refreshText].filter(Boolean).join(' · ');
    refresh.disabled=busy||blocked;
  }
  async function sync(){
    if(!live||!kit||blocked)return;
    if(busy){retry=true;return}
    if(!navigator.onLine){refreshText='При подключении откройте журнал для отправки.';report();return}
    busy=true;refreshText='Обновляем…';report();
    try{
      do{
        retry=false;
        if(available)state=await journal(kit.job);
        const changes=pending(state);
        const reply=await call('/worklog',{job:kit.job,changes});
        if(available)state=await journal(kit.job,s=>reconcile(s,reply));
        else reconcile(state,reply);
        if(!live)return;
        show();
      }while(retry||pending(state).length);
      refreshText='Обновлено в '+new Date().toLocaleTimeString('ru-RU');
    }catch(e){
      if(e.status===404||e.status===403||e.status===401){
        blocked=true;panel.hidden=true;issues.hidden=true;conflicts.hidden=true;toolbar.hidden=true;
      }
      refreshText=statusText(e);
    }finally{busy=false;report()}
  }
  function show(){
    values=projected(state);
    const rows=Object.values(values),active=rows.filter(e=>e.value&&!e.target.startsWith('m:'));
    const complete=kit.units.filter(u=>values[unitKey(u)]?.value).length;
    const notes=active.filter(e=>e.target.startsWith('n:')).length;
    summary.textContent='Собрано '+complete+' из '+kit.units.length+' · Недостач '+(active.length-notes)+' · Замечаний '+notes;
    for(const [i,u] of kit.units.entries()){
      const count=active.filter(e=>find(e.target,e)[0]===u).length;
      menu.options[i].text=(values[unitKey(u)]?.value?'✓ ':'')+u.code+' · '+u.stage+(count?' · открыто '+count:'');
    }
    conflicts.replaceChildren();
    for(const key of state.conflicts){
      const mine=values[key],remote=state.entries[key],box=el('div','','field-conflict');
      const [u,name]=find(key,mine);
      const decide=own=>()=>change(s=>resolveMark(s,key,remote.op,mine.op,own?crypto.randomUUID():null));
      box.append(el('strong','Сверьте отметки · '+(u?.code||'')+' · '+name),
        el('p','На сайте — '+describe(key,remote.value)+' ('+stamp(remote)+'). Здесь — '+describe(key,mine.value)+'.'),
        row(button('Принять с сайта',decide(false)),button('Оставить моё',decide(true))));
      conflicts.append(box);
    }
    const expanded=issues.querySelector('details')?.open??!token;
    issues.replaceChildren();
    const all=fold('По всему заказу · '+active.length+' открыто',expanded);
    for(const e of rows.filter(e=>e.value)){
      const [u,name]=find(e.target,e);
      const note=e.target.startsWith('n:'),mark=e.target.startsWith('m:');
      const record=el('div','','field-line');
      if(u)record.append(button(u.code,()=>switchTo(u)));
      record.append(el('span',mark?'Собрано':note?name:name+' · не хватает '+e.value),el('small',stamp(e),'caption'));
      all.append(record);
    }
    if(!all.querySelector('.field-line'))all.append(el('p','Первых отметок пока нет.','caption'));
    issues.append(all);redraw();report();
  }
  function switchTo(u){
    if(unit!==u){unit=u;menu.value=String(u.pick);renderUnit()}
    panel.scrollIntoView({block:'start'});
  }
  const drafts=new Map();
  function renderUnit(){
    const u=unit,parts=new Map(u.parts.map(p=>[p.pick,p]));
    const scanned=parts.get(pick),status=el('span','','caption');
    const toggle=button('',()=>edit(unitKey(u),values[unitKey(u)]?.value?0:1));
    const panelList=fold('Недостающие детали'),fitList=fold('Недостающая фурнитура');
    const notes=el('div'),form=el('div','','field-form'),input=el('textarea');
    const related=choose('К чему относится замечание',[['','Весь модуль'],...u.parts.map(p=>[p.pick,panelName(p)])]);
    const draft=drafts.get(u.pick);
    related.value=draft?.pick??(scanned?String(pick):'');
    input.rows=3;input.maxLength=600;input.placeholder='Что нужно исправить на монтаже?';
    input.setAttribute('aria-label','Замечание монтажника');
    input.value=draft?.text||'';
    const remember=()=>drafts.set(u.pick,{text:input.value,pick:related.value});
    input.oninput=remember;related.onchange=remember;
    const add=button('Добавить замечание',()=>action(add,async()=>{
      const text=input.value.trim();
      if(!text){input.focus();throw Error('Напишите замечание.')}
      if(/[\x00-\x08\x0b-\x1f\x7f]/.test(text))throw Error('Удалите служебные символы из текста.');
      const op=crypto.randomUUID();
      if(await edit('n:'+u.pick+':'+op,1,{text,pick:Number(related.value)||null},op)){
        input.value='';remember();
      }
    }));
    form.append(el('strong','Замечание монтажника'),related,input,add);
    const updates=[];
    for(const p of [scanned,...u.parts.filter(p=>p!==scanned)].filter(Boolean)){
      const key=partKey(p),check=el('input');check.type='checkbox';
      check.onchange=async()=>{if(!await edit(key,Number(check.checked)))check.checked=!!values[key]?.value};
      const label=el('label','',p===scanned?'field-part chosen':'field-part'),text=el('span',panelName(p));
      text.append(el('small',dims(p.dim),'caption'));label.append(check,text);
      panelList.append(label);
      updates.push(()=>{check.checked=!!values[key]?.value;check.disabled=state.conflicts.includes(key)});
    }
    if(!u.items.length)fitList.append(el('p','В выпуске нет перечня фурнитуры для модуля. Используйте замечание.'));
    for(const h of u.items){
      const key=fitKey(u,h),count=el('input'),line=el('div','','field-fit');
      count.type='number';count.inputMode='numeric';count.min=0;count.max=h.qty;count.step=1;count.required=true;
      count.setAttribute('aria-label','Не хватает · '+hardwareName(h));
      const name=el('span',hardwareName(h)),label=el('small','','caption');
      name.append(label);
      let base,dirty=false;
      count.oninput=()=>{dirty=true};
      const apply=button('Записать',async()=>{
        if(!count.reportValidity())return;
        if(base!==(values[key]?.op??null)){
          dirty=false;redraw();warn(Error('Количество изменилось. Сверьте его перед записью.'));return;
        }
        dirty=false;
        if(count.valueAsNumber!==(values[key]?.value||0))await edit(key,count.valueAsNumber);
      });
      line.append(name,count,apply);fitList.append(line);
      updates.push(()=>{
        if(!dirty){base=values[key]?.op??null;count.value=values[key]?.value||0}
        label.textContent='В комплекте '+h.qty+' '+h.unit+' · не хватает '+(values[key]?.value||0);
        count.disabled=apply.disabled=state.conflicts.includes(key);
      });
    }
    const pages=objectURL?{...pack.pages,steps:pack.pages.steps[kit.units.indexOf(u)]}:null;
    const guide=instructions(u,parts,pages,objectURL,scanned?.pick);
    if(pages&&!offline&&navigator.onLine)guide.open=false;
    const tools=el('div','','field-tools');
    tools.append(row(toggle,status),panelList,fitList,notes,form);
    if(!available)tools.append(el('p','Браузер запретил сохранение. Журнал доступен для чтения.','warning'));
    body.replaceChildren(el('p',u.code+' · '+dims(u.size)+(scanned?' · '+panelName(scanned):''),'field-selected'),guide,tools);
    redraw=()=>{
      for(const update of updates)update();
      const last=values[unitKey(u)];
      toggle.textContent=last?.value?'✓ Собрано · отменить':'Отметить сборку';
      toggle.setAttribute('aria-pressed',String(!!last?.value));
      toggle.disabled=state.conflicts.includes(unitKey(u));status.textContent=last?stamp(last):'Нет отметки';
      panelList.firstChild.textContent='Недостающие детали · '+u.parts.filter(p=>values[partKey(p)]?.value).length;
      fitList.firstChild.textContent='Недостающая фурнитура · '+u.items.filter(h=>values[fitKey(u,h)]?.value).length;
      notes.replaceChildren();
      for(const e of Object.values(values).filter(e=>e.target.startsWith('n:'+u.pick+':'))){
        const note=el('div','','field-note'),btn=button(e.value?'Устранено':'Открыть снова',()=>edit(e.target,e.value?0:1));
        btn.disabled=state.conflicts.includes(e.target);
        note.append(el('strong',e.pick?panelName(parts.get(e.pick)):u.code),el('p',e.text),
          row(el('span',(e.value?'Открыто':'Устранено')+' · '+stamp(e),'caption'),btn));
        notes.append(note);
      }
      if(!available)for(const ctrl of tools.querySelectorAll('button,input,textarea'))ctrl.disabled=true;
    };
    redraw();
  }
  async function init(){
    root.replaceChildren(wrap);root.hidden=false;
    wrap.append(head,notice);
    say('Открываем комплект…');
    try{
      kit=offline?.kit||await call('/kit');
      if(!live)return;
      if(!kit.units.length)throw Error('Нет панелей для сборки.');
      find=lookup(kit);
      try{
        state=await journal(kit.job);
        if(token)pack=offline||await saved(kit.job);
      }catch{available=false}
      if(!live)return;
      say('Выпуск '+kit.job.slice(0,8).toUpperCase()+' · Записи увидят владелец и все, у кого есть QR. Не указывайте личные данные.');
      unit=kit.units.find(q=>q.members.includes(pick))||kit.units[0];
      menu=choose('Модуль для монтажа',kit.units.map(u=>[u.pick,u.code]));
      menu.value=String(unit.pick);menu.onchange=()=>switchTo(kit.units.find(u=>u.pick===Number(menu.value)));
      const label=el('label','Модуль');label.append(menu);
      toolbar.append(download);if(token&&available)toolbar.append(save,remove);
      info.append(summary,actions,toolbar,storage);
      panel.append(label,body);wrap.append(info,conflicts,issues,panel);
      displayPack();renderUnit();show();
      window.addEventListener('online',sync);window.addEventListener('offline',report);
      timer=setInterval(()=>{if(!document.hidden&&!busy)sync()},45000);
      sync();
    }catch(e){if(live)warn(e)}
  }
  init();
  return ()=>{
    live=false;clearInterval(timer);
    window.removeEventListener('online',sync);window.removeEventListener('offline',report);
    if(objectURL)URL.revokeObjectURL(objectURL);
    wrap.remove();root.hidden=true;
  };
}

export async function savedFor(token){
  try{return await fromCode(token)}catch{return null}
}

export async function resume(pack,token){
  if(!pack||!navigator.onLine)return 0;
  const job=pack.kit.job;
  let state=await journal(job);
  try{
    while(pending(state).length){
      const reply=await service({token})('/worklog',{job,changes:pending(state)});
      state=await journal(job,s=>reconcile(s,reply));
    }
  }catch{}
  return state.queue.length;
}
