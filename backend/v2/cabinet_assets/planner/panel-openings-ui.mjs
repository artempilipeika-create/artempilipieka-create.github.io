import {bounds,mirrorOpening,nearestOpeningSegment,openingError,openingPoints,openingSegments,openingTape,openingTitles,radiusAllowed,radiusLimit,tracedOpening} from './panel-openings.mjs';
import {edgeLabels} from './panel-machining.mjs';
import {previewMounts} from './panel-opening-hardware.mjs';
import {openingZones,openingContacts,contactLabel,openingWarning} from './panel-opening-checks.mjs';

const element=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
const button=(caption,click)=>{const b=element('button',caption);b.type='button';b.onclick=click;return b;};
const round=x=>Math.round(x*10)/10;
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x));

// Unlike the free mouse gesture this is a relative move. Keep all existing
// decimals, the opposite coordinate, contour vertices and segment assignments.
export function stepOpening(op,key,step,W,L){
 const horizontal=key==='ArrowLeft'||key==='ArrowRight',axis=horizontal?'x':'y';
 if(!horizontal&&key!=='ArrowUp'&&key!=='ArrowDown'||![.1,1,10].includes(step))
  throw Error('Уточните направление перемещения.');
 if(op[axis]===0)throw Error('Эта сторона выреза привязана к торцу.');
 const positive=key==='ArrowRight'||key==='ArrowUp';
 const sign=positive===!!op[horizontal?'fromX':'fromY']?-1:1;
 const value=op[axis];
 const scale=10**Math.max(1,(String(value).split('.')[1]??'').length);
 const ticks=Math.round(value*scale),next=ticks+sign*Math.round(step*scale);
 if(!Number.isSafeInteger(next)||ticks/scale!==value||Math.round(next/scale*scale)!==next)
  throw Error('Укажите точный отступ выреза в поле размера.');
 const moved=next/scale;
 if(moved<=0||moved+op[horizontal?'w':'h']>=(horizontal?W:L))
  throw Error('Для такого сдвига не хватает места до торца.');
 return {...op,[axis]:moved};
}

export function resizeOpening(old,action,dx,dy,W,L){
 const result={...old},same=['round','circle'].includes(old.kind);
 const variables=[['x','w',dx,W],['y','h',dy,L]];
 for(const [a,k,delta,limit] of variables){
  if(action==='move'){
   if(old[a])result[a]=round(clamp(old[a]+delta,.1,limit-old[k]-.1));
   continue;
  }
  const near=action===a,far=action===k||action==='corner';
  if(!near&&!far)continue;
  const min=Math.max(1,(old.r||0)*(old[a]?2:1));
  const extra=old.kind==='slope'?0:.1;
  if(near){
   if(!old[a])continue;
   result[a]=round(clamp(old[a]+delta,.1,old[a]+old[k]-min));
   result[k]=round(old[k]+old[a]-result[a]);
  }else result[k]=round(clamp(old[k]+delta,min,limit-old[a]-extra));
 }
 if(same&&action!=='move'){
  const size=action==='h'||action==='y'?result.h:result.w;
  const d=round(Math.min(size,L-result.y-.1,W-result.x-.1));
  result.w=result.h=d;
  if(action==='x')result.x=round(old.x+old.w-d);
  if(action==='y')result.y=round(old.y+old.h-d);
 }
 if(old.vertices&&action!=='move')result.vertices=old.vertices.map(([x,y])=>[x/old.w*result.w,y/old.h*result.h]);
 return result;
}

function grips(op,W,L,s){
 const [a,b,c,d]=bounds(op,W,L),x=(a+c)/2,y=(b+d)/2;
 const points=[['corner',op.fromX?a:c,op.fromY?b:d]];
 if((c-a)*s>26&&(d-b)*s>26){
  points.push(['w',op.fromX?a:c,y],['h',x,op.fromY?b:d]);
  if(op.x)points.push(['x',op.fromX?c:a,y]);
  if(op.y)points.push(['y',x,op.fromY?d:b]);
 }
 return points;
}

