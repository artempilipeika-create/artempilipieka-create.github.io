'use strict';
// Presentation adapters only. Prices, catalogue identity, validation and gates remain server-owned.
const workspaceErrors={PERMISSION_DENIED:'Недостаточно прав для этого действия.',AUTH_REQUIRED:'Войдите в кабинет. Несохранённые поля остаются на странице.',BAZIS_RUN_REQUIRED:'Итоговый расчёт ещё не подтверждён производством.',BAZIS_CALIBRATION_REQUIRED:'Производственная проверка пока недоступна.',APPROVED_FINAL_REQUIRED:'Нужен согласованный итоговый расчёт.',DRAFT_REQUIRED:'Редактирование этого черновика уже закрыто.',PARENT_REVISION_CONFLICT:'Редакция изменилась. Откройте актуальную версию; ваши поля не сброшены.',EXACT_RELEASED_ITEM_REQUIRED:'Выберите точный материал из закреплённого каталога.',CATALOGUE_NOT_PUBLISHED:'Каталог пока не опубликован. Попробуйте позже.',TEMPLATE_OR_SHEET_MISMATCH:'Лист или заголовки не совпали с шаблоном. Проверьте настройки импорта.',INVALID_OR_UNSAFE_XLSX:'Не удалось прочитать XLSX. Проверьте формат файла.',STAFF_NOT_FOUND:'Сотрудник не найден.',SUBMITTED_REQUIRED:'В проверку можно взять только отправленный заказ.',
 PROFILE_VERSION_CONFLICT:'Тарифы уже изменились. Откройте раздел заново перед сохранением.',
 CUSTOMER_NOT_FOUND:'Учётная запись недоступна. Обновите список пользователей.',
 CUSTOMER_EMAIL_IN_USE:'Этот email уже используется другой учётной записью. Освободите адрес перед восстановлением.',
 COMMERCIAL_CUT_ACCESS_REQUIRED:'Доступ к коммерческому распилу выдаёт администратор.',
 EXCEL_EXPORT_ACCESS_REQUIRED:'Экспорт Excel недоступен для этого аккаунта.',
 CUT_EXPORT_DETAILS_INVALID:'Проверьте материал, размеры, текстуру и назначение кромок перед выгрузкой.',
 CUT_REVIEW_UNAVAILABLE:'Статус заявки уже изменился. Откройте её заново.',
 PROJECT_3D_VERSION_CONFLICT:'Проект изменился. Обновите список проектов.',
 PROJECT_PRODUCTION_QUOTE_CHANGED:'Стоимость изменилась. Проверьте новый расчёт перед отправкой.',
 CONSTRUCTOR_ORDER_REQUIRED:'Откройте сохранённый 3D-проект и подготовьте заявку заново.',
 CONSTRUCTOR_SUPPLY_REQUIRED:'Выберите, кто комплектует заявку фурнитурой.',
 CONSTRUCTOR_DOCUMENT_UNAVAILABLE:'Файл проекта ещё не готов или недоступен.',
 EXCHANGE_RATES_UNAVAILABLE:'Курс валют пока недоступен. Повторите расчёт или выберите другую валюту.'};
let registrationMode=location.pathname.startsWith('/register');
function authMode(){
 $('registration-language').hidden=!registrationMode;
 $('registration-currency').hidden=!registrationMode;
 $('register-currency').disabled=!registrationMode;
 globalThis.MF_I18N?.options($('register-language'));
 $('auth-submit').textContent=registrationMode?'Создать аккаунт':'Войти';
 $('form-title').textContent=registrationMode?'Регистрация':'Войти в кабинет';
 $('register').textContent=registrationMode?'У меня есть аккаунт':'Зарегистрироваться';
 $('password').autocomplete=registrationMode?'new-password':'current-password';
 $('password').minLength=registrationMode?12:1;
 $('password-hint').textContent=registrationMode?'После регистрации мы отправим на email письмо со ссылкой подтверждения. Пароль — от 12 символов.':'Вход доступен только после подтверждения email.';
}
function link(text,href,cls){const a=node('a',text,cls);a.href=href;return a;}
function field(label,name,type='text',val='',required=false){const l=node('label',label),i=node(type==='textarea'?'textarea':'input');i.name=name;i.id='f-'+crypto.randomUUID();l.htmlFor=i.id;if(type!=='textarea')i.type=type;i.value=val??'';i.required=required;i.maxLength=type==='textarea'?4000:200;l.append(i);return [l,i];}
function selectField(label,name,options,val){const l=node('label',label),s=node('select');s.name=name;s.setAttribute('aria-label',label);s.id='s-'+crypto.randomUUID();l.htmlFor=s.id;for(const [v,t]of options){const o=node('option',t);o.value=v;s.append(o);}if(val!==undefined)s.value=val;l.append(s);return[l,s];}
function heading(text,note){content.replaceChildren(node('p','Martin Forest / Рабочее пространство','eyebrow'),node('h1',text));if(note)content.append(node('p',note,'muted'));document.title=text+' | Martin Forest';}
function confirmAction(title,description){return new Promise(resolve=>{const d=node('dialog'),h=node('h2',title),p=node('p',description),actions=node('div',undefined,'actions');const yes=node('button','Подтвердить'),no=node('button','Отмена','secondary');actions.append(no,yes);d.append(h,p,actions);d.setAttribute('aria-label',title);let done=false;function close(v){if(done)return;done=true;d.close();d.remove();resolve(v);}yes.onclick=()=>close(true);no.onclick=()=>close(false);d.oncancel=e=>{e.preventDefault();close(false);};document.body.append(d);d.showModal();no.focus();});}
async function workspaceStart(){
 const path=location.pathname;
 if(path==='/constructor.html'){heading('3D-конструктор','Отдельный рабочий инструмент');content.append(node('p','В этой версии кабинета подключение проектов и подписки 3D ещё не завершено. Доступ к рабочему инструменту временно закрыт.','notice'),link('Подготовить деталировку','/order/','button'));return;}
 if(path==='/staff'||path==='/admin.html'){await staffHome();return;}
 if(path==='/commercial-cut'){await commercialCut();return;}
 if(path==='/editor'||path==='/order.html'){await editorStart();return;}
 if(!currentUser.roles.includes('client')){await staffHome();return;}
 if(location.hash==='#constructor-access'){await customerProjects();return;}
 if(location.hash&&/^[0-9a-f-]{36}$/.test(location.hash.slice(1)))await detail(location.hash.slice(1));else await list();
}
const statusLabels={draft:'Черновик',submitted:'Передан на обработку',review:'На проверке',awaiting_approval:'Ожидает согласования',approved:'Согласован',production:'В производстве',in_production:'В производстве',ready:'Готов к выдаче',issued:'Выдан',completed:'Завершён',cancelled:'Отменён'};
let editorOrder=null,manualRows=[],catalogueRelease=null,dirty=false,importId=null,activeRow=null,revisionComment='',cutOrderName='';
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
async function editorStart(){
 const id=new URLSearchParams(location.search).get('order');
 if(id){await openEditor(id);return;}
 history.replaceState(null,'','/commercial-cut');await commercialCut();
}
async function commercialCut(){
 if(!currentUser.capabilities.commercial_cut){heading('Коммерческий распил');content.append(node('p',workspaceErrors.COMMERCIAL_CUT_ACCESS_REQUIRED,'notice'));return;}
 if(new URLSearchParams(location.search).get('view')==='prices'){await cutPriceList();return;}
 resetEditor({commercial_cut:true,preparation_mode:'self_prepared',workflow_status:'draft',active_revision_id:null});
 await prepareDetails();await editorView();
}
async function saveCutOrderName(){
 if(!editorOrder.commercial_cut||editorOrder.workflow_status!=='draft')return;
 const name=cutOrderName.trim()||'Коммерческий распил';
 const body={business_name:name,preparation_mode:'self_prepared',commercial_cut:true};
 if(!editorOrder.order_id){
  Object.assign(editorOrder,await api('/orders','POST',body));
  history.replaceState(null,'','/editor?order='+encodeURIComponent(editorOrder.order_id));
 }else if(name!==editorOrder.business_name){
  Object.assign(editorOrder,await api('/orders/'+editorOrder.order_id+'/draft','PATCH',body,{'If-Match':String(editorOrder.optimistic_lock_version)}));
 }
}

async function cutPriceList(){
 heading('Прайс на материалы');
 const form=node('form',undefined,'panel'),[label,search]=field('Декор или артикул','q','search');
 const result=node('div'),paging=node('div',undefined,'actions');form.append(label,node('button','Найти'));
 content.append(link('К коммерческому распилу','/commercial-cut','button secondary'),form,result,paging);
 async function read(offset=0){
  const page=await api('/commercial-cut/materials?q='+encodeURIComponent(search.value.trim())+'&offset='+offset);
  const money=n=>n==null?'Уточняется':Number(n).toLocaleString('ru-BY',{minimumFractionDigits:2,maximumFractionDigits:2});
  result.replaceChildren(page.items.length?table(['Материал','Артикул','Толщина, мм','Формат, мм','BYN / лист','BYN / м²'],
   page.items.map(m=>[m.name,m.article,m.thickness,m.length+' × '+m.width,money(m.per_sheet),money(m.per_m2)])):
   node('p','Материалы не найдены.','muted'));
  paging.replaceChildren();if(offset)paging.append(button('Назад',()=>read(Math.max(0,offset-40)),true));
  if(offset+page.items.length<page.total)paging.append(button('Далее',()=>read(offset+page.items.length),true));
 }
 form.onsubmit=e=>{e.preventDefault();run(()=>read());};await read();
}

async function downloadCutSheet(custom=false){
 const columns=custom?await cutExcelColumns():[];
 if(!columns)return;
 if(dirty||!editorOrder.active_revision_id)await saveRevision(false);
 const query=new URLSearchParams();for(const column of columns)query.append('columns',column);
 const url='/api/v2/orders/'+encodeURIComponent(editorOrder.order_id)+'/commercial-cut.xlsx'+(columns.length?'?'+query:'');
 await downloadExcel(url);
}

function cutExcelColumns(){return new Promise(resolve=>{
 const fields=[['material','Материал'],['position','№'],['name','Наименование'],['length','Длина (Х)'],['width','Ширина (У)'],
  ['qty','Кол-во'],['X1','Х1'],['X2','Х2'],['Y1','Y1'],['Y2','Y2'],['note','Примечание']].map(([key,title])=>({key,title,checked:true}));
 const dialog=node('dialog'),form=node('form'),list=node('ol',undefined,'cut-excel-columns');
 dialog.setAttribute('aria-label','Порядок колонок Excel');
 const download=node('button','Скачать Excel'),cancel=node('button','Отмена','secondary');cancel.type='button';
 function draw(){
  list.replaceChildren();download.disabled=!fields.some(f=>f.checked);
  fields.forEach((f,i)=>{
   const row=node('li'),label=node('label',f.title),c=node('input');c.type='checkbox';c.checked=f.checked;
   c.onchange=()=>{f.checked=c.checked;download.disabled=!fields.some(field=>field.checked);};label.prepend(c);row.append(label);
   for(const [delta,text]of [[-1,'Выше'],[1,'Ниже']]){
    const move=node('button',text,'secondary');move.type='button';move.disabled=!fields[i+delta];
    move.setAttribute('aria-label',text+' — '+f.title);
    move.onclick=()=>{[fields[i],fields[i+delta]]=[fields[i+delta],fields[i]];draw();};row.append(move);
   }
   list.append(row);
  });
 }
 let result=null;cancel.onclick=()=>dialog.close();form.onsubmit=e=>{e.preventDefault();result=fields.filter(f=>f.checked).map(f=>f.key);dialog.close();};
 dialog.addEventListener('close',()=>{dialog.remove();resolve(result);},{once:true});
 form.append(node('h2','Порядок колонок Excel'),list,download,cancel);dialog.append(form);document.body.append(dialog);draw();dialog.showModal();
});}

