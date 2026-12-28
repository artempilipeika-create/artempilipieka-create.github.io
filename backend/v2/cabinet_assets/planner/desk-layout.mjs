import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {fitMetalDrawer} from './workshop-drawer-kits.mjs';
import {innerWidth,panelThickness} from './wardrobe-layout.mjs';

export const deskLayouts=[['straight','Прямой'],['left','Шуфляды слева'],['right','Шуфляды справа'],['both','Шуфляды с двух сторон'],['center','Тумба по центру']];
export const defaultDeskOverhang=20;
export const maxDeskOverhang=200;
export const maxDeskWidth=2000;
export const minDoubleDeskWidth=1432;
export const minCenterPedestalWidth=200;
export const maxCenterDrawerCount=6;
const thickness=18, sidePedestalWidth=380, minimumSideOpening=400;
const drawerBase=118, drawerGap=3, minimumFrontHeight=100;
const slots=layout=>layout==='both'?{left:0,right:2}:layout==='left'?{left:0}:layout==='right'?{right:1}:layout==='center'?{center:1}:{};
const defaultCenterPedestal=()=>({width:420,heights:[null,null,null]});
export const newDesk=(desk='straight')=>({width:desk==='both'?1600:desk==='center'?1400:1200,height:750,depth:600,thickness,desk,
 deskOverhang:defaultDeskOverhang,...(desk==='center'?{deskPedestal:defaultCenterPedestal()}:{})});
const deskSides=(fields={thickness})=>panelThickness(fields,'left')+panelThickness(fields,'right');
export const maxCenterPedestalWidth=(width,fields)=>width-deskSides(fields)-2*minimumSideOpening;
export const deskWidthMinimum=(desk,fields)=>desk==='both'?minDoubleDeskWidth+deskSides(fields)-2*thickness:desk==='center'
 ? minCenterPedestalWidth+deskSides(fields)+2*minimumSideOpening : 950;

function centerDrawerHeights(fields){
 const {width,heights}=fields.deskPedestal;
 const maximum=maxCenterPedestalWidth(fields.width,fields);
 if(!Number.isInteger(width)||width<minCenterPedestalWidth||width>maximum)
  throw Error('При этой ширине стола тумба может быть от '+minCenterPedestalWidth+' до '+maximum+' мм. С каждой стороны нужен проём от '+minimumSideOpening+' мм.');
 if(!heights.length||heights.length>maxCenterDrawerCount||heights.some(h=>h!==null&&(!Number.isInteger(h)||h<minimumFrontHeight)))
  throw Error('Выберите от 1 до '+maxCenterDrawerCount+' шуфляд. Высота каждого фасада — от '+minimumFrontHeight+' мм.');
 const available=fields.height-panelThickness(fields,'top')-drawerBase-drawerGap*heights.length;
 const automatic=heights.filter(h=>h===null).length;
 const remaining=available-heights.reduce((sum,h)=>sum+(h??0),0);
 if(remaining<automatic*minimumFrontHeight)throw Error('Фасады не помещаются под столешницей. Уменьшите их высоту или количество.');
 if(!automatic)return heights.slice();
 const common=Math.floor(remaining/automatic),extra=remaining%automatic;
 let index=0;
 return heights.map(h=>h??common+(index++<extra?1:0));
}

function deskFrontHeights(fields){
 if(fields.desk==='center')return centerDrawerHeights(fields);
 return Array(3).fill(Math.floor((fields.height-panelThickness(fields,'top')-drawerBase-4*drawerGap)/3));
}

export function setDeskLayout(fields,layout){
 const current=slots(fields.desk);
 const old=fields.drawerBanks;
 fields.desk=layout;
 if(layout==='center'){
  fields.deskPedestal??=defaultCenterPedestal();
  if(fields.deskPedestal.width>maxCenterPedestalWidth(fields.width,fields))
   fields.width=Math.max(1400,fields.deskPedestal.width+deskSides(fields)+2*minimumSideOpening);
 }else if(layout==='both'&&fields.width<deskWidthMinimum(layout,fields))fields.width=1600;
 if(layout==='straight'&&fields.gluedPanels?.includes('bottom')){
  fields.gluedPanels=fields.gluedPanels.filter(key=>key!=='bottom');
  if(fields.glueLayers)delete fields.glueLayers.bottom;
 }
 fields.drawerBanks=[];
 for(const [side,slot] of Object.entries(slots(layout)))fields.drawerBanks[slot]=old?.[current[side]]??null;
}

