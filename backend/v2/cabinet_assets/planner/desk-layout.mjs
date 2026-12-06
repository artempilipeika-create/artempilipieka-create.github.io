import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {fitMetalDrawer} from './workshop-drawer-kits.mjs';

export const deskLayouts=[['straight','Прямой'],['left','Шуфляды слева'],['right','Шуфляды справа'],['both','Шуфляды с двух сторон']];
export const defaultDeskOverhang=20;
export const maxDeskOverhang=200;
export const minDoubleDeskWidth=1432;
export const maxDeskWidth=2000;
export const newDesk=(desk='straight')=>({width:desk==='both'?1600:1200,height:750,depth:600,thickness:18,desk,deskOverhang:defaultDeskOverhang});
export const newDeskHutch=()=>({width:450,height:220,depth:320});
const pedestalWidth=380;
const deskFrontHeight=height=>Math.floor((height-18-118-4*3)/3);
const slots=layout=>layout==='both'?{left:0,right:2}:layout==='left'?{left:0}:layout==='right'?{right:1}:{};

export function setDeskLayout(fields,layout){
 const current=slots(fields.desk);
 const old=fields.drawerBanks;
 fields.desk=layout;
 if(layout==='both'&&fields.width<minDoubleDeskWidth)fields.width=1600;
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
  back:true,backThickness:18,joints:{top:'cam_dowel',bottom:'cam_dowel'},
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
 return fitMetalDrawer(system,{clearDepth:fields.depth-(system==='slimbox-push'?4:0),
  mountWidth:pedestalWidth,facadeHeight:deskFrontHeight(fields.height),inside:false});
}

export function deskSpec(fields){
 const {desk,width,height,depth,deskOverhang=defaultDeskOverhang,deskHutch}=fields;
 if(!deskLayouts.some(([id])=>id===desk))throw Error('Выберите компоновку стола.');
 const minWidth=desk==='both'?minDoubleDeskWidth:950;
 if(!Number.isInteger(width)||width<minWidth||width>maxDeskWidth||!Number.isInteger(height)||height<720||height>800||
    !Number.isInteger(depth)||depth<450||depth>750)throw Error('Размеры стола: ширина '+minWidth+'–'+maxDeskWidth+', высота 720–800, глубина 450–750 мм.');
 if(!Number.isInteger(deskOverhang)||deskOverhang<0||deskOverhang>maxDeskOverhang)
  throw Error('Выступ столешницы задаётся в целых мм от 0 до '+maxDeskOverhang+'.');
 const sections=desk==='both'?3:desk==='straight'?1:2,sectionShelves=Array(sections).fill(0);
 const f={width,height,depth,thickness:18,sections,sectionShelves,back:false,topFit:'overlay',bottomFit:'none',
  clearLayout:true,drawerFixing:'confirmat',joints:{top:'cam_dowel',bottom:'none'}};
 if(sections>1){
  const seat=width-3*f.thickness-pedestalWidth,system=deskDrawerSystem(fields);
  f.dividerPositions=desk==='both'?[pedestalWidth,seat]:[desk==='left'?pedestalWidth:seat];
  f.dividerJoints=Array.from({length:sections-1},()=>({top:'cam_dowel',bottom:'none'}));
  if(system)deskDrawerFit(fields,system);
  f.drawerBanks=Array(sections).fill(null);
  for(const slot of Object.values(slots(desk)))f.drawerBanks[slot]={kind:'external',bottomOffset:118,
   faces:Array.from({length:3},(_,i)=>{
    const handle=fields.drawerBanks?.[slot]?.faces[i]?.handle;
    return {height:deskFrontHeight(height),...(system?{system}:{}),...(handle?{handle}:{})};
   })};
 }
 if(deskHutch)deskHutchSpec(fields);
 return {...wardrobeSpec(f),desk,deskOverhang,...(deskHutch?{deskHutch:{...deskHutch}}:{})};
}
