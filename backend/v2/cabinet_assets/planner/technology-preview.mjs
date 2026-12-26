import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {proposalAdapter,commitProposal,rebuild} from './project-proposal.mjs';

const mm=n=>Number(n.toFixed(2)).toLocaleString('ru-RU')+' мм';
const signature=issue=>[issue.itemId,issue.code,issue.message].join('|');

// A change can affect the adjoining cabinets. Check the entire project, including
// the other face of a shared divider, before offering to apply a candidate.
export function clearsIssue(before,after,issue){
  const known=new Map();
  for(const row of before.issues){
    const key=signature(row);
    if(row.code===issue.code&&row.itemId===issue.itemId)continue;
    known.set(key,(known.get(key)??0)+1);
  }
  for(const row of after.issues){
    const key=signature(row);
    if(!known.get(key))return false;
    known.set(key,known.get(key)-1);
  }
  return true;
}

function tryChange(adapter,issue,report,change){
  const copy=proposalAdapter(adapter);
  copy.select(issue.itemId);
  try{
    const preview=change(copy);
    if(preview&&clearsIssue(report(adapter.state),report(copy.state),issue))return {...preview,state:copy.state};
  }catch{
    // Legacy, manually altered and incompatible assemblies need a manual solution.
  }
  return null;
}

function rebuildWardrobe(copy,spec){
  applyAssistantPlan(copy,prepareAssistantPlan(copy,{action:'update',spec}));
}

function drillPlan(adapter,issue,report,meta){
  const {panels,y,otherY,distance}=issue.fix;
  const difference=Math.abs(y-otherY),minimum=Math.ceil(distance-difference);
  const before='Оси на высоте '+mm(y)+' и '+mm(otherY);
  for(const id of panels){
    const match=id?.match(/:shelf-(\d+)-(\d+)$/),shelf=adapter.items.find(it=>it.item_id===id);
    if(!match||!shelf||!meta||meta.spec.kitchenModel)continue;
    const section=Number(match[1]),level=Number(match[2]);
    const delta=panels[0]===id?y-otherY:otherY-y;
    const sign=delta<0?-1:1;
    for(const shift of new Set([sign*minimum,-sign*Math.ceil(distance+difference),32,-32])){
      const trial=tryChange(adapter,issue,report,copy=>{
        const spec=structuredClone(meta.spec);
        spec.shelfLevels??=spec.sectionShelves.map(count=>Array(count).fill(null));
        const target=Math.round(shelf.elevation_mm+shift);
        spec.shelfLevels[section][level]={mode:'floor',mm:target};
        rebuildWardrobe(copy,spec);
        if(copy.items.find(i=>i.item_id===id)?.elevation_mm!==target)return null;
        return {before,after:'Низ полки '+mm(shelf.elevation_mm)+' → '+mm(target),
          note:'Секция '+(section+1)+', полка '+(level+1)+' · '+(shift>0?'поднять':'опустить')+' на '+mm(Math.abs(target-shelf.elevation_mm))+'. После перестроения присадка проверена.'};
      });
      if(trial)return trial;
    }
  }
  return {before,after:'Разнос по высоте от '+mm(distance),
    note:'Увеличьте разницу отметок минимум на '+mm(minimum)+' или измените крепление одной из секций. Повторите проверку присадки.'};
}

