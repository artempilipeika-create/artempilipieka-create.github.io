import {productId,rename,isPanel} from './part-register.mjs';
import {validateChanges,applyChanges} from './mobility.mjs';
import {updateBlank} from './blanks-model.mjs';

const element=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,run)=>Object.assign(element('button',text),{type:'button',onclick:run});
const size=it=>[it.blank_width_mm,it.blank_length_mm,it.blank_thickness_mm];
const format=values=>values.join(' × ')+' мм';
const exported=new Map();
const free=(it,items)=>isPanel(it)&&!it.assistant_carcass&&!it.kitchen_trim&&!it.blank_binding&&!it.blank_shelf&&
 !it.blank_machining?.length&&!it.blank_cutouts?.length&&!it.blank_ceiling_step&&!it.blank_plinth_run&&!it.blank_hook&&
 !it.blank_edge_pull&&!it.blank_vent&&!it.blank_plinth_notch&&!it.blank_lamination&&!it.bazis_file&&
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
   else if(JSON.stringify(old)!==JSON.stringify(p)){
    const diff=[];
    for(const [keys,caption] of [[['name','production_note'],'обозначение'],[['width','height','depth'],'размер'],
      [['x','z','rotation','elevation_mm'],'положение'],[['body_variant_id','front_variant_id','part_materials'],'материал'],
      [['blank_edge_code','blank_edge_thickness_mm'],'кромка'],[['blank_machining','blank_cutouts'],'обработка']]){
     if(keys.some(k=>JSON.stringify(old[k])!==JSON.stringify(p[k])))diff.push(caption);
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
 const checks=report.panels.map(row=>{
  if(!row||typeof row.mark!=='string'||row.mark.length>60||typeof row.name!=='string'||row.name.length>250||
    typeof row.material!=='string'||row.material.length>250||!Array.isArray(row.size)||row.size.length!==3||
    !row.size.every(n=>Number.isFinite(n)&&n>0&&n<=10000)||!Array.isArray(row.holes)||row.holes.length>2500||
    (row.item!=null&&typeof row.item!=='string'))throw Error('В отчёте некорректная запись панели.');
  const it=byId.get(row.item);
  if(!it||!isPanel(it))return {label:row.mark+' · '+row.name,note:'Нет отдельной панели с таким идентификатором.'};
  if(seen.has(row.item))throw Error('В отчёте несколько панелей с одним идентификатором. Сверьте блок в БАЗИС.');
  seen.add(row.item);
  const local=size(it),changed=local.some((n,i)=>Math.abs(n-row.size[i])>.01);
  const label=row.mark+' · '+it.name+(it.name!==row.name?' → '+row.name:'');
  const notes=[format(local)+(changed?' → '+format(row.size):''),'отверстий в отчёте '+row.holes.length];
  const m=lookup(it.body_variant_id);
  if(row.material)notes.push('БАЗИС · '+row.material+(m?.name?' / проект · '+m.name:''));
  let patch=it;
  if(changed){
   if(free(it,items)&&row.size[2]===local[2]&&row.size.slice(0,2).every(v=>v>=10&&v<=6000&&Number.isInteger(2*v))){
    patch=updateBlank(it,{blank_width_mm:row.size[0],blank_length_mm:row.size[1]});
    notes.push('Можно принять размеры.');
   }else notes.push('Измените размер и привязки через анкету.');
  }
  if(it.name!==row.name.trim()&&row.name.trim()&&row.name.length<=160){
   patch=rename(patch,row.name,it.production_note||'');notes.push('Можно принять название.');
  }
  return {label,note:notes.join(' · '),patch:patch!==it?patch:null};
 });
 for(const it of items)if(isPanel(it)&&!seen.has(it.item_id))checks.push({label:it.name,note:'Нет в отчёте. Деталь остаётся в проекте.'});
 return checks;
}

export function openExchange(app,scene,current,project,download){
 if(!scene.items.length)throw Error('В проекте нет изделий.');
 const {adapter,bridge}=app,initial=JSON.stringify(scene);
 const ensure=()=>{
  if(scene!==current()||initial!==JSON.stringify(current()))throw Error('Проект изменился. Откройте сверку заново.');
 };
 const key=String(project||''),last=exported.get(key),all=products(scene.items,last);
 const dialog=element('dialog','','mf-exchange'),top=element('div','','mf-ex-row');
 const close=()=>dialog.close();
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
 const send=async mode=>{
  try{
   ensure();const groups=pick(),checked=selectedScene(scene,groups.map(g=>g.key));
   if(mode==='Обновление'&&groups.some(g=>!reviewed.has(g.key)))throw Error('Для каждого обновляемого изделия нужен отчёт с совпадающими идентификаторами. Проверьте различия или снимите отметки с остальных изделий.');
   message.textContent='Подготовка файла…';
   await download({scene:checked,suffix:' · '+mode+' '+new Date().toISOString().slice(0,16).replaceAll(':','-'),downloaded(){
    const snapshot=Object.fromEntries(groups.map(g=>[g.key,structuredClone(g.items)]));
    if(exported.size>=4&&!exported.has(key))exported.delete(exported.keys().next().value);
    exported.set(key,groups.length===all.length?snapshot:{...last,...snapshot});close();
   }});
   if(dialog.open)message.textContent='Передача не выполнена. Проверьте сообщения конструктора и доступ к экспорту.';
  }catch(e){message.textContent=e.message;}
 };
 const actions=element('div','','mf-ex-row');
 actions.append(button('Новая редакция',()=>send('Редакция')),button('Обновить выбранные',()=>send('Обновление')));
 let reviewed=new Set(),ticket=0;
 file.onchange=async()=>{
  const serial=++ticket;
  reviewed=new Set();results.replaceChildren();message.textContent='';
  try{
   const source=file.files[0];if(!source)return;
   if(source.size>12*1024*1024)throw Error('Размер отчёта превышает 12 МБ.');
   const doc=JSON.parse(await source.text());if(serial!==ticket||!dialog.open)return;
   ensure();const rows=compareNative(scene.items,doc,id=>adapter.material(id)),checks=[];
   results.append(element('h3','Данные модели и проекта'),element('p','Ширина × длина × толщина. Проверьте ориентацию. Применяются только отмеченные названия и допустимые размеры свободных заготовок. Материалы и присадка остаются без изменений.'));
   for(const r of rows){
    const box=element('div'),label=element('label');
    if(r.patch){const c=element('input');c.type='checkbox';label.append(c);checks.push([c,r.patch]);}
    label.append(' '+r.label);box.append(label,element('p',r.note));results.append(box);
   }
   const ids=new Set(doc.panels.map(row=>row.item));
   reviewed=new Set(scene.items.filter(it=>isPanel(it)&&ids.has(it.item_id)).map(productId));
   if(!reviewed.size)throw Error('Нет совпадений по идентификаторам панелей. Выберите отчёт именно этого проекта.');
   if(checks.length){
    const price=element('p'),use=button('Принять отмеченные изменения',()=>{
     try{
      ensure();if(!app.interaction.editable())throw Error('Откройте проект для редактирования.');
      const changed=checks.filter(([c])=>c.checked).map(([,p])=>p);
      if(!changed.length)throw Error('Выберите изменения для переноса.');
      validateChanges(adapter,changed);
      if(app.interaction.change('Изменения из отчёта БАЗИС',()=>applyChanges(adapter,changed)))close();
     }catch(e){price.textContent=e.message;}
    });
    let count=0;
    for(const [c] of checks)c.onchange=async()=>{
     const seq=++count;price.textContent='';
     try{
      const changed=checks.filter(([box])=>box.checked).map(([,p])=>p);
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
 dialog.append(top,element('p','Выберите изделия для отдельного файла. Сравнение ведётся с последней выгрузкой через это окно до перезагрузки страницы. Нумерация в неполном комплекте своя.'),controls,table,
  element('h3','Проверить изменения в БАЗИС'),file,results,element('p','Обе команды создают файл для штатного импортёра. Для замены блока сохраните копию исходной модели и подтвердите замену в БАЗИС вручную.'),message,actions);
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
}
