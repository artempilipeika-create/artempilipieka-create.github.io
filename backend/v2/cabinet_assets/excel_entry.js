'use strict';
const importLabels=Object.fromEntries(MFEntry.fields);
const workshopEdges=Object.fromEntries(['x','X','х','Х','y','Y','у','У'].map(mark=>[mark,'present']));

async function downloadExcel(url){
 const response=await fetch(url,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok){
  const reason=(await response.json().catch(()=>({})))?.detail?.code;
  throw new Error(workspaceErrors[reason]||'Не удалось скачать деталировку Excel.');
 }
 const filename=response.headers.get('Content-Disposition')?.match(/filename=(MF-\d+\.xlsx)$/i)?.[1];
 await downloadCutFile(response,filename||'Деталировка.xlsx');
}

async function downloadCutFile(response,filename){
 const href=URL.createObjectURL(await response.blob()),file=link('Скачать файл',href);
 file.download=filename;document.body.append(file);file.click();file.remove();
 setTimeout(()=>URL.revokeObjectURL(href),30000);
}

function workshopDefinition(sheet){
 const headers=MFEntry.headers(sheet.rows,3,3);
 const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/х/g,'x').replace(/у/g,'y');
 const columns=[['A','No','position'],['B','длина(x)','length'],['C','ширина(y)','width'],['D','кол-во','qty'],
  ['E','x1','L1'],['F','x2','L2'],['G','y1','W1'],['H','y2','W2'],['I','примечание','comments']];
 if(!columns.every(([column,label])=>normalize(headers[column])===normalize(label)))return null;
 return {headers:Object.fromEntries(columns.map(([column])=>[column,headers[column]])),
  sheet_policy:{mode:'named',sheets:[sheet.name],header_row:3},mapping:Object.fromEntries(columns.map(([column,,field])=>[field,column])),
  inheritance:{enabled:true,confirmed:true,material_blocks:true,blank_resets:true,size_basis:'blank',default_texture:'length'},
  edge_dictionary:{...workshopEdges,'':'none'},units:{length:'mm',width:'mm'}};
}

