import kit from './kitchen-loft-hardware.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';

export const loftSpringOptions = Object.entries(kit.springs)
 .sort(([,a],[,b])=>a.mount.localeCompare(b.mount)||a.force-b.force)
 .map(([article,p])=>[article,'AKS '+p.force+' Н'+(p.mount==='short'?' · короткий':'')+' · '+article]);

export function isLoftFront(door){
 const meta=door.assistant_carcass;
 return door.blank_axis==='front'&&meta?.spec.kitchenModel==='wall-loft'&&
  /^door-(left|right)$/.test(door.item_id.slice(meta.group_id.length+1));
}

function springPlan(spec){
 const clearHeight=spec.height-2*spec.thickness;
 const article=spec.kitchenLiftArticle??(clearHeight>=kit.mounts.standard.clearHeight?'115816':'115817');
 const spring=kit.springs[article], mount=spring&&kit.mounts[spring.mount];
 return mount&&clearHeight>=mount.clearHeight&&spec.depth>=50?{article,spring,mount}:null;
}

export function loftHardwareNote(spec){
 const choice=springPlan(spec);
 return choice?'Газлифт AKS '+choice.article+' · '+choice.spring.force+' Н. Усилие сверяется по весу фасада.':
  'Для выбранного газлифта проверьте высоту проёма. Короткому AKS требуется от 185 мм в свету.';
}

export function planLoftHardware(door,items){
 if(!isLoftFront(door))return {parts:[],issue:''};
 const {group_id:id,spec}=door.assistant_carcass;
 const rotation=door.rotation??0, parts=[], prefix=id+':';
 const at=item=>localPoint(item,rotation);
 const roof=items.find(item=>item.item_id===prefix+'top');
 if(!roof||roof.rotation!==rotation)return {parts,issue:'Для петель подъёмного фасада нужна крыша.'};
 const leaf=at(door),top=at(roof), y=roof.elevation_mm,z=leaf.z-door.depth/2;
 if(z-37-4<top.z-roof.depth/2||z-37+4>top.z+roof.depth/2)
  return {parts,issue:'Крепёж верхних петель выходит за крышу.'};
 const low=Math.max(top.x-roof.width/2+28,leaf.x-door.width/2+32);
 const high=Math.min(top.x+roof.width/2-28,leaf.x+door.width/2-32);
 const margin=Math.min(106,door.width/4);
 const left=Math.max(low,leaf.x-door.width/2+margin),right=Math.min(high,leaf.x+door.width/2-margin);
 if(right-left<64)return {parts,issue:'Для двух верхних петель нужно больше места на крыше.'};
 const row=(source,role,x,host,extra)=>({
  name:role==='hinge'?'Петля PRIME · 112602':'Газлифт AKS · '+source.article,article:source.article,
  source_file:source.file,source_sha256:source.sha,kitchen_loft_hardware:role,elastic_resize:false,
  host_blank_id:host.item_id,joined_panel_id:door.item_id,rotation,position:{...worldPoint({x,z},rotation),y},...extra
 });
 for(const x of [left,right])parts.push(row(kit.hinge,'hinge',x,roof));
 const choice=springPlan(spec);
 if(!choice)return {parts,issue:loftHardwareNote(spec)};
 if(spec.shelves&&spec.shelfSetback<50)return {parts,issue:'Для газлифта нужен свободный отступ у переднего края полки 50 мм.'};
 const {article,spring,mount}=choice;
 // The paired fronts share a carcass. Each gas spring mounts to its outer side.
 const sides=spec.front.swing==='pair'?[door.item_id.slice(prefix.length+5)]:['left','right'];
 let issue='';
 for(const side of sides){
  const host=items.find(item=>item.item_id===prefix+side);
  if(!host||host.rotation!==rotation){issue='Для газлифта нужна боковина.';continue;}
  const wall=at(host),sign=side==='left'?1:-1,x=wall.x+sign*host.width/2;
  const fixedY=y-mount.fixedDrop,movingX=x+15*sign,movingY=y-mount.movingDrop;
  if(fixedY-12<host.elevation_mm||fixedY+12>host.elevation_mm+host.height||
     z-mount.setback-12<wall.z-host.depth/2||z-mount.setback+12>wall.z+host.depth/2||
     Math.abs(movingX-leaf.x)+8>door.width/2||movingY-16<door.elevation_mm){
   issue='Проверьте место для крепления газлифта в этом корпусе.';continue;
  }
  const obstruction=items.some(item=>{
   if(!item.item_id.startsWith(prefix+'shelf-')||item.blank_axis!=='horizontal')return false;
   const shelf=at(item);
   return item.elevation_mm<y-25&&item.elevation_mm+item.height>fixedY-12&&
    shelf.z+item.depth/2>z-49.5&&Math.abs(shelf.x-(x+12*sign))<item.width/2+10;
  });
  if(obstruction){issue='Для газлифта нужен свободный отступ у переднего края полки 50 мм.';continue;}
  const file=spring.file+' (установка '+(side==='left'?'слева':'справа')+').fr3d';
  parts.push(row({article,file,sha:spring[side]},'spring',x,host,{loft_side:side}));
 }
 return {parts,issue};
}

export function loftHardwarePoints(row,door){
 const at=localPoint({x:row.position.x-door.x,z:row.position.z-door.z},door.rotation);
 const y=row.position.y-door.elevation_mm;
 if(row.kitchen_loft_hardware==='hinge')return {base:[at.x,y,at.z-37],face:[at.x,y-12,at.z]};
 const spring=kit.springs[row.article],m=kit.mounts[spring.mount],sign=row.loft_side==='left'?1:-1;
 return {base:[at.x,y-m.fixedDrop,at.z-m.setback],face:[at.x+15*sign,y-m.movingDrop,at.z]};
}
