import {cabinetParts,wallFrame,installationBox,installationBoard,installWalls,installKinds,checkLift,nicheTrimFor,withSiteTrim} from './installation-layout.mjs';
import {measuredCeiling} from './module-installation.mjs';
import {nicheEnvelope,nichePlacement} from './room-niche.mjs';
import {cuttingSize} from './blanks-model.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const number=value=>Number(value.toFixed(3)).toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:3});
function button(parent,text,run){
 const control=Object.assign(el('button',text),{type:'button',onclick:run,className:'secondary'});
 parent.append(control);return control;
}
function numeric(parent,name,value,min,max,change){
 const label=el('label',name),input=Object.assign(el('input'),{type:'number',step:'1',min,max,value});
 input.setAttribute('aria-label',name);input.oninput=change;label.append(input);parent.append(label);return input;
}
function choices(parent,name,options,value,change){
 const label=el('label',name),input=el('select');
 for(const [key,text] of options)input.add(new Option(text,key));
 input.setAttribute('aria-label',name);input.value=value;input.onchange=change;
 label.append(input);parent.append(label);return input;
}

export function siteTrimControls(register,it,host){
 const area=el('details');area.dataset.siteTrim='';
 area.open=Boolean(it.blank_site_trim);
 const title=el('summary','Подрезать по месту'),info=el('p');
 area.append(title,el('small','Существующий размер остаётся в 3D после монтажа. Припуск добавляется к размеру заготовки в деталировке.'));
 const initial=it.blank_site_trim??{};
 const l=numeric(area,'Припуск по длине, мм',initial.length_mm??0,0,1000,preview);
 const w=numeric(area,'Припуск по ширине, мм',initial.width_mm??0,0,1000,preview);
 area.append(info);info.setAttribute('role','status');
 const {room,items}=register.app.adapter;
 const suggested=nicheTrimFor(it,items,room);
 if(suggested)button(area,'Взять перепад ниши · '+number(suggested)+' мм',()=>{l.value=suggested;preview();});
 const apply=(a,b)=>register.edit(a||b?'Припуск на подрезку':'Снять припуск',()=>{
  const current=register.app.adapter.items.find(p=>p.item_id===it.item_id);
  if(!current)throw Error('Деталь изменилась. Выберите её заново.');
  return [withSiteTrim(current,a,b)];
 });
 const commit=button(area,'Применить припуск',()=>apply(l.valueAsNumber,w.valueAsNumber));
 if(it.blank_site_trim)button(area,'Снять припуск',()=>apply(0,0));
 area.append(el('small','Перед изготовлением согласуйте сторону подрезки, кромку и присадку. С припуском экспорт БАЗИС приостановлен.'));
 function preview(){
  try{
   const next=withSiteTrim(it,l.valueAsNumber,w.valueAsNumber),stock=cuttingSize(next);
   commit.disabled=!next.blank_site_trim;
   info.textContent='Заготовка '+number(stock.length)+' × '+number(stock.width)+' мм · после монтажа '+
    number(it.blank_length_mm)+' × '+number(it.blank_width_mm)+' мм.';
   const m=register.app.adapter.material(it.body_variant_id);
   if(m?.length&&m?.width){
    const L=Number(m.length)-20,W=Number(m.width)-20;
    if((stock.length>L||stock.width>W)&&(m.rotation===false||m.grain==='length'||stock.width>L||stock.length>W))
     info.textContent+=' Проверьте формат листа с обрезкой по 10 мм.';
   }
  }catch(error){info.textContent=error.message;commit.disabled=true;}
 }
 host.append(area);preview();
}

