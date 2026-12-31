import {cabinetPlacementItems} from './wardrobe-surround.mjs';
import {hasStrips,stripModes,stripCaption,previewStrips} from './presentation-strips.mjs';

// Keep the customer summary independent of internal item names, notes and the
// project title. Only dimensions and catalogue descriptions reach this panel.
export function customerOverview(items,material){
  let units;
  try{units=cabinetPlacementItems(items);}catch{units=items.filter(it=>!it.assistant_carcass);}
  const rows=new Map();
  for(const item of units){
    if(!['width','height','depth'].every(k=>Number(item[k])>0))continue;
    const text=[item.width,item.height,item.depth].map(v=>Number(v).toLocaleString('ru-RU')).join(' × ')+' мм';
    rows.set(text,(rows.get(text)||0)+1);
  }
  const ids=new Set();
  for(const item of items){
    for(const key of ['body_variant_id','front_variant_id','back_variant_id','countertopMaterialId']){
      if(item[key])ids.add(item[key]);
    }
  }
  const materials=new Set();
  for(const id of ids){
    const m=material(id);
    if(m?.name||m?.article)materials.add([m.name||m.article,m.thickness&&Number(m.thickness)+' мм'].filter(Boolean).join(' · '));
  }
  return {sizes:[...rows].map(([label,count])=>count>1?label+' · '+count+' шт.':label),materials:[...materials]};
}

