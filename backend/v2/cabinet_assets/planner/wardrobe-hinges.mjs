import {factoryWork} from './modus-factory.mjs';
import {resolveAxes} from './modus-options.mjs';
import {frameInfo} from './modus-frame.mjs';
import {frameWorkshop} from './modus-workshop.mjs';
import {upperLeaves,upperPost} from './kitchen-loft-hardware.mjs';
import {basketLayout} from './kitchen-baskets.mjs';
import {planAksPush} from './wardrobe-push-layout.mjs';
import {fixedShelfScheme,SHELF_SETBACK,BORED_PUSH_SETBACK} from './shelf-choices.mjs';
import {updateBlank} from './blanks-model.mjs';
import pushKit from './wardrobe-push-open.json' with {type:'json'};
import {requires86,specialHinge,reinforcedPlate,doorPushGap,productionFront,specialMass,blumPlates,specialApplications,hingeCatalogue,withMountingPlate,hingeProduct,installedSide,mountKey,insetDepth,middleDivider,settingFor,meetingGap,chooseHinge} from './wardrobe-hinge-layout.mjs';
import {finishedFaceSize} from './wardrobe-edge-pulls.mjs';
import {doorSide,physicalProfiles} from './wardrobe-door-layout.mjs';
import {splitAt,splitDrawer,levelOf,sectionOf,outerBankSide,returnSide} from './wardrobe-layout.mjs';
import {drawerHingeSpan,gapAxisRange,plateSpan,railSeat,spacerReachesHinge} from './wardrobe-hinge-fit.mjs';
import {hingeLoad,hingeAxes} from './wardrobe-fronts.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {dryerLayout} from './wall-dryer.mjs';
import {sinkDoorHingeOffset} from './kitchen-workshop.mjs';
import {metalTravel} from './workshop-drawer-kits.mjs';

// Prefer a usable inter-front gap for each nominal axis inside a drawer bank.
// Joint optimisation keeps all hinge centres at least 64 mm apart.
function fitAxes(ideal,lo,hi,blocked,banks,spacing=64,locks=[]){
 const allowed=y=>y>=lo&&y<=hi&&blocked.every(([a,z])=>y<=a||y>=z);
 if(!banks.some(b=>ideal.some(y=>y>=b.low&&y<=b.high))&&
    ideal.every((y,i)=>allowed(y)&&(!i||y-ideal[i-1]>=spacing)))return ideal;
 const candidates=new Set(ideal);
 for(let y=Math.ceil(lo);y<=hi;y++)candidates.add(y);
 for(const b of banks)for(const g of b.gaps){candidates.add(g.center);candidates.add(g.low);candidates.add(g.high);}
 // Fractional gap centres and narrow free intervals are valid BAZIS drilling axes.
 for(const [a,z] of blocked){candidates.add(Math.floor(a*1000)/1000);candidates.add(Math.ceil(z*1000)/1000);}
 const positions=[...candidates].filter(allowed).sort((a,b)=>a-b);
 if(!positions.length)return null;
 const outside=(hi-lo+1)**2*(ideal.length+1)*3;
 const cost=ideal.map((target,index)=>{
  if(locks[index]!=null)return y=>y===locks[index]?0:Infinity;
  const bank=banks.find(b=>target>=b.low&&target<=b.high);
  const gaps=bank?.gaps.filter(g=>positions.some(y=>y>=g.low&&y<=g.high))??[];
  return y=>{
   if(!gaps.length)return (y-target)**2;
   const gap=gaps.find(g=>y>=g.low&&y<=g.high);
   if(!gap)return outside+(y-target)**2;
   const mid=gap.center;
   return (target-mid)**2+(y-mid)**2;
  };
 });
 let costs=positions.map(cost[0]);
 const parents=[];
 for(const score of cost.slice(1)){
   let edge=0,best=-1;
   const back=[],next=[];
   for(const y of positions){
     while(edge<positions.length&&positions[edge]<=y-spacing){
       if(Number.isFinite(costs[edge])&&(best<0||costs[edge]<costs[best]))best=edge;
       edge++;
     }
     back.push(best);next.push(best<0?Infinity:costs[best]+score(y));
   }
   parents.push(back);costs=next;
 }
 let at=costs.indexOf(Math.min(...costs));
 if(!Number.isFinite(costs[at]))return null;
 const axes=[positions[at]];
 for(let i=parents.length-1;i>=0;i--){at=parents[i][at];axes.unshift(positions[at]);}
 return axes;
}

