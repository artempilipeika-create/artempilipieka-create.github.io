// GS 7. Coordinates of each part are in the bay, measured from its rear left
// corner and the finished floor. Only the recipe is persisted, never cut sizes.
import aks from './aks-wardrobe.json' with {type:'json'};
import prime from './wardrobe-prime.json' with {type:'json'};
import fittings from './wardrobe-fittings.json' with {type:'json'};
import pulls from './wardrobe-handle-catalogue.json' with {type:'json'};
import modusPulls from './modus-pulls.json' with {type:'json'};

export const paKinds={board:'ЛДСП',glass:'Стекло',frame:'В рамке PK',shoe:'Для обуви PDN',oval:'Овальная TR 01',rect:'Прямоугольная TP',box:'Тумба K 46',trousers:'Брючница',basket:'Корзина',shoePull:'Обувница',lift:'Пантограф'};
export const paShelves=['board','glass','frame','shoe'];
export const paRods=['oval','rect'];
export const paGuides={ball:'AKS шариковые',soft:'PRIME с доводчиком',push:'PRIME нажатием'};
export const paGrips={'79080':'AKS 128 · 79080','RT 200 A26':'Modus RT 200 A26',push:'Нажатие'};
export const paClothes={0:'Без одежды',950:'Рубашки · 950',1400:'Пальто · 1400'};
const check=(v,m)=>{if(!v)throw Error(m)};
const intPA=(v,l,h)=>Number.isInteger(v)&&v>=l&&v<=h;
const tokenPA=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[<>\x00-\x1f]/.test(v);
const legal=(v,o)=>typeof v==='string'&&Object.hasOwn(o,v);
const slope=Math.PI/12;
export const paWhite=t=>({name:'ЛДСП BYSPAN '+t+'мм Белый 605 PO',sku:'605 PO ('+t+'мм)',color:'#efefed'});
export function paDefault(kind,y=300){
  const a={kind,y};
  if(paShelves.includes(kind))a.t=kind==='glass'?8:18;
  if(paRods.includes(kind))a.drop=0;
  if(kind==='box')Object.assign(a,{drawers:2,rail:'ball',handle:'79080'});
  return a;
}
export function paRunner(depth,rail){
  const ball=rail==='ball',available=depth-30-10-(rail==='push'?4:0);
  const length=Math.min(ball?600:550,50*Math.floor((available-(ball?5:3))/50));
  const spec=(ball?aks.rails:prime[rail])?.[length];
  check(spec,'Недостаточно места для направляющих. Увеличьте глубину секции.');
  return {length,article:spec.article,family:rail};
}
function paRecipe(a){
  check(a&&legal(a.kind,paKinds)&&intPA(a.y,0,3000),'Проверьте тип и отметку элемента от пола.');
  const k=a.kind,keys=['kind','y'];
  if(paShelves.includes(k)){
    keys.push('t');
    check(({board:[16,18],glass:[6,8],frame:[6,8,16,18],shoe:[16,18]})[k].includes(a.t),'Толщина не подходит для выбранного держателя.');
  }
  if(paRods.includes(k)){
    keys.push('drop');
    check([0,950,1400].includes(a.drop),'Выберите длину одежды.');
  }
  if(k==='box'){
    keys.push('drawers','rail','handle');
    check(intPA(a.drawers,1,4),'Тумба K 46 рассчитана на 1–4 шуфляды.');
    check(legal(a.rail,paGuides)&&legal(a.handle,paGrips)&&(a.handle==='push')===(a.rail==='push'),'Для нажатия нужны направляющие PRIME Push без ручки.');
  }
  if((a.t>=16||k==='box')&&a.material){
    keys.push('material');
    const m=a.material;
    check(typeof m.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(m.id)&&tokenPA(m.name,170)&&tokenPA(m.sku,80)&&tokenPA(m.id,80)&&/^#[0-9a-f]{6}$/i.test(m.color)&&
      m.t===(a.t||18)&&Object.keys(m).length===5,'Проверьте артикул и толщину выбранной ЛДСП.');
  }
  check(Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)),'Параметр не подходит этому элементу.');
}

