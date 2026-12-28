import {estimateMoney} from './pricing-currency.mjs';

const element=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
const button=(text,onclick)=>Object.assign(element('button',text,'secondary'),{type:'button',onclick});
const format=value=>Number(value).toLocaleString('ru-BY',{maximumFractionDigits:4});
const cents=v=>Math.round(Number(v)*100);
const money=(q,n)=>n==null?'Уточняется':estimateMoney(n/100,q.currency);
const stockKey=/^sheet:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9]{1,3}(\.[0-9]{1,6})?$/;
function line(text,amount='',extra=''){
 const e=element('div','','estimate-explain-line'),description=element('div',text);
 if(extra)description.append(element('small',extra));
 e.append(description,element('b',amount));return e;
}
function section(title,value=''){
 const e=element('details','','estimate-section estimate-explain'),head=element('summary');
 head.append(element('strong',title),element('span',value));e.append(head);return e;
}

export function projectStock(scene,key,stock,verified){
 if(!stockKey.test(key))throw Error('Для сохранения нужен декор из каталога.');
 const estimateOffcuts={...scene.estimateOffcuts},estimateSheetCounts={...scene.estimateSheetCounts};
 if(stock.length)estimateOffcuts[key]=structuredClone(stock);else delete estimateOffcuts[key];
 if(verified)estimateSheetCounts[key]={...verified};else delete estimateSheetCounts[key];
 if(stock.length>100)throw Error('На один декор допускается до 100 остатков.');
 if(Object.keys(estimateSheetCounts).length>100||Object.keys(estimateOffcuts).length>100||
    Object.values(estimateOffcuts).reduce((n,list)=>n+list.length,0)>1000)
  throw Error('Для проекта доступно до 100 декоров и до 1000 остатков.');
 return {estimateOffcuts,estimateSheetCounts};
}
export function confirmedCount(plan,saved){
 if(!saved||!plan?.planHash||saved.planHash!==plan.planHash)return null;
 return Number.isInteger(saved.count)&&saved.count>=(plan.lowerBound||1)&&saved.count<=plan.blocks.length?saved.count:null;
}

