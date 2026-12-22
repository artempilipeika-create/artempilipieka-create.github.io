// Clear openings, never external appliance dimensions. Absent cards preserve
// the original 600 mm family and the factory workshop datums.
export const ovenHeight=s=>s.workshop?.mount?.oven??595;
export const microHeight=s=>s.workshop?.mount?.micro??380;
export const machineModels=['base-oven','tall-appliance','tall-fridge'];
export function mountProblem(s){
 const m=s.workshop?.mount;
 if(!m)return '';
 const fridge=s.kitchenModel==='tall-fridge',micro=Boolean(s.workshop.microwave);
 const mm=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(!machineModels.includes(s.kitchenModel)||!mm(m.width,300,1164)||!mm(m.depth,100,1200))
  return 'Укажите ширину и глубину ниши по монтажной карте в целых миллиметрах.';
 if(m.width!==s.width-2*s.thickness)return 'Ширина ниши по карте '+m.width+' мм. В корпусе '+(s.width-2*s.thickness)+' мм. Проверьте боковины.';
 if(s.depth<m.depth)return 'Для техники нужно '+m.depth+' мм по глубине. Увеличьте глубину боковины на '+(m.depth-s.depth)+' мм.';
 if(fridge){
  if(!mm(m.fridge,764,2364)||m.fridge!==s.height-2*s.thickness)return 'Высота ниши холодильника должна быть '+m.fridge+' мм. Проверьте привязку верха пенала.';
  if(!['left','right'].includes(m.hand))return 'Укажите сторону петель холодильника.';
 }else if(!mm(m.oven,300,1000)||micro&&!mm(m.micro,200,800))return 'Проверьте высоту каждой ниши по монтажной карте.';
 if(typeof m.model!=='string'||m.model.length>80||/[\u0000-\u001f]/.test(m.model))return 'Уточните название модели техники.';
 return '';
}
// The marker is the hinge axis, viewed from the front. Keep the native
// select for keyboard access and show the selected movement next to it.
function openingLegend(grid,hand,fridge){
 const legend=document.createElement('div'),down=hand==='down',right=hand==='right';
 legend.className='ai-span appliance-opening-legend';
 const line=down?'M6 48H74':right?'M74 6V48':'M6 6V48';
 const swing=down?'M6 6L40 48L74 6':right?'M6 6L74 27L6 48':'M74 6L6 27L74 48';
 const shape=fridge?'M6 34H74':'M15 14H65V40H15Z';
 legend.innerHTML=`<svg width="66" height="48" viewBox="0 0 80 54" aria-hidden="true">
  <rect x="6" y="6" width="68" height="42" fill="#fafcf9" stroke="#718178" stroke-width="2"/>
  <path d="${shape}" stroke="#a8b8b0" fill="#e1ebe4"/>
  <path d="${swing}" stroke="#435e51" stroke-width="1.7" fill="none" stroke-dasharray="4 2"/>
  <path d="${line}" stroke="#14503b" stroke-width="6"/></svg>`;
 const label=fridge?'Холодильник':'СВЧ';
 legend.append(document.createTextNode(label+' · '+(down?'дверца откидывается вниз':right?'ось открывания справа':'ось открывания слева')+'. Вид спереди.'));
 grid.append(legend);
}
export function machineControls(ui,grid,number,select){
 const f=ui.fields,o=f.workshop,fridge=f.id==='tall-fridge',m=o.mount,t=f.bodyThickness??18;
 select('applianceMode','Размеры техники',m?'custom':'standard',[['standard','Стандартные ниши'],['custom','По монтажной карте']],value=>{
  if(value==='standard'){delete o.mount;f.width=600;return;}
  o.mount={model:'',width:f.width-2*t,depth:Math.max(550,f.depth),
    ...(fridge?{fridge:f.height-2*t,hand:'right'}:{oven:595,...(o.microwave?{micro:380}:{})})};
 });
 if(!m)return;
 const name=document.createElement('label'),input=document.createElement('input');
 name.textContent='Модель техники';input.name='machineModel';input.maxLength=80;
 input.value=m.model;input.placeholder='Марка и артикул';input.oninput=()=>{m.model=input.value;ui.draw();};
 name.append(input);grid.append(name);
 const clear=number('mountWidth','Ширина ниши в свету, мм',m.width,300,f.id==='tall-appliance'?600-2*t:1164,v=>{m.width=v;f.width=v+2*t;});
 clear.onchange=()=>ui.render();
 number('mountDepth','Требуемая глубина ниши, мм',m.depth,100,1200,v=>m.depth=v);
 if(fridge){
  const h=number('mountFridge','Высота ниши холодильника, мм',m.fridge,764,2364,v=>{m.fridge=v;f.height=v+2*t;});
  h.readOnly=Boolean(f.tallAlignment?.top);h.onchange=()=>ui.render();
  select('mountHand','Петли холодильника',m.hand,[['left','Слева'],['right','Справа']],v=>m.hand=v);
 }else{
  number('mountOven','Высота ниши духовки, мм',m.oven,300,1000,v=>m.oven=v);
  if(o.microwave)select('mountMicroHand','Открывание СВЧ',m.microHand??'left',[['left','Петли слева'],['right','Петли справа'],['down','Вниз']],v=>m.microHand=v);
  if(o.microwave)number('mountMicro','Высота ниши СВЧ, мм',m.micro??380,200,800,v=>m.micro=v);
 }
 if(fridge||o.microwave)openingLegend(grid,fridge?m.hand:m.microHand??'left',fridge);
 const note=document.createElement('small');note.className='ai-span';
 note.textContent='Задайте чистый проём по документации прибора. Ширина корпуса включает две боковины по '+t+' мм. Глубину и вентиляцию проверьте по схеме производителя.'+(fridge?'':' Канал за опорными полками 50 мм.');
 grid.append(note);
}
