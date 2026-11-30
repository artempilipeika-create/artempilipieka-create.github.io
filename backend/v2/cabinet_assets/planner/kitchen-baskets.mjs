import products from './kitchen-baskets.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {rearClearance} from './panel-machining.mjs';
export const kitchenBaskets=products;
export function basketLayout(s){
 const setting=s.kitchenBasket;
 if(!setting)return [];
 const p=products[setting.article],n=setting.count,t=s.thickness,gola=s.front?.topProfile;
 if(!p||s.width!==p.width||!Number.isInteger(n)||n<1||n>3)throw Error('Выберите корзину на ширину корпуса и количество от 1 до 3.');
 const d=s.depth-rearClearance(s);
 if(d<p.depth)throw Error('Для корзины '+p.article+' требуется полезная глубина от '+p.depth+' мм.');
 const pitch=Math.floor((s.height-2*t)/n);
 if(pitch<Math.max(p.height,p.bounds[1][1])+(gola&&p.attached?36.5:0))throw Error('Корзины не помещаются по высоте. Уменьшите количество.');
 return Array.from({length:n},(_,i)=>{
  const seam=i=>Math.round(s.height*i/n*2)/2;
  const low=i===0?1.5:seam(i)+(gola?15:1.5),high=i===n-1?s.height-(gola?30:1.5):seam(i+1)-(gola?15:1.5);
  return {p,index:i,y:t+i*pitch,low,high,x:-p.sideSpan/2,z:s.depth/2};
 });
}
export function basketMidProfiles(s){
 if(!s.kitchenBasket||!products[s.kitchenBasket.article]?.attached||!s.front?.topProfile)return [];
 return Array.from({length:s.kitchenBasket.count-1},(_,i)=>{
  const mid=Math.round(s.height*(i+1)/s.kitchenBasket.count*2)/2;
  return {article:'118129',left:0,right:s.width,top:mid+36.5,cutTop:mid+37,cutBottom:mid-37,kind:'S'};
 });
}
export function nativeBaskets(items){
 const ids=new Set(items.map(it=>it.item_id)),out=[];
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g?.spec.kitchenBasket||it.item_id!==g.group_id+':bottom')continue;
  const rotation=it.rotation??0,at=localPoint(it,rotation);
  for(const b of basketLayout(g.spec)){
   const host=g.group_id+':left',joined=g.group_id+':right';
   if(!ids.has(host)||!ids.has(joined))throw Error('Проверьте обе боковины корпуса с корзинами.');
   out.push({name:'Выдвижная корзина '+b.p.series+' '+b.p.article,article:b.p.article,wardrobe_fitting:'kitchen-'+b.p.article,
    fitting_id:'basket-'+(b.index+1),source_file:b.p.file,source_sha256:b.p.sha,host_blank_id:host,joined_panel_id:joined,rotation,
    position:{...worldPoint({x:at.x+b.x,z:at.z+it.depth/2},rotation),y:it.elevation_mm+b.y}});
  }
 }
 return out;
}
