import {estimateMoney} from './pricing-currency.mjs';

const element=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
const button=(text,onclick)=>Object.assign(element('button',text,'secondary'),{type:'button',onclick});
const format=value=>Number(value).toLocaleString('ru-BY',{maximumFractionDigits:4});
const cents=v=>Math.round(Number(v)*100);
const money=(q,n,signed=false)=>n==null?'Уточняется':estimateMoney(n/100,q.currency,{signed});
function line(text,amount='',extra=''){
 const e=element('div','','estimate-explain-line'),description=element('div',text);
 if(extra)description.append(element('small',extra));
 e.append(description,element('b',amount));return e;
}
function section(title,value=''){
 const e=element('details','','estimate-section estimate-explain'),head=element('summary');
 head.append(element('strong',title),element('span',value));e.append(head);return e;
}

export function priceChange(previous,current){
 if(!previous||!current||previous.currency!==current.currency||previous.total==null||current.total==null)return null;
 const partial=!previous.complete||!current.complete||Boolean(previous.referenceCount||current.referenceCount);
 const rows=new Map();
 for(const [q,sign] of [[previous,-1],[current,1]]){
  for(const [group,part] of Object.entries(q.groups)){
   for(const row of part.rows){
    const id=JSON.stringify([group,row.key??row.name]);
    if(!rows.has(id))rows.set(id,{delta:0,missing:0,name:row.name});
    const v=rows.get(id);
    v.delta+=row.amount==null?0:sign*cents(row.amount);
    if(row.amount==null)v.missing+=sign;
   }
  }
 }
 return {partial,before:cents(previous.total),delta:cents(current.total)-cents(previous.total),
   rows:[...rows.values()].filter(r=>r.delta||r.missing).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))};
}
export function deltaCaption(q,d){
 if(!d)return '';
 return (d.partial?'По известным ценам · ':'')+money(q,d.delta,true);
}

// Price the same candidate as the questionnaire's own verification step.
// The candidate is never applied to the project from this renderer.
// Dresser/desk spec() rebuilds face objects. Run that pass on a copy, so
// controls already bound to a drawer continue editing the visible model.
export function estimatePlan(ui,group){
 const draft=Object.assign(Object.create(ui),{fields:structuredClone(ui.fields)});
 const options=draft.materialOptions();
 const spec=draft.spec();
 return draft.preparePlan(draft.mode.value,spec,draft.fields,{...options,id:group});
}

export function draftEstimate(ui,head){
 const tag=element('small','','mf-estimate-draft');
 const {app}=ui;
 let timer,previous,key,revision=0,group;
 tag.hidden=true;head.insertBefore(tag,head.lastChild);
 const allowed=()=>!ui.disposed&&app.bridge.quickEstimateAccess?.()&&!app.workspace?.isClient()&&app.interaction?.editable?.()!==false&&!ui.photoPlan?.onDraftSave;
 ui.dialog.addEventListener('close',()=>{
   revision++;clearTimeout(timer);previous=key=group=null;tag.hidden=true;tag.textContent='';
 });
 return preview=>{
  clearTimeout(timer);
  const token=++revision;
  const valid=()=>token===revision&&allowed()&&ui.dialog.open;
  tag.hidden=true;
  if(!allowed()||!preview.built||preview.error||preview.issue)return;
  timer=setTimeout(async()=>{
   if(!valid())return;
   try{
    group??=crypto.randomUUID();
    const candidate=estimatePlan(ui,group);
    const source=app.bridge.payload();
    const first=candidate.next[0];
    if(!first)return;
    const payload={...source,items:candidate.next,selected_item_id:candidate.items[0]?.item_id??first.item_id,
      materialIdentities:{...source.materialIdentities}};
    for(const k of ['module_type','width','height','depth','layout','drawers','base','handles','body_variant_id','front_variant_id'])payload[k]=first[k];
    if(first.blank_plinth_joint)payload.width=Math.round(first.width);
    for(const part of candidate.items)for(const id of [part.body_variant_id,part.front_variant_id]){
      if(!id||payload.materialIdentities[id])continue;
      const m=app.bridge.material(id);
      if(m)payload.materialIdentities[id]={materialId:m.material_id??null,article:m.article??null,manufacturer:m.manufacturer||m.visual_identity?.manufacturer||null};
    }
    const next=JSON.stringify(payload);
    tag.hidden=false;
    if(key===next&&previous)return;
    tag.textContent='Считаем проект…';key=null;
    const q=await app.bridge.request('/3d-estimates/preview','POST',payload);
    if(!valid())return;
    const d=priceChange(previous??app.estimate?.quote,q);
    tag.textContent=(q.complete&&!q.referenceCount?'Проект · ':'Предварительно · ')+estimateMoney(q.total,q.currency)+
      (d?.delta?' · '+deltaCaption(q,d):'')+(q.missing?' · уточнить '+q.missing:'');
    previous=q;key=next;
   }catch{
    if(valid()){tag.hidden=false;tag.textContent='Расчёт после проверки проекта';}
   }
  },600);
 };
}
export function deltaSection(q,d){
 const e=section('Изменение стоимости',deltaCaption(q,d));
 e.append(element('p','Предыдущий расчёт '+money(q,d.before)+' → '+money(q,cents(q.total))+
   (d.partial?'. Есть неполные или ориентировочные цены. Разница относится к рассчитанным строкам.':'.')));
 for(const r of d.rows)e.append(line(r.name,money(q,r.delta,true),r.missing>0?'Требует уточнения':r.missing<0?'Уточнение снято':''));
 if(!d.rows.length)e.append(element('p','Стоимость строк не изменилась.'));
 return e;
}

