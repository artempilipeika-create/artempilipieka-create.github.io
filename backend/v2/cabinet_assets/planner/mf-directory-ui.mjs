import {profile,saveProfile,priceFor,matchSheet,exact} from './mf-supplier.mjs';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(label,fn){return Object.assign(el('button',label),{type:'button',onclick:fn,className:'secondary'})}
const endpoint='/constructor-presets/fittings';
const list=(rows,i)=>[...new Set(rows.map(r=>r[i]))].sort((a,b)=>a.localeCompare(b,'ru'));
function select(all,values){
 const s=el('select');s.setAttribute('aria-label',all);s.add(new Option(all,''));
 for(const v of values)s.add(new Option(v,v));
 return s;
}
export function directoryPanel(parent,account,api,query='',choose=null){
 const id=account(),area=el('section'),go=button('Открыть справочник производителей',open),status=el('p');
 area.className='mp-panel mp-stack mf-directory';status.setAttribute('role','status');
 area.append(el('h2','Фурнитура мастерской'),go,status);parent.append(area);
 const current=()=>{if(!id||account()!==id||!area.isConnected)throw Error('Откройте справочник в своей учётной записи.')};
 async function open(){
  go.disabled=true;status.textContent='Загружаем справочник…';
  try{current();const rows=await api(endpoint);current();render(rows);go.remove()}
  catch{go.disabled=false;status.textContent='Справочник недоступен. Проверьте вход и доступ к конструктору.'}
 }
 function render(rows){
  const search=el('input'),brands=list(rows,0),maker=select('Все производители',brands),group=select('Все категории',list(rows,1));
  Object.assign(search,{type:'search',placeholder:'Артикул или название',value:query});search.setAttribute('aria-label',search.placeholder);
  const known=el('input'),lbl=el('label','Есть в конструкторе ');known.type='checkbox';lbl.append(known);
  const controls=el('div'),results=el('div'),nav=el('div'),pref=el('details'),prices=el('details'),info=el('p');
  const bar=el('div');bar.className=controls.className=nav.className='mf-line';
  if(location.protocol!=='file:'&&!document.getElementById('mf-workshop-style')){
  const sheet=document.createElement('link');
  Object.assign(sheet,{id:'mf-workshop-style',rel:'stylesheet',href:'/account/planner/mf-workshop.css'});
  document.head.append(sheet);
 }
  let p=profile(id),page=0;
  function persist(next){current();saveProfile(id,next);p=next;refresh()}
  pref.append(el('summary','Мои производители'),el('p','При равном совпадении показываем выбранные марки первыми. Для новых изделий задайте конкретные серии в настройках кухни или шкафа. Существующие проекты сохранят свою фурнитуру.'));
  const selectors={};
  for(const name of ['Петли','Направляющие','Ящики','Ручки','Карго и корзины','Подъёмники','Полкодержатели']){
   const label=el('label',name+' '),s=select('Любая марка',list(rows.filter(r=>r[1]===name&&r[0]!=='Прочие'),0));
   s.value=p.brands[name]||'';selectors[name]=s;label.append(s);bar.append(label);
  }
  pref.append(bar,button('Сохранить выбор',()=>{
   try{persist({...profile(id),brands:Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,s.value]))});info.textContent='Выбор сохранён для этой учётной записи в этом браузере.'}catch(e){info.textContent=e.message}
  }));
  prices.append(el('summary','Мой прайс Excel'),el('p','Файл .xlsx до 5 МБ. Первая строка — Артикул, Цена, Производитель, Валюта. Первые две колонки обязательны. Артикулы вводите как текст. По умолчанию BYN. Файл отправляется на сервер для разбора. Цены хранятся в этом браузере и служат для справки, в смету не включаются.'));
  const file=el('input'),preview=el('div'),saved=el('small');file.type='file';file.accept='.xlsx';
  file.onchange=async()=>{
   const f=file.files[0];if(!f)return;
   file.disabled=true;preview.textContent='Проверяем строки…';
   try{
    current();if(f.size>5000000||!f.name.toLowerCase().endsWith('.xlsx'))throw Error();
    const data=new Uint8Array(await f.arrayBuffer());let s='';
    for(let i=0;i<data.length;i+=32768)s+=String.fromCharCode(...data.subarray(i,i+32768));
    const reply=await api(endpoint+'/preview','POST',{workbook:btoa(s)});current();
    const result=matchSheet(rows,reply);
    const report=el('pre',[...result.skipped.map(r=>'Пропуск · '+r.join(' · ')),...result.accepted.map(r=>'Цена · '+r.join(' · '))].join('\n'));
    const apply=button('Заменить прайс подтверждёнными строками',()=>{
     try{persist({...profile(id),prices:result.prices});preview.textContent='Прайс сохранён.'}catch(e){info.textContent=e.message}
    });apply.disabled=!result.accepted.length;
    preview.replaceChildren(el('p','Принято '+result.accepted.length+' · Пропущено '+result.skipped.length+' · Проверьте перед заменой.'),report,apply,button('Отменить',()=>preview.replaceChildren()));
   }catch{preview.textContent='Не удалось разобрать прайс. Проверьте формат, размер и доступ.'}
   finally{file.disabled=false;file.value=''}
  };
  prices.append(file,preview,saved,button('Очистить прайс',()=>{if(confirm('Удалить сохранённые цены в этом браузере?'))try{persist({...profile(id),prices:{}});preview.replaceChildren()}catch(e){info.textContent=e.message}}));
  const ready=el('input'),only=el('label','Проверено в БАЗИСе ');
  ready.type='checkbox';only.append(ready);
  controls.append(search,maker,group,lbl,only);
  area.append(pref,prices,info,controls,status,el('small',choose?'Нажмите артикул, чтобы проверить замену в открытом разделе. Варианты без подходящего крепления останутся в справочнике.':'Артикулы могут обозначать элементы комплекта. Метка конструктора означает наличие исходного фрагмента, совместимость проверяется в изделии.'),results,nav);
  const normal=s=>exact(s).replace(/\s+/g,'');
  const index=rows.map(r=>[r,exact([...r.slice(0,4).flat(),r[6]].join(' ')),r[3].map(normal),(r[8]??[]).map(normal)]);
  function refresh(start=0){
   page=start;const q=exact(search.value),hits=[];
   const key=normal(q);
   for(const [r,t,codes,verified] of index){
    if(maker.value&&maker.value!==r[0]&&maker.value!==r[6]||group.value&&group.value!==r[1]||known.checked&&!r[5]||
       ready.checked&&(!verified.length||key&&codes.includes(key)&&!verified.includes(key))||
       !t.includes(q)&&!codes.some(c=>c.includes(key)))continue;
    hits.push([r,(q&&verified.includes(key)?16:q&&codes.includes(key)?8:0)+(p.brands[r[1]]===r[0]?2:0)+Number(r[5])]);
   }
   hits.sort((a,b)=>b[1]-a[1]);results.replaceChildren();nav.replaceChildren();
   saved.textContent=' Сохранено цен — '+Object.keys(p.prices).length+' ';
   status.textContent='Найдено '+hits.length.toLocaleString('ru')+' из '+rows.length.toLocaleString('ru')+(maker.value==='МДМ'?' · Включая марки из каталога МДМ':'');
   for(const [[brand,kind,name,codes,,ref,source,how,verified=[]]] of hits.slice(page,page+25)){
    const row=el('article'),description=el('div'),sku=el('div');
    description.append(el('small',[brand,source&&source!==brand?'Поставщик '+source:'',how==='Папка марки'?'Марка по папке':'',kind,verified.length?'Проверено в БАЗИСе':ref?'В конструкторе':'Справочно'].filter(Boolean).join(' · ')),el('strong',name));
    for(const code of ready.checked?verified:codes){
     const label=[code,verified.includes(code)?'подбор':'',priceFor(p,brand,code)].filter(Boolean).join(' · ');
     sku.append(choose?button(label,()=>choose(code,brand)):el('small',label));
    }
    if(!codes.length)sku.textContent='Без артикула';
    row.append(description,sku);results.append(row);
   }
   function jump(n){refresh(n);controls.scrollIntoView({block:'start'})}
   if(page)nav.append(button('Назад',()=>jump(page-25)));
   if(hits.length)nav.append(el('small',(page+1)+'–'+Math.min(page+25,hits.length)));
   if(page+25<hits.length)nav.append(button('Далее',()=>jump(page+25)));
  }
  search.oninput=maker.onchange=group.onchange=known.onchange=ready.onchange=()=>refresh();refresh();
 }
 if(choose)open();
}
export function browseArticles(query,choose){
 const dialog=el('dialog'),close=button('Закрыть',()=>dialog.close());
 dialog.style.cssText='max-width:950px;width:94vw;max-height:88dvh;overflow:auto;border:0;border-radius:14px;background:#f4f7f5;padding:12px';
 document.body.append(dialog);dialog.append(close);dialog.onclose=()=>dialog.remove();dialog.showModal();
 const api=async(path,method='GET',data)=>{
  const response=await fetch('/api/v2'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!response.ok)throw Error();return response.json();
 };
 directoryPanel(dialog,()=>globalThis.MF_FAVOURITES_OWNER,api,query,code=>{dialog.close();choose(code)});
}
