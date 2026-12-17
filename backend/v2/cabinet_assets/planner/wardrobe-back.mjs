import {backPanel,rearClearance} from './panel-machining.mjs';
import {sectionSpans,panelThickness} from './wardrobe-layout.mjs';

const archived='fb7b270e-66ad-5411-affc-5717b1adf0d6';
const plain=/^(?:л?хдф|l?hdf) (?:kronospan )?(?:[0-9]+(?:[.,]\d+)? *(?:мм|mm) )?(?:белый|черный|серый(?: u708\/u5034)?|светло-серый|бежевый|антрацит|ламинированная белая|без покрытия|шлифованная|холодный серый, 1 сторона|egger 4mm light grey u708 st9 melamine-faced chipboard)(?:[, ]+\d+ *[хx×] *\d+ *(?:мм|mm))?(?: 191)?$/u;

export function backPieces(s,back=backPanel(s)){
 if(s.backDivider==null)return back?[back]:[];
 const i=s.backDivider;
 if(!back||s.backThickness||s.desk||s.dresser||s.kitchenModel||!Number.isInteger(i)||i<0||i>=s.sections-1)
  throw Error('Для стыка ХДФ нужна внутренняя стойка. Выберите другую стойку или цельную стенку.');
 if(Math.abs(back.z+1.5+s.depth/2-rearClearance(s))>.001)
  throw Error('ХДФ не прилегает к стойке. Проверьте отступ и ширину паза.');
 const seam=sectionSpans(s)[i].right-s.width/2,left=back.x-back.length/2,right=left+back.length;
 const pieces=[[left,seam],[seam,right]].map(([a,b])=>({...back,length:b-a,x:(a+b)/2}));
 if(pieces.some(p=>p.length<100))throw Error('Для каждой части ХДФ нужно не менее 100 мм.');
 return pieces;
}

// The two edges land on opposite halves of the post. Stagger nail rows to
// avoid coincident fixings. The outer mounting method remains unchanged.
export function seamNails(s){
 const bottom=s.bottomFit==='none'?0:panelThickness(s,'bottom');
 const h=s.height-bottom-panelThickness(s,'top');
 const count=Math.ceil(Math.max(0,h-100)/100)+1;
 const step=(h-100)/Math.max(1,count-1);
 return [0,1].map(side=>Array.from({length:count},(_,i)=>Math.round(bottom+50+i*step+(side?15:-15))));
}
export function seamNote(s,side){
 const levels=seamNails(s)[side];
 return 'Стык ХДФ на стойке '+(s.backDivider+1)+' · '+(side?'левый':'правый')+' край. Гвозди 1,4×25 арт. 16181, '+levels.length+
  ' шт. Ось в '+s.thickness/4+' мм от стыка. От низа корпуса, мм — '+levels.join(', ')+'.';
}

export function backFit(s,material){
 if(!s.back||s.backThickness||s.desk||s.dresser||s.kitchenModel)return null;
 const standard=!material||material.variant_id===archived;
 const L=(standard?2800:Number(material.length))-20,W=(standard?2070:Number(material.width))-20;
 if(!(L>0&&W>0))return null;
 const m=material??{},name=(m.name??'').toLowerCase().replaceAll('ё','е').trim().replace(/\s+/g,' ');
 const rotate=standard||m.rotation!==false&&(['none','width'].includes(m.grain)||
  m.grain==null&&['HDF','ХДФ','ЛХДФ'].includes((m.family??m.type??'').toUpperCase())&&m.texture!==true&&(m.texture===false||plain.test(name)));
 const fits=p=>p.length<=L&&p.width<=W||rotate&&p.length<=W&&p.width<=L;
 const back=backPanel(s),full=fits(back),options=[];
 let reason='';
 if(!full||s.backDivider!=null)for(let i=0;i<s.sections-1;i++){
  try{
   const pieces=backPieces({...s,backDivider:i},back);
   if(pieces.every(fits))options.push({i,pieces,axis:sectionSpans(s)[i].right});
  }catch(e){reason=e.message;}
 }
 options.sort((a,b)=>Math.abs(a.axis-s.width/2)-Math.abs(b.axis-s.width/2));
 if(!options.length&&!reason)reason=back.width>Math.max(W,rotate?L:0)?'Высота стенки слишком велика даже после деления по вертикали. Выберите больший лист или уменьшите высоту.':
  s.sections<2?'Добавьте внутреннюю стойку на шаге «Полки» или выберите больший лист.':'Переместите стойку ближе к середине или выберите больший лист.';
 return {back,L,W,rotate,full,options,reason};
}

export function backFitControls(parent,f,material,change){
 parent.replaceChildren();
 let fit;
 try{fit=backFit(f,material);}catch(e){parent.textContent=e.message;return;}
 const split=f.backDivider!=null;
 parent.hidden=!split&&(!fit||fit.full);
 if(parent.hidden)return;
 const add=(tag,label)=>{const a=document.createElement(tag);a.textContent=label;parent.append(a);return a;};
 if(fit){
  const {back,L,W,options,full,rotate}=fit;
  add('strong','ХДФ '+back.length+' × '+back.width+' мм · полезный лист '+L+' × '+W+' мм'+(rotate?' с поворотом':' по направлению текстуры'));
  if(!full)add('p','Цельная стенка не помещается. '+(options.length?'Стык можно закрепить на внутренней стойке.':fit.reason));
  if(split&&!options.some(o=>o.i===f.backDivider))add('p','Текущее деление не помещается на листе. Измените деление или формат.');
  for(const {i,pieces,axis} of options){
   const active=i===f.backDivider;
   const control=add('button',(active?'Стык':'Разделить')+' по стойке '+(i+1)+' · '+axis+' мм слева');
   control.type='button';control.disabled=active;control.onclick=()=>change(i);
   add('small',pieces.map(p=>p.length+' × '+p.width).join(' и ')+' мм · гвозди 1,4×25 по обе стороны стыка, по '+seamNails(f)[0].length+' шт.');
  }
 }
 if(split){const b=add('button','Вернуть цельную стенку');b.type='button';b.onclick=()=>change(null);}
}