import {leafFloorGap} from './plinth-options.mjs';
function axisConstraints(door,host,items,side,shelves,count,section,fit){
 const {group_id,spec}=door.assistant_carcass;
 const sign=side==='left'?1:-1,at=p=>localPoint(p,door.rotation);
 const zero=door.elevation_mm,wall=at(host).x+sign*host.width/2,back=at(door).z-door.depth/2;
 const pivot=sign*(at(door).x-wall)-door.width/2+1.5;
 const blocked=shelves.map(([lo,hi])=>[lo-32,hi+32]);
 if(leafFloorGap(spec,door.item_id.slice(group_id.length+1))>0){
  const bottom=items.find(p=>p.item_id===group_id+':bottom');
  if(bottom)blocked.push([-door.height,bottom.elevation_mm+bottom.height-zero+32]);
 }
 if(spec.kitchenHood||spec.kitchenVent){
  for(const p of items){
   if(!p.item_id.startsWith(group_id+':'))continue;
   const k=p.item_id.slice(group_id.length+1);
   if(!/^(?:hood-|vent-|shelf-vent-|top$)/.test(k))continue;
   const c=at(p),near=Math.abs(c.x-wall)-p.width/2;
   if(near>Math.max(45,fit.armSpan?.[0]??0)||c.z+p.depth/2<back-85)continue;
   blocked.push([p.elevation_mm-zero-32,p.elevation_mm+p.height-zero+32]);
  }
 }
 if(spec.kitchenDryer&&spec.kitchenDryer.side!==side){
  // The door's zero is the bottom edge of the leaf. The fitting is referenced to the side.
  const {bands,hingeClearance}=dryerLayout(spec);
  for(const [a,b] of bands)blocked.push([host.elevation_mm-zero+a-hingeClearance,host.elevation_mm-zero+b+hingeClearance]);
 }
 if(spec.kitchenBasket?.article==='115611'){
  const bottom=items.find(it=>it.item_id===group_id+':bottom');
  if(bottom)for(const {y,p} of basketLayout(spec)){
   const [lo,hi]=p.bounds,base=bottom.elevation_mm-zero+y;
   const clear=side==='left'?lo[0]:spec.width-2*spec.thickness-hi[0];
   if(clear<(fit.armSpan?.[0]??23)+1)blocked.push([base+lo[1]-32,base+hi[1]+32]);
  }
 }
 const parts=new Map(items.map(item=>[item.item_id,item])),banks=[],drawerBlocks=[],drawerGaps=[];
 let hasDrawers=false;
 function block(low,high,span,slot,drawer,part){
  if(!span)return;
  const from=low-zero-span[1],to=high-zero-span[0];
  blocked.push([from,to]);drawerBlocks.push({from,to,slot,drawer,part});
 }
 function movingPanel(p,slot,i,part){
  const edge=p.blank_edge_pull?.edge,finished=finishedFaceSize(p);
  const extra=finished.width-p.width,low=p.elevation_mm-(edge==='bottom'?finished.height-p.height:0);
  const x=at(p).x+(edge==='right'?extra/2:edge==='left'?-extra/2:0);
  const clear=sign*(x-wall)-finished.width/2,setback=back-at(p).z-p.depth/2;
  const span=drawerHingeSpan(fit,side,clear,setback,pivot,door.depth,true);
  block(low,low+finished.height,span,slot,i,part);
  return [low,low+finished.height,span];
 }
 (spec.drawerBanks??[]).forEach((bank,slot)=>{
   if(bank?.kind!=='internal'||sectionOf(slot)!==section)return;
   const split=splitAt(spec,section,levelOf(slot));
   if(splitDrawer(split,bank)&&!outerBankSide(split,slot,side))return;
   hasDrawers=true;
   const key=group_id+':drawer-'+slot+'-',spacer=parts.get(key+'spacer-'+side);
   const gaps=[];let first,last,prior;
   for(let i=0;i<bank.faces.length;i++){
     const face=parts.get(key+i+'-face'),box=parts.get(key+i+'-side-'+side);
     const floor=parts.get(key+i+'-bottom'),kit=floor?.drawer_kit&&metalTravel(floor);
     let bottom,top,faceSpan,screw;
     if(kit){
      bottom=kit.low;top=kit.high;screw=kit.axis;
      const clear=sign*(kit.x-wall)-kit.width/2;
      faceSpan=drawerHingeSpan(fit,side,clear,back-kit.front,pivot,door.depth,true);
      block(bottom,top,faceSpan,slot,i,'металлическая шуфляда');
     }else{
      if(!face||!box)throw Error('Не найдены детали шуфляды для проверки петель.');
      [bottom,top,faceSpan]=movingPanel(face,slot,i,'внутренний фасад');
      movingPanel(box,slot,i,'боковина шуфляды');
      const seat=railSeat(bank,box),mount=spacer??host;
      const clear=sign*(at(mount).x-wall)+mount.width/2;
      const setback=back-at(box).z-box.depth/2;
      screw=seat.screw;
      if(spacerReachesHinge(fit,back,back-setback)){
       block(seat.bottom,seat.top,drawerHingeSpan(fit,side,clear,setback,pivot,door.depth,false),slot,i,'направляющая');
      }
     }
     if(last!==undefined){
      const gap=gapAxisRange(fit,side,last-zero,bottom-zero);
      // When both faces clear the arm across their entire stroke, a
      // narrow reveal still provides a valid centre for the hinge axis.
      // Rail fasteners and panels remain in the independent blocked list.
      if(!prior&&!faceSpan&&gap.low>gap.high&&bottom-last>=2){
       gap.low=last-zero+1;gap.high=bottom-zero-1;
      }
      if(gap.low<=gap.high)gaps.push(gap);
      const actual=bottom-last;
      const required=Math.max(actual+gap.low-gap.high,(faceSpan?.[1]??0)-(prior?.[0]??0));
      drawerGaps.push({actual,required,slot,at:gap.center,index:i});
     }
     first??=bottom;last=top;prior=faceSpan;
     if(spacer&&spacerReachesHinge(fit,back,at(spacer).z+spacer.depth/2)){
       // The rail may bridge the mouth of a spacer cut. Its first fixing,
       // 37 mm behind the leading edge, still needs solid board around it.
       const [low,high]=plateSpan(fit,side);
       block(screw-5,screw+5,[low-2,high+2],slot,i,'крепление направляющей');
     }
   }
   // The internal fronts stop 30 mm below their shelf. A nominal axis in
   // this reveal still belongs to the bank, like the axes checked in
   // buildCarcass. Prefer a free gap before moving it past the shelf.
   const support=bank.layout&&spacer&&!bank.faces.some(f=>f.system)?spacer:null;
   if(!returnSide(bank,side)&&gaps.length)banks.push({low:(support?.elevation_mm??first)-zero,
     high:(support?support.elevation_mm+support.height:last)-zero,gaps});
 });
 const sinkOffset=sinkDoorHingeOffset(spec),offset=sinkOffset??spec.front.offset,step=(door.height-2*offset)/(count-1);
 const ideal=Array.from({length:count},(_,i)=>(sinkOffset||spec.kitchenKB||spec.facadeGaps)&&i===count-1?door.height-offset:Math.round(offset+i*step));
 // Keep the entire pocket and bolt heads clear of each other at both ends.
 // Last fixing centre + recess radius + half the hinge window (or cup).
 const def=frameInfo(door.blank_front_frame);
 const endClearance=!def?(fit.backGap?49:31):def.bias?54:
  def.hingeStile.width>22?65:door.blank_front_frame.startsWith('MF 3')?66:def.article==='71B950A'?57:52;
 const low=Math.max(endClearance,host.elevation_mm-zero+26),high=Math.min(door.height-endClearance,host.elevation_mm+host.height-zero-26);
 // Start with a spread that leaves room for both end offsets between
 // adjacent axes. In tight openings the measured hardware minimum still applies.
 const spacing=hasDrawers?Math.max(64,Math.floor(Math.min(step,2*offset))):64;
 const key=door.item_id.slice(group_id.length+1),locks=spec.front.hinges?.[key]?.lockedAxes??[];
 for(const [index,y] of locks.entries())if(y!=null){
  if(index>=count||!Number.isFinite(y)||y<=0||y>=door.height)
   throw Error('Петля '+(index+1)+' зафиксирована вне фасада. Уточните размер или снимите фиксацию.');
  ideal[index]=y;
 }
 return {ideal,locks,low,high,blocked,banks,drawerBlocks,drawerGaps,wall,spacing,zero,section,side,count,id:door.item_id};
}