export function deskHutchSpec(s){
 const h=s.deskHutch;
 for(const [dimension,min,max] of [['width',300,Math.min(800,s.width)],['height',200,400],['depth',280,Math.min(450,s.depth-140)]]){
  if(!Number.isInteger(h[dimension])||h[dimension]<min||h[dimension]>max)
   throw Error('Размеры надстройки: ширина 300–800, высота 200–400 мм, глубина 280–'+Math.min(450,s.depth-140)+' мм.');
 }
 return {recipe:'shelves',width:h.width,height:h.height,depth:h.depth,thickness:18,shelves:0,sections:1,sectionShelves:[0],
  back:true,backThickness:18,...(s.edging?{edging:{...s.edging}}:{}),joints:{top:'cam_dowel',bottom:'cam_dowel'},
  drawerBanks:[{kind:'external',faces:[{height:h.height-18-3,...(h.handle?{handle:h.handle}:{})}]}]};
}

// For hardware placement, the upper box has its own sides and drawer mounts.
// In the saved scene its parts still belong to the desk and move with it.
export function deskHutchComponent(item){
 const meta=item.assistant_carcass;
 if(!meta?.spec.deskHutch||!item.item_id.startsWith(meta.group_id+':hutch:'))return item;
 return {...item,assistant_carcass:{...meta,group_id:meta.group_id+':hutch',spec:deskHutchSpec(meta.spec)}};
}

export function deskDrawerSystem(fields){
 return fields.deskDrawerSystem===undefined?
  fields.drawerBanks?.find(Boolean)?.faces[0]?.system??null:fields.deskDrawerSystem;
}

export function deskDrawerFit(fields,system){
 if(!Number.isFinite(fields.depth)||!Number.isFinite(fields.height))throw Error('Введите глубину корпуса и высоту стола.');
 const mountWidth=fields.desk==='center'?fields.deskPedestal.width-2*thickness:sidePedestalWidth;
 return fitMetalDrawer(system,{clearDepth:fields.depth-(system==='slimbox-push'?4:0),
  mountWidth,facadeHeight:Math.min(...deskFrontHeights(fields)),inside:false});
}

export function deskSpec(fields){
 const {desk,width,height,depth,deskOverhang=defaultDeskOverhang,deskHutch}=fields;
 if(!deskLayouts.some(([id])=>id===desk))throw Error('Выберите компоновку стола.');
 const minWidth=deskWidthMinimum(desk,fields);
 if(!Number.isInteger(width)||width<minWidth||width>maxDeskWidth||!Number.isInteger(height)||height<720||height>800||
    !Number.isInteger(depth)||depth<450||depth>750)throw Error('Размеры стола: ширина '+minWidth+'–'+maxDeskWidth+', высота 720–800, глубина 450–750 мм.');
 if(!Number.isInteger(deskOverhang)||deskOverhang<0||deskOverhang>maxDeskOverhang)
  throw Error('Выступ столешницы задаётся в целых мм от 0 до '+maxDeskOverhang+'.');
 const center=desk==='center',sections=center||desk==='both'?3:desk==='straight'?1:2,sectionShelves=Array(sections).fill(0);
 const f={width,height,depth,thickness,desk,workRules:fields.workRules,gluedPanels:fields.gluedPanels,glueLayers:fields.glueLayers,edging:fields.edging,sections,sectionShelves,back:false,topFit:'overlay',bottomFit:'none',
  clearLayout:true,drawerFixing:fields.drawerFixing??'confirmat',assembly:fields.assembly,joints:{top:fields.joints?.top??'cam_dowel',bottom:'none'}};
 if(sections>1){
  const heights=deskFrontHeights(fields);
  const seat=innerWidth(f)-thickness-sidePedestalWidth,system=deskDrawerSystem(fields);
  if(center){
   const outer=fields.deskPedestal.width,left=Math.floor((innerWidth(f)-outer)/2);
   f.dividerPositions=[left,left+outer-thickness];
  }else f.dividerPositions=desk==='both'?[sidePedestalWidth,seat]:[desk==='left'?sidePedestalWidth:seat];
  f.dividerJoints=Array.from({length:sections-1},(_,i)=>({top:fields.dividerJoints?.[i]?.top??f.joints.top,bottom:'none'}));
  if(system)deskDrawerFit(fields,system);
  f.drawerBanks=Array(sections).fill(null);
  const bottomOffset=center?height-panelThickness(f,'top')-heights.reduce((sum,h)=>sum+h+drawerGap,0):drawerBase;
  for(const slot of Object.values(slots(desk)))f.drawerBanks[slot]={kind:'external',bottomOffset,
   faces:heights.map((height,i)=>{
    const handle=fields.drawerBanks?.[slot]?.faces[i]?.handle;
    return {height,...(system?{system}:{}),...(handle?{handle}:{})};
   })};
 }
 if(deskHutch)deskHutchSpec(fields);
 return {...wardrobeSpec(f),desk,deskOverhang,...(center?{deskPedestal:structuredClone(fields.deskPedestal)}:{}),
  ...(deskHutch?{deskHutch:{...deskHutch}}:{})};
}
