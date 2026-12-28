import {cuttingSize} from './blanks-model.mjs';
import {rotateXZ} from './furniture-core.mjs';

// Defaults used by the wardrobe estimator. The production plan recalculates
// the group with the actual kerf and trims selected for that calculation.
export const kerf=4.4,trim=10;
const near=(a,b)=>Math.abs(a-b)<.001;
const axisOf=item=>item.blank_grain?.axis??'length';
const groupOf=item=>item.blank_grain?.grid?.id;
export function canGrain(item){
 return item?.module_type==='blank'&&!!item.blank_axis&&!item.blank_lamination&&
   !item.blank_front_material&&!item.blank_front_frame&&(!item.blank_shelf||item.blank_shelf.startsWith('board/'));
}
export function grainAxis(item){
 const width=axisOf(item)==='width';
 return ({front:width?'x':'y',side:width?'z':'y',horizontal:width?'z':'x',back:width?'y':'x'})[item.blank_axis];
}
export function grainNote(item){
 const data=item.blank_grain;if(!data)return '';
 const {grid:g}=data;
 return 'Волокна по '+(data.axis==='width'?'ширине':'длине')+(g?
  ' · рисунок '+g.id.slice(0,8)+' · ряд снизу '+(g.row+1)+'/'+g.rows+' · слева '+(g.col+1)+'/'+g.cols:'');
}
function physical(items){
 if(items.length<2||items.length>64)throw Error('Для общего рисунка отметьте от 2 до 64 фасадов.');
 const first=items[0],angle=first.rotation||0;
 if(!first.body_variant_id||items.some(it=>!canGrain(it)||it.blank_axis!=='front'||
    it.body_variant_id!==first.body_variant_id||it.blank_thickness_mm!==first.blank_thickness_mm||
    (it.rotation||0)!==angle))throw Error('Выберите плоские фасады с общим декором, толщиной и направлением установки.');
 const faces=items.map(it=>{
   const p=rotateXZ(it.x,it.z,-angle);
   const {length:h,width:w}=cuttingSize(it);
   return {item:it,x:p.x-w/2,y:it.elevation_mm??0,front:p.z+it.depth/2,h,w};
 });
 if(faces.some(p=>!near(p.front,faces[0].front)))throw Error('Для непрерывного рисунка выровняйте лицевые плоскости.');
 const coordinates=key=>faces.map(p=>p[key]).sort((a,b)=>a-b).filter((v,i,a)=>!i||!near(v,a[i-1]));
 const X=coordinates('x'),Y=coordinates('y'),cols=X.length,rows=Y.length;
 const column=[],row=[],used=new Set();
 if(rows*cols!==items.length)throw Error('Выберите прямоугольный блок без пустых мест.');
 for(const p of faces){
  p.col=X.findIndex(v=>near(v,p.x));p.row=Y.findIndex(v=>near(v,p.y));
  const index=p.row*cols+p.col;
  if(used.has(index)||!near(column[p.col]??=p.w,p.w)||!near(row[p.row]??=p.h,p.h))
    throw Error('Совместите границы фасадов в каждом ряду и столбце.');
  used.add(index);
 }
 const offsets=(positions,sizes)=>{
  let origin=0;
  return positions.map((v,i)=>{
    if(i&&v<positions[i-1]+sizes[i-1]-.001)throw Error('Фасады накладываются друг на друга.');
    const at=origin;origin+=sizes[i]+kerf;return at;
  });
 };
 const dx=offsets(X,column),dy=offsets(Y,row);
 const w=dx.at(-1)+column.at(-1),h=dy.at(-1)+row.at(-1);
 return {cols,rows,w,h,faces:faces.map(p=>({...p,u:dx[p.col],v:dy[p.row]}))};
}
export function layout(items,axis=axisOf(items[0]??{}),material){
 const p=physical(items),across=axis==='width';
 const length=across?p.w:p.h,width=across?p.h:p.w;
 const stock=[Number(material?.length),Number(material?.width)];
 const known=stock.every(n=>n>2*trim&&Number.isFinite(n));
 const fits=known?length<=stock[0]-2*trim+.001&&width<=stock[1]-2*trim+.001:null;
 const net=p.faces.reduce((sum,f)=>sum+f.w*f.h,0);
 const parts=p.faces.map(f=>({...f,x:across?f.u:f.v,y:across?f.v:f.u,
   length:across?f.w:f.h,width:across?f.h:f.w}));
 return {...p,length,width,parts,fits,stock:known?stock:null,net,reserve:length*width-net};
}
export function grouped(items,item){
 const id=groupOf(item);return id?items.filter(p=>groupOf(p)===id):[item];
}
export function groupLayout(items,item,material){
 const p=layout(grouped(items,item),axisOf(item),material);
 for(const face of p.faces){
  const grid=face.item.blank_grain?.grid;
  if(!grid||grid.rows!==p.rows||grid.cols!==p.cols||grid.col!==face.col||grid.row!==face.row||
      axisOf(face.item)!==axisOf(item))throw Error('Состав или порядок изменился. Соберите группу рисунка заново.');
 }
 return p;
}
export function assignGroup(all,selected,axis,material,id=crypto.randomUUID()){
 const plan=layout(selected,axis,material);
 if(plan.fits===false)throw Error('Группа не помещается на лист. Разделите фасады или измените направление.');
 const groups=new Set(selected.map(groupOf).filter(Boolean));
 if(all.some(p=>groups.has(groupOf(p))&&!selected.includes(p)))throw Error('Выберите всю прежнюю группу или сначала разъедините её.');
 return plan.faces.map(({item,col,row})=>({...item,blank_grain:{axis,grid:{id,col,row,rows:plan.rows,cols:plan.cols}}}));
}
export function grainEdit(items,item,action,material){
 const members=grouped(items,item);
 if(action==='turn'&&groupOf(item)){
  const axis=axisOf(item)==='length'?'width':'length';
  return assignGroup(items,members,axis,material,groupOf(item));
 }
 return members.map(p=>{
  const copy={...p};
  if(action==='reset')delete copy.blank_grain;
  else if(action==='release')copy.blank_grain={axis:axisOf(p)};
  else copy.blank_grain={axis:axisOf(p)==='length'?'width':'length'};
  return copy;
 });
}
export function grainOffset(item,items){
 if(!groupOf(item))return null;
 try{
  const face=groupLayout(items,item).faces.find(p=>p.item.item_id===item.item_id);
  return {x:face.u,y:face.v};
 }catch{return null;}
}
export function grainIssues(items,material){
 const seen=new Set(),issues=[];
 for(const item of items){
  const id=groupOf(item);if(!id||seen.has(id))continue;
  seen.add(id);
  try{
   if(groupLayout(items,item,material?.(item.body_variant_id)).fits===false)
    throw Error('Общий рисунок не помещается на полезный лист.');
  }catch(error){issues.push({item,message:'Рисунок '+id.slice(0,8)+' · '+error.message});}
 }
 return issues;
}