// Use complete kits. A K 46 carrier gives side-mounted accessories a continuous
// mounting surface. Never attach a runner to the narrow post by itself.
export function paElement(b,a){
  paRecipe(a);
  const {kind:k,y,t}=a,g=b.clear,d=b.depth,w=g-25,inner=w-36;
  const e={...a,name:paKinds[k],lo:y,hi:y,foot:y,head:y,parts:[],hardware:[],travel:0,projection:0};
  const add=(name,qty=1)=>e.hardware.push({name,qty,unit:'шт.'});
  const fix=(type,nut='ZK 03',bolt='М5×10',count=4)=>{
    if(type)add(type,2);
    add(nut,2);add(bolt,count);
  };
  const wood=a.material||paWhite(t||18);
  const board=(name,axis,x,Y,z,W,H,D,T,drawer=0,tilt=0)=>{
    check(Math.min(W,H,D)>0,'Для детали «'+name+'» не хватает места.');
    const glass=T===6||T===8,m=glass?{name:'Стекло прозрачное '+T+' мм',sku:'стекло '+T+' мм',color:'#b1d5d6'}:
      T===3?{name:'ЛХДФ 3мм Белый',sku:'ЛХДФ 3мм',color:'#f5f4ed'}:
      T===10?{name:'ЛДСП BYSPAN 10мм Дуб Вотан 376 WML',sku:'376 WML (10мм)',color:'#b79870'}:wood;
    e.parts.push({name,axis,x,y:Y,z,w:W,h:H,d:D,t:T,drawer,tilt,glass,material:m,
      length:axis==='side'?H:W,width:axis==='front'?H:D});
  };
  if(paShelves.includes(k)){
    const pk=k==='frame',sl=k==='shoe',glass=t<10,gap=pk?6:glass?4:1;
    const rise=sl?d*Math.sin(slope):0;
    e.lo=y-rise/2;e.hi=pk?y+58.5:y+rise/2+t*(sl?Math.cos(slope):1);
    e.foot=pk?y:Math.min(e.lo,y-(glass?66.2-t:58.5));
    e.head=e.hi+(glass&&!pk?5:0);
    e.support=pk?'PK':sl?'PDN':glass?'PDS':'PDD';
    if(pk){
      check(g>60,'Мало места для рамки PK.');
      // GS p. 93: PK 03 is a pre-drilled 500 mm end plate, not a cut-to-size bar.
      check(d>=500,'Боковины PK 03 имеют длину 500 мм. Увеличьте глубину до 500 мм или выберите полку на держателях.');
      e.frameDepth=500;
      add('PK 01 · '+(g-11)+' мм');add('PK 02 · '+(g-11)+' мм');add('PK 03 · '+e.frameDepth+' мм',2);
      add('Винт-саморез М5×20 · рама PK',8);
      fix(null);
    }else{
      check(g>=55,'Для двух держателей нужно не менее 55 мм.');
      fix(e.support);
    }
    const back=sl?(d-d*Math.cos(slope))/2:pk?(d-e.frameDepth)/2+10.5:0;
    board(pk?'Заполнение PK':sl?'Полка обувная 15°':'Полка '+e.name,'flat',gap,y+(pk?1.5:rise/2),back,g-gap*2,t,pk?e.frameDepth-21:d,t,0,sl?slope:0);
    if(sl){
      check(g>=502,'Для ограничителя PO 500 нужен просвет от 502 мм.');
      e.stop=g>=802?800:500;e.inset=35;
      add('PO '+e.stop+' мм');
    }
    return e;
  }
  if(paRods.includes(k)){
    const ov=k==='oval';
    check(g>=90,'Не хватает места для двух штангодержателей.');
    e.lo=y-15;e.hi=y+15;e.foot=y-Math.max(30,a.drop);e.head=e.hi+60;
    e.span=g-(ov?7:6);e.support=ov?'D 20':'DT 01';
    add((ov?'TR 01':'TP')+' · '+e.span+' мм');
    fix(e.support,ov?'ZK 03':'ZK 05','М5×10',4);
    return e;
  }

  const box=k==='box',lift=k==='lift',tr=k==='trousers';
  check(inner>=200&&g<=1200,'Для подвесного блока задайте просвет 261–1200 мм.');
  const cd=box?d-30:d,back=box?10:0,front=back+cd;
  const height=box?40+a.drawers*180:lift?951:tr?155:k==='basket'?260:235;
  e.hi=e.head=y+height;e.support='K 46';e.cabinet={w,cd,height,back,inner};
  if(!tr){
    fix('K 46','ZK 03','М5×12');
    for(let i=0;i<2;i++){
      board('Боковина K 46','side',12.5+i*(w-18),y,back,18,height,cd,18);
      board(i?'Крыша K 46':'Дно K 46','flat',30.5,y+i*(height-18),back,inner,18,cd,18);
    }
  }
  if(box){
    const runner=e.runner=paRunner(d,a.rail),ball=a.rail==='ball',press=a.rail==='push';
    const handle=press?null:a.handle==='79080'?pulls[a.handle]:modusPulls[a.handle];
    const outside=inner-(ball?27:13),inset=(g-outside)/2,L=runner.length-(ball?0:10);
    // Nominal side clearance: 13.5 for ball slides, 6.5 for PRIME.
    // The drawer front touches the box. Push hardware sits 4 mm behind that plane.
    const line=front+(press?4:2),rear=line-L,step=height/a.drawers;
    check(!press||inner>=226,'Для PRIME Push нужна внутренняя ширина от 226 мм.');
    check(!handle||w>=handle.length+23,'Фасад узкий для выбранной ручки.');
    e.projection=handle?handle.bounds[1][2]:2;e.travel=runner.length;
    add(paGuides[a.rail]+' · '+runner.length+' мм · '+runner.article+' · комплект',a.drawers);
    if(handle){
      e.grip={pitch:handle.pitch,length:handle.length,depth:handle.bounds[1][2]};
      add(paGrips[a.handle],a.drawers);add('Винт М4 для ручки',a.drawers*2);
    }
    board('Задняя стенка K 46','front',30.5,y+18,back,inner,height-36,10,10);
    for(let j=1;j<=a.drawers;j++){
      const low=y+Math.round((j-1)*step),high=y+Math.round(j*step);
      const Y=low+40,wall=high-Y-30;
      board('Фасад '+j,'front',14,low+1.5,line,w-3,high-low-3,18,18,j);
      for(let i=0;i<2;i++){
        board('Боковина ящика '+j,'side',inset+i*(outside-18),Y,rear,18,wall,L,18,j);
        board((i?'Передняя':'Задняя')+' стенка ящика '+j,'front',inset+18,Y+(ball?0:30),rear+i*(L-18),outside-36,wall-(ball?0:30),18,18,j);
      }
      if(ball)board('Дно ящика '+j,'flat',inset+2,Y-3,rear+2,outside-4,3,L-4,3,j);
      else board('Дно ящика '+j,'flat',inset+18,Y+12,rear,outside-36,18,L,18,j);
    }
    return e;
  }
  if(tr){
    check(g>=355&&d>=470,'Брючница GRIDLI требует просвет от 355 мм и глубину от 470 мм.');
    e.support='PDD';e.variant='113941-left';e.travel=466;
    e.mount=[g/2,e.hi-18,d];e.foot=y-580;
    fix('PDD');board('Полка под брючницу','flat',1,e.hi-18,0,g-2,18,d,18);
    add('Саморез 3,5×16 · 20646',4);
  }else if(lift){
    e.variant=['123793','123794','123795'].find(id=>inner>=fittings[id].span[0]&&inner<=fittings[id].span[1]);
    check(e.variant,'Для VENTO нужен просвет между стойками 581–1200 мм.');
    check(y>=620,'Для хода ручки VENTO установите блок на высоте от 620 мм.');
    e.mount=[30.5,y+18+915,d/2];e.travel=915-d/2;e.foot=y-120;
  }else{
    // GTV ELITE https://gtv.com.pl/produkt/WG-KOSZ60-60/ and WG-POBUW60-60.
    check(d>=500,'Для GTV ELITE нужна глубина не менее 500 мм.');
    let nominal=0,pad=0;
    for(const n of [900,800,700,600]){
      for(const inset of [0,18,36]){
        const space=inner-2*inset;
        if(space>=n-40&&space<=n+18){nominal=n;pad=inset;break}
      }
      if(nominal)break;
    }
    check(nominal,'Для GTV ELITE нужен просвет 621–1051 мм с учётом боковин и проставок.');
    const sku='WG-'+(k==='basket'?'KOSZ':'POBUW')+(nominal/10)+'-60';
    e.elite={sku,pad,width:inner-2*pad,h:k==='basket'?202:177};
    e.travel=487;add('GTV ELITE · '+sku+' · с направляющими');
    for(let i=0;i<pad;i+=18)for(const x of [30.5+i,g-48.5-i])
      board('Проставка ELITE','side',x,y+18,0,18,height-36,d,18);
  }
  if(e.variant)add('AKS '+fittings[e.variant].article+' · '+fittings[e.variant].name);
  return e;
}

