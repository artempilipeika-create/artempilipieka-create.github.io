import {StateAdapter} from './state-adapter.mjs';
import {buildKitchen,readyKitchens} from './ready-kitchens.mjs?v=20261209-compact-tools';
import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs';
import {presetSettings} from './room-state.mjs';
import {startKitchenPlanning} from './kitchen-planning.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {planReadyLayout,readyWardrobes} from './wardrobe-ready-layouts.mjs';
import {buildSpecialExecution,specialExecutions} from './special-executions.mjs?v=20261211-stage3-executions';

export const readySolutions={
 kitchens:readyKitchens,
 executions:specialExecutions,
 wardrobes:[
  {id:'hall',width:1000,depth:420},
  {id:'couple',width:1800,depth:600},
  {id:'business',width:1200,depth:600},
  {id:'utility',width:1100,depth:600}
 ].map(layout=>({...readyWardrobes[layout.id],...layout}))
};

function buildWardrobe(adapter,solution){
 const {id,width,depth,name}=solution;
 const {fields}=planReadyLayout({...newWardrobe(),width,depth,height:2400},{id});
 fields.front={swing:fields.sections===3?'triple':'pair',offset:90,autoHinges:true};
 if(fields.sections===3)fields.front.pairSide='left';
 const materials=DEFAULT_MATERIALS;
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(fields)},{
  cabinetName:name,bodyMaterialId:materials.body_variant_id,frontMaterialId:materials.front_variant_id
 });
 applyAssistantPlan(adapter,plan);
 adapter.select(plan.items.find(item=>item.item_id.endsWith(':left')).item_id);
}

// Assemble the new project away from the editor, so a failed placement leaves the current draft intact.
export function buildReadySolution(adapter,category,id,values){
 const solution=readySolutions[category]?.find(item=>item.id===id);
 if(!solution)throw Error('Готовое решение не найдено.');
 const kitchen=category==='kitchens',projectRoom=category==='executions'?adapter.bridge.state?.()?.room:null;
 const room=projectRoom?.setup_complete===true?structuredClone(projectRoom):{
  width:kitchen?3800:3400,depth:kitchen&&solution.corner?3200:3000,height:2700,features:[],setup_complete:true
 };
 const scene={items:[],view_mode:'3d',displaySettings:presetSettings(kitchen?'warm':'studio'),room};
 let selectedId=null;
 const draft=new StateAdapter({...adapter.bridge,supportsElevation:true,state:()=>scene,projectId:()=>null,
  selected:()=>scene.items.find(item=>item.item_id===selectedId),select:id=>{selectedId=id;},refresh(){}});
 if(category==='executions')buildSpecialExecution(draft,solution,values);
 else if(kitchen){startKitchenPlanning(draft);buildKitchen(draft,solution);}
 else buildWardrobe(draft,solution);
 scene.selected_item_id=selectedId;
 return {name:solution.name,scene,selectedId};
}
