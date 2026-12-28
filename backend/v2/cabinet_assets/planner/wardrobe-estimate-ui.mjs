import {currencyOptions,estimateMoney,purchaseAmount,purchasePrice,purchaseUnits} from './pricing-currency.mjs';

import {assistActions,reviewOne} from './estimate-assist-ui.mjs';
import {priceChange,deltaCaption,deltaSection,outstanding,categoryCosts,partCosts,sheetCosts} from './estimate-details.mjs';

const byId=id=>document.getElementById(id);
const date=value=>String(value??'').slice(0,10).split('-').reverse().join('.');
function element(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function externalLink(title,url){
  const link=element('a',title);
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  return link;
}

function priceLinks(label,row){
  const vendor=row.supplier, source=row.source;
  const dateSuffix=row.checked?' · '+date(row.checked):'';
  if(vendor?.url?.startsWith('https://')){
    label.append(externalLink(vendor.name+(source===vendor.url?dateSuffix:''),vendor.url));
    if(source===vendor.url)return;
  }
  if(!source)return;
  if(!source.startsWith('https://')){
    if(!['project','account'].includes(row.price_edit?.source))label.append(element('small',source+dateSuffix));
    return;
  }
  const caption=row.reference?'Источник оценки':'Источник цены';
  label.append(externalLink(caption+' · '+source.split('/')[2]+dateSuffix,source));
}

export function showModuleCost(card, module, message='Считаем по деталям…', dimensions=true,currency='BYN'){
  card.dataset.priceStatus=module?(module.missing?'PARTIAL':'PRICED'):'PENDING';
  card.replaceChildren(element('h3','Стоимость модуля'));
  if(!module){card.append(element('p',message));return;}
  const amount=row=>(row.missing?'Предварительно · ':'')+estimateMoney(row.total,currency);
  if(dimensions)card.append(element('p',module.name+' · '+[module.width,module.height,module.depth].join(' × ')+' мм'));
  card.append(element('strong',amount(module)));
  for(const drawer of module.drawers)card.append(element('p',drawer.name+' · '+amount(drawer)));
}

export class WardrobeEstimateUI{
  constructor(app){
    this.app=app;
    this.button=byId('estimate-open');this.dialog=byId('estimate-dialog');this.clientPrice=byId('customer-project-price');this.revision=0;
    this.button.onclick=()=>this.open();
    byId('estimate-close').onclick=()=>this.dialog.close();
    byId('estimate-pdf').onclick=()=>this.issue();
    byId('estimate-retry').onclick=()=>this.sync(true);
    this.installation=byId('estimate-installation');
    this.serviceInputs=[['installationCents',this.installation]];
    const form=byId('estimate-installation-form');
    const submit=form.querySelector('button[type="submit"]');
    for(const [key,name] of [['assembly','Сборка'],['delivery','Доставка']]){
      const field=element('label',name+', BYN '),input=this.installation.cloneNode(false);
      input.id='estimate-'+key;input.placeholder='Не задано';
      field.append(input);form.insertBefore(field,submit);
      this.serviceInputs.push([key+'Cents',input]);
    }
    form.append(element('small','Согласованные суммы на весь проект. Добавляются к цене мебели без наценки и скидки. Пустое поле исключает услугу.'));
    this.currency=byId('estimate-currency');
    currencyOptions(this.currency);
    this.currency.onchange=()=>{
      const selected=this.currency.value;
      this.changePricing('Валюта сметы',scene=>{
        if(selected)scene.estimateCurrency=selected;
        else delete scene.estimateCurrency;
      });
    };
    this.openGroups=new Set(['materials']);
    this.setupPriceEditor();
    form.oninput=()=>{byId('estimate-pdf').disabled=this.issuing||!this.quote||this.pendingServices();};
    form.onsubmit=event=>{
      event.preventDefault();
      if(!form.reportValidity()||!this.changePricing('Сборка, доставка и монтаж',scene=>{
        for(const [key,input] of this.serviceInputs){
          const value=Math.round((input.valueAsNumber||0)*100);
          if(value||key==='installationCents')scene[key]=value;
          else delete scene[key];
        }
      }))return;
      this.sync(true);
    };
    this.onFocus=()=>{if(this.app.adapter.items.length)this.sync(true);};
    window.addEventListener('focus',this.onFocus);
  }
  reviewMissing(row){
    if(this.pendingServices()){
      byId('estimate-status').textContent='Примените введённые суммы услуг перед уточнением строк.';
      return;
    }
    reviewOne(this,row);
  }
  pendingServices(){
    const state=this.app.bridge.state();
    return this.serviceInputs.some(([key,input])=>!input.validity.valid||Math.round((input.valueAsNumber||0)*100)!==(state[key]||0));
  }
  changePricing(label,change){
    if(!this.app.bridge.estimateAccess()||this.app.workspace?.isClient())return false;
    this.app.interaction?.cancel();
    this.app.history.run(label,()=>change(this.app.bridge.state()));
    this.app.bridge.refresh();
    return true;
  }
  setupPriceEditor(){
    this.priceDialog=byId('estimate-material-price');
    this.priceForm=byId('estimate-material-price-form');
    this.priceAmount=byId('estimate-material-amount');
    this.priceCurrency=byId('estimate-material-currency');
    this.priceUnit=byId('estimate-material-unit');
    this.priceUnit.onchange=()=>{byId('estimate-material-sheet-hint').hidden=this.priceUnit.value!=='sheet';};
    this.priceReset=byId('estimate-material-reset');
    this.priceStatus=byId('estimate-material-status');
    this.priceClose=byId('estimate-material-close');
    currencyOptions(this.priceCurrency);
    this.priceClose.onclick=()=>this.priceDialog.close();
    this.priceDialog.addEventListener('cancel',event=>{if(this.priceBusy)event.preventDefault();});
    this.priceForm.onsubmit=event=>{
      event.preventDefault();
      this.saveMaterialPrice(event.submitter?.value??'account');
    };
    this.priceReset.onclick=()=>this.saveMaterialPrice(this.priceEdit.source,true);
    this.priceDialog.addEventListener('close',()=>{if(!this.priceDialog.open)this.priceEdit=null;});
    this.dialog.addEventListener('close',()=>{if(this.priceDialog.open)this.priceDialog.close();this.focusCostIds=null;});
    this.unsubscribe=this.app.bridge.subscribe?.(reason=>{
      if(reason==='before-project'){
        this.resetComparison();
        clearTimeout(this.timer);this.revision++;this.key=null;this.quote=null;
        if(this.priceDialog.open)this.priceDialog.close();
        if(this.dialog.open)this.dialog.close();
      }
    });
  }
  editMaterial(row,group){
    if(this.priceBusy||!this.dialog.open||!this.app.bridge.estimateAccess()||this.app.workspace?.isClient())return;
    const title=group==='work'?'Стоимость обработки':group==='hardware'?'Цена фурнитуры':'Цена материала';
    const name=row.price_edit.label??row.name;
    const edit=this.priceEdit={...row.price_edit,group,title,name,article:row.article,scene:this.app.bridge.state()};
    byId('estimate-material-price-title').textContent=title;
    byId('estimate-material-name').textContent=[name,row.article&&'арт. '+row.article,
      row.qty!=null?row.qty.toLocaleString('ru-BY',{maximumFractionDigits:6})+' '+row.unit:null].filter(Boolean).join(' · ');
    this.priceAmount.value=edit.amount??'';
    this.priceCurrency.value=edit.currency??this.accountCurrency??this.app.bridge.estimateCurrency?.()??'BYN';
    this.priceUnit.replaceChildren();
    for(const unit of edit.allowed_units??[edit.unit])this.priceUnit.add(new Option(purchaseUnits[unit],unit));
    this.priceUnit.value=edit.unit;
    byId('estimate-material-sheet-hint').hidden=edit.unit!=='sheet';
    this.priceReset.hidden=edit.source!=='account'&&edit.source!=='project';
    byId('estimate-material-source').textContent={
      account:'Сейчас используется цена из вашего прайса.',
      project:'Сейчас используется цена для этой сметы.',
      catalogue:row.reference?'Сейчас используется ориентировочная цена.':'Сейчас используется общий прайс.',
      missing:'Для этой позиции ещё нет цены.',
    }[edit.source]??'';
    if(edit.key.startsWith('service:pcs:'))byId('estimate-material-source').append(' В «Моём прайсе» тариф за штуку действует и для других проектов. Цена проекта имеет приоритет.');
    if(edit.key.startsWith('line:')){
      byId('estimate-material-source').append(' Введите закупочную цену '+purchaseUnits[edit.unit]+'. Для других проектов она подставится только при совпадении позиции и её параметров, если нет цены поставщика. Цена проекта имеет приоритет.');
      if(edit.source==='project')byId('estimate-material-source').append(' Чтобы применить здесь цену из своего прайса, сбросьте цену этой сметы.');
      if(row.reason||row.verification)byId('estimate-material-source').append(' '+(row.reason||row.verification));
    }
    this.priceStatus.textContent='';
    if(!this.priceDialog.open)this.priceDialog.showModal();
    this.priceAmount.focus();
    this.priceAmount.select();
  }
  async saveMaterialPrice(scope,reset=false){
    const edit=this.priceEdit;
    if(!edit||this.priceBusy||!this.app.bridge.estimateAccess()||this.app.workspace?.isClient())return;
    const amount=reset?null:purchaseAmount(this.priceAmount.value);
    if(!reset&&amount===null){
      this.priceStatus.textContent='Укажите цену от 0 до 999 999 999,999999.';
      this.priceAmount.focus();
      return;
    }
    const saved={amount,currency:this.priceCurrency.value,unit:this.priceUnit.value};
    this.priceBusy=true;
    this.priceForm.inert=true;
    this.priceClose.disabled=true;
    this.priceStatus.textContent='Сохраняем цену…';
    const stillCurrent=()=>this.priceEdit===edit&&this.app.bridge.state()===edit.scene;
    try{
      if(scope==='account'){
        const {key,name,article}=edit;
        const data=reset?{...saved,currency:edit.currency,unit:edit.unit}:saved;
        await this.app.bridge.request('/account/material-prices','PUT',{key,name:Array.from(name).slice(0,240).join(''),
          article:article==null?null:Array.from(String(article)).slice(0,120).join(''),...data});
      }
      if(!stillCurrent())return;
      if(scope==='project'||!edit.key.startsWith('line:')&&edit.scene.materialPriceOverrides?.[edit.key]){
        if(!this.changePricing(edit.title,scene=>{
          const next={...scene.materialPriceOverrides};
          if(scope==='project'&&!reset)next[edit.key]=saved;
          else delete next[edit.key];
          if(Object.keys(next).length)scene.materialPriceOverrides=next;
          else delete scene.materialPriceOverrides;
        }))return;
      }
      this.openGroups.add(edit.group);
      this.priceDialog.close();
      this.sync(true);
    }catch(error){
      if(stillCurrent())this.priceStatus.textContent=error.issues?.[0]?.message||'Не удалось сохранить цену. Попробуйте ещё раз.';
    }finally{
      this.priceBusy=false;
      this.priceForm.inert=false;
      this.priceClose.disabled=false;
    }
  }
  resetComparison(){
    this.previous=null;this.delta=null;this.focusCostIds=null;
  }
  sync(force=false){
    const hasPanels=this.app.bridge.estimateAccess()&&this.app.adapter.items.length;
    const client=this.app.workspace?.isClient()===true;
    this.button.hidden=client||!hasPanels;
    const hide=client&&this.app.adapter.state?.albumSettings?.hide_prices===true;
    document.body.classList.toggle('mf-private-prices',hide);
    this.clientPrice.hidden=!client||!hasPanels||hide;
    if(hide)this.clientPrice.textContent='';
    if(client||!hasPanels||!this.app.bridge.quickEstimateAccess?.())this.resetComparison();
    if(client||!hasPanels){
      this.button.textContent='Смета';
      byId('estimate-result').replaceChildren();byId('estimate-history').replaceChildren();
      if(this.dialog.open)this.dialog.close();
    }
    if(!hasPanels||hide){
      clearTimeout(this.timer);
      if(this.key!==null){this.key=null;this.revision++;this.quote=null;}
      if(this.dialog.open)this.dialog.close();
      return;
    }
    const scene=this.app.bridge.payload();
    this.currency.value=scene.estimateCurrency??'';
    this.currency.options[0].textContent='По профилю · '+(this.accountCurrency??this.app.bridge.estimateCurrency?.()??'BYN');
    const key=JSON.stringify([client,this.app.bridge.projectId(),scene.items,scene.materialIdentities,scene.plinths,scene.wallPanels,scene.countertopSettings,scene.kitchenParameters,scene.kitchenModus,scene.room,scene.installationCents,scene.assemblyCents,scene.deliveryCents,scene.estimateCurrency,scene.materialPriceOverrides,scene.estimateDecisions]);
    if(!force&&key===this.key)return;
    this.key=key;this.quote=null;
    const id=++this.revision;
    this.button.textContent='Смета · расчёт…';this.render();
    if(client)this.clientPrice.textContent='Стоимость проекта · расчёт…';
    clearTimeout(this.timer);
    this.timer=setTimeout(async()=>{
      try{
        const quote=await this.app.bridge.request(client?'/3d-estimates/client-preview':'/3d-estimates/preview','POST',scene);
        if(id!==this.revision)return;
        if(client){
          this.clientPrice.textContent=quote.total==null?'Стоимость проекта уточняется':
            (quote.complete&&!quote.referenceCount?'Стоимость проекта — ':'Предварительная стоимость — ')+estimateMoney(quote.total,quote.currency);
          return;
        }
        this.accountCurrency=quote.account_currency??this.accountCurrency;
        this.currency.options[0].textContent='По профилю · '+(this.accountCurrency??this.app.bridge.estimateCurrency?.()??'BYN');
        if(this.app.bridge.quickEstimateAccess?.()&&!this.app.workspace?.isClient()){
          if(this.previous?.key!==key||this.previous?.quote.fingerprint!==quote.fingerprint){
            this.delta=priceChange(this.previous?.quote,quote);
          }
          this.previous={quote,key};
        }
        this.quote=quote;this.button.textContent=(quote.complete&&!quote.referenceCount?'Смета · ':'Предварительно · ')+estimateMoney(quote.total,quote.currency)+(quote.missing?' · уточнить '+quote.missing:'')+
          (this.delta?.delta?' · '+deltaCaption(quote,this.delta):'');
        this.render();
      }catch(e){
        if(id!==this.revision)return;
        if(client){this.clientPrice.textContent='Стоимость проекта уточняется';return;}
        this.button.textContent='Смета · проверить';
        this.render(e.message==='EXCHANGE_RATES_UNAVAILABLE'
          ?'Курс валют пока недоступен. Повторите расчёт или выберите другую валюту.'
          :'Не удалось рассчитать смету. '+(e.issues?.[0]?.message||'Повторите расчёт.'));
      }
    },force?0:300);
  }
  open(focusIds=null){
    if(this.app.workspace?.isClient()||!this.app.bridge.estimateAccess())return;
    this.focusCostIds=Array.isArray(focusIds)&&this.app.bridge.quickEstimateAccess?.()?focusIds:null;
    const state=this.app.bridge.state();
    for(const [key,input] of this.serviceInputs)input.value=state[key]?String(state[key]/100):'';
    if(!this.dialog.open)this.dialog.showModal();
    this.sync(true);this.history();
  }
  async history(){
    const pid=this.app.bridge.projectId();const root=byId('estimate-history');root.replaceChildren();root.hidden=true;
    if(!pid)return;
    try{
      const result=await this.app.bridge.request('/3d-projects/'+pid+'/estimates');
      if(pid!==this.app.bridge.projectId()||!result.items.length)return;
      root.append(element('summary','Выпущенные сметы · '+result.items.length));
      for(const row of result.items){
        const prices=row.project_prices;
        const money=value=>value==null?'Уточняется':estimateMoney(value,prices?.currency??row.currency);
        const amounts=prices?'С фурнитурой — '+money(prices.with_hardware)+
          ' · Без фурнитуры — '+money(prices.without_hardware):money(row.amount);
        const link=element('a',date(row.cost_date)+' · '+amounts+(row.complete?'':' · частичный расчёт')+' · версия '+row.project_version);
        link.href='/api/v2/3d-projects/'+pid+'/estimates/'+row.estimate_id+'.pdf';root.append(link);
      }
      root.hidden=false;
    }catch{ /* The live calculation remains available when history cannot load. */ }
  }
  render(error=''){
    this.app.roomPricing?.syncEstimate(error);
    const quote=this.quote, box=byId('estimate-result'), status=byId('estimate-status');
    const pending=this.pendingServices();
    box.replaceChildren();byId('estimate-pdf').disabled=this.issuing||!quote||pending;
    byId('estimate-date').textContent='';
    if(this.app.workspace?.isClient()){status.textContent='';return;}
    byId('estimate-retry').hidden=!error;
    status.textContent=error||(!quote?'Считаем по деталям проекта…':quote.missing?'Требуют уточнения: '+quote.missing+' поз. В сумме учтены позиции с известной стоимостью.':'');
    if(!quote)return;
    const money=value=>estimateMoney(value,quote.currency);
    const priceText=value=>value==null?'Уточняется':money(value);
    const exchange=quote.fx?.date?' · '+(quote.fx.stale?'Последний доступный курс НБРБ от ':'Курс НБРБ от ')+date(quote.fx.date):'';
    byId('estimate-date').textContent='Расчёт на '+date(quote.date)+exchange;
    const amounts=element('div',undefined,'estimate-amounts');
    const projectTotal=quote.project_prices?.with_hardware;
    const services=['assembly','delivery','installation'].map(key=>quote.groups[key]).filter(Boolean);
    const margin=projectTotal==null?'': ' · '+money(projectTotal-quote.base);
    const percent=quote.markup.toLocaleString('ru-BY')+' %';
    for(const [label,value] of [['Себестоимость',money(quote.base)],['Моя наценка',percent+margin],[services.length?'Мебель с фурнитурой':quote.complete?'Цена для клиента':'Рассчитано для клиента',priceText(projectTotal)]]){
      const group=element('div');group.append(element('span',label),element('strong',value));amounts.append(group);
    }
    box.append(amounts);
    if(services.length){
      const total=element('div','','estimate-explain-line');
      const label=element('div',quote.complete?'Итого с услугами':'По известным ценам с услугами');
      label.append(element('small',services.map(g=>g.title+' '+money(g.total)).join(' · ')));
      total.append(label,element('b',priceText(quote.total)));box.append(total);
    }
    if(this.app.bridge.quickEstimateAccess?.()){
      if(this.delta)box.append(deltaSection(quote,this.delta));
      if(quote.missing)box.append(outstanding(this));
      if(quote.estimateDetails){
        const parts=partCosts(this),sheets=sheetCosts(this);
        if(parts)box.append(parts);
        box.append(categoryCosts(this));
        if(sheets)box.append(sheets);
        if(this.focusCostIds?.length&&parts)requestAnimationFrame(()=>{
          if(parts.isConnected&&this.dialog.open)parts.scrollIntoView({block:'nearest'});
        });
      }
    }
    if(!pending&&this.app.bridge.quickEstimateAccess?.()&&!this.app.workspace?.isClient()){
      box.append(assistActions(this));
    }
    if(quote.project_prices)box.append(element('p','С фурнитурой — '+priceText(quote.project_prices.with_hardware)+
      ' · Без фурнитуры — '+priceText(quote.project_prices.without_hardware),'muted'));
    if(quote.referenceCount)box.append(element('p','Ориентировочные цены · '+quote.referenceCount+
      ' поз. Для расчёта использованы аналоги или оценка работы. В заказе остаются выбранные изделия.','estimate-warning'));
    if(quote.groups.hardware?.rows.some(row=>row.supplier?.url?.startsWith('https://modusline.by/'))){
      const local=element('p','Modus в Беларуси · ');
      local.append(externalLink('Точки продаж по городам','https://modusline.by/partners.html'),
        document.createTextNode(' · '),externalLink('Отдел продаж','https://modusline.by/contacts.html'));
      box.append(local);
    }
    if(quote.modules?.length){
      const section=element('details',undefined,'estimate-section estimate-modules');
      section.open=true;section.append(element('summary','Стоимость по модулям'));
      for(const m of quote.modules){
        const part=element('div',undefined,'estimate-module');
        const title=element('div',undefined,'estimate-row');
        const caption=element('div');caption.append(element('strong',m.name));
        if(m.width)caption.append(element('small',[m.width,m.height,m.depth].join(' × ')+' мм'));
        title.append(caption,element('b',(m.missing?'Рассчитано · ':'')+money(m.total)));part.append(title);
        for(const drawer of m.drawers){
          const line=element('div',undefined,'estimate-row estimate-drawer');
          line.append(element('span',drawer.name),element('span',(drawer.missing?'Рассчитано · ':'')+money(drawer.total)));part.append(line);
        }
        section.append(part);
      }
      box.append(section);
    }
    for(const [key,group] of Object.entries(quote.groups)){
      const section=element('details',undefined,'estimate-section'),head=element('summary');
      section.open=this.openGroups.has(key);
      section.ontoggle=()=>{
        if(!section.isConnected)return;
        if(section.open)this.openGroups.add(key);
        else this.openGroups.delete(key);
      };
      head.append(element('strong',group.title),element('span',money(group.total)));
      if(group.missing)head.append(element('small','Уточнить '+group.missing));
      section.append(head);
      for(const row of group.rows){
        const line=element('div',undefined,'estimate-row'),label=element('div');
        if(row.amount==null)line.classList.add('estimate-missing');
        label.append(element('strong',row.name));
        const priceEdit=row.price_edit;
        const own=priceEdit?.source==='project'?'Цена для этой сметы':priceEdit?.source==='account'?'Мой прайс':null;
        const purchase=own&&priceEdit.amount!=null?purchasePrice(priceEdit.amount,priceEdit.currency,priceEdit.unit):
          row.reference&&priceEdit&&row.baseUnit!=null?'До наценки · '+purchasePrice(row.baseUnit,quote.currency,priceEdit.unit):null;
        const edgeRate=key==='work'&&row.key?.startsWith('edge')&&row.unitPrice!=null?money(row.unitPrice)+'/м':null;
        const info=[row.article?'арт. '+row.article:null,row.qty==null?null:row.qty.toLocaleString('ru-BY',{maximumFractionDigits:4})+' '+row.unit,edgeRate,
          row.photoSeries?'фото серии':null,own,purchase,row.reason??row.verification].filter(Boolean).join(' · ');
        label.append(element('small',info));
        priceLinks(label,row);
        if(row.photo&&!row.photo.includes('://')){
          const img=element('img');img.alt='';img.loading='lazy';img.width=44;img.height=44;
          img.src='/account/planner/'+row.photo;line.append(img);line.classList.add('with-photo');
        }
        const amount=element('div',undefined,'estimate-row-amount');
        amount.append(element('b',priceText(row.amount)));
        if(row.price_edit){
          const edit=element('button',row.amount==null?'Указать цену':'Цена','secondary estimate-edit-price');
          edit.type='button';
          edit.setAttribute('aria-label',edit.textContent+' · '+row.name);
          edit.setAttribute('aria-haspopup','dialog');
          edit.onclick=()=>this.editMaterial(row,key);
          amount.append(edit);
        }
        line.append(label,amount);section.append(line);
      }
      box.append(section);
    }
  }
  async issue(){
    if(this.issuing||!this.quote||this.pendingServices())return;
    const expected=this.quote.fingerprint;
    this.issuing=true;byId('estimate-pdf').disabled=true;
    byId('estimate-status').textContent='Готовим PDF…';
    try{
      await this.app.safety.flush(true);
      const meta=this.app.bridge.projectMeta();
      if(!meta)throw Error('Сохраните проект и повторите выпуск.');
      const result=await this.app.bridge.request('/3d-projects/'+meta.project_id+'/estimates','POST',{
        version:meta.version,fingerprint:expected,preview_data_url:this.app.bridge.estimatePreview()});
      if(this.app.bridge.projectId()!==meta.project_id)return;
      const link=element('a');link.href='/api/v2/3d-projects/'+meta.project_id+'/estimates/'+result.estimate_id+'.pdf';
      document.body.append(link);link.click();link.remove();
      await this.history();byId('estimate-status').textContent='Датированная смета готова.';
    }catch(error){
      if(error.status===409){this.sync(true);byId('estimate-status').textContent='Данные изменились. Проверьте пересчитанный итог перед выпуском.';}
      else byId('estimate-status').textContent='Не удалось выпустить смету. '+(error.issues?.[0]?.message||'Попробуйте ещё раз.');
    }finally{this.issuing=false;byId('estimate-pdf').disabled=!this.quote||this.pendingServices();}
  }
  dispose(){
    clearTimeout(this.timer);this.revision++;
    window.removeEventListener('focus',this.onFocus);
    this.unsubscribe?.();
  }
}
