import {moduleFields} from './kitchen-library.mjs';
import {currentKitchenSetup} from './kitchen-planning.mjs';
import {standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261210-manual-loft';
import {kitchenSpec} from './ai-kitchen.mjs';
import {kitchenPlacementItems,kitchenWallOffset} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {placementError} from './furniture-core.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {defaultFixture,fixturePlans} from './worktop-fixtures.mjs';
import {kitchenAperture} from './kitchen-apertures.mjs';
import {StateAdapter} from './state-adapter.mjs';
import {addRowTrim} from './kitchen-trims.mjs';
const unit=(id,label,width,extra={})=>({id,label,width,...extra});
const sink=()=>unit('base-sink','Мойка',600),dish=w=>unit('base-dishwasher','Посудомойка',w);
const oven=()=>unit('base-oven','Духовка и варочная',600,{hob:true});
const tall=()=>unit('tall-appliance','Духовка и СВЧ',600,{tall:true});
function arrange(step,title,length,fixed,preferred){
 if(!Number.isInteger(step)||step<1||step>300)throw Error('Шаг ширины должен быть целым числом от 1 до 300 мм.');
 const minimum=Math.ceil(300/step)*step,round=n=>Math.floor(Math.min(1000,n)/step)*step;
 const net=length-100,used=fixed.reduce((sum,m)=>sum+(m?.width??0),0),slots=fixed.filter(m=>!m).length;
 const free=net-used;if(free<slots*minimum)return null;
 const extras=[];let remain=free;
 for(let i=0;i<slots;i++){
  const last=i===slots-1,max=last?remain:Math.min(Math.max(preferred,minimum),remain-minimum*(slots-i-1));
  const w=round(max);if(w<300)return null;
  extras.push(w);remain-=w;
 }
 const lower=fixed.map(m=>m??unit('base-swing','Хранение',extras.shift()));
 while(remain>=minimum){
  const next=remain>1000&&remain<1000+minimum&&remain>=minimum*2?remain-minimum:remain;
  const w=round(next);lower.push(unit('base-swing','Хранение',w));remain-=w;
 }
 for(const cabinet of lower){
  if(remain<step)break;
  if(cabinet.id!=='base-swing'&&cabinet.id!=='base-drawer-unit')continue;
  const extra=Math.floor(Math.min(1200-cabinet.width,remain)/step)*step;cabinet.width+=extra;remain-=extra;
 }
 const left=50,right=length-left-lower.reduce((sum,m)=>sum+m.width,0);
 const upper=lower.map(m=>m.tall||m.hob?null:unit('wall-swing','Верхний шкаф',m.width));
 return {title,length,left,right,lower,upper};
}
export function kitchenLayouts(length,alternatives=false,step=50){
 if(!Number.isInteger(length)||length<1600||length>6000)return [];
 const drawers=(w,hob=false)=>unit('base-drawer-unit',hob?'Варочная над шуфлядами':'Шуфляды',w,{hob});
 // Test the actual bill of widths. Crossing 2800 mm never rules out a 450 mm dishwasher.
 const working=w=>arrange(step,'С рабочей поверхностью',length,[sink(),dish(w),drawers(w===600?800:450),oven(),null],300);
 const tower=w=>arrange(step,'С пеналом под технику',length,[tall(),null,drawers(w,true),dish(450),sink()],450);
 const compact=arrange(step,'Компактная с духовкой',length,[unit('base-sink','Мойка',500),dish(450),oven(),...(length>=1950?[null]:[])],600);
 // New quick estimates keep the 450 mm model as the default. The wider
 // dishwasher is an explicit choice, even when both options fit.
 const option=(key,plan)=>plan&&plan.right<=349?{...plan,key}:null;
 const narrow=option('working-450',working(450)),wide=option('working-600',working(600));
 const largeTower=option('tower-800',tower(800)),smallTower=option('tower-600',tower(600));
 const choices=alternatives?[narrow,wide,largeTower,smallTower]:[wide??narrow,largeTower??smallTower];
 return [...choices,option('compact',compact)].filter(Boolean);
}
export function quickKitchenLayouts(length,previous=null,step=50){
 if(!Number.isInteger(length)||length<1600||length>6000)return [];
 const storage=arrange(step,'Прямая кухня без техники',length,[null],1000);
 const plans=[...kitchenLayouts(length,true,step),{...storage,key:'storage'}];
 if(previous){
  const delta=length-previous.length,right=Math.max(40,previous.right+delta);
  const left=previous.left+delta-(right-previous.right);
  if(Math.abs(delta)<=50&&left>=40&&right<=349){
   const retained={...previous,length,left,right};
   return [retained,...plans.filter(p=>p.key!==retained.key)];
  }
 }
 return plans;
}
const storageIds=new Set(['base-swing','base-drawer-unit','base-vitrine','base-basket','base-cargo','base-geo']);
const tallIds=new Set(['tall-appliance','tall-fridge','tall-storage','tall-vitrine','tall-open','tall-cargo']);
const upperIds=new Set(['wall-swing','wall-dryer','wall-vitrine']);
export function layoutCandidate(s){
 return !s.kitchenHood&&!s.kitchenVent&&!s.surround?.left&&!s.surround?.right&&
  (storageIds.has(s.kitchenModel)||upperIds.has(s.kitchenModel)||tallIds.has(s.kitchenModel)||['base-sink','base-oven','base-dishwasher'].includes(s.kitchenModel));
}
const savedUnit=(r,u={})=>({...u,id:r.spec.kitchenModel,width:r.spec.width,source:r,label:'★ '+r.name});
// Use complete copies only. Never stretch a saved cabinet to use up wall space.
// For each attainable total keep the arrangement with the fewest modules.
function packStorage(rows,max){
 const byWidth=new Map();
 for(const r of rows)if(storageIds.has(r.spec.kitchenModel)&&r.spec.width>=200&&!byWidth.has(r.spec.width))byWidth.set(r.spec.width,r);
 const options=new Map([[0,[]]]);
 for(let n=0;n<=max;n++){
  const prev=options.get(n);if(!prev)continue;
  for(const [w,r] of byWidth){
   const sum=n+w;if(sum<=max&&(!options.has(sum)||options.get(sum).length>prev.length+1))
    options.set(sum,[...prev,savedUnit(r)]);
  }
 }
 return options;
}
export function personalKitchenLayouts(length,rows,step=50){
 if(!Number.isInteger(length)||length<1600||length>6000)return [];
 const candidates=rows.filter(r=>layoutCandidate(r.spec));
 const find=(u,ids)=>candidates.find(r=>r.spec.width===u.width&&(ids?ids.has(r.spec.kitchenModel):r.spec.kitchenModel===u.id));
 function customize(p){
  let dryerUsed=false;
  const lower=p.lower.map(u=>{
   if(u.source)return u;
   const r=find(u);return r?savedUnit(r,u):u;
  });
  const upper=p.upper.map((u,i)=>{
   if(!u)return null;
   const dryer=!dryerUsed&&lower[i].id==='base-sink'&&find(u,new Set(['wall-dryer']));
   if(dryer)dryerUsed=true;
   const r=dryer||find(u)||find(u,new Set(['wall-vitrine']));
   return r?savedUnit(r):u;
  });
  const used=[...lower,...upper].filter(u=>u?.source).length;
  return {...p,lower,upper,used};
 }
 const plans=kitchenLayouts(length,true,step).map(customize);
 const packed=packStorage(candidates,length-100);
 // The standard layouts keep their appliance widths. Offer another run
 // for nonstandard saved cabinets, with tall modules at the ends. Fill only
 // the unused length with standard cabinets on the user's own width grid.
 const first=id=>candidates.find(r=>r.spec.kitchenModel===id);
 const firstTall=candidates.find(r=>tallIds.has(r.spec.kitchenModel)&&r.spec.kitchenModel!=='tall-fridge');
 const fridge=first('tall-fridge'),wash=first('base-sink'),dishwasher=first('base-dishwasher');
 const cooker=firstTall?.spec.kitchenModel==='tall-appliance'?null:first('base-oven');
 function offer(key,title,left,right){
  const free=length-100-[...left,...right].reduce((n,u)=>n+u.width,0);
  if(free<0)return;
  const width=Math.max(...[...packed.keys()].filter(w=>w<=free));
  if(!width&&key==='own')return;
  let rest=free-width;
  const lower=[...left,...packed.get(width)];
  while(rest>=300){
   const w=Math.floor(Math.min(rest,1000)/step)*step;
   if(w<300)break;
   lower.push(unit('base-swing','Хранение',w));rest-=w;
  }
  lower.push(...right);
  if(!lower.length||rest>299||lower[0].id==='base-dishwasher'||lower.at(-1).id==='base-dishwasher')return;
  const upper=lower.map(u=>u.tall||u.hob?null:unit('wall-swing','Верхний шкаф',u.width));
  plans.push(customize({title,key,length,left:50,right:50+rest,lower,upper}));
 }
 if(firstTall||fridge||wash||dishwasher||cooker){
  const left=[],right=[];
  if(firstTall)left.push(savedUnit(firstTall,{tall:true}));
  if(wash)left.push(savedUnit(wash));
  else if(dishwasher)left.push(sink());
  if(dishwasher)left.push(savedUnit(dishwasher));
  if(cooker)right.push(savedUnit(cooker,{hob:cooker.spec.width===600}));
  if(fridge)right.push(savedUnit(fridge,{tall:true}));
  offer('personal','С моими модулями под технику',left,right);
 }
 offer('own','Хранение из моих модулей',[],[]);
 return plans.filter(p=>p.used).sort((a,b)=>b.used-a.used||a.right-b.right);
}
export function kitchenLayoutOpenings(adapter,wallRow,plan){
 if(!adapter.room.features?.some(t=>['window','door'].includes(t.kind)))return {plan};
 // Collect the affected upper units in a detached trial. Existing furniture
 // and saved templates must never be silently discarded to fit a window.
 const omitted=[];
 try{
  assembleLayout(adapter,wallRow,plan,omitted);
  if(!omitted.length)return {plan};
  const upper=plan.upper.map((u,i)=>omitted.includes(i)?null:u);
  const width=omitted.reduce((n,i)=>n+plan.upper[i].width,0);
  return {plan:{...plan,upper,windowSlots:omitted},note:'У окна убраны из предложения верхние шкафы ('+omitted.length+'). Освободится '+width+' мм. Нижний ряд сохранён.'};
 }catch(e){return {error:e.message};}
}
export function applyKitchenLayout(adapter,wallRow,plan){
 return assembleLayout(adapter,wallRow,plan,null);
}
function assembleLayout(adapter,wallRow,plan,omitted){
 if(plan.length>wallRow.remaining+.5)throw Error('Для этой расстановки недостаточно свободного места на стене.');
 const state={...adapter.state,items:structuredClone(adapter.items)};let selected=adapter.selected?.item_id;
 const draft=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),select:id=>{selected=id;},refresh(){}});
 const place=(unit,start,index=null)=>{
  const saved=unit.source?.spec;
  const f=saved?moduleFields(saved,currentKitchenSetup(draft)):standardFields(draft,unit.id);
  if(saved&&(saved.width!==unit.width||saved.kitchenModel!==unit.id||saved.kitchenHood))throw Error('Размер или назначение образца изменились. Обновите список.');
  if(!saved){
   f.width=unit.width;
   if(unit.id==='base-drawer-unit')f.workshop.drawers=2;
   if(unit.id==='wall-swing'||unit.id==='base-swing'||unit.id==='base-sink')f.swing=unit.width>600?'pair':'left';
  }
  const spec=kitchenSpec(f),box=surroundLayout(spec),gap=kitchenWallOffset(spec,box),rotation=wallRow.rotation;
  const rowPosition={...worldPoint({x:start+unit.width/2-wallRow.span/2,z:-wallRow.cross/2+box.depth/2+gap},rotation),rotation,elevation_mm:spec.elevation};
  const test={...rowPosition,item_id:'kitchen-layout-preview',module_type:'blank',base:'wall',width:box.width,depth:box.depth,height:box.height-box.minY,elevation_mm:spec.elevation+box.minY};
  const conflict=kitchenAperture(test,draft.room);
  if(conflict){
   if(omitted&&index!=null&&!saved&&conflict.kind==='window'){
    omitted.push(index);return null;
   }
   throw Error(unit.label+' · '+conflict.message+'. Измените участок стены.');
  }
  const problem=placementError(test,kitchenPlacementItems(draft.items),draft.room);if(problem)throw Error(unit.label+' · '+problem);
  const fixture=unit.hob?{...defaultFixture('hob'),hood:'chimney'}:unit.id==='base-sink'?{...defaultFixture('sink'),width:Math.min(500,unit.width-60)}:undefined;
  return saveKitchen(draft,{fields:f,fixture,rowPosition});
 };
 let start=wallRow.start+plan.left;const positions=[],lower=[],upper=[];
 for(const unit of plan.lower){positions.push(start);lower.push(place(unit,start));start+=unit.width;}
 for(const [index,unit] of plan.upper.entries())upper.push(unit?place(unit,positions[index],index):null);
 addRowTrim(draft,lower[0],'left',plan.left);addRowTrim(draft,lower.at(-1),'right',plan.right);
 addRowTrim(draft,upper[0],'left',plan.left);addRowTrim(draft,upper.at(-1),'right',plan.right);
 if(draft.room.features?.length){
  const before=new Set(adapter.items.map(i=>i.item_id));
  for(const plan of fixturePlans(draft.items,draft.room)){
   if(!before.has(plan.itemId)&&plan.error)throw Error(plan.error);
  }
  for(const it of draft.items){
   if(before.has(it.item_id)||!it.kitchen_trim)continue;
   const hit=kitchenAperture(it,draft.room);
   if(hit)throw Error('Добор · '+hit.message);
  }
 }
 if(omitted)return;
 adapter.state.items=draft.items;adapter.select(selected);adapter.notify();return true;
}
