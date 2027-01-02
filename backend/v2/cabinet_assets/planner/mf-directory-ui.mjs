import {profile,saveProfile,priceFor,matchSheet,exact} from './mf-supplier.mjs';
import {hingeCatalogue,blumPlates,glassVariants,thinVariants,plateBore} from './wardrobe-hinge-layout.mjs';

const clipInfo=code=>{
 const p=blumPlates.find(q=>q.article===code);
 if(p?.onGlass)return [p.photo,'Обратная установка 71B9750 · Ø35 в боковине, клеевая планка на стекле или зеркале 6 мм.'];
 if(p)return [p.photo,(p.endMount?'В торец стойки 50 × 18 мм · шаг 32 мм':p.shape==='cross'?'Крестообразная':'Прямая')+' · H'+p.height+' · '+plateBore(p)+
  (p.sku==='194K6100E'?' · только для 91K9550 в карточке двери':'')];
 if(code==='199.8130')return [hingeCatalogue['99B9550'].blindPlate.photo,'MODUL · H3 · евровинт Ø5 × 12 мм. Выберите также петлю 99B9550 или 99M9550.'];
 const glass=glassVariants[code];
 if(glass)return [glass.photo,'Стекло 6 мм · '+glass.angle+'° · '+({overlay:'накладная',half:'полунакладная на перегородку',inset:'вкладная'})[glass.kind]+' · '+glass.drillLabel];
 const thin=thinVariants[code];
 if(thin)return [thin.photo,'МДФ 12 мм · EXPANDO T · два Ø10 × 6 мм · шаг 32 мм · 175H3100'];
 const fit=hingeCatalogue[code];
 if(!fit)return [];
 const detail=fit.blindPlate?'Фальшпанель · '+fit.blindPlate.article+' NI · '+(fit.drillLabel??'отступ 21,5 мм'):
   fit.mini?'MINI · проверьте ширину рамки в карточке двери':
   fit.fridge?'Только с 194K6100E в карточке двери':
   [fit.series,fit.angle+'°',fit.drillLabel].filter(Boolean).join(' · ');
 return [fit.photo,detail];
};
const specialMounts=new Map([
]);
const mountReason=r=>r[0]==='Blum'&&r[3].length===1?specialMounts.get(r[3][0]):undefined;
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(label,fn){return Object.assign(el('button',label),{type:'button',onclick:fn,className:'secondary'})}
const endpoint='/constructor-presets/fittings';
const list=(rows,i)=>[...new Set(rows.map(r=>r[i]))].sort((a,b)=>a.localeCompare(b,'ru'));
// The optional last column describes one native model. A runner from a
// blocked model may still have a verified use in a different assembly.
const restrictions=new Map([
 ["box-axes","Оси крепления к стойкам отличаются от проверенной схемы этой серии."],
 ["box-base","Это универсальная модель. Для замены по длине выберите «LEGRABOX · подбор» и артикул направляющей или царги."],
 ["box-copy","Дубликат комплекта. Используйте кнопку «LEGRABOX · подбор» для проверенной копии."],
 ["box-datum","Высота установки в этом файле отличается от остальных моделей серии. Автозамена отключена."],
 ["box-double","В файле повторяются отверстия в одной точке. Для замены выберите проверенную комплектацию."],
 ["box-drill","БАЗИС не подтвердил симметрию присадки на левой и правой стойках."],
 ["box-first","Первая ось направляющей смещена. До сверки присадки автозамена отключена."],
 ["box-inner","Внутренний METABOX. Размер передней панели и крепление требуют проверки. Замена на наружный ящик отключена."],
 ["box-length","В исходном узле царга и направляющая разной длины. Для замены выберите согласованный комплект."],
 ["box-pair","В одном узле указаны две разные направляющие. Автозамена отключена."],
 ["box-f350","У LEGRABOX pure F в этом файле нет царг на 350 мм. Для варианта 400 мм нужна полезная глубина от 415 мм. Проверьте проект перед заменой."],
 ["box-resize","БАЗИС не подтвердил изменение ширины всех деталей. Для замены выберите проверенную комплектацию."],
 ["box-sink","Мойка → Наполнение под мойку. Подтвердите замеры чаши, сифона и труб. По артикулу можно сменить длину у такой же модели в том же цвете."],
 ["box-size","Для TIP-ON BLUMOTION высоты F ещё не подтверждён минимальный проём."],
 ['read','БАЗИС не прочитал монтажную модель. Комплект исключён из замены.'],
 ['h2410','В модели H302A02/2410 четыре отверстия на 25 и 39 мм. Для H2410 нужны два на 37 мм. Замена отключена.'],
 ['cup','Глубина чашки в модели 12 мм, в каталоге BOYARD 12,5 мм. Замена H319A02 отключена.'],
 ['outer','Нет карты сверления наружного фасада. Замена этой полки отключена.'],
 ['strip','Высота передней планки 38 мм. Конструктор принимает детали от 40 мм. Замена отключена.']
]);
const fitNotes=new Map([
 ['sensys95','У Sensys 8631i угол открывания 95° по каталогу Hettich. В названии файла ошибочно указано 110°. Проверено со стойкой и фасадом 18 мм.'],
 ['h2510','Усиленная планка H2510. Два ряда по два отверстия на 25 и 39 мм от переднего края стойки.'],
 ['sensys','Для 9071205 проверена планка 9071577. В названии исходного файла указана серия 8639i.'],
 ['kd16','Файл KD-16 доступен для сравнения. Размеры короба и состав комплекта совпали с парным KD-18. Отдельная замена по этому файлу отключена.'],
 ['gap1','Проверено с планкой H5010 при боковом зазоре 1 мм, толщине фасада и стойки 18 мм.'],
 ['glass6','Для стекла 6 мм. Зазор по 4 мм с каждой стороны.'],
 ['glass8','Для стекла 8 мм. Зазор по 4 мм с каждой стороны.'],
 ['shelf38','Проём 564–764 мм. ЛДСП 16 мм, передняя планка 38 мм входит в комплект внутренней полки Quadro 25.'],
 ['shelf41','Проём 564–764 мм. ЛДСП 16 мм, передняя планка 41 мм.'],
 ['shelf42','Проём 564–764 мм. ЛДСП 16 мм, передняя планка 42 мм.']
]);
function caption(row){
 if(row[9]==='sensys95')return row[2].replace('110гр.','95°');
 return row[9]==='sensys'?row[2].replace('8639i','8645i'):row[2];
}
function select(all,values){
 const s=el('select');s.setAttribute('aria-label',all);s.add(new Option(all,''));
 for(const v of values)s.add(new Option(v,v));
 return s;
}
export function directoryPanel(parent,account,api,query='',choose=null,initialBrand=''){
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
  maker.value=initialBrand;
  const families=['MOVENTO','TANDEM','AVENTOS','LEGRABOX','TANDEMBOX','METABOX','CLIP','MODUL','TIP-ON','SERVO-DRIVE','ORGA-LINE','AMBIA-LINE','SPACE STEP'];
  const family=select('Все серии Blum',families);
  const variants=select('Все варианты короба',[]),surface=select('Все отделки',[]),mode=select('Любое открывание и плита',[]);
  const models=rows.filter(r=>r[0]==='Blum'&&/^(tb|lb|mb)-/.test(r[9]));
  const labels=r=>{
   const [name,finish]=r[2].split(/ · \d+ мм · /);
   const [color,...mode]=(finish??'').split(' · ');
   return [name.replace(/^Blum /,''),color,mode.join(' · ')];
  };
  let shown='';
  const narrow=[variants,surface,mode];
  for(const picker of narrow)picker.onchange=()=>refresh();
  const blumNote=el('div');blumNote.className='mf-blum-links';
  function showBlum(value,verified=false){
   shown='';
   maker.value='Blum';group.value=search.value='';family.value=value;
   blocked.checked=known.checked=false;ready.checked=verified;refresh();
  }
  blumNote.append(button('Все модели Blum',()=>showBlum('')),
   ...['TANDEMBOX','LEGRABOX','METABOX'].map(series=>button(series+' · подбор',()=>showBlum(series,true))),
   button('MOVENTO · подбор',()=>showBlum('MOVENTO',true)),
   button('TANDEM · подбор',()=>showBlum('TANDEM',true)),
   button('AVENTOS',()=>showBlum('AVENTOS')),
   button('Петли',()=>{showBlum('');group.value='Петли';refresh()}));
  blumNote.append(button('Почему замена недоступна',()=>{
   const keep=family.value;
   if(!['TANDEMBOX','LEGRABOX','METABOX'].includes(keep))family.value='';
   maker.value='Blum';group.value=search.value='';shown='';
   known.checked=ready.checked=false;blocked.checked=true;refresh();
  }));
  const more=el('a','Каталог производителя ↗');
  Object.assign(more,{target:'_blank',rel:'noopener noreferrer',href:'https://publications.blum.com/2026/catalogue/en/'});
  blumNote.append(' ',more);
  const filterBlum=button('Blum · весь каталог',()=>{maker.value='Blum';group.value=family.value=search.value='';known.checked=ready.checked=blocked.checked=false;refresh()});
  controls.append(search,maker,group,family,filterBlum,lbl,only);
  const blocked=el('input'),blockedLabel=el('label','Есть ограничение ');
  blocked.type='checkbox';blockedLabel.append(blocked);
  if(rows.some(r=>restrictions.has(r[9])))controls.append(blockedLabel);
  const refine=el('div');refine.className='mf-blum-links';refine.append(...narrow);
  controls.append(blumNote,refine);
  area.append(pref,prices,info,controls,status,el('small',choose?'Нажмите артикул, чтобы проверить замену в открытом разделе. Варианты без подходящего крепления останутся в справочнике.':'Артикулы могут обозначать элементы комплекта. Метка конструктора означает наличие исходного фрагмента, совместимость проверяется в изделии.'),results,nav);
  const normal=s=>exact(s).replace(/[Х×]/g,'X').replace(/[^A-ZА-ЯЁ0-9+]/g,'');
  const index=rows.map(r=>[r,exact([r[0],r[1],r[2],caption(r),r[6]].join(' ')),r[3].map(normal),(r[8]??[]).map(normal)]);
  const synonyms=new Map([['мовенто','MOVENTO'],['мовэнто','MOVENTO'],['тандем','TANDEM'],['авентос','AVENTOS'],['леграбокс','LEGRABOX'],['тандембокс','TANDEMBOX'],['метабокс','METABOX'],['блюм','BLUM']]);
  function refresh(start=0){
   family.hidden=maker.value!=='Blum';filterBlum.hidden=!family.hidden;
   blumNote.hidden=family.hidden;
   if(family.hidden)family.value='';
   const selected=family.value;
   refine.hidden=!['TANDEMBOX','LEGRABOX','METABOX'].includes(selected);
   refine.style.display=refine.hidden?'none':'';
   if(shown!==selected){
    shown=selected;
    const available=models.filter(r=>r[2].includes(selected)).map(labels);
    narrow.forEach((select,i)=>{
     select.length=1;
     for(const label of [...new Set(available.map(a=>a[i]))].sort((a,b)=>a.localeCompare(b,'ru')))select.add(new Option(label,label));
     select.selectedIndex=0;
    });
   }
   const filterBox=!refine.hidden&&narrow.some(c=>c.value);
   page=start;const q=exact(synonyms.get(search.value.trim().toLowerCase())??search.value),hits=[];
   const series=family.value&&new RegExp('(^|[^A-Z])'+family.value+'([^A-Z]|$)');
   const key=normal(q);
   for(const [r,t,codes,verified] of index){
    if(series&&!series.test(t)||maker.value&&maker.value!==r[0]&&maker.value!==r[6]||group.value&&group.value!==r[1]||known.checked&&!r[5]||
       blocked.checked&&!restrictions.has(r[9])&&!mountReason(r)||
       ready.checked&&(!verified.length||key&&codes.includes(key)&&!verified.includes(key))||
       !t.includes(q)&&(!key||!(ready.checked?verified:codes).some(c=>c.includes(key))))continue;
    if(filterBox&&(!/^(tb|lb|mb)-/.test(r[9])||narrow.some((c,i)=>c.value&&labels(r)[i]!==c.value)))continue;
    hits.push([r,(q&&verified.includes(key)?16:q&&codes.includes(key)?8:0)+(p.brands[r[1]]===r[0]?2:0)+Number(r[5])+(r[0]==='Blum'&&verified.length?3:0)]);
   }
   hits.sort((a,b)=>b[1]-a[1]);results.replaceChildren();nav.replaceChildren();
   saved.textContent=' Сохранено цен — '+Object.keys(p.prices).length+' ';
   status.textContent='Найдено '+hits.length.toLocaleString('ru')+' из '+rows.length.toLocaleString('ru')+(maker.value==='МДМ'?' · Включая марки из каталога МДМ':'');
   for(const [record] of hits.slice(page,page+25)){
    const [brand,kind,,codes,,ref,source,how,verified=[],flag]=record;
    const name=brand==='Blum'?caption(record).replaceAll('_',' ').replaceAll(',,',','):caption(record),reason=restrictions.get(flag)||mountReason(record),note=reason||fitNotes.get(flag);
    const row=el('article'),description=el('div'),sku=el('div');
    description.append(el('small',[brand,source&&source!==brand?'Поставщик '+source:'',how==='Папка марки'?'Марка по папке':'',kind,reason?'Замена ограничена':verified.length?'Проверено в БАЗИСе':ref?'В конструкторе':'Справочно'].filter(Boolean).join(' · ')),el('strong',name));
    if(brand==='Blum'&&flag?.startsWith('clip-')){
     const id=flag.slice(5),[photo,detail]=clipInfo(id);
     if(photo){
      const image=Object.assign(el('img'),{src:photo,alt:id,loading:'lazy'});
      image.style.cssText='float:left;width:90px;height:68px;object-fit:contain;margin:0 12px 4px 0;border-radius:6px';
      description.prepend(image);
     }
     if(detail)description.append(el('small',detail));
    }else if(brand==='Blum'&&verified.length){
     const preview=el('img');
     const box=({tb:'tandembox',lb:'legrabox',mb:'metabox'})[flag?.split('-')[0]];
     const series=box??(verified[0].startsWith('7')?'movento':'tandem');
     preview.src='/account/planner/drawer-kit-photos/blum-'+series+'.jpg';
     preview.alt='Фото серии '+series.toUpperCase();preview.title=preview.alt;preview.loading='lazy';
     preview.dataset.source=box?{"tandembox":"https://www.blum.com/eu/en/products/boxsystems/tandembox/tandembox-antaro/programme/","legrabox":"https://www.blum.com/gb/en/products/boxsystems/legrabox/programme/index.html","metabox":"https://www.blum.com/eu/en/products/boxsystems/metabox/programme/"}[box]:'https://www.blum.com/gb/en/products/runnersystems/'+series+'/'+(series==='tandem'?'programme':'overview')+'/';
     preview.style.cssText='float:left;width:90px;height:68px;object-fit:contain;margin:0 12px 4px 0;border-radius:6px';
     description.prepend(preview);
     if(box)description.append(el('small','Фото серии · перед серией проверьте пробный ящик'));
     else{
     description.append(el('small','Фото серии · '+(/TIP-ON/i.test(name)?'Открывание нажатием':'С доводчиком')));
     const factory=/^Направляющие Movento L=(450|500) /.test(name);
     description.append(el('small',factory?'Собирали в цехе · Martin Forest':'ЛДСП 18 мм · перед серией проверьте пробный ящик'));
     }
    }
    if(note){
     const hint=el('small',note);
     hint.style.cssText='max-width:65ch;margin-top:5px;color:'+(reason?'#864916':'#245d49');
     description.append(hint);
    }
    if(brand==='Blum'&&choose&&codes.includes('175H9190.22MPL')){
     const code=codes.find(x=>['79B9454','79B9555','79B9556','79B3558','79B3453'].includes(x))??'175H9190.22MPL';
     sku.append(button('Угловая навеска · '+code,()=>choose(code,'Blum',record)));
    }
    if(flag==='box-f350'&&choose){
     const target=models.find(r=>r[9]==='lb-f-w16'&&r[8].includes('750.4001S'));
     if(target)sku.append(button('Проверить вариант F 400 мм · 750.4001S',()=>choose('750.4001S','Blum',target)));
    }
    if(flag==='box-sink'&&record[10]&&choose){
     const article=record[10][1];
     sku.append(button('Только под мойку · '+article,()=>choose(article,'Blum',record)));
    }else if(reason&&brand==='Blum'&&record[10]&&choose){
     const [system,article]=record[10];
     const options=models.filter(r=>r[9]===system&&r[8].includes(article));
     if(options.length===1){
      const target=options[0];
      description.append(el('small','Для подбора — '+target[2]));
      const title=flag==='box-inner'?'Показать замену на ЛДСП 16 мм':'Подобрать проверенный комплект';
      sku.append(button(title+' · '+article,()=>choose(article,'Blum',target)));
     }
    }
    if(reason&&brand==='Blum'&&!record[10]){
     const related=models.filter(r=>r[8]?.some(code=>codes.includes(code)));
     const shared=[...new Set(related.flatMap(r=>r[8].filter(code=>codes.includes(code))))];
     if(shared.length && !['box-sink','box-inner','box-base','box-f350'].includes(flag)){
      const preferred=shared.find(c=>normal(c)===key)??shared[0];
      sku.append(button('Проверенные варианты · '+preferred,()=>{
       const series=related.find(r=>r[8].includes(preferred))[9].split('-')[0];
       shown='';family.value=({tb:'TANDEMBOX',lb:'LEGRABOX',mb:'METABOX'})[series];
       group.value='';search.value=preferred;ready.checked=true;blocked.checked=known.checked=false;
       refresh();controls.scrollIntoView({block:'start'});
      }));
     }
    }
    for(const code of ready.checked?verified:codes){
     const label=[code,verified.includes(code)?'подбор':'',priceFor(p,brand,code)].filter(Boolean).join(' · ');
     // Reference-only Blum assemblies can share an article with a working
     // kit (e.g. shelf vs drawer). Never offer that assembly as a swap.
     const reference=brand==='Blum'&&(!ref||verified.length&&!verified.includes(code));
     sku.append(choose&&!reference&&!reason&&flag!=='kd16'?button(label,()=>choose(code,brand,record)):el('small',label));
    }
    if(!codes.length)sku.textContent='Без артикула';
    row.append(description,sku);results.append(row);
   }
   function jump(n){refresh(n);controls.scrollIntoView({block:'start'})}
   if(page)nav.append(button('Назад',()=>jump(page-25)));
   if(hits.length)nav.append(el('small',(page+1)+'–'+Math.min(page+25,hits.length)));
   if(page+25<hits.length)nav.append(button('Далее',()=>jump(page+25)));
  }
  ready.onchange=()=>{if(ready.checked)blocked.checked=false;refresh()};
  blocked.onchange=()=>{if(blocked.checked){known.checked=false;ready.checked=false}refresh()};
  known.onchange=()=>{if(known.checked)blocked.checked=false;refresh()};
  search.oninput=maker.onchange=family.onchange=group.onchange=()=>refresh();refresh();
 }
 if(choose)open();
}
export function browseArticles(query,choose,initialBrand=''){
 const dialog=el('dialog'),close=button('Закрыть',()=>dialog.close());
 dialog.style.cssText='max-width:950px;width:94vw;max-height:88dvh;overflow:auto;border:0;border-radius:14px;background:#f4f7f5;padding:12px';
 document.body.append(dialog);dialog.append(close);dialog.onclose=()=>dialog.remove();dialog.showModal();
 const api=async(path,method='GET',data)=>{
  const response=await fetch('/api/v2'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!response.ok)throw Error();return response.json();
 };
 directoryPanel(dialog,()=>globalThis.MF_FAVOURITES_OWNER,api,query,(code,brand,record)=>{dialog.close();choose(code,record)},initialBrand);
}
