'use strict';
// Concept geometry. Values are millimetres, relative to the back left floor corner.
// The display, estimate and GLB all use this exact array of design parts.
const Furniture=(()=>{
 const {dimensions,tex,clamp}=StudioDesign;
 const colors=['#cfc4b4','#c69b71','#825539','#53605d','#292b30','#a58971','#332e28','#ae8757','#494730','#dad1ba','#382e26','#fff0ca','#fffbf2','#e1f4ff'];
 const material=i=>i===5?'Зеркало · бронза':i<5?tex[i][1]+' · EGGER '+tex[i][2]:['Графит · профиль','Латунь','Олива','Камень · светлый','Тёмная бронза','Подсветка · тёплая','Подсветка · нейтральная','Подсветка · холодная'][i-6];
 const posNames=['Левая','Средняя','Правая'];
 const {total,tracks}=StudioDesign;
 function slide(s,id,v){
  const {end:max,leaf}=tracks(s);
  s.offset[id]=Math.round(clamp(v,id===2?s.offset[0]+leaf:0,id===0?s.offset[2]-leaf:max));
 }
 function build(s){
  const kit=s.type==='kit',rack=s.type==='rack',coupe=s.type==='slide';
  let x=0,group=0;const items=[];
  function box(name,x,y,z,w,h,d,m,kind='panel',door=null){
   if(!(Math.min(w,h,d)>0))throw Error(name);
   items.push({name,x,y,z,w,h,d,m,group,kind,door})
  }
  const thick=18,{height:H,depth:D,width:W}=dimensions(s);
  // Fixed allowances: kitchen top 38, rear void 50 and front lip 40.
  // Reserve 90 for sliding tracks or 41 for swing fronts plus handles.
  const hw=kit?100:82,top=kit?H-38:H,depth=D-(kit?40:coupe?90:rack?0:41);
  const plan=s.plan,backT=plan?plan.back:4,last=s.sections.length-1,metal=[6,7,10][plan?.metal??1];
  function lighting(unit,left,y,z,w,h){
   if(!unit)return;
   for(const side of [1,2])if(unit.light&side)box('LED · '+StudioDesign.tempNames[unit.temp],left+(side===1?0:w-6),y,z,6,h,7,11+unit.temp,'light');
  }
  function pull(left,y,z,w){
   if(!plan?.handle)return;
   const knob=plan.handle===2,l=knob?22:Math.min(w-32,148);
   box('Ручка · '+StudioDesign.handles[plan.handle],left+(w-l)/2,y,z,l,knob?22:11,20,metal,'pull');
  }
  const rise=y=>Math.round(y*H/2200);
  const cabinetH=top-hw;
  s.sections.forEach(({id,w,mat,show},idx)=>{
   group=idx;
   const body=rack?mat:plan?.body??(kit?1:2),unit=StudioDesign.lower(s,id);
   if(StudioDesign.isGas(s,id)){
    const appliance=(name,a,b,c,l,h,d,m=4)=>box(name,x+a,b,c,l,h,d,m,'appliance');
    appliance('Газовая плита',2,0,20,w-4,H-18,D-60,6);
    appliance('Духовка',20,114,D-40,w-40,H-262,14);
    appliance('Ручка дверцы',55,H-207,D-26,w-110,24,24,6);
    appliance('Варочная поверхность',2,H-18,12,w-4,9,D-24);
    for(const a of [105,w-225])for(const z of [65,D-185])appliance('Конфорка',a,H-9,z,120,9,120,10);
    for(let i=0;i<5;i++)appliance('Регулятор',64+110*i,H-105,D-40,28,28,16);
    x+=w;return;
   }
   const drw=(y,h,m,z,delta=22)=>{
    const start=rack?x+(idx===0?26.5:14):x+delta,span=rack?w-(idx>0&&idx<last?28:40.5):w-2*delta;
    // The AKS wooden drawer uses a 13.5 mm ball-slide or 6.5 mm concealed
    // slide clearance on each side, matching the planner's drawer boards.
    if(plan&&!rack){
     const prime=plan.runner===1,front=z,clearance=prime?6.5:13.5;
     const length=Math.min(prime?550:600,Math.floor((front-(kit?50:0)-backT-4)/50)*50);
     const deep=length-(prime?10:0),left=x+18+clearance,outer=w-36-2*clearance;
     const low=y+(prime?20:12),sideH=y+h-10-low;
     const member=(role,...args)=>{box(...args);items.at(-1).drawerRole=role};
     member('face','Фасад ящика',start,y,z,span,h,18,m,'drawer');
     member('side-left','Левая царга',left,low,front-deep,18,sideH,deep,body);
     member('side-right','Правая царга',left+outer-18,low,front-deep,18,sideH,deep,body);
     const g=prime?30:0;
     if(!prime)member('front','Передняя стенка ящика',left+18,low,front-18,outer-36,sideH,18,body);
     member('rear','Задник ящика',left+18,low+g,front-deep,outer-36,sideH-g,18,body);
     if(prime)member('bottom','Дно ящика',left+18,low+12,front-deep,outer-36,18,deep,body);
     else member('bottom','Дно ящика',left+2,low-3,front-deep+2,outer-4,3,deep-4,body);
     pull(start,y+h-52,z+18,span);
     return;
    }
    const inset=rack?21:kit&&show?25:12;
    // Allow room for the back panel and a 20 mm allowance on nominal slides.
    const available=z-(kit?50:0)-4-backT;
    const run=Math.min(580,Math.floor((available+20)/50)*50-20);
    box('Фасад ящика',start,y,z,span,h,18,m,'drawer');
    box('Дно ящика',start+inset,y+16,z-run,span-2*inset,12,run,body);
    box('Левая царга',start+inset,y+28,z-run,12,h-48,run,body);
    box('Правая царга',start+span-inset-12,y+28,z-run,12,h-48,run,body);
    box('Задник ящика',start+inset+12,y+28,z-run,span-2*inset-24,h-48,12,body);
    pull(start,y+h-52,z+18,span);
   };
   if(rack){
    if(!idx)box('Крайняя стойка',0,0,Math.round(D*.36),25,H,45,6,'post');
    box('Стойка',x+w-(idx===last?25:12.5),0,Math.round(D*.36),25,H,45,6,'post');
    const lx=x+(idx===0?25:12.5),span=w-(idx>0&&idx<last?25:37.5);
    if(unit){
     if(backT)box('Задняя стенка',lx,152,0,span,H-192,backT,plan.rear,'back');
     for(const a of unit.items){
      if(a.k==='drawer')drw(a.y,a.h,mat,D-(plan.handle?38:18));
      if(a.k==='shelf')box('Полка',lx,a.y,backT,span,18,D-backT,mat);
      if(a.k==='rail')box('Штанга',lx,a.y,D/2-12,span,24,24,metal,'rail');
     }
     const drawers=unit.items.filter(a=>a.k==='drawer');
     if(drawers.length){
      const base=drawers[0].y,h=drawers.at(-1).y+drawers.at(-1).h-base;
      for(const side of [0,1])box((side?'Правый':'Левый')+' бок тумбы',lx+side*(span-18),base,backT,18,h,D-20-backT,mat);
     }
     lighting(unit,lx,152,D-8,span,H-192);
    }else{
    for(const y of [[2124,1780,152],[2124,1780,1440,1085,748],[2124,1780,934]][id]){
     // Shelves sit in front of the uprights, between neighbouring posts.
     const shelfY=y===2124?H-76:y===152||y===748?y:rise(y);
     box('Полка',lx,shelfY,0,span,18,D,mat);
    }
    if(id===1){
     box('Дно тумбы',lx,152,0,span,18,D,mat);
     box('Левый бок тумбы',lx,170,0,18,578,D-20,mat);
     box('Правый бок тумбы',lx+span-18,170,0,18,578,D-20,mat);
     for(let i=0;i<3;i++)drw(172+191*i,185,mat,D-18);
    }else{
     for(const y of id===0?[rise(1780)-95]:[rise(1780)-95,rise(934)-39])
      box('Штанга',lx,y,D/2-12,span,24,24,6,'rail');
    }
    }
   }else{
    const back=kit?50:0,d=depth-back,plinthZ=depth-55;
    const iw=w-36;
    box('Левая стойка',x,hw,back,thick,top-hw,d,body);
    box('Правая стойка',x+w-18,hw,back,thick,top-hw,d,body);
    box('Дно',x+18,hw,back,iw,18,d,body);
    if(!kit){
     box('Крыша',x+18,top-18,0,iw,18,d,body);
    }else{
     box('Царга',x+18,top-18,back,iw,18,80,body);
     box('Царга',x+18,top-18,depth-80,iw,18,80,body);
    }
    if(backT&&(!kit||id!==2))box('Задняя стенка',x+18,hw+18,back,iw,top-hw-36,backT,plan?.rear??body,'back');
    if(kit)for(const cx of (w>800?[42,w/2,w-42]:[42,w-42]))for(const z of [74,depth-169])box('Опора',x+cx-18,0,z,36,100,36,6,'leg');
    if(!kit)box('Цоколь',x,0,plinthZ,w,hw,18,body,'panel');
    const drawerFronts=kit&&(unit?unit.items.length>0&&unit.items.every(a=>a.k==='drawer'):id===1);
    if(unit){
     for(const a of unit.items){
      if(a.k==='shelf')box('Полка',x+18,a.y,back+backT+1,iw,18,d-backT-21,body);
      if(a.k==='rail')box('Штанга',x+18,a.y,Math.round(depth/2)-12,iw,24,24,metal,'rail');
      if(a.k==='drawer'){
       const outside=drawerFronts&&show;
       drw(a.y,a.h,outside?mat:body,outside?depth:kit?depth-21:depth-39,outside?1.5:coupe?22:19.5);
      }
     }
     lighting(unit,x+18,hw+18,depth-10,iw,top-hw-36);
    }else{
    const shelfYs=kit?[[Math.round(hw+cabinetH/2)-2],[],[]]:
     [[rise(1775),415],[rise(1775),rise(1425),rise(1080),732],[rise(1775),rise(928)]];
    for(const y of shelfYs[id])box('Полка',x+18,y,back+5,iw,18,d-25,body);
    if(!kit&&id!==1){
     for(const y of id===0?[rise(1775)-87]:[rise(1775)-87,rise(928)-84])
      box('Штанга',x+18,y,Math.round(depth/2)-12,iw,24,24,7,'rail');
    }
    if(id===1){
     if(!kit){
      // The top drawer clears the fixed shelf by 30 mm.
      const base=105,span=732-30-base,step=Math.floor((span+5)/3);
      for(let i=0;i<3;i++)drw(base+i*step,i===2?span-2*step:step-5,body,depth-39,coupe?22:19.5);
     }else{
      const base=show?hw+2:hw+20,end=show?top-2:top-20;
      const available=end-base-8;
      const low=Math.round(available*299/708),mid=Math.round(available*216/708);
      let y=base;
      for(const h of [low,mid,available-low-mid]){
       drw(y,h,show?mat:body,show?depth+2:depth-21,show?2:22);
       y+=h+4;
      }
     }
    }
    }
    if(!coupe&&show&&!drawerFronts){
     const fh=top-hw-4,fw=w/2-3;
     for(let i=0;i<2;i++){
      const left=x+1.5+i*w/2;
      box('Распашная дверь',left,hw+2,depth+(plan?0:2),fw,fh,18,mat,'swing');
      if(plan&&!kit&&plan.handle===1)box('Ручка',left+(i?32:fw-44),hw+260,depth+18,12,800,21,metal,'pull');
      else if(plan)pull(left,kit?top-60:hw+930,depth+18,fw);
      else if(!kit)box('Ручка',left+(i?32:fw-44),hw+260,depth+20,12,800,21,7,'pull');
     }
    }
   }
   x+=w;
  });
  group=plan?6:3;
  if(kit){
   const gas=items.find(a=>a.name==='Газовая плита');
   const spans=gas?[[0,gas.x-2],[gas.x+gas.w+2,W]]:[[0,W]];
   for(const [a,b] of spans)if(b>a){
    box('Цоколь нижнего ряда',a,0,depth-119,b-a,hw-3,18,4);
    box('Столешница',a,top,0,b-a,38,D,9,'worktop');
   }
   x=0;
   for(const [i,u] of (plan?.upper||[]).entries()){
    group=7+i;
    const {w}=u,iw=w-36,y=H+plan.gap,h=plan.upperH,d=plan.upperD-20,m=plan.body;
    box('Левая стойка',x,y,0,18,h,d,m);
    box('Правая стойка',x+w-18,y,0,18,h,d,m);
    box('Дно',x+18,y,0,iw,18,d,m);
    box('Крыша',x+18,y+h-18,0,iw,18,d,m);
    if(backT)box('Задняя стенка',x+18,y+18,0,iw,h-36,backT,plan.rear,'back');
    for(const a of u.items)box('Полка',x+18,y+a.y,backT+1,iw,18,d-backT-21,m);
    lighting(u,x+18,y+18,d-10,iw,h-36);
    if(u.show){
     const n=w>600?2:1,fw=w/n-3;
     for(let j=0;j<n;j++){
      const left=x+1.5+w/n*j;
      box('Распашная дверь',left,y+2,d,fw,h-4,18,u.mat,'swing');
      pull(left,y+42,d+18,fw);
     }
    }
    x+=w;
   }
  }
  if(coupe){
   const {leaf}=tracks(s);
   for(const y of [0,H-22])box('Направляющая',0,y,depth,W,22,90,10,'track');
   for(const i of [0,2,1]){
    const a=s.offset[i],z=i===1?D-30:depth+16,l=leaf,m=s.doors[i];
    box('Полотно · '+posNames[i],a+22,49,z+4,l-44,H-98,m===5?4:10,m,'sliding',i);
    for(const j of [0,l-22])box('Вертикальный профиль',a+j,22,z,22,H-44,30,10,'frame',i);
    for(const y of [22,H-49])box('Горизонтальный профиль',a+22,y,z,l-44,27,30,10,'frame',i);
   }
  }
  return items;
 }
 function quote(s,items=build(s)){
  // Standalone illustrative rates, completely separate from account prices.
  const rates=[62,78,87,74,68,124],totals=[0,0,0,0];
  for(const a of items){
   const [q,h,w]=[a.w,a.h,a.d].sort((a,b)=>a-b),area=h*w/1e6;
   if(a.kind==='worktop'){totals[0]+=area*150;continue}
   if(a.kind==='appliance')continue;
   if(a.drawerRole==='bottom'&&a.h===3){totals[0]+=area*16;continue}
   if(a.kind==='light'){totals[2]+=a.h*.032+12;continue}
   if(a.kind==='back'){totals[0]+=area*(a.d===18?rates[a.m]:18);continue}
   if(a.kind==='sliding'){totals[1]+=area*rates[a.m];totals[2]+=85;continue}
   if(a.m<=4){
    let face=a.kind==='swing'||a.kind==='drawer';
    totals[face?1:0]+=area*rates[a.m];
    totals[3]+=((h+w)*2/1000)*2.65+area*10;
    if(a.kind==='swing')totals[2]+=Math.ceil(a.h/600)*(s.plan?.soft?14:9);
    if(a.kind==='drawer')totals[2]+=([48,85,32][s.plan?.runner||0]+(s.plan?.soft?20:0));
   }else if(a.kind==='pull')totals[2]+=18;
   else if(['track','post','frame','rail'].includes(a.kind))totals[2]+=w/1000*({rail:17,post:33,track:24,frame:22})[a.kind];
  }
  if(s.type==='kit')totals[2]+=items.filter(a=>a.kind==='leg').length*2.50;
  totals[3]+=Math.round((totals[0]+totals[1])*.13);
  const rows=totals.map((v,i)=>[(['Корпуса, полки и плиты','Двери и фасады ящиков','Фурнитура и профили','Обработка и сборка'])[i],Math.round(v)]);
  return {rows,total:rows.reduce((z,r)=>z+r[1],0),currency:'BYN',demo:true}
 }
 // Geometric preview of sliding clearances for this two-track concept only.
 function access(s) {
  if(s.type!=='slide')return null;
  const {leaf,end,free}=tracks(s);
  const index=s.sections.findIndex(a=>a.id===1);
  if(s.plan&&(index<0||s.sections.length!==3||s.plan.lower.filter(u=>u.items.some(p=>p.k==='drawer')).map(u=>u.id).join()!=='1'))
   return {custom:true,fits:false,positions:null};
  const start=s.sections.slice(0,index).reduce((n,a)=>n+a.w,0)+22;
  const width=s.sections[index].w-44;
  const [x,x1,positions]=[[0,free,[free,end,end]],[leaf,end,[0,end,end]],[2*leaf,total(s),[0,0,leaf]]][index];
  const fits=start>=x+2&&start+width<=x1-2;
  const moveToCenter=index!==1&&Math.max(600,total(s)-2400)>free+20;
  return {fits,positions:fits?positions:null,clear:free,width,moveToCenter};
 }
 // Pick the smallest change to the two partition positions that frees the drawers.
 function fitDrawers(s){
  const check=access(s);
  if(check.custom||check.fits)return;
  if(check.moveToCenter)StudioDesign.move(s,s.sections.findIndex(a=>a.id===1),1);
  const {leaf,free,home}=tracks(s),w=total(s);
  const idx=s.sections.findIndex(a=>a.id===1),edge=Math.floor((free+20)/10)*10;
  const minSide=Math.ceil((leaf-20)/10)*10;
  const mins=idx===1?[minSide,600,minSide]:[600,600,600];
  const maxes=[1200,1200,1200];if(idx!==1)maxes[idx]=Math.min(1200,edge);
  const [a,,c]=s.sections;
  let best=Infinity,chosen;
  for(let l=mins[0];l<=maxes[0];l+=10){
   const lo=Math.max(mins[2],w-l-maxes[1]),hi=Math.min(maxes[2],w-l-mins[1]);
   if(lo>hi)continue;
   const r=clamp(c.w,lo,hi),cost=(l-a.w)**2+(r-c.w)**2;
   if(cost<best){best=cost;chosen=[l,w-l-r,r]}
  }
  if(!chosen)throw Error('Невозможно подобрать секции');
  s.sections.forEach((a,i)=>a.w=chosen[i]);s.selected=1;s.offset=home;
 }
 return {quote,material,build,colors,posNames,slide,access,fitDrawers};
})();
if(typeof module!=='undefined')module.exports=Furniture;
