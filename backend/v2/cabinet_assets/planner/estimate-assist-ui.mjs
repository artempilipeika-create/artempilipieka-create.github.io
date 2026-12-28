import {estimateMoney} from './pricing-currency.mjs';
import {compareBazis,budgetResult,readMoney,reasons,reviewGroups,suggestedChanges,updateDecisions} from './estimate-decisions.mjs';
import {budgetChoices,commitProposal,priceVariant,proposalPayload} from './project-proposal.mjs';

const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
function button(text,onclick,primary=false){
  return Object.assign(el('button',text,primary?'assist-primary':'secondary'),{type:'button',onclick});
}
function field(parent,text,placeholder='',numeric=true){
  const label=el('label',text),input=el('input');
  input.placeholder=placeholder;
  if(numeric)input.inputMode='decimal';
  label.append(input);parent.append(label);
  return input;
}
const checkbox=()=>Object.assign(el('input'),{type:'checkbox'});
const preview=(ui,scene)=>ui.app.bridge.request('/3d-estimates/preview','POST',scene);
function panel(ui,id,title){
  const {bridge}=ui.app,key=ui.key,quote=ui.quote,source=bridge.payload();
  const dialog=el('dialog','','planner-assist'),header=el('div','','assist-head');
  const body=el('div','','assist-body'),status=el('div','','assist-status'),footer=el('div','','assist-foot');
  dialog.id=id;
  const close=()=>dialog.close();
  const current=()=>dialog.open&&ui.dialog.open&&key===ui.key&&bridge.quickEstimateAccess()&&!ui.app.workspace.isClient();
  header.append(el('h2',title),button('Закрыть',close));
  status.setAttribute('role','status');footer.append(status);dialog.append(header,body,footer);
  document.body.append(dialog);
  const unsubscribe=bridge.subscribe(reason=>{if(reason==='before-project'||!current())close();});
  ui.dialog.addEventListener('close',close);
  dialog.addEventListener('close',()=>{unsubscribe();ui.dialog.removeEventListener('close',close);dialog.remove();},{once:true});
  dialog.showModal();
  const money=cents=>cents==null?'Уточняется':estimateMoney(cents/100,quote.currency);
  return {dialog,body,status,footer,close,current,quote,source,money};
}

function bazisCheck(ui){
  const {body,status,quote,current}=panel(ui,'estimate-bazis','Сверка с БАЗИС');
  const input=el('input'),out=el('div');input.type='file';input.accept='.json';input.setAttribute('aria-label','Карта присадки БАЗИС');
  body.append(el('p','Выберите файл .mf-drilling.json после импорта этой кухни в БАЗИС. Проверка выполняется здесь, файл остаётся на компьютере.'),input,out);
  status.textContent='Сверка не меняет смету. Для проверки кромок нужна карта из выпуска для цеха.';
  input.onchange=async()=>{
    const file=input.files[0];out.replaceChildren();if(!file)return;
    try{
      if(file.size>8000000)throw Error('Размер файла превышает 8 МБ.');
      const text=await file.text();
      if(!current()||input.files[0]!==file)return;
      const r=compareBazis(quote,JSON.parse(text.replace(/^\uFEFF/u,'')));
      out.append(el('h3','Деталей в смете — '+r.planned+', в БАЗИС — '+r.actual),
        el('p','Сопоставлено по идентификатору — '+r.matched+'. Материал совпал у '+r.materials+'. Проверены кромки у '+r.edgeChecks+' из '+r.planned+'.'),
        el('h3','Присадка панелей по диаметрам'));
      let diff=0;
      if(r.euro.estimate||r.euro.actual){
        const {estimate,actual}=r.euro;
        if(estimate!==actual)diff++;
        out.append(el(estimate===actual?'p':'strong','Еврозапил · Ø35 × 20 мм · по стяжкам AKS 13267 нужно '+estimate+
          ', в карте БАЗИС '+actual+'. '+(estimate===actual?'Входит в цену стыка.':'Перед выпуском сверьте обе столешницы.')),el('br'));
      }
      for(const row of r.drills){
        const delta=row.actual-row.estimate;
        if(delta)diff++;
        out.append(el(delta?'strong':'p','Ø'+row.d+' мм · в смете '+row.estimate+', в БАЗИС '+row.actual+
          (delta?' · разница '+(delta>0?'+':'')+delta:'')+' шт.'),el('br'));
      }
      if(r.frame||r.pilots)out.append(el('p','Отдельно от панелей учитываются отверстия рамки Z1 ('+r.frame+') и метки Ø0,1 мм ('+r.pilots+').'));
      if(r.issues.length)out.append(el('h3','Проверить позиции'));
      for(const issue of r.issues.slice(0,100))out.append(el('p',issue));
      if(r.issues.length>100)out.append(el('p','Ещё замечаний — '+(r.issues.length-100)));
      out.append(el('p','Проверяются размеры, материалы, доступные кромки и количество отверстий по диаметру. Координаты, глубины и артикулы крепежа проверяются по производственной карте.'));
      status.textContent='Замечаний по деталям — '+r.issues.length+'. Расхождений по диаметрам — '+diff+
        (r.edgeChecks<r.planned?'. Часть кромок без проверки.':'.');
    }catch(error){status.textContent=error instanceof SyntaxError?'Файл не читается. Выберите JSON из БАЗИС.':error.message;}
  };
}

