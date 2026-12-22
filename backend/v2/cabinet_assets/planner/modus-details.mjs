import {mm,fmt,size,ink,blue,grey,teal,amber,txt,line,rect,dot,dim,wrap,page,head} from './modus-paper.mjs';
import {kg,loadSummary} from './modus-load.mjs';

// Each detail uses the same lower-left datum, mirrored hole centres and
// section offsets as the workshop plan. Local dimensions here are in mm.
const wash='#eaf3f1',steel='#edf3f7',cut='#bbdfd6',rule='#ccdadd';
const group=(x,y,body)=>'<g transform="translate('+x+' '+y+') rotate(0)">'+body+'</g>';
function panel(x,y,name,body){
 return group(x,y,rect(0,0,684,392,'white',rule)+rect(0,0,684,44,wash)+txt(18,29,name,19,teal,700)+body);
}
const rows=(x,y,values,step=25)=>values.map((v,i)=>txt(x,y+i*step,v,16,i?ink:teal,i?450:700)).join('');
const centre=(x,y,r)=>dot(x,y,r,blue)+dot(x,y,Math.max(1,r-2),'white')+
 line(x-r-4,y,x+r+4,y,blue)+line(x,y-r-4,x,y+r+4,blue);
const bore=t=>'Ø'+fmt(t.dia)+(t.rim?'   ·   зенк. Ø'+fmt(t.rim)+' / '+t.angle+'°':'');

function jointView(s){
 if(s.plan.angle===90){
  const pts=s.ops.bores.filter(p=>p.part===2&&p.kind==='self').sort((a,b)=>a.point[0]-b.point[0]);
  const X=u=>55+u*562/s.W,z=pts[0].point[2];
  let v=rect(55,145,562,78,steel,grey)+line(55,184,617,184,grey);
  for(const [i,t] of pts.entries()){
   const x=X(t.point[0]),bx=110+i*217;
   v+=centre(x,184,6)+line(x,175,bx,110,blue)+txt(bx,98,fmt(t.point[0]),17,blue,700,'middle');
  }
  return v+dim(55,256,617,256,fmt(s.W))+rows(20,300,[
   'Нижняя рейка · вид снизу · верх аналогично',
   'X от левой грани. От тыла '+fmt(z)+' мм. Саморезы 3,5 × 30 мм.',
   bore(pts[0])+'   ·   Цеховой размер. Сверить головку.']);
 }
 const j=s.ops.fittings[0],base=j.point[0],m=s.ops.mills.find(v=>v.kind==='joint');
 const pts=j.points.map(([x,y])=>[mm(x-base),y]);
 const span=m?Math.max(m.stile,m.rail)+8:j.span*2;
 const xs=[...new Set(pts.map(p=>p[0]))],ys=[...new Set(pts.map(p=>p[1]))];
 if(!pts.length&&m){xs.push(m.w+4);ys.push(m.h+4);}
 const maxX=Math.max(...xs,span)+12,maxY=Math.max(...ys,span)+12;
 const k=Math.min(292/maxX,228/maxY),X=d=>70+d*k,Y=d=>305-d*k;
 let v=rect(70,Y(maxY),span*k,maxY*k,steel,grey)+rect(70,Y(span),maxX*k,span*k,steel,grey);
 if(m){
  for(const [u,z] of [[m.w,m.rail],[m.stile,m.h]])v+=rect(X(4),Y(4+z),u*k,z*k,cut,teal);
 }
 v+=line(X(0),Y(0),X(span),Y(span),ink,2);
 for(const d of xs)v+=line(X(d),Y(0),X(d),322,grey)+txt(X(d),342,fmt(d),15,blue,700,'middle');
 for(const d of ys)v+=line(52,Y(d),X(0),Y(d),grey)+txt(46,Y(d)+5,fmt(d),15,blue,700,'end');
 for(const [x,y] of pts)v+=centre(X(x),Y(y),k*2.25);
 const t=s.ops.bores.find(b=>b.kind==='corner');
 const data=[j.sku,'От длинной точки запила','Отступ точки слева '+fmt(base),'Справа '+fmt(s.parts[1].offset)];
 if(m)data.push('Выборка с тыла · K 4 · R'+fmt(m.r),'Рейка '+size(m.w,m.rail),'Стойка '+size(m.h,m.stile));
 if(t)data.push(bore(t),t.reference?'Сверить головку винта.':'Оси отсчитаны от угла.');
 return v+rows(388,91,data,29)+txt(18,376,'Нижний левый угол. Сверху и справа перенести от своего угла.',15,grey);
}

