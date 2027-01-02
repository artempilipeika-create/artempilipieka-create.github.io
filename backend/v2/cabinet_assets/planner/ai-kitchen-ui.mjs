import {metalDrawerSystems,drawerKit} from './workshop-drawer-kits.mjs';

function drawerStock(f,bank){
 const source=bank?.faces.map(face=>face.metal?.system)??f.drawerSystems?.slice(0,f.workshop?.drawers)??[];
 const movento=source.some(key=>key?.startsWith('blum-'));
 const boxes=source.some(key=>metalDrawerSystems[key]?.box&&metalDrawerSystems[key].stock===18);
 const other=Boolean(f.hiddenDrawer||f.sinkDrawer||['pantry','drawer-doors'].includes(f.kitchenSample)||
  source.some(key=>key&&metalDrawerSystems[key]?.stock!==18)||!movento&&!boxes&&f.drawerSeries);
 return {movento,other,boxes};
}
const moventoStock='Blum · Дно, боковины и задняя стенка из ЛДСП 18 мм в декоре корпуса. Четверть 9 × 2 мм, отверстия под зацепы Ø5 × 10 мм.';
import {kitchenSamples,startSample,sampleMessage,sampleSystems} from './kitchen-samples.mjs';
import {sampleCards} from './kitchen-sample-ui.mjs';
import {liftHeadroom} from './installation-layout.mjs';
import {fittingEditor} from './modus-install-ui.mjs';
import {carryInstall,pitches as rtPitches} from './modus-install.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import {machineModels,machineControls,ovenHeight,microHeight} from './appliance-installation.mjs';
import {saveModule,moduleFields} from './kitchen-library.mjs';
import {gapControls,customGaps} from './facade-gaps.mjs';
import {installedChoices} from './kitchen-installed-ui.mjs';
import {isTW,kbLower} from './kitchen-installed.mjs';
import {kbChoices} from './kitchen-upper-kb-ui.mjs';
import {kbFields,kbModel} from './kitchen-upper-kb.mjs';
import {KITCHEN_DRAWER_BOARD,KITCHEN_OAK_FRONT} from './kitchen-planning.mjs?v=20261211-constructive-fixes';
import {CabinetPreview} from './cabinet-preview.mjs';
import {framePicker,checkMirror} from './modus-frame-ui.mjs';
import {frameSetting} from './modus-frame.mjs';
import {sinkPlan,sinkColors,sinkTypes,sinkLengths,sinkSettings} from './sink-drawer.mjs';
import {fetchDrawerBoardDefaults,fetchThinFloors} from './drawer-board-defaults.mjs';
import {hangerPicker} from './cabinet-hanger-ui.mjs';
import {hangerCode,hangerBack,hangerProduct} from './cabinet-hangers.mjs';
import rackSources from './drying-rack-sources.json' with {type:'json'};
import {dryerChoices,dryerWidths,dryerWidthsFor,dryerFor,dryerFit,dryerGapLimit,dryerLayout,dryerWidthAdvice,setDryerBody,selectDryerKit} from './wall-dryer.mjs';
import {magicCorners,magicSide,magicLayout,magicOpening} from './kitchen-magic-corner.mjs';
import {kitchenBodyRearGap} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {CORNER_REAR_GAP,setCornerDepth,cornerWidthForReturn} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {articleSearch,articleChoices,pullIndex} from './article-picker.mjs';
import {assemblyOptions} from './case-controls.mjs';
import {fitsFor,standardBuild} from './case-fasteners.mjs';
import {gripSelector} from './handle-groups.mjs';
import {brandOf,pullCaption} from './pull-catalogue.mjs';
import {kitchenHandleFamilies,kitchenHandleFamily,kitchenHandleLabel,selectablePulls as kitchenPulls,appliedKitchenPull,penalLowerArticle} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {footPlan} from './wardrobe-feet.mjs';
import {KITCHEN_FOOT_SIDE_MM,KITCHEN_PARAMETERS,DEFAULT_WORKTOP_ID,handleCorner,cornerReveal,flushCorner,WORKSHOP_CORNER,kitchenSettings} from './furniture-core.mjs';
import {doorHardware} from './wardrobe-door-layout.mjs?v=20261211-constructive-fixes';
import {kitchenZ1Default} from './wardrobe-hinge-layout.mjs';
import {hingeControls} from './wardrobe-hinge-ui.mjs';
import {pushControls} from './wardrobe-push-ui.mjs';
import './choice-card-ui.js';
import {boardFixingChoices,kitchenShelfFixings,kitchenFields,kitchenHinges,kitchenSpec,kitchenFeet,kitchenFoot,kitchenFootHeight,isBase,isVitrine,vitrineWidths} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {previewDrawerFit,buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {WardrobePreview} from './wardrobe-preview.mjs?v=20261220-studio';
import railPhotos from './door-photos/sources.json' with {type:'json'};
import {hingePhotoCard,fittingPhotoUrl,hardwareArtwork,jointPhotos} from './hardware-photos.mjs';
import {resolveUpperCorner,upperCornerTargets,alignUpperCorner,tallAlignmentTargets,alignTallFields,alignedTallSize,kitchenMaterials,materialRole,lowerMembers,kitchenRow,standardFields,plannedCabinetFields,saveKitchen,kitchenCargoPlacement,cornerReturnFields,cornerWorktopFit,magicFitChoices,blindFromReturn,fitCornerOpening,previewKitchenSpace,previewKitchenWallGaps} from './ai-kitchen-project.mjs?v=20261211-corner-plinth';
import {backMountControls} from './panel-machining-ui.mjs';
import {defaultBackMount,rearProjection} from './panel-machining.mjs';
import {choice,fittings,shelfDescription} from './shelf-choices.mjs';
import {defaultFixture,cutLocations} from './worktop-fixtures.mjs';
import {fillingCards} from './kitchen-filling-geometry.mjs';
import {KitchenFillingUI} from './kitchen-filling-ui.mjs?v=20261211-material-prices';
import {fitAutomaticHinges} from './wardrobe-hinge-layout.mjs';
import cornerHinges from './kitchen-corner-hinges.json' with {type:'json'};
import {kitchenPictureChoices} from './kitchen-picture-choices.mjs';
import {hoodControls,hoodNote,enableHood,showDuct,routeActions} from './hood-ui.mjs';
import {sameDuct,previewHood,routeDraft} from './hood-project.mjs';
import {selectedCarcass,reviewedUpperItems,assistantStamp} from './assistant-model.mjs?v=20261211-corner-plinth';
import {alignedPenalFields,penalPicture,penalSectionPicture,penalReferences} from './penal-fronts.mjs?v=20261211-constructive-fixes';
import {drawerSeriesOptions,slimHeights} from './kitchen-drawer-fit.mjs';
import {drawerSystemCards,drawerSeriesPhoto} from './drawer-system-cards.mjs';
import tallCargo from './tall-cargo-kits.json' with {type:'json'};
import {cargoStorageClearance,cargoStorageFits} from './tall-cargo.mjs';
import {kitchenLoftFields,kitchenLoftHosts} from './kitchen-loft.mjs';
import {fitIssue,availableRows} from './hardware-fit.mjs';
import {liftFamily,liftSummary,liftWidths} from './aventos-module.mjs';
import {compactRanges} from './aventos-compact.mjs';
import {liftOptions} from './aventos-single.mjs';
import {hfImage,hfOptions} from './hf-top.mjs';
import {hkOptions,hkImage} from './hk-top.mjs';
import {springPlan,loftHardwareNote,loftSpringOptions} from './kitchen-loft-hardware.mjs';
import {KITCHEN_MEZZANINE_DEFAULT,currentKitchenSetup,fetchKitchenFinishes,kitchenManualOverrides,normalizeKitchenPlanning,startKitchenPlanning} from './kitchen-planning.mjs?v=20261211-constructive-fixes';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(text,action){
 const b=el('button',text);b.type='button';b.addEventListener('click',action);return b;
}
function cornerHands(parent,choose,selected){
 const choices=el('div');choices.className='ai-corner-hands ai-span';
 choices.setAttribute('role','group');choices.setAttribute('aria-label','Сторона угла');
 for(const [side,label] of [['left','Левый угол'],['right','Правый угол']]){
  const b=button(label,()=>choose(side));b.dataset.cornerHand=side;
  const plan=el('i');plan.setAttribute('aria-hidden','true');b.prepend(plan);
  if(selected)b.setAttribute('aria-pressed',String(side===selected));
  choices.append(b);
 }
 parent.append(choices);
}
const railPhotosByArticle=new Map(Object.values(railPhotos).map(p=>[p.pictured_article,p]));
function productCard(url,label){
 const fig=el('figure'),img=el('img');img.loading='lazy';img.src=url;img.alt=label;fig.append(img,el('figcaption',label));return fig;
}
const modelFor=id=>visibleKitchenModels().find(m=>m.id===id);

import {lowerDryers,basketLayout,selectedBasket,selectBasket,basketLabel,pulloutChoices,pulloutWidths,setBasketWidth} from './kitchen-baskets.mjs';
const pulloutModels=['base-basket','base-cargo','base-geo'];
import {ovenPlan,vmud,upperOpeningMax,cornerDesign,cornerBlindForWidth,cornerWidthRange,resizeDetachedCorner,isWorkshop,isCorner,isTall,isFloor,hasFurnitureDoor,workshopLeaves,usesAutomaticKitchenShelves} from './kitchen-workshop.mjs?v=20261211-compact-corner';
import {visibleKitchenModels} from './ai-kitchen.mjs?v=20261211-compact-corner';
import {productSelect} from './kitchen-pickers.mjs';
import {KitchenRowUI} from './kitchen-row.mjs?v=20261212-smart-wall';
import {edgingControls,edgeCaption} from './edging.mjs';

function rackPhoto(box,kit){
 const src=rackSources[kit.article];
 const example=src?.photo?kit:dryerChoices().find(p=>p.series===kit.series&&p.profile===kit.profile&&rackSources[p.article]?.photo);
 if(example){
  const pic=el('div'),img=el('img');
  img.src='/account/planner/'+rackSources[example.article].photo;img.alt='Сушка '+example.series+' '+example.width+' мм';
  pic.append(img,el('small',(kit.article===example.article?'Арт. ':'Фото серии · ')+example.article));box.append(pic);
 }
 if(!src?.photo){
  const hint=/^131(?:229|23[0-4]|33[34678])$/.test(kit.article)?'При отсутствии своей цены смета покажет ориентир по другой отделке.':'Уточните цену AKS.';
  const warning=el('strong','Арт. '+kit.article+' · '+hint);
  warning.className='dryer-error';box.append(warning);
 }
}
const minDryerHeight=Math.min(...dryerChoices().map(p=>dryerFit(p).minimum));
function cabinetSizeLimits(id){
 const width=id==='base-dishwasher'?[450,600]:['base-oven','tall-appliance','tall-fridge'].includes(id)?[600,600]:[200,1200];
 const height=id==='wall-dryer'?[minDryerHeight,2400]:id==='wall-loft'?[150,1500]:id==='tall-cargo'?[200,3000]:[200,2400];
 const depth=[id==='wall-dryer'?275:id==='base-swing'?138:200,1200];
 return {width,height,depth};
}

function cardFacts(model){
 const format=([min,max])=>min===max?String(min):min+'–'+max;
 const {id}=model,{width,height,depth}=cabinetSizeLimits(id);
 const isFilling=Boolean(model.width);
 const widthText=pulloutModels.includes(id)?pulloutWidths(id).join(' / '):id==='wall-dryer'?dryerWidths.join(' / '):id==='wall-loft'?format(width)+' по крыше':id==='tall-cargo'?'по комплекту':
  id==='base-dishwasher'?width.join(' / '):format(width);
 const sizes=id==='wall-hood'?'Ш 300–1200 мм · вырез Ø160 мм, регулируется':isFilling?'Размеры по выбранному корпусу':
  'Ш '+widthText+' · В корпуса '+format(height)+' · Г '+format(depth)+' мм';
 const opening=id==='wall-loft'?'Вверх, подъёмное':id==='base-dishwasher'?'Вниз, откидное':
  id==='base-basket'?'С фасадом или за дверью':isFilling||['base-drawer-unit','base-geo','base-cargo'].includes(id)?'Выдвижное':id==='tall-cargo'?'Выдвижная колонна':
  ['base-oven','tall-open'].includes(id)?'Открытая ниша':id==='tall-fridge'?'Распашное по модели техники':
  'Распашное, сторона на выбор';
 const facts=el('span');facts.className='studio-card-facts';
 facts.append(el('span',sizes),el('span','Открывание: '+opening),el('span','Присадка: по выбранной фурнитуре'));
 return facts;
}

import {KitchenModuleSwitch} from './kitchen-switch-ui.mjs';
import {insertCornerPair,cornerParent} from './kitchen-corner-pair.mjs';
export class AIKitchenUI{
 constructor(app){
  this.app=app;this.row=new KitchenRowUI(this);this.filling=new KitchenFillingUI(this);this.events=new AbortController();
  this.dialog=el('dialog');this.dialog.id='ai-kitchen-dialog';this.dialog.setAttribute('aria-labelledby','ai-kitchen-name');
  const head=el('header');this.title=el('h2');this.title.id='ai-kitchen-name';
  const remove=button('Удалить шкаф',()=>{if(!this.current)return;const id=this.current.metadata.group_id;this.dialog.close();this.app.scene.cabinetSelection=id;this.app.interaction.remove();this.app.scene.cabinetSelection=null;this.app.sync();});remove.className='ai-remove-cabinet';
  this.trims=el('div');this.trims.className='kitchen-trim-actions';
  for(const [side,label] of [['left','Фальшпланка слева'],['right','Фальшпланка справа']])
   this.trims.append(button(label,()=>{this.dialog.close();this.app.kitchenTrims.open(side);}));
  head.append(this.title,button('Сохранить модуль',()=>saveModule(this)),this.trims,remove,button('Закрыть',()=>this.dialog.close()));
  const content=el('div');content.className='ai-kitchen-body';this.form=el('form');this.form.onsubmit=e=>{e.preventDefault();this.save();};
  this.tabs=el('nav');this.tabs.className='ai-kitchen-tabs';this.tabs.setAttribute('aria-label','Параметры шкафа');
  this.form.id='ai-kitchen-fields';
  for(const [id,label] of [['size','Размеры'],['body','Корпус'],['inside','Полки'],['handles','Ручки'],['hardware','Фурнитура'],['light','Подсветка'],['materials','Материалы']]){
   const b=button(label,()=>this.switchTab(id));
   b.dataset.tab=id;b.setAttribute('aria-controls',this.form.id);this.tabs.append(b);
  }
  const aside=el('aside');this.preview=new WardrobePreview(app,()=>{});this.showOpen=true;this.preview.onPart=key=>this.pickPart(key);
  this.view=button('Закрыть двери',()=>{
   this.cabinetPreview.mode='model';
   if(this.tab==='handles')this.handlesOpen=!this.handlesOpen;else this.showOpen=!this.showOpen;
   this.draw();
  });this.drawing=el('div');this.drawing.className='ai-kitchen-drawing';this.gapScale=el('div');this.gapScale.className='ai-gap-scale';
  this.shelfBox=el('section');this.shelfBox.className='ai-picked-shelf';this.shelfBox.hidden=true;
  this.shelfBox.setAttribute('aria-label','Крепление выбранной полки');
  aside.append(this.preview.root,this.shelfBox,this.drawing,this.gapScale,this.view);
  this.cabinetPreview=new CabinetPreview(this,aside,true);
  this.fitted=el('div');this.fitted.className='ai-fitted';aside.append(this.fitted);
  this.hingeDetails=el('details');this.hingeSummary=el('summary');this.choices=el('div');this.choices.className='ai-hinge-grid';this.hingeDetails.append(this.hingeSummary,this.choices);
  content.append(this.form,aside);const foot=el('footer');this.status=el('p');this.status.setAttribute('role','status');this.saveButton=button('',()=>this.save());this.saveButton.className='primary';
  this.reviewNote=el('div');this.reviewNote.className='kitchen-review';this.reviewNote.hidden=true;
  const messages=el('div');messages.append(this.reviewNote,this.status);
  foot.append(messages,this.saveButton);this.dialog.append(head,this.tabs,content,foot);document.body.append(this.dialog);
  this.dialog.addEventListener('close',()=>{if(!this.dialog.open)this.preview.release();});
  const linked=new URLSearchParams(location.search).get('catalog')==='ai';
  this.moduleSwitch=new KitchenModuleSwitch(this);
  const openLinkedCatalogue=()=>{if(linked)app.workspace?.panel('left',true);};
  this.unsubscribe=app.bridge.subscribe(reason=>{
   this.moduleSwitch.changed(reason);
   if(reason==='before-project'||reason==='project'){this.row.reportDialog?.close();this.row.dialog.close();this.dialog.close();this.filling.dialog.close();}
   if(reason==='project')queueMicrotask(openLinkedCatalogue);
   if(reason==='state'||reason==='project')this.updateCatalogParameters();

  });
  document.getElementById('room-setup')?.addEventListener('close',openLinkedCatalogue,{signal:this.events.signal});
  document.addEventListener('mf:ai-kitchen-catalogue',e=>this.cards(e.detail),{signal:this.events.signal});
  document.dispatchEvent(new Event('mf:ai-kitchen-ready'));
  openLinkedCatalogue();
 }
 cards(root){
  // Both domains share a service. Keep the existing artwork on the public domain.
  const oakPreview=location.hostname==='martin-forest-v2-staging-production.up.railway.app';
  const sections=new Map([...root.querySelectorAll('.mf3d-module-group[data-catalogue-scope="kitchen"]')]
   .map(group=>[group.dataset.category,group]));
  const actions=el('div');actions.className='kitchen-catalogue-actions';actions.dataset.kitchenCatalogueActions='';
  const parameters=button('Параметры кухни',()=>this.row.openParameters());parameters.className='ai-project-materials';
  actions.append(parameters);
  if(this.app.bridge.assistantAccess?.()){
   const photo=button('Сделать по фото',async()=>{
    await this.app.assistant.started;
    this.app.assistant.photo?.show();
   });
   photo.className='ai-project-materials';actions.append(photo);
  }
  const separateFillingCards=fillingCards.filter(card=>!['drawers-two','drawers-three','cargo','dryer'].includes(card.id));
  for(const m of [...visibleKitchenModels(),...separateFillingCards]){
   const tier=m.id==='wall-loft'?'mezzanine':m.id.startsWith('wall-')?'wall':isTall(m.id)?'tall':'base';
   const turn=['base-corner','wall-corner'].includes(m.id);
   const b=button('',e=>m.width?this.filling.add(m.id):turn&&!e.shiftKey?this.chooseTurn(m.id):this.add(m.id,{pair:!e.shiftKey}));b.className='mf3d-module';
   if(turn)b.title='Выбрать сторону угла и добавить второй шкаф · Shift + щелчок — только угол';
   b.dataset.category=tier;b.dataset.tags='ai '+tier;b.dataset.catalogueScope='kitchen';b.dataset.aiKitchen=m.id;
   b.dataset.width=String(m.width??m.defaultWidth??600);b.dataset.search=(m.name+' '+m.description).toLowerCase();b.setAttribute('aria-label',m.name);
   if(m.id==='base-drawer-unit')b.dataset.search+=' скрытая внутренняя шуфляда Blum Legrabox AQ LineBox нижняя выдвижная сушка '+lowerDryers.map(p=>p.article).join(' ');
   if(m.id==='wall-hood')b.dataset.search+=' вмд2-600 вмд 2 вытяжка вытяжки встраиваемая встроенная телескопическая воздуховод вентшахта зашивка вентиляция';
   if(m.id==='wall-dryer'){
    b.dataset.search+=' 1 дверь 2 двери одна две вмд1 вмд2 '+dryerWidths.join(' ')+' '+dryerChoices().map(p=>p.article).join(' ');
   }
   const visual=el('span');visual.className='studio-card-visual';
   const art=globalThis.MF_CHOICE_CARDS;
   const sample=pulloutModels.includes(m.id)?selectedBasket(kitchenFields(m.id)):null;
   const cover=oakPreview&&m.id!=='wall-corner'?'oak-'+m.id:m.id;
   const photo=sample?'/account/planner/'+sample.photo:m.photo&&art.image(m.photo);
   const img=sample&&!oakPreview?el('img'):art.studioCard(cover,undefined,photo);
   if(m.id==='wall-hood')img.alt='Вытяжка под открытым шкафом, полки по обе стороны короба';
   if(sample){
    img.alt=m.name;
    if(!oakPreview){img.loading='lazy';img.src=photo;img.style.objectFit='contain';}
    b.dataset.search+=' '+pulloutChoices(m.id).map(basketLabel).join(' ').toLowerCase();
   }
   img.className='studio-preview studio-preview-tripo';visual.append(img);
   const copy=el('span');copy.className='mf3d-module-copy';copy.append(el('strong',m.name),el('span',m.description));
   const summary=el('small');summary.dataset.kitchenPreset=m.id;summary.hidden=true;copy.append(summary,cardFacts(m));
   b.append(visual,copy);sections.get(tier).append(b);
  }
  sampleCards(sections,key=>this.add(key));
  const finish=button('Материалы кухни',()=>{
   const a=this.app.adapter,last=a.selected?.assistant_carcass?.spec.kitchenModel?a.selected:a.items.findLast(it=>it.assistant_carcass?.spec.kitchenModel);
   if(!last){a.status('Сначала добавьте шкаф.');return;}
   a.select(last.item_id);this.edit('materials',true);
  });finish.className='ai-project-materials';
  actions.append(finish);routeActions(this,actions);root.prepend(actions);this.updateCatalogParameters(root);
 }
 updateCatalogParameters(root=document){
  const p=this.app.adapter.state.kitchenParameters;
  for(const summary of root.querySelectorAll('[data-kitchen-preset]')){
   const id=summary.dataset.kitchenPreset,model=modelFor(id);
   summary.hidden=p?.lowerHeight==null||!model||isTall(id)||id==='wall-loft';
   if(!summary.hidden){
    const lower=isBase(id),handle=lower?p.lowerHandle:p.upperHandle;
    const label=handle?.article==='none'?'без ручки':kitchenHandleFamilies[kitchenHandleFamily(doorHardware[handle?.article])];
    const size=lower?'До верха столешницы '+p.lowerHeight+' мм':'Низ от пола '+(p.lowerHeight+p.apron)+' мм';
    summary.textContent=[size,label].filter(Boolean).join(' · ');
   }
  }
 }
 showDryerIssue(message){
  if(document.querySelector('dialog[open]'))return;
  const dialog=el('dialog'),title=el('h2','Сушка не помещается'),reason=el('p',message),actions=el('div');
  dialog.id='dryer-fit-dialog';title.id='dryer-fit-title';reason.id='dryer-fit-reason';
  dialog.setAttribute('aria-labelledby',title.id);dialog.setAttribute('aria-describedby',reason.id);
  actions.append(button('Закрыть',()=>dialog.close()),button('Параметры кухни',()=>{
   dialog.close();this.row.openParameters();
  }));
  dialog.append(title,reason,actions);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);dialog.showModal();
 }
 chooseTurn(id){
  const dialog=el('dialog'),title=el('h2','Сторона угла');
  dialog.className='ai-corner-turn';dialog.setAttribute('aria-label',title.textContent);
  dialog.append(title,el('p','Вид сверху. Выберите, с какой стороны продолжить ряд по второй стене.'));
  const add=side=>{dialog.close();this.add(id,{swing:side});};
  cornerHands(dialog,add);
  const actions=el('div');actions.className='ai-presets';
  actions.append(button('Подобрать по соседним шкафам',()=>add()),button('Отмена',()=>dialog.close()));
  dialog.append(actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);dialog.showModal();
 }
 async add(id,{pair=true,swing}={}){
  const a=this.app.adapter,state=a.state;
  try{
   if(this.app.workspace?.isReadOnlyClient())this.app.workspace.client();
   const planned=currentKitchenSetup(a);
   await fetchKitchenFinishes(this.app.bridge,planned?.frontMaterialId,planned?.lowerDrawers||id==='base-drawer-unit'||Boolean(kitchenSamples[id]),planned?.upperKB);
   if(a.state!==state)return;
   if(kitchenSamples[id]){this.open(null,'size',false,id);return;}
   if(id==='wall-hood'||id==='wall-dryer'||pulloutModels.includes(id)){this.open(null,'inside',false,id);return;}
   if(pair&&['base-corner','wall-corner'].includes(id)){
    const result=this.change('Добавить угловой шкаф и примыкание',()=>{
     startKitchenPlanning(a);return insertCornerPair(a,id,{swing});
    });
    if(!result)return;
    const {cornerId,mateId,reused,reason}=result;
    this.moduleSwitch.close();
    this.app.scene.cabinetSelection=mateId??cornerId;this.app.scene.hoveredModuleId=null;
    this.app.workspace?.panel('right',false);this.app.sync();this.app.scene.fit(mateId?'kitchen':'selected');
    this.moduleSwitch.autoPair=mateId&&!reused?{cornerId,mateId}:null;
    if(mateId){
     a.status(reused?'Угол состыкован с существующим шкафом.':'Угол и второй шкаф добавлены. Выберите тип через «+».');
     if(a.selected?.assistant_carcass)this.moduleSwitch.open(a.selected);
    }else a.status('Добавлен только угол. '+reason);
    return;
   }
   if(['tall-appliance','tall-cargo','wall-loft','wall-corner'].includes(id)){this.open(null,'size',false,id);return;}
   const gid=this.change('Добавить кухонный шкаф',()=>{
    startKitchenPlanning(a);
    const fields=standardFields(a,id);
    if(id==='base-corner')fields.rearGap=CORNER_REAR_GAP;
    return saveKitchen(a,{fields});
   });
   if(gid){this.app.scene.cabinetSelection=gid;this.app.workspace?.panel('right',false);this.app.sync();this.app.scene.fit('selected');
    a.status(modelFor(id).name+' добавлен. Нажмите на шкаф, чтобы изменить его.');}
  }catch(error){a.status(error.message);}
 }
 change(label,run){
  let value;
  let problem;const ok=this.app.interaction.change(label,()=>{try{value=run();}catch(e){problem=e;throw e;}});
  if(problem)throw problem;return ok?value:null;
 }
 edit(tab,wholeKitchen=false){
  if(this.app.adapter.selected?.kitchenFilling){this.filling.open(this.app.adapter.selected);return;}
  try{
   const c=selectedCarcass(this.app.adapter,{reviewUpper:true}),id=c?.metadata.spec.kitchenModel;
   if(id)this.open(c,tab??(c.metadata.spec.kitchenHood||id==='wall-dryer'||pulloutModels.includes(id)||c.metadata.spec.kitchenBasket||c.metadata.spec.sinkDrawer?'inside':'size'),wholeKitchen);
  }
  catch(error){this.app.adapter.status(error.message);}
 }
 open(current,tab='size',wholeKitchen=false,newId=null,replaceSource=null,template=null){
  const single=({'wall-hl-top':'HL','wall-hs-top':'HS','wall-hk-s':'HK-S','wall-hk-xs':'HK-XS','wall-hki':'HKi'})[newId]??null;
  const hfModule=newId==='wall-hf-top',hkModule=newId==='wall-hk-top'||hfModule||single;
  if(hkModule)newId='wall-loft';
  const trial=kitchenSamples[newId]?newId:null;
  if(trial)newId=kitchenSamples[trial].model;
  const createHood=newId==='wall-hood';
  if(createHood)newId='wall-swing';
  this.moduleSource=template;
  if(this.app.workspace?.isReadOnlyClient())this.app.workspace.client();
  this.app.workspace?.panel('right',false);
  this.tallPicks={};
  this.measured=null;
  this.worktopChoice=null;this.stockBox=null;
  this.previousShelves=null;this.current=current;this.replaceSource=replaceSource;const id=current?.metadata.spec.kitchenModel??newId;
  const carrier=current?.items.find(it=>it.countertopDepthMm!=null);
  this.fields=current?kitchenFields(id,current.metadata.spec,this.app.adapter.state.kitchenShelfFixing,carrier?.countertopDepthMm):template?moduleFields(template.spec,currentKitchenSetup(this.app.adapter)):standardFields(this.app.adapter,id);
  if(trial)this.fields=startSample(this.fields,trial);
  if(current)this.fields.materials=kitchenMaterials(current);
  if(createHood)enableHood(this.fields);
  if(this.fields.kitchenHood)delete this.fields.kitchenVent;
  if(current&&vmud(this.fields))resolveUpperCorner(this.app.adapter,this.fields,current);
  if(hkModule){
   this.loftHosts=[];
   Object.assign(this.fields,{swing:'left',width:800,height:400,elevation:1500,depth:330,shelves:0,autoShelves:false,
    loftLift:undefined,hk:{choice:'auto',gramsM2:12600,handleG:0},facadeGaps:{side:1.5,top:2,bottom:2,between:3}});
   if(single){
    this.fields.single={...this.fields.hk,family:single};delete this.fields.hk;
    this.fields.height=({HL:400,HS:600,'HK-S':320,'HK-XS':300,HKi:400})[single];
   }
   if(hfModule){
    this.fields.hf=this.fields.hk;delete this.fields.hk;
    this.fields.height=720;this.fields.facadeGaps.between=4;
   }
  }else if(id==='wall-loft'&&!current){
   this.loftHosts=kitchenLoftHosts(this.app.adapter).filter(host=>host.clearance>=150);
   if(!this.loftHosts.length)throw Error('Для антресоли нужен верхний шкаф с запасом высоты от 150 мм. Предусмотрите место в параметрах кухни.');
   const selected=this.app.adapter.selected;
   const host=this.loftHosts.find(h=>h.id===(selected?.assistant_carcass?.group_id??selected?.item_id))??this.loftHosts[0];
   const setup=this.app.adapter.state.kitchenParameters?.upperMezzanine??KITCHEN_MEZZANINE_DEFAULT;
   this.loftProjection=setup.projection;
   this.fields=kitchenLoftFields({...this.fields,height:template?this.fields.height:setup.height},host,this.loftProjection);
  }else this.loftHosts=[];
  for(const tab of ['handles','hardware','light','shelves']){
   const node=this.tabs.querySelector('[data-tab='+tab+']');
   if(!node)continue;
   node.hidden=id==='wall-loft'&&(tab!=='shelves'||!!(this.fields.hf||this.fields.single));
   node.style.display=node.hidden?'none':'';
  }
  if(liftFamily(this.fields)&&['shelves','inside'].includes(tab))tab='size';
  if(id==='wall-loft'&&['handles','hardware','light'].includes(tab))tab='size';
  if(replaceSource){
   const f=this.fields,settings=kitchenSettings(replaceSource),v=globalThis.MF_DRAWERS.familyInfo(replaceSource);
   const leg=replaceSource.legHeightMm??replaceSource.base_height??100;
   f.feet=kitchenFeet.find(p=>p.plinth&&p.height===leg)?.article??f.feet;
   Object.assign(f,{width:replaceSource.width,height:replaceSource.height-leg,depth:replaceSource.depth,
    handle:v.execution==='gola'?'118124':replaceSource.kitchenFilling?.pull??'none',
    backMount:replaceSource.kitchenFilling?.backMount??null,
    worktopDepth:settings?.countertopDepthMm??f.worktopDepth,rearGap:settings?.rearServiceGapMm??f.rearGap});
   f.workshop.drawers=v.drawer_count;
   if(replaceSource.body_variant_id)f.materials.body=replaceSource.body_variant_id;
   if(replaceSource.front_variant_id)f.materials.front=replaceSource.front_variant_id;
  }
  if(id==='tall-cargo'&&!this.fields.workshop.cargoFloor){
   this.fields.workshop={...this.fields.workshop,cargoFloor:true,cargoAuto:true};
   this.fields.handle='none';
  }
  const effective=currentKitchenSetup(this.app.adapter);
  this.planning=effective?.lowerHeight==null?null:normalizeKitchenPlanning(effective);
  this.inherited=Boolean(!this.fields.kitchenSample&&this.planning&&!isTall(id)&&id!=='wall-loft'&&!replaceSource);
  this.manual=Boolean(this.fields.kitchenOverrides?.length||this.fields.drawerPins?.some(Boolean)||this.fields.drawerLengths?.some(Boolean)||this.fields.hiddenDrawer?.guideLength);
  this.originalFields=structuredClone(this.fields);
  this.returnArm=id==='base-corner'&&current?cornerReturnFields(this.app.adapter,current.metadata.group_id):null;this.returnDirty=false;
  this.linkedTop=carrier?.countertopEnabled!==false&&(id==='base-corner'||Boolean(current&&isBase(id)&&cornerParent(this.app.adapter,current.metadata.group_id)));
  this.depthOptions={};this.returnDepthOptions={};this.cornerDepthEdited=false;this.preferredCornerWidth=this.fields.width;
  if(this.returnArm?.library)this.fields.cornerBlindPinned=true;
  this.returnOverhang=null;
  this.shelfKey=null;this.shelfBox.hidden=true;this.fixingScope='one';this.projectFixing=null;
  this.fixture=structuredClone(current?.items.find(it=>it.item_id.endsWith(':bottom'))?.worktop_fixture);
  this.fixture=this.fixture?structuredClone(this.fixture):null;
  this.originalHob=this.fixture?.kind==='hob'?this.fixture:null;
  this.cabinetPreview.enable(true);
  this.stamp=assistantStamp(this.app.adapter);this.showOpen=!vmud(this.fields);this.tab=tab;
  this.heightScope='one';this.chosenIds=new Set();this.wholeKitchen=wholeKitchen;this.changedRoles=new Set();this.partKey=null;
  this.hingeSide=this.fields.swing==='right'?'right':'left';this.hingeDetails.open=false;this.handlesOpen=false;this.previewDryer=null;this.previewHidden=false;this.revealHidden=false;this.explicitOrientation=false;
  this.beforeTW=null;this.pullBrand=this.fields.kitchenKB||this.fields.kitchenModusFit?'Modus':brandOf(this.fields.handle);this.handleFamily='all';this.handlePitch='all';
  this.reviewNote.replaceChildren();this.reviewNote.hidden=!current?.review;this.reviewApproval=null;
  if(current?.review){
   const {changed,missing,blocked}=current.review,details=el('details');
   details.append(el('summary','Сохранённые детали отличаются от карточки · '+(changed.length+missing.length)));
   for(const it of changed){
    const ref=current.originalItems.find(p=>p.item_id===it.item_id),diff=[];
    if(ref){
     for(const [k,title] of [['x','X'],['z','Z'],['elevation_mm','низ от пола'],['width','ширина'],['height','высота'],['depth','глубина']]){
      if(it[k]!==ref[k])diff.push(title+' '+it[k]+' → '+ref[k]+' мм');
     }
     if(it.rotation!==ref.rotation)diff.push('поворот '+it.rotation+'° → '+ref.rotation+'°');
    }
    details.append(el('div',it.name+' · '+(diff.join(', ')||(ref?'проверьте размеры, привязки и вырезы':'нет в карточке'))));
   }
   for(const it of missing)details.append(el('div',it.name+' · отсутствует'));
   this.reviewNote.append(details);
   if(blocked)this.reviewNote.append(el('div',blocked));
   else{
    const label=el('label'),check=this.reviewApproval=el('input');check.type='checkbox';
    check.onchange=()=>this.draw();
    label.append(check,'При применении пересобрать указанные детали по карточке. Ручные изменения их геометрии заменятся.');
    this.reviewNote.append(label);
   }
  }
  this.title.textContent=this.fields.single?'Верхний шкаф · Blum AVENTOS '+this.fields.single.family+(Object.hasOwn(compactRanges,this.fields.single.family)?'':' top'):this.fields.hf?'Складной верхний шкаф · Blum AVENTOS HF top':current?.metadata.name??replaceSource?.name??kitchenSamples[trial]?.title??modelFor(id).name;
  this.dialog.querySelector('.ai-remove-cabinet').hidden=!current;
  this.trims.hidden=!current;
  this.saveButton.textContent=current||replaceSource?'Применить изменения':'Добавить в проект';if(!this.dialog.open)this.dialog.showModal();this.render();
  this.moduleSwitch.bindEditor(this,Boolean(current));
  this.form.parentElement.scrollTop=0;
  this.tabs.querySelector('[aria-current="step"]')?.focus({preventScroll:true});
 }
 *hardwareDirectory(){
  const id=this.fields.id;
  const lift=liftFamily(this.fields);
  if(lift){
   for(const code of lift.codes)yield [code,'Blum '+lift.name,'Подъёмник',()=>{
    this.switchTab('size');
    const el=this.form.querySelector('[name=liftArticle],[name=hfChoice],[name=hkChoice]');
    if(el){el.value=code;el.dispatchEvent(new Event('change'));}
   }];
   return;
  }
  if(this.tab!=='handles'&&!this.tabs.querySelector('[data-tab=handles]').hidden&&!isVitrine(id)){
   for(const [code,label] of pullIndex())yield [code,label,'Ручки',()=>this.switchTab('handles')];
  }
  if(this.tab!=='hardware'){
   for(const p of kitchenHinges(id,this.fields.facadeGaps?.side))yield [p.article,'Петля '+p.series,'Фурнитура · Петли',()=>this.switchTab('hardware')];
   if(!id.startsWith('wall-'))for(const p of kitchenFeet)yield [p.article,p.name+' '+(p.finish??''),'Фурнитура · Опоры',()=>this.switchTab('hardware')];
  }
  if(this.tab!=='inside'){
   const products=['wall-dryer','wall-swing'].includes(id)?dryerChoices():['base-geo','base-basket','base-cargo'].includes(id)?pulloutChoices(id):[];
   for(const p of products)if(p.article&&(p.width===this.fields.width||id.startsWith('wall-')&&p.width+100<=this.fields.width)&&!(p.depth>this.fields.depth))yield [p.article,[p.series,p.finish,p.width].filter(Boolean).join(' · '),'Наполнение',()=>this.switchTab('inside')];
  }
 }
 switchTab(id){
  this.dismissMeasure?.();
  if(this.cabinetPreview.sheet)delete this.cabinetPreview.sheet.active;
  this.shelfKey=null;this.tab=id;this.render();this.form.parentElement.scrollTop=0;
  this.tabs.querySelector('[aria-current="step"]')?.focus({preventScroll:true});
 }
 dryerDoors(select){
  const f=this.fields,wide=f.width>600;
  const choices=[['left','1 дверь · петли слева'],['right','1 дверь · петли справа'],['pair','2 двери']];
  const doors=select('swing','Двери',f.swing,wide?[['pair','2 двери · ширина больше 600 мм']]:choices,v=>{
   f.swing=v;f.hingeSettings=null;this.hingeSide=v==='right'?'right':'left';
  });
  doors.disabled=wide;
 }
 dryerControls(grid,select,number){
  const f=this.fields,dryer=f.id==='wall-dryer',widths=dryerWidthsFor(f.dryerArticle);
  const best=widths.filter(w=>w===f.width||w+100<=f.width).at(-1),available=!!best;
  const filling=select('upperFilling','Наполнение',f.kitchenHood?'hood':f.id,[['wall-swing','Полки'],['wall-dryer','Сушка'],['hood','Вытяжка']],v=>{
   if(v==='hood'){f.id='wall-swing';enableHood(f);return;}
   delete f.kitchenHood;
   f.id=v;this.title.textContent=modelFor(v).name;
   f.autoShelves=v==='wall-swing'&&usesAutomaticKitchenShelves(v);
   if(v==='wall-dryer'){
    this.previousShelves=f.shelves;
    f.dryerGap??=250;selectDryerKit(f,best);
   }else f.shelves=this.previousShelves??1;
  });
  filling.options[1].disabled=!available;
  if(f.kitchenHood){hoodControls(this,grid,select,number);return;}
  if(!available){
   const note=el('p',dryerWidthAdvice(f.width));
   note.className='ai-span';grid.append(note);
  }
  if(!dryer)return;
  const kit=dryerFor(f.dryerArticle);
  number('width','Ширина корпуса, мм',f.width,200,1200,v=>setDryerBody(f,v)).onchange=()=>this.render();
  this.wallGapInfo=el('div');this.wallGapInfo.className='ai-span';this.wallGapInfo.dataset.kitchenWallGaps='';
  this.wallGapInfo.setAttribute('aria-live','polite');grid.append(this.wallGapInfo);
  select('dryerWidth','Ширина сушки, мм',kit.width,widths.filter(w=>w===kit.width||w===f.width||w+100<=f.width).map(n=>[n,n]),v=>selectDryerKit(f,Number(v)));
  if(f.width>kit.width){
   select('dryerSide','Отделение с полками',f.dryerSide,[['left','Слева'],['right','Справа']],v=>f.dryerSide=v);
   select('dryerCount','Боковых полок',f.dryerCount,[1,2,3,4,5].map(n=>[n,n]),v=>{f.dryerCount=Number(v);delete f.dryerOpenings;});
   if(f.shelves)select('dryerPost','Стойка на эксцентриках',f.dryerFull?'full':'short',[['short','До общей полки'],['full','До крыши']],v=>f.dryerFull=v==='full');
   if(f.width>=kit.width+100)grid.append(el('p','Проём сушки '+(kit.width-36)+' мм · стойка 18 мм · под полки '+(f.width-kit.width-18)+' мм в свету.'));
  }
  this.dryerDoors(select);
  const kits=dryerChoices(kit.article).filter(p=>p.width===kit.width&&(p.article===kit.article||!fitIssue(()=>{
   const draft=structuredClone(f);draft.dryerArticle=p.article;delete draft.dryerInset;delete draft.dryerLift;if(p.profile)draft.workLight=false;
   dryerLayout(kitchenSpec(draft));
  })));
  const choose=p=>{delete f.dryerLift;delete f.dryerInset;f.dryerArticle=p.article;if(p.profile)f.workLight=false;};
  const series=[...new Set(kits.map(p=>p.series))].sort();
  select('dryerSeries','Серия',kit.series,series.map(s=>[s,s]),v=>choose(kits.find(p=>p.series===v&&p.finish===kit.finish)??kits.find(p=>p.series===v)));
  const variants=kits.filter(p=>p.series===kit.series);
  select('dryerArticle','Исполнение и артикул',kit.article,variants.map(p=>[p.article,
    p.finish+(p.series==='GRIDLI'?(p.profile?' · с профилем':' · без профиля'):'')+' · '+p.article]),v=>choose(dryerFor(v)));
  const info=el('div');info.className='ai-span ai-dryer-details';
  rackPhoto(info,kit);
  const caption=el('div');
  caption.append(el('strong',kit.series+' '+kit.width+' · '+(kit.profile?'нижняя рама вместо дна':'дно из ЛДСП 18 мм')),
   el('div',f.shelves?'Два яруса сушки и одна полка':'Два яруса сушки. Полка добавляется при высоте корпуса больше 850 мм.'));
  this.dryerPositions=el('div');caption.append(this.dryerPositions);
  if(kit.series==='INOX')caption.append(el('small','Шаг в БАЗИС 220 мм. Перед присадкой сверьте крепления с комплектом.'));
  info.append(caption);grid.append(info);
  if(!kit.profile)number('dryerLift','Подъём комплекта над дном, мм',f.dryerLift??0,0,f.height,v=>f.dryerLift=v);
  else grid.append(el('small','Нижняя рама стоит вместо дна. Высота фиксирована.'));
  if(kit.series!=='NORWIG'){
   select('dryerDepthMode','Установка по глубине',f.dryerInset==null?'auto':'manual',[['auto','Автоматически'],['manual','От переднего торца']],v=>{
    if(v==='auto')delete f.dryerInset;
    else f.dryerInset=Math.floor(this.autoDryerInset??0);
   });
   if(f.dryerInset!=null)number('dryerInset','Отступ сушки от переднего торца, мм',f.dryerInset,0,f.depth,v=>f.dryerInset=v);
  }else grid.append(el('small','Профили NORWIG раздвигаются на всю полезную глубину.'));
  if(!kit.profile||kit.series!=='NORWIG')grid.append(button('Вернуть автоматическую установку',()=>{
   delete f.dryerLift;delete f.dryerInset;this.render();
  }));
  if(f.shelves){
   const {max}=dryerGapLimit(kit,f.height,f.width,f.dryerFull,f.dryerCount,f.dryerLift);
   const gap=number('dryerGap','От низа крыши до верха полки, мм',f.dryerGap,200,max,v=>f.dryerGap=v);
   gap.parentElement.append(el('small','По высоте корпуса · 200–'+max+' мм'));
   const presets=el('div');presets.className='ai-presets dryer-gap-presets';
   for(const mm of [200,250,300,400]){
    const preset=button(mm+' мм',()=>{gap.value=String(mm);f.dryerGap=mm;this.draw();});
    if(mm>max){preset.disabled=true;preset.title='Не хватает '+(mm-max)+' мм';}
    presets.append(preset);
   }
   grid.append(presets);
  }
 }
 render(){
  const dryer=this.fields.id==='wall-dryer';this.dryerPositions=null;
  if(dryer)this.fields.shelves=Number(this.fields.height>850);
  const f=this.fields,base=isBase(f.id),glass=isVitrine(f.id),sink=f.id==='base-sink',basket=selectedBasket(f);
  const own=isWorkshop(f.id),corner=isCorner(f.id),tall=isTall(f.id),hasDoors=hasFurnitureDoor(f.id,f.workshop);
  this.tallTargets=tall?tallAlignmentTargets(this.app.adapter,this.current):null;
  const machine=['base-oven','base-dishwasher','tall-appliance','tall-fridge','tall-cargo'].includes(f.id);
  if(f.kitchenSample&&!['size','materials'].includes(this.tab))this.tab='size';
  const lift=liftFamily(f);
  this.liftMeter=null;
  if(lift&&['inside','shelves','handles','hardware','light'].includes(this.tab))this.tab='size';
  if(f.id==='wall-loft')this.title.textContent=lift?'Верхний шкаф · Blum '+lift.name:'Антресоль · газлифт';
  this.dialog.dataset.section=this.tab;
  this.refreshHanger=null;this.updateArmDrawing=null;this.updateCornerWidth=null;this.cargoControls=null;this.wallGapInfo=null;this.form.replaceChildren();
  for(const b of this.tabs.children){
   if(b.dataset.tab==='inside')b.textContent=sink?'Мойка':basket||own||dryer||f.id==='wall-swing'?'Наполнение':'Полки';
   b.hidden=f.kitchenSample?!['size','materials'].includes(b.dataset.tab):(b.dataset.tab==='light'&&['base-dishwasher','base-oven','tall-fridge'].includes(f.id))||(b.dataset.tab==='handles'&&(f.id==='tall-open'||Boolean(f.sinkDrawer)));
   if(f.id==='wall-loft'&&b.dataset.tab==='inside')b.hidden=!!lift;
   if(b.dataset.tab===this.tab)b.setAttribute('aria-current','step');
   else b.removeAttribute('aria-current');
  }
  const locked=this.inherited&&!this.manual;
  if(this.inherited){
   const options=el('div');options.className='ai-presets';
   if(!this.manual)options.append(button('Ручной режим',()=>{this.manual=true;this.render();}));
   if(this.manual)options.append(button('Вернуть параметры кухни',()=>{
    const a=this.app.adapter,carrier=this.current?.items.find(it=>it.countertopDepthMm!=null);
    const reset={...f,pullMap:null,kitchenOverrides:[],drawerPins:[],drawerLengths:[],drawerHeights:[]};
    if(f.hiddenDrawer)reset.hiddenDrawer={system:f.hiddenDrawer.system,behind:1,autoBox:true,autoPosition:true};
    this.fields=plannedCabinetFields(a,reset,this.planning,carrier);
    this.beforeTW=null;this.pullBrand=this.fields.kitchenKB||this.fields.kitchenModusFit?'Modus':brandOf(this.fields.handle);this.handleFamily='all';this.originalFields=structuredClone(this.fields);this.manual=false;this.changedRoles.clear();this.render();
   }));
   this.form.append(options);
  }
  articleSearch(this.form,this.form,()=>this.hardwareDirectory());
  if(this.tab==='body'){
   const build=f.build??standardBuild();
   const read=assemblyOptions(this.form,build,{title:'Конструктив и крепёж корпуса',fit:fitsFor(f.id),
    rails:base,depth:f.depth,base:base||isTall(f.id)?'overlay':'inset',
    change:()=>{f.build=read();this.draw();}});
   gapControls(this.form,'Зазоры фасадов',f.facadeGaps,g=>{f.facadeGaps=customGaps(g);this.draw();});
  }
  const grid=el('div');grid.className='ai-kitchen-grid';this.form.append(grid);
  if(basket&&this.tab==='inside')grid.classList.add('ai-pullout-settings');
  const number=(key,name,value,min,max,change,step=1)=>{
   const i=el('input');i.type='number';Object.assign(i,{name:key,value,min,max,step,required:true});const label=el('label',name);i.setAttribute('aria-label',name);label.append(i);grid.append(label);
   i.oninput=()=>{change(i.valueAsNumber);if(f.sinkDrawer&&['height','width','depth'].includes(key))f.sinkDrawer.measured=false;this.draw();};return i;
  };
  const select=(key,name,value,options,change)=>{
   const s=el('select');s.name=key;s.setAttribute('aria-label',name);
   for(const [v,label,disabled] of options){const opt=new Option(label,String(v));opt.disabled=disabled===true;s.add(opt);}s.value=String(value);
   const label=el('label',name);label.append(s);grid.append(label);
   s.onchange=()=>{change(s.value);this.render();};return s;
  };
  if(vmud(f)&&['size','inside'].includes(this.tab))this.upperTurn(grid,number,select);
  if(f.kitchenSample&&this.tab==='size'){
   const micro=f.kitchenSample==='microwave',pantry=f.kitchenSample==='pantry';
   const detail=micro?kitchenSamples.microwave.detail:pantry?'3 внутренних ящика · петли BLUM 71B7550':'Опорная полка на конфирматах';
   const hint=el('p',detail+' · ручки 79080');hint.className='ai-span';grid.append(hint);
   if(!micro){
    const systems=sampleSystems(f.kitchenSample);
    const options=systems.map(id=>{
     const product=metalDrawerSystems[id];
     const title=(id.startsWith('aq-')?'Westline ':'')+product.name+' · '+product.finish;
     return [id,title];
    });
    const chosen=f.sampleSystem??systems[0];
    const system=select('sampleSystem','Система шуфляд · 450 мм',chosen,options,v=>f.sampleSystem=v);
    system.parentElement.className='ai-span';
    if(systems.includes(chosen)){
     // The trial openings have fixed faces. Resolve the 450 kit independently
     // of the current draft depth, which is validated on rebuild.
     const {size}=drawerKit(chosen,0,pantry?185.5:177);
     const kit=size.kits.find(k=>k.length===450&&!k.missing);
     const articles=kit.hardware.map(row=>row.article?.split(/\s/)[0]).filter(Boolean);
     const sample=el('div'),image=el('img'),description=el('div');
     sample.className='ai-span drawer-sample-kit';image.src=drawerSeriesPhoto(chosen);
     image.alt='Фото серии '+metalDrawerSystems[chosen].name;
     image.addEventListener('error',()=>{image.hidden=true;},{once:true});
     description.append(el('strong',metalDrawerSystems[chosen].name+' · '+metalDrawerSystems[chosen].finish),
      el('small','Фото серии · комплект на ящик '+articles.join(' · ')));
     sample.append(image,description);grid.append(sample);
    }
   }
   number('width','Ширина корпуса, мм',f.width,micro?600:450,pantry||micro?600:1200,v=>f.width=v).readOnly=micro;
   number('height','Высота корпуса, мм',f.height,pantry?1600:micro?650:600,pantry?2400:1200,v=>f.height=v);
   number('depth','Глубина корпуса, мм',f.depth,micro?300:500,micro?450:650,v=>f.depth=v);
   if(micro)number('elevation','Установка от пола, мм',f.elevation,1,3000,v=>f.elevation=v);
   if(pantry||micro)select('swing','Петли '+f.hinge,f.swing,[['left','Слева'],['right','Справа']],v=>{f.swing=v;f.hingeSettings=null;});
   else{
    number('worktopDepth','Глубина столешницы, мм',f.worktopDepth,500,1200,v=>f.worktopDepth=v);
    grid.append(el('p','Петли '+f.hinge+' · две двери · наружная шуфляда'));
   }
  }else if(this.tab==='size'){
   if(f.id==='base-oven')this.ovenChoices(grid);
   const {width:widthLimits,height:heightLimits,depth:depthLimits}=lift??cabinetSizeLimits(f.id);
   if(f.id==='wall-loft'&&!this.current&&this.loftHosts.length){
    select('loftHost','На крышку шкафа',f.loftHost,this.loftHosts.map(h=>[h.id,h.name]),id=>{
     this.fields=kitchenLoftFields(f,this.loftHosts.find(h=>h.id===id),this.loftProjection);
    });
   }
   if(dryer)number('width','Ширина корпуса, мм',f.width,...widthLimits,v=>setDryerBody(f,v)).onchange=()=>this.render();
   else if(basket)select('width','Ширина корпуса, мм',f.width,pulloutWidths(f.id).map(n=>[n,n]),v=>setBasketWidth(f,Number(v)));
   else if(f.id==='tall-cargo')grid.append(el('p','Ширина корпуса '+f.width+' мм по выбранной колонне'));
   else if(f.id==='base-dishwasher')select('width','Ширина посудомойки, мм',f.width,widthLimits.map(n=>[n,n]),v=>f.width=Number(v));
   else if(machineModels.includes(f.id)){
    machineControls(this,grid,number,select);
    if(f.id==='base-oven'&&this.originalHob){
     select('keepHob','Варочная панель над духовкой',this.fixture?'on':'off',
      [['on','Сохранить · '+this.originalHob.width+' мм'],['off','Убрать варочную панель']],v=>this.fixture=v==='on'?this.originalHob:null);
    }
    grid.append(el('p','Ширина модуля '+f.width+' мм'));
   }
   else number('width','Ширина корпуса, мм',f.width,...widthLimits,v=>{
    f.width=v;
    if(f.id==='base-corner'&&Number.isInteger(v))this.preferredCornerWidth=v;
    if(f.id==='wall-swing'&&v>600&&v<=widthLimits[1]&&f.swing!=='pair'){
     const doors=this.form.elements.namedItem('swing');
     if(doors?.querySelector('option[value=pair]')){
      f.swing='pair';f.hingeSettings=null;doors.value=f.swing;
     }
    }
   });
    {
     this.wallGapInfo=el('div');this.wallGapInfo.className='ai-span';this.wallGapInfo.dataset.kitchenWallGaps='';
     this.wallGapInfo.setAttribute('aria-live','polite');grid.append(this.wallGapInfo);
    }
   const depth=number('depth',f.id==='base-corner'?'Глубина корпуса угловой тумбы, мм':'Глубина боковины, мм',f.depth,...depthLimits,v=>this.editDepth(f,'depth',v));
   depth.readOnly=Boolean(f.tallAlignment?.front||f.workshop?.wallReference);
   if(base){
    number('worktopDepth',f.id==='base-corner'?'Глубина столешницы основного ряда, мм':'Глубина столешницы, мм',f.worktopDepth,200,1200,v=>this.editDepth(f,'worktopDepth',v));
    if(this.linkedTop)grid.append(el('small','При изменении глубины оставляем 50 мм от стены и 40 мм на фасад со свесом. Отступ можно задать вручную.'));
    this.stockBox=el('fieldset');this.stockBox.className='ai-picker ai-span';
    this.stockBox.dataset.worktopStock='';grid.append(this.stockBox);
    if(f.offsets)number('plinthSetback','От закрытого фасада до цоколя, мм',f.offsets.plinth,0,300,v=>{f.offsets={...f.offsets,plinth:v};f.autoPlinth=false;},.5);
    number('worktopRear','От стены до заднего торца боковины, мм',kitchenBodyRearGap(f),0,300,v=>{f.rearGap=v;this.depthOptions.rear=v;},.5);
    const h=kitchenFootHeight(f);
   const installed=number('installed','От пола до низа столешницы, мм',f.height+h,...heightLimits.map(mm=>mm+h),v=>f.height=v-h);
    installed.readOnly=locked;
    const presets=el('div');presets.className='ai-presets';presets.hidden=locked;
    for(const value of [820,900])presets.append(button(value+' мм',()=>{f.height=value-h;installed.value=value;this.draw();}));grid.append(presets);
    select('heightScope','Применить высоту',this.heightScope,[['one','Этот шкаф'],['row','Весь нижний ряд'],['selected','Выбранные нижние шкафы']],v=>this.heightScope=v).disabled=locked;
    const members=lowerMembers(this.app.adapter.items),gid=this.current?.metadata.group_id??this.replaceSource?.item_id;
    if(this.heightScope==='row')grid.append(el('p','В ряду шкафов: '+kitchenRow(members,gid).length));
    if(this.heightScope==='selected'){
     const list=el('fieldset'),legend=el('legend','Шкафы для изменения высоты');list.append(legend);list.className='ai-span';
     for(const m of members.filter(m=>m.id!==gid)){
      const l=el('label'),box=el('input');box.type='checkbox';box.checked=this.chosenIds.has(m.id);box.onchange=()=>box.checked?this.chosenIds.add(m.id):this.chosenIds.delete(m.id);l.append(box,document.createTextNode(m.name+' · '+m.height+' мм'));list.append(l);
     }
     grid.append(list);
    }
   }else{
    const height=number('height',f.id==='tall-cargo'?'Высота без опор, мм':'Высота корпуса, мм',
     f.height,...heightLimits,v=>f.height=v);
    height.readOnly=locked||Boolean(f.workshop?.alignment?.upper||f.tallAlignment?.top||f.workshop?.mount?.fridge);
    if(isTall(f.id))grid.append(el('p','Низ корпуса на опорах '+kitchenFootHeight(f)+' мм'));
    else{
     number('elevation','Низ от пола, мм',f.elevation,0,4800,v=>f.elevation=v).readOnly=locked||f.id==='wall-loft'&&!this.current&&!!f.loftHost;
     if(this.inherited)select('upperTop','Примыкание к потолку',f.upperTop,[
       ['open','Оставить зазор'],['ceiling','До потолка'],
       ...(f.upperTop==='filler'?[['filler','Сохранённая фальшпанель']]:[]),
       ...(f.upperTop==='trim'?[['trim','Карниз']]:[])
      ],v=>{f.upperTop=v;if(v==='ceiling')f.height=this.app.adapter.room.height-f.elevation;}).disabled=locked;
    }
   }
   if(tall)this.tallControls(grid);
   if(f.id==='wall-loft'){
    const separate=!this.current&&!f.loftHost;
    if(lift){
     const bar=el('div');bar.className='ai-span mf-lift-meter';
     const limit=el('small'),slider=el('input'),part=el('strong');
     slider.type='range';slider.step='1';slider.setAttribute('aria-label','Потянуть ширину шкафа, мм');
     slider.oninput=()=>{
      const width=this.form.elements.namedItem('width');
      width.value=slider.value;width.dispatchEvent(new Event('input'));
     };
     const setRange=(min,max)=>{
      slider.min=min;slider.max=max;slider.value=f.width;slider.disabled=min===max;
      limit.textContent='Ширина '+min+'–'+max+' мм  ·  Высота '+lift.height.join('–')+' мм  ·  Глубина от '+lift.depth[0]+' мм';
     };
     bar.append(limit,slider,part);grid.append(bar);
     this.liftMeter=spec=>{
      const {min,max}=spec?liftWidths(spec):{min:lift.width[0],max:lift.width[1]};
      setRange(min,max);
      part.textContent=spec?f.width+' мм  ·  '+liftSummary(spec).label:'Проверьте размер и механизм';
      const caption=this.form.querySelector('.fitting-card figcaption');
      if(caption)caption.textContent='Blum '+lift.name+(spec?' · '+liftSummary(spec).code:'')+' · фото серии';
     };
    }
    if(!separate||lift)select('liftType','Механизм подъёма',f.single?.family??(f.hf?'hf':f.hk?'hk':'gas'),[...(separate?[]:[['gas','AKS · газлифт']]),['hk','Blum · AVENTOS HK top'],['hf','Blum · AVENTOS HF top · складной'],['HK-S','Blum · HK-S'],['HK-XS','Blum · HK-XS'],['HKi','Blum · HKi · врезной'],['HS','Blum · HS top · над шкафом'],['HL','Blum · HL top · параллельно']],v=>{
     const prior=f.hf||f.hk||f.single;
     delete f.hf;delete f.single;
     if(v==='HS'||v==='HL'||Object.hasOwn(compactRanges,v)){
      delete f.hk;delete f.loftLift;
      f.single={gramsM2:prior?.gramsM2??12600,handleG:prior?.handleG??0,choice:'auto',family:v};
      f.swing='left';f.shelves=0;f.autoShelves=false;
      f.facadeGaps={side:1.5,top:2,bottom:2,between:3};return;
     }
     if(v==='hf'){
      delete f.hk;delete f.loftLift;
      f.hf={gramsM2:prior?.gramsM2??12600,handleG:prior?.handleG??0,choice:'auto'};
      f.swing='left';f.shelves=0;f.autoShelves=false;
      f.facadeGaps={side:1.5,top:2,bottom:2,between:4};return;
     }
     if(v==='gas'){delete f.hk;return;}
     f.hk={choice:'auto',gramsM2:prior?.gramsM2??12600,handleG:prior?.handleG??0};
     f.swing='left';delete f.loftLift;
     f.facadeGaps={side:1.5,bottom:1.5,between:3,...f.facadeGaps,top:Math.max(f.facadeGaps?.top??0,2)};
    });
    if(f.single){
     const q=f.single,fam=q.family,hl=fam==='HL',compact=Object.hasOwn(compactRanges,fam);
     const pic=el('figure');pic.className='fitting-card';
     const codes=[...new Set((compact?compactRanges:liftOptions)[fam].map(v=>v[0]))];
     pic.append(Object.assign(el('img'),{src:'/account/planner/drawer-kit-photos/aventos-'+fam.toLowerCase()+(compact?'.jpg':'-top.jpg'),alt:'Силовой механизм Blum AVENTOS '+fam+(compact?'':' top'),width:144,height:96}),
      el('figcaption',compact?'Blum '+fam+' · фото серии':'Blum '+fam+' top · '+(hl?f.height<390?'22L2201':'22L2501':q.choice==='auto'?'22S2201 / 2501 / 2801':q.choice)+' · фото серии'));
     grid.append(pic);
     select('liftArticle',hl?'Рычаг':'Силовой механизм',q.choice,[['auto','Автоподбор по высоте и массе'],...codes.map(c=>[c,c])],v=>q.choice=v);
     if(fam==='HK-XS')select('compactSide','Установка подъёмника',q.side??'auto',[['auto','Автоподбор'],['left','Слева'],['right','Справа'],['both','С двух сторон']],v=>q.side=v);
     number('singleWeight','Масса 1 м² фасада, кг',q.gramsM2/1000,1,50,v=>q.gramsM2=Math.round(1000*v),0.001);
     number('singleHandle','Масса ручки, г',q.handleG,0,3000,v=>q.handleG=v);
     const note=el('p',compact?
      (fam==='HKi'?'Полуврезной монтаж, корпус 18 мм. Требуются фрезеровка и проверка навесов. В БАЗИСе показан монтажный габарит.':
      fam==='HK-XS'?'Механизм и верхние петли 110°. Автоподбор по умолчанию ставит один механизм слева, при LF от 1800 — пару.':'Пара механизмов с серыми заглушками. Используются артикулы Blum серии .02.')+
      ' Для расчёта усилия масса ручки учитывается дважды. В 3D показан пример движения.':(hl?'Фасад поднимается параллельно корпусу. Высота 300–580 мм.':'Фасад уходит над шкафом. Высота 350–800 мм.')+' Проверьте вес фасада с отделкой и карниз. Ручка в комплект не входит. В 3D показан пример движения.');
     note.className='ai-span';grid.append(note);
    }else if(f.hf){
     const pic=el('figure');pic.className='fitting-card';
     pic.append(Object.assign(el('img'),{src:hfImage,alt:'Силовой механизм Blum AVENTOS HF top',width:144,height:96}),
      el('figcaption','Blum HF top · '+(f.hf.choice==='auto'?'22F2201 / 22F2501 / 22F2801':f.hf.choice)+' · фото серии'));
     grid.append(pic);
     select('hfChoice','Силовой механизм',f.hf.choice,[['auto','Автоподбор по массе'],...hfOptions.map(([k,a,b])=>[k,k+' · LF '+a+'–'+b])],v=>f.hf.choice=v);
     number('hfWeight','Масса 1 м² фасада, кг',f.hf.gramsM2/1000,1,50,v=>f.hf.gramsM2=Math.round(1000*v),0.001);
     number('hfHandle','Масса ручки, г',f.hf.handleG,0,3000,v=>f.hf.handleG=v);
     const note=el('p','HF top складывает два равных фасада 18 мм вверх. Высота 480–1200 мм. Взвесьте материал с отделкой. Ручку учитываем один раз, отдельно от комплекта. Настройте ограничитель на 88°. В 3D показан пример движения.');
     note.className='ai-span';grid.append(note);
    }else if(f.hk){
     const pic=el('figure');pic.className='fitting-card';
     pic.append(Object.assign(el('img'),{src:hkImage,alt:'Механизм Blum AVENTOS HK top',width:144,height:96}),
      el('figcaption','Blum AVENTOS HK top · фото серии'));
     grid.append(pic);
     select('hkChoice','Силовой механизм',f.hk.choice,[['auto','Автоподбор по массе'],...hkOptions.map(([k,t])=>[k,k+' · пара '+t.pair+' · LF '+t.lo+'–'+t.hi])],v=>f.hk.choice=v);
     number('hkWeight','Масса 1 м² фасада, кг',f.hk.gramsM2/1000,1,50,v=>f.hk.gramsM2=Math.round(1000*v),0.001);
     number('hkHandle','Масса ручки, г',f.hk.handleG,0,3000,v=>f.hk.handleG=v);
     const note=el('p','Один фасад 18 мм. Сверьте массу 1 м² по материалу. Учитываем двойную массу ручки. Ручка в комплект не входит. Для верхнего зазора нужно от 2 мм. Ограничьте угол до 90° и проверьте свободное место перед шкафом.');
     note.className='ai-span';grid.append(note);
    }else{
    select('swing','Подъёмные фасады',f.swing,[['left','Один фасад'],['pair','Два фасада']],v=>f.swing=v);
    select('loftLift','Газлифт',f.loftLift??'',[['','По высоте проёма'],...availableRows(loftSpringOptions,f.loftLift,article=>{
     if(!springPlan({height:f.height,depth:f.depth,thickness:18,kitchenLiftArticle:article}))throw Error('Для газлифта '+article+' недостаточно места.');
    },grid)],v=>f.loftLift=v||undefined);
    }
   }
   else if(dryer)this.dryerDoors(select);
   else if(f.sinkDrawer)grid.append(el('small','Снизу две двери, сверху выдвижной фасад. Изменить исполнение можно в разделе «Мойка».'));
   else if(f.id==='base-corner'){
    const side=select('swing','Сторона угла',f.swing,[['left','Слева · петли слева'],['right','Справа · петли справа']],value=>{
     if(f.swing===value)return;
     f.swing=value;f.hingeSettings=null;this.hingeSide=value;
     if(this.returnArm?.id)this.returnDirty=true;
    });
    cornerHands(grid,value=>{side.value=value;side.onchange();},f.swing);
   }
   else if(hasDoors&&!vmud(f)&&!basket?.attached)select('swing','Открывание',f.swing,[['left','Петли слева'],['right','Петли справа'],...(!corner&&!['tall-appliance','tall-cargo'].includes(f.id)?[['pair','Две двери']]:[])],v=>{f.swing=v;f.hingeSettings=null;delete f.vitrineLeftWidth;});
   if(glass&&f.swing==='pair'){
    const manual=f.vitrineLeftWidth!=null;
    select('vitrineWidths','Ширина створок',manual?'manual':'equal',[['equal','Одинаковые'],['manual','Индивидуальные']],v=>{
     if(v==='manual')f.vitrineLeftWidth=vitrineWidths(f)[0];
     else delete f.vitrineLeftWidth;
    });
    if(manual){
     const update=()=>{right.value=vitrineWidths(f)[1];};
     number('vitrineLeftWidth','Левая створка, мм',f.vitrineLeftWidth,.5,600,v=>{f.vitrineLeftWidth=v;update();},.5);
     const right=number('vitrineRightWidth','Правая створка, мм',vitrineWidths(f)[1],.5,600,()=>{},.5);
     right.readOnly=true;
     this.form.elements.namedItem('width')?.addEventListener('input',update);
     grid.append(el('small','Правая створка рассчитывается по остатку с учётом зазоров.'));
    }
   }
  }
  if(this.tab==='body'){
   edgingControls(this.form,f.edging,value=>{f.edging=value;this.draw();});
   if(f.id==='tall-cargo')grid.append(el('p','Нижняя направляющая крепится к дну. Верхняя крепится к крыше или к единственной верхней полке.'));
   else if(machine)grid.append(el('p',f.id==='base-dishwasher'?'На краю ряда добавляется наружная боковина до пола. Чистый проём техники сохраняется.':'Под технику предусмотрен открытый канал сзади. Полки под приборами отступают от задней плоскости корпуса на 50 мм.'));
   else if(sink||corner&&f.workshop.sink)grid.append(el('p','За мойкой оставлен открытый проём для подвода воды и слива.'));
   else{
    const mount=f.backMount,method=f.backThickness?'board':mount?.kind==='rabbet'?'quarter':mount?.layout??'overlay';
    const options=[['overlay','Накладная ЛХДФ 3 мм'],['sides','Паз в боковинах · ХДФ под гвозди'],['perimeter','Паз по кругу'],['quarter','Четверть']];
    if(f.id==='base-swing')options.push(['board','Вкладная ЛДСП 18 мм']);
    select('backMount','Задняя стенка',method,options,v=>{
     const usesBoard=v==='board';
     if(usesBoard!==Boolean(f.backThickness)&&f.materials?.parts)delete f.materials.parts.back;
     f.backThickness=usesBoard?18:undefined;
     f.backMount=['overlay','board'].includes(v)?null:defaultBackMount(v==='quarter'?'right':v);
     if(f.id.startsWith('wall-')){
      if(!f.hanger||(!['sides','perimeter'].includes(v)&&['63467','66754'].includes(f.hanger))||
         v!=='overlay'&&f.hanger==='84457')f.hanger='auto';
      f.backMount=hangerBack(f.backMount,f.hanger);
     }
    }).disabled=locked;
    if(mount&&!locked){
     const fields={...f,thickness:18,back:true,recipe:base?'base':'wall',bottomFit:base?'overlay':'inset'};
     backMountControls({fields,form:this.form,changed:()=>{this.refreshHanger?.();this.draw();},select:(parent,label,options,value,assign)=>{
      const node=el('label',label),control=el('select');control.setAttribute('aria-label',label);
      for(const [id,name] of options)control.add(new Option(name,id));control.value=value;
      control.onchange=()=>assign(control.value);node.append(control);parent.append(node);
     }});
     if(base&&method==='perimeter')this.form.append(el('p','Сверху паз проходит в задней горизонтальной царге.'));
    }
   }
  }
  if(this.tab==='inside'&&(basket||sink)){
   if(sink){
    const choices=pulloutChoices('base-sink').filter(p=>p.key===f.basketKey||p.width===f.width&&p.depth<=f.depth-18);
    const drawer=f.sinkDrawer;
    const sinkKit=select('sinkKit','Наполнение под мойку',drawer?'blum-'+drawer.model:basket?.key??'',
     [['','Свободно · распашные двери'],...Object.entries(sinkTypes).filter(([id])=>id===drawer?.model||f.width>=600&&f.width<=1200&&sinkLengths(sinkSettings(id)).some(n=>n+5<=f.depth)).map(([v,name])=>['blum-'+v,name]),
      ...choices.map(p=>[p.key,'GEO X '+p.width+' мм · '+p.litres+' л'])],key=>{
      delete f.basketKey;delete f.basketArticle;delete f.sinkDrop;delete f.basketCount;delete f.sinkDrawer;
      if(!key)return;
      if(key.startsWith('blum-')){
       f.sinkDrawer=sinkSettings(key.slice(5),drawer);
       Object.assign(f,{handle:'118124',swing:'pair',shelves:0,hingeSettings:null});
       this.showOpen=true;
       if(!f.materials.drawer)this.useDrawerBoard(f);
       return;
      }
      selectBasket(f,choices.find(p=>p.key===key));
      if(!appliedKitchenPull(doorHardware[f.handle]))f.handle='118124';
     });
    sinkKit.parentElement.classList.add('ai-span');
    if(!basket&&!drawer)grid.append(el('small','Ящики Blum от 600 мм. GEO X для 350, 400 и 450 мм. При необходимости меняется ширина корпуса.'));
    if(drawer){
     const q=drawer;
     const change=(k,v)=>{q[k]=v;q.measured=false;const c=this.form.elements.namedItem('sinkMeasured');if(c)c.checked=false;};
     const note=el('small','Сверху выдвижной фасад, снизу две двери. Открывание за профиль Gola.');
     note.className='ai-span';grid.append(note);
     select('sinkFinish','Цвет ящика Blum',q.finish,Object.entries(sinkColors(q.model)).filter(([v])=>sinkLengths({...q,finish:v}).length),v=>{
      change('finish',v);q.guide=0;if(!f.materials.drawer)this.useDrawerBoard(f);
     });
     select('sinkGuide','Направляющие, мм',q.guide,[[0,'Авто · максимальная длина'],...availableRows(sinkLengths(q).map(n=>[n,n+' мм'+(q.model.startsWith('tb')?' · 578.'+n+'1M':'')]),q.guide,n=>sinkPlan({width:f.width,depth:f.depth,height:f.height,sinkDrawer:{...q,guide:n}}),grid)],v=>change('guide',Number(v)));
     for(const [k,name,min,max] of [
      ['bowl','Высота чаши от низа столешницы, мм',1,2000],['pipesWidth','Ширина сифона с трубами, мм',1,1200],
      ['pipesDepth','До переднего края труб от задней плоскости корпуса, мм',1,1200],['offset','Смещение от центра, мм (− влево, + вправо)',-600,600],
      ['gap','Запас с каждой стороны, мм',1,100]])number('sink-'+k,name,q[k],min,max,v=>change(k,v));
     if(q.model==='m')for(const [k,side] of [['left','слева'],['right','справа']])
      select('sink-'+k,'Дно '+side+', мм',q[k],[[0,'Авто'],...Array.from({length:31},(_,i)=>[i+125,i+125])],v=>change(k,Number(v)));
     const report=el('p');report.className='ai-span';report.dataset.sinkReport='';report.setAttribute('aria-live','polite');
     const label=el('label','Замеры чаши, сифона и труб проверены');label.className='ai-span ai-sink-confirm';
     const confirm=el('input');confirm.type='checkbox';confirm.name='sinkMeasured';confirm.checked=q.measured;
     confirm.onchange=()=>{q.measured=confirm.checked;this.draw();};label.prepend(confirm);
     const help=el('small','Проект можно сохранить. Для выгрузки в БАЗИС подтвердите замеры.');
     help.className='ai-span';grid.append(report,label,help);
    }
   }
   if(basket){
    const change=p=>{
     selectBasket(f,p);
     if(p.attached&&!appliedKitchenPull(doorHardware[f.handle]))f.handle='118124';
     this.showOpen=true;this.render();
    };
    if(sink){
     number('sinkDrop','От низа столешницы до нижней точки чаши с сифоном, мм',f.sinkDrop??'',1,3000,v=>f.sinkDrop=v);
     grid.append(el('p','Замерьте вместе с отводами над контейнерами. Остаётся не более '+(f.height-18-basket.height)+' мм под мойку и сифон.'));
    }else if(basket.mount||pulloutWidths(f.id).length>1){
     select('pulloutWidth','Ширина корпуса, мм',f.width,pulloutWidths(f.id).map(n=>[n,n===151?'151 · проём 115':n]),v=>setBasketWidth(f,Number(v)));
    }
    const list=el('div');list.className='ai-hinge-grid ai-pullout-grid';
    for(const p of pulloutChoices(f.id,f.basketKey)){
     if(p!==basket&&(p.width!==f.width||fitIssue(()=>{
      const draft=structuredClone(f);selectBasket(draft,p);
      if(sink)draft.sinkDrop??=1;
      if(p.attached&&!appliedKitchenPull(doorHardware[f.handle]))draft.handle='118124';
      basketLayout(kitchenSpec(draft));
     })))continue;
     const label=basketLabel(p),card=button('',()=>change(p));
     card.dataset.basket=p.key??p.article;
     card.setAttribute('aria-pressed',String(p===basket));card.setAttribute('aria-label',label);
     card.append(productCard('/account/planner/'+p.photo,label+(p.sample?' · Образец БАЗИС':'')));list.append(card);
    }
    this.form.append(list);
    const active=list.querySelector('[aria-pressed=true]');
    if(active)list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
    if(!basket.mount)select('basketCount','Количество корзин',f.basketCount,[1,2,3].map(n=>[n,n]),v=>f.basketCount=Number(v));
    if(f.width===150){
     const note=el('div');note.className='ai-span';
     note.append(el('p','Для FOCUS и ICON нужно 115 мм между стойками. В корпусе 150 мм с двумя боковинами по 18 мм не хватает 1 мм.'),
       button('Увеличить до 151 мм и показать FOCUS и ICON',()=>change(pulloutChoices(f.id).find(p=>p.width===151))));
     grid.append(note);
    }
    grid.append(el('p','Полезная глубина от '+basket.depth+' мм · высота проёма от '+basket.height+' мм.'));
    if(!basket.attached)grid.append(el('p','Сначала откройте дверь, затем выдвигайте корзину. Проверьте зазор у петли.'));
    if(basket.adjust)grid.append(el('p','Перед выдвижением выставите два задних стабилизатора по боковинам. См. шаг 7 схемы AKS.'));
    if(basket.sample)grid.append(el('p','Габариты и присадка сняты с образца мастерской. Сверьте комплект перед сверлением.'));
    if(basket.litres&&!sink)grid.append(el('p','Для монтажа под мойкой откройте «Нижний под мойку» и укажите габарит сифона.'));
    const details=el('details');details.className='ai-pullout-info';
    details.append(el('summary','Монтаж и присадка · '+basket.article));
    const sites={left:'Левая стойка',right:'Правая стойка',bottom:'Дно',face:'Фасад'};
    for(const [panel,name] of Object.entries(sites)){
     const pts=basket.holes.filter(([surface])=>surface===panel);
     if(!pts.length)continue;
     const axes=panel==='face'?'от левого края проёма и монтажного уровня':panel==='bottom'?'от левой стойки и переднего торца':'от переднего торца и монтажного уровня';
     const inset=panel==='face'&&basket.mount==='right'?f.width-36-basket.span:0;
     details.append(el('p',name+' · '+axes+', мм. '+pts.map(([,x,y])=>Number((x+inset).toFixed(2))+' × '+y).join(', ')));
    }
    const pitch=Math.floor((f.height-36)/f.basketCount);
    const levels=Array.from({length:f.basketCount},(_,i)=>i*pitch);
    details.append(el('small','Монтажные уровни от верха дна, мм · '+levels.join(', ')+'. '+basket.file));
    for(const [url,label] of [[basket.diagram,'Монтажная схема'],[basket.url,'Карточка поставщика']]){
     if(!url)continue;
     const link=el('a',label);link.href=url;link.target='_blank';link.rel='noopener';details.append(link);
    }
    this.form.append(details);
   }
  }
  if(own&&['inside','size'].includes(this.tab)){
   if(corner&&!vmud(f)){const blind=number('blind','Глухая часть вместе с блендой, мм',f.workshop.blind,150,900,v=>f.workshop.blind=v,.5);
    if(f.id==='wall-corner'){
     const o=f.workshop,choices=upperCornerTargets(this.app.adapter,this.current);
     const opts=choices.map(p=>[p.id,p.name+' · '+p.depth+' мм']);
     const refresh=()=>{
      o.cornerFinish??='edge';o.blindMode??='auto';
      alignUpperCorner(f,choices);
     };
     select('wallReference','Глубина по верхнему шкафу',o.wallReference??'',[['','Задать вручную'],...opts],id=>{
      if(id)o.wallReference=id;else delete o.wallReference;
      refresh();
     });
     const arm=o.returnReference??(o.returnDepth!=null?'custom':'same');
     select('returnReference','Глубина примыкания',arm,[['same','Как у основного ряда'],['custom','Задать вручную'],...opts],v=>{
      delete o.returnReference;delete o.returnProjection;delete o.returnDepth;
      if(v==='custom')o.returnDepth=f.depth;else if(v!=='same')o.returnReference=v;
      o.blindMode='auto';refresh();
     });
     if(arm==='custom')number('returnDepth','Глубина второго ряда, мм',o.returnDepth,200,1200,n=>o.returnDepth=n);
     select('blindMode','Расчёт глухой части',o.blindMode??'manual',[['auto','По глубине примыкания'],['manual','Задать вручную']],v=>{o.blindMode=v;refresh();});
     const finish=select('cornerFinish','Разворот планок',o.cornerFinish??'saved',[
      ...(!o.cornerFinish?[['saved','Сохранённое положение']]:[]),['edge','На торец · две планки 64 мм'],['applied','Накладная · одна планка 64 мм']],v=>{o.cornerFinish=v;refresh();});
     kitchenPictureChoices(grid,finish,v=>'ai-corner-joint-'+v);
     const convert=button('Перейти на ВМУД1 · планки 50 мм',()=>{
      f.swing=f.swing==='left'?'right':'left';f.hinge='18845';f.hingeSettings=null;
      f.workshop={cornerFinish:'vmud',blindMode:'auto'};
      resolveUpperCorner(this.app.adapter,f,this.current);this.render();
     });
     convert.className='ai-span';grid.append(convert);
     const range=el('p');range.className='ai-span';grid.append(range);
     this.updateCornerWidth=()=>{
      blind.readOnly=o.blindMode==='auto';
      if(blind.readOnly){alignUpperCorner(f,choices);blind.value=String(o.blind);}
      const {min,max}=cornerWidthRange(o.blind);
      range.textContent='Глухая часть '+o.blind+' мм · проём '+(f.width-o.blind)+' мм · ширина шкафа '+min+'–'+max+' мм.';
     };
    }
    if(f.id==='base-corner'){
     const arm=this.returnArm;
     if(!arm?.id&&!arm?.library&&!this.returnDirty){
      select('blindMode','Расчёт глухой части',f.workshop.blindMode??'manual',[['auto','По ширине корпуса'],['manual','Задать вручную']],v=>{
       f.workshop.blind=cornerBlindForWidth(resizeDetachedCorner(f,this.current?.metadata.spec.width));
       f.workshop.blindMode=v;
       if(v==='auto'){delete f.workshop.returnDepth;delete f.workshop.returnProjection;}
      });
     }
     const range=el('p');grid.append(range);
     this.updateCornerWidth=()=>{
      const attached=this.returnDirty||arm?.id||arm?.library;
      const automatic=!attached&&f.workshop.blindMode==='auto';
      const basis=attached?f:resizeDetachedCorner(f,this.current?.metadata.spec.width);
      const value=attached&&arm?.fields?blindFromReturn(f,arm.fields):cornerBlindForWidth(basis);
      blind.readOnly=Boolean(attached||automatic);
      if(blind.readOnly)blind.value=Number.isFinite(value)?value:'';
      const {min,max}=cornerWidthRange(value);
      const required=magicOpening(f.workshop.magicCorner,f.swing,f.hingeSettings?.['door-'+f.swing]?.article??f.hinge);
      range.textContent=f.workshop.magicCorner&&Number.isFinite(value)?'Чистый проём '+(f.width-value-18)+' мм. Для корзин нужно от '+required+' мм.':automatic?'Проём двери от 300 мм. Глухая часть подбирается под ширину корпуса.':
       Number.isFinite(value)?'С этой глухой частью ширина корпуса от '+min+' до '+max+' мм.':'';
     };
     const choose=v=>{
      f.workshop.sink=v==='sink';f.shelves=v==='shelf'?1:0;
      this.fixture=f.workshop.sink?defaultFixture('sink'):null;
      if(magicCorners[v]){f.workshop.magicCorner=v;this.showOpen=true;}
      else delete f.workshop.magicCorner;
     };
     const kits=[magicCorners['114073'],magicCorners['112515']],chosen=magicCorners[f.workshop.magicCorner];
     select('cornerContent','Наполнение угла',f.workshop.magicCorner??(f.workshop.sink?'sink':'shelf'),
      [['shelf','С полкой'],['sink','Под мойку'],...kits.map(p=>[p.article,'Магический угол '+p.series+' · '+p.article])],choose);
     if(this.tab==='inside'){
      const list=el('fieldset');list.className='ai-span';list.append(el('legend','Магические углы PRIME by AKS'));
      const cards=el('div');cards.className='ai-hinge-grid';
      for(const p of kits){
       const card=button('',()=>{choose(p.article);this.render();});
       card.dataset.magicCorner=p.article;card.setAttribute('aria-pressed',String(chosen===p));
       card.append(productCard('/account/planner/'+p.photo,p.series+' 900 · графит · арт. '+p.article));cards.append(card);
      }
      list.append(cards);
      const hand=magicSide(f.swing)==='left'?'слева':'справа';
      const min=magicOpening(chosen?.article,f.swing,f.hingeSettings?.['door-'+f.swing]?.article??f.hinge);
      list.append(el('p','Проём '+hand+'. Исполнение подбирается по стороне двери. Минимальный проём '+min+' мм'+(min>450?' с учётом петли':'')+', глубина внутри 530 мм, высота 650 мм.'));
      if(chosen){
       list.append(el('p','Крепление на дно · 4 отверстия Ø3 × 3 мм. От боковины внутри 29 и 615 мм, от переднего края 107 и 467 мм.'));
       for(const [text,href] of [['Схема монтажа AKS',chosen.scheme],['Карточка поставщика',chosen.source]]){
        const link=el('a',text);Object.assign(link,{href,target:'_blank',rel:'noopener'});list.append(link,' ');
       }
      }
      grid.append(list);
     }
     select('cornerLayout','Положение угла',f.workshop.cornerLayout??'saved',[...(f.workshop.cornerLayout?[]:[['saved','Как в сохранённой тумбе']]),['auto','По выбранной ручке'],['profile','Под Gola или врезную ручку'],['handles','Двойная бленда 50 × 50 мм']],v=>{if(v==='saved')delete f.workshop.cornerLayout;else f.workshop.cornerLayout=v;});
     const handles=handleCorner(cornerDesign(f));
     if(!handles){
     const finish=select('cornerFinish','Примыкание угла',f.workshop.cornerFinish,[['edge','Бленда на торец'],['applied','Накладная бленда']],v=>f.workshop.cornerFinish=v);
     kitchenPictureChoices(grid,finish,v=>'ai-corner-joint-'+v);
     if(f.workshop.cornerFinish==='edge')number('edgeDepth',(['118124','67698','75975'].includes(f.handle)?'Ширина лицевой бленды, мм':'Глубина бленды на торец, мм'),f.workshop.edgeDepth,1,f.depth,v=>f.workshop.edgeDepth=v);
     }
     if(this.tab==='size'&&this.returnArm&&!this.returnArm.library)this.returnControls(grid,number,select);
     grid.append(el('p',handles?'Лицевая планка заподлицо с соседним фасадом, за ней вплотную стоит корпусная. Задний упор примыкает к заднему краю соседней боковины.':'Фальшпланка '+WORKSHOP_CORNER.fillerWidth+' мм. Её кромка выступает на '+WORKSHOP_CORNER.frontReveal+' мм от фасада соседнего ряда в сторону угловой двери. Бленда из ДСП 18 мм примыкает к боковине вплотную.'));
    }}
   if(f.id==='tall-appliance'){
    if(this.tab==='inside')this.penalBackControls(grid);
    this.penalControls(grid,number,select);
   }
   if(f.id==='tall-cargo'){
    const align=select('cargoAlign','Выравнивание верха',f.workshop.cargoAlign,[
     ['auto','По соседнему шкафу'],['manual','Высота вручную']
    ],v=>f.workshop.cargoAlign=v);
    if(f.tallAlignment?.top)align.parentElement.hidden=true;
    const list=el('fieldset');list.className='ai-span';list.append(el('legend','Выдвижная колонна'));
    const cards=el('div');cards.className='ai-hinge-grid';
    for(const p of Object.values(tallCargo)){
     const card=button('',()=>{f.workshop.cargo=p.article;f.width=p.width;this.render();});
     card.setAttribute('aria-pressed',String(f.workshop.cargo===p.article));
     card.append(productCard('/account/planner/'+p.photo,p.series+' · '+p.width+' мм · графит · арт. '+p.article));cards.append(card);
    }
    list.append(cards);
    grid.append(list);
    const storage=select('cargoMode','Место над колонной',f.workshop.cargoAuto?'auto':f.workshop.cargoMode,[
     ['auto','Полка при свободной высоте больше 200 мм'],['center','Без полки · единый фасад'],
     ['shelf','Одна верхняя полка'],['upper','Отдельный верхний модуль']
    ],v=>{f.workshop.cargoAuto=v==='auto';f.workshop.cargoMode=v==='auto'?'center':v;});
    const info=el('p');info.className='ai-span';info.dataset.cargoClearance='';
    grid.append(info);
    if(f.workshop.cargoMode==='upper'&&this.tab==='size'){
     select('cargoUpperSwing','Дверь верхнего модуля',f.swing,[['left','Петли слева'],['right','Петли справа']],v=>f.swing=v);
    }
    this.cargoControls={align,storage,info};
   }
   if(f.id==='base-drawer-unit')select('drawers','Количество шуфляд',f.workshop.drawers,[[2,'Две'],[3,'Три']],v=>{f.workshop.drawers=Number(v);if(v==='3'){f.lowerDryers=[];delete f.hiddenDrawer;this.previewHidden=false;}});
   if(this.tab==='inside'&&['base-drawer-unit','tall-appliance'].includes(f.id)){
    const list=el('div');list.className='ai-span';
    const layout=f.id==='tall-appliance'?alignedPenalFields(f,this.app.adapter.items,kitchenFootHeight(f),this.current?.metadata.group_id):f;
    const trial=changes=>previewDrawerFit(kitchenSpec({...layout,...changes}));
    let actual;
    try{actual=trial({});}catch{/* Keep the controls available for correcting the size. */}
    const control=(parent,...args)=>{
     const input=select(...args);parent.append(input.parentElement);return input;
    };
    const manual=!locked;
    const series=control(list,'drawerSeries','Система шуфляд тумбы',f.drawerSeries,
     [['','Выбор по ящикам'],...availableRows(drawerSeriesOptions,f.drawerSeries,id=>trial({drawerSeries:id}),list)],v=>{
      f.drawerSeries=v;
      if(!v&&actual)f.drawerSystems=actual.faces.map(face=>face.metal?.system??null);
      if(v&&!f.materials.drawer)this.useDrawerBoard(f);
      if(this.inherited)f.kitchenOverrides=[...new Set([...f.kitchenOverrides,'drawers'])];
     });
    series.disabled=!manual;
    list.append(el('p',manual?'Для коммуникаций выберите направляющую короче. Глубина корпуса сохранится.':
     'В режиме «Авто» используется самый высокий подходящий короб и самая длинная направляющая. Для изменения длины включите «Ручной режим».'));
    const guide=(parent,key,label,metal,length,change,autoIndex)=>{
     if(!metal&&!length)return;
     const allowed=metal?.size.kits.filter(k=>!k.missing&&k.range[0]<metal.availableDepth&&
      (autoIndex==null||!fitIssue(()=>{
       const drawerLengths=[...f.drawerLengths];drawerLengths[autoIndex]=k.length;
       if(trial({drawerLengths}).faces[autoIndex].metal?.kit.length!==k.length)throw Error('Недостаточная глубина.');
      }))).map(k=>k.length)??[];
     // A short runner can require a smaller box in the same family.
     if(manual&&autoIndex!=null&&metal){
      for(const size of [300,350,400,450,500,550,650]){
       if(allowed.includes(size)||size>=metal.availableDepth)continue;
       const drawerLengths=[...f.drawerLengths];drawerLengths[autoIndex]=size;
       try{if(trial({drawerLengths}).faces[autoIndex].metal.kit.length===size)allowed.push(size);}
       catch{/* Unsupported length for this series or opening. */}
      }
     }
     const rows=[...new Set([...allowed,...(length?[length]:[])])].sort((a,b)=>b-a);
     if(!manual){
      if(length)parent.append(el('p','Направляющая '+length+' мм · вручную'));
      return;
     }
     control(parent,key,'Направляющая · '+label,length??'',
      [['','Авто'+(!length&&metal?' · '+metal.kit.length+' мм':'')],...rows.map(n=>[n,n+' мм'+(allowed.includes(n)?'':' · не подходит'),!allowed.includes(n)])],
      v=>change(v?Number(v):null));
     if(length&&metal)parent.append(el('small','Запас за направляющей по монтажной схеме · '+Math.floor(metal.availableDepth-metal.clearDepth)+' мм'));
    };
    const summary=metal=>metal?(' · '+metal.kit.length+' мм'+(metal.system.startsWith('slimbox')&&!metal.product.inside?
     ' · H'+slimHeights.find(([height])=>height===metal.size.nativeHeight)[1]:'')):'';
    const clearBox=i=>{f.drawerPins[i]=false;f.drawerSystems[i]=null;f.drawerHeights[i]=null;};
    for(let i=0;i<f.workshop.drawers;i++){
     if(f.id==='base-drawer-unit'&&f.workshop.drawers===2){
      f.lowerDryers??=[];
      const kits=lowerDryers.filter(p=>p.width===f.width||p.article===f.lowerDryers[i]);
      const selected=kits.find(p=>p.article===f.lowerDryers[i]);
      const choice=select('lowerDryer'+i,i?'Верхняя шуфляда':'Нижняя шуфляда',selected?.article??'',
       [['','Обычная шуфляда'],...kits.map(p=>[p.article,'Сушка '+p.series+' '+p.width+' · '+p.finish+' · '+p.article])],
       v=>{f.lowerDryers[i]=v||null;if(v){clearBox(i);f.drawerLengths[i]=null;this.previewDryer=i;}});
      if(!f.hiddenDrawer?.autoPosition&&f.hiddenDrawer?.behind===i){
       for(const opt of Array.from(choice.options).slice(1))opt.disabled=true;
       choice.options[0].textContent='Обычная · сверху скрытая шуфляда';
      }
      list.append(choice.parentElement);
      if(!kits.length&&i===0)list.append(el('p','Сушки NORWIG подходят для ширины 600, 700 и 800 мм, FLAT LINE также для 900 мм.'));
      if(selected){
       const photo=el('div');photo.className='ai-dryer-details';rackPhoto(photo,selected);
       photo.append(el('span',selected.series+' '+selected.width+' мм · с направляющими и креплением фасада'));
       list.append(photo);continue;
      }
     }
     const metal=actual?.faces[i]?.metal;
     const active=metal?.system??f.drawerSystems[i],title='Шуфляда '+(i+1)+' снизу';
     const fit=(system,length=f.drawerLengths[i])=>{
      const drawerLengths=[...f.drawerLengths];drawerLengths[i]=length;
      const drawerSystems=[...f.drawerSystems],drawerPins=[...f.drawerPins],drawerHeights=[...f.drawerHeights];
      drawerSystems[i]=system;drawerPins[i]=true;drawerHeights[i]=active===system?drawerHeights[i]:null;
      const result=trial({drawerSystems,drawerPins,drawerHeights,drawerLengths})?.faces[i]?.metal;
      if(!result)throw Error('Проверьте размеры шуфляды.');
      return result;
     };
     const auto=f.drawerSeries&&!f.drawerPins[i];
     const cards=drawerSystemCards(list,{fit,selected:active,title:title+(auto?' · Высота авто':'')+summary(metal)+(f.drawerLengths[i]?' вручную':''),byLength:true,apply:(system,length)=>{
      if(length)f.drawerLengths[i]=length;
      if(system&&!f.materials.drawer)this.useDrawerBoard(f);
      if(this.inherited)f.kitchenOverrides=[...new Set([...f.kitchenOverrides,'drawers'])];
      if(system!==active)f.drawerHeights[i]=null;
      if(!system)f.drawerLengths[i]=null;
      f.drawerSystems[i]=system;f.drawerPins[i]=true;this.manual=true;this.render();
      this.form.querySelector('[data-box-index="'+i+'"]')?.setAttribute('open','');
     }});
     cards.dataset.boxIndex=i;
     if(f.drawerSeries&&f.drawerPins[i])list.append(button('Авто · '+title,()=>{clearBox(i);this.render();}));
     if(manual&&['slimbox','slimbox-push'].includes(active))control(list,'drawerHeight'+i,'Высота борта · '+title,
      auto?'':f.drawerHeights[i]??'',[['','Авто'],...slimHeights.map(([value,h])=>[value,'H'+h])],v=>{
       if(!v&&f.drawerSeries){clearBox(i);return;}
       f.drawerSystems[i]=active;f.drawerPins[i]=true;f.drawerHeights[i]=v?Number(v):null;
      });
     guide(list,'guideLength'+i,title,metal,f.drawerLengths[i],v=>{f.drawerLengths[i]=v;},auto?i:null);
    }
    if(f.id==='base-drawer-unit'&&f.workshop.drawers===2){
     const hidden=f.hiddenDrawer;
     const location=control(list,'hiddenDrawer','Скрытая шуфляда',hidden?.autoPosition?'auto':hidden?String(hidden.behind):'',
      [['','Нет'],['auto','Авто · сначала за верхним'],['1','За верхним фасадом'],['0','За нижним фасадом']],v=>{
       if(v==='')delete f.hiddenDrawer;
       else{
        const {autoPosition,...settings}=hidden??{system:'legrabox-inner-m',autoBox:true};
        f.hiddenDrawer={...settings,behind:v==='auto'?1:Number(v),...(v==='auto'?{autoPosition:true}:{})};
        if(!f.materials.drawer&&(v==='auto'||f.drawerSeries))this.useDrawerBoard(f);
       }
       this.showOpen=true;this.previewDryer=null;
       this.previewHidden=v!=='';this.revealHidden=this.previewHidden;
      });
     for(const i of [0,1])if(f.lowerDryers?.[i]){
      const option=Array.from(location.options).find(o=>o.value===String(i));
      option.disabled=true;option.textContent+=' · занято сушкой';
     }
     if(hidden){
      const chosen=actual?.hidden,metal=chosen?.metal;
      const fit=system=>trial({hiddenDrawer:{...hidden,autoBox:false,system}}).hidden.metal;
      const cards=drawerSystemCards(list,{inside:true,wood:false,hidden:true,alwaysOpen:true,
       fit,selected:metal?.system??hidden.system,title:'Скрытая шуфляда · за '+((chosen?.behind??hidden.behind)?'верхним':'нижним')+' фасадом'+summary(metal),
       apply:system=>{
        delete hidden.autoBox;hidden.system=system;this.showOpen=true;this.previewHidden=true;this.revealHidden=true;this.render();
       }});
      cards.dataset.hiddenDrawer='';
      if(!hidden.autoBox)cards.append(button('Подобрать скрытый короб автоматически',()=>{hidden.autoBox=true;this.render();}));
      guide(cards,'hiddenGuideLength','Скрытая шуфляда',metal,hidden.guideLength,v=>{if(v)hidden.guideLength=v;else delete hidden.guideLength;});
      cards.append(el('p','Сначала выдвигается наружная шуфляда. Скрытая выдвигается отдельно, над её коробом.'));
      if(this.revealHidden){
       this.revealHidden=false;
       requestAnimationFrame(()=>{if(cards.isConnected)cards.scrollIntoView({block:'nearest'});});
      }
     }else list.append(el('p','Можно оставить два фасада и добавить третью шуфляду внутри. Выберите фасад в поле «Скрытая шуфляда».'));
    }
    grid.append(list);
    const stock=drawerStock(f,actual);
    if(stock.movento)list.append(el('p',moventoStock));
    if(stock.boxes)list.append(el('p','Дно и задняя стенка 18 мм в декоре корпуса. Обработка по выбранной модели Blum.'));
    if(stock.other&&!f.materials.drawer){
     const notice=el('div');notice.className='ai-span';
     notice.append(el('p',stock.movento?'ЛДСП 16 мм можно выбрать для остальных комплектов. Настройка не меняет короб MOVENTO.':'Авто: ЛДСП 16 мм по цвету каждого комплекта. При необходимости выберите свой материал.'),
      button('Выбрать ЛДСП 16 мм',()=>{this.tab='materials';this.render();
       this.form.querySelector('[aria-label="Поиск · Дно и задние стенки шуфляд"]')?.focus();}));
     grid.append(notice);
    }
   }
   if(f.id==='base-oven'||f.id==='tall-appliance')grid.append(el('p','Ниша духовки '+ovenHeight(f)+' мм'+(f.workshop.microwave?' · ниша СВЧ '+microHeight(f)+' мм':'')));
   if(f.id==='base-dishwasher')grid.append(el('p','Откидная дверца и две выдвижные корзины. Модель техники показана для компоновки.'));
   if(f.id==='tall-fridge')number('fridgeSplit','Стык фасадов от низа корпуса, мм',f.workshop.split,400,f.height-400,v=>f.workshop.split=v);
  }
  if(this.tab==='inside'&&(dryer||f.id==='wall-swing'))this.dryerControls(grid,select,number);
  if(this.tab==='inside'&&!f.kitchenHood&&(!dryer||f.shelves)&&!sink&&!basket&&(!machine||f.id==='tall-appliance')&&!['base-drawer-unit','tall-cargo'].includes(f.id)&&!f.workshop?.sink&&!f.workshop?.magicCorner){
   if(!dryer){
   const auto=usesAutomaticKitchenShelves(f.id);
   const count=select('shelves','Количество полок',f.autoShelves?'auto':f.shelves,[...(auto?[['auto','Автоматически по высоте']]:[]),...[0,1,2,3].map(n=>[n,n])],v=>{
    if(f.shelfLayout?.gapLocks?.[0]?.length&&!confirm('При смене количества полок сбросятся фиксированные проёмы. Продолжить?'))return;
    delete f.shelfLayout;f.autoShelves=v==='auto';if(!f.autoShelves)f.shelves=Number(v);
   });
   if(!corner&&f.id!=='tall-appliance')kitchenPictureChoices(grid,count,value=>value==='auto'?null:'ai-'+f.id+'-shelves-'+value);
   }
   select('fixingScope','Где изменить крепление ЛДСП',this.fixingScope,[['one','Отдельная полка'],['cabinet','Все полки этого шкафа'],['project','Все настраиваемые кухонные шкафы']],v=>{this.fixingScope=v;this.projectFixing=null;});
   if(this.fixingScope!=='one'){
    const boards=new Set(f.shelfChoices.slice(0,f.shelves).filter(v=>v.startsWith('board/')).map(v=>v.split('/')[1]));
    const selected=this.fixingScope==='project'?this.projectFixing??this.app.adapter.state.kitchenShelfFixing:boards.size===1?[...boards][0]:boards.size===0?f.shelfFixing:null;
    this.fixingCards(grid,this.fixingScope==='project'?'Крепление ЛДСП во всех настраиваемых шкафах':'Крепление ЛДСП в этом шкафу',selected);
   }
   for(let i=0;i<f.shelves;i++){
    const [size,article]=f.shelfChoices[i].split('/'),board=size==='board',name='Полка '+(i+1);
    const title=el('h3',name);title.className='ai-span';grid.append(title);
    if(glass||f.workshop?.upperVitrine)select('shelf-'+i,name+' · материал',size,[['board','ЛДСП 18 мм'],...['4','6','8'].map(n=>[n,'Стекло '+n+' мм'])],v=>{
     f.shelfChoices[i]=v==='board'?'board/'+(f.shelfFixing??'95388'):v+'/'+(fittings.some(p=>p.article===article&&p.kind==='glass'&&p.sizes.includes(Number(v)))?article:'48846');
    });
    if(!board){
     select('fix-'+i,name+' · держатели стекла',article,fittings.filter(p=>p.kind==='glass'&&p.sizes.includes(Number(size))).map(p=>[p.article,p.name+' · '+p.article]),v=>f.shelfChoices[i]=size+'/'+v);
    }else if(this.fixingScope==='one'){
     this.fixingCards(grid,'Крепление · '+name,Object.hasOwn(kitchenShelfFixings,article)?article:'95388',i);
    }else{
     grid.append(el('span',kitchenShelfFixings[article]??('Полкодержатели · '+article)));
    }
   }
  }
  if(this.fixture&&((this.tab==='size'&&this.fixture.kind==='hob')||(this.tab==='inside'&&this.fixture.kind==='sink'))){
   select('fixtureCut','Врезка',this.fixture.cut_location??'review',Object.entries(cutLocations),v=>this.fixture={...this.fixture,cut_location:v});
   grid.append(el('small','В БАЗИС передаются оси прибора. Контур врезки сверить с монтажной картой.'));
  }
  if(this.tab==='inside'&&(sink||f.workshop?.sink)){
   const installed=select('sink','Мойка на столешнице',Boolean(this.fixture),[['true','Установлена'],['false','Только тумба']],v=>this.fixture=v==='true'?defaultFixture('sink'):null);
   kitchenPictureChoices(grid,installed,value=>'ai-base-sink-'+(value==='true'?'installed':'empty'));
   if(this.fixture){
    for(const [key,label,min,max] of [['width','Ширина мойки, мм',300,1000],['depth','Глубина мойки, мм',300,700],['front_offset','От переднего края столешницы, мм',20,880],['offset_x','Смещение от центра, мм',-1500,1500]])
     number('sink-'+key,label,this.fixture[key],min,max,v=>this.fixture[key]=v);
    select('sink-finish','Исполнение мойки',this.fixture.finish,[['steel','Нержавеющая сталь'],['black','Чёрная']],v=>this.fixture.finish=v);
    select('faucet','Смеситель',this.fixture.faucet,[['arch','Высокий дуговой'],['angled','Г-образный'],['compact','Компактный']],v=>this.fixture.faucet=v);
   }
  }
  if(f.id.startsWith('wall-')&&['body','hardware'].includes(this.tab)){
   const pickHanger=v=>{
    f.hanger=v||null;
    const before=f.backMount;
    if(['63467','66754'].includes(v)&&before?.kind!=='groove')f.backMount=defaultBackMount('perimeter');
    if(v==='84457')f.backMount=null;
    f.backMount=hangerBack(f.backMount,v);
    if(this.inherited)f.kitchenOverrides=[...new Set([...(f.kitchenOverrides??[]),'hanger',...(before!==f.backMount?['back']:[])])];
    this.showOpen=true;this.render();
   };
   let ui=hangerPicker(this.form,f,pickHanger);
   this.refreshHanger=()=>{
    if(!ui.isConnected)return;
    const updated=hangerPicker(document.createDocumentFragment(),f,pickHanger);
    ui.replaceWith(updated);ui=updated;
   };
  }
  if(this.tab==='hardware'){
   if(isFloor(f.id)&&f.id!=='base-dishwasher'){
    if(base&&f.plinthHeight==null){
     const note=el('p','От наружной боковины до оси крайней опоры — '+KITCHEN_FOOT_SIDE_MM+' мм.');
     const stagger=el('span');stagger.dataset.footInset='';note.append(stagger);this.form.append(note);
    }
    for(const [category,title] of [['plinth','Накладные под цоколь'],['decor','Декоративные опоры']]){
     const group=el('details');group.className='ai-feet';group.append(el('summary',title));const list=el('div');
     for(const p of kitchenFeet.filter(p=>p.category===category)){
      if(p.article!==f.feet&&fitIssue(()=>footPlan(kitchenSpec({...structuredClone(f),feet:p.article,plinthHeight:undefined}))))continue;
      const b=button('',()=>{
       f.feet=p.article;delete f.plinthHeight;
       if(this.planning?.plinthHeight!=null)f.kitchenOverrides=[...new Set([...f.kitchenOverrides,'feet'])];
       if(base&&locked)f.height=plannedCabinetFields(this.app.adapter,f,this.planning,this.current?.items.find(it=>it.countertopDepthMm!=null)).height;
       this.draw();
      });
      b.dataset.foot=p.article;b.append(productCard(fittingPhotoUrl(p.article),p.name+' · '+p.height+' мм · '+(p.finish??(p.white?'белая':'чёрная'))+' · '+p.article));list.append(b);
     }group.append(list);this.form.append(group);
    }
   }
   if(f.id==='base-corner'||vmud(f)){
    const selected=select('cornerHinge','Фальшпетля',f.hinge,cornerHinges.map(p=>[p.article,p.label+' · '+p.article]),v=>{
     f.hinge=v;f.hingeSettings=null;
     if(this.inherited&&f.id==='base-corner')f.kitchenOverrides=[...new Set([...(f.kitchenOverrides??[]),'hinge'])];
    });
    const fit=cornerHinges.find(p=>p.article===selected.value);
    const link=el('a');link.className='kitchen-current-product';link.href=fit.supplier;link.target='_blank';link.rel='noopener';
    const card=productCard(fit.photo??'/account/planner/shelf-images/'+fit.article+'.webp',fit.label+' · '+fit.article);
    card.querySelector('img').loading='eager';link.append(card);grid.append(link);
    grid.append(el('p','Чашка на угловой двери, ответная планка на внутренней стороне фальшпланки.'+(fit.drillLabel?' '+fit.drillLabel:'')+(fit.finish==='ONS'?' Петля чёрная, планка никель.':'')));
   }else if(f.id==='tall-cargo'){
    grid.append(el('p',f.workshop.cargoMode==='shelf'?'Накладные петли верхнего фасада.':'Колонна движется по верхней и нижней направляющим.'));
   }else if(hasDoors&&!basket?.attached){
    const leaves=f.id==='tall-appliance'?
     workshopLeaves({kitchenModel:f.id,workshop:f.workshop,front:{swing:f.swing},height:f.height,width:f.width,thickness:18}):null;
    const keys=leaves?.map(d=>d.key)??(f.swing==='pair'?['left','right']:[f.swing]).map(side=>'door-'+side);
    if(!keys.includes(this.hingeKey))this.hingeKey=keys[0];
    if(keys.length>1)select('hinge-side','Створка',this.hingeKey,keys.map(k=>[k,k.includes('upper')?'Верхняя':k.includes('lower')?'Нижняя':k.endsWith('left')?'Левая':'Правая']),v=>this.hingeKey=v);
    const key=this.hingeKey,frameKey=k=>Boolean(f.workshop?.upperVitrine&&k.startsWith('door-upper-'));
    f.hingeSettings??={};
    for(const k of keys)f.hingeSettings[k]??=frameKey(k)?{...kitchenZ1Default}:{article:f.hinge};
    const front={swing:f.swing,hinges:f.hingeSettings};
    const applicationSpec={sections:1,depth:f.depth,thickness:18,kitchenModel:f.id,kitchenBasket:basket,front};
    fitAutomaticHinges(applicationSpec);if(applicationSpec.front!==front)f.hingeSettings=front.hinges=applicationSpec.front.hinges;
    const editor={app:this.app,probeHinge:(key,h)=>{
     const draft=structuredClone(f);draft.hingeSettings[key]=h;if(!frameKey(key))draft.hinge=h.article;
     return buildCarcass(kitchenSpec(draft));
    },frameHost:this.current,frameSpec:()=>kitchenSpec(structuredClone(f)),fields:{front},defaultFrame:glass||frameKey(key)?kitchenZ1Default:null,changed:()=>{
      if(!frameKey(key))f.hinge=front.hinges[key].article;
      if(this.inherited&&['base-swing','base-sink','base-basket','base-geo','base-cargo'].includes(f.id))f.kitchenOverrides=[...new Set([...f.kitchenOverrides,'hinge'])];
      this.render();
     },select:(parent,label,options,value,apply)=>{
     const wrap=el('label',label),input=el('select');input.setAttribute('aria-label',label);for(const [id,title] of options)input.add(new Option(title,id));input.value=value;input.onchange=()=>apply(input.value);wrap.append(input);parent.append(wrap);return input;}};
    const widths=glass&&f.swing==='pair'?vitrineWidths(f):null;
    const fronts=leaves??keys.map((key,i)=>({key,height:f.height-3,width:widths?.[i]??f.width/(f.swing==='pair'?2:1)-3}));
    const leaf=fronts.find(p=>p.key===key);
    const clear=()=>{f.handle='none';};
    if(glass||frameKey(key))framePicker(editor,this.form,front.hinges[key].modusFrame??'Z1',(code,option,options)=>{
     front.hinges[key]=code==='Z1'?{...kitchenZ1Default}:frameSetting(code,option,options);
     if(glass)f.hinge=kitchenZ1Default.article;
     this.render();
    },leaf,true,widths&&{leaves:fronts,apply:(target,setting)=>{
     const draft=structuredClone(f);
     draft.hingeSettings[target.key]=setting;
     draft.hinge=kitchenZ1Default.article;
     checkMirror(buildCarcass(kitchenSpec(draft)),leaf,target);
     f.hingeSettings=draft.hingeSettings;f.hinge=draft.hinge;
     this.hingeKey=target.key;this.render();
    }},setting=>{
     const draft=structuredClone(f);draft.hingeSettings[key]=setting;
     if(glass)draft.hinge=kitchenZ1Default.article;
     buildCarcass(kitchenSpec(draft));
    });
    if(!front.hinges[key].modusFrame){
     pushControls(editor,this.form,leaf,clear);
     hingeControls(editor,this.form,applicationSpec,leaf,clear);
    }
    for(const list of this.form.querySelectorAll('.wardrobe-prime-cards')){
     if(list.querySelector('[data-hinge-article]'))productSelect(list,'Модель петли','data-hinge-article',front.hinges[key].article);
     else if(list.querySelector('[data-plate-article]'))productSelect(list,'Ответная планка','data-plate-article',list.querySelector('[aria-pressed=true]')?.dataset.plateArticle);
    }
   }else if(machine)grid.append(el('p','Петли дверцы входят в конструкцию техники.'));
   const handles=button('Ручки на фасаде',()=>this.switchTab('handles'));handles.className='ai-handles-link';this.form.append(handles);
  }
  const showKB=kbModel(f.id)&&!(dryer&&dryerFor(f.dryerArticle).profile);
  if(this.tab==='handles'&&!locked&&!glass&&!f.kitchenKB&&(this.pullBrand==='Modus'||f.kitchenModusFit)){
   installedChoices(grid,f,async mode=>{
    const token=this.kbRequest=(this.kbRequest??0)+1;
    try{
     if(mode&&(Object.keys(f.pullMap??{}).length||f.penalLowerHandle))throw Error('Сначала снимите индивидуальные ручки фасадов.');
     const glassPanel=isTW(mode),prev=isTW(f.kitchenModusFit);
     if(prev!==glassPanel){
      if(this.wholeKitchen||Object.keys(f.materials.parts??{}).some(k=>k.startsWith('door-')))
       throw Error('Выберите один шкаф и снимите индивидуальные материалы створок.');
      const front=glassPanel?KITCHEN_DRAWER_BOARD:this.beforeTW??KITCHEN_OAK_FRONT;
      if(glassPanel)this.beforeTW=f.materials.front;
      await fetchKitchenFinishes(this.app.bridge,glassPanel?f.materials.front:front,true);
      if(this.fields!==f||token!==this.kbRequest||!this.dialog.open)return;
      f.materials.front=front;this.changedRoles.add('front');
     }
     if(mode)f.kitchenModusFit=mode;else delete f.kitchenModusFit;
     f.handle=mode&&kbLower(f.id)&&!glassPanel?'118124':'none';f.handlePosition=null;
     this.render();
    }catch(error){this.status.textContent=error.message}
   },this.app.adapter.items,this.current?.metadata.group_id,mode=>{
    const draft=structuredClone(f);
    if(Object.keys(f.pullMap??{}).length||f.penalLowerHandle)throw Error('Снимите индивидуальные ручки.');
    draft.kitchenModusFit=mode;draft.handle=kbLower(draft.id)&&!isTW(mode)?'118124':'none';draft.handlePosition=null;
    if(isTW(mode))draft.materials.front=KITCHEN_DRAWER_BOARD;
    buildCarcass(kitchenSpec(draft));
   });
  }
  if(this.tab==='handles'&&showKB&&!f.kitchenModusFit&&(f.kitchenKB||!locked&&(glass||this.pullBrand==='Modus'))){
   kbChoices(grid,f.kitchenKB,async choice=>{
    const token=this.kbRequest=(this.kbRequest??0)+1;
    try{
     if(choice?.sku==='KB 94')await fetchKitchenFinishes(this.app.bridge,f.materials.front,null,choice);
     if(this.fields!==f||token!==this.kbRequest||!this.dialog.open)return;
     const before=f.materials.body;
     kbFields(f,choice,KITCHEN_DRAWER_BOARD,globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS.body_variant_id);
     if(f.materials.body!==before)this.changedRoles.add('body');
     if(choice)f.workLight=false;
     this.render();
    }catch(error){this.render();this.status.textContent=error.message;}
   },{module:true,depth:f.depth,span:f.width,plain:f.id==='wall-swing',locked});
  }
  if(this.tab==='handles'&&locked&&!f.kitchenKB){
   grid.append(el('p',f.handle==='none'?'Без ручки':kitchenHandleLabel(f.handle,railPhotosByArticle.get(f.handle),f.handlePosition?.install??null)));
  }
  if(this.tab==='handles'&&!locked&&!f.kitchenKB&&!f.kitchenModusFit){
   const framedBrand=Object.values(f.hingeSettings??{}).some(s=>s.modusFrame)?'Modus':'Z1';
   if(framedBrand==='Modus'){
    const selected=Object.values(f.hingeSettings).filter(s=>s.modusFrame).map(s=>s.modusHandle?.style??s.modusFrame);
    grid.append(el('p','Витрина Modus · '+selected.join(' / ')+'. Для каждой створки ручка выбирается вместе с профилем рамки.'));
    grid.append(button('Профиль и ручка Modus',()=>this.switchTab('hardware')));
   }else if(glass||f.workshop?.upperVitrine)grid.append(el('p','Витрина Z1 открывается за алюминиевую рамку.'+
      (f.workshop?.upperVitrine?' Ручка относится только к низу пенала.':'')));
    const separatePenalPull=f.id==='tall-appliance'&&f.penalLowerHandle;
    if(separatePenalPull)grid.append(el('p','Низ пенала задан в параметрах кухни · '+
     (separatePenalPull.article==='none'?'без ручки':kitchenHandleLabel(separatePenalPull.article,null,separatePenalPull.install??null))));
   if((!glass||base)&&!(separatePenalPull&&f.workshop.upperVitrine)){
    const drawers=f.id==='base-drawer-unit'||f.id==='base-oven';
    const canInset=hasDoors||drawers||basket?.attached||['base-dishwasher','tall-fridge','tall-cargo'].includes(f.id);
    const allowed=Object.keys(kitchenHandleFamilies).filter(type=>
      type==='gola'?base||f.id==='tall-appliance'&&!separatePenalPull:!glass&&(type!=='inset'||canInset));
    if(!glass)select('pullBrand','Производитель ручек',this.pullBrand,[['AKS','AKS'],['Modus','Modus']],v=>{
     this.pullBrand=v;this.handleFamily='all';this.handlePitch='all';
    });
    const modus=!glass&&this.pullBrand==='Modus';
    const types=modus?allowed.filter(t=>['surface','monblan','inset'].includes(t)):allowed;
    const filters=types.length>1?['all',...types]:types;
    const typeLabel=k=>modus?({surface:'Накладные RT',monblan:'Торцевые RP',inset:'Врезные TW'}[k]??'Все типы'):kitchenHandleFamilies[k]??'Все типы';
    if(!filters.includes(this.handleFamily))this.handleFamily=filters[0];
    const family=this.handleFamily;
    if(filters.length>1)select('handleFamily','Тип ручки',family,filters.map(k=>[k,typeLabel(k)]),v=>{this.handleFamily=v;this.handlePitch='all';});
    const fittingPulls=new Map();
    const fitsPull=([article,p])=>{
     const type=kitchenHandleFamily(p);
     if(type==='gola')return true;
     if((drawers||basket?.attached||['base-dishwasher','tall-fridge'].includes(f.id))&&p.length>f.width-3)return false;
     const key=[type,p.series,p.length,p.pitch,p.edgeRise,p.facadeThickness,p.usableLength].join('/');
     if(!fittingPulls.has(key)){
      const issue=fitIssue(()=>{
       const draft=structuredClone(f);
       if(['monblan','inset'].includes(type)&&!['monblan','inset'].includes(kitchenHandleFamily(doorHardware[f.handle]))&&!this.explicitOrientation)draft.orientation='horizontal';
       draft.handle=article;
       if(draft.handlePosition)delete draft.handlePosition.install;
       for(const h of Object.values(draft.hingeSettings??{}))delete h.push;
       buildCarcass(kitchenSpec(draft));
      });
      fittingPulls.set(key,!issue);
     }
     return fittingPulls.get(key);
    };
    const compatible=kitchenPulls.filter(row=>allowed.includes(kitchenHandleFamily(row[1]))&&fitsPull(row));
    const options=compatible.filter(([,p])=>Boolean(p.modus)===modus&&types.includes(kitchenHandleFamily(p))&&(family==='all'||family===kitchenHandleFamily(p)));
    const selectedType=kitchenHandleFamily(doorHardware[f.handle]);
    if(hasDoors&&!glass&&!basket?.attached&&(family==='all'?selectedType&&selectedType!=='gola':family!=='gola'))
     select('orientation','Положение ручки',f.orientation,[['vertical','Вертикально'],['horizontal','Горизонтально']],v=>{f.orientation=v;if(f.handlePosition)f.handlePosition.edge='free';this.explicitOrientation=true;});
    if(['rail','surface','monblan'].includes(selectedType)){
     f.handlePosition??={edge:'free',from:'center',offset:50,inset:50};
     const place=f.handlePosition;
     select('pullEdge','Торец ручки',place.edge,[['free','Свободная сторона'],['top','Сверху'],['bottom','Снизу'],['left','Слева'],['right','Справа']],v=>place.edge=v);
     const vertical=['left','right'].includes(place.edge)||place.edge==='free'&&hasDoors&&!basket?.attached&&f.orientation==='vertical';
     if(selectedType!=='monblan'||vertical){
      select('pullHeightFrom','Отсчёт высоты',place.floorHeight==null?'local':'floor',[['local','От фасада'],['floor','От чистового пола']],mode=>{
       if(mode==='floor')place.floorHeight=(f.elevation||0)+(base?750:isTall(f.id)?1000:100);else delete place.floorHeight;
      });
      if(place.floorHeight!=null)number('floorHeight','Центр ручки от пола, мм',place.floorHeight,0,8000,v=>place.floorHeight=v,.5);
     }else delete place.floorHeight;
     if(place.floorHeight==null||!vertical)select('pullFrom','Вдоль выбранного торца',place.from,[['center','По центру'],['start','От начала'],['end','От конца']],v=>place.from=v);
     if((place.floorHeight==null||!vertical)&&place.from!=='center')number('pullOffset','От края до первого отверстия, мм',place.offset,0,2500,v=>place.offset=v,.5);
     if(selectedType!=='monblan'&&(place.floorHeight==null||vertical))number('pullInset','От торца до оси ручки, мм',place.inset,0,2500,v=>place.inset=v,.5);
    }
    if(['rail','surface'].includes(family)){
     const pitches=[...new Set(options.flatMap(([,p])=>p.series==='RT'?rtPitches(p):[p.pitch]))].sort((a,b)=>a-b);
     if(!pitches.includes(this.handlePitch))this.handlePitch='all';
     select('handlePitch','Межосевое расстояние',this.handlePitch,[['all','Все размеры'],...pitches.map(p=>[p,p+' мм'])],v=>this.handlePitch=v==='all'?v:Number(v));
    }
    if(doorHardware[f.handle]?.modus&&!['RT','TW 06'].includes(doorHardware[f.handle].series)&&!doorHardware[f.handle].series.startsWith('RP ')){
     const p=doorHardware[f.handle];
     grid.append(el('small',p.edgeRise?'Вычет из фасада '+p.edgeRise+' мм · паз '+p.trialGrooveWidth+' × '+p.trialGrooveDepth+' мм':
      'Цеховая проба · '+(p.mount==='surface'?'сквозное Ø5 мм под М4':'Ø3 × 3 мм с тыла')));
    }
    const exceptions=f.id==='base-drawer-unit'?Array.from({length:f.workshop.drawers},(_,i)=>['drawer-0-'+i+'-face','Шуфляда '+(i+1)+' снизу','top']):
      hasDoors&&f.swing==='pair'&&!glass&&!basket?.attached&&!isTall(f.id)?[['door-left','Левая створка','right'],['door-right','Правая створка','left']]:[];
    const group=el('section');group.className='ai-handle-catalogue';
    if(family!=='all'){
     const title=el('h3',family==='rail'?'Рейлинговые ручки AKS':typeLabel(family));
     title.id='ai-handles-title';group.setAttribute('aria-labelledby',title.id);group.append(title);
    }
    if(!glass)articleChoices(group,compatible
     .map(([code])=>[code,kitchenHandleLabel(code),()=>{
      this.pullBrand=brandOf(code);this.handleFamily='all';this.handlePitch='all';this.render();
      const model=this.form.querySelector('.ai-handle-catalogue select');
      if(!model||![...model.options].some(o=>o.value===code&&!o.disabled))throw Error('Эта ручка не подходит.');
      model.value=code;model.dispatchEvent(new Event('change'));
     }]));
    const current=el('p');current.dataset.selectedHandle='';current.setAttribute('role','status');
    const cards=el('div');cards.className='ai-hinge-grid ai-handle-grid';
    const none=button(glass?'Открывание за рамку':'Без ручки',()=>{f.handle='none';f.handlePosition=null;});
    none.dataset.railArticle='none';cards.append(none);
    for(const [article,p] of options){
     if(['rail','surface'].includes(family)&&this.handlePitch!=='all'&&p.pitch!==this.handlePitch&&!rtPitches(p).includes(this.handlePitch))continue;
     const type=kitchenHandleFamily(p),photo=railPhotosByArticle.get(article);
     const label=kitchenHandleLabel(article,photo,article===f.handle?f.handlePosition?.install??null:undefined),b=button('',()=>{
      const previous=kitchenHandleFamily(doorHardware[f.handle]);
      const install=rtPitches(p).includes(this.handlePitch)?{kind:'pitch',pitch:this.handlePitch}:
       carryInstall(f.handle,article,f.handlePosition?.install)??(p.series==='TW 06'?{kind:'outer'}:null);
      if(f.handlePosition)delete f.handlePosition.install;
      if(install)(f.handlePosition??={edge:'free',from:'center',offset:0,inset:50}).install=install;
      f.handle=article;
      if(base&&previous!==type){f.offsets??={...(this.app.adapter.state.kitchenParameters??KITCHEN_PARAMETERS)};f.rearGap=null;}
      if(f.id==='base-corner')f.workshop.cornerLayout??='auto';
      for(const hinge of Object.values(f.hingeSettings??{}))if(hinge.push){
       delete hinge.push;
       if(glass)Object.assign(hinge,kitchenZ1Default);
      }
      if(['monblan','inset'].includes(type)&&!['monblan','inset'].includes(previous)&&!this.explicitOrientation)f.orientation='horizontal';
     });
     b.dataset.railArticle=article;
     if(family==='all')b.dataset.productGroup=typeLabel(type);
     if(photo)b.append(productCard('/account/planner/door-photos/'+photo.file,label+(photo.shared_image_articles?.length>1?' · фото серии':'')));else b.textContent=label;
     cards.append(b);
    }
    if(exceptions.length&&f.handle!=='118124'){
     const exceptionBox=el('fieldset');exceptionBox.className='pull-groups';exceptionBox.append(el('legend','Отдельные фасады'));
     for(const [key,label,side] of exceptions){
      const choice=f.pullMap?.[key],details=el('details'),body=el('div'),warning=el('small');
      details.append(el('summary',label+' · '+(choice?choice.article==='none'?'без ручки':pullCaption(choice):'как в модуле')),body);
      const fallback=doorHardware[f.handle]?{article:f.handle,...f.handlePosition}:null;
      if(fallback?.edge==='free')fallback.edge=side;
      const read=gripSelector(body,choice??fallback,side,true);
      for(const field of body.querySelectorAll('label > select[aria-label],label > input[aria-label]')){
       const caption=label+' · '+field.getAttribute('aria-label');
       field.setAttribute('aria-label',caption);
       field.parentNode.firstChild.textContent=caption;
      }
      body.append(button('Установить на фасад',()=>{
       try{
        const pick=read();
        (f.pullMap??={})[key]={from:'center',offset:0,inset:50,...pick};
        this.render();
       }catch(e){warning.textContent=e.message;}
      }),warning);
      if(choice)body.append(button('Как в модуле',()=>{delete f.pullMap[key];this.render();}));
      exceptionBox.append(details);
     }
     this.form.append(exceptionBox);
    }
     group.append(current,cards);this.form.append(group);productSelect(cards,separatePenalPull?'Ручка верхнего фасада пенала':'Модель ручки','data-rail-article',f.handle,()=>this.render());
     if(modus){
      sectionPicker(group.querySelector('.kitchen-product-field select'),{title:'Ручка Modus',inside:f.handlePosition?.install?.kind==='inner'});
      fittingEditor(this.form,{article:f.handle,...f.handlePosition},value=>{
       const pos=f.handlePosition??={edge:'free',from:'center',offset:0,inset:50};
       if(value)pos.install={...value};else delete pos.install;
       this.render();
      }).show(f.handle);
     }
   }
  }
  if(this.tab==='light'){
   select('light','Внутренняя подсветка',f.light,[['off','Выключена'],['left','Слева'],['right','Справа'],['both','С обеих сторон']],v=>f.light=v);
   if(dryer&&dryerFor(f.dryerArticle).profile)grid.append(el('p','Вместо дна установлена рама сушки.'));
   else if(f.kitchenKB)grid.append(button('Подсветка '+f.kitchenKB.sku+' · настройка в ручках',()=>this.switchTab('handles')));
   else select('workLight','Подсветка под дном',f.workLight,[['false','Выключена'],['true','Включена']],v=>f.workLight=v==='true');
   if(f.light!=='off'||f.workLight)select('lightSystem','Профиль подсветки',f.lightSystem,[['lira-17.5x6.5','LIRA-1707 с экраном'],['aq-4x8','AQ LED-LINE 4 мм']],v=>f.lightSystem=v);
   if(f.light!=='off'){
    number('lightAxis','От переднего торца до оси, мм',f.lightAxis,0,1200,v=>f.lightAxis=v,.25);
    number('lightStart','От низа боковины, мм',f.lightStart,0,2400,v=>f.lightStart=v,.5);
    number('lightEnd','От верха боковины, мм',f.lightEnd,0,2400,v=>f.lightEnd=v,.5);
   }
   if(f.workLight)number('underAxis','От переднего торца дна до оси, мм',f.underAxis,0,1200,v=>f.underAxis=v,.25);
  }
  if(this.tab==='materials'){
   select('scope','Материалы корпуса и фасадов',this.wholeKitchen?'all':'one',[['one','Этот шкаф'],['all','Все настраиваемые кухонные шкафы']],v=>this.wholeKitchen=v==='all');
   if(!locked||this.wholeKitchen)this.picker(grid,'Корпус',f.materials.body,f.bodyThickness??18,m=>{f.materials.body=m;this.changedRoles.add('body');});
   else grid.append(el('p','Корпус: '+(this.app.adapter.material(f.materials.body)?.name??'Белый 605 PO')));
   const stock=drawerStock(f);
   if(stock.movento)grid.append(el('p',moventoStock));
   if(stock.boxes)grid.append(el('p','Дно и задняя стенка 18 мм в декоре корпуса. Обработка по выбранной модели Blum.'));
   if(stock.other){
    if(stock.movento)grid.append(el('p','Настройка ЛДСП 16 мм относится только к остальным комплектам.'));
    if(f.drawerSystems?.some(s=>s?.startsWith('av-77')))grid.append(el('p','AvanTech YOU H77 · дно Extravert 8 мм под цвет ящика. Декор 16 мм применяется к задней стенке.'));
    this.picker(grid,'Дно и задние стенки шуфляд',f.materials.drawer,16,m=>{f.materials.drawer=m;this.changedRoles.add('drawer');},()=>this.render(),'Авто · по цвету комплекта');
    if(f.materials.drawer)grid.append(button('Вернуть подбор по цвету комплекта',()=>{
     delete f.materials.drawer;this.changedRoles.add('drawer');this.render();this.useDrawerBoard(f);
    }));
   }
   if((!glass||this.wholeKitchen)&&(!locked||this.wholeKitchen))this.picker(grid,'Фасады',f.materials.front,isTW(f.kitchenModusFit)?16:18,m=>{f.materials.front=m;this.changedRoles.add('front');});
   else grid.append(el('p',glass?'Фасады витрины · алюминиевая рамка и стекло.':'Фасады: '+(this.app.adapter.material(f.materials.front)?.name??'Дуб Каньон 365 SWN')));
   const parts=this.previewParts().filter(p=>materialRole(p.key,p.item));
   const key=this.partKey&&parts.some(p=>p.key===this.partKey)?this.partKey:'';
   select('part','Отдельная деталь',key,[['','Выберите на модели или из списка'],...parts.map(p=>[p.key,p.label])],v=>this.partKey=v);
   const part=parts.find(p=>p.key===key);
   if(part){
    const override=f.materials.parts[key],role=materialRole(key,part.item);
    this.picker(grid,part.label,override??f.materials[role]??part.item.body_variant_id,part.item.blank_thickness_mm,id=>f.materials.parts[key]=id);
    if(override)grid.append(button('Вернуть материал детали по умолчанию',()=>{delete f.materials.parts[key];this.render();}));
   }
  }
  this.draw();
 }
 penalBackControls(grid){
  const f=this.fields,o=f.workshop;
  const group=(key,title,options,active)=>{
   const wrap=el('fieldset');wrap.className='ai-span';wrap.append(el('legend',title));
   const cards=el('div');cards.className='furniture-choice-grid';
   for(const [value,label] of options){
    const option={...o,[key]:value};
    if(key==='upperVitrine')option.upperBack='auto';
    const card=button('',()=>{
     if(value===active)return;
     o[key]=value;
     if(key==='upperVitrine'){
      o.upperBack='auto';
      if(f.hingeSettings)delete f.hingeSettings['door-upper-'+f.swing];
      if(!value)f.shelfChoices=f.shelfChoices.map(v=>v.startsWith('board/')?v:'board/'+(f.shelfFixing??'95388'));
     }
     this.render();
     this.form.querySelector('[data-penal-back="'+key+'-'+value+'"]')?.focus({preventScroll:true});
    });
    card.dataset.penalBack=key+'-'+value;card.setAttribute('aria-pressed',String(value===active));
    card.append(penalSectionPicture(option,key),el('strong',label));cards.append(card);
   }
   wrap.append(cards);grid.append(wrap);
  };
  group('upperVitrine','Фасад над техникой',[[false,'ЛДСП'],[true,'Витрина Z1 / Modus']],o.upperVitrine);
  group('upperBack','Задняя стенка над '+(o.microwave?'СВЧ':'духовкой'),
   [['hdf','ЛХДФ 3 мм в паз'],['board','ЛДСП 18 мм на полке']],o.upperBack==='auto'?(o.upperVitrine?'board':'hdf'):o.upperBack);
  group('lowerBack','Задняя стенка под духовкой',[[false,'Без стенки'],[true,'ЛХДФ 3 мм в паз']],o.lowerBack);
  const note=el('p','Отступ от заднего края 50 мм. Ниши техники открыты.'+
   (o.drawers&&o.lowerBack?' Для шуфляд доступно '+(f.depth-54)+' мм до стенки.':''));
  note.className='ai-span';grid.append(note);
 }
 penalControls(grid,number,select){
  const f=this.fields,o=f.workshop,article=penalLowerArticle(f),gola=article==='118124',floor=kitchenFootHeight(f);
  const preview=(drawers,microwave)=>globalThis.MF_CHOICE_CARDS.studioCard(
   'penal-'+drawers+'-'+(microwave?'micro':'oven'),undefined,()=>penalPicture(drawers,microwave,gola,article!=='none'&&!gola));
  const choices=penalReferences(this.app.adapter.items,this.current?.metadata.group_id);
  const suitable=count=>choices.filter(r=>{
   if(count!==2)return count?r.drawer.length:r.door.length;
    return r.drawer.length===2;
  });
  const options=el('fieldset');options.className='ai-span';options.append(el('legend','Под духовкой'));
  const cards=el('div');cards.className='furniture-choice-grid';
  for(const [count,label] of [[0,'Распашная дверца'],[1,'Одна шуфляда'],[2,'Две шуфляды']]){
   const card=button('',()=>{
    o.drawers=count;f.hingeSettings=null;
    const upper=o.alignment?.upper,lower=suitable(count).find(r=>r.id===o.alignment?.lower)??suitable(count).at(-1);
    o.alignment={...(upper?{upper}:{}),...(lower?{lower:lower.id,index:0}:{})};
    this.render();
    this.form.querySelector('[data-penal-front="'+count+'"]')?.focus({preventScroll:true});
   });
   card.dataset.penalFront=count;card.setAttribute('aria-pressed',String(o.drawers===count));card.append(preview(count,o.microwave),el('strong',label));cards.append(card);
  }
  options.append(cards);grid.append(options);
  const equipment=el('fieldset');equipment.className='ai-span';equipment.append(el('legend','Техника в пенале'));
  const equipmentCards=el('div');equipmentCards.className='furniture-choice-grid';
  for(const [microwave,label] of [[false,'Духовка'],[true,'Духовка и СВЧ']]){
   const card=button('',()=>{o.microwave=microwave;this.render();this.form.querySelector('[data-penal-equipment="'+microwave+'"]')?.focus({preventScroll:true});});
   card.dataset.penalEquipment=microwave;card.setAttribute('aria-pressed',String(o.microwave===microwave));
   card.append(preview(o.drawers,microwave),el('strong',label));equipmentCards.append(card);
  }
  equipment.append(equipmentCards);grid.append(equipment);
  const refs=suitable(o.drawers),changeRef=(key,id)=>{
   const alignment={...o.alignment,[key]:id};
   if(!id)delete alignment[key];
   if(key==='lower')alignment.index=0;
   o.alignment=alignment;
  };
  select('referenceLower','Выровнять фасады по шкафу',o.alignment?.lower??'',
    [['','Задать высоту вручную'],...refs.map(r=>[r.id,r.name])],v=>changeRef('lower',v));
  const ref=refs.find(r=>r.id===o.alignment?.lower),fronts=o.drawers?ref?.drawer:ref?.door;
  if(fronts?.length>1&&o.drawers!==2)
   select('referenceIndex','Фасад в выбранном шкафу',o.alignment.index??0,fronts.map(([low,high],i)=>[i,(i+1)+' · '+low+'–'+high+' мм от пола']),v=>o.alignment.index=Number(v));
  if(!f.tallAlignment?.top)select('referenceUpper','Верх пенала по навесному шкафу',o.alignment?.upper??'',
   [['','Задать высоту вручную'],...choices.filter(r=>r.upper.length).map(r=>[r.id,r.name])],v=>changeRef('upper',v));
  if(!o.alignment?.lower)number('ovenLevel','Низ ниши духовки от пола, мм',o.ovenLevel+floor,300+floor,1050+floor,v=>o.ovenLevel=v-floor,.5);
  else try{
   const aligned=alignedPenalFields(f,this.app.adapter.items,floor,this.current?.metadata.group_id);
   grid.append(el('p','Низ ниши духовки '+(aligned.workshop.ovenLevel+floor)+' мм от пола.'));
  }catch{/* The preview reports the incompatible reference. */}
 }
 tallControls(grid){
  const f=this.fields,targets=this.tallTargets;
  const panel=el('fieldset');panel.className='ai-span ai-tall-align';
  panel.append(el('legend','Выравнивание пенала'));
  for(const [axis,title,action,empty] of [
   ['top','Верхний шкаф для выравнивания','Вровень с верхними','Добавьте верхний шкаф.'],
   ['front','Нижний шкаф для линии фасадов','От стены до линии фасадов','Добавьте нижнюю тумбу, обращённую в ту же сторону.']
  ]){
   const list=targets[axis],key=f.tallAlignment?.[axis],active=list.find(t=>t.id===key);
   const block=el('div'),label=el('label',title),select=el('select'),note=el('small');
   select.name=axis==='top'?'tallAlignTop':'tallAlignFront';
   select.setAttribute('aria-label',title);
   const mm=value=>value.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:2})+' мм';
   for(const t of list){
    const value=mm(axis==='top'?t.top:t.fromWall);
    select.add(new Option(t.name+' · '+value,t.id));
   }
   if(!list.length)select.add(new Option('Нет подходящих шкафов',''));
   const selected=this.tallPicks[axis]??key;
   if(list.some(t=>t.id===selected))select.value=selected;
   const apply=button(action,()=>{
    try{
     this.fields=alignTallFields(f,targets,axis,select.value);
     this.tallPicks[axis]=select.value;
     this.render();
     this.form.querySelector('[data-tall-align="'+axis+'"]')?.focus({preventScroll:true});
    }catch(error){note.textContent=error.message;note.classList.add('ai-align-error');}
   });
   apply.dataset.tallAlign=axis;
   apply.disabled=select.disabled=!list.length;
   label.append(select);note.setAttribute('role','status');
   const refresh=()=>{
    note.classList.remove('ai-align-error');
    const candidate=list.find(t=>t.id===select.value);
    const prefix=active&&select.value===key?'Привязано · ':'';
    select.title=select.selectedOptions[0]?.textContent??'';
    note.textContent=!list.length?empty:key&&!active?'Прежний шкаф недоступен. Размер сохранён.':
     prefix+(axis==='top'?'Верх с опорами '+mm(candidate.top):'От стены '+mm(candidate.fromWall)+
       (f.id==='tall-open'?' до торца корпуса':' до фасада'));
   };
   select.onchange=()=>{this.tallPicks[axis]=select.value;refresh();};refresh();
   block.append(label,apply,note);
   if(key){
    const clear=button('Снять привязку',()=>{
     delete f.tallAlignment[axis];delete this.tallPicks[axis];
     if(!Object.keys(f.tallAlignment).length)delete f.tallAlignment;
     this.render();
    });
    clear.dataset.tallClear=axis;clear.setAttribute('aria-label',axis==='top'?'Снять привязку высоты':'Снять привязку глубины');
    block.append(clear);
   }
   panel.append(block);
  }
  grid.append(panel);
 }
 fixingCards(grid,title,selected,index=null){
  const f=this.fields,group=el('fieldset');group.className='ai-shelf-fixings ai-span';group.append(el('legend',title));
  const list=el('div');
  for(const [code,label] of Object.entries(kitchenShelfFixings)){
   const b=button('',()=>{
    if(index!==null)f.shelfChoices[index]='board/'+code;
    else{
     f.shelfChoices=boardFixingChoices(f.shelfChoices,code);
     f.dryerFixings=Array(5).fill(code);
     f.shelfFixing=code;
     if(this.fixingScope==='project')this.projectFixing=code;
    }
    this.render();
    this.form.querySelector('[data-shelf-index="'+b.dataset.shelfIndex+'"][data-shelf-fixing="'+code+'"]')?.focus({preventScroll:true});
   });
   b.dataset.shelfIndex=index??'all';b.dataset.shelfFixing=code;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(selected===code));
   const detail={'95388':'SEKURA 2 · 95388',confirmat:'7×50 мм',cam_dowel:'Шкант 8×35 мм'}[code];
   b.append(jointPhotos(code),el('strong',label),el('small',detail));list.append(b);
  }
  group.append(list);grid.append(group);
 }
 stockPreview(){
  const {bridge,adapter}=this.app,box=this.stockBox,f=this.fields;
  const carrier=this.current?.items.find(i=>i.countertopDepthMm!=null)??this.replaceSource;
  const choice=this.worktopChoice,id=choice?.variant_id??carrier?.countertopMaterialId??DEFAULT_WORKTOP_ID;
  const material=choice??adapter.material(id);
  const width=Number(material?.width)||(id===DEFAULT_WORKTOP_ID?600:0);
  const length=Number(material?.length??carrier?.countertopStockLengthMm??4100);
  const request={variant:id,width:f.worktopDepth,length:f.width,thickness:carrier?.countertopThicknessMm??38};
  const key=JSON.stringify([request,width,length,carrier?.countertopEnabled]);
  if(box.dataset.key===key)return;
  box.dataset.key=key;
  const shortage=f.worktopDepth-width,extra=f.width-length+20;
  box.hidden=carrier?.countertopEnabled===false||!Number.isInteger(f.worktopDepth)||f.worktopDepth<200||
    !Number.isInteger(f.width)||(!choice&&width>0&&shortage<=0&&extra<=0);
  box.replaceChildren();if(box.hidden)return;
  const title=material?.name??(id===DEFAULT_WORKTOP_ID?'EGGER F243 ST76':'Столешница проекта');
  const message=el('strong',[title,width?length+' × '+width+' мм':'формат не загружен'].join(' · '));
  const note=el('p');note.setAttribute('role','status');
  box.append(el('legend','Формат столешницы'),message,note);
  const texture=material?.visual?.preview_url??material?.visual?.texture_url;
  if(texture?.startsWith('/')&&!texture.startsWith('//')){
   const sample=el('img');sample.alt='Образец · '+title;sample.src=texture;
   sample.width=56;sample.height=32;sample.loading='lazy';sample.style.objectFit='cover';
   message.prepend(sample);
  }
  if(choice)box.append(button('Вернуть исходный материал',()=>{this.worktopChoice=null;this.stockPreview();}));
  if(width&&shortage<=0&&extra<=0){
   note.textContent='Подходит для этого шкафа. Изменение применится при сохранении. Длину общего ряда проверит смета.';return;
  }
  note.textContent=[width&&shortage>0?'По глубине не хватает '+shortage+' мм.':'',
   extra>0?'После торцовки не хватает '+extra+' мм длины.':'',
   'Можно выбрать заготовку или оставить декор для согласования спецзаказа в смете.'].filter(Boolean).join(' ');
  if(!bridge.estimateAccess?.()||this.app.workspace?.isClient())return;
  const status=el('small'),list=el('div');list.className='ai-material-results';
  const live=()=>box.isConnected&&box.dataset.key===key&&this.fields===f;
  const load=button('Подобрать формат',async()=>{
   load.disabled=true;list.replaceChildren();status.textContent='Проверяем каталог…';
   try{
    const {estimateCurrency,materialPriceOverrides}=bridge.state();
    const result=await bridge.request('/3d-estimates/worktop-options','POST',{...request,estimateCurrency,materialPriceOverrides});
    if(!live())return;
    status.textContent=result.choices.length?'Цена материала до наценки. Выбор изменит только этот шкаф.':'Подходящего формата нет. Согласуйте спецзаказ или измените размеры.';
    for(const entry of result.choices){
     const label=[entry.title,[entry.length,entry.width,entry.thickness].join(' × ')+' мм',
      entry.sameDecor?'тот же декор':'смена декора',
      entry.price==null?'цена по запросу':entry.price.toLocaleString('ru-BY')+' '+result.currency+'/'+entry.unit].join(' · ');
     const pick=button(label,async()=>{
      if(!live()||list.dataset.busy)return;
      list.dataset.busy='1';status.textContent='Проверяем формат…';
      try{
       const item=await bridge.request('/catalogue/materials/'+encodeURIComponent(entry.id));
       if(!live())return;
       if(item.variant_id!==entry.id||['width','length','thickness'].some(k=>Number(item[k])!==entry[k]))
        throw Error('Размеры в каталоге изменились. Повторите подбор.');
       bridge.cacheMaterial(item);this.worktopChoice=item;this.stockPreview();
      }catch(e){if(live())status.textContent=e.message||'Не удалось проверить материал.';}
      finally{delete list.dataset.busy;}
     });
     list.append(pick);
    }
    load.hidden=!!result.choices.length;
   }catch{if(live())status.textContent='Нет доступа к подбору. Материал сохранён без изменений.';}
   finally{load.disabled=false;}
  });
  box.append(load,status,list);
 }
 picker(grid,title,id,thickness,assign,refresh=()=>this.render(),fallbackLabel='Материал проекта'){
  const card=el('fieldset');card.className='ai-picker ai-span';card.append(el('legend',title));
  const material=this.app.adapter.material(id),defaultIds=globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS;
  const known=id===defaultIds.body_variant_id?'BYSPAN 605 PO':id===defaultIds.front_variant_id?'Дуб Каньон 365 SWN':id===CARCASS_BACK_MATERIAL_ID?'ЛХДФ белый':fallbackLabel;
  const active=el('strong',material?.name??known);card.append(active);
  const tape=edgeCaption(material,title==='Фасады'?2:title==='Корпус'?1:null);
  if(tape)card.append(el('small',tape));
  const input=el('input');input.type='search';input.placeholder='Название или артикул';input.setAttribute('aria-label','Поиск · '+title);
  const matches=el('div');matches.className='ai-material-results';
  let sequence=0,timer;
  const search=async()=>{
   const ticket=++sequence;matches.textContent='Поиск…';
   try{const r=await this.app.bridge.request('/catalogue/materials?q='+encodeURIComponent(input.value.trim())+'&thickness='+thickness+'&limit=40');
    if(ticket!==sequence||!card.isConnected)return;
    matches.replaceChildren();
    for(const m of r.items.filter(x=>Number(x.thickness)===thickness)){
     const b=button('',()=>{this.app.bridge.cacheMaterial(m);assign(m.variant_id);refresh();});
     const chip=el('i');chip.style.backgroundColor=m.visual?.render_color??'#dedfd9';
     const src=m.visual?.texture_url??m.visual?.preview_url;if(src?.startsWith('/')){const img=el('img');img.loading='lazy';img.src=src;img.alt='';chip.append(img);}
     b.append(chip,document.createTextNode(m.name+' · '+m.thickness+' мм'));matches.append(b);
    }if(!matches.children.length)matches.textContent='Материал этой толщины не найден.';
   }catch{if(ticket===sequence)matches.textContent='Каталог материалов сейчас недоступен.';}
  };
  input.oninput=()=>{sequence++;clearTimeout(timer);timer=setTimeout(search,250);};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);search();}};
  const go=button('Найти',search);card.append(input,go,matches);grid.append(card);
 }
 shelfPanel(built){
  const box=this.shelfBox,f=this.fields,key=f.kitchenSample?null:this.shelfKey;
  const match=/^shelf-(0|dryer)-(\d+)$/.exec(key);
  const part=match&&built.parts.find(p=>p.key===key);
  box.replaceChildren();box.hidden=!part;this.fitted.hidden=Boolean(part);
  if(!part){this.shelfKey=null;return;}
  const index=Number(match[2]),side=match[1]==='dryer',spec=built.spec;
  const value=part.item.blank_shelf??'board/95388';
  const [size,selected]=value.split('/'),board=size==='board';
  const header=el('div'),name=side?'Боковая полка '+(index+1):spec.kitchenDryer?'Полка над сушкой':'Полка '+(index+1);
  header.append(el('strong',name+' · '+(board?'ЛДСП 18 мм':'Стекло '+size+' мм')),
    button('Готово',()=>{this.shelfKey=null;this.draw();}));
  const row=el('div'),all=el('input');all.type='checkbox';all.checked=this.allShelves;
  all.onchange=()=>this.allShelves=all.checked;
  const scope=el('label');scope.append(all,document.createTextNode(board?' Все полки ЛДСП в шкафу':' Все стеклянные полки этой толщины'));
  row.append(scope);
  if(this.current&&materialRole(key,part.item))row.append(button('Материал',()=>this.editPartMaterial(key)));
  const group=el('fieldset');group.className='ai-shelf-fixings';group.append(el('legend','Крепление'));
  const cards=el('div');
  const apply=code=>{
   // Explicit local choices must not be overwritten by a pending project-wide change.
   this.projectFixing=null;this.fixingScope='one';
   if(all.checked&&board){
    f.shelfFixing=code;f.shelfChoices=boardFixingChoices(f.shelfChoices,code);
    f.dryerFixings=Array(5).fill(code);
   }else if(all.checked){
    f.shelfChoices=f.shelfChoices.map((v,i)=>i<spec.shelves&&v.startsWith(size+'/')?size+'/'+code:v);
   }else if(side){
    f.dryerFixings??=Array(5).fill(f.shelfFixing??'95388');f.dryerFixings[index]=code;
   }else f.shelfChoices[index]=size+'/'+code;
   this.render();
   box.querySelector('[data-fixing="'+code+'"]')?.focus({preventScroll:true});
  };
  const options=board?Object.entries(kitchenShelfFixings):fittings.filter(p=>p.kind==='glass'&&p.sizes.includes(Number(size))).map(p=>[p.article,p.name+' · '+p.finish]);
  for(const [code,label] of options){
   const b=button('',()=>apply(code)),detail=board?({'95388':'SEKURA 2 · 95388',confirmat:'7×50 мм',cam_dowel:'Шкант 8×35 мм'})[code]:
    ['арт. '+code,fittings.find(p=>p.article===code)?.detail].filter(Boolean).join(' · ');
   b.dataset.fixing=code;b.setAttribute('aria-pressed',String(selected===code));
   if(board)b.append(jointPhotos(code));
   else{const photo=el('img');photo.src=fittingPhotoUrl(code);photo.alt='';b.append(photo);}
   b.append(el('strong',label),el('small',detail));cards.append(b);
  }
  const inset=spec.depth/2-part.item.z-part.item.depth/2;
  group.append(cards);box.append(header,el('p','Глубина '+part.item.depth+' мм · отступ спереди '+inset+' мм'),group,row);
 }
 pickPart(key){
  if(/^shelf-(0|dryer)-\d+$/.test(key)){
   this.shelfKey=key;this.allShelves=false;
   this.draw();
   this.shelfBox.scrollIntoView({block:'nearest'});
   return;
  }
  if(!this.current){this.shelfKey=null;this.draw();return;}
  this.editPartMaterial(key);
 }
 editPartMaterial(key){
  this.shelfKey=null;
  if(!this.current)return;
  const part=this.previewParts().find(p=>p.key===key);if(!part||!materialRole(key,part.item))return;
  this.partKey=key;this.tab='materials';this.render();
  this.form.querySelector('[name=part]')?.scrollIntoView({block:'nearest'});
 }
 editDepth(fields,key,value,second=false){
  if(!(second?this.returnArm.worktopEnabled:this.linkedTop)){
   fields[key]=value;return;
  }
  const options=second?this.returnDepthOptions:this.depthOptions;
  setCornerDepth(fields,key,value,options);
  if(!Number.isInteger(value)||value<100)return;
  const write=(name,mm)=>{
   const input=this.form.elements.namedItem(name);
   if(input&&Number.isFinite(mm))input.value=String(mm);
  };
  if(key==='worktopDepth')write(second?'returnDepth':'depth',fields.depth);
  else write(second?'returnTop':'worktopDepth',fields.worktopDepth);
  write(second?'returnRear':'worktopRear',fields.rearGap);
  if(!second){this.cornerDepthEdited=true;return;}
  try{
   const root=this.fields;
   root.width=cornerWidthForReturn(root,fields,this.preferredCornerWidth);
   write('width',root.width);
   this.returnOverhang=cornerWorktopFit(fields).overhang;
   write('returnOverhang',this.returnOverhang);
  }catch{ /* draw() displays the construction error while the input is incomplete. */ }
 }
 returnControls(grid,number,select){
  const arm=this.returnArm,r=arm.fields;
  const section=el('fieldset');section.className='ai-span';section.append(el('legend','Примыкающее плечо'));grid.append(section);
  const preset=button('Узкое плечо 200 мм',()=>{
   if(!arm.id){r.width=795;r.swing='pair';r.handle='none';}
   Object.assign(r,{depth:142,worktopDepth:200,rearGap:10});
   if(r.offsets)r.offsets={...r.offsets,plinth:22};
   this.returnDirty=true;this.render();
  });
  const diagram=el('canvas');diagram.width=320;diagram.height=148;diagram.setAttribute('aria-label','Вид сверху: корпуса, фальшпланка и стык ручек под столешницами');diagram.setAttribute('role','img');
  Object.assign(diagram.style,{display:'block',width:'100%',maxWidth:'320px',height:'auto'});
  section.append(diagram,preset);
  const controls=el('div');controls.className='ai-kitchen-grid';section.append(controls);
  const put=control=>{controls.append(control.parentElement);return control;};
  if(r.id==='base-swing')put(number('returnWidth','Ширина примыкающей тумбы, мм',r.width,200,1200,v=>{r.width=v;if(v>600)r.swing='pair';this.returnDirty=true;}));
  const [minDepth,maxDepth]=cabinetSizeLimits(r.id).depth;
  const returnDepth=put(number('returnDepth','Глубина корпуса примыкающей тумбы, мм',r.depth,minDepth,maxDepth,v=>{
   this.editDepth(r,'depth',v,true);this.returnDirty=true;
  }));
  put(number('returnTop','Глубина примыкающей столешницы, мм',r.worktopDepth,200,1200,v=>{this.editDepth(r,'worktopDepth',v,true);this.returnDirty=true;}));
  if(r.id==='base-swing'){
   const profiles=['118124','67698','75975'];
   if(!profiles.includes(r.handle))arm.ordinaryHandle=r.handle;
   put(select('returnGrip','Ручка примыкающей тумбы',profiles.includes(r.handle)?r.handle:'plain',[['plain','Обычный фасад'],['118124','Gola L · 118124'],['67698','Врезная AKS L · 67698'],['75975','Врезная AKS C · 75975']],v=>{
    r.handle=v==='plain'?(arm.ordinaryHandle??'none'):v;
    if(v==='67698'||v==='75975')r.orientation='horizontal';
    this.returnDirty=true;
   }));
  }
  put(number('returnRear','Задний отступ примыкающей тумбы, мм',kitchenBodyRearGap(r),0,300,v=>{r.rearGap=v;this.returnDepthOptions.rear=v;this.returnDirty=true;},.5));
  let fittedDepth,fitButton,fitStatus;
  if(arm.worktopEnabled){
   if(this.returnOverhang==null){
    const offsets=r.offsets??KITCHEN_PARAMETERS;
    this.returnOverhang=r.handle==='118124'?offsets.profile:offsets.surface;
    try{
     const {overhang}=cornerWorktopFit(r);
     if(overhang>=0)this.returnOverhang=Math.round(overhang*2)/2;
    }catch{ /* The drawing reports unsolved dimensions below. */ }
   }
   put(number('returnOverhang','Желаемый свес от фасада, мм',this.returnOverhang,0,1200,v=>{
    this.returnOverhang=v;
    if(Number.isFinite(v))this.returnDepthOptions.front=v+(r.bodyThickness??18);
   },.5));
   fitStatus=el('p');fitStatus.setAttribute('role','status');
   fitButton=button('Подогнать глубину этой тумбы',()=>{
    r.depth=fittedDepth;returnDepth.value=fittedDepth;this.returnDirty=true;this.draw();
   });
   section.append(fitStatus,fitButton);
  }
  if(!arm.id&&!this.returnDirty)section.append(button('Добавить примыкающую тумбу',()=>{this.returnDirty=true;this.render();}));
  const output=el('p');section.append(output);
  this.updateArmDrawing=()=>{
   if(fitButton){
    fitButton.disabled=true;
    fitStatus.textContent='';
    const requested=this.returnOverhang;
    const {overhang,maxBodyDepth}=cornerWorktopFit(r,requested);
    fittedDepth=maxBodyDepth;
    const actual=Number(Math.abs(overhang).toFixed(2));
    const summary=overhang<0?'Столешница не доходит до фасада на '+actual+' мм.':'Текущий свес '+actual+' мм.';
    if(Number.isFinite(requested)&&requested>=0){
     const fits=fittedDepth>=minDepth&&fittedDepth<=maxDepth;
     fitButton.disabled=!fits||r.depth===fittedDepth;
     fitStatus.textContent=summary+' '+(fits?'С выбранным свесом глубина корпуса до '+fittedDepth+' мм.'
      :'Для такого свеса увеличьте глубину столешницы или уменьшите задний отступ.');
    }else fitStatus.textContent=summary;
   }
   const f=this.fields,depth=f.worktopDepth,returnTop=r.worktopDepth;
   const design=cornerDesign(f),flush=flushCorner(design),handles=handleCorner(design);
   const trim=handles?cornerReveal(design):f.workshop.cornerFinish==='edge'&&!flush?f.workshop.edgeDepth:18;
   const w=f.width,rear=kitchenBodyRearGap(f),sideRear=kitchenBodyRearGap(r);
   const mainFront=rear+f.depth,turn=sideRear+r.depth,mateStart=mainFront+18+trim;
   const scale=Math.min(300/Math.max(w,returnTop),138/Math.max(depth,mateStart+r.width));
   const ctx=diagram.getContext('2d');ctx.clearRect(0,0,320,148);
   if([w,r.width,scale,depth,returnTop].every(n=>Number.isFinite(n)&&n>0)){
    ctx.save();ctx.translate(f.swing==='left'?10:310,4);ctx.scale((f.swing==='left'?1:-1)*scale,scale);
    ctx.lineWidth=1/scale;
    ctx.strokeStyle='#87968b';ctx.setLineDash([3/scale,3/scale]);
    ctx.strokeRect(0,0,w,depth);ctx.strokeRect(0,depth,returnTop,Math.max(0,mateStart+r.width-depth));ctx.setLineDash([]);
    ctx.fillStyle='#d5ded2';ctx.strokeStyle='#365346';
    ctx.fillRect(0,rear,w,f.depth);ctx.strokeRect(0,rear,w,f.depth);
    ctx.fillRect(sideRear,mateStart,r.depth,r.width);ctx.strokeRect(sideRear,mateStart,r.depth,r.width);
    const end=blindFromReturn(f,r);
    ctx.fillStyle='#aa6c37';ctx.fillRect(end-120,mainFront,120,18);
    if(handles){
     const line=end-cornerReveal(design);
     ctx.fillRect(line-18,mainFront+18,18,trim);
     ctx.fillStyle='#849785';
     for(const x of [line-36,sideRear]){
      ctx.fillRect(x,mainFront+18,18,trim);
      ctx.strokeRect(x,mainFront+18,18,trim);
     }
     ctx.fillStyle='#426c59';ctx.fillRect(end+1.5,mainFront,w-end-3,18);
     ctx.fillRect(line-18,mateStart+1.5,18,r.width-3);
    }
    if(flush&&f.workshop.cornerFinish==='edge'){
     for(const x of [sideRear,end-20+.5-f.workshop.edgeDepth])ctx.fillRect(x,mainFront+18,f.workshop.edgeDepth,18);
     if(f.handle==='118124'&&r.handle==='118124'){
      ctx.strokeStyle='#222';ctx.lineWidth=1.6/scale;ctx.beginPath();
      ctx.moveTo(w,mainFront);ctx.lineTo(turn,mainFront);ctx.lineTo(turn,mateStart+r.width);
      ctx.moveTo(turn,mainFront);ctx.lineTo(turn-26.8,mainFront-26.8);ctx.stroke();
     }
    }
    ctx.restore();
   }
   const blind=this.form.querySelector('[name=blind]');
   let b=f.workshop.blind;
   if(this.returnDirty||arm.id){
    b=blindFromReturn(f,r);
    if(blind){blind.value=Number.isFinite(b)?b:'';blind.readOnly=true;}
    fitCornerOpening(f,b);f.workshop.blind=b;
   }
   output.textContent=(w!==this.preferredCornerWidth?'Ширина угловой тумбы изменена до '+w+' мм, чтобы проём был от 300 до 600 мм. ':'')+
    'Глухая часть '+b+' мм · проём '+(w-b)+' мм · ширина фасада '+(w-b-3)+' мм'+
    (handles?' · Три планки по 50 мм · зазор до фасада 1,5 мм':'');
  };
 }
 upperTurn(grid,number,select){
  const f=this.fields,o=f.workshop,a=this.app.adapter;
  select('swing','ВМУД1 · сторона угла',f.swing,[['left','Влево · петли слева'],['right','Вправо · петли справа']],value=>{
   f.swing=value;f.hingeSettings=null;
   delete o.returnDepth;delete o.returnReference;delete o.returnProjection;
   resolveUpperCorner(a,f,this.current);
  });
  const targets=upperCornerTargets(a,this.current);
  const arm=targets.find(t=>t.id===o.returnReference),main=targets.find(t=>t.id===o.wallReference);
  const depth=number('returnDepth',arm?'Глубина соседнего шкафа, мм':'Глубина следующего шкафа, мм',o.returnDepth??'',200,832,v=>{
   if(Number.isFinite(v))o.returnDepth=v;else delete o.returnDepth;
  });
  depth.readOnly=!!arm;
  const note=el('div');note.className='ai-turn-note ai-span';grid.append(note);
  note.append(el('strong',arm?'Глубина по шкафу «'+arm.name+'»':'Какой глубины будет следующий верхний шкаф?'));
  if(!arm){
   depth.placeholder='Укажите глубину';
   const quick=el('div');quick.className='ai-presets';
   const set=v=>{depth.value=String(v);depth.dispatchEvent(new Event('input',{bubbles:true}));};
   for(const mm of [303,320,340])quick.append(button(mm+' мм',()=>set(mm)));
   quick.append(button('Как у этого шкафа',()=>set(f.depth+rearProjection({...f,back:true}))));
   note.append(quick);
  }
  note.append(el('p','Глубина от стены с учётом задней стенки, без фасада.'+
   (main?' Боковина основного ряда по шкафу «'+main.name+'».':'')));
  const plan=el('div');plan.className='ai-turn-plan';note.append(plan);
  this.updateCornerWidth=()=>{
   alignUpperCorner(f,targets);
   const v=o.returnDepth;
   plan.replaceChildren();
   if(!Number.isInteger(v)||v<200||v>832||!Number.isFinite(f.width)||!f.width)return;
   const face=o.blind-50,side=f.swing==='left',x=face*270/f.width;
   const label=side?x+14:270-x-14;
   // The dark segment is the second false strip. Its outside line continues
   // along the adjacent closed front, irrespective of the opening animation.
   plan.innerHTML='<svg viewBox="0 0 300 92" role="img" aria-label="Вид сверху. Передняя планка и фасад в одной плоскости">'+
    '<g transform="translate(15 5)"><g transform="'+(side?'':'translate(270 0) scale(-1 1)')+'">'+
    '<rect width="270" height="27" fill="#e1ebe4" stroke="#647e70"/>'+
    '<path d="M0 30H270" stroke="#89a899" stroke-width="5"/>'+
    '<rect y="49" width="'+x+'" height="30" fill="#dfebe8" stroke="#709487" stroke-dasharray="3 2"/>'+
    '<path d="M'+(x-2)+' 32v16" stroke="#b65c19" stroke-width="5"/>'+
    '<path d="M'+x+' 32V80" stroke="#135840" stroke-width="2"/></g>'+
    '<g fill="#183c30" font-size="11.5" font-weight="600"><text x="135" y="18" text-anchor="middle">ВМУД1 · '+f.width+' мм</text>'+
    '<text x="'+label+'" y="46" text-anchor="'+(side?'start':'end')+'">Планка 50 мм</text>'+
    '<text x="'+(side?x/2:270-x/2)+'" y="68" text-anchor="middle">'+v+' мм</text>'+
    '<text x="'+label+'" y="68" text-anchor="'+(side?'start':'end')+'">До фасада '+face+' мм</text></g></g></svg>';
   plan.append(el('p','Глухая часть '+o.blind+' мм · фасад '+(f.width-o.blind-3)+' мм'));
   const min=Math.ceil(o.blind+300),max=Math.min(1200,Math.floor(o.blind+upperOpeningMax(o)));
   if(f.width<min||f.width>max){
    const value=Math.min(max,Math.max(min,f.width));
    plan.append(button('Подогнать ширину до '+value+' мм',()=>{f.width=value;this.render();}));
   }
  };
 }
 renderWallGaps(built){
  const a=this.app.adapter;
  const gaps=this.current?previewKitchenWallGaps(a,this.current,built.spec,built.envelope,this.returnDirty?this.returnArm.fields:null):[];
  const id=built.spec.kitchenModel,tier=id==='wall-loft'?'mezzanine':id.startsWith('wall-')?'wall':'base';
  const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const side=(label,value)=>label+' '+(value<-.005?'не хватает ':'')+format.format(Math.abs(value))+' мм';
  const space=previewKitchenSpace(a,this.current,built.spec,built.envelope,this.replaceSource);
  const title=el('strong',(space.atWall?'Стена '+space.wall+' · ':'')+'Доступно для шкафа '+format.format(Math.max(0,space.available))+' мм');
  const rest=el('div','Свободно '+side('слева',space.left)+' · '+side('справа',space.right));
  rest.className='ai-gap-result';
  this.gapScale.setAttribute('aria-label','Свободное место по сторонам шкафа');
  const mark=(name,value)=>{
   const tick=el('div');tick.append(el('span',value<-.005?'Не хватает':name),el('strong',format.format(Math.abs(value))+' мм'));
   if(value<-.005)tick.className='ai-gap-short';return tick;
  };
  this.gapScale.replaceChildren(mark('Слева',space.left),mark('Шкаф',built.spec.width),mark('Справа',space.right));
  if(space.after<-.005)rest.classList.add('dryer-error');
  const controls=[rest,title],f=this.fields,control=this.form.elements.namedItem('width');
  if(control&&!control.disabled&&!control.readOnly){
   const choices=control.options?[...control.options].map(o=>Number(o.value)).filter(v=>v<=space.available).sort((a,b)=>a-b):null;
   const max=vmud(f)?Math.min(1200,Math.floor(f.workshop.blind+upperOpeningMax(f.workshop))):Number(control.max)||1200;
   const bounds=liftWidths(built.spec);
   const limit=choices?choices.at(-1):Math.min(max,bounds?.max??max,Math.floor(space.available));
   if(limit>=(vmud(f)?f.workshop.blind+300:bounds?.min??(Number(control.min)||1))&&f.width!==limit){
    const fill=button((limit===space.available?'По остатку':'Максимум')+' · '+limit+' мм',()=>{
     control.value=String(limit);
     control.dispatchEvent(new Event(choices?'change':'input',{bubbles:true}));
     if(!choices&&control.onchange)control.dispatchEvent(new Event('change',{bubbles:true}));
    });
    fill.dataset.kitchenFitWidth=String(limit);controls.push(fill);
   }
  }
  this.wallGapInfo.replaceChildren(...controls,...gaps.flatMap(({wall,atWall,left,right,nearest},i)=>{
   const heading=gaps.length>1?(i?'Примыкающее плечо':'Основное плечо')+' · ':'';
   const lines=[el('p',heading+'До стен от торцов ряда · '+side('слева',left)+' · '+side('справа',right)+(atWall?' · стена '+wall:''))];
   const margins=atWall&&a.state.kitchenRowMargins?.[wall+'-'+tier];
   if(margins?.left||margins?.right)lines.push(el('p','С учётом доборов · '+side('слева',left-(margins.left??0))+' · '+side('справа',right-(margins.right??0))));
   for(const [key,label] of [['left','слева'],['right','справа']]){
    const obstacle=nearest[key];
    if(obstacle)lines.push(el('p',obstacle.gap<-.005?'Пересечение '+label+' с «'+obstacle.name+'» на '+format.format(-obstacle.gap)+' мм':
     'До «'+obstacle.name+'» '+side(label,obstacle.gap)));
   }
   return lines;
  }));
 }
 async useDrawerBoard(fields){
  try{
   await fetchKitchenFinishes(this.app.bridge,fields.materials.front,true);
   if(this.fields!==fields||fields.materials.drawer||!this.dialog.open)return;
   // Do not turn automatic selection into a manual, cabinet-wide override.
   this.render();
  }catch(error){if(this.fields===fields)this.status.textContent=error.message;}
 }
 previewParts(){try{return this.build().parts;}catch{return [];}}
 build(candidate=this.fields){
  const f=this.returnDirty||this.returnArm?.id||this.returnArm?.library?candidate:
   resizeDetachedCorner(candidate,this.current?.metadata.spec.width);
  if(f.id.startsWith('wall-')&&this.manual){
   if(f.upperTop==='ceiling')f.height=this.app.adapter.room.height-f.elevation;
   f.topFiller=f.upperTop==='filler'?this.app.adapter.room.height-f.elevation-f.height:0;
   if(f.topFiller&&(f.topFiller<40||f.topFiller>1200))throw Error('Для верхней фальшпанели оставьте от 40 до 1200 мм до потолка.');
  }
  if(this.returnDirty||this.returnArm?.id&&f.swing===this.current.metadata.spec.front.swing){
   const blind=blindFromReturn(f,this.returnArm.fields);
   Object.assign(f.workshop,fitCornerOpening(f,blind,this.returnArm.fields).workshop);
  }
  const fields=f.id==='tall-cargo'?kitchenCargoPlacement(this.app.adapter,f,this.current).fields:
   f.id==='tall-appliance'?alignedPenalFields(f,this.app.adapter.items,kitchenFootHeight(f),this.current?.metadata.group_id):f;
  if(candidate!==this.fields){
   const limits=cabinetSizeLimits(f.id);
   for(const k of ['width','height','depth']){
    if(f[k]===this.fields[k])continue;
    const [min,max]=limits[k];
    if(f[k]<min||f[k]>max)throw Error('Допустимо от '+min+' до '+max+' мм.');
    if(k!=='width'&&this.inherited&&!this.manual||this.form.elements.namedItem(k)?.readOnly)
     throw Error('Этот размер задан параметрами кухни. Перейдите в ручной режим.');
   }
  }
  const s=kitchenSpec(fields),m=f.materials;
  const prev=this.current?.metadata.spec;
  if(s.kitchenHood&&prev?.kitchenVent&&sameDuct(s,prev))s.kitchenVent=structuredClone(prev.kitchenVent);
  const built=buildCarcass(s,{idPrefix:'questionnaire-preview',bodyMaterialId:m.body,frontMaterialId:m.front,backMaterialId:CARCASS_BACK_MATERIAL_ID,metalMaterialId:m.drawer});
  if(s.kitchenHood||s.kitchenVent||s.kitchenDryer?.side&&(s.kitchenDryer.openings||s.kitchenDryer.lift||s.kitchenDryer.setback!=null)){
   const position={x:0,z:0,elevation_mm:s.elevation,rotation:0};
   const assistant_carcass={group_id:'questionnaire-preview',spec:s,position};
   nativeCarcassJoints(placeCarcass(built,position).map(it=>({...it,assistant_carcass})));
  }
  for(const {key,item} of built.parts){if(materialRole(key,item)&&m.parts[key])item.body_variant_id=m.parts[key];}
  return built;
 }
 ovenChoices(grid){
  const box=el('fieldset');box.className='ai-span';box.append(el('legend','Компоновка духовки'));
  const row=el('div');row.className='kitchen-picture-choices';
  for(const [layout,title] of [['oven-top','Духовка сверху · шуфляда снизу'],['drawer-top','Духовка снизу · шуфляда сверху'],['closed-top','Духовка снизу · закрытая ниша сверху']]){
   const upper=layout!=='oven-top',fixed=layout==='closed-top',y=upper?29:9,p=upper?9:88;
   const active=(this.fields.workshop.ovenLayout??'oven-top')===layout;
   const button=el('button');
   button.type='button';button.dataset.ovenLayout=layout;button.setAttribute('aria-pressed',String(active));
   button.innerHTML=`<svg viewBox="0 0 116 118" width="100%" height="110" aria-hidden="true">
    <path d="M12 6h92v102H12z" fill="#dac7a7" stroke="#76674e"/><path d="M8 3h100v5H8zM15 108h86v7H15z" fill="#646561"/>
    <g transform="translate(14 ${y})"><rect width="88" height="77" rx="1" fill="#282d30"/>
     <path d="M0 0h88v14H0z" fill="#919796"/><circle cx="10" cy="7" r="4" fill="#272b2c"/><circle cx="78" cy="7" r="4" fill="#272b2c"/>
     <rect x="10" y="29" width="68" height="39" rx="5" fill="#4a5558"/><path d="M8 20h72" stroke="#ddd" stroke-width="3"/></g>
    <g transform="translate(14 ${p})"><rect width="88" height="18" fill="${fixed?'#d7c3a3':'#9dc8b6'}" stroke="#43584f"/>
     ${fixed?'':'<path d="M31 6h26" stroke="#15493b" stroke-width="3"/>'}</g></svg>`;
   button.append(el('span',title));button.onclick=()=>{this.fields.workshop.ovenLayout=layout;this.render();};row.append(button);
  }
  const hint=el('p');hint.dataset.ovenHint='';hint.setAttribute('aria-live','polite');
  box.append(row,hint,el('small','Сзади полки оставлен канал 50 мм. Сверьте вентиляцию и размеры ниши с монтажной картой духовки. Если направляющие не помещаются, ставится неподвижный фасад.'));
  grid.append(box);
 }
 draw(){
  const f=this.fields,base=isBase(f.id);
  if(base&&this.stockBox?.isConnected)this.stockPreview();
  this.fitted.replaceChildren();const seen=new Set();
  const selectedShelves=f.shelfChoices.slice(0,f.shelves);
  if(f.id==='wall-dryer'&&dryerFor(f.dryerArticle)?.width<f.width)
   for(let i=0;i<(f.dryerCount??1);i++)selectedShelves.push('board/'+(f.dryerFixings?.[i]??f.shelfFixing??'95388'));
  for(const value of selectedShelves){
   if(seen.has(value))continue;seen.add(value);const c=choice(value,18),n=selectedShelves.filter(v=>v===value).length;
   const art=c.scheme==='cam_dowel'?'cam':c.hardware.article;
   this.fitted.append(productCard(fittingPhotoUrl(art),shelfDescription(c,n)));
  }
  const sku=hangerCode(f),hanger=hangerProduct(sku);
  if(hanger?.photo)this.fitted.append(productCard('/account/planner/'+hanger.photo,hanger.label+' · '+sku));
  if(isFloor(f.id)&&f.id!=='base-dishwasher')this.fitted.append(productCard(fittingPhotoUrl(f.feet),kitchenFootHeight(f)+' мм · '+f.feet));
  if(f.light!=='off'||f.workLight){const p=hardwareArtwork(null,'vitrine','light_system',f.lightSystem);if(p)this.fitted.append(productCard(p.src,p.article+' · '+(f.lightSystem==='aq-4x8'?'AQ LED-LINE':'LIRA-1707')));}
  this.hingeSummary.textContent=(f.id==='wall-dryer'?'Петли · 130 мм от краёв фасада · ':'Петли · ')+(f.hingeSettings?.['door-'+this.hingeSide]?.article??f.hinge);
  const current=this.form.querySelector('[data-selected-handle]');
  if(current)current.textContent=f.handle==='none'?'Фасад без ручки':(f.handle==='118124'?'На корпусе · ':'На фасаде · ')+kitchenHandleLabel(f.handle,railPhotosByArticle.get(f.handle),f.handlePosition?.install??null);
  for(const b of this.form.querySelectorAll(isVitrine(f.id)?'[data-foot],[data-rail-article]':'[data-foot],[data-rail-article],[data-hinge-article]'))b.setAttribute('aria-pressed',String(b.dataset.foot===f.feet||b.dataset.railArticle===f.handle||b.dataset.hingeArticle===f.hinge));
  const open=this.tab==='handles'?this.handlesOpen:this.showOpen;
  if(selectedBasket(f)?.attached)this.view.textContent=open?'Задвинуть':'Выдвинуть';
  else if(f.id==='wall-loft'){
   const facade=f.swing==='pair'?'фасады':'фасад';
   this.view.textContent=(open?'Опустить ':'Поднять ')+facade;
  }else if(f.id==='base-drawer-unit')this.view.textContent=open?'Закрыть шуфляды':'Показать шуфляды';
  else if(f.id==='tall-cargo')this.view.textContent=open?'Задвинуть колонну':'Выдвинуть колонну';
  else this.view.textContent=open?'Закрыть двери':'Открыть двери';
  this.saveButton.disabled=true;
  this.saveButton.textContent=this.fields.kitchenHood?'Построить короб до вентиляции':this.current||this.replaceSource?'Применить изменения':'Добавить в проект';
  if(this.fields.kitchenHood)this.title.textContent=modelFor('wall-hood').name;
  this.form.querySelector('[data-pullout-fit]')?.remove();
  this.status.classList.remove('dryer-error');
  this.wallGapInfo?.replaceChildren();this.gapScale.replaceChildren();
  try{
   if(f.tallAlignment){
    Object.assign(f,alignedTallSize(f,this.tallTargets));
    for(const key of ['height','depth']){
     const input=this.form.elements.namedItem(key);
     if(input?.readOnly)input.value=String(f[key]);
    }
   }
   this.updateCornerWidth?.();
   this.updateArmDrawing?.();
   const cargo=f.id==='tall-cargo'?kitchenCargoPlacement(this.app.adapter,f,this.current):null;
   if(cargo&&this.cargoControls){
    const {align,storage,info}=this.cargoControls,wanted=f.workshop.cargoAlign;
    const manual=align.options[1].cloneNode(true),automatic=align.options[0].cloneNode(true);
    align.replaceChildren(automatic,manual,...cargo.candidates.map(c=>new Option(c.name+' · верх '+c.top+' мм',c.id)));
    if(!Array.from(align.options).some(option=>option.value===wanted))align.add(new Option('Сохранённая высота',wanted));
    align.value=wanted;
    const clear=cargoStorageClearance(cargo.fields.height,18,f.workshop.cargo,'shelf',true);
    const enough=cargoStorageFits(cargo.fields.height,18,f.workshop.cargo,'shelf',true);
    for(const option of storage.options)if(['shelf','upper'].includes(option.value))
     option.disabled=option.value!==storage.value&&!cargoStorageFits(cargo.fields.height,18,f.workshop.cargo,option.value,true);
    const separate=cargoStorageFits(cargo.fields.height,18,f.workshop.cargo,'upper',true);
    info.textContent=(cargo.chosen?'Верх по шкафу «'+cargo.chosen.name+'» · '+cargo.chosen.top+' мм от пола. ':'')+
     clear+' мм в свету над возможной полкой'+(enough?(separate?' · можно поставить полку или отдельный верхний модуль.':' · можно поставить одну верхнюю полку.'):' · фасад на всю высоту, без полки.');
    const height=this.form.elements.namedItem('height');
    if(height){height.readOnly=Boolean(cargo.chosen||f.tallAlignment?.top);if(height.readOnly)height.value=String(cargo.fields.height);}
   }
   if(this.dryerPositions)this.dryerPositions.textContent='';
   const report=this.form.querySelector('[data-sink-report]');
   if(report)report.textContent='';
   const b=this.build();
   if(f.kitchenHood)hoodNote(this.form,b);
   if(report&&b.spec.sinkDrawer){
    const p=sinkPlan(b.spec);
    const kit=p.kits[0].source;
    report.textContent=(kit.article?kit.article+' · ЛДСП '+kit.stock+' мм · дно '+p.span+' × '+p.boards[0].h+' мм · оси стоек от торца '+kit.pilots.map(n=>n-kit.gap).join(', ')+' мм. '+(kit.gap?'Зазор 2,5 мм. Проверьте вес ящика и синхронизацию. ':''):'')+'Направляющие '+p.nl+' мм. '+(p.cut?'Вырез в дне '+p.cut.cutout_width+' × '+p.cut.cutout_depth+' мм. ':'Дно слева '+p.left+' мм, справа '+p.right+' мм. ')+
     'Свободный проход '+p.clear+' × '+p.zLimit+' мм. Зазоры до труб слева '+p.clearanceLeft+' мм, справа '+p.clearanceRight+' мм.';
   }
   this.measured={spec:b.spec,envelope:b.envelope};
   const note=this.form.querySelector('[data-foot-inset]');
   if(note){
    const zs=kitchenFoot(f.feet)?.plinth?new Set(footPlan(b.spec).map(row=>row.z)):null;
    note.textContent=zs?.size===4?' Правые ножки сдвинуты к середине по глубине, чтобы площадки не пересекались.':'';
   }
   if(f.id==='base-oven'&&this.fixture?.kind==='hob'&&this.fixture.width+2*Math.abs(this.fixture.offset_x)>b.spec.width)
    throw Error('Варочная панель шире доступного места. Измените её размеры в проекте или уберите её в разделе «Размеры».');
   if(f.id==='base-sink'&&(b.spec.kitchenBasket||b.spec.sinkDrawer)&&this.fixture){
    const mount=b.items.find(it=>it.item_id.endsWith(':bottom'));
    const limit=mount.width-2*Math.abs(this.fixture.offset_x);
    if(this.fixture.width>limit){
     const error=Error('Мойка '+this.fixture.width+' мм выходит за границы тумбы. С учётом смещения по ширине не хватает '+
       (this.fixture.width-limit)+' мм. Выберите более узкую мойку или измените смещение.');
     error.sinkWidth=Math.min(this.fixture.width,mount.width,b.spec.width-50);throw error;
    }
   }
   if(this.dryerPositions){
    const {holes,minimum,bay,automatic,setback,minInset,maxInset,y}=dryerLayout(b.spec);
    this.autoDryerInset=automatic;
    const table=el('table'),head=el('tr');
    table.append(el('caption',(bay?'Присадка боковины и стойки от низа и переднего края корпуса':'Присадка каждой боковины')+' · Ø'+holes[0].diameter+' × '+holes[0].depth+' мм'));
    head.append(el('th','От низа, мм'),el('th','От переднего торца, мм'));table.append(head);
    for(const y of new Set(holes.map(h=>h.y))){
     const marks=holes.filter(h=>h.y===y).map(h=>Number(h.fromFront.toFixed(2)).toLocaleString('ru-RU'));
     const row=el('tr');row.append(el('td',y),el('td',marks.join(' и ')));table.append(row);
    }
    this.dryerPositions.replaceChildren(el('div','Низ комплекта от низа корпуса '+y+' мм · отступ спереди '+setback+
      ' мм (допустимо '+minInset+'–'+maxInset+' мм)'),table,el('span','Для этой сушки нужен корпус от '+minimum+
     ' мм. Петли в 130 мм от краёв фасада.'));
   }
   if(f.autoShelves&&f.shelves!==b.spec.shelves){f.shelves=b.spec.shelves;if(this.tab==='inside'){this.render();return;}}
   if(this.wallGapInfo){
    try{this.renderWallGaps(b);}catch(error){this.wallGapInfo.textContent='Свободное место · '+error.message;}
   }
   if(b.hingeConflicts.length)throw Error(b.hingeConflicts.join(' '));
   const height=this.form.elements.namedItem('height');
   if(height?.readOnly&&!cargo)height.value=String(b.spec.height);
   if(b.spec.elevation+b.envelope.height>this.app.adapter.room.height)throw Error('Шкаф выходит выше потолка.');
   const lights=b.parts.flatMap(({key,item})=>(item.blank_machining??[]).filter(op=>op.lightSystem).map(op=>({key,length:item.blank_length_mm-(op.start??0)-(op.end??0)})));
   const side=lights.find(p=>p.key!=='bottom'),under=lights.find(p=>p.key==='bottom');
   this.status.textContent=[base?'Корпус '+f.height+' мм + опоры '+kitchenFootHeight(f)+' мм = '+b.envelope.height+' мм':'Корпус '+f.width+' × '+(cargo?.fields.height??f.height)+' × '+(f.depth+rearProjection(b.spec))+' мм',side?'Боковой профиль '+side.length+' мм':null,under?'Под дном '+under.length+' мм':null,this.projectFixing?'Все настраиваемые кухонные шкафы · '+kitchenShelfFixings[this.projectFixing]:null].filter(Boolean).join(' · ');
   if(f.id==='base-oven'){
    const p=ovenPlan(b.spec);
    const info=(p.fixed?(f.workshop.ovenLayout==='closed-top'?'Закрытая ниша':'Шуфляда по высоте не проходит. Установлен фальшфасад'):'Шуфляда')+
     (p.upper?' сверху':' снизу')+' · фасад '+p.height+' мм · ниша '+ovenHeight(b.spec)+' мм.';
    this.status.textContent=info+' '+this.status.textContent;
    const hint=this.form.querySelector('[data-oven-hint]');if(hint)hint.textContent=info;
   }
   if(f.kitchenSample)this.status.textContent+=' · '+sampleMessage(f.kitchenSample);
   if(isTall(f.id)){
    const lift=liftHeadroom(b.envelope.height,b.envelope.depth,this.app.adapter.room.height-b.spec.elevation);
    if(lift.missing)this.status.textContent+=' · Подъём с пола требует '+lift.diagonal+' мм. Не хватает '+lift.missing+' мм. Предусмотрите сборку стоя или по частям.';
   }
   if(f.id==='base-corner'){
    const leaf=b.doors[0];
    if(leaf)this.status.textContent+=' · глухая часть '+b.spec.workshop.blind+' · фасад '+leaf.width+' мм'+
     (leaf.width<450?' · до фасада 450 мм ещё '+(450-leaf.width)+' мм':'');
   }
   if(f.id==='wall-loft')this.status.textContent+=' · '+loftHardwareNote(b.spec);
   this.liftMeter?.(b.spec);
   const needDepth=vmud(f)&&!Number.isInteger(f.workshop.returnDepth);
   if(needDepth)this.status.textContent='Укажите глубину следующего верхнего шкафа в разделе «Размеры».';
   this.saveButton.disabled=needDepth||!this.form.checkValidity()||Boolean(this.current?.review&&!this.reviewApproval?.checked);this.shelfPanel(b);
   this.preview.selectedPart=this.shelfKey??(this.tab==='materials'?this.partKey:null);this.preview.sync(b,open?0:null,this.current,{body:true,front:true,back:true,metal:Boolean(b.spec.sinkDrawer)});
   if(this.previewHidden&&f.hiddenDrawer&&this.preview.motion){
    this.previewHidden=false;
    this.preview.showDrawer('0-2');
   }
   if(this.previewDryer!=null&&this.preview.motion){
    const i=this.previewDryer;this.previewDryer=null;
    this.preview.showDrawer('0-'+i);
   }
   if(b.spec.workshop?.magicCorner){
    const kit=magicLayout(b.spec);
    this.preview.title.textContent=kit.p.series+' · '+(kit.side==='left'?'слева':'справа')+' · проём '+kit.opening+' мм';
   }
   if(b.spec.sinkDrawer)this.preview.title.textContent=sinkTypes[b.spec.sinkDrawer.model];
   if(b.spec.kitchenBasket)this.preview.title.textContent=basketLabel(selectedBasket(f));
   if(b.spec.kitchenDryer){
    const kit=dryerFor(b.spec.kitchenDryer.article);
    this.preview.title.textContent='Сушка '+kit.series+' · '+kit.width+' мм · арт. '+kit.article;
   }
   this.cabinetPreview.syncKitchen(b,open);
  }catch(error){
   this.liftMeter?.(null);
   this.preview.hide();this.drawing.hidden=true;
   if(this.cabinetPreview.big)this.cabinetPreview.expand(false);
   // An incompatible kit can prevent building the interior. Measure the entered width independently.
   const basis=this.measured;
   if(this.wallGapInfo&&!this.wallGapInfo.hasChildNodes()&&basis?.spec.kitchenModel===f.id&&Number.isFinite(f.width)&&f.width>0){
    const {spec,envelope}=basis,delta=f.width-spec.width;
    try{
     this.renderWallGaps({spec:{...spec,width:f.width},envelope:{...envelope,width:envelope.width+delta}});
    }catch(reason){this.wallGapInfo.textContent='Свободное место · '+reason.message;}
   }
   const advice=error.dryerFit&&this.inherited&&!this.manual?globalThis.MF_DRYER_FIT.advice(error.deficit,this.planning):'';
   this.status.textContent=error.message+advice;
   if(error.magicFit){
    const options=el('div');options.className='ai-presets';options.dataset.pulloutFit='corner';
    try{
     for(const option of magicFitChoices(f,error.magicFit)){
      const fix=button('Подогнать корпус до '+option.label,()=>{
       Object.assign(f,option.fields);this.manual=true;this.cornerDepthEdited=true;this.render();
      });
      options.append(fix);
     }
     if(options.children.length)this.form.prepend(options);
    }catch{this.status.textContent+=' Проверьте столешницу и задний отступ в размерах.';}
   }
   if(error.basketDepth){
    const fix=button('Установить глубину '+error.basketDepth+' мм',()=>{f.depth=error.basketDepth;this.render();});
    fix.dataset.pulloutFit='depth';this.form.prepend(fix);
   }
   if(error.pushWithoutGola&&f.id==='base-drawer-unit'){
    const alternative={...f,handle:'none'};
    try{
     buildCarcass(kitchenSpec(alternative),{idPrefix:'fit'});
     const fix=button('Убрать Gola у этой тумбы и пересчитать фасады',()=>{f.handle='none';this.manual=true;this.render();});
     fix.dataset.pulloutFit='push';this.form.prepend(fix);
    }catch{/* Another drawer also needs a different size. */}
   }
   if(error.sinkWidth){
    const fix=button('Поставить мойку '+error.sinkWidth+' мм по центру',()=>{
     Object.assign(this.fixture,{width:error.sinkWidth,offset_x:0});this.render();
    });
    fix.dataset.pulloutFit='sink';this.form.prepend(fix);
   }
   if(error.dryerFit||error.basketDepth||error.sinkWidth||error.magicFit)this.status.classList.add('dryer-error');
   if(error.maxGap>=200&&this.dryerPositions)this.dryerPositions.replaceChildren(
    button('Установить '+error.maxGap+' мм',()=>{f.dryerGap=error.maxGap;this.render();}));
   if(error.dryerFit&&error.alternative&&this.dryerPositions){
    const kit=error.alternative;
    const change=button('Выбрать '+kit.series+' · '+kit.article,()=>{
     this.fields.dryerArticle=kit.article;this.render();
    });
    this.dryerPositions.replaceChildren(change);
   }
  }
 }
 async save(){
  if(this.saveButton.disabled||this.current?.review&&!this.reviewApproval?.checked||!this.form.reportValidity())return;
  const original=this.fields;
  this.saveButton.disabled=true;
  try{
   if(original.drawerSystems?.some(s=>s?.startsWith('av-77')))await fetchThinFloors(this.app.bridge);
   if(!original.materials.drawer&&(['pantry','drawer-doors'].includes(original.kitchenSample)||original.sinkDrawer||original.drawerSeries||original.hiddenDrawer||original.drawerSystems?.some(Boolean)))await fetchDrawerBoardDefaults(this.app.bridge);
   if(this.fields!==original||!this.dialog.open)return;
   const a=this.app.adapter,id=this.current?.metadata.group_id,targets=this.heightScope==='row'?kitchenRow(lowerMembers(a.items),id).map(x=>x.id):this.heightScope==='selected'?[...this.chosenIds]:[];
   const fields=this.fields;
   if(this.inherited){
    const changes=kitchenManualOverrides(this.originalFields,fields);
    fields.kitchenOverrides=this.manual?changes:changes.filter(k=>['gaps','construction'].includes(k)||this.cornerDepthEdited&&['depth','worktopDepth'].includes(k));
   }
   if((isTall(fields.id)||fields.id==='wall-loft')&&this.planning){
    const changed=kitchenManualOverrides(this.originalFields,fields);
    if(changed.length)fields.kitchenOverrides=[...new Set([...(fields.kitchenOverrides??[]),...changed])];
   }
   const args={fields,linkCornerDepth:this.cornerDepthEdited,worktopChoice:this.worktopChoice,current:this.current,replaceSource:this.replaceSource,heightIds:targets,materialRoles:[...this.changedRoles],
    wholeKitchen:this.wholeKitchen,projectFixing:this.projectFixing,fixture:this.fixture,stamp:this.stamp,returnFields:this.returnDirty?this.returnArm.fields:null};
   if(fields.kitchenHood){
    if(assistantStamp(a)!==this.stamp)throw Error('Проект изменился. Откройте настройки заново.');
    const {draft,id}=previewHood(a,args,this.planning);
    showDuct(this,draft,id,this.current?.metadata.spec.kitchenVent,true);return;
   }
   const gid=this.change('Параметры кухонных шкафов',()=>{
    if(!this.current&&!this.replaceSource&&this.planning&&!a.state.kitchenParameters)startKitchenPlanning(a);
    if(this.current?.review){
     a.state.items=reviewedUpperItems(a,this.current,this.stamp);
     args.stamp=assistantStamp(a);args.current=selectedCarcass(a);
    }
    const saved=saveKitchen(a,args);
    if(this.current?.metadata.spec.kitchenHood){a.state.items=routeDraft(a,id).items;a.notify();}
    return saved;
   });
   if(gid){this.dialog.close();this.app.scene.cabinetSelection=gid;this.app.sync();if(!id)this.app.scene.fit('selected');a.status(id||this.replaceSource?'Изменения применены.':fields.single?'Добавлен шкаф Blum '+fields.single.family+(Object.hasOwn(compactRanges,fields.single.family)?'.':' top.'):fields.hf?'Добавлен складной шкаф Blum HF top.':fields.id==='wall-loft'?'Антресоль добавлена.':fields.id.startsWith('wall-')?'Верхний шкаф добавлен.':isBase(fields.id)?'Нижний шкаф добавлен.':'Пенал добавлен.');}
  }catch(error){this.status.textContent=error.message;}
  finally{if(this.fields===original&&this.dialog.open)this.saveButton.disabled=false;}
 }
 dispose(){this.moduleSwitch.dispose();this.row.dispose();this.filling.dispose();this.events.abort();this.unsubscribe?.();this.preview.dispose();this.dialog.remove();}
}
