import {sectionPicker} from './modus-section-picker.mjs';
import catalogue from './modus-kitchen.json' with {type:'json'};
import {resolveKitchenProfile,cuttingSchedule,exportIssue} from './modus-kitchen.mjs';

const mm=n=>String(Number(n.toFixed(6))).replace('.',',');
function csv07(a){
 const {layout:r}=a;
 const lines=[['Артикул или операция','Расход','Единица','Длина в мм','Пояснение']];
 for(const [i,t] of r.bom.entries())lines.push([t.code,mm(t.qty),t.unit,i?'':mm(r.cut),i?'Комплектация':'Отделка '+r.shade]);
 if(r.panel)lines.push([r.p.group==='tw'?'Заготовка фасада':'Глубина дна',mm(r.panel.height||r.panel.depth),'мм','','Толщина '+mm(r.panel.thickness)+' мм']);
 for(const v of r.ops){
   const msg={
     groove:()=>['Паз',mm(v.width)+' × '+mm(v.depth)+' мм, ось '+mm(v.axis)+' мм '+(v.fromFace?'от лицевой плоскости основы':'от пласти дна')],
     mitre:()=>['Запил','45° '+(v.at==='left'?'слева':'справа')],
     notch:()=>['Вырез под TW 06',v.span+' × 28 мм, слева '+v.x+' мм'],
     glass:()=>['Облицовка','Стекло 4 мм, зазор 1,3 мм'],
     glue:()=>['Монтаж','Монтажный клей'],
     mountRP:()=>['Планка ручки','Ø4,5 / 8. Оси от левого края '+v.centers.join(', ')+' мм, от открытого края планки '+mm(v.fromFreeLip)+' мм'],
     mountRT:()=>['Ручка RT','Шаг '+v.pitch+' мм, оси от края '+v.centers.join(', ')+' мм, резьба на '+v.threadDepth+' мм'],
     recess:()=>['Выборка боковины',v.depth+' × '+v.height+' мм, R'+v.radius],
     brackets:()=>['Оси кронштейна','От стенки выборки 41 и 23 мм, сверху '+v.fromTop+' мм'],
     vertical:()=>['Примыкание','Промежуток 30 мм, ось 20,5 мм, саморез Ø4,2'],
     compensator:()=>['Компенсатор','Установить у техники']
   }[v.type]?.();
   if(msg)lines.push([msg[0],'','','',msg[1]]);
 }
 if(r.ledPlan)lines.push(['Подсветка','','','',r.ledPlan.note]);
 for(const v of r.warnings)lines.push(['Уточнить','','','',v]);
 return '\ufeff'+lines.map(a=>a.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';')).join('\r\n')+'\r\n';
}

import {doorHandle} from './wardrobe-door-hardware.mjs';
import {projectReplacement} from './modus-replace.mjs';
import {mountedPlan} from './modus-runs.mjs';
import {installNote} from './modus-install.mjs';
import {kitchenKBPlans} from './kitchen-upper-kb.mjs';
import {attachedKits,msPlan} from './modus-ms161.mjs';
import {rts,rtsColors} from './modus-opening.mjs';