function hingePlan(adapter,issue,report,meta){
  const {section,y,doorId,index}=issue.fix;
  const slot=issue.fix.slot??section;
  const before='Секция '+(section+1)+' · расчётная ось '+mm(y)+(issue.fix.shortage?' · не хватает '+mm(issue.fix.shortage):'');
  const bank=meta?.spec.drawerBanks?.[slot];
  if(bank&&!meta.spec.kitchenModel){
    const variants=[];
    if(meta.spec.front.autoHinges)for(const offset of [90,130,110]){
      if(offset!==meta.spec.front.offset)variants.push({offset});
    }
    if(!bank.swingReturn&&bank.kind==='internal'&&bank.faces.every(face=>!face.system)){
      if(!bank.hingeDepthFit)variants.push({clearance:true},{recess:true});
      if(bank.layout==='equal'&&bank.faces.every(face=>face.height==null)){
        for(const gap of [10,18,20,30])if(gap>bank.gap)variants.push({gap,clearance:true},{gap},{gap,recess:true});
      }
    }
    for(const variant of variants){
      const trial=tryChange(adapter,issue,report,copy=>{
        const spec=structuredClone(meta.spec);
        const {recess,gap,offset,clearance}=variant;
        if(recess)spec.drawerBanks[slot].hingeDepthFit='recessed';
        if(clearance)spec.drawerBanks[slot].hingeClearanceMm=5;
        if(gap)spec.drawerBanks[slot].gap=gap;
        if(offset)spec.front.offset=offset;
        rebuildWardrobe(copy,spec);
        const parts=copy.items.filter(it=>it.assistant_carcass?.group_id===meta.group_id);
        // Only the affected bank behind the doors can be recessed or re-spaced.
        const fronts=adapter.state.items.filter(p=>p.assistant_carcass?.group_id===meta.group_id&&p.blank_axis==='front'&&
          !p.item_id.startsWith(meta.group_id+':drawer-'+slot+'-'));
        for(const p of fronts){
          const old=parts.find(it=>it.item_id===p.item_id);
          if(!old||['x','z','elevation_mm','width','height','depth'].some(k=>p[k]!==old[k]))return null;
        }
        const axis=doorHinges(parts.find(it=>it.item_id===doorId),parts)[index];
        if(!axis)return null;
        const changes=[];
        if(clearance)changes.push('Оставить 5 мм для прохода чашки за закрытой дверью.');
        if(gap)changes.push('Зазор между внутренними шуфлядами с '+mm(bank.gap)+' до '+mm(gap)+'. Изменится только высота внутренних фасадов.');
        if(recess)changes.push('Заглубить внутренние шуфляды секции '+(section+1)+' и пересчитать длину направляющих. Проверьте полезную глубину.');
        if(offset)changes.push('Изменить базовый отступ петель корпуса с '+mm(meta.spec.front.offset)+' до '+mm(offset)+'.');
        return {before,after:'Петля '+(index+1)+' · ось '+mm(axis.position.y),recess,
          note:changes.join(' ')+' Положение и размеры наружных фасадов сохранены.'};
      });
      if(trial)return trial;
    }
  }
  return {before,after:'Освободить зону петли '+(index+1),
    note:'Проверьте смещение блока в секции '+(section+1)+' и длину направляющих. Подтверждённого автоматического решения без перемещения наружных фасадов нет.'};
}

function openingPlan(adapter,issue,report,meta){
  const {wall,gap,lateral,extra,kind,target}=issue.fix;
  const filler=lateral&&kind==='door';
  const before=wall?'Стена '+wall+' · пересечение '+mm(extra):'Препятствие · '+target;
  const after=filler?'Место под бленду от '+mm(Math.max(0,Math.ceil(gap+extra))):wall?'Добавить к зазору '+mm(extra):'Изменить расположение';
  const note=wall?'Текущий зазор до стены '+wall+' составляет '+mm(gap)+'. Сместите корпус минимум на '+mm(extra)+'. '+
    (filler?'Учтите толщину бленды, ручку и запас на монтаж. Проверьте примыкание соседних секций.':'Проверьте свободное место перед модулем.'):
    kind==='drawer'?'Освободите пространство до полного выдвижения шуфляды. Проверьте ход направляющей.':
    'Проверьте смену стороны навески или ограничитель угла открывания с учётом указанного препятствия.';
  const spec=meta?.spec,swing=spec?.front?.swing;
  if(kind==='door'&&['base-swing','wall-swing'].includes(spec?.kitchenModel)&&['left','right'].includes(swing)&&spec.front.autoHinges){
    const next=swing==='left'?'right':'left';
    const trial=tryChange(adapter,issue,report,copy=>{
      rebuild(copy,meta.group_id,fields=>{fields.swing=next;});
      const changed=copy.items.find(it=>it.assistant_carcass?.group_id===meta.group_id)?.assistant_carcass.spec;
      if(changed?.front?.swing!==next)return null;
      return {before,after:'Петли '+(next==='right'?'справа':'слева'),swing,
        note:'Сменить сторону навески фасада. Траектория проверена в проекте.'+(filler?' При прежней навеске нужно место под бленду от '+mm(Math.ceil(gap+extra))+'.':'')};
    });
    if(trial)return trial;
  }
  return {before,after,note};
}

