import {hettichDrawers} from './hettich-drawers.mjs';
import standard from './workshop-drawer-kits.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';

import movento from './blum-movento.json' with {type:'json'};

import {blumBoxes} from './blum-boxes.mjs';
const catalogue={...standard,...movento,...hettichDrawers,...blumBoxes};
export const metalDrawerSystems=catalogue;
const matches=([lo,hi],value)=>value>lo&&value<=hi;

export function drawerKit(system,depth,height){
 const product=catalogue[system],size=product?.sizes.find(row=>matches(row.range,height));
 return {product,size,kit:size?.kits.find(kit=>matches(kit.range,depth))};
}

// The internal metal front, sides and guides belong to the native kit.
// Recover their mounted envelope from the same datums used for export.
export function metalTravel(floor){
 const {system,depth,height}=floor.drawer_kit;
 const {product,kit}=drawerKit(system,depth,height);
 if(!product?.inside||!kit?.boards)return null;
 const panel=kit.boards.bottom,p=localPoint(floor,floor.rotation);
 const low=floor.elevation_mm-panel.y,front=p.z-panel.z-panel.d/2;
 return {x:p.x-panel.x,width:floor.width+panel.deduction,low,high:low+kit.height,
  front,length:kit.length,axis:low+(kit.fragment?.railY??22.5)};
}

// The original BAZIS templates switch kits on an open lower bound. Keep
// their front datum fixed and reduce only the depth fed to the template.
export function fitMetalDrawer(system,{clearDepth,mountWidth,facadeHeight,inside,guideLength,boxHeight}){
 const availableDepth=clearDepth,selector=boxHeight??facadeHeight;
 const {product,size}=drawerKit(system,clearDepth,selector);
 if(boxHeight!=null&&(!['slimbox','slimbox-push'].includes(system)||size?.nativeHeight!==boxHeight))
  throw Error('Выберите высоту борта из серии Slimbox Evolution.');
 const variants=size?.kits.filter(k=>!k.missing)??[];
 if(guideLength!=null){
  const wanted=variants.find(k=>k.length===guideLength);
  if(!wanted)throw Error('Для этого короба нет направляющей '+guideLength+' мм. Выберите другую длину или «Авто».');
  const minimum=Math.floor(wanted.range[0])+1;
  if(clearDepth<=wanted.range[0])throw Error(product.name+' · для направляющей '+guideLength+' мм не хватает '+
   Math.ceil(minimum-clearDepth)+' мм глубины. Выберите более короткую или верните «Авто».');
  clearDepth=Math.min(clearDepth,minimum);
 }else if(variants.length){
  clearDepth=Math.min(clearDepth,Math.max(...variants.map(k=>k.range[1])));
 }
 const {kit}=drawerKit(system,clearDepth,selector);
 if(!product||product.inside!==inside)throw Error('Выберите '+(inside?'внутреннюю':'наружную')+' систему для этой шуфляды.');
 if(!kit&&size&&Number.isFinite(clearDepth)){
  const minimum=Math.min(...size.kits.map(row=>row.range[0]))+1;
  if(clearDepth<minimum)throw Error(product.name+' · для самой короткой направляющей нужна полезная глубина от '+minimum+
    ' мм. Не хватает '+Math.ceil(minimum-clearDepth)+' мм. Увеличьте глубину корпуса или уменьшите отступ задней стенки.');
 }
 if(!kit||kit.missing){
  const found=kit?.missing?'Длина '+kit.length+' мм указана внешней ссылкой в БАЗИС.':'Доступная глубина '+Math.round(clearDepth)+' мм не подходит для этого комплекта.';
  throw Error(product.name+' · '+found);
 }
 if(product.glass&&kit.minWidth===kit.maxWidth&&mountWidth!==kit.minWidth)
  throw Error(product.name+' · для стекла ZE7W482G нужен проём ровно '+kit.minWidth+' мм.');
 if((product.box||product.stock===18)&&(!Number.isInteger(mountWidth)||mountWidth<kit.minWidth||mountWidth>kit.maxWidth))
  throw Error(product.name+' · для короба Martin Forest нужен проём от '+kit.minWidth+' до '+kit.maxWidth+' мм с шагом 1 мм.');
 if(product.shelf&&mountWidth>kit.maxWidth)throw Error(product.name+' · для выдвижной полки нужен проём '+kit.minWidth+'–'+kit.maxWidth+' мм.');
 if(mountWidth<kit.minWidth||facadeHeight<kit.height){
  const needs=[];
  if(mountWidth<kit.minWidth)needs.push('по ширине '+Math.ceil(kit.minWidth-mountWidth)+' мм');
  if(facadeHeight<kit.height)needs.push('по высоте '+Math.ceil(kit.height-facadeHeight)+' мм');
  throw Error(product.name+' · монтажный проём от '+kit.minWidth+' мм, высота от '+kit.height+' мм. Не хватает '+needs.join(', ')+'. Увеличьте проём или выберите другую систему.');
 }
 return {system,kit,size,product,clearDepth,availableDepth,mountWidth,facadeHeight:selector};
}

