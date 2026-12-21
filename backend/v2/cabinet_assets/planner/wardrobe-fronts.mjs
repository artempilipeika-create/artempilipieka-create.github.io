import {kbDrop} from './kitchen-upper-kb.mjs';
import {frameInfo,framePlan} from './modus-frame.mjs';
import z1 from './wardrobe-z1-data.json' with {type:'json'};
import {cuttingSize} from './blanks-model.mjs';

// Closed overlay fronts, measured from the lower left corner of the carcass.
// Dimensions include finished edging on all four edges. Feet are below this datum.
export function overlayFronts({width,height,kitchenModel,kitchenKB},count){
  if(![1,2].includes(count))throw Error('Выберите одну или две створки.');
  const minimumHeight=kitchenModel==='wall-loft'?150:200;
  if(!Number.isInteger(width)||width<200||!Number.isInteger(height)||height<minimumHeight)
    throw Error('Проверьте габариты корпуса.');
  const edgeGap=1.5,meetingGap=3;
  const leafWidth=(width-2*edgeGap-(count-1)*meetingGap)/count;
  const bottom=kitchenKB?-kbDrop:edgeGap;
  const leafHeight=height-edgeGap-bottom;
  const edges='1111',edgeThickness=1;
  const cut=cuttingSize({length:leafHeight,partWidth:leafWidth,edges,blank_edge_thickness_mm:edgeThickness});
  return Array.from({length:count},(_,i)=>({
    left:edgeGap+i*(leafWidth+meetingGap),bottom,
    width:leafWidth,height:leafHeight,edges,edgeThickness,cut:{...cut}
  }));
}

export const primeHinge={
 article:'112595',file:'Петля PRIME 3D, накладная с доводчиком, 45 мм, h0 clip-on саморез (112595).fr3d',
 sha:'fa4fb4dfa6310cdec87d25d683a7d5e1d5923470bed7ae25c3f35923cf7166a8'
};

// Four aluminium mitres are measured at their long points. The pane is 4 mm glass.
const Z1_KG_PER_MM=z1.front.estimatedKgPerMetre/1000;
// Published AKS chart for a 35 mm cup and a door up to 600 mm wide.
export function hingeLoad(width,height,massKg,frame,vmud=false,brand='AKS',option){
 if(frameInfo(frame)){
  const {count,mass}=framePlan(frame,width,height,false,massKg,option);
  return {count,mass};
 }
 if(frame==='Z1'){
  const mass=massKg??(width-27.5)*(height-27.5)*.00001+2*(width+height)*Z1_KG_PER_MM;
  const level=[[750,6],[1500,12],[2000,17],[2500,22]].findIndex(([h,kg])=>height<=h&&mass<=kg);
  if(width>600||mass<=0||level<0)throw Error('Для рамки Z1 шире 600 мм, выше 2500 мм или тяжелее 22 кг нужен отдельный подбор петель Blum.');
  return {mass,count:level+2};
 }
 const mass=massKg??width*height*18*700/1e9;
 const levels=brand==='Blum'?[[750,6],[1500,12],[2000,17],[2400,22]]:[[900,8],[1600,13],[2000,17],[2400,22]];
 const level=levels.findIndex(([h,m])=>height<=h&&mass<=m);
 // ВМУД1-1000 has a 626 mm leaf on blind-panel hinges, separate from PRIME overlay hinges.
 if(width>(vmud?626:600))throw Error('Ширина створки '+String(width).replace('.',',')+' мм. Для петель PRIME допустимо до 600 мм на створку.');
 if(mass<=0||level<0)throw Error('Таблица AKS Ø35 охватывает створки до 600 × 2400 мм и до 22 кг. Проверьте размеры и массу одной створки.');
 return {mass,count:level+2};
}

export function hingeAxes(height,count,offset,shelves=[]){
 const span=height-2*offset,step=span/(count-1);
 if(step<64)throw Error('Между крайними петлями недостаточно места. Проверьте высоту и отступ.');
 const free=y=>shelves.every(([lo,hi])=>y+31<lo||y-31>hi);
 const axes=[];
 for(let i=0;i<count;i++){
   const end=i===0||i===count-1,ideal=end?(i?height-offset:offset):Math.round(offset+i*step);
   let y=ideal;
   if(!free(y)&&!end){
     // Search only this hinge's share of the span and keep neighbouring cups clear.
     const radius=Math.floor((step-64)/2);y=null;
     for(let d=1;d<=radius&&y===null;d++)for(const candidate of [ideal-d,ideal+d]){
       if(free(candidate)){y=candidate;break;}
     }
   }
   if(y===null||!free(y))throw Error('Петля пересекается с полкой. Измените отступ 90/130 мм или положение полки.');
   axes.push(y);
 }
 return axes;
}