function blumView(s){
 const m=s.ops.mills.find(v=>v.rear);
 const y=s.axes[0],t=s.ops.bores.filter(p=>['cup','blum'].includes(p.kind)&&Math.abs(p.point[1]-y)<28);
 const face=s.plan.def.hingeStile.width,k=4.1,x=43,cy=197;
 const X=d=>x+(s.right?face-d:d)*k;
 const fromEdge=p=>mm(s.right?s.W-p.point[0]:p.point[0]);
 let v=rect(x,70,k*face,254,steel,grey)+line(x-9,cy,x+face*k+9,cy,grey);
 const notes=[s.parts[+s.right].sku+'   /   '+s.article,'От '+(s.right?'правой':'левой')+' грани фасада'];
 if(m){
  const {side,rear}=m;
  v+=rect(Math.min(X(face),X(face-rear.width)),cy-rear.height*k/2,rear.width*k,rear.height*k,cut,teal);
  v+=rect(202,70,k*s.plan.def.depth,254,steel,grey)+rect(202+side.offset*k,cy-side.height*k/2,side.width*k,side.height*k,cut,teal,side.radius*k)+
   txt(202,349,'Торец',15,teal,700);
  notes.push('С тыла '+size(rear.width,rear.height)+(rear.radius?'   R'+fmt(rear.radius):''),
   'Торец '+size(side.width,side.height)+'   R'+fmt(side.radius),'От тыла '+fmt(side.offset),'Ось X '+fmt(fromEdge(t[0])),bore(t[0]));
 }else{
  notes.push('Чашка Ø35   ·   X '+fmt(fromEdge(t[0])),'Винты Ø2   ·   X '+fmt(fromEdge(t[1])));
 }
 for(const p of t)v+=centre(X(fromEdge(p)),cy-(p.point[1]-y)*k,k*p.dia/2);
 const pitch=mm(t.at(-1).point[1]-t.at(-2).point[1]),a=x+face*k+31;
 v+=dim(a,cy-k*pitch/2,a,cy+k*pitch/2,fmt(pitch))+
  txt(x,349,'Фасад',15,teal,700)+rows(340,92,notes,30);
 return v+txt(18,377,'Оси от низа   '+s.axes.map(fmt).join('   /   ')+' мм',16,blue,650);
}

