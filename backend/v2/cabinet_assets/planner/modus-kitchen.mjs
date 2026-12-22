// Shared by the native fragment builder and the local constructor preview.
// All distances in mm. A span is always the clear length before caps or corners.
export function ledSchedule(length,channels,stock,side='left'){
 if(!Number.isFinite(length)||length<=0||length>12000||![1,2].includes(channels)||
    ![2000,3000,4000].includes(stock)||!['left','right'].includes(side))throw Error('Проверьте длину и вывод профиля LED.');
 const pieces=[],joints=[];
 for(let x=0;x<length;x+=stock){
  if(x)joints.push(x);
  pieces.push(Math.min(stock,length-x));
 }
 const note='LED · '+channels+' × '+length+' мм · рассеиватель на канал '+pieces.join(' + ')+
  ' мм · '+(joints.length?'стыки от левого края '+joints.join(' / ')+' мм':'без стыков')+
  ' · выводов '+channels+' '+(side==='left'?'слева':'справа')+' у торца профиля · сверлить по месту';
 return {pieces,joints,channels,side,outlets:Array.from({length:channels},(_,i)=>({channel:i+1,x:side==='left'?0:length})),note};
}

export function layoutModusKitchen(catalogue,sku,opts={}){
 const fail=msg=>{throw new RangeError(sku+' · '+msg)};
 const valid=(v,msg)=>{if(!v)fail(msg)};
 const num=(v,min=0)=>{valid(Number.isFinite(v)&&v>min,'Проверь размер в миллиметрах');return v};
 const round=v=>Math.round(v*100000)/100000;
 const item=catalogue.items[sku];valid(Object.hasOwn(catalogue.items,sku),'Неизвестный артикул');
 const p={...catalogue.profiles[item.baseCode],...item};
 const shade=opts.color??p.color;
 valid(p.colors.includes(shade),'Этой отделки нет в таблице Modus');
 const code=(p.group==='rp'&&!item.fixed?p.baseCode:sku)+' '+shade;
 const span=num(opts.span??p.sample), mode=opts.mode??'raw';
 valid(['raw','outer','inner'].includes(mode),'Неизвестная установка');
 valid(mode==='raw'||sku==='TW 06','Две схемы заглушек есть у TW 06');
 valid(!p.fixed||span===p.sample,'Готовая ручка не растягивается. Выбери другой размер');
 const ret={sku,code,shade,mode,span,p,cut:span,start:0,ops:[],bom:[],warnings:[]};
 const op=(type,data)=>ret.ops.push({type,...data});
 const add=(code,qty,unit='шт.')=>{valid(Number.isFinite(qty)&&qty>0,'Нулевой расход');ret.bom.push({code,qty:round(qty),unit})};
 const warn=s=>ret.warnings.push(s);
 const vertical=p.group==='vertical'||p.group==='appliance';
 const lengthAxis=vertical?'y':'x';
 valid(!opts.ends||p.group==='lower','Примыкания доступны только для нижних KB');
 valid(opts.pitch==null||p.group==='rt','Шаг выбирают только для RT');
 valid(mode==='raw'||span>(mode==='inner'?4:3.4),'Не хватает места для двух заглушек');
 ret.axis=lengthAxis;
 if(p.group==='tw'){
  const t=opts.thickness??p.base, H=opts.height??720, W=opts.width??span;
  num(t);num(H);num(W);
  valid(p.glass?t===16:sku==='TW 06'?t>=18&&t<=19:t>=16&&t<=18,'Проверь толщину основы фасада');
  if(!p.glass&&t!==18)warn('Проверьте положение задней полки профиля на образце выбранной толщины.');
  if(p.glass)valid((opts.glass??4)===4,'Нужна облицовка стеклом 4 мм');
  const inside=mode==='inner', [groove,depth,edge]=p.groove;
  const localDepth=inside?11:depth;
  valid(H>p.sub+localDepth,'Не хватает высоты под паз');
  const x=inside?opts.offset??(W-span)/2:0;
  if(inside)valid(Number.isFinite(x)&&x>0&&x+span<W,'Для внутренней TW 06 оставь материал с двух сторон выреза');
  else valid(W===span,'Ширина торца должна совпадать с пролётом ручки');
  ret.panel={width:W,finished:H,height:round(inside?H:H-p.sub),thickness:t,edge:opts.edge??'bottom'};
  ret.origin=x;
  valid(['bottom','top'].includes(ret.panel.edge),'Выбери нижний или верхний торец');
  if(inside)op('notch',{x,span,depth:28});
  if(mode!=='raw'){
   ret.start=inside?2:1.7;
   ret.cut=round(span-2*ret.start);
   add('TW 06 · заглушка '+(inside?'внутренняя':'внешняя'),2);
  } else if(sku==='TW 06')warn('Отрезок без заглушек. Для фасада выбери внешнюю или внутреннюю установку.');
  op('groove',{x,span,width:groove,depth:localDepth,fromFace:edge,axis:round(edge+groove/2),baseDepth:inside?28:0});
  if(mode==='raw'&&sku!=='TW 06')warn('Паз указан по минимальному размеру Modus. Проверьте натяг зубцов пробной посадкой.');
  if(p.glass)op('glass',{thickness:4,clearance:1.3});
  op('glue',{length:ret.cut});
 } else if(p.group==='upper'){
  const t=num(opts.thickness??(sku==='KB 94'?16:18));
  valid(t<=p.seat&&t>=p.seat-.51,'Посадка '+p.seat+' мм. Измени толщину дна или согласуй выборку');
  if(sku==='KB 94')warn('Перед серией проверьте посадку 16,5 мм и зазор до выступов профиля.');
  const depth=num(opts.depth??300);
  valid(depth>p.sub+p.groove[1],'Малая глубина дна');
  ret.panel={depth:round(depth-p.sub),thickness:t,finished:depth};
  op('groove',{width:p.groove[0],depth:p.groove[1],axis:round(t/2),span});
 } else if(p.group==='lower'){
  const ends=opts.ends??['plain','plain'];
  valid(Array.isArray(ends)&&ends.length===2,'Нужны два торца');
  const loss=ends.map((kind,i)=>{
    valid(['plain','capInside','capOutside','cornerInside','cornerOutside'].includes(kind),'Неизвестное примыкание');
    if(kind==='plain')return 0;
    const corner=kind.startsWith('corner');
    const name=corner?'уголок':'заглушка';
    add(sku+' '+shade+' · '+name+' '+(kind.endsWith('Inside')?'внутр.':'внеш.'),1);
    if(p.led&&!corner)warn('Проверь припуск на заглушку '+sku+' по образцу.');
    if(corner&&!p.led)op('mitre',{at:i?'right':'left',angle:45,kind});
    return corner?(p.led?26:0):(p.led?0:2);
  });
  ret.cut=round(span-loss[0]-loss[1]);ret.start=loss[0];
  const [depth,height,radius]=p.recess;
  op('recess',{height,depth,radius,form:p.form});
  op('brackets',{fromRecess:[41,23],fromFront:[depth+41,depth+23],fromTop:p.axis});
  add('Комплект креплений KB '+p.form,1,'компл.');
 } else if(p.group==='vertical'){
  valid((opts.gap??30)===30,'Нужен промежуток 30 мм под основание профиля');
  op('vertical',{gap:30,lip:12,axis:20.5,screw:4.2,sides:sku==='KB 81'?2:1});
  warn('Высоты крепления по месту. Сверь с полками и фурнитурой.');
 } else if(p.group==='appliance'){
  op('compensator',{leg:43,depth:16.3});
 } else if(p.group==='rp'){
  if(p.fixed){
   op('mountRP',{centers:p.fix,fromFreeLip:p.fromLip,diameter:4.5,countersink:8});
   add('Саморез для RP · подобрать по толщине фасада',p.fix.length);
  }else warn('Отрезок RP из хлыста 3100. Отверстия под саморезы разметить по месту.');
 } else if(p.group==='rt'){
  const pitch=opts.pitch??p.pitch[0];
  valid(p.pitch.includes(pitch),'Выбери один из двух заводских шагов');
  op('mountRT',{pitch,centers:[(span-pitch)/2,(span+pitch)/2],offset:8.75,threadDepth:5});
  add('Винт RT · сверить резьбу',2);
  warn('Диаметр резьбы и скосы концов RT сверить по образцу. Автосверление фасада отключено.');
 }
 valid(ret.cut>0&&ret.cut<=p.stock,'Длина отрезка выходит за пределы хлыста '+p.stock+' мм');
 if(opts.light){
  valid(p.led,'В этом профиле нет штатного канала для подсветки');
  const led=num(opts.strip??8),max=p.led===2?15:10;
  valid(led>=5&&led<=max,'Допустимая ширина ленты 5–'+max+' мм');
  const shade=opts.diffuser??'white';
  valid(shade==='white'||shade==='black'&&p.led===1,'Рассеиватель не указан для этой серии');
  const stock=p.led===2?2000:shade==='black'?3000:4000;
  const diffuser=p.led===2?16.3:10.2;
  ret.light={channels:p.led,width:led,shade,diffuser,stock};
  ret.ledPlan=ledSchedule(ret.cut,p.led,stock,opts.feed);
  const amount=ret.cut*p.led/1000;
  add('Рассеиватель '+diffuser+' мм '+(shade==='black'?'чёрный':'белый'),amount,'пог. м');
  add('Лента LED '+led+' мм',amount,'пог. м');
  if(ret.cut>stock)warn('Нужен стык рассеивателя. Длина '+stock+' мм.');
 }
 ret.bom.unshift({code,qty:p.fixed?1:round(ret.cut/1000),unit:p.fixed?'шт.':'пог. м'});
 return ret;
}

