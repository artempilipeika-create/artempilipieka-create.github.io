import {localKitchenIntent,dictateKitchen} from './voice-kitchen-intent.mjs?v=20261212-voice';
import {prepareKitchenCommand} from './voice-kitchen-project.mjs?v=20261212-voice';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {estimateMoney} from './pricing-currency.mjs';
import {roomReady} from './room-plan.mjs';

const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,onclick,cls='')=>Object.assign(node('button',text,cls),{type:'button',onclick});
const actions={create:'Параметры кухни',sink_right:'Перенести мойку вправо',sink_left:'Перенести мойку влево',
 drawer:'Добавить третью шуфляду',fronts:'Заменить фасады',cheaper:'Сравнить стоимость фасадов'};
const example='Сделай угловую кухню 3200 на 2400. Потолок 2700. Слева холодильник, возле него пенал с духовкой и микроволновкой. Мойка возле окна, посудомойка 600. Верх до потолка, ручки Gola, фасады кашемир.';
const staff=app=>app.bridge.quickEstimateAccess()&&!app.workspace.isClient();
const stamp=app=>JSON.stringify([app.adapter.projectId,app.adapter.state.items,app.adapter.room,app.adapter.state.kitchenParameters,
 app.adapter.state.production_note,app.adapter.state.estimateCurrency,app.adapter.state.materialPriceOverrides,app.adapter.selected?.item_id]);
function mic(){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','aria-hidden':'true'}))
  icon.setAttribute(key,value);
 const path=document.createElementNS(icon.namespaceURI,'path');
 path.setAttribute('d','M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6');
 icon.append(path);return icon;
}
function control(root,label,key,value,options=null){
 const wrap=node('label',label),input=node(options?'select':'input');input.name=key;
 if(options)for(const [v,title] of options)input.add(new Option(title,String(v)));
 else Object.assign(input,{type:'number',step:'1',min:'0',max:'12000',inputMode:'numeric',placeholder:'Укажите, мм'});
 input.value=String(value??'');wrap.append(input);root.append(wrap);return input;
}
function check(root,label,key,value){
 const wrap=node('label',label,'vk-check'),box=Object.assign(node('input'),{type:'checkbox',name:key,checked:Boolean(value)});
 wrap.prepend(box);root.append(wrap);return box;
}

// Widths follow the wall. The two tiers share a compact schematic elevation.
function drawing(row){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 560 128');svg.setAttribute('class','vk-elevation');
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Стена '+row.side+' · '+row.units.map(m=>m.name).join(', '));
 const draw=(name,attrs)=>{
  const el=document.createElementNS(svg.namespaceURI,name);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  svg.append(el);return el;
 };
 const box=(x,y,width,height,fill,stroke='none')=>draw('rect',{x,y,width:Math.max(1,width),height,fill,stroke,rx:1.6});
 const scale=536/row.span;
 box(10,116,540,1,'#93a79a');
 for(const m of row.upper){
  const x=12+m.start*scale,w=m.width*scale;
  box(x,10,w-2,41,'#d7e5d7','#9db5a5');
  if(m.width>600)box(x+w/2-1,10,1,41,'#9db5a5');
 }
 for(const [i,m] of row.units.entries()){
  const x=12+m.start*scale,w=m.width*scale,mid=x+w/2;
  const tall=m.model?.startsWith('tall-');
  box(x,110,w-2,6,'#a5afa4');
  box(x,tall?14:76,w-2,tall?96:34,'#eee4d0','#b3a68e');
  if(!tall)box(x,72,w-1,4,'#596f64');
  if(m.model==='base-drawer-unit')for(let j=1;j<m.drawers;j++)box(x,76+j*34/m.drawers,w-2,1,'#b3a68e');
  if(m.model==='tall-fridge')box(x,69,w-2,2,'#b3a68e');
  if(m.model==='base-oven'||m.model==='tall-appliance'){
   box(x+3,tall?45:79,w-8,25,'#41564d');
   box(x+7,tall?50:84,w-16,2,'#bbc6bb');
   if(m.microwave)box(x+3,26,w-8,17,'#41564d');
  }
  if(m.hob){box(x+w*.15,69,w*.7,3,'#18392c');box(mid-w*.3,40,w*.6,6,'#809388');box(mid-w*.12,9,w*.24,32,'#809388');}
  if(m.model==='base-sink'){
   box(x+w*.19,70,w*.6,4,'#749eac');
   draw('path',{d:'M'+(mid-5)+' 70 v-8 q0 -8 10 -5 v5',fill:'none',stroke:'#507584','stroke-width':2});
  }
  if(m.model==='base-dishwasher')box(x+3,79,w-8,5,'#9bafaa');
  draw('circle',{cx:mid,cy:94,r:10,fill:'#164b39'});
  const label=draw('text',{x:mid,y:98,fill:'white','font-size':12,'text-anchor':'middle'});label.textContent=String(i+1);
 }
 return svg;
}

