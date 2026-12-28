import {capturePresentation} from './presentation-capture.mjs';
import {estimateMoney} from './pricing-currency.mjs';
import {stages} from './project-comparison.mjs';

const slots=['A','B','C'];
const slotName=slot=>({A:'А',B:'Б',C:'В'})[slot];
const categories={
  size:'Размеры',appliance:'Техника и монтаж',collision:'Коллизии',article:'Артикулы',
  edging:'Кромка',manual:'Ручная обработка',price:'Цена',other:'Другое',
};
const errors={
  SALES_WORKSPACE_CHANGED:'Карточка обновилась в другой вкладке. Откройте её заново.',
  SALES_VARIANT_LAYOUT_CHANGED:'Планировка отличается от сохранённых комплектаций. Восстановите нужную или сохраните новую планировку в копии проекта.',
  SALES_VARIANT_NOT_FOUND:'Эта комплектация уже удалена. Откройте карточку заново.',
  SALES_MODULE_NOT_FOUND:'Указанный модуль не найден в проекте. Выберите модуль или весь проект.',
  SALES_TECHNOLOGIST_UNAVAILABLE:'Этот технолог больше недоступен. Выберите другого в карточке.',
  PROJECT_3D_VERSION_CONFLICT:'Проект изменился в другой вкладке. Проверьте текущую версию.',
  PROPOSAL_VARIANT_CHANGED:'Комплектация изменилась в другой вкладке. Проверьте актуальную версию и повторите выпуск.',
  PROPOSAL_PRICE_QUESTIONS_OPEN:'Закройте вопросы, которые влияют на цену, или выпустите предварительное КП.',
  PROPOSAL_PRICE_INCOMPLETE:'В смете остались позиции без цены. Уточните их или выпустите предварительное КП.',
  PROPOSAL_TWO_VIEWS_REQUIRED:'Откройте комплектацию в конструкторе и сохраните её с двумя видами.',
  EXCHANGE_RATES_UNAVAILABLE:'Курс валют пока недоступен. Повторите расчёт или выберите другую валюту в смете.',
  ESTIMATE_EMPTY:'Добавьте хотя бы один модуль в конструкторе.',
};
const cardFields=[
  ['client_name','Клиент','text',160],
  ['client_contact','Телефон или email','text',180],
  ['responsible','Ответственный','text',160],
  ['contact_at','Следующий контакт','datetime-local'],
  ['contact_note','Что обсудить при контакте','textarea',500],
  ['budget','Бюджет, BYN','number'],
  ['discount_percent','Скидка для клиента, %','number'],
  ['photo_reference','Ссылка на фото','text',700],
  ['measure_note','Замер, техника и коммуникации','textarea',1500],
];

function node(tag,text,className){
  const result=document.createElement(tag);
  if(text!=null)result.textContent=text;
  if(className)result.className=className;
  return result;
}

function button(text,action,{primary=false}={}){
  const result=node('button',text,primary?'':'secondary');
  result.type='button';
  if(action)result.onclick=action;
  return result;
}

function select(options,value){
  const result=node('select');
  for(const [key,text] of options)result.add(new Option(text,key));
  result.value=value??'';
  return result;
}

function labeled(text,control){
  const label=node('label',text);
  control.setAttribute('aria-label',text);
  label.append(control);
  return label;
}

function textControl(type,length,value){
  const control=node(type==='textarea'?'textarea':'input');
  if(type!=='textarea')control.type=type;
  if(length)control.maxLength=length;
  control.value=value??'';
  return control;
}

function section(title){
  const result=node('section',null,'mf-sales-section');
  result.append(node('h3',title));
  return result;
}

function dateLabel(value){
  if(!value)return '—';
  const date=new Date(value);
  return Number.isNaN(date.valueOf())?'—':date.toLocaleString('ru-BY',{dateStyle:'short',timeStyle:'short'});
}

function localDate(value){
  if(!value)return '';
  const date=new Date(value);
  if(Number.isNaN(date.valueOf()))return '';
  date.setMinutes(date.getMinutes()-date.getTimezoneOffset());
  return date.toISOString().slice(0,16);
}

function message(error){
  const details=error?.issues?.map(issue=>issue.message).filter(Boolean).join(' · ');
  if(details)return details;
  if(errors[error?.message])return errors[error.message];
  if(error?.status===409)return error.message||'Данные обновились в другой вкладке. Откройте карточку заново.';
  return error?.message||'Действие не выполнено. Попробуйте ещё раз.';
}

function rowLink(label,path,{newTab=false}={}){
  if(!path)return null;
  const url=new URL(path,location.origin);
  if(url.origin!==location.origin)return null;
  const link=node('a',label);
  link.href=url.href;
  if(newTab){link.target='_blank';link.rel='noopener';}
  return link;
}

function table(headings,rows){
  const scroll=node('div',null,'mf-sales-table');
  const result=node('table'),head=result.createTHead().insertRow(),body=result.createTBody();
  for(const title of headings){
    const heading=node('th',title);
    heading.scope='col';
    head.append(heading);
  }
  for(const row of rows){
    const line=body.insertRow();
    for(const value of row){
      const cell=line.insertCell();
      if(value?.nodeType)cell.append(value);
      else cell.textContent=value??'—';
    }
  }
  scroll.append(result);
  return scroll;
}

function quoteLabel(quote){
  return 'КП №'+quote.number+' · '+slotName(quote.variant)+(quote.accepted_at?' · согласовано':'');
}

function captureViews(scene){
  if(!scene||scene.isFallback||scene.dead)return [];
  return ['front','threeQuarter'].map(view=>
    capturePresentation(scene,{width:1152,height:768,view}).toDataURL('image/jpeg',.88),
  );
}

function renderImage(file){
  if(file.size>3_700_000||!['image/jpeg','image/png'].includes(file.type)){
    throw Error('Выберите фоторендер JPEG или PNG размером до 3,7 МБ.');
  }
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Не удалось прочитать фоторендер.'));
    reader.readAsDataURL(file);
  });
}

export class ProjectSalesUI{
  constructor(app){
    this.app=app;this.bridge=app.bridge;this.tab='card';this.generation=0;
    this.openButton=button('Карточка проекта и КП',()=>this.open());
    this.openButton.id='project-sales-open';
    this.openButton.setAttribute('aria-haspopup','dialog');
    this.openButton.setAttribute('aria-controls','project-sales-dialog');
    document.querySelector('.studio-menu > .studio-menu-panel').prepend(this.openButton);
    this.build();
    this.unsubscribe=this.bridge.subscribe(reason=>{
      if(reason==='before-project'){this.stopReview();this.close();}
    });
    this.sync();
  }