function automaticAxes(door,items,own,opposing){
 const {group_id,spec}=door.assistant_carcass;
 const {section,side,count,zero}=own, row=[own];
 const differentBanks=spec.drawerBanks?.some(b=>b?.kind==='internal');
 // On opposite faces, independent drawer gaps can make shared drilling
 // impossible. Keep this plate out of the aligned group in that case.
 const pinned=own.locks.some(y=>y!=null);
 if(pinned||differentBanks&&opposing.length)own.blocked.push(...opposing.map(([a,b])=>[a-1,b+1]));
 else if(spec.kitchenHood?.symmetric||!spec.kitchenModel&&!spec.dresser&&!spec.desk&&['shelves','divided'].includes(spec.recipe)){
  for(const p of items){
   if(p.item_id===own.id||!p.item_id.startsWith(group_id+':door-')||p.blank_axis!=='front'||
      p.rotation!==door.rotation||p.elevation_mm!==zero||p.height!==door.height||
      !doorSide(p.item_id.slice(group_id.length+1)))continue;
   const constraints=doorHinges({...p,assistant_carcass:door.assistant_carcass},items,true);
   if(constraints?.ideal&&!constraints.locks.some(y=>y!=null)&&!(differentBanks&&constraints.opposed))row.push(constraints);
  }
 }
 // Use one deterministic solution even if we started with the opposite leaf.
 row.sort((a,b)=>b.count-a.count||(a.id<b.id?-1:1));
 const {ideal}=row[0],low=Math.max(...row.map(c=>c.low)),high=Math.min(...row.map(c=>c.high));
 const blocked=row.flatMap(c=>c.blocked),banks=row.flatMap(c=>c.banks),spacing=Math.max(...row.map(c=>c.spacing));
 let axes=fitAxes(ideal,low,high,blocked,banks,spacing,own.locks)??(spacing>64?fitAxes(ideal,low,high,blocked,banks,64,own.locks):null);
 if(axes&&axes.length>count)axes=own.ideal.map((_,i)=>axes[Math.round(i*(axes.length-1)/(count-1))]);
 // An end hinge must not jump past the midpoint towards the next nominal
 // hinge just to clear two incompatible drawer banks. Keep the aligned
 // interior axes and use the local gap at that end where possible.
 if(row.length>1&&differentBanks&&axes){
  const halfStep=(own.ideal[1]-own.ideal[0])/2;
  for(const i of [0,count-1]){
   if(Math.abs(axes[i]-own.ideal[i])<=halfStep)continue;
   const local=fitAxes(own.ideal,own.low,own.high,own.blocked,own.banks,own.spacing);
   if(local&&Math.abs(local[i]-own.ideal[i])<Math.abs(axes[i]-own.ideal[i])&&
      (i===0?axes[1]-local[i]:local[i]-axes[i-1])>=own.spacing)axes[i]=local[i];
  }
 }
 // Only stagger the plate on the opposite face of a common divider.
 if(axes&&opposing.length&&!differentBanks&&!pinned){
  const avoid=[...own.blocked,...opposing.map(([a,b])=>[a-1,b+1])];
  axes=fitAxes(axes,own.low,own.high,avoid,[],own.spacing)??fitAxes(axes,own.low,own.high,avoid,[]);
 }
 if(axes){
  if(spec.kitchenDryer&&(axes[0]!==globalThis.MF_DRYER_FIT.hingeOffset||axes.at(-1)!==door.height-globalThis.MF_DRYER_FIT.hingeOffset))
    throw Error('Для петель в 130 мм от краёв фасада измените высоту шкафа или выберите другую сушку.');
  return axes;
 }
 if(row.some(c=>spec.front?.hinges?.[c.id.split(':').at(-1)]?.modusHandle?.divs))
  throw Error('Нет места для петель Blum. Измените высоту разделителя или полки.');
 const chosen=[own,...row.filter(c=>c!==own)].find(c=>c.drawerBlocks.some(b=>c.ideal.some(y=>y>b.from&&y<b.to)))??own;
 const target=chosen.locks.find(y=>y!=null&&(y<low||y>high||blocked.some(([a,b])=>y>a&&y<b)))??
  chosen.ideal.find(y=>chosen.drawerBlocks.some(b=>y>b.from&&y<b.to))??
  own.ideal.find(y=>blocked.some(([a,b])=>y>a&&y<b))??own.ideal[0];
 const index=own.ideal.reduce((best,n,i)=>Math.abs(n-target)<Math.abs(own.ideal[best]-target)?i:best,0);
 const hit=chosen.drawerBlocks.find(b=>target>b.from&&target<b.to);
 const gap=hit&&chosen.drawerGaps.filter(g=>g.slot===hit.slot&&g.required>g.actual+.001)
  .sort((a,b)=>Math.abs(a.at-target)-Math.abs(b.at-target))[0];
 const mm=n=>Number(n.toFixed(3)).toLocaleString('ru-RU')+' мм';
 const round=n=>Number(n.toFixed(3));
 const details={side:chosen.side,section:chosen.section,y:zero+target,index,x:chosen.wall};
 let message='Секция '+(chosen.section+1)+', '+(chosen.side==='left'?'левая':'правая')+' дверь. Нет свободного положения для '+chosen.count+' петель.';
 if(pinned)message+=' Проверьте зафиксированные оси петель. Координаты сохранены.';
 if(hit){
  const shift=Math.min(target-hit.from,hit.to-target);
  Object.assign(details,{slot:hit.slot,drawer:hit.drawer,part:hit.part,shift:round(shift)});
  message+=' Ось '+mm(details.y)+' от пола. Шуфляда '+(hit.drawer+1)+' · '+hit.part+'. До края запретной зоны '+mm(shift)+'.';
  if(gap){
   Object.assign(details,{gap:round(gap.actual),required:round(gap.required),shortage:round(gap.required-gap.actual)});
   message+=' Между шуфлядами '+gap.index+' и '+(gap.index+1)+' зазор '+mm(gap.actual)+', при этой глубине для петли нужно '+mm(gap.required)+'. Не хватает '+mm(gap.required-gap.actual)+'.';
  }
  message+=' Проверьте другой отступ петель или заглубление блока. Наружные фасады останутся на месте.';
 }else message+=' Измените высоту полки или проверьте расположение ответных планок.';
 const error=Error(message);error.hingeConflict=details;throw error;
}

