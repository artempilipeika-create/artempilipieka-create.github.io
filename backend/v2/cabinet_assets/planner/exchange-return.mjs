import {registerEdges,edgeEdit,edgeEditable,isPanel} from './part-register.mjs';
import {blankStockThickness} from './blanks-model.mjs';
import {canGrain} from './part-grain.mjs';

// Same bit order as project_sales_release.BLANK_SIDES. The thickness
// stored in BAZIS is the milling allowance, never the SKU of the tape.
const sides={side:['Перед','Зад','Низ','Верх'],horizontal:['Перед','Зад','Лево','Право'],
 front:['Право','Лево','Низ','Верх'],back:['Низ','Верх','Лево','Право']};
const safeName=v=>String(v||'').trim().normalize('NFC').replace(/\s+/gu,' ').toLocaleLowerCase('ru-RU');
const gauge=t=>Math.abs(t-2)<.0001?2:1;
const face=/:(?:drawer-\d+-\d+-face|drawer-\d+-face)$/;
export function activeMaterials(items,lookup){
 const result=new Map();
 for(const it of items){
  if(!isPanel(it)||!it.body_variant_id)continue;
  const m=lookup(it.body_variant_id);
  if(!m?.name||!(Number(m.thickness)>0))continue;
  const key=safeName(m.name);
  if(!key)continue;
  if(!result.has(key))result.set(key,new Map());
  result.get(key).set(it.body_variant_id,m);
 }
 return result;
}
export function extras(it,row,materials,returned){
 const notes=[],actions=[];
 const t=it.blank_thickness_mm;
 const square=returned&&row.axis===it.blank_axis&&row.rectangle===true&&t===row.size[2]&&
  !it.blank_cutouts?.length&&!it.blank_lamination&&!it.blank_plinth_run&&!it.blank_cap_run&&!it.kitchen_trim;
 if(returned&&!square)notes.push('Проверьте контур, оси и толщину. Ручной перенос параметров.');
 if(Array.isArray(row.edges)&&row.edges.length<=1000&&edgeEditable(it)){
  const names=sides[it.blank_axis],reg=registerEdges(it),seen=new Set();
  if(!names||!reg||row.edges.some(e=>!e||!names.includes(e.side)||e.clip!==true||![1,2].includes(e.thickness)||
      seen.has(e.side)||!seen.add(e.side))){
    notes.push('Сложная кромка или подрезка. Проверьте вручную.');
  }else{
   const code=names.map(n=>seen.has(n)?'1':'0').join('');
   if(row.edges.some(e=>e.thickness!==gauge(reg.t)))notes.push('Отличается припуск на прифуговку. Проверьте толщину ПВХ.');
   else if(code!==reg.code){
    const changes=names.flatMap((name,i)=>code[i]===reg.code[i]?[]:[(code[i]==='1'?'добавить · ':'снять · ')+name]);
    const summary='ПВХ '+reg.t+' мм · '+changes.join(', ');
    notes.push(summary);
    if(square&&!it.blank_edge_materials&&!it.blank_edge_pull){
     const apply=item=>{
      for(let i=0;i<4;i++)if(code[i]!==reg.code[i])item=edgeEdit(item,i,code[i]==='1',reg.t);
      if(registerEdges(item).code!==code)throw Error('Для этой панели действуют обязательные правила ПВХ.');
      return item;
     };
     try{apply(it);actions.push({text:summary,apply});}
     catch{notes.push('Обязательные торцы защищены. Схема ПВХ сохраняется.');}
    }else if(it.blank_edge_materials)notes.push('Назначенные вручную артикулы ПВХ сохранены.');
   }else notes.push('Стороны ПВХ и припуск совпадают.');
  }
 }
 if(returned&&['width','length'].includes(row.grain)&&canGrain(it)){
  const text='Направление рисунка по '+(row.grain==='width'?'ширине':'длине');
  notes.push(text);
  if(square&&row.grain!==(it.blank_grain?.axis??'length')&&!it.blank_grain?.grid&&!face.test(it.item_id)){
   actions.push({text,apply:item=>({...item,blank_grain:{axis:row.grain}})});
  }
 }
 if(square&&row.material&&t>=10&&!it.blank_grain?.grid){
  const found=materials.get(safeName(row.material));
  if(found?.size===1){
   const [[id,material]]=found;
   if(id!==it.body_variant_id&&Number(material.thickness)===blankStockThickness(it)){
    actions.push({text:'Материал из проекта · '+material.name,apply:item=>({...item,body_variant_id:id})});
   }
  }else if(found?.size)notes.push('Несколько декоров с этим названием. Выберите артикул в конструкторе.');
 }
 return {notes,actions};
}
export function selectedChanges(checks){
 const byId=new Map();
 for(const [input,item,apply] of checks){
  if(!input.checked)continue;
  const id=item.item_id,updated=apply(byId.get(id)??item);
  if(updated.item_id!==id)throw Error('Изменилась привязка. Откройте сверку заново.');
  byId.set(id,updated);
 }
 return [...byId.values()];
}
export function fittingReview(report){
 const data=report.kind==='mf-reopened-1'&&report.fittings;
 if(!data)return [];
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 if(!Array.isArray(data.rows)||data.rows.length>100000||!integer(data.unknown)||!integer(data.unreadable))
  throw Error('Проверьте раздел фурнитуры в отчёте.');
 const seen=new Set(),issues=[];let ok=0;
 for(const row of data.rows){
  if(!row||!integer(row.number)||!row.number||seen.has(row.number)||typeof row.label!=='string'||row.label.length>160||!integer(row.count))
   throw Error('Некорректная запись фурнитуры в отчёте.');
  seen.add(row.number);
  if(row.count===1)ok++;
  else issues.push('Позиция '+row.number+' · '+row.label+' · '+(row.count?'одинаковых меток в модели · '+row.count:'метка не найдена'));
 }
 if(data.unknown)issues.push('Метки другой выгрузки · '+data.unknown);
 if(data.unreadable)issues.push('Не удалось прочитать объектов · '+data.unreadable);
 return ['Фурнитура · совпало по меткам '+ok+' из '+seen.size+'. Установка, положение и крепёж требуют отдельной проверки.',...issues];
}
export function returnHelp(make){
 const box=make('details'),link=make('button','Скачать сценарий возврата БАЗИС'),status=make('p');
 status.setAttribute('role','status');
 link.type='button';
 link.onclick=async()=>{
  link.disabled=true;status.textContent='Подготовка файла…';
  try{
   const response=await fetch('/account/planner/bazis-return.js?v=2',{cache:'no-store',redirect:'error'});
   if(!response.ok||!response.headers.get('content-type')?.includes('javascript'))throw Error();
   const file=await response.blob();
   if(!box.isConnected)return;
   const a=make('a'),url=URL.createObjectURL(file);
   a.href=url;a.download='Martin_Forest_Return_v2.js';
   box.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='Файл подготовлен · '+a.download;
  }catch{status.textContent='Сценарий недоступен. Повторите загрузку позже.';}
  finally{link.disabled=false;}
 };
 box.append(make('summary','Как сверить модель после ручной правки'),link,status,
  make('p','1. Импортируйте изделие в БАЗИС через импортёр 9.9.103 или новее. Сохраните исходный файл .mf-bazis.json.'),
  make('p','2. Запустите сценарий возврата версии 2 до правки и ещё раз после неё. Открывайте одну редакцию модели и указывайте один и тот же исходный файл. Рядом сохранятся два отчёта .mf-return.json.'),
  make('p','3. Выберите новый отчёт ниже. В разделе «Сопоставить две карты присадки» выберите первый отчёт для сравнения положения деталей, фурнитуры и обработки. Если сохранилась только карта .mf-drilling.json, можно сравнить отверстия и размеры.'),
  make('p','Сценарий читает помеченные панели и сохраняет локальный отчёт. Копии с одинаковыми кодами нужно сверить отдельно. Проверьте на контрольном изделии перед использованием в цехе.'));
 return box;
}