export function technologyPlan(adapter,issue,report){
  const fix=issue.fix;
  const meta=adapter.items.find(it=>it.item_id===issue.itemId)?.assistant_carcass;
  if(issue.code==='dishwasher-plinth'){
    const {height,setback,minSetback,maxHeight}=fix;
    const depth=Math.max(setback,minSetback),top=Math.min(height,maxHeight);
    const caption=(h,d)=>'Высота '+mm(h)+' · отступ '+mm(d);
    return {before:caption(height,setback),after:caption(top,depth),
      note:'На участке ПММ '+[height>top?'уменьшите высоту цоколя на '+mm(height-top):'',depth>setback?'утопите цоколь ещё на '+mm(depth-setback):''].filter(Boolean).join(' и ')+'. Сверьте вырез с монтажной схемой модели и проверьте опоры.'};
  }
  if(issue.code==='stock-size'){
    const {length,width,usableLength,usableWidth}=fix;
    const nx=Math.ceil(length/usableLength),ny=Math.ceil(width/usableWidth);
    const size=(l,w)=>l.toLocaleString('ru-RU')+' × '+mm(w);
    if(fix.worktop){
      const option=fix.worktop.choices[0];
      return {before:'Заготовка '+size(length,width),
        after:option?option.title+' · '+size(option.length,option.width):'Подберите другой формат',
        note:fix.worktop.message+'. Проверьте варианты в разделе «Уточнения сметы». У постформинга обрезают по 10 мм с двух торцов.'};
    }
    return {before:'Заготовка '+size(length,width),after:'Лист от '+size(Math.ceil(length+20),Math.ceil(width+20)),nx,ny,
      note:'Подберите лист с запасом на обрезку по 10 мм с края. Если стык допустим, можно разделить деталь. Количество заготовок — '+nx*ny+', размер каждой до '+size(Math.ceil(length/nx),Math.ceil(width/ny))+'. Проверьте направление текстуры, опору под стыком и пропил 4,4 мм.'};
  }
  if(issue.code==='opposing-drill')return drillPlan(adapter,issue,report,meta);
  if(issue.code==='drawer-hinge')return hingePlan(adapter,issue,report,meta);
  return openingPlan(adapter,issue,report,meta);
}

