import {fitIssue} from './hardware-fit.mjs';
import {verticalPlan,tallNeighbours} from './modus-runs.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import {kbTall,kbLower,twDoor,isTW,pairFor} from './kitchen-installed.mjs';
import {kbFinishes} from './kitchen-upper-kb-ui.mjs';
import catalogue from './modus-kitchen.json' with {type:'json'};

export function installedChoices(parent,f,change,items=[],groupId,probe){
 const id=f.id,value=f.kitchenModusFit;
 const parts=kbLower(id)?['KB 92','KB 96']:kbTall(id)?['KB 81','KB 82']:[];
 if(twDoor(id))parts.push('TW 08','TW 09');
 if(!parts.length)return;
 const box=document.createElement('fieldset');
 box.className='kitchen-kb';box.style.cssText='grid-column:1/-1;min-width:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px';
 const title=document.createElement('legend');title.textContent='Modus · профили и стекло';box.append(title);
 parent.append(box);
 function field(text,choices,selected,cb){
  const label=document.createElement('label'),select=document.createElement('select');
  label.style.cssText='display:flex;flex-direction:column;align-items:stretch;gap:4px;min-width:0';
  label.textContent=text;select.setAttribute('aria-label',text);
  for(const [code,name] of choices)select.add(new Option(name,code));
  select.value=selected;select.onchange=()=>cb(select.value);label.append(select);box.append(label);return select;
 }
 const labels={'KB 92':'KB 92 / 91 · без света','KB 96':'KB 96 / 95 · LED','KB 81':'KB 81 · между пеналами','KB 82':'KB 82 · крайний',
  'TW 08':'TW 08 · стекло, −11 мм','TW 09':'TW 09 · стекло, −40 мм'};
 const option=sku=>{
  const p=catalogue.profiles[sku],opt={sku,color:p.colors.includes(value?.color)?value.color:p.colors[0]};
  if(kbTall(id)){
   const sides=groupId?tallNeighbours(items,groupId):{};
   const near=['left','right'].find(k=>sides[k]?.gap===30);
   opt.side=value?.side??(sku==='KB 81'?near:sides.left&&!sides.right?'right':sides.right&&!sides.left?'left':null)??(f.swing==='right'?'left':'right');
  }
  if(p.group==='lower')opt.ends=value?.ends??['plain','plain'];
  return opt;
 };
 const choices=parts.filter(sku=>sku===value?.sku||!probe||!fitIssue(()=>probe(option(sku))));
 const profile=field('Установка Modus',[['','Без встроенного профиля'],...choices.map(c=>[c,labels[c]])],value?.sku??'',sku=>change(sku?option(sku):null));
 sectionPicker(profile,{title:'Встроенный профиль',open:Boolean(value)});
 if(!value)return;
 const p=catalogue.profiles[value.sku],set=patch=>change({...value,...patch});
 field('Отделка профиля',p.colors.map(c=>[c,c+' · '+(kbFinishes[c]?.[0]??'Чёрный матовый')]),value.color,color=>set({color}));
 const note=document.createElement('small');note.style.gridColumn='1/-1';
 if(kbTall(id)){
  field('Сторона зазора',[['left','Слева'],['right','Справа']],value.side,side=>set({side}));
  if(id==='tall-appliance')field('Компенсатор у духовки',[['','Без компенсатора'],['A26','KB 80 · чёрный матовый'],['A00','KB 80 · серебро']],value.compensator??'',v=>{
   const copy={...value};if(v)copy.compensator=v;else delete copy.compensator;change(copy);
  });
  note.textContent='Корпус '+f.width+' мм + 30 мм под профиль = '+(f.width+30)+' мм. Выступ 12 мм. Отступ края фасада 20,5 мм со стороны профиля. Петли с противоположной стороны. Крепление Ø4,2 по оси 20,5 мм. Проверьте высоты по месту.'+
   (value.sku==='KB 81'?' Зазор между пеналами задайте один раз. Проверьте, что у соседнего фасада остаётся место под выступ 12 мм.':'');
  const plan=groupId&&verticalPlan(items,groupId,value);
  if(plan){
   note.textContent=[plan.note,...plan.warnings,'После изменения габаритов разметка пересчитается.'].join(' · ');
   if(plan.warnings.length)note.style.color='#92400e';
  }
 }else if(isTW(value)){
  note.textContent='Основа ЛДСП 16 мм и стекло 4 мм. Профиль '+(id==='wall-swing'?'снизу':'сверху')+
   '. Высота ЛДСП меньше на '+p.sub+' мм. Паз 2 × 10 мм, ось 6,5 мм от лицевой плоскости. Пробная посадка с клеем.';
 }else{
  const variants=[['plain','Продолжение ряда'],['capInside','Заглушка внутренняя'],['capOutside','Заглушка внешняя'],
   ['cornerInside','Угол внутренний'],['cornerOutside','Угол внешний']];
  ['Слева','Справа'].forEach((label,i)=>field(label,variants,value.ends?.[i]??'plain',v=>{
    const ends=[...value.ends];ends[i]=v;set({ends});
  }));
  if(p.led)field('Подсветка',[['off','Без ленты'],['on','LED и рассеиватель']],value.light?'on':'off',v=>{const next={...value,light:v==='on'};if(!next.light)delete next.feed;change(next);});
  if(p.led&&value.light)field('Вывод LED',[['left','У левого торца'],['right','У правого торца']],value.feed??'left',feed=>set({feed}));
  const mid=catalogue.profiles[pairFor(value.sku)];
  note.textContent='Сверху '+value.sku+' · выборка '+p.recess.slice(0,2).join(' × ')+' мм. В стыках выдвижных фасадов '+
    pairFor(value.sku)+' · '+mid.recess.slice(0,2).join(' × ')+' мм. R5. В собранном углу стык имеет приоритет.'+
    (p.led&&value.ends.some(k=>k.startsWith('cap'))?' Припуск заглушек LED уточните по образцу до резки.':'');
 }
 const view=document.createElement('canvas');view.width=256;view.height=132;view.style.cssText='width:128px;height:66px';
 const ctx=view.getContext('2d'),scale=Math.min(236/p.depth,120/p.width);
 ctx.beginPath();
 for(const path of p.section){path.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](8+b*scale,126-a*scale));ctx.closePath()}
 ctx.fillStyle=kbFinishes[value.color]?.[1]??'#222';ctx.fill('evenodd');ctx.strokeStyle='#445';ctx.stroke();
 view.setAttribute('aria-label','Сечение '+value.sku+' · '+value.color);
 const help=document.createElement('a');
 help.textContent='Чертежи Modus · стр. '+(isTW(value)?'137':kbTall(id)?'78–79':'76–77');
 help.href='https://modusline.by/documents.html';help.rel='noopener';help.target='_blank';
 if(value.light)note.textContent+=' Вывод у '+(value.feed==='right'?'правого':'левого')+' торца. Сверление по месту.';
 box.append(view,help,note);
}
