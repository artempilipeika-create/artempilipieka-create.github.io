import {fetchDrawerBoardDefaults} from './drawer-board-defaults.mjs';
import {groups,planHardware,applyHardware,articleOptions,projectPlates} from './project-hardware.mjs';
import {drawerSeriesPhoto} from './drawer-system-cards.mjs';
import {hingePhotoCard,fittingPhotoUrl} from './hardware-photos.mjs';
import {angledRecord,angledKits} from './blum-angled.mjs';
import {showAngleKit} from './blum-angled-ui.mjs';
import {browseArticles} from './mf-directory-ui.mjs';
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const btn=(label,fn,cls='')=>Object.assign(el('button',label,cls),{type:'button',onclick:fn});
function photo(row){
 if(row.photo){const img=el('img');img.src=row.photo;img.alt=row.sku;return img;}
 if(row.kind==='hinges')return hingePhotoCard(row.sku)?.querySelector('img');
 const img=el('img');
 img.src=row.kind==='sink'?drawerSeriesPhoto('tb-m-w16'):row.kind==='drawers'?drawerSeriesPhoto(row.sku):/^(1 |1612)/.test(row.sku)?
  '/account/planner/drawer-kit-photos/grace-'+row.sku.slice(-2)+'.jpg':fittingPhotoUrl(row.sku);
 img.alt=row.to;return img;
}
export function showProjectHardware(app){
 if(app.workspace?.isReadOnlyClient()||document.querySelector('#mf-hardware-project'))return;
 const a=app.adapter,form=el('dialog'),head=el('header'),body=el('div','','mh-body'),footer=el('footer');
 form.id='mf-hardware-project';form.setAttribute('aria-labelledby','mh-heading');
 const title=el('h2','Фурнитура проекта');title.id='mh-heading';
 const close=btn('Закрыть',()=>form.close());
 const link=el('link');link.rel='stylesheet';link.href='/account/planner/project-hardware.css';
 head.append(title,close);
 const intro=el('p','Выберите марку для каждой группы. Можно указать точный артикул. Ящик и направляющие меняются комплектом.');
 const fields=el('div','','mh-fields'),results=el('div','','mh-results');
 const excluded=new Set(),makers={},skus={},feedback=el('div','','mh-feedback');
 feedback.setAttribute('role','status');
 const info=el('p','Без артикула подбираем близкий комплект той же длины и с тем же типом открывания. Перед применением сверьте фото, отделку и размеры.','mh-info');
 let pending=null,blumTouch,blumSystem;
 function reset(){
  pending=null;excluded.clear();results.replaceChildren();apply.disabled=true;
  feedback.textContent='Изменений в проекте пока нет.';
 }
 for(const [key,name,brands] of groups){
  const area=el('div'),label=el('label',name),maker=el('select'),sku=el('input'),options=el('datalist');
  makers[key]=maker;skus[key]=sku;
  maker.id='mh-'+key;label.htmlFor=maker.id;maker.add(new Option('Оставить как есть',''));
  for(const brand of brands)maker.add(new Option(brand,brand));
  maker.value=a.state.hardwareBrands?.[key]||'';
  options.id=maker.id+'-codes';sku.type='search';sku.placeholder='Артикул по желанию';
  sku.setAttribute('aria-label',name+' · артикул');sku.setAttribute('list',options.id);
  function refresh(){
   sku.value='';sku.disabled=!maker.value;
   options.replaceChildren(...articleOptions(key,maker.value).map(([v,label])=>new Option(label,v)));
  }
  refresh();maker.onchange=()=>{if(key==='drawers')blumSystem=blumTouch=undefined;refresh();reset()};
  sku.oninput=()=>{if(key==='drawers')blumSystem=blumTouch=undefined;reset()};
  area.append(label,maker,sku,options);fields.append(area);
 }
 const plateArea=el('div'),plateLabel=el('label','Ответная планка Blum'),plate=el('input'),plateOptions=el('datalist');
 plateLabel.htmlFor=plate.id='mh-plate';plate.type='search';plate.placeholder='Артикул планки';
 plate.setAttribute('aria-label','Ответная планка Blum · артикул');
 plateOptions.id='mh-plate-codes';plate.setAttribute('list',plateOptions.id);
 for(const p of projectPlates.filter(p=>p.finish==='NI')){
  const name=p.onGlass?'CRISTALLO · на фасад · только с 71B9750':(p.endMount?'В торец лицевой стойки':p.shape==='cross'?'Крестообразная':'Прямая')+' H'+p.height+' · '+(p.fixing==='expando'?'EXPANDO Ø5 × 12':p.fixing==='euro'?'евровинт Ø5 × 12':'саморезы')+(p.searchSku?' · '+p.searchSku:'');
  plateOptions.append(new Option(name,p.sku));
 }
 plateOptions.append(new Option('Фальшпанель · H3 · только с 99B9550 или 99M9550','199.8130'));
 plateArea.append(plateLabel,el('small','Без артикула петли меняется только планка. Высота планки влияет на ширину фасада.'),plate,plateOptions);
 makers.hinges.parentElement.after(plateArea);
 const togglePlate=()=>{plateArea.style.display=makers.hinges.value==='Blum'?'':'none';if(makers.hinges.value!=='Blum')plate.value=''};
 makers.hinges.addEventListener('change',togglePlate);togglePlate();plate.oninput=reset;
 const brands=()=>Object.fromEntries(groups.filter(([k])=>makers[k].value).map(([k])=>[k,makers[k].value]));
 const codes=()=>Object.fromEntries(groups.map(([k])=>[k,skus[k].value.trim()]));
 function render(){
  results.replaceChildren();
  const total=pending.cabinets.length,changed=pending.cabinets.filter(c=>c.rows.length).length;
  feedback.textContent='Замен '+pending.count+' · изделий '+changed+' из '+total;
  const title=el('h3',total?'Что изменится':'В проекте ещё нет мебели');results.append(title);
  if(!total)results.append(el('p','Сохраните марки и добавьте шкаф. При равном совпадении выбранные марки будут первыми в поиске.'));
  for(const c of pending.cabinets){
   const section=el('section'),line=el('label',c.name);
   if(c.rows.length||c.excluded){
    const cb=el('input');cb.type='checkbox';cb.checked=!c.excluded;
    cb.onchange=()=>{if(cb.checked)excluded.delete(c.id);else excluded.add(c.id);review(c.id)};
    cb.dataset.group=c.id;line.prepend(cb);
   }
   section.append(line);
   for(const r of c.rows){
    const row=el('article'),img=photo(r),detail=el('div');
    if(img){
     const pic=el('div','','mh-photo');img.onerror=()=>img.hidden=true;
     pic.append(img,el('small',r.kind==='hinges'&&r.photo?r.sku:'Фото серии'));row.append(pic);
    }
    detail.append(el('small',r.title),el('span',r.from),el('strong','→ '+r.to),el('div',r.note,'mh-note'));
    row.append(detail);section.append(row);
   }
   if(c.error)section.append(el('p','Без замены · '+c.error,'mh-warn'));
   for(const note of c.skip)section.append(el('p',note,'mh-warn'));
   if(!c.rows.length&&!c.skip.length&&!c.error)section.append(el('p',c.excluded?'Исключено из замены':'Без изменений · марка уже используется или нет выбранной группы.'));
   results.append(section);
  }
  apply.disabled=!pending.count;
  apply.textContent=pending.count?'Применить замены ('+pending.count+')':'Применить замены';
 }
 async function review(focus){
  if(makers.drawers.value&&app.bridge?.request&&!focus){
   const request=pending={};
   apply.disabled=true;
   feedback.textContent='Проверяю материалы для деталей ящика…';
   try{await fetchDrawerBoardDefaults(app.bridge)}catch{/* A manually assigned material still takes priority. */}
   if(!form.open||pending!==request)return;
   pending=null;
  }
  const top=body.scrollTop;
  try{
   pending=planHardware(a,brands(),{...codes(),blumTouch,blumSystem,plate:plate.value.trim()},excluded);
   render();
   if(focus){body.scrollTop=top;[...results.querySelectorAll('input')].find(x=>x.dataset.group===focus)?.focus({preventScroll:true});}
   else body.scrollTop=results.offsetTop-body.offsetTop;
  }catch(e){reset();feedback.textContent=e.message;}
 }
 function commit(onlyBrands){
  try{
   const plan=onlyBrands?planHardware(a,{}, {},new Set(a.items.map(i=>i.assistant_carcass?.group_id))):pending;
   if(onlyBrands)plan.brands=brands();
   applyHardware(app,plan);
   form.close();
   a.status((onlyBrands?'Сохранены марки для поиска. Комплекты не менялись.':'Фурнитура проекта · замен '+plan.count+'. Детали и присадка пересчитаны.')+' Отменить · Ctrl+Z');
  }catch(e){feedback.textContent=e.message;apply.disabled=true;}
 }
 const apply=btn('Применить замены',()=>commit(false),'mh-primary');
 const actions=el('div','','mh-actions');
 function useArticle(code,record){
  const angleKey=angledRecord(record);
  if(angleKey&&code===angledKits[angleKey].article){
   showAngleKit(app,angleKey);return;
  }
  if(record?.[0]==='Blum'&&record[9]==='box-sink'&&record[10]?.[1]===code){
   makers.drawers.value='Blum';makers.drawers.onchange();togglePlate();
   blumSystem=record[10][0];skus.drawers.value=code;skus.drawers.focus();
   feedback.textContent=record[2]+' · '+code+'. Изменится только длина у такой же мойки. Проверьте замены.';
   return;
  }
  if(record?.[0]==='Blum'&&record[9]?.startsWith('clip-')&&record[8]?.includes(code)){
   const selection=record[9].slice(5);
   if(['194K6100E','91K9550','71T0650','71T0750'].includes(selection)){
    reset();feedback.textContent=selection+' · выберите в карточке двери и проверьте специальное крепление.';return;
   }
   if(makers.hinges.value!=='Blum'){makers.hinges.value='Blum';makers.hinges.onchange();}
   togglePlate();reset();
   const isPlate=selection==='199.8130'||projectPlates.some(p=>p.article===selection);
   const input=isPlate?plate:skus.hinges;
   input.value=selection;input.focus();
   if(selection==='199.8130'){
    feedback.textContent='Для планки 199.8130 выберите фальшпетлю 99B9550 или 99M9550.';return;
   }
   feedback.textContent=selection+' · '+(isPlate?'Планка':'Петля')+' выбрана. Проверьте замены перед применением.';
   return;
  }
  const found=groups.flatMap(([k,,brands])=>brands.filter(b=>articleOptions(k,b).some(([v])=>v===code)).map(b=>[k,b]));
  if(found.length!==1){feedback.textContent='Для '+code+' нет однозначной замены по проекту. Проверьте карточку шкафа.';return;}
  const [[key,brand]]=found;
  makers[key].value=brand;makers[key].onchange();togglePlate();skus[key].value=code;skus[key].focus();
  if(key==='drawers'&&brand==='Blum'&&record?.[8]?.includes(code)){
   blumTouch=/TIP-ON/i.test(record[2]);
   if(/^(tb|lb|mb)-/.test(record[9])){
    blumSystem=record[9];
    feedback.textContent=record[2]+' · '+code+'. Проверьте замены перед применением.';
    return;
   }
   feedback.textContent=code+' · '+(blumTouch?'TIP-ON · открывание нажатием':'BLUMOTION · с доводчиком')+'. Проверьте замены перед применением.';
  }
 }
 actions.append(btn('Весь каталог Blum',()=>browseArticles('',useArticle,'Blum')),btn('Справочник фурнитуры',()=>browseArticles('',useArticle)),btn('Сохранить только марки',()=>commit(true)));
 actions.append(btn('Угловая навеска Blum',()=>showAngleKit(app)));
 actions.append(btn('Новый верхний шкаф · Blum HK top',async()=>{
  form.close();
  try{await app.aiKitchen.open(null,'size',false,'wall-hk-top')}
  catch(e){a.status(e.message)}
 }));
 actions.append(btn('Складной верхний шкаф · Blum HF top',async()=>{
  form.close();
  try{await app.aiKitchen.open(null,'size',false,'wall-hf-top')}
  catch(e){a.status(e.message)}
 }));
 for(const [label,key] of [['Фасад над шкафом · Blum HS top','wall-hs-top'],['Параллельный подъём · Blum HL top','wall-hl-top'],
   ['Малый фасад · Blum HK-S','wall-hk-s'],['Компактный подъёмник · Blum HK-XS','wall-hk-xs'],['Врезной подъёмник · Blum HKi','wall-hki']]){
  actions.append(btn(label,async()=>{
   form.close();
   try{await app.aiKitchen.open(null,'size',false,key)}
   catch(e){a.status(e.message)}
  }));
 }
 actions.append(btn('Hettich WingLine L · пробный шкаф',async()=>{
  try{
   const {showWingLine}=await import('./wingline-ui.mjs');
   if(form.open)showWingLine(app.uiAbort?.signal);
  }catch(e){feedback.textContent=e.message}
 }));
 body.append(intro,fields,actions,info,results);
 footer.append(feedback,btn('Проверить замены',()=>review()),apply);
 reset();form.append(head,body,footer);document.head.append(link);document.body.append(form);
 form.onclose=()=>{form.remove();link.remove()};
 app.uiAbort?.signal.addEventListener('abort',()=>{if(form.open)form.close()},{once:true});
 form.showModal();
}
