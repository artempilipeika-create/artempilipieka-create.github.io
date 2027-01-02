'use strict';
// All dimensions are local demonstration values, in millimetres.
const StudioDesign = (()=>{
 const presets={
  slide:{name:'Шкаф-купе',height:2200,depth:660,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'coupe'},
  rack:{name:'Гардеробная система',height:2200,depth:500,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'dressing'},
  ward:{name:'Распашной шкаф',height:2200,depth:600,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'wardrobe'},
  kit:{name:'Кухня',height:858,depth:600,width:[900,1000,1100],minimum:[600,650,900],titles:['Тумба с полкой','Три ящика','Под мойку'],product:'kitchen'}
 };
 const tex=[
  ['cashmere.png','Кашемир серый','U702 PM'],['oak.jpg','Дуб Каселла','H1385 ST40'],['warmia.jpg','Орех Вармия','H1307 ST19'],['green.png','Зелёный камень','U665 PM'],['black.jpg','Графит чёрный','U961 PM'],['coupe.webp','Зеркало','Бронза']
 ];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const round=n=>Math.round(n/10)*10;
 const clone=s=>JSON.parse(JSON.stringify(s));
 const label=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 function initial(type){
  const k=type==='kit',r=type==='rack',wrd=type==='ward';
  const sections=presets[type].width.map((w,id)=>({id,w,show:k||wrd&&id!==1,mat:k?3:r?1:0}));
  return {type,height:presets[type].height,depth:presets[type].depth,sections,selected:1,...(type==='slide'?{doors:[2,5,0],offset:[0,992,1984],pick:1}:{})};
 }
 const total=s=>s.sections.reduce((t,x)=>t+x.w,0);
 const adjustable=s=>Object.hasOwn(presets,s.type);
 function dimensions(s){
  const p=presets[s.type];
  return {width:total(s),height:s.height??p.height,depth:s.depth??p.depth};
 }
 function bounds(s){
  const min=Math.max(s.sections.reduce((n,x)=>n+minimum(s,x.id),0),300*(s.plan?.upper.length||0));
  return {width:[min,Math.min(3600,s.sections.reduce((n,x)=>n+maximum(x.id),0))],height:s.type==='kit'?[758,1008]:[1800,2700],
   depth:{kit:[500,800],rack:[400,700],ward:[500,800],slide:[550,850]}[s.type]};
 }
 function setDimension(s,axis,value){
  if(!['height','depth','width'].includes(axis)||!Number.isFinite(value))return;
  if(axis==='width')resize(s,value);
  else {
   const before=s[axis],next=clamp(Math.round(value),...bounds(s)[axis]);
   if(axis==='height'&&s.plan&&next!==before){
    const copy=clone(s);
    copy.height=next;
    for(const a of copy.plan.lower){
     const [lo,hi]=range(copy,false),end=range(s,false)[1];
     for(const p of a.items)if(p.k!=='drawer')p.y=Math.round(lo+(p.y-lo)*(hi-lo)/(end-lo));
     if(!fit(a.items,lo,hi))return before;
    }
    s.plan=copy.plan;
   }
   s[axis]=next;
  }
  return dimensions(s)[axis];
 }
 // Distribute 10 mm increments as evenly as possible, keeping each section in range.
 function resize(s,value){
  if(!adjustable(s)||!Number.isFinite(value))return;
  const target=clamp(round(value),...bounds(s).width);
  let diff=target-total(s);
  if(!diff||diff%10||s.sections.some(a=>a.w<minimum(s,a.id)||a.w>maximum(a.id)||a.w%10))return;
  const step=Math.sign(diff)*10;
  for(let pass=0;diff&&pass<120;pass++){
   for(const i of [1,0,...s.sections.slice(2).map((_,j)=>j+2)]){
    const a=s.sections[i];
    if(diff&&a&&a.w+step>=minimum(s,a.id)&&a.w+step<=maximum(a.id)){a.w+=step;diff-=step}
   }
  }
  if(s.type==='slide')s.offset=tracks(s).home;
  alignUpper(s);
 }
 function tracks(s){
  const w=total(s),leaf=Math.ceil((w+48)/3),end=w-leaf;
  return {leaf,end,free:w-2*leaf,home:[0,Math.round(end/2),end]};
 }
 function limits(s,id){
  const others=s.sections.filter(o=>o.id!==id);
  return [Math.max(minimum(s,id),total(s)-others.reduce((a,x)=>a+maximum(x.id),0)),Math.min(maximum(id),total(s)-others.reduce((a,x)=>a+minimum(s,x.id),0))];
 }
 function width(s,value){
  let idx=s.sections.findIndex(x=>x.id===s.selected);
  let sel=s.sections[idx];
  const target=clamp(round(Number(value)),...limits(s,sel.id));
  if(!Number.isFinite(target))return;
  let change=target-sel.w;
  const others=s.sections.filter(o=>o!==sel).sort((a,b)=>Math.abs(s.sections.indexOf(a)-idx)-Math.abs(s.sections.indexOf(b)-idx));
  let left=change;
  const give=(o,amt)=>{const prev=o.w;o.w=clamp(o.w-amt,minimum(s,o.id),maximum(o.id));left-=prev-o.w};
  if(idx===1&&others.length>1)give(others[0],round(change/2));
  for(const o of idx===1&&others.length>1?[...others.slice(1),others[0]]:others)if(left)give(o,left);
  sel.w+=change-left;
 }
 function seam(s,index,px){
  const a=s.sections[index],b=s.sections[index+1];
  let shift=clamp(round(px),Math.max(minimum(s,a.id)-a.w,b.w-maximum(b.id)),Math.min(maximum(a.id)-a.w,b.w-minimum(s,b.id)));
  a.w+=shift;b.w-=shift;
 }
 function canMove(s,index,target){return index>=0&&target>=0&&index!==target&&target<s.sections.length&&(s.type!=='kit'||(s.sections[index]?.id!==2&&s.sections[target].id!==2))}
 function move(s,index,target){if(!canMove(s,index,target))return false;s.sections.splice(target,0,s.sections.splice(index,1)[0]);return true}
 // The three original templates still load without any extra keys. An editable
 // plan keeps immutable section identities through reordering and autosave.
 const minimum=(s,id)=>id===5?600:presets[s.type].minimum[id]??400;
 const maximum=id=>id===5?600:1200;
 const isGas=(s,id)=>s.type==='kit'&&id===5;
 const range=(s,upper)=>upper?[20,s.plan.upperH-20]:s.type==='kit'?[120,s.height-58]:s.type==='rack'?[152,s.height-40]:[105,s.height-22];
 const supplierNames=['AKS','Blum','Hettich','Boyard'];
 const runnerNames=['Шариковые','Скрытого монтажа','Роликовые'];
 const partNames={shelf:'Полка',drawer:'Ящик',rail:'Штанга'};
 const tempNames=['Тёплая','Нейтральная','Холодная'];
 const hardwareColors=['Графит','Латунь','Бронза'];
 const handles=['Без ручки','Скоба','Кнопка'];
 const item=(k,y,h=k==='rail'?24:k==='shelf'?18:185)=>({k,y,h});
 const section=(id,items=[])=>({id,items,light:0,temp:0});
 const gap=(a,b)=>a?.k==='drawer'&&b?.k==='shelf'?30:b?.k==='rail'?120:a?.k==='drawer'&&b?.k==='drawer'?4:25;
 function fit(items,low,high){
  let y=low;
  for(const [i,p] of items.entries()){
   p.y=Math.max(Math.round(p.y),y+(i?gap(items[i-1],p):0));y=p.y+p.h;
  }
  y=high;
  for(let i=items.length-1;i>=0;i--){
   const p=items[i];p.y=Math.min(p.y,y-p.h-(items[i+1]?gap(p,items[i+1]):0));y=p.y;
  }
  return y>=low;
 }
 function original(s,id){
  const rack=s.type==='rack',kit=s.type==='kit',h=s.height,rise=n=>Math.round(n*h/2200);
  if(id>2)return section(id);
  const shelves=kit?[[Math.round(100+(h-138)/2)-2],[],[]]:rack?[[h-76,rise(1780),152],[h-76,rise(1780),rise(1440),rise(1085),748,152],[h-76,rise(1780),rise(934)]]:
    [[rise(1775),415],[rise(1775),rise(1425),rise(1080),732],[rise(1775),rise(928)]];
  const parts=shelves[id].map(y=>item('shelf',y));
  if(id===1){
   if(kit){
    const span=h-186,low=Math.round(span*299/708),mid=Math.round(span*216/708);
    let y=120;for(const size of [low,mid,span-low-mid]){parts.push(item('drawer',y,size));y+=size+4}
   }else if(rack)for(let i=0;i<3;i++)parts.push(item('drawer',172+i*191,185));
   else for(let i=0;i<3;i++)parts.push(item('drawer',105+i*200,i===2?197:195));
  }else if(!kit){
   parts.push(item('rail',rack?rise(1780)-95:rise(1775)-87));
   if(id===2)parts.push(item('rail',rack?rise(934)-39:rise(928)-84));
  }
  parts.sort((a,b)=>a.y-b.y);
  fit(parts,...range(s,false));
  return section(id,parts);
 }
 function prepare(s){
  if(s.plan)return s;
  const kit=s.type==='kit';
  s.plan={body:kit||s.type==='rack'?1:2,back:s.type==='rack'?0:4,rear:kit?1:2,supplier:'AKS',runner:0,handle:s.type==='ward'?1:0,metal:1,soft:false,
   lower:s.sections.map(o=>original(s,o.id)),upperH:720,upperD:320,gap:600,
   upper:kit?[0,1,2].map((id)=>({...section(id,[item('shelf',350)]),w:s.sections[id].w,mat:1,show:true})):[]};
  return s;
 }
 const lower=(s,id)=>s.plan?.lower.find(v=>v.id===id);
 function alignUpper(s){
  const row=s.plan?.upper;if(!row?.length)return;
  let delta=total(s)-row.reduce((t,v)=>t+v.w,0);
  for(let pass=0;delta&&pass<120;pass++){
   let changed=false;
   for(const a of row){
    const by=Math.sign(delta)*10;
    if(delta&&a.w+by>=300&&a.w+by<=1200){a.w+=by;delta-=by;changed=true}
   }
   if(!changed)break;
  }
  // A deliberately shorter wall run is permitted, never an overhang.
  if(delta<0)throw Error('Для верхних шкафов не хватает ширины');
 }
 function setUpperWidth(s,i,w){
  const row=s.plan.upper,a=row[i];if(!a)return;
  const prev=a.w,target=clamp(round(w),300,1200);
  let delta=target-prev;
  if(delta>0)delta=Math.max(0,delta-(total(s)-row.reduce((t,u)=>t+u.w,0)));
  for(const b of row.slice(i+1).concat(row.slice(0,i).reverse())){
   const by=clamp(delta,b.w-1200,b.w-300);b.w-=by;delta-=by;
  }
  a.w=target-Math.max(0,delta);
 }
 function changeSections(s,op){
  prepare(s);const k=s.type==='kit',all=s.sections,totalBefore=total(s);
  if(op==='remove'){
   if(all.length<=2||k&&s.selected===2||k&&all.filter(a=>a.id!==s.selected).reduce((n,a)=>n+maximum(a.id),0)<s.plan.upper.length*300)return false;
   const idx=all.findIndex(v=>v.id===s.selected);
   s.plan.lower=s.plan.lower.filter(v=>v.id!==s.selected);all.splice(idx,1);
   s.selected=all[Math.min(idx,all.length-1)].id;
  }else{
   const id=op==='gas'?5:[3,4,0,1,2].find(i=>!all.some(v=>v.id===i));
   if(id==null||all.some(v=>v.id===id)||id===5&&!k||bounds(s).width[0]+minimum(s,id)>3600)return false;
   const pos=k?all.length-1:all.length;
   all.splice(pos,0,{id,w:minimum(s,id),show:false,mat:s.plan.body});
   s.plan.lower.push(section(id));s.selected=id;
  }
  resize(s,totalBefore);alignUpper(s);
  if(s.type==='slide')s.offset=tracks(s).home;
  return true;
 }
 function changePart(s,a,action,index,value,upper=false){
  const v=clone(a.items),[low,high]=range(s,upper);
  if(action==='remove'){
   v.splice(index,1);
   if(s.type==='kit'&&v.length&&v.every(p=>p.k==='drawer')){
    const step=Math.floor((high-low+4)/v.length);
    for(const [i,p] of v.entries()){p.y=low+step*i;p.h=Math.min(450,step-4)}
   }
  }
  else if(action==='place'){
   const p=v[index];if(!p||!Number.isFinite(value))return false;
   p.y=clamp(Math.round(value),low,high-p.h);v.sort((x,y)=>x.y-y.y);
  }else if(action==='order'){
   if(!v[value]||!v[index])return false;
   const yy=v.map(p=>p.y);v.splice(value,0,v.splice(index,1)[0]);v.forEach((p,i)=>p.y=yy[i]);
  }else if(action==='add'||action==='transfer'){
   if(v.length>=12)return false;
   const p=action==='add'?item(value,0):clone(value);
   const places=[];
   for(let j=0;j<=v.length;j++){
    const pre=v[j-1],next=v[j],lo=pre?pre.y+pre.h+gap(pre,p):low,hi=(next?next.y-gap(p,next):high)-p.h;
    if(hi>=lo)places.push({j,lo,hi});
   }
   if(p.k!=='drawer')places.sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo));
   const slot=places[0];
   if(slot){
    p.y=p.k==='drawer'?slot.lo:p.k==='rail'?Math.max(slot.lo,slot.hi-42):Math.round((slot.lo+slot.hi)/2);
    v.splice(slot.j,0,p);
   }else if(p.k==='drawer'&&v.every(t=>t.k==='drawer')){
    const size=Math.floor((high-low-4*v.length)/(v.length+1));if(size<100)return false;
    v.push(p);v.forEach((t,i)=>{t.h=size;t.y=low+i*(size+4)});
   }else{
    const j=p.k==='drawer'?v.filter(t=>t.k==='drawer').length:Math.floor(v.length/2);
    p.y=j?v[j-1].y+v[j-1].h+gap(v[j-1],p):low;v.splice(j,0,p);
   }
  }else return false;
  if(!fit(v,low,high))return false;
  a.items=v;return true;
 }
 const fullHeight=s=>s.type==='kit'&&s.plan?.upper.length?s.height+s.plan.gap+s.plan.upperH:s.height;
 function sectionName(s,a){
  if(isGas(s,a.id))return 'Газовая плита';
  const unit=lower(s,a.id);
  if(!unit)return presets[s.type].titles[a.id]||'Секция';
  if(s.type==='kit'&&a.id===2)return 'Под мойку';
  const count=k=>unit.items.filter(p=>p.k===k).length,n=count('drawer'),r=count('rail'),sh=count('shelf');
  if(r>1)return r===2?'Две штанги':'Штанги';
  if(r)return n?'Штанга и ящики':a.id===0?'Длинная одежда':'Полки и штанга';
  if(n)return sh?'Полки и ящики':n===3?'Три ящика':'Ящики';
  return sh?'Полки':'Свободная секция';
 }
 const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 function validPlan(s){
  const p=s.plan,k=s.type==='kit';
  if(!exact(p,['body','back','rear','supplier','runner','handle','metal','soft','lower','upperH','upperD','gap','upper'])||
    !int(p.body,0,4)||![0,4,18].includes(p.back)||!int(p.rear,0,4)||typeof p.supplier!=='string'||!p.supplier.trim()||p.supplier.length>48||/[<>\p{Cc}]/u.test(p.supplier)||
    !int(p.runner,0,2)||!int(p.handle,0,2)||!int(p.metal,0,2)||typeof p.soft!=='boolean'||!int(p.upperH,400,1100)||!int(p.upperD,250,450)||!int(p.gap,400,1000)||
    !Array.isArray(p.lower)||!Array.isArray(p.upper)||p.upper.length>(k?6:0)||p.lower.length!==s.sections.length||p.lower.length<2||p.lower.length>(k?6:5)||
    new Set(s.sections.map(a=>a.id)).size!==s.sections.length||!s.sections.some(a=>a.id===s.selected)||k&&s.sections.at(-1).id!==2||
    !int(total(s),...bounds(s).width)||!int(s.height,...bounds(s).height)||!int(s.depth,...bounds(s).depth))return false;
  for(const a of s.sections){
   if(!exact(a,['id','w','show','mat'])||!int(a.id,0,k?5:4)||!int(a.w,minimum(s,a.id),maximum(a.id))||a.w%10||!int(a.mat,0,4)||
    typeof a.show!=='boolean'||a.show&&(!k&&s.type!=='ward'||a.id===5)||!lower(s,a.id))return false;
  }
  for(const row of [p.lower,p.upper]){
   const upper=row===p.upper;
   if(new Set(row.map(u=>u.id)).size!==row.length||upper&&row.reduce((t,a)=>t+a.w,0)>total(s))return false;
   for(const a of row){
    if(!exact(a,['id','items','light','temp',...(upper?['w','mat','show']:[])])||!int(a.id,0,5)||!int(a.light,0,3)||!int(a.temp,0,2)||
     !Array.isArray(a.items)||a.items.length>12||!upper&&a.id===5&&a.items.length||
     upper&&(!int(a.w,300,1200)||a.w%10||!int(a.mat,0,4)||typeof a.show!=='boolean'))return false;
    const [lo,hi]=range(s,upper);
    for(const [i,v] of a.items.entries()){
     if(!exact(v,['k','y','h'])||!Object.hasOwn(partNames,v.k)||typeof v.k!=='string'||v.k==='rail'&&k||upper&&v.k!=='shelf'||
      (v.k==='drawer'?!int(v.h,100,450):v.h!==(v.k==='rail'?24:18))||!int(v.y,lo,hi-v.h)||
      i&&v.y<a.items[i-1].y+a.items[i-1].h+gap(a.items[i-1],v))return false;
    }
   }
  }
  return true;
 }
 function validDesign(s){
  try{
   if(!s||typeof s.type!=='string'||!Object.hasOwn(presets,s.type)||!exact(s,[...Object.keys(initial(s.type)),'plan'])||!Array.isArray(s.sections)||!validPlan(s))return false;
   if(s.type!=='slide')return true;
   const {leaf,end}=tracks(s);
   return int(s.pick,0,2)&&Array.isArray(s.offset)&&s.offset.length===3&&s.offset.every(v=>int(v,0,end))&&s.offset[2]-s.offset[0]>=leaf&&
    Array.isArray(s.doors)&&s.doors.length===3&&s.doors.every(v=>int(v,0,5));
  }catch{return false}
 }
 return {validDesign,presets,tex,clamp,round,clone,label,initial,limits,width,seam,canMove,move,adjustable,total,resize,tracks,dimensions,bounds,setDimension,
  prepare,validPlan,sectionName,lower,section,changeSections,changePart,setUpperWidth,alignUpper,fit,range,minimum,maximum,fullHeight,isGas,original,handles,partNames,supplierNames,runnerNames,tempNames,hardwareColors};
})();
if(typeof module!=='undefined')module.exports=StudioDesign;
