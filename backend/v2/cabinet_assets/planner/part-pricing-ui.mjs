import {compareMaps} from './exchange-parts.mjs';
import {boreWorkbook,printBores} from './register-bore-export.mjs';

const element=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,action)=>{
 const b=element('button',text);b.type='button';b.onclick=action;return b;
};
const money=(value,code)=>Number(value/100).toLocaleString('ru-RU',{style:'currency',currency:code});
const fmt=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:4});
const join=(...items)=>items.filter(Boolean).join(' · ');
const note=text=>element('small',text);
const price=(cost,unit)=>cost?join(money(cost.cents,unit),cost.missing?'уточнить '+cost.missing:'',cost.reference?'ориентир':''):'Нет отдельной суммы';
const allowed=app=>app.bridge.quickEstimateAccess?.()&&!app.workspace.isClient()&&document.body.dataset.constructorAudience==='staff';
const normalize=s=>String(s??'').trim().normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё','е');
const mark=s=>normalize(s).replace(/^м/,'m');

export function verifyBores(rows,report){
 // Keep every byte of the uploaded map local. Never assign holes by name,
 // dimensions alone, or visual order. Report quantities are not quote quantities.
 compareMaps(report,report);
 const unique=new Set(),dupes=new Set(),map=new Map(),known=new Set();
 for(const r of rows){
  if(unique.has(r.id))dupes.add(r.id);
  unique.add(r.id);
 }
 for(const p of report.panels){
  if(p.mark.length>60||p.name.length>250||p.material.length>250)throw Error('Проверьте подписи в карте присадки.');
  if(p.holes.some(h=>Math.abs(Math.hypot(h.dx,h.dy,h.dz)-1)>.01))throw Error('Проверьте направления отверстий в отчёте.');
  map.set(p.item,p);
 }
 const entries=rows.map(r=>{
  const p=map.get(r.id);
  if(!p||!r.id)return {issue:'Нет в карте'};
  known.add(r.id);
  if(dupes.has(r.id))return {issue:'Неоднозначный код детали'};
  if(!r.position||mark(p.mark)!==mark(r.position))return {issue:'Другая позиция · '+p.mark};
  const [length,width,t]=r.size;
  if([width,length,t].some((v,i)=>Math.abs(v-p.size[i])>.01))return {issue:'Другой размер · '+p.size.map(fmt).join(' × ')};
  return {holes:p.holes,name:p.name,material:p.material};
 });
 return {entries,extra:report.panels.filter(p=>!known.has(p.item)).length,matched:entries.filter(e=>e.holes).length};
}

export function linkRegister(records,items){
 const byId=new Map(),occurrences=new Map();
 for(const row of items)byId.set(row.id,byId.has(row.id)?null:row);
 const identity=r=>r.part?.id??(r.it?.module_type==='blank'?r.itemId:null);
 for(const r of records){
  const key=identity(r);occurrences.set(key,(occurrences.get(key)??0)+1);
 }
 for(const r of records){
  const key=identity(r),row=byId.get(key);
  if(!key||!row||occurrences.get(key)!==1||row.source!==r.itemId)continue;
  const [length,width,t]=row.size;
  const trim=r.it?.blank_site_trim;
  if(Math.abs(r.length-length-(trim?.length_mm??0))>.01||Math.abs(r.width-width-(trim?.width_mm??0))>.01||
     r.thickness!=null&&Math.abs(Number(r.thickness)-t)>.01)continue;
  r.settled=row;
  r.terms+=' '+normalize(join(row.position,row.article,row.note,row.operations.join(' ')));
 }
}

export function registerColumns(record,report){
 const r=record.settled;
 if(!r)return ['—','—','—','—','См. сверку'];
 return [r.position,r.finished,r.grain,r.cost?.drilling.join(' · ')||'Нет данных',price(r.cost,report.currency)];
}

function detailsFor(row,unit,map){
 const box=element('details'),cost=row.cost;
 box.append(element('summary',row.position+' · '+row.name));
 box.append(note('Кромление · '+row.tapes.map((v,i)=>['X1','X2','Y1','Y2'][i]+' '+v).join(' · ')));
 for(const op of row.operations)box.append(note(op));
 if(row.note)box.append(note(row.note));
 for(const line of cost?.lines??[])box.append(note(join(line.group,line.name,line.cents!=null?money(line.cents,unit):line.reason||'Уточнить')));
 if(map?.holes){
  box.append(note(join('БАЗИС',map.name,map.material)));
  const d=element('details');d.append(element('summary','Отверстия в локальных осях · '+map.holes.length));
  d.ontoggle=()=>{
   if(!d.open||d.children.length>1)return;
   for(const [i,h] of map.holes.entries()){
    d.append(note((i+1)+'. Ø'+fmt(h.diameter)+' × '+fmt(h.depth)+' мм · XYZ '+[h.x,h.y,h.z].map(fmt).join(' / ')+
      ' · направление '+[h.dx,h.dy,h.dz].map(fmt).join(' / ')));
   }
  };
  if(map.holes.length)box.append(d);
 }
 return box;
}

