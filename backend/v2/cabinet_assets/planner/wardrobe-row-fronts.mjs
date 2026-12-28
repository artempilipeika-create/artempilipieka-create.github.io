import {sectionSpans,panelThickness,sectionWidths} from './wardrobe-layout.mjs';
import {designShelfGap} from './shelf-choices.mjs';
import {rowGap,onDivider,hingeProduct,middleDivider} from './wardrobe-hinge-layout.mjs';

const firstLeft='door-section-0-left',firstRight='door-section-0-right';
const lastLeft='door-section-1-left',lastRight='door-section-1-right';
const leftPair=[firstLeft,firstRight,lastRight],rightPair=[firstLeft,lastLeft,lastRight];
const quads=[firstLeft,firstRight,lastLeft,lastRight];
export const rowFrontMode=mode=>mode==='triple'||mode==='four';
export const rowLeafKeys=f=>f.swing==='triple'?(f.pairSide==='right'?rightPair:leftPair):quads;
export const rowOpening=(f,key)=>f.rowOpenings?.[key]??(key.endsWith('left')?'left':'right');
export function rowInnerHinge(f,key){
 const end=rowOpening(f,key)==='left'?firstLeft:lastRight;
 return key!==end;
}
export const rowDividerAxes=s=>sectionSpans(s).slice(0,-1).map(span=>span.right);

export function rowSupport(s){
 const axes=rowDividerAxes(s);
 if(!axes.length)throw Error('Для трёх или четырёх фасадов в ряд нужна внутренняя стойка.');
 const target=s.width*(s.front.swing==='triple'?(s.front.pairSide==='right'?1/3:2/3):.5);
 const index=s.front.hingeDivider??axes.reduce((best,x,i)=>Math.abs(x-target)<Math.abs(axes[best]-target)?i:best,0);
 if(axes[index]==null)throw Error('Выберите существующую стойку для фасадов.');
 return {index,x:axes[index]};
}

export function widthBands(f){
 if(!f)return [];
 if(rowFrontMode(f.swing))return [{label:'',keys:rowLeafKeys(f)}];
 const d=f.division;
 if(!d)return f.swing==='pair'?[{label:'',keys:['door-left','door-right']}]:[];
 if(d.scope!=='all')return [];
 return [['above','upper','Верх'],['below','lower','Низ']].flatMap(([mode,band,label])=>
   d[mode]==='pair'?[{label,keys:['door-'+band+'-left','door-'+band+'-right']}]:[]);
}

// Boundaries are the seam axes. Inputs are finished sizes, without reveals.
export function widthPlan(s,keys,mode=s.front.widthMode,values=s.front.leafWidths){
 const f=s.front,n=keys.length,base=panelThickness(s,'left')+s.thickness/2;
 const pivot=n>2?(f.swing==='triple'&&f.pairSide==='right'?1:2):
   keys.some(k=>onDivider(f,k))||s.sections===2&&keys.some(k=>hingeProduct(f,k).kind==='inset')?1:0;
 const offsets=keys.map((key,i)=>{
  const inset=hingeProduct(f,key).kind==='inset';
  return [i,i+1].map(j=>j===0||j===n?1.5+(inset?(s.partFits?.[j===0?'left':'right']?.stock??s.thickness):0):
    inset&&j===pivot?1.5+s.thickness/2:rowGap(f,keys[j-1],keys[j])/2);
 });
 const total=s.width-offsets.flat().reduce((a,b)=>a+b,0);
 const seams=[0],widths=[];
 let used=0;
 for(let i=0;i<n;i++){
  const [a,b]=offsets[i],start=seams[i]+a;
  let end=s.width;
  if(i<n-1){
   if(mode==='manual')end=start+values?.[keys[i]]+b;
   else{
    const target=start+total*(i+1)/n-used+b;
    end=i+1===pivot?base+Math.round(target-base):Math.round(target*2)/2;
   }
  }
  widths.push(end-start-b);used+=widths[i];seams.push(end);
 }
 return {widths,total,seams,pivot,base};
}

function checkSizes(plan){
 const bad=plan.widths.findIndex(w=>!Number.isFinite(w)||w<=0||w>600||!Number.isInteger(2*w));
 if(bad>=0)throw Error('Фасад '+(bad+1)+' · проверьте остаток. Нужна ширина больше 0 и до 600 мм с шагом 0,5 мм.');
 if(plan.pivot&&!Number.isInteger(plan.seams[plan.pivot]-plan.base))
  throw Error('Для стыка на стойке нужен целый размер секции. Измените ширину на 0,5 мм.');
}
export function widthSeams(s,keys){
 const plan=widthPlan(s,keys);checkSizes(plan);
 if(plan.pivot&&middleDivider(s).x!==plan.seams[plan.pivot])
  throw Error('Стык фасадов не совпадает со стойкой. Примените ширины или выберите «По секциям».');
 return plan.seams;
}

// Only the supporting post follows an explicit width plan. Never partially
// move posts if a width is temporarily invalid while the user is typing.
export function refitFrontWidths(s){
 if(!s.front?.widthMode)return;
 const draft={...s,front:{...s.front}};
 setFrontWidths(draft,s.front.widthMode,s.front.leafWidths);
 if(draft.dividerPositions)s.dividerPositions=draft.dividerPositions;
 if(draft.front.hingeDivider!=null)s.front.hingeDivider=draft.front.hingeDivider;
}

export function setFrontWidths(s,mode,values){
 const f=s.front;
 delete f.widthMode;delete f.leafWidths;
 if(mode==='sections')return;
 f.widthMode=mode;
 if(mode==='manual')f.leafWidths={...values};
 let axis;
 for(const {keys} of widthBands(f)){
  const plan=widthPlan(s,keys);checkSizes(plan);
  if(!plan.pivot)continue;
  const x=plan.seams[plan.pivot];
  if(axis!=null&&axis!==x)throw Error('Петли обоих рядов крепятся к одной стойке. Совместите стыки или выберите наружные петли.');
  axis=x;
  const {index}=middleDivider(s);
  const positions=rowDividerAxes(s).map(v=>v-plan.base);
  positions[index]=axis-plan.base;
  if(positions.length>1)f.hingeDivider=index;
  s.dividerPositions=positions;
  if(sectionWidths(s).some(w=>w-2*designShelfGap(s)<100))throw Error('После смещения стойки нужно оставить не менее 100 мм для каждой полки.');
 }
}

export function rowDoorSpans(s){
 const f=s.front,center=rowSupport(s).x,keys=rowLeafKeys(f);
 if(f.widthMode){
  const seams=widthSeams(s,keys);
  return keys.map((key,i)=>({key,left:seams[i],right:seams[i+1],side:rowOpening(f,key)}));
 }
 // A meeting line on the half-millimetre grid keeps panel sizes manufacturable.
 const seams=[0];
 if(keys.includes(firstRight))seams.push(Math.round(center)/2);
 seams.push(center);
 if(keys.includes(lastLeft))seams.push(Math.round(center+s.width)/2);
 seams.push(s.width);
 return keys.map((key,i)=>({key,left:seams[i],right:seams[i+1],side:rowOpening(f,key)}));
}

export function rowMount(s,leaf,side=leaf.side){
 const x=leaf[side];
 if(x===0||x===s.width)return side;
 const index=rowDividerAxes(s).indexOf(x);
 return index<0?null:'divider-'+index;
}
