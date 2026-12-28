import {canGrain,grainEdit,grainNote,grouped,groupLayout,layout,assignGroup,trim,kerf} from './part-grain.mjs';
import {openingPoints} from './panel-openings.mjs';
const number=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3});
const size=(w,h)=>number(w)+' × '+number(h)+' мм';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,run)=>Object.assign(el('button',text),{type:'button',onclick:run});
function svg(tag,attrs,text=''){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);
 e.textContent=text;return e;
}
function panel(reg,item,material){
 const L=item.blank_length_mm,W=item.blank_width_mm;
 const k=Math.min(300/L,132/W),w=k*L,h=k*W,x=(338-w)/2,y=(166-h)/2;
 const across=item.blank_grain?.axis==='width';
 const art=svg('svg',{viewBox:'0 0 338 166',class:'mf-register-edge','aria-label':'Направление рисунка детали'});
 art.append(svg('rect',{x,y,width:w,height:h,fill:'#e5eee9',stroke:'#9caf9f'}));
 for(const cut of item.blank_cutouts??[]){
  art.append(svg('polygon',{points:openingPoints(cut,W,L).map(([a,b])=>(x+b*k)+','+(y+a*k)).join(' '),fill:'#fff',stroke:'#a06f39'}));
 }
 const arrow=svg('g',{transform:'translate(169 83) rotate('+(across?-90:0)+')',role:'button',tabindex:'0','aria-label':'Повернуть волокна на 90°',cursor:'pointer'});
 const a=Math.max(15,Math.min(105,(across?h:w)*.37));
 arrow.append(svg('rect',{x:-a-8,y:-14,width:2*a+16,height:28,rx:9,fill:'#fff','fill-opacity':.88}),
  svg('path',{d:'M '+(-a)+' 0 H '+a+' m -9 -7 l 9 7 -9 7',stroke:'#21614c','stroke-width':3,fill:'none'}));
 arrow.onclick=()=>reg.edit('Поворот рисунка',()=>grainEdit(reg.app.adapter.items,item,'turn',material));
 arrow.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();arrow.onclick();}};
 art.append(arrow);
 return art;
}

function sheet(plan){
 const [L,W]=plan.stock??[plan.length+2*trim,plan.width+2*trim];
 const k=314/L,dy=W*k,art=svg('svg',{viewBox:'0 0 338 '+(dy+60),width:'100%','aria-label':'Группа фасадов на листе'});
 art.append(svg('rect',{x:12,y:30,width:L*k,height:dy,stroke:'#6f7a77',fill:'#e4e6df'}),
  svg('rect',{x:12+trim*k,y:30+trim*k,width:(L-2*trim)*k,height:(W-2*trim)*k,fill:'#f9faf7'}),
  svg('text',{x:12,y:18,'font-size':11,fill:'#305747'},'Волокна → · '+(plan.stock?size(L,W):'формат листа не указан')));
 for(const [i,p]of plan.parts.entries()){
  const x=12+(trim+p.x)*k,y=30+(trim+p.y)*k,w=p.length*k,h=p.width*k;
  const r=svg('rect',{x,y,width:w,height:h,fill:i%2?'#b8d5c9':'#8eb6a5',stroke:'#2d5a48','stroke-width':.45});
  r.append(svg('title',{},p.item.name+' · '+size(p.length,p.width)));
  art.append(r);
  if(w>12&&h>12)art.append(svg('text',{x:x+w/2,y:y+h/2+4,'text-anchor':'middle','font-size':11,fill:'#224536'},i+1));
 }
 art.append(svg('text',{x:12,y:dy+47,'font-size':10,fill:'#305747'},'Пропил '+number(kerf)+' мм · обрезка по '+trim+' мм'));
 return art;
}
export function grainControls(reg,item,box,material){
 if(!canGrain(item))return;
 const adapter=reg.app.adapter,all=adapter.items,grid=item.blank_grain?.grid;
 const ids=new Set(reg.ids()),marked=all.filter(p=>ids.has(p.item_id));
 const current=grid&&grouped(all,item),showGroup=grid&&(marked.length<=1||marked.every(p=>p.blank_grain?.grid?.id===grid.id));
 const selected=showGroup?current:marked,axis=item.blank_grain?.axis??'length';
 const wrap=el('details');wrap.open=Boolean(grid||item.blank_grain||reg.grainOpen||selected.length>1&&item.blank_axis==='front');
 wrap.ontoggle=()=>{if(wrap.isConnected)reg.grainOpen=wrap.open;};
 wrap.append(el('summary',grainNote(item)||'Направление волокон · исходное'),
   panel(reg,item,material),el('small','Длина детали показана по горизонтали. Нажмите стрелку, чтобы повернуть рисунок'+(grid?' всей группы.':'.')));
 if(item.blank_grain)wrap.append(button('Вернуть исходное направление',()=>reg.edit('Исходное направление',()=>grainEdit(adapter.items,item,'reset'))));
 if(grid)wrap.append(button('Разъединить группу',()=>reg.edit('Разъединение рисунка',()=>grainEdit(adapter.items,item,'release'))));
 if(item.blank_axis==='front'){
  if(selected.length<2&&!grid)wrap.append(el('small','Для общего рисунка отметьте несколько соседних фасадов с одним декором.'));
  else try{
   const plan=layout(selected,axis,material);
   let stale=false;
   if(showGroup)try{groupLayout(all,item,material);}catch(error){stale=true;wrap.append(el('p',error.message));}
   wrap.append(el('strong','Рисунок · '+plan.cols+' × '+plan.rows+' фасадов'),
    el('small','Блок на листе '+size(plan.length,plan.width)+'. Чистая площадь '+number(plan.net/1e6)+' м². На пропилы внутри группы дополнительно '+number(plan.reserve/1e6)+' м².'));
   if(plan.fits===false)wrap.append(el('p','Группа не помещается на лист '+size(...plan.stock)+'. Измените направление или разделите фасады.'));
   else{
    wrap.append(sheet(plan));
    if(!plan.stock)wrap.append(el('small','Формат подтвердите при расчёте раскроя. Показан габарит самой группы.'));
    if(!showGroup||stale)wrap.append(button('Объединить рисунок · '+selected.length,()=>reg.edit('Непрерывный рисунок',()=>assignGroup(all,selected,axis,material))));
    const coords=el('details');coords.append(el('summary','Размеры и позиции на листе'));
    for(const [i,p] of plan.parts.entries())coords.append(el('p',(i+1)+'. '+p.item.name+' · '+size(p.length,p.width)+' · X '+number(p.x+trim)+' / Y '+number(p.y+trim)));
    coords.append(el('small','Предварительный вид от края листа. При расчёте блок перемещается целиком. Общий расход зависит от других деталей и остатков.'));
    wrap.append(coords);
   }
  }catch(error){wrap.append(el('small',error.message));}
 }
 if(item.blank_grain)wrap.append(el('small','В раскрое направление фиксируется. При ручном импорте в БАЗИС сверьте расположение по пометкам на деталях.'));
 box.append(wrap);
}
