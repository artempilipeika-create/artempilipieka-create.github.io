import {storedOpenings,evenOpenings,resizeOpening} from './opening-heights.mjs';
import {footHeight} from './plinth-options.mjs';

// Dimensions come from the installed faces, including actual shelf thickness.
// Blank size (which may include lateral mounting play) is never a clear height.
export function kitchenOpenings(built){
 const {spec:s,parts}=built,hood=s.kitchenHood,groups=[];
 const part=key=>parts.find(p=>p.key===key)?.item;
 const y=p=>p.elevation_mm-s.elevation,top=p=>y(p)+p.height;
 const roof=part('top')??part('rail-front')??part('rail-rear');
 const ceiling=roof?y(roof):footHeight(s)+s.height-s.thickness;
 function add(id,filter,bottom,end,locks=[]){
  const boards=parts.filter(({key})=>filter.test(key)).sort((a,b)=>y(a.item)-y(b.item));
  if(!boards.length)return;
  const {x,width}=boards[0].item;
  const rows=boards.map(p=>p.item);
  const a=[bottom,...rows.map(top)],b=[...rows.map(y),end];
  const sizes=b.map((v,i)=>v-a[i]);
  if(sizes.some(n=>n<0))return;
  groups.push({id,x,width,sizes,a,b,locks,keys:boards.map(p=>p.key),minimum:hood?100:60});
 }
 if(hood){
  const base=top(part('shelf-vent-hood-cap'));
  const floor=part('shelf-vent-floor'),cap=part('shelf-vent-roof');
  const end=floor?y(floor):ceiling;
  const plan=hood.openings??{};
  add('left',/^shelf-vent-(?:left-|fixed-)\d+$/,base,end,plan.left?.locks);
  add('right',/^shelf-vent-right-\d+$/,base,end,(hood.independent?plan.right:plan.left)?.locks);
  if(cap)add('above',/^shelf-vent-above-\d+$/,top(cap),ceiling,plan.above?.locks);
 }else{
  const bottom=part('bottom'),bank=built.drawerBanks?.[0];
  const low=bank?bank.top+footHeight(s):bottom?top(bottom):footHeight(s)+s.thickness;
  const side=part('niche-0-0-divider');
  if(s.kitchenDryer?.side&&side)add('dryerSide',/^shelf-dryer-\d+$/,s.thickness,top(side),s.kitchenDryer.openings?.locks);
  const cap=part('shelf-vent-floor');
  add(s.kitchenDryer?'dryer':'common',/^shelf-0-\d+$/,low,cap?y(cap):ceiling,s.gapLocks?.[0]);
 }
 return groups;
}
export function changeOpening(row,i,action,mm){
 const {sizes,locks,minimum}=row;
 if(action==='lock')return {sizes,locks:locks.includes(i)?locks.filter(j=>i!==j):[...locks,i]};
 const next=action==='even'?evenOpenings(sizes,locks,minimum):resizeOpening(sizes,i,mm,locks,minimum);
 return {sizes:next,locks};
}
export function applyKitchenHeight(fields,row,i,action,mm){
 const {sizes,locks}=changeOpening(row,i,action,mm);
 const plan=storedOpenings(sizes,locks);
 const h=fields.kitchenHood;
 if(h){
  const side=row.id==='right'&&!h.independent?'left':row.id;
  const o=h.openings??={};
  if(h.independent&&row.id==='left'&&row.keys[0].includes('-left-')&&!o.right)
   o.right=storedOpenings(row.sizes,row.locks);
  o[side]=plan;
 }else if(row.id==='dryerSide')fields.dryerOpenings=plan;
 else if(row.id==='dryer'){
  fields.dryerGap=sizes.at(-1);
 }else{
  fields.autoShelves=false;
  fields.shelves=sizes.length-1;
  fields.shelfLayout={
   shelfLevels:[plan.gaps.slice(0,-1).map(mm=>mm===null?null:{mode:'gap',mm})],
   topGaps:[plan.gaps.at(-1)],gapLocks:[locks.slice()]
  };
 }
 return sizes;
}
export function verifyOpening(built){
 const issues=[...built.hingeConflicts??[],...built.drawerIssues??[],...built.rodIssues??[]];
 if(issues.length)throw Error(issues.join(' '));
}
export function verifyResult(built,row,expected){
 verifyOpening(built);
 const installed=kitchenOpenings(built).find(group=>group.id===row.id);
 if(!installed||installed.sizes.length!==expected.length||installed.sizes.some((n,i)=>n!==expected[i]))
  throw Error('Размер ограничен расположением фурнитуры или канала. Измените соседний проём.');
}
