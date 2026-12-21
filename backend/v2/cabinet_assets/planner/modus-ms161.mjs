// Same pure calculator is bundled by the workstation. Dimensions are millimetres.
import {clearOpening,attachPulls} from './modus-opening.mjs';
import {msSeries} from './modus-profiles.mjs';
import {stilePins,areas} from './modus-pins.mjs';
export const finishes={
  A25:['Чёрный браш','#1b191b'], A00:['Серебро','#b9b5b2'], A06:['Шампань','#7a6d4e'],
  A11:['Белый матовый','#d3d1d6'], A16:['Белый глянец','#f8f7f7'], A18:['Титан','#424241'],
  A19:['Графит матовый','#888785'], A21:['Латунь','#856941'], A29:['Серебро браш','#b2aeae'],
  A51:['Венге табако','#645040'], A59:['Шампань браш','#8c8470']
};
export const inserts={
  wood:['Дуб Вотан · ЛДСП 10 мм','376 WML (10мм)',10,2070,2800,7],
  board:['Белый BYSPAN · ЛДСП 18 мм','605 SM',18,2070,2800,12.6],
  glass:['Стекло 4 мм','стекло 4 мм',4,1605,2550,10],
  mirror:['Зеркало 4 мм','зеркало 4 мм',4,1605,2550,10]
};
export const tracks={2:['01','10'],3:['010','101'],4:['0110','0101','1001','1010'],5:['01010','10101']};
export function msSource(sku){
  if(!Object.hasOwn(stilePins,sku))throw Error('Не найден профиль Modus.');
  return {source_file:'MS '+sku+'.fr3d',source_sha256:stilePins[sku]};
}
export const upright=msSource('161');
const round=v=>Math.round(v*1000000)/1000000;
function must(ok,msg){if(!ok)throw new Error(msg)}
export function msDefault(){
  return {pattern:'01',finish:'A25',seal:'BK',rollers:'R3+',closer:'off',
    leaves:['wood','glass'].map(kind=>[{kind,mm:null}])};
}
function divide(rows,H,W,label,s){
  const auto=rows.filter(v=>v.mm===null).length;
  const left=H-rows.reduce((s,v)=>s+(v.mm??0),0);
  must(auto?left>0:Math.abs(left)<0.00001,label+' · сумма высот должна быть '+H+' мм. Оставьте пустое поле для остатка.');
  const thinAt=i=>inserts[rows[i].kind][2]===4;
  const allowance=i=>{
    const thin=thinAt(i),next=thinAt(i+1);
    if(s.narrow)return (thin?2:1)+(next?2:1);
    // MS 410: use the upper 4 mm of the specified 3–4 mm for two sealed panes.
    return thin&&next?4:thin||next?2:1;
  };
  let y=H;
  return rows.map(({kind,mm},i)=>{
    const [name,code,t,maxW,maxH,kg]=inserts[kind],thin=t===4;
    // User heights run between the outer edges of the door and divider centrelines.
    const outer=thin||s.wide?2.5:1.5,span=mm??(left/auto);
    const mid=j=>s.narrow?(thin?2:1):allowance(j)/2;
    const top=i?mid(i-1):outer+(s.narrow?0:11);
    const bottom=i===rows.length-1?outer+(s.narrow?0:46):mid(i);
    y-=span;
    const w=round(W-(thin?s.glass:s.board)),h=round(span-top-bottom);
    must(h>=50,label+' · вставка '+(i+1)+' меньше 50 мм. Измените высоты.');
    must(w<=maxW&&h<=maxH,label+' · '+name+' выходит за лист '+maxW+' × '+maxH+' мм. Разделите заполнение.');
    // The full-height side seals occupy the two ends of the horizontal pieces.
    // Match seal04 in the native library, including the 1 mm clearance.
    const x=round((W-w)/2),sealEnd=thin?Math.min(6.6,Math.max(1.2,s.shorten/2-x-1)):0;
    return {kind,code,name,t,w,h,span:round(span),x,y:round(y+bottom),divider:i<rows.length-1?round(y):null,
      kg:w*h*kg/1e6,seal:thin?round(2*(h+w-2*sealEnd)):0};
  });
}
function build(W,T,recipe,system,s){
  const H=T-({D1:41,D4:43}[system]||40),cut=round(W-s.shorten);
  let edge=0;
  const leaves=recipe.leaves.map((rows,i)=>{
    const lane=+recipe.pattern[i],x=round(edge);
    edge+=W-(recipe.pattern[i]!==recipe.pattern[i+1]?s.overlap:0);
    const pieces=divide(rows,H,W,'Створка '+(i+1),s);
    const dividers=pieces.filter(p=>p.divider!==null).map(p=>p.divider);
    // Section areas in mm², aluminium 2700 kg/m³, nominal board 700 kg/m³.
    const kg=round((areas[s.sku]*2*H+(areas[s.upper]+areas[s.lower]+areas[s.divider]*dividers.length)*cut)*.0000027+
      pieces.reduce((sum,p)=>sum+p.kg,0)+.5);
    return {lane,x,pieces,dividers,kg};
  });
  const n=leaves.length,weights=leaves.map(l=>l.kg),min=Math.min(...weights),max=Math.max(...weights);
  const two=n===2;
  if(system==='D1')must(two&&max<=30,'D1 · две створки весом до 30 кг каждая.');
  if(system==='D2')must(two&&max<=35,'D2 · две створки весом до 35 кг каждая.');
  if(system==='D3')must(two&&W>=450&&min>=15&&max<=30,'D3 · две створки от 450 мм, каждая от 15 до 30 кг.');
  if(system==='D4')must(recipe.pattern==='010'&&W>=820&&min>=30&&max<=50,'D4 · три створки от 820 мм, средняя спереди. Вес каждой 30–50 кг.');
  const devices=[],add=(kind,i,side=0)=>devices.push({kind,i,side});
  if(system!=='off'){
    for(let i=0;i<n;i++){
      if(system==='D4'&&i===1){add('closer',i);add('centre',i);continue}
      const outside=i===0?-1:1;
      if(system==='D3'){add('closer',i,outside);add('plate',i,-outside);add('catch',i,-outside)}
      else{
        add('closer',i,outside);
        if(system==='D4'||W>(system==='D1'?780:600)){add('closer',i,-outside);add('catch',i,-outside)}
      }
      add('catch',i,outside);
    }
    if(system==='D4'){add('stop',1);add('positioner',1)}
  }
  return {H,W,cut,leaves,system,devices,includesLower:['D1','D4'].includes(system)};
}
export function msPlan(B,T,r){
  must(Number.isInteger(B)&&B>=500&&B<=5800&&Number.isInteger(T)&&T>=500&&T<=3000,'Проём от 500 до 5800 мм по ширине и до 3000 мм по высоте. Введите целые миллиметры.');
  const opening=clearOpening(B,T,r?.returns);
  B=opening.B;T=opening.T;
  const n=r?.leaves?.length;
  must(Array.isArray(r?.leaves)&&tracks[n]?.includes(r.pattern),'Выберите схему на 2–5 дверей.');
  if(r.travel!=null)must(Array.isArray(r.travel)&&r.travel.length===n&&r.travel.every(pair=>
    Array.isArray(pair)&&pair.length===2&&pair.every(t=>t===null||Number.isInteger(t)&&t>=0&&t<=5800)),
    'Задайте допустимый ход каждой двери влево и вправо в целых мм.');
  const series=msSeries(r);
  must(series.tones.includes(r.finish)&&['BK','CL'].includes(r.seal)&&
    ['R3+','R4'].includes(r.rollers)&&['off','auto','D1','D2','D3','D4'].includes(r.closer),'Проверьте отделку и фурнитуру MS '+series.sku+'.');
  if(series.wide||series.sku==='165N')must(r.closer==='off','Для MS '+series.sku+' совместимость доводчика не подтверждена.');
  for(const rows of r.leaves){
    must(Array.isArray(rows)&&rows.length>=1&&rows.length<=12&&rows.every(p=>p&&typeof p.kind==='string'&&
      Object.hasOwn(inserts,p.kind)&&(p.mm===null||Number.isFinite(p.mm)&&p.mm>=50&&p.mm<=3000)),'Для каждой створки задайте от 1 до 12 вставок. Высота зоны от 50 мм.');
    must(rows.every(p=>(p.kind==='board')===series.wide),series.wide?'MS 128 требует ЛДСП 18 мм.':'Для ЛДСП 18 мм выберите MS 128.');
  }
  const crossings=Array.from(r.pattern).slice(1).filter((v,i)=>v!==r.pattern[i]).length;
  const W=round((B+series.overlap*crossings)/n);
  must(W>=180,'Ширина створки меньше 180 мм. Уменьшите число дверей.');
  let plan;
  if(r.closer==='auto'){
    const variants=n===2?(W>780?['D1','D2','D3']:['D3','D2','D1']):n===3?['D4']:[];
    for(const mode of variants){
      try{plan=build(W,T,r,mode,series);break}catch(e){if(!e.message.startsWith(mode))throw e}
    }
    must(plan,'Для этой схемы или массы нет подходящего доводчика. Выберите «Без доводчика» или измените створки.');
  }else plan=build(W,T,r,r.closer,series);
  const lines=[];
  function line(code,title,unit,quantity,length=null){
    if(quantity>0)lines.push({code,title,unit,quantity:round(quantity),length});
  }
  // Only these five parts have finish-specific material cards in the station.
  const bar=(sku,title,qty,length)=>{
    const colored=['161','215','225','310','320'].includes(sku);
    line('MS '+sku+(colored?' '+r.finish:''),title+(colored?'':' · '+r.finish),'м',qty*length/1000,length);
  };
  bar('310','Верхняя направляющая',1,B);bar('320','Нижняя направляющая',1,B);
  bar(series.sku,'Стойка',2*n,plan.H);bar(series.upper,'Верхняя рамка',n,plan.cut);bar(series.lower,'Нижняя рамка',n,plan.cut);
  bar(series.divider,'Разделитель',plan.leaves.reduce((s,l)=>s+l.dividers.length,0),plan.cut);
  const all=plan.leaves.flatMap(l=>l.pieces);
  for(const [kind,[title,code]] of Object.entries(inserts))line(code,title,'м²',all.filter(p=>p.kind===kind).reduce((s,p)=>s+p.w*p.h,0)/1e6);
  line('MS 10/4 '+r.seal,'Уплотнитель','м',all.reduce((s,p)=>s+p.seal,0)/1000);
  const rollerCode=series.dia===5?r.rollers:r.rollers+' · '+series.mode+' Ø'+series.dia;
  if(!plan.includesLower)line(rollerCode,plan.system==='off'?'Ролики с крепежом':'Комплект для нижних роликов с крепежом','компл.',n);
  if(plan.system!=='off')line(plan.system,'Мягкое закрывание'+(plan.includesLower?' с нижними роликами':''),'компл.',plan.system==='D4'?1:n);
  const pulls=attachPulls(plan,r,series,opening);
  for(const a of pulls)line(a.sku+' '+a.color+' · ств. '+(a.i+1),a.fix,'шт.',1);
  for(const a of opening.panels)line(a.name+' · '+a.length+' × '+a.partWidth+' × 18','ЛДСП · отбойник','шт.',1);
  return {...plan,opening,pulls,B,T,n,series,crossings,lines,pattern:r.pattern,finish:r.finish,seal:r.seal,rollers:r.rollers};
}
export function msNative(item){
  const {series}=msPlan(item.width,item.height,item.modus_ms161);
  return {...msSource(series.sku),name:item.name,production_note:item.production_note||'',modus_ms161:item.modus_ms161,
    width:item.width,height:item.height,rotation:item.rotation,x:item.x,z:item.z};
}
// The opening belongs to one cabinet. Its roof anchors the tracks, even without
// a bottom panel. The fixed reserve includes clearance behind the 80 mm rails.
export const SLIDING_RESERVE=100;
export function msOpening(s){
  const t=s.thickness;
  return {width:s.width-2*t,height:s.height-t-(s.bottomFit==='none'?0:t)};
}
export function msCabinetPlan(s){
  must(!s.coupeMS161.returns,'Отбойники применяются только в отдельном проёме.');
  const o=msOpening(s);
  return msPlan(o.width,o.height,s.coupeMS161);
}
export function cabinetKit(top){
  const c=top.assistant_carcass,s=c?.spec;
  if(!s?.coupeMS161||top.item_id!==c.group_id+':top')return null;
  const {width,height}=msOpening(s),rotation=top.rotation||0;
  const d=top.depth/2-40;
  const [dx,dz]=rotation===90?[-d,0]:rotation===180?[0,-d]:rotation===270?[d,0]:[0,d];
  return {item_id:top.item_id,name:'Двери купе MS '+msSeries(s.coupeMS161).sku,width,height,depth:80,
    x:top.x+dx,z:top.z+dz,rotation,elevation_mm:top.elevation_mm-height,
    host_blank_id:top.item_id,modus_ms161:s.coupeMS161};
}
export function attachedKits(items){
  const result=[],seen=new Set();
  for(const item of items){
    const c=item.assistant_carcass;
    if(!c?.spec?.coupeMS161||seen.has(c.group_id))continue;
    const top=items.find(it=>it.item_id===c.group_id+':top'&&it.assistant_carcass?.group_id===c.group_id);
    const kit=top&&cabinetKit(top);
    if(!kit||kit.elevation_mm<0)throw Error('Проверьте крышу шкафа-купе. Не удалось определить проём Modus.');
    seen.add(c.group_id);result.push(kit);
  }
  return result;
}
globalThis.MF_MODUS_MS161={clearOpening,msPlan,msNative,attachedKits};
