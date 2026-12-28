import {productId,rename,isPanel} from './part-register.mjs';
import {evidenceView} from './import-review.mjs';
import {activeMaterials,extras,returnHelp,selectedChanges,fittingReview,compareModelGeometry} from './exchange-return.mjs';
import {validateChanges,applyChanges} from './mobility.mjs';
import {updateBlank} from './blanks-model.mjs';
import {arrangeBlocks,detachable,detachPanel,exportHistory,panelWarning,reviewedProducts,signature,compareMaps,panelDelta,panelSet} from './exchange-parts.mjs';

const element=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,run)=>Object.assign(element('button',text),{type:'button',onclick:run});
const size=it=>[it.blank_width_mm,it.blank_length_mm,it.blank_thickness_mm];
const format=values=>values.join(' × ')+' мм';
const free=(it,items)=>isPanel(it)&&!it.assistant_carcass&&!it.kitchen_trim&&!it.blank_binding&&!it.blank_shelf&&
 !it.blank_machining?.length&&!it.blank_cutouts?.length&&!it.blank_ceiling_step&&!it.blank_plinth_run&&!it.blank_hook&&
 !it.blank_edge_pull&&!it.blank_vent&&!it.blank_plinth_notch&&!it.blank_lamination&&!it.blank_cap_run&&!it.blank_grain?.grid&&!it.bazis_file&&
 !items.some(p=>p.blank_binding&&[p.blank_binding.left_id,p.blank_binding.right_id].includes(it.item_id));