function blindHingeAxes(door,host,items,fit,side,x,z,count,offset){
 const ideal=hingeAxes(door.height,count,offset),sign=side==='left'?1:-1;
 // Native +Z points into the cabinet after installation. Keep clearance to the
 // whole fitting, including the cup flange, in either handed installation.
 const [min,max]=fit.boundsMm,clearance=sinkDoorHingeOffset(door.assistant_carcass.spec)?2.5:3;
 const x1=x-sign*min[0],x2=x-sign*max[0],below=side==='left'?-min[1]:max[1],above=side==='left'?max[1]:-min[1];
 const zero=door.elevation_mm,blocked=[],prefix=door.assistant_carcass.group_id+':';
 for(const part of items){
  if(!part.item_id.startsWith(prefix)||! /^(?:bottom$|top$|rail-|shelf-)/.test(part.item_id.slice(prefix.length)))continue;
  const at=localPoint(part,door.rotation);
  if(at.x+part.width/2<=Math.min(x1,x2)-clearance||at.x-part.width/2>=Math.max(x1,x2)+clearance||
     at.z+part.depth/2<=z-max[2]-clearance||at.z-part.depth/2>=z-min[2]+clearance)continue;
  blocked.push([part.elevation_mm-zero-above-clearance,part.elevation_mm+part.height-zero+below+clearance]);
 }
 const low=Math.max(below,host.elevation_mm-zero+below);
 const high=Math.min(ideal.at(-1),host.elevation_mm+host.height-zero-above);
 const axes=fitAxes(ideal,low,high,blocked,[]);
 if(!axes)throw Error('Для фальшпетель не хватает места между царгами и полками. Проверьте высоту углового шкафа.');
 return axes;
}