// The labels stay inside the drawing even for contacts right on an edge.
// Leaders end at the measured contact, never at the offset label centre.
function contactPins(ctx,contacts,u,v,s,[left,bottom,right,top]){
 const used=[];
 for(const [i,p] of contacts.entries()){
  const x=u+p.u*s,y=v-p.v*s;
  let a,b;
  const direction=p.type==='machining'&&p.zone.edge[0]==='x'?(p.v>(top+bottom)/2?-.5:.5)*Math.PI:
   Math.atan2((bottom+top)/2-p.v,p.u-(left+right)/2);
  outer:for(const distance of [28,48,70,95,120]){
   for(const offset of [0,.25,-.25,.5,-.5,.75,-.75,1]){
    const angle=direction+offset*Math.PI;
    a=x+Math.cos(angle)*distance;b=y+Math.sin(angle)*distance;
    const obscures=a>u+left*s-14&&a<u+right*s+14&&b>v-top*s-14&&b<v-bottom*s+14;
    if((!obscures||distance>=70)&&a>=46&&a<=554&&b>=41&&b<=333&&used.every(([c,d])=>Math.hypot(a-c,b-d)>24)&&
       contacts.every(q=>Math.hypot(a-u-q.u*s,b-v+q.v*s)>14))break outer;
    a=null;
   }
  }
  ctx.fillStyle=ctx.strokeStyle='#b42318';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
  if(a===null)continue;
  used.push([a,b]);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  ctx.beginPath();ctx.arc(a,b,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();
  ctx.font='bold 12px sans-serif';ctx.fillStyle='#fff';ctx.fillText(String(i+1),a,b+4);
 }
}

function plan(canvas,op,item,others,changed,bandEditor){
 const W=item.blank_width_mm,L=item.blank_length_mm;
 const ctx=canvas.getContext('2d'),s=Math.min(516/W,288/L);
 ctx.setTransform(2,0,0,2,0,0);
 const u=(600-s*W)/2,v=(374+s*L)/2;
 const [left,right,bottom,top]=edgeLabels[item.blank_axis];
 let start=null;
 function paint(){
  ctx.fillStyle='#f6faf8';ctx.fillRect(0,0,600,374);
  ctx.fillStyle='#deeee6';ctx.fillRect(u,v-s*L,s*W,s*L);
  ctx.strokeStyle='#617d74';ctx.lineWidth=1.5;ctx.strokeRect(u,v-s*L,s*W,s*L);
  ctx.fillStyle='#284941';ctx.textAlign='center';ctx.font='20px sans-serif';
  ctx.fillText(top+' · '+W+' мм',300,27);
  ctx.fillText(bottom,300,362);
  for(const [x,caption] of [[20,left+' · '+L+' мм'],[585,right]]){
   ctx.save();ctx.translate(x,187);ctx.rotate(-Math.PI/2);ctx.fillText(caption,0,0);ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(u,v-s*L,s*W,s*L);ctx.clip();
  const contacts=bandEditor.contacts??[];
  const fillZone=([x,y,a,b],color)=>{
   ctx.fillStyle=color;
   const w=Math.max(2,(a-x)*s),h=Math.max(2,(b-y)*s);
   ctx.fillRect(u+(x+a)*s/2-w/2,v-(y+b)*s/2-h/2,w,h);
  };
  for(const zone of bandEditor.zones)fillZone(zone.rect,zone.type==='edge'?'#008760':'#528dc5');
  for(const cut of [...others,op]){
   if(![cut.x,cut.y,cut.w,cut.h].every(Number.isFinite))continue;
   const current=op===cut;
   ctx.fillStyle='#fff';ctx.strokeStyle=current?'#aa4925':'#628078';ctx.lineWidth=current?3:2;
   ctx.beginPath();openingPoints(cut,W,L).forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](u+a*s,v-b*s));
   ctx.closePath();ctx.fill();ctx.stroke();
   if(current&&contacts.length){
    ctx.save();ctx.clip();
    for(const c of contacts)if(c.zone)fillZone(c.zone.rect,'#e26a55');
    ctx.restore();
   }
   for(const {id,points} of openingSegments(cut,W,L)){
    const active=current&&bandEditor.selected===id,band=cut.bands?.[id];
    if(!active&&band===undefined)continue;
    ctx.beginPath();
    points.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](u+a*s,v-b*s));
    ctx.strokeStyle=active?'#0c6949':band?'#115ebd':'#606667';
    ctx.lineWidth=active?7:5;
    if(band===0)ctx.setLineDash([6,3]);
    ctx.stroke();ctx.setLineDash([]);
   }
   if(current){
    const [a,b,c,d]=bounds(op,W,L);
    for(const [name,x,y] of grips(cut,W,L,s)){
     const r=name==='corner'?6:4;
     ctx.fillStyle='#aa4925';ctx.fillRect(u+x*s-r,v-y*s-r,2*r,2*r);
    }
   }
  }
  if(bandEditor.mounts?.length){
   for(const p of bandEditor.mounts){
    const x=u+p.u*s,y=v-p.v*s,hit=contacts.some(c=>c.mark===p);
    if(p.rect)fillZone(p.rect,hit?'#b4231899':'#62409877');
    ctx.beginPath();ctx.arc(x,y,Math.max(3,p.r*s),0,Math.PI*2);
    ctx.strokeStyle=hit?'#b21e18':'#624098';ctx.lineWidth=hit?3:1.5;
    ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);ctx.stroke();
   }
  }
  ctx.restore();
  contactPins(ctx,contacts,u,v,s,bounds(op,W,L));
 }
 const position=e=>{
  const r=canvas.getBoundingClientRect();
  return [((e.clientX-r.left)*600/r.width-u)/s,(v-(e.clientY-r.top)*374/r.height)/s];
 };
 canvas.tabIndex=0;
 canvas.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.isComposing)return;
  if(e.key==='Escape'&&start){
   e.preventDefault();e.stopPropagation();canvas.onpointercancel();return;
  }
  if(start||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='Enter'){if(!e.repeat)bandEditor.save();return;}
  try{
   const next=stepOpening(op,e.key,e.altKey?.1:e.shiftKey?10:1,W,L);
   const issue=openingError({...item,blank_cutouts:[...others,next]});
   if(issue)throw Error(issue);
   Object.assign(op,next);changed();paint();
  }catch(error){bandEditor.error(error.message);}
 };
 canvas.onpointerdown=e=>{
  const [x,y]=position(e),[a,b,c,d]=bounds(op,W,L);
  if(start||e.button!=null&&e.button!==0)return;
  const resize=grips(op,W,L,s).find(([,gx,gy])=>Math.hypot(gx-x,gy-y)*s<=11)?.[0];
  const targets=bandEditor.canSwitch()?(bandEditor.fresh?[...others,op]:[op,...others]):[op];
  const segments=targets.flatMap(target=>openingSegments(target,W,L).map(({id,points})=>
    ({id:{segment:id,saved:target===op?null:target},points})));
  const {segment,saved}=nearestOpeningSegment(segments,x,y,11/s)??{};
  const canDrag=resize||x>=a&&x<=c&&y>=b&&y<=d;
  if(!segment&&!canDrag)return;
  canvas.focus?.({preventScroll:true});
  start={x,y,resize,segment,saved,canDrag,id:e.pointerId,old:{...op}};canvas.setPointerCapture(e.pointerId);e.preventDefault();
 };
 canvas.onpointermove=e=>{
  if(!start||start.id!==e.pointerId)return;
  const [x,y]=position(e),{old}=start;
  if(start.segment&&Math.hypot(x-start.x,y-start.y)*s<4)return;
  start.segment=null;
  if(!start.canDrag)return;
  const dx=(x-start.x)*(old.fromX?-1:1),dy=(y-start.y)*(old.fromY?-1:1);
  Object.assign(op,resizeOpening(old,start.resize||'move',dx,dy,W,L));
  changed();paint();
 };
 canvas.onpointerup=()=>{
  const id=start?.segment,saved=start?.saved;start=null;
  if(id)bandEditor.pick(id,saved);
 };
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{
   if(start){Object.assign(op,start.old);start=null;changed();paint();}
 };
 paint();return paint;
}