export function reviewOne(ui,row){
  if(!ui.app.bridge.quickEstimateAccess?.()||ui.app.workspace?.isClient()||!ui.dialog.open||!row.review?.editable)return;
  review(ui,new Map([[row.review.kind,[row]]]),null,true);
}
export function assistActions(ui){
  const actions=el('div','','assist-actions');
  const groups=reviewGroups(ui.quote);
  if(groups.size)actions.append(button('Уточнения сметы · '+ui.quote.missing,()=>review(ui,groups)));
  if(ui.app.adapter.items.some(it=>it.assistant_carcass?.spec.kitchenModel)){
    actions.append(button('Подобрать под бюджет клиента',()=>budget(ui)));
  }
  if(ui.quote.bazisParts?.length)actions.append(button('Сверить с БАЗИС',()=>bazisCheck(ui)));
  return actions;
}

function worktopPicker(ui,plan,{current,close,quote,busy}){
  const {app}=ui,box=el('div','','worktop-choice'),select=el('select'),note=el('small');
  note.setAttribute('role','status');
  select.setAttribute('aria-label','Подходящий формат столешницы');
  for(const entry of plan.choices){
    const size=[entry.length,entry.width,entry.thickness].join(' × ')+' мм';
    select.append(new Option(entry.title+' · '+size+(entry.sameDecor?' · тот же декор':'')+(entry.priced?'':' · уточнить цену'),entry.id));
  }
  let pending=null,revision=0;
  const valid=()=>current()&&ui.quote?.fingerprint===quote.fingerprint;
  const action=button('Проверить формат',async()=>{
    if(!valid())return;
    if(busy()){
      note.textContent='Сначала примените или снимите выбранные уточнения сметы.';
      return;
    }
    const request=++revision;
    action.disabled=true;
    try{
      if(pending){
        commitProposal(app,pending,'Смена формата столешницы');
        close();ui.sync(true);
        return;
      }
      const entry=plan.choices.find(v=>v.id===select.value);
      const material=await app.bridge.request('/catalogue/materials/'+encodeURIComponent(entry.id));
      if(!valid()||revision!==request)return;
      if(material.variant_id!==entry.id||['length','width','thickness'].some(k=>Number(material[k])!==entry[k]))
        throw Error('Формат изменился в каталоге. Пересчитайте смету.');
      app.bridge.cacheMaterial(material);
      const state=priceVariant(app.adapter,[{kind:'countertop',material,plan}]);
      const result=await preview(ui,proposalPayload(app.bridge.payload(),state,app.bridge));
      if(!valid()||revision!==request)return;
      if(result.stockConflicts?.some(c=>c.worktop?.members.some(id=>plan.members.includes(id))||plan.members.includes(c.itemId)))
        throw Error('Выбранная заготовка не подходит для всех участков. Проверьте раскрой.');
      pending=state;
      const total=estimateMoney(result.total,result.currency);
      note.textContent=(result.complete?'Смета после замены · ':'Предварительно · ')+total+
        (result.missing?' · осталось уточнить '+result.missing:'')+'. Изменится материал столешницы. Модулей в группе — '+plan.members.length+'.';
      action.textContent='Применить формат';action.className='assist-primary';
    }catch(error){note.textContent=error.message;}
    finally{if(request===revision)action.disabled=false;}
  });
  select.onchange=()=>{++revision;pending=null;action.disabled=false;action.textContent='Проверить формат';action.className='secondary';note.textContent='';};
  box.append(select,action,note);
  return box;
}

