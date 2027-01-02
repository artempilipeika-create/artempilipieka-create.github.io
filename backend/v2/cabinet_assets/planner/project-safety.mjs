import {scheduleCover} from './project-cover.mjs';
import {ProjectAutosave,fingerprint} from './project-autosave.mjs';
import {projectDesk,revisionChoices} from './project-desk.mjs';
import {hardwareReadiness,readinessLabels} from './hardware-readiness.mjs';
import {auditOpenings} from './opening-audit.mjs';
import {edgeLabels} from './panel-machining.mjs';
import {openingReviews} from './panel-opening-export.mjs';
import {commitProposal} from './project-proposal.mjs';
import {checkProject} from './project-checks.mjs?v=20261212-assist';
import {showTechnology} from './technology-preview.mjs?v=20261212-assist';
import {fitSavedKitchenDrawers,fitSavedBlindHinges} from './assistant-model.mjs';
import {fitSavedCornerStrips} from './ai-kitchen-project.mjs';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn)=>{const e=el('button',text,'secondary');e.type='button';e.onclick=fn;return e;};
const date=value=>new Date(value).toLocaleString('ru-RU');
const message=error=>error?.status===401?'Сессия завершена. Войдите в кабинет; черновик останется на этом устройстве.':
  error?.status===403?'Сохранение недоступно для этой учётной записи.':error?.status===404?'Проект удалён или недоступен. Сохраните черновик отдельной копией.':
  error?.status===409?'Проект изменён в другой вкладке. Ваши правки сохранены отдельным черновиком.':
  error?.status===422?'Проект сохранён на устройстве. '+(error.issues?.map(x=>x.message).join(' · ')||'Исправьте параметры проекта и сохраните ещё раз.'):'Связь с сервером прервана. Повторим сохранение при подключении.';

// Advisory signal between tabs of the same authenticated browser. Never send
// a scene, project name, file, client, price, or private note through this channel.
export function tabWarning(local,peers){
  if(!local.project)return '';
  const active=peers.filter(p=>p.project===local.project);
  if(active.some(p=>p.version>local.version))return 'В другой вкладке сохранена новая редакция. Проверьте версии перед изменениями.';
  if(!local.unit)return '';
  const same=active.filter(p=>p.unit===local.unit);
  if(same.some(p=>p.editing))return 'Это изделие редактируется в другой вкладке. Дождитесь сохранения и сверьте версии.';
  return same.length?'Это изделие открыто в другой вкладке.':'';
}

function watchProjectTabs(ui){
  if(!globalThis.BroadcastChannel||!ui.bridge.userId())return;
  let bus;
  try{bus=new BroadcastChannel('mf.assembly.project.'+ui.bridge.userId());}catch{return;}
  const tab=crypto.randomUUID(),peers=new Map(),note=el('div','','mf-project-warning');
  note.id='mf-project-tabs';note.hidden=true;note.setAttribute('role','status');
  ui.warning.after(note);
  let last=0,previous='';
  function current(){
    const item=ui.app.adapter.selected,a=ui.app.assistant,meta=ui.engine?.meta;
    const editing=a?.dialog?.open&&a?.mode?.value==='update';
    const currentGroup=editing?a.current?.metadata?.group_id:null;
    return {project:meta?.project_id,version:meta?.version,tab,
      unit:currentGroup||item?.assistant_carcass?.group_id||item?.item_id,editing:!!(editing||ui.engine?.dirty)};
  }
  function draw(){
    for(const [key,p] of peers)if(Date.now()-p.time>45000)peers.delete(key);
    const caption=tabWarning(current(),[...peers.values()]);
    if(note.textContent!==caption)note.textContent=caption;
    note.hidden=!caption||!ui.warning.hidden||ui.app.workspace?.isClient()===true;
  }
  function notify(force=false){
    const data=current(),value=JSON.stringify(data);
    if(force||previous!==value||Date.now()-last>12000){
      bus.postMessage(data);previous=value;last=Date.now();
    }
    draw();
  }
  bus.onmessage=({data})=>{
    if(!data?.tab||data.tab===tab)return;
    const fresh=!peers.has(data.tab);
    if(data.leave)peers.delete(data.tab);
    else peers.set(data.tab,{...data,time:Date.now()});
    if(fresh&&!data.leave)notify(true);else draw();
  };
  const timer=setInterval(notify,1600);
  const leave=()=>bus.postMessage({tab,leave:true});
  ui.listen(window,'pagehide',leave);ui.listen(window,'pageshow',()=>notify(true));
  ui.abort.signal.addEventListener('abort',()=>{clearInterval(timer);leave();bus.close();note.remove();},{once:true});
  notify(true);
}