export function throughControls(ui,box,part,parts){
 const {key,item}=part;
 if(item.blank_front_frame||item.blank_front_material)return;
 const cuts=ui.fields.cutouts?.[key]??[],holder=element('details'),summary=element('summary','Сквозной вырез'+(cuts.length?' · '+cuts.length:''));
 holder.className='panel-openings';holder.append(summary);box.append(holder);
 holder.open=ui.openingKey===key||Boolean(cuts.length);
 const feedback=element('small');feedback.setAttribute('role','status');
 const info=element('small','Для назначения кромки нажмите на участок выреза. Вырез проходит через всю плиту. Для БАЗИС подтвердите согласование с цехом в окне «Проверить проект». Сверьте кромку, крепёж и присадку по чертежу.');
 if(item.blank_thickness_mm<10)info.textContent='Сквозной вырез ХДФ без кромки. Проверьте координаты на чертеже. Для БАЗИС подтвердите согласование с цехом в окне «Проверить проект».';
 holder.append(info);
 const mounting=previewMounts(ui.previewBuilt,part),zones=openingZones(item),warnings=new Map();
 if(mounting.points.length)holder.append(element('small','Фиолетовым показан крепёж. Крест без габарита обозначает только ось. Глубину сверления и размеры площадок сверьте по монтажной схеме.'));
 if(mounting.unchecked.length)holder.append(element('small','Проверьте вручную · '+mounting.unchecked.join(', ')+'.'));
 for(const [i,cut] of cuts.entries()){
  const message=openingWarning(item,cut,mounting.points);
  if(message){
   const warning=button(part.label+' · вырез №'+(i+1)+'. '+message,()=>{
    edit(structuredClone(cut),i);form.querySelector('canvas').scrollIntoView({block:'center'});
   });
   warning.className='opening-issue opening-review';holder.append(warning);warnings.set(i,warning);
  }
 }
 const list=element('div'),form=element('div');holder.append(list,form,feedback);
 const W=item.blank_width_mm,L=item.blank_length_mm;
 const labels=edgeLabels[item.blank_axis];
 const fresh=kind=>{
  const side=Math.max(1,Math.floor(Math.min(W,L)/5));
  return {kind,fromX:false,fromY:false,w:side,h:kind==='oval'?Math.max(1,Math.floor(side/2)):side,
          x:['corner','notch','slope','round'].includes(kind)?0:side,y:['corner','slope','round'].includes(kind)?0:side,
          ...(kind==='polygon'?{vertices:[[0,0],[side,0],[side,side/2],[side/2,side],[0,side]]}:{})};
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
 function edit(op,index=null,selected=null){
  form.replaceChildren();feedback.textContent='';
  for(const [i,warning] of warnings)warning.hidden=i===index;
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
            +op['from'+axis],value=>{
             const next=Boolean(Number(value));
             if(next===op['from'+axis])return;
             if(op[axis.toLowerCase()]===0)Object.assign(op,mirrorOpening(op,axis));
             else op['from'+axis]=next;
             update();paint();
            });
  edge('X',0);edge('Y',2);
  if(op.kind==='slope')form.append(element('small','Выберите угол двумя отсчётами. Размеры по X и Y задают катеты скоса. Для мансарды можно указать всю ширину панели.'));
  if(op.kind==='notch')ui.select(form,'Открытая сторона',[['x','Торец по X'],['y','Торец по Y']],op.x===0?'x':'y',v=>{
    [op.x,op.y]=[op.y,op.x];
    if(op.bands){
     const swap=op.fromX!==op.fromY;
     op.bands=Object.fromEntries(Object.entries(op.bands).map(([id,tape])=>{
       const digits=[...id.matchAll(/([XY])([01])/g)].map(([,axis,value])=>
        (axis==='X'?'Y':'X')+(swap?1-Number(value):value));
       return [digits.sort().join(''),tape];
     }));
    }
    edit(op,index);
  });
  const canvas=element('canvas');canvas.width=1200;canvas.height=748;
  canvas.setAttribute('aria-label','Перемещение и размеры сквозного выреза');
  const status=element('div');
  status.setAttribute('aria-live','polite');
  const edging=element('details'),headline=element('summary'),choices=element('div');
  if(item.blank_thickness_mm<10)edging.hidden=true;
  edging.append(headline,element('small','Нажмите на контур или выберите участок в списке. Зелёный — выбранный, синий — с ПВХ, пунктир — без кромки. Толщину и радиус согласуйте с цехом.'),choices);
  const controls=new Map(),bandEditor={selected:null,fresh:index===null,mounts:mounting.points,zones,
   canSwitch:()=>JSON.stringify(op)===JSON.stringify(index===null?fresh(op.kind):cuts[index]),
   pick(id,saved){
   if(saved){edit(structuredClone(saved),cuts.indexOf(saved),id);return;}
   edging.open=true;this.selected=id;paint();controls.get(id)?.focus();
  }};
  function showBands(){
   const ids=openingSegments(op,W,L).map(s=>s.id);
   const assigned=Object.keys(op.bands??{}),unused=assigned.filter(id=>!ids.includes(id));
   headline.textContent='Кромка выреза · задано '+(assigned.length-unused.length)+' из '+ids.length;
   if(!ids.includes(bandEditor.selected))bandEditor.selected=null;
   const signature=JSON.stringify([ids,op.bands]);
   if(signature===bandEditor.signature)return;
   bandEditor.signature=signature;controls.clear();choices.replaceChildren();
   const side=id=>labels[(id[0]==='X'?0:2)+Number(id[1])].toLowerCase();
   for(const id of [...ids,...unused]){
    const description=id==='round'?'Скруглённый торец':id.startsWith('A')?'Дуга у вершины P'+id.slice(1):id.startsWith('P')?'Отрезок от вершины '+id:id==='slope'?'Наклонный торец':id==='loop'?'Весь контур':id+' · '+(id.length===2?side(id):'дуга, '+side(id)+' / '+side(id.slice(2)));
    const values=[['','Не задано'],['0','Без кромки'],...openingTape.map(mm=>[mm,'ПВХ '+String(mm).replace('.',',')+' мм'])];
    const select=ui.select(choices,'Кромка · '+description,values,op.bands?.[id]??'',v=>{
     if(v===''){
      if(op.bands)delete op.bands[id];
      if(!Object.keys(op.bands??{}).length)delete op.bands;
     }else (op.bands??={})[id]=Number(v);
     bandEditor.selected=id;update(false);paint();
     controls.get(id)?.focus();
    });
    if(select){
     select.onfocus=()=>{bandEditor.selected=id;paint();};
     select.onblur=()=>{if(bandEditor.selected===id){bandEditor.selected=null;paint();}};
     controls.set(id,select);
    }
   }
   if(unused.length){
    edging.open=true;
    choices.append(button('Убрать назначения с исчезнувших участков',()=>{
     for(const id of unused)delete op.bands[id];
     if(!Object.keys(op.bands).length)delete op.bands;
     update(false);paint();
    }));
   }
  }
  let contour,contourError='';
  if(op.kind==='polygon'){
   contour=element('textarea');contour.rows=6;contour.setAttribute('aria-label','Вершины выреза, мм');
   form.append(element('small','Введите X и Y от выбранных торцов через пробел. Каждая вершина с новой строки, от 3 до 24 точек. Контур замкнётся автоматически.'),contour);
   contour.oninput=()=>{
    try{
      const points=contour.value.trim().split(/\n+/).map(line=>line.trim().replaceAll(',','.').split(/\s+/).map(Number));
      Object.assign(op,tracedOpening(op,points));contourError='';
    }catch(error){contourError=error.message;}
    contour.setCustomValidity(contourError);update(false);paint();
   };
  }
  for(const [k,text] of [['w',op.kind==='circle'?'Диаметр':op.kind==='round'?'Радиус скругления':'Размер по X'],['h','Размер по Y'],['x','Отступ по X'],['y','Отступ по Y'],['r','Радиус углов']]){
   if(contour&&k!=='r'||k==='h'&&['circle','round'].includes(op.kind)||k==='r'&&!radiusAllowed(op)||['x','y'].includes(k)&&
      (['corner','slope','round'].includes(op.kind)||op.kind==='notch'&&op[k]===0))continue;
   field(form,k,text+', мм',op[k]??0,value=>{op[k]=value;if(['circle','round'].includes(op.kind))op.h=op.w;update(false);paint();});
  }
  const tool=element('small');
  if(radiusAllowed(op)){
   field(form,'cutterDiameter','Диаметр фрезы цеха, мм',op.cutterDiameter??'',value=>{
    if(fields.cutterDiameter.value==='')delete op.cutterDiameter;else op.cutterDiameter=value;
    update(false);paint();
   });
   if(contour)form.append(element('small','Радиус применяется к внутренним углам детали. Положение вершин задаётся до скругления. Каждую дугу можно кромить отдельно.'));
   const diameters=[...new Set(Object.values(ui.fields.cutouts??{}).flat().map(c=>c.cutterDiameter).filter(d=>Number.isFinite(d)&&d>0))];
   if(diameters.length)ui.select(form,'Фреза из вырезов этого шкафа',[['','Ввести вручную'],...diameters.map(d=>[d,'Ø'+d+' мм'])],'',v=>{
    if(!v)return;
    op.cutterDiameter=Number(v);fields.cutterDiameter.value=v;update(false);paint();
   });
   form.append(button('Установить радиус по фрезе',()=>{
    const d=op.cutterDiameter;
    if(!(d>0&&Number.isFinite(d))){feedback.textContent='Укажите диаметр фрезы цеха.';return;}
    if(d/2>radiusLimit(op)){feedback.textContent='Для этой фрезы не хватает места между вершинами.';return;}
    feedback.textContent='';op.r=d/2;fields.r.value=op.r;update(false);paint();
   }),tool);
  }
  const update=(refresh=true)=>{
   showBands();
   if(refresh)for(const [k,node] of Object.entries(fields))node.value=op[k]??(k==='cutterDiameter'?'':0);
   if(refresh&&contour){
    contour.value=op.vertices.map(([x,y])=>[+(x+op.x).toFixed(5),+(y+op.y).toFixed(5)].join(' ')).join('\n');
    contourError='';contour.setCustomValidity('');
   }
   if(radiusAllowed(op))tool.textContent='Допустимый радиус от '+((op.cutterDiameter??0)/2)+' до '+(Math.floor(radiusLimit(op)*1000)/1000)+' мм. '+
     (op.cutterDiameter?'Проверьте наличие фрезы в цехе.':'Для проверки по инструменту укажите фактический диаметр фрезы.');
   const issue=contourError||openingError({...item,blank_cutouts:[...others,op]});
   const contacts=bandEditor.contacts=issue?[]:openingContacts(item,op,mounting.points,zones);
   status.replaceChildren();
   const title=part.label+' · '+(index===null?'новый вырез':'вырез №'+(index+1));
   status.className=issue||contacts.length?'opening-report opening-issue':'opening-report';
   if(issue){status.textContent=title+'. '+issue;return;}
   if(!contacts.length){
    status.textContent=title+'. Пересечений с выборками, кромкой и известным крепежом не найдено.';
    return;
   }
   status.append(element('strong',title+' · проверьте пересечения'));
   const rows=element('ol');
   for(const c of contacts)rows.append(element('li',contactLabel(c)));
   status.append(rows,element('small','X от торца «'+labels[0]+'», Y от торца «'+labels[2]+'». '+(contacts.some(c=>c.type==='edge')?'Сверьте кромление новых торцов.':'Сверьте положение выреза.')));
  };
  const paint=plan(canvas,op,item,others,update,bandEditor);
  form.append(canvas,status,element('small','Синим показаны выборки, зелёным — наружная кромка. Перетащите вырез или потяните за оранжевые отметки. Стрелки сдвигают вырез на 1 мм, Shift на 10 мм, Alt на 0,1 мм. Enter применяет вырез.'),edging);update();paint();
  if(selected)bandEditor.pick(selected);
  const extra=element('details');extra.append(element('summary','Повторить с шагом'));
  let count=1,step=Math.ceil(op.w+10),axis='x';
  field(extra,'count','Количество вместе с первым',count,v=>count=v);
  field(extra,'step','Шаг между центрами, мм',step,v=>step=v);
  delete fields.count;delete fields.step;
  ui.select(extra,'Направление',[['x','По X'],['y','По Y']],axis,v=>axis=v);
  bandEditor.error=message=>{status.textContent=message;status.className='opening-issue';};
  bandEditor.save=()=>{
   if(contourError){feedback.textContent=contourError;return;}
   if(!Number.isInteger(count)||count<1||count>16||count>1&&!(step>0)){
    feedback.textContent='Укажите количество от 1 до 16 и положительный шаг.';return;
   }
   const next=cuts.slice(),rows=Array.from({length:count},(_,i)=>({...op,[axis]:op[axis]+(i?step*i:0)}));
   next.splice(index??cuts.length,index===null?0:1,...rows);commit([[part,next]]);
  };
  form.append(extra,button(index===null?'Добавить вырез':'Сохранить вырез',bandEditor.save));
  if(index!==null)form.append(button('Отмена',()=>edit(fresh('rect'))));
 }
 for(const [i,cut] of cuts.entries()){
  const row=element('div');row.className='cut-row';
  row.append(button(openingTitles[cut.kind]+' · '+cut.w+' × '+cut.h,()=>edit(structuredClone(cut),i)),
    button('Удалить',()=>commit([[part,cuts.filter((_,j)=>i!==j)]])));list.append(row);
 }
 const sources=parts.filter(p=>p.key!==key&&ui.fields.cutouts?.[p.key]?.length);
 if(sources.length){
  const copy=element('details');copy.append(element('summary','Копировать вырезы с другой детали'));
  let source=sources[0].key,mirror='none';
  ui.select(copy,'Исходная деталь',sources.map(p=>[p.key,p.label]),source,v=>source=v);
  ui.select(copy,'Отразить',[['none','Без отражения'],['X','По X'],['Y','По Y']],mirror,v=>mirror=v);
  copy.append(button('Копировать вырезы',()=>commit([[part,[...cuts,...ui.fields.cutouts[source].map(op=>
       mirror==='none'?op:mirrorOpening(op,mirror))]]])));list.append(copy);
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