export function doorHinges(door,items,constraintsOnly=false){
 if(door.assistant_carcass?.spec?.kitchenModel==='wall-loft')return [];
 if(door.blank_axis!=='front')return [];
 const group=door.assistant_carcass;
 if(!group)return [];
 const spec=group.spec,sourceKey=door.item_id.slice(group.group_id.length+1);
 const upper=spec.surround?.upper,mezz=/^mezz-door-(?:[12]-)?(left|right)$/.exec(sourceKey);
 const cargoUpper=mezz&&upper&&spec.kitchenModel==='tall-cargo';
 const key=cargoUpper?'door-'+mezz[1]:sourceKey;
 const front=cargoUpper?{offset:70,hinges:{[key]:{article:chooseHinge('overlay',upper.push,'112595').article,push:upper.push}}}:spec.front;
 if(mezz&&upper?.frame==='Z1'&&upper.opening==='swing'){
  const side=mezz[1],host=items.find(p=>p.item_id===group.group_id+(upper.sharedSides?':':':mezz-')+side);
  if(!host)throw Error('Для рамки антресоли нужна боковая стойка.');
  const fit=withMountingPlate(hingeCatalogue['70T950A.TL'],upper.plate),angle=door.rotation,wall=localPoint(host,angle),leaf=localPoint(door,angle);
  const x=wall.x+(side==='left'?1:-1)*host.width/2,z=leaf.z-door.depth/2;
  const {count}=hingeLoad(door.width,door.height,null,'Z1');
  const offset=Math.min(90,Math.floor((door.height-64)/2));
  return hingeAxes(door.height,count,offset).map(y=>({name:'Петля Blum · '+door.name,article:fit.article,article_sku:fit.sku,finish:fit.finish,
   source_file:fit.file,source_sha256:fit.sha,wardrobe_z1_hinge:true,hinge_variant:fit.article,plate_sku:fit.plate.sku,door_side:side,host_blank_id:host.item_id,joined_panel_id:door.item_id,
   rotation:angle,position:{...worldPoint({x,z},angle),y:door.elevation_mm+y},elastic_resize:false}));
 }
 if(mezz&&upper&&!spec.kitchenModel){
  if(upper.opening==='lift')return [];
  const panel=upperLeaves(spec.width,upper).find(p=>p.key===sourceKey);
  if(!panel)throw Error('Проверьте число створок антресоли.');
  const {side,index}=panel,post=upperPost(index+Number(side==='right'),upper.leaves);
  const host=items.find(i=>i.item_id===group.group_id+(upper.sharedSides&&['left','right'].includes(post)?':':':mezz-')+post);
  if(!host||host.rotation!==door.rotation)throw Error('Не найдена опора для петли антресоли.');
  const fit=hingeCatalogue[post.startsWith('divider')?(upper.handle?'112644':'112708'):(upper.handle?'112595':'112706')];
  const angle=door.rotation,wall=localPoint(host,angle),leaf=localPoint(door,angle);
  const x=wall.x+(side==='left'?1:-1)*host.width/2,z=leaf.z-door.depth/2;
  const {count}=hingeLoad(door.width,door.height);
  const offset=Math.min(90,Math.floor((door.height-64)/2));
  if(offset<42||door.width<100||Math.abs(x-leaf.x)>door.width/2||Math.abs(z-37-wall.z)>host.depth/2-4)throw Error('Проверьте положение стойки антресоли.');
  return hingeAxes(door.height,count,offset).map(y=>({name:'Петля PRIME · '+door.name,article:fit.article,
   source_file:fit.file,source_sha256:fit.sha,door_side:side,host_blank_id:host.item_id,joined_panel_id:door.item_id,
   rotation:angle,position:{...worldPoint({x,z},angle),y:door.elevation_mm+y},elastic_resize:false}));
 }
 if(!front)return [];
 if(!doorSide(key))return [];
 const fit=hingeProduct(front,key),side=installedSide(front,key),hostKey=cargoUpper?'mezz-'+side:mountKey(spec,key);
 const host=items.find(i=>i.item_id===group.group_id+':'+hostKey);
 if(fit.kind==='blind'){
  if(host?.blank_axis!=='front'||host.rotation!==door.rotation)throw Error('Для фальшпетли нужна фальшпланка рядом с фасадом.');
  const angle=door.rotation,leaf=localPoint(door,angle),panel=localPoint(host,angle),sign=side==='left'?1:-1;
  const edge=leaf.x-sign*door.width/2,datum=panel.x+sign*host.width/2;
  const x=fit.blindPlate?datum:edge,z=panel.z-host.depth/2,plateX=x-sign*fit.plateAxis;
  if(fit.blindPlate){
   const gap=sign*(edge-datum),bore=fit.overlayBlind?-9-gap:8-gap;
   if(fit.overlayBlind&&(Math.abs(gap+14.5)>.01||host.width<86||spec.workshop?.magicCorner))
    throw Error('79B9950 требует накладной фасад на 14,5 мм и фальшпанель от 86 мм без выдвижного угла.');
   if(bore<3||bore>7||door.depth!==18||host.depth!==18||host.width<(fit.plateAxis===14?69:70))
    throw Error('Для фальшпетли Blum нужны фасад и фальшпанель 18 мм, ширина фальшпанели от 70 мм и зазор 1–5 мм.');
  }
  if(Math.abs(leaf.z-door.depth/2-z-(fit.overlayBlind?19:0))>.05||Math.abs(plateX-panel.x)>host.width/2-2)throw Error('Проверьте положение ответной планки на ФП.');
  const {count}=hingeLoad(door.width,door.height,front.massKg,null,door.assistant_carcass.spec.workshop?.cornerFinish==='vmud');
  const offset=Math.min(sinkDoorHingeOffset(spec)??spec.front.offset??90,Math.floor((door.height-64)/2));
  return blindHingeAxes(door,host,items,fit,side,x,z,count,offset).map(y=>({name:'Фальшпетля '+fit.label+' · '+fit.article,article:fit.article,blind_hinge:true,
   source_file:fit.file,source_sha256:fit.sha,door_side:side,host_blank_id:host.item_id,joined_panel_id:door.item_id,
   rotation:angle,position:{...worldPoint({x,z},angle),y:door.elevation_mm+y},elastic_resize:false}));
 }
 const end=fit.plate?.endMount;
 if(!host||host.blank_axis!==(end?'front':'side')||host.rotation!==door.rotation)throw Error('Проверьте стойку крепления выбранной двери.');
 if(end&&(host.width!==50||host.depth!==18||!hostKey.startsWith('hinge-stile-')||door.depth!==18))
  throw Error('Торцевая планка требует лицевой стойки 50 × 18 мм.');
 const angle=door.rotation,sign=side==='left'?1:-1,at=localPoint(host,angle),leaf=localPoint(door,angle);
 const x=at.x+sign*host.width/2,z=leaf.z-door.depth/2;
 const regular=!cargoUpper&&!spec.dresser&&!fit.frame&&!settingFor(front,key).special;
 const gaps=regular?spec.facadeGaps:null;
 const meeting=fit.kind==='half'?meetingGap(front,key,spec):0;
 const ownGap=regular?front.reveals?.[key]?.[side]:undefined;
 const split=ownGap!=null?2*ownGap+(meeting===4?1:0):meeting===4?Math.max(4,gaps?.between??4):gaps?.between??meeting;
 const sideGap=fit.factory==='MF 10'?2:ownGap??gaps?.side??1.5;
 const overlay=(fit.kind==='inset'?-1.5:fit.kind==='half'?(host.width-split)/2:host.width-sideGap)-(fit.relief??0);
 const outer=items.find(i=>i.item_id===group.group_id+(cargoUpper?':mezz-left':':left')),outerAt=localPoint(outer,angle);
 if(fit.reverse&&(host.width!==18||host.depth<110||hostKey.startsWith('divider-')||door.depth!==6||sideGap!==1.5||
    !['glass','mirror'].includes(door.blank_front_material)||spec.kitchenModel||spec.drawerBanks?.some(Boolean)))
  throw Error('Обратная петля ставится на наружную боковину 18 мм шкафа без ящиков, боковой зазор 1,5 мм.');
 if(fit.backGap&&!end&&(host.width!==18||fit.kind==='overlay'&&hostKey.startsWith('divider-')||fit.kind==='half'&&!hostKey.startsWith('divider-')||fit.frame!==door.blank_front_frame))throw Error('Для Modus проверьте тип петли и стойку 18 мм.');
 if(end&&Math.abs(z-at.z-10.5)>.01)throw Error('Проверьте положение лицевой стойки и зазор 1,5 мм.');
 const inset=fit.kind==='inset';
 const expectedZ=outerAt.z+outer.depth/2+(inset?-(frameInfo(fit.frame)?.hingeStile.depth??door.depth)-insetDepth(front,key):
  (fit.backGap??0)+(settingFor(front,key).push?doorPushGap:0));
 // Previously saved AQ overlay doors can carry the original 3 mm seat.
 const oldAQ=settingFor(front,key).push===true&&fit.kind!=='inset'&&Math.abs(z-expectedZ-1)<.01;
 if((Math.abs(z-expectedZ)>.01&&!oldAQ)||Math.abs(leaf.x-sign*door.width/2-(x-sign*overlay))>.01)
   throw Error('Проверьте положение фасада относительно выбранной стойки.');
 if(fit.plate?.pilots.some(([dz])=>z-dz+2>at.z+host.depth/2||z-dz-2<at.z-host.depth/2))throw Error('Крепление планки Blum выходит за глубину стойки.');
 if(!fit.plate&&(z-37+3>at.z+host.depth/2||z-37-3<at.z-host.depth/2))throw Error('Крепление петли выходит за глубину стойки.');
 if(fit.mounts&&(host.width!==18||door.depth!==18||sideGap!==(fit.sideGapMm??1.5)||Math.abs(z-at.z-host.depth/2)>.01||
     hostKey.startsWith('divider-')||cargoUpper||host.depth<110||door.width<100))
   throw Error('Для '+fit.article+' нужны наружная стойка и фасад 18 мм, боковой зазор '+String(fit.sideGapMm??1.5).replace('.',',')+' мм и полная глубина стойки.');
 const cupMargin=fit.reverse?24.5-fit.backGap-17.5:fit.cupFromHostMm+overlay-(fit.cupDiameter??35)/2;
 if(fit.glassBore&&(host.width!==18||door.depth!==6||door.blank_front_material!=='glass'||cupMargin<(inset?5.5:6)||cupMargin>7))
  throw Error('Проверьте наложение стеклянного фасада 6 мм, отступ Ø26 и толщину стойки 18 мм.');
 if(fit.maxBore&&(cupMargin<3||cupMargin>fit.maxBore))
   throw Error('Для '+fit.article+' нужен отступ чашки 3–'+fit.maxBore+' мм. Проверьте зазор и толщину стойки.');
 if((gaps||ownGap!=null)&&fit.kind==='overlay'&&sideGap!==1.5&&(cupMargin<3||cupMargin>7))
   throw Error('Боковой зазор '+sideGap+' мм не подходит для петли '+fit.article+'. Проверьте отступ чашки и толщину стойки.');
 if(!fit.frame&&fit.kind!=='overlay'&&(cupMargin<3||cupMargin>7))throw Error('Эта толщина стойки требует другой планки или присадки PRIME. Проверьте наложение фасада.');
 const center=hostKey.startsWith('divider-');
 const section=center?Number(hostKey.slice('divider-'.length))+(side==='left'?1:0):side==='left'?0:spec.sections-1;
 const opposing=[];
 let opposed=false;
 let shareGap=false;
 if(center)for(const peer of items){
  if(!peer.item_id.startsWith(group.group_id+':'))continue;
  const otherKey=peer.item_id.slice(group.group_id.length+1);
  if(!doorSide(otherKey)||installedSide(front,otherKey)===side||mountKey(spec,otherKey)!==hostKey)continue;
  const other=hingeProduct(front,otherKey);
  if((fit.plate?10:fit.fixing==='euro'?13:16)+(other.plate?10:other.fixing==='euro'?13:16)<=host.width)continue;
  const otherZ=localPoint(peer,angle).z-peer.depth/2;
  const pilots=f=>f.plate?.pilots??[[37,-16],[37,16]];
  const offsets=new Set();
  for(const [dz,dy] of pilots(fit))for(const [oz,oy] of pilots(other))
    if(Math.abs(z-dz-(otherZ-oz))<=5)offsets.add(oy-dy);
  if(!offsets.size)continue;
  if(side==='left'){
   // Reserve half the 6 mm separation on this face first. Otherwise a
   // centred pilot can consume the whole usable gap on the opposite face.
   if(offsets.has(0)&&peer.elevation_mm===door.elevation_mm)shareGap=true;
   continue;
  }
  opposed=true;
  if(constraintsOnly)break;
  for(const h of doorHinges({...peer,assistant_carcass:group},items))for(const dy of offsets){
   const y=h.position.y-door.elevation_mm+dy;opposing.push([y-5,y+5]);
  }
 }
 const obstacles=items.filter(i=>i.blank_binding?.[side+'_id']===host.item_id&&i.item_id.startsWith(group.group_id+':shelf-')&&localPoint(i,angle).z+i.depth/2>=z-76)
   .map(i=>[i.elevation_mm-door.elevation_mm,i.elevation_mm+i.height-door.elevation_mm]);
 const roof=items.find(p=>p.item_id===group.group_id+':top');
 if(spec.surround?.upper?.sharedFront){
  for(const panel of items){
   if(!panel.item_id.startsWith(group.group_id+':'))continue;
   const id=panel.item_id.slice(group.group_id.length+1);
   if(id!=='top'&&id!=='mezz-bottom'&&id!=='mezz-top'&&
      !(id.startsWith('mezz-shelf-')&&panel.blank_binding?.[side+'_id']===host.item_id))continue;
   const low=panel.elevation_mm-door.elevation_mm;
   obstacles.push([low,low+panel.height]);
  }
 }
 if(roof)for(const run of physicalProfiles(group.spec)){
   if(center?!(run.leftKey===hostKey||run.rightKey===hostKey):side==='left'?run.left!==0&&run.leftKey!=='left'&&!run.leftKey?.endsWith('spacer-left'):run.right!==group.spec.width&&run.rightKey!=='right'&&!run.rightKey?.endsWith('spacer-right'))continue;
   const top=roof.elevation_mm-group.spec.height+group.spec.thickness+run.top-door.elevation_mm;
   obstacles.push([top+(run.cutBottom-run.top),top+(run.cutTop-run.top)]);
 }
 const finished=finishedFaceSize(door),p=productionFront(front,key);
 const mass=p?Math.max(front.massKg??0,specialMass(p,finished.width,finished.height)):front.massKg;
 const handle=resolveAxes(fit.frame,door.height,settingFor(front,key).modusHandle);
 const {count}=hingeLoad(finished.width,finished.height,mass,fit.frame,false,fit.brand,handle);
 if(fit.factory){
   if(constraintsOnly)return null;
   const def=frameInfo(fit.frame),{seats}=factoryWork(fit.frame,def,door.width,door.height,side==='right');
   const horizontal=['MF 10','MF 20'].includes(fit.factory);
   return seats.map(seat=>{
    const support=items.find(p=>p.item_id===group.group_id+':'+seat.host)??
     (seat.host==='top'&&fit.factory==='MF 20'&&items.find(p=>p.item_id===group.group_id+':rail-front'));
    const y=door.elevation_mm+seat.y,room=worldPoint({x:horizontal?x+sign*(seat.offset-overlay+seat.w/2):x,z:z-def.gap},angle);
    if(!support||support.rotation!==door.rotation)throw Error(fit.frame+' · нужна опора под петлю. Проверьте крышу и дно.');
    const loc=localPoint(support,angle);
    if(horizontal){
     const pad=items.find(i=>i.item_id===support.item_id.replace(':'+seat.host,':mf-pad-'+seat.host+'-'+side));
     if(support.blank_axis!=='horizontal'||support.height!==18||support.depth<seat.depth||
        Math.abs(loc.z+support.depth/2-z+def.gap)>.05||Math.abs(localPoint(room,angle).x-loc.x)+seat.w/2>support.width/2||
        fit.factory==='MF 10'&&(!pad||pad.height!==18||pad.width!==160||pad.depth!==80)||
        y-seat.h/2<support.elevation_mm-(pad&&seat.host==='top'?18:0)||y+seat.h/2>support.elevation_mm+support.height+(pad&&seat.host==='bottom'?18:0))
      throw Error(fit.frame+' · паз скрытой петли выходит за опору. Нужна дверь на всю высоту корпуса.');
    }else if(y-30<host.elevation_mm||y+30>host.elevation_mm+host.height||
      leafFloorGap(spec,door.item_id.slice(group.group_id.length+1))>0&&items.some(p=>p.item_id===group.group_id+':bottom'&&y-30<p.elevation_mm+p.height)||
      obstacles.some(([a,b])=>seat.y>=a-30&&seat.y<=b+30))
       throw Error(fit.frame+' · окно петли пересекает полку или выходит за стойку. Ось от низа '+seat.y+' мм.');
    return {article:def.article,name:def.article,factory:fit.factory,door_side:side,host_blank_id:support.item_id,
     joined_panel_id:door.item_id,rotation:angle,position:{...room,y}};
   });
 }
 const automatic=!cargoUpper&&(front.autoHinges||front.hinges);
 const constraints=automatic&&axisConstraints(door,host,items,side,obstacles,count,section,fit);
 if(constraints&&shareGap)for(const bank of constraints.banks)for(const gap of bank.gaps)
  gap.center=Math.max(gap.low,gap.center-3);
 // Allow the paired layout to move both sets of hinges clear of the MZS fixings.
 if(constraints)for(const y of handle?.divs??[])constraints.blocked.push([y-56,y+56]);
 if(constraintsOnly)return constraints&&{...constraints,opposed};
 const axes=cargoUpper?hingeAxes(door.height,count,front.offset):
  automatic?automaticAxes(door,items,constraints,opposing):hingeAxes(door.height,count,front.offset,obstacles);
 const def=frameInfo(door.blank_front_frame);
 if(def)frameWorkshop(door.blank_front_frame,def,door.width,door.height,side==='right',axes,handle?.divs);
 const [plateLow,plateHigh]=fit.plate?plateSpan(fit,side):[-26,26];
 if(axes.some(y=>door.elevation_mm+y+plateLow<host.elevation_mm||door.elevation_mm+y+plateHigh>host.elevation_mm+host.height))
   throw Error('Ответная планка выходит за боковину. Проверьте высоту фасада.');
 const opening=settingFor(front,key).push;
 const native=opening&&opening!==true&&fit.pushNative?fit.pushNative:fit;
 return axes.map(y=>({
   ...(settingFor(front,key).special?{previewApplication:fit.reverse?'71B9750-inverted':fit.glassBore?fit.article:settingFor(front,key).special.kind}:{}),
   name:'Петля '+(fit.plate?'Blum ':'')+fit.series+' · '+door.name,article:fit.sku??fit.article,source_file:native.file,source_sha256:native.sha,...(fit.plate?{...(hingeCatalogue[fit.article]?.frame?{wardrobe_z1_hinge:true}:{}),hinge_variant:fit.article,plate_sku:fit.plate.sku,finish:fit.finish}:{}),
   door_side:side,host_blank_id:host.item_id,joined_panel_id:door.item_id,rotation:angle,
   position:{...worldPoint({x,z},angle),y:door.elevation_mm+y},elastic_resize:false
 }));
}

