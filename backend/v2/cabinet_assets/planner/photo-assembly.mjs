import {assistantStamp,prepareAssistantPlan} from './assistant-model.mjs';
import {cabinetEnvelope,cabinetPlacementItems} from './cabinet-actions.mjs';
import {findSpace} from './placement.mjs';
import {placementError} from './furniture-core.mjs';
import {worldPoint} from './blank-bindings.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';

export function preparePhotoAssembly(adapter,models){
 if(!models.length)throw Error('Для добавления нужен хотя бы один корпус.');
 const stamp=assistantStamp(adapter),envelopes=models.map(model=>surroundLayout(model.spec));
 const width=envelopes.reduce((total,box)=>total+box.width,0),depth=Math.max(...envelopes.map(box=>box.depth));
 const height=Math.max(...envelopes.map((box,i)=>box.height+models[i].spec.elevation));
 const occupied=cabinetPlacementItems(adapter.items);
 const selected=occupied.find(part=>part.item_id===(adapter.selected?.assistant_carcass?.group_id??adapter.selected?.item_id));
 const pose=findSpace({item_id:'photo-layout',name:'Мебель по фото',module_type:'blank',base:'wall',width,depth,height,
  body_height:height,base_height:0,worktop_thickness:0,x:0,z:0,elevation_mm:0,rotation:0},occupied,adapter.room,selected,{autoRotate:false});
 if(!pose)throw Error('Для ряда шириной '+width+' мм нет свободного места. Проверьте габариты помещения и расстановку.');
 let cursor=-width/2,next=adapter.items;
 const added=[],summary=[];
 for(const [i,model] of models.entries()){
  const {name,spec,materials}=model,group_id=crypto.randomUUID(),box=envelopes[i],rotation=pose.rotation;
  const offset=worldPoint({x:cursor+box.width/2,z:(box.depth-depth)/2},rotation);
  const position={x:pose.x+offset.x,z:pose.z+offset.z,elevation_mm:spec.elevation,rotation};
  const member=cabinetEnvelope({group_id,name,spec,position},undefined,box);
  try{
   const error=placementError(member,occupied,adapter.room);
   if(error)throw Error(error);
   const provisional=Object.create(adapter,{items:{value:next},selected:{value:null},state:{value:{...adapter.state,items:next}}});
   const plan=prepareAssistantPlan(provisional,{action:'create',spec},{id:group_id,rowPosition:position,cabinetName:name,
    selectedMaterials:Object.fromEntries(Object.entries(materials).map(([role,material])=>[role,material?.variant_id]))});
   next=plan.next;added.push(...plan.items.map(part=>part.item_id));occupied.push(member);
   summary.push(name);cursor+=box.width;
  }catch(error){throw Error(name+' · '+error.message);}
 }
 const ids=new Set(added);
 return {stamp,next,items:next.filter(part=>ids.has(part.item_id)),summary};
}