function pastedEdge(mark,material,defaultEdge){
 if(!mark||/^(?:0|нет|no|n|[-—])$/i.test(mark))return {};
 if(/^(?:[xхyу+1]|да|true|yes)$/i.test(mark))return MFEntry.autoEdge(null,defaultEdge,!!material);
 const article=MFEntry.key(mark),matches=article?catalogueEdges.filter(edge=>MFEntry.key(edge.article)===article&&MFEntry.compatible(material,edge)):[];
 return matches.length===1?{edge_id:matches[0].edge_id,supply_source:'company',selection_mode:'manual'}:
  {edge_id:null,supply_source:'company',selection_mode:'manual',unresolved:true,pastedMark:mark};
}
function pasteCutRows(group,material,defaultEdge,initial=''){
 const first=group.rows[0].r,dialog=node('dialog',undefined,'cut-paste'),form=node('form'),error=node('p',undefined,'notice');
 const title=node('h2','Вставить строки из Excel');title.id='paste-cut-title';dialog.setAttribute('aria-labelledby',title.id);
 error.hidden=true;error.setAttribute('role','alert');
 const [layoutLabel,layout]=selectField('Порядок колонок без заголовков','layout',[
  ['sizes','Длина, ширина, количество'],['workshop','Бланк Martin Forest с колонкой №']]);
 const [textLabel,text]=field('Строки из Excel','rows','textarea',initial,true);text.rows=7;text.maxLength=500000;
 const actions=node('div',undefined,'actions'),cancel=node('button','Отмена','secondary');cancel.type='button';cancel.onclick=()=>dialog.close();
 actions.append(node('button','Добавить строки'),cancel);
 form.append(title,node('p',first.variant_id||first.custom_customer?first.materialLabel:'Материал можно выбрать после вставки.','muted'),
  node('p','Скопируйте диапазон деталей одного материала. Заголовки Excel распознаются автоматически.','muted'),layoutLabel,textLabel,error,actions);
 dialog.append(form);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();text.focus();
 form.onsubmit=event=>{
  event.preventDefault();
  try{
   const {parts,workshop}=MFEntry.pastedCutRows(text.value,layout.value);
   const placeholder=group.rows.length===1&&!hasDetailInput(first);
   if(manualRows.length+parts.length-Number(placeholder)>1000)throw new Error('В заказе может быть до 1 000 позиций.');
   const textures={'нет':'none','без текстуры':'none','0':'none','false':'none','n':'none',none:'none',
    'да':'length','по длине':'length','вдоль':'length','1':'length','true':'length','y':'length',length:'length',
    'по ширине':'width','поперёк':'width','поперек':'width',width:'width'};
   const inserted=parts.map((p,index)=>{
    const r=newGroupDetail(first);r.name=p.name||'';Object.assign(r,importedEdging(p.comments,r.edge_adhesive));
    r.length=p.length.replace(',','.');r.width=p.width.replace(',','.');
    const qty=MFEntry.num(p.qty);r.qty=Number.isFinite(qty)?qty:p.qty;
    if(workshop){
     const finished=MFEntry.gluedFinishedSizes(r.comments);
     r.size_basis=finished?'finished':'blank';
     if(finished)r.route='glued_18_18';
     if(r.grain==='unknown')r.grain='length';
    }
    if(p.texture){
     r.grain=textures[p.texture.toLowerCase()];
     if(!Object.hasOwn(grainNames,r.grain))throw new Error('Проверьте текстуру в строке '+(index+1)+' вставляемого диапазона.');
    }
    if(p.rotation){
     if(!/^(?:true|false|1|0|да|нет|y|n)$/i.test(p.rotation))throw new Error('Проверьте вращение в строке '+(index+1)+' вставляемого диапазона.');
     r.rotation=/^(?:true|1|да|y)$/i.test(p.rotation);
    }
    const edgeMaterial=MFEntry.finishedEdgeMaterial(material,r.route),edgeId=r.route==='glued_18_18'?edgeForRoute(material,r.route,defaultEdge):defaultEdge;
    r.edges=Object.fromEntries(sideNames.map(side=>[side,pastedEdge(p[side],edgeMaterial,edgeId)]));return r;
   });
   const index=placeholder?group.rows[0].index:group.rows.at(-1).index+1;
   manualRows.splice(index,Number(placeholder),...inserted);dirty=true;
   checkingCutRows=checkingCutRows||inserted.some(r=>cutRowIssues(r).length);
   activeMaterialDetail=inserted[0].detail_id;dialog.close();renderManual();focusCutRow(inserted[0].detail_id,'length');
   message('Добавлено строк из Excel — '+inserted.length+'.');
  }catch(e){error.hidden=false;error.textContent=e.message;}
 };
}

