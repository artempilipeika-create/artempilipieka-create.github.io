// Resolve stepped niches from the very same shelf/post geometry used in the cut list.
import {postLayout,splitAt,branchLayout,branchSlot,branchPost,branchShelf,branchHosts,dividerKey} from './wardrobe-layout.mjs';

export const bridgeTag=cell=>cell?.nested!=null?{nested:cell.nested}:cell?.bridge?{bridge:cell.bridge}:{};
export function bridgeHits(b,thickness){
 return Array.from({length:b.shelves.length+1},(_,opening)=>({
  opening,bottom:opening?b.shelves[opening-1].y+thickness:b.from,
  top:b.shelves[opening]?.y??b.to
 }));
}
export function bridgeTarget(dataset){
 const [index,bridge]=dataset.bridgeSlot.split('-');
 if(index==='nested')return {section:Number(dataset.section),level:Number(dataset.niche),column:Number(dataset.column),nested:Number(bridge),opening:Number(dataset.opening)};
 return {section:Number(dataset.section),level:Number(dataset.niche),column:Number(index),bridge,opening:Number(dataset.opening??0)};
}
export function hardwareCell(ui,current){
 const bay=ui.hardwareBridge;
 if(bay?.nested!=null&&current.section===bay.section&&current.level===bay.level&&bay.column===current.column&&
   splitAt(ui.fields,current.section,current.level)?.branches?.some(b=>b.id===Math.floor((bay.nested-100)/2)))return bay;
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
const nestedLabel=n=>'вложенная ниша '+(1+Math.floor((n-100)/2))+(n%2?' справа':' слева');
export const cellLabel=cell=>'Секция '+(cell.section+1)+' · ниша '+(cell.level+1)+(cell.column==null?'':' · '+
 (cell.nested!=null?nestedLabel(cell.nested):(cell.bridge?(cell.bridge==='top'?'над':'под')+' перегородкой ':'колонка ')+(cell.column+1))+' · проём '+((cell.opening??0)+1));

// Keep the root column as the stable legacy address. Additional slot IDs are
// exactly those used to number nested shelves in the production cut list.
export function freeSlots(zone){
 const choices=[],parents=new Map(),used=new Set();
 for(const b of zone.branches??[]){
  parents.set(b.id,b.parent==null?b.column:parents.get(b.parent));
  used.add(branchSlot(b.parent,b.column)+'-'+b.opening);
 }
 function add(column,col,nested){
  col.gaps.forEach((_,opening)=>{
   if(!used.has((nested??column)+'-'+opening))
    choices.push({section:zone.section,level:zone.level,column,opening,...(nested==null?{}:{nested})});
  });
 }
 zone.columns?.forEach((col,c)=>add(c,col));
 for(const b of zone.branches??[])b.columns.forEach((col,i)=>add(parents.get(b.id),col,branchSlot(b.id,i)));
 return choices;
}

export function chooseHardwareSlot(ui,parent,cell){
 const zone=splitAt(ui.fields,cell.section,cell.level);
 if(!zone?.branches?.length)return;
 const slots=freeSlots(zone);
 const index=slots.findIndex(s=>cellLabel(s)===cellLabel(cell));
 const options=slots.map((s,i)=>[String(i),cellLabel(s)]);
 if(index===-1)options.unshift(['-1','Выберите свободный проём']);
 ui.select(parent,'Проём для установки',options,String(index),v=>{
  const target=slots[Number(v)];if(!target)return;
  ui.hardwareBridge=target.nested!=null?target:null;
  ui.column=target.column;ui.gapIndex=target.opening;
  ui.rodId=null;ui.rodDraft=null;ui.fameId=undefined;ui.render();
 });
}

export function nestedBay(zone,base,cell,t,width,lhs,rhs){
 if(cell.nested==null){
  if(!cell.bridge&&zone?.branches?.some(b=>b.parent==null&&b.column===cell.column&&b.opening===(cell.opening??0)))
   throw Error('Проём разделён. Выберите свободное место во вложенной нише.');
  return null;
 }
 if(!zone?.branches?.length||cell.bridge||!Number.isInteger(cell.nested)||cell.nested<100)
  throw Error('Для этой привязки нужна вложенная перегородка.');
 const tree=branchLayout(zone,base,t,width),slot=cell.nested,j=cell.opening??0;
 const part=tree.cells.get(slot),r=part?.rooms[j];
 if(!r||part.root!==cell.column)throw Error('Проверьте положение механизма или штанги во вложенной нише.');
 if(tree.nodes.some(n=>n.slot===slot&&n.b.opening===j))throw Error('Проём разделён. Выберите свободное место во вложенной нише.');
 const posts=new Map(zone.columns.map((_,c)=>[c,[c?dividerKey(zone,c-1):lhs,c<zone.columns.length-1?dividerKey(zone,c):rhs]]));
 let owner;
 for(const {b,slot:parent} of tree.nodes){
  const [a,z]=posts.get(parent),mid=branchPost(zone,b.id);
  for(const side of [0,1]){
   const index=branchSlot(b.id,side);
   posts.set(index,side?[mid,z]:[a,mid]);
   if(index===slot)owner=b;
  }
 }
 const [first,end]=branchHosts(zone,owner,null,null);
 return {left:part.x,width:part.w,low:r.bottom,high:r.top,lhs:posts.get(slot)[0],rhs:posts.get(slot)[1],
  bottomMount:j?branchShelf(zone,slot,j-1):first,topMount:j+1<part.rooms.length?branchShelf(zone,slot,j):end,
  columnBoard:part.col};
}
