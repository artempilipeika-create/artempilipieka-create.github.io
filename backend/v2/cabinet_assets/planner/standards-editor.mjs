import {tiers,defaultDrawerRule,defaultShelfRule,defaultHdf,isMetal} from './workshop-rules.mjs';
import {plinthFeet} from './plinth-options.mjs';
import {pushProducts} from './wardrobe-push-layout.mjs';
import {loftSpringOptions} from './kitchen-loft-hardware.mjs';
import {hingePhotoCard,fittingPhotoUrl} from './hardware-photos.mjs';
import {drawerSeriesPhoto} from './drawer-system-cards.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function block(parent,title,kind='details'){
 const b=el(kind);b.className='ws-block';
 if(title)b.append(el(kind==='details'?'summary':'legend',title));
 parent.append(b);return b;
}
function field(b,title,ctrl){
 const l=el('label',title);ctrl.setAttribute('aria-label',title);l.append(ctrl);b.append(l);return ctrl;
}
function select(b,title,options,value=''){
 const e=field(b,title,el('select'));
 for(const [k,v] of options)e.add(new Option(v,k));
 e.value=value;if(e.selectedIndex<0)e.selectedIndex=0;
 return e;
}
function mm(b,title,value,min,max,step=1,required=true){
 const e=field(b,title,el('input'));Object.assign(e,{type:'number',min,max,step,required,value:value??'',placeholder:'По проекту'});
 return e;
}
function optional(parent,title,active){
 const b=block(parent,'','fieldset'),cap=el('legend'),l=el('label'),on=el('input');
 on.type='checkbox';on.checked=!!active;l.append(on,' '+title);cap.append(l);b.append(cap);
 const content=block(b,'','fieldset');
 const show=()=>content.disabled=content.hidden=!on.checked;on.onchange=show;show();
 return [content,on];
}
function photo(b,ctrl,src){
 const area=el('div');b.append(area);area.className='ws-photo';
 const refresh=()=>{
  area.replaceChildren();if(!ctrl.value)return;
  if(!src){const card=hingePhotoCard(ctrl.value);if(card)area.append(card);return;}
  const path=src(ctrl.value);if(!path)return;
  const img=el('img');img.alt=ctrl.selectedOptions[0].text;img.src=path;img.loading='lazy';
  area.append(img,el('small',img.alt));
 };
 ctrl.addEventListener('change',refresh);refresh();
}
const brands=['BYSPAN','EGGER','ULTRADECOR','EXTRAVERT'];
function picker(parent,title,initial,thickness,request,body=false){
 const b=block(parent,title,'fieldset'),info=el('output'),image=el('img');
 image.width=48;image.height=48;image.hidden=true;
 const brand=body?select(b,'Производитель · '+title,[['','Все производители'],...brands.map(n=>[n,n])]):null;
 const q=field(b,'Декор или артикул · '+title,el('input'));q.type='search';q.placeholder='Код или название плиты';
 const btn=el('button','Найти материал'),results=el('div'),clear=el('button','По умолчанию');
 clear.type=btn.type='button';clear.className=btn.className='secondary';
 results.className='production-matches';b.append(btn,clear,image,info,results);
 let id=initial,loaded=thickness(),token=0;
 const set=(card,notify)=>{
  ++token;results.replaceChildren();id=card?.variant_id;loaded=thickness();
  const url=card?.visual?.preview_url||card?.visual?.texture_url;
  if(url)image.src=url;image.hidden=!url;
  info.textContent=card?card.name+' · '+card.thickness+' мм':body?'Выберите плиту из каталога':'По умолчанию';
  if(notify)b.dispatchEvent(new Event('change',{bubbles:true}));
 };
 clear.onclick=()=>set(null,true);
 if(id){
  const serial=++token;
  info.textContent='Загружаем материал…';
  request('/catalogue/materials/'+encodeURIComponent(id)).then(c=>{
   if(serial!==token)return;
   if(Number(c.thickness)!==loaded)throw Error();
   set(c,false);
   if(brand)brand.value=brands.find(v=>c.name.toUpperCase().includes(v))??'';
  }).catch(()=>{if(serial===token){id=null;info.textContent='Материал недоступен. Выберите другой.';}});
 }else set(null,false);
 const search=async()=>{
  const serial=++token,t=thickness();results.textContent='Ищем…';
  try{
   const term=[brand?.value,q.value.trim()].filter(Boolean).join(' ');
   const {items}=await request('/catalogue/materials?thickness='+t+'&family=sheet&limit=100&personal=1&q='+encodeURIComponent(term));
   if(token!==serial||t!==thickness())return;
   results.replaceChildren();
   for(const c of items){
    if(!c.variant_id||Number(c.thickness)!==t||/стекло|зеркало|столешница/i.test(c.name))continue;
    if(t>=16&&(c.family&&c.family!=='board'||!/ЛДСП|ДСП|LDSP/i.test(c.name)))continue;
    if(t<=4&&!/ХДФ|HDF|ДВП/i.test(c.name))continue;
    const label=el('button',c.name+' · '+(c.article??'')+' · '+t+' мм');label.className='secondary';label.type='button';
    label.onclick=()=>{set(c,true);q.value='';};results.append(label);
   }
   if(!results.childElementCount)results.textContent='В каталоге нет совпадений этой толщины.';
  }catch{if(serial===token)results.textContent='Каталог недоступен. Повторите поиск.';}
 };
 if(brand)brand.onchange=()=>{set(null,true);search();};
 btn.onclick=search;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
 return {reset:()=>set(null,true),read:(required=false)=>{
  if(id&&loaded!==thickness()||required&&!id)throw Error(title+' · выберите материал '+thickness()+' мм в каталоге.');
  return id;
 }};
}
function example(b,draw){
 const canvas=el('canvas');canvas.width=314;canvas.height=108;canvas.setAttribute('role','img');
 const ctx=canvas.getContext('2d');b.append(canvas);
 function refresh(){
  ctx.clearRect(0,0,314,108);ctx.fillStyle='#194b3d';ctx.font='13px Arial';
  canvas.setAttribute('aria-label',draw(ctx));
 }
 b.addEventListener('input',refresh);b.addEventListener('change',refresh);refresh();
}
export function shelfEditor(parent,initial){
 const [b,on]=optional(parent,'Свои параметры полок',initial),p=initial??defaultShelfRule;
 const offset=mm(b,'Отступ полки от переднего торца, мм',p.setback,0,100);
 const gap=mm(b,'Боковой зазор с каждой стороны, мм',p.gap,0,10);
 const fixing=select(b,'Крепление полок из ЛДСП',[['module','По модулю'],['95388','Съёмная · SEKURA 95388'],['confirmat','Конфирмат'],['cam_dowel','Эксцентрик со шкантом']],p.fixing);
 const count=select(b,'Полкодержателей на полку',[[4,'4 · по два'],[6,'6 · по три'],[8,'8 · по четыре']],p.count);
 const front=mm(b,'Ось от переднего торца полки, мм',p.front,12,400);
 const rear=mm(b,'Ось от заднего торца полки, мм',p.rear,12,400);
 example(b,c=>{
  c.fillRect(10,8,7,92);c.fillRect(297,8,7,92);
  const x=fixing.value==='95388'||fixing.value==='module'?+gap.value:0;
  c.fillStyle='#eadcc0';c.fillRect(17+x,8,280-2*x,92-Math.min(25,+offset.value));
  c.fillStyle='#194b3d';c.fillText('Зад · '+rear.value,95,28);c.fillText('Перед · '+front.value,95,69);
  for(const a of [28,284])for(let i=0;i<+count.value/2;i++){
   c.beginPath();c.arc(a,20+i*48/(+count.value/2-1),3,0,Math.PI*2);c.fill();
  }
  return count.value+' опор · '+front.value+' / '+rear.value+' мм';
 });
 b.append(el('small','Оси и число опор действуют для SEKURA 95388. У жёстких полок нет бокового зазора. Для врезного TIP-ON и газлифта остаются монтажные отступы.'));
 return ()=>on.checked?{setback:+offset.value,gap:+gap.value,fixing:fixing.value,count:+count.value,front:+front.value,rear:+rear.value}:undefined;
}
export function rearEditor(parent,initial,request,tier){
 const [b,on]=optional(parent,'Своя задняя стенка и выборка',initial);
 b.parentElement.dataset.rearTier=tier;
 const p=initial??defaultHdf,row=['lower','upper','wardrobe'].includes(tier);
 const mode=select(b,'Установка задней стенки',row?[['row','Из настроек корпуса']]:
  [['overlay','Накладная'],['sides','Паз в боковинах'],['perimeter','Паз по кругу'],['quarter','Четверть'],...(tier==='tall'?[['board','Вкладная ЛДСП · пенал с полками']]:[])],p.layout);
 const thickness=select(b,'Плита задней стенки',[[3,'ЛХДФ 3 мм'],[4,'ХДФ 4 мм'],[16,'ЛДСП 16 мм'],[18,'ЛДСП 18 мм']],p.thickness);
 const material=picker(b,'Материал задней стенки',p.material,()=>+thickness.value,request);
 const width=mm(b,'Ширина выборки, мм',p.width,3,12,.5);
 const depth=mm(b,'Глубина выборки, мм',p.depth,2,12,.5);
 const offset=mm(b,'Отступ паза, мм',p.offset,0,1195,.5);
 const adjust=()=>{
  const board=mode.value==='board';
  for(const op of thickness.options)op.disabled=(+op.value>=16)!==board;
  if(thickness.selectedOptions[0].disabled){thickness.value=board?'18':'3';material.reset();}
  for(const e of [width,depth])e.parentElement.hidden=e.disabled=board||mode.value==='overlay';
  offset.disabled=offset.parentElement.hidden=!['sides','perimeter'].includes(mode.value);
 };
 mode.onchange=adjust;thickness.onchange=()=>material.reset();adjust();
 if(row)b.append(el('small','Вид установки и отступ берутся из раздела корпуса. Для накладной стенки выборка не выполняется.'));
 let above,below;
 if(tier==='tall'){
  above=select(b,'Пенал с техникой · над СВЧ',[['auto','По фасаду'],['board','ЛДСП 18 мм'],['hdf','ЛХДФ 3 мм']],p.above);
  below=select(b,'Пенал с техникой · под духовкой',[[0,'Без задней стенки'],[1,'ЛХДФ 3 мм в паз']],+!!p.below);
  b.append(el('small','В нишах техники остаётся вентиляционный отступ 50 мм. Сплошная стенка относится к пеналу хранения.'));
 }
 example(b,c=>{
  const w=Math.min(40,+width.value*4),d=Math.min(38,+depth.value*3);
  c.fillStyle='#dfceae';c.fillRect(14,48,284,46);c.fillStyle='#fff';c.fillRect(80,48,w,d);
  c.fillStyle='#194b3d';c.fillRect(80,10,Math.min(w,+thickness.value*4),38+d-3);
  const t=mode.value==='board'||mode.value==='overlay'?thickness.value+' мм':'Выборка '+width.value+' × '+depth.value+' мм';
  c.fillText(t,131,32);return t;
 });
 return ()=>{
  if(!on.checked)return;
  const t=+thickness.value;
  if(t<16&&+width.value<t&&mode.value!=='overlay')throw Error('Паз должен вмещать заднюю стенку.');
  return {layout:mode.value,thickness:t,width:Math.max(t<16?t:3,+width.value),depth:+depth.value,offset:+offset.value,
   material:material.read(t!==3),...(above?{above:above.value,below:!!+below.value}:{})};
 };
}

