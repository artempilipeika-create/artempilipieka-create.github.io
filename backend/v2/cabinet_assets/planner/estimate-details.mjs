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
 if(group==='installation')return 'Сборка, доставка и монтаж';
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
   const e=line(row.name,'',[row.reason,why].filter(Boolean).join(' · '));
   if(row.price_edit)e.lastChild.append(button('Указать цену',()=>ui.editMaterial(row,key)));
   box.append(e);
 }
 return box;
}

// Guillotine simulation of owned stock. The first scenario is always the
// server plan. Its grain groups are fixed blocks, including the internal kerf.
export function remainingSheets(plan,stock){
 if(!stock.length)return {count:plan.count,used:0,placements:0};
 const mm=n=>Math.round(n*1e6),kerf=mm(plan.kerf);
 const marginL=mm(plan.length)-mm(plan.usableLength),marginW=mm(plan.width)-mm(plan.usableWidth);
 const bins=stock.map(({length,width})=>{
   const l=mm(length)-marginL,w=mm(width)-marginW;
   if(!Number.isFinite(l)||!Number.isFinite(w)||Math.min(l,w)<=0)throw Error('Размер остатка меньше припуска на обрезку.');
   return {old:true,used:0,free:[[l,w]]};
 });
 const details=plan.blocks.map(([l,w,turn])=>[mm(l),mm(w),turn])
   .sort((a,b)=>b[0]*b[1]-a[0]*a[1]||Math.max(...b.slice(0,2))-Math.max(...a.slice(0,2)));
 for(const [length,width,turn] of details){
   let best;
   for(const bin of bins){
    for(const [index,[a,b]] of bin.free.entries()){
     for(const [l,w] of (turn?[[length,width],[width,length]]:[[length,width]])){
       if(l>a||w>b)continue;
       if(!best||a*b<best.area)best={bin,index,l,w,area:a*b};
     }
    }
    if(best)break;
   }
   if(!best){
    const l=mm(plan.usableLength),w=mm(plan.usableWidth);
    const bin={used:0,free:[[l,w]]};bins.push(bin);
    if(length>l||width>w)throw Error('Нужна проверка формата листа.');
    best={bin,index:0,l:length,w:width};
   }
   const {bin,index,l,w}=best;
   const [[a,b]]=bin.free.splice(index,1);
   if(a-l>kerf)bin.free.push([a-l-kerf,b]);
   if(b-w>kerf)bin.free.push([l,b-w-kerf]);
   bin.used++;
 }
 const count=bins.length-stock.length;
 // Buying more than the no-remnants plan is never an improvement.
 if(count>plan.count)return {count:plan.count,used:0,placements:0};
 return {count,used:bins.filter(b=>b.old&&b.used).length,
  placements:bins.reduce((sum,b)=>sum+(b.old?b.used:0),0)};
}

export function sheetCosts(ui){
 const q=ui.quote,plans=q.estimateDetails.sheets,materials=q.groups.materials?.rows??[];
 const rows=materials.filter(row=>row.key.startsWith('sheet:')&&row.unit==='м²');
 if(!rows.length)return null;
 const box=section('Площадь, раскрой и остатки');
 box.append(element('p','Сравнение закупки плит по себестоимости. По площади действует текущая формула сметы. Расчёт по листам использует предварительную карту. Работы и наценка сюда не входят. Смета и склад не меняются.'));
 for(const row of rows){
   const current=plans.filter(plan=>plan.key===row.key);
   const child=section(row.name,money(q,row.base==null?null:cents(row.base)));
   child.append(line('По площади деталей · '+format(row.qty)+' м²',money(q,row.base==null?null:cents(row.base))));
   box.append(child);
   if(current.length!==1){
    child.append(element('p','Сверьте формат и карту раскроя. Количество листов неизвестно.'));continue;
   }
   const plan=current[0],sheetPrice=row.baseUnit==null||row.base==null?null:row.baseUnit*plan.length*plan.width/1e6;
   const price=n=>money(q,n===0?0:sheetPrice==null?null:cents(sheetPrice*n));
   child.append(line('По раскрою · '+plan.count+' лист.',price(plan.count),
     plan.length+' × '+plan.width+' мм · рабочее поле '+plan.usableLength+' × '+plan.usableWidth+' мм · пропил '+format(plan.kerf)+' мм'));
   const fields=element('div','','estimate-offcuts'),buttons=element('div','','estimate-offcuts'),result=element('div');
   const stock=ui.stockForEstimate.get(plan.key)??[];
   function field(title,max){
    const label=element('label',title),node=element('input');
    Object.assign(node,{type:'number',step:'0.1',min:'1',max:String(max)});
    label.append(node);fields.append(label);return node;
   }
   const length=field('Длина вдоль листа, мм',plan.length),width=field('Ширина, мм',plan.width);
   const draw=()=>{
    buttons.replaceChildren();result.replaceChildren();
    for(const [i,p] of stock.entries())buttons.append(button(p.length+' × '+p.width+' мм ×',()=>{
     stock.splice(i,1);draw();
    }));
    try{
     const s=remainingSheets(plan,stock);
     result.append(line('Докупить с остатками · '+s.count+' лист.',price(s.count),
      'Использовано остатков '+s.used+' из '+stock.length+' · размещено заготовок '+s.placements));
    }catch(error){result.append(element('small',error.message));}
   };
   fields.append(button('Добавить остаток',()=>{
    for(const node of [length,width]){
     if(!node.value||!node.validity.valid||node.valueAsNumber<=Number(node.max)-(node===length?plan.usableLength:plan.usableWidth)){
      result.textContent='Укажите размер до '+node.max+' мм с учётом припуска на обрезку.';node.focus();return;
     }
    }
    if(stock.length>=100){result.textContent='Для одного сравнения доступно до 100 остатков.';return;}
    stock.push({length:length.valueAsNumber,width:width.valueAsNumber});
    ui.stockForEstimate.set(plan.key,stock);draw();
   }));
   child.append(element('p','Укажите имеющиеся остатки этого декора и толщины до обрезки. Направление рисунка как на листе. Для уже купленных остатков считаем только дополнительные закупки. Размеры хранятся до смены проекта.'),fields,buttons,result);
   draw();
 }
 return box;
}
