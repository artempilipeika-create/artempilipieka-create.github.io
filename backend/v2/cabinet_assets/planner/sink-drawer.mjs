import catalogue from './sink-drawer-kits.json' with {type:'json'};

import tandem from './sink-tandembox.json' with {type:'json'};

export const sinkTypes={
 tbc16:'TANDEMBOX antaro C · BLUMOTION · 16 мм',
 tbd16:'TANDEMBOX antaro D · BLUMOTION · 16 мм',
 tbc18:'TANDEMBOX antaro C · BLUMOTION · 18 мм',
 tbd18:'TANDEMBOX antaro D · BLUMOTION · 18 мм',
 tbct:'TANDEMBOX antaro C · TIP-ON BLUMOTION · 16 мм',
 tbdt:'TANDEMBOX antaro D · TIP-ON BLUMOTION · 16 мм',
 strip:'LEGRABOX C · цельное П-образное дно с планкой',
 c:'LEGRABOX C · две секции без планки',
 m:'LEGRABOX M · две секции на общем фасаде',
};
export const sinkFinishes={grey:'Серый Орион',white:'Белый',black:'Чёрный'};
export const sinkColors=model=>model.startsWith('tb')?{white:'Белый шёлк',grey:'Серый Орион',silver:'Серый металлик'}:sinkFinishes;
export const sinkLengths=q=>Object.values(q.model.startsWith('tb')?tandem:catalogue).filter(k=>k.kind===q.model&&k.finish===q.finish).map(k=>k.length).sort((a,b)=>a-b);
export function sinkSettings(model,previous={}){
 return {bowl:195,pipesWidth:200,pipesDepth:230,offset:0,gap:10,...previous,
  finish:Object.hasOwn(sinkColors(model),previous.finish)&&sinkLengths({model,finish:previous.finish}).length?previous.finish:model.startsWith('tb')?'white':'grey',
  model,left:0,right:0,guide:0,measured:false};
}
export function sinkPlan(s){
 const {width:W,depth:D,height:H,sinkDrawer:q}=s;
 const fit=(n,message,fix)=>{if(n>0)throw Error(message+' Не хватает '+Math.ceil(n)+' мм. '+fix);};
 if(!q||!Object.hasOwn(sinkTypes,q.model)||!Object.hasOwn(sinkColors(q.model),q.finish))throw Error('Выберите исполнение и цвет ящика Blum под мойку.');
 if(s.kitchenModel&&s.kitchenModel!=='base-sink'||s.thickness!=null&&s.thickness!==18||s.kitchenBasket||s.shelves||s.drawerBanks?.length)
  throw Error('Для шуфляды нужен свободный прямой корпус под мойку из плиты 18 мм.');
 fit(600-W,'Узкий корпус.','Увеличьте ширину до 600 мм.');
 if(W>1200)throw Error('Для этой шуфляды выберите тумбу до 1200 мм.');
 const strip=q.model==='strip',m=q.model==='m',lw=W-36,span=lw-35;
 for(const [key,min,max] of [['bowl',1,2000],['pipesWidth',1,1200],['pipesDepth',1,1200],['gap',1,100],['offset',-600,600]]){
  if(!Number.isInteger(q[key])||q[key]<min||q[key]>max)throw Error('Заполните габариты чаши, коммуникаций и зазор целыми миллиметрами.');
 }
 const lengths=sinkLengths(q),nl=q.guide||lengths.filter(n=>n+5<=D).at(-1)||lengths[0];
 const codeKey=[q.model,q.finish,nl].join('-');
 const kit=(q.model.startsWith('tb')?tandem:catalogue)[codeKey];
 if(!kit||!Number.isInteger(q.guide)||!lengths.includes(nl))throw Error('Нет сборки этой длины и цвета. Верните автоматическую длину.');
 fit(nl+5-D,'Направляющие '+nl+' мм упираются в заднюю плоскость.','Увеличьте глубину или выберите более короткую сборку.');
 const origin=H-Math.max(q.bowl+q.gap,120)-kit.frame[1],seam=origin-40,low=seam+15,high=H-30;
 fit(261-seam,'Под чашей мало высоты для профиля и дверей.','Поднимите корпус по высоте или выберите низкий M.');
 if(kit.stock){
  if(q.left!==0||q.right!==0||W>900||W%4)throw Error('Для TANDEMBOX под мойку нужен корпус 600–900 мм с шагом 4 мм без ручной настройки боковых секций.');
  if(kit.gap&&lw>699)throw Error('Для широкого ящика требуется отдельная проверка синхронизации TIP-ON. Выберите BLUMOTION или проём до 699 мм.');
  const stock=kit.stock,frontGap=kit.gap,wing=50+(lw-364)/4,spw=lw-150-2*wing,zLimit=D-150;
  const clearanceLeft=(spw-q.pipesWidth)/2+q.offset,clearanceRight=(spw-q.pipesWidth)/2-q.offset;
  fit(q.gap-Math.min(clearanceLeft,clearanceRight),'Сифон или трубы задевают внутреннюю царгу TANDEMBOX.','Уточните смещение или увеличьте ширину корпуса.');
  fit(q.pipesDepth+q.gap-zLimit,'Трубы задевают перемычку.','Увеличьте глубину корпуса.');
  const depth=nl-8-stock,base=origin+(frontGap?12:9),z=D/2+frontGap;
  const boards=[],add=(key,name,axis,w,h,x,y,pos)=>boards.push({key:'sink-'+key,name,axis,w,h,x,y,z:pos});
  add('base','Дно П-образное TANDEMBOX','horizontal',lw-75,depth,0,base+16-stock,z-depth/2);
  for(const [tag,label,sign] of [['left','слева',-1],['right','справа',1]])
   add(tag+'-rear','Задняя стенка '+label,'back',wing-12,84,sign*(lw-75-wing)/2,base,z-nl+8+stock/2);
  add('bridge','Передняя перемычка TANDEMBOX','back',lw-75-2*(wing-6),71,0,base+16,z-150+stock/2);
  const cut={cutout_width:spw+75,cutout_offset:0,cutout_depth:depth-140};
  return {seam,low,high,origin,left:wing,right:wing,nl,boards,cut,span:lw-75,zLimit,clear:spw,clearanceLeft,clearanceRight,
   stock,frontGap,kits:[{code:codeKey,source:kit,x:0,width:lw,keys:boards.map(b=>b.key)}]};
 }
 const zLimit=D-(strip?150:0);
 fit(q.pipesDepth+q.gap-zLimit,'Коммуникации выходят за свободную глубину.','Увеличьте глубину тумбы.'+(strip?' Можно выбрать две секции без планки.':''));
 // The clearance is measured to the steel side, not to the edge of the bottom.
 const wing=(side,manual)=>{
  if(manual!==0&&(!m||!Number.isInteger(manual)||manual<125||manual>155))throw Error('Ширина дна M от 125 до 155 мм, 0 для автоподбора.');
  const available=(span-q.pipesWidth)/2+side*q.offset-q.gap-11;
  const n=m?(manual||Math.max(125,Math.min(155,Math.floor(available)))):strip?111:112;
  fit(n-available,'Сифону тесно '+(side===1?'слева.':'справа.'),'Сместите коммуникации или увеличьте ширину корпуса на '+Math.ceil((n-available)*2)+' мм.'+(manual?' Можно уменьшить секцию.':''));
  return n;
 };
 const left=wing(1,q.left),right=wing(-1,q.right),depth=nl-10,y=origin+(m?24.4:25.4);
 const boards=[],kits=[],add=(key,name,axis,w,h,x,Y,z)=>boards.push({key:'sink-'+key,name,axis,w,h,x,y:Y,z});
 const place=(code,x,width,keys)=>kits.push({code,source:catalogue[code],x,width,keys});
 const code=codeKey;
 if(strip)add('base','Дно П-образное','horizontal',span,depth,0,y,D/2-depth/2);
 for(const [tag,label,dir,n] of [['left','слева',-1,left],['right','справа',1,right]]){
  const x=dir*(span-n)/2;
  if(!strip)add(tag+'-bottom','Дно '+label,'horizontal',n,depth,x,y,D/2-depth/2);
  add(tag+'-rear','Задняя стенка '+label,'back',n-3,m?63:148,x,y+16,D/2-depth+8);
  if(m)place(code,x,n+35,['sink-'+tag+'-bottom','sink-'+tag+'-rear']);
 }
 if(strip)add('bridge','Передняя перемычка','back',lw-247,63,0,y+16,D/2-142);
 if(m)place('rail-zn-'+nl,0,lw,[]);
 else place(code,0,lw,boards.map(b=>b.key));
 const cut=strip?{cutout_width:span-222,cutout_offset:0,cutout_depth:depth-138}:null;
 return {seam,low,high,origin,left,right,nl,boards,kits,cut,span,zLimit,clear:span-left-right-22,
  clearanceLeft:(span-q.pipesWidth)/2+q.offset-left-11,clearanceRight:(span-q.pipesWidth)/2-q.offset-right-11};
}
export const sinkMeasureMessage='Подтвердите замеры чаши, сифона и труб в разделе «Мойка» перед выгрузкой.';
