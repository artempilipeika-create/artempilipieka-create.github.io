import {localPoint,worldPoint} from './blank-bindings.mjs';
import {blankItem,validateBlank} from './blanks-model.mjs';
import {linkSegments,rowWardrobe} from './wardrobe-plinth-link.mjs';
import {rowStock,stockResult} from './wardrobe-row-stock.mjs';
import {sceneCapacity} from './kitchen-workshop.mjs';

const same=(a,b)=>Math.abs(a-b)<.001;
const idOf=it=>it?.assistant_carcass?.group_id;
const keyOf=it=>it.item_id.split(':').at(-1);

// Locate touching completed tops using the installed boards in the local
// coordinate system of the selected cabinet. Never replace a structural panel.
export function coverRun(items,selected){
 const id=idOf(selected),parts=new Map();
 for(const it of items){
  const key=idOf(it);
  if(!key||!['top','left','right'].includes(keyOf(it)))continue;
  if(!parts.has(key))parts.set(key,{});
  parts.get(key)[keyOf(it)]=it;
 }
 const candidates=[];
 for(const [key,{left,right,top}] of parts){
  const s=top?.assistant_carcass.spec;
  if(!top||!left||!right||!rowWardrobe(s)||s.dresser||s.surround?.upper||
     top.rotation!==selected.rotation||top.rotation!==left.rotation||top.rotation!==right.rotation||
     left.blank_axis!=='side'||right.blank_axis!=='side'||top.blank_axis!=='horizontal')continue;
  const rotation=top.rotation,a=localPoint(left,rotation),b=localPoint(right,rotation),c=localPoint(top,rotation);
  const lo=a.x-left.width/2,hi=b.x+right.width/2;
  const floor=Math.max(...[top,left,right].map(p=>p.elevation_mm+p.height));
  if(!same(floor,top.elevation_mm+top.height)||!same(hi-lo,s.width)||
     !same(c.x-top.width/2,lo+(s.topFit==='overlay'?0:left.width))||
     !same(c.x+top.width/2,hi-(s.topFit==='overlay'?0:right.width)))continue;
  candidates.push({id:key,lo,hi,floor,rotation,depth:top.depth,front:c.z+top.depth/2,top});
 }
 const base=candidates.find(p=>p.id===id);
 if(!base)throw Error('Выберите шкаф с крышей и двумя боковинами без антресоли.');
 const rows=candidates.filter(p=>same(base.floor,p.floor)&&same(base.front,p.front)&&same(base.depth,p.depth))
  .sort((a,b)=>a.lo-b.lo);
 let a=rows.indexOf(base),b=a;
 while(a>0&&same(rows[a-1].hi,rows[a].lo))a--;
 while(b<rows.length-1&&same(rows[b].hi,rows[b+1].lo))b++;
 if(a===b)throw Error('Поставьте вплотную второй шкаф с крышей на той же высоте, глубине и линии фасада.');
 return rows.slice(a,b+1);
}

