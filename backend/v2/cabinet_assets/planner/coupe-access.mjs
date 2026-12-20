// Distances from the inside of the left side panel. A door cannot pass a
// neighbour on its own track, even when both doors can pass the other track.
import {msCabinetPlan} from './modus-ms161.mjs';
import {sectionOf,levelOf} from './wardrobe-layout.mjs';
import {localPoint} from './blank-bindings.mjs';
import {planFittings} from './wardrobe-fittings.mjs';
import {drawerKit} from './workshop-drawer-kits.mjs';

export const safeGap=5;
const eps=.00001;
export const mmLabel=x=>Number(x.toFixed(2)).toLocaleString('ru-RU',{useGrouping:false})+' мм';

export function accessWindows(plan,limits){
 const {B,W,leaves}=plan;
 const lanes=[0,1].map(lane=>leaves.map((l,i)=>({...l,i})).filter(l=>l.lane===lane));
 const stops=leaves.map(({x},i)=>{
   const [left,right]=limits?.[i]??[];
   return {min:Math.max(0,x-(left??B)),max:Math.min(B-W,x+(right??B))};
 });
 // For a fixed number of doors on each side, greedy packing gives the
 // largest attainable interval. Interpolation from home preserves order.
 const choices=lanes.map(lane=>Array.from({length:lane.length+1},(_,split)=>{
   let lo=0,hi=B;const pose=[];
   for(let j=0;j<split;j++){
     const {i}=lane[j];const x=Math.max(lo,stops[i].min);
     if(x>stops[i].max+eps)return null;
     pose.push([i,x]);lo=x+W;
   }
   for(let j=lane.length-1;j>=split;j--){
     const {i}=lane[j];const x=Math.min(hi-W,stops[i].max);
     if(x<stops[i].min-eps)return null;
     pose.push([i,x]);hi=x;
   }
   return {lo,hi,pose};
 }).filter(Boolean));
 const result=[];
 for(const a of choices[0])for(const b of choices[1]){
   const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
   if(hi-lo<eps)continue;
   const shift=leaves.map(()=>0);
   for(const [i,x] of [...a.pose,...b.pose])shift[i]=x-leaves[i].x;
   result.push({lo,hi,shift,cost:shift.reduce((sum,x)=>sum+Math.abs(x),0)});
 }
 return result;
}

export function bestAccess(plan,windows,left,right){
 let best;
 for(const win of windows){
   const a=win.lo>eps?left-win.lo:Infinity;
   const b=win.hi<plan.B-eps?win.hi-right:Infinity;
   const gap=Math.min(a,b);
   if(best&&(gap<best.gap-eps||Math.abs(gap-best.gap)<eps&&win.cost>=best.cost))continue;
   best={...win,a,b,gap};
 }
 const closed=plan.leaves.map(()=>0);
 if(!best)best={lo:0,hi:0,a:-Infinity,b:-Infinity,gap:-Infinity,shift:closed};
 const contacts=plan.leaves.flatMap(({x,lane},i)=>{
   const lo=Math.max(left,x+best.shift[i]),hi=Math.min(right,x+best.shift[i]+plan.W);
   return hi>=lo-eps?[{i,lane,lo,hi}]:[];
 });
 const status=contacts.length?'error':best.gap<safeGap-eps?'warning':'ok';
 return {...best,left,right,status,contacts};
}

export function accessText(row){
 const {a,b,gap,status,label,contacts}=row;
 if(status==='error'){
   if(!Number.isFinite(gap))return label+' · двери не освобождают проход.';
   const sides=[['слева',a],['справа',b]].filter(([,n])=>n<eps).map(([name,n])=>
     name+(n<-eps?' на '+mmLabel(-n):' без зазора'));
   const which=[...new Set(contacts.map(c=>c.i+1))];
   return label+' · упор в '+(which.length===1?'дверь ':'двери ')+which.join(', ')+' · '+sides.join(', ')+'.';
 }
 return label+' · '+(status==='warning'?'малый зазор ':'запас ')+mmLabel(gap)+'.';
}