function review(ui,groups,variant=null,one=false){
  const {app}=ui;
  const panelTitle=variant?'Уточнения комплектации':'Уточнения сметы';
  const {body,footer,status,close,current,quote:original,source:initial,money}=panel(ui,'estimate-review',panelTitle);
  const quote=variant?.after??original,source=variant?.payload??initial;
  const controls=el('div','','assist-fields'),selected=new Set();
  const mode=el('select');
  mode.append(new Option('Согласовать сумму','amount'),new Option('Уже учтено в другой строке','included'));
  if(!variant)mode.append(new Option('Отменить согласование','reset'));
  const label=el('label','Решение');label.append(mode);controls.append(label);
  const value=field(controls,'За каждую строку, '+quote.currency,'0,00');
  const summary=el('p','','assist-summary');
  if(variant)body.append(el('p','Уточнения сохранятся в проекте при применении этой комплектации.','assist-summary'));
  const editable=[...groups.values()].some(rows=>rows.some(row=>row.review?.editable));
  if(editable)body.append(el('p','Выберите проверенные позиции. Сумма задаётся за всю строку по себестоимости. Наценка добавится при расчёте.'),controls,summary);
  let pending=null,revision=0;
  const apply=button('Пересчитать',async()=>{
    if(pending){
      if(!current())return;
      if(!ui.quote||ui.quote.fingerprint!==original.fingerprint){
        status.textContent='Дождитесь обновления сметы. При изменении цен откройте уточнения заново.';
        return;
      }
      if(variant){
        close();
        variant.confirm(pending);
        return;
      }
      if(ui.changePricing('Уточнения сметы',scene=>{scene.estimateDecisions=pending;})){
        close();ui.sync(true);
      }
      return;
    }
    const request=revision;
    try{
      const rows=[...selected];
      const next=updateDecisions(source.estimateDecisions,rows,mode.value,value.value,quote.currency);
      apply.disabled=true;status.textContent='Считаем итог…';
      const result=await preview(ui,{...source,estimateDecisions:next});
      if(request!==revision||!current())return;
      const checked=[...reviewGroups(result).values()].flat();
      const matches=rows.every(row=>checked.some(r=>r.review?.id===row.review.id&&r.review.confirmed===(mode.value!=='reset')));
      if(!matches)throw Error('Состав строк изменился. Откройте уточнения заново.');
      pending=next;
      status.textContent='Итог с монтажом · '+estimateMoney(quote.total,quote.currency)+' → '+estimateMoney(result.total,result.currency)+
        ' · Осталось уточнить '+result.missing;
      apply.textContent='Применить к '+rows.length+' поз.';
    }catch(error){if(request===revision)status.textContent=error.message;}
    finally{if(request===revision)apply.disabled=false;}
  },true);
  if(editable)footer.append(apply);
  function update(){
    ++revision;pending=null;apply.textContent='Пересчитать';apply.disabled=!selected.size;
    value.parentElement.hidden=mode.value!=='amount';
    const cents=readMoney(value.value);
    summary.textContent='Выбрано '+selected.size+(mode.value==='amount'&&cents?' · '+money(cents)+' × '+selected.size+' = '+money(cents*selected.size):'');
    status.textContent=mode.value==='included'?'Отметьте только работы и материалы, стоимость которых уже включена.':'Осталось уточнить '+quote.missing+' поз.';
  }
  mode.onchange=update;value.oninput=update;update();
  for(const [kind,rows] of groups){
    const section=el('details'),count=rows.filter(row=>row.amount==null).length;
    section.append(el('summary',reasons[kind]+' · '+count+' из '+rows.length));
    const boxes=[],all=checkbox(),toggle=el('label','','assist-pick');
    toggle.append(all,'Выбрать доступные строки группы');section.append(toggle);
    const set=(input,row)=>{
      if(input.checked)selected.add(row);else selected.delete(row);
      const n=boxes.filter(b=>b.input.checked).length;
      all.indeterminate=n>0&&n<boxes.length;all.checked=n===boxes.length;
      update();
    };
    all.onchange=()=>{
      const on=all.checked;
      for(const {input,row} of boxes){input.checked=on;set(input,row);}
    };
    for(const row of rows){
      const line=el('div','','assist-row'),check=checkbox(),info=el('div'),target=el('div','','assist-links');
      const title=el('label','','assist-pick');title.append(check,el('strong',row.name));
      check.disabled=!row.review?.editable;
      if(!check.disabled){
        boxes.push({input:check,row});check.onchange=()=>set(check,row);
        if(one){section.open=true;check.checked=true;set(check,row);}
      }
      const detail=[row.article,row.qty==null?'':row.qty+' '+row.unit,row.review?.reason??row.reason];
      if(row.review?.confirmed)detail.push(row.source,estimateMoney(row.base,quote.currency));
      const plan=!variant&&quote.stockConflicts?.find(c=>c.key===row.key&&c.worktop)?.worktop;
      if(check.disabled&&!plan)detail.push('Сначала проверьте конструкцию');
      info.append(plan?el('strong',row.name):title,el('small',detail.filter(Boolean).join(' · ')));
      if(plan?.choices.length){
        section.open=true;
        info.append(worktopPicker(ui,plan,{current,close,quote,busy:()=>selected.size>0}));
      }
      if(!variant)for(const id of plan?.members.slice(0,1)??row.review?.itemIds??[]){
        const it=app.adapter.items.find(i=>i.item_id===id);
        if(!it)continue;
        target.append(button('Показать · '+(it.assistant_carcass?.name??it.name),()=>{
          close();ui.dialog.close();app.adapter.select(id);app.scene.fit('selected');
        }));
      }
      if(!variant&&row.price_edit){
        const key=row.price_edit.key;
        const kind=key.startsWith('line:')?key.split(':')[1]:key.startsWith('hardware:')?'hardware':key.startsWith('service:')?'work':'materials';
        target.append(button(({hardware:'Цена фурнитуры',work:'Цена обработки',materials:'Цена материала'})[kind],
          ()=>{close();ui.editMaterial(row,kind);}));
      }
      if(!variant&&!target.children.length&&check.disabled)target.append(button('Проверить проект',()=>{close();ui.dialog.close();app.safety.showChecks();}));
      if(target.children.length)info.append(target);
      line.append(info);section.append(line);
    }
    toggle.hidden=one||!boxes.length;
    body.append(section);
  }
}

