import {StateAdapter} from './state-adapter.mjs';
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {standardFields,saveKitchen} from './ai-kitchen-project.mjs';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row.mjs';
import {applyAssistantPlan,prepareAssistantPlan,selectedCarcass,kitchenWallOffset} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {defaultFixture} from './worktop-fixtures.mjs';
import {presetSettings} from './room-state.mjs';
import {newEquipment} from './room-equipment.mjs';
import {equipmentError} from './equipment-placement.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {planReadyLayout,readyWardrobes} from './wardrobe-ready-layouts.mjs';

export const readySolutions={
 kitchens:[
  {id:'straight-electric',name:'Прямая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:false,gas:false},
  {id:'straight-gas',name:'Прямая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:false,gas:true},
  {id:'corner-electric',name:'Угловая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:true,gas:false},
  {id:'corner-gas',name:'Угловая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:true,gas:true}
 ],
 wardrobes:[
  {id:'hall',width:1000,depth:420},
  {id:'couple',width:1800,depth:600},
  {id:'business',width:1200,depth:600},
  {id:'utility',width:1100,depth:600}
 ].map(layout=>({...readyWardrobes[layout.id],...layout}))
};

function kitchenFieldsFor(adapter,id,width,patch={}){
 const fields=standardFields(adapter,id);
 if(id==='base-drawer-unit')fields.workshop.drawers=2;
 return {...fields,width,...patch};
}
function placeKitchen(adapter,wall,start,fields,fixture){
 const tier=fields.id.startsWith('wall-')?'wall':'base';
 const row=kitchenRowSpace([],adapter.room,wall,tier);
 const spec=kitchenSpec(fields),box=surroundLayout(spec);
 const rowPosition=nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation,start+box.width/2);
 return saveKitchen(adapter,{fields,fixture,rowPosition});
}
function placeEquipment(adapter,kind,wall,start){
 const direct=wall==='A',room=adapter.room;
 const feature=newEquipment(room,kind,kind+'-'+crypto.randomUUID());
 feature.wall=wall.toLowerCase();
 feature.offset=direct?start:room.depth-start-feature.width;
 const problem=equipmentError(feature,room,adapter.items);
 if(problem)throw Error(problem);
 room.features.push(feature);
}
function buildKitchen(adapter,solution){
 const {corner,gas}=solution,wall=corner?'D':'A';
 let start=corner?0:350;
 if(corner){
  const fields=kitchenFieldsFor(adapter,'base-corner',1050,{swing:'left'});
  const root=placeKitchen(adapter,'A',start,fields);
  adapter.select(root+':left');
  const current=selectedCarcass(adapter);
  const returnFields=kitchenFieldsFor(adapter,'base-swing',600,{swing:'left'});
  saveKitchen(adapter,{current,fields:kitchenFields('base-corner',current.metadata.spec),returnFields});
  start=fields.width;
 }
 placeKitchen(adapter,'A',start,kitchenFieldsFor(adapter,'base-sink',600),defaultFixture('sink'));
 placeKitchen(adapter,'A',start+600,kitchenFieldsFor(adapter,'base-drawer-unit',600));
 const returnStart=corner?kitchenRowSpace(adapter.items,adapter.room,'D','base').members[0].start:0;
 const cookingStart=corner?Math.floor(returnStart)-600-(gas?60:0):start+1200;
 if(gas)placeEquipment(adapter,'gas_cooker',wall,cookingStart+30);
 else placeKitchen(adapter,wall,cookingStart,kitchenFieldsFor(adapter,'base-oven',600),{...defaultFixture('hob'),hood:'chimney'});
 const storageStart=corner?start+1200:cookingStart+(gas?660:600);
 placeKitchen(adapter,'A',storageStart,kitchenFieldsFor(adapter,'base-swing',600));
 placeEquipment(adapter,'fridge-freestanding-double','A',storageStart+670);
 for(const position of [start,start+600,storageStart]){
  placeKitchen(adapter,'A',position,kitchenFieldsFor(adapter,'wall-swing',600));
 }
 adapter.select(null);
}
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
export function buildReadySolution(adapter,category,id){
 const solution=readySolutions[category]?.find(item=>item.id===id);
 if(!solution)throw Error('Готовое решение не найдено.');
 const kitchen=category==='kitchens',scene={items:[],view_mode:'3d',displaySettings:presetSettings(kitchen?'warm':'studio'),room:{
  width:kitchen?3800:3400,depth:kitchen&&solution.corner?3200:3000,height:2700,features:[],setup_complete:true
 }};
 let selectedId=null;
 const draft=new StateAdapter({...adapter.bridge,supportsElevation:true,state:()=>scene,projectId:()=>null,
  selected:()=>scene.items.find(item=>item.item_id===selectedId),select:id=>{selectedId=id;},refresh(){}});
 if(kitchen)buildKitchen(draft,solution);
 else buildWardrobe(draft,solution);
 scene.selected_item_id=selectedId;
 return {name:solution.name,scene,selectedId};
}
