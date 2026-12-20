import {factoryWork} from './modus-factory.mjs';
// Millimetres from the lower left of the leaf, looking at its front.
// +Z goes from the cabinet towards the room. Keep this numeric plan portable
// so the BAZIS station can derive it from its validated doors and hinge axes.
export function frameWorkshop(code,def,W,H,right,axes,divs=[]){
 if(def.factory)return factoryWork(code,def,W,H,right);
 const mm=n=>Math.round(n*1000)/1000;
 const mills=[],bores=[],fittings=[];
 const inward=[0,0,1],hinge=+right,face=def.hingeStile.width;
 const x=d=>right?mm(W-d):mm(d);
 const drill=(part,kind,point,axis,dia,rim=0,angle=90,reference=false)=>{
  const depth=rim?mm((rim-dia)/2/Math.tan(angle*Math.PI/360)):0;
  bores.push({part,kind,point:point.map(mm),axis,dia,rim,angle:rim?angle:0,depth,reference});
 };
 // Blum, aluminium frame preparation. The opening edge is the datum for
 // both narrow hinges. On wide stiles the original cup owns all three holes.
 for(const y of axes){
  if(!Number.isFinite(y)||y<45||H-y<45||divs.some(d=>Math.abs(y-d)<=55))
   throw Error(code+' · проверьте ось петли относительно стыка и разделителя.');
  if(def.article==='71T950A-ONS'||def.article==='71B950A'){
   const clip=def.article==='71T950A-ONS',pitch=clip?28:44;
   const rear=clip?{width:16.5,height:14,radius:0}:{width:14.1,height:35.2,radius:17.6};
   const side=clip?{offset:1.2,width:10,height:42.1,radius:5}:{offset:2,width:11.9,height:52.5,radius:3};
   mills.push({part:hinge,y:mm(y),x:x(face),dir:right?-1:1,rear,side});
   for(const sign of [-1,1])drill(hinge,'blum',[x(face-(clip?6.9:6.5)),y+sign*pitch/2,0],inward,6,clip?7:0);
  }else if(def.article==='71B3550-ONS'){
   drill(hinge,'cup',[x(23),y,0],inward,35);
   for(const sign of [-1,1])drill(hinge,'cup',[x(32.5),y+sign*22.5,0],inward,2);
  }else throw Error('Нет схемы обработки для '+code);
 }
 // Modus MZ p.61, MF pp.69 and 74. MF specifies the screw and layout.
 // Clearance and recess on MF are shop allowances for the selected heads.
 if(code==='MF 60'){
  for(const high of [false,true])for(const offset of [1.3+7.2,1.3+7.2+39,W-1.8-8]){
   const point=[x(offset),high?H:0,16.35],axis=[0,high?-1:1,0];
   drill(high?3:2,'self',point,axis,4,7,80,true);
   fittings.push({sku:'MF 60 3.5x30',point,axis});
  }
 }else{
  const cast=code.startsWith('MF 3'),narrow=face===19;
  const sku=cast?'MF 30/31/32':narrow?'СП01 MODUS':'СП MODUS';
  const span=cast?10.6:narrow?9.5:22.5;
  for(const east of [false,true])for(const high of [false,true]){
   const a=east?-1:1,b=high?-1:1;
   // Long points on offset handle stiles are inset from the visible edge.
   const X=east?W:0,Y=high?H:0,lip=east===right?def.start:def.end;
   const p=(u,v)=>[mm(X+a*(lip+u)),mm(Y+b*v),0];
   const points=[];
   for(const dist of cast?[20.5,40.5]:[narrow?26:42.5]){
    const left=p(span,dist),bottom=p(dist,span);
    points.push(left,bottom);
    drill(+east,'corner',left,inward,4.5,8,90,cast);
    drill(high?3:2,'corner',bottom,inward,4.5,8,90,cast);
   }
   fittings.push({sku,point:p(0,0),a,b,span,points});
  }
 }
 // Modus MZS p.67. The locating spigot is straight, not countersunk.
 for(const [i,d] of divs.entries()){
  const z=def.depth-19.5+13.3-7;
  for(const east of [false,true]){
   const side=east?W-face:face,a=east?-1:1;
   drill(+east,'rivet',[side,d+3.65,z],[-a,0,0],6,7.5);
   drill(+east,'peg',[side,d-6.35,z],[-a,0,0],5);
   for(const u of [17.5,26])drill(4+i,'rail',[side+a*u,d-9.65,z],[0,1,0],5.8,8);
  }
 }
 return {mills,bores,fittings};
}
