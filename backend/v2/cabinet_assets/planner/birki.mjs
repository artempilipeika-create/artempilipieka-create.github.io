import {el,button,viewScene,wholeScene,side,mm} from './birki-view.mjs';
import {readTable,linkedTable,urlFor} from './birki-data.mjs';
import {checks,roomPage,unitPage} from './birki-bench.mjs';
import {field,savedFor,resume} from './birki-field.mjs';
let closeField=()=>{};

const $=id=>document.getElementById(id);
const api='/api/v2/birki';
const messages={
 LABEL_BAD_JOINT:'Проверьте две разные детали одного модуля и способ их соединения.',
 LABEL_BAD_BASE:'Укажите три отступа от 0 до 100 000 мм.',
 LABEL_BAD_LIBRARY:'Не удалось прочитать .bln. Выберите сохранённую библиотеку документов БАЗИС.',
 LABEL_NO_B3D:'В библиотеке нет модели .b3d. Сохраните её вместе с чертежами.',
 LABEL_CHOOSE_MODEL:'В библиотеке несколько моделей. Выберите нужную и нажмите «Проверить модель».',
 LABEL_BAD_MODEL:'Не удалось разобрать модель. Проверьте, что это сохранённый .b3d БАЗИС с панелями и поддерживаемыми контурами.',
 LABEL_NAME:'Укажите название до 120 символов.',LABEL_BUSY:'Другая модель обрабатывается. Повторите через минуту.',
 LABEL_ARCHIVE:'Не удалось сохранить модель в закрытом хранилище. Выпуск не создан.',
 LABEL_DELETE_FAILED:'Не удалось удалить копию модели из хранилища. Повторите попытку позже.',
 LABEL_UNAVAILABLE:'Ссылка недоступна. Возможно, выпуск отозван или ещё не открыт для сборки.'
};
function notify(t='',bad=false){
  const n=$('status');n.hidden=!t;n.dataset.error=String(bad);n.textContent=t;
  if(bad)n.scrollIntoView({block:'nearest'});
}
async function request(path='',options={}){
  const response=await fetch(api+path,{cache:'no-store',...options});
  if(!response.ok){
    const detail=(await response.json().catch(()=>({}))).detail;
    const code=detail?.code;
    const err=Error(messages[code]||({401:'Для управления бирками войдите в кабинет.',403:'Выпуски бирок доступны владельцу станции.',404:messages.LABEL_UNAVAILABLE,413:'Превышен размер файла или сложность модели.',429:'Повторите через минуту.'})[response.status]||'Не удалось выполнить операцию. Проверьте связь с сайтом.');
    if(code==='LABEL_CHOOSE_MODEL')err.sizes=detail.sizes;
    err.code=code;err.status=response.status;throw err;
  }
  return response.status===204?null:response.json();
}
const post=obj=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
let release=null,dispose=()=>{},generation=0,part=null,table=null;
let timer=0,checkNumber=0;
async function stationStatus(r,send=false){
  clearTimeout(timer);
  const seq=++checkNumber;
  const msg=$('print-message'),activate=$('activate-print');
  if(send)activate.disabled=true;
  let state='';
  try{
    const reply=await request('/'+r.release_id+'/print',send?post({}):{});
    if(seq!==checkNumber||release!==r)return;
    state=reply.state;
    msg.dataset.ready=state==='installed'?'yes':'no';
    msg.textContent=state==='installed'?'Станция обновила шаблон v5. Откройте его заново в БАЗИС и печатайте из раскроя.':
      state==='waiting'?'Ожидаем подтверждения станции. Дождитесь обновления шаблона перед печатью.':
      'Этот выпуск сейчас не выбран для печати. Передача на станцию заменит активный заказ в шаблоне.';
    activate.hidden=state!=='inactive';
  }catch{
    if(seq!==checkNumber||release!==r)return;
    msg.dataset.ready='no';
    msg.textContent='Не удалось проверить станцию. Повторяем запрос…';
  }finally{
    if(seq===checkNumber&&release===r){
      activate.disabled=false;
      timer=setTimeout(()=>stationStatus(r),state==='waiting'?4000:20000);
    }
  }
}
function showLibrary(r,live){
  const lib=r.parts[0]?.library;
  $('automatic').hidden=!lib||!!r.revoked_at;
  if($('automatic').hidden)return;
  $('library-info').textContent='Заказ '+lib.order+' · '+lib.eligible+' из '+r.parts.length+' панелей для печати · чертежей в библиотеке — '+lib.drawings+'.';
  const warning=$('not-numbered');
  warning.hidden=lib.eligible===r.parts.length;
  warning.textContent='Для '+(r.parts.length-lib.eligible)+' панелей нет однозначной привязки. Проверьте незаполненные поля и повторяющиеся позиции в разных модулях. Обозначение не заменяет позицию.';
  $('activate-print').hidden=true;$('activate-print').disabled=false;
  $('activate-print').onclick=()=>stationStatus(r,true);
  $('print-message').dataset.ready='no';
  $('print-message').textContent='Сверьте заказ и позиции. После открытия доступа станция заменит текущий заказ в шаблоне v5. Для одинаковых деталей выберите печать на каждый экземпляр.';
  $('publish').hidden=!lib.eligible||live;
  if(live)stationStatus(r);
}
function problem(e){
  notify(e.message||'Ошибка загрузки.',true);
  if(e.status===401||e.status===403){
    clear();$('manager').hidden=true;
    if(e.status===401){const login=el('a','Войти в кабинет');login.href='/login';$('status').append(' ',login)}
  }
}
function clear(){
  closeField();
  $('delete-project').disabled=true;
  clearTimeout(timer);checkNumber++;$('automatic').hidden=true;
  release=part=table=null;dispose();
  $('current').hidden=$('bindings').hidden=$('item').hidden=true;
  $('review').replaceChildren();$('parts').replaceChildren();$('search').value='';$('bir').value='';
  $('qr').removeAttribute('src');$('open').removeAttribute('href');
}
function card(p){
  const [x,y,z]=p.matrix.map(row=>mm(row[3]));
  return p.module+' · № '+(p.pos||'—')+(p.count>1?' · '+p.copy+'/'+p.count:'')+' · '+p.kind+' · панель '+p.no+' · X '+x+' / Y '+y+' / Z '+z+' мм';
}
function ownerPick(n,start){
  if(modal.open)modal.close();
  select(release.parts[n-1],start);
  $('item').scrollIntoView({block:'start'});
}
function select(p,start){
  part=p;
  const r=release;
  dispose();$('item').hidden=false;
  $('part-name').textContent=card(p);
  $('part-label').textContent=[p.name,p.label||p.path].filter(Boolean).join(' · ');
  for(const b of $('parts').children)b.setAttribute('aria-pressed',String(b.dataset.no===String(p.no)));
  const live=r.published_at&&!r.revoked_at;
  $('actions').hidden=$('qr').hidden=!live;
  if(live){
    const url=urlFor(r,p);
    $('qr').src=api+'/'+r.release_id+'/qr/'+p.no;
    $('open').href=url;
    $('copy').textContent='Скопировать ссылку';
    $('copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(url);$('copy').textContent='Скопировано'}
      catch{window.prompt('Ссылка для этой детали',url)}
    };
  }
  let active=true;
  const holder=$('viewer');
  holder.hidden=false;holder.replaceChildren(el('p','Открываем деталь…'));
  dispose=()=>{active=false;holder.replaceChildren()};
  request('/'+r.release_id+'/guide/'+p.no).then(res=>{
    if(active)dispose=viewScene(holder,res.parts,{guide:res.guide,start,pick:ownerPick,whole:()=>$('whole').click(),
      downloadMount:i=>{location.href=api+'/'+r.release_id+'/sheets/assembly?panel='+p.no+'&detail='+i},
      module:()=>request('/'+r.release_id+'/model?nav=true&panel='+p.no)});
  }).catch(()=>{if(active)holder.replaceChildren(button('Повторить загрузку детали',()=>select(p)))});
}
function filter(){
  const q=$('search').value.trim().toLowerCase().replaceAll('m','м');
  const results=release.parts.filter(p=>[p.module,p.pos,p.kind,p.name,p.label,p.path].join(' ').toLowerCase().replaceAll('m','м').includes(q));
  $('parts').replaceChildren(...results.map(p=>{
    const b=button(p.module+' · № '+(p.pos||'—')+(p.count>1?' · '+p.copy+'/'+p.count:''),()=>{
      select(p);
      if(innerWidth<761)$('item').scrollIntoView({block:'start'});
    });
    b.append(el('span',p.name||p.kind),el('span',p.dim.map(mm).join(' × ')+' мм'));
    b.dataset.no=p.no;
    b.setAttribute('aria-pressed',String(p===part));return b;
  }));
  if(!results.length)$('parts').append(el('p','Нет совпадений'));
}
let sceneNumber=0,sceneOff=()=>{};
const modal=$('scene-window');
function endScene(){
  sceneNumber++;sceneOff();sceneOff=()=>{};
  $('whole-view').replaceChildren();
}
modal.onclose=()=>{if(!modal.open)endScene()};
$('close-scene').onclick=()=>modal.close();
async function openWhole(fetchModel,actions={}){
  endScene();
  const stamp=sceneNumber,root=$('whole-view');
  root.hidden=false;root.textContent='Готовим всю модель…';
  modal.showModal();
  try{
    const data=await fetchModel();
    if(stamp===sceneNumber&&modal.open)sceneOff=wholeScene(root,data,false,actions);
  }catch(err){
    if(stamp===sceneNumber)root.textContent=err.message;
  }
}
function approval(r){
  const base='/'+r.release_id;
  $('whole').onclick=()=>openWhole(()=>request(base+'/model?nav=true'),{pick:ownerPick});
  for(const kind of ['assembly','xray'])$('sheets-'+kind).href=api+base+'/sheets/'+kind;
  const enabled=!!r.review_key;
  const message=$('review-message'),create=$('review-create'),off=$('review-off'),copy=$('review-copy'),share=$('review-share');
  message.textContent='';
  $('approval').hidden=!!r.revoked_at;
  create.hidden=enabled;
  copy.hidden=off.hidden=$('review-open').hidden=!enabled;
  share.hidden=!enabled||!navigator.share;
  const url=enabled?r.origin+'/b#view.'+r.review_key:'';
  if(enabled)$('review-open').href=url;
  else $('review-open').removeAttribute('href');
  async function toggle(remove){
    if(release!==r)return;
    if(remove&&!confirm('Отключить ссылку для заказчика? Напечатанные QR продолжат работать.'))return;
    create.disabled=off.disabled=true;
    try{
      const data=await request(base+'/review',remove?{method:'DELETE'}:post({}));
      if(release!==r)return;
      r.review_key=data?.review_key;approval(r);
      message.textContent=remove?'Ссылка отключена.':'Ссылка готова. Скопируйте её и отправьте заказчику в мессенджере.';
    }catch(e){if(release===r)problem(e)}
    finally{create.disabled=off.disabled=false}
  }
  create.onclick=()=>toggle(false);off.onclick=()=>toggle(true);
  copy.onclick=async()=>{
    if(!url||release!==r)return;
    try{await navigator.clipboard.writeText(url);if(release===r)message.textContent='Ссылка заказчику скопирована.'}
    catch{if(release===r)window.prompt('Ссылка заказчику',url)}
  };
  share.onclick=async()=>{
    if(!url||release!==r)return;
    try{await navigator.share({title:'Martin Forest',text:'Модель для согласования',url})}
    catch(e){if(e.name!=='AbortError'&&release===r)copy.click()}
  };
}
async function pdfSheet(key,kind,detail,pick){
  const stamp=generation;
  notify('Готовим чертёж А3…');
  try{
    const query=new URLSearchParams();
    if(detail!=null)query.set('detail',detail);
    if(pick)query.set('pick',pick);
    const res=await fetch(api+'/sheets/'+kind+(query.size?'?'+query:''),{...post({token:key}),credentials:'omit',cache:'no-store'});
    if(!res.ok)throw Error('Не удалось подготовить лист. Проверьте доступ к выпуску.');
    const blob=await res.blob();
    if(stamp!==generation)return;
    const link=el('a');
    link.href=URL.createObjectURL(blob);link.download='MF-'+(detail==null?kind:'mount-'+(detail+1))+'-A3.pdf';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);notify();
  }catch(err){if(stamp===generation)notify(err.message,true)}
}
async function openRelease(id,selected=1){
  const pass=++generation;
  clear();notify('Открываем панели…');
  const r=await request('/'+id);
  if(pass!==generation)return;
  release=r;
  $('delete-project').disabled=false;
  notify();$('current').hidden=false;
  const live=r.published_at&&!r.revoked_at;
  $('summary').textContent=r.count+' пан. · '+(r.source_bytes/1048576).toFixed(1)+' МБ · SHA-256 '+r.sha256.slice(0,12);
  $('state').textContent=r.revoked_at?'Ссылки отозваны':live?'QR активны':'Только проверка';
  $('privacy').textContent=r.revoked_at?'Старые QR отключены. Для новых ссылок создайте выпуск.':
      live?'По QR можно скачать чертежи всего выпуска и вести журнал. Для заказчика используйте отдельную ссылку выше.':
      'Любой владелец QR увидит всю модель, сможет сохранить чертежи и менять отметки бригады. Исходный файл, имя заказа и заметки модели останутся закрыты.';
  approval(r);
  $('publish').hidden=!!r.published_at||!!r.revoked_at;
  $('bind').hidden=$('disable').hidden=!live;
  showLibrary(r,live);
  filter();select(r.parts[selected-1]||r.parts[0]);
  checks($('preflight'),r,{api,request,post,problem,pick:ownerPick,active:()=>r===release,refresh:()=>select(part)},part.no);
  if(!r.revoked_at)closeField=field($('field-owner'),{rid:id,pick:part.no});
}
async function list(id){
  const data=await request();
  $('manager').hidden=false;$('list').hidden=!data.releases.length;
  $('new').onclick=()=>{$('upload').hidden=!$('upload').hidden};
  $('upload').hidden=!!data.releases.length;
  $('releases').replaceChildren(...data.releases.map(r=>{
    const date=new Date(r.created_at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
    return new Option(r.name+' · '+date+' · '+r.release_id.slice(0,6)+(r.revoked_at?' · отозван':''),r.release_id);
  }));
  if(id&&data.releases.some(r=>r.release_id===id))$('releases').value=id;
  if($('releases').value)await openRelease($('releases').value);
  else{generation++;clear();notify()}
}
function setupDeletion(){
  const dialog=$('delete-dialog'),pick=$('releases'),remove=$('delete-project');
  const cancel=$('delete-cancel'),confirm=$('delete-confirm');
  remove.onclick=()=>{
    const r=release;
    if(!r||r.release_id!==pick.value)return;
    $('delete-name').replaceChildren(r.name,el('small',new Date(r.created_at).toLocaleString('ru-RU')+' · '+r.release_id.slice(0,6)));
    confirm.onclick=async()=>{
      if(confirm.disabled||r!==release||pick.value!==r.release_id)return;
      cancel.disabled=confirm.disabled=true;
      let missing=false;
      try{
        await request('/'+r.release_id+'/project',{method:'DELETE'});
      }catch(e){
        if(e.status!==404||e.code!=='LABEL_UNAVAILABLE'){dialog.close();problem(e);return}
        missing=true;
      }finally{
        cancel.disabled=confirm.disabled=false;
      }
      dialog.close();
      if(release!==r)return;
      const index=pick.selectedIndex;
      pick.remove(index);
      generation++;clear();
      const empty=!pick.options.length;
      $('list').hidden=empty;
      if(empty){
        $('upload').hidden=false;
        $('model').focus();
      }else{
        pick.selectedIndex=Math.min(index,pick.options.length-1);
        pick.focus();
        const next=pick.value;
        try{await openRelease(next)}catch(e){problem(e);return}
        if(release?.release_id!==next)return;
      }
      notify('Проект «'+r.name+'» '+(missing?'уже удалён.':'удалён.'));
    };
    dialog.showModal();
  };
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(confirm.disabled)e.preventDefault()};
  dialog.onclose=()=>{confirm.onclick=null};
}
$('model').onchange=()=>{
  const f=$('model').files[0];
  const library=!!f&&/\.bln$/i.test(f.name);
  $('choose-model').hidden=true;$('model-index').replaceChildren();
  $('order-caption').textContent=library?'Номер заказа в БАЗИС':'Название в кабинете';
  $('order-help').hidden=!library;
  if(f)$('name').value=f.name.replace(/\.(b3d|bln)$/i,'').slice(0,120);
};
$('upload').onsubmit=async e=>{
  e.preventDefault();
  const file=$('model').files[0];
  if(!file||!/\.(b3d|bln)$/i.test(file.name)||file.size>96*1024*1024){notify('Выберите .bln или .b3d до 96 МБ.',true);return}
  const submit=e.target.querySelector('button');submit.disabled=true;
  notify('Сохраняем проверенную версию и читаем контуры панелей…');
  try{
    const headers={'Content-Type':'application/octet-stream','X-MF-Name':encodeURIComponent($('name').value.trim())};
    if($('model-index').value)headers['X-MF-Model']=$('model-index').value;
    const res=await request('',{method:'POST',body:file,headers});
    e.target.reset();$('model').onchange();await list(res.release_id);
  }catch(err){
    if(err.sizes&&file===$('model').files[0]){
      $('choose-model').hidden=false;
      $('model-index').replaceChildren(...err.sizes.map((n,i)=>new Option('Модель '+(i+1)+' · '+(n/1048576).toFixed(2)+' МБ',String(i+1))));
    }
    problem(err);
  }finally{submit.disabled=false}
};
$('releases').onchange=e=>openRelease(e.target.value).catch(problem);
$('search').oninput=filter;
async function change(enable){
  const r=release,n=part.no;
  if(!enable&&!confirm('Отключить все ссылки этого выпуска навсегда? Его напечатанные бирки перестанут открываться.'))return;
  $('publish').disabled=$('disable').disabled=true;
  try{
    await request('/'+r.release_id+(enable?'/publish':''),enable?post({}):{method:'DELETE'});
    if(release!==r)return;
    if(enable)await openRelease(r.release_id,n);
    else await list(r.release_id);
  }catch(e){problem(e)}finally{$('publish').disabled=$('disable').disabled=false}
}
$('publish').onclick=()=>change(true);
$('disable').onclick=()=>change(false);
$('bind').onclick=()=>{$('bindings').hidden=!$('bindings').hidden};
$('print').onclick=async()=>{
  const p=part;
  try{
    const img=$('qr').cloneNode();img.removeAttribute('id');
    const slip=$('slip');
    slip.replaceChildren(img,el('p','MARTIN FOREST    /    '+p.module),el('h2','Поз. '+(p.pos||'—')+'    '+p.copy+'/'+p.count),
      el('p',p.kind),el('p',p.material),el('p',p.dim.map(mm).join(' × ')+' мм','size'),
      el('p',p.edges.map(e=>side(p,e).split(' · ')[0]+' '+mm(e.th)+' мм').join('   ')||'Кромка не указана'),
      el('p','Панель '+p.no+'   /   Выпуск '+release.release_id.slice(0,8)));
    await img.decode();if(p!==part)return;
    document.body.dataset.ticket='yes';window.print();
  }catch{notify('Не удалось получить QR. Обновите страницу и проверьте доступ.',true)}
  finally{delete document.body.dataset.ticket;$('slip').replaceChildren()}
};
function review(){
  const host=$('review'),items=el('div','','matches'),report=el('p');
  const n=table.records.filter(t=>t.review).length;
  const missing=table.records.filter(t=>t.noQr).length;
  const keep=el('label','Оставить строки без позиции и обрезки на своих местах без QR.','confirm');
  const allow=el('input');allow.type='checkbox';keep.prepend(allow);
  const confirm=el('label','Проверил наименования и расположение экземпляров.','confirm');
  const ok=el('input');ok.type='checkbox';confirm.prepend(ok);
  const generate=button('Скачать копию .bir с QR',()=>{
    try{
      const data=linkedTable(table,release,ok.checked,allow.checked);
      const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
      a.download='MF-'+release.release_id.slice(0,8)+'-QR.bir';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      report.className='';report.textContent='Готово. В БАЗИС-Бирка загрузите скачанную копию. Сверьте первую бирку до печати тиража.';
    }catch(e){report.className='warning';report.textContent=e.message}
  },'green');
  for(const [i,t] of table.records.entries()){
    if(!t.review&&!t.noQr)continue;
    const label=el('label','Строка '+(i+2)+' · поз. '+(t.position||'—')+' · экз. '+(t.row['N п/п']||'—')+' · '+(t.title||'без наименования'));
    if(t.reason)label.append(el('span',t.reason));
    if(t.noQr){
      label.append(el('span','Печать без QR.'));
    }else if(!t.choices.length){
      label.dataset.invalid='true';
    }else{
      const selectPart=el('select');
      selectPart.append(new Option('Выберите экземпляр',''),...t.choices.map(p=>new Option([p.name,card(p)].filter(Boolean).join(' · '),String(p.no))));
      selectPart.value=String(t.chosen?.no||'');
      selectPart.onchange=()=>{
        t.chosen=t.choices.find(p=>String(p.no)===selectPart.value);
        ok.checked=false;if(t.chosen)select(t.chosen);
      };
      label.append(selectPart,button('Показать место',()=>{if(t.chosen){select(t.chosen);$('item').scrollIntoView({block:'start'})}}));
    }
    items.append(label);
  }
  const invalid=table.records.filter(t=>!t.noQr&&!t.choices.length).length;
  host.replaceChildren(el('p','Строк в таблице — '+table.records.length+'. Сопоставлено автоматически — '+(table.records.length-n-missing)+'.'));
  if(missing)host.append(el('p','Без QR — '+missing+'. Для привязки деталей без позиции проставьте позиции в БАЗИС и повторите раскрой.','caption'));
  if(n)host.append(el('p','Для повторов сверяйте расположение кнопкой «Показать место».','caption'));
  if(n||missing)host.append(items);
  if(missing===table.records.length){
    host.append(el('p','Нет деталей с позицией для привязки QR.','warning'));return;
  }
  if(invalid){
    host.append(el('p','Не удалось сопоставить строк — '+invalid+'. Исправьте отмеченные строки или выберите другую версию раскроя.','warning'));
    return;
  }
  if(n)host.append(confirm);
  if(missing)host.append(keep);
  host.append(generate,report);
}
$('bir').onchange=async e=>{
  const r=release,file=e.target.files[0];table=null;$('review').replaceChildren();
  if(!file)return;
  try{
    if(!/\.x?bir$/i.test(file.name)||file.size>12*1024*1024)throw Error('Выберите .bir или .xbir до 12 МБ.');
    const bytes=await file.arrayBuffer();
    if(r!==release||file!==$('bir').files[0])return;
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    catch{text=new TextDecoder('windows-1251').decode(bytes)}
    table=readTable(text,r.parts,/\.xbir$/i.test(file.name));review();
  }catch(err){$('review').append(el('p',err.message,'warning'))}
};
async function scan(pick=0,start='',mapFrom=null){
  closeField();
  const hash=location.hash.slice(1),packing=hash.startsWith('unit.');
  const key=packing?hash.slice(5):hash,pass=++generation;
  const pack=start==='unit'||(!pick&&!start&&packing);
  if(modal.open)modal.close();
  endScene();
  const guest=hash.startsWith('view.');
  $('mode').textContent=guest?'Согласование':pack?'Сборка модуля':'Сборка изделия';
  dispose();notify('Открываем деталь…');
  if(guest){
    if(!/^view\.[A-Za-z0-9_-]{32}$/.test(key)){notify('Ссылка на модель неполная.',true);return}
    notify('Открываем модель…');
    try{
      const data=await request('/review',{...post({token:key.slice(5)}),credentials:'omit'});
      if(pass!==generation)return;
      notify();dispose=wholeScene($('customer'),data,true);
    }catch(e){if(pass===generation)notify(e.status===404?'Ссылка на согласование отключена или устарела.':e.message,true)}
    return;
  }
  if(!/^[A-Za-z0-9_-]{22}$/.test(key)){notify('Не хватает кода детали. Считайте QR целиком.',true);return}
  const load=path=>request(path,{...post({token:key}),credentials:'omit'});
  const jump=(n,mode='')=>{window.scrollTo(0,0);scan(n,mode)};
  const scope=pick?'?pick='+pick:'';
  const model=(module=false,unit=false)=>load('/model?nav=true&module='+module+'&unit='+unit+(pick?'&pick='+pick:''));
  const whole=()=>openWhole(()=>model(false,pack),{pick:jump,highlightUnit:pack});
  const room=selected=>()=>{
    window.scrollTo(0,0);
    scan(pick,'room',{selected,pack});
  };
  const root=$('viewer');
  const cached=savedFor(key);
  function journal(n,offline){
    if(pass!==generation)return;
    dispose();dispose=()=>{};notify();window.scrollTo(0,0);
    closeField=field($('field'),{token:key,pick:n,offline,back:()=>scan(pick,start,mapFrom)});
  }
  function controls(bar,n){
    const b=button('Монтаж · журнал и PDF',()=>journal(n),'green');
    bar.append(b);
    cached.then(pack=>resume(pack,key)).then(count=>{
      if(count)b.textContent='Журнал · не отправлено '+count;
    }).catch(()=>{});
  }
  try{
    if(start==='room'){
      const plan=await load('/room');
      if(pass!==generation)return;
      notify();dispose=roomPage(root,plan,{pick:jump,download:()=>pdfSheet(key,'room'),done:()=>jump(pick,mapFrom?.pack?'unit':'')},mapFrom?.selected);
      controls(root.querySelector('.room-page .row'),mapFrom?.selected);
      return;
    }
    if(pack){
      const data=await model(true,true);
      if(pass!==generation)return;
      const current=data.modules.find(q=>q.current);
      notify();dispose=unitPage(root,data,data.modules,{pick:jump,whole,room:room(current.pick),download:kind=>pdfSheet(key,kind,null,pick)});
      controls(root.querySelector('.unit-actions'),current.pick);
      return;
    }
    const res=await load('/scan'+scope);
    if(pass!==generation)return;
    const selected=res.parts.find(p=>p.selected);
    notify();dispose=viewScene(root,res.parts,{
      guide:res.guide,start,pick:jump,
      downloadMount:i=>pdfSheet(key,'assembly',i,pick),
      whole,module:()=>model(true),sheets:kind=>pdfSheet(key,kind,null,pick)
    });
    const bar=el('div','','row controls route-bar');
    const first=res.parts.find(p=>!p.guide)||selected;
    bar.append(button('Сборка · '+selected.module,()=>jump(selected.pick,'unit')),button('Карта помещения',room(first.pick)));
    controls(bar,selected.pick);
    if(pick)bar.append(button('К исходной бирке',()=>jump(0)));
    root.firstChild.querySelector('.bar').after(bar);
  }catch(err){
    if(pass!==generation)return;
    if(!err.status||err.status>=500){
      const pack=await cached;
      if(pass!==generation)return;
      if(pack){journal(pick||pack.pick,pack);return}
      if(!navigator.onLine){notify('Этот выпуск не сохранён. Откройте QR при подключении к сети и нажмите «Сохранить без интернета».',true);return}
    }
    problem(err);
  }
}
if(location.pathname==='/b'){
  window.addEventListener('hashchange',()=>scan());scan();
}else{
  $('back').hidden=false;$('mode').textContent='Мастерская';
  $('preview').append($('viewer'));
  setupDeletion();
  list().catch(problem);
}