function seatView(s){
 const f=s.plan.def.factory,p=s.ops.seats[0],cap=['MF 10','MF 20'].includes(f);
 const k=cap?Math.min(4.5,248/p.w):4.5;
 const x=43,cy=200,w=p.w*k,h=p.h*k;
 const gap=cap?p.offset-(f==='MF 10'?16:16.5):0;
 const a=x+gap*k;
 let v=rect(x,cy-h/2-(cap?16:47),w+gap*k+14,h+(cap?32:94),steel,grey)+
  rect(a,cy-h/2,w,h,cut,teal,p.r*k)+dim(a,cy-h/2-38,a+w,cy-h/2-38,fmt(p.w))+
  dim(a+w+48,cy-h/2,a+w+48,cy+h/2,fmt(p.h));
 const data=[cap?'Крыша и дно':'Боковина · от переднего торца',
  'Глубина '+fmt(p.depth)+(p.r?'   ·   R'+fmt(p.r):'')];
 if(cap){
  v+=line(x,cy-h/2-28,x,cy+h/2+27,ink,2)+line(a,cy+h/2,a,cy+h/2+35,teal);
  data.push('Наложение '+fmt(p.offset-gap),'От внутренней плоскости','боковины до паза '+fmt(gap));
  if(f==='MF 10')data.push('Опора ≥ 25 после склейки.');
  else data.push('Петлевая сторона MF 20.');
 }else{
  v+=line(x-14,cy,a+w+10,cy,blue);
  if(f==='MF 70'){
   for(const dx of [10,30])for(const dy of [-24,24])v+=centre(x+k*dx,cy+k*dy,4);
   v+=dim(a+w+88,cy-24*k,a+w+88,cy+24*k,'48');
   data.push('Оси крепежа PIN','От торца 10 и 30','От оси ±24   ·   шаг 20 × 48','Ø по фактическому крепежу.');
  }else data.push('Центр на высоте петли.','Сверить глубину посадки.');
 }
 return v+rows(411,96,data,30)+txt(18,370,'Оси от низа фасада   '+s.axes.map(fmt).join('   /   ')+' мм',16,blue,650);
}

function specialView(s){
 const f=s.plan.def.factory;
 if(f==='MF 70'){
  const pin=s.ops.mills.filter(m=>m.kind==='pin'&&m.y===s.axes[0]);
  let v=txt(20,83,'Стойка MF 72   /   '+s.side,17,teal,700);
  for(const [i,m] of pin.entries()){
   const x=70+i*209,k=2.55,w=k*m.w,h=k*m.h;
   const a=s.right?x+70-w:x;
   v+=rect(a,211-h/2,w,h,cut,teal,m.r*k)+line(x-8,211,x+81,211,grey)+
    dim(a+w+38,211-h/2,a+w+38,211+h/2,fmt(m.h))+
    txt(x+30,337,size(m.w,m.h)+(m.r?' R'+m.r:''),16,ink,700,'middle')+
    txt(x+30,362,m.depth?'Глубина '+fmt(m.depth):'Сквозное',15,ink,450,'middle');
  }
  return v+txt(662,82,'От края 1 / 1 / 0 мм',16,grey,450,'end');
 }
 if(f==='MF 50'){
  const h=58.2,free=mm(s.axes[0]-h/2);
  let v=rect(55,136,566,63,steel,grey);
  for(const x of [138,472])v+=rect(x,136,66,63,cut,teal)+line(x+33,121,x+33,209,blue);
  return v+dim(55,233,138,233,fmt(free))+dim(138,106,204,106,'58,2')+dim(204,233,472,233,'1684')+
   dim(538,233,621,233,fmt(free))+rows(20,278,['MF 52 · готовые окна 58,2 (+0,1) мм',
    'Подрезать по '+fmt((2650-s.H)/2)+' мм с каждого конца хлыста 2650 мм.',
    'Сверить межосевое расстояние '+fmt(s.axes[1]-s.axes[0])+' мм.',
    'Окна выполнены на заводе. Сохранить при подрезке.']);
 }
 const ten=f==='MF 10',x=110,y=312,k=202/s.H,grip=s.parts.find(part=>part.center!=null);
 let v=rect(x,110,160,202,steel,grey)+line(x-13,110,x+176,110,teal,6)+line(x-13,y,x+176,y,teal,6);
 for(const a of s.axes)v+=dot(s.right?x+154:x+6,y-a*k,6);
 const data=ten?['Два усиления из ЛДСП','По 160 × 80 × 18 мм','Склейка до фрезеровки.','Проверить место под опоры.']:
  ['Пара скрытых петель','Крыша и дно','Выборка на стороне MF 20.','Сверить прижим и винты.'];
 if(grip){
  const u=s.right?x:x+147;
  const h=s.plan.handle.length,cy=y-grip.center*k;
  if(s.H>=h)v+=rect(u,cy-h*k/2,13,h*k,teal);
  data.push('Стойка '+grip.sku+'   ·   Ручка '+(s.right?'слева':'справа'),
   'Центр '+fmt(grip.center)+' от низа   ·   Хват '+fmt(h),
   s.H<h?'Не хватает высоты под ручку.':'Границы '+fmt(grip.center-h/2)+' и '+fmt(grip.center+h/2));
 }else if(s.code==='MF 12'||s.code==='MF 22'){
  v+=rect(s.right?x:x+147,110,13,202,teal);
  data.push('Ручка '+s.code+'   ·   '+(s.right?'слева':'справа'),'По высоте стойки '+fmt(s.H));
  if(s.code==='MF 12')data.push('Прямой торец. Запил с тыла до 28 мм.');
 }
 return v+dim(78,110,78,y,fmt(s.H))+dim(x,81,x+160,81,fmt(s.W))+
  rows(340,101,data,30)+txt(19,361,'Нижняя ось '+fmt(s.axes[0])+' от низа   /   Верхняя '+fmt(s.H-s.axes.at(-1))+' от верха',16,blue,650);
}