async function importForm(){
 $('import-panel')?.remove();
 const panel=node('section',undefined,'panel excel-entry');panel.id='import-panel';
 const top=node('div',undefined,'toolbar');top.append(node('h2','Загрузить Excel'),button('Закрыть импорт',()=>panel.remove(),true));panel.append(top);
 panel.append(node('p',editorOrder.commercial_cut?'Распознанные строки появятся в деталировке. Там можно поправить размеры, материал и кромку.':'Выберите файл. Колонки и материалы подберутся автоматически — перед импортом их можно поправить.','muted'));
 const [fl,file]=field('Файл Excel','file','file');file.accept='.xlsx,.xls';panel.append(fl);
 const manualLayout=node('input');manualLayout.type='checkbox';
 if(editorOrder.commercial_cut){
  const label=node('label','Выбрать колонки вручную','check-label');label.prepend(manualLayout);panel.append(label);
 }
 const area=node('div');panel.append(area);
 const details=$('manual-rows');if(editorOrder.commercial_cut&&details)details.before(panel);else content.append(panel);
 panel.scrollIntoView({block:'start'});file.focus();
 file.onchange=()=>run(async()=>{
  if(!file.files[0])return;
  const payload=await filePayload(file.files[0]);area.replaceChildren(node('p','Читаем Excel…'));
  await saveCutOrderName();
  const [book,saved]=await Promise.all([api('/imports/workbook','POST',{...payload,order_id:editorOrder.order_id}),api('/import-templates?order_id='+editorOrder.order_id)]);
  const templates=saved.items,detected=book.sheets.map(s=>({...MFEntry.detect(s.rows),sheet:s.name}));
  let activeTemplate=null,controls=new Map(),currentHeaders={},previewVersion=0;
  const recommended=[...detected].sort((a,b)=>b.score-a.score)[0];
  const workshopSheet=editorOrder.commercial_cut?book.sheets.find(workshopDefinition):null;
  const [sl,sheet]=selectField('Лист Excel','sheet',book.sheets.map(s=>[s.name,s.name+' ('+s.row_count+' строк)']),workshopSheet?.name||recommended.sheet);
  const [tl,template]=selectField('Шаблон Excel','template',[['','Определить автоматически'],
   ...(editorOrder.commercial_cut?[['workshop','Бланк Martin Forest']]:[]),...templates.map(t=>[t.template_revision_id,t.name+' · версия '+t.version])]);
  const [hl,header]=field('Последняя строка заголовка','header','number',1);header.min=1;header.max=100;
  const [hsl,headerStart]=field('Первая строка заголовка','header_start','number',1);headerStart.min=1;headerStart.max=100;
  const [dl,dataStart]=field('Первая строка деталей','data_start','number',2);dataStart.min=2;dataStart.max=10001;
  const [nl,name]=field('Название шаблона','template_name','text',file.files[0].name.replace(/\.[^.]+$/,''));name.maxLength=100;
  const saveLabel=node('label',undefined,'check-label'),saveTemplate=node('input');saveTemplate.type='checkbox';saveTemplate.checked=true;saveLabel.append(saveTemplate,node('span','Сохранить настройки как мой шаблон'));
  const [ul,units]=selectField('Единицы размеров','units',[['mm','мм'],['cm','см'],['m','м']],'mm');
  const [el,emptyEdges]=selectField('Пустая ячейка кромки','empty_edge',[['none','Без кромки'],['unknown','Нужно уточнение']],'none');
  const [il,inherit]=selectField('Где указан материал','inheritance',[['none','В каждой строке детали'],['fill','В колонке; пустые ячейки относятся к материалу выше'],['blocks','Отдельной строкой над блоком деталей']],'none');
  const [bl,basis]=selectField('Размеры в файле','size_basis',[['blank','Заготовки для распила'],['finished','Готовые детали с кромкой']],'finished');
  const [xl,texture]=selectField('Если текстура не указана','default_texture',[['','Уточнить в деталировке'],['length','По длине'],['width','По ширине'],['none','Без текстуры']],'');
  const grid=node('div'),rawPreview=node('details'),preview=node('div');preview.id='import-preview';
  const status=node('p',undefined,'notice'),settings=node('div',undefined,'grid');settings.append(sl,tl);
  if(editorOrder.commercial_cut)settings.append(bl,xl);
  const advanced=node('details');advanced.append(node('summary','Строки Excel, единицы и шаблон'),hsl,hl,dl,ul,el,il,saveLabel,nl);
  const cut=editorOrder.commercial_cut;
  const check=button(cut?'Добавить в деталировку':'Проверить деталировку',checkPreview);area.replaceChildren(settings,status,grid,advanced,rawPreview,check,preview);
  function currentSheet(){return book.sheets.find(s=>s.name===sheet.value);}
  function invalidate(){previewVersion++;preview.replaceChildren(node('p',cut?'Проверьте назначение колонок и добавьте строки.':'Настройки изменены. Нажмите «Проверить деталировку».','notice'));}
  function mapping(){return Object.fromEntries([...controls].filter(([,s])=>s.value).map(([f,s])=>[f,s.value]));}
  function drawMapping(definition=null){
   grid.replaceChildren();controls=new Map();
   const rows=currentSheet().rows;currentHeaders=MFEntry.headers(rows,Number(headerStart.value),Number(header.value));
   const cols=MFEntry.columns(rows);if(cols.length>80)throw new Error('В листе больше 80 колонок. Выберите лист с деталировкой.');
   const detected=MFEntry.detect(rows),guessed={};for(const [col,text]of Object.entries(currentHeaders)){const f=MFEntry.guess(text);if(f&&!guessed[f])guessed[f]=col;}
   const automatic=definition?.mapping||(detected.start===Number(headerStart.value)&&detected.end===Number(header.value)?detected.mapping:guessed);
   const form=node('div',undefined,'import-field-grid'),extra=node('details'),extraGrid=node('div',undefined,'import-field-grid');
   extra.append(node('summary','Дополнительные колонки'),extraGrid);
   MFEntry.fields.forEach(([f,label],index)=>{
    const options=[['','Нет колонки'],...cols.map((c,i)=>[c,(i+1)+'. '+(currentHeaders[c]??'Без заголовка')])];
    const [l,s]=selectField(label+' — колонка Excel','mapping_'+f,options,automatic[f]||'');
    s.onchange=invalidate;controls.set(f,s);(index<14?form:extraGrid).append(l);
   });
   if(template.value==='workshop'){
    const mappingDetails=node('details');mappingDetails.append(node('summary','Сопоставление колонок'),form,extra);grid.append(mappingDetails);
   }else grid.append(node('h3','Сопоставление колонок'),form,extra);
   rawPreview.replaceChildren(node('summary','Посмотреть исходные строки Excel'),table(['Строка',...cols.map(c=>currentHeaders[c]??'Без заголовка')],rows.filter(r=>r.row>=Number(dataStart.value)).slice(0,8).map(r=>[r.row,...cols.map(c=>r.cells[c]?.value??'')])));
  }
  function applySettings(def){
   header.value=def.sheet_policy.header_row;headerStart.value=def.sheet_policy.header_start||header.value;dataStart.value=def.sheet_policy.data_start||Number(header.value)+1;
   units.value=def.units.length||'mm';emptyEdges.value=def.edge_dictionary['']||'unknown';
   inherit.value=def.inheritance.material_blocks?'blocks':def.inheritance.fill_down?'fill':'none';
   basis.value=def.inheritance.size_basis||'finished';texture.value=def.inheritance.default_texture||'';
  }
  function selectSheet(){
   const rows=currentSheet().rows,detection=MFEntry.detect(rows);
   const workshop=editorOrder.commercial_cut?workshopDefinition(currentSheet()):null;
   if(workshop){
    activeTemplate=null;template.value='workshop';name.value='Бланк Martin Forest';saveTemplate.checked=false;
    applySettings(workshop);drawMapping(workshop);invalidate();
    status.textContent='Распознан бланк Martin Forest. Размеры берём из колонок заготовок, кромку — по отметкам Х и Y.';
    return;
   }
   activeTemplate=templates.find(t=>{
    const d=t.definition;if(!d.sheet_policy.sheets?.includes(sheet.value))return false;
    const h=MFEntry.headers(rows,d.sheet_policy.header_start||d.sheet_policy.header_row,d.sheet_policy.header_row);
    return Object.entries(d.headers).every(([c,v])=>(h[c]??null)===v);
   })||null;
   template.value=activeTemplate?.template_revision_id||'';
   if(activeTemplate){applySettings(activeTemplate.definition);name.value=activeTemplate.name;status.textContent='Применён шаблон «'+activeTemplate.name+'».';}
   else{
    basis.value='finished';texture.value='';saveTemplate.checked=true;
    headerStart.value=detection.start;header.value=detection.end;dataStart.value=detection.end+1;inherit.value=detection.blocks&&!detection.mapping.material&&!detection.mapping.article?'blocks':'none';
    status.textContent=detection.inferred.length?'Размеры предложены по числовым колонкам без заголовков. Проверьте «Длина» и «Ширина».':cut?'Колонки определены автоматически.':'Колонки определены автоматически. Проверьте назначения и нажмите «Проверить деталировку».';
   }
   drawMapping(activeTemplate?.definition);invalidate();
  }
  sheet.onchange=selectSheet;
  template.onchange=()=>{
   if(template.value==='workshop'){selectSheet();return;}
   activeTemplate=templates.find(t=>t.template_revision_id===template.value)||null;
   if(activeTemplate){applySettings(activeTemplate.definition);name.value=activeTemplate.name;}
   drawMapping(activeTemplate?.definition);invalidate();
  };
  for(const i of [header,headerStart])i.onchange=()=>{activeTemplate=null;template.value='';dataStart.value=Number(header.value)+1;drawMapping();invalidate();};
  for(const i of [dataStart,units,emptyEdges,inherit,name,saveTemplate,basis,texture])i.addEventListener('change',invalidate);
  function makeDefinition(){
   const map=mapping(),cols=Object.values(map);
   if(new Set(cols).size!==cols.length)throw new Error('Одна колонка назначена нескольким полям. Проверьте сопоставление.');
   for(const f of ['length','width','qty'])if(!map[f])throw new Error('Выберите колонку «'+importLabels[f]+'».');
   if(!cut&&!map.material&&!map.article&&inherit.value!=='blocks')throw new Error('Выберите колонку материала или режим «Отдельной строкой над блоком деталей».');
   const start=Number(headerStart.value),end=Number(header.value),first=Number(dataStart.value);
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end-start>2||end>100||!Number.isInteger(first)||first<=end)throw new Error('Проверьте строки заголовка и первую строку деталей.');
   const inherited=inherit.value==='none'?(activeTemplate?.definition.inheritance?.header_marker?{...activeTemplate.definition.inheritance}:{enabled:false,blank_resets:true}):{enabled:true,confirmed:true,blank_resets:true,...(inherit.value==='blocks'?{material_blocks:true}:{fill_down:true})};
   if(editorOrder.commercial_cut){inherited.size_basis=basis.value;inherited.default_texture=texture.value||null;}
   return {headers:Object.fromEntries(cols.map(c=>[c,currentHeaders[c]??null])),sheet_policy:{mode:'named',sheets:[sheet.value],header_row:end,...(start!==end?{header_start:start}:{}),...(first!==end+1?{data_start:first}:{})},mapping:map,inheritance:inherited,edge_dictionary:{'0':'none','нет':'none','no':'none','false':'none','-':'none','*':'present','1':'present',...(editorOrder.commercial_cut?workshopEdges:{}),...activeTemplate?.definition.edge_dictionary,'':emptyEdges.value},units:{...activeTemplate?.definition.units,length:units.value,width:units.value}};
  }
  async function checkPreview(){
   const definition=makeDefinition(),stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).filter(([k])=>k!=='revision_name').sort(([a],[b])=>a.localeCompare(b))):x);
   const same=activeTemplate&&stable(activeTemplate.definition)===stable(definition)&&activeTemplate.name===name.value.trim()&&(!saveTemplate.checked||activeTemplate.status==='active');
   const saved=same?activeTemplate:await api(activeTemplate?'/import-templates/'+activeTemplate.template_id+'/revisions':'/import-templates','POST',{name:name.value.trim()||'Мой Excel',order_id:editorOrder.order_id,definition,status:saveTemplate.checked?'active':'draft'});
   if(!same){activeTemplate={...saved,name:name.value.trim()||'Мой Excel',definition,status:saveTemplate.checked?'active':'draft'};if(saveTemplate.checked){templates.unshift(activeTemplate);const o=node('option',activeTemplate.name+' · версия '+saved.version);o.value=saved.template_revision_id;template.prepend(o);template.value=o.value;}}
   const result=await api('/imports/preview','POST',{...payload,order_id:editorOrder.order_id,template_revision_id:saved.template_revision_id,selected_sheets:[sheet.value],catalogue_release:catalogueRelease});
   if(cut){await applyCutImport(result);return;}
   const version=++previewVersion;
   renderExcelPreview(preview,result,version,()=>previewVersion);
  }
  selectSheet();
  const mapped=['length','width','qty'].every(k=>controls.get(k).value);
  const ready=cut?(template.value==='workshop'||activeTemplate||!MFEntry.detect(currentSheet().rows).inferred.length):
   controls.get('material').value||controls.get('article').value||inherit.value==='blocks';
  if(mapped&&ready&&!manualLayout.checked)await checkPreview();
 });
}

