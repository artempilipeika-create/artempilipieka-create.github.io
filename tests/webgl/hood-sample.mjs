import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {newHood} from '../../backend/v2/cabinet_assets/planner/hood-case.mjs';
import {prepareAssistantPlan,applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
export function setup({legacy=false,hood={},height=900,y=2600,mezz=true,kind='ventilation',width=800,edge='center',rot=0}={}){
 const state={room:{width:4000,depth:4000,height:3200,setup_complete:true,features:[{id:'slot',kind,wall:'abcd'[rot/90],offset:kind==='shaft'?3000:2620,elevation:kind==='shaft'?0:y-80,width:kind==='shaft'?600:160,height:kind==='shaft'?3000:160,projection:kind==='shaft'?350:0,label:'вентиляция'}]},items:[]};
 let sel;
 const a=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===sel),select(id){sel=id},refresh(){},material:()=>null});
 let owner;
 for(let i=0;i<3;i++){
  const fields={...kitchenFields('wall-swing'),height,elevation:1500,depth:332,width:i===1?width:600,swing:'pair',shelves:1,autoShelves:false,...(i===1?{kitchenHood:{...newHood(),...(legacy?{construction:undefined}:{}),align:edge,...hood}}:{}),...(mezz?{mezzanine:{height:400,projection:100}}:{})};
  const spec=kitchenSpec(fields),id='e3deb71a-909e-4075-96b6-4870b5b0110'+i;
  if(i===1)owner=id;
  const pos=worldPoint({x:(i-1)*(width/2+300),z:-1770},rot);
  let plan=prepareAssistantPlan(a,{action:'create',spec},{id,cabinetName:'Блок '+i,rowPosition:{...pos,rotation:rot,elevation_mm:spec.elevation}});
  applyAssistantPlan(a,plan);
 }
 return {a,owner};
}