export async function openKitchenModus(app,exportAllowed){
 const existing=document.querySelector('dialog[data-modus-kitchen]');
 if(existing)return;
 const dialog=document.createElement('dialog');dialog.dataset.modusKitchen='';dialog.setAttribute('aria-label','Ручки и профили Modus');
 dialog.style.cssText='width:min(1350px,97vw);max-width:97vw;max-height:94dvh;padding:0;border:0;border-radius:16px;overflow:auto;background:#f4f4ef';
 const body=document.createElement('div'),view=body.attachShadow({mode:'open'});
 dialog.append(body);
 view.innerHTML=`<link rel="stylesheet" href="/account/planner/modus-kitchen.css">
<link rel="stylesheet" href="/account/planner/modus-section-picker.css">
<main id="top"><h1>Ручки и профили Modus</h1><nav id="nav" aria-label="Группа профилей"></nav>
<div class="muted note">Подберите профиль к размерам детали или задайте длину вручную. Ведомость дополняет смету. Добавление строки в ведомость сохраняет текущие назначения ручек. Для БАЗИС передайте ведомость отдельно.</div>
<div class="shell">
<aside><h2>Параметры</h2><div id="links"><label>По размерам детали<select id="target"></select></label></div><div id="fields"></div>
 <label>Количество, шт.<input type="number" id="qty" value="1" min="1" max="100" step="1"></label>
 <div id="files"><button class="save" id="add">Добавить в ведомость</button><button class="compact" id="undoedit" hidden>Отменить правку</button>
 <div id="downloads"><button id="save" class="compact">Скачать расчёт CSV</button></div></div></aside>
<article><p id="issue" class="issue" role="alert" hidden></p><div id="result">
<div class="row sheet"><div><strong id="sku"></strong><span id="format" class="tag"></span></div><div class="row"><button id="fit" class="compact" hidden>Посадка</button><button id="reset" class="compact">Исходный вид</button></div></div>
<div class="drawing"><div id="preview"><canvas id="canvas" aria-label="Перетаскивайте мышью для поворота профиля"></canvas><div class="over" id="previewTitle">Образец профиля</div><div class="over under" id="rotate">Потяни, чтобы повернуть</div></div><div><div class="over">Сечение, мм</div><svg id="section" viewBox="0 0 300 290" aria-label="Сечение в миллиметрах"></svg></div></div>
<div class="metrics" id="metrics"></div>
<div class="sheet"><div class="detail"><div><h2>Подготовка</h2><div id="ops"></div></div><div><h2><span id="bomTitle">Комплектация</span></h2><table><tbody id="bom"></tbody></table></div></div><div id="alerts"></div></div></div></article>
</div>
<details class="saved"><summary><b>Купе · накладные ручки RTS 01–04</b></summary>
<p>Здесь можно добавить запасные ручки в ведомость. Ручки на створках задаются в разделе «Двери купе» отдельно.
<a href="https://modusline.by/site/files/1/modus_2026_tehnicheskoe-opisanie-nakladnyh-ruchek-serii-rts.pdf" target="_blank" rel="noopener">Фото и схемы Modus</a></p>
<div id="rtslibrary"></div></details><section class="saved">
 <div class="row"><h2 id="total"></h2><div id="order">
 <button class="compact" id="projectcsv">Ведомость CSV</button>
 <button class="compact" id="jobfile" title="Откройте файл в скрипте MF_Modus_Kitchen_07 на ПК с БАЗИС">Для БАЗИС · Modus 07</button>
 </div></div>
 <div id="entries"></div>
 <small>После применения сохраните проект. Позиции без цен появятся в смете на уточнение. Для сборки отдельных фрагментов откройте файл ведомости в скрипте MF_Modus_Kitchen_07.</small>
 </section><div id="message" role="alert" hidden></div>
 <footer>По схемам Modus 2026, стр. 74–79 и 136–141. Сечения восстановлены по чертежам. Перед серией проверьте посадку на образце. <a href="https://modusline.by/documents.html" target="_blank" rel="noopener">Документация Modus</a></footer>
</main><div class="foot"><button id="close" class="compact">Отмена</button><button id="done" class="save">Применить к проекту</button></div>`;
 document.body.append(dialog);dialog.showModal();
const $=id=>view.getElementById(id),fmt=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4}).format(n);
const groups=[['Торец фасада',['tw']],['Верхние шкафы',['upper']],['Накладные ручки',['rp','rt']],['Нижние тумбы',['lower']],['Пеналы и техника',['vertical','appliance']]];
const shades={A25:['Чёрный браш','#242829'],A00:['Серебро','#a7b0b3'],A11:['Белый матовый','#e4e6e1'],A16:['Белый глянец','#f1f3f5'],A18:['Титан','#787571'],A04:['Инокс','#929590'],A21:['Латунь','#b48b47'],A26:['Чёрный','#242526']};
let group=0, sku='TW 06',current=null, scheme='outer',lit=false,showFit=false;
let THREE,cam,scene,stage,renderer,yaw,angle,zoom;
const tray=$('entries'),initial=app.bridge.state(), all=()=>initial.items||[];
 let rows=structuredClone(initial.kitchenModus??[]),edit=-1,draft=null;
 const extras={...initial.rtsSchedule};
 if(app.bridge.productionTools()&&!app.workspace?.isClient()){
  const replace=document.createElement('section');
  replace.className='saved';
  $('nav').after(replace);
  const clean=()=>edit===-1&&JSON.stringify(rows)===JSON.stringify(initial.kitchenModus??[])&&
   JSON.stringify(extras)===JSON.stringify(initial.rtsSchedule??{});
  projectReplacement(replace,app,initial,()=>dialog.close(),clean);
 }
 function installed(){
  const result=[];
  const plan=mountedPlan(all());
  for(const {message} of plan.warnings)result.push(['Проверить','','','',message]);
  for(const {item,fit} of kitchenKBPlans(all())){
   result.push([fit.layout.code,'1','шт.',mm(item.width),fit.note]);
  }
  for(const item of all()){
   const h=doorHandle(item);
   if(!h?.part.modus)continue;
   const p=h.part,install=p.install;
   const code=install?.kind==='cut'?p.series+' '+p.color:h.article;
   const detail=installNote(h.article,install,h.vertical?item.height:item.width)||
    (p.series==='RT'?'Межосевое '+p.pitch+' мм':p.fix?'Оси от начала '+p.fix.join(' / ')+' мм':'Паз '+p.trialGrooveWidth+' × '+p.trialGrooveDepth+' мм');
   result.push([code,'1','шт.',mm(h.span??p.length),item.name+' · '+detail]);
   if(h.cap)result.push(['Заглушка TW 06 · '+(h.cap===2?'внутренняя':'наружная'),'2','шт.',mm(h.cap),item.name]);
  }
  for(const row of plan.parts.values())for(const part of row){
    result.push([part.sku+' '+part.color,'1','шт.',mm(part.span),part.note]);
  }
  for(const it of [...all().filter(i=>i.modus_ms161),...attachedKits(all())]){
    const p=msPlan(it.width,it.height,it.modus_ms161);
    for(const a of p.pulls)result.push([a.sku+' '+a.color,'1','шт.',mm(a.h),
     'Створка '+(a.i+1)+' · '+a.fix+' · '+(a.side==='left'?'слева':'справа')+' '+a.offset+' мм · высота центра '+a.height+' мм']);
    for(const a of p.opening.panels)result.push(['Отбойник · '+a.name,'1','шт.',mm(a.length),'ЛДСП '+a.partWidth+' × 18 мм']);
  }
  return result;
 }
 for(const [code,h] of Object.entries(rts)){
  const group=document.createElement('fieldset'),title=document.createElement('legend');
  title.textContent=code+' · '+h.label+' · '+h.fix+(h.special?' · только TS / TSL':' · купе');
  group.append(title);group.className='row';
  for(const color of h.colors){
   const key=code+' '+color,label=document.createElement('label'),input=document.createElement('input');
   label.textContent=color+' · '+rtsColors[color]+', шт.';
   Object.assign(input,{type:'number',min:0,max:100,step:1,value:extras[key]??0});
   input.oninput=()=>{
    if(input.value==='')delete extras[key];
    else if(input.valueAsNumber===0)delete extras[key];
    else extras[key]=input.valueAsNumber;
    listRows();
   };
   label.append(input);group.append(label);
  }
  $('rtslibrary').append(group);
 }
 function extraLines(){
  return Object.entries(extras).map(([key,n])=>{
   const a=rts[key.slice(0,6)];
   if(!a||!Number.isInteger(n)||n<1||n>100)throw Error('RTS · укажите целое количество от 0 до 100.');
   return '"'+key+'";"'+n+' шт.";"'+a.label+'";"'+a.fix+'";"'+(a.special?'Только TS / TSL':'Купе')+'"';
  });
 }
 const canSave=()=>app.bridge.productionTools()&&!app.workspace?.isClient();
 const canBazis=()=>canSave()&&exportAllowed();
 const hostField=$('target'),qty=$('qty'),message=$('message');
 const error=msg=>{message.textContent=msg;message.hidden=!msg};
 const sayName=h=>(h.name||'Деталь')+' · '+[h.width,h.height,h.depth].map(fmt).join(' × ');
 function targets(p,preferred){
   hostField.replaceChildren(new Option('Задать размеры вручную',''));
   for(const h of all()){
     if(!h.item_id||!Number.isFinite(h.width))continue;
     const allow=p.group==='upper'?h.blank_axis==='horizontal':
       ['tw','rp','rt'].includes(p.group)?h.blank_axis==='front'&&!h.blank_front_frame&&!h.blank_front_material:
       p.group==='appliance'?false:['tall_cabinet','wall_cabinet','base_cabinet','blank'].includes(h.module_type);
     if(allow)hostField.add(new Option(sayName(h),h.item_id));
   }
   hostField.value=preferred??'';
   if(hostField.selectedIndex<0)hostField.selectedIndex=0;
   hostField.parentElement.hidden=hostField.options.length===1;
 }
 function notify(){
   $('add').textContent=edit===-1?'Добавить в ведомость':'Применить изменения';
   $('undoedit').hidden=edit===-1;
 }
 function listRows(){
   tray.replaceChildren();$('total').textContent='В проекте · '+rows.length;
   $('order').hidden=!rows.length;
   $('done').disabled=!rows.length&&!initial.kitchenModus?.length&&!initial.rtsSchedule&&!Object.keys(extras).length;
   if(Object.keys(extras).length)$('total').textContent+=' · RTS '+Object.values(extras).reduce((a,b)=>a+b,0)+' шт.';
   $('done').textContent=rows.length||!initial.kitchenModus?.length?'Применить к проекту':'Удалить ведомость';
   let invalid=false,blockReason='';
   for(const [i,row] of rows.entries()){
     const line=document.createElement('div');line.className='job';
     const desc=document.createElement('div');
     const host=all().find(h=>h.item_id===row.host);
     try{
       const {result:r}=resolveKitchenProfile(catalogue,row,all());
       desc.textContent=r.code+' · '+fmt(r.cut)+' мм × '+row.count+' шт.'+(host?' · '+sayName(host):'')+(r.mode==='inner'?' · в вырезе':'')+(r.light?' · LED':'');
     const pending=exportIssue(r);
       if(pending){blockReason=pending;desc.textContent+=' · '+pending;desc.className='bad'}
     }catch(e){invalid=true;desc.textContent=row.sku+' · '+e.message;desc.className='bad'}
     const editBtn=document.createElement('button');editBtn.textContent='Изменить';editBtn.className='compact';
     editBtn.onclick=()=>{
       edit=i;sku=row.sku;lit=row.light?row.diffuser||'white':false;scheme=row.mode??'raw';
       group=groups.findIndex(([,g])=>g.includes(catalogue.profiles[catalogue.items[sku].baseCode].group));
       [...$('nav').children].forEach((el,j)=>el.classList.toggle('active',group===j));
       qty.value=row.count;
       form({...row,shade:row.color,left:row.ends?.[0],right:row.ends?.[1],preferred:row.host??''});
       if(row.host&&!hostField.value)error('Привязанная деталь больше недоступна. Выберите другую или сохраните ручные размеры.');
       notify();$('top').scrollIntoView();
     };
     const remove=document.createElement('button');remove.textContent='Убрать';remove.className='compact';
     remove.onclick=()=>{rows.splice(i,1);if(edit===i)edit=-1;else if(edit>i)edit--;notify();listRows()};
     line.append(desc,editBtn,remove);tray.append(line);
   }
   let mounted=[];
   try{
    mounted=installed();
    if(mounted.length){
     const label=document.createElement('h3');label.textContent='Из модели · '+mounted.length;tray.append(label);
     for(const row of mounted){
      const text=document.createElement('p');text.textContent=row[4].includes(row[0])?row[4]:row[0]+' · '+row[3]+' мм · '+row[4];
      tray.append(text);
     }
    }
   }catch(e){invalid=true;error(e.message)}
   $('jobfile').hidden=!canBazis()||!rows.length;
   $('jobfile').disabled=invalid||Boolean(blockReason);
   $('projectcsv').disabled=invalid||(!rows.length&&!Object.keys(extras).length&&!mounted.length);
   $('projectcsv').parentElement.hidden=!rows.length&&!Object.keys(extras).length&&!mounted.length;
   if(Object.keys(extras).length){
    $('jobfile').disabled=invalid||Boolean(blockReason)||!rows.length;
    try{for(const t of extraLines()){const el=document.createElement('p');el.textContent=t.replaceAll('"','').replaceAll(';',' · ');tray.append(el)}}
    catch(e){$('projectcsv').disabled=true;error(e.message)}
   }
 }
 function fileDownload(name,data,type){
   const link=document.createElement('a');link.download=name;
   link.href=URL.createObjectURL(new Blob([data],{type}));link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 }
 function commit(){
   if(app.bridge.state()!==initial)throw Error('Проект изменился. Откройте расчёт снова.');
   if(app.workspace?.isClient())throw Error('Расчёт доступен в техническом режиме.');
   extraLines();
   if(JSON.stringify(extras)!==JSON.stringify(initial.rtsSchedule??{})||JSON.stringify(rows)!==JSON.stringify(initial.kitchenModus??[])){
     app.interaction?.cancel();
     app.history.run('Ручки и профили Modus',()=>{
       if(Object.keys(extras).length)initial.rtsSchedule={...extras};else delete initial.rtsSchedule;
       if(rows.length)initial.kitchenModus=structuredClone(rows);else delete initial.kitchenModus;
     });
     app.bridge.refresh();
   }
   dialog.close();
 }
 hostField.onchange=()=>update();qty.oninput=()=>update();
 $('add').onclick=()=>{
    if(!current||!draft)return;
    if(edit<0&&rows.length>=150)return error('Достигнут предел 150 позиций.');
    if(edit===-1)rows.push(draft);else rows[edit]=draft;
    edit=-1;notify();listRows();error('');$('total').scrollIntoView({block:'nearest'});
 };
 $('undoedit').onclick=()=>{edit=-1;qty.value=1;notify();form()};
 $('done').onclick=()=>{try{if(edit!==-1)throw Error('Сначала примените изменения строки или отмените правку.');commit()}catch(e){error(e.message)}};
 $('jobfile').onclick=()=>{
   if(!canBazis())return;
   try{fileDownload('Modus-kitchen.mf-kitchen.json',JSON.stringify({format:'mf-modus-kitchen-1',lines:cuttingSchedule(catalogue,rows,all())}),'application/json')}
   catch(e){error(e.message)}
 };
 $('projectcsv').onclick=()=>{
   if(!canSave())return;
   try{
     const parts=rows.map((row,i)=>{
       const {result:r,lines}=resolveKitchenProfile(catalogue,row,all());
       return '"№ '+(i+1)+'";"'+row.count+' шт.";"Длина на единицу";"'+mm(r.cut)+'";"'+r.code+'"\r\n'+csv07({layout:{...r,bom:lines}}).slice(1);
     });
     const mounted=installed();
     if(mounted.length)parts.push('"Из модели";"Количество";"Единица";"Длина, мм";"Монтаж"',
       ...mounted.map(r=>r.map(s=>'"'+s.replaceAll('"','""')+'"').join(';')));
     parts.push(...extraLines());
     fileDownload('Modus-кухня.csv','\ufeff'+parts.join('\r\n'),'text/csv;charset=utf-8');
   }catch(e){error(e.message)}
 };
 $('close').onclick=()=>dialog.close();
 $('downloads').hidden=!app.bridge.productionTools();
 $('jobfile').hidden=!canBazis();
 $('projectcsv').hidden=!app.bridge.productionTools();
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('close',()=>{
   dispose();dialog.remove();
 },{once:true});
 function dispose(){
   window.removeEventListener('resize',draw);
   stage?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
   renderer?.dispose();renderer?.forceContextLoss?.();
 }

 const options=(id,title,choices,init,change)=>{
 const label=document.createElement('label');label.textContent=title;
 const f=document.createElement(choices?'select':'input');f.id=id;
 if(choices)for(const [v,t] of choices)f.add(new Option(t,v));else{f.type='number';f.step='.1';f.inputMode='decimal'}
 f.value=init;label.append(f);$('fields').append(label);f.addEventListener(choices?'change':'input',()=>{if(change)change(f.value);else update()});
};
function form(keep={}){
 const prev=hostField.value;
 const item=catalogue.items[sku],p={...catalogue.profiles[item.baseCode],...item},codes=Object.keys(catalogue.items).filter(k=>groups[group][1].includes(catalogue.profiles[catalogue.items[k].baseCode].group));
 $('fields').replaceChildren();
 targets(p,keep.preferred??(prev||app.bridge.selected()?.item_id));
 const input=(key,title,val)=>options(key,title,null,keep[key]??val);
 options('article','Артикул',codes.map(k=>[k,k+(k.endsWith('3100')?' · хлыст':k.startsWith('RT ')?' · '+catalogue.items[k].sample+' мм':'')]),sku,v=>{
  const shade=$('shade')?.value;
  sku=v;lit=false;scheme=sku==='TW 06'?'outer':'raw';
  form(catalogue.profiles[catalogue.items[v].baseCode].colors.includes(shade)?{shade}:{});
 });
 options('shade','Покрытие',p.colors.map(c=>[c,c+' · '+shades[c][0]]),keep.shade??p.color);
 if(sku==='TW 06')options('mode','Установка',[['outer','На весь торец'],['inner','В вырезе'],['raw','Отрезок без заглушек']],scheme,v=>{scheme=v;form({shade:$('shade').value,height:$('height').value,thickness:$('thickness').value,width:$('width')?.value??$('span').value,span:v==='inner'?240:$('width')?.value??$('span').value})});
 const inner=sku==='TW 06'&&scheme==='inner';
 if(inner)input('width','Ширина фасада, мм',600);
 if(!p.fixed)input('span',inner?'Ширина выреза, мм':p.group==='tw'?'Ширина фасада, мм':p.group==='lower'?'Длина участка, мм':'Длина профиля, мм',inner?240:p.sample);
 if(p.group==='tw'){input('height','Высота фасада, мм',720);input('thickness','Толщина основы, мм',p.base)}
 if(p.group==='upper'){input('depth','Глубина дна в сборе, мм',300);input('thickness','Толщина дна, мм',sku==='KB 94'?16:18)}
 if(p.group==='lower')for(const [id,title] of [['left','Левый торец'],['right','Правый торец']])options(id,title,[['plain','Прямой торец'],['capInside','Заглушка внутри'],['capOutside','Заглушка снаружи'],['cornerInside','Внутренний угол'],['cornerOutside','Внешний угол']],keep[id]??'plain');
 if(p.group==='vertical')input('gap','Промежуток, мм',30);
 if(p.group==='rt')options('pitch','Межосевое расстояние',p.pitch.map(x=>[x,x+' мм']),keep.pitch??p.pitch[0]);
 if(p.led){
  options('cover','Подсветка',[['off','Без подсветки'],['white','Белый рассеиватель'],...(p.led===1?[['black','Чёрный рассеиватель']]:[])],lit||'off',v=>{lit=v==='off'?false:v;form(Object.fromEntries([...$('fields').querySelectorAll('input,select')].map(e=>[e.id,e.value])))});
  if(lit)input('strip','Ширина ленты, мм',8);
 }
 update();
}
function update(){
 const o={color:$('shade').value};
 for(const k of ['height','width','span','thickness','depth','pitch','gap','strip'])if($(k))o[k]=$(k).valueAsNumber??Number($(k).value);
 if($('pitch'))o.pitch=Number($('pitch').value);
 if($('mode'))o.mode=scheme;
 if($('left'))o.ends=[$('left').value,$('right').value];
 if(lit){o.light=true;o.diffuser=lit}
 for(const id of ['width','span','height','thickness','depth'])if($(id))$(id).disabled=false;
 try{
  const row={...o,sku,span:o.span??catalogue.items[sku].sample,count:qty.valueAsNumber,...(hostField.value?{host:hostField.value}:{})};
  const resolved=resolveKitchenProfile(catalogue,row,all());
  current=resolved.result;draft=resolved.options;
  if(row.host){
    const g=current.p.group;
    const locked=g==='tw'?['height','thickness',o.mode==='inner'?'width':'span']:g==='upper'?['span','depth','thickness']:['lower','vertical'].includes(g)?['span']:[];
    for(const id of locked)if($(id)){$(id).value=draft[id];$(id).disabled=true;}
  }
  error('');
 }
 catch(e){current=null;$('issue').textContent=e.message}
 const article=$('article'),inside=current?.mode==='inner',thickness=current?.panel?.thickness;
 const sectionKey=[article.value,inside,thickness].join('/');
 if(article.dataset.sectionKey!==sectionKey){
  article.dataset.sectionKey=sectionKey;
  sectionPicker(article,{title:'Профиль Modus',inside,thickness});
 }
 $('result').hidden=$('files').hidden=!current;$('issue').hidden=!!current;
 if(!current)return;
 const r=current,p=r.p,totals=resolveKitchenProfile(catalogue,draft,all()).lines;
 $('bomTitle').textContent=draft.count===1?'Комплектация':'Комплектация на '+draft.count+' шт.';
 $('sku').textContent=r.code;$('format').textContent=p.fixed?'Штучная ручка':'Хлыст '+fmt(p.stock)+' мм';
 let sub=['Сечение',fmt(p.width)+' × '+fmt(p.depth)];
 if(r.panel)sub=r.panel.height?['Высота заготовки',fmt(r.panel.height)+' мм']:['Глубина дна',fmt(r.panel.depth)+' мм'];
 if(p.group==='rt')sub=['Между осями',fmt(o.pitch)+' мм'];
 if(p.group==='rp'&&p.fixed)sub=['Креплений',p.fix.length+' шт.'];
 $('metrics').innerHTML=[[p.fixed?'Длина ручки':'Длина отрезка',fmt(r.cut)+' мм'],sub,[draft.count===1?'Расход':'Всего на '+draft.count+' шт.',fmt(totals[0].qty)+' '+totals[0].unit]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('');
 $('bom').innerHTML=totals.map(b=>'<tr><td>'+b.code+'</td><td>'+fmt(b.qty)+' '+b.unit+'</td></tr>').join('');
 $('alerts').textContent=[...r.warnings,r.ledPlan?.note].filter(Boolean).join(' ');
 const lines=csv07({layout:r}).slice(1).trim().split('\r\n').map(row=>row.slice(1,-1).split('";"'));
 const note=lines.filter(x=>x[3]===''&&x[4]&&x[0]!=='Уточнить'&&x[4]!=='Комплектация').map(v=>'<p><b>'+v[0]+'</b> · '+v[4]+'</p>');
 if(r.start&&r.mode!=='raw')note.unshift('<p>Две заглушки по '+fmt(r.start)+' мм</p>');
 $('ops').innerHTML=note.join('')||'<p>Отрезок по размеру</p>';
 $('fit').hidden=!['tw','upper'].includes(p.group)||$('preview').hidden;
 section(r);model(r);
}
function section(r){
 const {width:w,depth:d}=r.p, scale=Math.min(191/d,178/w),x=134-d*scale/2,y=153+w*scale/2;
 const path=(rings,c,dy=0,dz=0)=>'<path d="'+rings.map(a=>'M'+a.map(([v,u])=>[x+(u+dz)*scale,y-(v+dy)*scale].join(',')).join('L')+'Z').join(' ')+'" fill-rule="evenodd" fill="'+c+'" stroke="#2c3c36" stroke-width=".55"/>';
 const x1=x+d*scale,y1=y-w*scale;
 const txt=(a,b,t)=>'<text x="'+a+'" y="'+b+'" fill="#284438" text-anchor="middle" font-size="15">'+fmt(t)+'</text>';
 $('section').innerHTML=path(r.p.section,shades[r.shade][1])+(r.light?r.p.diffusers.map(c=>path(c.section,lit==='black'?'#757575':'#cad7cd',...c.at)).join(''):'')+'<path d="M'+x+' '+(y1-4)+'v-14h'+(d*scale)+'v14 M'+(x1+4)+' '+y1+'h14v'+(w*scale)+'h-14" stroke="#698076" fill="none"/>'+txt(134,y1-24,d)+txt(x1+39,158,w);
}
function draw(){
 if(!renderer||!stage)return;
 const canvas=$('canvas'),w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 renderer.setSize(w,h,false);const bound=stage.userData.bound/zoom;
 const a=w/h;cam.left=-bound*Math.max(1,a)*.57;cam.right=-cam.left;cam.top=bound*Math.max(1,1/a)*.57;cam.bottom=-cam.top;cam.updateProjectionMatrix();
 stage.rotation.set(angle,yaw,0,'XYZ');renderer.render(scene,cam);
}
function model(r){
 if(!renderer)return;
 if(stage){stage.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});scene.remove(stage)}
 stage=new THREE.Group();scene.add(stage);
 const {p}=r,scale=Math.max(p.width,p.depth),L=Math.min(r.cut,scale*2.7),flip=p.group==='vertical'||p.group==='appliance';
 function bar(q,c,dx,len,h,z,metal=true){
  const paths=q.section.map((ring,i)=>{const a=new (i?THREE.Path:THREE.Shape)();ring.forEach(([u,v],k)=>a[k?'lineTo':'moveTo'](u,v));a.closePath();return a});
  const shape=paths[0];shape.holes.push(...paths.slice(1));
  const geo=new THREE.ExtrudeGeometry(shape,{steps:1,depth:len,bevelEnabled:false});
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c,roughness:.43,metalness:metal?.26:.03,side:THREE.DoubleSide}));
  if(flip){mesh.rotation.x=-Math.PI/2;mesh.position.set(-p.width/2,dx,p.depth/2)}
  else{mesh.quaternion.set(.5,.5,.5,.5);mesh.position.set(dx,h-p.width/2,z-p.depth/2)}
  stage.add(mesh);
 }
 bar(p,shades[r.shade][1],-L/2,L,0,0);
 if(r.mode!=='raw'){
  const cap=catalogue.caps[r.mode];for(const off of [-L/2-r.start,L/2])bar(cap,shades[r.shade][1],off,r.start,0,(p.depth-cap.depth)/2,false);
 }
 if(r.light)for(const q of p.diffusers)bar(q,lit==='black'?'#474c48':'#eaf0e8',-L/2,L,...q.at,false);
 const fitting=showFit&&['tw','upper'].includes(p.group);
 $('fit').textContent=showFit?'Только профиль':'С посадкой';
 let ext=0;
 if(fitting){
  const t=r.panel.thickness,tw=p.group==='tw',g=r.ops.find(o=>o.type==='groove');
  const seat=p.sub,rest=tw?p.width-seat:p.depth-seat;
  const orig=tw?({'TW 04':18.24,'TW 05':18.21,'TW 06':19.725,'TW 07':18.20,'TW 08':16.35,'TW 09':16.34})[r.sku]-t:((r.sku==='KB 94'?19.3:18.2)-t)/2;
  const across=tw?t-g.axis:g.axis,cut0=across-g.width/2,cut1=across+g.width/2;
  ext=Math.min(28,tw?r.panel.height:r.panel.depth);
  const thick=tw?seat:p.depth-seat;
  const q=[[0,0],[0,cut0],[g.depth,cut0],[g.depth,cut1],[0,cut1],[0,t],[ext,t],[ext,0]].map(([u,v])=>tw?[thick+u,orig+v]:[orig+v,thick-u]);
  bar({section:[q]},'#cdad83',-L/2,L,0,0,false);
  if(p.glass)bar({section:[[[seat+1.3,0],[seat+1.3,4],[seat+ext,4],[seat+ext,0]]]},'#8bb0b3',-L/2,L,0,orig+t,false);
  if(tw)stage.children.forEach(b=>b.position.y-=(ext-rest)/2);else stage.children.forEach(b=>b.position.z+=(ext-rest)/2);
 }
 stage.userData.bound=Math.hypot(L+2*r.start,p.width+ext/2,p.depth+ext/2);
 $('previewTitle').textContent=fitting?'Посадка · фрагмент с пазом':L<r.cut?'3D · укороченный участок':'3D · целиком';
 reset();
}
function reset(){yaw=-.71;angle=.42;zoom=canvas.clientWidth<300?.94:1.28;draw()}
$('reset').onclick=reset;
$('fit').onclick=()=>{showFit=!showFit;model(current)};
const canvas=$('canvas');canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.012;angle+=e.movementY*.012;draw()}};
canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.6,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));draw()};
addEventListener('resize',draw);
$('save').onclick=()=>{
 if(!current||!canSave())return;
 const {lines}=resolveKitchenProfile(catalogue,draft,all());
 fileDownload(current.code+'.csv',csv07({layout:{...current,bom:lines}}),'text/csv;charset=utf-8');
};
groups.forEach(([name,g],i)=>{
 const btn=document.createElement('button');btn.textContent=name;btn.classList.toggle('active',i===0);
 btn.onclick=()=>{group=i;sku=['TW 06','KB 93','RP 01 × 450','KB 91','KB 81'][i];scheme=i===0?'outer':'raw';lit=false;for(const b of $('nav').children)b.classList.toggle('active',b===btn);form()};
 $('nav').append(btn);
});
listRows();notify();form();
try{
 THREE=await import('./vendor/three.module.js');
 if(!dialog.isConnected)return;
 const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true});
 if(!ctx)throw Error('WebGL2');
 renderer=new THREE.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
 scene=new THREE.Scene();cam=new THREE.OrthographicCamera(-1,1,1,-1,1,2000);cam.position.z=700;
 scene.add(new THREE.HemisphereLight(0xfffcf9,0xc3cbc9,2.3));
 for(const [a,b,c,p] of [[2,5,4,2.8],[-4,2,-4,1.8],[-1,-3,2,1.15]]){const light=new THREE.DirectionalLight(0xffffff,p);light.position.set(a,b,c);scene.add(light)}
 if(current)model(current);
}catch(e){
 renderer=null;$('fit').hidden=true;$('preview').hidden=true;$('section').parentElement.parentElement.style.gridTemplateColumns='1fr';$('reset').hidden=true;
}

}
