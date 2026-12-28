// Resolve stepped niches from the very same shelf/post geometry used in the cut list.
import {postLayout,splitAt} from './wardrobe-layout.mjs';

export const bridgeTag=cell=>cell?.bridge?{bridge:cell.bridge}:{};
export function bridgeHits(b,thickness){
 return Array.from({length:b.shelves.length+1},(_,opening)=>({
  opening,bottom:opening?b.shelves[opening-1].y+thickness:b.from,
  top:b.shelves[opening]?.y??b.to
 }));
}
export function bridgeTarget(dataset){
 const [index,bridge]=dataset.bridgeSlot.split('-');
 return {section:Number(dataset.section),level:Number(dataset.niche),column:Number(index),bridge,opening:Number(dataset.opening??0)};
}
export function hardwareCell(ui,current){
 const bay=ui.hardwareBridge;
 if(bay?.bridge&&current.section===bay.section&&current.level===bay.level&&
   splitAt(ui.fields,current.section,current.level)?.postRanges?.[bay.column]?.[bay.bridge]!=null)
  return bay;
 return current;
}
export function supportBay(zone,base,cell,t){
 if(!zone?.postRanges){
  if(cell.bridge)throw Error('Для этой привязки нужна опорная полка перегородки.');
  return null;
 }
 const layout=postLayout(zone,base,t),{column,bridge,opening=0}=cell;
 const bay=bridge&&layout.bridges.find(b=>b.owner===column&&b.end===bridge);
 let bounds=layout.columns[column],left=column,right=column+1;
 if(bridge){
  if(!bay)throw Error('Сначала перенесите механизм или штангу с опорной полки перегородки.');
  bounds=bridgeHits(bay,t)[opening];left=bay.left;right=bay.right;
 }
 if(!bounds)throw Error('Выберите существующий проём у перегородки.');
 // The nearest horizontal face can be a cap on a different, longer post.
 const plates=layout.bridges.flatMap(b=>[{key:b.key,y:b.bottom},...b.shelves].map(s=>({...s,left:b.left,right:b.right})));
 const face=y=>plates.find(p=>p.left<=left&&p.right>=right&&Math.abs(p.y-y)<.001)?.key;
 return {...bounds,left,right,topMount:face(bounds.top),bottomMount:face(bounds.bottom-t)};
}
export const cellLabel=cell=>'Секция '+(cell.section+1)+' · ниша '+(cell.level+1)+(cell.column==null?'':' · '+
 (cell.bridge?(cell.bridge==='top'?'над':'под')+' перегородкой ':'колонка ')+(cell.column+1)+' · проём '+((cell.opening??0)+1));
