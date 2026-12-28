import {bounds,openingError,openingPoints,openingTitles} from './panel-openings.mjs';
import {edgeLabels} from './panel-machining.mjs';

const element=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
const button=(caption,click)=>{const b=element('button',caption);b.type='button';b.onclick=click;return b;};
const round=x=>Math.round(x*10)/10;
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x));

function plan(canvas,op,item,others,changed){
 const W=item.blank_width_mm,L=item.blank_length_mm;
 const ctx=canvas.getContext('2d'),s=Math.min(516/W,288/L);
 const u=(600-s*W)/2,v=(374+s*L)/2;
 const [left,right,bottom,top]=edgeLabels[item.blank_axis];
 let start=null;
 function paint(){
  ctx.fillStyle='#f6faf8';ctx.fillRect(0,0,600,374);
  ctx.fillStyle='#deeee6';ctx.fillRect(u,v-s*L,s*W,s*L);
  ctx.strokeStyle='#396159';ctx.lineWidth=2;ctx.strokeRect(u,v-s*L,s*W,s*L);
  ctx.fillStyle='#284941';ctx.textAlign='center';ctx.font='20px sans-serif';
  ctx.fillText(top+' · '+W+' мм',300,27);
  ctx.fillText(bottom,300,362);
  for(const [x,caption] of [[20,left+' · '+L+' мм'],[585,right]]){
   ctx.save();ctx.translate(x,187);ctx.rotate(-Math.PI/2);ctx.fillText(caption,0,0);ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(u,v-s*L,s*W,s*L);ctx.clip();
  for(const cut of item.blank_machining??[]){
   const across=cut.edge[0]==='x',offset=cut.offset||0,thick=cut.width||item.blank_thickness_mm;
   const a=across?(cut.edge==='x0'?offset:W-offset-thick):cut.start||0;
   const b=across?cut.start||0:(cut.edge==='y0'?offset:L-offset-thick);
   const w=across?thick:W-a-(cut.end||0),h=across?L-b-(cut.end||0):thick;
   ctx.fillStyle='#799cc7';ctx.fillRect(u+a*s,v-(b+h)*s,w*s,h*s);
  }
  for(const cut of [...others,op]){
   if(![cut.x,cut.y,cut.w,cut.h].every(Number.isFinite))continue;
   const current=op===cut;
   ctx.fillStyle='#fff';ctx.strokeStyle=current?'#aa4925':'#628078';ctx.lineWidth=current?3:2;
   ctx.beginPath();openingPoints(cut,W,L).forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](u+a*s,v-b*s));
   ctx.closePath();ctx.fill();ctx.stroke();
   if(current){
    const [a,b,c,d]=bounds(op,W,L);
    ctx.fillStyle='#aa4925';ctx.fillRect(u+(cut.fromX?a:c)*s-6,v-(cut.fromY?b:d)*s-6,12,12);
   }
  }
  ctx.restore();
 }
 const position=e=>{
  const r=canvas.getBoundingClientRect();
  return [((e.clientX-r.left)*600/r.width-u)/s,(v-(e.clientY-r.top)*374/r.height)/s];
 };
 canvas.onpointerdown=e=>{
  const [x,y]=position(e),[a,b,c,d]=bounds(op,W,L);
  const resize=Math.hypot((op.fromX?a:c)-x,(op.fromY?b:d)-y)*s<=20;
  if(!resize&&(x<a||x>c||y<b||y>d))return;
  start={x,y,resize,old:{...op}};canvas.setPointerCapture(e.pointerId);e.preventDefault();
 };
 canvas.onpointermove=e=>{
  if(!start)return;
  const [x,y]=position(e),{old}=start;
  const dx=(x-start.x)*(old.fromX?-1:1),dy=(y-start.y)*(old.fromY?-1:1);
  if(start.resize){
   op.w=round(clamp(old.w+dx,1,W-old.x-1));
   op.h=round(clamp(old.h+dy,1,L-old.y-1));
   if(op.kind==='circle')op.h=op.w=Math.min(op.w,L-old.y-1);
  }else{
   if(old.x)op.x=round(clamp(old.x+dx,1,W-old.w-1));
   if(old.y)op.y=round(clamp(old.y+dy,1,L-old.h-1));
  }
  changed();paint();
 };
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>{start=null;};
 paint();return paint;
}

