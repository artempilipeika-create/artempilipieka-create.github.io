import {sinkPlan,sinkMeasureMessage} from './sink-drawer.mjs';
import {angleLimit,clearanceSession,drawerStroke,leafKey,slidingKey,viewingDoor} from './wardrobe-clearance.mjs';
import {doorHinges,doorPush,foldingAxes} from './wardrobe-hinges.mjs';
import {planLoftHardware} from './kitchen-loft-hardware.mjs';
import {isVento} from './vento-preview.mjs';
import {hingeProduct,settingFor,productionFront,miniHinge} from './wardrobe-hinge-layout.mjs';
import {localPoint} from './blank-bindings.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {nativeShelfSupports} from './sekura.mjs';
import {groupAccess,accessText} from './coupe-access.mjs';
import {hasRods,nativeRods} from './wardrobe-rods.mjs';
import {nativeFittings} from './wardrobe-fittings.mjs';
import {panelFeet} from './wardrobe-feet.mjs';

const mm=n=>String(Math.ceil(n*10)/10).replace('.',',')+' мм';
export function applicationError(setting,s){
 const v=setting.special;
 if(v){
  if(v.production&&!s.kitchenModel){
   try{productionFront({hinges:{check:setting}},'check');return '';}catch(error){return error.message;}
  }
  if(v.kind==='thin'&&(v.thickness<8||v.thickness>14))
   return 'EXPANDO T · толщина вне диапазона 8–14 мм на '+mm(Math.max(8-v.thickness,v.thickness-14))+'. Выберите допустимую толщину.';
  return {thin:'EXPANDO T · подтвердите материал и карту обработки тонкого фасада.',
   glass:'CRISTALLO · подтвердите стекло, клеевые площадки и схему фиксации.',
   mirror:'CRISTALLO · подтвердите покрытие зеркала и клеевые площадки.',
   fold:'Складные двери · проверьте обе створки, основную петлю и межфасадную присадку.'}[v.kind];
 }
 if(miniHinge(setting.article)){
  if(!setting.railWidth)return 'MINI · укажите ширину сплошной стойки рамки.';
  const span=setting.article==='71T0550'?s.thickness-1.5+18:35;
  if(setting.railWidth<span)return 'MINI · до габарита чашки не хватает '+mm(span-setting.railWidth)+'. Расширьте стойку до '+mm(span)+' или больше.';
 }
 return '';
}

