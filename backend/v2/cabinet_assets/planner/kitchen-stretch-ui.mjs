import {assistantStamp} from './assistant-model.mjs';
import {rotateXZ} from './furniture-core.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch,stretchKitLabel,kitchenKitDragWidth,planKitchenShift} from './kitchen-stretch-model.mjs';

const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function el(parent,tag,cls,label){
  const n=document.createElement(tag);n.className=cls;
  if(label!=null)n.textContent=label;
  parent.append(n);return n;
}
function btn(parent,cls,title,action){
  const n=el(parent,'button',cls);n.type='button';n.title=title;n.setAttribute('aria-label',title);
  if(action)n.onclick=action;return n;
}
function icon(parent,path){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.append(line);parent.append(svg);return line;
}
const padlock=locked=>'M5 10H19V21H5ZM8 10V7a4 4 0 0 1 8 0'+(locked?'V10':'')+'M12 14V17';
const move=(node,p)=>{node.style.left=p.x+'px';node.style.top=p.y+'px';};
const press=(node,on)=>node.setAttribute('aria-pressed',String(!!on));

// During a gesture only mesh transforms change. The boards in the project,
// save queue and undo history are untouched until the validated rebuild.
class RowPreview {
  constructor(scene,info){
    this.scene=scene;this.rows=new Map();this.boxes=[];
    const members=new Map(info.members.map(m=>[m.id,m]));
    const axis=info.rotation%180?'z':'x';
    for(const it of scene.adapter.items){
      const id=owner(it),m=members.get(id),group=scene.entries.get(it.item_id)?.group;
      if(!m||!group?.visible)continue;
      if(!this.rows.has(id))this.rows.set(id,[]);
      const local=((it.rotation||0)-info.rotation)%180?'z':'x';
      this.rows.get(id).push({group,axis,local,pos:group.position[axis],size:group.scale[local],center:m[axis]*.001});
    }
    for(const box of [scene.selectedBox,scene.hoverBox])if(box?.visible){this.boxes.push(box);box.visible=false;}
  }
  show(plan){
    this.restore();
    for(const p of plan?.placements??[]){
      const ratio=p.newWidth/p.width;
      for(const {group,axis,local,pos,size,center} of this.rows.get(p.id)??[]){
        group.position[axis]=p[axis]*.001+(pos-center)*ratio;
        group.scale[local]=size*ratio;
      }
    }
    this.scene.invalidate();
  }
  restore(){
    for(const parts of this.rows.values())for(const {group,axis,local,pos,size} of parts){
      group.position[axis]=pos;group.scale[local]=size;
    }
  }
  clear(){
    this.restore();
    for(const b of this.boxes)b.visible=true;
    if(!this.scene.dead)this.scene.invalidate();
  }
}

