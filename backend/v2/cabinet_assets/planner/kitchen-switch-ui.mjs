import {basketProduct,basketChange} from './kitchen-baskets.mjs';
import {assistantStamp} from './assistant-model.mjs';
import {elevation,rotateXZ} from './furniture-core.mjs';
import {applyModuleSwitch,canSwitchModule,moduleSwitchOptions,rememberModuleSwitch} from './kitchen-switch-model.mjs';
import {kitchenEquipment,kitchenStretchInfo} from './kitchen-stretch-model.mjs';
import {ovenPlan} from './kitchen-workshop.mjs';
import {KitchenStretchUI} from './kitchen-stretch-ui.mjs';
import {KitchenAxisControls} from './kitchen-axis-controls.mjs';
import {cornerMate,cornerParent,addCornerMate,removeCornerMate} from './kitchen-corner-pair.mjs';

const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
const model=it=>it?.assistant_carcass?.spec?.kitchenModel;
const dedicated=it=>kitchenEquipment(model(it));
const corner=it=>!it?.draft_execution&&['base-corner','wall-corner'].includes(model(it));
const loft=it=>model(it)==='wall-loft'&&!it.draft_execution;
const angled=it=>Boolean(it?.blum_case&&!it.draft_execution);
const hasMenu=(a,it)=>loft(it)||angled(it)||corner(it)||canSwitchModule(a,it);
function node(tag,parent,cls,value) {
  const n=document.createElement(tag);if(cls)n.className=cls;
  if(value!==undefined)n.textContent=value;
  parent.append(n);return n;
}
function button(parent,cls,value,action) {
  const b=node('button',parent,cls,value);b.type='button';b.onclick=action;return b;
}
function dimensions(item){
  const s=item.assistant_carcass?.spec??item;
  return [s.width,s.height,s.depth].join(' × ')+' мм';
}
function icon(key,sharedC){
  const isTall=key.startsWith('tall'),door=key==='vitrine'||key==='baseVitrine'||key==='tallVitrine';
  const art={
    swing:'M20 6V34M14 11H17M23 11H26',wall:'M20 6V34M14 29H17M23 29H26',
    draw2:'M6 20H34M16 10H24M16 24H24',draw3:'M6 14H34M6 22H34M16 10H24M16 18H24M16 26H24',
    sink:'M5 8H35M11 8Q11 17 20 17T29 8M20 17V34M13 21H16M24 21H27',
    oven:'M8 12H32V29H8ZM11 9H13M27 9H29M13 16H27M6 31H34',
    'drawer-top':'M6 13H34M16 9H24M9 19H31V31H9ZM11 16H14M26 16H29',
    'oven-top':'M6 27H34M16 31H24M9 12H31V24H9ZM11 9H14M26 9H29',
    dryer:'M8 18H32M8 29H32M11 15L14 10M16 15L19 10M21 15L24 10M26 15L29 10M12 22H18V26H12ZM22 22H28V26H22Z',
    cargo:'M12 6V34M28 6V34M12 16H28M12 28H28M16 10H24',
    dishwasher:'M6 13H34M10 9H12M15 9H17M24 9H30M10 19L13 28H27L30 19M15 19L17 25M20 19V25M25 19L23 25',
    geo:'M8 14H32M9 17L11 30H18L19 17ZM21 17L22 30H29L31 17ZM14 9H26',
    sinkGeo:'M7 10H33M11 10Q11 18 20 18T29 10M9 21H31M10 23L12 31H18L19 23M21 23L22 31H28L30 23',
    hood:'M16 6V17L8 25H32L24 17V6M8 25V29H32V25M15 27H17',
    tall:'M13 24H27M16 19V21M16 27V29',tallOpen:'M13 10H27M13 17H27M13 24H27M13 31H27',
    tallAppliance:'M13 12H27M13 25H27M16 15H24V22H16Z'
  };
  const path=sharedC?'M6 8H34M6 14H34M6 20H34M6 22H34':
    door?(isTall?'M16 7H24V33H16ZM16 16H24M16 25H24':'M10 10H30V30H10ZM10 20H30M15 17L20 12M18 18L21 15'):art[key]??art.swing;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 40 40');svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d',(isTall?'M13 4H27V36H13Z':'M6 6H34V34H6Z')+path);
  svg.append(line);return svg;
}