function dividerView(s){
 const p=s.plan.pull,divider=s.plan.rails.find(r=>r.sku==='MZS 01');
 const q=s.ops.bores;
 const rivet=q.find(t=>t.kind==='rivet'),peg=q.find(t=>t.kind==='peg');
 const rail=q.filter(t=>t.kind==='rail'&&t.part===4).slice(0,2);
 const y0=divider.y+9.65,delta=t=>mm(t.point[1]-y0);
 const x=98,y=141,k=7;
 let v=rect(x-43,y-77,43,154,steel,grey)+rect(x,y-k*9.65,265,19.3*k,wash,grey)+line(x-65,y,x+275,y,grey);
 for(const t of [rivet,peg]){
  const cy=y-k*delta(t);
  v+=line(x-35,cy,x+23,cy,blue,2)+dot(x,cy,4,blue);
 }
 v+=dim(x-60,y-k*delta(rivet),x-60,y-k*delta(peg),'10');
 for(const t of rail){
  const u=mm(t.point[0]-divider.x);
  v+=line(x+k*u,y+22,x+k*u,y+k*9.65,teal,2)+dot(x+k*u,y+k*9.65,4,teal)+
   txt(x+k*u,y+91,fmt(u),15,teal,700,'middle');
 }
 v+=rows(389,78,['MZS 01 · оба торца','От оси +'+fmt(delta(rivet))+'   '+bore(rivet),
  'От оси '+fmt(delta(peg))+'   '+bore(peg),'Снизу от торца   17,5 и 26',bore(rail[0]),
  'От тыла '+fmt(rail[0].point[2])+' мм'],26);
 const kx=590/s.W,X=u=>46+u*kx;
 v+=line(19,251,664,251,rule)+rect(46,300,590,19,steel,grey);
 const level=p?p.y:y0;
 const covers=s.plan.rails.filter(r=>r.sku==='MZS 02'&&mm(r.y+9.65)===mm(level));
 for(const r of covers)v+=rect(X(r.x),300,r.length*kx,19,cut,teal);
 if(p){
  v+=rect(X(p.x),294,p.length*kx,31,blue)+dim(X(p.x),284,X(p.x+p.length),284,fmt(p.length))+
   txt(20,350,p.sku+'   ·   От левой грани '+fmt(p.x)+'   ·   Ось от низа '+fmt(p.y)+'   ·   Вылет '+fmt(p.projection),16,ink,700);
 }else v+=txt(20,350,'Накладка MZS 02   ·   Первая ось от низа '+fmt(level)+' мм',16,ink,700);
 return v+txt(20,376,'Длина накладок   '+covers.map(r=>fmt(r.length)).join('  /  ')+' мм   ·   Посадка в профиль',15,grey);
}