export function category(group,row){
 const key=row.key||'',label=row.name??'';
 if(['installation','assembly','delivery'].includes(group))return 'Сборка, доставка и монтаж';
 if(group==='materials'){
   if(key.startsWith('edge:')||key.startsWith('edge-plan:'))return 'Кромка';
   if(/стекл|зеркал/i.test(label)||key.startsWith('glass:'))return 'Стекло, зеркала и профили';
   return key.startsWith('sheet:')?'Плитные материалы':'Другие материалы';
 }
 if(group==='hardware'){
   if(/подсвет|питан|светодиод|кабел|выключат|электр|LED/iu.test(label)||key.startsWith('lighting'))return 'Подсветка и электрика';
   if(/профиль|алюмини/iu.test(label))return 'Стекло, зеркала и профили';
   return 'Фурнитура и крепёж';
 }
 if(/^edge/i.test(key)||/оклейк|кромлен/iu.test(label))return 'Оклейка';
 if(/^cut/i.test(key)||/раскро|распил/iu.test(label))return 'Распил';
 if(/^drill/i.test(key)||/присад|сверлен/iu.test(label))return 'Присадка';
 if(key==='pack'||/упаков/iu.test(label))return 'Упаковка';
 if(/groove|rabbet|miter|mill|opening/i.test(key)||/паз|четверт|вырез|фрезер/iu.test(label))return 'Пазы, четверти, вырезы и фрезеровка';
 if(/сборк|доставк|монтаж/iu.test(label))return 'Сборка, доставка и монтаж';
 return 'Другие работы';
}

function renderLines(ui,box,entries){
 const q=ui.quote,groups=new Map();
 let subtotal=0,missing=0;
 for(const [group,index,amount,qty] of entries){
  const row=q.groups[group].rows[index],kind=category(group,row);
  if(!groups.has(kind))groups.set(kind,{total:0,missing:0,rows:[]});
  const data=groups.get(kind);
  if(amount==null){data.missing++;missing++;}
  else {data.total+=amount;subtotal+=amount;}
  data.rows.push({group,row,amount,qty});
 }
 for(const [kind,data] of groups){
   const caption=data.missing===data.rows.length?'Без цены · '+data.missing:
     money(q,data.total)+(data.missing?' · уточнить '+data.missing:'');
   const part=section(kind,caption);
   for(const {group,row,amount,qty} of data.rows){
    const extra=[row.article&&'арт. '+row.article,qty!=null?format(qty)+' '+row.unit:null,row.reason].filter(Boolean).join(' · ');
    const entry=line(row.name,money(q,amount),extra);
    if(amount==null){
      entry.classList.add('estimate-missing');
      if(row.price_edit)entry.firstChild.append(button('Указать цену',()=>ui.editMaterial(row,group)));
    }
    part.append(entry);
   }
   box.append(part);
 }
 return {subtotal,missing};
}

export function detailSummary(q,ids){
 const selected=new Set(ids),rows=new Map();
 for(const p of q.estimateDetails?.parts??[]){
  if(!selected.has(p.id))continue;
  for(const [g,i,cost,qty] of p.lines){
   const key=g+'-'+i;
   if(!rows.has(key))rows.set(key,[g,i,0,0]);
   const out=rows.get(key);
   out[2]=cost==null||out[2]==null?null:out[2]+cost;
   out[3]=qty==null||out[3]==null?null:out[3]+qty;
  }
 }
 return [...rows.values()];
}

