import {StateAdapter} from './state-adapter.mjs';
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261210-manual-loft';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {selectedCarcass,kitchenWallOffset} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {defaultFixture,fixturePlans} from './worktop-fixtures.mjs';
import {kitchenAperture} from './kitchen-apertures.mjs';
import {cabinetPlacementItems} from './wardrobe-surround.mjs';
import {newEquipment} from './room-equipment.mjs';
import {equipmentError} from './equipment-placement.mjs';
import {roomError,wallLength} from './room-plan.mjs';
import {reconcileSurvey} from './socket-editor.mjs';

export const readyKitchens=[
 {id:'straight-electric',name:'Прямая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:false,gas:false},
 {id:'straight-gas',name:'Прямая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:false,gas:true},
 {id:'corner-electric',name:'Угловая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:true,gas:false},
 {id:'corner-gas',name:'Угловая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:true,gas:true}
];

const returnWalls={A:'D',B:'A',C:'B',D:'C'};
const storageWidth=450;
const applianceWidth=600;
const coolerGap=70;
const cookerClearance=30;
export const kitchenCards=readyKitchens.map(recipe=>({
 ...recipe,length:(recipe.corner?2250:1800+(recipe.gas?2*cookerClearance:0))+storageWidth+coolerGap+applianceWidth
}));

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
 const room=adapter.room,feature=newEquipment(room,kind,kind+'-'+crypto.randomUUID());
 feature.wall=wall.toLowerCase();
 feature.offset=Math.round(wall==='A'||wall==='B'?start:wallLength(room,feature.wall)-start-feature.width);
 const problem=equipmentError(feature,room,adapter.items);
 if(problem)throw Error(feature.label+' · '+problem);
 room.features.push(feature);
}
export function buildKitchen(adapter,solution,{wall='A',start=solution.corner?0:350,storage=600}={}){
 const {corner,gas}=solution,arm=corner?returnWalls[wall]:wall;
 const fields=(id,width,patch)=>kitchenFieldsFor(adapter,id,width,patch);
 let returnStart=0;
 if(corner){
  const cornerFields=fields('base-corner',1050,{swing:'left'});
  const root=placeKitchen(adapter,wall,start,cornerFields);
  adapter.select(root+':left');
  const current=selectedCarcass(adapter),before=new Set(adapter.items.map(it=>it.assistant_carcass?.group_id));
  const returnFields=fields('base-swing',600,{swing:'left'});
  saveKitchen(adapter,{current,fields:kitchenFields('base-corner',current.metadata.spec),returnFields});
  const first=kitchenRowSpace(adapter.items,adapter.room,arm,'base').members.find(member=>!before.has(member.id));
  if(!first)throw Error('Не удалось разместить примыкающий ряд на стене '+arm+'.');
  returnStart=first.start;
  start+=cornerFields.width;
 }
 placeKitchen(adapter,wall,start,fields('base-sink',600),defaultFixture('sink'));
 placeKitchen(adapter,wall,start+600,fields('base-drawer-unit',600));
 const cookingStart=corner?Math.floor(returnStart)-applianceWidth-(gas?2*cookerClearance:0):start+1200;
 if(gas)placeEquipment(adapter,'gas_cooker',arm,cookingStart+cookerClearance);
 else placeKitchen(adapter,arm,cookingStart,fields('base-oven',applianceWidth),{...defaultFixture('hob'),hood:'chimney'});
 const storageStart=corner?start+1200:cookingStart+applianceWidth+(gas?2*cookerClearance:0);
 placeKitchen(adapter,wall,storageStart,fields('base-swing',storage));
 placeEquipment(adapter,'fridge-freestanding-double',wall,storageStart+storage+coolerGap);
 for(const position of [start,start+600])placeKitchen(adapter,wall,position,fields('wall-swing',600));
 placeKitchen(adapter,wall,storageStart,fields('wall-swing',storage));
 adapter.select(null);
}

// Run native placement in a copy so a collision or a short return cannot add part of the kitchen.
export function insertKitchenCard(adapter,wall,id){
 const recipe=kitchenCards.find(card=>card.id===id);
 if(!recipe)throw Error('Выберите кухню.');
 const lower=kitchenRowSpace(adapter.items,adapter.room,wall,'base');
 const upper=kitchenRowSpace(adapter.items,adapter.room,wall,'wall');
 const used=Math.max(lower.start,upper.start);
 const start=recipe.corner?0:Math.ceil(used)+(used?50:0);
 if(start+recipe.length>lower.span)throw Error('Для этой кухни нужно '+recipe.length+' мм вдоль стены '+wall+'.');
 const state={...adapter.state,items:structuredClone(adapter.items),room:structuredClone(adapter.room)};
 state.room.features??=[];
 let selected=null;
 const draft=new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(it=>it.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
 buildKitchen(draft,recipe,{wall,start,storage:storageWidth});
 const existing=new Set(cabinetPlacementItems(adapter.items).map(i=>i.item_id));
 for(const it of cabinetPlacementItems(draft.items)){
  if(existing.has(it.item_id)||!it.assistant_carcass?.spec.kitchenModel)continue;
  const hit=kitchenAperture(it,draft.room);if(hit)throw Error(hit.message+'. Выберите другую стену или расстановку по размеру.');
 }
 const previous=new Set(adapter.items.filter(i=>i.worktop_fixture).map(i=>i.item_id));
 const blocked=fixturePlans(draft.items,draft.room).find(p=>p.error&&!previous.has(p.itemId));
 if(blocked)throw Error(blocked.error);
 reconcileSurvey(draft.room);
 const issue=roomError(draft.room);
 if(issue)throw Error(issue);
 adapter.state.items=draft.items;adapter.state.room=draft.room;adapter.select(null);adapter.notify();
 return true;
}