const element=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
function diagram(issue,plan,after){
  const figure=element('figure'),canvas=element('canvas');
  canvas.width=560;canvas.height=268;canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');ctx.scale(2,2);
  const fix=issue.fix,ink='#2e5045',tint='#c5d3c9',accent=after?'#197447':'#b95133';
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const disc=(x,y,r,color)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
  const line=(x,y,a,b,color,width=2)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
  ctx.font='600 13px Segoe UI, sans-serif';ctx.fillStyle=after?ink:accent;
  ctx.fillText(after?(plan.state?'После проверки':'Вариант решения'):'Сейчас',6,16);
  if(issue.code==='dishwasher-plinth'){
    const scale=Math.min(78/Math.max(1,fix.height,fix.maxHeight),130/Math.max(1,Math.abs(fix.setback),fix.minSetback));
    const h=(after?Math.min(fix.height,fix.maxHeight):fix.height)*scale;
    const d=(after?Math.max(fix.setback,fix.minSetback):fix.setback)*scale;
    box(25,118,230,3,ink);box(42,27,17,85-fix.maxHeight*scale/2,ink);
    box(59,118-fix.maxHeight*scale,fix.minSetback*scale,fix.maxHeight*scale,'#ecd9c9');
    box(59+d,118-h,12,h,accent);
    ctx.setLineDash([4,3]);line(59,118-fix.maxHeight*scale,235,118-fix.maxHeight*scale,ink,1);
    line(59+fix.minSetback*scale,30,59+fix.minSetback*scale,118,ink,1);ctx.setLineDash([]);
  }else if(issue.code==='stock-size'){
    const scale=Math.min(222/Math.max(fix.usableLength,fix.length),90/Math.max(fix.usableWidth,fix.width));
    const w=fix.length*scale,h=fix.width*scale;
    box(26,30,after?w:fix.usableLength*scale,after?h:fix.usableWidth*scale,tint);
    ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.strokeRect(26,30,w,h);
  }else if(issue.code==='opposing-drill'){
    box(111,27,58,98,tint);
    const y=after?51:76;
    line(39,76,143,76,ink,9);line(143,y,240,y,accent,9);
    disc(143,76,8,ink);disc(143,y,7,accent);
  }else if(issue.code==='drawer-hinge'){
    box(48,27,13,95,ink);
    const between=after&&!plan.recess;
    for(const y of [30,64,98])box(after&&plan.recess?94:68,y,144,between?18:24,tint);
    const y=between?56:75;
    line(54,y,82,y,accent,8);disc(75,y,between?7:10,accent);
  }else if(fix.kind==='drawer'){
    box(42,26,190,34,ink);box(55,60,164,50,tint);box(37,after?120:91,200,7,accent);
  }else{
    const reverse=plan.swing==='right'?!after:plan.swing==='left'?after:false;
    const x=after&&!plan.swing?80:48;
    box(25,27,12,100,ink);box(x,29,152,22,tint);
    const pivot=reverse?x+152:x;
    line(x,51,x+152,51,ink,3);line(pivot,51,pivot+(reverse?1:-1)*19,122,accent,5);disc(pivot,51,5,ink);
    ctx.beginPath();ctx.arc(pivot,51,71,reverse?1.31:0,reverse?Math.PI:1.83);ctx.setLineDash([3,4]);ctx.strokeStyle=accent;ctx.lineWidth=1.5;ctx.stroke();
  }
  figure.append(canvas,element('figcaption',after?plan.after:plan.before));return figure;
}

export function showTechnology(safety,issue){
  const {app,bridge}=safety,report=scene=>safety.report(scene);
  const stamp=()=>JSON.stringify([bridge.projectId(),bridge.payload(),app.estimate?.quote?.fingerprint]);
  const current=stamp();
  const dialog=element('dialog','','planner-assist');dialog.id='technology-preview';
  const head=element('div','','assist-head'),body=element('div','','assist-body'),foot=element('div','','assist-foot');
  const close=()=>dialog.close(),status=element('div','','assist-status');
  const button=(text,onclick,primary=false)=>Object.assign(element('button',text,primary?'assist-primary':'secondary'),{type:'button',onclick});
  head.append(element('h2','Проверка технолога'),button('Закрыть',close));
  body.append(element('strong',issue.name),element('p',issue.message));
  foot.append(status);
  const actual=report(app.adapter.state).issues.find(i=>signature(i)===signature(issue)&&JSON.stringify(i.fix)===JSON.stringify(issue.fix));
  if(!actual){safety.showChecks();return;}
  const plan=technologyPlan(app.adapter,actual,report);
  const figures=element('div','','assist-diagram');
  figures.append(diagram(issue,plan,false),diagram(issue,plan,true));
  body.append(figures,element('p',plan.note));
  status.textContent=plan.state?'После применения можно отменить изменение.':'Схема для ручной доработки. После изменения проверьте проект ещё раз.';
  foot.append(button('Показать в 3D',()=>{
    close();safety.checksDialog.close();
    app.adapter.select(issue.fix.doorId??issue.itemId);app.scene.fit('selected');
  }));
  if(plan.state)foot.append(button('Применить исправление',()=>{
    try{
      if(current!==stamp()||app.workspace.isClient()||!clearsIssue(report(app.adapter.state),report(plan.state),issue)){
        status.textContent='Проект изменился. Откройте проверку заново.';return;
      }
      commitProposal(app,plan.state,'Исправление · '+issue.name);
      close();safety.showChecks();
    }catch(error){status.textContent=error.message;}
  },true));
  dialog.append(head,body,foot);document.body.append(dialog);
  safety.checksDialog.addEventListener('close',close);
  dialog.addEventListener('close',()=>{safety.checksDialog.removeEventListener('close',close);dialog.remove();},{once:true});
  dialog.showModal();
}
