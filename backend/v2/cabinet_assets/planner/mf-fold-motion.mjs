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
export function travel(plan){
 for(let fold=0;fold<=60;fold+=.25)if(pose(plan,0,fold).clashes.length)return 0;
 for(let angle=.25;angle<=155;angle+=.25)if(pose(plan,angle,60).clashes.length)return Math.max(0,Math.floor(angle)-5);
 return 150;
}
export function atProgress(plan,limit,t){
 const k=Math.max(0,Math.min(1,t));
 return pose(plan,limit*Math.max(0,(k-.32)/.68),60*Math.min(1,k/.32));
}
