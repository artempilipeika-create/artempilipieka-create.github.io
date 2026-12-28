// Dimensions in mm. Entered arm positions belong only to this preview.
// No manufacturer curve, hardware selection or machining is inferred.
const rad=Math.PI/180;
const profiles=new WeakMap();
export function parseLiftPath(text){
 const lines=text.trim().split(/\r?\n/);
 if(lines.length<2||lines.length>40)throw Error('Введите от 2 до 40 положений, начиная с закрытого фасада.');
 return lines.map((row,i)=>{
  const raw=row.trim().replaceAll(',','.').split(/\s+/);
  const a=raw.map(Number);
  if(raw.length!==3||raw.some(token=>!/^[-+]?\d+(?:\.\d+)?$/.test(token))||
     a.some(v=>Math.abs(v)>5000)||a[2]<0||a[2]>180||i===0&&a.some(v=>v!==0))
   throw Error('Строка '+(i+1)+' · укажите смещение вперёд и вверх в мм и угол от 0 до 180°. Первая строка — 0 0 0.');
  return a;
 });
}
// For a point moving as p + d*t + u*cos(a+b*t) + v*sin(a+b*t),
// extrema lie at the endpoints or at a zero of the derivative.
function extrema(p,d,u,v,a,b){
 const pos=t=>p+d*t+u*Math.cos(a+b*t)+v*Math.sin(a+b*t);
 const values=[pos(0),pos(1)],amp=b*Math.hypot(u,v);
 if(amp&&Math.abs(d)<=Math.abs(amp)){
  const phi=Math.atan2(u,v),peak=Math.acos(-d/amp);
  for(const sign of [-1,1])for(const k of [-1,0,1]){
   const t=(sign*peak-phi-a+k*Math.PI*2)/b;
   if(t>0&&t<1)values.push(pos(t));
  }
 }
 return [Math.min(...values),Math.max(...values)];
}
export function liftPath(path,H,T,down=false){
 if(![H,T].every(v=>Number.isFinite(v)&&v>0&&v<=6000))throw Error('Не найдены габариты полотна.');
 const sign=down?-1:1,base=down?0:H,points=[[0,0],[T,0],[T,H],[0,H]];
 let bottom=0,top=H,forward=T,rear=0;
 for(let i=1;i<path.length;i++){
  const [x,y,a]=path[i-1],[X,Y,A]=path[i],b=(A-a)*rad;
  for(const [w,h] of points){
   const [l,r]=extrema(x,X-x,w,h,a*rad,b);
   const [lo,hi]=extrema(y+base,Y-y,-sign*h,sign*w,a*rad,b);
   top=Math.max(top,hi);bottom=Math.min(bottom,lo);forward=Math.max(forward,r);rear=Math.min(rear,l);
  }
 }
 function at(progress){
  const n=Math.max(0,Math.min(1,progress))*(path.length-1);
  const i=Math.min(path.length-2,Math.floor(n));
  const [x,y,angle]=path[i].map((v,j)=>v+(path[i+1][j]-v)*(n-i)),s=Math.sin(angle*rad),c=Math.cos(angle*rad);
  return {angle,points:points.map(([w,h])=>[x+w*c+h*s,y+base+sign*(w*s-h*c)])};
 }
 return {at,top,bottom,forward,rear,above:top-H,below:Math.max(0,-bottom),reach:forward-T};
}
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const number=n=>String(Math.round(n*100)/100).replace('.',',');
export function liftPathDialog(item,room){
 if(!item||!Number.isFinite(room?.height))return;
 const H=item.height,T=item.depth,Y=item.elevation_mm??0,ceiling=room.height-Y;
 const dialog=el('dialog'),head=el('div'),close=el('button','Закрыть');
 dialog.className='mf-exchange mf-incline';head.className='mf-ex-row';
 head.append(el('h2','Проверка хода по паспорту'),close);
 close.type='button';close.onclick=()=>dialog.close();
 const saved=profiles.get(item);
 const method=el('select'),article=el('input'),raw=el('textarea'),rules=el('p'),space=el('input');
 const inputs=el('div');inputs.className='mf-sloped-fields';
 method.add(new Option('Подъёмник Blum AVENTOS','aventos'));
 method.add(new Option('Другой подъёмник','up'));method.add(new Option('Открывание вниз','down'));
 method.value=saved?.method??'aventos';
 article.maxLength=80;article.value=saved?.article??'';article.placeholder='Из паспорта';
 space.type='number';space.min=0;space.max=20000;space.step='any';space.placeholder='Если известен';space.value=saved?.space??'';
 raw.rows=4;raw.maxLength=2500;raw.spellcheck=false;raw.value=saved?.data??'0 0 0\n';
 for(const [label,control] of [['Механизм',method],['Артикул',article],['Свободно спереди, мм',space]]){
  const field=el('label',label);control.setAttribute('aria-label',label);field.append(control);inputs.append(field);
 }
 raw.setAttribute('aria-label','Положения фасада по паспорту');
 const canvas=el('canvas'),result=el('p'),range=el('input'),pose=el('label'),save=el('button','Запомнить примерку');
 canvas.width=1050;canvas.height=450;canvas.setAttribute('aria-label','Вид сбоку и положения фасада');
 range.type='range';range.min='0';range.max='100';range.value='100';range.setAttribute('aria-label','Ход фасада');
 result.setAttribute('role','status');save.type='button';
 const note=el('small','Одна жёсткая створка. Между точками смещения и угол изменяются равномерно. Проверка учитывает только пол, горизонтальный потолок и введённое место спереди. Складные полотна, рычаги, ручки и соседние детали проверьте отдельно. Проект, фурнитура и присадка остаются прежними.');
 const savedText=el('p');
 dialog.append(head,el('p',item.name+' · высота '+number(H)+' мм · толщина '+number(T)+' мм'),inputs,rules,raw,canvas,pose,range,result,save,savedText,note);
 function update(){
  const down=method.value==='down';
  rules.textContent='Из паспорта выбранного механизма внесите положения '+(down?'нижнего':'верхнего')+' угла тыльной пласти. В строке три числа через пробел. Смещение вперёд и вверх от закрытого положения в мм, затем угол открытия от вертикали в градусах. Первое положение 0 0 0.';
  result.textContent='';savedText.textContent='';save.disabled=true;
  try{
   if(!space.validity.valid)throw Error('Проверьте свободное место перед фасадом.');
   const rows=parseLiftPath(raw.value),plan=liftPath(rows,H,T,down);
   const limit=space.value===''?null:space.valueAsNumber,warning=[];
   if(plan.top>ceiling+1e-6)warning.push('Выше потолка на '+number(plan.top-ceiling)+' мм.');
   if(plan.bottom+Y<-1e-6)warning.push('Ниже пола на '+number(-plan.bottom-Y)+' мм.');
   if(limit!=null&&plan.reach>limit+1e-6)warning.push('Спереди не хватает '+number(plan.reach-limit)+' мм.');
   if(plan.rear<-.01)warning.push('Уход внутрь корпуса на '+number(-plan.rear)+' мм. Проверьте наполнение.');
   result.textContent='За весь ход нужно места от закрытого фасада, мм · сверху '+number(plan.above)+', снизу '+number(plan.below)+', спереди '+number(plan.reach)+'. '+warning.join(' ');
   const ctx=canvas.getContext('2d'),scale=Math.min(715/(plan.forward-plan.rear),350/(plan.top-plan.bottom));
   const x0=525-(plan.forward+plan.rear)*scale/2,y0=225+(plan.top+plan.bottom)*scale/2;
   ctx.fillStyle='#f3f6f1';ctx.fillRect(0,0,1050,450);
   function draw(p,color,thick){
    ctx.beginPath();
    for(const [x,y] of p)ctx.lineTo(x0+x*scale,y0-y*scale);
    ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.stroke();
   }
   for(let i=0;i<rows.length;i++)draw(plan.at(i/(rows.length-1)).points,'#a5bcae',2);
   draw(plan.at(0).points,'#577466',3);
   const current=plan.at(Number(range.value)/100);
   draw(current.points,'#1a5d48',5);
   const a=plan.rear-90/scale,b=plan.forward+90/scale;
   if(ceiling<plan.top+35/scale)draw([[a,ceiling],[b,ceiling]],'#b45624',3);
   if(Y<plan.below+35/scale)draw([[a,-Y],[b,-Y]],'#b45624',3);
   if(limit!=null&&limit<plan.reach+35/scale)draw([[T+limit,plan.bottom],[T+limit,plan.top]],'#b45624',3);
   pose.textContent='Вид сбоку · '+range.value+'% хода · '+number(current.angle)+'°. Зелёным показан фасад, оранжевым — границы свободного места.';
   result.dataset.clear=String(!warning.length);
   canvas.hidden=range.hidden=pose.hidden=false;save.disabled=false;
  }catch(e){delete result.dataset.clear;canvas.hidden=range.hidden=pose.hidden=true;result.textContent=e.message;}
 }
 save.onclick=()=>{
  update();if(save.disabled)return;
  profiles.set(item,{method:method.value,article:article.value,space:space.value,data:raw.value});
  savedText.textContent='Примерка сохранена для этой створки до её замены или закрытия проекта.';
 };
 for(const control of [method,space,raw,range,article])control.oninput=update;
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();update();
}
