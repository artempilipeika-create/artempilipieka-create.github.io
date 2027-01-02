import {lightPanel} from './forest-light.mjs';
import {ModusUI} from './modus-ui.mjs';
import {PlannerWorkspace} from './workspace.mjs?v=20261220-interior-modus';
import {StateAdapter} from './state-adapter.mjs?v=20261211-corner-plinth';
import {History} from './history.mjs?v=20261212-assist';
import {projectHistory} from './history-ui.mjs';
import {Interaction} from './interaction.mjs?v=20261213-dryer-fit';
import {FallbackPlan} from './fallback.mjs?v=20261213-feet-50';
import {placementError,elevation,tier,kitchenSettings,dimensionPatch,rotateXZ,doorFamily,doorVariant,cornerVariantInfo,cornerVariant,tallVariantInfo,tallVariant,tallUpperShelves} from './furniture-core.mjs';
const get=id=>document.getElementById(id);
const make=(tag,id,text)=>{const el=document.createElement(tag);if(id)el.id=id;if(text!==undefined)el.textContent=text;return el;};
const button=(id,text,title)=>{const b=make('button',id,text);b.type='button';b.className='secondary';if(title){b.title=title;b.setAttribute('aria-label',title);}return b;};
const select=(id,label,choices)=>{const s=make('select',id);s.setAttribute('aria-label',label);for(const [value,text]of choices){const o=make('option',null,text);o.value=value;s.append(o);}return s;};
function waitReady(){return new Promise((resolve,reject)=>{
  const ready=()=>window.MF_PLANNER_BRIDGE&&(document.body?.dataset.appReady==='true'||document.body?.dataset.ready==='true');
  if(ready()){resolve();return;}
  const observer=new MutationObserver(()=>{if(ready()){observer.disconnect();clearTimeout(timer);resolve();}});
  observer.observe(document.documentElement,{attributes:true,subtree:true});
  const timer=setTimeout(()=>{observer.disconnect();reject(new Error('Не удалось дождаться загрузки проекта. Проверьте вход в кабинет.'));},30000);
});}

import {WardrobeEstimateUI} from './wardrobe-estimate-ui.mjs?v=20261212-assist';
import {RoomPricingUI} from './room-pricing-ui.mjs?v=20261211-material-prices';
import {RoomSetup} from './room-setup.mjs?v=20261212-smart-wall';
import {EquipmentControls} from './equipment-controls.mjs';
import {CountertopUI} from './countertop-ui.mjs?v=20261025-lively-cards';
import {WorktopFixtureUI} from './worktop-fixture-ui.mjs?v=20261210-stage23-catalogue';
import {MaterialAppearanceUI} from './material-appearance-ui.mjs';
import {WallFinishUI} from './wall-finish-ui.mjs?v=20261025-lively-cards';
import {PresentationUI} from './presentation-ui.mjs?v=20261209-compact-tools';
import {ExecutionUI} from './execution-ui.mjs';
import {changeModuleView} from './module-view.mjs';
import {FinishCatalogue} from './finish-catalogue.mjs';
import {AccessoryUI} from './accessory-ui.mjs?v=20261211-native-plinth';
import {MobilityUI} from './mobility-ui.mjs';
import {applyChanges} from './mobility.mjs';
import {roomError,ROOM_APPLIANCES} from './room-plan.mjs';
import {ProjectSafety} from './project-safety.mjs?v=20261212-assist';
import {SceneDimensions} from './dimensions.mjs';
import {BlanksUI} from './blanks-ui.mjs?v=20261212-corner-foot';
import {CabinetControls} from './cabinet-controls.mjs?v=20261211-stage3-executions';
import {KitchenLauncher} from './kitchen-launcher.mjs';
import {KitchenTrimUI} from './kitchen-trim-ui.mjs?v=20261209-kitchen-sizing';
import {AssistantUI} from './assistant-ui.mjs?v=20261220-studio';
import {ReadySolutionsUI} from './ready-solutions-ui.mjs?v=20261211-stage3-executions';
import {QuickEstimate} from './quick-estimate.mjs?v=20261212-smart-wall';
import {VoiceKitchen} from './voice-kitchen-ui.mjs?v=20261212-voice';
import {ProjectSalesUI} from './project-sales-ui.mjs?v=20261211-material-prices';