export function coupeReport(spec,items,fittings){
 if(!spec?.coupeMS161)return [];
 const plan=msCabinetPlan(spec),windows=accessWindows(plan,spec.coupeMS161.travel);
 const top=items.find(it=>it.item_id.endsWith(':top'));
 if(!top)throw Error('Для проверки хода дверей MS 161 требуется крыша шкафа.');
 const rotation=top.rotation??0,origin=localPoint(top,rotation),rows=[];
 const grouped=new Map();
 for(const it of items){
   const key=/:drawer-(\d+-\d+)-(?:face|side-left|side-right|front|rear|bottom)$/.exec(it.item_id)?.[1];
   if(!key)continue;
   const pos=localPoint(it,rotation);
   const c=pos.x-origin.x+plan.B/2;
   const piece={lo:c-it.width/2,hi:c+it.width/2,z:pos.z+it.depth/2-origin.z};
   if(!grouped.has(key))grouped.set(key,[]);
   grouped.get(key).push(piece);
   if(it.drawer_kit){
     // Internal metal drawers have no separate wooden front. Include the
     // runners' moving sides and front holders seen in the assembly mesh.
     const {system,depth,height}=it.drawer_kit;
     const bottom=drawerKit(system,depth,height).kit?.boards?.bottom;
     if(!bottom)throw Error('Для проверки купе нужна геометрия бокса '+system+'.');
     const span=it.width+bottom.deduction;
     const half=Math.max(it.width/2+(system==='legrabox-inner-c'?12.8:10),
       span/2-(system.startsWith('aq-inner-')?7.75:17.5));
     grouped.get(key).push({lo:c-half,hi:c+half,z:pos.z-origin.z-bottom.z-it.depth/2});
   }
 }
 for(const [slot,bank] of (spec.drawerBanks??[]).entries()){
   if(!bank)continue;
   for(let j=0;j<bank.faces.length;j++){
     const key=slot+'-'+j,parts=grouped.get(key);
     if(!parts?.length)throw Error('Не найдены детали шуфляды '+(j+1)+' · секция '+(sectionOf(slot)+1)+'.');
     const left=Math.min(...parts.map(p=>p.lo)),right=Math.max(...parts.map(p=>p.hi));
     const fit=bestAccess(plan,windows,left,right);
     let travel=Infinity;
     for(const c of fit.contacts)for(const p of parts){
       if(p.hi<c.lo-eps||p.lo>c.hi+eps)continue;
       // Rear face of the actual 34 mm upright on the two MS 310 tracks.
       travel=Math.min(travel,Math.max(0,top.depth/2-80+3.35+c.lane*39.1-p.z));
     }
     rows.push({...fit,key,slot,index:j,section:sectionOf(slot),travel,
       label:'Секция '+(sectionOf(slot)+1)+' · ниша '+(levelOf(slot)+1)+' · шуфляда '+(j+1)});
   }
 }
 for(const f of fittings??planFittings(spec)){
   if(['rods','doors'].includes(f.p.category))continue;
   const fit=bestAccess(plan,windows,f.box[0][0]+plan.B/2,f.box[1][0]+plan.B/2);
   rows.push({...fit,key:f.id,section:f.section,label:'Секция '+(f.section+1)+' · '+f.p.name});
 }
 return rows;
}

export function groupAccess(parts){
 const spec=parts.find(it=>it.assistant_carcass?.spec?.coupeMS161)?.assistant_carcass.spec;
 return coupeReport(spec,parts);
}

export function requireCoupeAccess(items){
 const groups=new Map();
 for(const it of items){
   const c=it.assistant_carcass;
   if(!c?.spec?.coupeMS161)continue;
   if(!groups.has(c.group_id))groups.set(c.group_id,[]);
   groups.get(c.group_id).push(it);
 }
 for(const parts of groups.values()){
   const hit=groupAccess(parts).find(row=>row.status==='error');
   if(hit)throw Error((parts[0].assistant_carcass.name||'Шкаф-купе')+' · '+accessText(hit)+' Измените компоновку.');
 }
}
globalThis.MF_COUPE_ACCESS={requireCoupeAccess};
