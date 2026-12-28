import {blankItem,validateBlank} from './blanks-model.mjs';

export const slopeDefaults={width:1200,depth:580,low:1450,high:2300,offset:50,rear:0,clearance:30,columns:2,shelves:2,axis:'across',doors:true};
const round=x=>Math.round(x*10)/10;
const fmt=x=>String(round(x)).replace('.',',');
// Read the clipped wall measurement without extrapolating past either surveyed end.
export function measuredProfile(room,offset,width){
 const shots=room.measurements?.walls?.find(w=>w.wall==='a')?.levels;
 if(!room.measurements?.confirmation||!shots||shots.length<2)
  throw Error('Подтвердите замер стены A с двумя или более отметками пола и потолка.');
 const points=[...shots].sort((a,b)=>a.offset_mm-b.offset_mm);
 const end=offset+width;
 if(offset<points[0].offset_mm||end>points.at(-1).offset_mm)
  throw Error('Замер стены A не охватывает ширину шкафа. Проверьте отступ и крайние точки.');
 const at=x=>{
  const i=points.findIndex(p=>p.offset_mm>=x),b=points[i],a=points[Math.max(0,i-1)];
  const t=a===b?0:(x-a.offset_mm)/(b.offset_mm-a.offset_mm);
  return {x:x-offset,height:Math.floor(room.height+(a.ceiling_delta_mm+(b.ceiling_delta_mm-a.ceiling_delta_mm)*t)),
   floor:Math.ceil(a.floor_delta_mm+(b.floor_delta_mm-a.floor_delta_mm)*t)};
 };
 const clipped=[at(offset),...points.filter(p=>offset<p.offset_mm&&p.offset_mm<end).map(p=>at(p.offset_mm)),at(end)];
 const rise=Math.max(0,...clipped.map(p=>p.floor));
 return {rise,profile:clipped.map(({x,height})=>({x,height:Math.min(height,room.height)-rise}))};
}

export function parseProfile(value){
 const rows=value.trim().split(/\n/);
 if(rows.length<2||rows.length>9)throw Error('Для профиля нужно от 2 до 9 точек. В каждой строке задайте координату и высоту.');
 return rows.map((row,i)=>{
  const match=/^\s*(\d+)\s+(\d+)\s*$/.exec(row);
  if(!match)throw Error('Строка '+(i+1)+' · введите два целых числа через пробел.');
  return {x:Number(match[1]),height:Number(match[2])};
 });
}

