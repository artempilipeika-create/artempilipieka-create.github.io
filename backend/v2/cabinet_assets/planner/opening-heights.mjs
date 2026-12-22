// All dimensions are finished clear distances, ordered from the floor up.
export function resizeOpening(sizes,index,value,locks=[],minimum=60){
 const other=index===sizes.length-1?index-1:index+1;
 if(sizes.length<2||index<0||index>=sizes.length)throw Error('Размер задают неподвижные границы ниши.');
 if(locks.includes(index)||locks.includes(other))throw Error('Сначала снимите фиксацию своего или соседнего проёма.');
 const max=sizes[index]+sizes[other]-minimum;
 if(!Number.isInteger(value)||value<minimum||value>max)throw Error('Допустимо от '+minimum+' до '+max+' мм. Соседнему проёму нужно оставить минимум '+minimum+' мм.');
 const next=sizes.slice();
 next[other]+=sizes[index]-value;next[index]=value;
 return next;
}
export function evenOpenings(sizes,locks=[],minimum=60){
 const free=sizes.map((_,i)=>i).filter(i=>!locks.includes(i));
 if(free.length<2)throw Error('Для выравнивания нужны хотя бы два свободных проёма.');
 const total=free.reduce((n,i)=>n+sizes[i],0),next=sizes.slice();
 if(total<minimum*free.length)throw Error('Не хватает места между полками.');
 free.forEach((v,i)=>{next[v]=Math.round((i+1)*total/free.length)-Math.round(i*total/free.length);});
 return next;
}
export function storedOpenings(sizes,locks){
 const free=sizes.findLastIndex((_,i)=>!locks.includes(i));
 return {gaps:sizes.map((v,i)=>i===free?null:v),locks:[...locks]};
}
export function ductLevels(start,end,n,t,plan){
 if(!n)return [];
 if(plan&&(plan.gaps.length!==n+1||plan.locks.some(i=>i>n||plan.gaps[i]==null)))
  throw Error('Маршрут изменил число полок. Сбросьте размеры проёмов у вытяжки или измените высоту отвода.');
 const free=end-start-n*t;
 const heights=plan?.gaps.slice()??Array(n+1).fill(null);
 const remainder=free-heights.reduce((s,v)=>s+(v??0),0),count=heights.filter(v=>v==null).length;
 if(!count&&remainder!==0)throw Error('Все высоты зафиксированы. Освободите один проём у вытяжки.');
 let i=0,y=start;
 return heights.map(v=>{
  const gap=v??(Math.floor((i+1)*remainder/count)-Math.floor(i++*remainder/count));
  if(!Number.isInteger(gap)||gap<100)throw Error('Между полками у вытяжки нужно не менее 100 мм. Проверьте высоту и количество полок.');
  y+=gap+t;return y-t;
 }).slice(0,n);
}