export function bindKitchenProfile(catalogue,row,items){
 const opts=Object.fromEntries(Object.entries(row).filter(([k,v])=>v!=null));
 const item=catalogue.items[row.sku], p=catalogue.profiles[item?.baseCode];
 if(!p)throw Error('Неизвестный профиль.');
 if(!row.host)return opts;
 const host=items.find(v=>v.item_id===row.host);
 if(!host)throw Error('Деталь удалена. Выберите другую привязку.');
 if(['tw','rp','rt'].includes(p.group)){
   if(host.blank_axis!=='front'||host.blank_front_material||host.blank_front_frame)throw Error('Выберите плитный фасад.');
   if(p.group==='tw'){
     opts.height=host.height;opts.thickness=host.blank_thickness_mm;
     if(opts.mode==='inner')opts.width=host.width;else opts.span=host.width;
   }else if(opts.span>host.width)throw Error('Ручка выходит за ширину фасада.');
 }else if(p.group==='upper'){
   if(host.assistant_carcass?.spec?.kitchenKB&&host.item_id.endsWith(':bottom'))throw Error('Профиль KB уже задан в шкафу.');
   if(host.blank_axis!=='horizontal')throw Error('Выберите горизонтальную панель.');
   opts.span=host.width;opts.depth=host.depth;opts.thickness=host.blank_thickness_mm;
 }else if(p.group==='vertical')opts.span=host.height;
 else if(p.group==='lower')opts.span=host.width;
 return opts;
}
export function resolveKitchenProfile(catalogue,row,items){
 const options=bindKitchenProfile(catalogue,row,items);
 const result=layoutModusKitchen(catalogue,row.sku,options);
 const n=row.count??1;
 if(!Number.isInteger(n)||n<1||n>100)throw Error('Количество от 1 до 100 целых штук.');
 return {options,result,lines:result.bom.map(b=>({...b,qty:+(b.qty*n).toFixed(5)}))};
}
export function exportIssue(result){
 if(result.warnings.some(t=>t.includes('припуск на заглушку')))return 'Для заглушек со светом сначала уточните длину отрезка.';
 if(result.light&&result.cut>result.light.stock)return 'Перед передачей в БАЗИС разделите рассеиватель на отрезки.';
 return '';
}
export function cuttingSchedule(catalogue,rows,items){
 return rows.map(row=>{
   const {options,result}=resolveKitchenProfile(catalogue,row,items);
   const issue=exportIssue(result);
   if(issue)throw Error(issue);
   const {sku,count=1}=options;
   const settings={};
   for(const k of ['color','span','height','width','depth','thickness','strip','pitch','gap','mode','diffuser','ends','light']){
     if(options[k]!=null)settings[k]=options[k];
   }
   // A local BAZIS operator receives no client names, project IDs or executable code.
   return {sku,count,settings};
 });
}
