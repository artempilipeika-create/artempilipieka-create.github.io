import {branchLayout,branchShelf,columnSlots,postLayout,sectionWidths,splitAt} from './wardrobe-layout.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {defaultShelf} from './shelf-choices.mjs';
import {writeHeights} from './wardrobe-cells.mjs';

// Coordinates in the carcass. Only the controls add the plinth and elevation.
export function postBounds(f,{section,level,main,postIndex,nestedIndex}){
 const rooms=nicheOpenings(f,section);
 if(main)return {bottom:rooms[0].bottom,top:rooms.at(-1).top};
 const z=splitAt(f,section,level),room=rooms[level];
 if(nestedIndex!=null){
  const tree=branchLayout(z,room,f.thickness,sectionWidths(f)[section]);
  const node=tree.nodes.find(n=>n.b.id===nestedIndex);
  if(!node)throw Error('Выберите вложенную перегородку ещё раз.');
  return node;
 }
 return postIndex!=null&&z?.postRanges?postLayout(z,room,f.thickness).posts[postIndex]:room;
}

// A nested post is bounded by the shelves of its parent column. An end at
// the outer edge needs one new board. Subsequent edits move that board only.
export function resizeNested(f,z,room,b,end,mm,mapping,checkDelete){
 const t=f.thickness,tree=branchLayout(z,room,t,sectionWidths(f)[z.section]);
 const node=tree.nodes.find(n=>n.b===b),{slot}=node;
 const {rooms,col}=tree.cells.get(slot),j=b.opening,top=end==='top';
 if(!['top','bottom'].includes(end)||!Number.isInteger(mm)||(top?mm-node.bottom:node.top-mm)<100)
  throw Error('Оставьте вложенной перегородке не менее 100 мм высоты.');
 if(mm===node[end])return;
 const sizes=rooms.map(r=>r.top-r.bottom),locks=col.locks??[],adjacent=top?j+1:j-1;
 const board=top?j:j-1,automatic=new Set(b.autoEnds??[]);
 const key=i=>branchShelf(z,slot,i);
 const linked=[];
 for(const child of z.branches)if(child!==b&&child.parent===b.parent&&child.column===b.column)linked.push(child);
 for(const item of [...(f.rods??[]),...(f.fittings??[])])if(item.section===z.section&&item.level===z.level&&!item.bridge&&
     (item.nested??item.column)===slot)linked.push(item);
 const banks=slot>=100?[]:columnSlots(f,z.section,z.level,slot).map(i=>f.drawerBanks[i]);
 if(locks.includes(j)||locks.includes(adjacent))throw Error('Сначала снимите фиксацию изменяемой высоты проёма.');
 if(linked.some(p=>p.opening===adjacent)||banks.some(p=>p.columnOpening===adjacent))
  throw Error('Полка удерживает соседнюю перегородку, шуфляду или фурнитуру. Выберите другую границу.');
 function shift(first,delta){
  for(let k=first;k<rooms.length-1;k++)mapping.set(key(k),[key(k+delta)]);
  for(const item of linked)if(item.opening>=first)item.opening+=delta;
  for(const bank of banks)if(bank.columnOpening>=first)bank.columnOpening+=delta;
  if(col.locks)col.locks=locks.map(k=>k>=first?k+delta:k);
 }
 if(!rooms[adjacent]){
  if(sizes.length>10)throw Error('В колонке уже десять полок.');
  const first=top?j:j+1;
  const low=mm-node.bottom-(top?0:t),high=node.top-mm-(top?t:0);
  sizes.splice(j,1,low,high);
  shift(j,1);
  col.choices??=Array(rooms.length-1).fill(defaultShelf);
  col.choices.splice(j,0,'board/'+(b.fixing==='cam'?'cam_dowel':b.fixing));
  b.opening=first;automatic.add(end);
 }else if(automatic.has(end)&&mm===rooms[adjacent][end]){
  checkDelete(key(board));
  sizes.splice(board,2,sizes[board]+sizes[board+1]+t);
  col.choices?.splice(board,1);
  shift(board+1,-1);
  b.opening=board;automatic.delete(end);
 }else{
  const delta=mm-node[end];
  sizes[board]+=delta;sizes[board+1]-=delta;
 }
 if(sizes.some(n=>n<60))throw Error('Оставьте от 60 мм в свету у опорной полки или верните край к границе ниши.');
 if(automatic.size)b.autoEnds=[...automatic];else delete b.autoEnds;
 writeHeights(f,z.section,col,sizes,col.locks??[]);
}