function budget(ui){
  const {app}=ui;
  const {body,footer,status,close,current,quote,source,money}=panel(ui,'estimate-budget','Подобрать под бюджет клиента');
  const form=el('form'),fields=el('div','','assist-fields'),search=el('details'),filters=el('div','','assist-fields');
  const total=quote.project_prices?.with_hardware;
  body.append(el('p',(quote.complete?'Мебель с фурнитурой':'Предварительно за мебель с фурнитурой')+' · '+
    (total==null?'уточняется':estimateMoney(total,quote.currency))+'. Сборка, доставка и монтаж считаются отдельно.','assist-summary'));
  const target=field(fields,'Бюджет, '+quote.currency,'0,00'),floor=field(fields,'Минимальная маржа, %','0–100');
  const run=button('Подобрать');run.type='submit';fields.append(run);
  const front=field(filters,'Фасады 18 мм','Название или артикул',false);
  const countertop=field(filters,'Столешница','Название или артикул',false);
  search.append(el('summary','Поиск декоров в каталоге'),filters);
  form.append(fields,el('small','Маржа — доля прибыли в цене мебели с фурнитурой после вычета себестоимости.'),search);
  const list=el('div'),apply=button('Применить к проекту',commit,true);
  const resolve=button('Уточнить вариант');
  resolve.hidden=true;
  body.append(form,list);footer.append(resolve,apply);apply.disabled=true;
  const reviewed=new Map();
  let revision=0,proposed=null,entries=[],budgetCents,minimum;
  function invalidate(){
    ++revision;proposed=null;run.disabled=false;apply.disabled=true;list.replaceChildren();status.textContent='';
    resolve.hidden=true;reviewed.clear();
  }
  form.oninput=invalidate;
  const variant=async(choices,decisions)=>{
    const state=priceVariant(app.adapter,choices);
    const payload=proposalPayload(source,state,app.bridge);
    if(decisions){
      state.estimateDecisions=decisions;
      payload.estimateDecisions=decisions;
    }
    const after=await preview(ui,payload);
    return {state,payload,after,result:budgetResult(quote,after,budgetCents,minimum)};
  };
  async function commit(){
    const item=proposed,request=revision;
    if(!item||!current())return;
    apply.disabled=true;status.textContent='Сверяем цены…';
    try{
      const before=await preview(ui,source),after=await preview(ui,item.payload);
      if(!current()||request!==revision)return;
      if(before.fingerprint!==quote.fingerprint||after.fingerprint!==item.after.fingerprint||
        !budgetResult(before,after,budgetCents,minimum).eligible){
        ui.sync(true);status.textContent='Цены изменились. Откройте подбор заново.';return;
      }
      commitProposal(app,item.state,'Комплектация под бюджет');close();ui.sync(true);
    }catch{if(request===revision){apply.disabled=false;status.textContent='Не удалось сверить цены. Повторите попытку.';}}
  }
  async function recalculate(){
    const request=++revision,selected=entries.filter(item=>item.input.checked);
    const choices=selected.map(item=>item.choice);
    const selection=selected.map(item=>entries.indexOf(item)).join(',');
    proposed=null;apply.disabled=true;resolve.hidden=true;
    if(!choices.length){status.textContent='Отметьте замены для общего расчёта.';return;}
    status.textContent='Пересчитываем выбранные замены…';
    try{
      const item=await variant(choices,reviewed.get(selection));
      if(!current()||request!==revision)return;
      const {result:r}=item;
      if(selected.length===1)showEntryPrice(selected[0],item);
      const lines=[(r.complete?'Цена':'Предварительно')+' · '+money(r.total)];
      if(r.saving)lines.push((r.saving>0?'Экономия ':'Удорожание ')+money(Math.abs(r.saving)));
      if(!r.complete){
        lines.push('Для проверки маржи осталось уточнить позиций в исходной смете — '+quote.missing+', в новой — '+item.after.missing+'.');
        const groups=reviewGroups(item.after,{unresolvedOnly:true});
        if(quote.complete&&[...groups.values()].some(rows=>rows.some(row=>row.review?.editable))){
          resolve.hidden=false;
          resolve.onclick=()=>review(ui,groups,{
            after:item.after,payload:item.payload,
            confirm:decisions=>{
              if(!current()||request!==revision)return;
              reviewed.set(selection,decisions);
              recalculate();
            }
          });
        }
      }else{
        lines.push('Маржа '+r.margin.toLocaleString('ru-BY',{maximumFractionDigits:2})+' %');
        if(!r.profitable)lines.push('Ниже минимальной маржи');
        if(r.total>budgetCents)lines.push('Сверх бюджета '+money(r.total-budgetCents));
        if(r.saving===0)lines.push('Экономии нет');
        if(r.eligible){
          lines.push('В бюджете');proposed=item;apply.disabled=false;
        }
      }
      status.textContent=lines.join(' · ');
    }catch(error){if(request===revision)status.textContent=error.message;}
  }
  function showEntryPrice({amount,hint},{after,result}){
    const {saving}=result;
    amount.classList.toggle('assist-saving',saving>0);
    if(saving==null)amount.textContent='Требует уточнения';
    else if(saving===0)amount.textContent='Цена та же';
    else amount.textContent=(saving>0?'− ':'+ ')+money(Math.abs(saving));
    hint.textContent='';
    if(!result.complete)hint.textContent='Предварительный расчёт · уточнить '+after.missing+' поз.';
    else if(!result.profitable)hint.textContent='Маржа ниже заданной';
    hint.hidden=!hint.textContent;
  }
  function addEntry(entry){
    const {choice,input,after}=entry;
    const line=el('label','','assist-row'),detail=el('div');
    entry.amount=el('strong');entry.hint=el('small');
    showEntryPrice(entry,entry);
    detail.append(el('strong',choice.title),el('small',choice.detail),entry.hint);
    line.append(input);
    if(choice.photo){
      const img=el('img');img.src='/account/planner/'+choice.photo;img.alt='';line.append(img);
      const kits=after.groups.hardware.rows.filter(row=>row.article&&row.unit==='компл.'&&row.name.toLowerCase().includes(choice.system==='aq-88'?'linebox':'slimbox'));
      if(choice.system&&kits.length)detail.append(el('small','Арт. '+kits.map(row=>row.article).join(', ')));
    }
    line.append(detail,entry.amount);list.append(line);
    input.onchange=()=>{
      if(input.checked)for(const other of entries)if(other!==entry&&other.choice.kind===choice.kind)other.input.checked=false;
      recalculate();
    };
  }
  form.onsubmit=async event=>{
    event.preventDefault();invalidate();
    budgetCents=readMoney(target.value);
    minimum=/^0([.,]0{1,2})?$/.test(floor.value.trim())?0:readMoney(floor.value);
    if(!budgetCents||minimum==null||minimum>10000){status.textContent='Укажите бюджет больше нуля и минимальную маржу от 0 до 100 %.';return;}
    const request=revision;
    entries=[];run.disabled=true;status.textContent='Проверяем совместимость материалов…';
    try{
      const {choices,notes}=await budgetChoices(app,{front:front.value.trim(),countertop:countertop.value.trim()});
      for(const [index,choice] of choices.entries()){
        if(!current()||revision!==request)return;
        status.textContent='Считаем по прайсу · '+(index+1)+' из '+choices.length;
        try{
          const {result,after}=await variant([choice]);
          entries.push({result,choice,after,input:checkbox()});
        }catch(error){notes.push(choice.title+' · '+error.message);}
      }
      if(!current()||revision!==request)return;
      run.disabled=false;
      entries.sort((a,b)=>(b.result.saving??-Infinity)-(a.result.saving??-Infinity));
      if(entries.length)list.append(el('p','Изменение цены каждой замены указано отдельно. Выберите по одному варианту каждого вида.'));
      for(const entry of entries)addEntry(entry);
      if(notes.length){
        const details=el('details');details.append(el('summary','Ограничения подбора · '+notes.length));
        for(const note of notes)details.append(el('p',note));list.append(details);
      }
      if(!quote.complete){
        status.textContent='Сначала уточните '+quote.missing+' поз. исходной сметы. Можно сравнить предварительные суммы.';
        return;
      }
      const shortfall=Math.round(total*100)-budgetCents;
      const picked=suggestedChanges(entries,shortfall);
      for(const row of picked)row.input.checked=true;
      if(picked.length)await recalculate();
      else if(shortfall<=0&&budgetResult(quote,quote,budgetCents,minimum).profitable){
        status.textContent='Текущая комплектация укладывается в бюджет и сохраняет маржу.';
      }else if(entries.some(entry=>!entry.result.complete)){
        status.textContent='Отметьте замену, чтобы уточнить её стоимость и проверить маржу.';
      }else status.textContent='Среди проверенных замен нет экономии с заданной маржой.';
    }catch(error){if(request===revision){run.disabled=false;status.textContent=error.message;}}
  };
  target.focus();
}