export class ProjectSafety {
  constructor(app){
    this.app=app;this.bridge=app.bridge;this.paused=0;this.switching=null;this.timer=null;this.abort=new AbortController();
    this.prefix='mf.project-draft.v1:'+this.bridge.userId()+':';this.lastKey=this.prefix+'last';
    window.MF_PROJECT_SAFETY=this;this.build();this.activate();
    watchProjectTabs(this);
    this.unsubscribe=this.bridge.subscribe(reason=>{if(reason==='state')queueMicrotask(()=>this.capture());});
    const previous=app.history.onChange;app.history.onChange=()=>{previous();this.capture();};
    this.listen(document.getElementById('project-name'),'input',()=>this.capture());
    this.listen(window,'online',()=>this.flush().catch(()=>{}));
    this.listen(document,'visibilitychange',()=>{if(document.visibilityState==='hidden')this.capture(false);});
    this.listen(window,'pagehide',()=>this.capture(false));
    this.listen(window,'beforeunload',e=>{this.capture(false);if(this.engine.dirty&&this.engine.localError){e.preventDefault();e.returnValue='';}});
    this.listen(window,'storage',e=>{if(e.key?.startsWith(this.prefix))this.updateDraftCount();});
  }
  listen(target,event,fn){target.addEventListener(event,fn,{signal:this.abort.signal});}
  snapshot(){return {name:document.getElementById('project-name').value,scene:this.bridge.payload()};}
  activate(record=null){
    clearTimeout(this.timer);
    const engine=new ProjectAutosave({snapshot:this.snapshot(),meta:this.bridge.projectMeta(),record,send:this.bridge.saveSnapshot,
      persist:(data,dirty)=>{const key=this.prefix+data.id;if(dirty)localStorage.setItem(key,JSON.stringify(data));else localStorage.removeItem(key);if(data.meta)localStorage.setItem(this.lastKey,data.meta.project_id);},
      ack:row=>{if(this.engine===engine)this.bridge.acknowledge(row);},changed:()=>{if(this.engine===engine)this.renderStatus();}});
    this.engine=engine;this.renderStatus();this.updateDraftCount();
    if(!record)scheduleCover(this,engine,{opened:true});
    // Capture the original revision before fitting old cabinets so Save persists the changes.
    const scene=this.bridge.state();
    if(scene?.items){
      const {updated,warnings}=fitSavedCornerStrips(scene.items,scene.room,this.bridge);
      const drawers=fitSavedKitchenDrawers(scene.items);
      const hinges=fitSavedBlindHinges(scene.items,scene.kitchenParameters);
      if(updated||drawers||hinges){engine.capture(this.snapshot());this.bridge.refresh();}
      if(warnings.length)this.bridge.status('Проверьте бленду в карточке угла. '+warnings.join(' / '));
    }
  }
  capture(schedule=true){
    if(this.paused||(this.app.history.pending&&this.app.history.pending.label!=='Название проекта'))return;
    const snapshot=this.snapshot(),changed=fingerprint(snapshot)!==fingerprint(this.engine.snapshot);
    if(changed)this.engine.capture(snapshot);
    if(schedule&&changed&&this.engine.dirty&&!this.engine.conflict){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush().catch(()=>{}),1400);}
  }
  async flush(force=false){
    clearTimeout(this.timer);this.capture(false);
    if(this.engine.operation)await this.finishOperation();
    const engine=this.engine,previous=engine.meta?.version;
    try{
      const meta=await engine.flush(force);
      if(this.engine===engine&&(force||meta?.version!==previous))scheduleCover(this,engine,{manual:force});
      return meta;
    }catch(error){
      this.bridge.status(message(error));
      if(!error.status||error.status>=500){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush().catch(()=>{}),15000);}
      throw error;
    }
  }
  async navigate(action){
    if(this.switching)return this.switching;
    this.switching=(async()=>{
      this.app.interaction?.cancel();this.capture(false);
      try{await this.flush();}catch(error){if(this.engine.localError)throw error;}
      this.paused++;
      try{await action();this.activate();}finally{this.paused--;}
    })().catch(error=>this.bridge.status(message(error))).finally(()=>{this.switching=null;});
    return this.switching;
  }
  async start(){
    const records=this.drafts();
    if(records.length){this.app.roomSetup.dialog?.close();this.showDrafts();return;}
    // An explicit project link wins over the previous session.
    if(this.bridge.projectMeta()?.project_id)return;
    // A homepage collection starts a new design. The previous order must
    // never receive a new module by accident. Recovery above still wins.
    if(['kitchen','wardrobe','coupe','dressing'].includes(new URLSearchParams(location.search).get('product')))return;
    try{const id=localStorage.getItem(this.lastKey);if(id)await this.bridge.open(id);}catch(error){this.bridge.status(message(error));}
  }
  drafts(){
    const records=[];
    try{for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key.startsWith(this.prefix)||key===this.lastKey)continue;
      try{const r=JSON.parse(localStorage.getItem(key));if(r.format===1&&r.id&&r.snapshot?.scene&&typeof r.baseline==='string')records.push(r);}catch{}
    }}catch{this.storageUnavailable=true;}
    return records.sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
  }
  updateDraftCount(){const n=this.drafts().length;this.draftsButton.textContent='Черновики на устройстве'+(n?' · '+n:'');}
  renderStatus(){
    const e=this.engine;if(!e)return;
    const state=document.getElementById('studio-save-state');
    state.textContent=e.busy?'Сохранение…':e.conflict?'Конфликт версий':e.operation?'Операция требует завершения':e.dirty?
      (e.localError?'Изменения не сохранены':e.error?'Сохранено на устройстве':'Черновик сохранён · синхронизация…'):e.meta?
      (e.savedAt?'Сохранено в '+new Date(e.savedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'Сохранено'):'Новый проект';
    state.title=e.savedAt?'Последнее сохранение на сервере: '+date(e.savedAt):'';
    state.dataset.dirty=String(e.dirty);state.setAttribute('aria-live','polite');
    this.warning.hidden=!e.error&&!e.localError&&!e.operation;
    this.warningText.textContent=e.localError?'Не удалось сохранить черновик на устройстве. Сохраните на сервере перед закрытием вкладки.':e.operation?'Есть незавершённая операция с версией. Нажмите «Повторить».':e.error?message(e.error):'';
    this.serverButton.hidden=!e.meta;this.copyButton.hidden=!e.error||e.error.status===422||Boolean(e.operation);this.retryButton.hidden=e.conflict&&!e.operation;
    this.updateDraftCount();
  }
  dialog(id,title){
    const d=el('dialog',null,'mf-project-dialog');d.id=id;
    const head=el('div',null,'mf-project-dialog-head'),h=el('h2',title);h.id=id+'-title';d.setAttribute('aria-labelledby',h.id);
    head.append(h,button('Закрыть',()=>d.close()));d.append(head);document.body.append(d);return d;
  }
  show(dialog){document.querySelector('.studio-menu').open=false;for(const d of document.querySelectorAll('.mf-project-dialog[open]'))if(d!==dialog)d.close();if(!dialog.open)dialog.showModal();}
  build(){
    const actions=document.querySelector('.mf3d-top-actions');
    const menu=document.querySelector('.studio-menu > .studio-menu-panel');this.versionsButton=button('Версии проекта',()=>this.showVersions());this.versionsButton.id='project-versions';
    this.draftsButton=button('Черновики на устройстве',()=>this.showDrafts());this.draftsButton.id='project-drafts';
    this.checksButton=button('Проверить проект',()=>this.showChecks());this.checksButton.id='project-checks';
    menu.prepend(this.checksButton,this.versionsButton,this.draftsButton);
    this.warning=el('div',null,'mf-project-warning');this.warning.id='project-save-warning';this.warning.hidden=true;this.warning.setAttribute('role','status');
    this.warningText=el('span');this.retryButton=button('Повторить',()=>this.flush().catch(()=>{}));
    this.copyButton=button('Сохранить копией',()=>this.saveCopy().catch(e=>this.bridge.status(message(e))));
    this.serverButton=button('Открыть с сервера',()=>this.openServer());
    this.warning.append(this.warningText,this.retryButton,this.copyButton,this.serverButton);actions.closest('header').after(this.warning);
    this.versionsDialog=this.dialog('project-versions-dialog','Версии проекта');
    this.versionForm=el('form',null,'mf-version-form');const label=el('label','Название версии');this.labelInput=el('input');this.labelInput.id='project-version-label';this.labelInput.maxLength=120;this.labelInput.required=true;this.labelInput.placeholder='Например, После правок клиента';label.append(this.labelInput);
    const presets=el('div',null,'mf-version-presets');for(const name of ['Первоначальный','После правок клиента','Согласованный'])presets.append(button(name,()=>{this.labelInput.value=name;this.labelInput.focus();}));
    this.versionSave=button('Сохранить версию');this.versionSave.type='submit';this.versionSave.id='project-version-save';this.versionForm.append(label,this.versionSave);this.versionsDialog.append(presets,this.versionForm,el('p','Восстановление создаёт резервную версию текущего состояния.','mf-project-hint'));
    this.versionStatus=el('p');this.versionStatus.setAttribute('role','status');this.versionList=el('div',null,'mf-version-list');this.versionsDialog.append(this.versionStatus,this.versionList);
    this.versionForm.onsubmit=e=>{e.preventDefault();this.createVersion();};
    this.comparison=projectDesk(this,menu);
    this.draftsDialog=this.dialog('project-drafts-dialog','Восстановление проекта');
    this.draftsDialog.append(el('p','Здесь остались изменения, которые не подтверждены сервером. Если проект открыт в другой вкладке, сравните версии перед продолжением.','mf-project-hint'));
    this.draftList=el('div',null,'mf-version-list');this.draftsDialog.append(this.draftList);
    this.checksDialog=this.dialog('project-checks-dialog','Проверка проекта');
    this.checkList=el('div',null,'mf-version-list');this.checksDialog.append(this.checkList);
  }
  showChecks(){
    let issues,motions;
    try{({issues,motions}=this.productionReview());}catch(error){this.bridge.status(message(error));return;}
    this.checkList.replaceChildren();
    const badges=el('div');badges.className='mf-readiness';badges.setAttribute('role','status');
    for(const [name,value,state] of readinessLabels(this.bridge.state(),issues,this.app.estimate?.quote)){
     const row=el('div',null,'mf-version-row');row.dataset.readiness=state;
     const mark=el('strong',name);mark.style.color={ok:'#156445',warning:'#865311',error:'#a12a21'}[state];
     row.append(mark,el('span',value));badges.append(row);
    }
    this.checkList.append(badges);
    const reviews=openingReviews(this.bridge.state().items);
    if(reviews.length){
      this.checkList.append(el('strong','Сквозные вырезы · БАЗИС'),
       el('small','X и Y от начала координат детали до нижнего левого угла габарита выреза, мм. На участках без назначения ПВХ нет.'));
      for(const row of reviews){
        const {item,approved,stamp,problem}=row;
        const line=el('article',null,'mf-version-row'),info=el('div');
        info.append(el('strong',item.name+' · '+item.blank_width_mm+' × '+item.blank_length_mm+' мм'),
          el('small',problem||(approved?'Согласовано с цехом':item.blank_opening_review?'Деталь изменилась. Нужна повторная сверка.':'Ожидает согласования с цехом')));
        const edges=edgeLabels[item.blank_axis];
        if(edges)info.append(el('small','X от торца «'+edges[0]+'», Y от торца «'+edges[2]+'».'));
        for(const [i,description] of row.descriptions.entries())info.append(el('small',(i+1)+'. '+description));
        for(const note of row.notes)info.append(el('small',note));
        line.append(info);
        if(!problem&&!this.app.workspace?.isClient()){
          const check=el('input');check.type='checkbox';
          const action=button(approved?'Снять согласование':'Подтвердить для БАЗИС',()=>{
            const state=this.app.adapter.state;
            const current=openingReviews(state.items).find(r=>r.item.item_id===item.item_id);
            if(current&&!current.problem&&current.stamp===stamp&&current.approved===approved&&(approved||check.checked)){
              const items=structuredClone(state.items),part=items.find(p=>p.item_id===item.item_id);
              if(approved)delete part.blank_opening_review;
              else part.blank_opening_review=stamp;
              commitProposal(this.app,{items},'Согласование вырезов · '+item.name);
            }
            this.showChecks();
          });
          if(!approved){
            const label=el('label');Object.assign(label.style,{display:'flex',alignItems:'center',gap:'8px'});
            Object.assign(check.style,{width:'18px',height:'18px',minHeight:'18px',flexShrink:0});
            label.append(check,' Чертёж, кромка и присадка согласованы с цехом');
            info.append(label);action.disabled=true;check.onchange=()=>{action.disabled=!check.checked;};
          }
          line.append(action);
        }
        this.checkList.append(line);
      }
    }
    if(motions.length){
      const details=el('details'),contacts=motions.filter(m=>m.contact).length;
      details.append(el('summary','Открывание и выдвижение · '+motions.length+' движений · препятствий '+contacts));
      details.append(el('p','Проверка по геометрии проекта. Соседние модули закрыты. Для совместного открывания проверьте нужные положения в 3D.'));
      for(const row of motions){
        const line=el('article',null,'mf-version-row'),info=el('div');
        info.append(el('strong',row.name),el('small',row.message));line.append(info);
        const locate=id=>{this.checksDialog.close();this.app.adapter.select(id);this.app.scene.fit('selected');};
        line.append(button('Показать деталь',()=>locate(row.itemId)));
        if(row.obstacleId&&this.bridge.state().items.some(it=>it.item_id===row.obstacleId))
          line.append(button('Показать препятствие',()=>locate(row.obstacleId)));
        details.append(line);
      }
      this.checkList.append(details);
    }
    if(!issues.length&&reviews.every(r=>r.approved))this.checkList.append(el('p','Замечаний по текущему проекту нет.'));
    const severity={error:'Исправить',warning:'Проверить',info:'Уточнить'};
    for(const issue of issues){
      const row=el('article',null,'mf-version-row'),info=el('div');
      info.append(el('strong',issue.name),el('small',severity[issue.severity]+' · '+issue.message));
      if(issue.detail)info.append(el('small',issue.detail));
      row.append(info);
      if(issue.itemId)row.append(button('Показать модуль',()=>{
        this.checksDialog.close();this.app.adapter.select(issue.itemId);this.app.scene.fit('selected');
      }));
      else if(issue.code.startsWith('survey'))row.append(button('Открыть замер',()=>{this.checksDialog.close();this.app.roomSetup.open();}));
      if(issue.fix&&!this.app.workspace?.isClient())info.append(button('Предпросмотр исправления',()=>showTechnology(this,issue)));
      this.checkList.append(row);
    }
    this.show(this.checksDialog);
  }
  async saveCopy(){
    this.capture(false);const previous=this.engine;
    // A new identity deliberately leaves the original conflict draft intact.
    const snapshot={...this.snapshot(),name:(this.snapshot().name+' — копия') .slice(0,200)};
    this.paused++;
    try{await this.bridge.loadSnapshot(snapshot,null);this.activate();this.engine.baseline='';this.engine.write();}finally{this.paused--;}
    await this.flush(true);if(previous.id!==this.engine.id)localStorage.removeItem(this.prefix+previous.id);this.renderStatus();
  }
  async duplicate(){
    await this.flush(true);
    const row=await this.bridge.request('/3d-projects/'+this.engine.meta.project_id+'/duplicate','POST',{});
    return this.navigate(async()=>{await this.bridge.loadSnapshot({name:row.name,scene:row.scene},{project_id:row.project_id,version:row.version});this.bridge.acknowledge(row);});
  }
  openServer(){
    const id=this.engine.meta?.project_id;if(!id)return;
    this.bridge.open(id);
  }
  showDrafts(){
    this.draftList.replaceChildren();const records=this.drafts();
    if(!records.length)this.draftList.append(el('p','Нет несохранённых черновиков.'));
    for(const r of records){
      const row=el('article',null,'mf-version-row'),info=el('div');info.append(el('strong',r.snapshot.name),el('small',date(r.updated_at)+(r.meta?' · сохранённый проект':' · новый проект')));
      const recover=button('Восстановить',async()=>{
        recover.disabled=true;
        try{
          this.capture(false);await this.engine.busy?.catch(()=>{});this.paused++;
          try{await this.bridge.loadSnapshot(r.snapshot,r.meta);this.activate(r);}finally{this.paused--;}
          this.draftsDialog.close();await this.flush(true);
        }catch(error){this.bridge.status(message(error));}finally{recover.disabled=false;}
      });
      const discard=button('Удалить черновик',()=>{if(confirm('Удалить только этот черновик с устройства? Несохранённые правки будут потеряны.')){localStorage.removeItem(this.prefix+r.id);this.showDrafts();}});
      discard.disabled=r.id===this.engine.id;row.append(info,recover,discard);this.draftList.append(row);
    }
    this.show(this.draftsDialog);
  }
  async showVersions(){
    this.show(this.versionsDialog);this.versionStatus.textContent='Загрузка…';this.versionList.replaceChildren();this.comparison.replaceChildren();
    try{await this.flush(true);await this.loadVersions();}catch(error){this.versionStatus.textContent=message(error);}
  }
  async loadVersions(){
    const id=this.engine.meta?.project_id;if(!id)return;
    const data=await this.bridge.request('/3d-projects/'+id+'/versions');if(id!==this.engine.meta?.project_id)return;
    const token=this.versionsToken=Symbol(),timeline=data.timeline,production=timeline?.production;
    const all=[...data.items],automatic=timeline?.items??[],pin=production?.checkpoint;
    const valid=()=>token===this.versionsToken&&id===this.engine.meta?.project_id&&this.versionsDialog.open;
    if(pin)all.push({...pin,label:'В цехе · № '+production.number});
    const include=rows=>all.push(...rows.filter(r=>r.version_id!==pin?.version_id));
    include(automatic);
    revisionChoices(this,all,id);
    this.versionStatus.textContent=data.items.length||automatic.length?'':'Пока нет именованных версий. Сохраните первый вариант.';this.versionList.replaceChildren();
    if(production){
      const notice=el('div',null,'mf-version-row'),content=el('div');
      const changed=this.engine.meta.version>production.version;
      content.append(el('strong','В цех передана версия '+production.version+' · № '+production.number),
       el('small',changed?'Сейчас открыта версия '+this.engine.meta.version+'. Отправленный заказ сохранён отдельно.':'Отправленный заказ сохранится при дальнейших изменениях.'));
      notice.append(content);
      if(changed&&pin)notice.append(button('Сравнить с отправленной',()=>revisionChoices(this,all,id,pin.version_id)));
      this.versionList.append(notice);
    }
    const append=(v,list)=>{
      const row=el('article',null,'mf-version-row'),info=el('div');info.append(el('strong',v.label),el('small',date(v.created_at)+' · ревизия '+v.project_version));
      if(v.kind==='automatic'){
        if(v.actor)info.append(el('small',v.actor));
        if(v.project_version<this.engine.meta.version)info.append(button('Сравнить с текущей',()=>{
          revisionChoices(this,all,id,v.version_id);this.comparison.scrollIntoView({block:'nearest'});
        }));
      }
      const restore=button('Восстановить',async()=>{
        if(!valid())return;
        if(!confirm('Восстановить «'+v.label+'»? Текущее состояние сначала сохранится отдельной резервной версией.'))return;
        restore.disabled=true;
        try{await this.flush(true);this.engine.operation={kind:'restore',before:fingerprint(this.snapshot()),path:'/3d-projects/'+id+'/versions/'+v.version_id+'/restore',body:{version:this.engine.meta.version,request_id:crypto.randomUUID()}};this.engine.write();await this.finishOperation();await this.loadVersions();}
        catch(error){this.versionStatus.textContent=message(error);}finally{restore.disabled=false;}
      });row.append(info,restore);
      if(document.getElementById('download-assembly')?.hidden===false){
        const sheet=button(v.assembly_language?'Исходный PDF · А4':'Сборка А4',async()=>{
          sheet.disabled=true;
          try{
            const query=new URLSearchParams({version:v.project_version,checkpoint:v.version_id});
            const file=v.assembly_language?'versions/'+encodeURIComponent(v.version_id)+'/assembly-original.pdf':'assembly-steps.pdf?'+query;
            const response=await fetch('/api/v2/3d-projects/'+encodeURIComponent(id)+'/'+file,{credentials:'same-origin',cache:'no-store'});
            if(!response.ok)throw Error('Не удалось получить листы этой версии. Проверьте доступ и сохранённые детали.');
            const link=document.createElement('a'),url=URL.createObjectURL(await response.blob());
            link.href=url;link.download='Сборка А4 · версия '+v.project_version+'.pdf';
            document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
          }catch(error){this.versionStatus.textContent=error.message;}finally{sheet.disabled=false;}
        });
        info.append(sheet);
      }
      list.append(row);
    };
    if(automatic.length){
      const drawer=el('details'),list=el('div',null,'mf-version-list');
      drawer.append(el('summary','История сохранений · с версии '+automatic[0].project_version+' к более ранним'),
       el('p','Записаны изменения, сохранённые на сервере с момента включения истории. Версии можно сравнивать и восстанавливать.','mf-project-hint'),list);
      this.versionList.append(drawer);
      let before=automatic.at(-1).project_version;
      for(const row of automatic)append(row,list);
      if(timeline.more){
        const more=button('Более ранние версии',async()=>{
          more.disabled=true;
          try{
            const page=await this.bridge.request('/3d-projects/'+id+'/timeline?before='+before);
            if(!valid())return;
            include(page.items);revisionChoices(this,all,id);
            for(const row of page.items)append(row,list);
            before=page.items.at(-1)?.project_version;
            if(!page.more||!before)more.remove();
          }catch(error){if(valid())this.versionStatus.textContent=message(error);}
          finally{more.disabled=false;}
        });
        drawer.append(more);
      }
    }
    for(const row of data.items)append(row,this.versionList);
  }
  async createVersion(){
    const label=this.labelInput.value.trim();if(!label)return;
    this.versionSave.disabled=true;
    try{await this.flush(true);this.engine.operation={kind:'checkpoint',path:'/3d-projects/'+this.engine.meta.project_id+'/versions',body:{label,version:this.engine.meta.version,request_id:crypto.randomUUID()}};this.engine.write();await this.finishOperation();this.labelInput.value='';await this.loadVersions();}
    catch(error){this.versionStatus.textContent=message(error);}finally{this.versionSave.disabled=false;}
  }
  async finishOperation(){
    if(this.operationBusy)return this.operationBusy;
    const engine=this.engine,op=engine.operation;if(!op)return;
    this.operationBusy=(async()=>{
      this.paused++;
      try{
        const result=await this.bridge.request(op.path,'POST',op.body);
        if(op.kind==='restore'){
          // Edits made while a reply was lost stay recoverable, even when the
          // server has already completed restoration. Never replace them silently.
          const local=this.snapshot();
          if(op.before&&fingerprint(local)!==op.before){
            const copy={...engine.record(),id:crypto.randomUUID(),snapshot:local,operation:null,pending:null};
            localStorage.setItem(this.prefix+copy.id,JSON.stringify(copy));
            this.bridge.status('Правки после запроса восстановления оставлены в черновиках на устройстве.');
          }
          await this.bridge.loadSnapshot({name:result.name,scene:result.scene},{project_id:result.project_id,version:result.version});this.bridge.acknowledge(result);
          engine.snapshot=this.snapshot();engine.baseline=fingerprint(engine.snapshot);engine.meta={project_id:result.project_id,version:result.version};
          scheduleCover(this,engine);
          this.app.scene.fit('kitchen');
        }
        engine.operation=null;engine.error=null;
        engine.write();
      }catch(error){engine.error=error;if(error.status>=400&&error.status<500&&error.status!==408&&error.status!==429)engine.operation=null;engine.write();throw error;}
      finally{this.paused--;}
    })().finally(()=>{this.operationBusy=null;});return this.operationBusy;
  }
  async removeProject(){
    const id=this.engine.meta?.project_id;if(!id||!confirm('Переместить этот 3D-проект в корзину? Его можно восстановить через «Дополнительно» → «Корзина проектов».'))return;
    try{
      await this.flush();this.paused++;
      try{await this.bridge.request('/3d-projects/'+id,'DELETE');localStorage.removeItem(this.prefix+this.engine.id);localStorage.removeItem(this.lastKey);await this.bridge.resetProject();this.activate();await this.bridge.reloadProjects();}
      finally{this.paused--;}
    }catch(error){this.bridge.status(message(error));}
  }
  report(scene=this.bridge.state()){return checkProject(scene,{template:this.bridge.template,material:this.bridge.material,estimate:this.app.estimate?.quote});}
  productionReview(selection=null){
    const scene=this.bridge.state(),entries=this.app?.scene?.entries;
    const report=this.report(),extra=hardwareReadiness(scene,entries);
    const swings=new Set(extra.issues.filter(i=>i.code==='swing').map(i=>i.itemId));
    const issues=[...extra.issues,...report.issues.filter(i=>i.code!=='modus-opening'||!swings.has(i.itemId))];
    let motions=[];
    try{
      const audit=auditOpenings(scene,entries,this.bridge.template);
      motions=audit.rows;
      const shown=new Set(issues.filter(i=>['swing','opening-lift','travel','opening-coupe'].includes(i.code)).map(i=>i.itemId));
      for(const issue of audit.issues)if(!shown.has(issue.itemId))issues.push(issue);
    }catch(error){
      issues.push({code:'opening-motion',name:'Проект',severity:'warning',message:'Проверьте ход механизмов вручную. '+error.message});
    }
    // Keep the rest of the room in the sweep for a partial download.
    // A selected product can hit a cabinet which is not being exported.
    if(selection){
      const ids=new Set(selection.items.map(it=>it.item_id));
      return {issues:issues.filter(i=>!i.itemId||ids.has(i.itemId)),motions:motions.filter(i=>ids.has(i.itemId))};
    }
    return {issues,motions};
  }
  fullReport(){return this.productionReview().issues;}
  orderError(){
    if(!this.bridge.state().items.length)return 'Добавьте мебель в проект.';
    const issue=this.fullReport().find(issue=>issue.severity==='error');
    return issue?[issue.name,issue.message].filter(Boolean).join(' · '):'';
  }
  dispose(){clearTimeout(this.coverTimer);clearTimeout(this.timer);this.capture(false);this.unsubscribe?.();this.abort.abort();for(const d of document.querySelectorAll('.mf-project-dialog'))d.remove();delete window.MF_PROJECT_SAFETY;}
}