// Depth is measured from the runner datum to the usable face of the back.
// A full-length guide never follows the overall depth of the cabinet.
export function drawerLengthLabel(fit){
 const {kit,system,availableDepth:clearDepth=fit.clearDepth,size}=fit;
 const article=kit.pilots?[...new Set(kit.hardware.flatMap((p,i)=>i?p.also??[]:[p.article.split(/\s/)[0]]))].join(' / '):system.startsWith('blum-')?kit.hardware[0].article:kit.fragment?.original?kit.hardware.slice(0,2).map(h=>h.article).join(' / '):(kit.hardware.find(row=>/^75[03]\./.test(row.article))??kit.hardware.find(row=>row.unit==='set'))?.article?.split(/\s/)[0];
 const label=kit.length+' мм'+(article?' · арт. '+article:'');
 if(system!=='legrabox-c'&&system!=='legrabox-inner-c'&&system!=='legrabox-inner-m'&&!system.startsWith('aq-inner-'))return label;
 const next=size.kits.find(k=>k.length===550);
 const missing=next.range[0]+1-clearDepth;
 return label+' · полезная глубина '+Number(clearDepth.toFixed(1))+' мм'+
  (kit.length<550&&missing>0?' · для 550 мм добавьте '+Math.ceil(missing)+' мм глубины':'');
}