// Layout returns one axis per hinge. The native export installs the leaf fitting
// and its cabinet plate from two independently pinned workshop files.
export function foldingAxes(door,items,axes=doorHinges(door,items)){
 const group=door.assistant_carcass;
 if(!group)return [];
 const key=door.item_id.slice(group.group_id.length+1),p=productionFront(group.spec.front,key);
 if(p?.kind!=='fold')return [];
 const id=group.group_id+':fold-return-'+key,other=items.find(it=>it.item_id===id);
 const angle=door.rotation,leaf=localPoint(door,angle),side=installedSide(group.spec.front,key),sign=side==='left'?1:-1;
 const x=leaf.x+sign*(door.width/2+19),z=leaf.z+10;
 if(!other||other.rotation!==angle||other.blank_axis!=='side'||other.width!==18||other.height!==door.height||other.depth!==p.returnWidth||
    other.elevation_mm!==door.elevation_mm||Math.abs(localPoint(other,angle).x+sign*9-x)>.01||
    Math.abs(localPoint(other,angle).z-other.depth/2-z)>.01)throw Error('Проверьте положение второй створки под 79T8500.');
 const fit=specialApplications.fold;
 return axes.map(axis=>({...axis,host_blank_id:id,article:fit.article,hinge_variant:fit.article,
  name:'Межфасадная петля 79T8500',source_file:fit.file,source_sha256:fit.sha,plate_sku:fit.plate,
  position:{...worldPoint({x,z},angle),y:axis.position.y},previewApplication:'fold-joint'}));
}

