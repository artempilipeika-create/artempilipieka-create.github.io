import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {surroundLayout,kitchenWallOffset} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {kitchenRowSpace,nextKitchenPosition} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';

export function sample(wall='A'){
 const state={room:{width:4300,height:2700,depth:3600,setup_complete:true},items:[]};
 let selection=null;
 const a=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
   selected:()=>state.items.find(i=>i.item_id===selection),select:id=>{selection=id;},refresh(){},material:()=>null,template:()=>null});
 function add(id,values={}){
  const fields={...standardFields(a,id),...values},spec=kitchenSpec(fields),box=surroundLayout(spec);
  const row=kitchenRowSpace(a.items,a.room,wall,'base');
  return saveKitchen(a,{fields,rowPosition:nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation)});
 }
 function edit(id,values={}){
  a.select(a.items.find(p=>p.assistant_carcass?.group_id===id).item_id);
  const current=selectedCarcass(a),s=current.metadata.spec;
  return saveKitchen(a,{fields:{...kitchenFields(s.kitchenModel,s),...values},current});
 }
 const scene=()=>({schema_version:2,items:a.items,room:a.room});
 return {a,add,edit,scene};
}

export async function exportScene(scene){
 const materials=Object.fromEntries(scene.items.filter(i=>i.body_variant_id).map(i=>[i.body_variant_id,
   {name:'QA',article:'QA',thickness:i.blank_thickness_mm}]));
 materials['0cb4afc4-e60c-53fd-8409-24777829d031']={name:'Столешница EGGER Мрамор Кандела светло-серый',article:'F243 ST76',thickness:38};
 return JSON.parse(await nativeDocument({scene,materials,name:'QA',editableB3d:true,exportedAt:'2026-12-22T00:00:00Z'}));
}