// A preview lives only in the renderer. The catalogue, history, exports and
// autosave always see the current project until a card is explicitly chosen.
class SwitchPreview {
  constructor(scene,wrap){this.scene=scene;this.wrap=wrap;this.hidden=[];this.temp=[];this.boxes=[];}
  show(item,option){
    const s=this.scene,ids=new Set([owner(item),...option.changedIds??[]]);
    const affected=it=>it&&(ids.has(owner(it))||ids.has(it.kitchen_trim?.cabinet_id));
    const candidates=(option.previewItems??[option.next]).filter(affected);
    if(!candidates.length||s.dead||s.preview||s.exportSize)return;
    for(const it of candidates){
      const g=s.factory.build(it);this.temp.push(g);s.factory.position(g,it);
      s.factory.updateAppearance(g,it,'normal');s.root.add(g);
    }
    for(const it of s.adapter.items)if(affected(it)){
      const g=s.entries.get(it.item_id)?.group;
      if(g?.visible){this.hidden.push(g);g.visible=false;}
    }
    if(option.changedIds?.length&&option.previewItems&&s.dressing?.visible){
      // Rebuild the continuous worktop, plinth and end panels in the
      // preview as well. The original dressing stays in the scene graph.
      const dressing=s.factory.dress(option.previewItems);
      this.temp.push(dressing);
      for(const g of dressing.children){
        const {tier,tiers,members}=g.userData;
        g.visible=(s.layer==='all'||tier===s.layer||tiers?.includes(s.layer)===true)&&
          (!s.partMask?.size||!members?.length||members.some(id=>!s.partMask.has(id)));
      }
      dressing.traverse(m=>{if(m.userData.role==='countertop-outline')m.visible=s.mode==='top';});
      const merged=new Set(dressing.userData.mergedPlinthIds||[]);
      for(const [i,it] of candidates.entries()){
        if(merged.has(it.item_id))this.temp[i].traverse(m=>{if(m.userData.role==='plinth')m.visible=false;});
      }
      s.scene.add(dressing);this.dressing=s.dressing;this.dressing.visible=false;
    }
    if(option.impact){
      this.wrap.classList.add('mf-fit-preview');
      for(const b of [s.selectedBox,s.hoverBox,...s.kitchenBoxes?.values()??[]]){
        if(b?.visible){this.boxes.push(b);b.visible=false;}
      }
    }
    s.renderer.shadowMap.needsUpdate=true;s.invalidate();
  }
  clear(){
    this.wrap.classList.remove('mf-fit-preview');
    const s=this.scene;if(s.dead)return;
    if(this.dressing===s.dressing&&this.dressing)this.dressing.visible=true;
    for(const b of this.boxes)if(b.parent)b.visible=true;
    for(const g of this.temp)s.factory.release(g);
    for(const g of this.hidden)if(g.parent===s.root)g.visible=true;
    s.renderer.shadowMap.needsUpdate=true;s.invalidate();
  }
}

