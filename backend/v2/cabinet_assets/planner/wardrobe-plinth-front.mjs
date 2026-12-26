import {plinthFoot,plinthPanel} from './plinth-options.mjs';

// The case datum is the underside of the bottom, not the top of the plinth
// board (which finishes 3 mm below it). No value means the legacy layout.
export const canCoverPlinth=s=>!s.kitchenModel&&!s.desk&&!s.dresser&&!s.coupeMS161&&!!plinthFoot(s);
export function coveredDoors(s,rows,stock){
 const gap=s.feet?.floorGapMm;
 if(gap==null)return rows;
 const panel=plinthPanel(s);
 if(!canCoverPlinth(s)||s.bottomFit==='none')throw Error('Для перекрытия цоколя нужен распашной шкаф с дном и цокольными опорами.');
 if(!Number.isFinite(gap)||gap<=0||!Number.isInteger(2*gap)||gap>=(s.elevation??0)+panel.height)
  throw Error('Укажите зазор от пола больше 0 и меньше высоты цокольной планки с шагом 0,5 мм.');
 if(!s.front)return rows;
 if(s.feet.front<=30+s.thickness)throw Error('Фасад касается цоколя. Увеличьте отступ передних опор.');
 const bottom=gap-(s.elevation??0)-plinthFoot(s).height;
 let lowered=false;
 const doors=rows.map((leaf,i)=>{
  // Never move a shelf seam, a top door or a face above external drawers.
  if(leaf.key.startsWith('door-upper-'))return leaf;
  const h=s.front.hinges?.[leaf.key];
  if(stock[i].bottom>2||h?.special||['MF 10','MF 20','MF 50','MF 70'].includes(h?.modusFrame))
   throw Error('Для закрытого цоколя нужна накладная нижняя дверь без наружной шуфляды и без петель в дне.');
  const height=Math.round((leaf.height+leaf.bottom-bottom)*1000)/1000;
  lowered=true;
  return {...leaf,bottom,height,...(leaf.cut?{cut:{...leaf.cut,length:height}}:{})};
 });
 if(!lowered)throw Error('Для перекрытия цоколя добавьте нижнюю дверь.');
 return doors;
}
