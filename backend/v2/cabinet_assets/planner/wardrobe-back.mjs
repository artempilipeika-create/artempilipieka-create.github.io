import {backPanel,rearClearance} from './panel-machining.mjs';
import {sectionSpans,panelThickness} from './wardrobe-layout.mjs';

const archived='fb7b270e-66ad-5411-affc-5717b1adf0d6';
const plain=/^(?:л?хдф|l?hdf) (?:kronospan )?(?:[0-9]+(?:[.,]\d+)? *(?:мм|mm) )?(?:белый|черный|серый(?: u708\/u5034)?|светло-серый|бежевый|антрацит|ламинированная белая|без покрытия|шлифованная|холодный серый, 1 сторона|egger 4mm light grey u708 st9 melamine-faced chipboard)(?:[, ]+\d+ *[хx×] *\d+ *(?:мм|mm))?(?: 191)?$/u;

export function backPieces(s,back=backPanel(s)){
 if(s.kitchenSample==='microwave'&&back){
  const y=18+364+9;
  return [{...back,y,width:back.width+back.y-y}];
 }
 if(s.backGrid){
  if(!back||s.backMount||s.backThickness||s.desk||s.dresser||s.kitchenModel||s.coupeMS161||s.backPanels||s.backDivider!=null)
   throw Error('Для разрезов выберите накладную заднюю стенку ХДФ.');
  const cells=(axis,max)=>{
   const cuts=s.backGrid[axis];
   if(!Array.isArray(cuts)||cuts.length>5||cuts.some(v=>!Number.isFinite(v)||!Number.isInteger(2*v)))
    throw Error('До пяти стыков каждого направления, шаг 0,5 мм.');
   return [...cuts,max].map((v,i)=>{
    const start=i?cuts[i-1]:0;
    if(v-start<100)throw Error('Для каждой части ХДФ нужно не менее 100 мм по обеим сторонам.');
    return [start,v-start];
   });
  };
  const xs=cells('x',back.length),ys=cells('y',back.width);
  if(xs.length*ys.length===1)throw Error('Укажите положение стыка ХДФ.');
  return ys.flatMap(([dy,width],row)=>xs.map(([dx,length],col)=>({...back,row,col,length,width,
    x:back.x-back.length/2+dx+length/2,y:back.y+dy})));
 }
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
   const pieces=backPieces({...s,backDivider:i,backGrid:undefined},back);
   if(pieces.every(fits))options.push({i,pieces,axis:sectionSpans(s)[i].right});
  }catch(e){reason=e.message;}
 }
 options.sort((a,b)=>Math.abs(a.axis-s.width/2)-Math.abs(b.axis-s.width/2));
 if(!options.length&&!reason)reason=back.width>Math.max(W,rotate?L:0)?'Высота стенки слишком велика даже после деления по вертикали. Выберите больший лист или уменьшите высоту.':
  s.sections<2?'Добавьте внутреннюю стойку на шаге «Полки» или выберите больший лист.':'Переместите стойку ближе к середине или выберите больший лист.';
 return {back,L,W,rotate,full,options,reason,fits};
}