export function nativeDoorHinges(door,items){
 const hinges=doorHinges(door,items);
 if(!hinges.length||hinges[0].factory)return []; // Built inside the Modus frame, no loose Blum parts.
 const group=door.assistant_carcass,key=door.item_id.slice(group.group_id.length+1),v=productionFront(group.spec.front,key);
 if(v&&v.kind!=='fold'&&(door.blank_front_material!==v.material||door.depth!==v.thickness||door.blank_edge_code!=='0000'))throw Error('Проверьте материал и толщину фасада Blum.');
 return [...hinges,...foldingAxes(door,items,hinges)].flatMap(({previewApplication,...axis})=>{
  if(previewApplication&&!v)throw Error('Для специального фасада требуется подтверждённая карта присадки.');
  const fit=hingeCatalogue[axis.article];
  if(fit?.mounts){
   const source=fit.mounts[axis.door_side],sign=axis.door_side==='left'?1:-1;
   const [x,y,z]=fit.datum,[width,height,depth]=fit.bounds;
   const delta=worldPoint({x:sign*x,z},axis.rotation);
   const p=axis.position;
   return [{...axis,name:'Петля '+fit.brand+' '+fit.article+' · '+door.name,
    source_file:source.file,source_sha256:source.sha,source_default:{width,height,depth},target:{width,height,depth},
    position:{x:p.x+delta.x,y:p.y+y,z:p.z+delta.z}}];
  }
  if(!axis.plate_sku)return [axis];
  if(v?.reversePlate){
   if(axis.article!=='71B9750'||axis.plate_sku!==v.reversePlate)throw Error('Проверьте обратную установку CRISTALLO.');
   const p=blumPlates.find(q=>q.sku===v.reversePlate);
   axis.production_note='Обратная установка. Боковина Ø35 × 13 мм, ось '+String(24.5-p.faceGap).replace('.',',')+' мм от передней кромки. На фасад приклеить '+v.reversePlate+' с отступом '+(16.5+p.edgeOffset)+' мм, стекло не сверлить.';
  }else if(v?.glassArticle){
   if(axis.article!==v.glassArticle||axis.plate_sku!==(v.glassPlate??'175H3100'))throw Error('Проверьте крепление стекла.');
   axis.production_note='Стекло 6 мм · Ø26 сквозное до закалки. Установить колпачок 84.4140 и винты 605.1100.';
  }else if(v&&v.kind!=='fold'){
   const src=specialHinge(v);
   Object.assign(axis,{article:src.sku??src.article,hinge_variant:src.article+(v.kind==='mirror'?'-mirror':''),
    source_file:src.file,source_sha256:src.sha,name:'Петля Blum '+src.article+' · '+door.name});
  }
  const plate=blumPlates.find(p=>p.sku===axis.plate_sku&&p.finish===axis.finish);
  if(!plate)throw Error('Не найдена планка Blum '+axis.plate_sku);
  const source=reinforcedPlate(hingeCatalogue[axis.hinge_variant],plate.sku)??plate;
  const {wardrobe_z1_hinge,...common}=axis;
  const stop=requires86(axis.hinge_variant,axis.plate_sku);
  return [{...axis,wardrobe_blum_part:'hinge',mount_blank_id:plate.onGlass?axis.host_blank_id:axis.joined_panel_id,
    ...(stop?{name:axis.name+' · поставить ограничитель 70T3553 (86°)',production_note:'По одному ограничителю 70T3553 на каждую петлю. Открывание до 86°.'}:{})},
   {...common,name:'Ответная планка Blum '+plate.sku+' · '+door.name,article:plate.sku,
    wardrobe_blum_part:'plate',mount_blank_id:plate.onGlass?axis.joined_panel_id:axis.host_blank_id,source_file:source.file,source_sha256:source.sha}];
 });
}

