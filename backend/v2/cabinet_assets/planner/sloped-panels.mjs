import {blankItem,validateBlank} from './blanks-model.mjs';

export const slopeDefaults={width:1200,depth:580,low:1450,high:2300,offset:50,rear:0,clearance:30,columns:2,shelves:2,axis:'across',doors:true};
const round=x=>Math.round(x*10)/10;
const fmt=x=>String(round(x)).replace('.',',');
export function slopedPanels(draft,room,materialId,makeId=()=>crypto.randomUUID()){
 const {width:w,depth:d,high,low,offset,rear,clearance,columns,shelves,axis,doors}=draft;
 if(![w,d,high,low,offset,rear,clearance,columns,shelves].every(Number.isInteger)||
   w<400||w>2760||d<200||d>1200||columns<1||columns>8||shelves<0||shelves>12||
   Math.min(low,high)-clearance<400||Math.max(low,high)-clearance>Math.min(room.height,2780)||
   offset<0||rear<0||clearance<0||w+offset>room.width||d+rear>room.depth||!['across','along'].includes(axis)){
   throw Error('Проверьте габариты, высоты, зазоры и место в комнате. Все размеры задаются в целых мм.');
 }
 const transverse=axis==='across';
 const height=pos=>low-clearance+(high-low)*pos/(transverse?w:d);
 const maxHeight=Math.max(high,low)-clearance,depth=d-(doors?20:0),t=18;
 const parts=[],openings=[];
 const X=offset-room.width/2,Z=rear-room.depth/2;
 function panel(name,axis,length,partWidth,x,y,z,edges,drop=0){
  const h=round(Math.abs(drop));
  const op=h?{kind:'slope',fromX:drop<0,fromY:true,x:0,y:0,w:partWidth,h,bands:{slope:1}}:null;
  const item=blankItem({item_id:makeId(),name:'Под скос · '+name,axis,length,partWidth,thickness:t,edges,
   x:x+X,z:z+Z,elevation:y,body_variant_id:materialId,...(op?{blank_cutouts:[op]}:{})});
  item.production_note='Встроенный шкаф без крыши. Подрезка и крепление по месту. Присадку согласовать в цехе.'+
   (op?' Снять верхний угол '+(op.fromX?'X1':'X0')+', перепад '+fmt(h)+' мм.':'');
  const error=validateBlank(item,room);
  if(error)throw Error(name+' · '+error);
  parts.push(item);return item;
 }
 const inner=w-t*(columns+1);
 if(inner<columns*120)throw Error('Для выбранного числа секций оставьте не менее 120 мм в свету.');
 const sides=Array.from({length:columns+1},(_,i)=>i*t+Math.floor(i*inner/columns));
 for(const [i,x] of sides.entries()){
  const y=i===0||i===columns?0:t;
  const a=height(transverse?x:0),b=height(transverse?x+t:depth);
  const top=Math.floor(transverse?Math.min(a,b):Math.max(a,b));
  panel(!i?'Левая стойка':i===columns?'Правая стойка':'Перегородка '+i,'side',
    top-y,depth,x+t/2,y,depth/2,'1000',transverse?0:b-a);
 }
 panel('Дно','horizontal',w-2*t,depth,w/2,0,depth/2,'1000');
 for(let i=0;i<columns;i++){
  const left=sides[i]+t,right=sides[i+1],span=right-left;
  const ceiling=Math.floor(Math.min(height(transverse?left:0),height(transverse?right:depth)));
  const rail=ceiling-120;
  const free=rail-t;
  if(free-t*shelves<(shelves+1)*70)throw Error('Недостаточно места для полок в секции '+(i+1)+'.');
  panel('Заднее ребро '+(i+1),'back',span,100,(left+right)/2,rail,t/2,'1100');
  const levels=[];
  for(let j=1;j<=shelves;j++){
   const y=t+Math.floor(j*(free+t)/(shelves+1))-t;
   panel('Полка '+(i+1)+'.'+j,'horizontal',span-2,depth-5,(left+right)/2,y,(depth-5)/2,'1111');
   levels.push(y);
  }
  openings.push({left,right,levels,ceiling});
  if(doors){
   const start=i?left-t/2+1.5:1.5,end=i+1===columns?w-1.5:right+t/2-1.5;
   const a=height(transverse?start:depth+2),b=height(transverse?end:d);
   const top=Math.floor(transverse?Math.max(a,b):Math.min(a,b));
   panel('Фасад '+(i+1),'front',top-6,end-start,(start+end)/2,3,d-t/2,'1111',transverse?b-a:0);
  }
 }
 return {items:parts,openings,maxHeight,height};
}

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const field=(type,title)=>Object.assign(el('input'),{type,title});
export function openSloped(app){
 const a=app.adapter,room=a.room;
 if(!app.interaction.editable())return;
 const dialog=el('dialog');dialog.className='mf-exchange mf-incline';
 const header=el('div');header.className='mf-ex-row';
 const close=el('button','Закрыть');close.onclick=()=>dialog.close();
 header.append(el('h2','Шкаф под скос'),close);
 const selectors=el('div');selectors.className='mf-sloped-fields';
 const draft={...slopeDefaults,high:Math.min(room.height,2300),width:Math.min(room.width-50,1200)};
 const axis=el('select');axis.setAttribute('aria-label','Перепад потолка');
 axis.add(new Option('Слева направо','across'));axis.add(new Option('От стены к фасаду','along'));
 const aLabel=el('label','Перепад потолка');aLabel.append(axis);selectors.append(aLabel);
 const inputs={},labels={};
 for(const [key,title] of Object.entries({width:'Ширина',depth:'Глубина с фасадом',low:'Высота слева',high:'Высота справа',
  clearance:'Зазор до потолка',offset:'От левой стены',rear:'От задней стены',columns:'Секции',shelves:'Полок в секции'})){
  const label=el('label'),caption=el('span',title),node=field('number',title);
  node.value=String(draft[key]);node.step='1';node.min='0';inputs[key]=node;labels[key]=caption;label.append(caption,node);selectors.append(label);
 }
 const doors=field('checkbox','Фасады');doors.checked=true;
 const dl=el('label');dl.append(doors,' Фасады');
 const stage=el('canvas');stage.width=1100;stage.height=465;
 stage.setAttribute('aria-label','Профиль скоса и высоты по замеру');
 const status=el('p');status.setAttribute('role','status');
 const info=el('p'),ok=el('button','Добавить детали в проект');
 const actions=el('div');actions.className='mf-ex-row';actions.append(ok,dl);
 dialog.append(header,el('p','Встроенный шкаф без крыши у задней стены. Высоты по крайним точкам замера указываются от пола, все размеры в мм. Детали из плиты 18 мм можно редактировать отдельно.'),selectors,stage,info,
  el('small','Стойки, полки, рёбра и фасады создаются отдельными заготовками. Присадку, крепёж и открывание нужно согласовать в цехе. При сквозных вырезах передача в БАЗИС приостановлена.'),status,actions);
 const draw=()=>{
  draft.axis=axis.value;draft.doors=doors.checked;
  const front=axis.value==='across';
  labels.low.textContent=front?'Высота слева':'Высота сзади';
  labels.high.textContent=front?'Высота справа':'Высота спереди';
  labels.depth.textContent=doors.checked?'Глубина с фасадом':'Глубина корпуса';
  const c=stage.getContext('2d');c.fillStyle='#f3f6f1';c.fillRect(0,0,1100,465);
  status.textContent='';info.textContent='';ok.disabled=true;
  try{
   for(const [k,v] of Object.entries(inputs))draft[k]=v.valueAsNumber;
   const preferred=a.selected?.blank_thickness_mm===18?a.selected.body_variant_id:null;
   const material=preferred||globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.body_variant_id;
   const plan=slopedPanels(draft,room,material);
   const w=front?draft.width:draft.depth,scale=Math.min(680/w,340/Math.max(draft.high,draft.low)),x=550-w*scale/2;
   const point=(u,v)=>[x+u*scale,409-v*scale];
   const line=(u,v,r,s,color='#265746',l=4)=>{
    c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(...point(u,v));c.lineTo(...point(r,s));c.stroke();
   };
   const low=plan.height(0),high=plan.height(w);
   line(0,0,w,0);line(0,0,0,low);line(w,0,w,high);line(0,low,w,high);
   line(0,draft.low,w,draft.high,'#b76022',3);
   for(const bay of plan.openings){
    if(front)line(bay.left,0,bay.left,plan.height(bay.left));
    for(const y of bay.levels)line(front?bay.left:0,y,front?bay.right:w,y,'#689784',3);
    if(!front)break;
   }
   c.font='bold 24px Arial';c.fillStyle='#204839';c.textAlign='center';
   c.fillText(front?'Вид спереди':'Вид сбоку',550,33);c.fillText(String(w)+' мм',550,445);
   c.fillText(fmt(low)+' мм',x-89,409-low*scale/2);c.fillText(fmt(high)+' мм',1100-x+89,409-high*scale/2);
   info.textContent='Перепад '+Math.abs(high-low)+' мм · угол '+fmt(Math.atan(Math.abs(high-low)/w)*180/Math.PI)+'° · деталей '+plan.items.length+' · оранжевым показан замер потолка.';
   if(a.items.length+plan.items.length>100)throw Error('В проекте недостаточно места для всего комплекта деталей.');
   const next=[...a.items,...plan.items];
   for(const item of plan.items){const error=a.validate(item,next);if(error)throw Error(item.name+' · '+error);}
   ok.disabled=false;return plan;
  }catch(e){status.textContent=e.message;}
 };
 selectors.oninput=draw;doors.onchange=draw;
 ok.onclick=()=>{
  if(!app.interaction.editable())return;
  const next=draw();if(!next)return;
  if(app.interaction.change('Шкаф под скос',()=>{
   a.state.items=[...a.items,...next.items.map(it=>a.persistent(it))];a.select(next.items[0].item_id);a.notify();
  }))dialog.close();
 };
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();draw();
}