function edgeView(s){
 const grip=s.parts.find(part=>part.center!=null),d=s.plan.def.freeStile;
 const x=66,y=302,k=203/s.H;
 const side=s.right?'слева':'справа',a=s.right?x:x+153;
 let v=rect(x,99,174,203,steel,grey)+rect(a,99,21,203,cut,teal)+dim(39,99,39,302,fmt(s.H));
 if(grip){
  const length=s.plan.handle.length,half=length/2,b=y-(grip.center+half)*k,h=k*length;
  return v+rect(a,b,21,h,blue)+dim(275,b,275,b+h,fmt(length))+
   rows(316,98,['Встроенная ручка '+side,'Стойка '+grip.sku,'Центр от низа '+fmt(grip.center),
    'Низ хвата '+fmt(grip.center-half),'Верх хвата '+fmt(grip.center+half),'Сохранить цельное стекло.'],34);
 }
 return v+dim(x,338,x+174,338,fmt(s.W))+rows(310,111,['Свободная стойка '+side,d.sku+'   ·   '+fmt(d.width)+' мм',
  'Длина '+fmt(s.parts[s.right?0:1].length)+' мм','Рез '+s.plan.angle+'°',
  ['MF 32','MF 34'].includes(s.code)?'Ручка по высоте стойки.':'Отдельной ручки на MZS нет.'],34);
}

function loadView(s){
 const l=s.load,warn=l.state!=='within'||s.plan.def.factory;
 const color=warn?amber:teal;
 let v=txt(20,94,'≈ '+kg(l.calculated),31,ink,700)+txt(662,92,'Петель в модели   '+s.axes.length,20,ink,700,'end')+
  txt(20,128,'Стекло   '+kg(l.glassKg)+'     /     Профили   '+kg(l.profileKg)+'     /     Для проверки   '+kg(l.mass),16,grey);
 v+=rect(20,151,644,8,rule);
 if(l.limit)v+=rect(20,151,644*Math.min(l.mass/l.limit,1),8,color);
 v+=txt(20,192,loadSummary(l),19,color,700);
 wrap(l.advice,61).forEach((row,i)=>{v+=txt(20,231+24*i,row,17,ink);});
 return v+line(20,301,661,301,rule)+txt(20,333,'Вес указан без уплотнителей, крепежа и отдельной ручки.',16,grey)+
  txt(20,361,'Сверить вес створки в сборе до запуска в производство.',16,grey);
}
export function detailSheet(s){
 const f=s.plan.def.factory,bars=s.plan.rails.length;
 const body=panel(38,142,'01   /   Стык профилей   ·   '+s.plan.angle+'°',jointView(s))+
  panel(748,142,'02   /   '+(f?'Посадка в корпусе   ·   '+f:'Присадка петли   ·   '+s.side),f?seatView(s):blumView(s))+
  panel(38,559,'03   /   '+(f?'Петлевая сторона   ·   '+s.plan.def.hingeStile.sku:bars?'Разделитель и накладка':'Открывание   ·   '+s.plan.def.freeStile.sku),
   f?specialView(s):bars?dividerView(s):edgeView(s))+
  panel(748,559,'04   /   Вес створки и нагрузка',loadView(s));
 return page(...head(s),body,'Увеличенные узлы');
}

