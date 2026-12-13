import catalogue from './workshop-drawer-kits.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';

export const metalDrawerSystems=catalogue;
const matches=([lo,hi],value)=>value>lo&&value<=hi;

export function drawerKit(system,depth,height){
 const product=catalogue[system],size=product?.sizes.find(row=>matches(row.range,height));
 return {product,size,kit:size?.kits.find(kit=>matches(kit.range,depth))};
}

export function fitMetalDrawer(system,{clearDepth,mountWidth,facadeHeight,inside}){
 const {product,size,kit}=drawerKit(system,clearDepth,facadeHeight);
 if(!product||product.inside!==inside)throw Error('Выберите '+(inside?'внутреннюю':'наружную')+' систему для этой шуфляды.');
 if(!kit||kit.missing){
  const found=kit?.missing?'Длина '+kit.length+' мм указана внешней ссылкой в БАЗИС.':'Доступная глубина '+Math.round(clearDepth)+' мм не подходит для этого комплекта.';
  throw Error(product.name+' · '+found);
 }
 if(mountWidth<kit.minWidth||facadeHeight<kit.height)throw Error(product.name+' · монтажный проём от '+kit.minWidth+' мм, высота от '+kit.height+' мм.');
 return {system,kit,size,product,clearDepth,mountWidth,facadeHeight};
}

export function nativeMetalDrawers(items,resolveMaterial){
 const rows=[],suppress=new Set();
 for(const bottom of items.filter(it=>it.drawer_kit)){
  const install=bottom.drawer_kit,{product,size,kit}=drawerKit(install.system,install.depth,install.height);
  const bone=kit?.boards?.bottom;
  const rear=items.find(it=>it.item_id===bottom.item_id.replace(/-bottom$/,'-rear'));
  if(!bone||!rear)throw Error(bottom.name+' · пересоберите шуфляду по выбранному комплекту.');
  const floorMaterial=resolveMaterial(bottom.body_variant_id),rearMaterial=resolveMaterial(rear.body_variant_id);
  if(Number(floorMaterial?.thickness)!==16||Number(rearMaterial?.thickness)!==16)
   throw Error(bottom.name+' · выберите материал ЛДСП 16 мм для дна и задней стенки.');
  const rotation=bottom.rotation??0,p=localPoint(bottom,rotation);
  // Direct fragments keep their runner depth. Only the universal donor
  // changes its length when the cabinet depth changes.
  const source=kit.fragment??product;
  const depth=kit.fragment?source.frame[2]:install.depth;
  const centre={x:p.x-bone.x,z:p.z-bone.z-bone.d/2-depth/2};
  rows.push({
   name:product.name+' · '+kit.length+' мм · '+bottom.name,blank_item_id:bottom.item_id,
   source_file:source.source,source_sha256:source.sha,source_default:{width:source.frame[0],height:source.frame[1],depth:source.frame[2]},
   target:{width:bottom.width+bone.deduction,height:kit.fragment?source.frame[1]:size.nativeHeight,depth},
   position:{...worldPoint(centre,rotation),y:bottom.elevation_mm-bone.y},rotation,elastic_resize:true,
   ...(kit.fragment?{runner_article:kit.hardware[0].article}:{}),
   material_assignments:{body:floorMaterial,drawer:floorMaterial},metal_drawer_materials:{bottom:floorMaterial,rear:rearMaterial},
   production_note:[bottom.production_note,rear.production_note].filter(Boolean).join('\n')
  });
  suppress.add(bottom.item_id);suppress.add(rear.item_id);
 }
 return {rows,suppress};
}
