import {airSections} from './air-sections.mjs';
import {sections} from './modus-sections.mjs';

// Modus 2026 pp. 97–103, two parallel tracks with fascia, symmetric stiles.
// These are the AIR deductions, different from those on bottom-running doors.
export const airProfiles={
  '140':{width:25,overlap:25,glass:35,wood:33,bar:48},
  '150':{width:39,overlap:40,glass:65,wood:62,bar:76},
  '155':{width:40,overlap:40,glass:65,wood:62,bar:76,softOnly:true},
  '160':{width:20,overlap:30,glass:26,wood:23,bar:38}
};
export const isAir=key=>key==='AIR'||key==='AIR_SOFT';
export function airSection(id){
  if(airSections[id])return airSections[id];
  const turn=id==='140'||id==='160'||id==='410'||id==='220';
  return sections[id].map(flat=>{
    const loop=[];
    for(let i=0;i<flat.length;i+=2)loop.push(turn?[flat[i+1],flat[i]]:[flat[i],flat[i+1]]);
    return loop;
  });
}
export function airPlan(B,T,r,api){
  const {check,profile,block,parts,hardware,finish}=api;
  const soft=r.system==='AIR_SOFT',id=r.profile,s=airProfiles[id];
  check(typeof id==='string'&&Object.hasOwn(airProfiles,id)&&(!s.softOnly||soft),'Выберите совместимую стойку AIR.');
  check(r.finish==='A00'||(soft&&r.finish==='A25'&&id!=='160'),'Проверьте отделку направляющей и стойки AIR.');
  check(r.pull==='none','У AIR ручкой служит вертикальный профиль.');
  check(r.gap>=3&&r.gap<=5,'Зазор между направляющими AIR от 3 до 5 мм.');
  check(Array.isArray(r.leaves)&&r.leaves.length===2,'Для AIR нужны две створки.');
  const overlap=soft&&id==='160'?20:s.overlap;
  const W=(B+overlap)/2,H=T-(soft?64:58),sill=10;
  const min=soft?450+2*s.width:2*s.width+90;
  check(Number.isInteger(B)&&W>=min&&B<=5800,'Минимальная ширина для этой пары стоек '+(2*min-overlap)+' мм, максимальная 5800 мм.');
  const pitch=33.6+r.gap,railDepth=33.6+pitch+12,track=soft?'184':'182',cover=soft?'183':'181';
  const lead=r.park==='right'?0:1,leaves=[],axes=[],warnings=[];
  const bar=soft?'220':'220 C',barH=soft?57:56,barLength=W-s.bar,offset=soft?43:42;
  const assembly=soft?'AIR SOFT · две каретки, доводчик, стопоры и маячок':'AIR · две каретки, стопоры и маячок';
  hardware.push([assembly,2],['Саморез сборочный 6 мм',8]);
  const stockColor=r.finish==='A25'?'A26':'A00';
  const add=(door,code,x,y,z,len,axis,flip=false,stamp=r.finish)=>
    profile(door,'MS '+code,x,y,z,len,axis,flip,airSection(code),stamp);
  // AIR pp. 100, 105. The floor guide must stay within the bottom rail at
  // both travel limits. Allow 4 mm beyond each edge of the 8 mm proxy.
  const guideOffset=s.width+8,stop=2*guideOffset-overlap,passage=B-W-stop;
  warnings.push('Расчёт прохода предварительный. Ось нижнего маячка принята в 8 мм от края стойки. Проверьте ход по комплекту.');
  add(-1,cover,0,T,railDepth,B,'x',true);
  let seal=0;
  for(let i=0;i<2;i++){
    const x=i*(B-W),zc=16.8+i*pitch,panes=[],row=r.leaves[i];
    check(Array.isArray(row)&&row.length>=1&&row.length<=4&&row.every(k=>['glass','mirror','wood'].includes(k)),
      'Выберите от одной до четырёх вставок AIR.');
    add(-1,track,0,T,zc-16.8,B,'x',false,stockColor);
    block(-1,'Нижний маячок','wheel',x+(i?guideOffset:W-guideOffset)-4,0,zc-4,8,sill+6,8);
    for(const dir of [false,true]){
      const edge=x+(dir?W:0),sign=dir?-1:1,px=edge+sign*(s.width/2);
      add(i,id,edge,sill,zc-17,H,'y',dir);
      add(i,bar,x+s.bar/2,sill+(dir?H-barH:barH),zc-(soft?7.5:7.3),barLength,'x',dir);
      // The factory gives three axes, not a stepped Ø8/4.5 drilling like TS.
      for(const dy of [offset,H-offset,H-19])axes.push({door:i,edge:dir?'right':'left',y:sill+dy,sku:'MS '+id});
      block(i,'Каретка','wheel',px-10,T-27,zc-7,20,13,14);
      block(i,'Винт подвеса','wheel',px-3,sill+H,zc-3,6,T-27-H-sill,6);
      const limit=(dir?B-stop*(1-i):stop*i);
      block(-1,'Стопор','wheel',limit+(dir?-8:0),T-12,zc-4,8,7,8);
    }
    if(soft)block(i,'Доводчик AIR SOFT','wheel',x+W/2-182,T-25,zc-5,364,11,10);
    const dividers=Array.from({length:row.length-1},(_,j)=>sill+barH+(H-2*barH)*(j+1)/row.length);
    for(const y of dividers)add(i,'410',x+s.bar/2,y+10.7,zc-7.3,barLength,'x');
    for(const [j,kind] of row.entries()){
      const wood=kind==='wood',end=wood?47:48,inner=wood?.5:1.5;
      const y=j?dividers[j-1]+inner:sill+end;
      const h=(j<dividers.length?dividers[j]-inner:sill+H-end)-y;
      const w=W-(wood?s.wood:s.glass),d=wood?10:4;
      check(w>0&&h>0,'Неверный размер вставки AIR.');
      const pane={kind,x:x+(W-w)/2,y,z:zc-d/2,w,h,d};
      panes.push(pane);
      if(!wood)seal+=2*(w+h);
      block(i,api.fills[kind],kind,pane.x,y,pane.z,w,h,d);
    }
    const mass=api.mass(i,panes);
    check(mass>=15&&mass<=50,'Створка '+(i+1)+' · '+mass.toFixed(1)+' кг. Рабочий диапазон AIR 15–50 кг. Измените размер или заполнение.');
    leaves.push({x,zc,stationary:false,panes,dividers,mass,travel:i===lead?(i?-1:1)*passage:0});
  }
  if(seal)hardware.push(['Уплотнитель 4 мм · м',Math.round(seal)/1000]);
  if(!soft&&W>900)warnings.push('Ширина створки больше рекомендуемых 900 мм для AIR.');
  if(H>2.5*W)warnings.push('Высота больше рекомендованных 2,5 ширин створки.');
  if(r.leaves.some(row=>row.some((k,i)=>i&&k!=='wood'&&row[i-1]!=='wood')))
    warnings.push('Для стыка двух стёкол принят вычет 3 мм из диапазона 3–4 мм. Проверьте уплотнитель.');
  return finish({B,T,W,H,sill,n:2,lead,first:1-lead,railDepth,passage,leaves,axes,offset,warnings,stop});
}