  build(){
    const dialog=this.dialog=node('dialog',null,'mf-project-dialog mf-sales-dialog');
    dialog.id='project-sales-dialog';
    const head=node('header',null,'mf-project-dialog-head');
    const title=node('h2','Карточка проекта');
    title.id='project-sales-title';
    dialog.setAttribute('aria-labelledby',title.id);
    head.append(title,button('Закрыть',()=>this.close()));
    this.navigation=node('nav',null,'mf-sales-navigation');
    this.navigation.setAttribute('aria-label','Разделы карточки проекта');
    this.tabs=new Map();
    for(const [id,title] of [['card','Проект'],['variants','Комплектации'],['quotes','КП'],['release','Выпуск в цех']]){
      const tab=button(title,()=>this.selectTab(id));
      tab.setAttribute('aria-controls','project-sales-content');
      this.tabs.set(id,tab);
      this.navigation.append(tab);
    }
    this.status=node('p',null,'mf-sales-status');
    this.status.setAttribute('role','status');
    this.content=node('div',null,'mf-sales-content');
    this.content.id='project-sales-content';
    dialog.append(head,this.navigation,this.status,this.content);
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      if(this.opened)this.close();
      const menu=this.openButton.closest('details');
      menu?.querySelector('summary')?.focus({preventScroll:true});
    });
    document.body.append(dialog);
  }

  sync(){
    const enabled=Boolean(this.bridge.quickEstimateAccess?.())&&
      !this.app.workspace?.isClient()&&
      (Boolean(this.bridge.projectId())||Boolean(this.app.adapter.items.length));
    this.openButton.hidden=!enabled;
    if(!enabled&&this.opened)this.close();
  }

  setStatus(text='',error=false){
    this.status.textContent=text;
    this.status.classList.toggle('is-error',error);
  }

  valid(generation,project=this.project){
    return this.opened&&generation===this.generation&&(!project||this.bridge.projectId()===project);
  }

  close(){
    this.opened=false;this.generation++;this.busy=false;this.project=null;this.data=null;
    this.resetDrafts();this.content.replaceChildren();this.setStatus();this.unlock();
    if(this.dialog.open)this.dialog.close();
  }

  resetDrafts(){
    this.resetCardDraft();
    this.issueDraft=null;
  }

  resetCardDraft(){
    this.cardDraft=null;this.questionDraft=null;this.cardRevision=null;
  }

  unlock(){
    this.navigation.inert=false;this.content.inert=false;
    this.dialog.removeAttribute('aria-busy');
  }

  async run(action,{pending='Загрузка…',done=''}={}){
    if(this.busy||!this.opened)return;
    const generation=this.generation;
    this.busy=true;this.navigation.inert=true;this.content.inert=true;
    this.dialog.setAttribute('aria-busy','true');
    this.setStatus(pending);
    try{
      await action(generation);
      if(this.valid(generation))this.setStatus(done);
    }catch(error){
      if(this.valid(generation))this.setStatus(message(error),true);
    }finally{
      if(generation===this.generation){this.busy=false;this.unlock();}
    }
  }

  open(){
    if(this.openButton.hidden||this.opened)return;
    this.opened=true;
    this.tab='card';this.setTabState();
    this.dialog.showModal();
    this.run(async generation=>{
      await this.app.safety.flush(true);
      if(!this.valid(generation))return;
      this.project=this.bridge.projectId();
      if(!this.project)throw Error('Сохраните проект и откройте карточку ещё раз.');
      await this.fetchTab(generation);
    },{pending:'Открываем карточку…'});
  }

  request(path='',method='GET',body){
    const url='/3d-projects/'+encodeURIComponent(this.project)+'/sales'+path;
    return this.bridge.request(url,method,body,{timeoutMs:method==='GET'?20000:60000});
  }

  setTabState(){
    for(const [id,button] of this.tabs)button.setAttribute('aria-current',id===this.tab?'page':'false');
  }

  selectTab(id){
    if(this.busy||this.tab===id)return;
    this.tab=id;this.setTabState();
    this.run(generation=>this.fetchTab(generation));
  }

  stopReview(){
    clearInterval(this.reviewTimer);this.reviewTimer=null;
    this.reviewNote?.remove();this.reviewNote=null;
    this.reviewTarget=null;this.reviewStatus='';
  }
  watchReview(assigned){
    if(!assigned||!this.project){this.stopReview();return;}
    if(this.reviewTarget===this.project)return;
    this.stopReview();
    const pid=this.reviewTarget=this.project;
    const note=this.reviewNote=node('div','','mf-project-warning');
    note.id='mf-review-team';note.hidden=true;note.setAttribute('role','status');
    const banner=document.getElementById('mf-project-tabs')||this.app?.safety?.warning;
    if(banner)banner.after(note);
    let active=false,last='',time=0;
    const check=async()=>{
      if(this.bridge.projectId()!==pid)return this.stopReview();
      const client=this.app.workspace?.isClient?.();
      note.hidden=Boolean(client||!this.reviewStatus||this.opened);
      if(active||client||document.hidden)return;
      const item=this.app.adapter.selected,a=this.app.assistant;
      const editing=a?.dialog?.open===true&&a?.mode?.value==='update';
      const unit=(editing&&a.current?.metadata?.group_id)||item?.assistant_carcass?.group_id||item?.kitchen_trim?.cabinet_id||item?.item_id||'';
      const state=JSON.stringify([unit,editing]);
      if(state===last&&Date.now()-time<18000)return;
      last=state;time=Date.now();active=true;
      try{
        const data=await this.bridge.request('/3d-projects/'+pid+'/sales/review-activity','POST',{unit,editing},{timeoutMs:8000});
        if(note!==this.reviewNote)return;
        this.reviewStatus=data.status||'';
      }catch(e){
        if(note!==this.reviewNote)return;
        if([401,403,404].includes(e.status))return this.stopReview();
        this.reviewStatus='Не удалось обновить сведения о совместной проверке.';
      }finally{active=false;}
      note.textContent=this.reviewStatus;
      note.hidden=Boolean(this.app.workspace?.isClient?.()||!this.reviewStatus||this.opened);
      const status=this.dialog.querySelector('#mf-review-presence');
      if(status)status.textContent=this.reviewStatus||'Технолог сейчас не отмечен в проекте.';
    };
    this.reviewTimer=setInterval(check,3500);void check();
  }

  async fetchTab(generation){
    const paths={card:['','/technologists'],variants:['','/compare'],quotes:['','/quotes'],release:['','/quotes','/releases']};
    const [data,first,second]=await Promise.all(paths[this.tab].map(path=>
      path==='/technologists'?this.request(path).catch(()=>({items:[]})):this.request(path)));
    if(!this.valid(generation))return;
    this.data=data;
    this.watchReview(data.card?.technologist_id);
    if(this.tab==='card'){this.technologists=first.items||[];this.renderCard();}
    if(this.tab==='variants')this.renderVariants(first);
    if(this.tab==='quotes')this.renderQuotes(first.items||[]);
    if(this.tab==='release'){
      const readyQuotes=(first.items||[]).filter(quote=>quote.is_final||quote.status==='final');
      const active=readyQuotes.find(quote=>quote.id===this.releaseQuoteId)||
        readyQuotes.find(quote=>quote.accepted_at)||readyQuotes[0];
      this.releaseQuoteId=active?.id||'';
      const query=active?'?quote_id='+encodeURIComponent(active.id):'';
      const readiness=await this.request('/readiness'+query);
      if(this.valid(generation))this.renderRelease(readyQuotes,second.items||[],readiness);
    }
  }

  startCardDraft(){
    if(this.cardDraft)return;
    this.cardDraft={...this.data.card};
    this.questionDraft=(this.data.questions||[]).map(question=>({...question}));
    this.cardRevision=this.data.revision;
  }

  renderCard(){
    this.startCardDraft();
    const form=node('form'),card=section('Клиент и следующий контакт');
    const fields=node('div',null,'mf-sales-grid');
    for(const [key,title,type,maxLength] of cardFields){
      const control=textControl(type,maxLength,type==='datetime-local'?localDate(this.cardDraft[key]):this.cardDraft[key]);
      if(type==='number')Object.assign(control,{min:0,max:key==='discount_percent'?100:9999999,step:.01});
      control.oninput=()=>{
        let value=control.value;
        if(type==='datetime-local')value=value?new Date(value).toISOString():'';
        if(type==='number')value=value?control.valueAsNumber:key==='discount_percent'?0:null;
        this.cardDraft[key]=value;
      };
      fields.append(labeled(title,control));
    }
    const technologists=[['','Выберите технолога'],...(this.technologists||[]).map(staff=>[staff.id,staff.name])];
    if(this.cardDraft.technologist_id&&!technologists.some(([id])=>id===this.cardDraft.technologist_id)){
      technologists.push([this.cardDraft.technologist_id,'Ранее назначенный технолог']);
    }
    const technologist=select(technologists,this.cardDraft.technologist_id);
    technologist.onchange=()=>{this.cardDraft.technologist_id=technologist.value||null;};
    fields.append(labeled('Технолог',technologist));
    if(this.data.card?.technologist_id){
      const current=node('p',this.reviewStatus||'Технолог сейчас не отмечен в проекте.');
      current.id='mf-review-presence';current.setAttribute('role','status');fields.append(current);
    }
    card.append(fields);
    const schedule=section('Этап и сроки заказа');
    const plan=node('div',null,'mf-sales-grid');
    const stage=textControl('text',80,this.cardDraft.project_stage);
    const presets=node('datalist');presets.id='mf-order-stages';
    for(const title of stages)presets.append(new Option(title,title));
    stage.setAttribute('list',presets.id);stage.placeholder='Выберите или впишите свой этап';
    stage.oninput=()=>{this.cardDraft.project_stage=stage.value;};
    plan.append(labeled('Этап проекта',stage),presets);
    for(const [key,title,kind,max] of [
      ['order_reference','Номер заказа клиента','text',80],['address','Адрес объекта','text',480],
      ['measure_by','Замерщик','text',160],['designer','Конструктор','text',160],
      ['measure_date','Дата замера','date'],['production_due','Срок изготовления','date'],
      ['installation_date','Дата монтажа','date'],['manager_notes','Комментарии менеджера','textarea',2000],
      ['document_reference','Ссылки на документы','textarea',2000],
    ]){
      const field=textControl(kind,max,this.cardDraft[key]);
      field.oninput=()=>{this.cardDraft[key]=field.value;};
      plan.append(labeled(title,field));
    }
    const checklist=node('div',null,'mf-sales-actions');
    for(const [key,title] of [['contact_done','Связались'],['measure_done','Замер выполнен'],
      ['production_done','Изготовлено'],['installation_done','Смонтировано']]){
      const box=node('input');box.type='checkbox';box.checked=Boolean(this.cardDraft[key]);
      box.onchange=()=>{this.cardDraft[key]=box.checked;};
      const field=node('label',null,'mf-sales-check');field.append(box,title);checklist.append(field);
    }
    schedule.append(node('p','Этап используется на рабочем столе менеджера. Производственный статус заказа остаётся отдельным.','mf-sales-hint'),plan,checklist);
    const tracking=section('Открытые вопросы');
    const questionList=node('div',null,'mf-sales-questions');
    const renderQuestions=()=>{
      questionList.replaceChildren(...this.questionDraft.map(question=>this.questionRow(question,renderQuestions)));
      if(!this.questionDraft.length)questionList.append(node('p','Открытых вопросов пока нет.'));
    };
    const add=button('Добавить вопрос',()=>{
      this.questionDraft.push({id:crypto.randomUUID(),category:'size',module_id:null,
        reason:'',owner:this.cardDraft.responsible||'',affects_price:false,resolved:false});
      renderQuestions();
      questionList.lastElementChild.querySelector('textarea')?.focus();
    });
    tracking.append(questionList,add);
    renderQuestions();
    const save=button('Сохранить карточку',null,{primary:true});
    save.type='submit';
    form.append(card,schedule,this.filesPanel(),tracking,save);
    form.onsubmit=event=>{
      event.preventDefault();
      this.run(async generation=>{
        await this.request('','PATCH',{revision:this.cardRevision,card:this.cardDraft,questions:this.questionDraft});
        if(!this.valid(generation))return;
        this.resetCardDraft();
        await this.fetchTab(generation);
      },{pending:'Сохраняем карточку…',done:'Карточка сохранена.'});
    };
    this.content.replaceChildren(form);
  }

  questionRow(question,refresh){
    const result=node('fieldset',null,'mf-sales-question');
    result.append(node('legend',question.resolved?'Решённый вопрос':'Вопрос на уточнение'));
    const fields=node('div',null,'mf-sales-grid');
    const kind=select(Object.entries(categories),question.category);
    const choices=[['','Весь проект'],...(this.data.modules||[]).map(module=>[
      module.module_id||module.id,[module.mark||module.module_mark,module.name].filter(Boolean).join(' · '),
    ])];
    if(question.module_id&&!choices.some(([id])=>id===question.module_id)){
      choices.push([question.module_id,'Модуль предыдущей версии']);
    }
    const module=select(choices,question.module_id);
    const reason=textControl('textarea',600,question.reason),owner=textControl('text',160,question.owner);
    reason.required=true;owner.required=true;
    kind.onchange=()=>{question.category=kind.value;};
    module.onchange=()=>{question.module_id=module.value||null;};
    reason.oninput=()=>{question.reason=reason.value;};
    owner.oninput=()=>{question.owner=owner.value;};
    fields.append(labeled('Что уточнить',kind),labeled('Модуль',module),
      labeled('Причина',reason),labeled('Ответственный',owner));
    const actions=node('div',null,'mf-sales-actions');
    for(const [key,label] of [['affects_price','Влияет на цену'],['resolved','Решён']]){
      const check=node('input');check.type='checkbox';check.checked=Boolean(question[key]);
      check.onchange=()=>{question[key]=check.checked;};
      const field=node('label',null,'mf-sales-check');
      field.append(check,label);actions.append(field);
    }
    if(!this.data.questions?.some(saved=>saved.id===question.id)){
      actions.append(button('Убрать вопрос',()=>{
        this.questionDraft=this.questionDraft.filter(row=>row.id!==question.id);refresh();
      }));
    }
    result.append(fields,actions);
    return result;
  }

  filesPanel(){
    const root=node('details',null,'mf-sales-box'),project=this.project;
    const status=node('p','', 'mf-sales-hint'),files=node('div'),selection=node('input');
    status.setAttribute('role','status');
    selection.type='file';selection.multiple=true;selection.accept='image/jpeg,image/png,image/webp,application/pdf';
    const link='/api/v2/3d-projects/'+encodeURIComponent(project)+'/sales/attachments/';
    const valid=()=>this.project===project&&root.isConnected&&this.opened;
    let rows=null,pending=false,assigned=null;
    const duties=[['measure','Замерщик'],['factory','Производство'],['assembly','Сборщик'],['install','Монтажник']];
    const shareTools=(entry,row)=>{
      const active=assigned.items.filter(a=>a.file_id===row.file_id);
      for(const grant of active){
        const title=duties.find(d=>d[0]===grant.work_type)?.[1]||'Документ';
        const caption=title+' · '+grant.recipient+' · версия '+grant.version+
          (grant.allow_measurement?' · может передать замер и фото':'')+
          (assigned.version!==grant.version?' · прежняя редакция, доступ закрыт':'');
        entry.append(node('small',caption),button('Отозвать',()=>perform(async()=>{
          await this.request('/workshop-files/'+encodeURIComponent(grant.id)+'/revoke','POST');
          assigned.items=assigned.items.filter(it=>it.id!==grant.id);
        })));
      }
      const worker=select([['','Выберите сотрудника']],'');
      const duty=select(row.media==='application/pdf'?duties:duties.slice(0,1),'measure');
      const allow=node('input');allow.type='checkbox';
      const field=labeled('Принимать замер и фото',allow);
      const workers=()=>{
        const role={measure:'Замерщик',assembly:'Сборщик',install:'Монтажник',factory:'Цех'};
        const available=(assigned.workers||this.technologists||[]).filter(staff=>!staff.task||staff.task===duty.value);
        const previous=worker.value;
        worker.replaceChildren(new Option(available.length?'Выберите сотрудника':'Нет сотрудников для этой работы',''));
        for(const person of available)worker.add(new Option(person.name+(person.task?' · '+role[person.task]:''),person.id));
        if(available.some(p=>String(p.id)===previous))worker.value=previous;
      };
      duty.onchange=()=>{field.hidden=duty.value!=='measure';allow.checked=false;workers();};
      workers();
      const send=button('Открыть доступ к файлу',()=>{
        if(!worker.value){status.textContent='Выберите сотрудника для этого документа.';return;}
        const recipient=worker.selectedOptions[0].textContent;
        const canSend=duty.value==='measure'&&allow.checked;
        if(!confirm('Открыть доступ к файлу «'+row.name+'» сотруднику '+recipient+' ('+duty.selectedOptions[0].textContent+')? Сотрудник сможет скачать документ целиком.'+(canSend?' Также он сможет передать размеры, комментарии и фотографии в вашу карточку.':'')+' Проверьте содержимое.'))return;
        perform(async()=>{
          const item=await this.request('/workshop-files','POST',{file_id:row.file_id,recipient:worker.value,work_type:duty.value,version:assigned.version,...(canSend?{allow_measurement:true}:{})});
          assigned.items.unshift(item);
        });
      });
      entry.append(labeled('Работа',duty),labeled('Сотрудник',worker),field,send);
    };
    const draw=()=>{
      const archive=node('details'),count=rows.filter(r=>r.removed_at).length;
      archive.append(node('summary','В архиве · '+count));
      files.replaceChildren();
      for(const row of rows){
        const entry=node('div',null,'mf-sales-actions'),target=link+encodeURIComponent(row.file_id);
        const name=row.removed_at?node('span',row.name):rowLink(row.name,target);
        const act=button(row.removed_at?'Вернуть':'В архив',()=>perform(async()=>{
          const next=await this.request('/attachments/'+encodeURIComponent(row.file_id)+(row.removed_at?'/restore':'/archive'),'POST');
          if(!valid())return;
          Object.assign(row,next);
          if(assigned&&next.removed_at)assigned.items=assigned.items.filter(it=>it.file_id!==next.file_id);
        }));
        entry.append(name,node('small',Math.ceil(row.size/1024)+' КБ'),act);
        if(!row.removed_at&&assigned)shareTools(entry,row);
        (row.removed_at?archive:files).append(entry);
      }
      if(count)files.append(archive);
      if(rows.some(r=>!r.removed_at)){
        if(!assigned)files.append(button('Доступ сотрудников к документам',()=>perform(async()=>{
          assigned=await this.request('/workshop-files');
        })));
        else files.prepend(node('p','На странице «Готовность к выпуску» сотрудник увидит только назначенные ему файлы данной редакции. После сохранения новой версии доступ к прежней закроется. Для замера доступны фотографии и PDF, для остальных работ только PDF. Скачанные копии останутся у сотрудника.','mf-sales-hint'));
      }
    };
    const perform=async fn=>{
      if(pending||!valid())return;
      pending=true;files.inert=true;selection.disabled=true;status.textContent='Обновляем файлы…';
      try{
        if(!rows)rows=(await this.request('/attachments')).items;
        if(valid()&&fn)await fn();
        if(valid())status.textContent='В карточке · '+rows.filter(r=>!r.removed_at).length+'   /   '+
          (rows.reduce((n,r)=>n+r.size,0)/1048576).toFixed(1)+' МБ из 48 МБ вместе с архивом';
      }catch(e){
        if(valid())status.textContent=e.message==='CARD_FILE_LIMIT'?'Лимит вложений · до 80 файлов и 48 МБ с архивом.':
          e.message==='CARD_FILE_INVALID'?'Проверьте тип и размер файла.':e.message==='large'?'Размер файла превышает 8 МБ.':'Не удалось обновить файлы. Откройте карточку заново.';
      }finally{
        if(valid()&&rows)draw();pending=false;selection.disabled=false;files.inert=false;
      }
    };
    selection.onchange=()=>{
      const picked=[...selection.files];selection.value='';
      perform(async()=>{
        for(const file of picked){
          if(!valid())return;
          if(file.size>8388608)throw Error('large');
          const data=await new Promise((ok,fail)=>{
            const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;
            reader.readAsDataURL(file);
          });
          if(!valid())return;
          const saved=await this.request('/attachments','POST',{file_id:crypto.randomUUID(),name:file.name,data});
          rows.unshift(saved);
        }
      });
    };
    const measurements=node('div');
    const reload=button('Полученные замеры',()=>perform(async()=>{
      const result=await this.request('/measurements');
      if(!valid())return;
      const updated=await this.request('/attachments');
      if(!valid())return;
      rows=updated.items;
      measurements.replaceChildren(node('p',result.items.length?'Замеров · '+result.items.length+'. Сверьте данные перед изменением размеров проекта.':'Замеров пока нет.'));
      for(const row of result.items){
        const item=node('details'),active=result.version===row.version;
        item.append(node('summary',(active?'':'Предыдущая редакция · ')+row.document+' · версия '+row.version+' · '+row.author+' · '+new Date(row.created_at).toLocaleString('ru-RU')),
          node('p',row.measured_size));
        if(row.comment)item.append(node('p',row.comment));
        if(row.photo_id)item.append(rowLink('Скачать фото замера',link+encodeURIComponent(row.photo_id)));
        measurements.append(item);
      }
    }));
    root.ontoggle=()=>{if(root.open&&!rows)perform();};
    root.append(node('summary','Фотографии и документы'),node('p','Только для работы с карточкой. Вложения сохраняются сразу и не включаются в КП. JPG, PNG, WebP или PDF до 8 МБ.','mf-sales-hint'),
      labeled('Добавить файлы',selection),status,reload,measurements,files);
    return root;
  }

  renderVariants(comparison){
    const summary=section('Три комплектации проекта');
    summary.append(node('p','Можно подготовить варианты «Эконом», «Стандарт» и «Премиум». Выберите материалы и фурнитуру в конструкторе, сохраняя общую планировку.','mf-sales-hint'));
    const cards=node('div',null,'mf-sales-grid');
    for(const slot of slots){
      const variant=this.data.variants?.[slot];
      const label=slotName(slot);
      const card=node('article',null,'mf-sales-box');
      const actions=node('div',null,'mf-sales-actions');
      const tier=select([['','Без названия'],...['Эконом','Стандарт','Премиум'].map(t=>[t,t])],variant?.tier??'');
      tier.setAttribute('aria-label','Название для клиента · '+label);
      actions.append(tier,button(variant?'Обновить '+label+' из конструктора':'Сохранить как '+label,()=>this.saveVariant(slot,tier.value)));
      if(variant)actions.append(button('Открыть '+label+' в конструкторе',()=>this.restoreVariant(slot)));
      card.append(node('h4','Комплектация '+label),
        node('p',variant?'Версия '+variant.project_version+' · '+dateLabel(variant.saved_at):'Ещё не сохранена.'),actions);
      if(variant){
        const more=node('details');
        more.append(node('summary','Смена планировки'),
          button('Удалить черновик '+label,()=>this.clearVariant(slot)));
        card.append(more);
      }
      cards.append(card);
    }
    summary.append(cards);
    const totals=section('Сравнение в '+(comparison?.currency??'BYN'));
    const fx=comparison?.fx;
    if(fx?.date)totals.append(node('p',(fx.stale?'Последний доступный курс НБРБ от ':'Курс НБРБ от ')+
      fx.date.split('-').reverse().join('.'),'mf-sales-hint'));
    totals.append(...this.comparisonContent(comparison));
    this.content.replaceChildren(summary,totals);
  }

  comparisonContent(comparison){
    const result=[];
    const totals=slots.map(slot=>comparison?.variants?.[slot]);
    const money=(value,options)=>estimateMoney(value,comparison?.currency,options);
    if(totals.some(Boolean)){
      const services=[['assembly','Сборка'],['delivery','Доставка'],['installation','Монтаж']]
        .filter(([key])=>key==='installation'||totals.some(v=>v?.[key]!=null));
      result.push(table(['Комплектация','Расчёт',...services.map(([,label])=>label),'Цена для клиента'],totals.flatMap((variant,index)=>variant?
        [[slotName(slots[index]),variant.complete===false||variant.status==='preliminary'?'Предварительно':'Полный',
          ...services.map(([key])=>money(variant[key]??0)),money(variant.total??variant.project_prices?.with_hardware)]]:[])));
      const costs=node('details');
      costs.append(node('summary','Себестоимость, скидка, наценка и маржа'),table(
        ['Комплектация','Себестоимость','Скидка','Наценка','Маржа'],
        totals.flatMap((variant,index)=>variant?[[slotName(slots[index]),money(variant.base),money(variant.discount_amount),
          variant.markup==null?'—':variant.markup+' %',money(variant.margin)]]:[]),
      ));
      result.push(costs);
      for(const [index,variant] of totals.entries()){
        if(!variant)continue;
        const rows=variant.missing_rows||variant.missing_items||[];
        if(!rows.length)continue;
        const list=node('ul');
        for(const row of rows)list.append(node('li',typeof row==='string'?row:[row.name,row.article&&'арт. '+row.article,row.reason].filter(Boolean).join(' · ')));
        const detail=node('details');
        detail.append(node('summary','Уточнить по комплектации '+slotName(slots[index])+' · '+rows.length),list);
        result.push(detail);
      }
    }
    if(totals.filter(Boolean).length<2)return [...result,node('p','Для сравнения сохраните минимум две комплектации.')];
    for(const pair of comparison.pairs??[{...comparison,left:'A',right:'B'}]){
     const left=slotName(pair.left),right=slotName(pair.right);
     result.push(node('p','Итоговая разница '+right+' к '+left+' · '+money(pair.total_delta,{signed:true}),'mf-sales-strong'));
     const rows=pair.modules||[];
     if(rows.length)result.push(table(['Модуль','Изменения',left,right,'Разница'],rows.map(row=>[
      [row.mark,row.name].filter(Boolean).join(' · '),
      (row.changes||[]).map(change=>typeof change==='string'?change:change.label||change.field).filter(Boolean).join(', ')||'—',
      (row.missing_a?'Предварительно · ':'')+money(row.a),
      (row.missing_b?'Предварительно · ':'')+money(row.b),
      money(row.delta,{signed:true}),
    ])));
     else result.push(node('p','Разницы по модулям нет.'));
    }
    return result;
  }

  saveVariant(slot,tier){
    this.run(async generation=>{
      await this.app.safety.flush(true);
      if(!this.valid(generation))return;
      const meta=this.bridge.projectMeta();
      if(!meta)throw Error('Сохраните текущий проект.');
      const views=captureViews(this.app.scene);
      const revision=this.data.revision;
      const row=await this.request('/variants/'+slot,'PUT',{revision,project_version:meta.version,tier,...(views.length?{views}:{})});
      if(this.valid(generation)){
        if(this.cardRevision===revision)this.cardRevision=row.revision;
        await this.fetchTab(generation);
      }
    },{pending:'Сохраняем комплектацию…',done:'Комплектация '+slotName(slot)+' сохранена.'});
  }

  restoreVariant(slot){
    this.run(async generation=>{
      await this.app.safety.flush(true);
      if(!this.valid(generation))return;
      const meta=this.bridge.projectMeta();
      if(!meta)throw Error('Сохраните текущий проект.');
      const row=await this.request('/variants/'+slot+'/restore','POST',{revision:this.data.revision,project_version:meta.version});
      if(!this.valid(generation))return;
      await this.app.safety.navigate(async()=>{
        await this.bridge.loadSnapshot({name:row.name,scene:row.scene},{project_id:row.project_id,version:row.version});
        this.bridge.acknowledge(row);
      });
    },{pending:'Открываем комплектацию…'});
  }

  clearVariant(slot){
    if(!window.confirm('Удалить черновик комплектации '+slotName(slot)+'? Выпущенные КП сохранятся.'))return;
    this.run(async generation=>{
      const revision=this.data.revision;
      const row=await this.request('/variants/'+slot+'?revision='+encodeURIComponent(revision),'DELETE');
      if(this.valid(generation)){
        if(this.cardRevision===revision)this.cardRevision=row.revision;
        await this.fetchTab(generation);
      }
    },{pending:'Удаляем черновик…',done:'Черновик комплектации удалён.'});
  }

  quoteCurrency(){
    return this.app.adapter.state.estimateCurrency??this.app.estimate?.accountCurrency??this.bridge.estimateCurrency?.()??'BYN';
  }

  renderQuotes(quotes){
    const issue=section('Выпустить КП');
    const options=slots.filter(slot=>this.data.variants?.[slot]).map(slot=>[slot,['Комплектация '+slotName(slot),this.data.variants[slot].tier].filter(Boolean).join(' · ')]);
    this.issueDraft??={variant:options[0]?.[0],final:false,installation_terms:'',renderFile:null};
    if(options.length){
      const form=node('form');
      if(!options.some(([slot])=>slot===this.issueDraft.variant))this.issueDraft.variant=options[0][0];
      const variant=select(options,this.issueDraft.variant);
      const mode=select([['preliminary','Предварительный расчёт'],['final','Итоговая цена']],this.issueDraft.final?'final':'preliminary');
      const terms=textControl('textarea',500,this.issueDraft.installation_terms);
      const render=node('input');render.type='file';render.accept='image/jpeg,image/png';
      const renderLabel=labeled('Фоторендер для КП',render),renderName=node('small');
      const removeRender=button('Убрать фоторендер',()=>{
        this.issueDraft.renderFile=null;render.value='';showRender();
      });
      const showRender=()=>{
        renderName.textContent=this.issueDraft.renderFile?.name||'';
        removeRender.hidden=!this.issueDraft.renderFile;
      };
      renderLabel.append(renderName);
      render.onchange=()=>{
        this.issueDraft.renderFile=render.files[0]||null;
        showRender();
      };
      showRender();
      variant.onchange=()=>{this.issueDraft.variant=variant.value;};
      mode.onchange=()=>{this.issueDraft.final=mode.value==='final';};
      terms.oninput=()=>{this.issueDraft.installation_terms=terms.value;};
      const fields=node('div',null,'mf-sales-grid');
      fields.append(labeled('Комплектация',variant),labeled('Статус КП',mode),labeled('Условия монтажа',terms),renderLabel,removeRender);
      const send=button('Выпустить КП',null,{primary:true});send.type='submit';
      form.append(fields,node('p','Валюта КП · '+this.quoteCurrency(),'mf-sales-hint'),send);
      form.onsubmit=event=>{
        event.preventDefault();
        this.publishQuote(variant.value,mode.value==='final',terms.value,this.issueDraft.renderFile);
      };
      issue.append(form);
    }else{
      issue.append(node('p','Сначала сохраните комплектацию, которую хотите показать клиенту.'));
      issue.append(button('К комплектациям',()=>this.selectTab('variants')));
    }
    const history=section('История КП');
    if(!quotes.length)history.append(node('p','КП ещё не выпускались.'));
    for(const quote of quotes)history.append(this.quoteRow(quote));
    this.content.replaceChildren(issue,history);
  }

  publishQuote(variant,final,terms,renderFile=null){
    this.run(async generation=>{
      const saved=await this.request('/variants/'+variant);
      if(!this.valid(generation))return;
      if(saved.views?.length!==2)throw Error('Откройте эту комплектацию в конструкторе и сохраните её с доступными видами 3D.');
      const render=renderFile?await renderImage(renderFile):null;
      if(!this.valid(generation))return;
      const fields={variant,final,installation_terms:terms,views:saved.views,project_version:saved.project_version,
        ...(render?{render}:{})};
      // Reuse the same request ID when the response was lost after a successful publish.
      const intent=JSON.stringify([this.project,variant,saved.project_version,saved.saved_at,this.quoteCurrency(),final,terms,render]);
      if(this.pendingPublish?.intent!==intent)this.pendingPublish={intent,id:crypto.randomUUID()};
      const quote=await this.request('/quotes','POST',{...fields,request_id:this.pendingPublish.id});
      if(!this.valid(generation))return;
      this.pendingPublish=null;
      await this.fetchTab(generation);
      if(this.valid(generation))this.content.querySelector('[data-quote-id="'+CSS.escape(String(quote.id))+'"]')?.scrollIntoView({block:'nearest'});
    },{pending:'Готовим PDF и ссылку…',done:'КП выпущено. Ссылка и PDF доступны в истории.'});
  }

  quoteRow(quote){
    const row=node('article',null,'mf-sales-box');
    row.dataset.quoteId=quote.id;
    const money=(value,options)=>estimateMoney(value,quote.currency??quote.manager?.currency,options);
    const metadata=[quote.status==='preliminary'?'Предварительно':'Итоговая цена',money(quote.total),dateLabel(quote.created_at)];
    const fx=quote.fx??quote.manager?.fx;
    if(fx?.date)metadata.push((fx.stale?'Последний доступный курс НБРБ от ':'Курс НБРБ от ')+fx.date.split('-').reverse().join('.'));
    row.append(node('h4',quoteLabel(quote)),node('p',metadata.join(' · ')));
    if(quote.missing)row.append(node('p','Позиций без цены · '+quote.missing));
    if(quote.accepted_at)row.append(node('p','Согласовано '+dateLabel(quote.accepted_at)));
    const actions=node('div',null,'mf-sales-actions');
    const view=rowLink('Открыть КП клиента',quote.url,{newTab:true}),pdf=rowLink('Скачать PDF',quote.pdf_url);
    if(view){
      actions.append(view,button('Копировать ссылку',async()=>{
        try{await navigator.clipboard.writeText(view.href);this.setStatus('Ссылка скопирована.');}
        catch{this.setStatus('Не удалось скопировать ссылку. Откройте КП, чтобы взять адрес из браузера.',true);}
      }));
    }
    if(pdf)actions.append(pdf);
    row.append(actions);
    if(quote.manager){
      const m=quote.manager;
      const details=node('details');
      details.append(node('summary','Расчёт для менеджера'),table(
        ['Себестоимость','Скидка','Наценка','Маржа'],
        [[money(m.base),money(m.discount_amount??m.discount),m.markup==null?'—':m.markup+' %',money(m.margin)]],
      ));
      row.append(details);
    }
    if(quote.diff?.previous_number!=null){
      const diff=node('details');
      const {currency_before:before,currency_after:after}=quote.diff;
      const difference=before&&after&&before!==after?'Валюта '+before+' → '+after:money(quote.diff.total_delta,{signed:true});
      diff.append(node('summary','Изменения к КП №'+quote.diff.previous_number+' · '+difference));
      const modules=quote.diff.modules||[];
      if(modules.length)diff.append(table(['Модуль','Размеры','Материалы','Фурнитура','Цена'],modules.map(module=>[
        [module.number,module.name].filter(Boolean).join(' · '),this.changeText(module.dimensions),
        this.changeText(module.materials),this.changeText(module.hardware),money(module.price_delta,{signed:true}),
      ])));
      row.append(diff);
    }
    if(quote.comments?.length){
      const comments=node('details'),list=node('ul');
      comments.append(node('summary','Замечания клиента · '+quote.comments.length),list);
      for(const comment of quote.comments){
        const mark=typeof comment.module_number==='number'?'М'+comment.module_number:comment.module_number;
        list.append(node('li',[mark,comment.text,dateLabel(comment.created_at)].filter(Boolean).join(' · ')));
      }
      row.append(comments);
    }
    return row;
  }

  changeText(value){
    if(value==null||value===false)return '—';
    if(value===true)return 'Изменено';
    if(typeof value==='string'||typeof value==='number')return String(value);
    if(Array.isArray(value))return value.map(item=>this.changeText(item)).filter(text=>text!=='—').join(', ')||'—';
    const before=value.before??value.from??value.a,after=value.after??value.to??value.b;
    if(before!=null||after!=null)return this.changeText(before)+' → '+this.changeText(after);
    return Object.entries(value).map(([field,item])=>field+' '+this.changeText(item)).join(', ')||'—';
  }

  renderRelease(quotes,releases,readiness){
    const prepared=section('Готовность к выпуску');
    const options=quotes.map(quote=>[quote.id,quoteLabel(quote)]);
    if(options.length){
      const choice=select(options,this.releaseQuoteId);
      choice.onchange=()=>{
        this.releaseQuoteId=choice.value;
        this.run(generation=>this.fetchTab(generation),{pending:'Проверяем готовность…'});
      };
      prepared.append(labeled('Версия КП',choice));
    }else{
      prepared.append(node('p','Для цеха требуется КП с итоговой ценой, согласованное клиентом.'));
    }
    if(readiness){
      const checklist=node('details',null,'mf-sales-box');
      checklist.open=true;
      checklist.append(node('summary','Контрольный список · редакция '+readiness.project_version),
        node('p','Ответственный за проверку · '+(readiness.reviewer||this.data.card.responsible||'не назначен')),
        button('Назначить технолога в карточке',()=>this.selectTab('card')));
      if(readiness.live_version>readiness.project_version){
        checklist.append(node('p','Сейчас в конструкторе версия '+readiness.live_version+
         '. Для выпуска выбрана редакция '+readiness.project_version+' из согласованного КП. Изменения в новом проекте в этот выпуск не входят.','mf-sales-hint'));
      }
      const control=[
        ['Согласование комплектации',readiness.quote?.final&&readiness.quote?.accepted_at?'Подтверждено':'Требуется итоговое КП'],
        ['Проект и блоки',readiness.checked_modules?'Модулей в проверке · '+readiness.checked_modules:'Проверьте состав'],
      ];
      for(const [keys,caption] of [[['size','collision'],'Размеры и пересечения'],[['appliance'],'Техника'],
          [['article','edging'],'Материалы и кромка'],[['manual'],'Обработка'],[['price','other'],'Стоимость и другие вопросы']]){
        const n=(readiness.issues||[]).filter(issue=>keys.includes(issue.category)).length;
        control.push([caption,n?'Открыто · '+n:'Нет открытых замечаний']);
      }
      control.push(['Выгрузка БАЗИС',readiness.native_url?'Файл для сверки подготовлен':'Нет готового файла']);
      checklist.append(table(['Раздел','Состояние'],control));
      prepared.append(checklist);
    }
    if(readiness?.issues?.length){
      const canConfirm=check=>check.confirmable&&check.blocking;
      const confirmations=readiness.issues.some(canConfirm);
      const headings=['Проверка','Модуль','Что уточнить','Ответственный',...(confirmations?['Действие']:[])];
      const rows=readiness.issues.map(check=>{
        const category=categories[check.category]||check.category;
        const module=check.module_mark||check.module_number||'Проект';
        const row=[category+(check.blocking?' · блокирует':''),module,check.reason,check.owner];
        if(confirmations){
          const action=canConfirm(check)?button('К вопросу',()=>this.confirmationQuestion(check)):null;
          action?.setAttribute('aria-label','Подтвердить · '+module+' · '+category);
          row.push(action);
        }
        return row;
      });
      prepared.append(table(headings,rows));
    }else if(readiness?.ready)prepared.append(node('p','Комплект можно выпустить.'));
    this.nativeExport=readiness?.native_sha256?{quoteId:this.releaseQuoteId,sha:readiness.native_sha256}:null;
    if(this.nativeReport?.sha!==this.nativeExport?.sha||this.nativeReport?.quoteId!==this.releaseQuoteId)this.nativeReport=null;
    if(this.nativeExport){
      const link=rowLink('Выгрузка для проверки в БАЗИС',readiness.native_url);
      const downloads=node('div',null,'mf-sales-actions');
      if(link)downloads.append(link);
      const version=readiness.importer_version;
      if(typeof version==='string'&&/^\d+\.\d+\.\d+$/.test(version)){
        const importer=rowLink('Скачать импортёр БАЗИС '+version,'/account/planner/bazis-drawers-import.js?v='+version);
        importer.download='Martin_Forest_Import_v'+version.replaceAll('.','_')+'.js';
        downloads.append(importer);
      }
      prepared.append(downloads);
      const input=node('input');input.type='file';input.accept='.json,application/json';
      const field=labeled('Карта присадки из БАЗИС, если есть',input);
      const fileStatus=node('small',this.nativeReport?.filename||'');
      input.onchange=()=>this.readDrillingReport(input,fileStatus);
      field.append(fileStatus);
      prepared.append(field);
    }
    const issue=button('Выпустить комплект для цеха',()=>this.release(),{primary:true});
    issue.disabled=!readiness?.ready||!this.releaseQuoteId;
    prepared.append(issue);
    const history=section('История выпусков');
    if(!releases.length)history.append(node('p','Комплекты для цеха ещё не выпускались.'));
    for(const release of releases){
      const row=node('article',null,'mf-sales-box');
      row.append(node('h4','Выпуск №'+release.number),
        node('p','КП №'+release.quote_number+' · '+slotName(release.variant)+' · '+dateLabel(release.created_at)));
      if(release.native_verified!=null)row.append(node('p',release.native_verified?'Присадка проверена в БАЗИС':'Нативная проверка присадки ожидается'));
      const download=rowLink('Скачать комплект ZIP',release.download_url);
      if(download)row.append(download);
      history.append(row);
    }
    this.content.replaceChildren(prepared,history);
  }

  confirmationQuestion(check){
    this.startCardDraft();
    let question=this.questionDraft.find(item=>item.check_key===check.id);
    if(!question){
      question={id:crypto.randomUUID(),category:categories[check.category]?check.category:'other',
        module_id:check.module_id||null,reason:check.reason.slice(0,600),owner:check.owner||this.data.card.responsible||'',
        affects_price:check.category==='price',resolved:false,check_key:check.id};
      this.questionDraft.push(question);
    }
    this.selectTab('card');
  }

  async readDrillingReport(input,status){
    const file=input.files[0],source=this.nativeExport;
    this.nativeReport=null;status.textContent='';
    if(!file||!source)return;
    try{
      if(file.size>5*1024*1024)throw Error('Карта присадки должна быть меньше 5 МБ.');
      const report=JSON.parse(await file.text());
      if(report?.schema!==1||!Array.isArray(report.panels)||!report.panels.length){
        throw Error('Выберите карту присадки, сформированную в БАЗИС.');
      }
      if(this.nativeExport!==source||input.files[0]!==file)return;
      this.nativeReport={...source,report,filename:file.name};
      status.textContent=file.name;
    }catch(error){
      if(this.nativeExport!==source||input.files[0]!==file)return;
      input.value='';
      status.textContent=error instanceof SyntaxError?'В файле нет читаемой карты присадки.':message(error);
    }
  }

  release(){
    this.run(async generation=>{
      const native=this.nativeReport;
      await this.request('/releases','POST',{quote_id:this.releaseQuoteId,
        ...(native?{native_sha256:native.sha,native_report:native.report}:{})});
      if(this.valid(generation))await this.fetchTab(generation);
    },{pending:'Собираем комплект цеха…',done:'Комплект доступен в истории выпусков.'});
  }

  dispose(){
    this.stopReview();
    this.close();this.unsubscribe?.();this.openButton.remove();this.dialog.remove();
  }
}
