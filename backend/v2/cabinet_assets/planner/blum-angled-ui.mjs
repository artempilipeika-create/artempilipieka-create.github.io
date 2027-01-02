import {angledKits,angleLabel,anglePlan,angledCode,frontLabel,frontNote,wedgeName} from './blum-angled.mjs';

const make=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text??'',className:cls??''});
const action=(text,onclick)=>Object.assign(make('button',text),{type:'button',onclick});
const number=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
function draw(plan){
 const {dir,depth,start,width,point,k,thickness}=plan,canvas=make('canvas');
 canvas.width=760;canvas.height=420;canvas.setAttribute('aria-label','Вид сверху. Боковина и фасад под углом '+k.angle+'°');
 const ctx=canvas.getContext('2d'),wall=[{x:0,z:-depth},{x:0,z:0},{x:-18*dir,z:-18*Math.tan((k.bevel||0)*Math.PI/180)},{x:-18*dir,z:-depth}];
 const panel=[point(start,0),point(start+width,0),point(start+width,thickness),point(start,thickness)],pts=[...wall,...panel];
 const bounds=axis=>{const c=pts.map(p=>p[axis]);return [Math.min(...c),Math.max(...c)]};
 const [l,r]=bounds('x'),[a,b]=bounds('z'),scale=Math.min(628/(r-l),304/(b-a));
 const pos=p=>[380+(p.x-(l+r)/2)*scale,210+(p.z-(a+b)/2)*scale];
 function path(p,color,fill){
  ctx.beginPath();for(const [i,v]of p.entries()){const [x,y]=pos(v);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
 }
 path(wall,'#345e51','#afd1c2');path(panel,thickness===6?'#296886':'#ac6322',thickness===6?'#a4deec':'#edb277');
 const joint=[{x:0,z:-k.axis},point(k.radius,0)];path(joint,'#21483f');
 for(const p of joint){ctx.beginPath();ctx.arc(...pos(p),6,0,Math.PI*2);ctx.fillStyle='#15382f';ctx.fill();}
 ctx.fillStyle='#16382e';ctx.font='600 25px system-ui';ctx.textAlign='center';
 ctx.fillText('Боковина '+depth+' мм',pos(wall[0])[0]+dir*115,Math.max(31,pos(wall[0])[1]-10));
 const [cx,cy]=pos(point(start+width*.65,18));
 ctx.fillStyle='#8c4517';ctx.fillText('Фасад '+number(width)+' мм',Math.min(615,Math.max(cx,145)),cy+45);
 return canvas;
}

export function showAngleKit(app,sku){
 const a=app.adapter,form=make('dialog');form.id='mf-angled-kit';form.setAttribute('aria-label','Угловая навеска Blum');
 const css=make('link');css.rel='stylesheet';css.href='/account/planner/blum-angled.css';document.head.append(css);
 const head=make('header'),body=make('div',null,'an-body'),foot=make('footer'),controls=make('section'),preview=make('section');
 const status=make('div',null,'an-status');status.setAttribute('role','status');
 const search=make('input');search.type='search';search.placeholder='Артикул петли, планки или клина';
 const initial={key:Object.keys(angledKits)[0],side:'left',span:350,height:720,depth:400,...a.state.blumAngle};
 if(sku)initial.key=Object.hasOwn(angledKits,sku)?sku:angledCode(sku)??initial.key;
 const fields={},materialList=new Map();
 for(const it of a.items){
  if(it.blank_thickness_mm!==18||it.blank_front_material||it.blank_front_frame||!it.body_variant_id)continue;
  const id=it.body_variant_id,mat=a.material?.(id);
  if(mat&&+mat.thickness!==18)continue;
  if(!materialList.has(id))materialList.set(id,mat?.name||it.name);
 }
 const add=(name,title,options,initialValue)=>{
  const lab=make('label',title),node=make(options?'select':'input');node.name=name;
  if(options)for(const [v,t] of options)node.append(new Option(t,v));
  else{node.type='number';node.step='1';node.inputMode='numeric';}
  const value=initial[name]??initialValue;
  if(!options||options.some(([k])=>k===value))node.value=value;
  fields[name]=node;lab.append(node);controls.append(lab);return node;
 };
 const find=make('label','Поиск по артикулу');find.append(search);controls.append(find);
 const sorted=Object.entries(angledKits).sort(([,a],[,b])=>a.angle-b.angle||a.high-b.high||a.axis-b.axis);
 const group=make('select'),groupLabel=make('label','Тип фасада');
 for(const [id,title] of [['','Все варианты'],['board','ЛДСП 18 мм'],['mini','ЛДСП 18 мм · MINI'],['glass','Стекло 6 мм · Ø26'],['mirror','Зеркало 6 мм · CRISTALLO']])group.append(new Option(title,id));
 groupLabel.append(group);controls.append(groupLabel);
 const kit=add('key','Петля · угол · планка · отступ',sorted.map(([v,k])=>[v,angleLabel(k)+' · №'+k.number]));
 add('side','Петли, вид спереди',[['left','Слева'],['right','Справа']]);
 add('span','Проекция до дальнего края, мм');
 add('height','Высота боковины, мм');add('depth','Глубина боковины, мм');
 const matOpts=[...materialList.entries()];
 for(const [role,label] of [['body','Боковина · ЛДСП 18 мм'],['face','Фасад · ЛДСП 18 мм']]){
  const it=a.items.find(p=>p.blank_axis===(role==='body'?'side':'front')&&materialList.has(p.body_variant_id));
  add(role,label,matOpts,it?.body_variant_id);
 }
 const read=()=>{
  const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.type==='number'?v.valueAsNumber:v.value]));
  if(['glass','mirror'].includes(angledKits[values.key]?.kind))values.face=values.body;
  return values;
 };
 const refresh=()=>{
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
   preview.append(id,draw(plan),info,make('small','Высота фасада учитывает два зазора по 1,5 мм. Ширина округляется вниз до 0,5 мм. Проверьте примыкание к соседнему модулю и ход двери в сборе.'));
   if(!value.body||!value.face)throw Error('Выберите в проекте материал 18 мм для корпуса и фасада. Доступен просмотр размеров.');
   save.disabled=download.disabled=false;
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
  for(const [id,k]of sorted)if((!group.value||group.value===(k.kind||'board'))&&[k.article,k.plate,k.wedge||'',k.kind==='mirror'?'70T4568C':'','H'+k.high].some(c=>c.includes(query)))kit.append(new Option(angleLabel(k)+' · №'+k.number,id));
  if(kit.options.length&&[...kit.options].some(o=>o.value===prev))kit.value=prev;
  refresh();
 };
 controls.addEventListener('input',refresh);
 head.append(make('div','Угловая навеска Blum','an-heading'),action('Закрыть',()=>form.close()));
 body.append(controls,preview);foot.append(status,save,download);
 form.append(head,make('p','Отдельная пара для БАЗИСа — боковина и фасад с петлями. В проекте сохраняется подбор. Выгрузка узла не меняет шкафы, раскрой и смету основного проекта.'),body,foot);
 form.onclose=()=>{css.remove();form.remove()};app.uiAbort?.signal.addEventListener('abort',()=>form.close(),{once:true});
 document.body.append(form);refresh();form.showModal();
}
