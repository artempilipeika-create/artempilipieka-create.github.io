import {frameInfo,framePlan} from './modus-frame.mjs';
import {sections} from './modus-frame-sections.mjs';
import {handleFor} from './modus-handle.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';

// The pivot is on the hinge stile. The depth of a local 250 mm grip must
// never push that pivot out into the room or thicken the entire glass leaf.
export function hingeFace(leaf){
 const def=frameInfo(leaf.blank_front_frame);
 return (def?.hingeStile.depth??leaf.depth)-leaf.depth/2;
}

// Boxes in millimetres from the same lower-left datum as drawModusFrame.
// Separate the bridge and feet so the open space in a pull remains usable.
export function pullPieces(pull){
 if(!pull)return [];
 const pieces=[[0,-9.65,-1.1,80,19.3,1.1]];
 if(pull.sku==='MZR 01')pieces.push([0,-4,0,7,8,21],[73,-4,0,7,8,21],[0,-4,21,80,8,7]);
 else pieces.push([0,-4,0,80,2.15,13],[0,-4,13,80,8,2]);
 return pieces.map(([x,y,z,w,h,d])=>[pull.x+x,pull.y+y,pull.z+z,w,h,d]);
}

const ranges=new Map();
function profileRange(sku){
 if(!ranges.has(sku)){
  const loop=sections[sku][0],u=[],z=[];
  for(let i=0;i<loop.length;i+=2){u.push(loop[i]);z.push(loop[i+1]);}
  ranges.set(sku,[Math.min(...u),Math.max(...u),Math.min(...z),Math.max(...z)]);
 }
 return ranges.get(sku);
}
export function frameSolids(it){
 const {width:W,height:H,depth:D,blank_front_frame:code}=it;
 if(!frameInfo(code))return null;
 const right=installedSide(it.assistant_carcass.spec.front,it.item_id.split(':').at(-1))==='right';
 const {bars,handle,panes,rails,pull}=framePlan(code,W,H,right,null,handleFor(it));
 const solids=[];
 const box=(label,x,y,z,w,h,d)=>solids.push({label,
  lo:[x-W/2,y,z-D/2],hi:[x+w-W/2,y+h,z+d-D/2]});
 const grip='Ручка '+code,frame='Рамка '+code;
 for(const p of pullPieces(pull))box('Ручка '+pull.sku,...p);
 if(handle){
  const [l,r,back,front]=profileRange(handle.sku);
  box(grip,right?l:W-r,Math.min(handle.y,handle.y+handle.v*250),back,r-l,250,front-back);
 }
 for(const [i,p] of bars.entries()){
  const [l,r,back,front]=profileRange(p.sku);
  const title=i===(right?0:1)&&['MF 32','MF 34','MF 60'].includes(code)?grip:frame;
  if(i<2)box(title,i?W-r:l,Math.min(p.y,p.y+p.v*p.length),back,r-l,p.length,front-back);
  else box(title,Math.min(p.x,p.x+p.u*p.length),i===2?l:H-r,back,p.length,r-l,front-back);
 }
 for(const p of panes)box('Стекло '+code,p.x,p.y,p.z,p.width,p.height,4);
 for(const p of rails)box(p.sku,p.x,p.y,p.z,p.length,p.width,p.depth);
 return solids;
}
