import {standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261210-manual-loft';
import {kitchenSpec} from './ai-kitchen.mjs';
import {kitchenPlacementItems,kitchenWallOffset} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {placementError} from './furniture-core.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {defaultFixture} from './worktop-fixtures.mjs';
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
export function applyKitchenLayout(adapter,wallRow,plan){
 if(plan.length>wallRow.remaining+.5)throw Error('Для этой расстановки недостаточно свободного места на стене.');
 const state={...adapter.state,items:structuredClone(adapter.items)};let selected=adapter.selected?.item_id;
 const draft=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),select:id=>{selected=id;},refresh(){}});
 const place=(unit,start)=>{
  const f=standardFields(draft,unit.id);f.width=unit.width;
  if(unit.id==='base-drawer-unit')f.workshop.drawers=2;
  if(unit.id==='wall-swing'||unit.id==='base-swing'||unit.id==='base-sink')f.swing=unit.width>600?'pair':'left';
  const spec=kitchenSpec(f),box=surroundLayout(spec),gap=kitchenWallOffset(spec,box),rotation=wallRow.rotation;
  const rowPosition={...worldPoint({x:start+unit.width/2-wallRow.span/2,z:-wallRow.cross/2+box.depth/2+gap},rotation),rotation,elevation_mm:spec.elevation};
  const test={...rowPosition,item_id:'kitchen-layout-preview',module_type:'blank',base:'wall',width:box.width,depth:box.depth,height:box.height-box.minY,elevation_mm:spec.elevation+box.minY};
  const problem=placementError(test,kitchenPlacementItems(draft.items),draft.room);if(problem)throw Error(unit.label+' · '+problem);
  const fixture=unit.hob?{...defaultFixture('hob'),hood:'chimney'}:unit.id==='base-sink'?{...defaultFixture('sink'),width:Math.min(500,unit.width-60)}:undefined;
  return saveKitchen(draft,{fields:f,fixture,rowPosition});
 };
 let start=wallRow.start+plan.left;const positions=[],lower=[],upper=[];
 for(const unit of plan.lower){positions.push(start);lower.push(place(unit,start));start+=unit.width;}
 for(const [index,unit] of plan.upper.entries())upper.push(unit?place(unit,positions[index]):null);
 addRowTrim(draft,lower[0],'left',plan.left);addRowTrim(draft,lower.at(-1),'right',plan.right);
 addRowTrim(draft,upper[0],'left',plan.left);addRowTrim(draft,upper.at(-1),'right',plan.right);
 adapter.state.items=draft.items;adapter.select(selected);adapter.notify();return true;
}
