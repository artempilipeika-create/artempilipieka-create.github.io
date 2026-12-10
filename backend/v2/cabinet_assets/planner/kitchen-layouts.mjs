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
function arrange(title,length,fixed,preferred){
 const net=length-100,used=fixed.reduce((sum,m)=>sum+(m?.width??0),0),slots=fixed.filter(m=>!m).length;
 const free=net-used;if(free<slots*300)return null;
 const extras=[];let remain=free;
 for(let i=0;i<slots;i++){
  const last=i===slots-1,max=last?remain:Math.min(preferred,remain-300*(slots-i-1));
  const w=Math.min(1000,Math.floor(max/50)*50);if(w<300)return null;
  extras.push(w);remain-=w;
 }
 const lower=fixed.map(m=>m??unit('base-swing','Хранение',extras.shift()));
 while(remain>=300){
  const next=remain>1000&&remain<1300?remain-300:remain;
  const w=Math.min(1000,Math.floor(next/50)*50);lower.push(unit('base-swing','Хранение',w));remain-=w;
 }
 for(const cabinet of lower){
  if(remain<50)break;
  if(cabinet.id!=='base-swing'&&cabinet.id!=='base-drawer-unit')continue;
  const extra=Math.min(1200-cabinet.width,Math.floor(remain/50)*50);cabinet.width+=extra;remain-=extra;
 }
 const left=50,right=length-left-lower.reduce((sum,m)=>sum+m.width,0);
 const upper=lower.map(m=>m.tall||m.hob?null:unit('wall-swing','Верхний шкаф',m.width));
 return {title,length,left,right,lower,upper};
}
export function kitchenLayouts(length){
 if(!Number.isInteger(length)||length<1600||length>6000)return [];
 const drawers=(w,hob=false)=>unit('base-drawer-unit',hob?'Варочная над шуфлядами':'Шуфляды',w,{hob});
 const wide=length>=2800,storage=wide?800:450;
 const working=arrange('С рабочей поверхностью',length,[sink(),dish(wide?600:450),drawers(storage),oven(),null],300);
 const tower=arrange('С пеналом под технику',length,[tall(),null,drawers(wide?800:600,true),dish(450),sink()],450);
 const compact=arrange('Компактная с духовкой',length,[unit('base-sink','Мойка',500),dish(450),oven(),...(length>=1950?[null]:[])],600);
 return [working,tower,compact].filter(Boolean).filter(p=>p.right<=349);
}
export function quickKitchenLayouts(length){
 if(!Number.isInteger(length)||length<1600||length>6000)return [];
 const storage=arrange('Прямая кухня без техники',length,[null],1000);
 return [...kitchenLayouts(length),storage].filter(Boolean);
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