import {sampleMessage} from './kitchen-samples.mjs';
export function hardwareReadiness(scene,entries=null){
 const items=scene.items??[],issues=[],groups=new Map();
 let mechanisms=0;
 function add(it,code,message,severity='error'){
  issues.push({code,id:code+':'+it.item_id+':'+issues.length,itemId:it.item_id,
   name:it.assistant_carcass?.name||it.name||'Модуль',message,severity});
 }
 for(const it of items){
  const id=it.assistant_carcass?.group_id;if(!id)continue;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(it);
 }
 for(const [id,parts] of groups){
  const s=parts[0].assistant_carcass.spec;
  if(s?.feet?.article==='118779'&&s.bottomFit==='none'){
   for(const post of parts.filter(p=>p.item_id.startsWith(id+':divider-'))){
    try{panelFeet(post,items,{strict:true});}
    catch(error){add(post,'divider-foot',error.message);}
   }
  }
  if(hasRods(s)||s?.fittings?.length){
   // The preview may display a catalogue envelope. A production-ready
   // status requires the actual reference fragment and mounting planes.
   try{if(hasRods(s))nativeRods(parts);}
   catch(error){add(parts[0],'rod-source',error.message);}
   try{if(s.fittings?.length)nativeFittings(parts);}
   catch(error){add(parts[0],'fitting-source',error.message);}
  }
  if(s?.coupeMS161){
   try{
    for(const row of groupAccess(parts)){
     mechanisms++;
     if(row.status==='ok')continue;
     const owner=parts.find(p=>p.item_id===id+':drawer-'+row.key+'-face')??parts[0];
     add(owner,'opening-coupe',accessText(row),row.status);
    }
   }catch(error){add(parts[0],'opening-coupe',error.message);}
  }
  if(s?.kitchenSample)add(parts[0],'application',sampleMessage(s.kitchenSample));
  if(s?.sinkDrawer){
   try{sinkPlan(s);if(!s.sinkDrawer.measured)add(parts[0],'application',sinkMeasureMessage);}
   catch(error){add(parts[0],'application',error.message);}
  }
  const upper=s.liftFront??s.surround?.upper;
  const pantographs=(s.fittings??[]).filter(isVento);
  if(pantographs.length){
   const top=parts.find(p=>p.item_id===id+':top')??parts[0];
   try{
    const angles=new Map();
    const session=clearanceSession(items,entries,scene.room,{id,degrees:key=>angles.get(key)??0,audit:true});
    for(const door of parts.filter(viewingDoor)){
     const result=session.swing(door,0,Math.min(90,angleLimit(door)));angles.set(door.item_id,result.degrees);
    }
    for(const f of pantographs){
     const {degrees,contact}=session.vento(f.id,0,90);mechanisms++;
     if(contact)add(top,'opening-vento','VENTO '+f.variant+' · в предварительной проверке на '+degrees.toFixed(1)+'° мешает '+contact.obstacle+'. Сверьте ход по паспорту.','warning');
    }
   }catch(error){add(top,'opening-vento','Проверьте ход пантографа. '+error.message,'warning');}
  }
  if(upper&&!s.kitchenModel&&!upper.frame&&!upper.openFront){
   const doors=parts.filter(p=>leafKey(p).startsWith('mezz-door-'));
   const liftAngles=new Map();
   if(doors.length!==upper.leaves)add(parts[0],'application','Проверьте количество створок антресоли.');
   for(const door of doors){
    try{
     if(upper.opening==='lift'){
      const plan=planLoftHardware(door,parts);
      if(plan.issue)throw Error(plan.issue);
      const session=clearanceSession(items,entries,scene.room,{id,degrees:key=>liftAngles.get(key)??0,audit:true});
      const angle=upper.liftAngle??90,check=session.swing(door,0,angle);
      liftAngles.set(door.item_id,check.degrees);
      if(check.contact&&check.degrees<angle-.01){
       add(door,'opening-lift','Антресоль · до '+check.degrees+'° из '+angle+'°. Мешает '+check.contact.obstacle+'. Проверьте угол и зазоры.','warning');
      }
     }else if(!doorHinges(door,parts).length)throw Error('Проверьте петли антресоли.');
     if(!upper.handle&&!doorPush(door,parts).length)throw Error('Проверьте типон антресоли.');
     mechanisms++;
    }catch(error){add(door,'application',error.message);}
   }
  }
  const leaves=parts.filter(p=>viewingDoor(p)&&p.blank_axis==='front'&&s?.front?.hinges?.[leafKey(p)]);
  if(!leaves.length||s.kitchenModel==='wall-loft')continue;
  const angles=new Map(),session=clearanceSession(items,entries,scene.room,{id,degrees:key=>angles.get(key)??0});
  let fixed=[];
  try{fixed=[...nativeCarcassJoints(parts),...nativeShelfSupports(parts)];}
  catch(e){add(parts[0],'joint-conflict',e.message);}
  for(const leaf of leaves){
   const key=leafKey(leaf),choice=settingFor(s.front,key);
   try{
    const error=applicationError(choice,s);
    if(error){add(leaf,'application',error);continue;}
    const fit=hingeProduct(s.front,key),axes=doorHinges(leaf,parts);
    if(choice.special?.production&&choice.special.kind==='fold')foldingAxes(leaf,parts,axes);
    if(!axes.length){add(leaf,'hinge-axes','Нет подтверждённых осей петель. Проверьте стойку и фасад.');continue;}
    if(fit.cupDepth&&leaf.depth<=fit.cupDepth&&!(fit.glassBore&&leaf.blank_front_material==='glass'&&leaf.depth===6)){
     add(leaf,'cup','Чашка Ø'+fit.cupDiameter+' проходит насквозь. Нужен фасад толще '+mm(fit.cupDepth)+'.');
    }
    if(fit.plate)for(const h of axes){
     const pos=localPoint(h.position,h.rotation);
     for(const [dz,dy] of fit.plate.pilots)for(const part of fixed){
      if(part.host_blank_id!==h.host_blank_id||!part.position)continue;
      const other=localPoint(part.position,h.rotation);
      const vertical=Math.abs(part.position.y-h.position.y-dy),depth=Math.abs(other.z-pos.z+dz);
      const radius=(fit.plate.pilotDiameter??2)/2;
      const r=part.joint_part==='dowel'?4+radius:part.shelf_blank_id?2.5+radius:0;
      if(r&&Math.hypot(vertical,depth)<r-.01)add(leaf,'pilot','Присадка планки '+fit.plate.sku+' пересекает крепление «'+part.name+'». Разнесите оси по высоте ещё на '+mm(Math.sqrt(r*r-depth*depth)-vertical)+'.');
     }
    }
    const limit=angleLimit(leaf),result=session.swing(leaf,0,limit);
    const degrees=Math.max(0,result.degrees);
    angles.set(leaf.item_id,Math.min(90,degrees));mechanisms++;
    if(result.contact&&degrees<limit-.1){
     const wall=session.wallAllowance(leaf,result.contact.obstacle,limit);
     const needsTravel=s.workshop?.magicCorner||s.kitchenBasket?.article==='115611'||
      s.drawerBanks?.some(bank=>bank?.kind==='internal');
     // A wall can limit the usable angle of a plain swing door. A pullout
     // needs a free path through the opening, checked again with the door in place.
     const blockedArm=fit.maxBore&&fit.kind==='half'&&wall==null;
     const blocks=blockedArm||degrees<=0||((needsTravel||wall==null)&&degrees<Math.min(90,limit)-.1);
     const msg=(leaf.blank_front_frame&&leaf.blank_front_frame!=='Z1'?result.contact.moving+' · ':'')+'Открывание до '+String(degrees).replace('.',',')+'° из '+limit+'° · '+result.contact.obstacle+'. ';
     const detail=blockedArm?'Для полного хода полунакладной петли оставьте соседнюю секцию открытой или выберите другое крепление.':
      wall>0?'Для полного угла добавьте со стороны стены '+mm(wall)+' или смените сторону открывания.':
      blocks?'Проверьте положение препятствия, ручку и сторону открывания.':'Проверьте ограничитель угла или измените сторону открывания.';
     add(leaf,'swing',msg+detail,blocks?'error':'warning');
    }
   }catch(e){add(leaf,'hinge-fit',e.message);}
  }
  const moving=new Set(parts.filter(p=>p.item_id.endsWith('-face')&&s.drawerBanks?.[Number(slidingKey(p)?.split('-')[0])]?.kind==='internal').map(slidingKey).filter(Boolean));
  if(s.workshop?.magicCorner)moving.add('magic');
  if(s.sinkDrawer)moving.add('basket-1');
  if(s.kitchenBasket?.article==='115611')for(let i=1;i<=s.kitchenBasket.count;i++)moving.add('inner-basket-'+i);
  for(const key of moving){
   try{
    const travel=drawerStroke(items,id,key),hit=session.drawer(key);mechanisms++;
    if(hit&&hit.time<.9999){
     const msg=key==='magic'?'Магический угол · траектория пересекает '+hit.obstacle:
      (key.startsWith('inner')?'Корзина':'Шуфляда')+' · '+hit.obstacle+'. Для полного выдвижения не хватает '+mm(travel*(1-hit.time));
     add(leaves[0],'travel',msg+'. Проверьте открывание, петли и боковой отступ.');
    }
   }catch(e){add(leaves[0],'travel',e.message);}
  }
 }
 return {issues,mechanisms};
}

export function readinessLabels(scene,issues,quote){
 const empty=!scene.items?.length;
 const errors=issues.filter(i=>i.severity==='error');
 const check=issues.some(i=>i.code==='swing'||i.code.startsWith('opening'));
 const unverified=issues.some(i=>i.code==='application');
 const geometry=errors.some(i=>!['application','draft-execution'].includes(i.code));
 const draft=scene.items?.some(i=>i.draft_execution);
 return [
  ['Конструкция',empty?'Нет модулей':geometry?'Найдены ошибки':unverified?'Нужна проверка фасада':check?'Проверьте открывание':'Проверена',geometry?'error':empty||check||unverified?'warning':'ok'],
  ['Смета',!quote?'Ожидает расчёта':quote.complete?'Рассчитана':'Предварительная'+(quote.missing?' · уточнить '+quote.missing:''),quote?.complete?'ok':'warning'],
  ['Производство',empty?'Нет модулей':errors.length||draft?'Выпуск заблокирован':'Нет блокирующих ошибок',empty?'warning':errors.length||draft?'error':'ok']
 ];
}
