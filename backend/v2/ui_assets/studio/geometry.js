'use strict';
// Concept geometry. Values are millimetres, relative to the back left floor corner.
// The display, estimate and GLB all use this exact array of design parts.
const Furniture=(()=>{
 const {dimensions,tex,clamp}=StudioDesign;
 const colors=['#cfc4b4','#c69b71','#825539','#53605d','#292b30','#a58971','#332e28','#ae8757','#494730','#dad1ba','#382e26','#fff0ca'];
 const material=i=>i===5?'Зеркало · бронза':i<5?tex[i][1]+' · EGGER '+tex[i][2]:['Графит · профиль','Латунь','Олива','Камень · светлый','Тёмная бронза','Подсветка'][i-6];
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
  const rise=y=>Math.round(y*H/2200);
  const cabinetH=top-hw;
  s.sections.forEach(({id,w,mat,show},idx)=>{
   group=idx;
   const body=rack?mat:kit?1:2;
   const drw=(y,h,m,z,delta=22)=>{
    const start=rack?x+(idx===0?26.5:14):x+delta,span=rack?w-(idx===1?28:40.5):w-2*delta;
    const inset=rack?21:kit&&show?25:12;
    // Allow room for the back panel and a 20 mm allowance on nominal slides.
    const available=z-(kit?50:0)-8;
    const run=Math.min(580,Math.floor((available+20)/50)*50-20);
    box('Фасад ящика',start,y,z,span,h,18,m,'drawer');
    box('Дно ящика',start+inset,y+16,z-run,span-2*inset,12,run,body);
    box('Левая царга',start+inset,y+28,z-run,12,h-48,run,body);
    box('Правая царга',start+span-inset-12,y+28,z-run,12,h-48,run,body);
    box('Задник ящика',start+inset+12,y+28,z-run,span-2*inset-24,h-48,12,body);
   };
   if(rack){
    if(!idx)box('Крайняя стойка',0,0,Math.round(D*.36),25,H,45,6,'post');
    box('Стойка',x+w-(idx===2?25:12.5),0,Math.round(D*.36),25,H,45,6,'post');
    const lx=x+(idx===0?25:12.5),span=w-(idx===1?25:37.5);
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
    if(!kit||id!==2)box('Задняя стенка',x+18,hw+18,back,iw,top-hw-36,4,body,'back');
    if(kit)for(const cx of (w>800?[42,w/2,w-42]:[42,w-42]))for(const z of [74,depth-169])box('Опора',x+cx-18,0,z,36,100,36,6,'leg');
    if(!kit)box('Цоколь',x,0,plinthZ,w,hw,18,body,'panel');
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
    if(!coupe&&show&&(!kit||id!==1)){
     const fh=top-hw-4,fw=w/2-3;
     for(let i=0;i<2;i++){
      const left=x+1.5+i*w/2;
      box('Распашная дверь',left,hw+2,depth+2,fw,fh,18,mat,'swing');
      if(!kit)box('Ручка',left+(i?32:fw-44),hw+260,depth+20,12,800,21,7,'pull');
     }
    }
   }
   x+=w;
  });
  group=3;
  if(kit){
   box('Цоколь нижнего ряда',0,0,depth-119,W,hw-3,18,4);
   box('Столешница',0,top,0,W,38,D,9,'worktop');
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
   if(a.kind==='back'){totals[0]+=area*18;continue}
   if(a.kind==='sliding'){totals[1]+=area*rates[a.m];totals[2]+=85;continue}
   if(a.m<=4){
    let face=a.kind==='swing'||a.kind==='drawer';
    totals[face?1:0]+=area*rates[a.m];
    totals[3]+=((h+w)*2/1000)*2.65+area*10;
    if(a.kind==='swing')totals[2]+=Math.ceil(a.h/600)*9;
    if(a.kind==='drawer')totals[2]+=48;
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
  if(check.fits)return;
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
