import {assistantStamp} from './assistant-model.mjs';
import {elevation,rotateXZ} from './furniture-core.mjs';
import {applyModuleSwitch,canSwitchModule,moduleSwitchOptions,rememberModuleSwitch} from './kitchen-switch-model.mjs';
import {KitchenStretchUI} from './kitchen-stretch-ui.mjs';
import {KitchenAxisControls} from './kitchen-axis-controls.mjs';

const owner=it=>it?.assistant_carcass?.group_id??it?.item_id;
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
    dryer:'M8 18H32M8 29H32M11 15L14 10M16 15L19 10M21 15L24 10M26 15L29 10M12 22H18V26H12ZM22 22H28V26H22Z',
    cargo:'M12 6V34M28 6V34M12 16H28M12 28H28M16 10H24',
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
  constructor(scene){this.scene=scene;this.hidden=[];this.temp=[];}
  show(item,option){
    const s=this.scene,id=owner(item);
    const candidates=(option.previewItems??[option.next]).filter(it=>it&&owner(it)===id);
    if(!candidates.length||s.dead||s.preview||s.exportSize)return;
    for(const it of candidates){
      const g=s.factory.build(it);this.temp.push(g);s.factory.position(g,it);
      s.factory.updateAppearance(g,it,'normal');s.root.add(g);
    }
    for(const it of s.adapter.items)if(owner(it)===id){
      const g=s.entries.get(it.item_id)?.group;
      if(g?.visible){this.hidden.push(g);g.visible=false;}
    }
    s.renderer.shadowMap.needsUpdate=true;s.invalidate();
  }
  clear(){
    const s=this.scene;if(s.dead)return;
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
    if(reason==='before-project'||reason==='project')this.app.scene.hoveredModuleId=null;
    if(!this.menu.hidden&&(reason==='before-project'||reason==='project'||
      owner(this.app.adapter.selected)!==this.id||this.stamp!==assistantStamp(this.app.adapter)))this.close();
    this.position();
  }
  bindEditor(form,existing){
    const header=form.dialog.querySelector('header'),item=this.app.adapter.selected;
    let action=header.querySelector('.mf-switch-dialog');
    if(!action)action=button(header,'mf-switch-dialog','+ Тип модуля',null);
    action.hidden=!existing||!canSwitchModule(this.app.adapter,item);if(action.hidden)return;
    const signature=()=>JSON.stringify(form===this.editor?[form.fields,form.fixture]:form.draft),start=signature();
    action.onclick=()=>{
      if(signature()!==start){form.status.textContent='Сначала примените изменения или закройте окно без сохранения.';return;}
      if(owner(item)!==owner(this.app.adapter.selected)){form.status.textContent='Выбор изменился. Откройте шкаф ещё раз.';return;}
      form.dialog.close();this.app.scene.hoveredModuleId=null;this.open(item);
    };
  }
  close(focus=false){
    this.clearPreview();this.id=null;this.options=null;this.stamp=null;
    this.menu.hidden=true;this.menu.replaceChildren();this.plus.setAttribute('aria-expanded','false');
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
    if(it!==this.lastItem){this.lastItem=it;this.possible=!!it&&canSwitchModule(a,it);}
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
    this.plus.hidden=x<15||x>rect.width-15||y<17||y>rect.height-18;
    if(!this.menu.hidden){
      const pad=10,w=this.menu.offsetWidth,h=this.menu.offsetHeight;
      const span=rotateXZ(body.width/2,0,p.rotation||0);
      const edges=[-1,1].map(dir=>s.projectPoint({x:p.x+relative.x+dir*span.x,y:mid,z:p.z+relative.z+dir*span.z}).x-rect.left);
      const right=Math.max(x+40,...edges)+14,left=Math.min(x-40,...edges)-14-w;
      const side=right+w<=rect.width-pad?right:left>=pad?left:
        rect.width-x>=Math.max(x,w+35)?rect.width-w-pad:x>w+35?pad:null;
      const l=side??Math.max(pad,(rect.width-w)/2);
      const top=side===null?(y>rect.height*.5&&y>h+32?y-h-25:rect.height-h-pad):y-h*.49;
      this.menu.style.left=l+'px';this.menu.style.top=Math.max(pad,Math.min(top,rect.height-h-pad))+'px';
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
    try{
      this.options=moduleSwitchOptions(a,a.selected);
      if(!this.options.length){a.status('Для этой модели нет подходящей замены.');return;}
      this.id=owner(it);this.stamp=assistantStamp(a);
      this.menu.hidden=false;this.plus.setAttribute('aria-expanded','true');
      this.renderCards('type');
    }catch(error){this.close();a.status(error.message);}
  }
  renderCards(tab){
    this.clearPreview();
    const {app,menu}=this,it=app.adapter.selected;
    menu.replaceChildren();
    const head=node('header',menu,'mf-switch-header');
    const caption=node('div',head);
    node('strong',caption,'',tab==='type'?'Тип модуля':'Наполнение');
    const sizeLabel=it.assistant_carcass?'Корпус · ':it.module_type==='base_cabinet'?'Без столешницы · ':'';
    node('small',caption,'',sizeLabel+dimensions(it)+' · Ш × В × Г');
    const close=button(head,'mf-switch-close','×',()=>this.close(true));close.setAttribute('aria-label','Закрыть выбор типа');
    const tabs=node('div',menu,'mf-switch-tabs');
    for(const [key,text] of [['fill','Наполнение'],['type','Тип модуля']]){
      const b=button(tabs,'',text,()=>this.renderCards(key));
      b.setAttribute('aria-pressed',String(tab===key));b.dataset.switchTab=key;
    }
    const list=node('div',menu,'mf-switch-options');
    if(tab==='type'){
      for(const opt of this.options){
        const b=button(list,'mf-switch-option','',()=>this.commit(opt));
        b.dataset.switchKey=opt.key;b.disabled=Boolean(opt.disabled);b.setAttribute('aria-pressed',String(!!opt.current));
        b.append(icon(opt.key,opt.sharedC));const label=node('span',b);
        node('strong',label,'',opt.label);node('small',label,'',opt.disabled||opt.detail);
        if(opt.current)node('b',b,'','✓');
        b.onpointerenter=e=>{if(e.pointerType==='mouse')this.tryOption(opt);};
        b.onfocus=()=>{if(b.matches(':focus-visible'))this.tryOption(opt);};
      }
      list.onpointerleave=()=>this.clearPreview();
      list.onfocusout=()=>this.clearPreview();
      node('p',menu,'mf-switch-hint','Размеры и положение сохранятся. Отмена — Ctrl+Z.');
    }else{
      const group=it.assistant_carcass?.spec?.kitchenModel;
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
  tryOption(option){
    this.clearPreview();
    if(option.disabled||option.current||!option.next)return;
    this.timer=setTimeout(()=>{
      if(this.menu.hidden||this.id!==owner(this.app.adapter.selected))return;
      this.preview=new SwitchPreview(this.app.scene);
      try{this.preview.show(this.app.adapter.selected,option);}
      catch(error){this.clearPreview();this.app.adapter.status('Предпросмотр недоступен. '+error.message);}
    },110);
  }
  commit(option){
    if(option.disabled||option.current){this.close(true);return;}
    const {app}=this,a=app.adapter,old=a.selected;
    if(!old||owner(old)!==this.id||assistantStamp(a)!==this.stamp){
      this.close();a.status('Проект изменился. Откройте меню заново.');return;
    }
    this.close();let next;
    const ok=app.interaction.change('Смена типа кухонного модуля',()=>{next=applyModuleSwitch(a,old,option);});
    if(!ok||!next)return;
    rememberModuleSwitch(a,old,next);
    app.scene.cabinetSelection=next.assistant_carcass?.group_id??null;
    app.scene.hoveredModuleId=null;app.scene.pickedInterior=null;
    app.sync();a.status(option.label+' · '+dimensions(next)+' · Ctrl+Z для отмены');
  }
}
