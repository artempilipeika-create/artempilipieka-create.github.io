import {frameInfo,framePlan} from './modus-frame.mjs';
import {handleFor} from './modus-handle.mjs';
import {optionsFor,selection,glass,colors} from './modus-options.mjs';
import {factoryAxes,factoryNote} from './modus-factory.mjs';
import {frameWorkshop} from './modus-workshop.mjs';
import {stockPlan,stockLength} from './modus-stock.mjs';

const mm=n=>Math.round(n*1000)/1000;
const fmt=n=>String(mm(n)).replace('.',',');
const size=(x,y)=>fmt(x)+' × '+fmt(y);
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
const ink='#142d39',blue='#1167ae',grey='#56717f',teal='#087764',amber='#9a5000';
const txt=(x,y,s,font=16,col=ink,weight=450,align='start')=>
 '<text x="'+x+'" y="'+y+'" font-size="'+font+'" font-weight="'+weight+'" text-anchor="'+align+'" fill="'+col+'">'+xml(s)+'</text>';
const line=(x,y,u,v,col=grey,width=1)=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+col+'" stroke-width="'+width+'"/>';
const rect=(x,y,w,h,fill='none',stroke='none',r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const dot=(x,y,r=4,c=blue)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const dim=(x,y,u,v,value)=>{
 const up=x===u,dx=up?5:0,dy=up?0:5;
 const a=(x+u)/2,b=(y+v)/2;
 return line(x,y,u,v)+line(x-dx,y-dy,x+dx,y+dy)+line(u-dx,v-dy,u+dx,v+dy)+
 '<g transform="translate('+a+' '+b+') rotate('+(up?-90:0)+')">'+txt(0,-7,value,15,ink,650,'middle')+'</g>';
};
const wrap=(s,max=62)=>{
 const lines=[''];
 for(const word of s.split(' ')){
  if((lines.at(-1)+' '+word).length>max)lines.push('');
  lines[lines.length-1]=(lines.at(-1)+' '+word).trim();
 }
 return lines;
};
const pieces=['Стойка слева','Стойка справа','Низ','Верх'];
export async function projectFrames(items){
 const {doorHinges}=await import('./wardrobe-hinges.mjs');
 const result=[],units=new Map();
 for(const it of items){
  const code=it.blank_front_frame;
  if(!frameInfo(code))continue;
  const hinges=doorHinges(it,items);
  if(!hinges.length)throw Error('Не удалось определить оси петель '+code+'. Проверьте проект.');
  const id=it.assistant_carcass.group_id;
  if(!units.has(id))units.set(id,units.size+1);
  result.push({code,width:it.width,height:it.height,right:hinges[0].door_side==='right',
   axes:hinges.map(p=>mm(p.position.y-it.elevation_mm)),handle:handleFor(it),
   options:optionsFor(it),unit:units.get(id)});
 }
 return result;
}

export function productionSheet(card,index=0){
 const {code,width:W,height:H,right,handle,axes}=card;
 const setting=selection(code,handle,card.options);
 const {finish,article}=setting;
 const plan=framePlan(code,W,H,right,null,handle);
 const {bars,rails,panes,def,angle}=plan;
 if(!Array.isArray(axes)||axes.length<plan.count||axes.length>5||axes.some((y,i)=>!Number.isFinite(y)||y<=0||y>=H||i&&y<=axes[i-1])||
   def.factory&&factoryAxes(def,H).join()!==axes.join())throw Error('Сверьте оси петель '+code+' с моделью.');
 const ops=frameWorkshop(code,def,W,H,right,axes,handle?.divs);
 const tag='Ф'+(index+1);
 const parts=[...bars,...rails].map((p,i)=>{
  const title=i<4?pieces[i]:p.sku==='MZS 01'?'Разделитель':'Накладка';
  const center=plan.handle&&i===(right?0:1)?handle?.center??H/2:undefined;
  return {id:tag+'.'+(i+1),n:i+1,name:title,sku:p.sku,length:p.length,finish,center,
   level:i<4?null:mm(p.y+9.65),angle:i<4?angle:90,offset:p.offset??0};
 });
 const glassParts=panes.map((p,i)=>({...p,name:glass[setting.glass[i]][0],id:'С'+(i+1)}));
 const accessories=[def.factory&&code!=='MF 70'?article+' · 1 компл. (2 шт.)':
   article+' × '+axes.length+(def.factory?' шт.':' · планка 175H3100 × '+axes.length)];
 if(def.bias)accessories.push('Саморез 3,5 × 30 мм · 6 шт.');
 else{
  accessories.push((def.factory?'Уголок '+def.factory:ops.fittings[0].sku)+' · 4 шт.');
  if(['MF 30','MF 50','MF 70'].includes(def.factory??def.rail.sku))accessories.push('Винт углового соединителя · 16 шт.');
  else accessories.push('Крепёж в комплекте соединителей');
 }
 if(def.factory==='MF 10')accessories.push('ЛДСП 160 × 80 × 18 · 2 усиления');
 if(handle?.divs)accessories.push('Крепление MZS · '+(2*handle.divs.length)+' шт.');
 if(plan.pull)accessories.push(plan.pull.sku+' · 80 мм · 1 шт.');
 if(!def.bias&&!['MZ 10','MZ 12'].includes(code)){
  const length=2*(plan.glass.height+plan.glass.width)+2*rails.filter(p=>p.sku==='MZS 01').reduce((n,p)=>n+p.length,0);
  accessories.push('Уплотнитель '+(['MZ 07','MZ 17'].includes(code)?'MZ 07/17':'MZ')+' · '+fmt(length)+' мм');
 }
 const notes=[];
 if(def.factory)notes.push(factoryNote(code,def));
 if(code==='MF 50')notes.push('MF 52 · обрезать по '+fmt((2650-H)/2)+' мм. Окна 58,2 мм с допуском +0,1. Между окнами 1684 мм.');
 if(['MZ 07','MZ 17'].includes(code))notes.push('Зона приклейки непрозрачная.');
 if(['MZ 10','MZ 12'].includes(code))notes.push('Полировать торцы стекла перед вклейкой.');
 if(plan.handle)notes.push('Центр хвата 250 мм на высоте '+fmt(handle?.center??H/2)+' мм от низа.');
 if(plan.pull)notes.push('Ручка на разделителе № '+handle.row+' снизу, от левой грани '+fmt(plan.pull.x)+' мм.');
 if(ops.bores.some(t=>t.reference))notes.push('Диаметр и зенковка расчётные. Сверить по головке винта.');
 return {tag,W,H,code,unit:card.unit,side:right?'Петли справа':'Петли слева',right,finish,article,
  axes,ops,plan,parts,glassParts,accessories,notes,selected:card.selected};
}

function page(title,caption,content,ref){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1470" height="1039" viewBox="0 0 1470 1039" role="img" aria-label="'+xml(title)+'" font-family="Arial, sans-serif">'+
 rect(0,0,1470,1039,'white')+rect(36,34,8,66,teal)+txt(62,64,title,31,ink,700)+txt(62,93,caption,18,grey)+
 txt(1432,67,ref,24,teal,700,'end')+line(36,118,1434,118,ink,2)+content+line(36,976,1434,976)+
 txt(36,1004,'MODUS    /    Размеры в мм    ·    Без масштаба    ·    Вид с лицевой стороны    ·    База в левом нижнем углу',15,grey)+
 txt(1434,1004,'A3',17,teal,700,'end')+'</svg>';
}
function table(x,y,w,title,rows,cols,step=31){
 let out=rect(x,y,w,34,'#e6f0ee')+txt(x+12,y+23,title,16,teal,700);
 rows.forEach((row,i)=>{
  const top=y+34+i*step;
  out+=line(x,top+step,x+w,top+step,'#d7e1e4');
  row.forEach((cell,j)=>{out+=txt(x+12+cols[j],top+step*.69,cell,i===0?14:16,i===0?grey:ink,i===0?650:450);});
 });
 return out;
}
// Enlarged detail uses the very same drilling centres as the station.
// On an offset stile the long point of the mitre is the local zero.
function cornerDetail(s){
 const left=s.ops.fittings[0],joint=s.ops.mills.find(m=>m.kind==='joint');
 const square=s.plan.angle===90;
 const title=square?'Торец нижней рейки · вид снизу':'Нижний левый угол · от длинной точки';
 let v=rect(38,653,529,34,'#e6f0ee')+txt(50,676,title,16,teal,700);
 if(square){
  const pts=s.ops.bores.filter(t=>t.part===2&&t.kind==='self').map(t=>t.point).sort((a,b)=>a[0]-b[0]);
  const X=d=>74+d*450/s.W;
  v+=rect(74,765,450,50,'#f0f5f7',grey);
  for(const [x] of pts)v+=dot(X(x),794,4,amber);
  return v+dim(74,737,524,737,fmt(s.W))+
   txt(50,859,'Оси от левой грани фасада, мм',16,grey)+
   txt(50,886,pts.map(p=>fmt(p[0])).join('     /     '),18,ink,700)+
   txt(50,922,'От задней плоскости '+fmt(pts[0][2])+' мм. Верх так же.',16,grey);
 }
 const [base]=left.point;
 const points=left.points.map(([x,y])=>[mm(x-base),y]);
 const span=joint?Math.max(joint.stile,joint.rail)+8:left.span*2;
 const w=Math.max(joint?joint.w+4:0,...points.map(p=>p[0]))+span*.6;
 const h=Math.max(joint?joint.h+4:0,...points.map(p=>p[1]))+span*.6;
 const k=Math.min(245/w,176/h),x=115,y=892;
 const X=d=>x+d*k,Y=d=>y-d*k;
 v+=rect(x,Y(h),span*k,h*k,'#ebf2f5',grey)+rect(x,y-span*k,w*k,span*k,'#ebf2f5',grey);
 if(joint){
  for(const [u,z] of [[joint.w,joint.rail],[joint.stile,joint.h]])
   v+=rect(X(4),Y(z+4),k*u,k*z,'#a9d8ca',teal);
 }
 v+=line(x,y,X(span),Y(span),ink,1.5);
 const xs=new Set(),ys=new Set();
 function measure(u,z){
  const xx=X(u),yy=Y(z);
  if(!xs.has(u)){
   v+=line(xx,yy,xx,y+12,grey)+txt(xx,y+29,fmt(u),14,ink,600,'middle');xs.add(u);
  }
  if(!ys.has(z)){
   v+=line(xx,yy,x-13,yy,grey)+txt(x-19,yy+5,fmt(z),14,ink,600,'end');ys.add(z);
  }
 }
 for(const p of points)measure(...p);
 if(!points.length&&joint){
  measure(4,4);
  v+=line(X(4+joint.w),Y(4),X(4+joint.w),y+12,grey)+txt(X(4+joint.w),y+29,fmt(4+joint.w),14,ink,600,'middle');
  v+=line(X(4),Y(4+joint.h),x-13,Y(4+joint.h),grey)+txt(x-19,Y(4+joint.h)+5,fmt(4+joint.h),14,ink,600,'end');
 }
 for(const [u,z] of points)v+=dot(X(u),Y(z),4.3,amber);
 v+=txt(364,738,'База запила',15,grey)+txt(364,761,base?'Отступ '+fmt(base)+' мм':'Внешний угол',16,ink,650);
 if(joint)v+=txt(364,799,'Выборка с тыла',15,teal)+txt(364,823,'K 4 мм    /    R'+fmt(joint.r),16,ink,650);
 if(points.length){
  const t=s.ops.bores.find(t=>t.kind==='corner');
  v+=txt(364,860,'Сверление',15,amber)+txt(364,883,'Ø'+fmt(t.dia)+'   /   Ø'+fmt(t.rim)+' × '+t.angle+'°'+(t.reference?' *':''),16,ink,650);
 }
 return v;
}

function elevation(s,marks){
 const {W,H,plan,axes,ops,glassParts,right}=s;
 const scale=Math.min((marks?385:426)/W,(marks?406:652)/H),x=307-W*scale/2,y=marks?590:861,a=x+W*scale,b=y-H*scale;
 const heightAxis=right?x-25:a+36;
 const X=d=>x+d*scale,Y=d=>y-d*scale;
 let v=rect(x,b,a-x,y-b,'#c7d7dc',ink)+dim(x,b-21,a,b-21,fmt(W))+dim(heightAxis,b,heightAxis,y,fmt(H));
 for(const [i,p] of glassParts.entries()){
  const w=Math.max(1,p.width*scale-6),h=Math.max(1,p.height*scale-6),t=Y(p.y+p.height)+3;
  v+=rect(X(p.x)+3,t,w,h,s.selected===i?'#afdafa':'#f8fbfc',grey);
  if(!marks&&h>17&&w>25)v+=txt(X(p.x+p.width/2),t+h/2+5,p.id,15,blue,700,'middle');
 }
 for(const r of plan.rails.filter(r=>r.sku==='MZS 01'))v+=line(X(r.x),Y(r.y+9.65),X(r.x+r.length),Y(r.y+9.65),teal,4);
 if(plan.pull)v+=rect(X(plan.pull.x),Y(plan.pull.y)-4,80*scale,8,blue);
 if(plan.handle)v+=rect((right?x:a)-3,Y(H/2+125+(s.parts.find(p=>p.center!=null).center-H/2)),6,250*scale,blue);
 for(const d of axes){
  const left=right?a:x,end=right?a+24:x-19;
  v+=dot(left,Y(d),5)+line(left,Y(d),end,Y(d),blue,2);
  if(marks){
   const label=right?end+6:end-16;
   v+=txt(label,Y(d)+5,fmt(d),15,blue,700,right?'start':'end');
  }
 }
 if(marks){
  const inset=right?-1:1,edge=right?a:x,dx=edge+inset*Math.min(42,(a-x)*.46);
  for(const m of ops.mills){
   if(m.rear){
    v+=rect(X(m.x-(right?0:m.rear.width)),Y(m.y+m.rear.height/2),scale*m.rear.width,scale*m.rear.height,'#83bdaf',teal);
   }else if(m.kind==='joint'){
    const box=(w,h)=>rect(X(m.x+(m.a<0?-w:0)),Y(m.y+(m.b>0?h:0)),scale*w,scale*h,'#83bdaf',teal);
    v+=box(m.w,m.rail)+box(m.stile,m.h);
   }else if(m.kind==='pin'){
    v+=rect(X(m.x+(m.a<0?-m.w:0)),Y(m.y+m.h/2),scale*m.w,scale*m.h,'none',teal);
   }
  }
  for(const t of ops.bores)v+=dot(X(t.point[0]),Y(t.point[1]),2.8,amber);
  for(const [i,d] of axes.entries()){
   const prev=i?axes[i-1]:0;
   v+=line(edge,Y(d),dx,Y(d),blue);
   if((d-prev)*scale>68)v+=dim(dx,Y(prev),dx,Y(d),fmt(d-prev));
  }
  v+=line(edge,y,dx,y,blue);
  if((H-axes.at(-1))*scale>68)v+=dim(dx,Y(axes.at(-1)),dx,b,fmt(H-axes.at(-1)));
 }
 if(marks)v+=txt(307,630,'Синий — высота осей. Охра — сверление.',16,grey,400,'middle')+cornerDetail(s);
 else v+=txt(307,910,'Верх ↑     ·     '+s.side,18,ink,700,'middle')+txt(307,939,'Стёкла пронумерованы снизу вверх.',16,grey,400,'middle');
 return v;
}
const head=s=>[s.tag+'   /   '+s.code+'   ·   '+size(s.W,s.H)+' мм',(s.unit?'Модуль с рамкой № '+s.unit+'     /     ':'')+s.side+'     /     '+s.finish+'  '+colors[s.finish][0]+'     /     '+s.article];
const partRows=parts=>[['№','Профиль','Назначение','Длина','Рез','Отступ*'],...parts.map(p=>
 [p.n,p.sku,p.name,fmt(p.length),p.angle+'°',p.level==null?fmt(p.offset):'Y '+fmt(p.level)])];
const glassRows=rows=>[['№','Стекло 4 мм','Ширина','Высота','От низа'],...rows.map(p=>[p.id,p.name,fmt(p.width),fmt(p.height),fmt(p.y)])];
function assembly(s){
 let v=elevation(s,false);
 v+=table(603,145,827,'01    Профили по длинной точке',partRows(s.parts.slice(0,4)),[0,60,205,440,562,653]);
 v+=txt(615,359,'* Отступ линии запила от внешней грани стойки. Оба конца симметричны.',15,grey);
 v+=table(603,390,827,'02    Заполнение'+(s.glassParts.length>4?' · полный список на листе вставок':''),glassRows(s.glassParts.slice(0,4)),[0,60,395,546,680]);
 v+=table(603,608,400,'03    Крепёж и комплектующие',s.accessories.map(a=>[a]),[0],32);
 v+=rect(1020,608,410,34,'#e6f0ee')+txt(1032,631,'04    Сборка',16,teal,700);
 const note=['Сверить диагонали и открывание.',...s.notes];
 let top=667;
 for(const t of note)for(const row of wrap(t,40)){v+=txt(1032,top,row,15,ink);top+=21;}
 return page(...head(s),v,'Сборка');
}
function detailRows(s){
 const {def}=s.plan,f=def.factory,rows=[];
 const hinge=s.ops.mills.find(m=>m.rear);
 const pitch=s.axes.map(fmt).join('   /   ');
 rows.push('Оси петель от низа — '+pitch+' мм.');
 if(f==='MF 10'||f==='MF 20'){
  const ten=f==='MF 10',m=s.ops.mills[0],p=s.ops.seats[0];
  rows.push('Тыльная Г-выборка. Край K = 4 мм, R'+m.r+'. Вдоль рейки '+size(m.w,m.rail)+', вдоль стойки '+size(m.h,m.stile)+'.');
  rows.push('Крыша и дно. От внутренней плоскости боковины '+fmt(p.offset-(ten?16:16.5))+' мм при наложении '+(ten?'16':'16,5')+' мм. Паз '+size(p.w,p.h)+', глубина '+p.depth+', R'+p.r+'.');
  if(ten)rows.push('Паз фрезеровать после склейки усилений. Проверить место для суппорта.');
  else rows.push('Крепление к профилю MF 20. Места дополнительных винтов сверить по углам комплекта.');
 }else if(f){
  const p=s.ops.seats[0];
  rows.push('Боковина от переднего края. '+size(p.w,p.h)+' мм, глубина 12 мм, центр на оси петли'+(p.r?', R4.':'.'));
  if(f==='MF 50')rows.push('Стойка MF 52 поставляется с окнами 58,2 (+0,1) мм. Повторно не фрезеровать.');
  else{
   rows.push('MF 72. От внешнего края 1 мм. Окна 15,2 × 75 R3 на 33,5 мм и 9,2 × 60 R3 на 13,3 мм по схеме PIN. Сквозное 12,7 × 25 мм от края.');
   rows.push('Крепление PIN в боковине. Шаг 20 × 48, от переднего торца 10 и 30 мм, от оси ±24. Диаметр по крепежу.');
  }
 }else if(hinge){
  const {rear,side}=hinge;
  rows.push('Окно с тыла '+size(rear.width,rear.height)+(rear.radius?' R'+fmt(rear.radius):'')+' мм. В стенке '+size(side.width,side.height)+' R'+side.radius+', от тыла '+fmt(side.offset)+' мм. Сквозь стенку.');
 }else rows.push('Чашка Ø35 по оси 23 мм от наружного края, отверстия Ø2 от края 32,5 мм. Пройти заднюю стенку профиля.');
 if(!f)rows.push('Планку и крепление проверить по шаблону '+s.article+'.');
 if(s.plan.rails.length)rows.push('MZS. Отверстия в торцах стоек и снизу разделителя. Оси разделителей указаны на листе вставок.');
 return rows;
}
function drilling(s){
 const rows=detailRows(s),out=[];
 const kind={self:'Торец',cup:'Чашка',corner:'Угол',blum:'Петля',rivet:'MZS',peg:'Штифт',rail:'Снизу'};
 for(const t of s.ops.bores){
  const part=t.part<4?s.parts[t.part]:s.parts.filter(a=>a.sku==='MZS 01')[t.part-4];
  out.push([part.n,kind[t.kind],...t.point.map(fmt),'Ø'+fmt(t.dia),t.rim?'Ø'+fmt(t.rim)+' × '+t.angle+'°'+(t.reference?' *':''):'—']);
 }
 const pages=[],n=Math.max(1,Math.ceil(out.length/16)),step=Math.ceil(out.length/n);
 for(let k=0;k<n;k++){
  let v=elevation(s,true),y=166;
  for(const row of rows)for(const t of wrap(row,81)){v+=txt(606,y,t,16);y+=23;}
  if(out.length)v+=table(602,Math.max(382,y+5),830,'Обработка    /    X от левой грани, Y от низа, Z от тыла, мм',
   [['Профиль','Узел','X','Y','Z','Сверло','Фаска'],...out.slice(step*k,step*(k+1))],[0,104,224,340,457,552,664],28);
  v+=txt(606,939,'* Расчётная зенковка. Проверить на образце. Крестовые оси даны от габарита всей створки.',14,grey);
  pages.push(page(...head(s),v,'Присадка   '+(k+1)+' / '+n));
 }
 return pages;
}
export function framePages(s){
 const pages=[assembly(s),...drilling(s)];
 if(s.parts.length>4){
  const rest=s.parts.slice(4);
  for(let i=0;i<rest.length;i+=19){
   let body=table(38,151,758,'Вставки снизу вверх',glassRows(s.glassParts),[0,61,360,485,610]);
   body+=table(820,151,612,'Разделители и накладки · Y от низа',partRows(rest.slice(i,i+19)),[0,50,146,295,390,464]);
   pages.push(page(...head(s),body,'Вставки   '+(i/19+1)));
  }
 }
 return pages;
}

export function stockPages(bins,options){
 const runs=[];
 for(const bin of bins){
  for(let i=0;i<bin.pieces.length;i+=7)runs.push({...bin,chunk:bin.pieces.slice(i,i+7),start:i});
 }
 const sheets=[];
 for(let k=0;k<runs.length;k+=8){
  let body=txt(40,159,'Хлыстов к закупке    '+bins.filter(b=>!b.used).length+'      /      Остатков использовано    '+bins.filter(b=>b.used).length,20,teal,700);
  for(const [i,b] of runs.slice(k,k+8).entries()){
   const top=197+i*93;
   body+=txt(40,top,b.key,17,ink,700)+txt(40,top+24,(b.used?'Остаток ':'Хлыст ')+fmt(b.stock),15,grey);
   let x=282;
   for(const [j,p] of b.chunk.entries()){
    body+=rect(x,top-16,127,49,j%2?'#e4f0ed':'#e4eef6','none',3)+
     txt(x+9,top+3,p.id+'   '+p.angle+'°',14,grey)+txt(x+9,top+24,fmt(p.length),18,ink,700);
    x+=134;
   }
   if(!b.start){
    body+=txt(1245,top,b.reserved?(b.sku==='MF 52'?'Концы без окон':'Концы без хвата'):'Остаток',15,grey)+
     txt(1245,top+24,b.reserved?b.ends.map(fmt).join(' / '):fmt(b.left)+' мм',16,teal,700);
   }else body+=txt(1245,top,'Продолжение',14,grey);
   if(b.trimAt)body+=txt(282,top+55,'Рез от исходных концов снизу / сверху    '+b.trimAt.map(fmt).join(' / ')+' мм. Сохранить заводское положение ручки или окон.',15,amber);
   body+=line(40,top+68,1430,top+68,'#cfdbdf');
  }
  sheets.push(page('Раскрой алюминиевых профилей','Пропил '+fmt(options.kerf)+' мм    /    Торцовка '+fmt(options.trim)+' мм с каждого конца    /    Номера соответствуют листам фасадов',body,'Раскрой   '+(sheets.length+1)));
 }
 return sheets;
}

// Each vector sheet can be printed directly. A JPEG page stream provides
// a one-click offline A3 download on phones without a print-to-PDF driver.
// Paint our five drawing primitives locally. Both the workshop viewer and
// constructor restrict image loads, including SVG images loaded from blob URLs.
function paintSheet(ctx,page){
 const root=new DOMParser().parseFromString(page,'image/svg+xml').documentElement;
 if(root.localName!=='svg')throw Error('Не удалось прочитать лист.');
 function draw(el){
  const get=k=>el.getAttribute(k),n=k=>Number(get(k)),x=n('x'),y=n('y');
  ctx.save();
  if(get('fill')&&get('fill')!=='none')ctx.fillStyle=get('fill');
  if(get('stroke')&&get('stroke')!=='none')ctx.strokeStyle=get('stroke');
  ctx.lineWidth=n('stroke-width')||1;
  switch(el.localName){
   case 'g': {
    const [a,b,angle]=get('transform').match(/-?[0-9.]+/g).map(Number);
    ctx.translate(a,b);ctx.rotate(angle*Math.PI/180);
    for(const child of el.children)draw(child);
    break;
   }
   case 'rect':
    if(get('fill')!=='none')ctx.fillRect(x,y,n('width'),n('height'));
    if(get('stroke')!=='none')ctx.strokeRect(x,y,n('width'),n('height'));
    break;
   case 'text':
    ctx.font=get('font-weight')+' '+n('font-size')+'px Arial, sans-serif';
    ctx.textAlign=get('text-anchor')==='middle'?'center':get('text-anchor');
    ctx.fillText(el.textContent,x,y);break;
   case 'circle':
    ctx.beginPath();ctx.arc(n('cx'),n('cy'),n('r'),0,Math.PI*2);ctx.fill();break;
   case 'path':ctx.stroke(new Path2D(get('d')));break;
   default:throw Error('Неизвестный элемент листа.');
  }
  ctx.restore();
 }
 ctx.setTransform(2,0,0,2,0,0);
 for(const child of root.children)draw(child);
}
async function pdfFile(pages){
 const encoder=new TextEncoder(),chunks=[],offsets=[0];
 let bytes=0;
 const push=x=>{const a=typeof x==='string'?encoder.encode(x):x;chunks.push(a);bytes+=a.length;};
 const obj=(n,t)=>{offsets[n]=bytes;push(n+' 0 obj\n'+t+'\nendobj\n');};
 push('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(i*3+3)+' 0 R').join(' ')+'] >>');
 const canvas=document.createElement('canvas');
 canvas.width=2940;canvas.height=2078;
 for(const [i,page] of pages.entries()){
  paintSheet(canvas.getContext('2d'),page);
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.965));
  if(!blob)throw Error('Для большого альбома выберите печать по листам.');
  const id=3+i*3;
  obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1190.55 841.89] /Resources << /XObject << /S '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>');
  const paint='q 1190.55 0 0 841.89 0 0 cm /S Do Q';
  obj(id+1,'<< /Length '+paint.length+' >>\nstream\n'+paint+'\nendstream');
  offsets[id+2]=bytes;push((id+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width 2940 /Height 2078 /BitsPerComponent 8 /Filter /DCTDecode /Length '+blob.size+' >>\nstream\n');
  push(new Uint8Array(await blob.arrayBuffer()));push('\nendstream\nendobj\n');
 }
 canvas.width=0;
 const ref=bytes;
 push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const offset of offsets.slice(1))push(String(offset).padStart(10,'0')+' 00000 n \n');
 push('trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+ref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}

export function openProduction(cards,{qr=false}={}){
 if(!cards.length)throw Error('В проекте нет фасадов в рамках Modus.');
 const reports=cards.map(productionSheet),parts=reports.flatMap(r=>r.parts);
 const dialog=document.createElement('dialog');
 dialog.dataset.modusProduction='';
 dialog.style.cssText='width:min(96vw,1200px);max-width:96vw;max-height:94dvh;padding:0;border:1px solid #aebdb6;border-radius:12px;background:#edf2f0;overflow:auto;color:#142d39';
 const add=(parent,type,label='')=>{const el=document.createElement(type);el.textContent=label;parent.append(el);return el;};
 const bar=add(dialog,'div');
 bar.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px;background:white;position:sticky;top:0;z-index:1';
 const menu=add(bar,'select');
 menu.setAttribute('aria-label','Листы Modus');
 menu.style.cssText='flex:1;min-width:160px;max-width:100%;padding:8px';
 add(menu,'option','Все фасады · '+cards.length).value='all';
 reports.forEach((s,i)=>add(menu,'option',s.tag+' · '+s.code+' · '+size(s.W,s.H)+' · '+s.side).value=String(i));
 if(!qr)add(menu,'option','Карта раскроя').value='stock';
 function button(p,label,callback){
  const btn=add(p,'button',label);btn.type='button';btn.onclick=callback;
  btn.style.cssText='width:auto;min-height:36px;border:0;border-radius:6px;padding:8px 13px;background:#15543f;color:white;cursor:pointer';return btn;
 }
 let pages=[];
 const save=button(bar,'Скачать PDF · A3',async()=>{
  save.disabled=true;
  const before=save.textContent;save.textContent='Готовим PDF…';
  try{
   const blob=await pdfFile(pages),a=document.createElement('a');
   a.href=URL.createObjectURL(blob);a.download='Modus-A3.pdf';document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch(e){message.textContent=e.message;}finally{save.disabled=!pages.length;save.textContent=before;}
 });
 button(bar,'Закрыть',()=>dialog.close());
 const options={kerf:4.4,trim:10,remnants:[]},settings=add(dialog,'details');
 settings.hidden=qr;settings.style.cssText='padding:12px 16px;background:#fff';
 add(settings,'summary','Хлысты и остатки · пропил 4,4 мм, торцовка по 10 мм');
 const controls=add(settings,'div');
 controls.style.cssText='display:flex;flex-wrap:wrap;align-items:end;gap:12px;padding:12px 0';
 const field=(title,type='input')=>{
  const label=add(controls,'label',title);const inp=add(label,type);
  inp.style.cssText='display:block;width:auto;max-width:210px;padding:8px;margin-top:3px';return inp;
 };
 for(const [k,t] of [['kerf','Пропил, мм'],['trim','С каждого края, мм']]){
  const el=field(t);el.value=String(options[k]).replace('.',',');el.inputMode='decimal';
  el.oninput=()=>{options[k]=el.value.trim()?Number(el.value.replace(',','.')):NaN;render();};
 }
 const select=field('Остаток профиля','select');
 const byKey=new Map(parts.filter(p=>p.center==null&&p.sku!=='MF 52').map(p=>[p.sku+' · '+p.finish,p]));
 for(const label of byKey.keys())add(select,'option',label);
 const length=field('Длина остатка, мм');length.inputMode='decimal';
 button(controls,'Учесть остаток',()=>{
  const p=byKey.get(select.value),n=Number(length.value.replace(',','.'));
  if(!p||!Number.isFinite(n)||n<=2*options.trim||n>stockLength(p.sku)){
   message.textContent='Проверьте длину остатка с учётом торцовки.';return;
  }
  options.remnants.push({sku:p.sku,finish:p.finish,length:n});length.value='';menu.value='stock';render();
 });
 const used=add(settings,'div');
 add(settings,'small','Только для текущего раскроя. Учёт остатков не меняет смету. Для стоек с готовыми окнами или локальной ручкой выделяется целый хлыст.');
 const message=add(dialog,'div');message.setAttribute('role','status');
 message.style.cssText='padding:8px 16px;color:#754407';
 const list=add(dialog,'div');list.style.cssText='padding:0 10px 12px;overflow-x:auto';
 const assembled=reports.map(framePages);
 function render(){
  used.replaceChildren();list.replaceChildren();pages=[];message.textContent='';
  settings.querySelector('summary').textContent=[options.kerf,options.trim].every(Number.isFinite)?'Хлысты и остатки · пропил '+fmt(options.kerf)+' мм, торцовка по '+fmt(options.trim)+' мм':'Хлысты и остатки · проверьте настройки';
  options.remnants.forEach((p,i)=>button(used,p.sku+' '+p.finish+' · '+fmt(p.length)+' мм  ×',()=>{options.remnants.splice(i,1);render();}));
  try{
   const all=menu.value==='all',cut=menu.value==='stock';
   if(!qr&&(all||cut))pages=stockPages(stockPlan(parts,options),options);
   if(!cut)pages.push(...(all?assembled.flat():assembled[Number(menu.value)]));
   for(const svg of pages){
    const paper=add(list,'div');paper.innerHTML=svg;
    paper.firstChild.style.cssText='width:100%;min-width:730px;height:auto;display:block;margin-bottom:12px';
   }
   message.textContent=pages.length+' л. · Сверьте посадку с образцом до обработки. Цифры на карте соответствуют габаритам в модели.';
  }catch(error){message.textContent=error.message;pages=[];}
  save.disabled=!pages.length;
 }
 menu.onchange=render;render();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();
}