export function products(items,previous={}){
 const groups=new Map();
 for(const it of items){
  const key=productId(it);
  if(!groups.has(key))groups.set(key,{key,name:it.blank_cap_run?it.name:it.assistant_carcass?.name||it.name,items:[],edits:[]});
  groups.get(key).items.push(it);
 }
 for(const g of groups.values()){
  const last=Object.hasOwn(previous,g.key)?previous[g.key]:[];
  const byId=new Map(last.map(p=>[p.item_id,p]));
  for(const p of g.items){
   const old=byId.get(p.item_id);
   if(!old)g.edits.push('Добавлено · '+p.name);
   else if(signature(old)!==signature(p)){
    const diff=[];
    for(const [keys,caption] of [[['name','production_note'],'обозначение'],[['width','height','depth'],'размер'],
      [['x','z','rotation','elevation_mm'],'положение'],[['body_variant_id','front_variant_id','part_materials'],'материал'],
      [['blank_edge_code','blank_edge_thickness_mm','blank_edge_materials'],'кромка'],[['blank_grain'],'направление рисунка'],[['blank_machining','blank_cutouts'],'обработка']]){
     if(keys.some(k=>signature(old[k])!==signature(p[k])))diff.push(caption);
    }
    g.edits.push(p.name+' · '+(diff.join(', ')||'изменены настройки'));
   }
   byId.delete(p.item_id);
  }
  for(const p of byId.values())g.edits.push('Удалено · '+p.name);
 }
 return [...groups.values()];
}
export function selectedScene(scene,keys){
 const selected=new Set(keys),items=scene.items.filter(p=>selected.has(productId(p)));
 if(!items.length)throw Error('Отметьте хотя бы одно изделие.');
 if(items.length===scene.items.length)return structuredClone(scene);
 const ids=new Set(items.map(p=>p.item_id)),groups=new Set(items.map(productId));
 for(const it of scene.items){
  const mine=ids.has(it.item_id),refs=[it.host_blank_id,it.blank_binding?.left_id,it.blank_binding?.right_id,...(it.blank_plinth_run??[]),...(it.blank_cap_run??[])].filter(Boolean);
  const cap=it.assistant_carcass?.row?.capGroup;
  if(!mine&&cap&&items.some(p=>p.assistant_carcass?.row?.capGroup===cap))throw Error('Включите в передачу весь ряд с общей закладной.');
  if(refs.some(key=>(ids.has(key)||groups.has(key))!==mine))throw Error('У изделий есть общие детали. Включите связанные изделия в одну передачу.');
 }
 // Project-wide worktops, skinali, kitchen runs and services must not be silently split.
 if(scene.plinths?.length||scene.wallPanels?.length||scene.countertops?.length||
   scene.items.some(it=>it.kitchen_trim||it.bazis_file&&it.module_type!=='blank')){
   throw Error('Кухонный ряд, панели и общие планки передаются вместе. Выберите весь проект.');
 }
 return structuredClone({...scene,items});
}
export function compareNative(items,report,lookup=()=>null){
 if(report?.schema!==1||!Array.isArray(report.panels)||!report.panels.length||report.panels.length>3500)throw Error('Выберите JSON отчёта панелей и присадки БАЗИС версии 1.');
 const seen=new Set(),byId=new Map(items.map(p=>[p.item_id,p]));
 const returned=report.kind==='mf-reopened-1',materials=returned?activeMaterials(items,lookup):new Map();
 if(report.kind!=null&&!returned)throw Error('Неизвестный вид отчёта. Выберите карту присадки или отчёт возврата.');
 const checks=report.panels.map(row=>{
  if(!row||typeof row.mark!=='string'||row.mark.length>60||typeof row.name!=='string'||row.name.length>250||
    typeof row.material!=='string'||row.material.length>250||!Array.isArray(row.size)||row.size.length!==3||
    !row.size.every(n=>Number.isFinite(n)&&n>0&&n<=10000)||!Array.isArray(row.holes)||row.holes.length>2500||
    (row.item!=null&&(typeof row.item!=='string'||row.item.length>400))||
    (row.edges!=null&&(!Array.isArray(row.edges)||row.edges.length>1000)))throw Error('В отчёте некорректная запись панели.');
  const it=byId.get(row.item);
  if(!it||!isPanel(it))return {label:row.mark+' · '+row.name,note:'Нет отдельной панели с таким идентификатором.'};
  if(seen.has(row.item))throw Error('В отчёте несколько панелей с одним идентификатором. Сверьте блок в БАЗИС.');
  seen.add(row.item);
  const local=size(it),changed=local.some((n,i)=>Math.abs(n-row.size[i])>.01);
  const label=row.mark+' · '+it.name+(it.name!==row.name?' → '+row.name:'');
  const notes=[format(local)+(changed?' → '+format(row.size):''),'отверстий в отчёте '+row.holes.length];
  const m=lookup(it.body_variant_id);
  if(row.material)notes.push('БАЗИС · '+row.material+(m?.name?' / проект · '+m.name:''));
  const oriented=!returned||row.axesVerified===true&&report.geometryVersion===2;
  const {notes:extra,actions:finishes}=extras(it,oriented?row:{...row,rectangle:false},materials,returned);
  if(!oriented)notes.push('Не подтверждено направление осей. Для переноса параметров проверьте поворот детали и сформируйте новый отчёт версии 2.');
  notes.push(...extra);
  let patch=it;
  const actions=[];
  if(changed){
   if(oriented&&(!returned||row.rectangle===true&&row.axis===it.blank_axis)&&free(it,items)&&row.size[2]===local[2]&&row.size.slice(0,2).every(v=>v>=10&&v<=6000&&Number.isInteger(2*v))){
    const apply=p=>updateBlank(p,{blank_width_mm:row.size[0],blank_length_mm:row.size[1]});
    patch=apply(it);actions.push({text:'Размер · '+format(row.size),apply});
    notes.push('Можно принять размеры.');
   }else notes.push('Измените размер и привязки через анкету.');
  }
  if(it.name!==row.name.trim()&&row.name.trim()&&row.name.length<=160){
   const apply=p=>rename(p,row.name,it.production_note||'');
   patch=apply(patch);actions.push({text:'Название · '+row.name.trim(),apply});notes.push('Можно принять название.');
  }
  return {label,note:notes.join(' · '),patch:patch!==it?patch:null,item:it,actions:[...actions,...finishes]};
 });
 for(const it of items)if(isPanel(it)&&!seen.has(it.item_id))checks.push({label:it.name,note:'Нет в отчёте. Деталь остаётся в проекте.'});
 return checks;
}

