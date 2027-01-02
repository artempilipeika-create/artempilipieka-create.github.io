import {kitchenFields,isBase} from './ai-kitchen.mjs';
import {kitchenMaterials,saveKitchen,lowerMembers,kitchenRow,detachedAdapter,refitJoinedCorner,setCornerDepth} from './ai-kitchen-project.mjs';
import {cornerMate,cornerParent} from './kitchen-corner-pair.mjs';
import {selectedCarcass,assistantStamp} from './assistant-model.mjs';
import {rotateXZ} from './furniture-core.mjs';

import {liftFamily} from './aventos-module.mjs';
const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
const specOf=it=>it?.assistant_carcass?.spec;
const label={height:'Высота корпуса',depth:'Глубина корпуса',returnDepth:'Глубина по второй стене'};
const heightOf=s=>s.height+(s.surround?.upper?.height??0);

function canEdit(it,key){
 const s=specOf(it),type=s?.kitchenModel;
 if(!type||it.draft_execution||s.kitchenHood||s.kitchenVent||s.kitchenKB||
   ['tall-fridge','tall-cargo'].includes(type)||type==='base-dishwasher'&&key!=='height')return false;
 if(key==='height')return !s.kitchenTallAlignment?.top&&!s.workshop?.alignment?.upper&&!s.workshop?.mount?.fridge&&s.kitchenUpperTop!=='ceiling';
 return !s.kitchenTallAlignment?.front&&!s.workshop?.wallReference;
}