let catalogueMaterials=[],catalogueEdges=[],managerEditing=false;
const sideNames=['L1','L2','W1','W2'];
const grainNames={unknown:'Уточнить текстуру',length:'По длине',width:'По ширине',none:'Без текстуры'};
const edgeGlues=[['eva','EVA'],['pur','PUR']];
function blankDetail(){return {detail_id:crypto.randomUUID(),edge_adhesive:'eva',name:'',comments:'',length:'',width:'',qty:1,variant_id:null,materialLabel:'Материал не выбран',supply_source:'company',rotation:false,grain:'unknown',route:'solid',glue_backing:null,packaging:false,edges:{},...(editorOrder?.commercial_cut?{size_basis:'blank'}:{})};}
function edgeForRoute(material,route,preferred){
 const finished=MFEntry.finishedEdgeMaterial(material,route);
 if(preferred&&(route!=='glued_18_18'||MFEntry.compatible(finished,catalogueEdges.find(e=>e.edge_id===preferred)||{})))return preferred;
 return MFEntry.edgeDefault(finished,catalogueEdges);
}
function materialLabel(m){return m?[m.manufacturer,m.raw_description||m.name,m.article,m.structure,m.thickness?m.thickness+' мм':'',m.length&&m.width?m.length+' × '+m.width+' мм':''].filter(Boolean).join(' · '):'Материал не выбран';}
function edgeLabel(e){return e?[e.article,e.name,e.width&&e.thickness?e.width+' × '+e.thickness+' мм':''].filter(Boolean).join(' · '):'Без кромки';}
function backingFromRevision(b){if(!b)return null;return {draft_row_id:b.draft_row_id||null,resolution_reason:b.resolution_reason||null,variant_id:b.material?.variant_id||null,materialLabel:materialLabel(b.material),custom_customer:b.customer_material_key?{key:b.customer_material_key,article:b.material.article||'',manufacturer:b.material.manufacturer||'',name:b.material.name,thickness:b.material.thickness,length:b.material.length,width:b.material.width,reason:b.material.reason}:null,supply_source:b.supply_source||'company',provided_sheets:b.provided_sheets,customer_reason:b.customer_reason};}
function fromRevision(d){
 const sides=editorOrder.commercial_cut?Object.keys(d.edges):sideNames;
 const edges=Object.fromEntries(sides.map(side=>{
  const assignment=d.edges[side];
  return [side,{edge_id:assignment?.edge?.board_colour?null:assignment?.edge?.edge_id||null,
   supply_source:assignment?.supply_source||'company',unresolved:assignment?.state==='unresolved',
   selection_mode:assignment?.selection_mode||'manual'}];
 }));
 return {...blankDetail(),detail_id:d.detail_id,edge_adhesive:d.edge_adhesive||'eva',name:d.name||'',comments:d.comments||'',...(d.draft_row_id?{draft_row_id:d.draft_row_id,resolution_reason:d.resolution_reason||'Подтверждение деталировки в таблице'}:{}),length:d.length,width:d.width,qty:d.qty,...(d.size_basis?{size_basis:d.size_basis}:{}),variant_id:d.material?.variant_id||null,materialLabel:materialLabel(d.material),custom_customer:d.customer_material_key?{key:d.customer_material_key,article:d.material.article||'',manufacturer:d.material.manufacturer||'',name:d.material.name,thickness:d.material.thickness,length:d.material.length,width:d.material.width,reason:d.material.reason}:null,supply_source:d.supply_source,provided_sheets:d.provided_sheets,customer_reason:d.customer_reason,rotation:d.rotation,grain:d.grain,route:d.route,glue_backing:backingFromRevision(d.glue_backing),packaging:d.packaging,edges};
}
function importedEdging(comments,defaultGlue='eva'){
 const notes=String(comments||'').split('·').map(s=>s.trim());
 const label=notes.find(s=>/^Клей (PUR|EVA)$/i.test(s));
 return label?{edge_adhesive:label.split(' ')[1].toLowerCase(),comments:notes.filter(s=>s!==label).join(' · ')}:
  {edge_adhesive:defaultGlue,comments:String(comments||'')};
}
function fromImported(r){
 const s=r.snapshot,v=s.values||{},custom=s.resolution?.status==='custom_customer'?s.resolution.customer_material:null,m=custom||s.resolution?.selected;
 const customer=custom?{variant_id:null,custom_customer:{key:custom.key||r.draft_row_id,name:custom.name,article:custom.article||'',manufacturer:custom.manufacturer||'',thickness:custom.thickness,length:custom.length,width:custom.width,reason:custom.reason||s.resolution.reason},supply_source:'customer',provided_sheets:custom.provided_sheets,customer_reason:custom.reason||s.resolution.reason}:{};
 const glueText=[v.name,v.comments,v.row_type].filter(Boolean).join(' ');
 const cut=editorOrder?.commercial_cut,route=MFEntry.glueHint({_sourceGlueText:glueText})?'glued_18_18':'solid';
 const defaultEdge=cut?edgeForRoute(m,route):null;
 const edges=Object.fromEntries(sideNames.map(side=>{
  const e=s.edges?.[side]||{};
  if(cut&&!e.conflict&&e.mark==='present'&&e.raw_sku==null&&e.mode!=='manual_override'){
   return [side,MFEntry.autoEdge(null,e.edge_id?edgeForRoute(m,route,e.edge_id):defaultEdge,!!m)];
  }
  return [side,{edge_id:e.edge_id||null,supply_source:'company',unresolved:e.mark!=='none'&&!e.confirmed&&e.mode!=='manual_override',selection_mode:e.selection_mode||'manual'}];
 }));
 return {...blankDetail(),detail_id:r.draft_row_id,...importedEdging(v.comments,v.edge_adhesive),draft_row_id:r.draft_row_id,resolution_reason:'Подтверждение импортированной строки в таблице',name:String(v.name||''),length:v.length??'',width:v.width??'',qty:v.qty??'',...(cut?{size_basis:v.size_basis||'finished'}:{}),variant_id:m?.variant_id||null,materialLabel:materialLabel(m),grain:grainNames[v.texture]?v.texture:'unknown',rotation:v.rotation===true,route,...customer,
  edges,_source:'Excel: '+s.sheet+', строка '+s.row,_sourceRow:s.row,_sourcePosition:v.position??'',_sourceGlueText:glueText,_errors:(s.errors||[]).filter(e=>!sideNames.includes(e.field)||edges[e.field]?.unresolved),_materialSource:String(v.article||v.material||'Материал не указан')};
}
async function loadCatalogue(){
 catalogueMaterials=[];catalogueEdges=[];
 for(const [kind,target]of [['materials',catalogueMaterials],['edges',catalogueEdges]]){
  let offset=0;while(true){const r=await api('/catalogue/'+kind+'?limit=250&offset='+offset+(catalogueRelease?'&release='+encodeURIComponent(catalogueRelease):''));catalogueRelease=catalogueRelease||r.catalogue_release;target.push(...r.items);offset+=r.items.length;if(offset>=r.total||!r.items.length)break;}
 }
}
function resetEditor(order){
 editorOrder=order;manualRows=[];catalogueRelease=null;revisionComment='';dirty=false;managerEditing=false;
 cutOrderName=order.business_name||'';activeMaterialDetail=null;checkingCutRows=false;groupEdgeDefaults.clear();
 clearTimeout(cutEstimateTimer);cutEstimateVersion++;savedCutCalculation=null;
}
async function prepareDetails(){
 try{await loadCatalogue();}catch(e){if(e.code!=='CATALOGUE_NOT_PUBLISHED')throw e;catalogueMaterials=[];catalogueEdges=[];}
 manualRows=MFEntry.recognizeGlueRows(manualRows,catalogueMaterials);
 if(!manualRows.length)manualRows.push(blankDetail());
}
async function openEditor(id){
 resetEditor(await api('/orders/'+encodeURIComponent(id)));
 if(!currentUser.roles.some(r=>['client','manager','admin'].includes(r))){heading('Доступ ограничен');return;}
 if(editorOrder.active_revision_id){const r=await api('/orders/'+id+'/revisions/'+editorOrder.active_revision_id);catalogueRelease=r.catalogue_release_id;manualRows=r.details.map(fromRevision);revisionComment=r.comment||'';editorOrder.hardware_pdf_url=r.hardware_pdf_url;editorOrder.active_revision_lifecycle=r.lifecycle;}
 const draft=await api('/orders/'+id+'/draft/rows');editorOrder.optimistic_lock_version=draft.optimistic_lock_version;
 for(const r of draft.rows){if(!r.excluded_reason&&!manualRows.some(d=>d.draft_row_id===r.draft_row_id||d.glue_backing?.draft_row_id===r.draft_row_id))manualRows.push(fromImported(r));}
 if(editorOrder.preparation_mode==='self_prepared'||!currentUser.roles.includes('client'))await prepareDetails();
 else manualRows=MFEntry.recognizeGlueRows(manualRows,catalogueMaterials);
 await editorView();
}
async function sourceList(parent){
 const sources=await api('/orders/'+editorOrder.order_id+'/sources');
 if(sources.items.length){const list=node('ul');for(const f of sources.items){const li=node('li');li.append(link(f.name,f.download_url));list.append(li);}parent.append(list);}
 return sources.items;
}
async function managerPreparation(){
 const form=node('form',undefined,'panel'),[fl,file]=field('Прикрепить Excel','source','file');file.accept='.xlsx,.xls';
 const [cl,comment]=field('Комментарий менеджеру (необязательно)','comment','textarea');comment.maxLength=2000;
 form.append(node('p','Прикрепите файл с деталировкой. Менеджер проверит материалы и подготовит предварительный расчёт.'),fl,cl);
 const sources=await sourceList(form),send=node('button','Передать менеджеру');form.append(send);content.append(form);
 let uploaded=sources.length>0;const key=crypto.randomUUID();
 form.onsubmit=e=>{e.preventDefault();run(async()=>{
  if(file.files[0]){await api('/orders/'+editorOrder.order_id+'/source','POST',await filePayload(file.files[0]));uploaded=true;file.value='';}
  if(!uploaded)throw new Error('Прикрепите Excel с деталировкой.');
  const fresh=await api('/orders/'+editorOrder.order_id);
  await api('/orders/'+editorOrder.order_id+'/submit','POST',{comment:comment.value.trim()||'Прошу менеджера подготовить деталировку и предварительный расчёт по приложенному Excel.'},{'If-Match':String(fresh.optimistic_lock_version),'Idempotency-Key':key});
  dirty=false;await openEditor(editorOrder.order_id);message('Заявка и исходный Excel переданы менеджеру.');
 });};
}
const hardwareSupplyNames={martin_forest:'С фурнитурой — комплектует Martin Forest',partner:'Без фурнитуры — комплектует партнёр'};
function constructorSupply(){
 return new Promise(resolve=>{
  const d=node('dialog'),form=node('form'),title=node('h2','Комплектация заявки');
  title.id='hardware-supply-title';d.setAttribute('aria-labelledby',title.id);
  const [label,choice]=selectField('Фурнитура','hardware_supply',[
   ['','Выберите комплектацию'],...Object.entries(hardwareSupplyNames)
  ],'');
  choice.required=true;
  const [noteLabel,note]=field('Примечание по фурнитуре','hardware_note','textarea');
  note.maxLength=500;
  const cancel=node('button','Отмена','secondary');
  cancel.type='button';cancel.onclick=()=>d.close();
  form.append(title,label,noteLabel,node('button','Отправить в работу'),cancel);
  let selected=null;
  form.onsubmit=event=>{event.preventDefault();selected={hardware_supply:choice.value,hardware_note:note.value.trim()};d.close();};
  d.addEventListener('close',()=>{d.remove();resolve(selected);},{once:true});
  d.append(form);document.body.append(d);d.showModal();
 });
}
function constructorSubmitButton(){
 let key, lastBody;
 return button('Отправить в работу',async()=>{
  const supply=await constructorSupply();
  if(!supply)return;
  if(dirty)await saveRevision(false);
  const id=editorOrder.order_id;
  const body={revision_id:editorOrder.active_revision_id,comment:revisionComment,...supply};
  const signature=JSON.stringify(body);
  if(lastBody!==signature){key=crypto.randomUUID();lastBody=signature;}
  await api('/orders/'+encodeURIComponent(id)+'/submit-constructor','POST',body,
   {'If-Match':String(editorOrder.optimistic_lock_version),'Idempotency-Key':key});
  dirty=false;await openEditor(id);message('3D-заявка передана в Martin Forest.');
 });
}
async function editorView(){
 heading(editorOrder.business_name||(editorOrder.commercial_cut?'Коммерческий распил':'Деталировка'));
 if(editorOrder.order_id){
  const status=((editorOrder.commercial_cut||editorOrder.project_production_route)?cutReviewLabel(editorOrder):null)
    ||statusLabels[editorOrder.workflow_status]||'В обработке';
  content.append(node('p',[editorOrder.number,status].filter(Boolean).join(' · '),'badge'));
  if(editorOrder.cut_return_reason)content.append(node('p',editorOrder.cut_return_reason,'notice'));
 }
 if(editorOrder.hardware_pdf_url)content.append(link('Фурнитура по модулям · PDF',editorOrder.hardware_pdf_url,'button secondary'));
 const bar=node('div',undefined,'toolbar');bar.append(link(currentUser.roles.includes('client')?'Мои заказы':'Рабочая очередь',currentUser.roles.includes('client')?'/account':'/staff','button secondary'));content.append(bar);
 const client=currentUser.roles.includes('client');
 const constructorDraft=editorOrder.workflow_status==='draft'&&editorOrder.constructor_handoff==='draft'&&currentUser.capabilities.constructor_edit&&
  (currentUser.capabilities.commercial_cut??currentUser.capabilities.draft_create);
 if(constructorDraft)bar.append(constructorSubmitButton());
 // Surface the immutable designer handoff immediately on opening the order,
 // rather than burying it after the detail grid or silently discarding it.
 if(!client&&revisionComment.includes('ЗАДАНИЕ КОНСТРУКТОРУ')){
  const brief=node('section',undefined,'panel'),preview=node('pre',revisionComment,'mf-order-production-brief');
  preview.style.whiteSpace='pre-wrap';preview.style.overflowWrap='anywhere';
  preview.style.fontFamily='inherit';preview.style.fontSize='13px';preview.style.lineHeight='1.55';
  brief.append(node('h2','Задание конструктора'),preview);content.append(brief);
 }
 if(editorOrder.preparation_mode==='manager_assisted'&&(client||(!editorOrder.active_revision_id&&!managerEditing))){
  if(constructorDraft){content.append(node('p','К заявке приложим сохранённую версию 3D-проекта.','muted'));return;}
  if(editorOrder.workflow_status==='draft'){await managerPreparation();if(!client)content.append(button('Заполнить деталировку',()=>{managerEditing=true;return editorView();},true));}else{content.append(node('p','Заявка у менеджера. После проверки он отправит вам предварительный расчёт.'));await sourceList(content);}
  return;
 }
 const editingAllowed=editorOrder.workflow_status==='draft'||(!editorOrder.commercial_cut&&!client);
 const importButton=button('Загрузить Excel',importForm,true);importButton.disabled=!editingAllowed;bar.append(importButton);
 if(editorOrder.commercial_cut&&(!editorOrder.project_production_route||!client||currentUser.capabilities.constructor_excel_export)){
  const extras=node('details',undefined,'cut-extras'),tools=node('div',undefined,'actions');
  extras.append(node('summary','Excel и материалы'),tools);
  tools.append(button('Скачать наш Excel',()=>downloadCutSheet(),true),button('Другой порядок колонок',()=>downloadCutSheet(true),true));
  const priceLink=link('Прайс на материалы','/commercial-cut?view=prices','button secondary');priceLink.target='_blank';priceLink.rel='noopener';
  tools.append(priceLink);content.append(extras);
  if(editorOrder.workflow_status==='draft'){
   const [label,name]=field('Название заказа','business_name','text',cutOrderName);label.classList.add('cut-order-name');
   name.placeholder='Коммерческий распил';name.oninput=()=>{cutOrderName=name.value;dirty=true;};content.append(label);
   content.append(cutEstimatePanel());
  }
 }
 content.append(node('p',editorOrder.commercial_cut?'Размеры в миллиметрах. Для каждой детали указан тип размера. Х1 и Х2 — стороны по длине, Y1 и Y2 — по ширине.':
  'Готовые размеры в миллиметрах. L1 и L2 — стороны по длине, W1 и W2 — по ширине.','muted'));
 if(!catalogueMaterials.length)content.append(node('p','Каталог материалов пока недоступен.','notice'));
 renderManual();
 if(!editorOrder.commercial_cut){
  const actions=node('div',undefined,'actions');const add=button('+ Добавить деталь',()=>{addGroupDetail(manualRows.at(-1));});add.disabled=!editingAllowed;
  const save=button('Сохранить',()=>saveRevision(),true);save.disabled=!editingAllowed;
  const calc=button('Предварительный расчёт',async()=>{if(dirty||!editorOrder.active_revision_id)await saveRevision(false);const c=await api('/orders/'+editorOrder.order_id+'/calculations','POST',{revision_id:editorOrder.active_revision_id});await showCalculation(c.calculation_id);});calc.disabled=!editingAllowed;
  actions.append(add,save,calc);content.append(actions);
 }
 const [cl,ci]=field('Комментарий к заказу','revision_comment','textarea',revisionComment);content.append(cl);ci.disabled=!editingAllowed;ci.oninput=()=>{dirty=true;revisionComment=ci.value;};
 if(!client&&editorOrder.order_id){const sources=node('section',undefined,'panel');sources.append(node('h2','Исходные Excel'));await sourceList(sources);content.append(sources);await orderFiles(editorOrder.order_id);}
}
function normalSearch(v){return String(v||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/\s+/g,' ').trim();}
function customerMaterialDialog(row){return new Promise(resolve=>{
 const d=node('dialog',undefined,'customer-material-dialog'),form=node('form'),grid=node('div',undefined,'grid'),old=row.custom_customer||{},controls={};
 d.setAttribute('aria-label','Свой материал');form.append(node('h2','Свой материал'),node('p','Материал клиента для этой заявки. Укажите формат листа и толщину; менеджер проверит его перед производством.'),grid);
 for(const [key,label,type,value,required]of [['article','Артикул / свой код','text',old.article,false],['name','Название своего материала','text',old.name,true],['manufacturer','Производитель (необязательно)','text',old.manufacturer,false],['thickness','Толщина своего материала, мм','number',old.thickness,true],['length','Длина своего листа, мм','number',old.length,true],['width','Ширина своего листа, мм','number',old.width,true],['provided_sheets','Листов клиента, шт.','number',row.provided_sheets,true],['reason','Комментарий к своему материалу','text',old.reason||'Материал клиента для этой заявки',true]]){
  const [l,i]=field(label,key,type,value,required);if(type==='number'){i.min=key==='provided_sheets'?'1':'0.001';i.max=key==='provided_sheets'?'10000':'100000';i.step=key==='provided_sheets'?'1':'0.001';}if(key==='reason'){i.minLength=3;i.maxLength=1000;}grid.append(l);controls[key]=i;
 }
 const owned=node('label','Подтверждаю: это материал клиента','check-label'),check=node('input');check.type='checkbox';check.required=true;check.checked=!!row.custom_customer;owned.prepend(check);form.append(owned);
 const actions=node('div',undefined,'actions'),save=node('button','Использовать свой материал'),cancel=button('Отмена',()=>end(null),true);actions.append(save,cancel);form.append(actions);
 function end(v){d.close();d.remove();resolve(v);}
 form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;const c=Object.fromEntries(Object.entries(controls).map(([k,i])=>[k,i.value.trim()])),sheets=Number(c.provided_sheets);delete c.provided_sheets;c.key=old.key||crypto.randomUUID();end({variant_id:null,custom_customer:c,materialLabel:materialLabel(c)+' · материал клиента',supply_source:'customer',provided_sheets:sheets,customer_reason:c.reason});};
 d.oncancel=e=>{e.preventDefault();end(null);};d.append(form);document.body.append(d);d.showModal();controls.name.focus();
});}
function catalogSelect(r,index){
 const box=node('div',undefined,'material-cell'),q=node('input'),select=node('select'),info=node('small',r.materialLabel),results=node('div',undefined,'material-suggestions');
 const label=node('label','Поиск материала по артикулу или названию');q.id='material-search-'+crypto.randomUUID();label.htmlFor=q.id;
 q.type='search';q.placeholder='Например: 621 PO, дуб, Egger';q.autocomplete='off';q.setAttribute('aria-label','Поиск материала '+(index+1));select.setAttribute('aria-label','Материал '+(index+1));
 results.id='material-results-'+crypto.randomUUID();results.hidden=true;results.setAttribute('aria-label','Найденные материалы');q.setAttribute('aria-controls',results.id);q.setAttribute('aria-expanded','false');
 function hide(){results.hidden=true;q.setAttribute('aria-expanded','false');}
 function choose(m){select.value=m.variant_id;hide();select.onchange();}
 function suggest(){
  const found=MFEntry.materialMatches(catalogueMaterials,q.value);results.replaceChildren();results.hidden=false;q.setAttribute('aria-expanded','true');
  for(const m of found.slice(0,8)){const b=button(materialLabel(m),()=>choose(m),true);b.classList.add('material-suggestion');results.append(b);}
  if(!found.length)results.append(node('p','Материал не найден. Измените запрос или создайте свой материал для этой заявки.','muted'));
  if(found.length>8)results.append(node('small','Показано 8 из '+found.length+'. Уточните артикул, толщину или формат.'));
 }
 function options(){
  const found=MFEntry.materialMatches(catalogueMaterials,q.value);
  const selected=catalogueMaterials.find(m=>m.variant_id===r.variant_id);if(selected){const i=found.indexOf(selected);if(i>=0)found.splice(i,1);found.unshift(selected);}
  select.replaceChildren();const empty=node('option',r.custom_customer?r.materialLabel:'Выберите материал');empty.value='';select.append(empty);
  for(const m of found.slice(0,50)){const o=node('option',materialLabel(m));o.value=m.variant_id;select.append(o);}select.value=r.variant_id||'';
 }
 q.oninput=()=>{options();suggest();};q.onfocus=()=>{if(q.value.trim())suggest();};
 q.onkeydown=e=>{if(e.key==='Escape'){hide();return;}if(e.key==='ArrowDown'){e.preventDefault();if(results.hidden)suggest();results.querySelector('button')?.focus();}else if(e.key==='Enter'&&!results.hidden){e.preventDefault();results.querySelector('button')?.click();}};
 results.onkeydown=e=>{const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){q.focus();hide();}else if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length]?.focus();}};
 box.onfocusout=e=>{if(!box.contains(e.relatedTarget))hide();};
 select.onchange=()=>{const m=catalogueMaterials.find(x=>x.variant_id===select.value);if(r.custom_customer){r.supply_source='company';delete r.provided_sheets;delete r.customer_reason;}r.variant_id=m?.variant_id||null;r.materialLabel=materialLabel(m);r.custom_customer=null;if(m?.grain&&grainNames[m.grain])r.grain=m.grain;else if(m?.texture===false)r.grain='none';info.textContent=r.materialLabel;hide();dirty=true;box.onMaterialChange?.();};
 const own=button(r.custom_customer?'Изменить свой материал':'+ Свой материал',async()=>{const value=await customerMaterialDialog(r);if(!value)return;Object.assign(r,value);info.textContent=r.materialLabel;options();hide();own.textContent='Изменить свой материал';dirty=true;box.onMaterialChange?.();},true);own.classList.add('custom-material-button');
 const ownHint=node('p','Не нашли нужный материал в каталоге? «+ Свой материал» создаёт материал клиента только для этой заявки.','muted');
 options();box.append(label,q,results,select,info,own,ownHint);return box;
}
function groupEdgePicker(material,selected,index,onChange){
 const box=node('div',undefined,'group-edge-picker'),matches=MFEntry.edgeCandidates(material,catalogueEdges),items=catalogueEdges.filter(e=>MFEntry.compatible(material,e)),current=catalogueEdges.find(e=>e.edge_id===selected);
 if(current&&!items.includes(current))items.unshift(current);
 const colour=editorOrder.commercial_cut&&!!material;
 const [el,select]=selectField('Кромка AUTO материала '+index,'group_edge',[['',colour?'В цвет плиты':'Выберите кромку'],...[...matches,...items.filter(e=>!matches.includes(e))].map(e=>[e.edge_id,edgeLabel(e)])],selected||'');
 const legacyMatches=MFEntry.legacyEdgeCandidates(material,catalogueEdges);
 const legacySelected=selected&&legacyMatches.some(e=>e.edge_id===selected);
 const info=node('p',selected?'AUTO: '+edgeLabel(current)+(legacySelected?' · подбор из сохранённых связок v9':''):colour?'В цвет плиты':matches.length?'AUTO-кромка найдена. При необходимости выберите другой вариант.':'Автоподбор не найден. Подберите кромку из базы.','edge-auto-status');
 if(selected&&!MFEntry.compatible(material,current||{}))info.textContent+=' · Проверьте ширину кромки для нового материала.';
 const list=node('div',undefined,'edge-suggestions'),[sl,search]=field('Подбор кромки '+index,'edge_search','search');search.placeholder='Артикул, декор или размер';
 function show(){const query=MFEntry.key(search.value),found=query?items.filter(e=>MFEntry.key([edgeLabel(e),e.designation].join(' ')).includes(query)):matches;list.replaceChildren();for(const e of found.slice(0,8)){const b=button(edgeLabel(e),()=>{select.value=e.edge_id;select.onchange();},true);b.classList.add('edge-suggestion');b.setAttribute('aria-pressed',String(e.edge_id===selected));list.append(b);}if(query&&!found.length)list.append(node('p','Нет подходящей кромки. Проверьте артикул и толщину материала.','muted'));}
 select.onchange=()=>onChange(select.value||null);search.oninput=show;show();box.append(node('strong','Подбор кромки'),info,list,sl,el);
 if(matches.length>1)box.append(node('small','Автовыбор: ближайшая подходящая ширина, затем толщина кромки ближе к 1 мм. Размер можно изменить.'));
 return box;
}
function edgeChooser(e,label,onChange,autoId=undefined,allowColour=false){
 const box=node('div',undefined,'edge-cell'),search=node('input');search.type='search';search.placeholder='Найти кромку';search.setAttribute('aria-label','Поиск кромки '+label);
 const [el,select]=selectField(label,'edge',[],undefined);el.classList.add('sr-label');
 let chosen=e.selection_mode==='auto'&&autoId!==undefined?'__auto__':e.unresolved?'?':e.edge_id||'';
 function options(){
  const terms=normalSearch(search.value).split(' ').filter(Boolean),items=catalogueEdges.filter(x=>terms.every(t=>normalSearch(edgeLabel(x)).includes(t))||search.value.trim()&&MFEntry.key(x.article).includes(MFEntry.key(search.value))).slice(0,50);
  const current=catalogueEdges.find(x=>x.edge_id===(chosen==='__auto__'?autoId:chosen));if(current&&!items.includes(current))items.unshift(current);
  const auto=autoId===undefined?[]:[['__auto__',autoId?'AUTO · '+edgeLabel(catalogueEdges.find(x=>x.edge_id===autoId)):allowColour?'В цвет плиты':'AUTO · выберите кромку материала']];
  select.replaceChildren();for(const [v,t]of [['?','Выберите кромку'],['','Без кромки'],...auto,...items.map(x=>[x.edge_id,edgeLabel(x)])]){const o=node('option',t);o.value=v;select.append(o);}select.value=chosen;select.title=select.selectedOptions[0]?.textContent||'';
 }
 const mark=node('label','Оклеить','edge-mark'),check=node('input');check.type='checkbox';check.setAttribute('aria-label','Оклеить '+label);check.checked=!!e.edge_id||e.selection_mode==='auto';mark.prepend(check);
 check.onchange=()=>{chosen=check.checked?'__auto__':'';options();onChange(check.checked?MFEntry.autoEdge(null,autoId,allowColour):{edge_id:null,supply_source:'company',selection_mode:'manual',unresolved:false});};
 search.oninput=options;select.onchange=()=>{
  chosen=select.value;select.title=select.selectedOptions[0]?.textContent||'';
  check.checked=chosen==='__auto__'||!!chosen&&chosen!=='?';
  onChange(chosen==='__auto__'?MFEntry.autoEdge(null,autoId,allowColour):{edge_id:chosen&&chosen!=='?'?chosen:null,supply_source:e.supply_source||'company',unresolved:chosen==='?',selection_mode:'manual'});
 };options();if(autoId!==undefined)box.append(mark);box.append(search,el);return {box,select};
}
let entryExpanded=false,activeMaterialDetail=null,checkingCutRows=false;
const groupEdgeDefaults=new Map();
function materialTabs(prefix,items,selected=0,onSelect){
 const list=node('div',undefined,'material-tabs');list.setAttribute('role','tablist');list.setAttribute('aria-label','Материалы');
 const tabs=items.map(({label,panel},index)=>{
  const tab=node('button',label,'secondary');tab.type='button';tab.id=prefix+'-tab-'+index;tab.title=label;
  panel.id=prefix+'-panel-'+index;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
  tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panel.id);tab.onclick=()=>activate(index);list.append(tab);
  return tab;
 });
 function activate(index){
  selected=index;
  tabs.forEach((tab,i)=>{const active=i===selected;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;items[i].panel.hidden=!active;});
  onSelect?.(selected);
 }
 list.onkeydown=event=>{
  const last=tabs.length-1;
  const target={ArrowLeft:selected?selected-1:last,ArrowRight:selected===last?0:selected+1,Home:0,End:last}[event.key];
  if(target===undefined)return;
  event.preventDefault();activate(target);tabs[target].focus();
 };
 activate(selected);return list;
}
function detailGroupKey(r){return r.custom_customer?'customer:'+r.custom_customer.key:r.variant_id?'material:'+r.variant_id+':'+r.supply_source:r._group||'source:'+(r._materialSource||'new');}
function glueBackingLabel(b){if(!b)return '';const m=b.variant_id?catalogueMaterials.find(x=>x.variant_id===b.variant_id):null;return m?materialLabel(m):(b.custom_customer?materialLabel(b.custom_customer)+' · материал клиента':b.materialLabel||'Материал подклейки');}
function groupedDetails(){
 const groups=new Map();manualRows.forEach((r,index)=>{const key=detailGroupKey(r);if(!groups.has(key))groups.set(key,{key,rows:[]});groups.get(key).rows.push({r,index});});return [...groups.values()];
}
function copyGroupMaterial(target,source){for(const k of ['variant_id','materialLabel','custom_customer','supply_source','provided_sheets','customer_reason','_group'])target[k]=structuredClone(source[k]);}
function newGroupDetail(source){
 const r=blankDetail();if(!source)return r;
 copyGroupMaterial(r,source);r.grain=source.grain;r.edge_adhesive=source.edge_adhesive||'eva';r.rotation=source.rotation;r.route=source.route;
 if(source._materialSource)r._materialSource=source._materialSource;
 if(source.size_basis)r.size_basis=source.size_basis;
 if(source.glue_backing){r.glue_backing=structuredClone(source.glue_backing);delete r.glue_backing.draft_row_id;delete r.glue_backing.resolution_reason;}
 return r;
}
function addGroupDetail(source){const r=newGroupDetail(source);manualRows.push(r);dirty=true;renderManual();document.querySelector('[data-detail-id="'+r.detail_id+'"] input')?.focus();}
function hasDetailInput(r){
 return !!(r.draft_row_id||r.length||r.width||r.name||r.comments||r.qty!==1||sideNames.some(s=>r.edges[s]?.edge_id||r.edges[s]?.unresolved||r.edges[s]?.selection_mode==='auto'));
}
function cutRowIssues(r){
 const problems=[];
 if(!r.variant_id&&!r.custom_customer)problems.push(['material','выберите материал']);
 for(const [field,label] of [['length','длину'],['width','ширину']]){
  const size=MFEntry.num(r[field]);if(!(size>0&&size<=100000))problems.push([field,'укажите '+label+' больше нуля и до 100 000 мм']);
 }
 if(!Number.isInteger(r.qty)||r.qty<1||r.qty>5000)problems.push(['qty','укажите целое количество от 1 до 5 000']);
 if(r.grain==='unknown'&&(r.variant_id||r.custom_customer))problems.push(['grain','укажите направление текстуры или выберите «Без текстуры»']);
 if(r.name.length>200)problems.push(['name','сократите название до 200 символов']);
 if(r.comments.length>1000)problems.push(['comments','сократите примечание до 1 000 символов']);
 for(const side of sideNames){
  const assignment=r.edges[side];
  if(assignment?.unresolved)problems.push([side,'уточните кромку '+side+(assignment.pastedMark?' «'+assignment.pastedMark.slice(0,40)+'»':'')]);
 }
 return problems;
}
function cutIssues(){
 return manualRows.flatMap((r,index)=>{
  if(!hasDetailInput(r))return [];
  const problems=cutRowIssues(r);return problems.length?[{id:r.detail_id,index,problems}]:[];
 });
}
function focusCutRow(id,field){
 const selector='[data-detail-id="'+CSS.escape(id)+'"]';
 if(!document.querySelector(selector)?.closest('[role="tabpanel"]:not([hidden])')||(field==='comments'&&!entryExpanded)){
  activeMaterialDetail=id;if(field==='comments')entryExpanded=true;renderManual();
 }
 requestAnimationFrame(()=>{
  const row=document.querySelector(selector);if(!row)return;
  const input=(field==='material'?row.closest('.material-group').querySelector('.material-cell select'):row.querySelector('[data-cut-field="'+field+'"]'))||row.querySelector('input');
  if(input){input.scrollIntoView({block:'center',inline:'nearest'});input.focus({preventScroll:true});}
 });
}
function refreshCutIssues(root=$('manual-rows')){
 const panel=root?.querySelector('.cut-issues');if(!panel)return;
 const issues=checkingCutRows?cutIssues():[],invalid=new Set(issues.map(issue=>issue.id));
 root.querySelectorAll('tr[data-detail-id]').forEach(row=>row.classList.toggle('invalid-row',invalid.has(row.dataset.detailId)));
 panel.hidden=!issues.length;if(panel.hidden)return;
 const list=node('ul');
 for(const {id,index,problems} of issues){
  const line=node('li'),jump=button('Строка '+(index+1),()=>focusCutRow(id,problems[0][0]),true);
  line.append(jump,node('span',problems.map(p=>p[1]).join(', ')));list.append(line);
 }
 panel.replaceChildren(node('h3','Проверьте строки деталировки'),list);
}
function renderManual(){
 const cut=editorOrder.commercial_cut,editable=editorOrder.workflow_status==='draft'||(!cut&&!currentUser.roles.includes('client'));
 const section=node('section',undefined,entryExpanded?'entry-expanded':'entry-compact');section.id='manual-rows';
 const tools=node('div',undefined,'toolbar'),view=button(entryExpanded?'Компактный вид':'Расширенный вид',()=>{entryExpanded=!entryExpanded;renderManual();},true);
 const add=button('+ Добавить материал',()=>{
  const r=blankDetail();r._group=crypto.randomUUID();manualRows.push(r);activeMaterialDetail=r.detail_id;dirty=true;renderManual();
  if(cut)$('manual-rows').querySelector('[role="tabpanel"]:not([hidden]) input[type="search"]')?.focus();
 },true);
 add.disabled=!editable;view.disabled=!editable&&!cut;
 tools.append(node('h2','Материалы и детали'),view);section.append(tools);
 if(cut){const issues=node('section',undefined,'cut-issues');issues.hidden=true;section.append(issues);}
 const groups=groupedDetails();
 function populate(panel,group,index){
  panel.append(renderMaterialGroup(group,index));
  if(!editable)panel.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
 }
 if(cut&&groups.length){
  const active=Math.max(0,groups.findIndex(group=>group.rows.some(({r})=>r.detail_id===activeMaterialDetail)));
  const items=groups.map((group,index)=>{
   const first=group.rows[0].r,m=catalogueMaterials.find(x=>x.variant_id===first.variant_id);
   const label=first.custom_customer?.name||m?.name||first._materialSource||'Материал '+(index+1);
   return {label:m?.article&&!label.includes(m.article)?label+' · '+m.article:label,panel:node('div')};
  });
  const switcher=node('div',undefined,'material-switcher');section.append(switcher,...items.map(item=>item.panel));
  const tabs=materialTabs('cut-material',items,active,index=>{
   activeMaterialDetail=groups[index].rows[0].r.detail_id;
   const panel=items[index].panel;if(!panel.firstChild)populate(panel,groups[index],index);
   refreshCutIssues(section);
  });
  switcher.append(tabs,add);
 }else{
  tools.append(add);groups.forEach((group,index)=>populate(section,group,index));
 }
 const old=$('manual-rows');if(old)old.replaceWith(section);else content.append(section);
 if(cut){
  section.addEventListener('input',event=>{
   if(event.target.matches('input:not([type="checkbox"],[type="search"])'))scheduleCutEstimate();
  });
  section.addEventListener('change',event=>{
   if(event.target.matches('select,input[type="checkbox"]'))scheduleCutEstimate();
  });
  scheduleCutEstimate();
 }
}
function renderMaterialGroup(group,gi){
  const first=group.rows[0].r,firstIndex=group.rows[0].index,m=first.custom_customer?{...first.custom_customer,family:'customer'}:catalogueMaterials.find(x=>x.variant_id===first.variant_id);
  const cut=editorOrder.commercial_cut,colour=cut&&!!m;
  const groupRoute=group.rows.every(({r})=>r.route==='glued_18_18')?'glued_18_18':'solid';
  let defaultEdge=groupEdgeDefaults.has(group.key)?groupEdgeDefaults.get(group.key):group.rows.flatMap(({r})=>Object.values(r.edges)).find(e=>e.selection_mode==='auto'&&e.edge_id)?.edge_id||edgeForRoute(m,groupRoute);
  const card=node('article',undefined,'material-group'),title=node('h3','Материал '+(gi+1)),settings=node('div',undefined,'material-settings');
  card.append(title,settings);
  const choice={...first},material=catalogSelect(choice,firstIndex);
  material.onMaterialChange=()=>{
   const newMaterial=catalogueMaterials.find(x=>x.variant_id===choice.variant_id);
   for(const {r}of group.rows){
    copyGroupMaterial(r,choice);
    if(cut&&r.grain==='unknown')r.grain=choice.grain;
    const next=edgeForRoute(newMaterial,r.route);
    for(const side of sideNames)if(r.edges[side]?.selection_mode==='auto')r.edges[side]={...r.edges[side],edge_id:next,unresolved:!next&&!(cut&&(newMaterial||choice.custom_customer))};
   }
   groupEdgeDefaults.set(detailGroupKey(first),edgeForRoute(newMaterial,groupRoute));dirty=true;renderManual();
  };
  settings.append(material);
  const edgePicker=groupEdgePicker(MFEntry.finishedEdgeMaterial(m,groupRoute),defaultEdge,gi+1,edgeId=>{
   groupEdgeDefaults.set(group.key,edgeId);
   const solid=group.rows.filter(({r})=>r.route!=='glued_18_18').map(x=>x.r);
   const glued=group.rows.filter(({r})=>r.route==='glued_18_18').map(x=>x.r);
   const a=MFEntry.applyGroupEdgeSelection(solid,defaultEdge,edgeId,colour);
   const b=MFEntry.applyGroupEdgeSelection(glued,defaultEdge,edgeId?edgeForRoute(m,'glued_18_18',edgeId):null,colour);
   dirty=true;renderManual();
   message((edgeId||colour?'Кромка применена к ':'AUTO-кромка снята со ')+(a.changed+b.changed)+' отмеченных сторон.');
  });
  if(cut){
   const edgeSettings=node('details');
   edgeSettings.append(node('summary','Кромка · '+(defaultEdge?edgeLabel(catalogueEdges.find(e=>e.edge_id===defaultEdge)):colour?'В цвет плиты':'Выберите материал')),edgePicker);
   settings.append(edgeSettings);
  }else settings.append(edgePicker);
  const [gl,grain]=selectField('Текстура материала '+(gi+1),'group_grain',Object.entries(grainNames),first.grain);settings.append(gl);
  const glues=new Set(group.rows.map(({r})=>r.edge_adhesive||'eva'));
  const [glueLabel,glue]=selectField('Клей для всей группы '+(gi+1),'group_adhesive',
   glues.size>1?[['','Разный'],...edgeGlues]:edgeGlues,glues.size>1?'':first.edge_adhesive||'eva');
  if(glues.size>1)glue.options[0].disabled=true;
  glue.onchange=()=>{for(const {r}of group.rows)r.edge_adhesive=glue.value;dirty=true;renderManual();};
  settings.append(glueLabel);
  grain.onchange=()=>{for(const {r}of group.rows)r.grain=grain.value;dirty=true;renderManual();};
  if(first._materialSource)card.append(node('p','Из Excel: '+first._materialSource,'muted'));
  if(!cut)card.append(node('p','Материал и формат выбираются для всей группы. Выбор AUTO-кромки сразу применяется ко всем уже отмеченным кромлением сторонам этого материала; пустые стороны не меняются, ручные исключения сохраняются.','muted'));
  const wrap=table(['№','Название','Длина, мм','Ширина, мм','Кол-во','Готовая толщина','Текстура','Вращать','L1','L2','W1','W2','Примечание','Действия'],[]);wrap.classList.add('detail-grid');wrap.querySelectorAll('th')[12].classList.add('detail-extra');const body=wrap.querySelector('tbody');
  if(editorOrder.commercial_cut){
   wrap.classList.add('cut-detail-grid');
   card.append(button('Вставить строки из Excel',()=>pasteCutRows(group,m,defaultEdge),true));
   if(editorOrder.workflow_status==='draft'||!currentUser.roles.includes('client'))wrap.onpaste=event=>{
    const text=event.clipboardData?.getData('text/plain');if(!text?.includes('\t'))return;
    event.preventDefault();pasteCutRows(group,m,defaultEdge,text);
   };
  }
  group.rows.forEach(({r,index},rowIndex)=>{
  const tr=node('tr');tr.dataset.detailId=r.detail_id;
  function cell(child){const td=node('td');td.append(child);tr.append(td);return td;}
  cell(node('span',cut?rowIndex+1:index+1));
  function input(k,label,type='text'){
   const i=node('input');i.type=type;i.value=r[k]??'';i.dataset.cutField=k;i.setAttribute('aria-label',label+' '+(index+1));
   if(type==='number'){i.min=k==='qty'?'1':'0.001';i.step=k==='qty'?'1':'0.001';if(!i.value&&r[k])i.placeholder=String(r[k]).slice(0,40);}
   else i.maxLength=k==='comments'?1000:200;
   i.oninput=()=>{r[k]=k==='qty'?(i.value===''?'':Number(i.value)):i.value;dirty=true;tr.classList.remove('invalid-row');if(checkingCutRows)refreshCutIssues();};
   return i;
  }
  cell(input('name','Название'));cell(input('length','Длина','number'));cell(input('width','Ширина','number'));cell(input('qty','Количество','number'));
  const routeBox=node('div',undefined,'route-cell'),[tl,thickness]=selectField('Готовая толщина '+(index+1),'route',[['solid','Обычная'],['glued_18_18','36 мм · склейка 18+18']],r.route);tl.classList.add('sr-label');routeBox.append(tl);
  if(r.route==='glued_18_18')routeBox.append(node('small',r.glue_backing?'Подклейка: '+glueBackingLabel(r.glue_backing):'Подклейка: тот же материал','muted'));
  if(editorOrder.commercial_cut){
   const [label,basis]=selectField('Тип размера '+(index+1),'size_basis',[['blank','Заготовка'],['finished','С кромкой']],r.size_basis||'finished');
   basis.onchange=()=>{r.size_basis=basis.value;dirty=true;};routeBox.append(label);
  }
  const [adhesiveLabel,adhesive]=selectField('Клей для кромки '+(index+1),'edge_adhesive',edgeGlues,r.edge_adhesive||'eva');
  adhesiveLabel.classList.add('sr-label');routeBox.append(adhesiveLabel);
  adhesive.onchange=()=>{r.edge_adhesive=adhesive.value;dirty=true;renderManual();};
  thickness.onchange=()=>{
   r.route=thickness.value;if(r.route==='solid')r.glue_backing=null;
   for(const side of sideNames)if(r.edges[side]?.selection_mode==='auto'){
    const edge_id=edgeForRoute(m,r.route);
    r.edges[side]={...r.edges[side],edge_id,unresolved:!edge_id&&!colour};
   }
   dirty=true;renderManual();
  };cell(routeBox);
  const [gl,g]=selectField('Текстура '+(index+1),'grain',Object.entries(grainNames),r.grain);gl.classList.add('sr-label');g.dataset.cutField='grain';g.onchange=()=>{r.grain=g.value;dirty=true;};cell(gl);
  const rotation=node('input');rotation.type='checkbox';rotation.checked=r.rotation;rotation.setAttribute('aria-label','Вращать '+(index+1));rotation.onchange=()=>{r.rotation=rotation.checked;dirty=true;};cell(rotation);
  for(const side of sideNames){
   const field=edgeChooser(r.edges[side]||{},side+' деталь '+(index+1),e=>{r.edges[side]=e;dirty=true;if(checkingCutRows)refreshCutIssues();},r.route==='glued_18_18'&&defaultEdge?edgeForRoute(m,r.route,defaultEdge):defaultEdge,colour);
   field.select.dataset.cutField=side;cell(field.box);
  }
  cell(input('comments','Примечание')).classList.add('detail-extra');
  const actions=node('div',undefined,'row-actions');
  actions.append(button('Дублировать',()=>{const clone=structuredClone(r);clone.detail_id=crypto.randomUUID();for(const k of ['draft_row_id','resolution_reason','_source','_sourceRow','_sourcePosition','_sourceGlueText','_glueAuto','_glueSourceRows','_errors'])delete clone[k];if(clone.glue_backing){delete clone.glue_backing.draft_row_id;delete clone.glue_backing.resolution_reason;}manualRows.splice(index+1,0,clone);dirty=true;renderManual();},true));
  const previous=editorOrder.commercial_cut?group.rows[rowIndex-1]?.r:manualRows[index-1];
  if(previous){
   if(!editorOrder.commercial_cut)actions.append(button('Материал ↑',()=>{for(const k of ['variant_id','materialLabel','custom_customer','supply_source','provided_sheets','customer_reason'])r[k]=structuredClone(previous[k]);dirty=true;renderManual();},true));
   actions.append(button('Кромка ↑',()=>{r.edges=structuredClone(previous.edges);r.edge_adhesive=previous.edge_adhesive||'eva';dirty=true;renderManual();},true));
  }
  actions.append(button('Удалить',async()=>{for(const rawId of [r.draft_row_id,r.glue_backing?.draft_row_id].filter(Boolean)){const fresh=await api('/orders/'+editorOrder.order_id);const res=await api('/orders/'+editorOrder.order_id+'/draft/rows/'+rawId+'/exclude','POST',{reason:'Удалено пользователем из таблицы деталировки'},{'If-Match':String(fresh.optimistic_lock_version)});editorOrder.optimistic_lock_version=res.optimistic_lock_version;}manualRows.splice(index,1);if(activeMaterialDetail===r.detail_id)activeMaterialDetail=(group.rows[rowIndex+1]||group.rows[rowIndex-1])?.r.detail_id;if(!manualRows.length)manualRows.push(blankDetail());dirty=true;renderManual();},true));
  const more=node('details');more.append(node('summary','Дополнительно'),button('Материал клиента, склейка, упаковка',()=>editRow(index),true));actions.append(more);cell(actions);body.append(tr);
  if(r._source){const note=node('tr',undefined,'source-note'+(r._errors?.length?' error-note':'')),td=node('td',r._source+(r._errors?.length?' · '+r._errors.map(importIssue).join('; '):''));td.colSpan=14;note.append(td);body.append(note);}

  });card.append(wrap);
  const actions=node('div',undefined,'actions');actions.append(button('+ Деталь в этот материал',()=>addGroupDetail(first)));
  for(const [label,sides]of [...sideNames.map(s=>['AUTO '+s,[s]]),['AUTO 4 стороны',sideNames]])actions.append(button(label,()=>{
   if(!defaultEdge&&!colour)throw new Error(cut?'Сначала выберите материал.':'Выберите кромку AUTO для этого материала.');let protectedSides=0;
   for(const {r}of group.rows)for(const side of sides){const previous=r.edges[side],id=r.route==='glued_18_18'&&defaultEdge?edgeForRoute(m,r.route,defaultEdge):defaultEdge,next=MFEntry.autoEdge(previous,id,colour);if(next===previous)protectedSides++;r.edges[side]=next;}dirty=true;renderManual();message(protectedSides?'AUTO применён. Ручные назначения сохранены; отдельную сторону можно явно переключить в AUTO.':'AUTO применён к выбранным сторонам.');
  },true));card.append(actions);
 return card;
}
function picker(label,kind,release,onPick){const box=node('div'),[l,q]=field(label,'search','search'),results=node('div',undefined,'result-list'),search=button('Найти',async()=>{results.replaceChildren(node('p','Поиск…'));const d=await api('/catalogue/'+kind+'?q='+encodeURIComponent(q.value)+(release?'&release='+encodeURIComponent(release):'')+'&limit=50');results.replaceChildren();if(!d.items.length)results.append(node('p','Совпадений не найдено. Уточните артикул.'));for(const item of d.items)results.append(button(materialLabel(item),async()=>{await onPick(item,d.catalogue_release);results.replaceChildren(node('p','Выбрано: '+materialLabel(item),'selected-material'));},true));if(d.total>50)results.append(node('p','Показаны первые 50 вариантов. Уточните поиск по артикулу.'));},true);box.append(l,search,results);return box;}
async function editRow(index,source){
 activeRow=index;const old=manualRows[index];const r=source?structuredClone(source):old?structuredClone(old):{detail_id:crypto.randomUUID(),length:'',width:'',qty:1,variant_id:null,materialLabel:'Материал не выбран',supply_source:'company',rotation:false,grain:'unknown',route:'solid',packaging:false,edges:{}};
 const cut=editorOrder.commercial_cut,panel=node(cut?'dialog':'section',undefined,cut?'panel cut-row-editor':'panel');
 panel.id='row-panel';panel.setAttribute('aria-label','Параметры детали');
 function dismiss(){if(cut)panel.close();panel.remove();}
 panel.append(node('h2',old?'Изменить деталь':'Новая деталь'));const form=node('form',undefined,'row-editor'),grid=node('div',undefined,'grid');
 for(const [k,t]of [['length','Длина, мм'],['width','Ширина, мм'],['qty','Количество, шт.']]){const[l,i]=field(t,k,'number',r[k],true);i.min=k==='qty'?'0':'0.001';i.step=k==='qty'?'1':'0.001';grid.append(l);}
 const [gl,g]=selectField('Направление текстуры','grain',[['unknown','Не определено'],['length','По длине'],['width','По ширине'],['none','Без текстуры']],r.grain);const[rl,rot]=selectField('Вращение детали','rotation',[['false','Запрещено'],['true','Разрешено']],String(r.rotation));const[pl,route]=selectField('Конструкция','route',[['solid','Цельная плита'],['glued_18_18','Склейка 18 + 18']],r.route);const[packl,pack]=selectField('Упаковка','packaging',[['false','Без упаковки'],['true','Упаковать']],String(r.packaging));grid.append(gl,rl,pl,packl);form.append(grid);
 const selected=node('p',r.materialLabel,'selected-material');form.append(selected,picker('Поиск материала: артикул, структура','materials',catalogueRelease,async(m,release)=>{if(r.variant_id&&r.variant_id!==m.variant_id&&!await confirmAction('Заменить материал?',r.materialLabel+' → '+materialLabel(m)+'. Проверьте все ручные назначения кромки.'))return;r.variant_id=m.variant_id;r.custom_customer=null;r.materialLabel=materialLabel(m);catalogueRelease=catalogueRelease||release;selected.textContent=r.materialLabel;}));
 const [sl,supply]=selectField('Чей материал','supply_source',[['company','Материал компании'],['customer','Материал клиента']],r.supply_source);form.append(sl);const customer=node('details');customer.append(node('summary','Параметры материала клиента'));const cg=node('div',undefined,'grid');for(const[k,t,type,v]of[['provided_sheets','Передано листов, шт.','number',r.provided_sheets],['customer_reason','Основание / комментарий','text',r.customer_reason],['custom_name','Собственный материал вне каталога','text',r.custom_customer?.name],['custom_thickness','Толщина, мм','number',r.custom_customer?.thickness],['custom_length','Длина листа, мм','number',r.custom_customer?.length],['custom_width','Ширина листа, мм','number',r.custom_customer?.width]]){const[l,i]=field(t,k,type,v);if(type==='number'){i.min='0.001';i.step='0.001';}cg.append(l);}customer.append(cg);form.append(customer);
 const backing=node('details');backing.append(node('summary','Подклейка / второй слой 18 мм'));const backingStatus=node('p',r.glue_backing?'Выбрано: '+glueBackingLabel(r.glue_backing):'По умолчанию используется тот же материал, что и основной.','selected-material');backing.append(backingStatus);
 const sameBacking=button('Подклейка тем же материалом',()=>{const link=r.glue_backing?.draft_row_id?{draft_row_id:r.glue_backing.draft_row_id,resolution_reason:r.glue_backing.resolution_reason||'Подклейка подтверждена в деталировке'}:{};r.glue_backing=Object.keys(link).length?{...link,variant_id:r.variant_id||null,custom_customer:r.custom_customer?structuredClone(r.custom_customer):null,supply_source:r.supply_source,provided_sheets:r.provided_sheets,customer_reason:r.customer_reason,materialLabel:r.materialLabel}:null;backingStatus.textContent='Подклейка: тот же материал.';},true);
 backing.append(sameBacking,picker('Другой материал подклейки','materials',catalogueRelease,(m,release)=>{const link={draft_row_id:r.glue_backing?.draft_row_id||null,resolution_reason:r.glue_backing?.resolution_reason||null};r.glue_backing={...link,variant_id:m.variant_id,custom_customer:null,supply_source:'company',provided_sheets:null,customer_reason:null,materialLabel:materialLabel(m)};catalogueRelease=catalogueRelease||release;backingStatus.textContent='Подклейка: '+r.glue_backing.materialLabel;}));
 backing.append(button('+ Свой материал подклейки',async()=>{const seed={custom_customer:r.glue_backing?.custom_customer||null,provided_sheets:r.glue_backing?.provided_sheets};const value=await customerMaterialDialog(seed);if(!value)return;const link={draft_row_id:r.glue_backing?.draft_row_id||null,resolution_reason:r.glue_backing?.resolution_reason||null};r.glue_backing={...link,...value};backingStatus.textContent='Подклейка: '+r.glue_backing.materialLabel;},true));
 backing.hidden=route.value!=='glued_18_18';route.onchange=()=>{backing.hidden=route.value!=='glued_18_18';};form.append(backing);
 const edges=node('fieldset');edges.append(node('legend','Кромка — четыре отдельные стороны'));
 for(const side of ['L1','L2','W1','W2']){const d=node('details');d.append(node('summary',side+' · '+(r.edges[side]?.edge_id?'Ручное назначение':'Без кромки')));const status=node('p',r.edges[side]?.edge_id?'Сохранено точное назначение':'Без кромки');d.append(status,picker('Кромка '+side,'edges',catalogueRelease,(e,release)=>{catalogueRelease=catalogueRelease||release;r.edges[side]={edge_id:e.edge_id,supply_source:'company'};status.textContent=materialLabel(e)+' · ручное назначение';d.querySelector('summary').textContent=side+' · '+(e.article||e.name||'Назначена');}),button('Без кромки',()=>{r.edges[side]={edge_id:null,supply_source:'company'};status.textContent='Без кромки';d.querySelector('summary').textContent=side+' · Без кромки';},true));const [el,es]=selectField('Источник кромки '+side,'edge_supply_'+side,[['company','Кромка компании'],['customer','Кромка клиента']],r.edges[side]?.supply_source||'company');d.append(el);edges.append(d);}
 form.append(edges);const actions=node('div',undefined,'actions');actions.append(node('button','Сохранить строку'),button('Отмена',dismiss,true));form.append(actions);
 form.onsubmit=e=>{e.preventDefault();run(async()=>{const f=new FormData(form);const qty=Number(f.get('qty'));if(!Number.isInteger(qty)||qty<1)throw new Error('Количество должно быть целым и больше нуля. Значение не исправлено автоматически.');r.length=f.get('length');r.width=f.get('width');r.qty=qty;r.grain=g.value;r.rotation=rot.value==='true';r.route=route.value;if(r.route==='solid')r.glue_backing=null;r.packaging=pack.value==='true';r.supply_source=supply.value;
 if(r.supply_source==='customer'){r.provided_sheets=Number(f.get('provided_sheets'));r.customer_reason=f.get('customer_reason');if(!Number.isInteger(r.provided_sheets)||r.provided_sheets<1||r.customer_reason.trim().length<3)throw new Error('Укажите количество листов клиента и основание.');if(f.get('custom_name')){r.variant_id=null;r.custom_customer={key:r.custom_customer?.key||crypto.randomUUID(),article:r.custom_customer?.article||'',manufacturer:r.custom_customer?.manufacturer||'',name:f.get('custom_name'),thickness:f.get('custom_thickness'),length:f.get('custom_length'),width:f.get('custom_width'),reason:r.customer_reason};if(['thickness','length','width'].some(k=>!(Number(r.custom_customer[k])>0)))throw new Error('Укажите толщину и формат собственного материала.');r.materialLabel=r.custom_customer.name+' · материал клиента';}}else{delete r.provided_sheets;delete r.customer_reason;r.custom_customer=null;}
 if(!r.variant_id&&!r.custom_customer)throw new Error('Выберите материал.');
 const material=catalogueMaterials.find(m=>m.variant_id===r.variant_id);
 for(const side of sideNames){
  const assignment=r.edges[side];if(cut&&!assignment)continue;
  const edge=cut&&assignment?.selection_mode==='auto'&&(r.variant_id!==old?.variant_id||r.route!==old?.route)?MFEntry.autoEdge(null,edgeForRoute(material,r.route),true):assignment;
  r.edges[side]={...(edge||{edge_id:null}),supply_source:f.get('edge_supply_'+side)};
 }
 if(index===undefined)manualRows.push(r);else manualRows[index]=r;dirty=true;dismiss();renderManual();message('Строка изменена.');});};
 panel.append(form);$('row-panel')?.remove();
 if(cut){document.body.append(panel);panel.addEventListener('close',()=>panel.remove(),{once:true});panel.showModal();}
 else {content.append(panel);panel.scrollIntoView({block:'start'});}
 form.querySelector('input').focus();
}
let cutEstimateTimer,cutEstimateVersion=0,savedCutCalculation=null;