class PlannerApplication {
  constructor(){this.version='1.0.0';this.ready=false;this.options={enabled:true,alignment:'front',wallOffset:0,autoRotate:true,allowElevation:false};}
  async init(){
    if(this.ready)return this;await waitReady();
    this.bridge=window.MF_PLANNER_BRIDGE;this.adapter=new StateAdapter(this.bridge);this.history=new History(this.adapter);
    this.uiAbort=new AbortController();this.buildToolbar();this.workspace=new PlannerWorkspace(this);this.bindInspector();this.bindBrief();this.roomPricing=new RoomPricingUI(this);this.estimate=new WardrobeEstimateUI(this);
    this.countertops=new CountertopUI(this);this.worktopFixtures=new WorktopFixtureUI(this);this.accessories=new AccessoryUI(this);
    this.wallFinishes=new WallFinishUI(this);this.finishCatalogue=new FinishCatalogue(this);this.mobility=new MobilityUI(this);this.materialAppearance=new MaterialAppearanceUI(this);
    this.equipment=new EquipmentControls(this);
    await this.startRenderer();
    this.presentation=new PresentationUI(this);this.lightPanel=lightPanel(this);this.executions=new ExecutionUI(this);
    this.dimensions=new SceneDimensions(this);
    this.partRegister=new PartRegister(this);
    this.roomSetup=new RoomSetup(this);
    this.modus=new ModusUI(this);this.blanks=new BlanksUI(this);this.cabinets=new CabinetControls(this);this.kitchenTrims=new KitchenTrimUI(this);
    this.previousCount=this.adapter.items.length;
    this.unsubscribe=this.bridge.subscribe(reason=>{
      if(reason==='before-project'){
        this.partRegister.reset();
        if(this.equipment)this.equipment.clear();
        this.kitchenTrims?.dialog.close();
        this.interaction?.cancel();
        if(get('material-scope'))get('material-scope').value='module';
        if(this.scene)this.scene.selectionScope='module';this.scene?.clearSelection?.();
        this.adapter.select(null);return;
      }
      if(reason==='project'){this.interaction?.cancel();this.history.reset();this.scene?.resetProject?.();this.sync();this.setView(this.adapter.state.view_mode==='2d'?'top':'3d');this.roomSetup.projectChanged();return;}
      this.sync();
    });
    this.history.onChange=()=>{get('planner-undo').disabled=!this.history.undoStack.length;get('planner-redo').disabled=!this.history.redoStack.length;};
    this.history.onChange();this.sync();this.scene.fit(this.adapter.items.length?'kitchen':'room');
    this.ready=true;document.body.dataset.ready='true';document.body.dataset.plannerReady='true';
    this.adapter.status(this.scene.isFallback?'Резервный 2D-план. Проект доступен без перезагрузки.':'Сцена готова. Добавьте модуль из каталога или выберите шкаф.');
    this.roomSetup.projectChanged();
    this.safety=new ProjectSafety(this);await this.safety.start();
    this.assistant=new AssistantUI(this);this.aiKitchen=new KitchenLauncher(this);this.readySolutions=new ReadySolutionsUI(this);
    this.quickEstimate=new QuickEstimate(this);this.quickEstimate.sync();
    this.voiceKitchen=new VoiceKitchen(this);
    this.projectSales=new ProjectSalesUI(this);this.projectSales.sync();
    this.workspace.installToolbarMenus();
    // Load the navigation only after the account, workspace and project controls exist.
    try{
      const {installStudioMenu}=await import('./studio-menu.mjs');
      if(!this.uiAbort.signal.aborted)this.disposeStudioMenu=installStudioMenu(this);
    }catch(error){console.warn('Studio menu',error);}
    await this.quickEstimate.openHomepageDraft();
    const params=new URLSearchParams(location.search);
    const product=params.get('product');
    const created=params.get('start')==='desk'&&params.get('project')===this.bridge.projectMeta()?.project_id;
    if(created)window.history.replaceState(window.history.state,'',location.pathname+'?project='+encodeURIComponent(params.get('project')));
    if((created||!params.has('project'))&&!params.has('quick')&&['kitchen','wardrobe','coupe','dressing'].includes(product)){
      const launch=()=>{
        if(this.uiAbort.signal.aborted||(created?this.bridge.projectMeta()?.project_id!==params.get('project'):this.bridge.projectMeta()?.project_id)||!this.adapter.room.setup_complete||
           document.querySelector('dialog[open]')||this.adapter.items.length)return;
        if(product==='kitchen')get('kitchen-row-open')?.click();
        if(product==='wardrobe'||product==='coupe')this.assistant.open('create','wardrobe',product==='coupe'?'ms161':null);
        if(product==='dressing')this.modus.pa02.open(null);
      };
      if(this.roomSetup.dialog.open)this.roomSetup.dialog.addEventListener('close',launch,{once:true,signal:this.uiAbort.signal});
      else launch();
    }
    return this;
  }
  listen(el,event,fn,capture=false){el?.addEventListener(event,fn,{capture,signal:this.uiAbort.signal});}
  buildToolbar(){
    document.body.classList.add('mf-webgl');
    const bar=document.querySelector('.mf3d-stagebar');
    get('mode-2d').textContent='Сверху';get('reset-view').textContent='Общий вид';
    const front=button('planner-front','Спереди','Фронтальный вид');get('mode-3d').parentElement.append(front);
    const room=button('planner-fit-room','Комната','Длина, глубина и высота помещения');get('reset-view').after(room);
    const tools=make('div','planner-tools');
    tools.append(button('planner-undo','↶','Отменить · Ctrl+Z'),button('planner-redo','↷','Повторить · Ctrl+Shift+Z'));
    const log=button('planner-history','История','Показать шаги и перейти к выбранному состоянию');
    log.onclick=()=>projectHistory(this);tools.append(log);
    const layer=select('planner-layer','Показать ярус',[['all','Все модули'],['base','Нижние'],['wall','Верхние'],['tall','Пеналы'],['other','Прочее']]);tools.append(layer);
    const snap=button('planner-snap','Привязки','Включить или выключить привязки');snap.setAttribute('aria-pressed','true');tools.append(snap);
    const more=make('details','planner-placement-options'),summary=make('summary',null,'Вид и расстановка');more.append(summary);
    const panel=make('div',null);panel.className='planner-options-panel';
    const alignLabel=make('label',null,'Выравнивание');alignLabel.append(select('planner-alignment','База выравнивания',[['front','По фасадам'],['back','По задней стенке']]));panel.append(alignLabel);
    const wallLabel=make('label',null,'Отступ от стены, мм'),offset=make('input','planner-wall-offset');offset.type='number';offset.min='0';offset.max='300';offset.value='0';wallLabel.append(offset);panel.append(wallLabel);
    const rotateLabel=make('label',null,'Разворот к стене'),auto=make('input','planner-auto-rotate');auto.type='checkbox';auto.checked=true;rotateLabel.prepend(auto);panel.append(rotateLabel);more.append(panel);tools.append(more);
    const client=button('planner-client','Просмотр','Скрыть параметры и показать кухню клиенту');client.setAttribute('aria-pressed','false');tools.append(client);bar.after(tools);
    const wrap=document.querySelector('.mf3d-canvas-wrap');
    const dimension=make('div','planner-dimension');dimension.hidden=true;wrap.append(dimension);
    const feedback=make('div','planner-feedback');feedback.hidden=true;feedback.setAttribute('role','status');wrap.append(feedback);
    const empty=get('studio-empty-scene');empty.querySelector('h2').textContent='Начните с первого модуля';empty.querySelector('p').textContent='Выберите шкаф в каталоге слева. Его размеры и материалы доступны справа.';
    const note=make('p','planner-elevation-note');note.className='studio-hint';get('studio-position-note').after(note);
    const nav=make('nav','planner-mobile-nav');nav.setAttribute('aria-label','Панели конструктора');
    for(const [id,text]of [['catalog','Каталог'],['items','В проекте'],['inspector','Параметры']])nav.append(button('planner-mobile-'+id,text));document.querySelector('.mf3d-stage').append(nav);
    get('mode-2d').onclick=()=>this.setView('top');get('mode-3d').onclick=()=>this.setView('3d');front.onclick=()=>this.setView('front');
    get('reset-view').onclick=()=>this.scene.fit('kitchen');room.onclick=()=>this.scene.fit('room');
    get('studio-focus').onclick=()=>{if(this.adapter.selected){this.ensureSelectedVisible();this.scene.fit('selected');}};
    get('studio-zoom-in').onclick=()=>this.scene.zoom(1);get('studio-zoom-out').onclick=()=>this.scene.zoom(-1);
    get('planner-undo').onclick=()=>{this.interaction.cancel();this.history.undo();};get('planner-redo').onclick=()=>{this.interaction.cancel();this.history.redo();};
    layer.onchange=()=>{this.interaction.cancel();this.scene.setLayer(layer.value);};
    snap.onclick=()=>{this.options.enabled=!this.options.enabled;snap.setAttribute('aria-pressed',String(this.options.enabled));};
    get('planner-alignment').onchange=e=>{this.options.alignment=e.target.value;};
    offset.onchange=()=>{this.options.wallOffset=Math.max(0,Math.min(300,Number(offset.value)||0));offset.value=String(this.options.wallOffset);};
    auto.onchange=()=>{this.options.autoRotate=auto.checked;};
    client.onclick=()=>{this.interaction.cancel();const on=document.body.classList.toggle('planner-client');client.setAttribute('aria-pressed',String(on));client.textContent=on?'Редактировать':'Просмотр';this.scene.highlight();this.scene.hover(null);requestAnimationFrame(()=>{this.scene.resize();this.scene.fit('kitchen');});};
    const openPanel=which=>{
      const isInspector=which==='inspector',cls=isInspector?'studio-inspector-open':'studio-library-open';
      const already=document.body.classList.contains(cls)&&(isInspector||get('tab-'+which)?.getAttribute('aria-selected')==='true');
      document.body.classList.remove('studio-library-open','studio-inspector-open');
      if(!already){document.body.classList.add(cls);if(!isInspector)window.MF3D_STUDIO.showPane(which);}
      get('studio-toggle-library').setAttribute('aria-expanded',String(document.body.classList.contains('studio-library-open')));
      get('studio-toggle-inspector').setAttribute('aria-expanded',String(document.body.classList.contains('studio-inspector-open')));
    };
    for(const which of ['catalog','items','inspector'])get('planner-mobile-'+which).onclick=()=>openPanel(which);
    this.listen(document,'mf:planner-focus',e=>{this.adapter.select(e.detail);this.ensureSelectedVisible();this.scene.fit('selected');});
    const help=get('studio-help-dialog');const text=make('p',null,'Новая сцена: тяните шкаф мышью или перетащите карточку из каталога. Фон вращает камеру; правая кнопка сдвигает вид; колесо меняет масштаб. Ctrl+Z отменяет действие, Escape отменяет перенос. На телефоне карточка добавляется нажатием. Спереди высота остаётся по совместимому правилу проекта.');help.insertBefore(text,help.lastElementChild);
  }
  bindInspector(){
    this.listen(get('base-options-controls'),'click',e=>{
      const b=e.target.closest('[data-base-option]'),it=this.adapter.selected,G=globalThis.MF_GOLA;
      if(!b||b.disabled||!G.baseInfo(it)||b.getAttribute('aria-pressed')==='true')return;
      this.interaction.change('Исполнение нижнего шкафа',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignKitchenChange(it,G.select(it,{[b.dataset.baseOption]:b.dataset.baseValue},this.bridge.catalogue.bazisModules));
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Исполнение нижнего шкафа изменено');
      });this.bridge.refresh();
    });
    this.listen(get('wall-special-controls'),'click',e=>{const b=e.target.closest('[data-wall-special-option]'),it=this.adapter.selected,U=globalThis.MF_WALL_SPECIAL;if(!b||b.disabled||!U.info(it)||b.getAttribute('aria-pressed')==='true')return;this.interaction.change('Исполнение верхнего модуля',()=>{const next=U.select(it,{[b.dataset.wallSpecialOption]:b.dataset.wallSpecialValue},this.bridge.catalogue.bazisModules);this.interaction.replaceConnectedVariant(it,next);});this.bridge.refresh();});
    this.listen(get('modern-cabinet-controls'),'click',e=>{const b=e.target.closest('[data-modern-option]'),it=this.adapter.selected,U=globalThis.MF_MODERN_CABINETS;if(!b||b.disabled||!U.info(it)||b.getAttribute('aria-pressed')==='true')return;this.interaction.change('Исполнение корпуса',()=>{const next=U.select(it,{[b.dataset.modernOption]:b.dataset.modernValue},this.bridge.catalogue.bazisModules);this.interaction.replaceConnectedVariant(it,next);});this.bridge.refresh();});
    this.listen(get('upper-options-controls'),'click',e=>{
      const b=e.target.closest('[data-upper-option]'),it=this.adapter.selected,U=globalThis.MF_UPPERS;
      if(!b||b.disabled||!U.info(it))return;
      const target=U.available(U.info(it),{[b.dataset.upperOption]:b.dataset.upperValue});
      if(b.getAttribute('aria-pressed')==='true'&&target?.id===it.bazis_id)return;
      this.interaction.change('Исполнение верхнего шкафа',()=>{
        const next=U.select(it,{[b.dataset.upperOption]:b.dataset.upperValue},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Исполнение верхнего шкафа изменено');
      });this.bridge.refresh();
    });
    this.listen(get('open-tall-controls'),'click',e=>{
      const b=e.target.closest('[data-open-tall-option]'),it=this.adapter.selected,O=globalThis.MF_OPEN_TALL;if(!b||!O.info(it)||b.getAttribute('aria-pressed')==='true')return;
      const key=b.dataset.openTallOption;
      this.interaction.change('Исполнение открытого пенала',()=>{
        const next=O.select(it,{[key]:b.dataset.openTallValue},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);this.adapter.replace(next);
      });this.bridge.refresh();
    });
    for(const [id,delta]of [['open-tall-shelf-minus',-1],['open-tall-shelf-plus',1]])this.listen(get(id),'click',()=>{
      const it=this.adapter.selected,O=globalThis.MF_OPEN_TALL;if(!O.info(it))return;
      this.interaction.modify({upper_shelf_count:Math.max(1,Math.min(8,O.shelves(it).length+delta))},'Полки открытого пенала');this.bridge.refresh();
    });
    this.listen(get('open-tall-shelf-reset'),'click',()=>{
      if(!globalThis.MF_OPEN_TALL.info(this.adapter.selected))return;
      this.interaction.modify({upper_shelf_count:null},'Исходная полка открытого пенала');this.bridge.refresh();
    });
    this.listen(get('cargo-controls'),'change' ,e=>{
      const field=e.target.dataset.cargoOption,it=this.adapter.selected,C=globalThis.MF_CARGO;
      if(!field||!C.info(it))return;
      if(field==='width'){this.interaction.modify({width:Number(e.target.value)},'Ширина карго');this.bridge.refresh();return;}
      this.interaction.change('Исполнение карго',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignKitchenChange(it,C.select(it,{[field]:field==='width'?Number(e.target.value):e.target.value},this.bridge.catalogue.bazisModules));
        const error=this.adapter.validate(next);if(error)throw new Error(error);this.adapter.replace(next);
      });this.bridge.refresh();
    });
    this.listen(get('pullout-dryer-controls'),'change',e=>{
      const field=e.target.dataset.dryerOption,it=this.adapter.selected,D=globalThis.MF_PULLOUT_DRYERS;
      if(!field||!D.info(it))return;
      this.interaction.change('Исполнение выдвижной сушки',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignKitchenChange(it,D.select(it,{[field]:field==='width'?Number(e.target.value):e.target.value},this.bridge.catalogue.bazisModules));
        const error=this.adapter.validate(next);if(error)throw new Error(error);this.adapter.replace(next);
      });this.bridge.refresh();
    });
    this.listen(get('tall-align-top'),'click',()=>{
      const it=this.adapter.selected,target=this.adapter.items.find(x=>x.item_id===get('tall-align-target').value);
      if(!globalThis.MF_FURNITURE_CORE.isTallModule(it)||!target)return;
      this.interaction.change('Вровень с верхними',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignTallTop(it,target,this.adapter.room),error=this.adapter.validate(next);
        if(error)throw new Error(error);this.adapter.replace(next);
      });this.bridge.refresh();
    });
    this.listen(get('tall-align-front'),'click',()=>{
      const it=this.adapter.selected,target=this.adapter.items.find(x=>x.item_id===get('tall-front-target').value);
      if(!globalThis.MF_FURNITURE_CORE.isTallModule(it)||!target)return;
      this.interaction.change('Пенал от стены до линии фасадов',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignTallFront(it,target,this.adapter.room),error=this.adapter.validate(next);
        if(error)throw new Error(error);this.adapter.replace(next);
      });this.bridge.refresh();
    });
    for(const id of ['tall-align-target','tall-front-target'])this.listen(get(id),'change',()=>this.bridge.refresh());
    this.listen(get('drawer-options-controls'),'click',e=>{
      const b=e.target.closest('[data-drawer-option]'),it=this.adapter.selected,D=globalThis.MF_DRAWERS;
      if(!b||b.disabled||!D.familyInfo(it)||b.getAttribute('aria-pressed')==='true')return;
      this.interaction.change('Исполнение ящиков',()=>{
        const next=globalThis.MF_FURNITURE_CORE.alignKitchenChange(it,D.select(it,{[b.dataset.drawerOption]:b.dataset.drawerValue},this.bridge.catalogue.bazisModules));
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        const reset=Object.keys(it.part_materials||{}).length>Object.keys(next.part_materials||{}).length;
        this.adapter.replace(next);this.adapter.status('Исполнение ящиков изменено'+(reset?'. Материал деталей другой толщины выберите заново.':''));
      });this.bridge.refresh();
    });
    const V=globalThis.MF_VITRINE;
    this.listen(get('vitrine-light-system'),'change',e=>{
      const it=this.adapter.selected;if(!V.info(it))return;
      this.interaction.change('Подсветка витрины',()=>{
        const next=V.select(it,{light_system:e.target.value},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Подсветка и фрезеровка изменены');
      });this.bridge.refresh();
    });
    this.listen(get('vitrine-options-controls'),'click',e=>{
      const b=e.target.closest('[data-vitrine-option]'),it=this.adapter.selected;
      if(!b||!V.info(it))return;
      this.interaction.change('Исполнение витрины',()=>{
        const next=V.select(it,{[b.dataset.vitrineOption]:b.dataset.vitrineValue},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Исполнение витрины изменено');
      });this.bridge.refresh();
    });
    for(const [id,delta]of [['vitrine-shelf-minus',-1],['vitrine-shelf-plus',1]])this.listen(get(id),'click',()=>{
      const it=this.adapter.selected;if(!V.info(it))return;
      const n=V.shelves(it).length+delta;if(n<0||n>8)return;
      this.interaction.modify({glass_shelf_count:n},'Стеклянные полки');this.bridge.refresh();
    });
    this.listen(get('vitrine-shelf-reset'),'click',()=>{
      if(!V.info(this.adapter.selected))return;
      this.interaction.modify({glass_shelf_count:null},'Исходная стеклянная полка');this.bridge.refresh();
    });
    this.listen(document,'mf:appliance-choice',()=>{
      this.workspace.panel('right',true);
      get('tall-options-controls').scrollIntoView({block:'start'});
    });
    const showTallShelves=()=>changeModuleView(this,'inside');
    for(const [id,delta]of [['tall-shelf-minus',-1],['tall-shelf-plus',1]])this.listen(get(id),'click',()=>{
      const it=this.adapter.selected;if(!tallVariantInfo(it))return;
      const count=tallUpperShelves(it).length+delta;if(count<0||count>8)return;
      this.interaction.modify({upper_shelf_count:count},'Количество верхних полок');
      this.bridge.refresh();showTallShelves();
    });
    this.listen(get('tall-shelf-reset'),'click',()=>{
      const it=this.adapter.selected;if(!tallVariantInfo(it))return;
      this.interaction.modify({upper_shelf_count:null},'Исходные верхние полки');this.bridge.refresh();showTallShelves();
    });
    this.listen(get('tall-shelf-show'),'click',showTallShelves);
    this.listen(get('appliance-tall-height'),'change',e=>{this.interaction.modify({height:Number(e.target.value)},'Высота пенала');this.bridge.refresh();});

    this.listen(get('tall-options-controls'),'click',e=>{
      const b=e.target.closest('[data-tall-option]'),it=this.adapter.selected,current=tallVariantInfo(it);
      if(!b||!current)return;
      const key=b.dataset.tallOption,value=key==='row_height'?Number(b.dataset.tallValue):b.dataset.tallValue;
      if(current[key]===value)return;
      this.interaction.change('Исполнение пенала',()=>{
        const next=tallVariant(it,{[key]:value},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Исполнение пенала изменено');
      });
      this.bridge.refresh();
    });
    this.listen(get('corner-options-controls'),'click',e=>{
      const b=e.target.closest('[data-corner-option]'),it=this.adapter.selected,current=cornerVariantInfo(it);
      if(!b||!current)return;
      const key=b.dataset.cornerOption,value=key==='door_count'?Number(b.dataset.cornerValue):b.dataset.cornerValue;
      if(current[key]===value)return;
      this.interaction.change('Вариант углового шкафа',()=>{
        const next=cornerVariant(it,{[key]:value},this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);this.adapter.status('Вариант углового шкафа изменён');
      });
      this.bridge.refresh();
    });
    this.listen(get('door-opening-controls'),'click',e=>{
      const button=e.target.closest('[data-door-side]'),it=this.adapter.selected;
      if(!button||!it)return;
      const family=doorFamily(it),side=button.dataset.doorSide;
      if(!family||family[side]===it.bazis_id)return;
      this.interaction.change('Открывание двери',()=>{
        const next=doorVariant(it,side,this.bridge.catalogue.bazisModules);
        const error=this.adapter.validate(next);if(error)throw new Error(error);
        this.adapter.replace(next);
        this.adapter.status('Открывание: '+(side==='left'?'левое':'правое'));
      });
      this.bridge.refresh();
    });
    for(const [id,key]of [['width','width'],['height','height'],['depth','depth'],['pos-x','x'],['pos-z','z'],['body-height','body_height'],['base-height','base_height'],['worktop-thickness','worktop_thickness']]){
      const input=get(id);input.oninput=null;input.onchange=null;
      this.listen(input,'change',()=>{if(!this.interaction)return;const value=Number(input.value);this.interaction.modify({[key]:value},['x','z'].includes(key)?'Точное положение':'Изменение размера');this.bridge.refresh();});
    }
    for(const [id,key]of [['rotation','rotation'],['layout','layout'],['drawers','drawers'],['base','base'],['handles','handles']]){
      const input=get(id);input.onchange=null;
      this.listen(input,'change',()=>{this.interaction.modify({[key]:['rotation','drawers'].includes(key)?Number(input.value):input.value},id==='rotation'?'Поворот':'Компоновка');this.bridge.refresh();});
    }
    get('studio-item-name').onchange=()=>{const name=get('studio-item-name').value.trim().slice(0,160),it=this.adapter.selected;if(name&&it)this.interaction.change('Название модуля',()=>this.adapter.replace({...it,name}));else this.bridge.refresh();};
    get('duplicate-item').onclick=()=>this.interaction?.duplicate();get('remove-item').onclick=()=>this.interaction?.remove();get('studio-rotate').onclick=()=>this.interaction?.rotate();
    document.querySelectorAll('[data-nudge]').forEach(b=>b.onclick=()=>{const n=Number(get('studio-nudge-step').value)||10;const moves={left:[-n,0],right:[n,0],back:[0,-n],front:[0,n]};this.interaction?.nudge(...moves[b.dataset.nudge]);});
    this.listen(get('quick-widths'),'click',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();e.stopImmediatePropagation();this.interaction?.modify({width:Number(b.textContent)},'Изменение ширины');this.bridge.refresh();},true);
    for(const id of ['body-results','front-results','plinth-results','countertop-results']){
      // Trusted clicks can flush microtasks between capture and target handlers.
      // Snapshot before the selector mutates the item; commit on the same event's bubble.
      this.listen(get(id),'click',e=>{if(e.target.closest('button'))this.history.begin('Материал');},true);
      this.listen(get(id),'click',e=>{if(e.target.closest('button'))this.history.commit();});
    }
    this.listen(get('material-scope'),'change',()=>{
      const scope=get('material-scope').value;this.scene.cabinetSelection=null;this.scene.selectionScope=scope;this.scene.sync();this.scene.invalidate();
      const count=scope==='module'?(this.adapter.selected?1:0):this.adapter.items.filter(it=>globalThis.MF_FURNITURE_CORE.scopeMatches(it,scope)).length;
      const label={module:'модуль',kitchen:'вся кухня',lower:'низ',upper:'верх'}[scope]||scope;
      this.adapter.status('Выделение: '+label+(scope==='module'?'':' · '+count+' модулей'));
    });
    for(const [id,key]of [['leg-height','legHeightMm'],['rear-service-gap','rearServiceGapMm'],['countertop-depth','countertopDepthMm'],['countertop-thickness','countertopThicknessMm']])this.listen(get(id),'change',()=>{
      const value=Number(get(id).value),scope=get('material-scope').value,
        targets=['kitchen','lower'].includes(scope)?this.adapter.items.filter(it=>kitchenSettings(it)):[this.adapter.selected].filter(Boolean);
      this.interaction.change('Параметры кухонного ряда',()=>{
        const editable=key==='legHeightMm'?targets.filter(it=>!this.adapter.template(it)?.production?.dishwasher):targets;
        const changed=editable.map(source=>{
          const it=dimensionPatch(source,{[key]:value});
          if(key==='rearServiceGapMm'&&!globalThis.MF_FURNITURE_CORE.golaCountertop(source)){const n=rotateXZ(0,1,it.rotation||0),delta=kitchenSettings(it).rearServiceGapMm-kitchenSettings(source).rearServiceGapMm;it.x+=n.x*delta;it.z+=n.z*delta;}
          return it;
        });
        if(changed.length)applyChanges(this.adapter,changed);
      });this.bridge.refresh();
    });
    const shelfEnabled=get('shelf-enabled'),shelfPosition=get('shelf-position'),toggleDoors=get('toggle-doors');
    this.listen(get('module-display'),'change',()=>{this.scene?.setDisplayMode?.(get('module-display').value);this.executions?.sync();});
    this.listen(shelfEnabled,'change',()=>{
      const it=this.adapter.selected;if(!it?.shelves?.length)return;
      const shelves=structuredClone(it.shelves);shelves[0].enabled=shelfEnabled.checked;
      this.interaction.modify({shelves},'Полка');this.bridge.refresh();
    });
    this.listen(shelfPosition,'change',()=>{
      const it=this.adapter.selected;if(!it?.shelves?.length)return;
      const shelves=structuredClone(it.shelves);shelves[0].offset_mm=Math.round(Number(shelfPosition.value));
      this.interaction.modify({shelves},'Положение полки');this.bridge.refresh();
    });
    this.listen(toggleDoors,'click',()=>{
      const it=this.adapter.selected;if(!it)return;
      changeModuleView(this,it.doors_open?'outside':'open');
    });
    for(const [id,key,min,max]of [['room-width','width',1500,12000],['room-depth','depth',1500,12000],['room-height','height',2000,5000]]){
      const input=get(id);input.oninput=null;
      input.onchange=()=>{const value=Number(input.value),room={...this.adapter.room,[key]:value};this.interaction.change('Размеры помещения',()=>{
        if(!Number.isInteger(value)||value<min||value>max)throw new Error('Допустимый размер помещения: '+min+'–'+max+' мм');
        const error=roomError(room,false);if(error)throw new Error(error);
        const outside=this.adapter.items.find(it=>placementError(it,[],room));if(outside)throw new Error('Новый размер не вмещает модуль: '+outside.name);
        Object.assign(this.adapter.room,room);this.bridge.refresh();
      });input.value=String(this.adapter.room[key]);};
    }
    this.listen(get('project-name'),'focus',()=>this.history.begin('Название проекта'));
    this.listen(get('project-name'),'change',()=>this.history.commit());
  }
  bindBrief(){
    const brief=globalThis.MF_PRODUCTION_NOTES;
    const notesInput=get('item-production-note'),tech=get('appliance-brief-controls');
    this.listen(notesInput,'change',()=>{
      const it=this.adapter.selected;
      if(!it||notesInput.value===(it.production_note||''))return;
      this.interaction.modify({production_note:notesInput.value},'Заметка по модулю');
      this.bridge.refresh();
    });
    this.listen(tech,'change',event=>{
      const target=event.target,it=this.adapter.selected;
      if(!it||!brief?.family(it))return;
      const details=structuredClone(it.appliance_details||{});
      if(target.id==='appliance-remarks'){
        details.remarks=target.value;
      }else{
        const kind=target.dataset.applianceKind,field=target.dataset.applianceField;
        if(!['oven','microwave'].includes(kind)||!['mode','manufacturer','model','article','documentation_url'].includes(field))return;
        details[kind]={mode:'standard',manufacturer:'',model:'',article:'',documentation_url:'',...(details[kind]||{})};
        details[kind][field]=target.value;
      }
      this.interaction.modify({appliance_details:details},'Данные встроенной техники');
      this.bridge.refresh();
    });
    const dialog=get('production-brief-dialog'),input=get('production-brief-text'),
      preview=get('production-brief-summary'),continueButton=get('production-brief-to-order'),
      errorBox=get('production-brief-error');
    const render=()=>{
      const scene={...this.adapter.state,production_note:input.value};
      const text=brief?.userProjectText(scene)||'';
      preview.textContent=text;preview.hidden=!text;
      const heading=get('production-brief-summary-title');if(heading)heading.hidden=!text;
    };
    const commit=()=>{
      if(!this.adapter.state||input.value===(this.adapter.state.production_note||''))return;
      this.history.run('Общие указания к заказу',()=>{
        this.adapter.state.production_note=input.value;
        this.bridge.refresh();
      });
    };
    const checks=document.createElement('button');
    checks.type='button';checks.className='assist-tech secondary';checks.hidden=true;
    errorBox.before(checks);
    this.listen(checks,'click',()=>{commit();dialog.close();this.safety.showChecks();});
    const show=handoff=>{
      if(!this.adapter.state)return;
      input.value=this.adapter.state.production_note||'';
      continueButton.hidden=!handoff;
      const kitDraft=this.adapter.state.items.some(it=>it.module_type==='blank');
      const client=document.body.dataset.constructorAudience==='client';
      continueButton.textContent=client?'Перейти к проекту в кабинете':
        kitDraft?'Создать черновик с комплектацией':'Подтвердить и перейти в заказ';
      const hint=get('production-brief-hardware-hint');
      if(hint)hint.hidden=!handoff||!kitDraft||client;
      checks.hidden=client||!handoff||!this.safety;
      if(!checks.hidden){
        checks.textContent='Проверка технолога';
        try{
          const counts=this.safety.report().counts;
          checks.textContent+=' · исправить '+counts.error+' · проверить '+counts.warning+' · уточнить '+counts.info;
        }catch(error){this.adapter.status(error.message);}
      }
      errorBox.hidden=true;errorBox.textContent='';render();if(!dialog.open)dialog.showModal();
    };
    this.listen(get('production-brief-button'),'click',()=>show(false));
    // Intercept the existing legacy order handler before its bubble phase:
    // the designer must see the collected technical brief first.
    this.listen(get('to-order'),'click',event=>{
      event.preventDefault();event.stopImmediatePropagation();
      show(true);
    },true);
    this.listen(input,'input',render);
    this.listen(input,'change',commit);
    this.listen(dialog,'close',commit);
    this.listen(get('production-brief-close'),'click',()=>{commit();dialog.close();});
    this.listen(continueButton,'click',async()=>{
      commit();
      const err=brief?.validate(this.adapter.state);
      if(err){this.adapter.status(err);errorBox.textContent=err;errorBox.hidden=false;return;}
      continueButton.disabled=true;
      try{await this.bridge.toOrder();}
      catch(error){
        const message=error.message||String(error);
        this.adapter.status(message);errorBox.textContent=message;errorBox.hidden=false;
      }
      finally{continueButton.disabled=false;}
    });
  }
  syncBrief(){
    const selected=this.adapter.selected,notesInput=get('item-production-note'),brief=globalThis.MF_PRODUCTION_NOTES;
    if(notesInput&&document.activeElement!==notesInput)notesInput.value=selected?.production_note||'';
    const control=get('appliance-brief-controls');
    if(!control)return;
    const variant=brief?.family(selected);control.hidden=!variant;
    if(!variant)return;
    const microwave=control.querySelector('[data-device="microwave"]');
    if(microwave)microwave.hidden=!variant.microwave;
    for(const kind of ['oven','microwave']){
      const reference=brief.appliance(selected,kind);
      for(const input of control.querySelectorAll('[data-appliance-kind="'+kind+'"]')){
        if(document.activeElement!==input)input.value=reference[input.dataset.applianceField]||'';
      }
      const extra=control.querySelector('[data-appliance-extra="'+kind+'"]');
      if(extra)extra.hidden=reference.mode!=='model';
    }
    const remarks=get('appliance-remarks');
    if(remarks&&document.activeElement!==remarks)remarks.value=selected?.appliance_details?.remarks||'';
  }
  ensureSelectedVisible(){const it=this.adapter.selected;if(it&&this.scene.layer!=='all'&&this.scene.layer!==tier(it)){this.scene.layer='all';get('planner-layer').value='all';this.scene.sync();}}
  startRenderer(softwareOnly=false){
    if(!this.rendererChange)this.rendererChange=this.replaceRenderer(softwareOnly).finally(()=>{this.rendererChange=null;});
    return this.rendererChange;
  }
  async replaceRenderer(softwareOnly){
    // Keep the current scene and its controls available until both implementations load.
    const [native,softwareModule]=await Promise.allSettled([
      import('./scene.mjs?v=20261220-interior-modus'),import('./canvas-renderer.mjs?v=steady-camera-2')
    ]);
    const previous=this.scene,view=previous?.captureView?.(),oldMode=previous?.mode;
    const settings=previous&&{layer:previous.layer,clientView:previous.clientView,selectionScope:previous.selectionScope,
      cabinetSelection:previous.cabinetSelection,displayItemId:previous.displayItemId,displayMode:previous.displayMode,xrayEnabled:previous.xrayEnabled};
    this.interaction?.dispose();previous?.dispose();
    let replacement;
    let canvas=get('scene');
    const freshCanvas=()=>{const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;};
    if(previous)freshCanvas();
    try{
      if(native.status==='rejected')throw native.reason;
      const {PlannerScene}=native.value;
      if(!softwareOnly){
        try{
          const context=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
          if(context)replacement=new PlannerScene(canvas,this.adapter,()=>this.fallback(),{context});
        }catch(error){console.warn('WebGL scene unavailable:',error.message);}
        // A failed context request can leave this canvas bound to WebGL.
        if(!replacement)freshCanvas();
      }
      if(!replacement){
        if(softwareModule.status==='rejected')throw softwareModule.reason;
        const {CanvasRenderer}=softwareModule.value;
        replacement=new PlannerScene(canvas,this.adapter,()=>{},{softwareRenderer:new CanvasRenderer(canvas)});
      }
    }catch(error){
      console.warn('3D scene unavailable:',error.message);
      freshCanvas();replacement=new FallbackPlan(canvas,this.adapter);
    }
    this.scene=replacement;
    if(settings){
      for(const [key,value] of Object.entries(settings))if(value!==undefined)this.scene[key]=value;
      this.scene.sync();
    }
    this.scene.onVisualChanged=()=>this.roomPricing?.syncVisualNotice();
    this.interaction=new Interaction(this.scene,this.adapter,this.history,()=>this.options);this.interaction.equipment=this.equipment;
    this.interaction.saveShortcut=()=>document.getElementById('save-project')?.click();
    this.interaction.renameSelected=()=>{
      this.workspace.panel('right',true,{focus:true});
      const field=document.getElementById('studio-item-name');
      if(field&&!field.disabled){field.focus();field.select();}
    };
    this.interaction.onDryerIssue=message=>this.aiKitchen.showDryerIssue(message);
    this.interaction.onTrimSelect=()=>this.workspace.panel('right',true);
    this.dimensions?.attach();
    if(view&&this.scene.restoreView)this.scene.restoreView(view);
    else{
      const mode=oldMode||(this.adapter.state.view_mode==='2d'?'top':'3d');
      this.scene.setView(mode);this.scene.fit(this.adapter.items.length?'kitchen':'room');
    }
    const limited=this.scene.isFallback,software=this.scene.softwareRendering;
    if(limited)get('planner-dimension').hidden=true;
    document.body.dataset.plannerRenderer=limited||software?'fallback':'webgl';
    this.paintMode();
  }
  fallback(){
    if(this.scene?.isFallback||this.scene?.softwareRendering)return;
    this.startRenderer(true).then(()=>{
      this.sync();
      if(this.scene.isFallback)this.adapter.status('Открыт план сверху.');
    });
  }
  setView(mode){
    if(!this.scene||this.scene.isFallback&&mode!=='top')return;
    this.interaction?.cancel();this.scene.setView(mode);this.bridge.view(mode);this.paintMode();
  }
  paintMode(){
    if(!this.scene)return;for(const [id,value]of [['mode-2d','top'],['mode-3d','3d'],['planner-front','front']]){
      const b=get(id),on=this.scene.mode===value;b.className=on?'':'secondary';b.setAttribute('aria-pressed',String(on));b.disabled=Boolean(this.scene.isFallback&&value!=='top');
    }
    get('scene-help').textContent=this.scene.isFallback?'2D · резервный план · перетаскивайте модуль мышью':this.scene.mode==='top'?'2D · план сверху · тяните модуль для точной расстановки':this.scene.mode==='front'?'Спереди · перемещение по горизонтали · высота по правилу проекта':'Модуль — перемещение · фон — вращение · правая кнопка — сдвиг вида';
    get('studio-zoom-in').disabled=false;get('studio-zoom-out').disabled=false;
    this.workspace?.paintCameraButtons();
  }
  sync(){
    if(!this.scene)return;const count=this.adapter.items.length;
    const selectedId=this.adapter.state?.selected_item_id;
    if(selectedId&&!this.adapter.items.some(it=>it.item_id===selectedId)){this.adapter.select(null);return;}
    this.kitchenTrims?.sync();this.aiKitchen?.loadIfUsed?.();this.aiKitchen?.syncDuct?.();this.aiKitchen?.row?.updateOpenings?.();
    this.lightPanel?.sync();
    this.quickEstimate?.sync();
    this.voiceKitchen?.sync();
    this.projectSales?.sync();
    this.partRegister?.sync();
    get('to-order').disabled=count===0;get('export-bazis').disabled=count===0;
    this.cabinets?.sync();this.scene.sync();this.syncBrief();if(get('material-scope'))get('material-scope').value=this.scene.selectionScope||'module';this.roomPricing?.sync();this.estimate?.sync();this.roomSetup?.sync();this.countertops?.sync();this.worktopFixtures?.sync();this.accessories?.sync();this.wallFinishes?.sync();this.mobility?.sync();this.materialAppearance?.sync();this.blanks?.sync();this.modus?.sync();
    if(count>this.previousCount)this.ensureSelectedVisible();
    if(!this.previousCount&&count)this.scene.fit('kitchen');this.previousCount=count;
    const selected=this.adapter.selected;
    const display=get('module-display');if(display){display.value=this.scene.displayMode||'normal';display.disabled=Boolean(this.scene.isFallback||!selected);}
    const note=get('planner-elevation-note');note.textContent=selected?.module_type==='wall_cabinet'?'Низ модуля: '+elevation(selected,this.adapter.room)+' мм. Высота вычисляется по прежнему правилу; отдельная регулировка пока недоступна.':'';
    if(selected)this.scene.highlight(placementError(selected,this.adapter.items,this.adapter.room));
    get('studio-empty-scene').hidden=Boolean(count||this.adapter.room.features?.some(f=>f.kind==='window'||ROOM_APPLIANCES.includes(f.kind)));this.paintMode();this.equipment?.sync();this.executions?.sync();
  }
  dispose(){this.disposeStudioMenu?.();this.lightPanel?.dispose();this.voiceKitchen?.dispose();this.readySolutions?.dispose();this.quickEstimate?.dispose();this.projectSales?.dispose();this.estimate?.dispose();this.aiKitchen?.dispose();this.assistant?.dispose();this.blanks?.dispose();this.modus?.dispose();this.executions?.dispose();this.equipment?.dispose();this.kitchenTrims?.dispose();this.presentation?.dispose();this.dimensions?.dispose();this.safety?.dispose();this.roomSetup?.dispose();this.workspace?.dispose();this.unsubscribe?.();this.uiAbort?.abort();this.interaction?.dispose();this.scene?.dispose();this.ready=false;document.body.dataset.plannerReady='false';}
}
export const planner=new PlannerApplication();
import {PartRegister} from './part-register-ui.mjs';
window.MF_PLANNER=planner;
if(document.body.dataset.plannerRequested==='webgl')planner.init().catch(error=>{const s=get('status');if(s)s.textContent=error.message;document.body.dataset.plannerError='true';});