function checkpoints(s){
 const f=s.plan.def.factory,p=s.ops.seats[0],hinge=s.plan.def.hingeStile;
 const checks=[
  ['Габарит и диагонали',size(s.W,s.H)+'   ·   Сравнить диагонали'],
  ['Стекло 4 мм',size(s.plan.glass.width,s.plan.glass.height)+(f==='MF 70'?'   ·   Безопасное':'')],
  ['Оси от низа фасада',s.axes.map(fmt).join('   /   ')],
  [p.host==='bottom'?'Крыша и дно':'Боковина',size(p.w,p.h)+'   ·   глубина '+fmt(p.depth)+(p.r?'   ·   R'+fmt(p.r):'')]
 ];
 if(p.host==='bottom'){
  const ten=f==='MF 10',D=ten?16:16.5;
  checks.push(['От боковины до паза',fmt(p.offset)+' − наложение '+fmt(D)+' = '+fmt(p.offset-D)],
   ten?['Опора после склейки','≥ 25   ·   накладка 160 × 80 × 18']:['Петлевая стойка','Выборка только в MF 20'],
   ['Угловая выборка с тыла','K 4   ·   R'+s.ops.mills[0].r+'   ·   проверить обе стороны']);
 }else if(f==='MF 50'){
  checks.push(['Заводские окна MF 52','58,2 (+0,1)   ·   между окнами 1684'],
   ['Подрезка от концов','По '+fmt((2650-s.H)/2)+' от хлыста 2650'],
   ['Крепёж угла','Сверить головку и пробную зенковку']);
 }else{
  checks.push(['Окна '+hinge.sku+' от края 1','15,2 × 75 R3   /   9,2 × 60 R3'],
   ['Глубина и сквозное окно','33,5   /   13,3   ·   сквозное 12,7 × 25'],
   ['Крепёж в боковине','От торца 10 и 30   ·   от оси ±24']);
 }
 return [...checks,['Масса в сборе, кг','Расчёт ≈ '+kg(s.load.calculated)+'   ·   взвесить с фурнитурой'],
  ['Угол и зазоры','До '+s.plan.def.angle+'°   ·   замерить ход без упора']];
}

export function trialSheet(s,{sample=false}={}){
 const f=s.plan.def.factory;
 if(!f)throw Error('Карта примерки предназначена для специальных петель Modus.');
 const mode=sample?'ОБРАЗЕЦ   /   Размеры для пробной сборки':'ПРОЕКТ   /   '+s.tag+'   ·   '+s.code+'   ·   '+size(s.W,s.H);
 let body=rect(38,138,1394,57,'#fff3df')+txt(55,174,'Пробная сборка   ·   Требуется проверка на образце',21,amber,700)+
  txt(1411,173,mode,18,amber,600,'end');
 body+=txt(40,232,'Дата __________________',17)+txt(327,232,'Мастер ______________________________',17)+
  txt(784,232,'Партия профиля и артикул петель __________________________________',17);
 const xs=[38,345,826,1116,1432];
 body+=rect(38,257,1394,43,wash);
 for(const [i,t] of ['Контроль','По проекту, мм','Факт А   /   низ, слева','Факт Б   /   верх, справа'].entries())
  body+=txt(xs[i]+13,285,t,18,teal,700);
 checkpoints(s).forEach(([name,nominal],i)=>{
  const y=300+i*45;
  body+=txt(51,y+29,name,17,ink,600)+txt(358,y+29,nominal,17)+line(38,y+45,1432,y+45,rule);
 });
 for(const x of xs)body+=line(x,300,x,705,rule);
 body+=txt(39,744,loadSummary(s.load),18,amber,650)+txt(1430,744,'Фактические размеры и результат вносит мастер.',17,amber,600,'end');
 wrap(s.load.advice,134).forEach((row,i)=>{body+=txt(39,776+i*22,row,17,ink);});
 for(const [i,label] of ['Крепёж затянут','Стекло без напряжения','Нет задевания','Зазоры стабильны'].entries()){
  const x=40+i*352;
  body+=rect(x,823,19,19,'white',grey)+txt(x+31,839,label,17);
 }
 body+=txt(40,889,'Замечания',17,grey,650)+line(155,890,1430,890,grey);
 for(const [i,label] of ['Примерка пройдена','Доработать и повторить','Ждём данных Modus'].entries()){
  const x=40+i*340;
  body+=rect(x,929,20,20,'white',ink)+txt(x+33,945,label,17,ink,650);
 }
 body+=txt(1060,945,'Подпись _________________________',17);
 return page('Карта проверки петель   /   '+f,s.code+'   ·   '+size(s.W,s.H)+' мм    /    '+s.side+'    /    '+s.axes.length+' шт.    /    '+s.finish+
  (s.unit?'    /    Модуль № '+s.unit:''),body,'Цех   ·   '+s.tag);
}