function cutEstimatePanel(){
 const section=node('section',undefined,'panel cut-estimate');section.id='cut-estimate';
 const summary=node('p','Заполните деталировку.');summary.id='cut-estimate-value';summary.setAttribute('role','status');
 const actions=node('div',undefined,'actions');
 const download=button('Скачать расчёт PDF',async()=>{
  const calculation=await saveCutCalculation();
  await downloadCutPdf(calculation.calculation_id,editorOrder.number);
 },true);
 const send=button(cutSubmitLabel,async()=>{
  const calculation=await saveCutCalculation();
  if(calculation.reasons.some(reason=>reason.state==='invalid'))throw new Error('Проверьте размеры, формат листа и кромку перед отправкой.');
  const body={revision_id:calculation.revision_id,preliminary_calculation_id:calculation.calculation_id,
   comment:revisionComment,handoff_problematic:calculation.completeness==='needs_confirmation'};
  await api('/orders/'+editorOrder.order_id+'/submit','POST',body,{'If-Match':String(editorOrder.optimistic_lock_version),
   'Idempotency-Key':calculation.calculation_id});
  await openEditor(editorOrder.order_id);message(cutSentLabel+' · '+editorOrder.number);
 });
 download.disabled=true;send.disabled=true;actions.append(download,send);
 const edges=node('details');edges.id='cut-edging';edges.hidden=true;
 section.append(node('h2','Предварительный расчёт'),summary,actions,edges);return section;
}

