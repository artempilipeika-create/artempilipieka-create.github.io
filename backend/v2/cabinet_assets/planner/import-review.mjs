// Read the existing importer evidence locally. A found fragment is not a
// measurement of the installed fitting. Never return notes, tokens or local paths.
const basename=s=>String(s??'').split(/[\\/]/).pop();
const clean=s=>String(s??'').replace(/[\u0000-\u001f]/g,' ').slice(0,200);
const kinds={groove:'Паз в пласти',rabbet:'Четверть',miter:'Запил 45°'};
const count=(map,k)=>map.set(k,(map.get(k)||0)+1);
const rows=(list,name)=>{
 if(!Array.isArray(list)||list.length>100000||list.some(r=>!r||typeof r!=='object'||Array.isArray(r)))
  throw Error('Не удалось прочитать раздел «'+name+'».');
 return list;
};
const n=v=>Number.isSafeInteger(v)&&v>=0;
export function checkImport(doc,sourceName,evidence,reportName){
 if(!/^martin-forest-bazis-native-v[1-9]\d*$/.test(doc?.format)||!doc.items?.length)
  throw Error('Выберите исходную выгрузку .mf-bazis.json.');
 if(evidence?.format!=='martin-forest-notes-evidence-v1'||!n(evidence.loaded)||!n(evidence.failed)||
    !Array.isArray(evidence.log)||evidence.log.length>150000||evidence.log.some(s=>typeof s!=='string'))
  throw Error('Выберите файл .notes-evidence.json из этой сборки.');
 const file=basename(sourceName);
 if(!file||!file.endsWith('.json')||basename(evidence.selectedExport)!==file||
    !basename(reportName).startsWith(file.slice(0,-5)+'.')||!basename(reportName).endsWith('.notes-evidence.json'))
  throw Error('Журнал указывает другую выгрузку. Выберите исходный файл и его журнал с прежними именами.');
 const items=rows(doc.items,'Передача'),materials=rows(evidence.materialChecks,'Материалы'),profiles=rows(evidence.profileChecks,'Профили');
 const issues=[],summary=[],planned=new Map(),found=new Map(),sources=new Map(),verified=new Map();
 let absent=0,pairs=0;
 const operation=op=>{if(!Object.hasOwn(kinds,op))throw Error('Неизвестный вид обработки панели.');count(planned,kinds[op]);};
 for(const it of items){
  if(it.wardrobe_blum_part)pairs++;
  else if(typeof it.source_file==='string'&&it.source_file)count(sources,it.source_file);
  else absent++;
  for(const op of rows(it.blank?.machining??[],'Обработка'))operation(op.kind);
  if(it.blank?.hanger?.pocket)operation('groove');
  if(it.blank?.edge_grip)count(planned,'edge-grip-groove');
 }
 for(const line of evidence.log){
  if(line.startsWith('НАЙДЕН: ')&&line.includes(' -> '))count(found,line.slice(8).split(' -> ')[0]);
  if(line.startsWith('ОШИБКА: МОДУЛЬ ')){
   const index=Number(/^ОШИБКА: МОДУЛЬ (\d+):/.exec(line)?.[1]);
   if(index>0&&index<=items.length)issues.push('Не загружена позиция '+index+' · '+clean(items[index-1].name||basename(items[index-1].source_file)));
  }
  if(line.startsWith('ОШИБКА КАРТЫ ПРИСАДКИ:'))issues.push('Импортёр сообщил об ошибке карты присадки.');
 }
 if(evidence.loaded!==items.length||evidence.failed)issues.push('Передано '+items.length+' позиций, загружено '+evidence.loaded+', ошибок загрузки '+evidence.failed+'.');
 if(evidence.assemblyPlacement?.error||evidence.assemblyPlacement?.applied===false)issues.push('Проверьте положение сборки в БАЗИС.');
 if(evidence.markError)issues.push('Не подтверждены маркировка, крепления или прифуговка.');
 if(evidence.notesRequested>evidence.notesVerified)issues.push('Часть производственных заметок не подтверждена.');
 let matched=0;
 for(const [key,qty] of sources){
  const reported=found.get(key)??0;
  if(qty!==reported)issues.push('Фрагмент '+clean(basename(key))+' · в передаче '+qty+', в журнале найдено '+reported+'.');
  matched+=Math.min(qty,reported);
 }
 for(const [key,qty] of found)if(!sources.has(key))issues.push('В журнале другой фрагмент · '+clean(basename(key))+' · '+qty+' шт.');
 if(absent)issues.push('Без имени исходного фрагмента · '+absent+'. Сверьте вручную.');
 if(pairs)summary.push('Позиций в парах Blum · '+pairs+'. Сверьте отдельно, у них нет построчной отметки поиска.');
 for(const m of materials){
  if(m.verified!==true||!Number.isFinite(m.actualThickness)||!Number.isFinite(m.expectedThickness)||Math.abs(m.actualThickness-m.expectedThickness)>.01)
   issues.push('Материал или толщина · '+clean(m.moduleName)+' · '+clean(m.panelName)+' · '+clean(m.expected)+' → '+clean(m.actual||'не прочитан'));
 }
 for(const p of profiles){
  if(p.verified!==true)issues.push('Не прошла проверка · '+clean(p.moduleName||p.article||'профиль')+' · '+clean(p.kind||'обработка или крепление'));
  else count(verified,p.kind);
 }
 for(const [name,qty] of planned){
  const amount=verified.get(name)??0;
  const text=(name==='edge-grip-groove'?'Паз под ручку':name)+' · подтверждено '+amount+' из '+qty;
  if(qty!==amount)issues.push(text);else summary.push(text);
 }
 if(evidence.materialErrors)issues.push('Импортёр сообщил об ошибках материала · '+evidence.materialErrors+'.');
 if(evidence.profileErrors)issues.push('Импортёр сообщил об ошибках профилей или обработки · '+evidence.profileErrors+'.');
 summary.unshift('Загружено позиций · '+evidence.loaded+' из '+items.length+'. Найдено по файлам · '+matched+'.',
  'В журнале проверок материалов · '+materials.length+', профилей и обработки · '+profiles.length+'.');
 return {issues,summary};
}

