import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {projectKitchenFields,KITCHEN_PLANNING_DEFAULTS as defaults,normalizeKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';

export const options=(sku,mount)=>({sku,mount,color:'A25',light:sku!=='KB 93'});

export function sample(sku,mount,{count=2,spacing=600}={}){
 const room={width:5000,height:2700,depth:3600,setup_complete:true};
 const prefs=normalizeKitchenPlanning({...defaults,...(sku?{upperKB:options(sku,mount)}:{}),
  upperHandle:{...defaults.upperHandle,article:'none'}});
 const state={room,items:[],kitchenParameters:prefs};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,
  select(){},refresh(){},material:()=>null});
 for(let i=0;i<count;i++){
  const fields=projectKitchenFields({...kitchenFields('wall-swing'),width:600,swing:'pair'},prefs,room);
  const spec=kitchenSpec(fields);
  const plan=prepareAssistantPlan(adapter,{action:'create',spec},{
   id:'e3deb71a-909e-4075-96b6-4870b5b0110'+i,cabinetName:'Test '+i,
   defaultMaterial:fields.materials.body,bodyMaterialId:fields.materials.body,frontMaterialId:fields.materials.front,
   rowPosition:{x:(i-(count-1)/2)*spacing,z:-800,rotation:0,elevation_mm:spec.elevation}});
  state.items.push(...plan.items);
 }
 const materials={};
 for(const item of state.items){
  const t=item.blank_thickness_mm;
  const id=item.body_variant_id??='a1b4ed64-96fa-4a40-a3e3-48eb09f3e7'+String(t).padStart(2,'0');
  materials[id]={variant_id:id,name:t===3?'ЛХДФ 3 мм':'ЛДСП '+t+' мм',thickness:t,article:'Test '+t};
 }
 return {scene:{schema_version:2,...state},materials};
}