// Coordinates measured from the usable field, without factory trim. Maintain
// one fixed block per continuous grain group, exactly as in the server plan.
const mm=v=>Math.round(v*1e6), unscale=v=>v/1e6;
function original(plan){
 const bins=(plan.positions??[]).map(sheet=>({length:plan.length,width:plan.width,
  parts:sheet.map(([x,y,i])=>[x,y,plan.blocks[i][0],plan.blocks[i][1],i])}));
 return {count:plan.count,used:0,placements:0,bins};
}
function pack(plan,stock,horizontal,byLength){
 const kerf=mm(plan.kerf);
 const marginL=mm(plan.length)-mm(plan.usableLength),marginW=mm(plan.width)-mm(plan.usableWidth);
 function newBin(length,width,oldIndex){
  const l=mm(length)-marginL,w=mm(width)-marginW;
  if(!Number.isFinite(l)||!Number.isFinite(w)||Math.min(l,w)<=0)throw Error('Размер остатка меньше припуска на обрезку.');
  if(length>plan.length||width>plan.width)throw Error('Остаток больше текущего формата. Проверьте размеры.');
  return {length,width,oldIndex,parts:[],free:[[0,0,l,w]]};
 }
 const bins=stock.map(({length,width},i)=>newBin(length,width,i));
 bins.sort((a,b)=>a.length*a.width-b.length*b.width);
 const sorted=plan.blocks.map(([l,w,turn],i)=>({length:mm(l),width:mm(w),turn,i,area:l*w,long:Math.max(l,w)}))
   .sort((a,b)=>(byLength&&b.long-a.long)||b.area-a.area||b.long-a.long||a.i-b.i);
 for(const {length,width,turn,i} of sorted){
   let best;
   const orientations=turn?[[length,width],[width,length]]:[[length,width]];
   for(const bin of bins){
    for(const [index,[,,a,b]] of bin.free.entries()){
     for(const [l,w] of orientations){
       if(l>a||w>b)continue;
       if(!best||a*b<best.area)best={bin,index,l,w,area:a*b};
     }
    }
    if(best)break;
   }
   if(!best){
    const fit=orientations.find(([l,w])=>l<=mm(plan.usableLength)&&w<=mm(plan.usableWidth));
    if(!fit)throw Error('Нужна проверка формата листа.');
    const bin=newBin(plan.length,plan.width);
    bins.push(bin);best={bin,index:0,l:fit[0],w:fit[1]};
   }
   const {bin,index,l,w}=best;
   const [[x,y,a,b]]=bin.free.splice(index,1);
   if(a-l>kerf)bin.free.push([x+l+kerf,y,a-l-kerf,horizontal?w:b]);
   if(b-w>kerf)bin.free.push([x,y+w+kerf,horizontal?a:l,b-w-kerf]);
   bin.parts.push([unscale(x),unscale(y),unscale(l),unscale(w),i]);
 }
 const old=bins.filter(b=>b.oldIndex!=null&&b.parts.length);
 return {count:bins.length-stock.length,used:old.length,placements:old.reduce((n,b)=>n+b.parts.length,0),
         bins:bins.filter(b=>b.parts.length)};
}
export function remnantPlan(plan,stock){
 if(!stock.length)return original(plan);
 let best=pack(plan,stock,false,false);
 // Test both guillotine directions and two cutting orders for normal orders.
 // Very large projects retain the original one-pass bound.
 if(best.count>0&&plan.blocks.length<=500){
  for(const [horizontal,long] of [[true,false],[false,true],[true,true]]){
   const test=pack(plan,stock,horizontal,long);
   if(test.count<best.count||test.count===best.count&&test.used<best.used)best=test;
  }
 }
 return best.count>plan.count?original(plan):best;
}
export function remainingSheets(plan,stock){
 const {count,used,placements}=remnantPlan(plan,stock);
 return {count,used,placements};
}
export function comparison(row,plan,stock=[],verified){
 const byArea=row.base==null?null:cents(row.base);
 if(!plan)return {byArea,byMap:null,withStock:null};
 const saved=confirmedCount(plan,verified);
 const price=n=>!n?0:row.baseUnit==null||byArea==null?null:cents(row.baseUnit*plan.length*plan.width/1e6*n);
 const byMap=price(saved??plan.count);
 try{
  const result=remnantPlan(plan,stock);
  // A difference between the workshop count and the preliminary map is
  // never a saving by itself. Require an actual reduction on the same layout.
  const preferSaved=saved!=null&&(saved<result.count||result.count>=plan.count);
  const count=preferSaved?saved:result.count;
  return {byArea,byMap,withStock:price(count),saved,price,count,result,preferSaved};
 }catch(error){return {byArea,byMap,withStock:null,saved,price,error:error.message};}
}

function svg(tag,attrs){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
 return node;
}
function diagram(plan,bins,names,title){
 if(!bins.length)return null;
 const box=element('details','','estimate-map'),select=element('select'),art=element('div'),note=element('p');
 box.append(element('summary',title),select,art,note);
 select.setAttribute('aria-label','Лист или остаток для просмотра');
 let serial=0;
 function draw(){
  const bin=bins[Number(select.value)],l=bin.length,w=bin.width;
  const sheet=svg('svg',{viewBox:'0 0 '+l+' '+w,width:'100%',role:'img','aria-label':title});
  sheet.append(svg('rect',{width:l,height:w,fill:'#ecece6'}));
  const dx=Number(plan.trim?.trim_left_mm??0),dy=Number(plan.trim?.trim_top_mm??0);
  sheet.append(svg('rect',{x:dx,y:dy,width:l-plan.length+plan.usableLength,height:w-plan.width+plan.usableWidth,fill:'#fafbf8'}));
  note.textContent='Нажмите на заготовку, чтобы увидеть размеры и состав. Неразрывный рисунок показан единым блоком.';
  for(const [x,y,a,b,i] of bin.parts){
   const group=plan.members?.[i]??[];
   const label='№ '+(i+1)+' · '+format(a)+' × '+format(b)+' мм · '+(group.map(id=>names.get(id)||id).join(', ')||'Заготовка');
   const rect=svg('rect',{x:x+dx,y:y+dy,width:a,height:b,rx:Math.min(a,b,l/300)/3,fill:group.length>1?'#e7cb8f':i%2?'#b9daca':'#98c8b2',
     stroke:'#33694f','stroke-width':l/1000,role:'button',tabindex:'0','aria-label':label});
   const hint=svg('title',{});hint.textContent=label;rect.append(hint);
   rect.onclick=()=>{note.textContent=label;};rect.onfocus=rect.onclick;
   rect.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();rect.onclick();}};
   sheet.append(rect);
   const size=Math.min(l/32,b*.7,a/(String(i+1).length*.9));
   if(size>l/75){
    const text=svg('text',{x:x+dx+a/2,y:y+dy+b/2+size*.35,'text-anchor':'middle','font-size':size,'pointer-events':'none',fill:'#153b2d'});
    text.textContent=String(i+1);sheet.append(text);
   }
  }
  art.replaceChildren(sheet);
 }
 box.ontoggle=()=>{
  if(!box.open||select.options.length)return;
  for(const [i,bin] of bins.entries())select.add(new Option((bin.oldIndex!=null?'Остаток '+(bin.oldIndex+1):'Лист '+(++serial))+
    ' · '+format(bin.length)+' × '+format(bin.width)+' мм',String(i)));
  select.onchange=draw;draw();
 };
 return box;
}

