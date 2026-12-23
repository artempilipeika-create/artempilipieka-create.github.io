import {dividerSeats} from './modus-handle.mjs';
import {framePlan} from './modus-frame.mjs';
import {colors,glass} from './modus-options.mjs';

// The reference is the bottom edge of the finished leaf. Preserve every
// other axis, pane index, handle row and finish when leaving equal spacing.
export function movedDivider(code,W,H,right,option,index,y,precision=1){
 const divs=option.divs.slice(),edge=dividerSeats[code][0]+43;
 if(!Number.isInteger(index)||index<0||index>=divs.length||!Number.isFinite(y))throw Error('Проверьте ось разделителя.');
 const min=Math.floor(Math.max(edge,(divs[index-1]??0)+39))+1;
 const max=Math.ceil(Math.min(H-edge,(divs[index+1]??H)-39))-1;
 if(min>max)throw Error('Для перемещения нужно увеличить расстояние между разделителями.');
 // Dragging snaps to whole mm. Keyboard deltas keep the original fractional
 // axis of equal inserts, including those with a half-millimetre centre.
 if(precision!==1&&precision!==1000)throw Error('Проверьте точность перемещения.');
 divs[index]=Math.min(max,Math.max(min,Math.round(y*precision)/precision));
 const next={...option,divs};delete next.even;
 return {next,min,max,plan:framePlan(code,W,H,right,null,next)};
}

export function dividerEditor(body,code,W,H,right,option,selected,commit){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const holder=document.createElement('div'),tip=document.createElement('small');
 holder.style.cssText='flex:1 1 235px;max-width:100%;min-width:0;text-align:center';
 holder.append(svg,tip);body.prepend(holder);
 svg.setAttribute('role','group');svg.setAttribute('aria-label','Разделители · вид спереди');
 const scale=Math.min(172/W,Math.max(300,option.divs.length*40)/H),w=scale*W,h=scale*H;
 const x=22,bottom=h+20,Y=y=>bottom-y*scale;
 const tone=colors[selected.finish][1],B=dividerSeats[code][0]*scale;
 svg.setAttribute('viewBox','0 0 '+(w+140)+' '+(h+40));
 svg.style.cssText='display:block;width:100%;height:auto;max-height:490px;user-select:none;overflow:visible';
 function add(tag,attrs={},parent=svg){
  const n=document.createElementNS(svg.namespaceURI,tag);
  for(const [a,b] of Object.entries(attrs))n.setAttribute(a,b);
  parent.append(n);return n;
 }
 function rect(x,y,width,height,fill,parent){return add('rect',{x,y,width,height,fill},parent);}
 function text(x,y,value,fill,parent){
  const e=add('text',{x,y,'text-anchor':'middle',fill,'font-size':13,'font-weight':650},parent);
  e.textContent=value;return e;
 }
 const background=add('g'),bars=add('g'),controls=[];
 const value=n=>String(Math.round(n*1000)/1000).replace('.',',');
 const message='Тяните разделитель или его размер. Стрелки ↑ ↓ меняют высоту на 1 мм, Shift — на 10 мм.';
 tip.style.cssText='display:block;text-align:left;color:#395749';tip.textContent=message;
 const live=document.createElement('div');live.setAttribute('role','status');holder.append(live);
 function draw(plan,divs){
  background.replaceChildren();
  rect(x,20,w,h,tone,background);
  for(const [i,p] of plan.panes.entries()){
   const top=Y(p.y+p.height),height=p.height*scale;
   rect(x+B,top,w-2*B,height,glass[selected.glass[i]][1],background);
   if(height>=26&&w-2*B>=50)text(x+w/2,top+height/2+4,value(p.height),
    selected.glass[i]==='graphite'?'white':'#152f29',background);
  }
  let prev=h+40;
  for(let i=0;i<divs.length;i++){
   const y=Y(divs[i]),bar=controls[i],badge=Math.min(prev-31,Math.max(y,17+(divs.length-1-i)*31));
   prev=badge;
   rect(x,y-9.65*scale,w,19.3*scale,tone,background);
   bar.setAttribute('aria-valuenow',divs[i]);
   bar.setAttribute('aria-valuetext',value(divs[i])+' мм от низа');
   bar.setAttribute('transform','translate(0 '+y+')');
   bar.lastChild.setAttribute('transform','translate(0 '+(badge-y)+')');
   bar.lastChild.lastChild.textContent=value(divs[i]);
   bar.querySelector('line').setAttribute('y2',badge-y);
  }
  const p=plan.pull;
  if(p)rect(x+p.x*scale,Y(p.y)-5,80*scale,10,'#b6510b',background);
 }
 const original=framePlan(code,W,H,right,null,option);
 let drag;
 const localY=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()).y;
 const apply=(i,y,precision)=>{
  const {next}=movedDivider(code,W,H,right,option,i,y,precision);
  if(next.divs[i]!==option.divs[i])commit(next);
 };
 option.divs.forEach((v,i)=>{
  const {min,max}=movedDivider(code,W,H,right,option,i,v);
  const bar=add('g',{role:'slider',tabindex:0,'aria-label':'Разделитель '+(i+1)+' от низа, мм',
   'aria-orientation':'vertical','aria-valuemin':Math.min(min,v),'aria-valuemax':Math.max(max,v),'data-modus-axis':i},bars);
  controls.push(bar);bar.style.cssText='cursor:ns-resize;touch-action:none';
  rect(x,-10,w,20,'transparent',bar);
  add('line',{x1:x+w,y1:0,x2:x+w+22,y2:0,stroke:'#397262'},bar);
  const badge=add('g',{},bar);
  rect(x+w+22,-13,82,26,'#125642',badge).setAttribute('rx',6);
  text(x+w+63,5,'','white',badge);
  bar.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   e.preventDefault();e.stopPropagation();bar.setPointerCapture(e.pointerId);
   drag={i,pointer:e.pointerId,start:localY(e),value:v};
  };
  bar.onpointermove=e=>{
   if(drag?.pointer!==e.pointerId||i!==drag.i)return;
   const shift=drag.start-localY(e);
   if(Math.abs(shift)<.5&&drag.value===v)return;
   const {plan,next}=movedDivider(code,W,H,right,option,i,v+shift/scale);
   drag.value=next.divs[i];draw(plan,next.divs);
   live.textContent='Ось '+(i+1)+' · '+value(drag.value)+' мм от низа';
  };
  const cancel=()=>{
   drag=null;live.textContent='';draw(original,option.divs);
  };
  bar.onpointerup=e=>{
   if(drag?.pointer!==e.pointerId||i!==drag.i)return;
   const y=drag.value;cancel();if(y!==v)apply(i,y);
  };
  bar.onpointercancel=bar.onlostpointercapture=e=>{if(drag?.pointer===e.pointerId)cancel();};
  bar.onkeydown=e=>{
   if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();cancel();return;}
   const step=e.shiftKey?10:1;
   const to={ArrowUp:v+step,ArrowDown:v-step,End:max,Home:min}[e.key];
   if(to==null)return;
   e.preventDefault();e.stopPropagation();
   const form=body.closest('form,dialog,section')??body.parentElement;
   apply(i,to,1000);
   form.querySelector('[data-modus-axis="'+i+'"]')?.focus({preventScroll:true});
  };
 });
 draw(original,option.divs);
}
