import {nativeMagicCorners} from './kitchen-magic-corner.mjs';
import lower from './lower-dryers.json' with {type:'json'};
import products from './kitchen-baskets.json' with {type:'json'};
import pullouts from './kitchen-pullouts.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {rearClearance} from './panel-machining.mjs';

export const kitchenBaskets=products;
export const kitchenPullouts=pullouts;
export const pulloutModel=p=>p.series==='GEO X'?'base-geo':p.mount?'base-cargo':'base-basket';
// Hide both GRIDLI mountings from new selection, keeping the exact saved side editable.
const savedOnlyPullouts=new Set(['113503','105210']);
export const pulloutChoices=(id,currentKey)=>Object.values(id==='base-basket'?products:pullouts)
 .filter(p=>pulloutModel(p)===(id==='base-sink'?'base-geo':id)&&
  (!savedOnlyPullouts.has(p.article)||p.key===currentKey));
export const pulloutWidths=id=>[...new Set(pulloutChoices(id).map(p=>p.width))].sort((a,b)=>a-b);
export const selectedBasket=f=>f.basketKey?pullouts[f.basketKey]:products[f.basketArticle];
export const basketProduct=setting=>setting?.variant?pullouts[setting.variant]:products[setting?.article];
export const basketInstallationTypes=Object.freeze({left:'Слева',right:'Справа',bottom:'На дно',both:'На боковины'});
export function selectBasket(f,p){
 f.basketArticle=p.article;f.width=p.width;
 if(p.key){f.basketKey=p.key;f.basketCount=1;}
 if(p.attached)f.swing='left';
}
export function basketForWidth(f,width){
 const choices=pulloutChoices(f.id,f.basketKey).filter(p=>p.width===width),current=selectedBasket(f);
 const preferred=p=>Number(p.series===current?.series)*8+Number(p.mount===current?.mount)*4+
  Number(p.finish===current?.finish)*2+Number(p.soft===current?.soft);
 const match=choices.sort((a,b)=>preferred(b)-preferred(a))[0];
 if(!match)throw Error('Для этого наполнения выберите ширину '+pulloutWidths(f.id).join(', ')+' мм.');
 return match;
}
export function setBasketWidth(f,width){
 selectBasket(f,basketForWidth(f,width));
}
export function basketChange(before,after){
 if(!after)return '';
 const mount=p=>basketInstallationTypes[p.mount]??(p.attached?'С фасадом':'За дверцей');
 const label=p=>[p.series,p.article,mount(p),p.finish].filter(Boolean).join(' · ');
 if(!before||before.article===after.article&&before.key===after.key)return label(after);
 const changed=before.series!==after.series||mount(before)!==mount(after)||before.finish!==after.finish;
 return (changed?label(before):before.article)+' → '+label(after);
}
export function compatibleBasketWidths(setting){
 const p=setting&&basketProduct(setting);
 if(!p||p.mount)return [];
 // A basket behind a hinged door cannot silently turn into a pull-out front.
 return pulloutChoices('base-basket').filter(v=>v.series===p.series&&v.attached===p.attached)
  .map(v=>v.width).sort((a,b)=>a-b);
}
export function basketLabel(p){
 if(!p.mount)return p.series+' '+p.width+' мм · графит · '+p.article+' · '+(p.attached?'с фасадом':'за распашной дверью');
 return [p.series,p.nominal+' мм',p.finish,basketInstallationTypes[p.mount],p.litres&&p.litres+' л',
  p.soft===undefined?null:p.soft?'с доводчиком':'без доводчика',p.article,p.seriesPhoto?'Фото серии':null].filter(Boolean).join(' · ');
}
export function basketLayout(s){
 const setting=s.kitchenBasket;
 if(!setting)return [];
 const p=basketProduct(setting),n=setting.count,t=s.thickness,gola=s.front?.topProfile,sink=s.kitchenModel==='base-sink';
 if(!p||setting.article!==p.article||pulloutModel(p)!==(sink?'base-geo':s.kitchenModel)||
    !Number.isInteger(n)||n<1||n>(p.mount?1:3)||s.shelves||t!==18)
  throw Error('Выберите подходящее наполнение для свободного корпуса из плиты 18 мм.');
 if(s.width!==p.width){
  if(s.width===150&&p.width===151)throw Error('Между боковинами 114 мм. Для '+p.series+' нужно 115 мм, не хватает 1 мм. Выберите корпус 151 мм, GRIDLI или NORWIG.');
  throw Error('Для '+p.article+' нужна ширина корпуса '+p.width+' мм.');
 }
 const rear=sink?t:rearClearance(s),d=s.depth-rear;
 if(d<p.depth){
  const e=Error('Для '+p.series+' '+p.article+' нужна полезная глубина от '+p.depth+' мм. Не хватает '+(p.depth-d)+' мм. Увеличьте глубину корпуса до '+(p.depth+rear)+' мм.');
  e.basketDepth=p.depth+rear;throw e;
 }
 if(sink&&(!Number.isInteger(setting.sinkDrop)||setting.sinkDrop<1))
  throw Error('Укажите расстояние от низа столешницы до нижней точки чаши и сифона.');
 const overhead=sink?Math.max(setting.sinkDrop,gola?117:80):p.mount&&gola?57:t;
 const available=s.height-t-overhead;
 const pitch=Math.floor(available/n);
 const need=p.mount?p.height:Math.ceil(Math.max(p.height,p.bounds[1][1])+(gola&&p.attached?36.5:0));
 if(pitch<need)throw Error('Для '+p.article+' по высоте не хватает '+(need*n-available)+' мм.'+
   (sink?' Под чашей и сифоном нужно '+p.height+' мм. Выберите меньший комплект или отдельную тумбу.':
    ' Увеличьте высоту корпуса до '+(need*n+t+overhead)+' мм.'+(n>1?' Или уменьшите количество корзин.':'')));
 return Array.from({length:n},(_,i)=>{
  const seam=i=>Math.round(s.height*i/n*2)/2;
  const low=i===0?1.5:seam(i)+(gola?15:1.5),high=i===n-1?s.height-(gola?30:1.5):seam(i+1)-(gola?15:1.5);
  const x=p.mount==='right'?s.width/2-t-p.span:t-s.width/2;
  return {p,index:i,y:t+i*pitch+(p.lift??0),low,high,x,z:s.depth/2};
 });
}
export function basketMidProfiles(s){
 if(!basketProduct(s.kitchenBasket)?.attached||!s.front?.topProfile)return [];
 return Array.from({length:s.kitchenBasket.count-1},(_,i)=>{
  const mid=Math.round(s.height*(i+1)/s.kitchenBasket.count*2)/2;
  return {article:'118129',left:0,right:s.width,top:mid+36.5,cutTop:mid+37,cutBottom:mid-37,kind:'S'};
 });
}
export const lowerDryers=Object.values(lower);
export function lowerDryerLayout(s){
 const bank=s.kitchenModel==='base-drawer-unit'&&s.drawerBanks?.[0];
 if(!bank||!bank.faces.some(f=>f.dryer))return [];
 if(bank.faces.length!==2||bank.kind!=='external'||bank.layout||s.thickness!==18||bank.opening==='push')
  throw Error('Для выдвижной сушки выберите две наружные шуфляды без Push.');
 const gola=Boolean(s.front?.topProfile),rear=rearClearance(s),depth=s.depth-rear;
 let next=1.5+(bank.bottomOffset??0);
 return bank.faces.flatMap((f,index)=>{
  const low=next,high=low+f.height;
  next=high+(gola?30:3);
  if(!f.dryer)return [];
  const p=lower[f.dryer];
  if(!p||f.system||!f.height||f.width!=null&&f.width!==s.width-3)throw Error('Для сушки нужен цельный фасад без короба.');
  if(s.width!==p.width)throw Error('Для '+p.series+' '+p.article+' нужен корпус '+p.width+' мм.'+
   (s.width<p.width?' Не хватает '+(p.width-s.width)+' мм.':' Выберите комплект по ширине или верните обычную шуфляду.'));
  if(depth<p.depth)throw Object.assign(Error('Для '+p.series+' не хватает '+(p.depth-depth)+' мм по глубине. Увеличьте глубину до '+(p.depth+rear)+' мм.'),{basketDepth:p.depth+rear});
  // Top of the bottom panel or the far side of the S profile, with 3 mm running clearance.
  const y=Math.ceil(Math.max(18,low+(gola&&index?25:0)));
  const ceiling=Math.min(s.height-(gola?60:21),high-(gola&&!index?25:f.handle?.edge==='top'?39:3));
  if(y+p.height>ceiling){
   const missing=Math.ceil(y+p.height-ceiling);
   throw Error((index?'Верхняя':'Нижняя')+' сушка '+p.series+' · по высоте не хватает '+missing+' мм. Увеличьте высоту фасада или выберите обычную шуфляду.');
  }
  return [{p,index,y,low,high,x:18-s.width/2,z:s.depth/2,drawer:true}];
 });
}
export function nativeBaskets(items){
 const ids=new Set(items.map(it=>it.item_id)),out=nativeMagicCorners(items);
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g||it.item_id!==g.group_id+':bottom')continue;
  const rotation=it.rotation??0,at=localPoint(it,rotation);
  for(const b of [...basketLayout(g.spec),...lowerDryerLayout(g.spec)]){
   const host=g.group_id+':'+(b.p.mount==='bottom'?'bottom':b.p.mount==='right'?'right':'left');
   const joined=g.group_id+':'+(b.p.mount==='right'?'left':'right');
   const face=g.group_id+(b.drawer?':drawer-0-'+b.index+'-face':':basket-face-'+(b.index+1));
   if(!ids.has(host)||!ids.has(joined)||(b.p.attached&&!ids.has(face)))throw Error('Проверьте корпус и фасад для '+b.p.article+'.');
   out.push({name:b.drawer?'Сушка '+b.p.series+' '+b.p.width+' · '+b.p.finish:basketLabel(b.p),article:b.p.article,wardrobe_fitting:(b.drawer?'kitchen-dryer-':'kitchen-')+(b.p.key??b.p.article),
    fitting_id:'basket-'+(b.index+1),source_file:b.p.file,source_sha256:b.p.sha,host_blank_id:host,joined_panel_id:joined,rotation,
    kitchen_opening_mm:g.spec.width-2*g.spec.thickness,...(b.p.attached?{basket_face_id:face}:{}),
    position:{...worldPoint({x:at.x+b.x,z:at.z+it.depth/2},rotation),y:it.elevation_mm+b.y}});
  }
 }
 return out;
}
