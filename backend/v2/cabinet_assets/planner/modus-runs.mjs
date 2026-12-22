import models from './modus-kitchen.json' with {type:'json'};
import {localPoint} from './blank-bindings.mjs';
import {fittedParts} from './wardrobe-door-hardware.mjs';
import {ledSchedule} from './modus-kitchen.mjs';

const round=n=>Math.round(n*1000)/1000;
const close=(a,b)=>Math.abs(a-b)<.01;
const name=it=>it.assistant_carcass.name||it.name;
const key=it=>it.assistant_carcass?.group_id;

// Work in each run's own axes. Width is the body, excluding the profile allowance.
export function tallNeighbours(items,id){
 const rows=items.filter(i=>i.assistant_carcass?.spec.kitchenModel?.startsWith('tall-')&&i.item_id===key(i)+':bottom')
  .map(it=>{
   const s=it.assistant_carcass.spec,rot=it.rotation??0,p=localPoint(it,rot);
   const side=items.find(i=>i.item_id===key(it)+':left');
   const left=side?localPoint(side,rot).x-side.width/2:p.x-s.width/2;
   return {it,id:key(it),s,left,right:left+s.width,rot,front:round(p.z+it.depth/2),base:it.elevation_mm};
  });
 const origin=rows.find(r=>r.id===id);
 if(!origin)return {};
 const peers=rows.filter(q=>q!==origin&&q.rot===origin.rot&&close(q.front,origin.front)&&
   Math.min(q.base+q.s.height,origin.base+origin.s.height)>Math.max(q.base,origin.base));
 const near=side=>peers.map(q=>({...q,gap:round(side==='left'?origin.left-q.right:q.left-origin.right)}))
  .filter(q=>q.gap>=-.01&&q.gap<=150).sort((a,b)=>a.gap-b.gap)[0];
 return {origin,left:near('left'),right:near('right')};
}
export function fixingHeights(height,obstacles){
 // Shop layout proposal, not a factory drilling pattern. Avoid both faces of each shelf.
 const n=Math.max(2,Math.ceil((height-200)/500)+1),axes=[];
 for(let i=0;i<n;i++){
  const nominal=Math.round(100+i*(height-200)/(n-1));
  let found=false;
  for(let d=0;d<=125&&!found;d++)for(const y of [nominal-d,nominal+d]){
   if(y<55||y>height-55||y-(axes.at(-1)??-100)<80||obstacles.some(([a,b])=>y>=a-35&&y<=b+35))continue;
   axes.push(y);found=true;break;
  }
  if(!found)return [];
 }
 return axes;
}
export function verticalPlan(items,id,fit){
 const info=tallNeighbours(items,id),a=info.origin;
 if(!a)return null;
 const b=info[fit.side],both=fit.sku==='KB 81',opposite=fit.side==='left'?'right':'left',warnings=[];
 if(both&&!b)warnings.push('Для KB 81 нужен второй пенал на расстоянии 30 мм. На краю выберите KB 82.');
 if(b&&both&&!close(b.gap,30))warnings.push('Между пеналами '+b.gap+' мм. Установите зазор 30 мм.');
 if(b&&!both&&b.gap<30)warnings.push('Под KB 82 оставьте 30 мм. Сейчас '+b.gap+' мм.');
 if(both&&b&&close(b.gap,30)){
  const reveals=items.filter(i=>key(i)===b.id&&i.blank_axis==='front').map(i=>{
   const x=localPoint(i,b.rot).x;
   return round((fit.side==='left'?b.right-x:x-b.left)-i.width/2);
  });
  const reveal=Math.min(...reveals);
  if(reveal<20.5-.01)warnings.push('Соседний фасад «'+name(b.it)+'» · отступ '+reveal+' мм. Оставьте 20,5 мм со стороны KB 81.');
 }
 if(b&&b.s.kitchenModusFit?.side===opposite&&b.gap<60)warnings.push('В одном зазоре два профиля. Оставьте один KB 81.');
 if(both&&b&&(!close(a.base,b.base)||a.s.height!==b.s.height))warnings.push('Для общей стойки выровняйте низ и высоту пеналов.');
 const ids=both&&b?[a.id,b.id]:[a.id];
 const obstacles=items.filter(i=>ids.includes(key(i))&&i.blank_axis==='horizontal')
  .map(i=>[i.elevation_mm-a.base,i.elevation_mm-a.base+i.height]);
 const axes=fixingHeights(a.s.height,obstacles);
 if(!axes.length)warnings.push('Нет свободных осей между полками. Разметьте крепление по месту.');
 const note=(b?'Сосед «'+name(b.it)+'» · зазор '+b.gap+' мм':'Внешний край')+
   (axes.length?' · ось 20,5 мм · Ø4,2 · разметка от низа '+axes.join(' / ')+' мм · '+(both?'две стороны':'одна сторона')+' · сверить по месту':'');
 return {axes,warnings,note,item:a.it};
}