export function partCosts(ui){
 const q=ui.quote,details=q.estimateDetails;
 const box=section('Стоимость деталей и блоков'),selector=element('select'),visible=element('div'),groups=new Map();
 selector.setAttribute('aria-label','Деталь или блок для расчёта');
 const options=[];
 const option=(ids,title)=>{
  selector.add(new Option(title,String(options.length)));
  options.push(ids);
 };
 const parts=new Map(details.parts.map(p=>[p.id,p]));
 const current=ui.focusCostIds??[ui.app.adapter.selected?.item_id].filter(Boolean);
 const active=current.filter(id=>parts.has(id));
 if(active.length)option(active,'Выбрано · '+(active.length===1?ui.app.adapter.items.find(i=>i.item_id===active[0])?.name??active[0]:active.length+' дет.'));
 const items=ui.app.adapter.items.filter(it=>parts.has(it.item_id));
 for(const it of items){
   const id=it.item_id,m=/^(.*):drawer-(\d+)-\d+-/.exec(id);
   if(m){
    const key=m[1]+':'+m[2];
    if(!groups.has(key))groups.set(key,{name:(it.assistant_carcass?.name??'Шкаф')+' · блок шуфляд '+(Number(m[2])+1),ids:[]});
    groups.get(key).ids.push(id);
   }
 }
 for(const g of groups.values())option(g.ids,g.name);
 for(const [i,it] of items.entries())option([it.item_id],(i+1)+'. '+it.name);
 const shared=[...parts.keys()].filter(id=>!items.some(i=>i.item_id===id));
 if(shared.length)option(shared,'Общие расходы и позиции без привязки');
 if(!options.length)return null;
 function draw(){
  visible.replaceChildren();
  const entries=detailSummary(q,options[selector.selectedIndex]);
  const {subtotal,missing}=renderLines(ui,visible,entries);
  visible.prepend(element('strong',missing===entries.length?'Стоимость уточняется':
    (missing?'Рассчитано · ':'Итого · ')+money(q,subtotal)+(missing?' · уточнить '+missing:'')));
 }
 selector.onchange=draw;
 box.append(selector,element('p','Суммы с наценкой распределены по количеству и расходу в строках сметы. Включены привязанные работы и фурнитура. Общие расходы вынесены отдельно.'),visible);
 box.open=Boolean(ui.focusCostIds);
 draw();return box;
}

export function categoryCosts(ui){
 const box=section('Смета по категориям'),entries=[];
 for(const [key,g] of Object.entries(ui.quote.groups))for(const [i,row] of g.rows.entries())
   entries.push([key,i,row.amount==null?null:cents(row.amount),row.qty]);
 renderLines(ui,box,entries);
 box.append(element('p','Показаны только начисленные категории. Для сборки, доставки и монтажа учитываются отдельные строки, если они есть в смете.'));
 return box;
}

export function outstanding(ui){
 const box=section('Цены и позиции для уточнения',String(ui.quote.missing));
 box.classList.add('estimate-missing');
 for(const [key,group] of Object.entries(ui.quote.groups))for(const row of group.rows){
   if(row.amount!=null)continue;
   const why=row.price_edit?'Цена на проект или в свой прайс':row.review?.editable?'Согласовать строку через «Уточнения сметы»':'Проверьте конструкцию и исходные размеры';
   const quantity=row.qty==null?'':row.qty.toLocaleString('ru-BY',{maximumFractionDigits:6})+' '+row.unit;
   const e=line(row.price_edit?.label??row.name,'',[quantity,row.reason,why].filter(Boolean).join(' · '));
   if(row.price_edit)e.lastChild.append(button('Указать цену',()=>ui.editMaterial(row,key)));
   if(row.review?.editable)e.lastChild.append(button('Согласовать сумму строки',()=>ui.reviewMissing(row)));
   if(!row.review?.editable&&!row.price_edit){
     const id=row.review?.itemIds?.find(id=>ui.app.adapter.items.some(it=>it.item_id===id));
     if(id)e.lastChild.append(button('Показать деталь',()=>{
       ui.dialog.close();ui.app.adapter.select(id);ui.app.scene.fit('selected');
     }));
   }
   box.append(e);
 }
 return box;
}

export {remainingSheets,sheetCosts} from './estimate-sheets.mjs';
