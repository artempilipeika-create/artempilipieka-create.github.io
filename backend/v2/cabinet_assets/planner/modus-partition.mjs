import {partitionSections} from './partition-sections.mjs';

// Dimensions in mm, closed position. Origin at the rear left corner of the floor.
// Modus T 910N pp. 10–12, 19–21 and TSL pp. 3–5 (modusline.by/documents.html).
export const partitionTypes={
  room:'Межкомнатная перегородка', dressing:'Двери гардеробной'
};
export const partitionSystems={'TS2':'TS · 2 + 1','TS3':'TS · 3 + 1',TSL:'TSL · 3 подвижные'};
export const partitionFills={glass:'Стекло 4 мм',mirror:'Зеркало 4 мм',wood:'Дуб Вотан · ЛДСП 10 мм'};
export function partitionDefault(use='room'){
  return {use,system:use==='room'?'TS2':'TSL',park:'left',finish:'A26',gap:10,
    pull:'RTS 03',center:1100,leaves:Array.from({length:3},()=>[use==='room'?'glass':'mirror'])};
}
const requireValue=(ok,msg)=>{if(!ok)throw Error(msg)};
const mm=x=>Math.round(x*1000)/1000;
const allowed=(dict,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(dict,k);
function sectionArea(loops){
  return loops.reduce((sum,loop,i)=>sum+(i?-1:1)*Math.abs(loop.reduce((a,[x,y],j)=>{
    const [u,v]=loop[(j+1)%loop.length];return a+x*v-y*u;
  },0)/2),0);
}
export function partitionPlan(B,T,r){
  requireValue(r&&Object.keys(r).every(k=>['use','system','park','finish','gap','pull','center','leaves'].includes(k))
    &&allowed(partitionTypes,r.use)&&allowed(partitionSystems,r.system)&&['left','right'].includes(r.park),'Выберите назначение и схему перегородки.');
  const L=r.system==='TSL',n=r.system==='TS3'?4:3,right=r.park==='right';
  const low=(L?500:820)*n-16*(n-1),high=1200*n-16*(n-1);
  requireValue(Number.isInteger(B)&&B>=low&&B<=high,'Для '+partitionSystems[r.system]+' ширина проёма от '+low+' до '+high+' мм.');
  requireValue(Number.isInteger(T)&&T>=500&&T<=3000,'Укажите высоту проёма от 500 до 3000 мм.');
  requireValue(Array.isArray(r.leaves)&&r.leaves.length===n,'Проверьте количество полотен.');
  requireValue(Number.isInteger(r.gap)&&r.gap>=8&&r.gap<=13,'Между дверями TS оставьте 8–13 мм.');
  requireValue(r.finish==='A26'||(!L&&r.finish==='A21'),'Для TSL доступен чёрный матовый A26.');
  requireValue(['RTS 03','RTS 04','none'].includes(r.pull),'Выберите ручку RTS 03 или RTS 04.');
  const W=(B+16*(n-1))/n,H=T-(L?48:75),sill=L?8:10,barH=L?35:23;
  const pitch=L?46:45+r.gap,th=L?40:45,mid=L?26.6:24,railDepth=L?145.2:48+pitch*(n-1);
  const D=Math.ceil(railDepth);
  const first=right?n-1:0,lead=right?0:n-1,stamp=r.finish,bar=L?'TSL 102':'TS 102N',up=L?'TSL 101':'TS 101N';
  const halfWidth=barH+102,marks=[],parts=[],drills=[],leaves=[],warnings=[],hardware=[];
  requireValue(Number.isInteger(r.center)&&r.center>0&&r.center<=3000&&
    (r.pull==='none'||(r.center>=sill+halfWidth&&r.center<=sill+H-halfWidth)),
    'Центр ручки должен быть на высоте '+(sill+halfWidth)+'–'+(sill+H-halfWidth)+' мм от пола.');
  const barLength=W-(L?5:10);
  function profile(door,sku,x,y,z,len,axis,flip=false){
    const loops=partitionSections[sku];
    const section=loops.map(loop=>loop.map(([u,v])=>{
      if(axis==='y')return [flip?-u:u,v];
      if(sku==='TSL 104'||sku==='TS 104')return [flip?-u:u,-v];
      return [u,flip?v:-v];
    }));
    const kg=sectionArea(loops)*len*2.7e-6;
    parts.push({door,sku,kind:'frame',axis,flip,x,y,z,len,section,kg});
  }
  function block(door,sku,kind,x,y,z,w,h,d){
    parts.push({door,sku,kind,x,y,z,w,h,d});
  }
  // Opposite wall operations have the same axis but different diameters.
  function step(door,sku,point,inside,axis){
    drills.push({door,sku,point:point.map(mm),inside:inside.map(mm),axis});
  }
  if(L){
    const len=B-2;
    profile(-1,'TSL 103',1,T,4.2,len,'x');
    for(const dir of [false,true])profile(-1,'TSL 104',1,T,dir?railDepth:0,len,'x',dir);
    for(const z of [0,110.7])profile(-1,'TSL 107',1,T-31.6,z,len,'x');
    for(const z of [41.2,87.2])profile(-1,'TSL 108',1,T-31.6,z,len,'x');
    const spaces=Math.ceil((len-200)/400);
    for(let i=0;i<=spaces;i++)marks.push(mm(101+i*(len-200)/spaces));
    hardware.push(['TSL · внешняя дверь',2],['TSL · внутренняя дверь',1]);
  }else{
    for(let lane=0;lane<n;lane++)profile(-1,'TS 103',0,T,mid+pitch*lane-17,B,'x');
    for(const dir of [false,true])profile(-1,'TS 104',0,T,dir?railDepth:0,B,'x',dir);
    hardware.push(['T 910N · '+(n-1)+'+1',1],['TS · фиксация неподвижной двери',1]);
  }
  hardware.push(['Саморез 4×40',8*n]);
  if(r.pull!=='none')hardware.push([r.pull+' A26',r.pull==='RTS 04'?2:1]);
  if(r.pull==='RTS 03')hardware.push(['М4×10',2]);
  let seal=0;
  for(let i=0;i<n;i++){
    const row=r.leaves[i],lane=right?n-1-i:i,stationary=!L&&i===first;
    requireValue(Array.isArray(row)&&row.length>=1&&row.length<=4&&row.every(k=>allowed(partitionFills,k)&&(!L||k!=='wood')),
      L?'TSL допускает от 1 до 4 вставок из стекла или зеркала 4 мм.':'Выберите от 1 до 4 вставок.');
    const x=i*(W-16),zc=mid+pitch*lane,base=zc-th/2,panes=[];
    const dividers=Array.from({length:row.length-1},(_,j)=>sill+barH+(H-2*barH)*(j+1)/row.length);
    for(const dir of [false,true]){
      const edge=x+(dir?W:0),sign=dir?-1:1;
      const cap=L?'TSL 106':'TS 111';
      if(i===lead&&r.pull==='RTS 03'&&dir===right){
        // The bracket exits through the trailing edge. Keep its two legs clear of the cap.
        for(const [a,b] of [[sill,r.center-102],[r.center-90,r.center+90],[r.center+102,sill+H]])
          profile(i,cap,edge,a,base,b-a,'y',dir);
      }else profile(i,cap,edge,sill,base,H,'y',dir);
      profile(i,up,edge+sign*(L?2.5:5),sill+barH,zc-(L?18.9:21.4),H-2*barH,'y',dir);
      const yy=sill+(dir?H-barH:barH);
      profile(i,bar,x+(W-barLength)/2,yy,zc-(L?18.5:21),barLength,'x',dir);
      for(const across of [-1,1])for(const side of [-1,1]){
        const px=x+W/2+side*(barLength/2-(L?9:7)),pz=zc+across*(L?13:16);
        step(i,bar,[px,yy-sign*15.3,pz],[px,yy-sign*2.3,pz],[0,sign,0]);
      }
    }
    for(const y of dividers)profile(i,'MS 420',x+(L?15:15.5),y+8,zc-7.3,W-(L?30:31),'x');
    for(const [j,kind] of row.entries()){
      const wood=kind==='wood',outer=L?28:wood?15:16,inner=wood?.5:1.5;
      const start=j?dividers[j-1]+inner:sill+outer;
      const end=j<dividers.length?dividers[j]-inner:sill+H-outer;
      const w=W-(L?16:wood?15:17),h=end-start,d=wood?10:4;
      requireValue(w>0&&h>0,'Проверьте размеры вставок.');
      const pane={kind,w,h,d,x:x+(W-w)/2,y:start,z:zc-d/2};
      panes.push(pane);
      if(!wood)seal+=2*(w+h);
      block(i,partitionFills[kind],kind,pane.x,start,pane.z,w,h,d);
    }
    if(i===lead&&r.pull!=='none'){
      const side=right?1:-1,edge=x+(right?0:W);
      if(r.pull==='RTS 03'){
        const trailing=x+(right?W:0),grip=trailing-side*(L?8.26:9.26),z=zc+(L?13:15.75);
        block(i,r.pull,'pull',grip+side*34-6,r.center-102,z-7,12,204,12);
        for(const y of [r.center-96,r.center+96]){
          block(i,r.pull,'pull',grip+side*14-14,y-6,z-7,28,12,12);
          step(i,up,[grip-side*(L?7:6.5),y,z],[grip-side*2.5,y,z],[side,0,0]);
        }
      }else{
        const pane=panes.find(v=>Math.abs(v.y+v.h/2-r.center)+100<=v.h/2-8);
        requireValue(pane,'Ручка RTS 04 попадает на разделитель. Измените высоту ручки или число вставок.');
        for(const pos of [pane.z-12,pane.z+pane.d])
          block(i,r.pull,'pull',edge+side*40-8,r.center-100,pos,16,200,12);
      }
    }
    // Mechanisms are shown as assembly envelopes. No drilling into walls or floors.
    for(const side of [-1,1]){
      const px=x+W/2+side*(W/2-(L?80:122));
      if(!stationary){
        block(i,'Каретка','wheel',px-14,T-26,zc-6,28,12,12);
        block(i,'Подвес','wheel',px-3,sill+H,zc-3,6,T-26-H-sill,6);
      }
      if(L&&lane!==1)block(i,'Нижний ролик','roller',px-7,0,zc-3,14,14,6);
      if(stationary)block(i,'Опора','wheel',px-12,0,zc-8,24,sill,16);
    }
    const mass=parts.filter(b=>b.door===i).reduce((a,b)=>a+(b.kg||0),0)+
      panes.reduce((a,b)=>a+b.w*b.h*(b.kind==='wood'?7:10)/1e6,0);
    requireValue(mass<=(L?60:100),'Полотно '+(i+1)+' превышает допустимую массу. Уменьшите габариты.');
    if(L&&H>3*W&&!warnings.length)warnings.push('Высота больше тройной ширины створки. Проверьте пропорции TSL.');
    leaves.push({x,zc,stationary,mass,panes,dividers});
  }
  if(seal)hardware.push(['Уплотнитель 4 мм · м',mm(seal/1000)]);
  const stop=r.pull==='RTS 03'?(L?32:31):0;
  if(stop)warnings.push('Проверьте подрезку накладки под скобу и ограничитель хода на образце.');
  if(!L&&leaves.some(l=>l.mass<60))warnings.push('Масса полотна ниже 60 кг. Проверьте подбор доводчика TS.');
  return {B,T,W,H,D,n,railDepth,first,lead,leaves,stamp,parts,drills,hardware,warnings,marks,stop,passage:B-W-stop,
    title:partitionTypes[r.use]+' · '+partitionSystems[r.system],belt:L?mm(barLength+20):null};
}
export function partitionShift(p,index,progress){
  if(index<0)return 0;
  return (p.leaves[p.first].x-p.leaves[index].x)*p.passage/(p.B-p.W)*Math.min(1,Math.max(0,progress));
}

export function partitionBill(p){
  const rows=new Map();
  function add(name,qty,unit){
    const row=rows.get(name)||{name,qty:0,unit};
    row.qty=mm(row.qty+qty);
    rows.set(name,row);
  }
  for(const b of p.parts){
    if(b.axis)add(b.sku+' '+p.stamp+' · '+mm(b.len)+' мм',1,'шт.');
    if(['glass','mirror','wood'].includes(b.kind))add(b.sku+' · '+mm(b.w)+' × '+mm(b.h)+' мм',1,'шт.');
  }
  for(const [name,qty] of p.hardware)add(name,qty,name.endsWith(' · м')?'м':'шт.');
  return [...rows.values()];
}
