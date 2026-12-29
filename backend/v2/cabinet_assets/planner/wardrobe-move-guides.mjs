import {sectionSpans,panelThickness} from './wardrobe-layout.mjs';
import {supportPreview} from './wardrobe-sheet-art.mjs';
import {handlePlacement} from './wardrobe-door-layout.mjs';
import {shelfAddress,minimumClearWidth,widthLocked} from './wardrobe-cells.mjs';

const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
const node=(tag,attrs)=>{
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
 return el;
};
export function openingBounds(fields,cell,geometry,width){
 const g=geometry,i=width?g.widthIndex:g.index;
 const values=width?g.widths:g.sizes,j=i+1<values.length?i+1:i-1;
 const min=width?minimumClearWidth(fields,g.local):g.min;
 const max=width?values[i]+values[j]-min:g.max;
 const locked=width?(widthLocked(fields,cell)||!g.local&&fields.widthLocks?.some(v=>v!=null)||g.local&&g.zone?.columnLocks?.includes(j)):g.reason;
 return {current:values[i],other:values[j],low:min-values[i],high:max-values[i],locked:!!locked};
}
export function collectStops(built,cell,g,width,bounds){
 const {spec,parts}=built,t=spec.thickness,post=g.local?(g.zone?.postStock??18):t,points=[],seen=new Set();
 const offer=(n,label)=>{
  const delta=Math.round(n);
  if(!Number.isFinite(n)||Math.abs(n-delta)>.001||delta<bounds.low||delta>bounds.high||seen.has(delta))return;
  seen.add(delta);points.push({delta,label});
 };
 const middle=(bounds.other-bounds.current)/2;
 offer(Math.round(middle),Number.isInteger(middle)?'По центру · равные просветы':'Центр ниши · округлено до 1 мм');
 const source=parts.find(p=>p.key===shelfAddress(spec,cell))?.item;
 let axis;
 if(width){
  const spans=sectionSpans(spec),s=spans[cell.section];
  axis=g.local?s.left+(cell.section===0?panelThickness(spec,'left'):t/2)+g.widths.slice(0,g.widthIndex+1).reduce((a,b)=>a+b,0)+(g.widthIndex+.5)*post:s.right;
  axis-=spec.width/2;
 }else if(source)axis=source.elevation_mm+source.height/2;
 const fromBoard=n=>n-axis;
 for(const {item:p,key} of parts){
  if(p===source&&!width)continue;
  const start=width?p.x-p.width/2:p.elevation_mm,end=start+(width?p.width:p.height);
  const mid=(start+end)/2;
  const isFace=p.blank_axis==='front',parallel=width?p.blank_axis==='side':p.blank_axis==='horizontal';
  if(isFace){
   offer(fromBoard(mid),'Центр фасада');
   const handle=spec.front?.handles?.[key]??(key.startsWith('mezz-door-')?spec.surround?.upper?.handle:null);
   if(handle)try{const a=handlePlacement(p,handle);offer(fromBoard(start+(width?a.x:a.y)),'Ось ручки');}catch{}
  }
  if(parallel)offer(fromBoard(mid),width?'Ось соседней перегородки':'Ось соседней полки');
  if(parallel||isFace||key.startsWith('custom-')){
   const half=width?post/2:(source?.height??t)/2;
   offer(fromBoard(start+half),'По ближней кромке детали');
   offer(fromBoard(end-half),'По дальней кромке детали');
  }
 }
 for(const h of built.hingeLocations??[])offer(fromBoard(width?h.x:h.y),'Ось петли');
 const values=width?g.widths:g.sizes;
 const i=width?g.widthIndex:g.index;
 for(const [j,n] of values.entries())if(j!==i&&j!==i+1){
  offer(n-bounds.current,'Повторить просвет '+fmt(n)+' мм');
  offer(bounds.other-n,'Повторить просвет '+fmt(n)+' мм');
 }
 return points;
}
export function closestStop(points,raw,tolerance){
 let best;
 for(const p of points){
  const d=Math.abs(raw-p.delta);
  if(d<=tolerance&&(!best||d<Math.abs(raw-best.delta)))best=p;
 }
 return best;
}
export function suggestedAdjustments(bounds,requested){
 if(bounds.locked)return [];
 const {current,other,low,high}=bounds;
 const out=[Math.max(low,Math.min(high,requested)),Math.round((other-current)/2)];
 return [...new Set(out)].filter(d=>Number.isSafeInteger(d)&&d!==requested&&d!==0&&d>=low&&d<=high);
}
export function prepareMove(ui,drag,geometry){
 const {target,width,cell}=drag,svg=target.ownerSVGElement;
 const bounds=drag.bounds=openingBounds(ui.fields,cell,geometry,width);
 const points=drag.points=collectStops(ui.previewBuilt,cell,geometry,width,bounds);
 const box=target.getBBox(),k=Number(target.dataset.scale),v=svg.viewBox.baseVal;
 const x=box.x+box.width/2,y=box.y+box.height/2;
 const thick=Math.max(2,k*(width&&geometry.local?(geometry.zone?.postStock??18):ui.fields.thickness));
 const rect={x:width?x-thick/2:box.x,y:width?box.y:y-thick/2,width:width?thick:box.width,height:width?box.height:thick,rx:.5};
 const layer=node('g',{'pointer-events':'none','data-move-preview':'',visibility:'hidden'});
 const origin=node('rect',{...rect,'stroke-dasharray':'3 2',stroke:'#32463d',fill:'none'});
 const live=node('rect',{...rect,fill:'#b7dcf6',stroke:'#1b6197'});
 const guide=node('line',{x1:width?x:v.x,x2:width?x:v.x+v.width,y1:width?v.y:y,y2:width?v.y+v.height:y,
  stroke:'#14735c','stroke-dasharray':'3 2',visibility:'hidden'});
 layer.append(origin,guide,live);svg.append(layer);
 // Show the actual member changing length next to the moving support.
 const span=drag.edge?.querySelector('rect')?.getBBox();
 const left=span&&x<span.x+span.width/2;
 const member=span&&node('rect',{x:span.x,y:span.y+span.height/2-thick/2,width:span.width,height:thick,rx:.5,fill:'#c8eadc',stroke:'#11674b'});
 if(member)layer.append(member);
 let timer;
 const conflict=message=>{
  drag.issue=message;
  layer.toggleAttribute('data-move-conflict',!!message);
  live.setAttribute('stroke',message?'#b43022':'#1b6197');
  live.setAttribute('fill',message?'#ffada0':'#b7dcf6');
 };
 const linked=!width&&cell.column==null?supportPreview(ui,cell.section,cell.level,target):null;
 drag.cleanup=()=>{clearTimeout(timer);layer.remove();linked?.(0);};
 drag.update=(raw,free,check)=>{
  const snap=!free&&closestStop(points,raw,Math.min(40,5/drag.scale));
  const delta=drag.delta=snap?snap.delta:raw;
  const translation='translate('+(width?delta*k:0)+' '+(width?0:-delta*k)+')';
  layer.setAttribute('visibility','visible');guide.setAttribute('visibility',snap?'visible':'hidden');
  for(const n of [live,guide,target])n.setAttribute('transform',translation);
  linked?.(-delta*k);
  if(member){
   member.setAttribute('width',Math.max(1,span.width+(left?-1:1)*delta*k));
   if(left)member.setAttribute('x',span.x+delta*k);
  }
  target.classList.add('moving');
  const current=drag.shown,other=bounds.other+bounds.current-current;
  const labels=width?['Слева','справа']:['Снизу','сверху'];
  const caption=(snap?snap.label+' · ':'')+labels[0]+' '+fmt(current)+' → '+fmt(current+delta)+' мм · '+labels[1]+' '+fmt(other)+' → '+fmt(other-delta)+' мм';
  const display=message=>{conflict(message);ui.description.textContent=caption+(message?' · '+message:'');};
  clearTimeout(timer);
  if(bounds.locked)display('Размер зафиксирован.');
  else if(delta<bounds.low||delta>bounds.high)display('Допустимо от '+(bounds.current+bounds.low)+' до '+(bounds.current+bounds.high)+' мм.');
  else{
   display('');
   timer=setTimeout(()=>{if(!layer.isConnected)return;try{check(delta);}catch(error){display(error.message);}},120);
  }
  return delta;
 };
}
export function moveConflict(ui,drag,reason,verify,apply){
 const {bounds,delta}=drag,fields=ui.fields,host=ui.drawing.parentElement;
 host.querySelector('[data-move-choice]')?.remove();
 const box=document.createElement('div');box.className='partition-choice';box.dataset.moveChoice='';
 box.setAttribute('role','group');box.setAttribute('aria-label','Проверка перемещения');
 const message=document.createElement('p');message.textContent=reason;message.style.color='#a4271f';box.append(message);
 const button=(title,run)=>{
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.onclick=()=>{box.remove();if(ui.fields===fields&&!ui.busy)run();};box.append(b);
 };
 for(const d of suggestedAdjustments(bounds,delta)){
  try{verify(d);}catch{continue;}
  button((drag.width?'Ширина ':'Высота ')+fmt(bounds.current+d)+' мм · '+(d>0?'+':'')+fmt(d)+' мм',()=>apply(d));
 }
 button('Вернуть как было',()=>ui.draw());
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();box.remove();ui.draw();}});
 host.append(box);box.querySelector('button').focus({preventScroll:true});
}