export function priceComparison(previous,after){
 const amount=q=>q.project_prices?.with_hardware??q.total;
 const a=amount(previous),b=amount(after),currency=previous.currency??'BYN';
 if(![a,b].every(v=>Number.isFinite(v)&&v>0)||(after.currency??'BYN')!==currency||
    Boolean(previous.project_prices?.with_hardware!=null)!==Boolean(after.project_prices?.with_hardware!=null)||
    (after.missing??0)>(previous.missing??0))return null;
 const partial=!previous.complete||!after.complete||Boolean(previous.missing||after.missing);
 if(b>=a)return null;
 return {amount:b,partial,label:(partial?'По известным позициям':'С фурнитурой')+' · '+estimateMoney(a,currency)+' → '+estimateMoney(b,currency)};
}
async function cheaper(app,materials,valid){
 const source=app.bridge.payload();
 const quote=scene=>app.bridge.request('/3d-estimates/preview','POST',scene);
 const before=await quote(source);
 let best;
 for(const material of materials.slice(0,4)){
  if(!valid())return;
  const frontId=material.variant_id;
  const next=prepareKitchenCommand(app.adapter,{action:'cheaper',frontId});
  const after=await quote({...source,items:next.state.items,kitchenParameters:next.state.kitchenParameters});
  const comparison=priceComparison(before,after);
  if(!comparison||best&&comparison.amount>=best.comparison.amount)continue;
  best={comparison,material,next};
 }
 if(!best)throw Error('Более низкая стоимость не подтверждена. Проверьте цены или найдите другой декор.');
 const {next,material,comparison}=best;
 next.notes.unshift(material.name,comparison.label);
 if(comparison.partial)next.notes.unshift('Смета неполная. Итоговая экономия не подтверждена.');
 return next;
}