export function sheetCosts(ui){
 const q=ui.quote,plans=q.estimateDetails.sheets,materials=q.groups.materials?.rows??[];
 const rows=materials.filter(row=>row.key.startsWith('sheet:')&&row.unit==='м²');
 if(!rows.length)return null;
 const box=section('Площадь, раскрой и остатки'),summary=element('div'),totals=new Map();
 const scene=ui.app.bridge.state(),names=new Map(scene.items.map(it=>[it.item_id,it.name]));
 box.append(element('p','Сравнение закупки плит по себестоимости. Работы, погонные материалы и наценка сюда не входят. Смета считается по прежней формуле. Склад не списывается.'),summary);
 function refresh(){
  summary.replaceChildren();
  const values=[...totals.values()];
  for(const [label,key] of [['По площади деталей','byArea'],['По листам','byMap'],['Докупить с остатками','withStock']]){
   const missing=values.filter(x=>x[key]==null).length;
   const total=values.reduce((sum,x)=>sum+(x[key]??0),0);
   summary.append(line(label,money(q,missing===values.length?null:total),missing?'Только известные суммы. Уточнить материалов · '+missing:''));
  }
  if(values.every(x=>x.byMap!=null&&x.withStock!=null)){
   summary.append(line('Возможная экономия на закупке плит',money(q,values.reduce((n,x)=>n+x.byMap-x.withStock,0)),
     'Сравнение с пробной раскладкой. Перед закупкой согласуйте раскрой с цехом.'));
  }
  const verified=values.filter(x=>x.saved!=null).length;
  summary.append(element('small','По карте цеха · '+verified+' из '+values.length+' материалов. Для остальных используется предварительный раскрой конструктора, если он доступен.'));
 }
 for(const row of rows){
   const current=plans.filter(plan=>plan.key===row.key);
   const child=section(row.name,money(q,row.base==null?null:cents(row.base)));
   child.append(line('По площади деталей · '+format(row.qty)+' м²',money(q,row.base==null?null:cents(row.base))));
   box.append(child);
   if(current.length!==1){
    totals.set(row,comparison(row,null));
    child.append(element('p','Сверьте формат и карту раскроя. Количество листов неизвестно.'));continue;
   }
   const plan=current[0],persist=stockKey.test(plan.key);
   let stock=structuredClone(scene.estimateOffcuts?.[plan.key]??[]),verified=scene.estimateSheetCounts?.[plan.key];
   const fields=element('div','','estimate-offcuts'),buttons=element('div','','estimate-offcuts'),result=element('div');
   const notes=element('small'),source=element('div','','estimate-offcuts'),output=element('div'),status=element('p');
   status.setAttribute('role','status');
   child.append(line('Предварительный раскрой · '+plan.count+' лист.',money(q,comparison(row,plan).byMap),
      plan.length+' × '+plan.width+' мм · рабочее поле '+plan.usableLength+' × '+plan.usableWidth+' мм · пропил '+format(plan.kerf)+' мм'+
      (plan.cutMetres!=null?' · резы '+format(plan.cutMetres)+' м':'')));
   const full=diagram(plan,original(plan).bins,names,'Карта конструктора');
   if(full)child.append(full);
   function field(box,title,max,step=.1,min=1){
    const label=element('label',title),node=element('input');
    Object.assign(node,{type:'number',step:String(step),min:String(min),max:String(max)});
    label.append(node);box.append(label);return node;
   }
   function commit(list,record){
    status.textContent='';
    if(!child.isConnected||q!==ui.quote||ui.app.bridge.state()!==scene){
     status.textContent='Смета изменилась. Откройте расчёт повторно.';return;
    }
    try{
     if(persist){
      const update=projectStock(scene,plan.key,list,record);
      if(!ui.changePricing('Сравнение закупки плит',state=>Object.assign(state,update)))return;
     }
     stock=list;verified=record;draw();refresh();
    }catch(error){status.textContent=error.message;}
   }
   const count=field(source,'Листы по карте цеха',plan.blocks.length,1,plan.lowerBound||1);
   const clear=button('Убрать количество',()=>commit(stock,null));
   source.append(button('Учесть в сравнении',()=>{
     const record={count:count.valueAsNumber,planHash:plan.planHash};
     if(!confirmedCount(plan,record)){
      status.textContent='Сверьте число целых листов. Для этих заготовок допустимо от '+count.min+' до '+count.max+'.';count.focus();return;
     }
     commit(stock,record);
   }),clear);
   const length=field(fields,'Длина вдоль листа, мм',plan.length),width=field(fields,'Ширина, мм',plan.width);
   function draw(){
    const v=comparison(row,plan,stock,verified);
    totals.set(row,v);output.replaceChildren();buttons.replaceChildren();result.replaceChildren();
    count.value=v.saved??'';clear.hidden=!verified;
    if(v.saved)output.append(line('По карте цеха · '+v.saved+' лист.',money(q,v.byMap),'Количество указано вручную по готовой карте без остатков.'));
    else if(verified)output.append(element('small','Раскладка изменилась. Сверьте число листов с новой картой цеха.'));
    for(const [i,p] of stock.entries()){
     const remove=button((i+1)+' · '+p.length+' × '+p.width+' мм ×',()=>commit(stock.filter((_,k)=>k!==i),verified));
     remove.title='Убрать остаток '+(i+1);buttons.append(remove);
    }
    if(v.error){result.append(element('small',v.error));return;}
    result.append(line('Докупить с остатками · '+v.count+' лист.',money(q,v.withStock),
     v.preferSaved?'Использовано количество листов из карты цеха. Уменьшение закупки за счёт остатков не подтверждено.':
     'Использовано остатков '+v.result.used+' из '+stock.length+' · размещено заготовок '+v.result.placements));
    if(v.result.used&&!v.preferSaved){
     const drawing=diagram(plan,v.result.bins,names,'Раскладка с остатками');if(drawing)result.append(drawing);
    }
   }
   fields.append(button('Добавить остаток',()=>{
    for(const node of [length,width]){
     if(!node.value||!node.validity.valid||node.valueAsNumber<=Number(node.max)-(node===length?plan.usableLength:plan.usableWidth)){
      status.textContent='Укажите размер до '+node.max+' мм с учётом припуска на обрезку.';node.focus();return;
     }
    }
    if(stock.length>=100){status.textContent='Для одного сравнения доступно до 100 остатков.';return;}
    commit([...stock,{length:length.valueAsNumber,width:width.valueAsNumber}],verified);
   }));
   notes.textContent=persist?'Количество листов и остатки сохраняются в проекте. Склад и файлы БАЗИС не изменяются.':
     'Материал без привязки к каталогу. Данные доступны только до пересчёта сметы.';
   child.append(element('p','Если есть готовая карта раскроя без остатков, укажите количество целых листов для этого декора.'),source,output,
     element('p','Укажите размеры имеющихся остатков до обрезки. Направление рисунка как на листе. Считаем только дополнительные закупки.'),
     fields,buttons,result,notes,status);
   draw();
 }
 refresh();
 const visible=new Set(rows.map(r=>r.key));
 const stale=new Set([...Object.keys(scene.estimateOffcuts??{}),...Object.keys(scene.estimateSheetCounts??{})].filter(k=>!visible.has(k)));
 if(stale.size)box.append(element('p','Декоров вне этой сметы · '+stale.size+'. Остатки для них сохранены и в расчёт не входят.'));
 return box;
}
