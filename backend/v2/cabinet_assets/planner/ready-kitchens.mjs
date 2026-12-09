import {StateAdapter} from './state-adapter.mjs';
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {standardFields,saveKitchen} from './ai-kitchen-project.mjs?v=20261209-kitchen-parameters';
import {kitchenRowSpace,nextKitchenPosition} from './kitchen-row-space.mjs';
import {selectedCarcass,kitchenWallOffset} from './assistant-model.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {defaultFixture} from './worktop-fixtures.mjs';
import {newEquipment} from './room-equipment.mjs';
import {equipmentError} from './equipment-placement.mjs';
import {roomError,wallLength} from './room-plan.mjs';
import {reconcileSurvey} from './socket-editor.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';

export const readyKitchens=[
 {id:'straight-electric',name:'Прямая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:false,gas:false},
 {id:'straight-gas',name:'Прямая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:false,gas:true},
 {id:'corner-electric',name:'Угловая кухня',description:'Электрическая варочная панель и встроенная духовка',corner:true,gas:false},
 {id:'corner-gas',name:'Угловая кухня с газовой плитой',description:'Отдельно стоящая плита',corner:true,gas:true}
];

const frontFinishes={
 'straight-electric':{name:'Дуб Сонома 325 SWO',id:'37698963-db51-5e28-9ff3-764204e10325'},
 'straight-gas':{name:'Капучино 806 PO',id:'98d82e7f-5c94-59bc-b90f-14b8d9418a76'},
 'corner-electric':{name:'Кашемир светлый 641 PO',id:'1373283c-d749-5443-beb9-92b0cea95940'},
 'corner-gas':{name:'Серый 612 PE',id:'a7d79588-afd1-546e-be96-9e5e920f5646'}
};

const returnWalls={A:'D',B:'A',C:'B',D:'C'};
const storageWidth=450;
const applianceWidth=600;
const coolerGap=70;
const cookerClearance=30;
export const kitchenCards=readyKitchens.map(recipe=>({
 ...recipe,finish:frontFinishes[recipe.id],length:(recipe.corner?2250:1800+(recipe.gas?2*cookerClearance:0))+storageWidth+coolerGap+applianceWidth
}));

function kitchenFieldsFor(adapter,id,width,finish,patch={}){
 const fields=standardFields(adapter,id);
 if(id==='base-drawer-unit')fields.workshop.drawers=2;
 if(finish&&adapter.state.kitchenParameters?.lowerHeight==null)Object.assign(fields.materials,{body:DEFAULT_MATERIALS.body_variant_id,front:finish.id});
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
export function buildKitchen(adapter,solution,{wall='A',start=solution.corner?0:350,storage=600,finish}={}){
 const {corner,gas}=solution,arm=corner?returnWalls[wall]:wall;
 const fields=(id,width,patch)=>kitchenFieldsFor(adapter,id,width,finish,patch);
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
 buildKitchen(draft,recipe,{wall,start,storage:storageWidth,finish:recipe.finish});
 reconcileSurvey(draft.room);
 const issue=roomError(draft.room);
 if(issue)throw Error(issue);
 adapter.state.items=draft.items;adapter.state.room=draft.room;adapter.select(null);adapter.notify();
 return true;
}
