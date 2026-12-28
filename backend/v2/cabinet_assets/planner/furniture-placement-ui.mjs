import {assistantStamp} from './assistant-model.mjs?v=20261211-corner-plinth';
import {furniture,furnitureCount,lineAt,idOf,nearestSnap,snapFurniture,shiftFurniture,sharedRowPlan,suggestPostBreaks,stackedFrontPlan,toePlan,commitFurniture,footDiagram,
 distances,positionFurniture,alignFurniture,resizeFurniture,distributeWidths,magneticShift,roofRun,commonUpperPlan,separateUpperPlan} from './furniture-placement.mjs';
import {PlacementView} from './furniture-placement-view.mjs';
import {upperDrawing} from './upper-placement-drawing.mjs';
import {upperLiftNote,loftSpringOptions} from './kitchen-loft-hardware.mjs';
import {placementIds,linkPlacement} from './furniture-placement.mjs';
import {jointOptions} from './carcass-joints.mjs';
import {rowToeDiagram,toeSection,wireToeBreaks} from './wardrobe-row-toe-ui.mjs';
import {stockInput,stockResult} from './wardrobe-row-stock.mjs';
import {plinthFoot} from './plinth-options.mjs';
import {rotateShortcut,quarterTurn} from './mobility.mjs';
import {cabinetEnvelope} from './wardrobe-surround.mjs';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
function button(text,run,primary=false,off=false,on){
 const b=el('button',primary?'fp-action':'',text);b.type='button';b.disabled=off;
 if(on!==undefined)b.setAttribute('aria-pressed',String(on));b.onclick=run;return b;
}
const row=(...children)=>{const a=el('div','fp-row');a.append(...children);return a};
const space=()=>el('span','fp-space');
const small=t=>el('span','fp-small',t);
function numberField(label,value,step=1,min=0){
 const input=el('input');Object.assign(input,{type:'number',step,min,value});input.setAttribute('aria-label',label);return input;
}
const fmt=v=>Number(v.toFixed(2)).toLocaleString('ru-RU',{useGrouping:false});
function choices(options,value,onChange,label){
 const group=el('div','fp-switch');group.setAttribute('role','group');group.setAttribute('aria-label',label);
 for(const [id,t] of options){
  const b=button(t,()=>onChange(id),false,false,id===value);b.dataset.mode=id;group.append(b);
 }
 return group;
}
function select(label,values,value,change){
 const f=el('label','fp-field',label),s=el('select');
 for(const [id,t,off] of values){const o=new Option(t,id,false,id===value);o.disabled=!!off;s.add(o)}
 s.onchange=()=>change(s.value);f.append(s);return f;
}
export function localToeChoices(wizard,host){
 const s=wizard.fields,feet=s.feet;
 if(!plinthFoot(s)||s.kitchenModel||s.coupeMS161||s.desk)return;
 const modes=choices([['whole','Сплошной'],['sections','По секциям'],['none','Без цоколя']],feet.toeMode??'whole',v=>{
  if(v!=='none'&&feet.toeMode==='none')delete feet.toeSkipFront;
  feet.toeMode=v;wizard.changed();wizard.render();
 },'Цоколь изделия');
 modes.classList.add('fp-local');host.append(modes);
 const art=el('div','fp-one');
 try{
  const boards=footDiagram(s),x=-s.width/2;
  const plan={cuts:new Map(),pieces:boards.map(b=>({lo:b.x-b.width/2-x,hi:b.x+b.width/2-x}))};
  art.innerHTML=rowToeDiagram({cabinets:[{id:'one',fields:s}]},plan);
  const caption=boards.length?boards.map(b=>fmt(b.width)).join(' + ')+' мм · высота '+boards[0].height+' мм':'Опоры остаются на месте';
  art.append(small(caption));
 }catch(e){art.textContent=e.message}
 host.append(art);
}
// The M6 socket is in the supporting end itself. Show the real contact area before
// proposing any recess. Its 10 mm lift cannot carry a standard under-base board.
function endFootDetail(u,rows,mode){
 const root=el('div','fp-art'),diagram=el('div','fp-diagram');
 const t=u.spec.thickness,axis=u.spec.feet.front,adjacent=rows.find(o=>o!==u&&o.spec.feet?.article==='118779');
 const pitch=adjacent?(t+adjacent.spec.thickness)/2:t;
 const center=260,scale=Math.min(3,170/(axis+15)),z=23+axis*scale;
 const side=(x,width)=>'<rect x="'+(x-width*scale/2)+'" y="23" width="'+(width*scale)+'" height="'+(axis*scale+40)+'" fill="#d9e7da" stroke="#688875"/>';
 const foot=x=>'<circle cx="'+x+'" cy="'+z+'" r="'+10*scale+'" fill="#d6af7c" stroke="#89531c"/><circle cx="'+x+'" cy="'+z+'" r="'+4*scale+'" fill="#8d632f"/>';
 const l=center-(adjacent?pitch*scale/2:0),r=center+pitch*scale/2;
 const point=mode==='shared'||mode==='whole',y=23+32*scale;
 const plank=mode==='none'?'':point?'<rect x="36" y="'+y+'" width="448" height="'+18*scale+'" fill="#267852" opacity=".7"/>':
   '<path d="M36 '+y+'H'+(l-t*scale/2)+'M'+(r+t*scale/2)+' '+y+'H484" stroke="#267852" stroke-width="'+18*scale+'"/>';
 diagram.innerHTML='<svg viewBox="0 0 520 '+(z+68)+'" role="img" aria-label="Вид снизу на пятку М6 и контрольную планку">'+
    side(l,t)+(adjacent?side(r,adjacent.spec.thickness):'')+plank+foot(l)+(adjacent?foot(r):'')+
    '<g fill="#203d31" font-size="14"><text x="34" y="17">Вид снизу · М6</text><text x="350" y="17">Пятка Ø20 мм</text>'+
    '<text x="35" y="'+(z+32)+'">До оси '+fmt(axis)+' мм</text></g></svg>';
 root.append(diagram);
 const info=el('div','fp-diagram');info.append(el('strong','','Торцевая опора · артикул 118779'));
 info.append(el('p','fp-small','Подъём 10 мм. Для планки 80 мм нужен проём 80 мм. Верхний зазор 3 мм и вырез R5 здесь не применяются.'));
 if(adjacent&&pitch<20)info.append(el('p','fp-small','При совпадении осей пятки перекроются на '+fmt(20-pitch)+' мм.'));
 if(point)info.append(el('p','fp-small',Math.abs(axis-41)<19?'При отступе 32 мм планка 18 мм попадает на пятку.':'Показан пример с отступом 32 мм и толщиной 18 мм.'));
 root.append(info);return root;
}
export class PlacementUI{
 constructor(rowEditor){
  this.editor=rowEditor;this.app=rowEditor.app;this.stage='select';
  const launch=this.launch=button('Расстановка мебели',()=>this.open());
  launch.id='planner-furniture-placement';launch.className='secondary';
  rowEditor.launch.before(launch);
  const d=this.dialog=el('dialog');d.id='mf-placement';d.lang='ru';d.setAttribute('aria-label','Расстановка мебели');
  this.head=el('header','fp-head');this.bar=el('div','fp-bar');
  this.room=el('div','fp-room');this.canvas=el('canvas');this.canvas.setAttribute('role','img');
  this.labels=el('div','fp-labels');this.room.append(this.canvas,this.labels);
  this.info=el('div','fp-info');this.info.setAttribute('aria-live','polite');this.options=el('div','fp-options');
  this.footer=el('footer','fp-footer');
  d.append(this.head,this.bar,this.room,this.info,this.options,this.footer);document.body.append(d);
  this.viewer=new PlacementView(this);
  this.update=()=>{launch.hidden=furnitureCount(this.app.adapter.items??[])===0;};
  this.unsubscribe=this.app.bridge.subscribe(reason=>{
   if(['project','before-project'].includes(reason))d.close();this.update();
  });
  this.update();
  d.oncancel=e=>{if(this.stage!=='select'){e.preventDefault();this.idle();this.render()}};
  // Redrawing the toolbar can release the focused button back to the body.
  this.onKey=e=>{
   if(d.open&&this.stage==='select'&&this.sel.length&&!this.viewer.drag&&rotateShortcut(e)&&
      (!e.target?.closest?.('dialog')||e.target.closest('dialog')===d)){
    e.preventDefault();e.stopPropagation();this.turn();
   }
  };
  document.addEventListener('keydown',this.onKey);
  d.onclose=()=>{this.viewer.release();this.items=[];this.history=[];this.future=[];this.idle();this.update()};
 }
 dispose(){document.removeEventListener('keydown',this.onKey);this.unsubscribe?.();this.viewer.dispose();this.dialog.remove();this.launch.remove()}
 open(){
  const a=this.app.adapter;
  if(!this.app.interaction.editable()){a.status('Сначала задайте размеры помещения.');return}
  try{
   this.items=structuredClone(a.items);const list=furniture(this.items);if(!list.length){a.status('Сначала добавьте шкаф или комод.');return}
   this.stamp=assistantStamp(a);this.history=[];this.future=[];this.dims=true;this.view='3d';
   this.anchor=(list.find(u=>u.id===idOf(a.selected??{}))??list.at(-1)).id;
   this.direction=this.get(this.anchor).r;
   this.sel=placementIds(this.items,this.anchor);this.idle();this.viewer.reset();this.dialog.showModal();this.render();
  }catch(e){a.status(e.message)}
 }
 get(id){return furniture(this.items).find(o=>o.id===id)}
 visible(){return this.ghost??this.snap?.next??this.plan?.next??this.items}
 idle(){
  this.stage='select';this.snap=null;this.plan=null;this.error='';this.note='';this.ghost=null;
  this.hideFront=false;this.hideToe=false;this.detail=false;this.explode=false;this.joint=0;this.viewer?.reset();
 }
 snapshot(){return {items:this.items,sel:[...this.sel],anchor:this.anchor,direction:this.direction}}
 save(next,sel=this.sel,focus=sel.at(-1)){
  if(next!==this.items){this.history.push(this.snapshot());if(this.history.length>35)this.history.shift();this.future=[]}
  this.items=next;this.sel=sel;this.anchor=focus;this.direction=this.get(focus)?.r??this.direction;this.idle();this.render();
 }
 historyStep(stack,other){
  if(!stack.length)return;
  other.push(this.snapshot());Object.assign(this,stack.pop());this.idle();this.render();
 }
 select(id,toggle=false){
  if(this.stage!=='select'&&this.stage!=='snap')return;
  if(this.stage==='snap'){if(this.snap.id!==id)this.preview(nearestSnap(this.app.adapter,this.items,this.snap.id,id,this.snap.axis,this.snap.gap));return}
  this.sel=toggle?(this.sel.includes(id)?this.sel.filter(i=>i!==id):[...this.sel,id]):placementIds(this.items,id);
  this.anchor=this.sel.includes(id)?id:this.sel.at(-1)??id;
  if(!toggle&&this.direction!==this.get(id).r){this.direction=this.get(id).r;this.viewer.reset()}
  this.note='';this.error='';this.render();
 }
 preview(result){
  if(!result)return;this.stage='snap';this.snap=result;this.sel=[result.id];this.anchor=result.id;
  this.direction=this.get(result.target).r;this.error=result.error??'';this.render();
 }
 resnap(patch){
  const s={...this.snap,...patch};
  try{this.preview(snapFurniture(this.app.adapter,this.items,s.id,s.target,s.side,s.axis,s.gap))}
  catch(e){this.preview({...s,next:null,error:e.message})}
 }
 place(){
  const {next,id}=this.snap;if(!next)return;
  this.save(next,this.snap.gap?[id]:lineAt(furniture(next),id),id);
 }
 tryMove(dx,dz,turn=0){
  try{this.save(shiftFurniture(this.app.adapter,this.items,this.sel,dx,dz,turn),this.sel,this.anchor)}
  catch(e){this.notice(e.message,true)}
 }
 turn(degrees=90){
  const units=furniture(this.items).filter(o=>this.sel.includes(o.id));
  try{
   const {dx,dz}=quarterTurn(units.map(o=>cabinetEnvelope(o.meta,undefined,o.box)),this.app.adapter.room,degrees);
   this.tryMove(dx,dz,degrees);
  }catch(e){this.notice(e.message,true)}
 }
 dragPreview(id,delta,free){
  if(!this.sel.includes(id)){this.sel=placementIds(this.items,id);this.anchor=id}
  try{
   const drag=this.viewer.drag;
   const result=free||this.app.options?.enabled===false?{delta}:magneticShift(this.app.adapter,this.items,this.sel,id,delta,8/this.viewer.scale,drag.anchors);
   drag.anchors=result.anchors;
   const {x,z}=result.delta;
   this.ghost=x||z?shiftFurniture(this.app.adapter,this.items,this.sel,x,z):null;
   this.notice(result.note||'Смещение по X '+x+' мм · по Z '+z+' мм',false,'Alt · без привязки');
  }catch(e){this.ghost=null;this.notice(e.message,true)}
 }
 dragEnd(id){if(this.ghost)this.save(this.ghost,this.sel,id);else this.render()}
 editPosition(run){
  try{this.save(run(),this.sel,this.anchor)}
  catch(e){this.notice(e.message,true)}
 }
 distanceControls(fields,active){
  const d=distances(this.app.adapter.room,active);
  let side='left';
  const value=numberField('Отступ, мм',d[side],.25);
  const source=select('Отступ',[['left','Слева'],['right','Справа'],['back','Сзади'],['front','Спереди'],['floor','От пола'],['ceiling','До потолка']],side,key=>{
   side=key;value.value=d[key];
  });
  const orientation=select('Угол',[0,90,180,270].map(n=>[String(n),n+'°']),String(active.r),angle=>{
   const by=(Number(angle)-active.r+360)%360;
   orientation.querySelector('select').value=String(active.r);
   if(by)this.turn(by);
  });
  fields.append(row(source,value,'мм',button('Установить',()=>this.editPosition(()=>
   positionFurniture(this.app.adapter,this.items,this.anchor,side,value.valueAsNumber))),orientation));
 }
 alignmentControls(fields,active){
  let axis='face';
  const source=select('Выровнять',[['face','По фасадам'],['base','По торцам корпусов'],['back','По задним стенкам'],
   ['z','По оси глубины'],['top','По верху'],['bottom','По низу']],axis,key=>axis=key);
  fields.append(row(source,small('База · '+active.label),button('Выровнять',()=>this.editPosition(()=>
   alignFurniture(this.app.adapter,this.items,this.sel,this.anchor,axis)))));
 }
 openUpper(){
  try{
   const base=roofRun(this.items,this.sel);
   this.upperBase=base;this.plan=null;this.stage='upper';this.viewer.reset();this.direction=base.r;this.view='front';
   this.upper={id:crypto.randomUUID(),width:base.width,height:Math.max(200,Math.min(500,Math.floor(this.app.adapter.room.height-base.elevation))),
    depth:base.depth,dx:0,dz:0,sections:Math.min(4,base.units.length),front:'none',shelves:0,atSeams:false};
   this.render();
  }catch(e){this.notice(e.message,true)}
 }
 upperControls(){
  const u=this.upper,base=this.upperBase;
  const back=button('Отмена',()=>{this.idle();this.render()});
  const create=button('Добавить антресоль',()=>this.save(this.plan.next,[u.id],u.id),true,true);
  const configure=button('Применить и открыть анкету',()=>{
   if(!this.plan)return;
   this.save(this.plan.next,[u.id],u.id);this.apply();
   if(!this.dialog.open)this.editor.wizard.open('update');
  },false,true);
  const drawn=el('div','fp-row'),details=el('details','fp-upper-drawing'),plot=el('div');
  details.append(el('summary','','Чертёж антресоли и размеры смещений'),plot);
  details.open=!!u.dimensions;details.ontoggle=()=>{if(details.isConnected)u.dimensions=details.open;};
  const preview=()=>{
   this.plan=null;create.disabled=configure.disabled=true;drawn.replaceChildren();plot.replaceChildren();
   try{
    const plan=commonUpperPlan(this.app.adapter,this.items,this.sel,u);
    this.plan=plan;create.disabled=configure.disabled=false;
    this.notice('Антресоль '+fmt(u.width)+' × '+fmt(u.height)+' × '+fmt(plan.box.depth)+' мм · от пола '+fmt(plan.elevation)+' мм',false,
     'До потолка '+fmt(plan.available-u.height)+' мм');
    const widths=plan.widths.map(fmt).join(' / '),overhang=u.width+u.dx-base.width;
    drawn.append(small('В свету '+widths+' мм · слева '+fmt(u.dx)+' мм · справа '+fmt(-overhang)+' мм · от задней стенки '+fmt(u.dz)+' мм'));
    if(plan.spec.liftFront)drawn.append(small(upperLiftNote(plan.spec.liftFront,u.width)));
    if(plan.stock.some(x=>!x.known))drawn.append(small('Не все размеры листов доступны. Уточните раскрой перед производством.'));
    const diagram=upperDrawing(base,plan);
    plot.innerHTML=diagram.svg;
    for(const text of diagram.notes)plot.append(small(text));
   }catch(e){this.notice(e.message,true)}
   this.viewer.invalidate();
  };
  const size=(k,label,min=200,step=1)=>{
   const field=el('label','fp-field',label),input=numberField(label,u[k],step,min);
   input.oninput=()=>{u[k]=input.valueAsNumber;preview()};field.append(input);return field;
  };
  const front=select('Фасады',[['none','Открытая'],['left','Один левый'],['right','Один правый'],['pair','Два распашных'],['triple','Три распашных'],['four','Четыре распашных'],['lift','Вверх на газлифтах']],u.front,v=>{
   u.front=v;if(v==='lift')u.leaves??=u.width>1203?2:1;
   this.render();
  });
  front.querySelector('select').setAttribute('aria-label','Фасады');
  const sections=select('Секции',[[1,'Одна'],[2,'Две'],[3,'Три'],[4,'Четыре'],...(base.units.length>1&&base.units.length<=4?[['seams','По стыкам шкафов']]:[])],
    u.atSeams?'seams':u.sections,v=>{u.atSeams=v==='seams';u.sections=u.atSeams?base.units.length:Number(v);preview()});
  this.bar.append(row(el('strong','','Отдельная антресоль'),small('Ряд '+fmt(base.width)+' мм'),space(),sections,front),
    row(size('width','Ширина, мм'),size('height','Высота, мм'),size('depth','Глубина ЛДСП, мм'),size('shelves','Полок в секции',0)));
  if(u.front==='lift'){
   const count=select('Подъёмные створки',[[1,'Одна'],[2,'Две']],u.leaves,v=>{u.leaves=Number(v);preview();});
   const spring=select('Газлифт AKS',[['auto','Авто по массе'],...loftSpringOptions],u.spring??'auto',v=>{if(v==='auto')delete u.spring;else u.spring=v;preview();});
   const mass=el('label','fp-field','Масса створки, кг'),input=numberField('Масса створки, кг',u.massKg??'',.1,.1);
   input.placeholder='Авто';input.max=22;input.oninput=()=>{if(input.value==='')delete u.massKg;else u.massKg=input.valueAsNumber;preview();};
   const side=select('Установка газлифта',[['auto','Авто'],['left','Слева'],['right','Справа'],['both','С двух сторон']],u.springSide??'auto',v=>{
    if(v==='auto')delete u.springSide;else u.springSide=v;preview();
   });
   mass.append(input);this.bar.append(row(count,spring,side,mass));
  }
  this.options.append(row(size('dx','Вправо, мм',-12000,.25),size('dz','Вперёд, мм',-12000,.25),
    small('Для смещения влево или назад введите отрицательное число.')),drawn,details);
  this.footer.append(small('Нижние шкафы сохранятся. Антресоль можно редактировать отдельно.'),space(),back,configure,create);
  preview();
 }
 openWidths(list){
  const units=list.slice().sort((a,b)=>a.x-b.x);
  this.stage='widths';this.widths=units.map(u=>u.box.width);this.locked=units.map(()=>false);
  this.render();
 }
 widthControls(list){
  const units=list.slice().sort((a,b)=>a.x-b.x),widths=this.widths,locked=this.locked;
  const totalOf=()=>widths.reduce((sum,w)=>sum+w,0),inputs=[],sliders=[];
  const total=numberField('Ширина ряда, мм',totalOf(),1,200);
  const apply=button('Применить ширины',()=>this.save(this.plan.next,this.sel,this.anchor),true,true);
  const preview=()=>{
   this.plan=null;apply.disabled=true;
   try{
    const next=resizeFurniture(this.app.adapter,this.items,this.sel,widths);
    this.plan={next};this.notice(widths.map(fmt).join(' + ')+' мм',false,'Весь ряд '+fmt(totalOf())+' мм');
    apply.disabled=widths.every((w,i)=>w===units[i].box.width);
   }catch(e){this.notice(e.message,true)}
   this.viewer.invalidate();
  };
  const refresh=()=>{
   total.value=totalOf();
   inputs.forEach((v,i)=>{v.value=widths[i];v.disabled=locked[i]});
   sliders.forEach((s,i)=>{
    const pair=widths[i]+widths[i+1];s.min=Math.max(200,pair-2400);s.max=Math.min(2400,pair-200);
    s.value=widths[i];s.disabled=locked[i]||locked[i+1];
    s.setAttribute('aria-valuetext',widths[i]+' и '+widths[i+1]+' мм');
   });
   preview();
  };
  const distribute=()=>{
   try{const values=distributeWidths(widths,total.valueAsNumber,locked);widths.splice(0,widths.length,...values);refresh()}
   catch(e){apply.disabled=true;this.notice(e.message,true)}
  };
  total.oninput=()=>{apply.disabled=true;this.notice('Нажмите «Распределить» для пересчёта выбранных шкафов.')};
  this.bar.append(row(el('strong','','Ширина ряда, мм'),total,button('Распределить',distribute),space(),
   small('Закрепите шкафы, ширину которых нужно сохранить.')));
  const controls=el('div','fp-posts'),joints=el('div','fp-posts');
  units.forEach((u,i)=>{
   const input=numberField(u.label+' · ширина, мм',widths[i],1,200);input.max=2400;
   input.oninput=()=>{
    if(!input.checkValidity()||!Number.isInteger(input.valueAsNumber)){apply.disabled=true;this.notice('Ширина от 200 до 2400 мм.',true);return;}
    widths[i]=input.valueAsNumber;refresh();
   };
   const lock=button('Закрепить',()=>{locked[i]=!locked[i];lock.setAttribute('aria-pressed',String(locked[i]));refresh()},false,false,locked[i]);
   inputs.push(input);controls.append(row(el('strong','',u.label),input,lock));
   if(i===units.length-1)return;
   const slider=el('input');slider.type='range';slider.step=1;slider.className='fp-width-slider';
   slider.setAttribute('aria-label','Стык после изделия '+u.n);
   slider.oninput=()=>{const pair=widths[i]+widths[i+1];widths[i]=slider.valueAsNumber;widths[i+1]=pair-widths[i];refresh()};
   sliders.push(slider);joints.append(row(small('Стык № '+u.n+' / '+units[i+1].n),slider));
  });
  this.options.append(controls,joints);
  this.footer.append(small('Стык меняет две ширины. Левый край ряда остаётся на месте.'),space(),button('Отмена',()=>{this.idle();this.render()}),apply);
  refresh();
 }
 previewPost(keep){
  this.stage='post';this.keep=keep;this.error='';this.plan=null;
  try{
   this.plan=this.post.stack?
    stackedFrontPlan(this.app.adapter,this.items,this.sel,this.post.opening):
    sharedRowPlan(this.app.adapter,this.items,this.sel,keep,this.post);
  }catch(e){this.error=e.message}
  this.viewer.reset();this.render();
 }
 postBreakControls(units){
  const cfg=this.post,total=units.reduce((s,u)=>s+u.box.width,0);
  const panel=el('div','fp-posts'),figure=el('div','fp-row');
  figure.style.flexBasis='100%';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 640 86');svg.setAttribute('width','100%');svg.setAttribute('height','86');
  svg.setAttribute('aria-label','Стыки ряда по боковинам');svg.dataset.postSeams='';
  const draw=(tag,attrs,text='')=>{
   const n=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
   n.textContent=text;svg.append(n);return n;
  };
  let at=0;
  for(const [i,u] of units.entries()){
   const left=at;at+=u.box.width;
   const x=12+616*left/total,end=12+616*at/total;
   draw('rect',{x,y:9,width:end-x,height:35,fill:'#f1f5f2',stroke:'#9baea5'});
   draw('text',{x:(x+end)/2,y:31,'text-anchor':'middle','font-size':12,fill:'#25453b'},'№ '+u.n);
   if(i===units.length-1)continue;
   const broken=cfg.breaks.includes(u.id);
   const name=fmt(at)+' мм · '+(broken?'две боковины':'общая стойка');
   const toggle=()=>{
    cfg.breaks=broken?cfg.breaks.filter(id=>id!==u.id):[...cfg.breaks,u.id];
    this.previewPost('outside');
   };
   const mark=draw('g',{role:'button',tabindex:0,'aria-label':name,'aria-pressed':String(broken),cursor:'pointer'});
   mark.append(draw('rect',{x:end-9,y:2,width:18,height:57,fill:'transparent'}),
    draw('rect',{x:end-(broken?4:2),y:4,width:broken?8:4,height:49,fill:broken?'#ac5725':'#25624d'}),
    draw('circle',{cx:end,cy:54,r:6,fill:broken?'#ac5725':'#25624d'}),
    draw('text',{x:end,y:77,'text-anchor':'middle','font-size':12,fill:'#25453b'},fmt(at)));
   mark.onclick=toggle;
   mark.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle();}};
  }
  for(const marker of [...svg.querySelectorAll('g')])svg.append(marker);
  figure.append(svg);
  const suggest=button('Подобрать стыки',()=>{
   try{
    cfg.breaks=suggestPostBreaks(this.app.adapter,this.items,this.sel,cfg);
    this.previewPost('outside');
   }catch(e){this.notice(e.message,true);}
  });
  panel.append(row(suggest,small('Нажмите на стойку. Зелёная объединяет шкафы, оранжевая оставляет две боковины и стык крыши и дна.')),figure);
  this.options.append(panel);
 }
 postControls(){
  const plan=this.plan,cfg=this.post,stack=cfg.stack;
  const units=furniture(this.items).filter(o=>this.sel.includes(o.id)).sort((a,b)=>a.x-b.x);
  const change=k=>v=>{cfg[k]=v;this.previewPost(this.keep);};
  const openings=[['',stack?'По размерам и схеме ярусов':'Сохранить схему створок'],['left','Одна · петли слева'],['right','Одна · петли справа'],['pair','Две · петли по краям']];
  const hardware=[['auto','Из настроек корпуса'],...Object.entries(jointOptions).filter(([id])=>id!=='none')];
  const heading=row(el('strong','',stack?'Общий фасад на два яруса':'Общая стойка 18 мм'),space());
  if(!stack)heading.append(choices([
    ['outside','Сохранить общий габарит'],['inside','Сохранить ширину секций']
   ],this.keep,mode=>this.previewPost(mode),'Что сохранить при объединении'));
  this.bar.append(heading);
  const controls=row(select('Общий фасад',openings,cfg.opening,change('opening')));
  if(!stack){
   controls.append(select('Стойка к крыше',hardware,cfg.top,change('top')),select('Стойка ко дну',hardware,cfg.bottom,change('bottom')));
   if(units.length>2)this.postBreakControls(units);
  }
  this.options.append(controls);
  if(!plan)this.notice(this.error,true);
  else{
   if(stack){
    this.notice('Цельные боковины и фасады · высота '+fmt(plan.height)+' мм',false,'Стык 18 + 18 мм');
    this.options.append(small('Верхний корпус станет антресолью. Крыша шкафа и дно антресоли остаются отдельными деталями. Полки сохранят высоту.'));
   }else{
    const clear=plan.plans.map(piece=>piece.widths.map(fmt).join(' + ')).join(' / ');
    const width=plan.plans.length===1&&plan.selected.length===1?plan.plans[0].spec.width:plan.outside;
    this.notice('Секции в свету '+clear+' мм · общих стоек '+plan.postCount,false,fmt(plan.outside)+' → '+fmt(width)+' мм');
    this.options.append(small('После объединения корпусов останется '+plan.selected.length+'. В каждом общая крыша и дно. Левый край остаётся на месте. Пересчитываются полки, крепёж, присадка и фасады.'));
   }
   const known=plan.stock.every(x=>x.known);
   const stock=el('details');stock.append(el('summary','','Заготовки и крепёж · '+plan.connections.length+' позиций крепежа'));
   for(const piece of plan.stock)stock.append(el('p','fp-small',piece.label+' · '+fmt(piece.length)+' × '+fmt(piece.width)+' мм · до '+fmt(piece.limit)+' мм'+(piece.across?' · поперёк текстуры':'')));
   if(!known)stock.append(small('Для части материалов нет размеров листа. Проверьте раскрой перед производством.'));
   this.options.append(stock);
  }
  const action=stack?'Объединить ярусы':plan?.selected.length>1?'Применить стыки':'Объединить в один шкаф';
  this.footer.append(button(stack?'Оставить отдельные ярусы':'Оставить две боковины',()=>{this.idle();this.render()}),space(),
   button(action,()=>this.save(plan.next,plan.selected,plan.id),true,!plan));
 }
 openToe(ids){
  const list=furniture(this.items).filter(o=>ids.includes(o.id)).sort((a,b)=>a.x-b.x);
  this.sel=list.map(o=>o.id);this.anchor=this.sel[0];this.direction=list[0].r;
  this.stage='toe';this.detail=false;this.joint=0;this.hideToe=false;this.hideFront=false;
  this.setup={mode:list.length>1?'shared':list[0].spec.feet?.toeMode??'whole',align:false,sides:{},breaks:list.filter(u=>u.meta.row?.breakAfter).map(u=>u.id)};
  const sheets=list.map(u=>u.meta.row?.sheets?.toe).filter(Boolean);
  if(sheets.length)this.setup.sheets={toe:{length:Math.min(...sheets.map(s=>s.length)),width:Math.min(...sheets.map(s=>s.width)),trim:Math.max(...sheets.map(s=>s.trim))}};
  this.viewer.reset();this.updateToe();
 }
 updateToe(){
  this.plan=null;this.error='';
  try{this.plan=toePlan(this.app.adapter,this.items,this.sel,this.setup)}
  catch(e){this.error=e.message}
  this.render();
 }
 apply(){
  if(!this.history.length){this.dialog.close();return}
  try{commitFurniture(this.app,this.stamp,this.items,this.anchor);this.dialog.close();this.app.adapter.status('Расстановка применена.')}
  catch(e){this.notice(e.message,true)}
 }
 notice(message,bad=false,aside=''){
  this.info.classList.toggle('fp-error',bad);this.info.replaceChildren(el('strong','',message));
  if(aside)this.info.append(el('span','fp-pill',aside));
 }
 tags(rects,w,h){
  const wrap=this.labels;wrap.replaceChildren();if(this.detail)return;
  const occupied=[];
  for(const q of [...rects].sort((a,b)=>a.l-b.l)){
   const u=this.get(q.id);if(!u||q.r<0||q.l>w||q.b<0||q.t>h)continue;
   const selected=this.sel.includes(q.id),target=q.id===this.snap?.target;
   const narrow=(q.r-q.l)<100||w<500;
   const b=button((selected||target?'✓ ':'')+(narrow?'№ '+u.n:u.label),()=>this.select(q.id,true),false,false,selected||target);
   b.setAttribute('aria-label',u.label);b.className='fp-label'+(target?' fp-target':'');b.dataset.n=u.n;wrap.append(b);
   const width=b.offsetWidth,height=b.offsetHeight;
   const x=clampXY((q.l+q.r)/2,width/2+3,w-width/2-3);
   let y=clampXY(q.y-29,height/2+3,h-height/2-4);
   for(let j=0;j<4&&occupied.some(t=>Math.abs(t.x-x)<(width+t.width)/2+3&&Math.abs(t.y-y)<height+2);j++)y+=height+3;
   b.style.left=x+'px';b.style.top=Math.min(y,h-height/2-3)+'px';occupied.push({x,y,width});
  }
 }
 render(){
  const all=furniture(this.items),list=all.filter(o=>this.sel.includes(o.id)),count=list.length,single=count===1,active=this.get(this.anchor);
  const editing=this.stage!=='select',snap=this.snap;
  const logo=el('div','fp-brand');logo.append(el('span','fp-mark','mf'),el('strong','','Martin Forest'));
  const views=choices([['3d','3D'],['top','Сверху'],['front','Спереди']],this.view,v=>{
   this.view=v;this.viewer.reset();if(v==='top')this.detail=false;this.render();
  },'Вид на помещение');
  const undo=button('↶',()=>this.historyStep(this.history,this.future),false,editing||!this.history.length);
  const redo=button('↷',()=>this.historyStep(this.future,this.history),false,editing||!this.future.length);
  undo.setAttribute('aria-label','Отменить действие');redo.setAttribute('aria-label','Повторить действие');
  this.head.replaceChildren(logo,el('h2','','Расстановка мебели'),space(),views,button('↔ Размеры',()=>{this.dims=!this.dims;this.render()},false,false,this.dims),row(undo,redo));
  this.bar.replaceChildren();this.options.replaceChildren();this.footer.replaceChildren();
  this.room.className='fp-room'+(this.view==='top'?' fp-plan':'')+(this.stage==='toe'?' fp-toe':'');
  if(snap){
   const mover=this.get(snap.id),target=this.get(snap.target);
   const gap=numberField('Зазор между корпусами, мм',Number.isFinite(snap.gap)?snap.gap:0,.25);
   gap.onchange=()=>this.resnap({gap:gap.valueAsNumber});
   const picker=select('Сосед',all.filter(o=>o.id!==snap.id).map(o=>[o.id,o.label]),snap.target,id=>this.select(id));
   this.bar.append(row(el('strong','','Поставить вплотную'),el('span','fp-pill',mover.label),space(),picker,
    choices([[-1,'Слева'],[1,'Справа']],snap.side,side=>this.resnap({side}),'Сторона')));
   this.bar.append(row(small('Выровнять'),choices([['faces','По фасадам'],['bodies','По корпусам'],['backs','По задним стенкам']],snap.axis,axis=>this.resnap({axis}),'Выровнять'),space(),
    small('Зазор, мм'),gap));
   const step=snap.step?'Ступенька по фасадам '+fmt(snap.step)+' мм':'Фасады в одну линию';
   this.notice(snap.error||step+' · за '+(mover.spec.dresser?'комодом':'шкафом')+' '+mover.n+' до стены '+fmt(snap.clearance??0)+' мм',!!snap.error,snap.error?'': 'Между корпусами '+fmt(snap.gap??0)+' мм');
   this.footer.append(small('Предпросмотр · '+target.label+' остаётся на месте.'),space(),button('Отмена',()=>{this.idle();this.render()}),button(snap.same?'Выделить ряд':'Поставить',()=>this.place(),true,!!snap.error));
  }else if(this.stage==='upper'){
   this.upperControls();
  }else if(this.stage==='widths'){
   this.widthControls(list);
  }else if(this.stage==='post'){
   this.postControls();
  }else if(this.stage==='toe'){
   this.toeControls(list);
  }else{
   const series=active?lineAt(all,active.id):[],group=active?.meta.row?.plinthGroup;
   const ids=group?all.filter(o=>o.meta.row?.plinthGroup===group).map(o=>o.id):this.sel;
   const title=single?active.label:count?'Выбрано изделий · '+count:'Выберите изделие';
   const tools=row(el('strong','',title),button(count===all.length?'Снять выделение':'Выбрать все',()=>{
    this.sel=count===all.length?[]:all.map(o=>o.id);this.anchor=this.sel.at(-1)??this.anchor;this.render();
   }));
   if(single&&series.length>1)tools.append(button('Выделить ряд',()=>{this.sel=series;this.render()}));
   const groupIds=active?placementIds(this.items,active.id):[];
   const grouped=count>1&&groupIds.length===count&&list.every(o=>groupIds.includes(o.id));
   if(count>1&&!grouped)tools.append(button('Сгруппировать',()=>this.editPosition(()=>linkPlacement(this.items,this.sel))));
   if(count&&active?.meta.placementGroup){
    if(!grouped&&groupIds.length>1)tools.append(button('Выделить группу',()=>{this.sel=groupIds;this.render()}));
    if(grouped)tools.append(button('Только '+active.label.toLowerCase(),()=>{this.sel=[active.id];this.render()}));
    if(grouped||single)tools.append(button('Разгруппировать',()=>this.editPosition(()=>linkPlacement(this.items,[active.id],true))));
   }
   tools.append(space());
   if(single&&all.length>1&&!group)tools.append(button('Поставить вплотную',()=>this.preview(nearestSnap(this.app.adapter,this.items,active.id)),true));
   if(count>=2&&list.every(o=>!o.spec.dresser)){
    const stack=count===2&&list[0].pos.elevation_mm!==list[1].pos.elevation_mm;
    tools.append(button(stack?'Общий фасад на два яруса':'Общая стойка 18 мм',()=>{
     this.post={stack,opening:'',breaks:[],top:'auto',bottom:'auto'};
     this.previewPost('outside');
    }));
   }
   if(count&&list.every(o=>!o.spec.dresser))tools.append(button(count>1?'Общая антресоль':'Антресоль сверху',()=>this.openUpper()));
   if(single&&active.spec.surround?.upper)tools.append(button('Отделить антресоль для своей анкеты',()=>{
    try{
     const plan=separateUpperPlan(this.app.adapter,this.items,active.id);
     const sides=active.spec.surround.upper.sharedSides?'Общие боковины разделятся на две пары. ':'';
     const rods=plan.spec.rods?.some(r=>r.fromBack==null&&!r.lockDepth)?'Ось штанги по центру может сместиться на 0,5 мм. ':'';
     if(!window.confirm(sides+'Стык крыши и дна 18 + 18 мм сохранится. Крепёж, кромки, отступ стоек и фасады пересчитаются по правилам отдельного шкафа. '+rods+'Отделить антресоль для настройки шуфляд и другого наполнения?'))return;
     this.save(plan.next,[plan.id]);
    }catch(error){this.notice(error.message,true)}
   }));
   if(single&&active.name==='Антресоль')tools.append(button('Открыть анкету антресоли',()=>{
    try{
     if(this.history.length)this.apply();
     else{this.app.adapter.select(active.parts[0].item_id);this.dialog.close();}
     if(!this.dialog.open)this.editor.wizard.open('update');
    }catch(error){this.notice(error.message,true)}
   }));
   if(count>1&&list.every(o=>series.includes(o.id)&&!o.spec.dresser))tools.append(button('Ширины и стыки',()=>this.openWidths(list)));
   if(count)tools.append(button(group?'Изменить цоколь':single?'Цоколь':'Объединить цоколи',()=>this.openToe(ids),!single||!!group));
   this.bar.append(tools);
   const fields=el('details','fp-offset');fields.append(el('summary','','Переместить по размерам'));
   const input=label=>{const i=el('input');i.type='number';i.value=0;i.step='.25';i.setAttribute('aria-label',label);return i};
   const x=input('Смещение по X, мм'),z=input('Смещение по Z, мм');
   const turn=button('Повернуть на 90° · R',()=>this.turn());turn.setAttribute('aria-keyshortcuts','R');
   fields.append(row('X, мм',x,'Z, мм',z,button('Сместить',()=>this.tryMove(x.valueAsNumber,z.valueAsNumber)),turn));
   if(single)this.distanceControls(fields,active);
   if(count>1)this.alignmentControls(fields,active);
   if(count)this.options.append(fields);
   const tip=single?(active.meta.name||active.label)+' · '+fmt(active.box.width)+' × '+fmt(active.box.height)+' × '+fmt(active.box.depth)+' мм':
    count?'Общая ширина изделий '+fmt(list.reduce((a,u)=>a+u.box.width,0))+' мм'+(count===2&&list.every(o=>!o.spec.dresser)?' · две боковины':''):'Выберите изделия с помощью меток над ними.';
   this.notice(tip,false,grouped?'Группа · галочки для отдельных изделий':group?'Общий цоколь':this.view==='top'?'Перетаскивание на плане':this.view==='3d'?'Вращение мышью':'Вид спереди');
   this.footer.append(small('Галочки — выбор нескольких изделий · R — поворот'),space(),button('Выйти без изменений',()=>this.dialog.close()),button('Готово',()=>this.apply(),true));
  }
  this.viewer.invalidate();
 }
 toeControls(list){
  const options=this.options,setup=this.setup,plan=this.plan,many=list.length>1;
  const tools=row(el('strong','',many?'Цоколь ряда':'Цоколь изделия'),space(),choices([
   [many?'shared':'whole',many?'Общий цоколь':'Сплошной'],...(many?[['separate','По изделиям']]:[]),['sections','По секциям'],['none','Без цоколя']
  ],setup.mode,v=>{setup.mode=v;this.updateToe()},'Конструкция цоколя'));
  this.bar.append(tools);
  const zoom=button(this.detail?'Весь ряд':'Стык крупно',()=>{
   this.detail=!this.detail;this.explode=false;this.view='3d';this.viewer.reset();this.viewer.yaw=.53;this.viewer.pitch=.055;this.hideFront=this.detail;this.render();
  },false,false,this.detail);
  const view=row(zoom,button(this.hideToe?'Вернуть цоколь':'Снять цоколь в 3D',()=>{
   this.hideToe=!this.hideToe;this.explode=false;if(this.view==='top')this.view='3d';this.render();
  },false,setup.mode==='none',this.hideToe),button(this.hideFront?'Показать фасады':'Скрыть фасады',()=>{this.hideFront=!this.hideFront;if(this.view==='top')this.view='3d';this.render()},false,false,this.hideFront));
  if(this.detail&&list.length>1)view.append(button(this.explode?'Свести стойки':'Раздвинуть стойки',()=>{
   this.explode=!this.explode;if(this.explode){this.hideToe=true;this.hideFront=true}this.render();
  },false,false,this.explode));
  if(this.detail&&list.length>2)view.append(select('Стык',list.slice(0,-1).map((u,i)=>[String(i),'После № '+u.n]),String(this.joint),v=>{this.joint=+v;this.viewer.invalidate()}));
  this.bar.append(view);
  const rows=list.slice().sort((a,b)=>a.x-b.x);
  if(this.error)this.notice(this.error,true);
  else this.notice(plan.boards.length?plan.boards.map(b=>fmt(b.width)+' × '+b.height).join(' + ')+' мм':'Планки сняты, опоры на месте.',false,plan.boards.length?'Планка до '+plan.limit+' мм':'');
  const art=el('div','fp-art'),diagram=el('div','fp-diagram');
  if(plan){
   const data={cabinets:plan.prepared.map(o=>({id:o.id,fields:o.spec}))};
   const drawn=plan.plan?{...plan.plan,pieces:plan.plan.pieces.map(p=>({...p,lo:p.lo-plan.prepared[0].left,hi:p.hi-plan.prepared[0].left}))}:null;
   diagram.innerHTML=rowToeDiagram(data,drawn);
   if(plan.plan)wireToeBreaks(diagram,plan.plan,setup.breaks,values=>{setup.breaks=values;this.updateToe();});
   const n=plan.cuts[0]?.blank_plinth_notch;
   diagram.append(small(n?'Вырезов · '+plan.cuts.length+'  /  '+n.depth+' × '+n.height+' мм, R5 · за планкой 1 мм':plan.boards.length?'Без вырезов · ПВХ по четырём торцам':'Опоры сохраняются'));
   art.append(diagram);
   if(n){const section=el('div','fp-section');section.innerHTML=toeSection(n,plan.cuts[0].width,n.height-plan.plan.segments[0].height);art.append(section)}
   options.append(art);
  }
  if(setup.mode==='shared'&&many){
   stockInput(options,setup,'toe',fn=>{fn();this.updateToe();});
   if(plan?.plan)stockResult(options,plan.plan,values=>{setup.breaks=values;this.updateToe();});
   const seams=row(small('Стыки планок'),button('Авто',()=>{setup.breaks=[];this.updateToe()},false,false,!setup.breaks.length));
   for(const u of rows.slice(0,-1)){
    const active=setup.breaks.includes(u.id);
    seams.append(button('После № '+u.n,()=>{
     setup.breaks=rows.length===3?[u.id]:active?setup.breaks.filter(i=>i!==u.id):[...setup.breaks,u.id];this.updateToe();
    },false,false,active));
   }
   if(plan?.plan)seams.append(small('Длины · '+plan.plan.pieces.map(p=>fmt(p.hi-p.lo)).join(' + ')+' мм'));
   options.append(seams);
   if(this.error?.includes('линия')||setup.align)options.append(button('Выровнять планки и передние опоры по первому изделию',()=>{setup.align=!setup.align;this.updateToe()},false,false,setup.align));
  }
  const end=rows.find(o=>o.spec.feet?.article==='118779');
  if(end)options.append(endFootDetail(end,rows,setup.mode));
  const posts=el('div','fp-posts');
  for(const u of rows){
   const f=u.spec.feet;if(!plinthFoot(u.spec))continue;
   const fields=row(el('strong','',u.label));
   for(const [key,label] of [['left','Слева'],['right','Справа']]){
    fields.append(select(label,[['short','До низа дна'],['side','До пола',u.spec.bottomFit==='overlay']],setup.sides[u.id]?.[key]??f[key]??'short',value=>{
     (setup.sides[u.id]??={})[key]=value;this.updateToe();
    }));
   }
   posts.append(fields);
  }
  options.append(posts);
  const close=()=>{this.idle();this.render()};
  const apply=()=>this.save(plan.next,this.sel,this.anchor);
  if(list.some(o=>o.meta.row?.plinthGroup))this.footer.append(button('Разъединить',()=>{setup.mode='separate';this.updateToe();if(this.plan)this.save(this.plan.next,this.sel,this.anchor)}));
  this.footer.append(space(),button('Отмена',close),button('Применить цоколь',apply,true,!plan));
 }
}
const clampXY=(v,l,h)=>Math.max(l,Math.min(v,h));
