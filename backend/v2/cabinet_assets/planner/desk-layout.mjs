import {wardrobeSpec} from './wardrobe-questionnaire.mjs';

export const deskLayouts=[['straight','Прямой'],['left','Шуфляды слева'],['right','Шуфляды справа']];
export const newDesk=()=>({width:1200,height:750,depth:600,thickness:18,desk:'straight'});

export function deskSpec(fields){
 const {desk,width,height,depth}=fields;
 if(!deskLayouts.some(([id])=>id===desk))throw Error('Выберите компоновку стола.');
 if(!Number.isInteger(width)||width<950||width>1600||!Number.isInteger(height)||height<720||height>800||
    !Number.isInteger(depth)||depth<450||depth>750)throw Error('Размеры стола: ширина 950–1600, высота 720–800, глубина 450–750 мм.');
 const drawers=desk!=='straight',sections=drawers?2:1,sectionShelves=Array(sections).fill(0);
 const f={width,height,depth,thickness:18,sections,sectionShelves,back:false,topFit:'overlay',bottomFit:'none',
  clearLayout:true,drawerFixing:'confirmat',joints:{top:'confirmat',bottom:'none'}};
 if(drawers){
  const pedestal=380,seat=width-3*f.thickness-pedestal,base=118,reveal=3;
  f.dividerPositions=[desk==='left'?pedestal:seat];
  const faceHeight=Math.floor((height-f.thickness-base-4*reveal)/3);
  const bank={kind:'external',bottomOffset:base,faces:Array.from({length:3},()=>({height:faceHeight}))};
  f.drawerBanks=desk==='left'?[bank,null]:[null,bank];
 }
 return {...wardrobeSpec(f),desk};
}
