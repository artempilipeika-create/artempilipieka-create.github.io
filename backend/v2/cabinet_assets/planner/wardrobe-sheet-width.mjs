import {bankCell,checkedBank} from './wardrobe-bank-move.mjs';
import {reshapeDrawerBand} from './wardrobe-interior-ui.mjs';
import {nicheSlot,splitAt,sectionWidths,columnWidths,writeColumnWidths} from './wardrobe-layout.mjs';

export const edge=(face,dir)=>face.x+dir*face.width/2;

// Change the mounting opening, keeping the opposite edge of the selected
// drawer fixed. A manual face width alone would centre it over the old box.
export function narrowRow(fields,slot,index,dir,width,mode,sourceKeys=null,padWidth=null){
 let f=structuredClone(fields),keys=sourceKeys,cell=bankCell(f,slot);
 const {section,level,column}=cell,zone=splitAt(f,section,level);
 const before=checkedBank(f).drawerBanks[slot],face=before.faces[index];
 if(!face||![-1,1].includes(dir)||!Number.isFinite(width)||width>=face.width||width<40)
  throw Error('Выберите боковой край шуфляды и потяните внутрь.');
 const side=dir<0?'left':'right',delta=face.width-width;
 const span=sectionWidths(f)[section],bank=f.drawerBanks[slot];
 // Splitting off one row changes the automatic hinge clearance calculation.
 // Keep a working straight pad on the stationary support, if still safe.
 if(bank.swingPads&&bank.faces.length>1){
  if(before.spacerL===18&&!bank.swingPads.left)bank.swingPads.left='straight';
  if(before.spacerR===18&&!bank.swingPads.right)bank.swingPads.right='straight';
 }
 delete bank.faces[index].width;
 if(mode==='post'){
  if(!zone){
   // The side being pulled becomes the inside edge. No hinge pad is
   // generated on that post. Leave the far hinge settings as they are.
   const gap=bank.perimeter?.[side]??1.5;
   const near=edge(face,dir)-dir*delta;
   const free=Math.max(100,Math.round((dir<0?near-before.left:before.right-near)-gap-18));
   const leftWidth=dir<0?free:span-free-18;
   const result=reshapeDrawerBand(f,{section,level,index,leftWidth,mode:dir<0?'right':'left'},keys);
   f=result.fields;keys=result.keys;cell={section,level:result.level,column:result.column,opening:0};index=0;
  }else{
   const sizes=columnWidths(zone,span),other=column+dir;
   if(sizes[other]==null)throw Error('С этой стороны нет свободной перегородки. Выберите проставку или потяните за край у перегородки.');
   if(zone.lockedLeft||zone.lockedRight!=null||zone.columnLocks?.some(c=>c===column||c===other))
    throw Error('Снимите фиксацию ширины перегородки.');
   const change=Math.round(delta);
   sizes[column]-=change;sizes[other]+=change;
   if(zone.kind==='drawers')zone.leftWidth=sizes[0];else writeColumnWidths(zone,sizes,zone.columnLocks);
  }
 }else{
  if(!before.internal||!['one','both'].includes(mode))throw Error('Проставки доступны у внутренних шуфляд.');
  if(bank.faces.length>1){
   if(zone)throw Error('Блок разделён перегородкой. Сначала выделите нужный ряд отдельно.');
   const result=reshapeDrawerBand(f,{section,level,index,mode:'single'},keys);
   f=result.fields;keys=result.keys;cell={...cell,level:result.level};index=0;
  }
  const b=f.drawerBanks[nicheSlot(section,cell.level,column??0)];
  for(const hand of mode==='both'?['Left','Right']:[dir<0?'Left':'Right']){
   const key=hand.toLowerCase(),prior=hand==='Left'?before.spacerL:before.spacerR;
   const size=padWidth??Math.round(prior+delta/(mode==='both'?2:1));
   if(!Number.isInteger(size)||size<50||size>1200)throw Error('Для Г-образной проставки задайте ширину от 50 до 1200 мм.');
   if(f.coupeMS161){
    (b.coupeReturn??={})[key]=size;b['coupe'+hand]=size;
   }else{
    const pads=b.swingPads??={};
    delete pads.mirror;
    pads['extra'+hand]=true;pads[key]='return';pads[key+'Width']=size;
   }
  }
 }
 const built=checkedBank(f),to=nicheSlot(section,cell.level,cell.column??0),after=built.drawerBanks[to]?.faces[index];
 if(!after||after.width>=face.width||mode!=='both'&&Math.abs(edge(after,-dir)-edge(face,-dir))>.01)
   throw Error('Не удалось сохранить противоположный край. Проверьте ширину фасада и настройки проставок.');
 return {fields:f,keys,cell,index,width:after.width};
}
