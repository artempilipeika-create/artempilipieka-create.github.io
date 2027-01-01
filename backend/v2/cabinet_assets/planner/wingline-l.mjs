// Hettich WingLine L, grey, self closing, full overlay. MTA 934583200
// and 933582300, pp.4–5, 13. Only the double carriage + centre hinge B.
// Kept pure so the offline BAZIS worker can independently recompute the layout.
export function wingLinePlan(input){
 const check=(test,why)=>{if(!test)throw Error(why)};
 const kits={'9339477':[12,'left'],'9339389':[12,'right'],'9339352':[25,'left'],'9339344':[25,'right']};
 const keys=['article','width','height','depth','elevation','density','extra','measured'];
 check(input&&Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k)),
  'Задайте все параметры шкафа WingLine L.');
 const {article,width:w,height:h,depth,elevation,density,extra,measured}=input;
 check(typeof article==='string'&&Object.hasOwn(kits,article),'Выберите один из четырёх комплектов WingLine L.');
 const [limit,side]=kits[article],bottom=limit===25;
 check([w,h,depth,elevation].every(Number.isSafeInteger),'Введите размеры в целых миллиметрах.');
 check(depth>=250&&depth<=900,'Глубина пробного корпуса от 250 до 900 мм.');
 check(elevation>=0&&elevation<=3000,'Высота установки от 0 до 3000 мм.');
 check(!bottom||elevation>=70,'Для нижнего ведения нужно минимум 70 мм под дном. Из них 55 мм занимает фасад и 15 мм остаётся до пола.');
 check(Number.isFinite(density)&&density>=300&&density<=1200&&Number.isFinite(extra)&&extra>=0&&extra<=25,
  'Проверьте плотность плиты и добавочную массу на одну створку.');
 check(measured===null||Number.isFinite(measured)&&measured>0&&measured<=100,'Укажите массу более тяжёлой створки с ручкой или очистите поле.');
 const width=(w-9)/2,height=h-2+(bottom?55:-2),floor=elevation+(bottom?-55:2);
 check(width>=250&&width<=600,'Ширина одной створки должна быть 250–600 мм. Ширина корпуса от 509 до 1209 мм.');
 const max=bottom?2600:1700;
 check(height>=500&&height<=max,'Получилось '+height+' мм по высоте створки. Для '+article+' требуется 500–'+max+' мм.');
 const weight=measured??(width*height*18*density/1e9+extra);
 check(weight<=limit,'Масса одной створки '+(Math.ceil(weight*100)/100)+' кг превышает '+limit+' кг. '+(bottom?'Измените материал или размеры.':'Проверьте комплект на 25 кг с нижним ведением.'));
 const count=2+[[1000,8],[1700,14],[2200,17],[2400,25]].filter(([y,kg])=>height>y||weight>kg).length;
 // Levels above the underside of the base. Both series start 90.5 above the deck.
 const levels=top=>Array.from({length:count},(_,i)=>Math.round((108.5+(top-108.5)*i/(count-1))*2)/2);
 const body=levels(h-129.5),middle=levels(h-65.5),runner=[h-65.5,h-129.5,...(bottom?[-26.5]:[])];
 check(body.every((v,i)=>!i||v-body[i-1]>=280),'Между петлями должно быть не менее 280 мм. Увеличьте высоту корпуса или уменьшите массу створки.');
 const a=side==='left'?'left':'right',b=side==='left'?'right':'left',sign=a==='left'?1:-1;
 const holes=[];
 // Local panel coordinates. X on doors from the left as seen from outside,
 // on side panels from front edge. Y from finished bottom edge of that part.
 const add=(part,x,y,d,l,group)=>holes.push({part,x,y,diameter:d,depth:l,group});
 const door=(s,x,y,d,l,group)=>add('door-'+s,x,y+(bottom?55:-2),d,l,group);
 for(const y of body){
  const u=x=>a==='left'?x:width-x;
  door(a,u(21.5),y,35,13,'Sensys');
  for(const d of [-1,1]){
   door(a,u(27),y+d*26,2,10,'Sensys');
   add(a,37,y+d*16,2,12,'9071576');
  }
 }
 for(const y of middle)for(const d of [-16,16]){
  door('left',width-14.5,y+d,5,13,'B');
  door('right',14.5,y+d,5,13,'B');
 }
 for(const y of runner){
  const u=x=>b==='left'?x:width-x;
  door(b,u(22.5),y,35,13,article);
  for(const d of [-13.5,13.5])door(b,u(42.5),y+d,5,13,article);
 }
 for(const [i,p] of holes.entries()){
  const face=p.part.startsWith('door-'),r=p.diameter/2;
  check(Math.min(p.x,p.y,(face?width:depth)-p.x,(face?height:h)-p.y)>r&&p.depth<18,
   'Присадка выходит за кромку. Проверьте габариты.');
  for(const q of holes.slice(0,i))check(p.part!==q.part||Math.hypot(p.x-q.x,p.y-q.y)>r+q.diameter/2,'Пересечение отверстий.');
 }
 const rail=w-38,profile=bottom?'9339500':'9339507';
 const sets3=count===3?1:count>=5?count-4:0,sets2=(count-3*sets3)/2;
 const bom=[
  [article,'Комплект '+limit+' кг · '+(a==='left'?'левый':'правый'),1],
  [profile,(bottom?'Два профиля':'Верхний профиль')+' 1200 мм · рез '+rail+' мм',1],
  ['9071205','Sensys 8645i · TH 52',count],
  ['9071576','Планка 1,5 мм · 37 × 32',count],
  ['9339492','Средние петли B · по 2 шт.',sets2],
  ['9339496','Средние петли B · по 3 шт.',sets3]
 ].filter(row=>row[2]);
 return {input:{...input},article,limit,side:a,sign,bottom,width,height,weight,count,body,middle,runner,holes,rail,profile,floor,bom};
}