export class KitchenStretchUI {
  constructor(switchUI){
    this.switchUI=switchUI;this.app=switchUI.app;
    this.locks=new Map();this.chips=new Map();this.anchor='both';
    const root=this.root=el(switchUI.wrap,'div','mf-stretch');
    root.id='kitchen-stretch';root.hidden=true;
    this.left=this.arrow(root,'left','Тянуть левый край');
    this.right=this.arrow(root,'right','Тянуть правый край');
    const bar=this.bar=el(root,'div','ks-width');
    this.center=this.arrow(bar,'both','Растянуть от центра');
    const input=this.input=el(bar,'input','ks-number');
    input.type='text';input.inputMode='numeric';input.autocomplete='off';input.id='kitchen-stretch-width';
    input.setAttribute('aria-label','Ширина модуля, мм');
    input.onfocus=()=>this.startTyping();
    input.onblur=()=>this.finishTyping(true);
    input.onkeydown=e=>{
      if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();this.finishTyping(e.key==='Enter');input.blur();}
    };
    this.settings=btn(bar,'ks-settings','Настроить ширину ряда',()=>this.toggleSettings(this.panel.hidden));
    this.settings.id='kitchen-stretch-settings';this.settings.setAttribute('aria-expanded','false');
    icon(this.settings,'M5 8H19M5 16H19M9 5V11M15 13V19');
    this.panel=el(root,'div','ks-panel');this.panel.id='kitchen-stretch-panel';
    this.settings.setAttribute('aria-controls',this.panel.id);this.panel.hidden=true;
    const keep=this.keepButton=btn(this.panel,'ks-hold','Сохранять длину',()=>{
      this.keep=!this.keep;this.keepPreference=this.keep;this.updateSettings();
    });
    keep.id='kitchen-stretch-keep';keep.setAttribute('role','switch');
    el(keep,'i','');el(keep,'span','','Сохранять длину');
    el(this.panel,'div','ks-caption','При вводе закрепить');
    const opts=el(this.panel,'div','ks-anchors');
    this.anchors=[];
    for(const [dir,caption] of [['right','Левый край'],['both','Центр'],['left','Правый край']]){
      const b=btn(opts,'',caption,()=>{this.anchor=dir;this.updateSettings();});
      b.textContent=caption;b.dataset.stretchAnchor=dir;this.anchors.push(b);
    }
    const row=el(this.panel,'div','ks-locks');
    this.lockButtons={};
    for(const [key,text] of [['width','Ширина'],['position','Положение']]){
      const b=btn(row,'','Закрепить · '+text,()=>this.lock(this.info.id,key));
      b.id='kitchen-stretch-lock-'+key;this.lockButtons[key]={b,path:icon(b,padlock(false))};el(b,'span','',text);
    }
    this.hint=el(this.panel,'small','ks-hint');
    this.note=el(root,'div','ks-note');this.note.setAttribute('role','status');this.note.hidden=true;
    this.sizes=el(root,'div','ks-sizes');this.sizes.hidden=true;
    this.sizes.setAttribute('aria-label','Ширина по комплекту, мм');
    const options={capture:true,signal:switchUI.editor.events.signal};
    document.addEventListener('pointerdown',e=>{
      if(!root.contains(e.target))this.toggleSettings(false);
      if(this.drag&&this.drag.pointer!==e.pointerId)this.cancel();
    },options);
    switchUI.wrap.addEventListener('pointermove',e=>{this.pointer={x:e.clientX,y:e.clientY};},options);
    switchUI.wrap.addEventListener('pointerleave',()=>{this.pointer=null;},options);
    // Hiding a focused + or another control also fires an element blur.
    // Cancel only when the browser window itself loses focus.
    window.addEventListener('blur',()=>this.cancel(),{signal:options.signal});
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&(this.busy||!this.panel.hidden)){
        e.preventDefault();e.stopPropagation();this.cancel();
      }else if(this.drag&&!['Shift','Control','Meta','Alt'].includes(e.key)){
        e.preventDefault();e.stopPropagation();
      }
    },options);
  }
  get busy(){return !!(this.drag||this.typing);}
  arrow(parent,dir,title){
    const b=btn(parent,'ks-arrow',title);b.dataset.stretch=dir;
    b.dataset.resizeTitle=title;
    icon(b,'M3 12H21M15 6L21 12L15 18'+(dir==='both'?'M9 6L3 12L9 18':''));
    b.onpointerdown=e=>this.start(e,b,dir);
    b.onpointermove=e=>this.dragTo(e);
    b.onpointerup=e=>this.finish(e);
    b.onlostpointercapture=b.onpointercancel=e=>{if(this.drag?.pointer===e.pointerId)this.cancel();};
    b.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();this.input.focus();return;}
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||this.busy)return;
      e.preventDefault();
      const direction=(this.vector.x<0?-1:1)*(e.key==='ArrowRight'?1:-1)*(dir==='left'?-1:1);
      if(this.info.fixed){
        this.submit(this.target,{shift:direction*(dir==='left'?-1:1)*(e.shiftKey?1:5),locks:this.locks,keep:this.keep});
        return;
      }
      const {steps,width:current}=this.info;
      const width=steps?(direction>0?steps.find(n=>n>current):steps.findLast(n=>n<current)):current+direction*(e.shiftKey?1:5);
      if(width==null)return;
      this.submit(this.target,{...this.params(width,dir,false),autoEdge:this.keepPreference==null});
    };
    return b;
  }
  changed(reason){
    this.cache=null;
    if(reason==='before-project'||reason==='project'){
      this.cancel();this.locks.clear();this.keepPreference=undefined;this.anchor='both';
      this.target=this.info=this.pointer=null;this.root.hidden=true;
    }else if(this.busy&&assistantStamp(this.app.adapter)!==(this.drag||this.typing).stamp)this.cancel();
  }
  dispose(){this.cancel();this.root.remove();}
  toggleSettings(open){
    this.panel.hidden=!open;this.settings.setAttribute('aria-expanded',String(open));
    if(open){this.updateSettings();this.position();}
  }
  updateSettings(){
    const lock=this.locks.get(this.info.id)??{};
    this.keepButton.setAttribute('aria-checked',String(this.keep));
    for(const b of this.anchors)press(b,b.dataset.stretchAnchor===this.anchor);
    for(const [key,{b,path}] of Object.entries(this.lockButtons)){
      press(b,lock[key]);path.setAttribute('d',padlock(lock[key]));
      b.disabled=key==='width'&&this.info.fixed&&!lock.width;
    }
    this.hint.textContent=this.info.reason||(this.info.steps?'Ширина по комплекту · '+this.info.steps.join(' / ')+' мм':
      this.info.cornerSide?'Угол · '+this.info.min+'–'+this.info.max+' мм. Стык закреплён.':'Замки действуют до закрытия проекта.');
  }
  lock(id,key){
    const lock=this.locks.get(id)??{};lock[key]=!lock[key];
    if(!lock.width&&!lock.position)this.locks.delete(id);else this.locks.set(id,lock);
    this.cache=null;this.position();
  }
  params(width,dir,partial){return {width,dir,partial,keep:this.keep,locks:this.locks};}
  startTyping(){
    if(!this.info||this.busy||this.info.fixed)return;
    this.typing={item:this.target,stamp:assistantStamp(this.app.adapter),width:this.info.width};
    this.input.select();this.toggleSettings(false);this.switchUI.position();
  }
  finishTyping(apply){
    const typing=this.typing;if(!typing)return;
    const width=Number(this.input.value.trim());this.typing=null;this.input.value=String(typing.width);
    if(apply&&width!==typing.width){
      if(typing.stamp!==assistantStamp(this.app.adapter))this.app.adapter.status('Проект изменился. Укажите ширину заново.');
      else if(!Number.isInteger(width)||width<=0)this.app.adapter.status('Введите ширину в целых миллиметрах.');
      else this.submit(typing.item,this.params(width,this.anchor,false));
    }
    this.app.scene?.invalidate?.();
  }
  start(e,btn,dir){
    if(e.button!==0||!e.isPrimary||this.busy||!this.info||!this.vector)return;
    e.preventDefault();e.stopPropagation();this.toggleSettings(false);
    const {app,info}=this,orientation=!info.fixed&&dir==='left'?-1:1;
    this.drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,dir,btn,stamp:assistantStamp(app.adapter),
      item:this.target,width:info.width,vector:this.vector,orientation};
    if(info.steps){
      this.sizes.replaceChildren();
      for(const size of info.steps)el(this.sizes,'span','',String(size));
      el(this.sizes,'small','','мм');
      this.sizes.hidden=false;
    }
    this.root.classList.add('ks-busy');this.switchUI.position();
    btn.setPointerCapture(e.pointerId);
  }
  dragTo(e){
    const d=this.drag;if(!d||e.pointerId!==d.pointer)return;
    const {x,y,unit}=d.vector,change=((e.clientX-d.x)*x+(e.clientY-d.y)*y)*d.orientation;
    if(!d.preview&&Math.abs(change)<2)return;
    if(!d.preview)d.preview=new RowPreview(this.app.scene,this.info);
    const step=e.shiftKey?1:5,delta=Math.round(change/unit/step)*step;
    const width=this.info.steps?kitchenKitDragWidth(this.info.steps,d.width,change,unit):
      clamp(d.width+delta,this.info.min,this.info.max);
    const value=this.info.fixed?delta:width;
    if(value===d.last)return;d.last=value;
    try{
      d.plan=this.info.fixed?
        planKitchenShift(this.app.adapter,d.item,{shift:delta,locks:this.locks,keep:this.keep,partial:true}):
        planKitchenStretch(this.app.adapter,d.item,{...this.params(width,d.dir,true),autoEdge:this.keepPreference==null});
      d.error=!d.plan.exact?d.plan.reason||'Достигнут предел ширины ряда':'';
    }catch(error){d.plan=null;d.error=error.message;}
    d.preview.show(d.plan);this.position();
  }
  finish(e){
    const d=this.drag;if(!d||e.pointerId!==d.pointer)return;
    this.dragTo(e);this.endDrag();
    if(!d.preview){if(this.info.fixed)this.toggleSettings(true);else this.input.focus();return;}
    if(d.stamp!==assistantStamp(this.app.adapter)){this.app.adapter.status('Проект изменился. Повторите действие.');return;}
    if(d.plan?.shift)this.submit(d.item,{shift:d.plan.shift,locks:this.locks,keep:d.plan.keep});
    else if(d.plan&&d.plan.width!==d.width)this.submit(d.item,{...this.params(d.plan.width,d.plan.dir,false),keep:d.plan.keep});
    else if(d.error)this.app.adapter.status(d.error);
    this.app.scene.invalidate();
  }
  endDrag(){
    const d=this.drag;if(!d)return;
    this.drag=null;this.root.classList.remove('ks-busy');this.note.hidden=this.sizes.hidden=true;
    if(d.btn.hasPointerCapture(d.pointer))d.btn.releasePointerCapture(d.pointer);
    d.preview?.clear();
  }
  cancel(){
    this.endDrag();this.finishTyping(false);this.toggleSettings(false);
    if(this.input===document.activeElement)this.input.blur();
    if(!this.app.scene?.dead)this.app.scene?.invalidate?.();
  }
  submit(item,params){
    const {app}=this,a=app.adapter,id=owner(item);
    if(!app.interaction.editable()||app.workspace?.isReadOnlyClient())return;
    try{
      const shift=params.shift!=null;
      const plan=shift?planKitchenShift(a,item,params):planKitchenStretch(a,item,params);
      if(!plan.exact)throw Error(plan.reason||'Не хватает ширины соседних шкафов.');
      const label=shift?'':stretchKitLabel(item,plan.width);
      const result=buildKitchenStretch(a,plan);
      const selected=result.find(it=>it.item_id===item.item_id)??result.find(it=>owner(it)===id);
      if(!selected)throw Error('Не удалось восстановить выбор тумбы.');
      app.scene.hoveredModuleId=null;
      const ok=app.interaction.change(shift?'Перемещение кухонного модуля':'Изменение ширины кухонного ряда',()=>{
        a.state.items=result;a.select(selected.item_id);a.notify();
      });
      if(!ok)return;
      app.scene.cabinetSelection=selected.assistant_carcass?.group_id??null;app.scene.pickedInterior=null;
      this.cache=null;app.sync();a.status((shift?'Сдвиг '+plan.shift:'Ширина '+plan.width)+' мм'+(label?' · '+label:'')+' · Ctrl+Z для отмены');
    }catch(error){a.status(error.message);}
  }
  // Follow the narrowing strip between the projected cabinet edge and a
  // control. A diagonal move from the side of a wide door can cross empty
  // space well before reaching the label. Stay inside the actual outer edges
  // so a horizontal move over an adjoining door still changes the target.
  inCorridor(){
    if(!this.pointer||this.root.hidden||!this.target||!this.info)return false;
    const {x,y}=this.pointer,m=this.info,scene=this.app.scene,top=scene.mode==='top';
    // On a narrow kit the side arrows sit outside the door. Keep the
    // target while travelling across the short gap to either arrow.
    if(m.steps||m.fixed)for(const button of [this.left,this.right]){
      if(button.hidden)continue;
      const r=button.getBoundingClientRect();
      if(x>=r.left-10&&x<=r.right+10&&y>=r.top-8&&y<=r.bottom+8)return true;
    }
    const controls=[this.bar,...this.switchUI.wrap.querySelectorAll('.mf-stretch-upper')];
    return controls.some(b=>{
      if(b.hidden)return false;
      const r=b.getBoundingClientRect();
      if(!r.width)return false;
      if(x>=r.left-6&&x<=r.right+6&&y>=r.top-6&&y<=r.bottom+6)return true;
      const lower=b===this.bar;
      if(!top&&(lower?y>r.bottom+6:y<r.top-6))return false;
      const edge=side=>{
        const q=rotateXZ(side*m.width/2,lower?m.depth/2+18:top?0:m.depth/2,m.rotation);
        return scene.projectPoint({x:m.x+q.x,y:m.elevation+(lower&&!top?0:m.height),z:m.z+q.z});
      };
      const l=edge(-1),h=edge(1);
      const a=l.x<h.x?l:h,c=a===l?h:l;
      const u=clamp((x-a.x)/Math.max(1,c.x-a.x),0,1);
      const start=a.y+u*(c.y-a.y),end=(r.top+r.bottom)/2;
      const gap=lower&&!top?Math.max(14,Math.abs(this.bodyY-start)*.42):14;
      if(y<Math.min(start,end)-gap||y>Math.max(start,end)+gap)return false;
      const t=clamp((y-start)/(end-start||1),0,1);
      return x>=(1-t)*a.x+t*r.left-6&&x<=(1-t)*c.x+t*r.right+6;
    });
  }
  refresh(item){
    const a=this.app.adapter,id=owner(item);
    this.target=item;
    if(this.cache?.id===id&&this.cache?.items===a.items)return;
    const changed=id!==this.info?.id;
    this.cache={id,items:a.items};
    if(changed)this.toggleSettings(false);
    this.info=null;
    try{this.info=kitchenStretchInfo(a,item,this.locks);}
    catch{this.cache=null;} // Some legacy assemblies only support the full editor.
    const m=this.info;if(!m)return;
    this.keep=m.members.length>1?(this.keepPreference??m.keep):false;
    this.keepButton.disabled=m.members.length===1;
    this.input.readOnly=m.fixed;
    if(!this.typing)this.input.value=String(m.width);
    this.input.title=m.reason||(m.steps?'Допустимая ширина · '+m.steps.join(' / ')+' мм':'Введите ширину в мм и нажмите Enter');
    for(const n of [this.left,this.right]){
      n.title=m.fixed?'Переместить шкаф, ширина '+m.width+' мм · '+m.reason:n.dataset.resizeTitle;
      n.setAttribute('aria-label',n.title);
      n.dataset.action=m.fixed?'move':'resize';
      n.querySelector('path').setAttribute('d','M3 12H21M15 6L21 12L15 18'+(m.fixed?'M9 6L3 12L9 18':''));
    }
    this.center.hidden=m.fixed;
    this.bar.classList.toggle('ks-fixed',m.fixed);this.root.dataset.stretchId=m.id;
    this.updateSettings();
    const seen=new Set();
    for(const other of m.members){
      if(other.id===id)continue;
      seen.add(other.id);
      if(!this.chips.has(other.id)){
        const b=btn(this.root,'ks-peer','Закрепить ширину',()=>this.lock(other.id,'width'));
        b.dataset.stretchMember=other.id;
        this.chips.set(other.id,{b,path:icon(b,padlock(false)),label:el(b,'span','')});
      }
      const {b,path,label}=this.chips.get(other.id);
      const locked=this.locks.get(other.id)?.width;
      b.disabled=other.fixed&&!locked;
      b.title=b.disabled?other.reason:locked?'Снять замок ширины':'Закрепить ширину';
      b.setAttribute('aria-label',b.title+' · '+other.width+' мм');
      path.setAttribute('d',padlock(other.fixed));press(b,other.fixed);
      label.textContent=String(other.width);
    }
    for(const [key,c] of this.chips)if(!seen.has(key)){c.b.remove();this.chips.delete(key);}
  }
  position(){
    const {scene:s,adapter:a,interaction}=this.app,ui=this.switchUI;
    if(ui.axes?.busy){this.root.hidden=true;return;}
    const available=s&&!s.dead&&!s.client&&!s.isFallback&&!s.xrayEnabled&&!s.preview&&!s.exportSize&&
      s.selectionScope==='module'&&!interaction?.gesture&&interaction?.editable()&&!this.app.workspace?.isReadOnlyClient()&&ui.menu.hidden;
    if(!available){
      if(this.busy)this.cancel();
      this.toggleSettings(false);this.root.hidden=true;this.target=this.info=this.cache=null;return;
    }
    const hover=s.hoveredModuleId&&a.items.find(it=>it.item_id===s.hoveredModuleId);
    let item=hover||a.selected;
    const retain=this.busy||!this.panel.hidden||owner(item)!==owner(this.target)&&this.inCorridor();
    if(retain&&this.target&&a.items.includes(this.target))item=this.target;
    if(item?.assistant_carcass&&!s.entries?.get(item.item_id)?.group?.visible)
      item=a.items.find(p=>owner(p)===owner(item)&&s.entries?.get(p.item_id)?.group?.visible);
    if(!item||!s.entries?.get(item.item_id)?.group?.visible){
      this.root.hidden=true;this.target=this.info=this.cache=null;this.toggleSettings(false);return;
    }
    this.refresh(item);
    if(!this.info){this.root.hidden=true;this.target=null;return;}
    const info=this.info,rect=ui.wrap.getBoundingClientRect(),top=s.mode==='top';
    const plan=this.drag?.plan;
    const units=plan?.placements??info.members;
    const m=units.find(p=>p.id===info.id),width=m.newWidth??m.width;
    const point=(p,offset,height,front)=>{
      const v=rotateXZ(offset,front,p.rotation);
      const screen=s.projectPoint({x:p.x+v.x,y:p.elevation+height,z:p.z+v.z});
      return {x:screen.x-rect.left,y:screen.y-rect.top};
    };
    const h=m.height*(top?1:.48),front=top?0:m.depth/2+18;
    const l=point(m,-width/2,h,front),r=point(m,width/2,h,front);
    const mid=point(m,0,h,front);
    const len=Math.hypot(r.x-l.x,r.y-l.y);
    if(!Number.isFinite(len+mid.x+mid.y)||!this.busy&&(len<2||mid.x<0||mid.x>rect.width||mid.y<0||mid.y>rect.height)){
      this.root.hidden=true;this.toggleSettings(false);return;
    }
    this.root.hidden=false;
    const v=this.vector={x:(r.x-l.x)/(len||1),y:(r.y-l.y)/(len||1),unit:Math.max(.02,len/width)};
    const vertical=Math.abs(v.y)>.76;
    this.bodyY=mid.y+rect.top;
    if(!this.drag&&!top){
      const labels=ui.wrap.querySelectorAll('.scene-dimensions:not([hidden]) .dimension-label[data-axis="height"]:not([hidden])');
      this.avoidHeight=Array.from(labels).some(node=>{
        const box=node.getBoundingClientRect();
        return [l,r].some(p=>rect.left+p.x>box.left-18&&rect.left+p.x<box.right+18&&
          rect.top+p.y>box.top-18&&rect.top+p.y<box.bottom+18);
      });
    }
    for(const [side,b,p]of [[-1,this.left,l],[1,this.right,r]]){
      const edge=!top&&this.avoidHeight?point(m,side*width/2,m.height*.3,front):p;
      const offset=Math.max(0,37-len/2),x=edge.x+v.x*side*offset,y=edge.y+v.y*side*offset;
      move(b,{x,y});
      b.style.transform='translate(-50%,-50%) rotate('+Math.atan2(v.y*side,v.x*side)+'rad)';
      b.style.cursor=vertical?'ns-resize':'ew-resize';
      b.hidden=b.dataset.stretch===info.cornerSide||!this.drag&&(x<14||y<14||x>rect.width-14||y>rect.height-14);
    }
    this.center.style.cursor=vertical?'ns-resize':'ew-resize';
    this.center.firstChild.style.transform='rotate('+Math.atan2(v.y,v.x)+'rad)';
    // Keep the room's existing overall dimension and the live widths legible.
    const showRun=ui.wrap.querySelector('.scene-dimensions:not([hidden]) .dimension-run.dimension-label:not([hidden])');
    const labelPosition=p=>{
      const q=point(p,0,top?p.height:0,p.depth/2+18);
      const yMax=rect.height-(rect.width<=760?69:41);
      const y=showRun?(q.y+68>yMax?q.y-25:q.y+68):q.y+33;
      return vertical?{x:q.x+(q.x>rect.width-100?-73:73),y:q.y}:
        {x:q.x,y:clamp(y,31,yMax)};
    };
    const at=labelPosition(m);
    at.x=clamp(at.x,53,rect.width-53);
    at.y=clamp(at.y,32,rect.height-34);
    if(!vertical&&Math.abs(at.y-mid.y)<38)at.y=clamp(mid.y-54,24,rect.height-27);
    move(this.bar,at);
    if(!this.sizes.hidden){
      const pad=this.sizes.offsetWidth/2+5;
      move(this.sizes,{x:clamp(at.x,pad,rect.width-pad),y:at.y>88?at.y-39:at.y+39});
      for(const n of this.sizes.querySelectorAll('span'))n.classList.toggle('ks-active',Number(n.textContent)===width);
    }
    if(!this.typing&&this.input.value!==String(width))this.input.value=String(width);
    const placed=[{...at,r:54}];
    const index=units.indexOf(m);
    const others=units.filter(p=>p!==m).sort((a,b)=>Math.abs(units.indexOf(a)-index)-Math.abs(units.indexOf(b)-index));
    for(const p of others){
      const c=this.chips.get(p.id);if(!c)continue;
      const q=labelPosition(p);
      const fits=y=>y>=22&&y<=rect.height-20&&placed.every(other=>Math.abs(other.x-q.x)>other.r+30||Math.abs(other.y-y)>31);
      const y=[q.y,q.y+33,q.y-33].find(fits);
      c.b.hidden=y==null||q.x<27||q.x>rect.width-27;
      if(c.b.hidden)continue;
      q.y=y;move(c.b,q);placed.push({...q,r:27});
      const w=p.newWidth??p.width;
      if(c.label.textContent!==String(w))c.label.textContent=String(w);
      c.b.classList.toggle('ks-changed',w!==p.width);
    }
    if(!this.panel.hidden){
      const h=this.panel.offsetHeight;
      move(this.panel,{x:clamp(at.x-this.panel.offsetWidth/2,7,rect.width-this.panel.offsetWidth-7),
        y:clamp(at.y+h+28<rect.height?at.y+22:at.y-h-22,7,rect.height-h-7)});
    }
    const error=this.drag?.error;
    const label=plan&&m.steps&&!error?stretchKitLabel(this.target,width):'';
    const message=error||label;
    this.note.hidden=!message;
    if(message){
      this.note.textContent=message;
      this.note.classList.toggle('ks-kit',!!label);
      const half=this.note.offsetHeight/2+6;
      move(this.note,{x:rect.width/2,y:clamp(at.y+(at.y<rect.height/2?1:-1)*(59+half),half,rect.height-half)});
    }
  }
}