function scheduleCutEstimate(){
 const section=$('cut-estimate');if(!section)return;
 clearTimeout(cutEstimateTimer);
 const version=++cutEstimateVersion,summary=$('cut-estimate-value'),[download,send]=section.querySelectorAll('button');
 download.disabled=true;send.disabled=true;
 const edges=$('cut-edging');edges.hidden=true;edges.replaceChildren();
 const rows=manualRows.filter(hasDetailInput);
 if(!rows.length){summary.textContent='Заполните деталировку.';return;}
 if(cutIssues().length){
  checkingCutRows=true;refreshCutIssues();summary.textContent='Проверьте выделенные строки.';return;
 }
 refreshCutIssues();summary.textContent='Рассчитываем стоимость…';
 cutEstimateTimer=setTimeout(async()=>{
  try{
   const estimate=await api('/commercial-cut/estimate','POST',{order_id:editorOrder.order_id||null,
    catalogue_release_id:catalogueRelease,details:revisionDetails()});
   if(version!==cutEstimateVersion||!section.isConnected)return;
   const amount=estimate.total??estimate.calculated_part;
   const invalid=estimate.completeness==='invalid';
   summary.textContent=invalid?'Проверьте размеры деталей, формат листа и ширину кромки.':amount===null?'Стоимость уточняется':
    (estimate.total===null?'Рассчитанная часть · ':'')+projectMoney(amount);
   if(estimate.edging?.length){
    edges.append(node('summary','Оклейка без стоимости ленты · до скидок'));
    for(const row of estimate.edging){
     const metres=Number(row.metres).toLocaleString('ru-RU',{maximumFractionDigits:6});
     edges.append(node('p',row.name+' · '+metres+' м'+(row.amount==null?' · стоимость уточняется':
      ' × '+projectMoney(row.rate)+' = '+projectMoney(row.amount))));
    }
    edges.hidden=false;
   }
   download.disabled=false;send.disabled=invalid;
  }catch(e){if(version===cutEstimateVersion&&section.isConnected)summary.textContent=e.message;}
 },550);
}

