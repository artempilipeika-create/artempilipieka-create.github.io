// Plan coordinates measured along the two walls. Positive rotation opens towards the aisle.
export const rect=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]];
const turn=(points,[x,z],degrees)=>{
 const a=degrees*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
 return points.map(([u,v])=>[x+(u-x)*c+(v-z)*s,z+(v-z)*c-(u-x)*s]);
};
export function intersects(p,q){
 for(const poly of [p,q])for(let i=0;i<poly.length;i++){
  const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length],axis=([a,b])=>(a-x)*(z-v)+(b-z)*(u-x);
  const a=p.map(axis),b=q.map(axis),eps=Math.hypot(u-x,v-z)*1e-6;
  if(Math.max(...a)<=Math.min(...b)+eps||Math.max(...b)<=Math.min(...a)+eps)return false;
 }
 return true;
}
export function pose(plan,angle,fold){
 const {params:{a,b,hand},f}=plan,flip=hand==='b',u=flip?b:a,v=flip?a:b,pivot=[u-1.5,f+18],joint=[f+19,f+19];
 const main=turn(rect(f+19,f,u-1.5,f+18),pivot,angle);
 const other=turn(turn(rect(f,f+19,f+18,v-2),joint,fold),pivot,angle);
 const blocks=[['корпус А',rect(0,0,u,f)],['корпус Б',rect(0,f,f,v)],['сосед А',rect(u+1.5,0,u+600,f+18)],['сосед Б',rect(0,v+1.5,f+18,v+600)]];
 const clashes=blocks.filter(([,q])=>intersects(main,q)||intersects(other,q)).map(([k])=>k);
 if(intersects(main,other))clashes.push('створки');
 const mirror=poly=>flip?poly.map(([x,z])=>[z,x]):poly;
 return {main:mirror(main),other:mirror(other),hinges:mirror([pivot,...turn([joint],pivot,angle)]),clashes,angle,fold};
}
// A 155 degree hinge does not mean 155 degrees of available travel next to another cabinet.
export function neighbourPull(plan,dimensions){
 if(!dimensions)return null;
 const {offset,width,projection}=dimensions;
 const {hand,a,b}=plan.params,from=(hand==='a'?a:b)+offset,front=plan.f+18;
 if(![offset,width,projection].every(Number.isFinite)||offset-width/2<1.5||offset+width/2>598.5||width<1||projection<1||projection>130)
  throw Error('Ручка должна помещаться на соседнем фасаде 597 мм. Выступ от 1 до 130 мм.');
 const points=rect(from-width/2,front,from+width/2,front+projection);
 return hand==='a'?points:points.map(([x,z])=>[z,x]);
}
export function travel(plan,pull=null){
 const collision=p=>p.clashes.length||pull&&(intersects(p.main,pull)||intersects(p.other,pull));
 for(let fold=0;fold<=60;fold+=.25)if(collision(pose(plan,0,fold)))return 0;
 for(let angle=.25;angle<=155;angle+=.25)if(collision(pose(plan,angle,60)))return Math.max(0,Math.floor(angle)-5);
 return 150;
}
export function atProgress(plan,limit,t){
 const k=Math.max(0,Math.min(1,t));
 return pose(plan,limit*Math.max(0,(k-.32)/.68),60*Math.min(1,k/.32));
}
