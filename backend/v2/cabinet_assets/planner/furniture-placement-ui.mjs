import {assistantStamp} from './assistant-model.mjs?v=20261211-corner-plinth';
import {furniture,furnitureCount,lineAt,idOf,nearestSnap,snapFurniture,shiftFurniture,toePlan,commitFurniture,footDiagram} from './furniture-placement.mjs';
import {PlacementView} from './furniture-placement-view.mjs';
import {rowToeDiagram,toeSection} from './wardrobe-row-toe-ui.mjs';
import {plinthFoot} from './plinth-options.mjs';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
function button(text,run,primary=false,off=false,on){
 const b=el('button',primary?'fp-action':'',text);b.type='button';b.disabled=off;
 if(on!==undefined)b.setAttribute('aria-pressed',String(on));b.onclick=run;return b;
}
const row=(...children)=>{const a=el('div','fp-row');a.append(...children);return a};
const space=()=>el('span','fp-space');
const small=t=>el('span','fp-small',t);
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
  d.onclose=()=>{this.viewer.release();this.items=[];this.history=[];this.future=[];this.idle();this.update()};
 }
 dispose(){this.unsubscribe?.();this.viewer.dispose();this.dialog.remove();this.launch.remove()}
 open(){
  const a=this.app.adapter;
  if(!this.app.interaction.editable()){a.status('Сначала задайте размеры помещения.');return}
  try{
   this.items=structuredClone(a.items);const list=furniture(this.items);if(!list.length){a.status('Сначала добавьте шкаф или комод.');return}
   this.stamp=assistantStamp(a);this.history=[];this.future=[];this.dims=true;this.view='3d';
   this.anchor=(list.find(u=>u.id===idOf(a.selected??{}))??list.at(-1)).id;
   this.direction=this.get(this.anchor).r;
   this.sel=[this.anchor];this.idle();this.viewer.reset();this.dialog.showModal();this.render();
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
  if(this.stage==='toe')return;
  if(this.stage==='snap'){if(this.snap.id!==id)this.preview(nearestSnap(this.app.adapter,this.items,this.snap.id,id,this.snap.axis));return}
  this.sel=toggle?(this.sel.includes(id)?this.sel.filter(i=>i!==id):[...this.sel,id]):[id];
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
  try{this.preview(snapFurniture(this.app.adapter,this.items,s.id,s.target,s.side,s.axis))}
  catch(e){this.preview({...s,next:null,error:e.message})}
 }
 place(){
  const {next,id}=this.snap;if(!next)return;
  this.save(next,lineAt(furniture(next),id),id);
 }
 tryMove(dx,dz,turn=0){
  try{this.save(shiftFurniture(this.app.adapter,this.items,this.sel,dx,dz,turn),this.sel,this.anchor)}
  catch(e){this.notice(e.message,true)}
 }
 dragPreview(id,delta){
  if(!this.sel.includes(id)){this.sel=[id];this.anchor=id}
  try{
   this.ghost=shiftFurniture(this.app.adapter,this.items,this.sel,delta.x,delta.z);
   this.notice('Смещение по X '+delta.x+' мм · по Z '+delta.z+' мм');
  }catch(e){this.ghost=null;this.notice(e.message,true)}
 }
 dragEnd(id){if(this.ghost)this.save(this.ghost,this.sel,id)}
 openToe(ids){
  const list=furniture(this.items).filter(o=>ids.includes(o.id)).sort((a,b)=>a.x-b.x);
  this.sel=list.map(o=>o.id);this.anchor=this.sel[0];this.direction=list[0].r;
  this.stage='toe';this.detail=false;this.joint=0;this.hideToe=false;this.hideFront=false;
  this.setup={mode:list.length>1?'shared':list[0].spec.feet?.toeMode??'whole',align:false,sides:{},breaks:list.filter(u=>u.meta.row?.breakAfter).map(u=>u.id)};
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
  try{commitFurniture(this.app,this.stamp,this.items,this.anchor);this.dialog.close();this.app.adapter.status('Расстановка применена. Изделия можно редактировать по отдельности.')}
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
   const picker=select('Сосед',all.filter(o=>o.id!==snap.id).map(o=>[o.id,o.label]),snap.target,id=>this.select(id));
   this.bar.append(row(el('strong','','Поставить вплотную'),el('span','fp-pill',mover.label),space(),picker,
    choices([[-1,'Слева'],[1,'Справа']],snap.side,side=>this.resnap({side}),'Сторона')));
   this.bar.append(row(small('Выровнять'),choices([['faces','По фасадам'],['backs','По задним стенкам']],snap.axis,axis=>this.resnap({axis}),'Выровнять'),space(),
    small('Глубина с фасадами · '+fmt(mover.face-mover.back)+' и '+fmt(target.face-target.back)+' мм')));
   const step=snap.step?'Ступенька по фасадам '+fmt(snap.step)+' мм':'Фасады в одну линию';
   this.notice(snap.error||step+' · за '+(mover.spec.dresser?'комодом':'шкафом')+' '+mover.n+' до стены '+fmt(snap.clearance??0)+' мм',!!snap.error,snap.error?'': 'Между корпусами 0 мм');
   this.footer.append(small('Предпросмотр · '+target.label+' остаётся на месте.'),space(),button('Отмена',()=>{this.idle();this.render()}),button(snap.same?'Выделить ряд':'Поставить',()=>this.place(),true,!!snap.error));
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
   tools.append(space());
   if(single&&all.length>1&&!group)tools.append(button('Поставить вплотную',()=>this.preview(nearestSnap(this.app.adapter,this.items,active.id)),true));
   if(count)tools.append(button(group?'Изменить цоколь':single?'Цоколь':'Объединить цоколи',()=>this.openToe(ids),!single||!!group));
   this.bar.append(tools);
   const fields=el('details','fp-offset');fields.append(el('summary','','Переместить по размерам'));
   const input=label=>{const i=el('input');i.type='number';i.value=0;i.step='.25';i.setAttribute('aria-label',label);return i};
   const x=input('Смещение по X, мм'),z=input('Смещение по Z, мм');
   fields.append(row('X, мм',x,'Z, мм',z,button('Сместить',()=>this.tryMove(x.valueAsNumber,z.valueAsNumber)),button('Повернуть на 90°',()=>this.tryMove(0,0,90))));
   if(count)this.options.append(fields);
   const tip=single?(active.meta.name||active.label)+' · '+fmt(active.box.width)+' × '+fmt(active.box.height)+' × '+fmt(active.box.depth)+' мм':
    count?'Общая ширина изделий '+fmt(list.reduce((a,u)=>a+u.box.width,0))+' мм':'Выберите изделия с помощью меток над ними.';
   this.notice(tip,false,group?'Общий цоколь':this.view==='top'?'Перетаскивание на плане':this.view==='3d'?'Вращение мышью':'Вид спереди');
   this.footer.append(small('Галочки — выбор нескольких изделий'),space(),button('Выйти без изменений',()=>this.dialog.close()),button('Готово',()=>this.apply(),true));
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
   const drawn=plan.plan?{...plan.plan,pieces:plan.plan.pieces.map(p=>({lo:p.lo-plan.prepared[0].left,hi:p.hi-plan.prepared[0].left}))}:null;
   diagram.innerHTML=rowToeDiagram(data,drawn);
   const n=plan.cuts[0]?.blank_plinth_notch;
   diagram.append(small(n?'Вырезов · '+plan.cuts.length+'  /  '+n.depth+' × '+n.height+' мм, R5 · за планкой 1 мм':plan.boards.length?'Без вырезов · ПВХ по четырём торцам':'Опоры сохраняются'));
   art.append(diagram);
   if(n){const section=el('div','fp-section');section.innerHTML=toeSection(n,plan.cuts[0].width);art.append(section)}
   options.append(art);
  }
  if(setup.mode==='shared'&&many){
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