function drawerEditor(parent,initial,request){
 const [b,on]=optional(parent,'Своя конструкция шуфляд',initial),d=initial??defaultDrawerRule;
 const family=select(b,'Направляющие и короб',[['module','По модулю'],['ball','AKS · шариковые'],['prime','AKS PRIME · скрытые'],['prime-push','AKS PRIME · PUSH'],
  ['legrabox','Blum LEGRABOX'],['aq','Westline AQ LineBox'],['slimbox','AKS Slimbox Evolution'],['slimbox-push','AKS Slimbox Evolution Push']],d.family);
 const length=select(b,'Длина направляющих, мм',[[0,'Автоматически'],...[250,300,350,400,450,500,550,600,650].map(n=>[n,n+' мм'])],d.length);
 const h=mm(b,'Высота боковины, мм',d.side||undefined,70,800,1,false);h.placeholder='Автоматически';
 const size=select(b,'Борт металлической шуфляды',[]);
 const gap=mm(b,'От верха короба до верха фасада, мм',d.clearance,0,100);
 const fixing=select(b,'Крепление фасада PRIME',[['auto','По системе'],['cam','Эксцентрики в боковинах'],['plank','Передняя планка']],d.fixing);
 const note=el('small');b.append(note);
 const floor=()=>family.value==='ball'?3:isMetal(family.value)?16:18;
 const mat=picker(b,'Дно шуфляды',d.bottom,floor,request);
 function update(reset){
  const k=family.value,kit=isMetal(k),wood=!kit&&k!=='module',prime=k.startsWith('prime');
  for(const [input,allow] of [[length,wood||kit],[h,wood],[size,kit],[gap,wood],[fixing,prime]]){
   input.disabled=input.parentElement.hidden=!allow;
  }
  matField.hidden=matField.disabled=!wood&&!kit;
  for(const option of length.options){
   const n=+option.value;
   option.disabled=n===250&&k!=='ball'||n===600&&k!=='ball'||n===650&&wood;
  }
  if(reset){mat.reset();length.value='0';h.value='';}
  const sizes=k==='legrabox'?[[90,'M'],[177,'C'],[241,'F']]:k==='aq'?[88,120,171,203].map(n=>[n,n+' мм']):[116,151,202,230].map(n=>[n,n+' мм']);
  size.replaceChildren(new Option('Автоматически',0),...sizes.map(([v,t])=>new Option(t,v)));
  size.value=reset||!kit?0:d.side;
  note.textContent=kit?'Дно ЛДСП 16 мм. Крепление фасада и монтажные зазоры задаёт комплект.':prime?'Дно ЛДСП 18 мм. Без указанной высоты борт рассчитывается по фасаду.':
   wood?'Дно ЛХДФ 3 мм. Фасад крепится саморезами к передней планке.':'Для своих размеров выберите направляющую.';
 }
 const matField=b.lastElementChild;
 family.onchange=()=>update(true);update(false);
 photo(b,family,k=>isMetal(k)?drawerSeriesPhoto(k==='legrabox'?'legrabox-m':k):null);
 b.append(el('small','Зазоры между фасадами задаются в разделе зазоров ряда. Индивидуальный выбор направляющих сохраняется.'));
 return ()=>on.checked&&family.value!=='module'?{family:family.value,length:+length.value,side:isMetal(family.value)?+size.value:+h.value,
  clearance:+gap.value,fixing:fixing.disabled?'auto':fixing.value,bottom:mat.read()}:undefined;
}
function tierEditor(parent,key,values,request,account){
 const title=tiers[key],data=values??{},floor=key==='lower'||key==='tall',loft=key==='loft';
 const box=block(parent,title+' · мой стандарт');
 const geometry=block(box,'Размеры корпуса','fieldset');
 let height,depth,thickness,board,enabled;
 if(account||key==='tall')height=mm(geometry,'Высота корпуса · '+title+', мм',data.height,loft?150:200,{lower:1100,upper:2000,tall:3000,loft:1500}[key],1,false);
 if(!loft){
  depth=mm(geometry,'Глубина боковины · '+title+', мм',data.depth,200,1200,1,false);
  const [b,on]=optional(box,'Своя плита · '+title,data.body);enabled=on;
  thickness=select(b,'Толщина ЛДСП · '+title,[[18,'18 мм'],[16,'16 мм']],data.body?.thickness??18);
  board=picker(b,'Корпус · '+title,data.body?.id,()=>+thickness.value,request,true);
  thickness.onchange=()=>board.reset();
  b.append(el('small','16 мм доступны для прямых распашных тумб, моек без встроенного механизма, верхних распашных шкафов, открытых пеналов и пеналов с полками. Для специальных модулей проверьте монтажные требования.'));
 }
 if(!geometry.querySelector('input'))geometry.remove();
 const shelf=shelfEditor(box,data.shelf),rear=rearEditor(box,data.rear,request,key);
 const drawer=floor?drawerEditor(box,data.drawer,request):null;
 const hardware=block(box,'Комплектация · '+title,'fieldset');
 const controls={};
 if(floor){
  controls.foot=select(hardware,'Цокольная опора · '+title,[['','Авто по высоте цоколя'],...plinthFeet.map(v=>[v.article,v.name+' · '+v.height+' мм · '+v.article])],data.foot);
  photo(hardware,controls.foot,fittingPhotoUrl);
 }
 if(loft)controls.lift=select(hardware,'Газлифт антресоли',[['','Авто по высоте'],...loftSpringOptions],data.lift);
 else{
  if(key!=='lower'){
   controls.hinge=select(hardware,'Петля · '+title,[['','По модулю'],['112595','AKS PRIME 3D · 112595'],['71B3550','Blum CLIP top BLUMOTION · 71B3550']],data.hinge);
   photo(hardware,controls.hinge);
  }
  controls.push=select(hardware,'Толкатель · '+title,[['','По модулю'],...Object.entries(pushProducts).map(([v,p])=>[v,p.name+' · '+v])],data.push);
  photo(hardware,controls.push,fittingPhotoUrl);
  hardware.append(el('small','Для прямых распашных дверей толкатель заменяет ручку и включает беспружинные петли. Рамки, техника и специальные петли сохраняют свой комплект.'));
 }
 return ()=>{
  const result={};
  if(height?.value)result.height=+height.value;else if(!height&&data.height)result.height=data.height;
  if(depth?.value)result.depth=+depth.value;
  if(enabled?.checked)result.body={id:board.read(true),thickness:+thickness.value};
  for(const [k,e] of Object.entries(controls))if(e.value)result[k]=e.value;
  for(const [k,read] of Object.entries({shelf,rear,drawer})){const obj=read?.();if(obj)result[k]=obj;}
  return Object.keys(result).length?result:undefined;
 };
}
export function standardsEditor(parent,values,request,account=false){
 const v=values??{},shell=block(parent,'Модули и размерный шаг');
 shell.classList.add('ws-rules');
 const top=block(shell,'Расстановка по размеру','fieldset');
 const pitch=mm(top,'Шаг ширины, мм',v.step??50,1,300);
 const options=el('div');options.className='ws-steps';
 for(const width of [10,25,50,100]){
  const a=el('button',width+' мм');a.type='button';a.className='secondary';
  a.onclick=()=>{pitch.value=width;pitch.dispatchEvent(new Event('input',{bubbles:true}));};options.append(a);
 }
 top.append(options,el('small','Шаг действует для добираемых тумб. Техника и модули фиксированной ширины сохраняют свой габарит.'));
 const work=mm(top,'Глубина столешницы по умолчанию, мм',v.worktopDepth,200,1200,1,false);
 const apron=account?mm(top,'Фартук по умолчанию, мм',v.apron,350,1000,1,false):null;
 const projection=account?mm(top,'Выступ антресоли по умолчанию, мм',v.projection,0,300,1,false):null;
 top.append(el('small',account?'Пустые поля берутся из проекта. Высоту нижней тумбы задавайте без опор и столешницы. Высота антресоли резервирует место для неё над верхним рядом.':'Высоты и фартук этого заказа задаются в разделе «Высоты от чистового пола».'));
 const sections=Object.keys(tiers).map(k=>[k,tierEditor(shell,k,v[k],request,account)]);
 return ()=>{
  const result={step:+pitch.value};
  for(const [k,read] of sections){const x=read();if(x)result[k]=x;}
  for(const [k,e] of Object.entries({apron,projection,worktopDepth:work})){
   if(e?.value)result[k]=+e.value;else if(!e&&v[k]!=null)result[k]=v[k];
  }
  return result;
 };
}
