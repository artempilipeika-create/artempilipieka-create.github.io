import {sectionSpans} from './wardrobe-layout.mjs';

const firstLeft='door-section-0-left',firstRight='door-section-0-right';
const lastLeft='door-section-1-left',lastRight='door-section-1-right';
const triples=[firstLeft,firstRight,lastRight],quads=[firstLeft,firstRight,lastLeft,lastRight];
export const rowFrontMode=mode=>mode==='triple'||mode==='four';
export const rowLeafKeys=mode=>mode==='triple'?triples:quads;
export const rowInnerHinge=key=>key===firstRight||key===lastLeft;

export function rowSupport(s){
 const axes=sectionSpans(s).slice(0,-1).map(span=>span.right);
 if(!axes.length)throw Error('Для трёх или четырёх фасадов в ряд нужна внутренняя стойка.');
 const target=s.width*(s.front.swing==='triple'?2/3:.5);
 const index=s.front.hingeDivider??axes.reduce((best,x,i)=>Math.abs(x-target)<Math.abs(axes[best]-target)?i:best,0);
 if(axes[index]==null)throw Error('Выберите существующую стойку для фасадов.');
 return {index,x:axes[index]};
}

export function rowDoorSpans(s){
 const center=rowSupport(s).x,keys=rowLeafKeys(s.front.swing);
 // A meeting line on the half-millimetre grid keeps panel sizes manufacturable.
 const seams=[0,Math.round(center)/2,center];
 if(keys.length===4)seams.push(Math.round(center+s.width)/2);
 seams.push(s.width);
 return keys.map((key,i)=>({key,left:seams[i],right:seams[i+1],side:key.endsWith('left')?'left':'right'}));
}