export function evidenceView(make){
 const box=make('details'),out=make('div');let ticket=0;
 box.append(make('summary','Сверить журнал импортёра и выгрузку'),make('p','Выберите файлы одной сборки с исходными именами. Сверка выполняется в этом браузере. Имена файлов могут совпадать у разных редакций.'));
 const inputs=['Выгрузка .mf-bazis.json','Журнал .notes-evidence.json'].map(title=>{
  const label=make('label',title),input=make('input');
  input.type='file';input.accept='.json,application/json';label.append(input);box.append(label);return input;
 });
 out.setAttribute('role','status');box.append(out);
 for(const input of inputs)input.onchange=async()=>{
  const seq=++ticket;
  out.replaceChildren();
  const files=inputs.map(i=>i.files[0]);
  if(!files.every(Boolean))return;
  try{
   if(files.some(f=>f.size>32*1024*1024))throw Error('Размер одного файла превышает 32 МБ.');
   const [source,log]=await Promise.all(files.map(async f=>JSON.parse((await f.text()).replace(/^\uFEFF/,''))));
   if(seq!==ticket||!box.isConnected)return;
   const result=checkImport(source,files[0].name,log,files[1].name);
   out.append(make('strong','Замечаний по журналу · '+result.issues.length));
   for(const text of [...result.summary,...result.issues.slice(0,200)])out.append(make('p',text));
   if(result.issues.length>200)out.append(make('p','Показаны первые 200 замечаний.'));
   out.append(make('small','Сравниваются записи при импорте. Найденный файл не подтверждает установку фурнитуры. После сохранения и повторного открытия проверьте модель и присадку отдельно.'));
  }catch(error){if(seq===ticket)out.textContent=error instanceof SyntaxError?'Не удалось прочитать JSON. Проверьте оба файла.':error.message;}
 };
 return box;
}
