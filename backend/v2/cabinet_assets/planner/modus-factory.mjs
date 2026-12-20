// Modus, «Техническое описание профилей серии MF», pp. 62–76.
// Front view. Origin at the bottom left, +Z into the room. All values in mm.
// Also evaluated by the native worker. No customer coordinates or properties.
export function factoryAxes(def,H){
 const family=def.factory;
 // 2650 - 2*424.8 - 2*58.2 = 1684 clear between the factory slots.
 const edge=family==='MF 50'?(H-1684-58.2)/2:family==='MF 10'?11:family==='MF 20'?10.25:Math.min(100,H/2-38);
 const n=family==='MF 70'?Math.max(2,Math.ceil(H/750)):2;
 if(family==='MF 70'&&edge<85.5)throw Error('Для окон PIN MF 70 увеличьте высоту створки минимум до 248 мм.');
 return Array.from({length:n},(_,i)=>Math.round((edge+(H-2*edge)*i/(n-1))*1000)/1000);
}
export function factoryWork(code,def,W,H,right){
 const mm=n=>Math.round(n*1000)/1000;
 const family=def.factory,axes=factoryAxes(def,H),fittings=[],bores=[],mills=[];
 const side=+right,x=d=>right?mm(W-d):mm(d);
 const drill=(part,X,Y,dia,rim,reference=false)=>bores.push({part,kind:'corner',point:[mm(X),mm(Y),0],
   axis:[0,0,1],dia,rim,angle:rim?90:0,depth:rim?mm((rim-dia)/2):0,reference});
 for(const east of [false,true])for(const high of [false,true]){
  const a=east?-1:1,b=high?-1:1,lip=east===right?def.start:def.end;
  const X=u=>mm((east?W:0)+a*(lip+u)),Y=v=>mm((high?H:0)+b*v);
  const point=[X(0),Y(0),0],part=high?3:2,sku='Уголок '+family;
  const points=[];
  if(family==='MF 10'||family==='MF 20'){
   const ten=family==='MF 10';
   const across=ten?94:60,up=ten?62:39.5;
   // Joined L pocket. Dimensions on MF 10 include K, on MF 20 start at K.
   mills.push({part,kind:'joint',x:X(4),y:Y(4),a,b,w:across-4,h:up-4,
     rail:ten?14:12.5,stile:ten?14:12,r:ten?7:4,side:+east});
   if(ten){
    for(const d of [71,87]){drill(+east,X(11),Y(d),4.2,8);points.push([X(11),Y(d),0]);}
    for(const d of [103,119]){drill(part,X(d),Y(11),4.2,8);points.push([X(d),Y(11),0]);}
   }
   fittings.push({sku,point,a,b,span:ten?11:10,points});
  }else{
   const pin=family==='MF 70',span=pin?10.6:10.3;
   for(const d of pin?[20.5,40.5]:[19.8,39.8]){
    const L=[X(span),Y(d),0],B=[X(d),Y(span),0];
    points.push(L,B);
    drill(+east,L[0],L[1],4.5,pin?8.5:8,!pin);
    drill(part,B[0],B[1],4.5,pin?8.5:8,!pin);
   }
   fittings.push({sku,point,a,b,span,points});
  }
 }
 if(family==='MF 70')for(const y of axes){
  for(const [inset,w,h,r,depth] of [[1,15.2,75,3,33.5],[1,9.2,60,3,13.3],[0,12.7,25,0,0]])
   mills.push({kind:'pin',part:side,x:x(inset),y,w,h,r,depth,a:right?-1:1});
 }
 const seats=axes.map((y,i)=>{
  const horizontal=family==='MF 10'||family==='MF 20';
  const base={y,host:horizontal?(i?'top':'bottom'):right?'right':'left'};
  if(horizontal)return {...base,offset:family==='MF 10'?27:20.5,
    w:family==='MF 10'?108:57.5,h:family==='MF 10'?12:10,depth:family==='MF 10'?47:42,r:family==='MF 10'?6:5};
  return {...base,w:family==='MF 50'?36:35,h:36,depth:12,r:family==='MF 70'?4:0};
 });
 return {axes,seats,bores,mills,fittings};
}
export function factoryNote(code,def){
 return ({
  'MF 10':'Паз в крыше и дне 108 × 12 мм, R6, глубина 47 мм. Усиление 18 мм в зоне петли. Проверить склейку и наложение.'+
   (code==='MF 12'?' Для ручки сохранить прямой торец, запил сзади до 28 мм.':''),
  'MF 20':'Две скрытые петли на крыше и дне. Выборка под петлю только в MF 20. Стекло 4 мм.',
  'MF 50':'Стойка MF 52 с двумя готовыми окнами. Подрезать поровну с двух концов. Боковина 36 × 36 мм, глубина 12 мм. Зенковка расчётная.',
  'MF 70':'Петли PIN. Число петель расчётное, подтвердить по нагрузке. Только безопасное стекло 4 мм, раскрой до закалки.'
 })[def.factory];
}