// The width joints span the bottom minus two 50 mm end margins.
// Keep the original kit immutable when calculating a cabinet-specific bill.
export function kitPartCount(fit,part,span){
 const {kit,system}=fit;
 if(part.wideExtra)return part.quantity+(span-kit.boards.bottom.deduction>600?part.wideExtra:0);
 if(!system.startsWith('ht-')||!kit.boards['side-left']||!['79462','9047644','8*35-РБ'].includes(part.article))return part.quantity;
 const width=span-kit.boards.bottom.deduction;
 let count=part.quantity+2*Math.max(0,Math.ceil((width-600)/500));
 if(width>=600&&(width-600)%500===0&&system.endsWith('-i'))count+=system==='ht-q25hd-i'?2:1;
 return count+(part.article==='8*35-РБ'?2:0);
}
export function nativeMetalDrawers(items,resolveMaterial){
 const rows=[],suppress=new Set();
 for(const bottom of items.filter(it=>it.drawer_kit)){
  const install=bottom.drawer_kit,{product,size,kit}=drawerKit(install.system,install.depth,install.height);
  const bone=kit?.boards?.bottom;
  const rear=items.find(it=>it.item_id===bottom.item_id.replace(/-bottom$/,product.shelf?'-front':'-rear'));
  if(product.shelf&&(!bone||bottom.width+bone.deduction<kit.minWidth||bottom.width+bone.deduction>kit.maxWidth||
     !rear||rear.width!==bottom.width+bone.deduction-kit.boards.front.deduction))
   throw Error('Проверьте ширину полки и передней планки Hettich.');
  if(!bone||!rear)throw Error(bottom.name+' · пересоберите шуфляду по выбранному комплекту.');
  const floorMaterial=resolveMaterial(bottom.body_variant_id),rearMaterial=resolveMaterial(rear.body_variant_id);
  const thin=install.system.startsWith('av-77');
  if(thin&&(Number(floorMaterial?.thickness)!==8||Number(rearMaterial?.thickness)!==16))
   throw Error(bottom.name+' · для H77 выберите дно 8 мм и заднюю стенку 16 мм.');
  const stock=product.stock??16;
  if(!thin&&(Number(floorMaterial?.thickness)!==stock||Number(rearMaterial?.thickness)!==stock))
   throw Error(bottom.name+' · выберите материал ЛДСП '+stock+' мм для дна и задней стенки.');
  const rotation=bottom.rotation??0,p=localPoint(bottom,rotation);
  if(product.box){
   const w=bottom.width+bone.deduction;
   if(!Number.isInteger(w)||w<kit.minWidth||w>kit.maxWidth||
      [bottom,rear].some((part,i)=>{
       const b=i?kit.boards.rear:bone;
       return part.blank_thickness_mm!==stock||part.width!==w-b.deduction||part.height!==b.h||part.depth!==b.d||
        part.blank_axis!==(i?'back':'horizontal')||part.blank_machining?.length;
      }))throw Error('Blum · размеры или обработка короба изменены. Пересоберите комплект.');
  }
  const inner=product.innerBoard&&items.find(it=>it.item_id===bottom.item_id.replace(/-bottom$/,'-front'));
  if(product.innerBoard){
   const f=kit.boards.front, opening=bottom.width+bone.deduction;
   if(!inner||inner.width!==opening-f.deduction||inner.height!==f.h||inner.depth!==16||inner.blank_thickness_mm!==16||
      inner.blank_axis!=='back'||inner.blank_edge_code!=='1111'||inner.blank_edge_thickness_mm!==1||inner.blank_machining?.length||
      inner.body_variant_id!==bottom.body_variant_id)
    throw Error('METABOX · восстановите внутреннюю панель из ЛДСП 16 мм с кромкой 1 мм по периметру.');
   suppress.add(inner.item_id);
  }
  if(product.wooden){
   const opening=bottom.width+bone.deduction;
   if(stock===18&&(!Number.isInteger(opening)||opening<kit.minWidth||opening>kit.maxWidth))
    throw Error('MOVENTO · проверьте ширину корпуса.');
   for(const [role,panel] of Object.entries(kit.boards)){
    const part=items.find(it=>it.item_id===bottom.item_id.replace(/-bottom$/,'-'+role));
    const side=role.startsWith('side-'),floor=role==='bottom';
    if(!part||part.blank_thickness_mm!==stock||part.width!==(side?stock:opening-panel.deduction)||
       part.height!==panel.h||part.depth!==panel.d||part.blank_axis!==(floor?'horizontal':side?'side':'back'))
     throw Error(bottom.name+' · изменена геометрия ящика '+product.name+'. Пересоберите комплект.');
    if(stock===18){
     const op=part.blank_machining?.[0];
     if((part.blank_machining?.length??0)!==(side?1:0)||side&&(op.kind!=='rabbet'||op.width!==9||op.depth!==2||
          op.edge!=='y0'||op.face!==(role==='side-left'?0:1))||part.blank_edge_code!==panel.edges||part.blank_edge_thickness_mm!==1)
      throw Error('MOVENTO · для этого артикула восстановите четверть 9 × 2 мм и кромку 1 мм по образцу.');
    }
    if(part.body_variant_id!==bottom.body_variant_id)
     throw Error(bottom.name+' · для всего комплекта '+product.name+' нужен один декор ЛДСП '+stock+' мм.');
    suppress.add(part.item_id);
   }
  }
  // Direct fragments keep their runner depth. Only the universal donor
  // changes its length when the cabinet depth changes.
  const source=kit.fragment??product;
  const depth=kit.fragment?source.frame[2]:Math.min(install.depth,kit.maxSourceDepth??install.depth);
  // LEGRABOX C's 10 mm service frame starts at the front. Its boards
  // extend in negative Z. The other frames end at the front instead.
  const centre={x:p.x-bone.x,z:p.z-bone.z-bone.d/2+depth/2-(source.frontZ??depth)};
  rows.push({
   ...(product.hiddenOnly||bottom.assistant_carcass?.spec?.drawerBanks?.[0]?.hidden&&bottom.item_id.endsWith(':drawer-0-2-bottom')?{hidden_drawer:true}:{}),
   name:product.name+' · '+kit.length+' мм · '+bottom.name,blank_item_id:bottom.item_id,
   source_file:source.source,source_sha256:source.sha,source_default:{width:source.frame[0],height:source.frame[1],depth:source.frame[2]},
   target:{width:bottom.width+bone.deduction,height:kit.fragment&&(stock!==18||product.box)?source.frame[1]:size.nativeHeight,depth},
   position:{...worldPoint(centre,rotation),y:bottom.elevation_mm-bone.y},rotation,elastic_resize:true,
   ...(kit.fragment&&!kit.fragment.original?{runner_article:kit.hardware[0].article.split(/\s/)[0]}:{}),
   // For an ordinary FR3D the station maps the generic back-panel slot
   // (hdf) to "Задняя стенка", preserving the descriptor's actual 16 mm.
   material_assignments:thin?{body:floorMaterial,hdf:rearMaterial}:{body:floorMaterial,drawer:floorMaterial,...(product.wooden?{front:floorMaterial}:{})},
   ...(!product.wooden&&!thin?{metal_drawer_materials:{bottom:floorMaterial,rear:rearMaterial}}:{}),
   production_note:[bottom.production_note,rear.production_note,inner?.production_note,
    inner?'METABOX · внутренняя панель '+inner.width+' × '+inner.height+' × 16 мм с кромкой 1 мм по периметру · крепления ZIF':'',product.box?
     'Blum · '+kit.hardware[0].article.split(/\s/)[0]+' · '+product.finish+' · стойки от переднего торца '+kit.pilots.join(', ')+' мм · разметка Ø2 × 10 мм · проверить пробную сборку':''].filter(Boolean).join('\n')
  });
  // Quadro YOU is mounted in its own elastic fragment. Its rail axis is
  // measured from the lower face of the box envelope, not from the floor.
  if(source.runner){
   // The workshop box and the two runners have different elastic frames.
   // Their native origins are the drawer back and the cabinet front respectively.
   const guide=source.runner,box=rows.at(-1),width=box.target.width;
   const rearZ=p.z-bone.d/2,datum=rearZ+bone.d-source.faceGap;
   const y=box.position.y;
   box.target={width:bottom.width+36,height:kit.boards['side-left'].h,depth:bone.d};
   box.position={...worldPoint({x:p.x,z:rearZ+bone.d/2},rotation),y:y+20.5};
   box.blum_board=guide.sha;
   box.production_note=[box.production_note,kit.hardware[0].article,'Образец Martin Forest · четверть 9 × 2 мм · зацепы Ø5 × 10 мм · до запуска серии проверьте сборку.',kit.spring].filter(Boolean).join('\n');
   rows.push({name:product.name+' · '+kit.length+' мм',blank_item_id:rear.item_id,blum_rail:kit.hardware[0].article,
    source_file:guide.source,source_sha256:guide.sha,source_default:{width:300,height:60,depth:10},
    target:{width,height:60,depth:10},position:{...worldPoint({x:p.x,z:datum+5},rotation),y},
    rotation,elastic_resize:true,material_assignments:box.material_assignments});
  }
  if(source.guide){
   const guide=source.guide,[width,height,depth]=guide.frame;
   const box=rows.at(-1);
   rows.push({name:'Hettich Quadro YOU · '+kit.length+' мм · '+bottom.name,blank_item_id:rear.item_id,
    source_file:guide.source,source_sha256:guide.sha,source_default:{width,height,depth},
    target:{width:box.target.width,height,depth},position:{...box.position,y:box.position.y+source.railY},
    rotation,elastic_resize:true,material_assignments:box.material_assignments});
  }
  suppress.add(bottom.item_id);suppress.add(rear.item_id);
 }
 return {rows,suppress};
}