async function applyCutImport(result){
 const rows=result.rows.filter(r=>['valid','problematic'].includes(r.original.disposition));
 if(!rows.length)throw new Error('На листе нет деталей. Проверьте первую строку деталей.');
 const existing=manualRows.filter(r=>r.variant_id||r.custom_customer||hasDetailInput(r));
 if(existing.length+rows.length>1000)throw new Error('В заказе может быть до 1 000 позиций. Разделите файл на несколько заявок.');
 const choices={};
 for(const row of rows){
  const values=row.original.values;
  const inferred=row.resolution?.selected?null:MFEntry.exactMaterial(catalogueMaterials,values.article,values.material,values);
  const edges={};
  for(const side of sideNames){
   const edge=row.original.edges[side];
   if(edge.conflict||edge.raw_sku==null)continue;
   const matches=catalogueEdges.filter(e=>MFEntry.key(e.article)===MFEntry.key(edge.raw_sku));
   if(matches.length===1)edges[side]={edge_id:matches[0].edge_id,selection_mode:'manual'};
  }
  if(inferred||Object.keys(edges).length)choices[row.row_id]={variant_id:inferred?.variant_id||null,edges};
 }
 const fresh=await api('/orders/'+editorOrder.order_id);
 await api('/imports/'+result.import_id+'/confirm','POST',{mode:'add',choices},{'If-Match':String(fresh.optimistic_lock_version)});
 const draft=await api('/orders/'+editorOrder.order_id+'/draft/rows');editorOrder.optimistic_lock_version=draft.optimistic_lock_version;
 const order=new Map(rows.map((r,i)=>[r.row_id,i]));
 const added=draft.rows.filter(d=>order.has(d.source_row_id)&&!d.excluded_reason).sort((a,b)=>order.get(a.source_row_id)-order.get(b.source_row_id)).map(fromImported);
 const known=new Set(existing.flatMap(r=>[r.draft_row_id,r.glue_backing?.draft_row_id]).filter(Boolean));
 manualRows=MFEntry.recognizeGlueRows([...existing,...added.filter(r=>!known.has(r.draft_row_id))],catalogueMaterials);
 dirty=true;activeMaterialDetail=added[0]?.detail_id;checkingCutRows=true;
 await editorView();message('Добавлено строк из Excel — '+added.length+'.');
}