export class VoiceKitchen {
 constructor(app){
  this.app=app;this.revision=0;this.buttons=[];
  if(!app.bridge.quickEstimateAccess())return;
  const d=this.dialog=node('dialog');d.id='voice-kitchen';d.setAttribute('aria-labelledby','vk-title');
  const head=node('header'),intro=node('div'),title=node('h2','Кухня голосом');title.id='vk-title';
  intro.append(node('small','MARTIN FOREST'),title);
  head.append(intro,button('Закрыть',()=>this.close()));
  const main=this.main=node('div','','vk-body'),line=node('div','','vk-line');
  const label=node('label','Что нужно сделать?');label.htmlFor='vk-text';
  const record=this.record=button('Диктовать',()=>this.listen(),'vk-mic');record.prepend(mic());
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  this.Recognition=Recognition;record.disabled=!Recognition;
  line.append(label,record);
  const input=this.input=node('textarea');input.id='vk-text';input.maxLength=2000;input.rows=4;
  input.placeholder='Например, прямая кухня 3000 мм, мойка и посудомойка 600 мм';
  input.oninput=()=>{this.requestId=null;this.clear();};
  const privacy=node('p',Recognition?'При диктовке браузер может передавать звук службе распознавания речи. Текст можно исправить.':
   'В этом браузере диктовка недоступна. Введите текст или используйте микрофон клавиатуры.','vk-muted');
  this.samples=node('div','','vk-samples');
  const controls=node('div','','vk-line');
  this.parse=button('Разобрать команду',()=>this.interpret(false),'vk-primary');
  this.ai=button('Разобрать с ИИ',()=>this.interpret(true));
  this.aiNote=node('p','','vk-muted');controls.append(this.parse,this.ai);
  this.stage=node('div','','vk-stage');
  this.status=node('p','','vk-status');this.status.setAttribute('role','status');
  this.review=node('div','','vk-review');
  this.apply=button('Применить и открыть смету',()=>this.commit(),'vk-primary');
  const foot=this.foot=node('footer');foot.append(node('small','Изменения можно отменить'),this.apply);
  main.append(line,input,privacy,this.samples,controls,this.aiNote,this.stage,this.status,this.review);
  d.append(head,main,foot);document.body.append(d);
  d.oncancel=()=>this.reset();d.onclose=()=>this.reset();
  for(const [anchor,id,text] of [['planner-tools','planner-voice-kitchen','Голосом'],['room-dimensions-step','room-voice-kitchen','Кухня голосом']]){
   const b=button(text,()=>this.open(),'secondary');b.prepend(mic());b.id=id;
   const dest=document.getElementById(anchor);
   if(anchor==='room-dimensions-step')dest.querySelector('.room-dimension-grid').before(b);else dest.before(b);
   this.buttons.push(b);
  }
  this.unsubscribe=app.bridge.subscribe(reason=>{if(reason==='before-project'&&d.open)this.close();});
  this.sync();
 }
 sync(){
  if(!this.dialog)return;
  const enabled=staff(this.app);
  for(const b of this.buttons)b.hidden=!enabled||b.id==='room-voice-kitchen'&&this.app.adapter.items.length>0;
  if(!enabled&&this.dialog.open)this.close();
 }
 cancelSpeech(){
  clearTimeout(this.speechTimer);
  this.session?.cancel();this.session=null;
  this.record.textContent='Диктовать';this.record.prepend(mic());
  this.record.setAttribute('aria-pressed','false');
  this.input.readOnly=false;this.parse.disabled=false;this.ai.disabled=false;
 }
 reset(){this.cancelSpeech();this.clear();this.input.value='';this.requestId=null;}
 close(){this.reset();this.dialog.close();}
 dispose(){this.unsubscribe?.();if(this.dialog){this.close();this.dialog.remove();}this.buttons.forEach(b=>b.remove());}
 invalidate(){
  this.revision++;this.prepared=null;this.review.replaceChildren();this.foot.hidden=true;
  this.status.textContent='';
 }
 clear(){this.invalidate();this.stage.replaceChildren();}
 open(){
  if(!staff(this.app)||this.dialog.open)return;
  this.app.interaction?.cancel();this.reset();
  const editing=this.app.adapter.items.length>0;
  this.input.placeholder=editing?'Например, перенеси мойку вправо':'Например, прямая кухня 3000 мм, посудомойка 600 мм';
  const samples=editing?['Перенеси мойку вправо','Добавь ещё одну шуфляду','Замени все фасады','Сделай вариант дешевле']:
   ['Прямая кухня 3000 мм, потолок 2700, посудомойка 600 мм',example];
  this.samples.replaceChildren(...samples.map((value,i)=>button(editing?value:i?'Угловая 3200 × 2400':'Прямая 3000',()=>{
   this.cancelSpeech();this.input.value=value;this.input.oninput();this.input.focus();
  })));
  this.ai.hidden=this.aiNote.hidden=true;
  this.app.assistant.started.then(()=>{
   const {available,remainingCount}=this.app.assistant;
   this.ai.hidden=this.aiNote.hidden=!available||remainingCount<=0;
   this.aiNote.textContent='«Разобрать с ИИ» отправит в OpenAI текст команды и признак заполненного проекта. Расходуется одно обращение из лимита помощника.';
  });
  this.dialog.showModal();this.main.scrollTop=0;this.record.disabled?this.input.focus():this.record.focus();
 }
 listen(){
  if(this.session){this.session.stop();return;}
  this.clear();this.requestId=null;
  const prefix=this.input.value.trim();
  this.status.textContent='Слушаю… Нажмите «Остановить», когда закончите.';
  try{
   this.session=dictateKitchen(this.Recognition,{
    text:value=>{this.input.value=[prefix,value].filter(Boolean).join(' ').slice(0,2000);},
    error:message=>{this.status.textContent=message;},
    end:()=>{this.cancelSpeech();if(this.status.textContent.startsWith('Слушаю'))this.status.textContent='Проверьте текст команды.';}
   });
   this.record.textContent='Остановить';this.record.setAttribute('aria-pressed','true');
   this.input.readOnly=true;this.parse.disabled=this.ai.disabled=true;
   this.speechTimer=setTimeout(()=>this.session?.stop(),90000);
  }catch{this.cancelSpeech();this.status.textContent='Не удалось включить микрофон. Введите текст команды.';}
 }
 async interpret(useAI){
  if(!staff(this.app)||this.session)return;
  this.clear();
  const message=this.input.value.trim(),revision=this.revision;
  if(!message){this.status.textContent='Продиктуйте или введите команду.';return;}
  const has_items=Boolean(this.app.adapter.items.length);
  try{
   let intent;
   if(useAI){
    this.ai.disabled=true;this.status.textContent='Разбираем описание кухни…';
    this.requestId??=crypto.randomUUID();
    const response=await this.app.bridge.request('/3d-assistant/kitchen-intent','POST',{request_id:this.requestId,message,has_items},{timeoutMs:26000});
    if(revision!==this.revision)return;
    if(response.remaining!=null)this.app.assistant.remainingCount=response.remaining;
    if(response.state!=='ready')throw Error(response.message||'Уточните описание кухни.');
    intent=response.plan;
   }else intent=localKitchenIntent(message);
   this.status.textContent='';
   if(!actions[intent.action])throw Error(intent.message||'Уточните команду.');
   if(intent.action==='create'&&has_items)throw Error('Откройте пустой проект для создания кухни. Текущий проект сохранится.');
   if(intent.action!=='create'&&!has_items)throw Error('Сначала создайте или откройте кухню.');
   this.form(intent);
  }catch(e){if(revision===this.revision)this.status.textContent=e.message;}
  finally{if(!this.session)this.ai.disabled=false;}
 }
 form(intent){
  const {app,stage}=this,room=app.adapter.room,create=intent.action==='create';
  const edit=node('section'),grid=node('div','','vk-grid');
  edit.append(node('h3',actions[intent.action]),grid);stage.append(edit);
  const c={},p={action:intent.action};
  let candidates=[],searchBox,decor,searchVersion=0;
  if(create){
   const measured=roomReady(room),draft=app.roomSetup.dialog.open?app.roomSetup.readDimensions():null;
   const known=key=>Number.isFinite(draft?.[key])?draft[key]:measured?room[key]:null;
   const win=room.features?.find(f=>f.kind==='window'&&['a','b'].includes(f.wall));
   const along=win?.wall.toUpperCase()??(intent.shape==='corner'?'B':'A');
   const field=(label,key,value,options)=>c[key]=control(grid,label,key,value,options);
   field('Форма','shape',intent.shape??'straight',[['straight','Прямая'],['corner','Угловая · A + B']]);
   field('Стена A, мм','width',intent.width??known('width'));
   field('Стена B, мм','depth',intent.depth??known('depth')??(intent.shape==='corner'?null:room.depth));
   field('Потолок, мм','height',intent.height??known('height')??room.height);
   field('Встроенный холодильник','fridge',intent.fridge??'none',[['none','Нет'],['left','Слева'],['right','Справа']]);
   field('Посудомойка','dishwasher',intent.dishwasher??450,[[0,'Нет'],[450,'450 мм'],[600,'600 мм']]);
   field('Духовка','oven',intent.tower||intent.microwave?(intent.microwave?'both':'tower'):'base',
    [['base','Под варочной'],['tower','В пенале'],['both','В пенале с СВЧ']]);
   field('Ручки нижнего ряда','gola',intent.gola===false?'no':'yes',[['yes','Gola'],['no','Накладные']]);
   field('Мойка','sinkWall',along,[['A','Стена A'],['B','Стена B']]);
   c.ceiling=check(grid,'Верх до потолка','ceiling',intent.ceiling??true);
   c.window=check(grid,'Мойка у окна','window',intent.window);
   const spot=node('div','','vk-window');edit.append(spot);
   spot.append(node('strong','Где находится центр окна?'),node('p','Привяжем центр мойки. Сам проём задаётся в разделе «Комната».','vk-muted'));
   c.center=control(spot,'От начала стены, мм','center',win?win.offset+win.width/2:null);
   c.deferWindow=check(spot,'Уточнить при замере','deferWindow',false);
   const adjust=()=>{
    c.sinkWall.disabled=c.shape.value==='straight';
    if(c.sinkWall.disabled)c.sinkWall.value='A';
    spot.hidden=!c.window.checked;c.center.disabled=c.deferWindow.checked;
    c.center.parentElement.firstChild.textContent=c.sinkWall.value==='A'?'От левого угла стены A, мм':'От стыка A и B, мм';
   };
   c.sinkWall.onchange=()=>{
    const found=room.features?.find(f=>f.kind==='window'&&f.wall===c.sinkWall.value.toLowerCase());
    c.center.value=found?found.offset+found.width/2:'';adjust();
   };
   c.shape.onchange=()=>{c.sinkWall.value=c.shape.value==='corner'?'B':'A';c.sinkWall.onchange();};
   c.window.onchange=c.deferWindow.onchange=adjust;adjust();
   if(c.sinkWall.value!==along)c.sinkWall.onchange();
   if(!measured)edit.append(node('p','Проверьте размеры и технику. Неуказанные значения предложены для черновика.','vk-muted'));
  }
  edit.oninput=()=>this.invalidate();
  if(create||['fronts','cheaper'].includes(p.action)){
   const box=node('div','','vk-material'),line=node('div','','vk-line');
   const label=node('label','Декор фасадов · 18 мм');label.htmlFor='vk-search';
   searchBox=Object.assign(node('input'),{id:'vk-search',type:'search',maxLength:80,placeholder:'Название или артикул',value:intent.material??''});
   const hint=node('small');
   const budget=p.action==='cheaper';
   const reset=()=>{
    const options=[];
    if(create)options.push(new Option('Оставить декор проекта',''));
    if(budget)options.push(new Option('Сравнить до 4 декоров по смете','auto'));
    if(!budget&&(!create||searchBox.value.trim()))options.unshift(new Option('Выберите декор','pick'));
    decor.replaceChildren(...options);decor.selectedIndex=0;
   };
   const search=async()=>{
    this.invalidate();
    const version=++searchVersion;hint.textContent='Поиск в каталоге…';candidates=[];reset();
    try{
     const q=searchBox.value.trim();
     const found=await app.bridge.request('/catalogue/materials?q='+encodeURIComponent(q)+'&thickness=18&limit=40');
     if(version!==searchVersion||!box.isConnected)return;
     candidates=found.items.filter(x=>x.variant_id&&Number(x.thickness)===18);
     if(budget&&!q){
      const id=DEFAULT_MATERIALS.body_variant_id;
      const basic=app.bridge.material(id)??await app.bridge.request('/catalogue/materials/'+encodeURIComponent(id));
      if(version!==searchVersion||!box.isConnected)return;
      if(Number(basic?.thickness)===18)candidates=[basic,...candidates.filter(m=>m.variant_id!==id)];
     }
     for(const m of candidates){
      app.bridge.cacheMaterial(m);
      decor.add(new Option([m.name,m.article].filter(Boolean).join(' · '),m.variant_id));
     }
     if(candidates.length===1&&q)decor.value=candidates[0].variant_id;
     hint.textContent=!candidates.length?'Декор не найден. Уточните название или артикул.':
      budget?'Сравним выбранный декор или первые четыре варианта с текущей сметой.':'Проверьте название и артикул.';
    }catch{if(version===searchVersion)hint.textContent='Каталог сейчас недоступен. Повторите поиск.';}
   };
   line.append(searchBox,button('Найти',search));box.append(label,line);
   decor=control(box,'Фасады','frontId','',[]);box.append(hint);edit.append(box);
   searchBox.oninput=()=>{searchVersion++;candidates=[];hint.textContent='';reset();};
   searchBox.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
   reset();if(searchBox.value||!create)search();
  }
  const preview=button(p.action==='cheaper'?'Сравнить по смете':'Показать результат',async()=>{
   this.invalidate();
   const current=stamp(app),revision=this.revision;
   const valid=()=>revision===this.revision&&this.dialog.open&&staff(app)&&current===stamp(app);
   preview.disabled=true;
   try{
    if(create){
     if(app.roomSetup.dialog.open&&JSON.stringify(app.roomSetup.draft.features??[])!==JSON.stringify(room.features??[]))
      throw Error('Сначала сохраните привязки в разделе «Комната».');
     for(const key of ['width','depth','height'])if(!c[key].value)throw Error('Укажите размеры помещения в миллиметрах.');
     Object.assign(p,{width:c.width.valueAsNumber,depth:c.depth.valueAsNumber,height:c.height.valueAsNumber,
      shape:c.shape.value,fridge:c.fridge.value,tower:c.oven.value!=='base',microwave:c.oven.value==='both',
      dishwasher:Number(c.dishwasher.value),ceiling:c.ceiling.checked,gola:c.gola.value==='yes',window:c.window.checked,
      center:c.center.value&&!c.deferWindow.checked?c.center.valueAsNumber:null,sinkWall:c.sinkWall.value,deferWindow:c.deferWindow.checked});
    }
    const selected=candidates.find(m=>m.variant_id===decor?.value);
    if(decor&&(decor.value==='pick'||!create&&!selected&&!candidates.length))throw Error('Выберите декор 18 мм в каталоге.');
    p.frontId=selected?.variant_id;
    this.status.textContent=p.action==='cheaper'?'Сравниваем сметы…':'Проверяем расстановку…';
    const result=p.action==='cheaper'?await cheaper(app,selected?[selected]:candidates,valid):prepareKitchenCommand(app.adapter,p);
    if(!valid())return;
    if(selected&&p.action!=='cheaper')result.notes.unshift(selected.name);
    this.prepared={current,result};this.status.textContent='';
    this.foot.hidden=false;this.draw(result);
   }catch(e){if(revision===this.revision)this.status.textContent=e.message;}
   finally{preview.disabled=false;}
  },'vk-primary');
  edit.append(preview);edit.scrollIntoView({block:'nearest'});
  if(!create&&!decor)preview.click();
 }
 draw(result){
  const {room}=result.state,root=this.review;
  root.append(node('h3',result.title),node('p',[room.width,room.depth,room.height].join(' × ')+' мм'));
  for(const row of result.rows){
   const section=node('section'),band=node('div','','vk-band');
   section.append(node('strong','Стена '+row.side+' · '+row.span+' мм'),drawing(row),band);
   for(const [index,u] of row.units.entries()){
    const item=node('div');
    item.append(node('small',String(index+1)),node('span',u.name),node('b',u.width+' мм'));
    band.append(item);
   }
   root.append(section);
  }
  for(const text of result.notes)root.append(node('p',text,'vk-note'));
  root.scrollIntoView({block:'start'});
 }
 commit(){
  const {app,prepared}=this;
  if(!staff(app)||!prepared||!this.dialog.open)return;
  if(prepared.current!==stamp(app)){this.invalidate();this.status.textContent='Проект изменился. Проверьте результат ещё раз.';return;}
  const {result}=prepared;
  try{
   app.history.run('Кухня голосом',()=>{
    const snapshot=app.adapter.snapshot();
    for(const key of ['room','items','kitchenParameters','production_note'])if(key in result.state)snapshot.scene[key]=result.state[key];
    snapshot.selectedId=result.selected;snapshot.scene.selected_item_id=result.selected;
    app.adapter.restore(snapshot);
   });
  }catch(e){this.status.textContent=e.message;return;}
  this.close();app.roomSetup.dialog.close();app.sync();app.scene.fit('kitchen');app.estimate.open();
 }
}