export class KitchenModuleSwitch {
  constructor(editor){
    this.editor=editor;this.app=editor.app;
    const wrap=document.querySelector('.mf3d-canvas-wrap');this.wrap=wrap;
    this.plus=button(wrap,'mf-kitchen-plus','+',()=>this.open());
    this.plus.id='kitchen-module-plus';this.plus.hidden=true;
    this.plus.title='Наполнение и тип модуля';
    this.plus.setAttribute('aria-label',this.plus.title);this.plus.setAttribute('aria-haspopup','dialog');
    this.plus.setAttribute('aria-controls','kitchen-switch');this.plus.setAttribute('aria-expanded','false');
    this.menu=node('section',wrap,'mf-kitchen-switch');this.menu.id='kitchen-switch';
    this.menu.setAttribute('role','dialog');this.menu.setAttribute('aria-label','Настроить кухонный модуль');this.menu.hidden=true;
    const opts={capture:true,signal:editor.events.signal};
    document.addEventListener('pointerdown',e=>{
      if(!this.menu.hidden&&!this.menu.contains(e.target)&&!this.plus.contains(e.target))this.close();
    },opts);
    window.addEventListener('resize',()=>this.position(),opts);
    wrap.addEventListener('wheel',e=>{if(!this.menu.contains(e.target))this.close();},opts);
    // Listen only for leaving the whole scene. The canvas itself also fires
    // pointerleave as soon as the pointer reaches the floating plus.
    wrap.addEventListener('pointerleave',()=>{if(this.menu.hidden){this.app.scene.hoveredModuleId=null;this.position();}},{signal:editor.events.signal});
    this.menu.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey)e.stopPropagation();},{signal:editor.events.signal});
    this.stretch=new KitchenStretchUI(this);
    this.axes=new KitchenAxisControls(this);
    this.position();
  }
  changed(reason){
    this.lastItem=null;
    this.axes.changed(reason);
    this.stretch.changed(reason);
    // Saving and price refreshes must not move the button to a different
    // cabinet while the pointer is travelling from the door to the button.
    if(reason==='before-project'||reason==='project'){this.app.scene.hoveredModuleId=null;this.autoPair=null;}
    if(!this.menu.hidden&&(reason==='before-project'||reason==='project'||
      owner(this.app.adapter.selected)!==this.id||this.stamp!==assistantStamp(this.app.adapter)))this.close();
    this.position();
  }
  bindEditor(form,existing){
    const header=form.dialog.querySelector('header'),item=this.app.adapter.selected;
    let action=header.querySelector('.mf-switch-dialog');
    if(!action)action=button(header,'mf-switch-dialog','+ Тип модуля',null);
    action.hidden=!existing||loft(item)||!hasMenu(this.app.adapter,item);if(action.hidden)return;
    action.textContent=corner(item)?'+ Вторая стена':dedicated(item)?'+ Размеры и наполнение':'+ Тип модуля';
    const signature=()=>JSON.stringify(form===this.editor?[form.fields,form.fixture]:form.draft),start=signature();
    action.onclick=()=>{
      if(signature()!==start){form.status.textContent='Сначала примените изменения или закройте окно без сохранения.';return;}
      if(owner(item)!==owner(this.app.adapter.selected)){form.status.textContent='Выбор изменился. Откройте шкаф ещё раз.';return;}
      form.dialog.close();this.app.scene.hoveredModuleId=null;this.open(item);
    };
  }
  close(focus=false){
    this.clearPreview();this.id=null;this.options=null;this.stamp=null;
    this.fit=null;this.mate=null;this.parent=null;
    this.menu.hidden=true;this.menu.replaceChildren();this.plus.setAttribute('aria-expanded','false');
    this.position();
    if(focus)this.plus.focus({preventScroll:true});
  }
  dispose(){this.close();this.axes.dispose();this.stretch.dispose();this.plus.remove();this.menu.remove();}
  clearPreview(){
    clearTimeout(this.timer);
    if(this.preview){this.preview.clear();this.preview=null;}
  }
  position(){
    const {scene:s,adapter:a,interaction}=this.app;
    this.stretch?.position();
    this.axes?.position();
    if(this.stretch?.busy||this.axes?.busy){this.plus.hidden=true;return;}
    const available=s&&!s.dead&&!s.client&&!s.isFallback&&!s.xrayEnabled&&!s.preview&&!s.exportSize&&
      s.selectionScope==='module'&&!interaction?.gesture&&interaction?.editable()&&!this.app.workspace?.isReadOnlyClient();
    const hover=this.menu.hidden&&s?.hoveredModuleId;
    let it=available&&(hover&&a.items.find(x=>x.item_id===hover)||a.selected);
    if(it?.assistant_carcass&&!this.preview&&!s.entries.get(it.item_id)?.group?.visible)
      it=a.items.find(p=>owner(p)===owner(it)&&s.entries.get(p.item_id)?.group?.visible);
    if(it!==this.lastItem){
      this.lastItem=it;this.possible=!!it&&hasMenu(a,it);
      this.plus.title=loft(it)?'Размеры и подъёмник':angled(it)?'Размеры и угловая навеска':corner(it)?'Угол и вторая стена':dedicated(it)?'Размеры и наполнение':'Наполнение и тип модуля';
      this.plus.setAttribute('aria-label',this.plus.title);
    }
    const entry=it&&s.entries?.get(it.item_id);
    if(!this.possible||!it||(!entry?.group.visible&&!this.preview)||(!this.menu.hidden&&this.id!==owner(it))){
      this.plus.hidden=true;if(!this.menu.hidden)this.close();return;
    }
    const meta=it.assistant_carcass,body=meta?.spec??it,p=meta?.position??it;
    const relative=rotateXZ(0,s.mode==='top'?0:body.depth/2+12,p.rotation||0);
    const mid=elevation(p,a.room)+body.height*(s.mode==='top'?1:.58);
    const screen=s.projectPoint({x:p.x+relative.x,y:mid,z:p.z+relative.z});
    const rect=this.wrap.getBoundingClientRect(),x=screen.x-rect.left,y=screen.y-rect.top;
    if(!Number.isFinite(x+y)){
      this.plus.hidden=true;if(!this.menu.hidden)this.close();return;
    }
    this.target=it;this.plus.style.left=x+'px';this.plus.style.top=y+'px';
    if(loft(it)){
      const rectPlus=this.plus.getBoundingClientRect();
      const clashes=[this.stretch.bar,...Object.values(this.axes.nodes).map(n=>n.box)].filter(n=>n.getClientRects().length);
      if(clashes.some(n=>{const b=n.getBoundingClientRect();return b.left<rectPlus.right+2&&b.right>rectPlus.left-2&&b.top<rectPlus.bottom+2&&b.bottom>rectPlus.top-2})){
        this.plus.style.left=Math.max(18,Math.min(rect.width-18,x+(x+116<rect.width?98:-98)))+'px';
      }
    }
    this.plus.hidden=x<15||x>rect.width-15||y<17||y>rect.height-18;
    if(!this.menu.hidden){
      const pad=10,w=this.menu.offsetWidth,h=this.menu.offsetHeight;
      const span=rotateXZ(body.width/2,0,p.rotation||0);
      const edges=[-1,1].map(dir=>s.projectPoint({x:p.x+relative.x+dir*span.x,y:mid,z:p.z+relative.z+dir*span.z}).x-rect.left);
      const right=Math.max(x+40,...edges)+14,left=Math.min(x-40,...edges)-14-w;
      const peer=this.parent??this.mate,cornerItem=peer&&a.items.find(p=>owner(p)===peer);
      const ref=cornerItem?.assistant_carcass?.position??cornerItem;
      const near=ref&&s.projectPoint({x:ref.x,y:mid,z:ref.z}).x-rect.left;
      const side=ref&&near>x&&left>=pad?pad:ref&&near<=x&&right+w+60<=rect.width?rect.width-60-w:
        right+w<=rect.width-pad?right:left>=pad?left:
        rect.width-x>=Math.max(x,w+35)?rect.width-w-pad:x>w+35?pad:null;
      const l=side??Math.max(pad,(rect.width-w)/2);
      const top=side===null?(y>rect.height*.5&&y>h+32?y-h-25:rect.height-h-pad):y-h*.49;
      const lowerLimit=rect.width<=760?66:pad,upperLimit=rect.height>h+130?70:pad;
      this.menu.style.left=l+'px';this.menu.style.top=Math.max(upperLimit,Math.min(top,rect.height-h-lowerLimit))+'px';
    }
  }
  open(it=this.target){
    if(!this.menu.hidden){this.close(true);return;}
    const {app}=this,a=app.adapter;
    if(!it||!app.interaction.editable()||app.workspace?.isReadOnlyClient())return;
    if(a.selected?.item_id!==it.item_id){
      app.scene.cabinetSelection=it.assistant_carcass?.group_id??null;
      a.select(it.item_id);
    }
    app.scene.hoveredModuleId=null;
    if(!a.selected||owner(a.selected)!==owner(it))return;
    if(loft(a.selected)){this.editor.edit('size');return;}
    if(angled(a.selected)){
      const current=a.selected;
      import('./blum-angled-ui.mjs').then(({showAngleKit})=>{
        if(a.selected===current&&app.interaction.editable()&&!app.workspace?.isReadOnlyClient())showAngleKit(app);
      }).catch(e=>a.status(e.message));return;
    }
    try{
      this.fit={widths:{},locks:this.stretch.locks,keep:this.stretch.keepPreference};
      this.fit.sinkDrop=it.assistant_carcass?.spec?.kitchenBasket?.sinkDrop;
      this.mate=corner(it)?cornerMate(a,owner(it)):null;
      this.parent=model(it)&&!corner(it)?cornerParent(a,owner(it)):null;
      this.options=corner(it)?[]:moduleSwitchOptions(a,a.selected,this.fit);
      if(!corner(it)&&!this.options.length){a.status('Для этой модели нет подходящей замены.');return;}
      this.id=owner(it);this.stamp=assistantStamp(a);
      if(this.autoPair?.mateId===this.id&&this.parent===this.autoPair.cornerId)this.autoPair.stamp??=this.stamp;
      this.menu.hidden=false;this.plus.setAttribute('aria-expanded','true');
      if(dedicated(it))this.renderFit(this.options[0]);
      else this.renderCards('type');
    }catch(error){this.close();a.status(error.message);}
  }
  renderCards(tab){
    this.clearPreview();
    const {app,menu}=this,it=app.adapter.selected;
    menu.replaceChildren();
    const head=node('header',menu,'mf-switch-header');
    const caption=node('div',head);
    const upper=model(it)?.startsWith('wall-');
    const title=corner(it)?(upper?'Верхний угол':'Нижний угол'):this.parent?(upper?'Второй шкаф':'Вторая тумба'):'Тип модуля';
    node('strong',caption,'',tab==='type'?title:'Наполнение');
    const sizeLabel=it.assistant_carcass?'Корпус · ':it.module_type==='base_cabinet'?'Без столешницы · ':'';
    node('small',caption,'',sizeLabel+dimensions(it)+' · Ш × В × Г');
    const close=button(head,'mf-switch-close','×',()=>this.close(true));close.setAttribute('aria-label','Закрыть выбор типа');
    const tabs=node('div',menu,'mf-switch-tabs');
    for(const [key,text] of [['fill','Наполнение'],['type',corner(it)?'Вторая стена':'Тип модуля']]){
      const b=button(tabs,'',text,()=>this.renderCards(key));
      b.setAttribute('aria-pressed',String(tab===key));b.dataset.switchTab=key;
    }
    const list=node('div',menu,'mf-switch-options');
    if(tab==='type'&&corner(it)){
      const mate=app.adapter.items.find(t=>owner(t)===this.mate);
      const action=button(list,'mf-switch-option','',()=>this.openPair());
      action.dataset.pairOpen='';
      const label=node('span',action);
      node('strong',label,'',mate?'Изменить второй модуль':upper?'Добавить второй шкаф':'Добавить вторую тумбу');
      node('small',label,'',mate?dimensions(mate):'На второй стене · поворот 90°');
      node('b',action,'',mate?'›':'+');
      button(list,'mf-switch-option','Размеры и сторона угла',()=>{this.close();this.editor.edit('size');});
      if(mate)this.onlyCorner(menu,this.mate,this.id);
    }else if(tab==='type'){
      const types=this.options.filter(opt=>opt.key!=='sinkGeo');
      if(types.length>5&&model(it))list.classList.add('mf-switch-grid');
      for(const opt of types){
        const choose=opt.widths?.length>0;
        const b=button(list,'mf-switch-option','',()=>choose?this.renderFit(opt):this.commit(opt));
        b.dataset.switchKey=opt.key;b.disabled=Boolean(opt.disabled&&!choose);b.setAttribute('aria-pressed',String(!!opt.current));
        b.append(icon(opt.key,opt.sharedC));const label=node('span',b);
        node('strong',label,'',opt.label);
        node('small',label,'',choose?opt.widths.join(' / ')+' мм':opt.disabled||opt.detail);
        if(opt.current)node('b',b,'','✓');
        b.onpointerenter=e=>{if(e.pointerType==='mouse')this.tryOption(opt);};
        b.onfocus=()=>{if(b.matches(':focus-visible'))this.tryOption(opt);};
      }
      list.onpointerleave=()=>this.clearPreview();
      list.onfocusout=()=>this.clearPreview();
      if(this.parent)this.onlyCorner(menu,this.id,this.parent);
      node('p',menu,'mf-switch-hint',types.some(o=>o.widths?.length)?'Для комплектов выберите ширину и проверьте ряд. Отмена — Ctrl+Z.':'Размеры и положение сохранятся. Отмена — Ctrl+Z.');
    }else{
      const group=it.assistant_carcass?.spec?.kitchenModel;
      const waste=this.options.find(opt=>opt.key==='sinkGeo');
      if(waste){
        const b=button(list,'mf-switch-option','',()=>this.renderFit(waste));
        b.dataset.switchKey='sinkGeo';b.append(icon(waste.key));const label=node('span',b);
        node('strong',label,'','Контейнеры под мойкой');node('small',label,'','GEO X · с учётом чаши и сифона');
      }
      const options=group?[['inside','Наполнение и полки'],['handles','Ручки'],['hardware','Фурнитура'],['materials','Материалы']]:
        it.kitchenFilling?[['inside','Наполнение'],['handles','Ручки'],['body','Корпус'],['materials','Материалы']]:[['settings','Параметры модуля']];
      for(const [key,title] of options){
        const b=button(list,'mf-switch-option',title,()=>{
          this.close();
          if(group)this.editor.edit(key);
          else if(it.kitchenFilling){
            const ui=this.editor.filling;ui.open(it);
            if(ui.dialog.open&&key!=='inside')ui.tabs.querySelector('[data-tab="'+key+'"]')?.click();
          }else app.workspace.panel('right',true);
        });
        node('b',b,'','›');
      }
    }
    this.position();menu.scrollTop=0;tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  validSelection(){
    const {app}=this,a=app.adapter;
    if(!this.menu.hidden&&this.id&&owner(a.selected)===this.id&&assistantStamp(a)===this.stamp&&
       app.interaction.editable()&&!app.workspace?.isReadOnlyClient())return true;
    this.close();a.status('Проект изменился. Откройте меню заново.');return false;
  }
  openPair(){
    if(!this.validSelection())return;
    const {app}=this,a=app.adapter,id=this.id,existing=this.mate;
    this.close();
    try{
      const mateId=existing||this.editor.change('Добавить второй модуль угла',()=>addCornerMate(a,id));
      if(!mateId)return;
      if(!existing)this.autoPair={cornerId:id,mateId};
      const panel=a.items.find(p=>owner(p)===mateId);
      if(!panel)throw Error('Проверьте стык со второй стеной.');
      app.scene.cabinetSelection=panel.assistant_carcass?.group_id??null;
      app.scene.hoveredModuleId=null;app.scene.pickedInterior=null;
      a.select(panel.item_id);app.sync();
      if(!existing)app.scene.fit('selected');
      if(hasMenu(a,panel))this.open(panel);
      else a.status('Второй модуль уже стоит. Его параметры доступны в карточке.');
    }catch(error){a.status(error.message);}
  }
  onlyCorner(menu,mate,cornerId){
    // The shortcut belongs only to the untouched mate we just created.
    // Never use it to remove an existing or subsequently edited cabinet.
    const mark=this.autoPair;
    if(!mark||mark.mateId!==mate||mark.cornerId!==cornerId||mark.stamp!==this.stamp)return;
    const b=button(menu,'mf-switch-single','Оставить только угол',()=>{
      if(!this.validSelection())return;
      const {app}=this,a=app.adapter;
      this.close();
      try{
        if(!this.editor.change('Оставить только угол',()=>removeCornerMate(a,cornerId,mate)))return;
        this.autoPair=null;
        app.scene.cabinetSelection=cornerId;app.scene.hoveredModuleId=null;app.scene.pickedInterior=null;
        app.sync();a.status('Угол без второго модуля · добавить его можно через «+».');
      }catch(error){a.status(error.message);}
    });
    b.dataset.pairOnly='';
  }
  renderFit(option){
    if(!this.validSelection())return;
    this.clearPreview();
    const {app,menu}=this,a=app.adapter,it=a.selected,key=option.key;
    const back=key==='sinkGeo'?'fill':'type';
    const current=it.assistant_carcass.spec,own=dedicated(it);
    const row=kitchenStretchInfo(a,it,this.fit.locks);
    const middle=row?.members.findIndex(m=>m.id===this.id);
    // Do not carry layout, height or side over to a different card.
    delete this.fit.ovenLayout;delete this.fit.height;delete this.fit.dir;
    menu.replaceChildren();
    const head=node('header',menu,'mf-switch-header');
    const title=node('div',head);
    node('strong',title,'',option.label);node('small',title,'','Сейчас · '+dimensions(it)+' · Ш × В × Г');
    button(head,'mf-switch-close','×',()=>this.close(true)).setAttribute('aria-label','Отменить выбор');
    const form=node('div',menu,'mf-fit');
    node('strong',form,'',key==='oven'?'Ширина корпуса':'Выберите ширину');
    const sizes=node('div',form,'mf-fit-widths');
    sizes.setAttribute('role','group');sizes.setAttribute('aria-label','Ширина модуля, мм');
    this.fit.widths[key]=option.width??current.width;
    for(const n of option.widths){
      const pick=button(sizes,'',n+' мм',()=>{this.fit.widths[key]=n;compute();});
      pick.dataset.switchWidth=String(n);
    }
    const directions=[],layouts=[];
    if(key==='oven'){
      node('strong',form,'','Расположение шуфляды');
      const choices=node('div',form,'mf-fit-widths mf-fit-layout');
      this.fit.ovenLayout=own?current.workshop.ovenLayout??'oven-top':'oven-top';
      for(const [layout,caption] of [['drawer-top','Сверху'],['oven-top','Снизу']]){
        const b=button(choices,'','',()=>{this.fit.ovenLayout=layout;compute();});
        b.dataset.ovenLayout=layout;b.append(icon(layout),caption);layouts.push(b);
      }
    }
    if(middle>0&&middle<row.members.length-1&&(!own||option.widths.length>1)){
      node('strong',form,'',this.fit.keep===false?'С какой стороны сдвинуть ряд':'С какой стороны изменить соседей');
      const choices=node('div',form,'mf-fit-widths');
      this.fit.dir='both';
      for(const [dir,caption] of [['left','Слева'],['both','С обеих'],['right','Справа']]){
        const b=button(choices,'',caption,()=>{this.fit.dir=dir;compute();});
        b.dataset.switchDir=dir;directions.push(b);
      }
    }
    if(own){
      const label=node('label',form,'mf-fit-label',row?.members.length>1?'Высота корпуса в ряду, мм':'Высота корпуса, мм');
      const h=node('input',label);h.type='number';h.name='kitchenKitHeight';h.min='600';h.max='1200';h.step='1';
      h.value=String(current.height);
      h.oninput=()=>{this.fit.height=h.valueAsNumber;compute();};
      h.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();confirm.click();}};
    }
    let drop;
    if(key==='sinkGeo'){
      const label=node('label',form,'mf-fit-label','От низа столешницы до нижней точки чаши с сифоном, мм');
      drop=node('input',label);drop.type='number';drop.name='sinkDrop';drop.min='1';drop.max='3000';drop.step='1';
      drop.value=this.fit.sinkDrop??option.sinkDrop??'';
      drop.oninput=()=>{this.fit.sinkDrop=drop.valueAsNumber;compute();};
    }
    const note=node('div',form,'mf-fit-info');note.setAttribute('aria-live','polite');
    const controls=node('div',form,'mf-fit-actions');
    if(own)button(controls,'','Подробнее',()=>{this.close();this.editor.edit(key==='oven'||key==='dishwasher'?'size':'inside');});
    else button(controls,'','‹ Назад',()=>{
      delete this.fit.dir;delete this.fit.ovenLayout;
      this.fit.widths={};this.options=moduleSwitchOptions(a,it,this.fit);this.renderCards(back);
    });
    const confirm=button(controls,'','Применить',()=>this.commit(option));confirm.dataset.switchApply='';
    const update=()=>{
      this.clearPreview();
      const w=option.width??this.fit.widths[key];
      for(const b of sizes.children)b.setAttribute('aria-pressed',String(+b.dataset.switchWidth===w));
      for(const b of directions)b.setAttribute('aria-pressed',String(b.dataset.switchDir===this.fit.dir));
      for(const b of layouts)b.setAttribute('aria-pressed',String(b.dataset.ovenLayout===this.fit.ovenLayout));
      const unavailable=!!option.disabled||!option.next;
      confirm.disabled=unavailable||option.current;
      note.replaceChildren();note.classList.toggle('is-error',unavailable);
      if(option.current)node('strong',note,'','Этот вариант уже установлен');
      if(!unavailable&&!option.current)node('strong',note,'','После изменения · '+dimensions(option.next));
      if(option.disabled)node('span',note,'',option.disabled);
      else if(option.impact)node('span',note,'',option.impact);
      else if(!option.current)node('span',note,'','Положение соседей сохранится.');
      if(!unavailable&&['cargo','geo','sinkGeo'].includes(key)){
        const product=option.next.assistant_carcass?.spec?.kitchenBasket;
        if(product?.article)node('small',note,'',key==='cargo'?
            basketChange(current.kitchenBasket?basketProduct(current.kitchenBasket):null,basketProduct(product)):
            'Артикул '+product.article+(' · GEO X · '+({350:'10 + 18 л',400:'2 × 18 л',450:'2 × 30 л'})[w]));
      }
      if(!unavailable&&key==='oven'){
        const s=option.next.assistant_carcass.spec,p=ovenPlan(s);
        node('small',note,'','Ниша '+(s.workshop.mount?.oven??595)+' мм · '+(p.fixed?'фальшфасад':'шуфляда')+(p.upper?' сверху':' снизу'));
        if(p.fixed&&s.workshop.ovenLayout!=='closed-top')
          node('small',note,'','Для шуфляды нужна высота корпуса от '+p.drawerMinHeight+' мм.');
      }
      if(!unavailable&&key==='dishwasher'&&this.parent)node('small',note,'','Перед заказом проверьте открывание фасада ПММ у бленды.');
      this.position();
      if(!unavailable&&!option.current)this.tryOption(option);
    };
    const compute=()=>{
      if(!this.validSelection())return;
      try{
        const next=moduleSwitchOptions(a,it,{...this.fit,onlyKey:key}).find(o=>o.key===key);
        if(!next)throw Error('Не удалось подобрать комплект.');
        option=next;
      }catch(e){option={key,disabled:e.message};}
      update();
    };
    menu.scrollTop=0;update();
    (drop||sizes.querySelector('[aria-pressed=true]')||sizes.firstElementChild)?.focus({preventScroll:true});
  }
  tryOption(option){
    this.clearPreview();
    if(option.disabled||option.current||!option.next)return;
    this.timer=setTimeout(()=>{
      if(this.menu.hidden||this.id!==owner(this.app.adapter.selected))return;
      this.preview=new SwitchPreview(this.app.scene,this.wrap);
      try{this.preview.show(this.app.adapter.selected,option);}
      catch(error){this.clearPreview();this.app.adapter.status('Предпросмотр недоступен. '+error.message);}
    },110);
  }
  commit(option){
    if(!this.validSelection())return;
    if(option.disabled||option.current){this.close(true);return;}
    const {app}=this,a=app.adapter,old=a.selected;
    if(!old||owner(old)!==this.id||assistantStamp(a)!==this.stamp){
      this.close();a.status('Проект изменился. Откройте меню заново.');return;
    }
    this.close();let next;
    const ok=app.interaction.change(dedicated(old)?'Настройка кухонного модуля':'Смена типа кухонного модуля',()=>{next=applyModuleSwitch(a,old,option);});
    if(!ok||!next)return;
    this.autoPair=null;
    rememberModuleSwitch(a,old,next);
    app.scene.cabinetSelection=next.assistant_carcass?.group_id??null;
    app.scene.hoveredModuleId=null;app.scene.pickedInterior=null;
    app.sync();a.status(option.label+' · '+dimensions(next)+' · Ctrl+Z для отмены');
  }
}
