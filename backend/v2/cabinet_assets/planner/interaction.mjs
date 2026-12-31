import {defaultLowerGola} from './kitchen-execution.mjs';
import {cabinetId,cabinetPlacementItems,cabinetChange,commitCabinet} from './cabinet-actions.mjs?v=20261211-corner-plinth';
import {anchoredDimensions,resizeConnectedLayout} from './corner-layout.mjs';
import {clone,MM_TO_WORLD,elevation,placementError,rightAnchoredWidth,dimensionPatch,kitchenSettings,isTallModule,tallRearExtension,tallWallPlacement,rotateXZ} from './furniture-core.mjs';
import {snapItem,findSpace} from './placement.mjs';
import {roomReady} from './room-plan.mjs';
import {isEquipment} from './equipment-placement.mjs';
import {movementTargets,translateItems,widthChange,validateChanges,applyChanges,replacement,rotateShortcut,quarterTurn} from './mobility.mjs';
import {detachCornerPlinth} from './blanks-model.mjs?v=20261211-corner-plinth';
import {placementIds,shiftFurniture} from './furniture-placement.mjs';

function movePlacement(a,ids,dx,dz,turn=0){
  a.state.items=shiftFurniture(a,a.items,ids,dx,dz,turn);
  a.notify();
}

/** One furniture gesture, one history entry; previews never mutate project data. */
export class Interaction {
  newCatalogueDraft(opt){const draft=this.adapter.createDraft(opt);return !opt.exact&&globalThis.MF_CATALOGUE_ARTWORK?.[opt.bazis]?defaultLowerGola(draft,this.adapter.bridge.catalogue.bazisModules):draft;}
  constructor(scene,adapter,history,options=()=>({})) {
    this.scene=scene;this.adapter=adapter;this.history=history;this.options=options;
    this.canvas=scene.canvas;this.gesture=null;this.catalogueDraft=null;
    this.abort=new AbortController();this.suspended=false;this.touches=new Set();
    const listen=(el,name,fn,capture=false)=>el?.addEventListener(name,fn,{capture,signal:this.abort.signal});
    // Captured pointerdown prevents default focus. Commit any inspector blur
    // before reading the picked item, then keep scene keyboard actions active.
    listen(this.canvas,'pointerdown',e=>{if(e.button===0)this.canvas.focus({preventScroll:true});},true);
    listen(this.canvas,'pointerdown',e=>this.down(e),true);
    listen(this.canvas,'pointermove',e=>this.move(e),true);
    listen(this.canvas,'pointerup',e=>this.up(e),true);
    listen(this.canvas,'pointercancel',e=>this.cancelPointer(e),true);
    listen(this.canvas,'pointerleave',()=>{if(!this.gesture&&!this.equipment?.gesture)this.scene.hover(null);});
    listen(this.canvas,'lostpointercapture',()=>{if(this.gesture||this.equipment?.gesture)this.cancel();});
    listen(document,'keydown',e=>this.key(e),true);
    const finishTouch=e=>{if(e.pointerType==='touch'){this.touches.delete(e.pointerId);if(!this.touches.size)this.touchBlocked=false;}};
    listen(document,'pointerup',finishTouch,true);
    listen(document,'pointercancel',finishTouch,true);
    listen(window,'blur',()=>{this.cancel();this.touches.clear();this.touchBlocked=false;});
    this.catalogue=document.getElementById('module-catalogue');
    listen(this.catalogue,'click',e=>{
      const card=e.target.closest('.mf3d-module');if(!card||this.suspended||card.dataset.roomFeature||card.dataset.kitchenSample||card.dataset.aiKitchen)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(this.add(this.cardOptions(card))&&this.adapter.template(this.adapter.selected)?.production?.tall?.family==='appliance')document.dispatchEvent(new Event('mf:appliance-choice'));
    },true);
    listen(this.catalogue,'dragstart',e=>this.catalogueStart(e));
    listen(document,'dragend',()=>this.catalogueEnd());
    listen(this.canvas,'dragover',e=>this.catalogueOver(e));
    listen(this.canvas,'drop',e=>this.catalogueDrop(e));
    listen(this.canvas,'dragleave',()=>{if(this.equipment?.catalogueDraft){this.equipment.dropResult=null;this.scene.clearEquipmentPreview?.();}else if(this.catalogueDraft){this.dropResult=null;this.scene.clearPreview();}});
    this.decorateCatalogue();
    this.observer=new MutationObserver(()=>this.decorateCatalogue());
    if(this.catalogue)this.observer.observe(this.catalogue,{childList:true,subtree:true});
  }
  decorateCatalogue(){this.catalogue?.querySelectorAll('.mf3d-module').forEach(b=>{b.draggable=!b.dataset.roomFeature||isEquipment(b.dataset.roomFeature);});}
  cardOptions(card){return {template:card.dataset.template||null,bazis:card.dataset.bazis||null,module:card.dataset.module||null,exact:card.dataset.nativeExact==='true'};}
  consume(e){e.preventDefault();e.stopImmediatePropagation();}
  editable(){return !this.suspended&&roomReady(this.adapter.room)&&(!document.body.classList.contains('planner-client')||
    document.body.classList.contains('planner-client-edit'));}
  targets(it=this.adapter.selected){return movementTargets(it,this.adapter.items,this.scene.selectionScope||'module');}
  preview(result){
    if(result.items?.length>1)this.scene.showGroupPreview(result.items,result.error,result.guides);
    else this.scene.showPreview(result.items?.[0]??result.item,result.error,result.guides||[]);
  }
  feedback(result){
    const el=document.getElementById('planner-feedback');if(!el)return;
    el.hidden=!result;el.dataset.error=String(Boolean(result?.error));
    el.textContent=result?(result.error||result.guides.map(g=>g.text).join(' · ')||'Отпустите, чтобы установить модуль'):'';
  }
  down(e){
    this.scene.hoveredModuleId=null;
    if(!this.editable()||e.button!==0)return;
    if(e.pointerType==='touch'){
      this.touches.add(e.pointerId);
      if(this.touches.size>1&&(this.gesture||this.equipment?.gesture)){this.consume(e);this.cancel();this.touchBlocked=true;return;}
      if(this.touchBlocked){this.consume(e);return;}
    }
    if(this.gesture||this.equipment?.gesture)return;
    const hit=this.scene.pick(e.clientX,e.clientY);
    if(hit?.featureId&&this.equipment?.down(e,hit))return;
    if(hit?.applianceId&&this.equipment?.selectBuiltIn(hit.applianceId)){this.consume(e);return;}
    if(!hit?.id){this.scene.hover(null);return;}
    const it=this.adapter.items.find(x=>x.item_id===hit.id);if(!it)return;
    const hidden=it.assistant_carcass?.spec.drawerBanks?.[0]?.hidden;
    if((!it.assistant_carcass?.spec.kitchenModel||hidden)&&this.scene.wardrobeMotion?.open&&this.scene.wardrobeMotion.id===cabinetId(it)&&
       (it.item_id.endsWith('-face')||hidden&&it.drawer_kit&&it.item_id.endsWith(':drawer-0-2-bottom')||/:door-(?:(?:upper|lower|section-[0-3])-)?(?:left|right)$/.test(it.item_id))){
      this.consume(e);this.gesture={pointerId:e.pointerId,drawer:it,x:e.clientX,y:e.clientY};
      this.canvas.setPointerCapture(e.pointerId);return;
    }
    this.consume(e);
    if(it.assistant_carcass?.spec.kitchenModel)this.scene.cabinetSelection=cabinetId(it);
    else if(this.scene.cabinetSelection!==cabinetId(it)||this.scene.xrayEnabled)this.scene.cabinetSelection=null;
    this.scene.pickedInterior=hit.part||null;
    this.adapter.select(it.item_id);
    if(it.kitchen_trim){this.onTrimSelect?.();return;}
    if(this.scene.cabinetSelection){
      const plane=this.scene.makePlane(it,hit.point),start=this.scene.planePoint(e.clientX,e.clientY,plane);
      if(!start)return;
      this.history.begin('Перемещение шкафа');
      const cabinet=this.scene.cabinetSelection,placements=cabinetPlacementItems(this.adapter.items);
      const cohort=placementIds(this.adapter.items,cabinet);
      this.gesture={pointerId:e.pointerId,cabinet,cohort,item:placements.find(p=>p.item_id===cabinet),
        peers:placements.filter(p=>!cohort.includes(p.item_id)&&!cohort.includes(p.kitchen_trim?.cabinet_id)),anchors:{},plane,start,x:e.clientX,y:e.clientY};
      this.scene.controls.enabled=false;this.canvas.setPointerCapture(e.pointerId);this.canvas.style.cursor='grabbing';return;
    }
    if(it.blank_binding&&this.targets(it).length===1){this.adapter.status('Полка привязана к стойкам. Измените стойки или снимите привязку в разделе «Привязки и размеры».');return;}
    const plane=this.scene.makePlane(it,hit.point),start=this.scene.planePoint(e.clientX,e.clientY,plane);
    if(!start)return;
    const targets=this.targets(it).map(clone);
    this.history.begin(targets.length>1?'Перемещение группы':'Перемещение модуля');
    const placements=it.module_type==='blank'?this.adapter.items:cabinetPlacementItems(this.adapter.items);
    const moving=new Set(targets.map(item=>item.item_id));
    this.gesture={pointerId:e.pointerId,item:clone(it),items:targets,peers:placements.filter(p=>!moving.has(p.item_id)&&!moving.has(p.kitchen_trim?.cabinet_id)),plane,start,x:e.clientX,y:e.clientY,moved:false,anchors:{},result:null,
      lastValid:{item:clone(it),items:targets,anchors:{},error:'',guides:[]}};
    this.scene.controls.enabled=false;this.scene.hover(null);
    this.canvas.setPointerCapture(e.pointerId);this.canvas.style.cursor='grabbing';
  }
  move(e){
    if(!this.editable())return;
    if(this.equipment?.move(e))return;
    const g=this.gesture;
    if(!g){if(!e.buttons&&e.pointerType!=='touch'){const hit=this.scene.pick(e.clientX,e.clientY);this.scene.hoveredModuleId=hit?.id;this.scene.hover(hit?.id);this.canvas.style.cursor=hit?.applianceId?'pointer':hit?'grab':'';}return;}
    if(e.pointerId!==g.pointerId)return;this.consume(e);
    if(g.drawer){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>8)g.moved=true;return;}
    if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<(e.pointerType==='touch'?9:4))return;
    const point=this.scene.planePoint(e.clientX,e.clientY,g.plane);if(!point)return;
    g.moved=true;
    // First release keeps the existing v2 elevation rule. No unsavable Y field.
    const raw={...g.item,x:g.item.x+(point.x-g.start.x)/MM_TO_WORLD,z:g.item.z+(point.z-g.start.z)/MM_TO_WORLD};
    const grouped=Boolean(g.cabinet)||g.items.length>1;
    const opts={...this.options(),threshold:this.scene.pixelThreshold(raw),allowElevation:false,...(grouped?{fitTallFront:false}:{}),...(grouped&&!g.cabinet?{autoRotate:false}:{})};
    if(g.cohort?.length>1)opts.autoRotate=false;
    const candidate=snapItem(raw,g.peers,this.adapter.room,opts,g.anchors);
    if(g.cabinet){
      try{
        if(candidate.error)throw Error(candidate.error);
        const dx=candidate.item.x-g.item.x,dz=candidate.item.z-g.item.z,rotation=candidate.item.rotation;
        if(!g.lastValid||dx!==g.lastValid.dx||dz!==g.lastValid.dz||rotation!==g.lastValid.rotation){
          const moved=g.cohort?.length>1?
            shiftFurniture(this.adapter,this.adapter.items,g.cohort,dx,dz).filter(i=>g.cohort.includes(cabinetId(i))):
            cabinetChange(this.adapter,g.cabinet,{dx,dz,rotation}).moved;
          g.lastValid={item:candidate.item,items:moved,error:'',dx,dz,rotation};
        }
        g.anchors=candidate.anchors;
        g.result={...g.lastValid,guides:candidate.guides};
        this.preview(g.result);this.feedback(g.result);
      }catch(error){
        g.result=g.lastValid?{...g.lastValid,guides:[]}:null;
        if(g.result)this.preview(g.result);else this.scene.clearPreview();
        this.feedback({error:error.message,guides:[]});
      }
      return;
    }
    g.anchors=candidate.anchors;
    candidate.items=grouped?translateItems(g.items,candidate.item.x-g.item.x,candidate.item.z-g.item.z):[candidate.item];
    try{validateChanges(this.adapter,candidate.items);}catch(error){candidate.error=candidate.error||error.message;}
    if(candidate.error?.includes('Пересечение:')){
      const blocked=candidate.error.split('Пересечение:').pop().trim();
      g.result=g.lastValid;
      this.preview(g.lastValid);
      this.feedback({error:'Упор: '+blocked+' · пересечение запрещено',guides:[]});
    }else{
      g.result=candidate;
      if(!candidate.error)g.lastValid={item:clone(candidate.item),items:clone(candidate.items),anchors:{...candidate.anchors},error:'',guides:[...(candidate.guides||[])]};
      this.preview(candidate);this.feedback(candidate);
    }
  }
  up(e){
    if(e.pointerType==='touch'){this.touches.delete(e.pointerId);if(!this.touches.size)this.touchBlocked=false;}
    if(this.equipment?.up(e))return;
    const g=this.gesture;if(!g||e.pointerId!==g.pointerId)return;
    this.consume(e);this.gesture=null;
    if(g.drawer){
      if(this.canvas.hasPointerCapture?.(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
      if(!g.moved&&!this.scene.selectWardrobeDoor?.(g.drawer.item_id))this.scene.clickDrawer(g.drawer);return;
    }
    try{
      if(g.cabinet&&g.moved&&g.result&&!g.result.error){
        if(g.cohort?.length>1)movePlacement(this.adapter,g.cohort,g.result.dx,g.result.dz);
        else commitCabinet(this.adapter,g.cabinet,g.result);
        this.history.commit();this.adapter.status(g.cohort?.length>1?'Группа перемещена.':'Шкаф перемещён.');
      }else if(g.moved&&g.result&&!g.result.error){applyChanges(this.adapter,g.result.items||[g.result.item]);this.history.commit();this.adapter.status(g.items.length>1?'Группа установлена.':'Модуль установлен.');}
      else {this.history.cancel();if(g.result?.error)this.adapter.status(g.result.error+' — положение не изменено.');}
    }catch(error){this.history.cancel();this.adapter.status(error.message);}
    finally{this.finishPointer(e.pointerId);}
  }
  cancelPointer(e){this.touches.delete(e.pointerId);if(!this.touches.size)this.touchBlocked=false;if(this.gesture||this.equipment?.gesture){this.consume(e);this.cancel();}}
  finishPointer(id){
    this.scene.clearPreview();this.feedback(null);this.scene.controls.enabled=true;this.canvas.style.cursor='';
    try{if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);}catch{}
  }
  cancel(){
    this.equipment?.cancel();
    const g=this.gesture;this.gesture=null;
    if(g?.drawer){if(this.canvas.hasPointerCapture?.(g.pointerId))this.canvas.releasePointerCapture(g.pointerId);}
    else if(g){this.history.cancel();this.finishPointer(g.pointerId);}
    if(this.catalogueDraft)this.catalogueEnd();
  }
  change(label,fn){
    if(!roomReady(this.adapter.room)){this.adapter.status('Сначала задайте размеры и заполните замер в разделе «Комната».');document.dispatchEvent(new Event('mf:room-required'));return false;}
    if(!this.editable())return false;
    this.cancel();
    const before=this.adapter.selected,oldHeight=before?.height;
    try {
      this.history.run(label,fn);
      const after=this.adapter.selected;
      if(before&&after?.item_id===before.item_id&&after.height!==oldHeight){
        this.scene.heightOffer={id:after.item_id,height:after.height};this.adapter.notify();
      }
      return true;}catch(error){this.reportAddError(error);return false;}
  }
  reportAddError(error){
    this.adapter.status(error.message);
    if(error.dryerFit)this.onDryerIssue?.(error.message);
  }
  add(opt){return this.change('Добавление модуля',()=>{
    const draft=this.newCatalogueDraft(opt),placements=cabinetPlacementItems(this.adapter.items);
    const selected=this.adapter.selected,peer=placements.find(p=>p.item_id===(cabinetId(selected)||selected?.item_id));
    const it=findSpace(draft,placements,this.adapter.room,peer,this.options());
    if(!it)throw new Error('Нет свободного места для этого модуля. Измените помещение или освободите место.');
    const error=this.adapter.validate(it);if(error)throw new Error(error);
    this.adapter.insert(it);this.adapter.status('Добавлен: '+it.name);
  });}
  modify(patch,label='Изменение модуля'){
    const source=this.adapter.selected;if(!source)return false;
    if(source.blank_binding&&this.targets().length===1&&Object.keys(patch).some(k=>['x','z','width','rotation'].includes(k))){this.adapter.status('Сначала снимите привязку полки к стойкам.');return false;}
    return this.change(label,()=>{
      if(Object.keys(patch).every(k=>['x','z'].includes(k))&&this.targets().length>1){
        applyChanges(this.adapter,translateItems(this.targets(),(patch.x??source.x)-source.x,(patch.z??source.z)-source.z));return;
      }
      let it=dimensionPatch(source,patch,this.adapter.room);
      if(Number.isFinite(patch.width)&&patch.width!==source.width)it=rightAnchoredWidth(source,it);
      const resized=['width','depth'].some(k=>Number.isFinite(patch[k])&&patch[k]!==source[k]);
      if(resized&&source.module_type!=='blank'){
        it=anchoredDimensions(source,it);
        const joined=resizeConnectedLayout(source,it,this.adapter.items,this.adapter.room);
        if(joined){applyChanges(this.adapter,joined);this.adapter.status('Размер изменён. Угол 90° и сомкнутые ряды сохранены.');return;}
      }
      applyChanges(this.adapter,widthChange(source,it,this.adapter.items,this.adapter.room,this.options().shiftNeighbours===true));
    });
  }
  replaceConnectedVariant(source,next){
    applyChanges(this.adapter,resizeConnectedLayout(source,next,this.adapter.items,this.adapter.room)||[next]);
  }
  replaceModule(opt,keepDimensions=true){
    const source=this.adapter.selected;if(!source)return false;
    return this.change('Замена модуля',()=>{
      const draft=this.newCatalogueDraft(opt);
      const next=replacement(source,draft,this.adapter.template(source),this.adapter.template(draft),keepDimensions,this.adapter.room);
      applyChanges(this.adapter,resizeConnectedLayout(source,next,this.adapter.items,this.adapter.room)||widthChange(source,next,this.adapter.items,this.adapter.room,this.options().shiftNeighbours===true));
      this.adapter.status('Модуль заменён. Материалы, положение и заметка сохранены.');
    });
  }
  remove(){if(this.scene.cabinetSelection){this.change('Удаление шкафа',()=>commitCabinet(this.adapter,this.scene.cabinetSelection,null));return;}if(this.equipment?.selected){this.equipment.remove();return;}const id=this.adapter.selected?.item_id;if(id)this.change('Удаление модуля',()=>this.adapter.remove(id));}
  duplicate(){
    const source=this.adapter.selected;if(!source)return;
    if(source.kitchen_trim){this.adapter.status('Добавьте планку на выбранный торец кухонного модуля.');return;}
    this.change('Копирование модуля',()=>{
      const draft={...clone(detachCornerPlinth(source)),...(source.blank_binding?{blank_binding:null}:{}),item_id:crypto.randomUUID(),name:(source.name+' — копия').slice(0,160)};
      delete draft.assistant_carcass;delete draft.blank_plinth_run;delete draft.blank_cap_run;delete draft.blank_plinth_notch;delete draft.blank_gola_runs;
      const it=findSpace(draft,this.adapter.items,this.adapter.room,source,this.options());
      if(!it)throw new Error('Нет свободного места для копии.');
      this.adapter.insert(it);
    });
  }
  rotate(){
    const a=this.adapter,it=a.selected;
    if(!it||this.equipment?.selected)return;
    const id=this.scene.cabinetSelection||cabinetId(it);
    if(id)return this.change('Поворот шкафа',()=>{
      const cabinet=cabinetPlacementItems(a.items).find(p=>p.item_id===id);
      if(!cabinet||!a.items.some(i=>cabinetId(i)===id&&!i.draft_execution))throw Error('Выберите доступный шкаф целиком.');
      const ids=placementIds(a.items,id);
      if(ids.length>1){
        const all=cabinetPlacementItems(a.items);
        const {dx,dz}=quarterTurn(ids.map(k=>all.find(p=>p.item_id===k)),a.room);
        return movePlacement(a,ids,dx,dz,90);
      }
      const {dx,dz,rotation}=quarterTurn([cabinet],a.room);
      commitCabinet(a,id,{dx,dz,rotation});
    });
    const targets=this.targets();
    if(targets.some(p=>cabinetId(p)||p.blank_binding||p.kitchen_trim||p.draft_execution)){
      a.status('Выберите отдельный модуль без привязок или шкаф целиком.');return;
    }
    return this.change('Поворот модуля',()=>applyChanges(a,quarterTurn(targets,a.room).items));
  }
  nudge(dx,dz){
    if(this.scene.cabinetSelection){
      const ids=placementIds(this.adapter.items,this.scene.cabinetSelection);
      if(ids.length>1)return this.change('Перемещение группы',()=>movePlacement(this.adapter,ids,dx,dz));
      return this.change('Перемещение шкафа',()=>commitCabinet(this.adapter,this.scene.cabinetSelection,{dx,dz}));
    }
    const targets=this.targets();if(targets.length===1&&targets[0].kitchen_trim){this.adapter.status('Положение планки следует за кухонным модулем.');return;}if(targets.length===1&&targets[0].blank_binding){this.adapter.status('Сначала снимите привязку полки к стойкам.');return;}if(targets.length)this.change(targets.length>1?'Перемещение группы':'Точное перемещение',()=>applyChanges(this.adapter,translateItems(targets,dx,dz)));}
  key(e){
    if(e.key==='Escape'&&(this.gesture||this.catalogueDraft||this.equipment?.gesture||this.equipment?.catalogueDraft)){this.consume(e);this.cancel();return;}
    if(!this.editable()||document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    let k=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.code==='KeyS'&&this.saveShortcut){
      this.consume(e);
      if(!e.repeat&&!this.gesture&&!this.catalogueDraft&&!this.equipment?.gesture&&!this.equipment?.catalogueDraft)this.saveShortcut();
      return;
    }
    if(e.key==='F2'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&this.adapter.selected&&this.renameSelected&&!this.equipment?.selected){
      this.consume(e);if(!e.repeat&&!this.gesture&&!this.catalogueDraft)this.renameSelected();
      return;
    }
    if(!['z','y'].includes(k)&&['KeyZ','KeyY'].includes(e.code))k=e.code.slice(3).toLowerCase();
    if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')){this.consume(e);this.cancel();(k==='y'||e.shiftKey)?this.history.redo():this.history.undo();return;}
    if(e.target.closest?.('button,summary,a,[role="tab"]'))return;
    if(rotateShortcut(e)&&this.adapter.selected&&!this.equipment?.selected&&!this.gesture&&!this.catalogueDraft&&
        !this.equipment?.gesture&&!this.equipment?.catalogueDraft){this.consume(e);this.rotate();return;}
    if(e.key==='Delete'||e.key==='Backspace'){this.consume(e);this.remove();return;}
    const n=e.shiftKey?100:10,steps={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]};
    if(steps[e.key]&&this.equipment?.selected){this.consume(e);this.equipment.nudge(...steps[e.key]);return;}
    if(steps[e.key]&&this.adapter.selected){this.consume(e);this.nudge(...steps[e.key]);}
  }
  catalogueStart(e){
    const card=e.target.closest('.mf3d-module');if(!card||card.dataset.kitchenSample||card.dataset.aiKitchen||!this.editable()){e.preventDefault();return;}
    if(isEquipment(card.dataset.roomFeature)&&this.equipment){this.equipment.catalogueStart(e,card.dataset.roomFeature);return;}
    if(card.dataset.roomFeature){e.preventDefault();return;}
    this.cancel();
    try{
      this.catalogueDraft=this.newCatalogueDraft(this.cardOptions(card));this.dropAnchors={};this.dropResult=null;
      e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',card.getAttribute('aria-label')||'Модуль');
      this.scene.controls.enabled=false;
    }catch(error){e.preventDefault();this.reportAddError(error);}
  }
  catalogueOver(e){
    if(this.editable()&&this.equipment?.catalogueOver(e))return;
    if(!this.catalogueDraft||!this.editable())return;e.preventDefault();e.dataTransfer.dropEffect='copy';
    const draft=this.catalogueDraft,plane=this.scene.makePlane(draft);
    const point=this.scene.planePoint(e.clientX,e.clientY,plane);if(!point)return;
    const raw={...draft,x:point.x/MM_TO_WORLD,z:point.z/MM_TO_WORLD};
    this.dropResult=snapItem(raw,cabinetPlacementItems(this.adapter.items),this.adapter.room,{...this.options(),threshold:this.scene.pixelThreshold(raw),allowElevation:false},this.dropAnchors);
    this.dropAnchors=this.dropResult.anchors;this.dropResult.error=this.dropResult.error||this.adapter.validate(this.dropResult.item);
    this.scene.showPreview(this.dropResult.item,this.dropResult.error,this.dropResult.guides);this.feedback(this.dropResult);
  }
  catalogueDrop(e){
    if(this.equipment?.catalogueDrop(e))return;
    if(!this.catalogueDraft)return;e.preventDefault();
    this.catalogueOver(e);const result=this.dropResult;this.catalogueEnd();
    if(result&&!result.error)this.change('Добавление из каталога',()=>this.adapter.insert(result.item));
    else if(result?.error)this.adapter.status(result.error+' — модуль не добавлен.');
  }
  catalogueEnd(){
    this.equipment?.catalogueEnd();
    if(!this.catalogueDraft)return;this.catalogueDraft=null;this.dropResult=null;this.dropAnchors={};
    this.scene.clearPreview();this.feedback(null);this.scene.controls.enabled=true;
  }
  dispose(){this.cancel();this.abort.abort();this.observer.disconnect();this.touches.clear();}
}