export function paLevels(b){
  return (b.fill||[]).map((a,index)=>({...paElement(b,a),index})).sort((l,r)=>l.lo-r.lo);
}
// Physical clear dimension, excluding the thickness of the two adjoining parts.
// In the uppermost gap the movable boundary is the preceding element.
export function paGaps(b,H){
  const levels=paLevels(b);
  if(!levels.length)return [];
  const out=levels.map((a,i)=>({from:i?levels[i-1].hi:0,to:a.lo,index:a.index,sign:1}));
  out.push({from:levels[levels.length-1].hi,to:H,index:levels[levels.length-1].index,sign:-1});
  return out.map(q=>({...q,mm:Math.round(q.to-q.from)}));
}
export function paSetGap(b,H,i,mm){
  const gap=paGaps(b,H)[i];
  check(gap&&intPA(mm,0,H),'Введите расстояние в свету в миллиметрах.');
  b.fill[gap.index].y+=gap.sign*(mm-gap.mm);
}
export function paEven(b,H){
  const levels=paLevels(b);
  check(levels.length,'Добавьте полки в секцию.');
  // Fixed units divide a bay into independent intervals.
  let start=0,group=[];
  for(const a of [...levels,{lo:H,hi:H}]){
    if(paShelves.includes(a.kind)){group.push(a);continue}
    const gap=(a.lo-start-group.reduce((s,t)=>s+t.hi-t.lo,0))/(group.length+1);
    check(gap>=0,'Не хватает места между блоками.');
    for(const t of group){
      start+=gap;
      b.fill[t.index].y=Math.round(start+t.y-t.lo);
      start+=t.hi-t.lo;
    }
    start=a.hi;group=[];
  }
}
export function paCopy(from,to){
  check(from.fill?.length&&from!==to,'Выберите секцию с наполнением и другую секцию для копирования.');
  to.fill=structuredClone(from.fill);
}
export function paFill(plan,r,point){
  const contents=[],strokes=[],summary=new Map(),parts=[];
  const bill=line=>{
    const v=summary.get(line.name);
    if(v)v.qty+=line.qty;else summary.set(line.name,{...line});
  };
  for(const run of plan.runs)for(const [j,b] of run.bays.entries()){
    if(!Object.hasOwn(b,'fill'))continue;
    const label=run.name+' · секция '+(j+1);
    try{
      check(Array.isArray(b.fill)&&b.fill.length<=24&&contents.length+b.fill.length<=120,'Максимум 24 элемента в секции и 120 в гардеробной.');
      let below=0,head=0,prev;
      for(const e of paLevels(b)){
        const bottom=plan.wall?plan.H-76:plan.H-(plan.top==='KPP 03'?31:13);
        const reserve=Math.max(84,below-e.foot+e.y,head-e.lo+e.y);
        check(e.foot>=0&&e.lo>=0&&e.head<=bottom&&e.hi<=bottom&&e.y>=84&&Math.min(e.lo,e.foot)>= (e.drop||e.variant?0:84),
          e.name+' · измените высоту. Проверьте опоры, одежду и верхний зазор.');
        check(e.foot>=below&&e.lo>=head,e.name+' · не хватает '+Math.ceil(reserve-e.y)+' мм над '+(prev?prev.name:'полом')+'. Измените высоту или длину одежды.');
        check(!e.drop||b.clear>=120,'Для визуализации одежды нужен просвет от 120 мм.');
        if(e.drop&&b.depth<450)plan.warnings.push(label+' · глубина менее 450 мм. Проверьте вылет плечиков.');
        if(e.frameDepth&&e.frameDepth<b.depth)plan.warnings.push(label+' · рамка PK 500 мм по центру. Отступ по '+(b.depth-e.frameDepth)/2+' мм спереди и сзади.');
        if(e.kind==='shoe')plan.warnings.push(label+' · ось паза PO в 35 мм от края пробная. Сверьте ограничитель до фрезеровки.');
        if(e.elite||e.variant||e.kind==='box')plan.warnings.push(label+' · '+e.name+' · проверьте присадку, вылет и нагрузку по комплекту до изготовления.');
        const z=(run.depth-b.depth)/2;
        Object.assign(e,{row:run.i,bay:j,start:b.start,z,clear:b.clear,depth:b.depth});
        if(e.travel){
          const inset=e.variant&&e.kind==='trousers'?(b.clear-335)/2:12.5;
          const a=point(run,b.start+inset,z+b.depth),v=point(run,b.start+b.clear-inset,z+b.depth+e.travel+e.projection);
          const s={x:Math.min(a.x,v.x),z:Math.min(a.z,v.z),w:Math.abs(a.x-v.x),d:Math.abs(a.z-v.z),
            low:e.kind==='lift'?e.y-620:Math.max(0,e.foot),high:e.hi,label:label+' · '+e.name};
          const blocked=plan.zones.some(q=>q.row!==run.i&&s.x<q.x+q.w&&s.x+s.w>q.x&&s.z<q.z+q.d&&s.z+s.d>q.z);
          check(!blocked,e.name+' · другой ряд мешает полному открыванию. Оставьте свободно '+Math.ceil(e.travel+e.projection)+' мм перед секцией.');
          strokes.push(s);
        }
        below=e.hi;head=e.head;prev=e;
        contents.push(e);
        for(const a of e.parts){
          parts.push({...a,label});
          bill({name:a.name+' · '+a.length+' × '+a.width+' × '+a.t+' мм · '+a.material.name+' · '+a.material.sku,unit:'шт.',qty:1});
        }
        for(const item of e.hardware)bill(item);
      }
    }catch(error){throw Error(label+' · '+error.message)}
  }
  plan.bill.push(...summary.values());
  plan.warnings=[...new Set(plan.warnings)];
  return Object.assign(plan,{contents,strokes,parts});
}