// Use the existing editor's assembly, joint and hardware checks. Even when a
// common worktop spans multiple bodies, there is only one commit to the scene.
export function buildKitchenAxis(adapter,it,key,value){
 const meta=it?.assistant_carcass,axis=key==='returnDepth'?'depth':key;
 if(!meta||!Object.hasOwn(label,key)||!canEdit(it,axis))throw Error('Размер этой модели задаётся в её карточке.');
 const row=isBase(meta.spec.kitchenModel),low=axis==='height'?(row?600:200):(meta.spec.kitchenModel==='base-swing'?138:200);
 const high=axis==='height'?(row?1200:2400):1200;
 const [min,max]=liftFamily(meta.spec)?.[axis]??[low,high];
 if(!Number.isInteger(value)||value<min||value>max)throw Error('Укажите целый размер от '+min+' до '+max+' мм.');
 const draft=detachedAdapter(adapter,structuredClone(adapter.items),it.item_id);
 const active=key==='returnDepth'?cornerMate(draft,meta.group_id):meta.group_id;
 const source=draft.items.find(p=>owner(p)===active);
 if(!source||!canEdit(source,axis))throw Error('Измените глубину примыкающей тумбы в её карточке.');
 const original=specOf(source),lower=isBase(original.kitchenModel);
 const parent=cornerParent(draft,active),mate=cornerMate(draft,active);
 const ids=[active];
 // Only propagate to connected base bodies sharing this datum on this wall.
 // Leave intentionally different depths, tall, upper and appliance units alone.
 if(lower){
  for(const m of kitchenRow(lowerMembers(draft.items),active)){
   if(m.id===active)continue;
   const panel=draft.items.find(p=>owner(p)===m.id),s=specOf(panel);
   if(!isBase(s?.kitchenModel)||s[axis]!==original[axis]||!canEdit(panel,axis))continue;
   if(axis==='depth'&&s.kitchenModel==='base-oven')continue;
   ids.push(m.id);
  }
 }
 const linked=axis==='depth'&&lower&&ids.some(id=>{
  const member=draft.items.find(p=>owner(p)===id);
  return specOf(member)?.kitchenModel==='base-corner'||(id===active?parent:cornerParent(draft,id));
 });
 for(const id of ids){
  const first=draft.items.find(p=>owner(p)===id);
  if(!first)throw Error('Состав ряда изменился.');
  draft.select(first.item_id);
  const current=selectedCarcass(draft),s=current.metadata.spec;
  const carrier=current.items.find(p=>p.countertopDepthMm!=null);
  const fields=kitchenFields(s.kitchenModel,s,draft.state.kitchenShelfFixing,carrier?.countertopDepthMm);
  fields.materials=kitchenMaterials(current);
  fields[axis]=value;
  // The return moves with the main cabinet. Keep the known depth while
  // the placement solver still sees the mate at its previous coordinates.
  if(mate&&s.kitchenModel==='wall-corner'&&axis==='depth')delete fields.workshop.returnReference;
  if(fields.sinkDrawer)fields.sinkDrawer.measured=false;
  fields.kitchenOverrides=[...new Set([...(fields.kitchenOverrides??[]),axis])];
  // Only a corner leg drives its top. A straight kitchen keeps its
  // existing fixed top and front alignment.
  if(linked&&carrier?.countertopEnabled!==false)setCornerDepth(fields,axis,value);
  else if(lower&&axis==='depth'&&fields.rearGap!=null){
   fields.rearGap+=s.depth-value;
   if(fields.rearGap<0||fields.rearGap>300)throw Error('Недостаточно места под столешницей. Проверьте её глубину и задний отступ.');
  }
  saveKitchen(draft,{current,fields,linkCornerDepth:linked,fixture:current.items.find(p=>p.worktop_fixture)?.worktop_fixture});
  if(mate&&s.kitchenModel==='wall-corner'&&axis==='depth')draft.state.items=refitJoinedCorner(draft,draft.items,mate);
 }
 for(const id of ids){
  const next=specOf(draft.items.find(p=>owner(p)===id));
  if(!next||(axis==='height'?heightOf(next):next.depth)!==value)throw Error('Проверьте размер и привязки модуля.');
 }
 if(parent&&cornerMate(draft,parent)!==active||mate&&cornerMate(draft,active)!==mate)
  throw Error('Размер разрывает угловой стык. Проверьте примыкание в карточке шкафа.');
 return draft.items;
}

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export class KitchenAxisControls {
 constructor(ui){
  this.ui=ui;this.app=ui.app;this.nodes={};
  for(const [key,text] of Object.entries(label)){
   const box=document.createElement('div'),b=document.createElement('button'),input=document.createElement('input');
   box.className='mf-stretch-upper';box.hidden=true;
   b.type='button';b.dataset.kitchenAxis=key;b.setAttribute('aria-label',text+' · потяните мышью');
   b.textContent=key==='height'?'↕':'↗';
   const short=document.createElement('span');short.textContent=key==='height'?'В':key==='depth'?'Г':'Г2';
   input.type='text';input.inputMode='numeric';input.autocomplete='off';input.id='kitchen-axis-'+key;input.setAttribute('aria-label',text+', мм');
   box.append(b,short,input);ui.wrap.append(box);this.nodes[key]={box,b,short,input};
   b.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||this.busy||!this.start(key))return;
    b.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
    Object.assign(this.edit,{pointer:e.pointerId,x:e.clientX,y:e.clientY});
    this.ui.position();
   };
   b.onpointermove=e=>{
    const d=this.edit;if(d?.pointer!==e.pointerId||d.key!==key)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    const mm=key==='height'?-dy/d.unit:(dx-dy)*.71/d.unit;
    const [min,max]=liftFamily(specOf(d.target))?.[key]??[1,3000];
    input.value=String(clamp(d.before+Math.round(mm),min,max));
   };
   b.onpointerup=e=>{if(this.edit?.pointer===e.pointerId)this.finish(true);};
   b.onlostpointercapture=b.onpointercancel=e=>{if(this.edit?.pointer===e.pointerId)this.finish(false);};
   input.onfocus=()=>{if(this.start(key)){input.select();this.ui.position();}};
   input.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();this.finish(e.key==='Enter');input.blur();}
   };
   input.onblur=()=>{if(this.edit?.key===key&&this.edit.pointer==null)this.finish(true);};
  }
  const opts={capture:true,signal:ui.editor.events.signal};
  window.addEventListener('keydown',e=>{
   if(!this.busy||e.key!=='Escape')return;
   e.stopImmediatePropagation();e.preventDefault();this.finish(false);
  },opts);
  // Hiding a focused + or another control also fires an element blur.
  // Cancel only when the browser window itself loses focus.
  window.addEventListener('blur',()=>this.finish(false),{signal:opts.signal});
 }
 get busy(){return !!this.edit;}
 start(key){
  const {adapter:a,interaction}=this.app,n=this.nodes[key];
  if(!this.target||n.box.hidden||n.input.readOnly||!interaction.editable()||this.ui.stretch.busy)return false;
  this.edit={key,target:this.target,stamp:assistantStamp(a),before:Number(n.input.value),unit:this.unit};
  return true;
 }
 finish(commit){
  const d=this.edit;if(!d)return;
  this.edit=null;
  const node=this.nodes[d.key],value=Number(node.input.value);
  const app=this.app,a=app.adapter;
  if(d.pointer!=null&&node.b.hasPointerCapture(d.pointer))node.b.releasePointerCapture(d.pointer);
  if(document.activeElement===node.input)node.input.blur();
  try{
   if(!commit||d.before===value||!app.interaction.editable()||app.workspace?.isReadOnlyClient())return;
   if(assistantStamp(a)!==d.stamp)throw Error('Проект изменился. Выберите модуль заново.');
   const items=buildKitchenAxis(a,d.target,d.key,value);
   const id=owner(d.target),sel=items.find(i=>i.item_id===d.target.item_id)??items.find(i=>owner(i)===id);
   if(!sel)throw Error('Не удалось сохранить выбранный модуль.');
   const ok=app.interaction.change(label[d.key],()=>{
    a.state.items=items;a.select(sel.item_id);a.notify();
   });
   if(ok){
    app.scene.cabinetSelection=id;app.scene.hoveredModuleId=null;app.scene.pickedInterior=null;
    app.sync();a.status(label[d.key]+' · '+value+' мм · Ctrl+Z для отмены');
   }
  }catch(e){a.status(e.message);}
  finally{this.ui.position();}
 }
 changed(reason){
  if(reason==='before-project'||reason==='project')this.finish(false);
  this.corner=null;
 }
 position(){
  const {stretch,wrap,menu}=this.ui,{scene:s,adapter:a}=this.app;
  if(this.busy){
   for(const [key,n] of Object.entries(this.nodes))n.box.hidden=key!==this.edit.key;
   return;
  }
  const info=stretch.info,it=stretch.target,spec=specOf(it);
  this.target=null;
  const hide=()=>{for(const n of Object.values(this.nodes))n.box.hidden=true;};
  if(!info||!spec?.kitchenModel||stretch.busy||!menu.hidden||s.dead||s.preview||s.gesture||s.exportSize||
    s.client||s.xrayEnabled||s.selectionScope!=='module'||this.app.interaction.gesture||
    !this.app.interaction.editable()||this.app.workspace?.isReadOnlyClient())return hide();
  const {width,height,depth,rotation,x,z,elevation}=info;
  const point=(side,h)=>{
   const p=rotateXZ(side*width/2,s.mode==='top'?0:depth/2,rotation||0);
   return s.projectPoint({x:x+p.x,y:elevation+h,z:z+p.z});
  };
  const rect=wrap.getBoundingClientRect(),l=point(-1,height),r=point(1,height),c=point(0,height),base=point(0,0);
  if(!Number.isFinite(l.x+r.x+c.y+base.y)||stretch.root.hidden)return hide();
  this.target=it;this.unit=clamp(Math.hypot(l.x-r.x,l.y-r.y)/width,.12,3);
  const id=owner(it),corner=['base-corner','wall-corner'].includes(spec.kitchenModel);
  if(corner&&this.corner?.item!==it){
   const mate=cornerMate(a,id);
   const panel=mate&&a.items.find(p=>owner(p)===mate);
   this.corner={item:it,depth:specOf(panel)?.depth,locked:!canEdit(panel,'depth')};
  }
  const controls=[];
  if(s.mode!=='top'&&canEdit(it,'height'))controls.push(['height',heightOf(spec)]);
  if(canEdit(it,'depth'))controls.push(['depth',spec.depth]);
  if(corner&&this.corner.depth)controls.push(['returnDepth',this.corner.depth]);
  const gap=85,total=gap*controls.length;
  const cx=clamp(c.x-rect.left,total/2+6,rect.width-total/2-6);
  const dimensions=document.getElementById('planner-dimensions')?.getAttribute('aria-pressed')==='true';
  let top=Math.min(l.y,r.y)-rect.top-(dimensions?62:20);
  if(dimensions){
   const labels=wrap.querySelectorAll('.scene-dimensions:not([hidden]) .dimension-label:not([hidden])');
   const boxes=Array.from(labels,n=>n.getBoundingClientRect())
    .filter(b=>b.right>rect.left+cx-total/2&&b.left<rect.left+cx+total/2)
    .sort((a,b)=>b.top-a.top);
   for(const box of boxes){
    if(rect.top+top>box.top-20&&rect.top+top<box.bottom+20)top=box.top-rect.top-20;
   }
  }
  if(rect.width<total+12)return hide();
  top=clamp(top,21,rect.height-20);
  for(const [key,n] of Object.entries(this.nodes))n.box.hidden=!controls.some(([k])=>k===key);
  for(const [i,[key,value]] of controls.entries()){
   const n=this.nodes[key];n.input.value=String(value);n.box.dataset.stretchOwner=id;
   const locked=key==='returnDepth'&&this.corner?.locked;
   n.b.disabled=n.input.readOnly=!!locked;
   if(key==='depth')n.short.textContent=corner?'Г1':'Г';
   n.box.title=label[key]+(locked?' · глубина задана комплектом':isBase(spec.kitchenModel)?' · связанные тумбы этого ряда':'')+' · мм';
   n.box.style.left=(cx+gap*(i-(controls.length-1)/2))+'px';n.box.style.top=top+'px';
  }
 }
 dispose(){this.edit=null;for(const n of Object.values(this.nodes))n.box.remove();}
}
