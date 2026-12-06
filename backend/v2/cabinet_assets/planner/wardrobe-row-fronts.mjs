import {sectionSpans} from './wardrobe-layout.mjs';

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

export function rowDoorSpans(s){
 const f=s.front,center=rowSupport(s).x,keys=rowLeafKeys(f);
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
