import {isTall} from './kitchen-workshop.mjs';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
export {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {kitchenLayouts,applyKitchenLayout} from './kitchen-layouts.mjs?v=20261209-compact-tools';
import {insertKitchenCard,kitchenCards} from './ready-kitchens.mjs?v=20261209-compact-tools';
import {defaultLowerGola} from './kitchen-execution.mjs';
import {localPoint} from './blank-bindings.mjs';
import {kitchenPlacementItems,kitchenWallOffset} from './assistant-model.mjs';
import {kitchenModels,isBase,kitchenSpec} from './ai-kitchen.mjs?v=20261209-compact-tools';
import {applyKitchenParameters,standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261209-compact-tools';
import {surroundLayout} from './wardrobe-surround.mjs';
import {DEFAULT_MATERIALS,DEFAULT_WORKTOP_ID,KITCHEN_PARAMETERS,dimensionPatch,kitchenSettings,placementError} from './furniture-core.mjs';
import {kitchenOpeningReport} from './project-checks.mjs';
import {rowWalls} from './wardrobe-row.mjs';
import {addRowTrim} from './kitchen-trims.mjs';

const node=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
export class KitchenRowUI{
 constructor(kitchen){
  this.kitchen=kitchen;this.app=kitchen.app;
  this.button=node('button','Собрать кухню');this.button.type='button';this.button.id='kitchen-row-open';this.button.onclick=()=>this.open();
  document.getElementById('reset-view').before(this.button);
  const d=this.dialog=node('dialog');d.id='kitchen-row-gallery';d.className='kitchen-row-dialog';d.setAttribute('aria-label','Собрать кухню');
  const head=node('header');head.append(node('h2','Собрать кухню'));
  const parameters=node('button','Параметры кухни');parameters.type='button';parameters.onclick=()=>this.openParameters();head.append(parameters);const close=node('button','Закрыть');close.onclick=()=>d.close();head.append(close);
  this.form=node('form');this.form.onsubmit=e=>{e.preventDefault();this.add();};
  this.notes=node('aside');const notes=this.notes;notes.className='kitchen-row-notes';notes.setAttribute('aria-label','Напоминание по исходникам Gola');
  notes.append(node('strong','Добавить два фрагмента БАЗИС с Gola'));
  const pending=node('ul');pending.append(node('li','Нижняя угловая тумба · стык Gola под 45° и примыкание бленды.'),node('li','НШД‑600 под духовку · Gola у нижней шуфляды, ниша 595 мм.'));notes.append(pending,node('small','Для сверки с вашей библиотекой. Обе тумбы уже можно поставить и изменить в каталоге кухни.'));
  const check=node('button','Проверить открывание');check.type='button';check.onclick=()=>this.check();
  this.conflicts=node('div');this.conflicts.setAttribute('aria-live','polite');this.plans=node('section');this.plans.className='kitchen-layouts';
  const manual=node('details');manual.className='kitchen-manual';manual.append(node('summary','Добавить шкафы по одному'),this.form);
  this.bySize=node('details');this.bySize.className='kitchen-by-size';
  this.sizePlans=node('div');this.bySize.append(node('summary','Расстановка по размеру'),this.sizePlans);
  d.append(head,this.plans,this.bySize,manual,check,this.conflicts);document.body.append(d);
 }
 openParameters(){
  const initial=this.app.adapter.state.kitchenParameters??KITCHEN_PARAMETERS,d=node('dialog');
  d.className='kitchen-row-dialog kitchen-parameters';d.setAttribute('aria-label','Параметры кухни');
  const head=node('header'),close=node('button','Закрыть');close.type='button';close.onclick=()=>d.close();
  head.append(node('h2','Параметры кухни'),close);
  const form=node('form'),controls={};
  const fieldset=title=>{const box=node('fieldset');box.append(node('legend',title));form.append(box);return box;};
  const offsets=fieldset('Отступ закрытого фасада от переднего края столешницы');
  function mm(parent,key,label,max){
   const l=node('label',label),i=node('input');Object.assign(i,{type:'number',step:'0.5',min:'0',max:String(max),required:true,value:String(initial[key]),name:key});
   controls[key]=i;l.append(i);parent.append(l);
  }
  mm(offsets,'profile','Профиль Gola, мм',200);
  mm(offsets,'surface','Накладная ручка, мм',200);
  const base=fieldset('Цоколь');mm(base,'plinth','От лицевой плоскости фасада до лица цоколя, мм',300);
  const body=fieldset('Нижние корпуса'),label=node('label','Задняя стенка'),method=node('select');
  for(const [id,title] of [['module','По карточке корпуса'],['overlay','Накладная ХДФ'],['sides','В паз боковин'],['perimeter','В паз по кругу'],['quarter','В четверть обеих боковин']])method.add(new Option(title,id));
  method.value=initial.back;label.append(method);body.append(label);
  const drawing=node('canvas');drawing.width=360;drawing.height=100;drawing.setAttribute('role','img');
  function draw(){
   const ctx=drawing.getContext('2d');ctx.clearRect(0,0,360,100);
   const name=method.selectedOptions[0].text;drawing.setAttribute('aria-label','Разрез нижнего корпуса. '+name);
   ctx.font='12px sans-serif';ctx.fillStyle='#324a40';ctx.fillText('Столешница',12,16);ctx.fillRect(12,21,130,6);
   ctx.fillStyle='#788d79';ctx.fillRect(113,28,8,47);ctx.fillRect(93,76,6,19);
   ctx.fillStyle='#324a40';ctx.fillText('Фасад',143,52);ctx.fillText('Цоколь',111,92);
   if(method.value==='module'){ctx.fillText('По карточке корпуса',215,56);return;}
   const inset=method.value==='overlay'?0:method.value==='quarter'?5:15;
   ctx.fillStyle='#a1896b';ctx.fillRect(226,32,12,52);ctx.fillRect(323,32,12,52);
   ctx.fillStyle='#315746';const left=method.value==='overlay'?226:232;
   ctx.fillRect(left,28+inset,335-(left-226)-left,4);ctx.fillText('ХДФ',268,71);
  }
  method.onchange=draw;body.append(drawing);
  const l=node('label','Применить к'),scope=node('select');
  scope.add(new Option('Новым и установленным нижним модулям','all'));scope.add(new Option('Только новым нижним модулям','new'));l.append(scope);form.append(l);
  const status=node('p');status.setAttribute('role','status');
  const save=node('button','Применить параметры кухни');save.type='submit';save.className='primary';form.append(status,save);
  form.onsubmit=e=>{
   e.preventDefault();if(!form.reportValidity())return;
   const values={back:method.value,...Object.fromEntries(Object.entries(controls).map(([k,i])=>[k,i.valueAsNumber]))};
   try{
    const ok=this.kitchen.change('Параметры кухни',()=>{applyKitchenParameters(this.app.adapter,values,scope.value==='all');return true;});
    if(ok){d.close();this.load();this.app.sync();this.app.adapter.status('Параметры кухни применены');}
   }catch(error){status.textContent=error.message;}
  };
  const notes=node('details');notes.className='kitchen-manual';notes.append(node('summary','Служебные заметки'),this.notes.cloneNode(true));
  d.append(head,form,notes);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();draw();
 }
 open(){this.wall='A';this.tier='base';this.planLength=null;this.bySize.open=false;this.conflicts.replaceChildren();this.load();this.dialog.showModal();}
 load(){const saved=this.app.adapter.state.kitchenRowMargins?.[this.wall+'-'+this.tier];this.left=saved?.left??0;this.right=saved?.right??0;this.render();this.renderPlans();}
 renderPlans(){
  const a=this.app.adapter,root=this.plans;root.replaceChildren();
  const row=kitchenRowSpace(a.items,a.room,this.wall,'base');
  const label=node('label','Длина кухни, мм'),input=node('input');Object.assign(input,{type:'number',min:1600,max:Math.min(6000,row.remaining),step:1,value:this.planLength??Math.min(3000,Math.floor(row.remaining))});label.append(input);
  const wall=node('select');wall.setAttribute('aria-label','Стена для расстановки');for(const w of Object.keys(rowWalls))wall.add(new Option('Стена '+w,w));wall.value=this.wall;
  wall.onchange=()=>{this.wall=wall.value;this.planLength=null;this.load();};root.append(wall);
  const pictures=node('div');pictures.className='kitchen-recipe-grid';
  const feedback=node('p');feedback.setAttribute('aria-live','polite');
  for(const plan of kitchenCards){
   const card=node('button');card.type='button';card.className='kitchen-recipe-card';card.dataset.kitchenRecipe=plan.id;
   const picture=node('img');picture.alt='';picture.width=864;picture.height=648;picture.decoding='async';picture.loading='lazy';
   picture.src=new URL('./layout-card-images/'+plan.id+'.webp',import.meta.url);
   const caption=node('span');caption.append(node('strong',plan.name),node('small',plan.finish.name+' · корпус 605 PO'),node('small','Мрамор Кандела F243 ST76 · '+plan.length+' мм'));
   card.append(picture,caption);card.onclick=()=>this.placeRecipe(plan,feedback);
   pictures.append(card);
  }
  root.append(pictures,feedback);
  const options=node('div');options.className='kitchen-layout-options';this.sizePlans.replaceChildren(label,options);
  const update=()=>{
   const length=input.valueAsNumber;this.planLength=Number.isFinite(length)?length:null;options.replaceChildren();
   const proposals=input.checkValidity()?kitchenLayouts(length):[];
   if(!proposals.length){options.append(node('p','Для этой длины на выбранной стене нет готовой расстановки. Можно добавить шкафы по одному.'));return;}
   for(const plan of proposals){
    const card=node('article');card.append(node('strong',plan.title));
    for(const [index,units] of [plan.upper,plan.lower].entries()){
     const band=node('div');band.className='kitchen-layout-band';band.setAttribute('aria-label',index?'Нижний ряд':'Верхний ряд');
     units.forEach((unit,i)=>{const slot=node('span',unit?unit.label+' '+unit.width:plan.lower[i].hob?'Вытяжка':'Пенал');slot.style.flexGrow=plan.lower[i].width;slot.classList.toggle('empty',!unit);band.append(slot);});card.append(band);
    }
    card.append(node('small','Доборы слева и справа · '+plan.left+' и '+plan.right+' мм'));
    const choose=node('button','Поставить эту кухню');choose.type='button';choose.onclick=()=>{try{
     const current=kitchenRowSpace(a.items,a.room,this.wall,'base');const ok=this.kitchen.change('Готовая расстановка кухни',()=>applyKitchenLayout(a,current,plan));
     if(ok){this.dialog.close();this.app.sync();this.app.scene.fit('all');a.status('Кухня установлена. Нажмите на шкаф, чтобы открыть его параметры.');}
    }catch(error){this.conflicts.textContent=error.message;}};card.append(choose);options.append(card);
   }
  };input.oninput=update;update();
 }
 async placeRecipe(plan,feedback){
  if(this.picking)return;
  this.picking=true;
  const app=this.app,a=app.adapter,wall=this.wall,state=a.state;
  const ids=[DEFAULT_MATERIALS.body_variant_id,plan.finish.id,DEFAULT_WORKTOP_ID];
  feedback.textContent='Загружаем материалы…';
  try{
   await Promise.all(ids.map(async id=>{
    if(a.material(id))return;
    const material=await app.bridge.request('/catalogue/materials/'+encodeURIComponent(id));
    app.bridge.cacheMaterial(material);
   }));
   if(!this.dialog.open||!feedback.isConnected||a.state!==state)return;
   feedback.textContent='';
   if(!this.kitchen.change('Кухня по фотографии',()=>insertKitchenCard(a,wall,plan.id)))return;
   this.dialog.close();app.sync();
   if(app.scene.mode==='3d'&&app.scene.fitKitchenForClient)app.scene.fitKitchenForClient('threeQuarter',{includeEquipment:true});
   else app.scene.fit('kitchen');
   a.status('Кухня добавлена в текущий проект.');
  }catch(error){
   feedback.textContent=error.message;
   if(this.dialog.open&&feedback.isConnected)feedback.scrollIntoView({block:'nearest'});
  }finally{this.picking=false;}
 }
 render(){
  const f=this.form;f.replaceChildren();
  const select=(title,rows,value,fn)=>{const label=node('label',title),s=node('select');s.setAttribute('aria-label',title);for(const [v,t] of rows)s.add(new Option(t,v));s.value=value??s.options[0]?.value;s.onchange=()=>fn(s.value);label.append(s);f.append(label);return s;};
  const number=(title,value,fn)=>{const l=node('label',title),i=node('input');Object.assign(i,{type:'number',min:0,max:12000,step:1,required:true,value});i.oninput=()=>{fn(i.valueAsNumber);this.update();};l.append(i);f.append(l);return i;};
  select('Стена',Object.keys(rowWalls).map(w=>[w,'Стена '+w]),this.wall,v=>{this.wall=v;this.load();});
  select('Ряд',[['base','Нижний'],['wall','Верхний']],this.tier,v=>{this.tier=v;this.load();});
  number('Добор слева, мм',this.left,n=>this.left=n);number('Добор справа, мм',this.right,n=>this.right=n);
  const a=this.app.adapter,kind=this.tier==='base'?'base_cabinet':'wall_cabinet';
  const native=Object.entries(globalThis.MF_CATALOGUE_ARTWORK).filter(([id])=>this.app.bridge.catalogue.bazisModules.some(t=>t.id===id&&t.module_type===kind));
  const models=kitchenModels.filter(m=>m.id!=='base-basket'&&(this.tier==='base'?isBase(m.id)||isTall(m.id):m.id.startsWith('wall-')));
  const opts=[...models.map(m=>[m.id,m.name]),...native.map(([id,m])=>[id,m.title+' · БАЗИС'])];
  if(!opts.some(([k])=>k===this.model))this.model=opts[0][0];
  select('Следующий модуль',opts,this.model,v=>{this.model=v;this.render();});
  const src=native.find(([id])=>id===this.model);
  const w=src?a.createDraft({bazis:this.model}).width:models.find(m=>m.id===this.model)?.defaultWidth??600;
  this.width=number('Ширина модуля, мм',w,()=>{});this.width.min=100;this.width.max=3000;
  const hobs=a.items.filter(it=>it.worktop_fixture?.kind==='hob'&&(it.rotation||0)===rowWalls[this.wall]);
  this.hob=null;
  if(this.tier==='wall'&&hobs.length)select('Расположение',[['','Справа по ряду'],...hobs.map(it=>[it.item_id,'По оси варочной · '+it.name])],'',id=>{this.hob=hobs.find(it=>it.item_id===id);this.update();});
  this.list=node('ol');this.summary=node('output');this.summary.setAttribute('aria-live','polite');this.submit=node('button','Добавить в ряд');this.submit.type='submit';f.append(this.list,this.summary,this.submit);this.update();
 }
 state(){const a=this.app.adapter;return kitchenRowSpace(a.items,a.room,this.wall,this.tier,this.left,this.right);}
 center(row){return this.hob?localPoint(this.hob,row.rotation).x+row.span/2+this.hob.worktop_fixture.offset_x:null;}
 update(){
  this.submit.disabled=true;this.list.replaceChildren();this.summary.textContent='';
  try{const row=this.state(),w=this.width.valueAsNumber;
   for(const m of row.members)this.list.append(node('li',m.name+' · '+Math.round(m.end-m.start)+' мм'));
   this.summary.textContent='Свободно справа '+Math.round(row.remaining)+' мм';
   nextKitchenPosition(row,w,0,0,0,this.center(row));
   this.summary.textContent+=' · после добавления '+Math.round(row.remaining-w-(this.center(row)==null?0:this.center(row)-w/2-row.start))+' мм';this.submit.disabled=false;
  }catch(e){this.summary.textContent+=(this.summary.textContent?' · ':'')+e.message;}
 }
 add(){
  if(!this.form.reportValidity()||this.submit.disabled)return;
  const a=this.app.adapter,row=this.state(),width=this.width.valueAsNumber,center=this.center(row),start=center==null?row.start:center-width/2;
  try{const done=this.kitchen.change('Добавить модуль в кухонный ряд',()=>{
   let id;
   if(this.model.startsWith('bazis.')){
    const draft=dimensionPatch(defaultLowerGola(a.createDraft({bazis:this.model}),a.bridge.catalogue.bazisModules),{width},a.room);
    const position=nextKitchenPosition(row,draft.width,draft.depth,kitchenSettings(draft)?.rearServiceGapMm??0,draft.elevation_mm??0,center);
    if(draft.module_type==='wall_cabinet')delete position.elevation_mm;
    const it={...draft,...position},error=a.validate(it);if(error)throw Error(error);a.insert(it);id=it.item_id;
   }else{
    const fields=standardFields(a,this.model);fields.width=width;if(this.model==='base-basket'&&width===800)fields.basketArticle='114063';if(width>600&&!this.model.endsWith('-corner'))fields.swing='pair';
    const spec=kitchenSpec(fields),box=surroundLayout(spec),position=nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation,center);
    const test={item_id:'row-preview',module_type:'blank',base:'wall',...position,width:box.width,depth:box.depth,height:box.height-box.minY,elevation_mm:spec.elevation+box.minY};
    const issue=placementError(test,kitchenPlacementItems(a.items),a.room);if(issue)throw Error(issue);
    id=saveKitchen(a,{fields,rowPosition:position});
   }
   if(!row.members.length&&Math.abs(start-this.left)<=.5)addRowTrim(a,id,'left',this.left);
   if(Math.abs(start+width-(row.span-this.right))<=.5)addRowTrim(a,id,'right',this.right);
   a.state.kitchenRowMargins={...a.state.kitchenRowMargins,[this.wall+'-'+this.tier]:{left:this.left,right:this.right}};
   return true;
  });
  if(done){a.notify();this.app.sync();this.update();this.renderPlans();}
  }catch(e){this.summary.textContent=e.message;}
 }
 check(){
  const a=this.app.adapter,report=kitchenOpeningReport(a.items,a.room,it=>a.template(it));this.conflicts.replaceChildren();
  this.conflicts.append(node('p','Проверено траекторий: '+report.checked+'. Пересечений: '+report.hits.length+'. Требуют ручной проверки: '+report.unknown.length+'.'));
  for(const item of [...report.hits,...report.unknown]){
   const b=node('button',item.name+' · '+item.text);b.type='button';b.onclick=()=>{
    this.dialog.close();a.select(item.id);const picked=a.selected;this.app.scene.cabinetSelection=picked?.assistant_carcass?.group_id??null;this.app.setView('top');this.app.sync();this.app.scene.fit('selected');a.status(item.text);
   };this.conflicts.append(b);
  }
 }
 dispose(){this.button.remove();this.dialog.remove();}
}
