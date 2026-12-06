import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {fitMetalDrawer} from './workshop-drawer-kits.mjs';

export const deskLayouts=[['straight','Прямой'],['left','Шуфляды слева'],['right','Шуфляды справа']];
export const defaultDeskOverhang=20;
export const maxDeskOverhang=200;
export const newDesk=()=>({width:1200,height:750,depth:600,thickness:18,desk:'straight',deskOverhang:defaultDeskOverhang});
const pedestalWidth=380;
const deskFrontHeight=height=>Math.floor((height-18-118-4*3)/3);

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
 const {desk,width,height,depth,deskOverhang=defaultDeskOverhang}=fields;
 if(!deskLayouts.some(([id])=>id===desk))throw Error('Выберите компоновку стола.');
 if(!Number.isInteger(width)||width<950||width>1600||!Number.isInteger(height)||height<720||height>800||
    !Number.isInteger(depth)||depth<450||depth>750)throw Error('Размеры стола: ширина 950–1600, высота 720–800, глубина 450–750 мм.');
 if(!Number.isInteger(deskOverhang)||deskOverhang<0||deskOverhang>maxDeskOverhang)
  throw Error('Выступ столешницы задаётся в целых мм от 0 до '+maxDeskOverhang+'.');
 const drawers=desk!=='straight',sections=drawers?2:1,sectionShelves=Array(sections).fill(0);
 const f={width,height,depth,thickness:18,sections,sectionShelves,back:false,topFit:'overlay',bottomFit:'none',
  clearLayout:true,drawerFixing:'confirmat',joints:{top:'cam_dowel',bottom:'none'}};
 if(drawers){
  const seat=width-3*f.thickness-pedestalWidth,system=deskDrawerSystem(fields);
  f.dividerPositions=[desk==='left'?pedestalWidth:seat];
  f.dividerJoints=[{top:'cam_dowel',bottom:'none'}];
  if(system)deskDrawerFit(fields,system);
  const bank={kind:'external',bottomOffset:118,faces:Array.from({length:3},()=>({
   height:deskFrontHeight(height),...(system?{system}:{})
  }))};
  f.drawerBanks=desk==='left'?[bank,null]:[null,bank];
 }
 return {...wardrobeSpec(f),desk,deskOverhang};
}
