import vitrineSystems from './vitrine-lighting.json' with {type:'json'};
import * as THREE from './vendor/three.module.js';
import {lightPlacement} from './wardrobe-lira-native.mjs';
import {panelMachiningPlan} from './panel-machining.mjs';
import {blankEdgeCode} from './furniture-core.mjs';

import lira from './wardrobe-lira-1708.json' with {type:'json'};
export const lightingSystems={...vitrineSystems,'lira-1708':lira};
// A catalogue record must explicitly name a complete compatible light system.
// Never infer a load from the finish, the rod length or the name of a holder.
export function rodLightRuns(built,include=null){
 const result=[];
 const upper=new Set(built?.upperRods??[]);
 for(const r of [...(built?.rods??[]),...(built?.fittings??[]),...upper]){
   const product=r.product??r.p,system=product?.lightSystem;
   if(!Object.hasOwn(lightingSystems,system)||!r.product&&product.category!=='rods')continue;
   const length=(r.cut??r.width)-(product.lightAllowance??0);
   if(length>0){
    const run={label:(upper.has(r)?'Антресоль · штанга AKS ':'Штанга AKS ')+(r.article??product.article)+' · секция '+(r.section+1),system,length};
    if(r.circuit)run.circuit=r.circuit;
    result.push(run);include?.(run,r,upper.has(r));
   }
 }
 return result;
}
export function lightFaces(key){
 if(/^(?:mezz-)?left$/.test(key))return [0,1];
 if(/^(?:mezz-)?right$/.test(key))return [1,0];
 if(/^mezz-(?:divider(?:-[a-z0-9-]+)?|shelf-\d+-\d+|top|bottom)$/.test(key)||
    /^trim-(?:left|right)-(?:\d+-)?(?:face|end|return)$/.test(key)||
    /^trim-(?:lower-(?:board|decor)|cap-(?:base|face|upright|strip-top|(?:board|decor)-[01]-(?:vertical|flat|upper|strip)))$/.test(key)||
    /^custom-[a-f0-9]{10}$/.test(key)||key==='loose-light')return [0,1];
 if(/^divider-\d+$|^niche-\d+-\d+(?:-\d+)?-divider$/.test(key))return [0,1];
 if(key==='top'||key==='bottom'||key.startsWith('shelf-'))return [0,1];
 return [];
}
export function canLight({key,item}){
 return lightFaces(key).length>0&&item.blank_thickness_mm>=10&&(!item.blank_shelf||item.blank_shelf.startsWith('board/'));
}
// Work in the finished panel's own length and depth. A shelf may have a setback,
// a side may run to the floor, and the two sides may have different depths.
export function lightSpans(part,parts,face){
 const p=part.item,length=p.blank_length_mm;
 if(p.blank_axis!=='side')return {range:[0,length],rooms:[]};
 const rel=q=>q.item.elevation_mm-p.elevation_mm;
 const prefix=part.key.startsWith('mezz-')?'mezz-':'';
 if(part.key.startsWith('trim-')||part.key.startsWith('custom-')||part.key==='loose-light'||part.key===prefix+(face?'left':'right'))
  return {range:[0,length],rooms:[]};
 const bottom=parts.find(q=>q.key===prefix+'bottom'),roof=parts.find(q=>q.key===prefix+'top');
 const low=bottom?Math.max(0,rel(bottom)+bottom.item.height):0;
 const high=roof?Math.min(length,rel(roof)):length;
 const bound=face===0?'left_id':'right_id';
 const shelves=parts.filter(q=>q.key.startsWith(prefix+'shelf-')&&q.item.blank_binding?.[bound]===p.item_id)
  .sort((a,b)=>rel(a)-rel(b));
 let start=low;
 const rooms=[];
 for(const q of shelves){
  if(rel(q)>start&&rel(q)<high)rooms.push({key:q.key,low:start,high:rel(q)});
  start=Math.max(start,rel(q)+q.item.height);
 }
 if(high>start)rooms.push({key:'top',low:start,high});
 return {range:[low,high],rooms};
}
export function lightingCut(part,parts,setting){
 const p=part.item,system=lightingSystems[setting.system];
 if(!system||!canLight(part)||!lightFaces(part.key).includes(setting.face))throw Error('Выберите пласть и модель подсветки для этой детали.');
 const width=system.groove_width_mm,depth=system.groove_depth_mm;
 const spans=lightSpans(part,parts,setting.face),room=spans.rooms.find(r=>r.key===setting.niche);
 if(setting.niche&&!room)throw Error('Для подсветки выберите существующую нишу.');
 const [low,high]=room?[room.low,room.high]:setting.fullPanel?[0,p.blank_length_mm]:spans.range;
 const across=p.blank_width_mm,length=p.blank_length_mm;
 const centered=setting.anchor==='center';
 const offset=centered?(across-width)/2:setting.offset;
 if(!['front','back','center'].includes(setting.anchor)||!Number.isFinite(offset)||offset<0)throw Error('Проверьте расстояние до ближнего края паза подсветки.');
 const start=low+(setting.start??0),end=length-high+(setting.end??0);
 const op={kind:'groove',edge:setting.anchor==='back'?'x0':'x1',face:setting.face,width,depth,offset,lightSystem:setting.system};
 if(start)op.start=start;
 if(end)op.end=end;
 panelMachiningPlan(op,across,length,p.blank_thickness_mm);
 return op;
}
const interval=(op,width)=>op.edge==='x1'?width-op.offset-op.width:op.offset;
export function applyLighting(parts,settings){
 for(const part of parts){
  if(!canLight(part)||!settings[part.key]?.length)continue;
  const p=part.item;
  const cuts=[...(p.blank_machining??[])];
  for(const setting of settings[part.key]){
   let op;
   try{op=lightingCut(part,parts,setting);}catch(error){throw Error(part.label+' · '+error.message);}
   const w=p.blank_width_mm,l=p.blank_length_mm,x=interval(op,w);
   if(cuts.some(c=>{
    if(!['x0','x1'].includes(c.edge)||!['rabbet','groove'].includes(c.kind)||c.face!==op.face&&c.depth+op.depth<p.blank_thickness_mm)return false;
    const other=interval({...c,offset:c.offset??0},w);
    return x<other+c.width&&x+op.width>other&&(op.start??0)<l-(c.end??0)&&(c.start??0)<l-(op.end??0);
   }))throw Error(part.label+' · паз подсветки пересекает другую выборку. Измените отступ или длину.');
   cuts.push(op);
  }
  if(cuts.length>32)throw Error(part.label+' · допустимо до 32 обработок.');
  p.blank_machining=cuts;p.blank_edge_code=blankEdgeCode(p);
 }
}