function mountControls(app,host,selected){
 const {items,room}=app.adapter,parts=cabinetParts(items,selected);
 const box=installationBox(parts,room),rotation=selected.assistant_carcass?.position.rotation??selected.rotation??0;
 const kind=choices(host,'Монтажная деталь',Object.entries(installKinds),'strip',refresh);
 const wall=choices(host,'Стена помещения',installWalls.map(id=>{
  const f=wallFrame(id,room,box);
  return [id,'Стена '+id.toUpperCase()+' · '+number(f.gap)+' мм'];
 }),installWalls[rotation/90]??'a',reset);
 const axis=choices(host,'Направление детали',[['horizontal','Горизонтально'],['vertical','Вертикально']],'horizontal',reset);
 const inputs={};
 for(const [key,title,initial,min,max] of [
  ['length','Длина планки, мм',100,100,3000],['width','Ширина планки, мм',80,40,1200],
  ['thickness','Толщина планки, мм',18,10,40],['offset','От левого края изделия, мм',0,0,12000],
  ['rise','От низа изделия, мм',0,0,5000],['gap','От стены до планки, мм',0,0,12000]
 ])inputs[key]=numeric(host,title,initial,min,max,refresh);
 const result=el('p');result.setAttribute('role','status');host.append(result);
 function reset(){
  const f=wallFrame(wall.value,room,box),vertical=axis.value==='vertical';
  const w=Math.floor(f.hi-Math.ceil(f.lo*2)/2),h=Math.floor(f.high-Math.ceil(f.low));
  inputs.length.value=Math.max(100,Math.min(vertical?h:w,2780));
  inputs.width.value=Math.max(40,Math.min(vertical?w:h,80));
  for(const key of ['offset','rise','gap'])inputs[key].value=0;
  refresh();
 }
 function draft(){
  const options=Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.valueAsNumber]));
  const compatible=parts.find(p=>p.body_variant_id&&p.blank_thickness_mm===options.thickness&&!p.blank_front_material&&p.blank_axis==='side');
  const material=compatible?.body_variant_id??(options.thickness===18?globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.body_variant_id:null);
  return installationBoard(app.adapter.room,cabinetParts(app.adapter.items,selected),app.adapter.items,
    {...options,material,kind:kind.value,wall:wall.value,vertical:axis.value==='vertical'});
 }
 function refresh(){
  try{
   const panel=draft(),f=wallFrame(wall.value,room,box);
   const err=app.adapter.validate(panel);if(err)throw Error(err);
   result.textContent='Установка от пола '+number(panel.elevation_mm)+' мм. До изделия '+
     number(f.gap-panel.blank_thickness_mm-inputs.gap.valueAsNumber)+' мм.'+
     (!panel.body_variant_id?' Выберите плиту нужной толщины после добавления.':'');
   add.disabled=false;
  }catch(error){result.textContent=error.message;add.disabled=true;}
 }
 const add=button(host,'Добавить монтажную деталь',()=>{
  if(!app.interaction.editable())return;
  try{
   if(app.adapter.selected?.item_id!==selected.item_id)throw Error('Выберите изделие заново.');
   const panel=draft(),error=app.adapter.validate(panel);if(error)throw Error(error);
   if(app.interaction.change('Монтажная деталь',()=>app.adapter.insert(panel))){
    app.adapter.status('Добавлена отдельная деталь у стены '+wall.value.toUpperCase()+'. Сверьте материал и крепление.');
   }
  }catch(error){result.textContent=error.message;}
 });
 host.append(el('small','Вид со стороны помещения. Деталь остаётся у стены при перемещении шкафа. Материал, кромки и припуски меняются в деталировке. Крепление уточните при сборке.'));
 reset();
}

export function installationMenu(app){
 const box=el('details'),content=el('div');
 box.append(el('summary','Монтаж у стены и подъём'),content);
 let last=null;
 function render(){
  const it=app.adapter.selected;if(!box.open||!it)return;
  last=it;content.replaceChildren();
  const status=el('div');status.setAttribute('role','status');
  button(content,'Проверить подъём шкафа',()=>{
   try{
    const {items,room,selected}=app.adapter,parts=cabinetParts(items,selected);
    const wall=installWalls[((selected.assistant_carcass?.position.rotation??selected.rotation) || 0)/90];
    const volume=installationBox(parts,room);
    const niche=nichePlacement(room,wall,volume)?room.measurements.walls.find(row=>row.wall===wall).niche:null;
    const ceiling=Math.min(measuredCeiling(room,volume,wall,Infinity),niche?nicheEnvelope(niche).top:room.height);
    const {diagonal,headroom,run,problems}=checkLift(room,parts,items,wall,ceiling);
    status.replaceChildren(el('p','Нужно '+diagonal+' мм. Доступно по высоте '+headroom+' мм, в глубину '+run+' мм.'),
     el('p',problems.length?'Проверьте подъём · '+problems.join(' · '):'На расчётной траектории препятствий не найдено.'),
     el('small','Проверка по габариту с опорами. Шкаф лежит на спинке, верх у стены, нижний край скользит к стене. Рабочее место сборщика проверяется отдельно.'));
   }catch(error){status.textContent=error.message;}
  });
  content.append(status);
  mountControls(app,content,it);
 }
 box.ontoggle=render;
 return {box,sync(){if(box.open&&app.adapter.selected!==last)render();}};
}