/** Furniture-first workspace. Owns DOM layout only; never edits project data or meshes. */
export class PlannerWorkspace {
  constructor(app) {
    this.app=app;this.root=document.getElementById('planner-workspace');
    this.abort=new AbortController();this.left=false;this.right=false;this.lastPanel='left';
    this.manualInspectorClosed=false;this.pendingResize=0;
    const get=id=>document.getElementById(id);this.get=get;
    const on=(el,type,fn,options={})=>el?.addEventListener(type,fn,{...options,signal:this.abort.signal});this.on=on;
    const button=(id,text,label)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='secondary';b.textContent=text;b.title=label;b.setAttribute('aria-label',label);return b;};
    this.library=document.querySelector('.mf3d-left');this.inspector=document.querySelector('.mf3d-right');
    this.library.id='workspace-library';this.inspector.id='workspace-inspector';
    for(const [side,panel]of [['left',this.library],['right',this.inspector]]) {
      const head=document.createElement('div');head.className='workspace-drawer-head';head.dataset.sheetHandle=side;
      const title=document.createElement('strong');title.textContent=side==='left'?'Модули и проекты':'Параметры модуля';
      const close=button('workspace-close-'+side,'×',side==='left'?'Закрыть каталог':'Закрыть параметры');head.append(title,close);panel.prepend(head);
      close.onclick=()=>this.panel(side,false,{manual:true,focus:true});
      on(head,'pointerdown',e=>{if(innerWidth>760||e.target.closest('button'))return;this.swipe={side,y:e.clientY,id:e.pointerId};head.setPointerCapture(e.pointerId);});
      on(head,'pointerup',e=>{const s=this.swipe;this.swipe=null;if(s?.id===e.pointerId&&e.clientY-s.y>55)this.panel(side,false,{manual:true,focus:true});});
      on(head,'pointercancel',()=>{this.swipe=null;});
    }
    const bar=document.querySelector('.mf3d-stagebar'),tools=get('planner-tools');
    const modes=document.querySelector('.mf3d-segment');
    // Move the existing nodes (and listeners), rather than duplicate controls.
    const interior=button('planner-interior','Оживить интерьер','Оживить интерьер');
    this.interiorButton=interior;
    interior.setAttribute('aria-pressed','false');
    on(interior,'click',()=>{
      const v=this.app.scene;
      if(!v?.interior)return;
      if(v.interior.active||v.interior.loading){v.interior.reset();return;}
      if(v.xrayEnabled){this.app.adapter.status('Для декора выключите режим прозрачности.');return;}
      if(!v.adapter.items.length){this.app.adapter.status('Добавьте кухню, шкаф, комод или стол.');return;}
      if(v.mode!=='3d')this.app.setView('3d');
      v.onInteriorChange=()=>this.paintInterior();
      v.interior.toggle();
    });
    bar.replaceChildren(get('studio-toggle-library'),modes,interior,tools,get('reset-view'),get('planner-fit-room'),get('planner-client'),get('studio-toggle-inspector'));
    get('studio-toggle-library').setAttribute('aria-controls',this.library.id);
    get('studio-toggle-inspector').setAttribute('aria-controls',this.inspector.id);
    get('studio-toggle-library').onclick=()=>this.panel('left',!this.left,{focus:true});
    get('studio-toggle-inspector').onclick=()=>this.panel('right',!this.right,{manual:true,focus:true});
    get('studio-first-module').onclick=()=>{window.MF3D_STUDIO.showPane('catalog');this.panel('left',true,{focus:true});};
    for(const which of ['catalog','items','inspector']) {
      get('planner-mobile-'+which).onclick=()=>{
        const side=which==='inspector'?'right':'left';
        const same=side==='right'?this.right:this.left&&get('tab-'+which).getAttribute('aria-selected')==='true';
        if(side==='left')window.MF3D_STUDIO.showPane(which);
        this.panel(side,!same,{manual:side==='right',focus:true});
      };
    }
    on(document.querySelector('.studio-library-tabs'),'click',()=>this.update());
    const camera=document.querySelector('.studio-camera');
    const full=button('planner-fullscreen','⛶','На весь экран');full.setAttribute('aria-pressed','false');camera.append(full);
    full.onclick=()=>this.fullscreen();
    const help=button('workspace-help','?','Подсказка управления');camera.append(help);
    help.onclick=()=>{this.showHelp();};
    on(document,'fullscreenchange',()=>{
      const active=document.fullscreenElement===this.root;
      this.root.classList.toggle('workspace-fullscreen',active);full.setAttribute('aria-pressed',String(active));
      full.title=active?'Выйти из полного экрана':'На весь экран';full.setAttribute('aria-label',full.title);this.resize();
    });
    get('planner-client').onclick=()=>this.client();
    const show=button('mf-show-customer','Показать клиенту','Показать клиенту');
    const closeShow=button('mf-end-customer','К проекту','Вернуться к проекту');
    const overview=document.createElement('details');overview.id='mf-show-overview';
    const summary=document.createElement('summary');summary.textContent='Размеры и материалы';
    const content=document.createElement('div');overview.append(summary,content);
    this.root.querySelector('.studio-menu > .studio-menu-panel')?.prepend(show);
    this.root.querySelector('.mf3d-top').append(closeShow);
    this.root.querySelector('.mf3d-canvas-wrap').append(overview);
    this.showElements=[show,closeShow,overview];
    this.finishCustomer=()=>{
      if(!this.customerShowing)return;
      this.customerShowing=false;
      this.resetStrips?.();this.resetStrips=null;this.app.scene.invalidate?.();
      document.body.classList.remove('mf-show-review');
      Object.assign(this.get('reset-view'),this.reviewReset);
      this.get('reset-view').setAttribute('aria-label',this.reviewReset.title);
      overview.open=false;content.replaceChildren();
      if(this.isClient()&&!this.reviewPrior)this.client(false);
      else if(this.reviewPrior==='editable'){
        document.body.classList.add('planner-client-edit');this.get('project-name').readOnly=false;
        this.update();this.resize();
      }
      this.get('planner-client').focus({preventScroll:true});
    };
    closeShow.onclick=this.finishCustomer;
    show.onclick=()=>{
      if(this.customerShowing||!this.app.adapter.items.length){this.app.adapter.status('Сначала добавьте изделие.');return;}
      const {sizes,materials}=customerOverview(this.app.adapter.items,id=>this.app.bridge.material(id));
      content.replaceChildren();
      for(const [caption,rows] of [['Ширина × высота × глубина',sizes],['Материалы',materials]]){
        const title=document.createElement('strong');title.textContent=caption;content.append(title);
        for(const text of rows.length?rows:['Данные уточняются']){
          const row=document.createElement('p');row.textContent=text;content.append(row);
        }
      }
      for(const menu of this.toolbarMenus??[])menu.open=false;
      this.root.querySelector('.studio-menu').open=false;
      this.reviewPrior=!this.isClient()?null:this.isReadOnlyClient()?'read':'editable';
      if(!this.isClient())this.client(false);
      else {
        this.app.interaction?.cancel();document.body.classList.remove('planner-client-edit');
        this.get('project-name').readOnly=true;this.update();this.app.estimate?.sync(true);
        if(this.app.scene.mode!=='3d')this.app.setView('3d');
      }
      this.customerShowing=true;
      if(hasStrips(this.app.adapter.items)){
        const label=document.createElement('label'),list=document.createElement('select'),help=document.createElement('p');
        label.textContent='Подсветка шкафа ';help.textContent=stripCaption;
        for(const [id,title] of stripModes)list.add(new Option(title,id));
        list.onchange=()=>{
          this.resetStrips?.();this.resetStrips=null;
          try{this.resetStrips=previewStrips(this.app.scene,list.value);help.textContent=stripCaption;}
          catch{list.value='original';help.textContent='Не удалось показать освещение этих профилей.';}
          this.app.scene.invalidate?.();
        };
        label.append(list);content.append(label,help);
      }
      document.body.classList.add('mf-show-review');
      const reset=this.get('reset-view');
      this.reviewReset={textContent:reset.textContent,title:reset.title};
      reset.textContent=reset.title='Показать весь проект';
      reset.setAttribute('aria-label',reset.title);
      overview.open=innerWidth>900;closeShow.focus({preventScroll:true});this.resize();
    };
    on(window,'keydown',event=>{
      if(!this.customerShowing)return;
      if(event.key==='Escape'){event.preventDefault();this.finishCustomer();}
      else if(!['Tab','Enter',' '].includes(event.key)&&event.target?.tagName!=='SELECT')event.preventDefault();
      event.stopImmediatePropagation();
    },{capture:true});
    for(const [id,view]of [['mode-3d','threeQuarter'],['planner-front','front']]){
      const technical=get(id).onclick;
      get(id).onclick=()=>{if(!this.isClient()||!this.app.scene.fitKitchenForClient)return technical();this.app.scene.clientView=view;this.app.setView('3d');};
    }
    get('planner-client').textContent='Технический';get('planner-client').setAttribute('aria-label','Переключить в клиентский режим');
    this.cutlist=document.querySelector('.mf3d-cutlist');this.cutlist.id='workspace-cutlist';
    const cutClose=button('workspace-close-cutlist','×','Закрыть деталировку');this.cutlist.append(cutClose);
    cutClose.onclick=()=>{this.cutlist.open=false;this.cutlist.querySelector('summary').focus({preventScroll:true});};
    this.cutlist.querySelector('summary').setAttribute('aria-controls','cutlist');
    on(this.cutlist,'toggle',()=>{this.cutlist.querySelector('summary').setAttribute('aria-expanded',String(this.cutlist.open));if(this.cutlist.open&&innerWidth<1100)this.closePanels();});
    // Status remains the existing live region, now a transient overlay, not a layout row.
    this.statusObserver=new MutationObserver(()=>this.toast());
    this.statusObserver.observe(get('status'),{childList:true,characterData:true,subtree:true});
    // A click may open the inspector. Drag and project loading never do.
    on(this.root,'pointerdown',e=>{this.pickStart=e.target.id==='scene'&&e.button===0&&e.isPrimary!==false&&this.app.scene?.pick(e.clientX,e.clientY)?.id?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;},{capture:true});
    on(this.root,'pointerup',e=>{
      const start=this.pickStart;this.pickStart=null;
      if(this.customerShowing)return;
      if(!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return;
      const hit=this.app.scene.pick(e.clientX,e.clientY);
      queueMicrotask(()=>{
        if(!hit?.id)return;
        const picked=this.app.adapter.items.find(it=>it.item_id===hit.id);
        if(picked?.assistant_carcass?.spec.kitchenModel||picked?.kitchenFilling){this.app.adapter.select(hit.id);this.app.scene.cabinetSelection=picked.assistant_carcass?.group_id??null;this.app.aiKitchen?.edit();return;}
        if(this.isReadOnlyClient()){this.app.adapter.select(hit.id);return;}
        if(innerWidth>=1100&&!this.manualInspectorClosed&&this.app.adapter.selected)this.panel('right',true);
      });
    },{capture:true});
    // Window capture runs before legacy document-level UI shortcuts. Furniture
    // Escape goes to Interaction unchanged, including its one-command rollback.
    on(window,'keydown',e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
      const chooser=this.app.aiKitchen?.moduleSwitch;
      if(chooser?.stretch?.busy||chooser?.axes?.busy||chooser?.stretch?.panel?.hidden===false)return;
      if(chooser&&!chooser.menu.hidden){chooser.close(true);e.preventDefault();e.stopImmediatePropagation();return;}
      if(this.app.interaction?.gesture||this.app.interaction?.catalogueDraft||this.app.equipment?.gesture||this.app.equipment?.catalogueDraft)return;
      const menu=this.toolbarMenus?.find(menu=>menu.open);
      if(menu){menu.open=false;menu.firstElementChild.focus({preventScroll:true});e.preventDefault();e.stopImmediatePropagation();return;}
      if(document.fullscreenElement===this.root){document.exitFullscreen().catch(()=>{});e.stopPropagation();return;}
      if(this.left||this.right){this.panel(this.lastPanel,false,{manual:true,focus:true});e.preventDefault();e.stopImmediatePropagation();}
      else if(this.cutlist.open){this.cutlist.open=false;e.preventDefault();e.stopImmediatePropagation();}
    },{capture:true});
    on(window,'resize',()=>{if(innerWidth<1700&&this.left&&this.right){this[this.lastPanel==='left'?'right':'left']=false;}this.update();this.resize();});
    this.unsubscribe=this.app.bridge.subscribe(reason=>{if(reason==='project'){this.finishCustomer();this.closePanels();}});
    this.update();this.showHelp();
    this.root.dataset.workspaceReady='true';
  }
  installToolbarMenus(){
    const view=this.get('planner-placement-options'),exports=this.get('planner-exports'),more=this.root.querySelector('.studio-menu');
    const viewPanel=view.querySelector('.planner-options-panel');
    const toggles=document.createElement('div');toggles.className='planner-view-toggles';
    toggles.append(this.get('planner-snap'),this.get('cabinet-xray'));
    viewPanel.prepend(toggles,this.get('planner-layer'));
    const gallery=document.createElement('a');
    gallery.href='/interior-models';gallery.target='_blank';gallery.rel='noopener noreferrer';
    gallery.id='planner-interior-gallery';gallery.textContent='Галерея интерьера · 45 моделей ↗';
    gallery.title='Открыть коллекцию в новой вкладке';
    this.on(gallery,'click',()=>{view.open=false;});
    viewPanel.append(gallery);
    this.toolbarMenus=[exports,more,view];
    const position=menu=>{
      const anchor=menu.firstElementChild.getBoundingClientRect(),width=menu.lastElementChild.offsetWidth;
      const left=Math.max(10,Math.min(anchor.right-width,innerWidth-width-10));
      menu.style.setProperty('--toolbar-panel-left',left+'px');
      menu.style.setProperty('--toolbar-panel-top',anchor.bottom+6+'px');
    };
    for(const menu of this.toolbarMenus)this.on(menu,'toggle',()=>{
      if(!menu.open)return;
      for(const other of this.toolbarMenus)if(other!==menu)other.open=false;
      position(menu);
    });
    this.on(document,'pointerdown',e=>{for(const menu of this.toolbarMenus)if(!menu.contains(e.target))menu.open=false;});
    for(const menu of [exports,more])this.on(menu,'click',e=>{
      if(!e.target.closest('.studio-menu-panel button,.studio-menu-panel a'))return;
      menu.open=false;
      if(!document.querySelector('dialog[open]'))menu.firstElementChild.focus({preventScroll:true});
    });
    this.on(window,'resize',()=>{for(const menu of this.toolbarMenus)if(menu.open)position(menu);});
    this.on(this.root.querySelector('.mf3d-stagebar'),'scroll',()=>{if(view.open)position(view);});
  }
  isClient(){return document.body.classList.contains('planner-client');}
  isReadOnlyClient(){return this.isClient()&&!document.body.classList.contains('planner-client-edit');}
  panel(side,open,{manual=false,focus=false}={}) {
    if(this.isReadOnlyClient())return;
    if(side==='right'&&open&&(this.app.adapter.selected?.assistant_carcass?.spec.kitchenModel||this.app.adapter.selected?.kitchenFilling)&&this.app.aiKitchen){this.app.aiKitchen.edit();return;}
    if(side==='right'&&manual)this.manualInspectorClosed=!open;
    this[side]=open;if(!open&&this[side==='left'?'right':'left'])this.lastPanel=side==='left'?'right':'left';if(open){this.lastPanel=side;if(innerWidth<1700)this[side==='left'?'right':'left']=false;if(innerWidth<1100)this.cutlist.open=false;}
    this.update();this.resize();
    if(focus){
      const target=open?(side==='left'?this.library.querySelector('[role=tab][aria-selected=true]'):this.get('workspace-close-right')):
        (innerWidth<=760?this.get(side==='left'?'planner-mobile-catalog':'planner-mobile-inspector'):this.get(side==='left'?'studio-toggle-library':'studio-toggle-inspector'));
      target?.focus({preventScroll:true});
    }
  }
  closePanels(){this.left=false;this.right=false;this.update();this.resize();}
  update(){
    const client=this.isReadOnlyClient(),get=this.get;
    for(const [side,panel]of [['left',this.library],['right',this.inspector]]) {
      const open=this[side]&&!client;this.root.dataset[side+'Open']=String(open);
      panel.inert=!open;panel.setAttribute('aria-hidden',String(!open));
      get(side==='left'?'studio-toggle-library':'studio-toggle-inspector').setAttribute('aria-expanded',String(open));
    }
    for(const which of ['catalog','items','inspector']) {
      const on=which==='inspector'?this.right:this.left&&get('tab-'+which).getAttribute('aria-selected')==='true';
      get('planner-mobile-'+which).setAttribute('aria-expanded',String(on&&!client));
      get('planner-mobile-'+which).setAttribute('aria-controls',which==='inspector'?this.inspector.id:this.library.id);
    }
    this.cutlist.inert=client;
  }
  resize(){
    if(this.pendingResize)return;
    this.pendingResize=requestAnimationFrame(()=>{this.pendingResize=0;this.app.scene?.resize();});
  }
  client(editable=true){
    this.app.interaction?.cancel();const on=document.body.classList.toggle('planner-client');
    document.body.classList.toggle('planner-client-edit',on&&editable);
    if(on){this.technicalView=this.app.scene.captureView?.();this.app.scene.clientView='threeQuarter';}
    const b=this.get('planner-client');b.setAttribute('aria-pressed',String(on));b.textContent=on?'Клиентский':'Технический';b.setAttribute('aria-label',on?'Переключить в технический режим':'Переключить в клиентский режим');
    this.get('project-name').readOnly=on&&!editable;
    if(on&&this.get('estimate-dialog')?.open)this.get('estimate-dialog').close();
    this.update();this.app.estimate?.sync(true);this.app.scene.highlight();this.app.scene.hover(null);
    this.app.scene.setPresentation?.(on);if(on&&this.app.scene.mode!=='3d')this.app.setView('3d');
    const fit=this.get('reset-view');fit.textContent=on?'Показать всю кухню':'Общий вид';fit.title=on?'Показать всю кухню':'Показать кухню';fit.setAttribute('aria-label',fit.title);
    requestAnimationFrame(()=>{this.app.scene.resize();if(on)this.app.scene.fit('kitchen');else if(this.technicalView&&this.app.scene.restoreView){this.app.scene.restoreView(this.technicalView);this.app.bridge.view(this.technicalView.mode);}else this.app.scene.fit('kitchen');this.app.paintMode();});
  }
  paintInterior(){
    const b=this.interiorButton;
    if(!b)return;
    const i=this.app.scene?.interior;
    b.hidden=!i;
    b.setAttribute('aria-pressed',String(Boolean(i?.active)));
    b.setAttribute('aria-busy',String(Boolean(i?.loading)));
    const label=i?.loading?'Отменить загрузку':i?.active?'Скрыть декор':'Оживить интерьер';
    b.textContent=label;b.setAttribute('aria-label',label);
    b.title=i?.active?'Убрать предметы интерьера':i?.loading?'Отменить загрузку моделей':'Добавить предметы в 3D без изменения цены и деталей';
  }
  paintCameraButtons(){
    this.paintInterior();
    const client=this.isClient(),front=client&&this.app.scene.mode==='3d'&&this.app.scene.clientView==='front';
    for(const [id,label,title]of [['mode-3d',client?'Клиентский 3D':'3D',client?'Клиентский 3D':'3D'],['planner-front',client?'Фасадный':'Спереди',client?'Фасадный ракурс кухни':'Фронтальный вид']]){
      const b=this.get(id);b.textContent=label;b.setAttribute('aria-label',title);
      if(client&&this.app.scene.mode==='3d'){const on=id==='planner-front'?front:!front;b.className=on?'':'secondary';b.setAttribute('aria-pressed',String(on));}
    }
  }
  async fullscreen(){
    try {
      if(document.fullscreenElement===this.root)await document.exitFullscreen();
      else if(this.root.requestFullscreen&&document.fullscreenEnabled)await this.root.requestFullscreen();
      else this.app.adapter.status('Браузер не поддерживает полный экран для этой страницы. Рабочая сцена уже занимает всё окно.');
    }catch{this.app.adapter.status('Браузер не разрешил полный экран. Проект и положение камеры сохранены.');}
  }
  showHelp(){clearTimeout(this.helpTimer);this.root.dataset.helpVisible='true';this.helpTimer=setTimeout(()=>{this.root.dataset.helpVisible='false';},6500);}
  toast(){clearTimeout(this.toastTimer);this.root.dataset.toastVisible='true';this.toastTimer=setTimeout(()=>{this.root.dataset.toastVisible='false';},6500);}
  dispose(){this.resetStrips?.();document.body.classList.remove('mf-show-review');this.showElements?.forEach(e=>e.remove());this.unsubscribe?.();this.abort.abort();this.statusObserver.disconnect();clearTimeout(this.helpTimer);clearTimeout(this.toastTimer);cancelAnimationFrame(this.pendingResize);}
}