export function mountedPlan(items){
 const parts=new Map(),warnings=[],lower=[];
 const warn=(item,message)=>warnings.push({item,message});
 const put=(it,p)=>{
  const list=parts.get(it.item_id)??[];
  list.push(p);parts.set(it.item_id,list);
 };
 for(const it of items){
  const fit=it.assistant_carcass?.spec.kitchenModusFit;
  if(!fit)continue;
  for(const p of fittedParts(it,items)){
   if(p.ends){
    const rot=it.rotation??0,origin=localPoint(it,rot),x=round(origin.x+p.x);
    const y=round(it.elevation_mm+p.y),z=round(origin.z+p.z);
    const inset=k=>k.startsWith('cap')&&!models.profiles[p.sku].led?2:k.startsWith('corner')&&models.profiles[p.sku].led?26:0;
    lower.push({it,p,x,index:lower.length,lo:round(x-inset(p.ends[0])),hi:round(x+p.span+inset(p.ends[1])),
     line:[rot,y,z].join('/'),feed:fit.feed??'left',members:[name(it)]});
   }else{
    if(['KB 81','KB 82'].includes(p.sku)){
     const plan=verticalPlan(items,key(it),fit);
     if(plan){
      p.note=p.sku+' '+p.color+' · '+p.span+' мм · '+plan.note;
      for(const text of plan.warnings){warn(it,text);p.note+=' · '+text;}
     }
    }
    put(it,p);
   }
  }
 }
 const runs=[];
 for(const a of lower.sort((a,b)=>a.line.localeCompare(b.line)||a.lo-b.lo)){
  const prev=runs.at(-1),q=prev?.p,p=a.p;
  if(prev&&prev.line===a.line&&close(prev.hi,a.lo)){
   if(q.ends[1]!=='plain'||p.ends[0]!=='plain')
    warn(a.it,'На внутреннем стыке заглушка или уголок. Для цельного профиля задайте «Продолжение ряда» с обеих сторон.');
   else if(q.sku!==p.sku||q.color!==p.color||q.light!==p.light||p.light&&a.feed!==prev.feed)
    warn(a.it,'Профили на стыке различаются. Сверьте серию, отделку, подсветку и вывод провода.');
   else if(q.span+p.span<=models.profiles[p.sku].stock+.001){
    q.span=round(q.span+p.span);q.ends=[q.ends[0],p.ends[1]];
    const left=['left','both'].includes(q.mitre),right=['right','both'].includes(p.mitre);
    q.mitre=left&&right?'both':left?'left':right?'right':null;
    prev.hi=a.hi;prev.members.push(...a.members);continue;
   }else{
    prev.jointRight=true;a.jointLeft=true;
   }
  }
  runs.push(a);
 }
 for(const a of [...runs].sort((a,b)=>a.index-b.index)){
  const {it,p,members}=a;
  const notes=[];
  if(members.length>1){
   const label=s=>({plain:'прямой',capInside:'внутренняя заглушка',capOutside:'наружная заглушка',
    cornerInside:'внутренний угол',cornerOutside:'наружный угол'})[s];
   p.note=p.sku+' '+p.color+' · единый профиль '+p.span+' мм · '+members.join(' + ')+
    ' · слева '+label(p.ends[0])+' · справа '+label(p.ends[1])+' · крепления по каждому корпусу';
  }
  if(a.jointLeft||a.jointRight)notes.push('стык на границе корпуса '+[a.jointLeft?'слева':'',a.jointRight?'справа':''].filter(Boolean).join(' и '));
  if(p.light){
   notes.push(ledSchedule(p.span,1,4000,a.feed).note);
   if(p.ends.some(s=>s.startsWith('cap')))warn(it,'Припуск заглушек LED уточните по образцу до резки.');
  }
  if(notes.length)p.note+=' · '+notes.join(' · ');
  put(it,p);
 }
 return {parts,warnings,runs};
}