export function openExchange(app,scene,current,project,download,owner){
 if(!scene.items.length)throw Error('В проекте нет изделий.');
 const {adapter,bridge}=app,initial=JSON.stringify(scene);
 const ensure=()=>{
  if(scene!==current()||initial!==JSON.stringify(current()))throw Error('Проект изменился. Откройте сверку заново.');
 };
 const history=exportHistory(scene,owner,project),last=history.last,all=products(scene.items,last);
 const dialog=element('dialog','','mf-exchange'),top=element('div','','mf-ex-row');
 const close=()=>{dialog.close();dialog.remove();};
 top.append(element('h2','Сверка с БАЗИС'),button('Закрыть',close));
 const selection=new Map(),table=element('section'),message=element('p'),results=element('section');
 message.setAttribute('role','status');
 const mark=predicate=>{for(const g of all)selection.get(g.key).checked=predicate(g);};
 const controls=element('div','','mf-ex-row'),active=adapter.selected&&productId(adapter.selected);
 controls.append(button('Весь проект',()=>mark(()=>true)),button('Текущее изделие',()=>mark(g=>g.key===active)));
 if(last)controls.append(button('Только изменённые',()=>mark(g=>g.edits.length>0)));
 for(const g of all){
  const line=element('div'),label=element('label'),c=element('input');c.type='checkbox';c.checked=!active||g.key===active;
  selection.set(g.key,c);
  label.append(c,' '+g.name+' · '+g.items.length+' поз.');line.append(label);
  if(last){
   const d=element('details');d.append(element('summary',g.edits.length?'Изменений · '+g.edits.length:'Без изменений'));
   for(const v of g.edits)d.append(element('p',v));line.append(d);
  }
  table.append(line);
 }
 if(last)for(const id of Object.keys(last))if(!selection.has(id))table.append(element('p','Удалено из проекта · '+last[id][0]?.name+'. Проверьте прежний блок вручную.'));
 const file=element('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Отчёт БАЗИС');
 const pick=()=>all.filter(g=>selection.get(g.key).checked);
 const nested=element('input'),options=element('label');
 nested.type='checkbox';
 options.append(nested,' Разложить детали шкафа по узлам в БАЗИС');
 const details=element('details'),panelList=element('select');
 const changes=panelDelta(all,last);
 if(changes.length){
  const subset=element('details'),parts=[];
  subset.append(element('summary','Изменённые детали по выбору · '+changes.length),
   element('p','Сравнение с последней выгрузкой в этой вкладке. Здесь доступны ранее переданные обычные панели. Сначала загрузите ниже актуальный отчёт из БАЗИС.'),
   element('p',panelWarning+' Замена в модели вручную. История выгрузки изделия не изменится.'));
  for(const change of changes){
   const {title,item}=change,label=element('label'),check=element('input');
   check.type='checkbox';parts.push({check,...change});
   label.append(check,' '+title+' · '+item.name+' · '+format(size(item)));
   subset.append(label);
  }
  const status=element('p');
  const exportParts=button('Подготовить выбранные детали для сверки',async()=>{
   try{
    ensure();
    const chosen=parts.filter(p=>p.check.checked);
    if(!chosen.length)throw Error('Отметьте хотя бы одну деталь.');
    if(!lastDoc||chosen.some(p=>!reviewed.has(p.group)))
     throw Error('Для каждого изделия нужен полный актуальный отчёт из БАЗИС. Загрузите его ниже.');
    const selected=new Set(chosen.map(p=>p.item.item_id)),items=chosen.map(p=>p.item);
    const rows=compareNative(scene.items,lastDoc,id=>adapter.material(id)).filter(r=>selected.has(r.item?.item_id));
    if(rows.length!==items.length)throw Error('Проверьте соответствие деталей отчёту.');
    if(reference.files[0]&&(!comparison||comparison.doc!==lastDoc||comparison.file!==reference.files[0]))
     throw Error('Сначала завершите сверку двух карт.');
    const issues=comparison?.doc===lastDoc&&comparison.file===reference.files[0]?comparison.notes:[];
    if(!confirm('Сверьте с моделью перед подготовкой файла. Выбрано · '+rows.length+'.\n\n'+
     rows.slice(0,5).map(r=>r.label+' · '+r.note).join('\n')+
     (rows.length>5?'\nОстальные показаны в отчёте.':'')+
     (issues.length?'\n\nМежду картами · '+issues.length+' отличий и позиций для ручной проверки.\n'+issues.slice(0,3).join('\n'):'')+
     '\n\n'+panelWarning+'\nПодготовить файл?'))return;
    status.textContent='Проверка комплекта…';exportParts.disabled=true;
    await download({owner,scene:structuredClone(scene),suffix:' · Сверка деталей',prepare:payload=>panelSet(payload,items),
     downloaded(){status.textContent='Файл подготовлен. Деталей · '+items.length+'.';}});
    if(status.textContent==='Проверка комплекта…')status.textContent='Передача не выполнена. Проверьте сообщения конструктора.';
   }catch(e){status.textContent=e.message;}
   finally{exportParts.disabled=false;}
  });
  subset.append(exportParts,status);
  table.append(subset);
 }
 panelList.setAttribute('aria-label','Отдельная деталь');
 for(const g of all)for(const it of g.items.filter(detachable)){
  const opt=element('option',g.name+' · '+it.name+' · '+format(size(it)));
  opt.value=it.item_id;opt.selected=it.item_id===adapter.selected?.item_id;panelList.append(opt);
 }
 const partButton=button('Выгрузить одну деталь',async()=>{
  try{
   ensure();
   const part=scene.items.find(p=>p.item_id===panelList.value);
   if(!part)throw Error('Выберите панель.');
   message.textContent='Проверка комплекта…';
   await download({owner,scene:structuredClone(scene),suffix:' · Сверка · '+part.name,
    prepare:payload=>detachPanel(payload,part),panelMessage:panelWarning,downloaded:close});
   if(dialog.open)message.textContent='Деталь не выгружена. Проверьте комплект и доступ к экспорту.';
  }catch(e){message.textContent=e.message;}
 });
 details.append(element('summary','Отдельная деталь для сверки'),panelList,element('p',panelWarning),partButton);
 details.hidden=!panelList.options.length;
 const send=async mode=>{
  try{
   ensure();const groups=pick(),checked=selectedScene(scene,groups.map(g=>g.key));
   if(mode==='Обновление'&&groups.some(g=>!reviewed.has(g.key)))throw Error('Для обновления сверьте все панели каждого выбранного изделия. Если комплект изменился, создайте новую редакцию.');
   if(mode==='Обновление'&&lastDoc){
    if(reference.files[0]&&(!comparison||comparison.doc!==lastDoc||comparison.file!==reference.files[0]))
     throw Error('Дождитесь сверки исходной карты. Если есть ошибка, проверьте выбранный файл.');
    if(comparison?.doc===lastDoc&&comparison.file===reference.files[0]&&comparison.notes.length&&
       !confirm('Между двумя отчётами есть отличия или непроверенные позиции. Сверьте изменения до переноса.\n\n'+
        comparison.notes.slice(0,6).join('\n')+(comparison.notes.length>6?'\nОстальные показаны в сопоставлении карт.':'')+
        '\n\nПродолжить подготовку файла с данными сайта?'))return;
    const checks=compareNative(checked.items,lastDoc,id=>adapter.material(id)).filter(r=>r.actions?.length);
    if(checks.length&&!confirm('В отчёте есть отличия по '+checks.length+' деталям. В файл попадёт текущий вариант сайта.\n\n'+
     checks.slice(0,6).map(r=>r.label+' · '+r.actions.map(a=>a.text).join(', ')).join('\n')+
     (checks.length>6?'\nОстальные показаны в сверке.':'')+'\n\nПодготовить файл обновления?'))return;
   }
   message.textContent='Подготовка файла…';
   await download({owner,scene:checked,prepare:nested.checked?payload=>arrangeBlocks(payload,checked.items):null,
    suffix:' · '+mode+' '+new Date().toISOString().slice(0,16).replaceAll(':','-'),downloaded(){
    const snapshot=Object.fromEntries(groups.map(g=>[g.key,structuredClone(g.items)]));
    history.save(groups.length===all.length?snapshot:{...last,...snapshot});close();
   }});
   if(dialog.open)message.textContent='Передача не выполнена. Проверьте сообщения конструктора и доступ к экспорту.';
  }catch(e){message.textContent=e.message;}
 };
 const actions=element('div','','mf-ex-row');
 actions.append(button('Новая редакция',()=>send('Редакция')),button('Обновить выбранные',()=>send('Обновление')));
 let reviewed=new Set(),ticket=0,lastDoc=null,comparison=null;
 const maps=element('details'),reference=element('input'),compared=element('section');
 reference.type='file';reference.accept='.json,application/json';reference.setAttribute('aria-label','Первая карта присадки');
 maps.append(element('summary','Сопоставить две карты присадки'),element('p','Сначала выберите новый отчёт выше. Здесь загрузите исходный .mf-drilling.json для сверки отверстий или первый .mf-return.json для сравнения двух состояний модели. Оба файла останутся в браузере.'),reference,compared);
 const compare=async()=>{
  const first=reference.files[0],currentDoc=lastDoc;
  comparison=null;
  compared.replaceChildren();
  if(!first)return;
  if(!currentDoc){compared.textContent='Выберите новый отчёт выше.';return;}
  try{
   if(first.size>12*1024*1024)throw Error('Размер исходной карты превышает 12 МБ.');
   const text=await first.text();
   if(lastDoc!==currentDoc||!dialog.open||first!==reference.files[0])return;
   const original=JSON.parse(text.replace(/^\uFEFF/u,''));
   const result=compareMaps(original,currentDoc),geometry=compareModelGeometry(original,currentDoc);
   const notes=[...result.issues,...(geometry?.issues??[]),...(geometry?.unavailable??[])];
   comparison={doc:currentDoc,file:first,notes};
   compared.append(element('strong','Совпало по идентификатору · '+result.common+'. Сверено кромок по панелям · '+result.edges+'. Отличаются · '+result.issues.length+'.'));
   for(const issue of result.issues)compared.append(element('div',issue));
   if(geometry){
    const {panels,fittings,cuts,issues,unavailable}=geometry;
    compared.append(element('h3','Положение и обработка до и после правки'),
     element('p','Сверено положение панелей · '+panels+'. Фурнитура по меткам · '+fittings+'. Обработок в исходной модели · '+cuts+'. Изменений · '+issues.length+'. Без данных · '+unavailable.length+'.'),
     element('p','Смещение задано относительно начала модели. Проверяются оси объектов, концы участков контура, траектории и сечения. Радиусы дуг, содержимое фрагментов и посадку крепежа проверьте отдельно.'));
    for(const issue of issues)compared.append(element('div',issue));
    if(unavailable.length){
     const missed=element('details');missed.append(element('summary','Требуют ручной сверки · '+unavailable.length));
     for(const note of unavailable)missed.append(element('div',note));
     compared.append(missed);
    }
   }else compared.append(element('p','Для проверки положения и обработки нужны два отчёта возврата версии 2.'));
  }catch(e){if(lastDoc===currentDoc&&first===reference.files[0])compared.textContent=e.message;}
 };
 reference.onchange=compare;
 file.onchange=async()=>{
  const serial=++ticket;
  reviewed=new Set();lastDoc=null;compared.replaceChildren();results.replaceChildren();message.textContent='';
  try{
   const source=file.files[0];if(!source)return;
   if(source.size>12*1024*1024)throw Error('Размер отчёта превышает 12 МБ.');
   const doc=JSON.parse((await source.text()).replace(/^\uFEFF/u,''));if(serial!==ticket||!dialog.open)return;
   ensure();const rows=compareNative(scene.items,doc,id=>adapter.material(id)),checks=[];
   results.append(element('h3','Данные модели и проекта'),element('p','Ширина × длина × толщина. Отметьте изменения по одному. Размеры применимы для свободных прямоугольных деталей. Присадка остаётся для сверки.'));
   if(doc.kind==='mf-reopened-1')results.append(element('p','Вне сверки в модели · '+(Number.isSafeInteger(doc.outside)?doc.outside:'—')+'. Проверяются панели с кодами импортёра. Декор можно перенести при точном совпадении с одним материалом проекта. Толщина ПВХ и личные артикулы не заменяются.'));
   for(const note of fittingReview(doc))results.append(element('p',note));
   for(const r of rows){
    const box=element('div');
    box.append(element('strong',r.label),element('p',r.note));
    for(const {text,apply} of r.actions??[]){
     const label=element('label'),c=element('input');c.type='checkbox';
     label.append(c,' '+text);checks.push([c,r.item,apply]);box.append(label);
    }
    results.append(box);
   }
   reviewed=reviewedProducts(all,doc);
   lastDoc=doc;void compare();
   results.prepend(element('p','Полные комплекты для обновления · '+reviewed.size+' из '+all.length+'. Деталей в отчёте · '+doc.panels.length+'. В проекте · '+scene.items.filter(isPanel).length+'.'));
   if(!reviewed.size)message.textContent='Для обновления изделия нужен полный отчёт. Отдельные изменения можно принять ниже.';
   if(checks.length){
    const price=element('p'),use=button('Принять отмеченные изменения',()=>{
     try{
      ensure();if(!app.interaction.editable())throw Error('Откройте проект для редактирования.');
      const changed=selectedChanges(checks);
      if(!changed.length)throw Error('Выберите изменения для переноса.');
      validateChanges(adapter,changed);
      if(app.interaction.change('Изменения из отчёта БАЗИС',()=>applyChanges(adapter,changed)))close();
     }catch(e){price.textContent=e.message;}
    });
    let count=0;
    for(const [c] of checks)c.onchange=async()=>{
     const seq=++count;price.textContent='';
     try{
      const changed=selectedChanges(checks);
      if(!changed.length)return;
      ensure();const items=validateChanges(adapter,changed);
      if(!bridge.estimateAccess())return;
      price.textContent='Расчёт стоимости…';
      const next=await bridge.request('/3d-estimates/preview','POST',{...structuredClone(bridge.payload()),items});
      if(count===seq)price.textContent=(next.complete?'Стоимость':'Предварительно')+' · '+next.total+' '+next.currency;
     }catch(e){if(count===seq)price.textContent=e.message;}
    };
    results.append(price,use);
   }
  }catch(e){message.textContent=e.message;}
 };
 dialog.append(top,element('p','Сравнение с последней выгрузкой через это окно. Для сохранённого проекта сравнение доступно до закрытия вкладки, если в браузере достаточно места. Нумерация в неполном комплекте своя.'),controls,table,options,details,
  element('h3','Проверить изменения в БАЗИС'),returnHelp(element),file,results,maps,evidenceView(element),element('p','Обе команды создают файл для штатного импортёра. Для замены блока сохраните копию исходной модели и подтвердите замену в БАЗИС вручную.'),message,actions);
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
}
