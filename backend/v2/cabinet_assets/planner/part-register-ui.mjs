import {applyChanges,validateChanges} from './mobility.mjs';
import {blankStockThickness} from './blanks-model.mjs';
import {searchQuestionnaireMaterials} from './wardrobe-questionnaire.mjs';
import {edgeCaption} from './edging.mjs';
import {finishPalette,manualTapeNote} from './panel-tapes.mjs';
import {tapeCard,tapeLegend} from './panel-tapes-ui.mjs';
import {materialScopes,panelTargets,setPanelDecor,syncPanelDecor} from './panel-material-scope.mjs';
import {openingPoints} from './panel-openings.mjs';
import {grainControls} from './part-grain-ui.mjs';
import {openRegister,registerSnapshot,linkRegister,registerColumns} from './part-pricing-ui.mjs';
import {grainNote} from './part-grain.mjs';
import {distribute} from './assembly-distribution.mjs';
import {siteTrimControls} from './installation-controls.mjs';
import {looseLightControls} from './wardrobe-lighting-ui.mjs';
import {productId,category,categories,isPanel,edgeEditable,edgeEdit,registerEdges,colors,tapeColor,
 operation,rename,groupRows,enclosed,elevationRects,replaceDecor,estimateScene} from './part-register.mjs';

const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const label=(node,text)=>{node.setAttribute('aria-label',text);return node;};
const button=(text,run)=>{const b=el('button',text);b.type='button';b.onclick=run;return b;};
const svg=(kind,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',kind);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const mm=value=>Number(value).toLocaleString('ru-RU',{maximumFractionDigits:3});
const size=values=>values.map(mm).join(' × ');
const select=(title,choices,onChange)=>{
 const input=label(el('select'),title);
 for(const [key,text] of choices)input.add(new Option(text,key));
 input.onchange=()=>onChange(input.value);
 return input;
};
const input=(title,value='')=>Object.assign(label(el('input'),title),{value,placeholder:title});
const normalize=value=>value.toLowerCase().replaceAll('ё','е');
const toggle=(set,id)=>set.has(id)?set.delete(id):set.add(id);
const activeItem=app=>app.adapter.selected?.item_id;

export class PartRegister{
 constructor(app){
  this.app=app;this.panel=app.workspace.cutlist;this.host=document.getElementById('cutlist');
  this.selected=new Set();this.hidden=new Set();this.hiddenTypes=new Set();this.plan=false;
  this.home=document.createComment('Место деталировки');this.panel.before(this.home);
  const fields=this.tools=el('div','','mf-register-tools');
  this.panel.querySelector('summary').after(fields);
  this.query=input('Номер, деталь или декор');this.query.type='search';this.query.oninput=()=>this.draw();
  this.scope=select('Изделия',[['all','Весь проект'],['current','Одно изделие'],['marked','Выбранные изделия'],['selection','Выбранные детали']],()=>this.draw());
  this.sort=select('Группировка',[['','Без группировки'],['product','По изделию'],['material','По материалу'],['thickness','По толщине'],['operation','По обработке']],()=>this.draw());
  this.planButton=button('Структура изделия',()=>{this.plan=!this.plan;this.draw();});
  const actions=el('div','','mf-reg-actions');
  this.reviewButton=button('Сверить позиции и стоимость',()=>openRegister(this));
  this.reviewButton.hidden=true;actions.append(this.reviewButton);
  this.message=el('small');this.message.setAttribute('aria-live','polite');
  this.details=el('div','','mf-reg-details');this.body=el('div','','mf-reg-body');
  this.panel.insertBefore(this.body,this.host);this.body.append(this.details,this.host);
  this.count=el('span');this.only=button('Только выбранное',()=>this.isolate());
  this.seeAll=button('Показать всё',()=>{this.hidden.clear();this.hiddenTypes.clear();this.isolated=null;this.mask();this.draw();});
  actions.append(this.count,button('Выбрать видимые строки',()=>this.allRows()),button('Снять отметки',()=>{this.selected.clear();this.draw();}),
    this.only,button('Скрыть',()=>this.hide()),this.seeAll);
  this.blocks=el('details','','mf-reg-filters');this.blocks.append(el('summary','Видимость в 3D'));
  for(const [id,title] of Object.entries(categories)){
   const wrap=el('label'),c=el('input');c.type='checkbox';c.checked=true;c.dataset.filter=id;
   c.onchange=()=>{toggle(this.hiddenTypes,id);this.mask();this.draw();};wrap.append(c,' '+title);this.blocks.append(wrap);
  }
  this.scheme=button('Кромление',()=>{this.plan=true;this.edges=!this.edges;this.draw();});
  actions.append(button('Подрезка по месту',()=>{
    if(!edgeEditable(this.app.adapter.selected)){
      this.message.textContent='Выберите плитную деталь в таблице или в 3D.';return;
    }
    this.plan=true;this.draw();
    const form=this.details.querySelector('[data-site-trim]');
    if(form){form.open=true;form.querySelector('input')?.focus();}
  }));
  fields.append(this.query,this.scope,this.sort,this.planButton,this.scheme,actions,this.blocks,this.message);
  const menu=document.querySelector('#download-assembly')?.parentElement;
  if(menu){
   const b=button('Детали на чертеже',()=>{
     if(!this.staff())return;
     const menuDetails=menu.closest('details');if(menuDetails)menuDetails.open=false;
     this.plan=true;this.panel.open=true;this.draw();
   });
   b.dataset.productionOnly='';b.className='secondary';b.id='mf-show-parts';menu.append(b);
   const slope=button('Шкаф под скос',async()=>{
    if(!this.staff())return;
    const details=menu.closest('details');if(details)details.open=false;
    const {openSloped}=await import('./sloped-panels.mjs');
    openSloped(this.app);
   });
   slope.className='secondary';slope.dataset.productionOnly='';slope.id='mf-sloped';menu.append(slope);
   const exchange=button('Сверка с БАЗИС',()=>{
    if(!this.staff())return;
    const details=menu.closest('details');if(details)details.open=false;
    document.dispatchEvent(new Event('mf:exchange-open'));
   });
   exchange.className='secondary';exchange.dataset.productionOnly='';exchange.id='mf-exchange';
   const original=document.querySelector('#export-bazis');
   if(original){
    const sync=()=>{exchange.hidden=original.hidden;};
    menu.append(exchange);sync();new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:['hidden']});
   }
  }
  this.host.addEventListener('mf:parts-rendered',()=>{if(this.active)this.draw();});
  this.panel.addEventListener('toggle',()=>{
   if(this.panel.open&&this.staff()){
    this.active=true;app.workspace.root.append(this.panel);this.draw();
   }else{
    this.active=false;this.home.after(this.panel);this.registerPricing=null;this.auditDialog?.close();
    this.hidden.clear();this.hiddenTypes.clear();this.isolated=null;this.mask();
    this.clearTable();this.details.replaceChildren();this.message.textContent='';
   }
  });
  this.host.addEventListener('click',e=>{
   const tr=e.target.closest('tr[data-item]');
   if(!tr||!this.active)return;
   const checkbox=e.target.matches('input[type=checkbox]');
   this.pick(tr.dataset.item,e.shiftKey||e.ctrlKey||e.metaKey||checkbox,checkbox);
  });
  this.host.addEventListener('keydown',e=>{
   const tr=e.target.closest('tr[data-item]');
   if(!tr||e.target!==tr||!['Enter',' '].includes(e.key))return;
   e.preventDefault();this.pick(tr.dataset.item,e.shiftKey||e.key===' ');
  });
 }
 staff(){return document.body.dataset.constructorAudience==='staff'&&!this.app.workspace.isClient();}
 reset(){
  this.registerPricing=null;this.auditDialog?.close();
  this.active=false;this.panel.open=false;this.clearTable();
  this.selected.clear();this.hidden.clear();this.hiddenTypes.clear();this.isolated=null;
  this.query.value='';this.scope.value='all';this.sort.value='';this.message.textContent='';
  this.app.scene.partMask=null;this.edges=false;this.plan=false;this.last=null;
 }
 sync(){
  if(!this.active)return;
  if(!this.staff()){this.panel.open=false;this.app.scene.partMask=null;return;}
  if(this.registerPricing&&(!this.app.bridge.quickEstimateAccess?.()||this.registerPricing.key!==JSON.stringify(registerSnapshot(this.app)))){
   this.registerPricing=null;this.auditDialog?.close();this.draw();return;
  }
  if(this.last!==activeItem(this.app))this.draw();
 }
 clearTable(){
  const table=this.host.querySelector('table');
  if(!table)return;
  table.querySelectorAll('[data-register-extra]').forEach(n=>n.remove());
  for(const r of this.host.partRecords??[]){
   r.row.hidden=false;r.row.removeAttribute('aria-selected');r.row.removeAttribute('tabindex');
   delete r.row.dataset.item;delete r.row.dataset.hiddenPart;
   table.tBodies[0].append(r.row);
  }
 }
 ids(){
  return this.selected.size?[...this.selected]:[activeItem(this.app)].filter(Boolean);
 }
 mask(){
  const scene=this.app.scene;
  const set=new Set(this.app.adapter.items.filter(it=>this.hidden.has(it.item_id)||this.hiddenTypes.has(category(it))||
       this.isolated&&!this.isolated.has(it.item_id)).map(it=>it.item_id));
  if(!scene.partMask&&!set.size)return;
  scene.partMask=set.size?set:null;
  scene.sync();scene.invalidate?.();
 }
 hide(){
  for(const id of this.ids())this.hidden.add(id);
  this.mask();this.draw();
 }
 isolate(){
  const ids=this.ids();
  if(!ids.length)return;
  this.isolated=new Set(ids);this.hidden.clear();this.hiddenTypes.clear();
  this.mask();this.draw();
 }
 pick(id,mark=false,checkbox=false){
  const app=this.app,it=app.adapter.items.find(i=>i.item_id===id);
  if(!it)return;
  if(mark){
   const prior=activeItem(app);
   if(!checkbox&&!this.selected.size&&prior&&prior!==id)this.selected.add(prior);
   toggle(this.selected,id);
  }else this.selected.clear();
  if(!mark){this.hidden.delete(id);this.hiddenTypes.delete(category(it));if(this.isolated)this.isolated=new Set([id]);}
  app.scene.cabinetSelection=null;app.scene.selectionScope='module';this.plan=true;
  this.message.textContent='';app.adapter.select(id);app.ensureSelectedVisible?.();this.mask();
  app.scene.sync();app.scene.invalidate?.();
 }
 allRows(){
  const ids=this.visible.map(r=>r.itemId).filter(Boolean);
  if(!ids.length)return;
  this.selected=new Set(ids);this.plan=true;
  if(!this.selected.has(activeItem(this.app)))this.pickFirst();
  else this.draw();
 }
 pickFirst(){
  this.app.scene.cabinetSelection=null;
  this.app.adapter.select(this.selected.values().next().value);this.app.sync();
 }
 records(){
  const {adapter}=this.app,items=new Map(adapter.items.map(it=>[it.item_id,it]));
  const layout=globalThis.MF_FURNITURE_CORE.assemblyModuleLayout(adapter.items);
  const groups=new Map(layout.map((g,i)=>[g.id,{name:g.name,index:i+1,count:0}]));
  for(const id of this.selected)if(!items.has(id))this.selected.delete(id);
  return (this.host.partRecords??[]).map(r=>{
   const it=items.get(r.itemId),key=productId(it),g=groups.get(key);
   const owner=g?g.index+' · '+g.name:it?.name||'Общие детали';
   const mark=g?g.index+'.'+String(++g.count).padStart(2,'0'):'—';
   const m=it?adapter.material(r.part?.material?.variant_id??(r.role==='front'?it.front_variant_id:it.body_variant_id)):null;
   const reverse=it?.blank_backing_variant_id&&adapter.material(it.blank_backing_variant_id);
   const material=r.row.cells[3].textContent+(reverse?' + '+reverse.name:'');
   const op=[operation(it,r.part),it?.blank_grain&&grainNote(it)].filter(Boolean).join(' · ');
   return {...r,owner,key,mark,it,material,article:m?.article??'',thickness:r.part?.thickness??it?.blank_thickness_mm,
     operation:op,terms:normalize([owner,mark,material,m?.article,r.title,op,it?.production_note].join(' '))};
  });
 }
 draw(){
  if(!this.active||!this.staff())return;
  const table=this.host.querySelector('table');if(!table)return;
  const current=activeItem(this.app),changed=this.last!==current;
  this.last=current;
  this.clearTable();
  const records=this.records(),scope=this.scope.value,term=normalize(this.query.value.trim());
  this.reviewButton.hidden=!this.app.bridge.quickEstimateAccess?.();
  if(this.registerPricing&&(this.reviewButton.hidden||this.registerPricing.key!==JSON.stringify(registerSnapshot(this.app))))this.registerPricing=null;
  const report=this.registerPricing?.report;
  if(report)linkRegister(records,report.rows);
  const owners=new Set(this.ids().map(id=>productId(this.app.adapter.items.find(it=>it.item_id===id))));
  const pid=productId(this.app.adapter.selected);
  this.visible=records.filter(r=>{
    r.row.hidden=true;
    return r.terms.includes(term)&&(scope==='all'||scope==='current'&&pid&&pid===r.key||scope==='marked'&&owners.has(r.key)||scope==='selection'&&this.ids().includes(r.itemId));
  });
  const marked=this.ids().length;
  this.count.textContent=this.visible.length+' из '+records.length+' · отмечено '+this.selected.size;
  this.only.disabled=!marked;this.seeAll.disabled=!this.app.scene.partMask;
  this.planButton.setAttribute('aria-pressed',String(this.plan));this.scheme.setAttribute('aria-pressed',String(!!this.edges));
  this.panel.toggleAttribute('data-detail-view',this.plan);
  for(const input of this.blocks.querySelectorAll('input'))input.checked=!this.hiddenTypes.has(input.dataset.filter);
  const extra=node=>{node.dataset.registerExtra='';return node;};
  for(const title of ['№ в списке','Толщ., мм','Артикул','Обработка','ПВХ','Примечание'])table.tHead.rows[0].append(extra(el('th',title)));
  if(report)for(const title of ['Позиция','Готовая, мм','Рисунок','Присадка по смете','Сумма, '+report.currency])table.tHead.rows[0].append(extra(el('th',title)));
  let selectedRow;
  const fragment=document.createDocumentFragment();
  for(const [group,list] of groupRows(this.visible,this.sort.value)){
   if(group){
    const hr=extra(el('tr','','mf-reg-group')),cell=el('td',group+' · '+list.length);
    cell.colSpan=report?15:10;hr.append(cell);fragment.append(hr);
   }
   for(const r of list){
    const tr=r.row;tr.hidden=false;
    const pos=extra(el('td',r.mark));
    if(r.it){
     const isCurrent=r.itemId===current;
     if(isCurrent)selectedRow??=tr;
     tr.dataset.item=r.itemId;tr.tabIndex=0;
     tr.setAttribute('aria-selected',String(isCurrent||this.selected.has(r.itemId)));
     if(this.app.scene.partMask?.has(r.itemId))tr.dataset.hiddenPart='';
     const c=label(el('input'),'Отметить '+r.mark+' · '+r.title);c.type='checkbox';c.checked=this.selected.has(r.itemId);
     pos.prepend(c);
    }
    tr.append(pos);
    for(const value of [r.thickness?mm(r.thickness):'—',r.article||'—',r.operation,r.it?.blank_edge_code||'—',r.it?.production_note||'—'])tr.append(extra(el('td',value)));
    if(report)for(const value of registerColumns(r,report))tr.append(extra(el('td',value)));
    fragment.append(tr);
   }
  }
  table.tBodies[0].append(fragment);
  this.details.replaceChildren();this.details.hidden=!this.plan;
  if(this.plan)this.detail();
  if(changed&&selectedRow){
    const y=selectedRow.getBoundingClientRect(),box=this.host.getBoundingClientRect();
    if(y.top<box.top+25||y.bottom>box.bottom)this.host.scrollTop+=y.top-box.top-32;
  }
 }
 detail(){
  const {adapter}=this.app,it=adapter.selected,box=this.details;
  if(!it){box.append(el('p','Выберите строку в таблице или деталь в 3D.'));return;}
  box.append(el('strong',it.name));
  if(this.app.bridge.quickEstimateAccess?.()&&!this.app.workspace.isClient()&&this.app.estimate){
   box.append(button(this.ids().length>1?'Стоимость отмеченных деталей':'Стоимость детали',()=>this.app.estimate.open(this.ids())));
  }
  if(document.querySelector('#download-assembly')?.hidden===false){
   if(it.module_type!=='blank')box.append(button('Распределить крепёж по шагам',()=>distribute(this,it)));
   box.append(button(it.module_type==='blank'?'Чертёж детали · А4':'Чертежи деталей модуля · А4',e=>
    e.currentTarget.dispatchEvent(new CustomEvent('mf:panel-a4',{bubbles:true,detail:{item:it.item_id}}))));
  }
  const parts=adapter.items.filter(p=>productId(p)===productId(it));
  if(this.edges&&this.byArticle)this.palette=finishPalette(adapter.items,id=>adapter.material(id));
  if(parts.length>1){
   const info=el('small','Вид спереди. Выберите деталь или обведите рамкой несколько. Shift добавляет к отметкам.');
   box.append(info);
   this.sketch(parts);
  }
  const metrics=registerEdges(it);
  if(metrics){
   const m=adapter.material(it.body_variant_id);
   box.append(el('p','Готовая деталь '+size([it.blank_length_mm,it.blank_width_mm,it.blank_thickness_mm])+' мм. Распил '+size(metrics.stock)+' мм.'),el('p','ПВХ '+metrics.code+' · по наружным торцам '+mm(metrics.meters)+' м'));
   box.append(el('small',metrics.sides.map(s=>s.name+' '+mm(s.t)).join(' · ')+' мм'));
   if(m)box.append(el('p',[m.name,m.article].filter(Boolean).join(' · ')));
   if(it.blank_backing_variant_id){
     const second=adapter.material(it.blank_backing_variant_id);
     const caption=it.blank_axis==='side'?'Внутренний слой':it.item_id.endsWith(':top')?'Нижний слой':'Верхний слой';
     box.append(el('p',caption+' 18 мм · '+(second?.name||it.blank_backing_variant_id)),
       el('small','Второй слой меняется в анкете изделия. Кромка общая на 36 мм.'));
   }
   if(it.blank_edge_materials)box.append(el('small',manualTapeNote(it)));
   else if(m?.auto_edges&&metrics.code.includes('1'))box.append(el('small',edgeCaption(m,metrics.t)));
   grainControls(this,it,box,m);
   if(edgeEditable(it))siteTrimControls(this,it,box);
   if(edgeEditable(it)&&!it.assistant_carcass)looseLightControls(this,it,box);
   if(this.edges&&edgeEditable(it))this.edgeEditor(it,metrics);
  }
  const edit=el('details');edit.append(el('summary','Название и примечание для цеха'));
  const name=input('Название детали',it.name),prefix=input('Префикс'),note=label(el('textarea'),'Примечание для цеха');
  name.maxLength=160;note.value=it.production_note??'';note.maxLength=2000;
  edit.append(name,prefix,note,button('Применить к детали',()=>this.edit('Обозначение детали',()=>[rename(it,name.value,note.value,prefix.value)])));
  box.append(edit);
  if(edgeEditable(it)&&it.body_variant_id)this.decor(it);
  box.append(button('Открыть настройки детали',()=>{
   this.panel.open=false;this.app.workspace.panel('right',true,{focus:true});
   const card=document.querySelector('#studio-item-name');
   if(card?.getClientRects().length)card.focus({preventScroll:true});
  }));
 }
 edit(title,make){
  if(!this.active||!this.staff()||!this.app.interaction.editable())return;
  try{
   const changed=make();
   if(!changed.length)throw Error('Выберите детали для изменения.');
   validateChanges(this.app.adapter,changed);
   if(this.app.interaction.change(title,()=>applyChanges(this.app.adapter,changed))){
    this.message.textContent='Изменено деталей · '+changed.length+'. Отменить можно по Ctrl+Z.';
   }else this.message.textContent='Не удалось применить изменения. Проверьте проект.';
  }catch(e){this.message.textContent=e.message;}
 }
 sketch(parts){
  const view=elevationRects(parts);if(!view)return;
  const {x,y,w,h,rects}=view,pad=Math.max(w,h)*.03,line=pad/4;
  const canvas=svg('svg',{viewBox:[x-pad,y-pad,w+2*pad,h+2*pad].join(' '),'aria-label':'Чертёж выбранного изделия',class:'mf-register-front'});
  this.details.append(canvas);
  const selected=new Set(this.ids());
  for(const r of rects){
   const it=r.it,cur=it.item_id===activeItem(this.app),marked=selected.has(r.id);
   const accent=cur?'#e09538':marked?'#4c9079':'#526f66';
   const rect=svg('rect',{x:r.x,y:r.y,width:r.w,height:r.h,stroke:accent,'stroke-width':cur?line*1.6:line/2,
     fill:cur?'#ffcd76':marked?'#93d3b8':it.blank_axis==='front'?'#9eb1bf':'#dae5dc',
     'fill-opacity':it.blank_axis==='front'?.36:.87,'data-part':r.id,'aria-label':it.name,role:'button',tabindex:'0'});
   if(this.app.scene.partMask?.has(r.id)){rect.setAttribute('stroke-dasharray',line+' '+line);rect.setAttribute('fill-opacity',.06);}
   const title=svg('title',{});title.textContent=it.name;rect.append(title);
   rect.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();this.pick(r.id,e.shiftKey);}};
   canvas.append(rect);
   if(this.edges&&edgeEditable(it)){
    const info=registerEdges(it);if(!info)continue;
    const path=(x1,y1,x2,y2,n)=>{if(info.sides[n].t)canvas.append(svg('line',{x1,y1,x2,y2,stroke:this.edgeColor(it,n,info),'stroke-width':line*1.35,'pointer-events':'none'}));};
    const a=r.x,b=r.y,right=a+r.w,low=b+r.h;
    if(it.blank_axis==='front'){path(right,b,right,low,0);path(a,b,a,low,1);path(a,low,right,low,2);path(a,b,right,b,3);}
    else if(it.blank_axis==='horizontal'){path(a,b+r.h/2,right,b+r.h/2,0);path(a,b,a,low,2);path(right,b,right,low,3);}
    else if(it.blank_axis==='side'){path(a+r.w/2,b,a+r.w/2,low,0);path(a,low,right,low,2);path(a,b,right,b,3);}
   }
  }
  const cursor=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(canvas.getScreenCTM().inverse());
  let drag;
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    const box=svg('rect',{fill:'#267d65','fill-opacity':.14,stroke:'#267d65','stroke-width':line,'pointer-events':'none'});
    drag={ptr:e.pointerId,from:cursor(e),screen:[e.clientX,e.clientY],id:e.target.dataset.part,box};
    canvas.setPointerCapture(e.pointerId);canvas.append(box);
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.ptr!==e.pointerId)return;
    const {from,box}=drag,to=cursor(e);
    box.setAttribute('x',Math.min(from.x,to.x));box.setAttribute('y',Math.min(from.y,to.y));
    box.setAttribute('width',Math.abs(from.x-to.x));box.setAttribute('height',Math.abs(from.y-to.y));
  };
  canvas.onpointerup=e=>{
   if(!drag||drag.ptr!==e.pointerId)return;
   const {from,screen,id,box}=drag;drag=null;box.remove();
   const add=e.shiftKey||e.ctrlKey||e.metaKey;
   if(Math.hypot(e.clientX-screen[0],e.clientY-screen[1])<4){if(id)this.pick(id,add);return;}
   const ids=enclosed(rects,from,cursor(e));
   if(!ids.length){this.message.textContent='Обведите деталь полностью.';return;}
   if(!add)this.selected.clear();for(const id of ids)this.selected.add(id);this.pickFirst();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag?.box.remove();drag=null;};
 }
 edgeColor(it,index,info){
  return (this.byArticle&&info.sides[index].t&&this.palette?.color(it,index))||tapeColor(info.sides[index].t);
 }
 edgeEditor(it,info){
  const box=this.details;
  tapeLegend(this,box);
  const legend=el('div','','mf-reg-legend');
  for(const [t,color] of Object.entries(colors)){
   const part=el('span',Number(t)?mm(t)+' мм':'Без ПВХ');part.style.borderLeftColor=color;legend.append(part);
  }
  if(!this.byArticle)box.append(legend);
  box.append(el('small','Пласть детали. Выберите торец на схеме или в списке. Толщина действует на все оклеенные торцы каждой отмеченной детали.'));
  const L=it.blank_length_mm,W=it.blank_width_mm,s=Math.min(300/L,152/W),w=L*s,h=W*s,x=(338-w)/2,y=(190-h)/2;
  const art=svg('svg',{viewBox:'0 0 338 190',class:'mf-register-edge','aria-label':'Торцы детали'});
  art.append(svg('rect',{x,y,width:w,height:h,fill:'#e5eee9'}));
  for(const cut of it.blank_cutouts??[]){
   const points=openingPoints(cut,W,L).map(([a,b])=>(x+b*s)+','+(y+a*s)).join(' ');
   art.append(svg('polygon',{points,stroke:'#a06f39',fill:'#fff','stroke-width':1}));
  }
  const edge=select('Торец для кромки',info.sides.map((side,i)=>[i,side.name+' · '+mm(side.t)+' мм']),()=>highlight());
  const mode=select('ПВХ на выбранном торце',[['keep','Оклеить · своя толщина каждой детали'],['off','Без кромки'],...[.4,.8,1,2,3].map(t=>[String(t),'ПВХ '+mm(t)+' мм'])],()=>{});
  const bars=[];let refresh;
  edge.value=String(this.edgeIndex??0);
  function highlight(){bars.forEach((g,i)=>g.setAttribute('stroke-width',i===Number(edge.value)?'7':'3'));refresh?.();}
  for(const [i,[x1,y1,x2,y2]] of [[x,y+h,x+w,y+h],[x,y,x+w,y],[x,y,x,y+h],[x+w,y,x+w,y+h]].entries()){
   const attrs={x1,y1,x2,y2},bar=svg('line',{...attrs,stroke:this.edgeColor(it,i,info)});
   bars.push(bar);art.append(bar);
   const hit=svg('line',{...attrs,stroke:'transparent','stroke-width':13,role:'button',tabindex:0,'aria-label':info.sides[i].name+' торец'});
   hit.onclick=()=>{edge.value=String(i);highlight();box.querySelector('[data-panel-tapes]').open=true;};
   hit.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();hit.onclick();}};art.append(hit);
  }
  highlight();box.append(art,edge,mode);
  const targets=this.app.adapter.items.filter(i=>this.ids().includes(i.item_id));
  refresh=tapeCard(this,it,targets,edge,mode);
  box.append(button('Применить кромку · '+targets.length,()=>this.edit('Кромление деталей',()=>targets.map(panel=>{
    if(panel.blank_axis!==it.blank_axis)throw Error('Для одновременного кромления выберите детали с одинаковой ориентацией.');
    return edgeEdit(panel,Number(edge.value),mode.value!=='off',mode.value==='keep'?null:mode.value);
  }))));
 }
 decor(it){
  const {adapter,bridge}=this.app,box=el('details');
  const pid=productId(it),origin=it.body_variant_id;
  const others=adapter.items.filter(p=>isPanel(p)&&p.body_variant_id===origin);
  const groups=new Map(others.map(p=>[productId(p),p.assistant_carcass?.name||p.name]));
  const checks=new Map(),initial=new Set([...this.selected].map(id=>productId(adapter.items.find(p=>p.item_id===id))));
  if(!initial.size)initial.add(pid);
  const query=input('Название или артикул декора'),list=el('div'),result=el('div'),message=el('p');
  let serial=0;
  const clear=()=>{serial++;result.replaceChildren();message.textContent='';};
  const all=button('Все изделия с этим декором',()=>{clear();for(const c of checks.values())c.checked=true;});
  const choice=el('div'),boundary=el('label'),pair=el('input'),summary=el('small');
  pair.type='checkbox';boundary.append(pair,' Включить боковины секции и общие стойки');
  const scope=select('Какие детали изменить',materialScopes(it),refresh);
  const targets=()=>panelTargets(adapter.items,it,scope.value,this.ids(),pair.checked);
  function refresh(){
   clear();list.replaceChildren();choice.hidden=scope.value!=='current';boundary.hidden=!scope.value.startsWith('section-');
   if(!choice.hidden){summary.textContent='Меняются только плиты с исходным декором той же толщины.';return;}
   try{summary.textContent='Плит толщиной '+mm(blankStockThickness(it))+' мм · '+targets().length+'. Назначение заменит их текущий декор после подтверждения.';}
   catch(error){summary.textContent=error.message;}
  }
  pair.onchange=refresh;
  box.append(el('summary','Заменить декор в изделиях'),scope,boundary,summary,choice);
  choice.append(all);refresh();
  for(const [id,title] of groups){
   const wrap=el('label'),check=el('input');check.type='checkbox';check.checked=initial.has(id);
   checks.set(id,check);check.onchange=clear;wrap.append(check,' '+title+' · '+others.filter(p=>productId(p)===id).length+' дет.');choice.append(wrap);
  }
  const preview=async material=>{
   clear();const run=serial;
   try{
    const ids=[...checks].filter(([,c])=>c.checked).map(([id])=>id);
    const changed=scope.value==='current'?replaceDecor(adapter.items,ids,origin,material):setPanelDecor(adapter.items,targets(),material);
    const update=syncPanelDecor(adapter.items,changed,!['product','current'].includes(scope.value));
    const validate=()=>validateChanges(adapter,update);
    validate();
    const before=structuredClone(bridge.payload()),key=JSON.stringify(before);
    const after=estimateScene(before,changed,material);
    const specs=new Map(update.filter(p=>p.assistant_carcass).map(p=>[p.item_id,p.assistant_carcass.spec]));
    after.items=after.items.map(entry=>entry.assistant_carcass&&specs.has(entry.item_id)?
      {...entry,assistant_carcass:{...entry.assistant_carcass,spec:specs.get(entry.item_id)}}:entry);
    const description=el('strong',material.name+' · '+changed.length+' дет.');
    result.append(description);
    for(const entry of changed)result.append(el('p',[entry.assistant_carcass?.name,entry.name].filter(Boolean).join(' · ')));
    const kept=changed.reduce((n,p)=>n+(p.blank_edge_materials?.filter(Boolean).length??0),0);
    if(kept)result.append(el('small','Назначений кромки вручную останется · '+kept+'. Остальные торцы подбираются по декору плиты.'));
    message.textContent='Проверяем разницу стоимости…';
    let full=false;
    if(bridge.estimateAccess()){
     try{
      const quote=s=>bridge.request('/3d-estimates/preview','POST',s);
      const [old,next]=await Promise.all([quote(before),quote(after)]);
      if(run!==serial||!box.isConnected)return;
      if(old.currency===next.currency&&[old.total,next.total].every(Number.isFinite)){
       const delta=next.total-old.total;
       full=old.complete&&next.complete&&!old.referenceCount&&!next.referenceCount;
       message.textContent=(full?'Стоимость':'Предварительно')+' · '+mm(old.total)+' → '+mm(next.total)+' '+next.currency+' · разница '+(delta>0?'+':'')+mm(delta)+' '+next.currency;
      }else message.textContent='Уточните стоимость обоих вариантов в смете.';
     }catch{if(run!==serial||!box.isConnected)return;message.textContent='Расчёт недоступен. Стоимость нужно уточнить.';}
    }else message.textContent='Предпросмотр без цен по правам доступа.';
    const apply=button('Подтвердить замену · '+changed.length,()=>{
     if(key!==JSON.stringify(bridge.payload())){message.textContent='Проект изменился. Выберите декор повторно.';return;}
     bridge.cacheMaterial(material);
     this.edit('Замена декора',()=>update);
    });
    result.append(apply);
   }catch(error){message.textContent=error.message;}
  };
  const search=async()=>{
    clear();list.replaceChildren();const run=serial;
    try{
     const options=await searchQuestionnaireMaterials(bridge,query.value,blankStockThickness(it));
     if(run!==serial||!box.isConnected)return;
     for(const m of options.filter(m=>scope.value!=='current'||String(m.variant_id)!==String(origin))){
       const b=button([m.name,m.article,mm(m.thickness)+' мм'].filter(Boolean).join(' · '),()=>preview(m));
       list.append(b);
     }
     if(!list.children.length)message.textContent='Не нашли другой декор той же толщины.';
    }catch{message.textContent='Не удалось получить каталог.';}
  };
  query.oninput=()=>{clear();list.replaceChildren();};
  query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
  box.append(query,button('Найти декор',search),list,message,result);this.details.append(box);
 }
}
