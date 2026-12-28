// A shared fraction of travel, not a time estimate for physical hardware.
// Linear pairs use continuous relative translation. A pair with rotation
// is sampled at approximately 1 mm of relative arc then locally refined.
export function jointPath(actors,first){
 let limit=1,contact=null;
 const stop=(t,hit,actor,other)=>{
  if(!hit||!Number.isFinite(t)||t<0||t>1||t>limit||contact&&limit===t)return;
  limit=t;
  contact={...hit,time:t,moving:actor.label,obstacle:other?.label??hit.obstacle,
   sourceKey:actor.token,otherKey:other?.token};
 };
 for(const a of actors)stop(a.stop,a.contact,a);
 const zero=[0,0,0];
 for(let i=0;i<actors.length&&limit>0;i++)for(let j=0;j<i&&limit>0;j++){
  const a=actors[i],b=actors[j];
  if(a.translation&&b.translation){
   const relative=a.translation.map((v,k)=>v-b.translation[k]);
   const hit=first(a.initial,b.initial,relative);
   if(hit)stop(hit.time,{...hit,point:hit.point.map((v,k)=>v+b.translation[k]*hit.time)},a,b);
   continue;
  }
  // Restrict work to common vertical bands whenever both paths stay level.
  if(a.level&&b.level&&(a.low>=b.high||b.low>=a.high))continue;
  const at=t=>first(a.pose(t),b.pose(t),zero);
  const steps=Math.max(1,Math.ceil((a.pathLength+b.pathLength)*limit));
  let clear=0;
  for(let n=0;n<=steps;n++){
   const t=limit*n/steps;
   let hit=at(t);
   if(!hit){clear=t;continue;}
   let bad=t;
   while(bad-clear>1e-6){
    const mid=(clear+bad)/2,next=at(mid);
    if(next){hit=next;bad=mid;}else clear=mid;
   }
   stop(clear,hit,a,b);break;
  }
 }
 // Return plain preview values only, with no scene references or meshes.
 const moves=actors.map(({kind,key,label,start,end,box,token})=>({kind,key,label,start,end,token,...(box?{box}:{} )}));
 return {moves,contact,limit:Math.floor(limit*1000000)/1000000};
}

export const jointValue=(row,t)=>row.start+(row.end-row.start)*t;
export const jointText=(row,t)=>row.label+' · '+Number(jointValue(row,t).toFixed(1)).toLocaleString('ru-RU')+
 (row.kind==='door'||row.kind==='vento'?'°':' мм');
