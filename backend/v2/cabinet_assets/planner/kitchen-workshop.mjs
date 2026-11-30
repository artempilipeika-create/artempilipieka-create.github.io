// Positions are millimetres from the finished bottom of the cabinet body.
export const workshopModels = [
 ['base-corner','Угловая тумба','Глухой угол, бленда, левое или правое открывание','base-corner',1050,510,720,1],
 ['wall-corner','Верхний угловой','Глухой угол и переставные полки','wall-single',750,317,720,1],
 ['base-oven','Тумба под духовку','Ниша 595 мм и нижняя шуфляда','base-oven',600,550,720,0],
 ['base-dishwasher','Встроенная посудомойка','Фасад, откидная дверца и две корзины','dishwasher',600,550,720,0],
 ['base-drawer-unit','Тумба с шуфлядами','Две или три наружные шуфляды','base-drawers',600,510,720,0],
 ['tall-appliance','Пенал под технику','Духовка, СВЧ, дверца или шуфляды снизу','tall-appliance',600,550,2000,0],
 ['tall-storage','Пенал с полками','Закрытые секции для хранения','tall-storage',600,510,2000,3],
 ['tall-open','Открытый пенал','Полки по высоте корпуса','open-tall-none',600,510,2000,3],
 ['tall-vitrine','Пенал-витрина Z1','Стеклянные полки и петли рамочного фасада','tall-vitrine',600,510,2000,3],
 ['tall-fridge','Пенал под холодильник','Два мебельных фасада и вентиляционный канал','modern-fridge',600,560,2000,0]
].map(([id,name,description,photo,defaultWidth,depth,height,shelves])=>({id,name,description,photo,defaultWidth,depth,height,shelves,elevation:id.startsWith('wall-')?1458:0}));
export const isWorkshop=id=>workshopModels.some(m=>m.id===id);
export const isCorner=id=>id==='base-corner'||id==='wall-corner';
export const isTall=id=>id?.startsWith('tall-');
export const isFloor=id=>id?.startsWith('base-')||isTall(id);
export const appliancePenal=id=>id==='tall-appliance';
export const hasFurnitureDoor=(id,o)=>!['base-oven','base-dishwasher','base-drawer-unit','tall-open','tall-fridge'].includes(id);
export function workshopOptions(id,stored={}){
 const o={};
 if(isCorner(id))Object.assign(o,{blind:stored.blind??(id==='base-corner'?600:320),...(id==='base-corner'?{sink:stored.sink??false}:{})});
 if(id==='base-drawer-unit')o.drawers=stored.drawers??2;
 if(appliancePenal(id))Object.assign(o,{drawers:stored.drawers??1,microwave:stored.microwave??true,ovenLevel:stored.ovenLevel??640});
 if(id==='tall-fridge')o.split=stored.split??820;
 if(stored.pull)o.pull=stored.pull;
 return o;
}
export function ovenLevel(s){return s.kitchenModel==='base-oven'?s.height-595:s.workshop.ovenLevel;}
export function ovenEnd(s){return ovenLevel(s)+595+(s.workshop.microwave?18+380:0);}
export function validateWorkshop(s){
 const id=s.kitchenModel,o=s.workshop;if(!o)return;
 if(isCorner(id)&&(!Number.isInteger(o.blind)||o.blind<150||s.width-o.blind<300||s.width-o.blind>600||!['left','right'].includes(s.front?.swing)))throw Error('Для глухого угла оставьте дверной проём 300–600 мм и выберите сторону петель.');
 if(['base-oven','tall-appliance','tall-fridge'].includes(id)&&s.width!==600)throw Error('Под эту компоновку техники нужна ширина 600 мм.');
 if(['base-oven','tall-appliance','base-dishwasher','tall-fridge'].includes(id)&&s.depth<550)throw Error('Этой компоновке техники нужна глубина от 550 мм.');
 if(id==='base-dishwasher'&&![450,600].includes(s.width))throw Error('Выберите посудомойку 450 или 600 мм.');
 if(id==='base-oven'&&ovenLevel(s)<120)throw Error('Над нижней шуфлядой нужно сохранить нишу духовки 595 мм.');
 if(appliancePenal(id)&&(o.ovenLevel<300||o.ovenLevel>1050||ovenEnd(s)+18+150>s.height||![0,1,2].includes(o.drawers)))throw Error('Проверьте высоту духовки, верхнюю секцию и число шуфляд пенала.');
 if(id==='base-drawer-unit'&&![2,3].includes(o.drawers))throw Error('Выберите две или три шуфляды.');
 if(id==='tall-fridge'&&(o.split<400||o.split>s.height-400))throw Error('Проверьте высоту стыка двух фасадов холодильника.');
}
export function workshopDrawerHeights(s){
 const o=s.workshop;if(!o)return [];
 const id=s.kitchenModel,n=id==='base-oven'?1:['base-drawer-unit','tall-appliance'].includes(id)?o.drawers:0;
 if(!n)return [];
 const gola=Boolean(s.front?.topProfile),top=id==='base-drawer-unit'?s.height:ovenLevel(s);
 const gap=gola?30:3;
 const available=Math.floor(top-(gola?30:3)-1.5-gap*(n-1));
 const regular=Math.floor(available/n);return Array.from({length:n},(_,i)=>regular+(i===n-1?available-regular*n:0));
}
export function workshopProfiles(s){
 if(!s.workshop||!s.front?.topProfile)return null;
 const id=s.kitchenModel;
 if(!['base-oven','base-drawer-unit','tall-appliance'].includes(id))return null;
 const top=id==='base-drawer-unit'?s.height:ovenLevel(s),width=s.width;
 const runs=[{kind:'L',article:'118124',left:0,right:width,top,cutTop:top,cutBottom:top-57}];
 let seam=1.5;
 for(const h of workshopDrawerHeights(s).slice(0,-1)){seam+=h+15;runs.push({kind:'S',article:'118129',left:0,right:width,top:seam+36.5,cutTop:seam+37,cutBottom:seam-37});seam+=15;}
 return runs;
}
export function workshopLeaves(s){
 const o=s.workshop,id=s.kitchenModel;if(!o)return null;
 if(!hasFurnitureDoor(id,o))return [];
 const swing=s.front?.swing;const side=swing==='right'?'right':'left';
 const full=(key,bottom,top,left=1.5,right=s.width-1.5)=>({key,side,left,bottom,width:right-left,height:top-bottom});
 if(isCorner(id))return [full('door-'+side,1.5,s.height-(s.front.topProfile?30:1.5),side==='left'?1.5:o.blind+1.5,side==='left'?s.width-o.blind-1.5:s.width-1.5)];
 if(id==='tall-appliance'){
  const leaves=[full('door-upper-'+side,ovenEnd(s)+s.thickness+1.5,s.height-1.5)];
  if(o.drawers===0)leaves.push(full('door-lower-'+side,1.5,ovenLevel(s)-(s.front.topProfile?30:1.5)));
  return leaves;
 }
 return null;
}
export function workshopBoards(s,add,sides){
 const id=s.kitchenModel,o=s.workshop;if(!o)return;
 const {width:w,depth:d,height:h,thickness:t}=s;
 const platform=(key,title,bottom)=>{
  const setback=s.front?.topProfile&&bottom===ovenLevel(s)-t?27:0;
  add(key,title,'horizontal',w-2*t,d-50-setback,t,0,bottom,(50-setback)/2,'1000',{left_id:sides.left.item_id,right_id:sides.right.item_id,gap_left_mm:0,gap_right_mm:0,depth_offset_mm:(50-setback)/2-sides.left.z},'board/confirmat');
 };
 if(isCorner(id)){
  const sign=s.front.swing==='left'?1:-1,blind=o.blind;
  // The final 65 mm are the scribed filler next to the moving door.
  const top=s.front.topProfile?h-30:h-2;
  add('corner-blind','Глухая часть угла','front',top-2,blind-66,t,sign*(w/2-(blind-66)/2-1),2,d/2+t/2,'1111');
  add('corner-filler','Бленда угла','front',top-2,64,t,sign*(w/2-blind+33),2,d/2+t/2,'1111');
  add('corner-return','Закладная бленды','side',h-t-(o.sink?118:t),46,t,sign*(w/2-blind+t/2),t,d/2-41,'1000');
  for(const [key,y] of [['lower',54],['upper',h-190]]){
   add('corner-batten-'+key,'Планка крепления глухого фасада '+(key==='lower'?'нижняя':'верхняя'),'back',blind-t-2,60,t,sign*(w/2-(blind+t)/2),y,d/2-t/2,'1000');
  }
 }
 if(id==='base-oven'||id==='tall-appliance'){
  platform('oven-support','Полка под духовку',ovenLevel(s)-t);
  if(id==='tall-appliance'){
   if(o.microwave)platform('micro-support','Полка под СВЧ',ovenLevel(s)+595);
   platform('appliance-cap','Полка над техникой',ovenEnd(s));
  }
 }
 if(id==='base-dishwasher')add('dishwasher-face','Фасад посудомойки','front',h-(s.front?.topProfile?32:4),w-3,18,0,2,d/2+9,'1111');
 if(id==='tall-fridge'){
  add('fridge-lower','Нижний фасад холодильника','front',o.split-3,w-3,18,0,1.5,d/2+9,'1111');
  add('fridge-upper','Верхний фасад холодильника','front',h-o.split-3,w-3,18,0,o.split+1.5,d/2+9,'1111');
 }
}

export function sceneCapacity(items){
 if(items.length<=100)return true;
 if(items.length>400)return false;
 const cabinets=new Set();let singles=0;
 for(const row of items){const group=row.assistant_carcass;if(group?.spec.kitchenModel)cabinets.add(group.group_id);else singles++;}
 return cabinets.size+singles<=100;
}