export function slopedPanels(draft,room,materialId,makeId=()=>crypto.randomUUID()){
 const {width:w,depth:d,high,low,offset,rear,clearance,shelves,axis,doors,steps=false}=draft;
 if(![w,d,offset,rear,clearance,shelves].every(Number.isInteger)||
   w<400||w>2760||d<200||d>1200||shelves<0||shelves>12||
   offset<0||rear<0||clearance<0||w+offset>room.width||d+rear>room.depth||!['across','along'].includes(axis)){
   throw Error('Проверьте габариты, высоты, зазоры и место в комнате. Все размеры задаются в целых мм.');
 }
 const transverse=axis==='across';
 const span=transverse?w:d;
 const crown=!!draft.depthProfile,frontCrown=!!draft.frontProfile;
 if(!transverse&&(draft.measured||draft.profile||steps||frontCrown)||transverse&&crown||
    frontCrown&&(draft.measured||draft.profile||steps))
  throw Error('Проверьте выбранное направление скоса и профиль.');
 const {profile,rise}=draft.measured?measuredProfile(room,offset,w):
  {profile:draft.depthProfile??draft.frontProfile??draft.profile??[{x:0,height:low},{x:span,height:high}],rise:0};
 const custom=!!(draft.profile||draft.measured);
 const columns=custom?profile.length-1:draft.columns;
 if(!Number.isInteger(columns)||columns<1||columns>8||profile[0]?.x!==0||profile.at(-1)?.x!==span||
    profile.some(({x,height},i)=>!Number.isInteger(x)||!Number.isInteger(height)||i&&x<=profile[i-1].x||
      height-clearance<400||height-clearance>Math.min(room.height-rise,2780)))
  throw Error('Проверьте высоты, число секций и порядок точек от 0 до '+span+' мм. Допускается от 1 до 8 секций.');
 const height=pos=>{
  const i=profile.findIndex(p=>p.x>=pos);
  if(i<0||pos<0)throw Error('Точка за пределами замера.');
  if(!i)return profile[0].height-clearance;
  const a=profile[i-1],b=profile[i];
  return a.height-clearance+(b.height-a.height)*(pos-a.x)/(b.x-a.x);
 };
 const maxHeight=Math.max(...profile.map(p=>p.height))-clearance,depth=d-(doors?20:0),t=18;
 if(crown||frontCrown){
  if(profile.length!==4||profile[1].height!==profile[2].height||
    profile[1].height<Math.max(profile[0].height,profile[3].height)||crown&&profile[2].x>depth)
   throw Error('Укажите четыре точки. Две средние точки на одной высоте задают горизонтальную часть над корпусом.');
 }
 function clippedTop(start,end){
  const left=Math.max(start,Math.min(end,profile[1].x)),right=Math.min(end,Math.max(start,profile[2].x));
  const top=Math.max(height(left),height(right)),cuts=[];
  for(const [fromX,width,drop] of [[false,left-start,top-height(start)],[true,end-right,top-height(end)]]){
   if(drop>1e-7&&width>0)cuts.push({kind:'slope',fromX,fromY:true,x:0,y:0,w:width,h:Math.ceil(drop*10-1e-7)/10,bands:{slope:1}});
  }
  return {top:Math.floor(top),cuts};
 }
 const parts=[],openings=[];
 const X=offset-room.width/2,Z=rear-room.depth/2;
 function panel(name,axis,length,partWidth,x,y,z,edges,drop=0,trim=null){
  const h=round(Math.abs(drop));
  const op=h?{kind:'slope',fromX:drop<0,fromY:true,x:0,y:0,w:partWidth,h,bands:{slope:1}}:null;
  const cuts=trim??(op?[op]:[]);
  const item=blankItem({item_id:makeId(),name:'Под скос · '+name,axis,length,partWidth,thickness:t,edges,
   x:x+X,z:z+Z,elevation:y+rise,body_variant_id:materialId,...(cuts.length?{blank_cutouts:cuts}:{})});
  item.production_note=(steps?'Ступенчатый шкаф. ':'Встроенный шкаф без крыши. ')+
   (rise?'Выровнять основание до отметки '+rise+' мм. ':'')+'Подрезка и крепление по месту. Присадку согласовать в цехе.'+
   (trim?cuts.map(c=>' Снять верхний угол '+(c.fromX?'X1':'X0')+' · '+fmt(c.w)+' × '+fmt(c.h)+' мм.').join(''):
    op?' Снять верхний угол '+(op.fromX?'X1':'X0')+', перепад '+fmt(h)+' мм.':'');
  const error=validateBlank(item,room);
  if(error)throw Error(name+' · '+error);
  parts.push(item);return item;
 }
 const inner=w-t*(columns+1);
 if(inner<columns*120)throw Error('Для выбранного числа секций оставьте не менее 120 мм в свету.');
 // The regular measured profile keeps its posts on the breaks. A flat summit
 // permits two separate corner cuts on one leaf without an extra post.
 const sides=Array.from({length:columns+1},(_,i)=>custom&&i&&i<columns?profile[i].x-t/2:i*t+Math.floor(i*inner/columns));
 if(sides.some((x,i)=>i&&x-sides[i-1]-t<120))throw Error('Сместите точки перелома, чтобы в каждой секции осталось не менее 120 мм в свету.');
 const limit=(l,r)=>Math.floor(Math.min(height(l),height(r),...profile.filter(p=>p.x>l&&p.x<r).map(p=>p.height-clearance)));
 const stepsAt=steps?sides.slice(1).map((x,i)=>limit(sides[i],x+t)):[];
 for(const [i,x] of sides.entries()){
  const y=i===0||i===columns?0:t;
  const a=height(transverse?x:0),b=height(transverse?x+t:depth);
  const top=steps?Math.max(stepsAt[i-1]??0,stepsAt[i]??0):transverse?limit(x,x+t):crown?maxHeight:Math.floor(Math.max(a,b));
  panel(!i?'Левая стойка':i===columns?'Правая стойка':'Перегородка '+i,'side',
    top-y,depth,x+t/2,y,depth/2,'1000',transverse||crown?0:b-a,crown?clippedTop(0,depth).cuts:null);
 }
 panel('Дно','horizontal',w-2*t,depth,w/2,0,depth/2,'1000');
 for(let i=0;i<columns;i++){
  const left=sides[i]+t,right=sides[i+1],span=right-left;
  // The rib and shelves bear on the full posts, not on the roof line at
  // the inside of a stave. The low corner may be much lower on a steep slope.
  const ceiling=steps?stepsAt[i]:frontCrown?limit(sides[i],sides[i+1]+t):
   Math.floor(Math.min(height(transverse?left:0),height(transverse?right:depth)));
  const rail=ceiling-120;
  const free=rail-t;
  if(free-t*shelves<(shelves+1)*70)throw Error('Недостаточно места для полок в секции '+(i+1)+'.');
  panel('Заднее ребро '+(i+1),'back',span,100,(left+right)/2,rail,t/2,'1100');
  if(steps)panel('Крыша секции '+(i+1),'horizontal',span,depth,(left+right)/2,ceiling-t,depth/2,'1000');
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
   const cap=frontCrown?clippedTop(start,end):null;
   const top=cap?.top??(steps?ceiling:Math.floor(transverse?Math.max(a,b):Math.min(a,b)));
   panel('Фасад '+(i+1),'front',top-6,end-start,(start+end)/2,3,d-t/2,'1111',transverse&&!steps?b-a:0,cap?.cuts);
  }
 }
 return {items:parts,openings,maxHeight,height,profile,rise};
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
 axis.add(new Option('По точкам вручную','points'));axis.add(new Option('По замеру стены A','measured'));
 axis.add(new Option('Два скоса по глубине','depth-profile'));
 axis.add(new Option('Два скоса на фасадах','front-profile'));
 const aLabel=el('label','Перепад потолка');aLabel.append(axis);selectors.append(aLabel);
 const profileLabel=el('label','От левой стороны шкафа и высота от пола, мм. Каждая точка на отдельной строке. На переломах встанут перегородки.');
 const profileField=el('textarea');profileField.rows=4;profileField.setAttribute('aria-label','Точки скоса');
 profileLabel.append(profileField);
 const depthLabel=el('label','От заднего края шкафа и высота от пола, мм. Четыре строки от нуля до полной глубины. Две средние точки на одной высоте задают горизонтальную часть между скосами.');
 const depthField=el('textarea');depthField.rows=4;depthField.setAttribute('aria-label','Профиль по глубине');
 depthLabel.append(depthField);
 const faceLabel=el('label','От левой стороны шкафа и высота от пола, мм. Четыре строки от нуля до полной ширины. Две средние точки на одной высоте. Перегородки делят шкаф на выбранное число равных секций.');
 const faceField=el('textarea');faceField.rows=4;faceField.setAttribute('aria-label','Профиль фасадов');
 faceLabel.append(faceField);
 const inputs={},labels={};
 for(const [key,title] of Object.entries({width:'Ширина',depth:'Глубина с фасадом',low:'Высота слева',high:'Высота справа',
  clearance:'Зазор до потолка',offset:'От левой стены',rear:'От задней стены',columns:'Секции',shelves:'Полок в секции'})){
  const label=el('label'),caption=el('span',title),node=field('number',title);
  node.value=String(draft[key]);node.step='1';node.min='0';inputs[key]=node;labels[key]=caption;label.append(caption,node);selectors.append(label);
 }
 const doors=field('checkbox','Фасады');doors.checked=true;
 const dl=el('label');dl.append(doors,' Фасады');
 const steps=field('checkbox','Ступенями под лестницей'),stairs=el('label');
 stairs.append(steps,' Ступенями с крышами');
 const stage=el('canvas');stage.width=1100;stage.height=465;
 stage.setAttribute('aria-label','Профиль скоса и высоты по замеру');
 const status=el('p');status.setAttribute('role','status');
 const info=el('p'),ok=el('button','Добавить детали в проект');
 const actions=el('div');actions.className='mf-ex-row';actions.append(ok,dl,stairs);
 dialog.append(header,el('p','Встроенный шкаф у задней стены. Высоты указываются от пола, все размеры в мм. Детали из плиты 18 мм можно редактировать отдельно.'),selectors,profileLabel,depthLabel,faceLabel,stage,info,
  el('small','Стойки, полки, рёбра и фасады создаются отдельными заготовками. Присадку, крепёж и открывание нужно согласовать в цехе. При сквозных вырезах передача в БАЗИС приостановлена.'),status,actions);
 const draw=()=>{
  const crown=axis.value==='depth-profile',front=!crown&&axis.value!=='along',manual=axis.value==='points',custom=manual||axis.value==='measured';
  const frontCrown=axis.value==='front-profile',stepAllowed=front&&!frontCrown;
  faceLabel.hidden=!frontCrown;
  depthLabel.hidden=!crown;
  draft.axis=front?'across':'along';draft.doors=doors.checked;
  draft.measured=axis.value==='measured';draft.steps=stepAllowed&&steps.checked;
  stairs.hidden=!stepAllowed;steps.disabled=!stepAllowed;profileLabel.hidden=!manual;
  for(const key of ['low','high','columns']){
   const hidden=custom||(crown||frontCrown)&&key!=='columns';
   inputs[key].disabled=hidden;inputs[key].parentElement.hidden=hidden;
  }
  labels.low.textContent=front?'Высота слева':'Высота сзади';
  labels.high.textContent=front?'Высота справа':'Высота спереди';
  labels.depth.textContent=doors.checked?'Глубина с фасадом':'Глубина корпуса';
  const c=stage.getContext('2d');c.fillStyle='#f3f6f1';c.fillRect(0,0,1100,465);
  status.textContent='';info.textContent='';ok.disabled=true;
  try{
   for(const [k,v] of Object.entries(inputs))draft[k]=v.valueAsNumber;
   draft.profile=manual?parseProfile(profileField.value):null;
   draft.depthProfile=crown?parseProfile(depthField.value):null;
   draft.frontProfile=frontCrown?parseProfile(faceField.value):null;
   const preferred=a.selected?.blank_thickness_mm===18?a.selected.body_variant_id:null;
   const material=preferred||globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.body_variant_id;
   const plan=slopedPanels(draft,room,material);
   const w=front?draft.width:draft.depth,scale=Math.min(680/w,340/(plan.maxHeight+draft.clearance)),x=550-w*scale/2;
   const point=(u,v)=>[x+u*scale,409-v*scale];
   const line=(u,v,r,s,color='#265746',l=4)=>{
    c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(...point(u,v));c.lineTo(...point(r,s));c.stroke();
   };
   const low=plan.height(0),high=plan.height(w);
   line(0,0,w,0);
   line(0,0,0,draft.steps?plan.openings[0].ceiling:low);
   line(w,0,w,draft.steps?plan.openings.at(-1).ceiling:high);
   for(let i=1;i<plan.profile.length;i++){
    const a=plan.profile[i-1],b=plan.profile[i];
    if(!draft.steps)line(a.x,plan.height(a.x),b.x,plan.height(b.x));
    line(a.x,a.height,b.x,b.height,'#b76022',3);
   }
   for(const bay of plan.openings){
    if(draft.steps){
     line(bay.left,0,bay.left,bay.ceiling);line(bay.left,bay.ceiling,bay.right,bay.ceiling);
     line(bay.right,0,bay.right,bay.ceiling);
    }else if(front)line(bay.left,0,bay.left,plan.height(bay.left));
    for(const y of bay.levels)line(front?bay.left:0,y,front?bay.right:w,y,'#689784',3);
    if(!front)break;
   }
   c.font='bold 24px Arial';c.fillStyle='#204839';c.textAlign='center';
   c.fillText(front?'Вид спереди':'Вид сбоку',550,33);c.fillText(String(w)+' мм',550,445);
   c.fillText(fmt(low)+' мм',x-89,409-low*scale/2);c.fillText(fmt(high)+' мм',1100-x+89,409-high*scale/2);
   if(crown||frontCrown){
    const [u,v]=point((plan.profile[1].x+plan.profile[2].x)/2,plan.maxHeight);
    c.fillText(fmt(plan.maxHeight)+' мм',u,Math.max(62,v-15));
   }
   const slopes=plan.profile.slice(1).map((p,i)=>{
    const a=plan.profile[i];
    return fmt(Math.atan((p.height-a.height)/(p.x-a.x))*180/Math.PI)+'°';
   });
   info.textContent=(custom||crown||frontCrown?'Секций '+plan.openings.length+' · углы '+slopes.join(' / '):
    'Перепад '+Math.abs(high-low)+' мм · угол '+fmt(Math.atan(Math.abs(high-low)/w)*180/Math.PI)+'°')+
    ' · деталей '+plan.items.length+' · оранжевым показан замер потолка.'+
    (custom?' Точки по ширине и высоте, мм — '+plan.profile.map(p=>p.x+' × '+p.height).join(', ')+'.':'')+
    (crown&&plan.items[0].blank_cutouts?.length?' Размеры скосов стоек, мм · '+plan.items[0].blank_cutouts.map(op=>(op.fromX?'спереди ':'сзади ')+fmt(op.w)+' × '+fmt(op.h)).join(', ')+'.':'')+
    (frontCrown&&draft.doors?' Скосов на фасадах · '+plan.items.filter(i=>i.blank_axis==='front').reduce((n,i)=>n+(i.blank_cutouts?.length||0),0)+'.':'')+
    (draft.steps?' Крыши секций от основания, мм — '+plan.openings.map(o=>o.ceiling).join(', ')+'.':'')+
    (draft.measured?' Замер стены A применён по всей глубине. Проверьте высоту у фасада. Основание выровнять по отметке '+plan.rise+' мм.':'');
   if(a.items.length+plan.items.length>100)throw Error('В проекте недостаточно места для всего комплекта деталей.');
   const next=[...a.items,...plan.items];
   for(const item of plan.items){const error=a.validate(item,next);if(error)throw Error(item.name+' · '+error);}
   ok.disabled=false;return plan;
  }catch(e){status.textContent=e.message;}
 };
 selectors.oninput=()=>{
  if(axis.value==='front-profile'&&!faceField.value){
   const w=inputs.width.valueAsNumber,h=inputs.high.value,l=inputs.low.value;
   faceField.value='0 '+l+'\n'+Math.floor(w/3)+' '+h+'\n'+Math.floor(2*w/3)+' '+h+'\n'+w+' '+l;
  }
  if(axis.value==='depth-profile'&&!depthField.value){
   const d=inputs.depth.valueAsNumber,h=inputs.high.value,l=inputs.low.value;
   depthField.value='0 '+l+'\n'+Math.floor(d/3)+' '+h+'\n'+Math.floor(2*d/3)+' '+h+'\n'+d+' '+l;
  }
  if(axis.value==='points'&&!profileField.value){
   profileField.value='0 '+inputs.low.value+'\n'+inputs.width.value+' '+inputs.high.value;
  }
  draw();
 };
 faceField.oninput=draw;depthField.oninput=draw;profileField.oninput=draw;doors.onchange=draw;steps.onchange=draw;
 ok.onclick=()=>{
  if(!app.interaction.editable())return;
  const next=draw();if(!next)return;
  if(app.interaction.change('Шкаф под скос',()=>{
   a.state.items=[...a.items,...next.items.map(it=>a.persistent(it))];a.select(next.items[0].item_id);a.notify();
  }))dialog.close();
 };
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();draw();
}
