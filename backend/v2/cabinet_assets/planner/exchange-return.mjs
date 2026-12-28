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
   const response=await fetch('/account/planner/bazis-return.js?v=1',{cache:'no-store',redirect:'error'});
   if(!response.ok||!response.headers.get('content-type')?.includes('javascript'))throw Error();
   const file=await response.blob();
   if(!box.isConnected)return;
   const a=make('a'),url=URL.createObjectURL(file);
   a.href=url;a.download='Martin_Forest_Return_v1.js';
   box.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='Файл подготовлен · '+a.download;
  }catch{status.textContent='Сценарий недоступен. Повторите загрузку позже.';}
  finally{link.disabled=false;}
 };
 box.append(make('summary','Как сверить модель после ручной правки'),link,status,
  make('p','1. Импортируйте изделие в БАЗИС через импортёр 9.9.103 или новее. Сохраните исходный файл .mf-bazis.json.'),
  make('p','2. Откройте одну редакцию модели, внесите правки и запустите сценарий возврата. Выберите исходный файл. Рядом появится отдельный .mf-return.json.'),
  make('p','3. Выберите отчёт ниже. Для сравнения отверстий укажите исходную карту .mf-drilling.json. Сверьте каждое изменение перед применением.'),
  make('p','Сценарий читает помеченные панели и сохраняет локальный отчёт. Копии с одинаковыми кодами нужно сверить отдельно. Проверьте на контрольном изделии перед использованием в цехе.'));
 return box;
}
