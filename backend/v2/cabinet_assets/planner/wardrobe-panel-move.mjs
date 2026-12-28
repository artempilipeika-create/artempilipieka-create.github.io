export function panelFrame(p,t){
 return {x:p.left,y:p.floor,w:p.axis==='side'?t:p.length,h:p.axis==='side'?p.length:p.axis==='back'?p.width:t,
  z:p.front,d:p.axis==='back'?t:p.width};
}
const same=(a,b)=>a.section===b.section&&a.level===b.level&&a.column===b.column&&(!Number.isInteger(a.column)||a.opening===b.opening);
const clamp=(v,max)=>Math.min(Math.max(0,v),Math.floor(max));
function axes(p,t,volume,others){
 const b=panelFrame(p,t);
 const xs=new Set([0,Math.floor(volume.width-b.w),Math.round((volume.width-b.w)/2)]);
 const ys=new Set([0,Math.floor(volume.height-b.h),Math.round((volume.height-b.h)/2)]);
 for(const q of others){
  if(q.id===p.id||!same(p,q))continue;
  const a=panelFrame(q,t);
  for(const [targets,i,j,u,v] of [[xs,a.x,a.w,b.w,volume.width],[ys,a.y,a.h,b.h,volume.height]]){
   for(const c of [i-u,i,i+j,i+j-u,i+(j-u)/2,(i-u)/2,(i+j+v-u)/2])if(c>=0&&c+u<=v&&Number.isInteger(c))targets.add(c);
  }
 }
 return {xs,ys,b};
}
export function snapPanel(p,t,volume,others,dx,dy,limit){
 const {xs,ys}=axes(p,t,volume,others);
 const adjust=(set,from,delta)=>{
   if(!delta)return 0;
   let best=limit,out=delta;
   for(const x of set){
     const n=x-from,dist=Math.abs(n-delta);
     if(n&&dist<best){best=dist;out=n;}
   }
   return out;
 };
 return {dx:adjust(xs,p.left,dx),dy:adjust(ys,p.floor,dy)};
}
export function moveOptions(p,t,volume,others,dx,dy,valid){
 const {xs,ys,b}=axes(p,t,volume,others);
 if(volume.width<b.w||volume.height<b.h)return [];
 const x=clamp(b.x+dx,volume.width-b.w),y=clamp(b.y+dy,volume.height-b.h);
 xs.add(x);ys.add(y);xs.add(b.x);ys.add(b.y);
 const choices=[];
 const blockers=others.filter(q=>same(q,p)).map(q=>panelFrame(q,t)).filter(a=>a.z<b.z+b.d&&b.z<a.z+a.d);
 for(const left of xs)for(const floor of ys){
  if(!Number.isInteger(left)||!Number.isInteger(floor)||left<0||floor<0||left+b.w>volume.width||floor+b.h>volume.height)continue;
  if(left===b.x&&floor===b.y)continue;
  if(blockers.some(a=>left<a.x+a.w&&left+b.w>a.x&&floor<a.y+a.h&&floor+b.h>a.y))continue;
  choices.push({left,floor,dx:left-b.x,dy:floor-b.y,dist:Math.hypot(left-x,floor-y)});
 }
 choices.sort((a,b)=>a.dist-b.dist);
 const out=[];
 for(const option of choices.slice(0,12)){
  if(valid(option))out.push(option);
  if(out.length>=3)break;
 }
 return out;
}
export function panelClearance(p,v,t,dx,dy,resize){
 const {x,y,w,h}=panelFrame(p,t),a=resize?x:x+dx,b=resize?y:y+dy;
 const show=(label,from,to)=>label+' '+from+(from!==to?' → '+to:'');
 return [show('Слева',x,a),show('справа',v.width-x-w,v.width-x-w-dx),
  show('снизу',y,b),show('сверху',v.height-y-h,v.height-y-h-dy)].join(' · ')+' мм';
}
