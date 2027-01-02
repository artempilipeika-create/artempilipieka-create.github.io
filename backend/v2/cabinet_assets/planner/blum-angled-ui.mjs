import {angledKits,angleLabel,anglePlan,angledCode,frontLabel,frontNote,wedgeName} from './blum-angled.mjs';

const make=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text??'',className:cls??''});
const action=(text,onclick)=>Object.assign(make('button',text),{type:'button',onclick});
const number=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
import {casePlan,caseItem,opened,swingCheck,spin} from './blum-case.mjs';
import {searchQuestionnaireMaterials} from './wardrobe-questionnaire.mjs';

function draw(plan,degrees){
 const {body,leaf,k,thickness}=plan,canvas=make('canvas');
 canvas.width=760;canvas.height=420;canvas.setAttribute('aria-label','Вид сверху. Корпус и фасад · открывание '+degrees+'°');
 const ctx=canvas.getContext('2d'),panel=opened(plan,degrees);
 const arc=Array.from({length:k.swing+1},(_,i)=>opened(plan,i)[2]);
 const pts=[...body.flatMap(p=>p.poly),...leaf,...panel,...arc];
 const bounds=axis=>{const c=pts.map(p=>p[axis]);return [Math.min(...c),Math.max(...c)]};
 const [l,r]=bounds('x'),[a,b]=bounds('z'),scale=Math.min(628/(r-l),304/(b-a));
 const pos=p=>[380+(p.x-(l+r)/2)*scale,210+(p.z-(a+b)/2)*scale];
 function path(p,color,fill){
  ctx.beginPath();for(const [i,v]of p.entries()){const [x,y]=pos(v);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
 }
 for(const part of body)path(part.poly,'#345e51',part.ends?'#e4f0e9':'#afd1c2');
 ctx.setLineDash([6,7]);path(arc,'#a8b8b0');
 if(degrees)path([...leaf,leaf[0]],'#ad845b');
 ctx.setLineDash([]);
 path(panel,thickness===6?'#296886':'#ac6322',thickness===6?'#a4deec':'#edb277');
 ctx.fillStyle='#16382e';ctx.font='600 25px system-ui';ctx.textAlign='center';
 ctx.fillText('Корпус с фасадом · '+plan.breadth+' × '+plan.envelope+' мм',380,34);
 ctx.fillText('Фасад '+number(plan.width)+' мм · '+degrees+'°',380,402);
 return canvas;
}

function locate(a,input,existing){
 const it=caseItem(input,existing);
 if(!Number.isInteger(it.elevation_mm)||it.elevation_mm<0)throw Error('Введите целую высоту установки от пола.');
 if(existing){
  // Keep the rear centre fixed in room coordinates.
  const offset=spin({x:0,z:(it.depth-existing.depth)/2},it.rotation);
  for(const field of ['x','z'])it[field]=Math.round(it[field]+offset[field]);
  return it;
 }
 const room=a.room,core=globalThis.MF_FURNITURE_CORE;
 const rx=(room.width-it.width)/2,rz=(room.depth-it.depth)/2;
 const xs=new Set([0,Math.ceil(-rx),Math.floor(rx)]),zs=new Set([0,Math.ceil(-rz),Math.floor(rz)]);
 for(const obj of a.items){
  const b=core.bounds(obj,room);
  xs.add(Math.ceil(b.maxX+it.width/2));xs.add(Math.floor(b.minX-it.width/2));
  zs.add(Math.ceil(b.maxZ+it.depth/2));zs.add(Math.floor(b.minZ-it.depth/2));
 }
 const plan=casePlan(input);
 let candidate,tries=0,free=0;
 for(const z of zs)for(const x of xs){
  if(Math.abs(x)>rx||Math.abs(z)>rz||tries++>=250)continue;
  const item={...it,x,z};
  if(a.validate(item))continue;
  candidate??=item;
  if(!swingCheck(plan,item,a.items,room).hit)return item;
  if(++free>=12)return candidate;
 }
 return candidate||it;
}

export function showAngleKit(app,sku){
 const a=app.adapter,form=make('dialog');form.id='mf-angled-kit';form.setAttribute('aria-label','Угловая навеска Blum');
 const css=make('link');css.rel='stylesheet';css.href='/account/planner/blum-angled.css';document.head.append(css);
 const head=make('header'),body=make('div',null,'an-body'),foot=make('footer'),controls=make('section'),preview=make('section');
 const status=make('div',null,'an-status');status.setAttribute('role','status');
 const search=make('input');search.type='search';search.placeholder='Артикул или номер схемы, например №56';
 const targets=a.items.filter(it=>it.blum_case);
 const fromItem=it=>({...it.blum_case,body:it.body_variant_id,face:it.front_variant_id||it.body_variant_id,
   shelf:it.blum_case.shelf?'1':'0',elevation:it.elevation_mm||0,open:it.doors_open?'1':'0'});
 const selected=a.selected?.blum_case?a.selected:null;
 const initial={key:Object.keys(angledKits)[0],side:'left',span:350,height:720,depth:640,...a.state.blumAngle,...(selected?fromItem(selected):{})};
 if(sku)initial.key=Object.hasOwn(angledKits,sku)?sku:angledCode(sku)??initial.key;
 const fields={},materialList=new Map();
 for(const it of a.items)for(const id of [it.body_variant_id,it.front_variant_id]){
  if(!id)continue;
  const mat=a.material?.(id);
  if(mat?+mat.thickness===18:it.blank_thickness_mm===18&&!it.blank_front_material&&!it.blank_front_frame)
   materialList.set(id,mat?.name||it.name);
 }
 const add=(name,title,options,initialValue)=>{
  const lab=make('label',title),node=make(options?'select':'input');node.name=name;
  if(options)for(const [v,t] of options)node.append(new Option(t,v));
  else{node.type='number';node.step='1';node.inputMode='numeric';}
  const value=initial[name]??initialValue;
  if(!options||options.some(([k])=>k===value))node.value=value;
  fields[name]=node;lab.append(node);controls.append(lab);return node;
 };
 const target=add('target','Шкаф в проекте',[['','Новый угловой шкаф'],...targets.map(it=>[it.item_id,'№'+(a.items.indexOf(it)+1)+' · '+it.name])],selected?.item_id);
 const current=()=>targets.find(it=>it.item_id===target.value);
 const find=make('label','Поиск по артикулу');find.append(search);controls.append(find);
 const sorted=Object.entries(angledKits).sort(([,a],[,b])=>a.angle-b.angle||a.high-b.high||a.axis-b.axis);
 const group=make('select'),groupLabel=make('label','Тип фасада');
 for(const [id,title] of [['','Все варианты'],['board','ЛДСП 18 мм'],['mini','ЛДСП 18 мм · MINI'],['glass','Стекло 6 мм · Ø26'],['mirror','Зеркало 6 мм · CRISTALLO']])group.append(new Option(title,id));
 groupLabel.append(group);controls.append(groupLabel);
 const kit=add('key','Петля · угол · планка · отступ',sorted.map(([v,k])=>[v,angleLabel(k)+' · '+k.plate+' · №'+k.number]));
 add('side','Петли, вид спереди',[['left','Слева'],['right','Справа']]);
 add('span','Проекция до дальнего края, мм');
 add('height','Высота боковины, мм');add('depth','Глубина боковины, мм');
 add('elevation','Установка от пола, мм',null,0);
 add('shelf','Внутри',[['0','Без полки'],['1','Закреплённая полка 18 мм']]);
 add('open','Показать в 3D',[['0','Фасад закрыт'],['1','Фасад открыт']]);
 const matOpts=[...materialList.entries()];
 for(const [role,label] of [['body','Корпус · ЛДСП 18 мм'],['face','Фасад · ЛДСП 18 мм']]){
  const it=a.items.find(p=>p.blank_axis===(role==='body'?'side':'front')&&materialList.has(p.body_variant_id));
  add(role,label,matOpts,it?.body_variant_id);
 }
 const decor=make('input'),decorLabel=make('label','Поиск ЛДСП 18 мм');
 decor.placeholder='Название или код декора';decor.type='search';
 decorLabel.append(decor);controls.append(decorLabel);
 const findDecor=action('Найти материалы',async()=>{
  findDecor.disabled=true;
  try{
   const list=await searchQuestionnaireMaterials(app.bridge,decor.value,18);
   for(const m of list){
    app.bridge.cacheMaterial(m);
    if(materialList.has(m.variant_id))continue;
    materialList.set(m.variant_id,m.name);
    for(const node of [fields.body,fields.face])node.append(new Option(m.name,m.variant_id));
   }
   refresh();if(!list.length)status.textContent='Материалов 18 мм по запросу нет.';
   else if(!apply.disabled)status.textContent='Доступно в списках корпуса и фасада · '+materialList.size;
  }catch(e){status.textContent=e.message}finally{findDecor.disabled=false}
 });
 controls.append(findDecor);
 decor.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findDecor.click()}};
 const read=()=>{
  const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.type==='number'?v.valueAsNumber:v.value]));
  if(['glass','mirror'].includes(angledKits[values.key]?.kind))values.face=values.body;
  const {key,span,depth,height,side,body,face}=values;
  return {key,span,depth,height,side,body,face};
 };
 let prepared,angle=0;
 const apply=action('Добавить шкаф',()=>{
  if(!prepared)return;
  try{
   const old=current(),it=prepared;
   app.history.run(old?'Изменить угловой шкаф':'Добавить угловой шкаф',()=>{
    if(old)a.replace(it);else a.insert(it);
    app.bridge.select(it.item_id);a.notify();
   });
   form.close();
  }catch(e){status.textContent=e.message}
 });
 const refresh=()=>{
  prepared=null;apply.disabled=true;apply.textContent=current()?'Обновить шкаф':'Добавить шкаф';
  preview.replaceChildren();save.disabled=download.disabled=true;status.textContent='';
  try{
   if(!kit.value)throw Error('Для этого артикула нет проверенного узла. Измените поиск.');
   const value=read();fields.face.parentElement.hidden=['glass','mirror'].includes(angledKits[value.key].kind);
   const plan=anglePlan(value),{k,width,h,cup,axes,end}=plan;
   const picture=make('img');picture.alt='Узел '+k.article;picture.src=k.photo;
   const id=make('div',null,'an-title');
   const title=make('div');title.append(make('strong',k.article+' · '+k.angle+'° · '+frontLabel(k)),make('p',k.plate+' · H'+k.high+(k.wedge?' · '+wedgeName(k):'')+' · '+axes.length+' компл.'));
   id.append(picture,title);
   const info=make('dl');
   const row=(t,d)=>info.append(make('dt',t),make('dd',d));
   row('Боковина',value.height+' × '+value.depth+' × 18 мм');
   if(k.bevel)row('Скос боковины',k.bevel+'° по наружной пласти');
   row('Фасад',h+' × '+number(width)+' × '+plan.thickness+' мм');
   row('Проекция',number(Math.abs(end.x))+' мм от внутренней плоскости стойки до дальнего края тыльной стороны фасада');
   row(k.kind==='mirror'?'Приклейка':'Присадка фасада',frontNote(k));
   row('Планка','Ø'+k.diameter+' × '+k.depth+' мм · '+number(k.axis)+' мм от переднего торца изнутри · шаг 32 мм');
   row('Оси от низа фасада',axes.map(number).join(' / ')+' мм');
   if(k.bias)row('Ось планки',number(k.bias)+' мм '+(value.side==='left'?'ниже':'выше')+' оси чашки');
   preview.append(id,info,make('small','Высота фасада учитывает два зазора по 1,5 мм. Ширина округляется вниз до 0,5 мм. Проверьте примыкание к соседнему модулю и ход двери в сборе.'));
   if(value.body&&value.face)save.disabled=download.disabled=false;
   const opts={...value,elevation:fields.elevation.valueAsNumber,shelf:fields.shelf.value==='1'};
   const full=casePlan(opts),it=locate(a,opts,current());
   it.doors_open=fields.open.value==='1';
   const swing=swingCheck(full,it,a.items,a.room);
   const dial=make('input'),label=make('label'),caption=make('span');
   Object.assign(dial,{type:'range',max:k.swing,min:0,step:1,value:Math.min(angle,k.swing)});
   let pic=draw(full,+dial.value);
   dial.oninput=()=>{
    angle=+dial.value;caption.textContent='Ход двери · '+angle+'° из '+k.swing+'°';
    const next=draw(full,angle);pic.replaceWith(next);pic=next;
   };
   label.append(caption,dial);preview.insertBefore(pic,info);preview.insertBefore(label,info);dial.oninput();
   if(k.reverseBevel)row('Скосы','Стойка '+k.reverseBevel+'°'+(k.leafBevel?' · фасад '+k.leafBevel+'°':' · прямой фасад'));
   row('Ответная стойка',number(full.opposing)+' мм · скос '+Math.abs(k.angle)+'°');
   row('Дно и крыша',full.body.find(b=>b.ends).ends.map(number).join(' / ')+' мм слева и справа');
   row('Сборка',(full.body.length+1)+' дет. · '+full.ties.length+' конфирматов');
   row('Открывание',swing.hit?'До '+swing.limit+'° · '+swing.hit:'До '+k.swing+'° · без пересечений');
   preview.lastChild.textContent='Геометрическая проверка с шагом 1° вокруг кромки. Перед раскроем проверьте реальный ход петли на образце. Крепление к стене подбирается отдельно.';
   const bad=a.validate(it);if(bad)throw Error(bad);
   if(swing.hit)throw Error('Ход до '+swing.limit+'°. Мешает «'+swing.hit+'». Измените положение или навеску.');
   if(!value.body||!value.face)throw Error('Найдите материал 18 мм для корпуса и фасада.');
   prepared=it;apply.disabled=false;
  }catch(e){status.textContent=e.message}
 };
 const save=action('Сохранить в проекте',()=>{
  const value=read();anglePlan(value);
  app.history.run('Угловая навеска Blum',()=>{a.state.blumAngle=value;a.notify()});
  status.textContent='Выбор сохранён для этого проекта.';
 });
 const download=action('Выгрузить узел в БАЗИС',async()=>{
  download.disabled=true;status.textContent='Подготовка узла…';
  try{
   const ok=await globalThis.MF_EXPORT_BLUM_ANGLE(read());
   status.textContent=ok?'Выгружен отдельный узел.':'Проверьте доступ к экспорту БАЗИС и материалы.';
  }catch(e){status.textContent=e.message}finally{download.disabled=false}
 });
 group.onchange=search.oninput=()=>{
  const query=search.value.trim().toUpperCase().replace(/^Н(?=[0-9])/,'H'),prev=kit.value;kit.replaceChildren();
  for(const [id,k]of sorted)if((!group.value||group.value===(k.kind||'board'))&&[k.article,k.plate,k.wedge||'',k.kind==='mirror'?'70T4568C':'','H'+k.high].some(c=>c.includes(query)||query==='№'+k.number))kit.append(new Option(angleLabel(k)+' · '+k.plate+' · №'+k.number,id));
  if(kit.options.length&&[...kit.options].some(o=>o.value===prev))kit.value=prev;
  refresh();
 };
 target.onchange=()=>{
  const it=current();
  if(it){
   group.value=search.value='';group.onchange();
   for(const [key,val]of Object.entries(fromItem(it)))if(fields[key])fields[key].value=val;
  }
  refresh();
 };
 controls.addEventListener('input',e=>{if(![decor,search,group,target].includes(e.target))refresh()});
 head.append(make('div','Угловой шкаф · Blum','an-heading'),action('Закрыть',()=>form.close()));
 body.append(controls,preview);foot.append(status,save,download,apply);
 form.append(head,make('p','Добавьте шкаф для расчёта деталей, присадки, раскроя и сметы. «Сохранить в проекте» запоминает подбор. Отдельно можно выгрузить пару из боковины и фасада.'),body,foot);
 form.onclose=()=>{css.remove();form.remove()};app.uiAbort?.signal.addEventListener('abort',()=>form.close(),{once:true});
 document.body.append(form);refresh();form.showModal();
}