export function throughControls(ui,box,part,parts){
 const {key,item}=part;
 if(item.blank_front_frame||item.blank_front_material)return;
 const cuts=ui.fields.cutouts?.[key]??[],holder=element('details'),summary=element('summary','Сквозной вырез'+(cuts.length?' · '+cuts.length:''));
 holder.className='panel-openings';holder.append(summary);box.append(holder);
 holder.open=ui.openingKey===key||Boolean(cuts.length);
 const feedback=element('small');feedback.setAttribute('role','status');
 const info=element('small','Вырез проходит через всю плиту. До согласования с цехом экспорт БАЗИС заблокирован. Сверьте кромку, крепёж и присадку по чертежу.');
 holder.append(info);
 const list=element('div'),form=element('div');holder.append(list,form,feedback);
 const W=item.blank_width_mm,L=item.blank_length_mm;
 const labels=edgeLabels[item.blank_axis];
 const fresh=kind=>{
  const side=Math.max(1,Math.floor(Math.min(W,L)/5));
  return {kind,fromX:false,fromY:false,w:side,h:kind==='oval'?Math.max(1,Math.floor(side/2)):side,
          x:['corner','notch'].includes(kind)?0:side,y:kind==='corner'?0:side};
 };
 const commit=updates=>{
  for(const [part,rows] of updates){
    const issue=openingError({...part.item,blank_cutouts:rows});
    if(issue){feedback.textContent=part.label+' · '+issue;return;}
  }
  const dict=ui.fields.cutouts??={};
  for(const [part,rows] of updates){
    if(rows.length)dict[part.key]=structuredClone(rows);else delete dict[part.key];
  }
  if(!Object.keys(dict).length)delete ui.fields.cutouts;
  ui.openingKey=key;ui.changed(true);
 };
 function edit(op,index=null){
  form.replaceChildren();feedback.textContent='';
  const others=cuts.filter((_,i)=>i!==index);
  const fields={};
  const field=(parent,k,label,value,change)=>{
   const wrap=element('label',label),input=element('input');
   input.type='number';input.min=0;input.step='any';input.value=value;
   input.setAttribute('aria-label',label);
   input.oninput=()=>change(input.valueAsNumber);wrap.append(input);parent.append(wrap);fields[k]=input;
  };
  ui.select(form,'Форма выреза',Object.entries(openingTitles),op.kind,value=>edit(fresh(value),index));
  const edge=(axis,start)=>ui.select(form,'Отсчёт '+axis,[[0,labels[start]+' торец'],[1,labels[start+1]+' торец']],
            +op['from'+axis],value=>{op['from'+axis]=Boolean(Number(value));paint();});
  edge('X',0);edge('Y',2);
  if(op.kind==='notch')ui.select(form,'Открытая сторона',[['x','Торец по X'],['y','Торец по Y']],op.x===0?'x':'y',v=>{
    [op.x,op.y]=[op.y,op.x];edit(op,index);
  });
  const canvas=element('canvas');canvas.width=600;canvas.height=374;
  canvas.setAttribute('aria-label','Перемещение и размеры сквозного выреза');
  const status=element('small');
  for(const [k,text] of [['w',op.kind==='circle'?'Диаметр':'Размер по X'],['h','Размер по Y'],['x','Отступ по X'],['y','Отступ по Y'],['r','Радиус углов']]){
   if(k==='h'&&op.kind==='circle'||k==='r'&&op.kind!=='rect'||['x','y'].includes(k)&&
      (op.kind==='corner'||op.kind==='notch'&&op[k]===0))continue;
   field(form,k,text+', мм',op[k]??0,value=>{op[k]=value;if(op.kind==='circle')op.h=op.w;paint();update(false);});
  }
  const update=(refresh=true)=>{
   if(refresh)for(const [k,node] of Object.entries(fields))node.value=op[k]??0;
   const [x,y,a,b]=bounds(op,W,L);
   const overlap=(item.blank_machining??[]).find(cut=>{
    const along=cut.edge.startsWith('x'),thick=cut.width??item.blank_thickness_mm;
    const near=cut.edge.endsWith('0'),offset=cut.offset??0;
    const p=along?(near?offset:W-offset-thick):cut.start||0;
    const q=along?cut.start||0:(near?offset:L-offset-thick);
    return x<(along?p+thick:W-(cut.end||0))&&a>p&&y<(along?L-(cut.end||0):q+thick)&&b>q;
   });
   const issue=openingError({...item,blank_cutouts:[...others,op]})||
     (overlap?'Габарит выреза пересекает '+(overlap.lightSystem?'паз подсветки':'другую обработку')+'. Сверьте положение перед сохранением.':'');
   status.textContent=issue||'Перетащите вырез или потяните за оранжевый угол. Синим показаны существующие выборки.';
   status.className=issue?'opening-issue':'';
  };
  const paint=plan(canvas,op,item,others,update);
  form.append(canvas,status);update();
  const extra=element('details');extra.append(element('summary','Повторить с шагом'));
  let count=1,step=Math.ceil(op.w+10),axis='x';
  field(extra,'count','Количество вместе с первым',count,v=>count=v);
  field(extra,'step','Шаг между центрами, мм',step,v=>step=v);
  delete fields.count;delete fields.step;
  ui.select(extra,'Направление',[['x','По X'],['y','По Y']],axis,v=>axis=v);
  form.append(extra,button(index===null?'Добавить вырез':'Сохранить вырез',()=>{
   if(!Number.isInteger(count)||count<1||count>16||count>1&&!(step>0)){
    feedback.textContent='Укажите количество от 1 до 16 и положительный шаг.';return;
   }
   const next=cuts.slice(),rows=Array.from({length:count},(_,i)=>({...op,[axis]:op[axis]+(i?step*i:0)}));
   next.splice(index??cuts.length,index===null?0:1,...rows);commit([[part,next]]);
  }));
  if(index!==null)form.append(button('Отмена',()=>edit(fresh('rect'))));
 }
 for(const [i,cut] of cuts.entries()){
  const row=element('div');row.className='cut-row';
  row.append(button(openingTitles[cut.kind]+' · '+cut.w+' × '+cut.h,()=>edit({...cut},i)),
    button('Удалить',()=>commit([[part,cuts.filter((_,j)=>i!==j)]])));list.append(row);
 }
 const sources=parts.filter(p=>p.key!==key&&ui.fields.cutouts?.[p.key]?.length);
 if(sources.length){
  const copy=element('details');copy.append(element('summary','Копировать вырезы с другой детали'));
  let source=sources[0].key,mirror='none';
  ui.select(copy,'Исходная деталь',sources.map(p=>[p.key,p.label]),source,v=>source=v);
  ui.select(copy,'Отразить',[['none','Без отражения'],['X','По X'],['Y','По Y']],mirror,v=>mirror=v);
  copy.append(button('Копировать вырезы',()=>commit([[part,[...cuts,...ui.fields.cutouts[source].map(op=>
       mirror==='none'?op:{...op,['from'+mirror]:!op['from'+mirror]})]]])));list.append(copy);
 }
 const shelves=parts.filter(p=>p.key!==key&&p.key.startsWith('shelf-'));
 if(cuts.length&&shelves.length){
  const copy=element('details');copy.append(element('summary','Добавить эти вырезы на полки'));
  const selected=new Set();
  for(const p of shelves){
   const label=element('label',p.label),input=element('input');input.type='checkbox';
   input.onchange=()=>input.checked?selected.add(p):selected.delete(p);label.prepend(input);copy.append(label);
  }
  copy.append(button('Применить к выбранным полкам',()=>selected.size?commit([...selected].map(p=>
   [p,[...ui.fields.cutouts[p.key]??[],...cuts]])):feedback.textContent='Выберите полки.'));list.append(copy);
 }
 if(holder.open)edit(fresh('rect'));
 holder.ontoggle=()=>{if(holder.open&&!form.childElementCount)edit(fresh('rect'));};
}