export function registerSnapshot(app){
 const meta=app.bridge.projectMeta?.();
 return {user:app.bridge.userId?.(),project:meta?.project_id,version:meta?.version,scene:app.bridge.payload()};
}

export async function openRegister(owner){
 const {app}=owner;
 if(!allowed(app)||owner.auditDialog?.open)return;
 const snapshot=registerSnapshot(app),key=JSON.stringify(snapshot);
 const params=new URLSearchParams();
 if(snapshot.project){params.set('project_id',snapshot.project);params.set('version',snapshot.version);}
 const path='/3d-estimates/part-register?';
 const dialog=owner.auditDialog=element('dialog','','mf-price-register');
 dialog.setAttribute('aria-label','Сверка деталировки');
 const close=button('Закрыть',()=>dialog.close()),header=element('header');
 const info=element('p','Сверяем позиции, размеры и суммы…'),area=element('section'),actions=element('div');
 info.setAttribute('role','status');actions.className='mf-pr-actions';
 header.append(element('strong','Деталировка и сверка сметы'),close);dialog.append(header,info,actions,area);
 const current=()=>dialog.open&&allowed(app)&&JSON.stringify(registerSnapshot(app))===key;
 const fail=text=>{info.textContent=text;info.dataset.warning='';};
 document.body.append(dialog);dialog.showModal();
 dialog.onclose=()=>{dialog.remove();if(owner.auditDialog===dialog)owner.auditDialog=null;};
 const timer=setInterval(()=>{if(!dialog.open){clearInterval(timer);return;}if(!allowed(app))dialog.close();},500);
 try{
  const report=await app.bridge.request(path+params,'POST',snapshot.scene,{timeoutMs:90000});
  if(!current()){if(dialog.open)fail('Проект изменился. Откройте сверку заново.');return;}
  owner.registerPricing={key,report};owner.draw();
  const {currency:unit,rows}=report;
  info.textContent=join('Детали '+money(report.assigned,unit),'Общие и без распределения '+money(report.common,unit),
   'Рассчитано '+money(report.total,unit),'Уточнить строк '+report.missing,report.reference?'Ориентировочных цен '+report.reference:'');
  if(report.missing)info.dataset.warning='';
  const q=element('input');q.type='search';q.placeholder='Позиция, артикул, деталь';q.setAttribute('aria-label',q.placeholder);
  const review=element('input');review.type='checkbox';
  const reviewLabel=element('label');reviewLabel.append(review,' Только для проверки');
  const status=element('span'),msg=element('small');msg.setAttribute('role','status');
  actions.append(q,reviewLabel,status);
  const load=element('input');load.type='file';load.accept='.json,application/json';load.hidden=true;
  const attach=button('Сверить карту БАЗИС',()=>load.click());
  actions.append(attach,load);
  let map=null,loading=0;
  const local=element('span');
  actions.append(local);
  async function localReport(kind,b){
   if(!current()||!map?.matched){fail('Откройте актуальную сверку проекта и карту БАЗИС.');return;}
   const chosen=map,view=kind==='pdf'?window.open('about:blank','_blank'):null;
   if(kind==='pdf'&&!view){msg.textContent='Разрешите открытие окна для печати.';return;}
   if(view){view.opener=null;view.document.body.textContent='Проверяем доступ к печати…';}
   b.disabled=true;
   try{
    // Recheck export permissions and the same scene revision without attaching
    // the local map or any of its identifiers to the request.
    const fresh=await app.bridge.request(path+params,'POST',snapshot.scene,{timeoutMs:90000});
    if(!current()||chosen!==map||report.stamp!==fresh.stamp)throw Error('Проект или расчёт изменился. Откройте сверку заново.');
    if(!fresh[kind])throw Error('Нет доступа к этой выгрузке.');
    if(view){
     if(!view.closed&&view.location.href==='about:blank')printBores(view,rows,chosen);
    }else{
     const blob=await boreWorkbook(rows,chosen);
     if(!current()||chosen!==map)return;
     const a=element('a'),url=URL.createObjectURL(blob);
     a.href=url;a.download='Martin_Forest_BAZIS.xlsx';
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
   }catch(e){if(view&&!view.closed)view.close();msg.textContent=e.message||'Не удалось подготовить карту.';}
   finally{b.disabled=false;}
  }
  load.onchange=async()=>{
   const file=load.files[0];load.value='';if(!file)return;
   const sequence=++loading;
   map=null;local.replaceChildren();msg.textContent='Читаем карту…';draw();
   try{
    if(file.size>24*1024*1024)throw Error('Размер отчёта до 24 МБ.');
    const data=JSON.parse(await file.text());
    if(!current()||sequence!==loading)return;
    map=verifyBores(rows,data);
    msg.textContent='Совпали код, позиция и размер · '+map.matched+' из '+rows.length+'. Дополнительных строк в карте · '+map.extra+'.';
    if(map.matched)for(const [kind,title] of [['excel','Отверстия · Excel'],['pdf','Отверстия · печать / PDF']]){
     if(!report[kind])continue;
     const b=button(title,()=>localReport(kind,b));local.append(b);
    }
    draw();
   }catch(e){msg.textContent=e instanceof SyntaxError?'Выберите JSON отчёта БАЗИС.':e.message;}
  };
  async function download(kind,b){
   if(!current()){fail('Проект изменился. Откройте сверку заново.');return;}
   b.disabled=true;
   try{
    const p=new URLSearchParams(params);p.set('output',kind);p.set('stamp',report.stamp);
    const response=await fetch('/api/v2'+path+p,{method:'POST',credentials:'same-origin',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot.scene)});
    if(!response.ok)throw Error(response.status===409?'Расчёт изменился. Обновите сверку.':'Не удалось получить документ. Проверьте права и проект.');
    const blob=await response.blob();if(!current())return;
    const url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download='Martin_Forest_Register.'+kind;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   }catch(e){msg.textContent=e.message;}finally{b.disabled=false;}
  }
  for(const [kind,name] of [['xlsx','Excel'],['pdf','PDF']])if(kind==='xlsx'?report.excel:report.pdf){
   const b=button(name+' со стоимостью',()=>download(kind,b));actions.append(b);
  }
  area.append(note('Все суммы до скидки приведены за строку. Расходы без точного кода детали собраны отдельно. Карта .mf-drilling.json остаётся в браузере. Отдельные отчёты по отверстиям содержат только координаты совпавших позиций без цен. Перед сверлением проверьте рабочий чертёж.'),msg);
  const scroll=element('div','','mf-pr-table'),t=element('table'),head=t.createTHead().insertRow(),body=t.createTBody();
  for(const text of ['Позиция и деталь','Кол.','Материал и артикул','Заготовка, мм','Готовая, мм','Рисунок','ПВХ · X1 / X2 / Y1 / Y2','Обработка','Присадка по смете','Карта БАЗИС','Сумма, '+unit])head.append(element('th',text));
  scroll.append(t);area.append(scroll);
  function draw(){
   const term=normalize(q.value.trim());body.replaceChildren();
   for(const [i,row] of rows.entries()){
    const m=map?.entries[i],c=row.cost;
    const uncertain=!!(m?.issue||!c||c.missing||c.reference||row.material==='Уточнить'||row.tapes.includes('?'));
    if(review.checked&&!uncertain)continue;
    if(term&&!normalize(join(row.position,row.article,row.name,row.material,row.note)).includes(term))continue;
    const tr=body.insertRow();if(uncertain)tr.dataset.warning='';
    tr.insertCell().append(detailsFor(row,unit,m));
    for(const text of [row.qty,join(row.material,row.article),row.blank,row.finished,row.grain,row.tapes.join(' / '),
       join(row.operations.join(' · '),row.note),c?.drilling.join(' · '),m?.issue??(m?m.holes.length+' отв.':'—'),price(c,unit)]){
     tr.insertCell().textContent=text||'—';
    }
   }
   status.textContent=body.rows.length+' из '+rows.length;
  }
  q.oninput=review.onchange=draw;draw();
  const shared=element('details');shared.append(element('summary','Общие расходы и позиции без распределения · '+money(report.common,unit)));
  for(const s of report.shared){
   shared.append(element('strong',join(s.name,price(s.cost,unit))));
   for(const line of s.cost.lines)shared.append(note(join(line.group,line.name,line.cents!=null?money(line.cents,unit):line.reason||'Уточнить')));
  }
  area.append(shared);
 }catch(e){
  if(dialog.open)fail(e.status===409?'Версия проекта изменилась. Откройте сохранённый проект заново.':
   e.status===422?'Проверьте размеры и завершите выбор исполнений. Затем повторите сверку.':e.message);
 }
}
