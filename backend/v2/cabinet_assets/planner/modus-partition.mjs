import {airPlan,isAir} from './air-plan.mjs';
import {partitionSections} from './partition-sections.mjs';

// Dimensions in mm, closed position. Origin at the rear left corner of the floor.
// Modus T 910N pp. 10–12, 19–21 and TSL pp. 3–5 (modusline.by/documents.html).
export const partitionTypes={
  room:'Межкомнатная перегородка', dressing:'Двери гардеробной'
};
export const partitionSystems={'TS2':'TS · 2 + 1','TS3':'TS · 3 + 1',TSL:'TSL · 3 подвижные',
  TS2W:'TS · 2 + стена',TS3W:'TS · 3 + стена',T911N:'T 911N · 2 + 2',T911W:'T 911N · 2 + стены',
  AIR:'AIR',AIR_SOFT:'AIR SOFT'};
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
  requireValue(r&&Object.keys(r).every(k=>['use','system','park','finish','gap','pull','center','leaves','profile'].includes(k))
    &&allowed(partitionTypes,r.use)&&allowed(partitionSystems,r.system)&&['left','right'].includes(r.park),'Выберите назначение и схему перегородки.');
  requireValue(Number.isInteger(T)&&T>=500&&T<=3000,'Укажите высоту проёма от 500 до 3000 мм.');
  requireValue(Number.isInteger(r.gap)&&Number.isInteger(r.center)&&r.center>0&&r.center<=3000,'Проверьте зазор и высоту ручки.');
  const L=r.system==='TSL',sync=['T911N','T911W'].includes(r.system),wall=r.system.endsWith('W');
  const stamp=r.finish,marks=[],parts=[],drills=[],leaves=[],warnings=[],hardware=[];
  function mass(i,panes){
    return parts.filter(b=>b.door===i).reduce((a,b)=>a+(b.kg||0),0)+
      panes.reduce((a,b)=>a+b.w*b.h*(b.kind==='wood'?7:10)/1e6,0);
  }
  function finish(data){
    return {stamp,parts,drills,hardware,marks,D:Math.ceil(data.railDepth),sync,wall,
      title:partitionTypes[r.use]+' · '+partitionSystems[r.system],...data};
  }
  if(isAir(r.system))return airPlan(B,T,r,{check:requireValue,profile,block,parts,hardware,finish,mass,fills:partitionFills});
  const bays=sync||r.system.startsWith('TS3')?4:3,right=r.park==='right';
  const n=bays-(wall?(sync?2:1):0),lanes=sync?(wall?1:2):n;
  // T 911N page 3. B includes both side bays. Keep the 1200 mm door limit even at B=4800.
  const low=sync?2400:(L?500:820)*bays-16*(bays-1),high=sync?4768:1200*bays-16*(bays-1);
  requireValue(Number.isInteger(B)&&B>=low&&B<=high,'Для '+partitionSystems[r.system]+' ширина проёма от '+low+' до '+high+' мм.');
  requireValue(!Object.hasOwn(r,'profile')&&Array.isArray(r.leaves)&&r.leaves.length===n,'Проверьте количество полотен.');
  requireValue(r.gap>=(sync?5:8)&&r.gap<=13,sync?'Выберите зазор 5–13 мм.':'Между дверями TS оставьте 8–13 мм.');
  requireValue(r.finish==='A26'||(!L&&r.finish==='A21'),'Для TSL доступен чёрный матовый A26.');
  requireValue(['RTS 03','RTS 04','none'].includes(r.pull),'Выберите ручку RTS 03 или RTS 04.');
  const W=sync?(B+32)/4:(B+16*(bays-1))/bays,H=T-(L?48:sync?70:75),sill=L?8:10,barH=L?35:23;
  const pitch=L?46:45+r.gap,th=L?40:45,mid=L?26.6:24,railDepth=L?145.2:48+pitch*(lanes-1);
  const first=sync?0:right?n-1:0,lead=sync?(wall?0:1):right?0:n-1,bar=L?'TSL 102':'TS 102N',up=L?'TSL 101':'TS 101N';
  const halfWidth=barH+102;
  requireValue(Number.isInteger(r.center)&&r.center>0&&r.center<=3000&&
    (r.pull==='none'||(r.center>=sill+halfWidth&&r.center<=sill+H-halfWidth)),
    'Центр ручки должен быть на высоте '+(sill+halfWidth)+'–'+(sill+H-halfWidth)+' мм от пола.');
  const barLength=W-(L?5:10);
  function profile(door,sku,x,y,z,len,axis,flip=false,loops=partitionSections[sku],tone=stamp){
    const section=loops.map(loop=>loop.map(([u,v])=>{
      if(axis==='y')return [flip?-u:u,v];
      if(sku==='MS 181'||sku==='MS 183')return [-u,-v];
      if(sku==='TSL 104'||sku==='TS 104')return [flip?-u:u,-v];
      return [u,flip?v:-v];
    }));
    const kg=sectionArea(loops)*len*2.7e-6;
    parts.push({door,sku,kind:'frame',axis,flip,x,y,z,len,section,kg,tone});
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
    for(let lane=0;lane<lanes;lane++)profile(-1,'TS 103',0,T,mid+pitch*lane-17,B,'x');
    for(const dir of [false,true])profile(-1,'TS 104',0,T,dir?railDepth:0,B,'x',dir);
    hardware.push([sync?'Т 911N · синхронный комплект 2+2':'T 910N · '+(bays-1)+'+1',1]);
    if(!wall)hardware.push(['TS · фиксация неподвижной двери',sync?2:1]);
  }
  hardware.push(['Саморез 4×40',8*n]);
  if(r.pull!=='none')hardware.push([r.pull+' A26',(r.pull==='RTS 04'?2:1)*(sync?2:1)]);
  if(r.pull==='RTS 03')hardware.push(['М4×10',sync?4:2]);
  let seal=0;
  for(let i=0;i<n;i++){
    const stationary=!wall&&!L&&(sync?(i===0||i===n-1):i===first);
    const lane=sync?(stationary||wall?0:1):right?n-1-i:i,row=r.leaves[i];
    const handle=sync?!stationary:i===lead,opensRight=sync?i>lead:right;
    requireValue(Array.isArray(row)&&row.length>=1&&row.length<=4&&row.every(k=>allowed(partitionFills,k)&&(!L||k!=='wood')),
      L?'TSL допускает от 1 до 4 вставок из стекла или зеркала 4 мм.':'Выберите от 1 до 4 вставок.');
    const bay=i+(wall&&(sync||!right)?1:0);
    const x=sync?[0,W-16,B/2,B-W][bay]:bay*(W-16),zc=mid+pitch*lane,base=zc-th/2,panes=[];
    const dividers=Array.from({length:row.length-1},(_,j)=>sill+barH+(H-2*barH)*(j+1)/row.length);
    for(const dir of [false,true]){
      const edge=x+(dir?W:0),sign=dir?-1:1;
      const cap=L?'TSL 106':'TS 111';
      if(handle&&r.pull==='RTS 03'&&dir===opensRight){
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
    if(handle&&r.pull!=='none'){
      const side=opensRight?1:-1,edge=x+(opensRight?0:W);
      if(r.pull==='RTS 03'){
        const trailing=x+(opensRight?W:0),grip=trailing-side*(L?8.26:9.26),z=zc+(L?13:15.75);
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
    const weight=mass(i,panes);
    requireValue(weight<=(L?60:sync?80:100),'Полотно '+(i+1)+' превышает допустимую массу. Уменьшите габариты.');
    if(L&&H>3*W&&!warnings.length)warnings.push('Высота больше тройной ширины створки. Проверьте пропорции TSL.');
    leaves.push({x,zc,stationary,mass:weight,panes,dividers,handle,opensRight});
  }
  if(seal)hardware.push(['Уплотнитель 4 мм · м',mm(seal/1000)]);
  const stop=r.pull==='RTS 03'?(L?32:31):0;
  if(stop)warnings.push('Проверьте подрезку накладки под скобу и ограничитель хода на образце.');
  if(!L&&!sync&&leaves.some(l=>l.mass<60))warnings.push('Масса полотна ниже 60 кг. Проверьте подбор доводчика TS.');
  if(sync&&H>2.5*W)warnings.push('Пропорция створки выше рекомендованной 2,5:1.');
  const passage=sync?B-2*(W+stop):B-W-stop;
  for(const l of leaves){
    l.travel=sync?(l.stationary?0:(l.opensRight?1:-1)*passage/2):
      ((right?B-W:0)-l.x)*passage/(B-W);
  }
  return finish({B,T,W,H,n,railDepth,first,lead,leaves,warnings,stop,passage,sill,belt:L?mm(barLength+20):null});
}
export function partitionShift(p,index,progress){
  if(index<0)return 0;
  return p.leaves[index].travel*Math.min(1,Math.max(0,progress));
}

export function partitionBill(p){
  const rows=new Map();
  function add(name,qty,unit){
    const row=rows.get(name)||{name,qty:0,unit};
    row.qty=mm(row.qty+qty);
    rows.set(name,row);
  }
  for(const b of p.parts){
    if(b.axis)add(b.sku+' '+b.tone+' · '+mm(b.len)+' мм',1,'шт.');
    if(['glass','mirror','wood'].includes(b.kind))add(b.sku+' · '+mm(b.w)+' × '+mm(b.h)+' мм',1,'шт.');
  }
  for(const [name,qty] of p.hardware)add(name,qty,name.endsWith(' · м')?'м':'шт.');
  return [...rows.values()];
}