// Read-only comparison of two reports from one import. All geometry is in millimetres.
// A missing shape must never be treated as an empty shape or as a successful check.
export function compareModelGeometry(before,after){
 if(before?.kind!=='mf-reopened-1'||after?.kind!=='mf-reopened-1'||
    before.geometryVersion!==2||after.geometryVersion!==2)return null;
 const issues=[],unavailable=[];
 let panels=0,fittings=0,cuts=0;
 const invalid=()=>{throw Error('Проверьте координаты и обработку в отчётах возврата.');};
 const numeric=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e7);
 function compareFrame(a,b,label){
  if(a==null||b==null){unavailable.push(label+' · нет координат');return false;}
  if(!numeric(a,12)||!numeric(b,12))invalid();
  const delta=a.map((v,i)=>b[i]-v);
  const mm=n=>String(Math.round(n*100)/100).replace('.',',');
  if(delta.slice(0,3).some(v=>Math.abs(v)>.01))
   issues.push(label+' · смещение XYZ, мм · '+delta.slice(0,3).map(mm).join(' / '));
  if(delta.some((v,i)=>i>=3&&Math.abs(v-delta[i%3])>.001))
   issues.push(label+' · изменено направление осей или отражение');
  return true;
 }
 function path(lines,directed=false){
  if(!Array.isArray(lines)||!lines.length||lines.length>2048)invalid();
  const segments=lines.map(line=>{
   if(!numeric(line,4))invalid();
   const v=line.map(n=>Math.round(n*1000));
   if(directed)return v.join(',');
   return [v.slice(0,2).join(','),v.slice(2).join(',')].sort().join('/');
  });
  return (directed?segments:segments.sort()).join('|');
 }
 function machining(values){
  if(!Array.isArray(values)||values.length>512)invalid();
  return values.map(c=>{
   if(!c||typeof c.name!=='string'||c.name.length>160||typeof c.type!=='string'||c.type.length>60)invalid();
   return {title:c.name||'Без названия',key:JSON.stringify([c.name,c.type,path(c.path,true),path(c.section)])};
  });
 }
 function inspectCut(a,b,label){
  if(a==null||b==null){unavailable.push(label+' · нет данных о пазах');return;}
  const old=machining(a),remaining=machining(b);
  cuts+=old.length;
  for(const entry of old){
   const match=remaining.findIndex(item=>item.key===entry.key);
   if(match!==-1)remaining.splice(match,1);
   else issues.push(label+' · удалена или изменена обработка «'+entry.title+'»');
  }
  for(const entry of remaining)issues.push(label+' · новая траектория, сечение или вид обработки «'+entry.title+'»');
 }
 const prior=new Map(before.panels.map(row=>[row.item,row]));
 for(const row of after.panels){
  const old=prior.get(row.item);
  if(!old)continue;
  const a=old.geometry,b=row.geometry,label=row.mark+' · '+row.name;
  if(compareFrame(a?.frame,b?.frame,label))panels++;
  if(!a?.outline||!b?.outline)unavailable.push(label+' · нет контура');
  else if(path(a.outline)!==path(b.outline))issues.push(label+' · изменены точки контура');
  inspectCut(a?.cuts,b?.cuts,label);
  if(old.grain!==row.grain)issues.push(label+' · изменено направление рисунка или нет данных о текстуре');
 }
 function byKey(report){
  const result=new Map();
  if(report.fittings==null)return result;
  fittingReview(report);
  const {rows,unknown,unreadable}=report.fittings;
  if(unknown||unreadable)unavailable.push('Фурнитура · посторонних меток '+unknown+', непрочитанных объектов '+unreadable);
  for(const row of rows){
   if(typeof row.key!=='string'||!row.key||row.key.length>1500||result.has(row.key))invalid();
   result.set(row.key,row);
  }
  return result;
 }
 const source=byKey(before),target=byKey(after);
 for(const [key,a] of source){
  const b=target.get(key),label='Позиция '+a.number+' · '+a.label;
  target.delete(key);
  if(!b){issues.push(label+' · другой исходный фрагмент или метка отсутствует в новом отчёте');continue;}
  if(a.count!==1||b.count!==1){issues.push(label+' · количество меток '+a.count+' → '+b.count+'. Сверьте вручную.');continue;}
  if(compareFrame(a.frame,b.frame,label))fittings++;
 }
 for(const b of target.values())issues.push('Позиция '+b.number+' · '+b.label+' · новая метка фурнитуры');
 return {issues,unavailable,panels,fittings,cuts};
}