// A cover is a new detached blank. Existing board IDs, drilling, photos,
// edge choices and assembly groups stay exactly as supplied by the editor.
export function commonCover(adapter,selected,options={}){
 const run=coverRun(adapter.items,selected),base=run.find(p=>p.id===idOf(selected));
 const {kind='worktop',grain='length',begin=0,end=run.length-1,front=0,left=0,right=0,
  height=120,material=base.top.body_variant_id,sheet=null,breaks=[],edges='1111'}=options;
 if(!['worktop','decor'].includes(kind)||!['width','length'].includes(grain)||
    !Number.isInteger(begin)||!Number.isInteger(end)||begin<0||end>=run.length||end<=begin||
    !run.slice(begin,end+1).includes(base))throw Error('Включите в участок выбранный шкаф и хотя бы один соседний.');
 if(![front,left,right,height].every(n=>Number.isInteger(n)&&n>=0&&n<=1200))
  throw Error('Размеры вылета и панели задаются в целых мм от 0 до 1200.');
 const source=run.find(p=>p.top.body_variant_id===material)?.top;
 if(!source||!material)throw Error('Выберите материал крыши одного из шкафов.');
 const stock=adapter.material?.(material),thickness=source.blank_thickness_mm;
 if(![16,18,25].includes(thickness)||source.blank_lamination)throw Error('Выберите одинарную плиту 16, 18 или 25 мм.');
 const horizontal=kind==='worktop',cross=horizontal?base.depth+front:height;
 const limit=rowStock(stock,grain,cross,thickness,sheet);
 const z=base.front+(horizontal?(front-base.depth)/2:front-thickness/2);
 const segments=run.slice(begin,end+1).map((p,i)=>({
  id:p.id,lo:p.lo-(i===0?left:0),hi:p.hi+(begin+i===end?right:0),floor:p.floor,rotation:p.rotation,
  left:0,right:0,cap:true,height:horizontal?thickness:height,thickness,z,material,pvc:edges,stock:limit,
 }));
 const plan=linkSegments(segments,limit.limit,true,new Set(breaks));
 const boards=plan.pieces.map(({lo,hi},i)=>{
  const name=(horizontal?'Общая столешница':'Общая декоративная панель')+(plan.pieces.length>1?' · участок '+(i+1):'');
  const board=blankItem({name,length:hi-lo,partWidth:cross,thickness,edges,body_variant_id:material,
   ...worldPoint({x:(lo+hi)/2,z},base.rotation),rotation:base.rotation,elevation:base.floor,
   axis:horizontal?'horizontal':'back',blank_grain:{axis:grain}});
  const error=validateBlank(board,adapter.room);
  if(error)throw Error(error);
  return board;
 });
 const next=[...adapter.items,...boards];
 if(!sceneCapacity(next))throw Error('В проекте недостаточно места для всех участков.');
 for(const board of boards){
  const error=adapter.validate(board,next);
  if(error)throw Error(board.name+' · '+error);
 }
 return {boards,plan,run};
}

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
export function coverControls(app){
 const a=app.adapter,box=el('details'),head=el('summary','Общая столешница или декоративная панель');
 box.append(head);
 let current;
 function draw(){
  box.replaceChildren(head);
  const selected=a.selected;
  if(!box.open||!selected)return;
  current=idOf(selected);
  let rows;
  try{rows=coverRun(a.items,selected);}catch(e){box.append(el('small',e.message));return;}
  box.append(el('small','Создаётся отдельная деталь поверх крыш. Корпуса сохраняются. После перемещения или изменения шкафов проверьте её размеры и положение. Крепление согласуйте отдельно.'));
  const fields={};
  const field=(key,title,node)=>{
   node.setAttribute('aria-label',title);
   const label=el('label',title);label.append(node);box.append(label);fields[key]=node;return label;
  };
  function choice(key,title,choices,value){
   const menu=el('select');
   for(const [code,name] of choices)menu.add(new Option(name,code));
   if(value!=null)menu.value=value;
   field(key,title,menu);
  }
  const numbers=rows.map(({top,lo,hi},i)=>[i,(i+1)+'. '+(top.assistant_carcass.name||'Шкаф')+' · '+(hi-lo)+' мм']);
  choice('kind','Общая деталь',[['worktop','Столешница'],['decor','Вертикальная панель над шкафами']]);
  choice('begin','От шкафа',numbers,0);choice('end','До шкафа',numbers,rows.length-1);
  const materials=new Map();
  for(const [i,p] of rows.entries()){
   const id=p.top.body_variant_id,stock=a.material(id);
   if(id&&!materials.has(id))materials.set(id,(stock?.name||'Крыша шкафа '+(i+1))+' · '+p.top.blank_thickness_mm+' мм');
  }
  choice('material','Материал крыш',[...materials],rows.find(p=>p.id===current).top.body_variant_id);
  choice('grain','Направление текстуры',[['length','По длине'],['width','Поперёк']]);
  choice('edges','Кромка',[['1111','Все торцы'],['1000','Передний торец'],['0000','Без кромки']]);
  for(const [k,title] of [['height','Высота панели, мм'],['front','Вылет вперёд, мм'],['left','Вылет слева, мм'],['right','Вылет справа, мм']])
   field(k,title,Object.assign(el('input'),{type:'number',step:1,min:0,max:1200,value:k==='height'?120:0}));
  const sheetBox=el('details');sheetBox.append(el('summary','Доступный лист и обрезка'));
  for(const [k,title] of [['length','Длина листа, мм'],['width','Ширина листа, мм'],['trim','Обрезка с каждой стороны, мм']]){
   const label=field(k,title,Object.assign(el('input'),{type:'number',step:1,min:k==='trim'?10:1,value:k==='trim'?10:''}));
   sheetBox.append(label);
  }
  box.append(sheetBox);
  const list=el('div'),result=el('div'),ok=Object.assign(el('button','Добавить в проект'),{type:'button'});
  result.setAttribute('role','status');box.append(list,result,ok);
  let breaks=[];
  const preview=()=>{
   result.replaceChildren();list.replaceChildren();ok.disabled=true;
   const o=Object.fromEntries(Object.entries(fields).map(([k,node])=>[k,node.type==='number'?node.valueAsNumber:node.value]));
   o.begin=Number(o.begin);o.end=Number(o.end);
   if(fields.length.value||fields.width.value||o.trim!==10)o.sheet={length:o.length,width:o.width,trim:o.trim};
   o.breaks=breaks;
   const decor=o.kind==='decor';
   fields.edges.options[1].text=decor?'Верхний и нижний торцы':'Передний торец';
   if(decor&&o.edges==='1000')o.edges='1100';
   fields.height.disabled=!decor;fields.height.parentElement.hidden=!decor;
   if(!decor)o.height=120;
   if(o.end>o.begin+1){
    list.append(el('small','Дополнительные стыки на стойках'));
    for(let i=o.begin;i<o.end;i++){
     const id=rows[i].id,label=el('label'),node=Object.assign(el('input'),{type:'checkbox',checked:breaks.includes(id)});
     node.onchange=()=>{breaks=node.checked?[...breaks,id]:breaks.filter(k=>k!==id);preview();};
     label.append(node,' После шкафа '+(i+1));list.append(label);
    }
   }
   try{
    const {boards,plan,run}=commonCover(a,selected,o);
    if(run.map(p=>p.id).join()!==rows.map(p=>p.id).join())throw Error('Ряд изменился. Откройте настройки заново.');
    result.append(el('p',boards.map(b=>b.blank_length_mm+' × '+b.blank_width_mm+' × '+b.blank_thickness_mm+' мм').join(' + ')));
    if(plan.pieces.length>1){
     const positions=plan.pieces.slice(0,-1).map(p=>p.hi-plan.pieces[0].lo);
     result.append(el('small','Стыки от левого края детали с вылетом, мм — '+positions.join(', ')+'.'));
    }
    stockResult(result,plan,next=>{breaks=next;preview();});
    ok.disabled=false;return boards;
   }catch(e){result.textContent=e.message;}
  };
  for(const [key,node] of Object.entries(fields))node.oninput=()=>{if(key==='begin'||key==='end')breaks=[];preview();};
  ok.onclick=()=>{
   if(!app.interaction.editable()||current!==idOf(a.selected))return;
   const boards=preview();if(!boards)return;
   if(app.interaction.change('Общая деталь ряда',()=>{
    a.state.items=[...a.items,...boards.map(b=>a.persistent(b))];a.select(boards[0].item_id);a.notify();
   }))box.open=false;
  };
  preview();
 }
 box.ontoggle=draw;
 return {box,sync(){if(current!==idOf(a.selected))box.open=false;}};
}