function renderExcelPreview(preview,result,version,currentVersion){
 const rows=result.rows.filter(r=>['valid','problematic'].includes(r.original.disposition));
 preview.replaceChildren(node('h3','Проверьте деталировку перед импортом'));
 const groups=MFEntry.previewGroups(rows),choices=new Map(),cards=node('div'),materials=[];
 const qty=rows.reduce((n,r)=>n+(Number.isInteger(MFEntry.num(r.original.values.qty))&&MFEntry.num(r.original.values.qty)>0?MFEntry.num(r.original.values.qty):0),0);
 preview.append(node('p','Материалов: '+groups.length+' · Позиций: '+rows.length+' · Деталей с корректным количеством: '+qty,'import-metrics'),cards);
 groups.forEach((group,groupIndex)=>{
  const first=group.rows[0],source=String(first.original.values.article||first.original.values.material||'Материал не указан');
  const candidates=catalogueMaterials.filter(m=>group.rows.every(r=>(r.resolution?.candidates||[]).includes(m.variant_id)));
  const exact=MFEntry.exactMaterial(catalogueMaterials,first.original.values.article,first.original.values.material,first.original.values);
  const selected=first.resolution?.selected?.variant_id||(candidates.length===1?candidates[0].variant_id:exact?.variant_id||null);
  let automaticSelection=!!selected&&!first.resolution?.selected?.variant_id;
  const state={...blankDetail(),variant_id:selected,materialLabel:materialLabel(catalogueMaterials.find(m=>m.variant_id===selected))};
  let defaultEdge=MFEntry.edgeDefault(catalogueMaterials.find(m=>m.variant_id===selected),catalogueEdges);
  const card=node('article',undefined,'material-group import-material-group'),settings=node('div',undefined,'material-settings'),status=node('p',undefined,'muted');
  card.append(node('h3','Материал '+(groupIndex+1)+': '+source),status,settings);
  const picker=catalogSelect(state,first.original.row-1),select=picker.querySelector('select');select.setAttribute('aria-label','Материал в строке '+first.original.row);settings.append(picker);
  const edgeArea=node('div');settings.append(edgeArea);
  const items=[];
  for(const r of group.rows){
   const rowChoice={variant_id:selected,edges:{}};
   for(const side of sideNames){
    const e=r.original.edges[side];const exact=e.raw_sku===null||e.raw_sku===undefined?[]:catalogueEdges.filter(x=>MFEntry.key(x.article)===MFEntry.key(e.raw_sku));
    rowChoice.edges[side]=e.conflict?{edge_id:null,unresolved:true,selection_mode:'manual'}:e.mark==='none'?{edge_id:null,selection_mode:'manual'}:exact.length===1?{edge_id:exact[0].edge_id,selection_mode:'manual'}:e.mark==='present'?{edge_id:defaultEdge,selection_mode:'auto',unresolved:!defaultEdge}:{edge_id:null,unresolved:true,selection_mode:'manual'};
   }
   choices.set(r.row_id,rowChoice);items.push({r,rowChoice});
  }
  const tableArea=node('div');card.append(tableArea);cards.append(card);
  materials.push({label:source,panel:card});
  function updateStatus(){status.textContent=state.custom_customer?'Свой материал клиента: '+state.custom_customer.name+'. Будет назначен всем '+group.rows.length+' строкам этой группы.':state.variant_id?(automaticSelection?'✓ Материал найден автоматически. Проверьте вариант и AUTO-кромку перед импортом.':'Материал выбран. Нажатие «Импортировать деталировку» подтвердит его для '+group.rows.length+' строк.'):candidates.length>1?'Есть несколько вариантов толщины или формата. Выберите нужный один раз для всего материала.':'Материал не найден. Найдите его в каталоге или создайте свой материал.';}
  function refreshEdges(){
   const m=state.custom_customer?{...state.custom_customer,family:'customer'}:catalogueMaterials.find(x=>x.variant_id===state.variant_id);
   edgeArea.replaceChildren(groupEdgePicker(m,defaultEdge,groupIndex+1,id=>{const previousDefault=defaultEdge;const applied=MFEntry.applyGroupEdgeSelection(items.map(x=>x.rowChoice),previousDefault,id);defaultEdge=id;refreshEdges();message(id?'Кромка материала применена к '+applied.changed+' отмеченным сторонам Excel.'+(applied.protectedSides?' Ручных исключений сохранено: '+applied.protectedSides+'.':''):'AUTO-кромка снята с '+applied.changed+' отмеченных сторон Excel.');}));
   for(const {rowChoice}of items){rowChoice.variant_id=state.variant_id;rowChoice.custom_customer=state.custom_customer?{...state.custom_customer,provided_sheets:state.provided_sheets,ownership_confirmed:true}:null;for(const side of sideNames)if(rowChoice.edges[side].selection_mode==='auto')rowChoice.edges[side]={...rowChoice.edges[side],edge_id:defaultEdge,unresolved:!defaultEdge};}
   renderRows();updateStatus();
  }
  function renderRows(){
   const t=table(['Строка Excel','Наименование','Длина','Ширина','Количество','Текстура','L1','L2','W1','W2','Комментарий','Проверка'],items.map(({r})=>{const v=r.original.values;return[r.original.row,v.name||'',v.length,v.width,v.qty,grainNames[v.texture]||'Уточнить','','','','',v.comments||'',(r.original.errors||[]).filter(e=>!sideNames.includes(e.field)).map(importIssue).join('; ')];}));
   t.querySelectorAll('tbody tr').forEach((tr,i)=>{
    const {r,rowChoice}=items[i];for(const [j,side]of sideNames.entries()){
     const e=rowChoice.edges[side],chooser=edgeChooser(e,side+' в строке '+r.original.row,next=>{rowChoice.edges[side]=next;},defaultEdge);
     tr.children[6+j].append(chooser.box);
    }
   });tableArea.replaceChildren(t);
  }
  picker.onMaterialChange=()=>{automaticSelection=false;defaultEdge=MFEntry.edgeDefault(catalogueMaterials.find(m=>m.variant_id===state.variant_id),catalogueEdges);refreshEdges();};refreshEdges();
 });
 if(editorOrder.commercial_cut&&materials.length){
  const switcher=node('div',undefined,'material-switcher');switcher.append(materialTabs('import-material',materials));cards.prepend(switcher);
 }
 preview.append(node('p','Материал и AUTO-кромка выбираются один раз на группу. При смене AUTO-кромки она сразу применяется ко всем отмеченным кромлением сторонам этого материала; пустые стороны и ручные исключения сохраняются. Строки с ошибками останутся для исправления.','muted'));
 preview.append(button('Импортировать деталировку',async()=>{
  if(version!==currentVersion())throw new Error('Настройки изменились. Повторите проверку деталировки.');
  if(!rows.length)throw new Error('На листе нет деталей. Проверьте первую строку деталей.');
  if(rows.length>1000)throw new Error('За один импорт можно добавить до 1000 позиций. Разделите файл на несколько заявок.');
  const confirmed=Object.fromEntries([...choices].map(([id,c])=>[id,{variant_id:c.variant_id||null,...(c.custom_customer?{custom_customer:c.custom_customer}:{}),edges:Object.fromEntries(Object.entries(c.edges).filter(([,e])=>!e.unresolved).map(([s,e])=>[s,{edge_id:e.edge_id||null,selection_mode:e.selection_mode}]))}]));
  const fresh=await api('/orders/'+editorOrder.order_id);
  await api('/imports/'+result.import_id+'/confirm','POST',{mode:'add',choices:confirmed},{'If-Match':String(fresh.optimistic_lock_version)});
  const draft=await api('/orders/'+editorOrder.order_id+'/draft/rows');editorOrder.optimistic_lock_version=draft.optimistic_lock_version;
  const ids=new Map(rows.map((r,i)=>[r.row_id,i])),added=draft.rows.filter(d=>ids.has(d.source_row_id)&&!d.excluded_reason).sort((a,b)=>ids.get(a.source_row_id)-ids.get(b.source_row_id));
  manualRows=manualRows.filter(r=>r.draft_row_id||r.variant_id||r.custom_customer||r.length||r.width||r.name||r.comments);
  for(const d of added)if(!manualRows.some(r=>r.draft_row_id===d.draft_row_id||r.glue_backing?.draft_row_id===d.draft_row_id))manualRows.push(fromImported(d));
  manualRows=MFEntry.recognizeGlueRows(manualRows,catalogueMaterials);
  dirty=true;await editorView();message('Импортировано '+added.length+' исходных позиций. Материалы и кромки сгруппированы; пары 18+18 показаны как готовые детали 36 мм.');
 }));
}