async function saveCutCalculation(){
 if(dirty||!editorOrder.active_revision_id||editorOrder.active_revision_lifecycle!=='draft')await saveRevision(false,true);
 if(savedCutCalculation?.revision_id===editorOrder.active_revision_id)return savedCutCalculation;
 savedCutCalculation=await api('/orders/'+editorOrder.order_id+'/calculations','POST',{revision_id:editorOrder.active_revision_id});
 return savedCutCalculation;
}

async function downloadCutPdf(calculationId,number){
 const doc=await api('/calculations/'+calculationId+'/documents/preliminary','POST',{});
 const response=await fetch('/api/v2/documents/'+doc.file_id,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw new Error('Не удалось скачать предварительный расчёт.');
 await downloadCutFile(response,'Martin Forest — Расчёт '+number+'.pdf');
}

function revisionDetails(){
 if(editorOrder.commercial_cut&&cutIssues().length){
  checkingCutRows=true;refreshCutIssues();throw new Error('Исправьте строки из списка над таблицей.');
 }
 const details=[];
 for(const [i,r]of manualRows.entries()){
  if(editorOrder.commercial_cut?!hasDetailInput(r):!r.draft_row_id&&!r.variant_id&&!r.custom_customer&&!r.length&&!r.width&&!r.name&&!r.comments)continue;
  const fail=text=>{
   const selector='[data-detail-id="'+r.detail_id+'"]';
   if(editorOrder.commercial_cut&&!document.querySelector(selector)?.closest('[role="tabpanel"]:not([hidden])')){activeMaterialDetail=r.detail_id;renderManual();}
   document.querySelector(selector)?.classList.add('invalid-row');throw new Error('Строка '+(i+1)+': '+text);
  };
  if(!r.variant_id&&!r.custom_customer)fail('выберите материал.');
  if(!(Number(r.length)>0))fail('укажите длину числом больше нуля.');
  if(!(Number(r.width)>0))fail('укажите ширину числом больше нуля.');
  if(!Number.isInteger(r.qty)||r.qty<1)fail('количество должно быть целым и больше нуля.');
  if(sideNames.some(s=>r.edges[s]?.unresolved))fail('выберите кромку или «Без кромки» для каждой стороны.');
  const {materialLabel,_source,_sourceRow,_sourcePosition,_sourceGlueText,_glueAuto,_glueSourceRows,_errors,_materialSource,_group,...data}=r;
  if(data.glue_backing){const {materialLabel:backingLabel,...cleanBacking}=data.glue_backing;data.glue_backing=cleanBacking;}
  data.edges=Object.fromEntries(sideNames.filter(s=>!editorOrder.commercial_cut||r.edges[s]?.selection_mode||r.edges[s]?.edge_id).map(s=>[s,{edge_id:r.edges[s]?.edge_id||null,supply_source:r.edges[s]?.supply_source||'company',selection_mode:r.edges[s]?.selection_mode||'manual'}]));details.push(data);
 }
 if(!details.length)throw new Error('Добавьте хотя бы одну деталь.');
 return details;
}

async function saveRevision(refresh=true,quiet=false){
 const details=revisionDetails();
 await saveCutOrderName();
 const r=await api('/orders/'+editorOrder.order_id+'/revisions','POST',{parent_revision_id:editorOrder.active_revision_id,catalogue_release_id:catalogueRelease,reason:'Сохранение деталировки пользователем',comment:revisionComment,details},{'If-Match':String(editorOrder.optimistic_lock_version)});
 editorOrder.active_revision_id=r.revision_id;editorOrder.active_revision_lifecycle=editorOrder.workflow_status==='draft'?'draft':'review';editorOrder.optimistic_lock_version=r.optimistic_lock_version;dirty=false;for(const row of manualRows)delete row._errors;
 checkingCutRows=false;refreshCutIssues();
 if(refresh)await editorView();if(!quiet)message('Деталировка сохранена.');
}
function importIssue(e){const reason={missing_or_non_numeric:'пустое значение или не число',must_be_positive:'должно быть больше нуля',integer_quantity_required:'нужно целое количество',precision_requires_review_no_rounding:'слишком много знаков после запятой',formula_without_usable_cached_value:'формула без сохранённого результата',excel_error:'ошибка Excel',edge_requires_resolution:'выберите кромку',side_alias_conflict:'противоречивые обозначения стороны'}[e.reason]||'проверьте значение';return (importLabels[e.field]||e.field)+' «'+(e.raw??'пусто')+'»: '+reason;}
async function filePayload(file){if(file.size>20*1024*1024)throw new Error('Файл превышает 20 МБ.');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return {filename:file.name,content_base64:btoa(binary)};}
async function showCalculation(id){
 const c=await api('/calculations/'+id+'/preview');heading('Предварительный расчёт',editorOrder.business_name);
 content.append(node('p',c.status_label));
 if(editorOrder.workflow_status==='draft')content.append(node('p','Заявка ещё не отправлена менеджеру.','muted'));
 const actions=node('div',undefined,'actions');content.append(actions);
 actions.append(button('К деталировке',editorView,true));
 const doc=await api('/calculations/'+id+'/documents/preliminary','POST',{});
 const view=link('Посмотреть PDF','/api/v2/documents/'+doc.file_id+'?inline=true','button secondary');view.target='_blank';view.rel='noopener';
 const download=link('Скачать PDF','/api/v2/documents/'+doc.file_id,'button');download.download='';actions.append(view,download);
 if(c.synthetic)content.append(node('p','Тестовый расчёт с условными ценами.','notice'));
 content.append(node('h2','Деталировка'),table(['№','Название / материал','Д × Ш, мм','Количество','Текстура','L1','L2','W1','W2','Примечание'],c.details.map(d=>[d.number,[d.name,materialLabel(d.material)].filter(Boolean).join(' · '),d.length+' × '+d.width,d.qty,grainNames[d.grain],...sideNames.map(s=>d.unresolved_edges.includes(s)?'Уточняется':edgeLabel(d.edges[s])),d.comments])));
 content.append(node('h2','Материалы'),calculatedMaterials(c.materials,false));
 if(c.edges.length)content.append(node('h2','Кромка'),table(['Кромка','Метраж, м','Цена, BYN','Сумма, BYN'],c.edges.map(e=>[edgeLabel(e),e.billable_metres??e.net_metres,e.unit_price,e.amount])));
 content.append(node('h2','Услуги'),table(['Услуга','Объём','Тариф, BYN','Сумма, BYN'],c.services.map(s=>[s.name,s.quantity,s.unit_price,s.amount])),node('h2','Скидки'),table(['Категория','До скидки','Скидка, %','После скидки'],c.discounts.map(d=>[d.name,d.gross,d.percent,d.net])),node('h2',c.amount_label),node('p',c.amount===null?'Уточняется':c.amount+' BYN','amount'));
 if(c.unresolved.length){const ul=node('ul');c.unresolved.forEach(t=>ul.append(node('li',t)));content.append(ul);}content.append(node('p',c.disclaimer,'muted'));
 if(editorOrder.workflow_status==='draft'){
  const [cl,comment]=field('Комментарий менеджеру (необязательно)','comment','textarea');content.append(cl);let check=null;
  if(c.state!=='complete'){const l=node('label','Передать менеджеру для проверки позиций, требующих уточнения');check=node('input');check.type='checkbox';l.prepend(check);content.append(l);}
  const constructor=editorOrder.constructor_handoff==='draft';
  let lastBody,key;
  content.append(button(constructor?'Отправить в работу':'Отправить заявку',async()=>{
   const supply=constructor?await constructorSupply():{};
   if(!supply)return;
   const fresh=await api('/orders/'+editorOrder.order_id);
   const body={revision_id:editorOrder.active_revision_id,preliminary_calculation_id:id,
    comment:comment.value,handoff_problematic:check?.checked||false,...supply};
   const signature=JSON.stringify(body);
   if(lastBody!==signature){key=crypto.randomUUID();lastBody=signature;}
   await api('/orders/'+editorOrder.order_id+(constructor?'/submit-constructor':'/submit'),'POST',body,
    {'If-Match':String(fresh.optimistic_lock_version),'Idempotency-Key':key});
   await openEditor(editorOrder.order_id);message('Заявка передана менеджеру.');
  }));
 }
 message('Предварительный расчёт создан. PDF доступен для просмотра и скачивания.');
}
function calculatedMaterials(materials,commercial){
 if(!commercial)return table(['Материал / формат','Листов','Цена, BYN','Сумма, BYN'],materials.map(m=>[materialLabel(m),m.quantity,m.unit_price,m.amount]));
 const quantity=(number,maximumFractionDigits=6)=>number==null?'—':Number(number).toLocaleString('ru-BY',{maximumFractionDigits});
 const areaLabel=materials.some(m=>m.detail_area_m2!=null)?'Площадь деталей, м²':'К оплате, м²';
 const grid=table(['Материал / формат','Листов по расчёту','Площадь листов, м²','Деловые обрезки, м²',areaLabel,'BYN / м²','Сумма, BYN'],
  materials.map(m=>[materialLabel(m),quantity(m.sheet_count??m.quantity,0),quantity(m.full_area_m2),quantity(m.retained_area_m2),
   quantity(m.detail_area_m2??m.payable_area_m2),quantity(m.unit==='m2'?m.unit_price:null,2),m.amount]));
 const rows=grid.querySelector('tbody').rows;
 materials.forEach((m,index)=>{
  if(!m.retained_offcuts?.length)return;
  const details=node('details',undefined,'cut-offcuts'),list=node('ul');
  details.append(node('summary',quantity(m.retained_area_m2)+' · Размеры обрезков'),list);
  for(const offcut of m.retained_offcuts){
   list.append(node('li','Лист '+offcut.sheet+' · '+quantity(offcut.length)+' × '+quantity(offcut.width)+' мм · '+quantity(offcut.area_m2)+' м²'));
  }
  rows[index].cells[3].replaceChildren(details);
 });
 return grid;
}
function renderImported(rows){
 const t=table(['Строка','Материал / статус','Д × Ш, мм','Количество','Ошибки / исключение','Действия'],rows.map(r=>{const s=r.snapshot,v=s.values||{},res=s.resolution||{};return[v.position??s.row,materialLabel(res.selected)+' / '+({exact_match:'Точное совпадение',manual_override:'Выбрано вручную',confirmed_mapping:'Подтверждено',ambiguous:'Нужно уточнение',not_found:'Не найдено',custom_customer:'Материал клиента'}[res.status]||'Требует проверки'),value(v.length)+' × '+value(v.width),v.qty,r.excluded_reason||((s.errors||[]).map(e=>e.field+': '+e.reason).join('; ')||'Нет ошибок исходных значений'),''];}));
 t.querySelectorAll('tbody tr').forEach((tr,i)=>{const r=rows[i];if(r.excluded_reason)return;tr.lastChild.append(button('Материал / кромка',()=>importedEditor(r),true),button('Исключить',async()=>{const reason=await reasonDialog('Исключить строку','Строка сохранится в истории с указанной причиной.');if(!reason)return;const result=await api('/orders/'+editorOrder.order_id+'/draft/rows/'+r.draft_row_id+'/exclude','POST',{reason},{'If-Match':String(editorOrder.optimistic_lock_version)});editorOrder.optimistic_lock_version=result.optimistic_lock_version;manualRows=manualRows.filter(x=>x.draft_row_id!==r.draft_row_id);await editorView();},true));});content.append(t);
}
function reasonDialog(title,text){return new Promise(resolve=>{const d=node('dialog'),form=node('form'),[l,i]=field('Причина','reason','textarea','',true);i.minLength=3;i.maxLength=500;form.append(node('h2',title),node('p',text),l,node('button','Подтвердить'));const no=node('button','Отмена','secondary');no.type='button';form.append(no);const end=v=>{d.close();d.remove();resolve(v);};no.onclick=()=>end(null);form.onsubmit=e=>{e.preventDefault();end(i.value);};d.oncancel=e=>{e.preventDefault();end(null);};d.append(form);document.body.append(d);d.showModal();i.focus();});}
async function importedEditor(r){const p=node('section',undefined,'panel');p.append(node('h2','Назначения импортированной строки'));
 const base='/orders/'+editorOrder.order_id+'/draft/rows/'+r.draft_row_id;
 p.append(button('Исправить размеры и количество',async()=>{
 const reason=await reasonDialog('Исправить исходную строку','Оригинальная строка сохранится. Исправление войдёт в новую редакцию с указанной причиной.');if(!reason)return;
 const s=r.snapshot,v=s.values||{},custom=s.resolution?.status==='custom_customer'?s.resolution.customer_material:null,m=custom||s.resolution?.selected;
 const customer=custom?{variant_id:null,custom_customer:{key:custom.key||r.draft_row_id,name:custom.name,article:custom.article||'',manufacturer:custom.manufacturer||'',thickness:custom.thickness,length:custom.length,width:custom.width,reason:custom.reason||s.resolution.reason},supply_source:'customer',provided_sheets:custom.provided_sheets,customer_reason:custom.reason||s.resolution.reason}:{};
 const index=manualRows.findIndex(x=>x.draft_row_id===r.draft_row_id);
 await editRow(index>=0?index:undefined,{detail_id:r.draft_row_id,draft_row_id:r.draft_row_id,resolution_reason:reason,length:v.length,width:v.width,qty:v.qty,variant_id:m?.variant_id||null,materialLabel:materialLabel(m),supply_source:'company',rotation:v.rotation===true,grain:['none','length','width'].includes(v.texture)?v.texture:'unknown',route:'solid',packaging:false,edges:Object.fromEntries(['L1','L2','W1','W2'].map(side=>[side,{edge_id:s.edges?.[side]?.confirmed?s.edges[side].edge_id:null,supply_source:'company'}]))});
 },true));
 async function mutate(url,body){if(manualRows.some(x=>x.draft_row_id===r.draft_row_id))throw new Error('Для этой строки уже подготовлено исправление редакции. Измените её через ручную деталировку, чтобы сохранить все назначения.');const result=await api(base+url,'POST',body,{'If-Match':String(editorOrder.optimistic_lock_version)});editorOrder.optimistic_lock_version=result.optimistic_lock_version;dirty=true;await editorView();message('Назначение сохранено в черновике. Создайте новую редакцию для расчёта.');}
 p.append(picker('Точный материал','materials',r.release_id,async(m)=>{const reason=await reasonDialog('Изменить материал','Новый материал: '+materialLabel(m)+'. AUTO будет проверен сервером, ручная кромка сохраняется.');if(reason)await mutate('/material',{variant_id:m.variant_id,reason});}));
 for(const side of ['L1','L2','W1','W2']){const d=node('details'),e=r.snapshot.edges?.[side];d.append(node('summary',side+' · '+({manual_override:'Ручное назначение',auto_suggestion:'Предложение AUTO',confirmed_mapping:'Подтверждено'}[e?.mode]||'Требует проверки')),node('p',e?.snapshot?materialLabel(e.snapshot):'Назначение отсутствует или требует подтверждения'),picker('Кромка '+side,'edges',r.release_id,async(edge)=>{const reason=await reasonDialog('Назначить кромку '+side,materialLabel(edge));if(reason)await mutate('/edges',{side,action:'manual',edge_id:edge.edge_id,reason});}),button('Без кромки '+side,async()=>{const reason=await reasonDialog('Убрать кромку '+side,'Будет сохранено явное ручное отсутствие кромки.');if(reason)await mutate('/edges',{side,action:'manual',edge_id:null,reason});},true),button('Сбросить '+side+' в AUTO',async()=>{const reason=await reasonDialog('Сбросить ручное назначение?',side+': ручное назначение будет снято только после вашего подтверждения.');if(reason)await mutate('/edges',{side,action:'reset_auto',reason});},true));p.append(d);}
 content.append(p);p.scrollIntoView();}
async function catalogueDiff(){const result=await api('/orders/'+editorOrder.order_id+'/draft/catalogue-update');const p=node('section',undefined,'panel');p.append(node('h2','Изменения каталога'),table(['Позиция','Точный вариант доступен','Ручная кромка'],result.diff.map((d,i)=>[i+1,d.variant_available?'Да':'Нет — сохранить закреплённый вариант',d.manual_edges_preserved?'Сохраняется':'Требует проверки'])),node('p','AUTO будет проверен заново. Ручные назначения сохраняются.','notice'),button('Применить к черновику',async()=>{const reason=await reasonDialog('Обновить каталог черновика?','Ранее созданные редакции, расчёты и документы не изменятся.');if(!reason)return;await api('/orders/'+editorOrder.order_id+'/draft/catalogue-update','POST',{release_id:result.release_id,reason},{'If-Match':String(editorOrder.optimistic_lock_version)});await editorView();}));content.append(p);}
async function staffHome(){
 if(currentUser.roles.includes('client')||currentUser.roles.includes('service_agent')){heading('Доступ ограничен');content.append(node('p','Рабочий кабинет доступен сотрудникам с соответствующими правами.','notice'),link('Мои заказы','/account','button'));return;}
 heading('Рабочий кабинет','Показываются только заказы, доступные по вашим текущим правам.');
 const tabs=node('div',undefined,'staff-tabs'),admin=currentUser.roles.includes('admin');
 tabs.append(button('Очередь заказов',staffQueue,true));
 if(currentUser.roles.includes('production'))tabs.append(link('Проекты на проверку','/production-reviews','button secondary'));
 if(admin)tabs.append(button('Защита входа',async()=>showAdminMfa(),true));
 if(admin)tabs.append(button('Заказы из 3D',constructorOrderArchive,true),button('Заявки на распил',()=>constructorOrderArchive('commercial_cut'),true),button('Цены партнёров',partnerPrices,true),button('Пользователи',customerList,true),button('Активность',activityView,true),button('Сотрудники',staffList,true),button('Журнал действий',auditList,true),button('Каталог',catalogueView,true),button('Тарифы и профили',financialView,true));
 if(currentUser.capabilities.draft_create&&(admin||currentUser.roles.includes('manager'))){
  tabs.append(link('Конструктор · производство','/constructor.html','button secondary'));
  if(admin)tabs.append(link('Сделать по фото','/constructor?photo=1','button secondary'));
 }
 content.append(tabs);
 const area=node('div');area.id='staff-content';content.append(area);
 if(admin&&location.hash==='#activity')await activityView();else await staffQueue();
}

const activitySections={site:'Сайт',account:'Личный кабинет',constructor:'Конструктор',staff:'Админка'};
const activityActions={
 project_opened:'Открыт проект',project_created:'Создан проект',project_saved:'Сохранён проект',
 pdf:'Сформирован PDF или комплект чертежей',excel:'Сформирована деталировка Excel',bazis:'Выгружен файл БАЗИС',
 photo_requested:'Запрошен фоторендер',photo_ready:'Фоторендер готов',photo_failed:'Фоторендер завершился с ошибкой',
 photo_downloaded:'Скачан фоторендер',
};
function activeTime(minutes){
 const hours=Math.floor(minutes/60),rest=minutes%60;
 return hours?`${hours} ч ${rest} мин`:`${rest} мин`;
}
function activityTime(value){
 return value?new Intl.DateTimeFormat(globalThis.MF_I18N?.language||'ru',{
  dateStyle:'short',timeStyle:'short',timeZone:'Europe/Minsk',
 }).format(new Date(value)):'—';
}
async function activityView({query:initialQuery='', userId=null}={}){
 const area=$('staff-content'),view=node('section',undefined,'activity-view');
 const form=node('form',undefined,'actions'),periodLabel=node('label','Период'),period=node('select');
 period.setAttribute('aria-label','Период');periodLabel.append(period);
 for(const [days,title] of [[1,'Сегодня'],[7,'Последние 7 дней'],[30,'Последние 30 дней']]){
  const option=node('option',title);option.value=String(days);period.append(option);
 }
 period.value='7';
 const [searchLabel,search]=field('Имя, почта или компания','q','search',initialQuery);
 search.maxLength=254;
 const refresh=node('button','Обновить');refresh.type='submit';
 form.append(periodLabel,searchLabel,refresh);
 const live=node('div',undefined,'activity-metrics'),usage=node('div',undefined,'activity-metrics');
 const users=node('div'),detail=node('section',undefined,'panel');
 detail.hidden=true;
 view.append(node('h2','Активность'),form,live,usage,
  node('p','Поиск охватывает все зарегистрированные аккаунты. Время оценивается по минутам активности в видимой вкладке. Время и даты указаны по Минску.','muted'),
  users,detail);
 area.replaceChildren(view);
 let offset=0,query=initialQuery,generation=0;

 function metric(label,value){
  const item=node('div',undefined,'activity-metric');
  item.append(node('strong',value),node('span',label));return item;
 }
 async function inspect(row){
  const info=await api('/admin/activity/'+row.user_id+'?days='+period.value);
  if(!view.isConnected)return;
  const account=info.account||row;
  const title=node('h3',account.display_name||account.email);
  title.setAttribute('data-mf-no-translate','');
  const identity=node('p',account.email,'meta');identity.setAttribute('data-mf-no-translate','');
  detail.replaceChildren(title);
  if(account.email&&account.display_name&&account.email!==account.display_name)detail.append(identity);
  const login=node('p',undefined,'meta');
  login.append(node('span','Последний вход'), ' · '+activityTime(account.last_login_at));
  detail.append(login);
  if(Object.keys(info.sections).length){
   detail.append(table(['Раздел','Активное время'],Object.entries(info.sections).map(([k,v])=>[activitySections[k],activeTime(v)])));
  }
  detail.append(node('h4','Последние действия'));
  if(info.items.length){
   const grid=table(['Когда','Действие','Проект'],info.items.map(e=>[activityTime(e.at),activityActions[e.action],e.project||'—']));
   for(const tr of grid.querySelectorAll('tbody tr'))tr.cells[2].setAttribute('data-mf-no-translate','');
   detail.append(grid);
  }else detail.append(node('p','За выбранный период действий нет.','muted'));
  detail.hidden=false;
  detail.scrollIntoView({block:'nearest'});
 }
 async function load(){
  const id=++generation;
  const params=new URLSearchParams({days:period.value,q:query,offset:String(offset)});
  const data=await api('/admin/activity?'+params);
  if(id!==generation||!view.isConnected)return;
  const actions=data.totals.actions;
  live.replaceChildren(
   metric('Активные аккаунты сейчас',data.online.accounts),
   metric('Гости сейчас',data.online.guests),
   metric('В конструкторе сейчас',data.online.constructor),
  );
  usage.replaceChildren(
   metric('Пользователи за период',data.totals.accounts),
   metric('Время в конструкторе',activeTime(data.totals.constructor_minutes)),
   metric('Фоторендеры готовы',actions.photo_ready||0),
   metric('Ошибки фоторендера',actions.photo_failed||0),
   metric('Выгрузки PDF и чертежей',actions.pdf||0),
   metric('Выгрузки Excel',actions.excel||0),
   metric('Выгрузки БАЗИС',actions.bazis||0),
  );
  users.replaceChildren();
  if(data.items.length){
   const grid=table(['Пользователь','Компания','Сейчас','Время на сайте','В конструкторе','Последняя активность','История'],
    data.items.map(r=>[r.display_name?`${r.display_name} · ${r.email}`:r.email,r.company_name||'—',
      r.section_now?activitySections[r.section_now]:'Офлайн',activeTime(r.minutes),activeTime(r.constructor_minutes),
      activityTime(r.last_seen_at),'']));
   const rows=grid.querySelectorAll('tbody tr');
   data.items.forEach((row,i)=>{
    rows[i].cells[0].setAttribute('data-mf-no-translate','');
    rows[i].cells[1].setAttribute('data-mf-no-translate','');
    rows[i].cells[6].append(button('Действия',()=>inspect(row),true));
   });
   users.append(grid);
  }else users.append(node('p',query?'По запросу пользователи не найдены.':'За выбранный период активности нет.','muted'));
  const paging=node('div',undefined,'actions');
  if(offset)paging.append(button('Предыдущая страница',()=>{offset-=100;return load();},true));
  if(data.next_offset!==null)paging.append(button('Следующая страница',()=>{offset=data.next_offset;return load();},true));
  if(paging.childElementCount)users.append(paging);
 }

 form.onsubmit=e=>{e.preventDefault();query=search.value.trim();offset=0;detail.hidden=true;run(load);};
 period.onchange=()=>{offset=0;detail.hidden=true;run(load);};
 await load();
 if(userId)await inspect({user_id:userId});
 const tick=async()=>{
  if(!view.isConnected)return;
  if(document.visibilityState==='visible'&&!busy&&!users.contains(document.activeElement)){
   try{await load();}catch{/* The visible report stays available until the next refresh. */}
  }
  setTimeout(tick,30000);
 };
 setTimeout(tick,30000);
}
async function partnerPrices(){
 const data=await api('/admin/partner-estimates'),area=$('staff-content');
 const money=amount=>amount==null?'Уточняется':Number(amount).toLocaleString('ru-BY',{minimumFractionDigits:2,maximumFractionDigits:2})+' BYN';
 const rows=data.items.map(o=>{
  const price=o.project_prices?.with_hardware;
  const markup=price==null?null:Math.round((price-o.base)*100)/100;
  return [o.email,o.name+' · версия '+o.project_version,date(o.created_at),money(o.base),
    Number(o.markup).toLocaleString('ru-BY')+'% · '+money(markup),money(price)+(o.complete?'':' · предварительно')];
 });
 area.replaceChildren(node('h2','Цены партнёров'));
 if(rows.length)area.append(table(['Партнёр','Проект','Выпущено','Цена Martin Forest','Наценка','Цена для клиента'],rows));
 else area.append(node('p','Выпущенных предложений пока нет.','muted'));
}
function cutReviewLabel(order){
 if(order.cut_return_reason)return 'Возвращена на доработку';
 if(order.cut_taken_at&&order.workflow_status==='review')return 'Принято в работу';
 if(order.workflow_status==='submitted')return 'Ожидает принятия';
 return null;
}

async function constructorOrderArchive(kind='constructor',query='',delivery=''){
 const area=$('staff-content'),folders=new Map();
 const cut=kind==='commercial_cut';
 const status={pending:'Ожидает формирования файла',building:'Формируется файл',queued:'Ожидает отправки',
  sending:'Отправляется в Telegram',sent:'Доставлен в Telegram',failed:'Требует внимания',uncertain:'Telegram не подтвердил доставку',
  returned:'Возвращена на доработку'};
 const errors={CONSTRUCTOR_MATERIAL_UNAVAILABLE:'Нужно проверить материалы сохранённого проекта.',
  CONSTRUCTOR_EXPORT_FAILED:'Файл не сформирован. Проверьте проект и повторите обработку.',
  COMMERCIAL_CUT_EXPORT_FAILED:'Файл раскроя не сформирован. Проверьте деталировку и повторите обработку.',
  CONSTRUCTOR_DOCUMENT_UNAVAILABLE:'Архивный файл недоступен.',TELEGRAM_REJECTED:'Telegram отклонил отправку. Проверьте бота и чат.'};
 const list=node('div'),paging=node('div',undefined,'actions');
 async function load(before=''){
  const params=new URLSearchParams({kind});
  if(before)params.set('before',before);
  if(query)params.set('q',query);
  if(delivery)params.set('status',delivery);
  const page=await api('/admin/constructor-orders?'+params);
  if(!before){
   area.replaceChildren(node('h2',cut?'Заявки на распил':'Заказы из 3D'));
   const search=node('form',undefined,'actions'),[searchLabel,input]=field('Номер заявки или название проекта','q','search',query);
   const filterLabel=node('label','Статус доставки'),filter=node('select');
   filter.name='status';filter.setAttribute('aria-label','Статус доставки');
   for(const [value,title] of [['','Все статусы'],...Object.entries(status)]){
    const option=node('option',title);option.value=value;filter.append(option);
   }
   filter.value=delivery;filterLabel.append(filter);
   const apply=node('button','Найти');apply.type='submit';
   search.append(searchLabel,filterLabel,apply);
   if(query||delivery)search.append(button('Сбросить',()=>constructorOrderArchive(kind),true));
   search.append(button('Обновить',()=>constructorOrderArchive(kind,query,delivery),true));
   search.onsubmit=event=>{event.preventDefault();run(()=>constructorOrderArchive(kind,input.value.trim(),filter.value));};
   area.append(search);
   if(!page.telegram_configured)area.append(node('p','Telegram ещё не подключён. Файлы доступны здесь после обработки.','notice'));
   if(!page.items.length)area.append(node('p',query||delivery?'По заданным условиям заявки не найдены.':cut?'Заявок на распил пока нет.':'Из конструктора ещё не передавали заявки.','muted'));
   area.append(list,paging);
  }
  for(const order of page.items){
   if(!folders.has(order.sender_id)){
    const folder=node('details',undefined,'panel');
    folder.open=Boolean(query||delivery);
    folder.append(node('summary',[order.sender_name,order.sender_company,order.sender_email].filter(Boolean).join(' · ')));
    folders.set(order.sender_id,folder);list.append(folder);
   }
   const row=node('article',undefined,'order'),controls=node('div',undefined,'actions');
   const id=encodeURIComponent(order.order_id),base='/admin/constructor-orders/'+id;
   row.append(link(order.project_name,'/editor?order='+id),node('p',[
    order.display_number||order.order_id.slice(0,8),new Date(order.submitted_at).toLocaleString('ru-BY'),
    order.project_production_route?projectRouteNames[order.project_production_route]:cut?'Распил':null,
    order.project_version?'Версия 3D '+order.project_version:null,
    (cut||order.project_production_route)&&cutReviewLabel(order),status[order.status]
   ].filter(Boolean).join(' · '),'meta'));
   if(order.hardware_supply)row.append(node('p',hardwareSupplyNames[order.hardware_supply]));
   if(order.hardware_note)row.append(node('p',order.hardware_note,'meta'));
   if(errors[order.delivery_error])row.append(node('p',errors[order.delivery_error],'notice'));
   if(order.filename){
    const file=link(cut?'Скачать для БАЗИС-Раскроя':'Скачать файл для БАЗИС','/api/v2'+base+'/file','button secondary');
    file.download=order.filename;controls.append(file);
   }
   if(['failed','uncertain'].includes(order.status))controls.append(button('Повторить',async()=>{
    if(order.status==='uncertain'&&!await confirmAction('Повторить отправку?','Если Telegram уже получил файл, повторная отправка создаст второе сообщение.'))return;
    await api(base+'/retry','POST',{});await constructorOrderArchive(kind,query,delivery);
   },true));
   row.append(controls);folders.get(order.sender_id).append(row);
  }
  paging.replaceChildren();if(page.next)paging.append(button('Показать ещё',()=>load(page.next),true));
 }
 await load();
}
async function customerList(query='', before='', archived=false){
 const params=new URLSearchParams({q:query});
 if(before)params.set('before',before);
 if(archived)params.set('archived','true');
 const page=await api('/admin/customers?'+params),area=$('staff-content');
 if(!before){
  const search=node('form',undefined,'actions'),[label,input]=field('Поиск по email','q','search',query);
  search.append(label,node('button','Найти'));search.onsubmit=event=>{
   event.preventDefault();run(()=>customerList(input.value.trim(),'',archived));
  };
  const rows=node('div');rows.id='customer-access-rows';
  const switchList=button(archived?'К списку пользователей':'Корзина',()=>customerList(query,'',!archived),true);
  area.replaceChildren(node('h2',archived?'Корзина пользователей':'Пользователи'),search,switchList,rows);
 }
 const rows=$('customer-access-rows');
 if(!page.items.length&&!before)rows.append(node('p',archived&&!query?'Корзина пуста.':'Пользователи не найдены.','empty'));
 for(const user of page.items){
  const customerUrl='/admin/customers/'+user.user_id;
  if(archived){
   const card=node('article',undefined,'order');
   card.append(node('h3',user.email),node('p','В корзине с '+date(user.archived_at),'meta'),
    button('Восстановить',async()=>{
     if(!await confirmAction('Восстановить пользователя?',user.email+' вернётся в список с прежними правами.'))return;
     await api(customerUrl+'/restore','POST',{});
     await customerList(query,'',true);
     message('Пользователь восстановлен.');
    },true));
   rows.append(card);
   continue;
  }
  const form=node('form',undefined,'order');
  const controls=node('div',undefined,'actions customer-access-flags');
  const checkbox=(title,checked)=>{
   const label=node('label'),input=node('input');input.type='checkbox';input.checked=checked;
   label.append(input,title);controls.append(label);return input;
  };
  const cut=checkbox('Коммерческий распил',user.commercial_cut);
  const configured=user.constructor_configured??user.constructor;
  const constructor=checkbox('3D-конструктор',configured);
  const excel=checkbox('Деталировка Excel',user.excel_export);
  const assembly=checkbox('Схемы присадки и сборки PDF',user.assembly_pdf);
  const b3d=checkbox('Скачивание БАЗИС (.b3d)',user.b3d_download);
  b3d.parentElement.title='Только свои модели. Отправка заказа технологу доступна и без этой опции.';
  const deadline=user.constructor_access_until?new Date(user.constructor_access_until):null;
  const localDeadline=deadline?new Date(deadline.getTime()-deadline.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  const [untilLabel,until]=field('Доступ до','constructor_access_until','datetime-local',localDeadline);
  untilLabel.title='Местное время. Оставьте поле пустым для бессрочного доступа.';
  const syncConstructorOptions=()=>{assembly.disabled=b3d.disabled=until.disabled=!constructor.checked;};
  constructor.addEventListener('change',syncConstructorOptions);syncConstructorOptions();
  const disableNow=button('Отключить сейчас',async()=>{
   await api(customerUrl+'/access','PUT',{constructor:false});
   await customerList(query);
   message('Доступ к 3D-конструктору отключён.');
  },true);
  disableNow.disabled=!configured;
  controls.append(untilLabel,node('button','Сохранить доступ'),disableNow,
   button('Активность',()=>activityView({query:user.email,userId:user.user_id}),true),button('Удалить',async()=>{
   if(!await confirmAction('Переместить пользователя в корзину?',user.email+' потеряет доступ к кабинету. Учётную запись можно восстановить.'))return;
   await api(customerUrl,'DELETE');
   await customerList(query);
   message('Пользователь перемещён в корзину.');
  },true));
  form.append(node('h3',user.email),node('p',
   (user.email_verified?'Почта подтверждена':'Ожидает подтверждения почты')+
   (user.account_status==='active'?'':' · Доступ к аккаунту ограничен'),'meta'),
   node('p',user.constructor?(deadline?'3D-доступ действует до '+deadline.toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}):'3D-доступ бессрочный'):
    (configured?'Срок 3D-доступа истёк':'3D-доступ отключён'),'meta'),controls);
  form.onsubmit=event=>{
   event.preventDefault();run(async()=>{
    const body={commercial_cut:cut.checked,constructor:constructor.checked,excel_export:excel.checked};
    if(constructor.checked){
     body.assembly_pdf=assembly.checked;
     if(b3d.checked!==Boolean(user.b3d_download))body.b3d_download=b3d.checked;
     body.constructor_access_until=until.value===localDeadline?user.constructor_access_until:
      (until.value?new Date(until.value).toISOString():null);
    }
    await api(customerUrl+'/access','PUT',body);
    await customerList(query);
    message('Доступ сохранён.');
   });
  };
  rows.append(form);
 }
 if(page.next){
  const more=button('Показать ещё',async()=>{await customerList(query,page.next,archived);more.remove();},true);
  rows.append(more);
 }
}
async function staffQueue(after='',append=false){const area=$('staff-content'),d=await api('/orders?after='+encodeURIComponent(after));if(!append)area.replaceChildren(node('h2','Очередь заказов'));if(!d.items.length&&!append)area.append(node('p','Доступных заказов пока нет.','empty'));for(const o of d.items){const a=node('article',undefined,'order');a.append(node('h3',o.business_name||'Заказ'),node('p',statusLabels[o.workflow_status]||'Статус уточняется'));if(currentUser.roles.some(r=>['manager','admin'].includes(r)))a.append(link('Открыть деталировку','/editor?order='+encodeURIComponent(o.order_id),'button secondary'));if(o.workflow_status==='submitted'&&currentUser.roles.some(r=>['manager','admin'].includes(r)))a.append(button('Взять на проверку',async()=>{const reason=await reasonDialog('Начать проверку заказа?',o.business_name||'Заказ');if(!reason)return;await api('/orders/'+o.order_id+'/review','POST',{reason},{'If-Match':String(o.optimistic_lock_version)});await staffQueue();}));if(currentUser.roles.includes('admin'))a.append(button('Назначить менеджера',()=>assignmentForm(o),true));a.append(button('Файлы заказа',()=>staffOrderFiles(o),true));area.append(a);}if(d.next){const more=button('Показать ещё',async()=>{more.remove();await staffQueue(d.next,true);},true);area.append(more);}}
async function assignmentForm(order){const staff=await api('/admin/staff'),area=$('staff-content'),form=node('form',undefined,'panel');const[l,s]=selectField('Менеджер','manager_id',[['','Без менеджера'],...staff.items.filter(u=>u.role==='manager'&&u.account_status==='active').map(u=>[u.user_id,u.email])],order.assigned_manager_id||'');const[rl,r]=field('Причина назначения','reason','text','',true);r.minLength=3;form.append(node('h2','Назначение менеджера'),l,rl,node('button','Сохранить назначение'));form.onsubmit=e=>{e.preventDefault();run(async()=>{await api('/orders/'+order.order_id+'/assign-manager','POST',{manager_id:s.value||null,reason:r.value});await staffQueue();message('Назначение сохранено.');});};area.append(form);}
const fieldRoles={surveyor:'Замерщик',fabricator:'Цех · деталировка и документы',assembler:'Сборщик',installer:'Монтажник'};
const staffRoleTitles={manager:'Менеджер',production:'Конструктор · технолог и производство',...fieldRoles,accounting:'Бухгалтерия',viewer:'Просмотр',admin:'Администратор'};
const staffRoleOptions=()=>Object.entries(staffRoleTitles).map(([key,title])=>[key,title]);
async function staffList(){const d=await api('/admin/staff'),area=$('staff-content');area.replaceChildren(node('h2','Сотрудники'),node('p','Разрешение на скачивание .b3d действует только для своих проектов.','muted'));const t=table(['Email','Роль','Состояние','Управление'],d.items.map(u=>[u.email,staffRoleTitles[u.role]||u.role,u.account_status==='active'?'Активен':'Заблокирован','']));t.querySelectorAll('tbody tr').forEach((tr,i)=>{const u=d.items[i];tr.lastChild.append(button(u.account_status==='active'?'Заблокировать':'Разблокировать',async()=>{const blocked=u.account_status==='active';if(!await confirmAction(blocked?'Заблокировать сотрудника?':'Разблокировать сотрудника?',u.email+(blocked?'. Активные сессии будут отозваны.':'. Выданные права будут проверяться заново.')))return;await api('/admin/staff/'+u.user_id+'/state','PUT',{status:blocked?'blocked':'active'});await staffList();},true),button('Роль и разрешения',()=>grantForm(u),true));
 if(u.b3d_owner){
  tr.lastChild.append(node('span','БАЗИС .b3d · владелец','meta'));
 }else if(['manager','admin'].includes(u.role)){
  const toggle=button(u.b3d_download?'Отключить .b3d':'Разрешить .b3d',async()=>{
   try{
    await api('/admin/staff/'+u.user_id+'/b3d','PUT',{b3d_download:!u.b3d_download});
   }catch(error){
    if(error.status===422)throw Error('Проверьте, что сотрудник активен и имеет доступ к 3D-конструктору.');
    throw error;
   }
   await staffList();
   message(u.b3d_download?'Скачивание .b3d отключено.':'Скачивание .b3d разрешено.');
  },true);
  toggle.disabled=!u.b3d_download&&u.account_status!=='active';
  tr.lastChild.append(toggle);
 }
});area.append(t,button('Добавить сотрудника',staffCreate,true));}
async function staffCreate(){const f=node('form',undefined,'panel');const[el,email]=field('Email сотрудника','email','email','',true),[pl,password]=field('Временный пароль (от 12 символов)','password','password','',true);password.minLength=12;password.autocomplete='new-password';const[rl,role]=selectField('Роль','role',staffRoleOptions());f.append(node('h2','Новый сотрудник'),el,pl,rl,node('button','Создать сотрудника'));f.onsubmit=e=>{e.preventDefault();run(async()=>{await api('/admin/staff','POST',{email:email.value,password:password.value,role:role.value});password.value='';await staffList();message('Сотрудник создан. Разрешения выдаются отдельно.');});};$('staff-content').append(f);}
async function grantForm(user){const f=node('form',undefined,'panel');const[pl,p]=field('Точное разрешение (без *)','permission','text','',true),[sl,s]=selectField('Область доступа','scope',[['assigned','Назначенные заказы'],['order','Конкретный заказ'],['job','Конкретное производственное задание']]),[il,id]=field('ID области (для конкретного объекта)','scope_id');const[rl,role]=selectField('Роль сотрудника','role',staffRoleOptions(),user.role);f.append(node('h2','Доступ: '+user.email),rl,button('Изменить роль',async()=>{if(await confirmAction('Изменить роль сотрудника?',(staffRoleTitles[user.role]||user.role)+' → '+(staffRoleTitles[role.value]||role.value)+'. Прежние разрешения отзываются. При смене роли сотрудника производства или исполнителя доступ к назначенным файлам закрывается.')){await api('/admin/staff/'+user.user_id+'/role','PUT',{role:role.value});await staffList();}},true),pl,sl,il,node('button','Выдать точное разрешение'));if(Object.hasOwn(fieldRoles,user.role)){pl.hidden=sl.hidden=il.hidden=true;p.disabled=s.disabled=id.disabled=true;f.lastElementChild.remove();f.append(node('p','Файлы для этой роли назначает владелец проекта в разделе «Фотографии и документы».','muted'));}f.onsubmit=e=>{e.preventDefault();run(async()=>{if(p.value.includes('*'))throw new Error('Wildcard-разрешения запрещены.');if(!await confirmAction('Выдать разрешение?',p.value+' / '+s.value))return;await api('/admin/staff/'+user.user_id+'/grants','POST',{permission:p.value,scope_type:s.value,scope_id:id.value||null});message('Разрешение сохранено.');});};$('staff-content').append(f);}
async function auditList(){const d=await api('/admin/audit');$('staff-content').replaceChildren(node('h2','Журнал действий'),table(['Дата','Действие','Объект'],d.items.map(e=>[date(e.created_at),e.action,e.object_type])));}
async function catalogueView(){const d=await api('/catalogue/releases'),area=$('staff-content');area.replaceChildren(node('h2','Каталог'),node('p','Материал выбирается по точной идентичности. Поиск не меняет назначения в заказах.'));area.append(picker('Найти материал','materials',d.active_release,(m)=>message(materialLabel(m))),table(['Релиз','Дата','Состояние'],d.items.map(r=>[r.release_id,date(r.created_at),r.release_id===d.active_release?'Активный':'Архивный'])));}
async function financialView(){
 const [d,prices]=await Promise.all([api('/financial/defaults'),api('/financial/edging')]);
 const fields={},grid=table(['Оклейка','EVA, руб./м','PUR, руб./м'],[]);
 const kinds=[['edge_normal','Прямая 22/23 мм'],['edge_thick','Прямая 42/43 мм'],
  ['edge_complex','Сложная 22/23 мм'],['edge_complex_thick','Сложная 42/43 мм'],['edge_postforming','Постформинг по прямой']];
 for(const [key,name] of kinds){
  const tr=node('tr');tr.append(node('th',name));
  for(const [suffix,glue] of [['','EVA'],['_pur','PUR']]){
   const cell=node('td'),input=node('input');input.type='text';input.inputMode='decimal';input.size=9;
   input.setAttribute('aria-label',name+' · '+glue);input.value=Number(prices.rates[key+suffix]).toFixed(2).replace('.',',');
   fields[key+suffix]=input;cell.append(input);tr.append(cell);
  }
  grid.querySelector('tbody').append(tr);
 }
 const save=button('Сохранить тарифы оклейки',async()=>{
  const data={expected_version:prices.version};
  for(const [key,input] of Object.entries(fields)){
   const value=input.value.trim().replace(',','.');
   if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)||Number(value)<=0||Number(value)>100000)
    throw new Error('Проверьте цену в поле «'+input.getAttribute('aria-label')+'». Укажите рубли и копейки.');
   data[key]=value;
  }
  for(const [key,name] of kinds){
   const delta=Number(data[key+'_pur'])-Number(data[key]);
   if(delta<0||(!delta&&['edge_normal','edge_thick'].includes(key)))
    throw new Error('Проверьте тариф PUR для строки «'+name+'». Для прямой оклейки 23 и 43 мм он должен быть выше EVA.');
  }
  await api('/financial/edging','PUT',data);await financialView();message('Тарифы оклейки сохранены для новых расчётов.');
 });
 $('staff-content').replaceChildren(node('h2','Тарифы оклейки'),node('p',
  'Работа за погонный метр без стоимости ленты. Если длина или ширина готовой детали меньше 60 мм, все её оклеенные стороны считаются по сложному тарифу.','muted'),
  grid,save,node('p','Цены в ранее выданных расчётах не изменятся.','muted'),
  node('h2','Действующие версии расчёта'),table(['Профиль','Версия'],[['Производственный профиль',d.production_profile_id],['Тарифы',d.tariff_book_id],['Цены',d.price_book_id],['Скидки',d.discount_profile_id]]));
}
