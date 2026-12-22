import {cabinetSheet,views} from './cabinet-sheet.mjs';
import {kitchenOpenings,applyKitchenHeight,verifyOpening,verifyResult} from './cabinet-openings.mjs';
import {editDimension,describe} from './drawing-editor.mjs';
import {hoodDimensions} from './hood-case.mjs';
import {setDryerBody} from './wall-dryer.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(parent,text,run,on){
 const b=Object.assign(element('button',text),{type:'button',onclick:run});
 if(on!=null)b.setAttribute('aria-pressed',String(on));
 parent.append(b);return b;
}
const names={width:'Ширина корпуса',height:'Высота корпуса',depth:'Глубина боковины',rise:'Высота ниши',diameter:'Диаметр выреза'};
function summary(ui,built){
 const {spec:s,parts,hingeLocations:hinges}=built;
 const cuts=parts.filter(p=>p.item.blank_vent).length;
 const count=parts.filter(p=>p.key.startsWith('shelf-')).length;
 const hint={
  size:'Ш × В × Г · '+[s.width,s.height,s.depth].join(' × ')+' мм',
  inside:s.kitchenHood?'Вырезы · '+cuts+'   /   Вкладыши · '+parts.filter(p=>/^vent-(mezz-)?(face\d+|screen)$/.test(p.key)).length:'Горизонтальные детали полок · '+count,
  hardware:parts.some(p=>p.key.includes('-rail-')&&p.key.startsWith('vent-'))?'Синий · магниты AKS 38440. Охра · эксцентрики. Зелёный · конфирматы':s.kitchenHood?.construction?'Охра · эксцентрики внутрь короба. Зелёный · конфирматы 7×50':hinges.length?'Оси петель от низа · '+[...new Set(hinges.map(h=>h.y-s.elevation))].join(' / ')+' мм':'Выберите деталь на схеме',
  body:'Корпус · '+s.thickness+' мм',
  handles:'Фасады · '+built.doors.length+'   /   ось ручки от пола, мм',
  light:'Детали с подсветкой · '+parts.filter(p=>p.item.blank_machining?.some(op=>op.lightSystem)).length,
  materials:'Выберите деталь для просмотра материала'
 };
 return hint[ui.tab]??hint.size;
}
function changeSize(f,field,mm,built){
 if(!Number.isInteger(mm)||mm<=0)throw Error('Введите целое число миллиметров.');
 const hood=f.kitchenHood;
 if(field==='rise'||field==='diameter')hood[field]=mm;
 else if(field==='left'||field==='right'){
  const {start}=hoodDimensions(built.spec);
  const old=kitchenOpenings(built).find(g=>g.id===field).width;
  hood.align='custom';hood.offset=start+(mm-old)*(field==='left'?1:-1);
 }else if(field==='width'&&f.id==='wall-dryer')setDryerBody(f,mm);
 else{
  if(field==='height'&&f.upperTop==='ceiling')throw Error('Высоту задаёт примыкание к потолку.');
  if(f.sinkDrawer)f.sinkDrawer.measured=false;
  f[field]=mm;
  if(field==='width'&&f.id==='wall-swing'&&mm>600&&f.swing!=='pair'){f.swing='pair';f.hingeSettings=null;}
 }
}
export function drawKitchenSheet(studio,built){
 const ui=studio.ui,host=ui.drawing,s=built.spec;
 const state=studio.sheet??={view:'volume',xray:false};
 const groups=kitchenOpenings(built);
 function refresh(){
  const bar=element('div');bar.className='mf-projections';
  for(const [id,title] of Object.entries(views)){
   const b=button(bar,title,()=>{state.view=id;refresh();},id===state.view);
   b.dataset.projection=id;
  }
  button(bar,'Рентген',()=>{state.xray=!state.xray;refresh();},state.xray).dataset.xray='';
  const paper=element('div');paper.className='mf-paper';
  paper.innerHTML=cabinetSheet(built,{...state,tab:ui.tab});
  if(studio.big){
   const others=element('div');others.className='mf-more-views';
   for(const [id,title] of Object.entries(views))if(id!==state.view){
    const small=button(others,'',()=>{state.view=id;refresh();});
    small.innerHTML=cabinetSheet(built,{...state,view:id,tab:ui.tab,secondary:true});
    small.querySelectorAll('[tabindex]').forEach(t=>{t.removeAttribute('tabindex');t.removeAttribute('role');});
    small.append(element('span',title));small.setAttribute('aria-label',title);
   }
   paper.append(others);
  }
  const cap=element('div');cap.className='mf-caption';
  const chosen=built.parts.find(p=>p.key===state.active);
  if(chosen){
   const p=chosen.item;
   const material=ui.app.adapter.material?.(p.body_variant_id);
   cap.append(element('strong',p.name),element('span',[p.blank_length_mm,p.blank_width_mm,p.blank_thickness_mm].filter(Boolean).join(' × ')+' мм'+
    (p.blank_vent?' · Ø'+p.blank_vent.diameter:'')+(material?.name?' · '+material.name:'')));
   if(ui.current||/^shelf-(0|dryer)-\d+$/.test(chosen.key))
    button(cap,'Параметры',()=>{if(studio.big)studio.expand(false);ui.pickPart(chosen.key);});
   button(cap,'×',()=>{delete state.active;refresh();}).setAttribute('aria-label','Снять выделение');
  }else{
   cap.append(element('strong',summary(ui,built)));
   const hint=element('span',groups.length&&!['materials','light','handles','hardware'].includes(ui.tab)?'Нажмите размер в свету или перетащите полку':'Нажмите размер или деталь');
   cap.append(hint);
  }
  host.replaceChildren(bar,paper,cap);
  const svg=paper.firstElementChild;
  function edit(target,delta=0){
   const {clear,grab,bay,field,panel}=target.dataset,rect=target.getBoundingClientRect();
   const pair=clear??(delta?grab:null);
   let row,i,value,title;
   if(pair){
    const [j,index]=pair.split(':').map(Number);row=groups[j];i=index;value=row.sizes[i];
   }else if(bay||field){
    value=bay?groups.find(g=>g.id===bay).width:(s[field]??s.kitchenHood?.[field]);
    title=(bay?'В свету · сдвиг вытяжки':names[field])+', мм';
   }else if(panel){
    state.active=state.active===panel?null:panel;refresh();return;
   }else return;
   editDimension(ui,rect,{value,initial:value+delta,title,tools:!!row&&row.id!=='dryer',locked:row?.locks.includes(i),
    preview(f,type,mm){
     let sizes;
     if(row)sizes=applyKitchenHeight(f,row,i,type,mm);
     else changeSize(f,bay??field,mm,built);
     const test=ui.build(f);
     if(row)verifyResult(test,row,sizes);
     else{
      verifyOpening(test);
      if(field&&((test.spec[field]??test.spec.kitchenHood?.[field])!==mm))throw Error('Размер определяется выбранной комплектацией.');
     }
     if(test.spec.elevation+test.envelope.height>ui.app.adapter.room.height)throw Error('Шкаф выходит выше потолка.');
     return {message:sizes?describe(sizes):summary(ui,test),commit(){ui.fields=f;ui.render();}};
    }});
  }
  let drag,skip=false;
  svg.onpointerdown=e=>{
   const t=e.target.closest('[data-grab]');
   if(!t||e.button!==0)return;
   const [j,i]=t.dataset.grab.split(':').map(Number);
   drag={t,id:e.pointerId,start:e.clientY,dy:0,k:Number(t.dataset.scale),scale:svg.getScreenCTM().d,value:groups[j].sizes[i]};
   t.setPointerCapture(e.pointerId);
  };
  svg.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dy=e.clientY-drag.start;
   drag.dy=Math.abs(dy)<4?0:-Math.round(dy/drag.scale/drag.k);
   drag.t.setAttribute('transform','translate(0 '+(-drag.dy*drag.k)+')');
   cap.textContent='В свету · '+(drag.value+drag.dy)+' мм';
  };
  svg.onpointercancel=()=>{drag=null;refresh();};
  svg.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const {t,dy}=drag;drag=null;t.removeAttribute('transform');
   if(dy){skip=true;setTimeout(()=>{skip=false;},0);refresh();edit(svgReplacement(host,t.dataset.grab),dy);}
  };
  svg.onclick=e=>{const t=e.target.closest('[role=button]');if(!skip&&t)edit(t);};
  svg.onkeydown=e=>{
   if(['Enter',' '].includes(e.key)&&e.target.matches('[role=button]')){e.preventDefault();edit(e.target);}
  };
 }
 refresh();
}
const svgReplacement=(host,grab)=>host.querySelector('[data-grab="'+grab+'"]');