export function backFitControls(parent,f,material,change){
 parent.replaceChildren();
 let fit;
 try{fit=backFit(f,material);}catch(e){parent.textContent=e.message;return;}
 const split=f.backDivider!=null;
 parent.hidden=Boolean(f.backGrid||f.backPanels)||!split&&(!fit||fit.full);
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

// Positions are finished dimensions on the sheet, from the left and bottom.
// Re-evaluate the actual supports after every edit. A moved or missing shelf
// must never turn a manual joint into an implicitly verified fastener.
export function rearSupports(built){
 const {spec:s,parts}=built,back=backPanel(s);
 const xs=sectionSpans(s).slice(0,-1).map(span=>span.right-(s.width-back.length)/2);
 const first=parts.find(p=>p.key==='back'||p.key==='back-grid-0-0');
 const shelves=new Map();
 if(first)for(const {key,item} of parts){
  const m=/^shelf-(\d+)-(\d+)$/.exec(key);
  if(!m||item.blank_shelf&&!item.blank_shelf.startsWith('board/')||
     Math.abs(item.z-item.depth/2+s.depth/2)>.01)continue;
  const pos=item.elevation_mm+item.height/2-first.item.elevation_mm;
  if(!shelves.has(pos))shelves.set(pos,new Set());
  shelves.get(pos).add(Number(m[1]));
 }
 const ys=[...shelves].filter(([,sections])=>sections.size===s.sections).map(([v])=>v).sort((a,b)=>a-b);
 return {x:xs,y:ys};
}

export function rearEditor(ui,box,built,openings){
 const f=ui.fields,s=built?.spec??f;
 box.replaceChildren();
 if(!f.back||ui.isDresser||ui.isDesk||ui.isCoupe)return;
 const rear=element('details'),elementTitle='Разрезы и вырезы задней стенки';
 function element(tag,text,parent){
  const n=document.createElement(tag);if(text)n.textContent=text;parent?.append(n);return n;
 }
 function button(parent,text,fn){
  const n=element('button',text,parent);n.type='button';n.onclick=fn;return n;
 }
 rear.className='shelf-division';
 element('summary',elementTitle,rear);
 rear.open=Boolean(ui.rearExpanded||f.backGrid||ui.openingKey?.startsWith('back'));
 rear.ontoggle=()=>{if(rear.isConnected)ui.rearExpanded=rear.open;};
 box.append(rear);
 const grid=f.backGrid??{x:[],y:[]};
 const panels=built?.parts.filter(p=>/^back(?:-grid-[0-5]-[0-5]|-section-[0-3]|-right)?$/.test(p.key))??[];
 const hasHoles=Object.keys(f.cutouts??{}).some(k=>/^back(?:$|-)/.test(k));
 if(!f.backPanels&&!f.backMount&&!f.backThickness&&f.backDivider==null){
  const back=backPanel(s),W=back.length,H=back.width;
  const fit=backFit(s,ui.materials?.back);
  if(fit)element('small','ХДФ '+W+' × '+H+' мм · полезный лист '+fit.L+' × '+fit.W+' мм'+(fit.rotate?' с поворотом':' по текстуре'),rear);
  if(fit&&!fit.full&&!f.backGrid)rear.open=true;
  const axes=['x','y'],title={x:'Слева',y:'Снизу'},limits={x:W,y:H};
  const supports=built?rearSupports(built):{x:[],y:[]};
  if(!(W>0&&H>0&&Number.isFinite(W)&&Number.isFinite(H))){
   element('small','Уточните размеры корпуса.',rear);return;
  }
  const feedback=element('small',null);feedback.setAttribute('role','status');
  const apply=next=>{
   try{
    if(hasHoles)throw Error('Сначала снимите вырезы на задней стенке. При изменении разрезов их координаты могут сместиться.');
    if(next.x.length||next.y.length){
     backPieces({...s,backGrid:next});
     f.backGrid=next;
    }else delete f.backGrid;
    ui.rearExpanded=true;ui.view='back';ui.changed(true);
   }catch(e){feedback.textContent=e.message;}
  };
  const propose=(axis,value,i=-1)=>({...grid,[axis]:[...grid[axis].filter((_,j)=>i!==j),...(value==null?[]:[value])].sort((a,b)=>a-b)});
  const suggested=element('div',null,rear);
  for(const a of axes)for(const v of supports[a]){
   if(grid[a].includes(v))continue;
   const candidate=propose(a,v);
   let pieces;try{pieces=backPieces({...s,backGrid:candidate});}catch{continue;}
   const ok=fit&&!fit.full&&pieces.every(fit.fits);
   button(suggested,(a==='x'?'По стойке · ':'По полке · ')+v+' мм '+title[a].toLowerCase()+(ok?' · помещается':''),()=>apply(candidate));
  }
  element('small','Вид со стороны фасада. Пунктиром показаны оси опор. Выберите направление и нажмите на схему или введите размер от края листа.',rear);
  const canvas=element('canvas',null,rear);canvas.width=520;canvas.height=420;
  canvas.style.cssText='display:block;width:100%;height:auto;cursor:crosshair;touch-action:none';
  canvas.setAttribute('aria-label','Разрез задней стенки, от левого и нижнего края');
  const ctx=canvas.getContext('2d'),k=Math.min(490/W,390/H),x0=(520-k*W)/2,y0=(420+k*H)/2;
  const selector=element('select',null,rear);selector.setAttribute('aria-label','Направление разреза');
  for(const a of axes)element('option',a==='x'?'Вертикальный · от левого края':'Горизонтальный · от низа',selector).value=a;
  selector.value=ui.rearAxis??'y';
  function measure(parent,label,value){
   const wrap=element('label',label,parent),input=element('input',null,wrap);
   input.type='number';input.min=100;input.step=.5;input.value=value;input.setAttribute('aria-label',label);
   return input;
  }
  const pos=measure(rear,'Положение разреза, мм',limits[selector.value]/2);
  function paint(){
   const X=x=>x0+x*k,Y=y=>y0-y*k;
   ctx.clearRect(0,0,520,420);ctx.fillStyle='#f6f1e7';ctx.fillRect(x0,Y(H),W*k,H*k);
   ctx.strokeStyle='#525e64';ctx.strokeRect(x0,Y(H),W*k,H*k);
   function stroke(a,v,color,dashed=false){
    ctx.strokeStyle=color;ctx.lineWidth=dashed?1.5:3;ctx.setLineDash(dashed?[6,4]:[]);
    ctx.beginPath();
    if(a==='x'){ctx.moveTo(X(v),Y(0));ctx.lineTo(X(v),Y(H));}
    else {ctx.moveTo(X(0),Y(v));ctx.lineTo(X(W),Y(v));}
    ctx.stroke();ctx.setLineDash([]);
   }
   for(const a of axes){
    for(const v of supports[a])stroke(a,v,'#498778',true);
    for(const v of grid[a])stroke(a,v,supports[a].includes(v)?'#00664a':'#ae601f');
   }
   const v=pos.valueAsNumber;if(v>0&&v<limits[selector.value])stroke(selector.value,v,'#236fb9',true);
   if(built)for(const p of backPieces(s)){
    ctx.fillStyle=fit&&!fit.fits(p)?'#a13c25':'#243638';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='16px sans-serif';
    if(p.width*k>18)ctx.fillText(p.length+' × '+p.width,X(p.x+W/2),Y(p.y-back.y+p.width/2),p.length*k-5);
   }
  }
  selector.onchange=()=>{ui.rearAxis=selector.value;pos.value=limits[selector.value]/2;paint();};
  pos.oninput=paint;
  function pick(e){
   const r=canvas.getBoundingClientRect(),a=selector.value;
   const v=(a==='x'?(e.clientX-r.left)*520/r.width-x0:y0-(e.clientY-r.top)*420/r.height)/k;
   pos.value=supports[a].find(p=>Math.abs(p-v)*k<6)??Math.max(100,Math.min(limits[a]-100,Math.round(v*2)/2));paint();
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(e);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pick(e);};
  paint();
  button(rear,'Добавить разрез',()=>apply(propose(selector.value,pos.valueAsNumber)));
  for(const a of axes)grid[a].forEach((value,i)=>{
   const line=element('div',null,rear);
   const v=measure(line,title[a]+', мм · стык '+(i+1),value);
   button(line,'Перенести',()=>apply(propose(a,v.valueAsNumber,i)));
   button(line,'Снять стык',()=>apply(propose(a,null,i)));
  });
  rear.append(feedback);
  if(f.backGrid)button(rear,'Цельная стенка',()=>apply({x:[],y:[]}));
  if(fit&&built&&backPieces(s).some(p=>!fit.fits(p)))
   element('p','Части красного цвета превышают формат листа. Разделите по стойке или полке, добавьте ребро жёсткости или соединительный профиль.',rear);
  if(axes.some(a=>grid[a].some(v=>!supports[a].includes(v))))
   element('p','У оранжевого стыка нет сплошной опоры. Предусмотрите ребро жесткости или соединительный профиль.',rear);
  if(f.backGrid)element('small','Положение стыков сохраняется в миллиметрах. Крепление и опоры согласуйте вручную перед изготовлением.',rear);
 }else if(f.backDivider!=null)element('small','Для произвольных разрезов сначала верните цельную стенку.',rear);
 if(panels.length){
  const active=panels.find(p=>p.key===ui.rearPart)??panels[0];
  const target=element('div',null,rear);
  function display(part){
   target.replaceChildren();ui.rearPart=part.key;
   element('small',part.label+' · '+part.item.blank_length_mm+' × '+part.item.blank_width_mm+' мм. Размеры выреза задаются от краёв этой детали.',target);
   openings(ui,target,part,panels.filter(p=>p.item.blank_thickness_mm===part.item.blank_thickness_mm));
  }
  if(panels.length>1){
   const select=element('select',null);select.setAttribute('aria-label','Часть стенки для выреза');
   for(const p of panels)element('option',p.label,select).value=p.key;
   select.value=active.key;select.onchange=()=>display(panels.find(p=>p.key===select.value));rear.insertBefore(select,target);
  }
  display(active);
 }
}