// The donor has a 17 × 8 mm seat, two 2 mm lips and a circular crown.
function liraCrown(factory,group,mount,ghost){
 const {vertical,sign,span,x,y,z,back}=mount;
 const center=96.6345,radius=Math.hypot(center+1.0573,10.5);
 const crown=u=>Math.sqrt(radius*radius-u*u)-center;
 const across=back?new THREE.Vector3(0,sign,0):new THREE.Vector3(0,0,vertical?sign:-sign);
 const outward=back?new THREE.Vector3(0,0,sign):new THREE.Vector3(vertical?sign:0,vertical?0:sign,0);
 const along=new THREE.Vector3(vertical?0:1,vertical?1:0,0);
 const basis=new THREE.Matrix4().makeBasis(across,outward,along);
 for(const [left,right,role] of [[-10.5,-8.5,'lightAluminium'],[-8.5,8.5,'liraScreen'],[8.5,10.5,'lightAluminium']]){
  const key=['lira-1708',span,left].join(':');
  const geometry=factory.acquire(key,()=>{
   const shape=new THREE.Shape();shape.moveTo(left*.001,0);shape.lineTo(right*.001,0);
   for(let i=0;i<=12;i++){const u=right+(left-right)*i/12;shape.lineTo(u*.001,crown(u)*.001);}
   shape.closePath();
   return new THREE.ExtrudeGeometry(shape,{depth:span*.001,bevelEnabled:false});
  });
  const mesh=factory.mesh(group,role,geometry,key,x,y,z,null,ghost);
  mesh.quaternion.setFromRotationMatrix(basis);
  Object.assign(mesh.userData,{visualOnly:true,wardrobeLight:'lira-1708'});
 }
}

export function panelLightMeshes(factory,group,it,ghost){
 for(const op of it.blank_machining??[]){
  if(!op.lightSystem)continue;
  const mount=lightPlacement(it,op),{vertical,sign,span,x,y,z}=mount;
  function strip(role,width,thickness,above){
   const mesh=mount.back?factory.box(group,role,span,width,thickness,x+span/2,y,z+sign*above,null,ghost,0):
    vertical?factory.box(group,role,thickness,span,width,x+sign*above,y+span/2,z,null,ghost,0):
    factory.box(group,role,span,thickness,width,x+span/2,y+sign*above,z,null,ghost,0);
   if(mesh)Object.assign(mesh.userData,{visualOnly:true,wardrobeLight:op.lightSystem});
  }
  if(op.lightSystem==='lira-1708'){
   strip('lightAluminium',17,8,-4);
   liraCrown(factory,group,mount,ghost);
  }else if(op.lightSystem==='lira-17.5x6.5'){
   strip('lightProfile',24.4,.6,.3);strip('led',14,.3,.75);
  }else strip('led',op.width,.5,-.23);
 }
}
