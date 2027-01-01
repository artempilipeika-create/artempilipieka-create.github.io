import {angleLimit,clearanceSession,contactAdvice,drawerStroke,slidingKey,viewingDoor,viewingDoorLabel} from './wardrobe-clearance.mjs';
import {localPoint} from './blank-bindings.mjs';
import {installedPulls} from './project-checks.mjs';
const number=n=>String(Math.round(n*10)/10).replace('.',',');
import {straightModel,strokeName,strokeMessage} from './pullout-view.mjs';
import {isVento} from './vento-preview.mjs';
import {slidingNotice} from './coupe-travel.mjs';
export const hasMotion=it=>viewingDoor(it)||slidingKey(it)||it.item_id?.endsWith(':top')&&
 it.assistant_carcass?.spec?.fittings?.some(f=>straightModel(f)||isVento(f));

export function testOpenings({group,items,entries,room,id,s,position,placed,built,handles}){
 const angles=new Map(),motion={id,audit:true,degrees:key=>angles.get(key)??0};
 if(placed)motion.externalPulls=handles;
 const session=clearanceSession(items,entries,room,motion),rows=[];
 const mark=hit=>{
  if(!hit?.point)return null;
  const [x,y,z]=hit.point,p=localPoint({x:x-position.x,z:z-position.z},position.rotation);
  return [p.x,y-position.elevation_mm,p.z];
 };
 const issues=[...new Set([...(built.drawerIssues??[]),...(built.rodIssues??[])])];
 if(built.hingeConflicts?.length&&!issues.length)issues.push('Проверьте пересечения петель с наполнением.');
 for(const leaf of group.filter(viewingDoor)){
  if(s.kitchenHF&&leaf.item_id.endsWith(':door-lower-left'))continue;
  const upper=leaf.item_id.startsWith(id+':mezz-door-')&&(s.liftFront??s.surround?.upper);
  const limit=upper?.opening==='lift'?Math.min(upper.liftAngle??90,angleLimit(leaf)):angleLimit(leaf);
  const {degrees,contact}=session.swing(leaf,0,limit);
  const extra=contact&&session.wallAllowance(leaf,contact.obstacle,limit);
  const name=viewingDoorLabel(leaf);
  angles.set(leaf.item_id,degrees);
  rows.push({id:leaf.item_id,angles:new Map(angles),hit:contact,point:mark(contact),
   text:name+' · '+number(degrees)+'° из '+limit+'°'+(contact?' · '+contact.moving+' задевает '+contact.obstacle+(extra?' · добавьте у стены '+extra+' мм':''):'')});
 }
 // Keep each leaf's full opening check above. For internal drawers use
 // 90° on both doors, or the real stop if a wall/limiter intervenes.
 const fullAngles=new Map(angles);
 for(const f of s.fittings??[]){
  if(!straightModel(f)&&!isVento(f))continue;
  try{
   const base={id:id+':top',angles:new Map(angles)};
   if(isVento(f)){
    const {degrees,contact,coupeTarget}=session.vento(f.id,0,90);
    rows.push({...base,vento:f.id,degrees,coupeTarget,hit:contact,point:mark(contact),
     text:'Пантограф VENTO '+f.variant+' · предварительно '+number(degrees)+'° из 90° · ось оценочная'+(contact?' · мешает '+contact.obstacle:'')+slidingNotice(coupeTarget)});
   }else{
    const result=session.pullout(f.id);
    rows.push({...base,pullout:result.fit,coupeTarget:result.coupeTarget,travel:result.travel,hit:result.contact,point:mark(result.contact),
     text:strokeMessage(result)+(result.coupeTarget?slidingNotice(result.coupeTarget):' · по габариту при открытых фасадах')});
   }
  }catch(error){issues.push(strokeName(f)+' · '+error.message);}
 }
 const keys=new Set(group.map(slidingKey).filter(Boolean));
 const hidden=s.drawerBanks?.[0]?.hidden;
 if(hidden)motion.hostKey='0-'+hidden.behind;
 if(s.workshop?.magicCorner)keys.add('magic');
 if(s.kitchenBasket?.article==='115611')for(let i=1;i<=s.kitchenBasket.count;i++)keys.add('inner-basket-'+i);
 for(const key of keys){
  const stroke=drawerStroke(items,id,key);
  const item=group.find(it=>slidingKey(it)===key&&it.item_id.endsWith('-face'))??group.find(it=>slidingKey(it)===key);
  const name=/^\d+-\d+$/.test(key)?'Шуфляда '+(Number(key.split('-')[1])+1)+' · блок '+(Number(key.split('-')[0])+1):
   key==='cargo'?'Карго':key==='hutch'?'Шуфляда над столешницей':key==='magic'?'Угловая корзина':'Корзина '+key.split('-').at(-1);
  if(!stroke){issues.push(name+' · ход неизвестен.');continue;}
  const behindReturn=s.drawerBanks?.[Number(key.split('-')[0])]?.hingeInsetMm;
  for(const [id,value] of fullAngles)angles.set(id,behindReturn?Math.min(value,90):value);
  const hit=session.drawer(key),limit=hit?.time??1;
  const check=behindReturn&&[...angles.values()].every(deg=>deg===90)?' · двери 90°':'';
  rows.push({key,id:item?.item_id,hit,point:mark(hit),angles:new Map(angles),limit,hostLimit:motion.hostLimit,
    coupeTarget:motion.coupeTarget,text:name+check+' · '+number(stroke*limit)+' из '+number(stroke)+' мм'+(hit?' · '+(hit.moving??name)+' задевает '+hit.obstacle+(behindReturn?' · остаток хода '+number(stroke*(1-limit))+' мм':''):'')});
 }
 for(const row of rows)if(row.hit)row.text+='.'+contactAdvice(row.hit,!!(row.key||row.pullout||row.vento));
 return {id,rows,issues,placed,hidden};
}

// Reuse the preview's sweep on installed panels, retaining the actual item IDs,
// world coordinates, and neighbouring hardware. Do not construct replacement cabinets.
export function auditOpenings(scene,entries,template=()=>null){
 const {items,room}=scene,groups=new Map(),rows=[],issues=[];
 const handles=installedPulls(items,room,it=>it.module_type==='blank'?null:template(it));
 for(const item of items){
  const id=item.assistant_carcass?.group_id;
  if(!id)continue;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(item);
 }
 for(const [id,group] of groups){
  const first=group[0],meta=first.assistant_carcass,s=meta.spec;
  if(!s||!(group.some(hasMotion)||s.workshop?.magicCorner||s.kitchenBasket))continue;
  const name=meta.name||first.name||'Модуль';
  const review=(message,itemId=first.item_id)=>issues.push({code:'opening-motion',id:'motion:'+id+':'+issues.length,
    severity:'warning',itemId,name,message});
  try{
   const position={x:0,z:0,elevation_mm:0,rotation:0,...meta.position};
   const result=testOpenings({group,items,entries,room,id,s,position,placed:true,built:{},
     handles:handles.filter(h=>h.group!==id)});
   for(const text of result.issues)review(text);
   for(const r of result.rows){
    const itemId=r.id??first.item_id;
    rows.push({name,itemId,message:r.text,contact:!!r.hit,obstacleId:r.hit?.targetId});
    if(r.hit||r.coupeTarget&&r.coupeTarget.status!=='ok')review(r.text,itemId);
   }
  }catch(error){review('Не удалось проверить траекторию. '+error.message);}
 }
 return {rows,issues};
}
