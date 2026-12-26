const MIN_GAP=60;

// Each shelf consumes one thickness and adds one clear opening.
export function shelfCapacity(innerHeight,thickness){
 return Math.max(0,Math.floor((innerHeight-MIN_GAP)/(thickness+MIN_GAP)));
}

// Heights are measured to the underside. Existing projects keep their original
// nominal shelf pitch (including glass aligned at the upper face).
export function shelfUndersides(spec, section, base, ceiling, thicknesses, floor, hasDrawers=false){
 const limits=spec.shelfLevels?.[section];
 const count=thicknesses.length;
 if(!count)return [];
 if(!limits?.some(Boolean)&&!hasDrawers&&!spec.clearLayout){
   const free=ceiling-base-count*spec.thickness;
   if(free<(count+1)*MIN_GAP)throw Error('Для полок недостаточно высоты.');
   return thicknesses.map((t,i)=>base+Math.round((i+1)*free/(count+1))+(i+1)*spec.thickness-t);
 }
 const levels=limits??Array(count).fill(null);
 if(levels.length!==count)throw Error('Проверьте число высот полок в секции '+(section+1)+'.');
 const out=[];
 let top=base;
 function place(i,bottom){
   if(!Number.isInteger(bottom)||bottom<top+MIN_GAP||bottom+thicknesses[i]>ceiling-MIN_GAP)
     throw Error('Секция '+(section+1)+', полка '+(i+1)+': оставьте чистый проём от 60 мм сверху и снизу.');
   out.push(bottom);top=bottom+thicknesses[i];
 }
 for(let i=0;i<count;){
   if(levels[i]?.mode==='floor'){place(i,levels[i].mm-floor);i++;continue;}
   let end=i,used=0,spaces=1;
   while(end<count&&levels[end]?.mode!=='floor'){
     const level=levels[end];
     if(level!=null&&(level.mode!=='gap'||!Number.isInteger(level.mm)||level.mm<MIN_GAP))
       throw Error('Секция '+(section+1)+', полка '+(end+1)+': проверьте чистый проём.');
     used+=thicknesses[end]+(level?.mm??0);
     if(!level)spaces++;
     end++;
   }
   const boundary=end<count?levels[end].mm-floor:ceiling;
   const tail=end===count?spec.topGaps?.[section]:null;
   if(tail!=null){used+=tail;spaces--;}
   const free=boundary-top-used;
   if(!spaces&&free!==0)throw Error('Освободите один проём для остатка.');
   if(free<MIN_GAP*spaces)throw Error('Секция '+(section+1)+': для заданных полок не хватает '+Math.ceil(MIN_GAP*spaces-free)+' мм.');
   let distributed=0;
   for(;i<end;i++){
     let gap=levels[i]?.mm;
     if(gap==null){gap=Math.round((distributed+1)*free/spaces)-Math.round(distributed*free/spaces);distributed++;}
     place(i,top+gap);
   }
 }
 const tail=spec.topGaps?.[section];
 if(tail!=null&&ceiling-top!==tail)throw Error('Проверьте закреплённый верхний проём.');
 return out;
}