// Probe the real hardware planner before placement. Only a selected bored
// host moves forward. Keep its rear edge and the attachment to its posts.
export function fitBoredPushShelves(group,panels){
 const s=group.spec;
 if(s.shelfSetback!==SHELF_SETBACK)return;
 const doors=panels.filter(p=>{
  const key=p.item_id.slice(group.group_id.length+1);
  if(p.blank_axis!=='front'||!doorSide(key))return false;
  const push=settingFor(s.front,key).push;
  return push&&push!==true&&push.mount!=='surface'&&push.support!=='side';
 });
 if(!doors.length)return;
 const extension=SHELF_SETBACK-BORED_PUSH_SETBACK;
 const hosts=new Map(),byId=new Map(panels.map(p=>[p.item_id,p]));
 const trial=panels.map(p=>{
  const b=p.blank_binding;
  if(!b||p.blank_axis!=='horizontal'||p.height!==18||!fixedShelfScheme(p)||
     !/:(shelf-.+|oven-support|micro-support|appliance-cap)$/.test(p.item_id)||
     s.depth/2-p.z-p.depth/2!==SHELF_SETBACK)return p;
  if([b.left_id,b.right_id].some(id=>{
   const post=byId.get(id);
   return !post||post.z+post.depth/2<s.depth/2-BORED_PUSH_SETBACK;
  }))return p;
  const fitted=updateBlank(p,{blank_width_mm:p.depth+extension,z:p.z+extension/2,
   blank_binding:{...b,depth_offset_mm:b.depth_offset_mm+extension/2,...(b.gola_flush?{gola_setback_mm:BORED_PUSH_SETBACK}:{})}});
  hosts.set(p.item_id,fitted);
  return fitted;
 });
 if(!hosts.size)return;
 for(const door of doors){
  const key=door.item_id.slice(group.group_id.length+1);
  const push=settingFor(s.front,key).push;
  const [body]=planAksPush({...door,assistant_carcass:group},trial,push,installedSide(s.front,key),doorHinges,{probe:true});
  if(body?.push_install==='bored'&&hosts.has(body.host_blank_id))
   Object.assign(byId.get(body.host_blank_id),hosts.get(body.host_blank_id));
 }
}

// Choose a board face that carries both adapter screws. The catch is attached
// to the back of the door at the free edge, independently of its recess.
export function doorPush(door,items){
 const group=door.assistant_carcass;
 if(!group||door.blank_axis!=='front')return [];
 const key=door.item_id.slice(group.group_id.length+1),front=group.spec.front;
 const upper=group.spec.liftFront??group.spec.surround?.upper,mezzSide=/^mezz-door-(?:[12]-)?(left|right)$/.exec(key)?.[1];
 if(upper&&mezzSide){
  if(upper.handle)return [];
  if(upper.opening==='lift'&&group.spec.kitchenModel?.startsWith('wall-'))return [];
  const setup=upper.opening==='lift'?{...upper.push,support:'bottom'}:upper.push;
  return planAksPush(door,items,setup,mezzSide,!group.spec.kitchenModel||group.spec.kitchenModel==='tall-cargo'?doorHinges:()=>[]);
 }
 if(!front||!doorSide(key)||!settingFor(front,key).push)return [];
 const setup=settingFor(front,key).push;
 if(setup!==true)return planAksPush(door,items,setup,installedSide(front,key),doorHinges);
 const angle=door.rotation,sign=installedSide(front,key)==='left'?1:-1,at=localPoint(door,angle);
 const free=at.x+sign*door.width/2,z=at.z-door.depth/2;
 const offsets=door.blank_front_frame?[pushKit.workshopReference.bodyBoreFromDoorFreeEdgeMm,14]:[pushKit.workshopReference.bodyBoreFromDoorFreeEdgeMm];
 const low=door.elevation_mm,high=low+door.height,boards=items.filter(p=>p.item_id.startsWith(group.group_id+':')&&p!==door&&p.item_id!==door.item_id);
 const candidates=[];
 for(const p of boards){
  const part=p.item_id.slice(group.group_id.length+1);
  if(p.blank_axis!=='horizontal'||p.blank_shelf&&!p.blank_shelf.startsWith('board/')||!/^((top|bottom)$|shelf-|rail-front$)/.test(part))continue;
  const c=localPoint(p,angle);
  for(const offset of offsets){
   const x=free-sign*offset;
   if(Math.abs(x-c.x)+11>p.width/2||z-15+2>c.z+p.depth/2||z-67-2<c.z-p.depth/2)continue;
   for(const direction of [1,-1]){
    const y=p.elevation_mm+(direction===1?p.height:0),contact=y+direction*16.5021;
    if(contact-10<low||contact+10>high)continue;
    if(door.blank_front_frame&&Math.min(offset,contact-low,high-contact)>15)continue;
    const a=Math.min(y,y+direction*28),b=Math.max(y,y+direction*28);
    const blocked=boards.some(other=>{
     if(other.item_id===p.item_id||a>=other.elevation_mm+other.height||b<=other.elevation_mm)return false;
     const q=localPoint(other,angle);
     return Math.abs(q.x-x)<other.width/2+11&&q.z+other.depth/2>z-83&&q.z-other.depth/2<z-3;
    });
    if(!blocked)candidates.push({p,x,y,direction,priority:Math.min(Math.abs(y-low),Math.abs(y-high))});
   }
  }
 }
 candidates.sort((a,b)=>a.priority-b.priority||a.y-b.y);
 const chosen=candidates[0];
 if(!chosen)throw Error('Для толкателя AQ нужна свободная опорная пласть у края выбранной двери.');
 const native=pushKit.surface;
 return [{name:'Толкатель AQ ONE-PUSH с адаптером · '+door.name,article:'09.0019',source_file:native.supplierFile,source_sha256:native.sha256,
  host_blank_id:chosen.p.item_id,joined_panel_id:door.item_id,wardrobe_push_mount:chosen.direction===1?'top':'bottom',
  rotation:angle,position:{...worldPoint({x:chosen.x,z},angle),y:chosen.y},elastic_resize:false}];
}
