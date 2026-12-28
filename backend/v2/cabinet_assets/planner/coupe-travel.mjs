import {msCabinetPlan} from './modus-ms161.mjs';
import {sections} from './modus-sections.mjs';
import {accessWindows,bestAccess,accessText,mmLabel} from './coupe-access.mjs';

// All values below are local millimetres, relative to the centre of the
// cabinet's roof in plan and the bottom of the sliding opening vertically.
// Keep track positions and profile orientations identical to modus-mesh.
export function slidingLayout(top){
 const spec=top.assistant_carcass.spec,plan=msCabinetPlan(spec);
 return {top,plan,windows:accessWindows(plan,spec.coupeMS161.travel)};
}
export function fittingAccess(layout,f){
 const {plan,windows}=layout;
 const row=bestAccess(plan,windows,f.box[0][0]+plan.B/2,f.box[1][0]+plan.B/2);
 return {...row,label:'Купе',key:'fitting:'+f.id,hardwareId:f.id};
}
export function slidingNotice(target){
 if(!target)return '';
 if(target.interrupted)return ' · двери остановлены до открытия проёма';
 const passage=Math.max(0,target.hi-target.lo);
 return ' · '+accessText(target)+(passage?' Проём '+mmLabel(passage):'');
}

const extents=new Map();
function profile(sku,orientation,s){
 const key=sku+'/'+orientation;
 if(!extents.has(key)){
  const a=[],b=[];
  for(const loop of sections[sku])for(let i=0;i<loop.length;i+=2){
   const x=loop[i],y=loop[i+1];
   if(orientation==='stile'){
    const turn=['110','140','160'].includes(sku);
    a.push(turn?y:x);b.push(turn?x:y);
   }else{
    const h=orientation==='top'?s.topH:s.lowH;
    a.push(['210','220','238','225N'].includes(sku)?h-x:x);
    b.push(sku==='215N'?25.7-y:y);
   }
  }
  extents.set(key,[Math.min(...a),Math.max(...a),Math.min(...b),Math.max(...b)]);
 }
 return extents.get(key);
}
// Separate the uprights, rails, inserts and handles instead of a single solid
// across both tracks. A narrow accessory can reach the opening between stiles.
export function slidingParts(layout,shift=[]){
 const {top,plan:p}=layout,s=p.series,out=[];
 const x0=-p.B/2,z0=top.depth/2-80;
 const box=(i,name,x,y,z,w,h,d)=>{
  const left=x0+x+(shift[i]??0),rear=z0+z;
  out.push({i,name:name+(i<0?'':' · створка '+(i+1)),lo:[left,y,rear],hi:[left+w,y+h,rear+d]});
 };
 box(-1,'Верхняя направляющая купе',0,p.T-1.6,0,p.B,1.6,79.8);
 for(const z of [0,39.1,78.2])box(-1,'Верхняя направляющая купе',0,p.T-40,z,p.B,38.4,1.6);
 box(-1,'Нижняя направляющая купе',0,0,s.trackZ-11.45,p.B,2,62);
 for(const z of [s.trackZ,s.trackZ+39.1])box(-1,'Нижняя направляющая купе',0,2,z-1.6,p.B,4.1,3.2);
 for(const [i,l] of p.leaves.entries()){
  const x=l.x,z=l.lane*39.1+s.inset;
  const [a,b,c,d]=profile(s.sku,'stile',s);
  for(const left of [x+a,x+p.W-b])box(i,'Стойка MS '+s.sku,left,15,z+c,b-a,p.H,d-c);
  function rail(sku,which,y,dz){
   const [u,v,w,t]=profile(sku,which,s);
   box(i,'Профиль MS '+sku,x+s.shorten/2,15+y+(which==='top'?-v:u),z+dz+w,p.cut,v-u,t-w);
  }
  rail(s.lower,'base',0,s.slot-s.slotZ);rail(s.upper,'top',p.H,s.slot-s.slotZ);
  for(const y of l.dividers)rail(s.divider,'split',y-s.splitH/2,s.slot-s.dividerZ);
  for(const piece of l.pieces)box(i,'Вставка купе',x+piece.x,15+piece.y,z+s.slot-piece.t/2,piece.w,piece.h,piece.t);
  for(const side of [-1,1]){
   box(i,'Ролик купе',x+(side===-1?42:p.W-42)-13,6,l.lane*39.1+s.trackZ-4,26,26,8);
   if(!p.devices.some(dev=>dev.i===i&&(dev.kind==='closer'||dev.kind==='plate')&&(dev.side===side||dev.side===0)))
    box(i,'Верхний ролик купе',x+(side===-1?4:p.W-19),15+p.H,z+5,15,12,24);
  }
  for(const dev of p.devices.filter(v=>v.i===i&&v.kind==='closer')){
   const width=Math.min(160,p.W*.39),offset=dev.side===0?(p.W-width)/2:dev.side<0?20:p.W-20-width;
   box(i,'Доводчик купе',x+offset,15+p.H,z+10,width,12,14);
  }
 }
 for(const v of p.pulls)box(v.i,'Ручка '+v.sku,v.x,v.y,v.z,v.w,v.h,v.d);
 return out;
}
