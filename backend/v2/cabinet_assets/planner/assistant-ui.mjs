import {wireSheet} from './wardrobe-sheet-ui.mjs';
import {sheetLabels} from './wardrobe-sheet-keys.mjs';
import {sheetHint} from './wardrobe-sheet-mouse.mjs';
import {CabinetPreview} from './cabinet-preview.mjs';
import {defaultDrawerBoard,fetchDrawerBoardDefaults,fetchThinFloors} from './drawer-board-defaults.mjs';
import {CoupePreview,sample,insertCard} from './coupe-preview.mjs';
import {renderAccess} from './coupe-ui.mjs';
import {hingeCatalogue as wardrobeHinges} from './wardrobe-hinge-layout.mjs';
import {backTrim,defaultBackMount,rearClearance} from './panel-machining.mjs';
import {backMountControls,machiningControls,pickMachiningPart} from './panel-machining-ui.mjs';
import {edgingControls} from './edging.mjs';
import {wardrobeNames,nextCabinetName} from './wardrobe-blocks.mjs';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {hasSurround,surroundFace,surroundLayout,withUprightSheets} from './wardrobe-surround.mjs';
import {prepareHeightFields,updateBodySize,trimSides} from './wardrobe-trim-layout.mjs';
import {showAlignment} from './front-alignment.mjs';
import {heightControl,updateHeights,toggleVisiblePost,surroundControls,upperFrontTabs,upperFrontControls,wireBodySizing} from './wardrobe-surround-ui.mjs';
import {doorControls,facadeHandleControls,facadeLabels,facadeSequence,setDoorShelf,wireHandleDrag} from './wardrobe-door-ui.mjs';
import {wireHingeDrag} from './wardrobe-hinge-ui.mjs';
import {wireBodyLockChoice} from './wardrobe-lock-choice.mjs';
import {wireDrawerBand,wireDepthGuideChoice} from './wardrobe-interior-ui.mjs';
import {selectFace} from './handle-groups.mjs';
import {localToeChoices} from './furniture-placement-ui.mjs';
import {editingCommand} from './wardrobe-commands.mjs';
import {WardrobeRowUI} from './wardrobe-row-ui.mjs?v=20261209-compact-tools';
import {readWardrobeRow,prepareWardrobeRow,anchorRowWidth} from './wardrobe-row.mjs?v=20261211-corner-plinth';
import {drawerFacadeKey} from './wardrobe-door-layout.mjs';
import {WardrobePreview} from './wardrobe-preview.mjs?v=20261220-studio';
import {fittingControls} from './wardrobe-fitting-ui.mjs';
import {rodControls,selectRod,wireRodDrag} from './wardrobe-rods-ui.mjs';
import {hardwareCell,bridgeTarget} from './wardrobe-hardware-bays.mjs';
import {activeCell,cellControls,editCellSize,sectionChoices,selectCell,wireCellDrag} from './wardrobe-cells-ui.mjs';
import {WardrobeLibraryUI} from './wardrobe-library-ui.mjs';
import {roomReady} from './room-plan.mjs';
import {drawerRailSnapshot,drawerRailChanges} from './wardrobe-drawers.mjs';
import {layoutHistory} from './history-ui.mjs';
import {draftEstimate} from './estimate-details.mjs';
import {wirePanelMenu,compactSteps} from './cabinet-workspace.mjs';
import {fitIssue,checkHinge} from './hardware-fit.mjs';
import {fitsPull} from './handle-groups.mjs';
import {fittingCatalogue,defaultFitting,planFitting} from './wardrobe-fittings.mjs';
import {keysAfterInsertion,minimumClearWidth,setClearWidth,setSectionShelfCount} from './wardrobe-cells.mjs';
import {cellSlot,GLUE_PARTS,nicheSlot,splitAt,wallSupports} from './wardrobe-layout.mjs';
import {wardrobeDrawing,drawingTitles} from './wardrobe-drawing.mjs';
import {footHeight,plinthFoot,plinthPanel,plinthGap,plinthHeight} from './plinth-options.mjs';
import {floorControls,plinthSettings,colorSetting,drawFloor,drawFootEditor,changeFootRow} from './wardrobe-floor-ui.mjs';
import {feetCatalogue,fitsFoot,wardrobeFootChoice} from './wardrobe-feet.mjs';
import {productControls} from './case-controls.mjs';
import {newSettings,assignHinges} from './case-settings.mjs';
import {articleSearch,pullIndex} from './article-picker.mjs';
import {rodCatalogue,rodLabel,planRods,rodRoom,newRod} from './wardrobe-rods.mjs';
import {fittings as shelfHolders} from './shelf-choices.mjs';
import {fittingImage,jointPhotos} from './hardware-photos.mjs';
import {sameAssistantSpec,selectedCarcass,assistantStamp,prepareAssistantPlan,applyAssistantPlan,fillingSummary,bodyReferenceBoard} from './assistant-model.mjs?v=20261211-corner-plinth';
import {buildCarcass,CARCASS_BACK_MATERIAL_ID} from './carcass-model.mjs';
import {jointOptions,jointRows,dividerScheme,minimumCamDepth,minimumDividerCamDepth,supportsCarcassJoints,defaultDividerJoints} from './carcass-joints.mjs';
import {prepareDrawerCovers,nicheOpenings,openingLabel} from './wardrobe-niches.mjs';
import {drawerControls,updateNicheResult} from './wardrobe-interior-ui.mjs';
import {WARDROBE_STEPS,newWardrobe,canFollowBodyStock,resizeWardrobeStock,resizeInstalledDepth,wardrobeSpec,sectionWidths,questionnaireMaterialError,searchQuestionnaireMaterials} from './wardrobe-questionnaire.mjs';
import {edgeCaption} from './edging.mjs';
import {backFitControls,rearEditor} from './wardrobe-back.mjs';
import {throughControls} from './panel-openings-ui.mjs';
import {refitFrontWidths} from './wardrobe-row-fronts.mjs';
import {dresserTemplates,newDresser,syncDresser} from './dresser-layout.mjs';
import {defaultDeskOverhang,deskDrawerFit,deskDrawerSystem,deskLayouts,deskSpec,deskWidthMinimum,maxCenterDrawerCount,maxCenterPedestalWidth,maxDeskOverhang,maxDeskWidth,minCenterPedestalWidth,newDesk,setDeskLayout} from './desk-layout.mjs';
import {deskCardPhoto,deskPicture,furniturePicker,tvDresser} from './furniture-picker.mjs';
import {photoDraftDialog,referenceFields,seedPhotoHandles} from './photo-draft.mjs';
import {assembledMeasures,fitFinishedSize,furnitureMeasures,measureAxes,resizePhotoBody,sizeLines} from './photo-dimensions.mjs?v=20261210-stage23';
import {drawerSystemCards,updateDrawerSystemFits} from './drawer-system-cards.mjs';
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
const dresserName=preset=>preset==='tv'?'ТВ-тумба':dresserTemplates[preset]?.name??'Комод';
function drawerDecor(ui){
 return ui.fields.thickness===18&&ui.drawerInheritsBody?ui.materials?.body:ui.materials?.drawer;
}
function buildPreview(ui){
  try{
   const options={idPrefix:'questionnaire-preview',bodyMaterialId:ui.materials?.body?.variant_id,frontMaterialId:ui.materials?.front?.variant_id,
     backMaterialId:ui.materials?.back?.variant_id,drawerMaterialId:drawerDecor(ui)?.variant_id,metalMaterialId:ui.materials?.metal?.variant_id};
   let built,issue='';
   try{
    built=buildCarcass(ui.spec(),options);
    if(ui.photoHandlesPending){
     ui.photoHandlesPending=false;
     if(seedPhotoHandles(ui.fields,built))built=buildCarcass(ui.spec(),options);
    }
   }
   catch(error){
    if(ui.isDresser||ui.isDesk)throw error;
    if(ui.view==='lighting'&&ui.fields.lighting){
     const fields={...ui.fields};delete fields.lighting;
     return {built:buildCarcass(wardrobeSpec(fields),options),issue:error.message};
    }
    if(ui.view==='machining'&&(ui.fields.machining||ui.fields.cutouts)){
     const fields={...ui.fields};delete fields.machining;delete fields.cutouts;
     return {built:buildCarcass(wardrobeSpec(fields),options),issue:error.message};
    }
    if(ui.view!=='fronts')throw error;
    const guide=structuredClone(ui.fields);
    const frames=Object.entries(guide.front?.hinges??{}).filter(([,h])=>h.modusFrame);
    // Keep the remaining doors in view when a saved frame no longer fits.
    // The temporary board is never committed, priced or exported.
    if(frames.length){
     for(const [key] of frames)delete guide.front.hinges[key];
     try{
      built=buildCarcass(wardrobeSpec(guide),options);
      const invalid=[];
      for(const [key,setting] of frames){
       guide.front.hinges[key]=setting;
       try{built=buildCarcass(wardrobeSpec(guide),options);}
       catch{delete guide.front.hinges[key];invalid.push(key);}
      }
      if(invalid.length){
       built.previewOnlyFrames=invalid;
       return {built,issue:error.message+' Вместо неподходящих рамок показаны временные фасады. Выберите замену.'};
      }
     }catch{ /* no plain board fallback for this configuration */ }
    }
    delete guide.front;
    for(const bank of guide.drawerBanks??[])for(const face of bank?.faces??[])delete face.handle;
    built=buildCarcass(wardrobeSpec(guide),options);
    issue=error.message;
   }
   return {built,issue};
  }catch(error){return {error};}
 }

import {msDefault,msCabinetPlan,SLIDING_RESERVE} from './modus-ms161.mjs';
import {cabinetDoorControls} from './modus-ui.mjs';
export class AssistantUI{
 constructor(app){this.app=app;this.disposed=false;this.materials={};this.serial={body:0,back:0,front:0,drawer:0,metal:0,plinth:0};this.started=this.start().catch(()=>{});}
 async start(){
  if(!this.app.bridge.assistantAccess?.())return;
  const status=await this.app.bridge.request('/3d-assistant/status').catch(()=>({available:false,remaining:0}));if(this.disposed)return;
  this.available=status.available;this.remainingCount=status.remaining;
  this.photoRemaining=status.photo_remaining??0;this.photoUnlimited=status.photo_unlimited===true;
  this.style=el('link');this.style.rel='stylesheet';this.style.href='/account/planner/assistant.css?v=20261228-placement';document.head.append(this.style);
  this.furniture=furniturePicker(this);
  this.photo=photoDraftDialog(this);
  this.button=button('Собрать мебель',this.furniture.show);this.button.id='planner-assistant';this.button.className='secondary';
  this.photoButton=button('Сделать по фото',this.photo.show);this.photoButton.id='planner-photo-draft';this.photoButton.className='secondary';
  document.getElementById('planner-tools').append(this.button);
  const hardware=button('Фурнитура проекта',async()=>{
   try{(await import('./project-hardware-ui.mjs')).showProjectHardware(this.app)}
   catch(error){this.app.adapter.status(error.message)}
  });
  hardware.id='planner-project-hardware';hardware.className='secondary';
  this.hardware=hardware;
  hardware.style.order='-1';
  document.getElementById('planner-tools').prepend(hardware);
  document.querySelector('.studio-menu > .studio-menu-panel').prepend(this.photoButton);
  this.dialog=el('dialog');this.dialog.id='planner-assistant-dialog';this.dialog.className='assistant-wizard';this.dialog.setAttribute('aria-labelledby','assistant-title');
  const head=el('div');head.className='assistant-head';const title=el('h2','Собрать шкаф');title.id='assistant-title';head.append(title,button('Закрыть',()=>this.dialog.close()));
  this.draftEstimate=draftEstimate(this,head);
  this.mode=el('select');this.mode.setAttribute('aria-label','Действие со шкафом');this.mode.onchange=()=>this.reset();
  this.nav=el('nav');this.nav.setAttribute('aria-label','Шаги анкеты');this.nav.className='assistant-steps';
  this.steps=WARDROBE_STEPS.map((name,i)=>{const b=button((i+1)+'. '+name,()=>this.go(i));this.nav.append(b);return b;});
  const grid=el('div');grid.className='assistant-grid';this.form=el('div');this.form.className='assistant-fields';
  const aside=el('aside');aside.className='assistant-drawing';this.figureTitle=el('h3');this.drawing=el('div');this.drawing.className='wardrobe-figure';this.drawing.onclick=e=>this.pickShelf(e);wireCellDrag(this);wireRodDrag(this);wireHandleDrag(this);
  wireHingeDrag(this);
  wireDrawerBand(this);wireSheet(this);
  this.drawing.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.pickShelf(e);}};this.dimensions=el('p');this.description=el('p');const figureHead=el('div');figureHead.className='cell-figure-head';
  this.dialog.addEventListener('keydown',e=>{
   if(this.busy||this.pending||this.step>2||e.defaultPrevented||e.altKey||this.dialog.querySelector('dialog[open],.partition-choice,.mf-measure')||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
   const command=editingCommand(e);
   if(command!=='undo'&&command!=='redo')return;
   e.preventDefault();e.stopPropagation();if(!e.repeat)this.undoLayout(command==='redo');
  });
  this.railNotice=el('div');this.railNotice.dataset.railChange='';this.railNotice.className='wardrobe-rail-notice';this.railNotice.setAttribute('role','status');this.railNotice.setAttribute('aria-live','polite');this.railNotice.hidden=true;
  this.zoom=button('Развернуть схему',()=>this.zoomDiagram(!this.diagramExpanded));this.zoom.className='cell-zoom';
  figureHead.append(this.figureTitle,this.zoom);aside.append(figureHead,this.railNotice,this.drawing,this.dimensions,this.description);const visuals=el('div');visuals.className='assistant-visuals';
  this.livePreview=new WardrobePreview(this.app,(section,level,column,pickedSlot)=>{
   const opening=this.fields.drawerBanks?.[pickedSlot??nicheSlot(section,level,column)]?.columnOpening;
   if(this.step===2&&opening!=null){selectCell(this,{section,level,column,opening});return;}
   this.activeSection=section;this.nicheIndex=level;this.column=column;this.render();
  });
  this.livePreview.canvas.tabIndex=0;
  this.livePreview.sheetKeys=this.sheetKeys;
  this.livePreview.onFacade=(key,extend)=>{
   if(this.step!==3||this.busy||this.isCoupe||this.isDesk||this.isDresser)return false;
   this.pickFacade(key,extend);return true;
  };
  visuals.append(this.livePreview.root,aside);grid.append(this.form,visuals);
  this.coupePreview=new CoupePreview(this,visuals);
  this.cabinetPreview=new CabinetPreview(this,visuals);
  wirePanelMenu(this,key=>{
   this.step=0;this.view='machining';
   pickMachiningPart(this,key);
  });
  this.alignment=el('div');this.alignment.hidden=true;this.alignment.className='wardrobe-height-result';
  this.alignment.dataset.frontAlignment='';this.alignment.dataset.warning='true';this.alignment.setAttribute('role','status');
  visuals.append(this.alignment);
  this.dialog.addEventListener('cancel',event=>{if(this.diagramExpanded){event.preventDefault();if(this.cabinetPreview.big)this.cabinetPreview.expand(false);else this.zoomDiagram(false);}});
  this.dialog.addEventListener('close',()=>{
   this.livePreview.release();
   if(!this.dialog.open){this.photoPlan?.reference?.remove();this.photoPlan=null;}
  });
  this.output=el('p');this.output.setAttribute('role','status');this.output.setAttribute('aria-live','polite');this.summary=el('ul');this.summary.hidden=true;
  const footer=el('div');footer.className='assistant-footer';
  this.previous=button('Назад',()=>this.advance(-1));
  this.next=button('Далее',()=>this.advance(1));
  this.manual=button('Проверить по размерам',()=>this.ask(false));this.manual.className='assistant-primary';
  this.dialog.addEventListener('keydown',e=>{
   if(e.code!=='KeyS'||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.defaultPrevented||e.isComposing)return;
   e.preventDefault();e.stopPropagation();
   if(e.repeat||this.busy||this.savingFromKeyboard||!this.dialog.open)return;
   if(this.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.mf-own-panel,.mf-niche-popup:popover-open')){
    this.output.textContent='Сначала завершите редактирование детали или закройте меню.';
    return;
   }
   if(e.target.matches('input,textarea,select'))e.target.blur();
   if(this.busy||!this.dialog.open||this.dialog.querySelector('dialog[open],.partition-choice,.mf-measure,.mf-own-panel,.mf-niche-popup:popover-open'))return;
   void this.saveFromKeyboard();
  });
  this.send=button('Проверить с ИИ',()=>this.ask());this.send.className='assistant-primary';this.apply=button('Добавить в проект',()=>this.commit());this.apply.className='assistant-primary';this.apply.hidden=true;
  footer.append(this.previous,this.next,this.manual,this.send,this.apply);this.remaining=el('p');this.remaining.className='assistant-hint';
  this.coupePanel=el('section');this.coupePanel.className='coupe-access';this.coupePanel.hidden=true;
  this.dialog.append(head,this.mode,this.nav,this.coupePanel,grid,this.output,this.summary,footer,this.remaining);document.body.append(this.dialog);
  this.rowEditor=new WardrobeRowUI(this);
  this.rowButton=button('Шкафы вдоль стены',()=>{
   const materialIds=Object.fromEntries(Object.entries(this.materials).filter(([,m])=>m?.variant_id).map(([k,m])=>[k+'MaterialId',m.variant_id]));
   const editing=this.mode.value==='update';
   this.rowEditor.open({id:editing?this.current.metadata.group_id:null,fields:this.fields,materials:materialIds,
    name:this.cabinetName,editOptions:editing||this.library?.source?this.materialOptions():null});
  });footer.append(this.rowButton);
  this.library=new WardrobeLibraryUI(this,footer);
  this.app.cabinets?.sync();
  this.unsubscribe=this.app.bridge.subscribe(reason=>{if(reason==='before-project'||reason==='project'){this.epoch=(this.epoch||0)+1;this.pending=null;this.opening=null;this.furniture.dialog.close();this.photo.dialog.close();this.dialog.close();if(this.rowEditor.dialog.open)this.rowEditor.dialog.close();}});
  const url=new URL(location.href);
  if(this.photoUnlimited&&url.searchParams.get('photo')==='1'){
   url.searchParams.delete('photo');history.replaceState(history.state,'',url);this.photo.show();
  }
 }
 async open(mode='create',product='wardrobe',preset=null,photoPlan=null){
  if(mode==='update'&&this.app.adapter.selected?.assistant_carcass?.spec.kitchenModel){this.app.aiKitchen?.edit();return;}
  const selected=this.app.adapter.selected?.assistant_carcass?.spec;
  const dresser=mode==='update'?Boolean(selected?.dresser):product==='dresser';
  const desk=mode==='update'?Boolean(selected?.desk):product==='desk';
  const token=this.opening=Symbol();
  try{
   if(dresser&&!this.dresserUI)this.dresserUI=await import('./dresser-ui.mjs');
   if(!dresser&&!desk&&!this.wardrobePanels)this.wardrobePanels=await import('./wardrobe-panels.mjs');
  }catch(error){
   console.warn('Questionnaire',error);
   this.app.adapter.status('Не удалось открыть анкету. Проверьте соединение и повторите.');
   return;
  }
  if(this.disposed||this.opening!==token||mode==='update'&&selected!==this.app.adapter.selected?.assistant_carcass?.spec)return;
  if(this.app.workspace?.isReadOnlyClient())this.app.workspace.client();this.current=null;
  this.isDresser=dresser;
  this.isDesk=desk;
  this.isCoupe=mode==='update'?Boolean(selected?.coupeMS161):product==='wardrobe'&&preset==='ms161';
  this.preset=preset;
  this.photoPlan=photoPlan;
  const name=this.isDesk?'Письменный стол':this.isDresser?(photoPlan?.product==='bench'?'Банкетка':dresserName(preset)):this.isCoupe?'Шкаф-купе':'Шкаф';
  const isCabinet=name.endsWith('тумба');
  this.dialog.toggleAttribute('data-dresser',this.isDresser);
  this.dialog.toggleAttribute('data-desk',this.isDesk);
  this.dialog.querySelector('#assistant-title').textContent=photoPlan?name+' по фото':this.isDesk||this.isDresser?name:this.isCoupe?'Собрать шкаф-купе':'Собрать шкаф';
  this.mode.setAttribute('aria-label',this.isDesk?'Действие со столом':isCabinet?'Действие с тумбой':this.isDresser?'Действие с комодом':'Действие со шкафом');
  AssistantUI.prototype.configureSteps.call(this);
  if(!photoPlan){
   try{const c=selectedCarcass(this.app.adapter);if(c&&['shelves','divided'].includes(c.metadata.spec.recipe)&&Boolean(c.metadata.spec.dresser)===this.isDresser&&Boolean(c.metadata.spec.desk)===this.isDesk&&Boolean(c.metadata.spec.coupeMS161)===this.isCoupe)this.current=c;}catch(error){if(mode==='update'){this.app.adapter.status(error.message);return;}}
  }
  if(mode==='update'&&!this.current){this.app.adapter.status('Выберите шкаф, созданный в конструкторе.');return;}
  this.mode.replaceChildren();for(const [value,text]of [['create',(isCabinet?'Новая ':'Новый ')+name.toLowerCase()],...(this.current?[['update','Изменить '+(isCabinet?'выбранную ':'выбранный ')+name.toLowerCase()]]:[])]){const o=el('option',text);o.value=value;this.mode.append(o);}
  this.mode.hidden=Boolean(photoPlan);
  this.mode.value=mode==='update'?'update':'create';this.reset();this.dialog.showModal();this.steps[this.step??0].focus();
 }
 configureSteps(){
  const hidden=this.isDesk||this.isDresser||this.isCoupe||!!this.photoPlan;
  this.sheetActions=!this.isDesk&&!this.isDresser&&!this.photoPlan;
  this.dialog.toggleAttribute('data-wardrobe-sheet',this.sheetActions);
  this.compactSteps=!hidden&&compactSteps(this.app?.bridge?.userId?.());
  this.steps.forEach((b,i)=>{
   b.hidden=this.isDesk&&i>0&&i<4||this.compactSteps&&i===1;
   const number=i+1-(this.compactSteps&&i>1?1:0);
   b.textContent=this.isDesk?(i===4?'2. Материалы':'1. Размеры'):number+'. '+(this.isDresser?this.dresserUI.dresserSteps:WARDROBE_STEPS)[i];
  });
 }
 reset(){
  this.frontPage='layout';this.frontPages=null;
  this.coupePreview?.enable(this.isCoupe);
  this.cabinetPreview?.enable(!this.isCoupe);
  this.library?.reset();
  this.epoch=(this.epoch||0)+1;this.serial.body++;this.serial.back++;this.serial.front++;this.serial.drawer++;this.serial.metal++;
  const c=this.mode.value==='update'?this.current:null,s=c?.metadata.spec;
  const photo=!s?this.photoPlan:null;
  const kind=this.isDesk?'Письменный стол':this.isDresser?dresserName(this.preset):'Шкаф';
  this.cabinetName=c?wardrobeNames(this.app.adapter.items).get(c.metadata.group_id):photo?.name||nextCabinetName(this.app.adapter.items,kind);
  this.fields=s?{...structuredClone(s),sectionShelves:s.sectionShelves?.slice()??Array(s.sections).fill(s.shelves)}:
   this.isDesk?newDesk(this.preset??'straight'):this.isDresser?(this.preset==='tv'?tvDresser(newDresser()):newDresser(this.preset)):
   newWardrobe();
  if(!s&&this.isCoupe)Object.assign(this.fields,{width:1800,depth:600,sections:2,sectionShelves:[0,0],coupeMS161:msDefault()});
  if(photo)this.fields=photo.fields?structuredClone(photo.fields):referenceFields(this.fields,photo);
  if(!s&&!photo)this.fields=newSettings(this,this.fields);
  this.photoHandlesPending=Boolean(photo);
  if(this.isDesk){
   this.fields.deskDrawerSystem=deskDrawerSystem(this.fields);
   this.fields.deskOverhang??=defaultDeskOverhang;
   this.deskHandlesOpen=false;
   this.deskPreviewSpec=null;
  }
  this.widthAnchor='left';
  if(!this.isDresser&&!this.isDesk){prepareHeightFields(this.fields);wireBodySizing(this);}
  this.photoBodyDimensions=photo?{width:this.fields.width,height:this.fields.overallHeight??this.fields.height,depth:this.fields.depth}:null;
  this.dresserRoute=null;this.dresserAnswers=null;this.dresserPick=null;this.dresserClosed=true;this.dresserElevation=null;this.dresserFeet=null;
  this.sourceKeys=c?new Map(c.items.map(it=>[it.item_id.slice(c.metadata.group_id.length+1),it.item_id])):null;
  // The parts register can rotate or group a panel after the wardrobe was saved.
  if(c&&!this.isDesk&&!this.isDresser&&!this.isCoupe&&!s.kitchenModel){
   for(const item of c.items){
    if(item.blank_axis!=='front'||item.blank_front_material||item.blank_front_frame)continue;
    const key=item.item_id.slice(c.metadata.group_id.length+1),drawer=drawerFacadeKey(key);
    const axis=item.blank_grain?.grid?null:item.blank_grain?.axis;
    if(drawer){
     const face=this.fields.drawerBanks?.[drawer.slot]?.faces[drawer.index];
     if(face){if(axis)face.grain=axis;else delete face.grain;}
    }else if(key.startsWith('door-')&&this.fields.front){
     if(axis)(this.fields.front.leafGrain??={})[key]=axis;
     else if(this.fields.front.leafGrain)delete this.fields.front.leafGrain[key];
    }
   }
  }
  this.wardrobeRoute=null;this.wardrobeAnswers=null;this.readyPick=null;this.refreshReady=null;this.railSnapshot=null;this.railUpdates=new Map();this.railNotice.replaceChildren();this.railNotice.hidden=true;
  this.rodId=null;this.rodDraft=null;this.rodFamily=null;this.fameId=undefined;this.fameMount=null;this.fittingCategory=null;
  this.hardwareBridge=null;this.clearanceCell=null;this.freeInFrontMm=null;
  this.fittingStrokes=new Map();this.strokeVariant=null;this.filterStroke=false;
  this.sheetLabels=null;
  this.wholeWidth=false;this.layoutUndo=[];this.layoutRedo=[];this.layoutAnchor=null;this.zoomDiagram(false);
  this.partClip=this.shelfClip=null;this.chosenShelf=null;this.resetShelfMaterials=false;
  if(c&&s.front&&!s.front.autoHinges&&s.drawerBanks){
   this.fields.drawerBanks.forEach((bank,slot)=>bank?.faces.forEach((face,i)=>{
    const old=c.items.find(it=>it.item_id===c.metadata.group_id+':drawer-'+slot+'-'+i+'-face');
    if(old&&face.width==null)face.width=old.width;
   }));
  }
  if(s?.drawerBanks?.some(b=>b?.kind==='internal'&&b.layout)){
   const editable=structuredClone(this.fields);
   try{prepareDrawerCovers(editable);this.fields=editable;}catch{/* Keep all fields editable when the old opening needs adjustment. */}
  }
  if(s&&supportsCarcassJoints(s)&&s.sections>1)this.fields.dividerJoints=Array.from({length:s.sections-1},(_,i)=>
   s.thickness===18||s.dividerJoints?dividerScheme(s,i):{top:'none',bottom:'none'});
  if(!this.isDresser)this.fields.drawerFixing??=this.fields.drawerBanks?.find(b=>b?.coverFixing)?.coverFixing??'cam_dowel';
  if(s&&!s.clearLayout&&s.shelfChoices?.some(row=>row.some(v=>!v.startsWith('board/')))&&!s.drawerBanks?.some(b=>b&&!b.layout)){
   const base=(s.elevation??0)+footHeight(s);
   const original=this.fields.shelfLevels;
   this.fields.shelfLevels=this.fields.sectionShelves.map((n,i)=>nicheOpenings(this.fields,i).slice(0,n).map((r,j)=>original?.[i]?.[j]??{mode:'floor',mm:base+r.top}));
  }
  this.kitOpen=false;this.lightKitResult=null;this.activeDrawer=null;
  this.partKey=c?this.app.adapter.selected?.item_id?.slice(c.metadata.group_id.length+1):null;
  this.cutIndex=null;this.cutDraft=null;this.showMachiningFronts=false;this.handleCategoryKey=null;this.lightIndex=0;
  this.fields.clearLayout=true;this.column=0;this.gapIndex=0;
  const openFilling=Boolean(photo?.fields&&!this.isDesk&&!this.isDresser);
  this.view=openFilling?'sections':'body';this.activeSection=0;this.photoReferenceOpen=true;this.footOpen=false;this.footGroup=null;this.footFilter='all';
  this.footKey=null;
  this.editorKey=null;this.rearExpanded=false;this.rearPart=null;this.shelfScopes={};this.shelfDrafts={};this.levelUnits={};this.levelIndex=0;this.nicheIndex=0;this.interior='cell';this.inspectInternalFronts=false;this.selectedDoor=null;this.previewBuilt=null;this.resetSideEdges=false;
  this.selectedDoors=[];
  this.customToe=false;this.materials={...photo?.materials};this.materialChanged={body:false,back:false};this.step=openFilling?2:0;this.pending=null;this.busy=false;this.summary.hidden=true;
  const savedDrawer=this.materials.drawer?.variant_id??c?.items.find(i=>{
   if(i.blank_thickness_mm!==18)return false;
   const match=/:drawer-(\d+)-(\d+)-(side-left|side-right)$/.exec(i.item_id);
   if(!match)return false;
   const panels=s?.drawerBanks?.[match[1]]?.faces?.[match[2]]?.panels;
   return !panels?.[match[3]]?.material&&!panels?.sides?.material;
  })?.body_variant_id;
  this.drawerInheritsBody=!savedDrawer||savedDrawer===(this.materials.body?.variant_id??bodyReferenceBoard(c)?.body_variant_id);
  this.retryMaterial={};
  this.output.textContent='';this.render();
  const toeChoice=this.fields.feet?.plinthMaterial;
  this.capPick=null;this.serial.cap=(this.serial.cap??0)+1;
  if(this.fields.surround?.cap?.panel)this.loadMaterial('cap',this.fields.surround.cap.panel);
  if(toeChoice&&toeChoice!=='front')this.loadMaterial('plinth',toeChoice);
  if(!this.materials.body)this.loadMaterial('body',bodyReferenceBoard(c)?.body_variant_id||globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.body_variant_id);
  const fronts=c?.items.filter(i=>(i.blank_axis==='front'||surroundFace(i.item_id.split(':').at(-1),i.assistant_carcass?.spec))&&i.body_variant_id)||[];
  const savedFront=fronts.find(i=>!c.metadata.spec.front?.leafMaterials?.[i.item_id.split(':').at(-1)]&&Number(this.app.bridge.material(i.body_variant_id)?.thickness)===18)
    ??fronts.find(i=>Number(this.app.bridge.material(i.body_variant_id)?.thickness)===18)
    ??fronts.find(i=>!this.app.bridge.material(i.body_variant_id));
  const savedTop=this.isDesk&&c?.items.find(i=>i.item_id===c.metadata.group_id+':top')?.body_variant_id;
  if(!this.materials.front)this.loadMaterial('front',savedFront?.body_variant_id||savedTop||globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.front_variant_id);
  if(!this.materials.drawer)this.loadMaterial('drawer',savedDrawer||globalThis.MF_FURNITURE_CORE?.DEFAULT_MATERIALS?.body_variant_id);
  const kits=c?.items.filter(i=>i.drawer_kit)||[];
  if(!this.materials.metal&&kits.length){
   // A saved uniform manual board also applies to a newly added pedestal.
   // Preserve separate assignments when different kits use different boards.
   const saved=kits[0].body_variant_id;
   const sheets=c.items.filter(i=>i.blank_thickness_mm===16&&/:drawer-\d+-\d+-(bottom|rear)$/.test(i.item_id));
   if(saved&&sheets.length&&sheets.every(i=>i.body_variant_id===saved)&&
      kits.some(i=>defaultDrawerBoard(i.drawer_kit.system)!==saved))this.loadMaterial('metal',saved);
   else fetchDrawerBoardDefaults(this.app.bridge).then(()=>{if(!this.disposed&&this.dialog.open&&this.step===4)this.render();}).catch(()=>{});
  }
  if(!this.materials.back)this.loadMaterial('back',c?.items.find(i=>i.item_id.endsWith(':back')||(i.item_id.includes(':back-section-')||i.item_id.includes(':back-grid-'))&&i.blank_thickness_mm<10)?.body_variant_id||(this.fields.backThickness?null:CARCASS_BACK_MATERIAL_ID));
 }
 async loadMaterial(role,id,retry=true){
  if(!id)return;const epoch=this.epoch,serial=++this.serial[role];
  if(this.retryMaterial)delete this.retryMaterial[role];
  try{const m=this.app.bridge.material(id)||await this.app.bridge.request('/catalogue/materials/'+encodeURIComponent(id));
   if(this.disposed||epoch!==this.epoch||serial!==this.serial[role])return;
   if(!m?.variant_id)throw Error('Не удалось получить декор.');
   this.app.bridge.cacheMaterial(m);this.materials[role]=m;if(this.step===4||role==='plinth'&&this.view==='plinth'||role==='cap'&&this.view==='surround')this.render();else if(!this.isDesk||role==='back')this.draw();
  }catch{
   if(this.disposed||epoch!==this.epoch||serial!==this.serial[role]||this.materials[role])return;
   if(retry){
    setTimeout(()=>{
     if(!this.disposed&&epoch===this.epoch&&serial===this.serial[role]&&!this.materials[role])this.loadMaterial(role,id,false);
    },450);
   }else{
    this.retryMaterial??={};this.retryMaterial[role]={id,serial};
    if(this.step===4)this.render();
   }
  }
 }
 pickFacade(key,extend){
  if(this.frontPages&&this.form.querySelector('[data-pending-widths]')){this.output.textContent=this.error();return;}
  selectFace(this,key,extend);
  const face=drawerFacadeKey(this.selectedDoor);
  this.inspectInternalFronts=!!face&&this.fields.drawerBanks?.[face.slot]?.kind==='internal';
  if(!this.frontPages||this.frontPage==='layout'||face&&['opening','sizes'].includes(this.frontPage))this.frontPage='type';
  if(this.frontPage==='handles'&&this.fields.front?.hinges?.[key]?.push)this.frontPage='opening';
  this.step=3;this.view='fronts';this.render();
  this.form.querySelector('[data-door-picker]')?.focus({preventScroll:true});
 }
 pickShelf(event){
  if(this.busy||this.suppressDiagramClick)return;
  if(this.isDresser){
   const mm=event.target.closest?.('[data-mm]');
   if(mm){
    editCellSize(this,mm.getBoundingClientRect(),{section:Number(mm.dataset.section),level:Number(mm.dataset.level??0)},mm.dataset.mm==='width');return;
   }
   const target=event.target.closest?.('[data-dresser-section]');if(!target)return;
   this.activeSection=Number(target.dataset.dresserSection);this.nicheIndex=0;
   this.step=this.step===3?3:2;this.view=this.step===3?'fronts':'sections';this.render();
   this.form.querySelector('[aria-label="Наполнение секции"],[data-section="'+this.activeSection+'"]')?.focus({preventScroll:true});return;
  }
  if(this.view==='lighting'){
   const hit=event.target.closest?.('[data-cut-part]'),line=event.target.closest?.('[data-light-row]');
   if(hit)this.wardrobePanels.pickLightPart(this,hit.dataset.cutPart,Number(line?.dataset.lightRow??0));return;
  }
  if(this.view==='machining'){
   const hit=event.target.closest?.('[data-cut-part]');if(hit)pickMachiningPart(this,hit.dataset.cutPart);return;
  }
  const bodyHit=event.target.closest?.('[data-body-part]');
  if(bodyHit&&!this.isDesk&&!this.isDresser&&!this.isCoupe){
   this.step=0;this.view='machining';this.partFitOpen=bodyHit.dataset.bodyPart;
   pickMachiningPart(this,bodyHit.dataset.bodyPart);return;
  }
  const hit=event.target.closest?.('[data-clear-width],[data-clear-level],[data-split-section],[data-shelf-index],[data-niche],[data-hinge],[data-door-shelf-pick],[data-door-id]');
  if(!hit)return;
  const d=hit.dataset,section=Number(d.section);
  this.hardwareBridge=null;
  if(d.nestedIndex!=null){
   this.step=2;this.interior='split';this.view='sections';this.activeSection=section;
   this.nicheIndex=Number(d.niche);this.gapIndex=0;this.column=Number(d.column);this.render();
   const sub=this.form.querySelector('[data-branch-controls]'),detail=sub?.querySelector('[data-branch-index="'+d.nestedIndex+'"]');
   if(detail){sub.open=detail.open=true;detail.scrollIntoView({block:'nearest'});detail.querySelector('input')?.focus({preventScroll:true});}
   return;
  }
  if(d.bridgeSlot){
   if(this.step===2&&this.interior==='drawer'&&d.bridgeSlot.startsWith('nested-')){
    const bay=bridgeTarget(d),offset=bay.nested-100;
    this.branchDrawerTarget={id:Math.floor(offset/2),side:offset%2,opening:bay.opening};
    this.activeSection=section;this.nicheIndex=bay.level;this.column=bay.column;this.view='sections';this.render();
    this.form.querySelector('[data-branch-drawers]')?.scrollIntoView?.({block:'nearest'});return;
   }
   if(this.step===2&&['rod','fitting'].includes(this.interior)){
    const bay=bridgeTarget(d);this.hardwareBridge=bay;
    this.activeSection=section;this.nicheIndex=bay.level;this.column=bay.column;this.gapIndex=0;
    this.rodId=null;this.fameId=undefined;this.view='sections';this.render();return;
   }
   this.step=2;this.interior='split';this.view='sections';this.activeSection=section;
   this.nicheIndex=Number(d.niche);this.gapIndex=0;this.column=Number(d.bridgeSlot.split('-')[0]);this.render();
   const field=this.form.querySelector('[data-bridge-count="'+d.bridgeSlot+'"]');
   if(field){field.closest('details').open=true;field.focus();}return;
  }
  if(d.bridgeGap!=null){
   this.step=2;this.interior='split';this.view='sections';this.activeSection=section;
   this.nicheIndex=Number(d.niche);this.gapIndex=0;this.column=Number(d.supportIndex);this.render();
   const selector=[this.column,d.supportEnd,d.bridgeGap].join('-');
   const field=this.form.querySelector('[data-bridge-height="'+selector+'"]');
   if(field){field.closest('details').open=true;field.focus();field.select();}return;
  }
  if(d.postEnd){
   this.step=2;this.interior='split';this.view='sections';this.activeSection=section;
   this.nicheIndex=Number(d.niche);this.gapIndex=0;this.column=Number(d.postIndex??0);this.render();
   const input=this.form.querySelector(d.postIndex==null?'input[aria-label^="'+(d.postEnd==='top'?'Верх':'Низ')+' перегородки от пола"]':
     '[data-post-bound="'+this.column+'-'+d.postEnd+'"]');
   if(input){input.closest('details').open=true;input.focus({preventScroll:true});input.select();}return;
  }
  if(d.fittingId){
   const item=this.fields.fittings?.find(f=>f.id===d.fittingId);if(!item)return;
   const product=fittingCatalogue[item.variant];this.zoomDiagram(false);
   this.hardwareBridge=item.bridge||item.nested!=null?item:null;
   this.activeSection=item.section;this.nicheIndex=item.level;this.column=item.column??0;this.gapIndex=item.opening??item.level;
   this.step=2;this.view='sections';this.interior=product.category==='rods'?'rod':'fitting';
   if(product.category==='rods'){this.rodFamily='fame';this.fameId=item.id;this.fameMount=product.mount;}
   else this.fittingCategory=product.category;
   this.render();return;
  }
  if(d.rodId){selectRod(this,d.rodId);return;}
  if(d.doorShelfPick){
   if(this.frontPages&&this.form.querySelector('[data-pending-widths]')){this.output.textContent=this.error();return;}
   if(this.frontPages)this.frontPage='sizes';
   setDoorShelf(this,d.doorShelfPick);return;
  }
  if(d.doorId){this.pickFacade(d.doorId,event.shiftKey);return;}
  if(d.hinge){
   this.selectedDoor=d.hinge;this.step=3;this.view='fronts';this.frontPage='opening';this.render();
   this.form.querySelector('[data-door-picker]')?.focus({preventScroll:true});return;
  }
  const local=d.splitSection!=null||d.column!=null;
  const level=Number(d.splitSection??d.niche??d.shelfIndex??d.clearLevel??0);
  const axis=d.clearWidth!=null?'width':d.clearLevel!=null||d.shelfIndex!=null?'height':null;
  const cell={section,level,column:local?Number(d.column??0):null,opening:Number(d.opening??(local?d.clearLevel??0:0))};
  const measure=(d.clearWidth!=null||d.clearLevel!=null)&&d.dragMm==null;
  const anchor=measure?(hit.querySelector('text')??hit).getBoundingClientRect():null;
  if(measure&&this.dialog.hasAttribute('data-zoom')&&editCellSize(this,anchor,cell,axis==='width'))return;
  const preview=this.isCoupe?this.coupePreview:this.cabinetPreview;
  const keep=preview?.mode==='drawing';
  selectCell(this,{...cell,column:cell.column??0},axis,axis==='width'&&!local);
  if(measure){
   if(keep)preview.choose('drawing');
   editCellSize(this,anchor,cell,axis==='width');
  }
 }
 spec(){
  if(!this.isDesk){
   const spec=wardrobeSpec(this.isDresser?syncDresser(this.fields):this.fields);
   const existing=this.mode?.value==='update'&&!this.materialChanged?.body?this.current:null;
   return withUprightSheets(spec,this.materials?.body,existing,id=>this.app.bridge.material(id));
  }
  const spec=deskSpec(this.fields);
  this.fields.drawerBanks=spec.drawerBanks??null;
  this.deskPreviewSpec=spec;
  return spec;
 }
 finishedDimensionControls(){
  const details=el('details');details.className='surround-section finished-dimensions';
  details.append(el('summary','Габариты готового изделия'));
  const toSpec=fields=>this.isDesk?deskSpec(fields):wardrobeSpec(this.isDresser?syncDresser(fields):fields);
  let mounted=false;
  const show=()=>{
   this.finishedSizesOpen=details.open;
   if(!details.open||mounted)return;
   mounted=true;
   const controls=el('div');controls.className='finished-size-fields';
   const feedback=el('p');feedback.setAttribute('role','status');
   let before;
   try{before=assembledMeasures(toSpec(structuredClone(this.fields)));}
   catch(error){feedback.textContent=error.message;details.append(feedback);return;}
   const axes=[['width','Готовая ширина, мм'],['height','Готовая высота, мм'],['depth','Готовая глубина, мм']];
   const inputs=axes.map(([key,title])=>{
    const label=el('label',title),input=el('input');
    Object.assign(input,{type:'number',step:1,min:1,required:true,value:before.finished[key]});
    label.append(input);controls.append(label);return [key,input];
   });
   const sizes=el('ul');sizes.replaceChildren(...sizeLines(before).map(line=>el('li',line)));
   details.append(sizes,controls,button('Рассчитать корпус',()=>{
    try{
     const wanted=Object.fromEntries(inputs.map(([key,input])=>[key,input.valueAsNumber]));
     const result=fitFinishedSize(this.fields,wanted,toSpec);
     this.fields=result.fields;
     if(this.fields.overallHeight!=null)this.fields.height=result.body.height;
     this.changed(true);
     this.form.querySelector('.finished-dimensions summary')?.focus({preventScroll:true});
    }catch(error){feedback.textContent=error.message;}
   }),feedback);
  };
  details.open=Boolean(this.finishedSizesOpen);
  details.addEventListener('toggle',show);
  show();this.form.append(details);
 }
 deskPedestalControls(){
  const pedestal=this.fields.deskPedestal,group=el('fieldset');group.className='surround-section desk-pedestal';
  group.append(el('legend','Центральная тумба'));
  const width=el('label','Ширина тумбы, мм'),input=el('input');
  Object.assign(input,{type:'number',min:minCenterPedestalWidth,max:maxCenterPedestalWidth(maxDeskWidth,this.fields),step:1,value:pedestal.width});
  input.oninput=()=>{pedestal.width=input.valueAsNumber;this.changed();};width.append(input);
  const clearance=el('small');clearance.dataset.deskClearance='';clearance.setAttribute('aria-live','polite');
  group.append(width,clearance);
  this.select(group,'Количество шуфляд',Array.from({length:maxCenterDrawerCount},(_,i)=>[i+1,String(i+1)]),pedestal.heights.length,value=>{
   pedestal.heights=Array.from({length:Number(value)},(_,i)=>pedestal.heights[i]??null);
   this.changed(true);
   this.form.querySelector('.desk-pedestal select')?.focus({preventScroll:true});
  });
  const dimensions=el('div');dimensions.className='desk-pedestal-heights';
  pedestal.heights.forEach((value,i)=>{
   const label=el('label','Высота фасада '+(i+1)+' снизу, мм'),field=el('input');
   Object.assign(field,{type:'number',min:100,step:1,placeholder:'Авто',value:value??''});
   field.oninput=()=>{pedestal.heights[i]=field.value===''?null:field.valueAsNumber;this.changed();};
   label.append(field);dimensions.append(label);
  });
  group.append(dimensions,el('small','Пустые поля делят оставшуюся высоту поровну.'));
  this.form.append(group);
 }
 glueDecorControls(group,key,title){
  const f=this.fields,saved=f.glueLayers?.[key]??{};
  const part=(this.previewBuilt?.parts??[]).find(p=>p.key===key||key==='bottom'&&f.desk&&/^shelf-base-/.test(p.key));
  const old=this.current?.items?.find(i=>i.item_id.endsWith(':'+key)||key==='bottom'&&f.desk&&/:shelf-base-\d+$/.test(i.item_id));
  const panel=el('details');panel.dataset.glueLayers=key;panel.open=this.glueEditKey===key;
  panel.ontoggle=()=>{if(panel.isConnected&&panel.open)this.glueEditKey=key;};
  panel.append(el('summary',title+' · декоры слоёв и общая кромка'));
  const vertical=key==='left'||key==='right';
  const labels=vertical?['Снаружи','Изнутри']:key==='top'?['Сверху','Снизу']:['Снизу','Сверху'];
  const change=(field,value)=>{
   if(this.fields!==f||this.busy||!panel.isConnected)return;
   const next={...saved};
   if(value!=null)next[field]=value;else delete next[field];
   if(Object.keys(next).length)(f.glueLayers??={})[key]=next;
   else if(f.glueLayers)delete f.glueLayers[key];
   if(f.glueLayers&&!Object.keys(f.glueLayers).length)delete f.glueLayers;
   this.glueEditKey=key;this.changed(true);
   this.form.querySelector('[data-glue-layers="'+key+'"] summary')?.focus({preventScroll:true});
  };
  const link=this.app?.bridge;
  const primary=saved.face??old?.body_variant_id??(this.isDesk&&key==='top'?this.materials?.front:this.materials?.body)?.variant_id;
  const stock=id=>id&&(link?.material?.(id)?.name??this.app?.adapter?.material?.(id)?.name);
  for(const [i,field] of ['face','backing'].entries()){
   const title=labels[i]+' · ЛДСП 18 мм',row=el('div'),query=el('input'),hits=el('div');
   row.dataset.glueLayer=field;query.type='search';query.placeholder='Артикул или название';
   query.setAttribute('aria-label',title);
   const current=stock(saved[field]??primary);
   row.append(el('strong',title),el('p',current??(saved[field]?'Выбран свой декор':i?'Как у первого слоя':'По конструкции')));
   hits.className='assistant-material-results';
   let serial=0;
   const find=button('Найти декор',async()=>{
    const token=++serial;hits.textContent='Поиск…';
    try{
     const list=await searchQuestionnaireMaterials(link,query.value,18);
     if(token!==serial||!panel.isConnected)return;
     hits.textContent=list.length?'':'Подходящая плита 18 мм не найдена.';
     for(const m of list)hits.append(button(m.name+' · 18 мм',()=>{
       link.cacheMaterial(m);change(field,m.variant_id);
     }));
    }catch{hits.textContent='Не удалось загрузить каталог материалов.';}
   });
   query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();find.click();}};
   row.append(query,find,hits);
   if(saved[field])row.append(button(i?'Как у первого слоя':'По конструкции',()=>change(field,null)));
   panel.append(row);
  }
  panel.append(el('small','Одна широкая кромка на 36 мм. Автоматический подбор по первому слою. Ручной выбор ленты сохраняется.'));
  const code=saved.edges??old?.blank_edge_code??part?.item.blank_edge_code;
  if(code){
   const edges=el('div'),names=vertical?['Спереди','Сзади','Снизу','Сверху']:['Спереди','Сзади','Слева','Справа'];
   for(const [i,text] of names.entries()){
    const label=el('label',text),input=el('input');input.type='checkbox';input.checked=code[i]==='1';
    input.onchange=()=>change('edges',code.slice(0,i)+(input.checked?'1':'0')+code.slice(i+1));
    label.prepend(input);edges.append(label);
   }
   panel.append(edges);
   if(saved.edges!=null)panel.append(button('Кромка по конструкции',()=>change('edges',null)));
  }
  group.append(panel);
 }
 gluePanelControls(parent){
  const f=this.fields,group=el('fieldset');group.className='surround-section glue-panels';
  group.append(el('legend','Склейка 18 + 18 мм'));
  const labels={top:this.isDesk?'Столешница':'Крышка',bottom:this.isDesk?(f.desk==='both'?'Дно тумб':'Дно тумбы'):'Дно',
   left:'Левая боковина',right:'Правая боковина'};
  if(f.thickness!==18){
   group.append(el('p','Выберите толщину корпуса 18 мм.'));
   parent.append(group);return;
  }
  const choices=el('div');choices.className='glue-panel-choices';
  for(const key of GLUE_PARTS.filter(key=>f.desk!=='straight'||key!=='bottom')){
   const label=el('label',labels[key]),input=el('input');input.type='checkbox';input.checked=f.gluedPanels?.includes(key)??false;
   input.dataset.gluePanel=key;
   input.onchange=()=>{
    const marked=new Set(f.gluedPanels);
    if(input.checked){marked.add(key);this.glueEditKey=key;}
    else{marked.delete(key);if(f.glueLayers)delete f.glueLayers[key];}
    f.gluedPanels=GLUE_PARTS.filter(part=>marked.has(part));
    this.changed(true);this.form.querySelector('[data-glue-panel="'+key+'"]')?.focus({preventScroll:true});
   };
   label.prepend(input);choices.append(label);
  }
  group.append(choices);
  for(const key of f.gluedPanels??[])this.glueDecorControls(group,key,labels[key]);
  parent.append(group);
 }
 invalidate(){this.pending=null;this.apply.hidden=true;this.summary.hidden=true;this.output.textContent='';}
 zoomDiagram(expanded){
  if(!expanded&&this.cabinetPreview?.big){this.cabinetPreview.expand(false);return;}
  const wasExpanded=this.diagramExpanded;
  if(expanded)this.formScroll=this.dialog.scrollTop;
  this.diagramExpanded=expanded;this.dialog.toggleAttribute('data-zoom',expanded);
  this.zoom.textContent=expanded?'Вернуться к анкете':'Развернуть схему';this.zoom.setAttribute('aria-expanded',String(expanded));
  const useBar=this.isCoupe&&!this.livePreview.root.hidden;
  if(this.isCoupe)this.coupePreview.expanded(expanded);
  if(this.dialog.open&&(expanded||wasExpanded)){
   this.dialog.scrollTop=expanded?0:this.formScroll??0;
   (useBar?this.coupePreview.enlarge:this.cabinetPreview?.big?this.cabinetPreview.enlarge:this.zoom).focus({preventScroll:true});
  }
 }
 rememberLayout(){
  return {fields:structuredClone(this.fields),keys:this.sourceKeys,labels:this.sheetLabels,section:this.activeSection,level:this.nicheIndex,column:this.column,gap:this.gapIndex,interior:this.interior,widthAnchor:this.widthAnchor,body:this.materials?.body,bodyChanged:this.materialChanged?.body};
 }
 undoLayout(redo=false){
  const old=(redo?this.layoutRedo:this.layoutUndo)?.pop();if(!old)return;
  (redo?this.layoutUndo:(this.layoutRedo??=[])).push(this.rememberLayout());
  this.restoreLayout(old);
 }
 restoreLayout(old){
  this.chosenShelf=null;
  if(this.fields.thickness!==old.fields.thickness&&this.materials){
   this.serial.body++;this.materials.body=old.body;this.materialChanged.body=!!old.bodyChanged;
  }
  this.fields=old.fields;this.sourceKeys=old.keys;this.sheetLabels=old.labels;this.activeSection=old.section;this.nicheIndex=old.level;
  this.widthAnchor=old.widthAnchor??'left';
  this.gapIndex=old.gap;this.column=old.column;this.interior=old.interior;this.shelfScopes={};this.shelfDrafts={};
  this.invalidate();this.render();
 }
 changed(rebuild=false){
  if(this.sheetLabels?.size)this.sheetLabels=sheetLabels(this.sheetLabels,this.sourceKeys);
  if(!this.isDresser&&!this.isDesk){
   updateBodySize(this.fields);
   try{refitFrontWidths(this.fields);}catch{/* The preview reports invalid sizes while typing. */}
  }
  if(this.fields.drawerReturns){
   const keep=this.fields.drawerReturns.filter(r=>this.fields.drawerBanks?.[r.slot]?.faces.length===1);
   if(keep.length)this.fields.drawerReturns=keep;else delete this.fields.drawerReturns;
  }
  const old=this.layoutAnchor;
  if(old&&!this.isDresser){
    const changed=Object.keys({...old.fields,...this.fields}).filter(k=>!sameAssistantSpec(old.fields[k],this.fields[k]));
    const layout=['sections','sectionShelves','shelfChoices','shelfLevels','topGaps','gapLocks','nicheSplits','drawerBanks','dividerPositions','dividerJoints','clearLayout','drawerFixing','rods','fittings','doorFittings','lighting','lightKit','surround','machining'];
    layout.push('drawerReturns','widthLocks','backGrid','cutouts','partFits','feet','width','height','overallWidth','overallHeight','elevation','nichePanels','depth','thickness','backPanels','gluedPanels','glueLayers','builtIn');
    if(changed.length)this.layoutRedo=[];
    if(changed.includes('surround'))layout.push('width','height');
    if(changed.includes('sectionShelves')||this.acceptingLockChoice)layout.push('front');
    if(changed.length&&this.step<=2&&changed.every(k=>layout.includes(k))){
      this.layoutUndo.push(old);if(this.layoutUndo.length>80)this.layoutUndo.shift();
    }else if(changed.length)this.layoutUndo=[];
  }
  this.invalidate();
  if(rebuild)this.render();
  else{this.layoutAnchor=this.rememberLayout();this.draw();this.controls();}
 }
 number(key,label,min,max){
  const wrap=el('label',label),input=el('input');input.type='number';input.min=min;input.max=max;input.step='1';input.value=this.fields[key];input.setAttribute('aria-label',label);
  const base=key==='overallHeight'&&this.fields.surround?.upper?.heightLock==='body'?this.fields.overallHeight-this.fields.surround.upper.height:null;
  input.oninput=()=>{
   if(base!=null){
    const upper=input.valueAsNumber-base;
    const valid=Number.isInteger(upper)&&upper>=150&&upper<=1500;
    input.setCustomValidity(valid?'':'При фиксированном корпусе задайте высоту от '+(base+150)+' до '+(base+1500)+' мм.');
    if(!valid)return;
    this.fields.surround.upper.height=upper;
   }
   this.fields[key]=input.value===''?NaN:Number(input.value);this.changed();
  };wrap.append(input);this.form.append(wrap);
  if(key==='depth'&&!this.isDresser&&!this.isDesk)wireDepthGuideChoice(this,input,wrap);
  if(!this.isDresser&&!this.isDesk)wireBodyLockChoice(this,input,key);
 }
 select(parent,label,choices,value,change){
  const wrap=el('label',label),s=el('select');s.setAttribute('aria-label',label);
  for(const [v,text,disabled]of choices){const o=el('option',text);o.value=v;o.disabled=Boolean(disabled);s.append(o);}s.value=String(value);s.onchange=()=>change(s.value);wrap.append(s);parent.append(wrap);return s;
 }
 error(step=this.step){
  if(this.capPick&&this.fields.surround?.cap?.shape&&this.fields.surround.cap.shape!=='strip')return 'Выберите декор закладной в каталоге или верните материал корпуса.';
  if(this.step===3&&this.form.querySelector('[data-pending-widths]'))return 'Нажмите «Применить ширины» или верните прежний режим ширины фасадов.';
  try{const s=this.spec();if((this.isDesk||this.isDresser||roomReady(this.app.adapter.room))&&surroundLayout(s).height+s.elevation>this.app.adapter.room.height)throw Error((this.isDresser?'Комод':'Шкаф')+' выше помещения. Уменьшите высоту.');
   if(step>=3&&s.coupeMS161)msCabinetPlan(s);
   if(step>=4&&this.fields.drawerBanks?.some(b=>b?.kind==='internal'&&!b.layout))throw Error('В «Наполнении» откройте старый блок шуфляд и нажмите «Рассчитать по выбранной нише», чтобы задать полку и верхний зазор 30 мм.');
   if(step>=4&&this.previewBuilt?.rodIssues?.length)throw Error(this.previewBuilt.rodIssues.join(' '));
   if(step>=4&&this.previewBuilt?.drawerIssues?.length)throw Error(this.previewBuilt.drawerIssues.join(' '));
   if(step>=4){
    if(plinthFoot(s)&&!this.isDresser&&!this.isDesk){
     if(this.customToe)throw Error('Выберите материал цоколя из каталога или цвет корпуса.');
     const choice=s.feet.plinthMaterial;
     if(choice){
      const error=questionnaireMaterialError(this.materials[choice==='front'?'front':'plinth'],s.thickness);
      if(error)throw Error('Цоколь. '+error);
     }
    }
    if(this.isDesk&&s.drawerBanks?.some(bank=>bank?.faces.some(face=>face.system))&&Number(this.materials.metal?.thickness)!==16&&this.previewBuilt?.parts.some(p=>p.item.blank_thickness_mm===16&&/:drawer-\d+-\d+-(bottom|rear)$/.test(p.item.item_id)&&!p.item.body_variant_id))
     throw Error('Выберите ЛДСП 16 мм для днищ и задних стенок шуфляд.');
    for(const role of ['body',...(s.back?['back']:[]),...(s.desk||s.front||s.liftFront||hasSurround(s.surround)||s.drawerBanks?.some(Boolean)?['front']:[]),...(s.drawerBanks?.some(Boolean)?['drawer']:[])]){
     const error=questionnaireMaterialError(role==='drawer'?drawerDecor(this):this.materials[role],role==='back'?(s.backThickness??3):role==='front'||role==='drawer'?18:s.thickness);
     if(error)throw Error((role==='back'?'Задняя стенка: ':role==='front'?'Фасад: ':role==='drawer'?'Короб шуфляды: ':'Корпус: ')+error);
    }
   }
   return '';
  }catch(e){return e.message;}
 }
 advance(direction){
  if(this.frontPages){
   const page=this.frontPages[this.frontPages.indexOf(this.frontPage)+direction];
   if(page)return this.go(3,page);
  }
  if(direction<0)return this.go(this.isDesk||this.compactSteps&&this.step===2?0:this.step-1,this.step===4?this.frontPage:null);
  this.go(this.isDesk?4:this.compactSteps&&this.step===0?2:this.step+1);
 }
 go(index,frontPage=null){if(index===1&&this.compactSteps){index=2;this.interior='shelf';}if(this.busy||index<0||index>4)return;
  // Materials can be browsed while editing filling or fronts. Saving still validates the full model.
  const browsingMaterials=index===4&&(this.step===2||this.step===3)&&!this.isDesk&&!this.isDresser;
  const fromFronts=browsingMaterials&&this.step===3;
  const widths=(fromFronts||this.frontPages)&&this.form?.querySelector?.('[data-pending-widths]');
  if(widths){
   const msg='Чтобы сохранить введённые размеры, нажмите «Применить ширины» или верните прежний режим ширины фасадов.';
   this.output.textContent=msg;
   for(let p=widths.parentElement;p&&p!==this.form;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
   let note=widths.querySelector('[data-width-notice]');
   if(!note){note=el('p');note.dataset.widthNotice='';note.setAttribute('role','alert');widths.prepend(note);const clear=()=>{note.remove();widths.removeEventListener('input',clear);widths.removeEventListener('click',clear);};widths.addEventListener('input',clear);widths.addEventListener('click',clear);}
   note.textContent=msg;note.scrollIntoView({block:'center'});
   return;
  }
  const invalid=this.form?.querySelector?.('input:invalid');if(!browsingMaterials&&invalid){invalid.reportValidity();return;}
  if(!browsingMaterials&&!this.isDresser&&index>this.step && !(index===3&&(this.fields.front||this.fields.drawerBanks?.some(Boolean)||trimSides.some(side=>this.fields.surround?.[side]?.start==='facade'))) && !(index===1&&this.fields.dividerPositions) && !(index===2 && (this.fields.joints||this.fields.dividerJoints||this.fields.shelfChoices||this.fields.shelfLevels||this.fields.drawerBanks||this.fields.rods?.length))){const e=this.error();if(e){this.output.textContent=e;return;}}
  if(index===3)this.frontPage=frontPage||'layout';
  this.step=index;this.view=['body','sections','sections','fronts','body'][index];this.render();
  if(index===3&&this.frontPages&&frontPage){
   this.dialog.scrollTop=0;
   this.form.querySelector('[data-front-page][aria-pressed="true"]')?.focus({preventScroll:true});
  }else this.steps[index].focus();
  if(browsingMaterials&&invalid)this.output.textContent='Открыты материалы. Поле «'+(invalid.getAttribute('aria-label')||(fromFronts?'Фасады':'Наполнение'))+'» содержало недопустимое значение. Проверьте это поле перед сохранением.';
 }
 *hardwareDirectory(){
  if(this.isDesk||this.isDresser)return;
  const visit=(index,part)=>()=>{
   if(index===3)return this.go(3,part);
   this.go(index);
   if(this.step!==index||!part)return;
   if(index===0)this.view=part;else this.interior=part;
   this.render();
  };
  const leaf=this.previewBuilt?.doors?.find(d=>d.key===this.selectedDoor)??this.previewBuilt?.doors?.[0];
  const cell=activeCell(this),levels=this.previewBuilt?.installedLevels;
  const canVisitFront=page=>!this.isCoupe&&(this.step!==3||this.frontPages?.includes(page)&&this.frontPage!==page);
  if(canVisitFront('handles')){
   for(const [code,label] of pullIndex())if(!leaf||fitsPull(leaf,code))yield [code,label,'Фасады · Ручки',visit(3,'handles')];
  }
  if(canVisitFront('opening')){
   for(const p of Object.values(wardrobeHinges))if(p.kind!=='blind'&&(!leaf||!fitIssue(()=>checkHinge(this,leaf.key,{article:p.article,manual:true}))))yield [p.article,'Петля '+p.series,'Фасады · Петли',visit(3,'opening')];
  }
  if(this.step!==0||this.view!=='feet')for(const p of feetCatalogue)if(fitsFoot(this.fields,p))
   yield [p.article,p.name+' '+(p.finish??''),'Корпус · Опоры',visit(0,'feet')];
  for(const [variant,p] of Object.entries(fittingCatalogue)){
   if(p.mount!=='door'&&fitIssue(()=>planFitting(this.fields,defaultFitting(variant,cell),levels)))continue;
   if(p.mount==='door'&&leaf?.frame)continue;
   const part=p.mount==='door'?'front':p.category==='rods'?'rod':'fitting',step=part==='front'?3:2;
   if(step===3?!canVisitFront('opening'):this.step===step&&this.interior===part)continue;
   yield [p.article,p.name,step===3?'Фасады':part==='rod'?'Штанги':'Наполнение · Фурнитура AKS',visit(step,step===2?part:'opening')];
  }
  if(this.step!==2||this.interior!=='shelf')for(const p of shelfHolders)if(p.sizes.length||p.article==='95388')
   yield [p.article,p.name+' · '+p.finish,'Наполнение · Полки',visit(2,'shelf')];
  if(this.step!==2||this.interior!=='rod')for(const code of Object.keys(rodCatalogue))if(!fitIssue(()=>{
    const r=newRod(cell,rodRoom(this.fields,cell,levels));
    planRods({...this.fields,rods:[{...r,article:code}]},levels);
   }))yield [code,'Штанга '+rodLabel(code),'Наполнение · Штанги',visit(2,'rod')];
 }
 frontTabs(){
  this.frontPages=facadeSequence(this.fields);
  if(!this.frontPages.includes(this.frontPage))this.frontPage='layout';
  const nav=el('nav');nav.className='wardrobe-subsections wardrobe-front-pages';
  nav.setAttribute('aria-label','Подразделы фасадов');
  const open=this.frontPages.length===1;
  const count=el('small','Шаг '+(this.frontPages.indexOf(this.frontPage)+1)+' из '+this.frontPages.length);
  count.setAttribute('aria-live','polite');count.className='front-page-count';
  this.form.querySelector('h3').append(count);
  for(const [id,title] of Object.entries(facadeLabels)){
   const available=this.frontPages.includes(id);
   if(!open&&!available)continue;
   const b=button(title,()=>{if(this.frontPage!==id)this.go(3,id);});
   b.dataset.frontPage=id;b.setAttribute('aria-pressed',String(this.frontPage===id));
   if(!available)b.dataset.unavailable='true';
   nav.append(b);
  }
  this.form.append(nav);
  if(open)this.form.append(el('small','Выберите схему дверей или перейдите к материалам, чтобы оставить шкаф открытым.'));
 }
 groupTabs(){
  const nav=el('nav');nav.className='wardrobe-subsections';nav.setAttribute('aria-label','Подразделы корпуса');
  for(const key of ['body','surround','feet','plinth','back','lighting','machining']){
   const b=button(key==='machining'?'Обработка детали':drawingTitles[key],()=>{this.view=key;this.render();this.form.querySelector('[data-subsection="'+key+'"]').focus({preventScroll:true});});
   b.dataset.subsection=key;b.setAttribute('aria-pressed',String(this.view===key));nav.append(b);
  }
  this.form.append(nav);
 }
 sectionTabs(){
  const n=this.fields.sections;this.activeSection=Math.min(this.activeSection,n-1);
  if(n===1)return;
  const nav=el('div');nav.className='wardrobe-subsections';nav.setAttribute('role','group');nav.setAttribute('aria-label','Выбранная секция');
  for(let i=0;i<n;i++){
   const b=button('Секция '+(i+1),()=>{this.activeSection=i;this.nicheIndex=0;this.gapIndex=0;this.column=0;this.wholeWidth=false;this.render();this.form.querySelector('[data-section="'+i+'"]').focus({preventScroll:true});});
   b.dataset.section=i;b.setAttribute('aria-pressed',String(i===this.activeSection));nav.append(b);
  }this.form.append(nav);
 }
 render(){
  if(!this.isDresser&&!this.isDesk)updateBodySize(this.fields);
  const preview=buildPreview(this);this.previewBuilt=preview.built??null;
  const editorKey=this.step===2?[this.activeSection,this.interior,this.nicheIndex,this.column,this.gapIndex].join('/'):this.step===1?'shelves/'+this.activeSection:'';
  const keep=editorKey&&editorKey===this.editorKey;
  this.editorKey=editorKey;
  this.dialog.toggleAttribute('data-interior',this.step===2);
  const cellView=this.step<=2&&(this.step>0||['body','surround','lighting'].includes(this.view));
  this.dialog.toggleAttribute('data-cell-view',cellView);
  if(!this.isDresser&&!this.isDesk&&!this.isCoupe&&this.lastFormStep!==this.step&&!this.diagramExpanded)this.dialog.scrollTop=0;
  this.lastFormStep=this.step;
  const scroll=this.dialog.scrollTop,focused=document.activeElement;
  const focus=keep&&this.form.contains(focused)?{tag:focused.localName,label:focused.getAttribute('aria-label')||focused.textContent}:null;
  assignHinges(this.fields);
  const expanded=keep?[...this.form.querySelectorAll('details[open]')].map(d=>d.firstElementChild.textContent):[];
  this.refreshReady=null;this.form.replaceChildren();this.steps.forEach((b,i)=>{b.setAttribute('aria-current',i===this.step?'step':'false');b.disabled=this.busy;});this.form.append(el('h3',this.isDesk?(this.step===4?'Материалы':'Размеры стола'):(this.isDresser?this.dresserUI.dresserSteps:WARDROBE_STEPS)[this.step]));
  if(this.step===0&&!this.photoPlan?.onDraftSave)productControls(this);
  this.frontPages=null;
  const regularFronts=this.step===3&&this.view==='fronts'&&!this.isDesk&&!this.isDresser&&!this.isCoupe&&!this.fields.coupeMS161&&!this.fields.liftFront;
  if(!regularFronts)articleSearch(this.form,this.form,()=>this.hardwareDirectory());
  if((this.step===0||this.step===2&&this.photoPlan?.fields)&&this.mode.value==='create'&&this.photoPlan){
   const note=el('div');note.className='photo-draft-note';
   note.append(el('strong','Черновик по фото'),el('p',this.photoPlan.fields?
    'Сверьте полки, штанги и шуфляды на схеме с фото. Размеры можно уточнить на шаге «Корпус».':
    Object.keys(this.photoPlan.dimensions??{}).length?
    'Введённые размеры перенесены в анкету. Сверьте остальные параметры.':'Проверьте размеры и наполнение перед добавлением.'));
   if(this.photoPlan.wardrobe_layout?.review.length){
    const list=el('ul');
    for(const detail of this.photoPlan.wardrobe_layout.review)list.append(el('li',detail));
    note.append(el('strong','Требует уточнения'),list);
   }
   if(this.photoPlan.reference){
    const details=el('details');details.className='photo-reference';details.open=this.photoReferenceOpen;
    details.ontoggle=()=>{this.photoReferenceOpen=details.open;};
    details.append(el('summary','Снимок наполнения'),this.photoPlan.reference);
    note.append(details);
   }
   if(this.photoPlan.appearance)note.append(el('p',this.photoPlan.appearance));
   const measures=el('ul');measures.dataset.photoMeasures='';note.append(measures);
   this.form.append(note);
  }
  if(this.isDesk&&this.step===0){
   const label=el('label','Название изделия'),name=el('input');name.value=this.cabinetName;name.maxLength=120;
   name.oninput=()=>{this.cabinetName=name.value;this.invalidate();};label.append(name);this.form.append(label);
   const list=el('div');list.className='furniture-choice-grid desk-layout-cards';
   for(const [id,title] of deskLayouts){
    const b=button('',()=>{
     setDeskLayout(this.fields,id);
     this.changed(true);
     this.form.querySelector('[data-desk-layout="'+id+'"]').focus({preventScroll:true});
    });
    b.dataset.deskLayout=id;b.setAttribute('aria-pressed',String(this.fields.desk===id));b.append(deskCardPhoto(id),el('strong',title));list.append(b);
   }
   this.form.append(list);
   this.number('width','Ширина, мм',deskWidthMinimum(this.fields.desk,this.fields),maxDeskWidth);
   this.number('height','Высота столешницы, мм',720,800);this.number('depth','Глубина корпуса, мм',450,750);
   this.finishedDimensionControls();
   this.number('deskOverhang','Выступ столешницы спереди, мм',0,maxDeskOverhang);
   this.form.append(el('small',this.fields.desk==='straight'?'От переднего торца корпуса. Крепление на эксцентрики и шканты.':
    'От лицевой плоскости шуфляд. Крепление на эксцентрики и шканты.'));
   if(this.fields.desk==='center')this.deskPedestalControls();
   this.gluePanelControls(this.form);
   if(this.fields.deskHutch)this.form.append(button('Убрать надстройку',()=>{
    delete this.fields.deskHutch;this.changed(true);this.form.querySelector('[data-desk-layout][aria-pressed=true]')?.focus();
   }));
   if(this.fields.desk!=='straight'){
    drawerSystemCards(this.form,{title:'Направляющие шуфляд в тумбах',alwaysOpen:true,
     selected:deskDrawerSystem(this.fields),fit:system=>deskDrawerFit(this.fields,system),apply:system=>{
      this.fields.deskDrawerSystem=system;this.changed(true);
      this.form.querySelector('[data-drawer-system="'+(system??'')+'"]').focus({preventScroll:true});
     }});
    const handles=el('details');handles.className='desk-handle-settings';handles.open=this.deskHandlesOpen;
    handles.append(el('summary','Ручки шуфляд'));
    handles.ontoggle=()=>{this.deskHandlesOpen=handles.open;};
    this.form.append(handles);
    if(handles.open)facadeHandleControls(this,null,handles);
    handles.addEventListener('toggle',()=>{if(handles.open&&!handles.querySelector('[data-door-picker]'))this.render();});
   }
  }
  else if(this.isDresser&&this.step<4){this.dresserUI.dresserControls(this);}
  else if(this.step===0){
   this.groupTabs();
   if(this.view==='body'){
   const label=el('label','Название шкафа'),name=el('input');name.type='text';name.maxLength=120;
   name.value=this.cabinetName;name.setAttribute('aria-label','Название шкафа');
   name.oninput=()=>{this.cabinetName=name.value;this.invalidate();};label.append(name);this.form.append(label);
   const sliding=Boolean(this.fields.coupeMS161);
   this.number('overallWidth','Ширина, мм',sliding?500+2*this.fields.thickness:200,4800);heightControl(this);this.number('depth','Глубина ЛДСП, мм',sliding?300:200,1200);
   if(!sliding){
    const title='Глубина с фасадами и задней стенкой, мм',wrap=el('label',title),depth=el('input');
    Object.assign(depth,{type:'number',step:'any',min:200});
    depth.dataset.installedDepth='';depth.setAttribute('aria-label',title);
    depth.onchange=()=>{
     if(this.busy||!depth.isConnected)return;
     try{this.fields=resizeInstalledDepth(this.fields,depth.valueAsNumber);this.changed(true);}
     catch(error){depth.value=this.previewBuilt?.envelope.depth??'';this.output.textContent=error.message;}
    };
    depth.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();depth.blur();}};
    wrap.append(depth);this.form.append(wrap);
   }
   if(this.current&&!(this.current.metadata.row?.arranged&&this.current.metadata.row.plinthGroup))
    this.select(this.form,'При изменении ширины сохранить',[['left','Левый край'],['right','Правый край'],['center','Центр']],this.widthAnchor,v=>{this.widthAnchor=v;this.invalidate();});
   if(this.current?.metadata.row&&!this.current.metadata.row.arranged)this.form.append(el('small','В ряду соседние шкафы со стороны перемещения сдвинутся на ту же величину. Длины общих деталей изменятся вместе с рядом.'));
   if(sliding){
    const space=el('p');space.dataset.coupeDepth='';this.form.append(space);
    this.form.append(el('small','На шаге «Фасады» выберите профиль Modus, от 2 до 5 раздвижных дверей, вставки и фурнитуру.'));
   }
   this.finishedDimensionControls();
   let includePartitions=false;
   if(this.fields.thickness!==16&&this.fields.nicheSplits?.some(z=>canFollowBodyStock(this.fields,z))){
    const label=el('label','При переходе на 16 мм менять и перегородки ниш с полками'),input=el('input');
    input.type='checkbox';input.checked=includePartitions=true;
    input.onchange=()=>{includePartitions=input.checked;};
    label.prepend(input);this.form.append(label);
   }
   const gauge=this.select(this.form,'Толщина корпуса, мм',[...new Set([16,18,25,this.fields.thickness])].map(n=>[n,n+' мм']),this.fields.thickness,v=>{
    try{
     const next=resizeWardrobeStock(this.fields,Number(v),{includePartitions});
     this.fields=next;this.shelfDrafts={};this.serial.body++;
     this.materials.body=null;this.materialChanged.body=true;this.changed(true);
     this.output.textContent='Габарит сохранён. Выберите материал корпуса '+v+' мм в разделе «Материалы».';
    }catch(error){gauge.value=String(this.fields.thickness);this.output.textContent=error.message;}
   });
   this.wardrobePanels.startWardrobeControls(this,this.form);
   const division=el('fieldset');division.append(el('legend','Деление корпуса'));sectionChoices(this,division);this.form.append(division);
   if(!sliding&&!this.isDesk&&!this.isDresser)this.builtInControls();
   for(const [key,title,overlay] of [['bottomFit','Конструкция дна','Накладное дно'],['topFit','Конструкция крыши','Накладная крыша']])
    this.select(this.form,title,[['inset','Между боковинами'],['overlay',overlay],...(key==='bottomFit'?[['none','Без дна · заднее ребро 100 мм']]:[])],this.fields[key]??'inset',v=>{this.fields[key]=v;this.changed();this.render();});
   if(this.fields.bottomFit==='none'){
    this.fields.braceOffset??=0;this.number('braceOffset','Низ заднего ребра от низа корпуса, мм',0,this.fields.height-100);
    this.form.append(el('small','Заднее ребро между боковинами · 100 мм · кромка 1 мм по обеим длинным сторонам.'));
   }
   }else if(this.view==='feet')this.footControls();
   else if(this.view==='lighting'){this.wardrobePanels.lightControls(this);this.wardrobePanels.lightKitControls(this);}
   else if(this.view==='surround')surroundControls(this);
   else if(this.view==='machining')machiningControls(this);
   else if(this.view==='plinth')this.plinthControls();
   else{
   const mount=this.fields.backMount;
   const previous=mount&&!mount.layout?[[mount.kind,mount.kind==='groove'?'ХДФ в пазу · сохранённая посадка':'Правая четверть · сохранённая посадка']]:[];
   const method=mount?.kind==='rabbet'&&mount.layout?'quarter':mount?.layout??mount?.kind;
   const separate=this.fields.sections>1&&!this.fields.coupeMS161&&!this.isDesk&&!this.isDresser;
   this.select(this.form,'Задняя стенка',[['yes','Накладная ЛХДФ 3 мм'],...(separate?[['sections','Накладные по секциям']]:[]),['sides','Паз в боковинах · ХДФ под гвозди'],['quarter','Четверть'],['perimeter','Паз по кругу'],...previous,...[16,18].map(n=>[String(n),'Вкладная ЛДСП '+n+' мм']),['no','Без задней стенки']],separate&&this.fields.backPanels?'sections':this.fields.back?(method??this.fields.backThickness??'yes'):'no',v=>{
    if(v===method)return;
    const previousMaterial=this.materials.back;
    this.fields.back=v!=='no';delete this.fields.backThickness;delete this.fields.backMount;delete this.fields.backDivider;delete this.fields.backGrid;
    if(v==='sections')this.fields.backPanels=Array(this.fields.sections).fill('hdf');else delete this.fields.backPanels;
    if(['sides','perimeter','quarter'].includes(v))this.fields.backMount=defaultBackMount(v==='quarter'?'right':v);
    if(['16','18'].includes(v))this.fields.backThickness=Number(v);
    this.serial.back++;this.materialChanged.back=true;this.materials.back=null;
    if(this.fields.back&&Number(previousMaterial?.thickness)===(this.fields.backThickness??3))this.materials.back=previousMaterial;
    else if(this.fields.back&&!this.fields.backThickness)this.loadMaterial('back',CARCASS_BACK_MATERIAL_ID);
    else if(Number(this.materials.body?.thickness)===Number(v))this.materials.back=this.materials.body;
    this.changed();this.render();
   });
   if(separate&&this.fields.backPanels){
    for(let i=0;i<this.fields.sections;i++){
     this.select(this.form,'Задняя стенка секции '+(i+1),[['hdf','ХДФ'],['body','ЛДСП корпуса '+this.fields.thickness+' мм',![16,18].includes(Number(this.fields.thickness))],['open','Без стенки']],
      this.fields.backPanels[i]??'hdf',value=>{
       if(this.fields.cutouts?.['back-section-'+i]?.length&&value==='open'){
        this.render();this.output.textContent='Сначала перенесите или снимите вырезы задней стенки этой секции.';return;
       }
       this.fields.backPanels[i]=value;this.changed(true);
      }).dataset.backChoice=i;
    }
    this.form.append(el('small','Накладные стенки стыкуются по центру перегородок. Общая глубина увеличится на толщину самой толстой стенки. Крепление уточните при сборке.'));
   }else if(this.fields.backMount){
    backMountControls(this);
    this.form.append(el('small',this.fields.edging?.mode==='economy'&&this.fields.backMount.kind==='groove'?
     'В режиме «Эконом» задний торец у паза оклеивается по назначению детали.':'Задний торец каждой детали с выборкой оклеивается ПВХ.'));
   }
   else this.form.append(el('p',this.fields.backThickness?'Вкладная стенка между стойками, дном и крышей. Чашки открываются сзади. На обеих боковинах эксцентрики стоят равномерно с шагом до 400 мм. На дне и крыше по 1 паре при длине детали до 800 мм и по 2 при большей длине.':this.fields.back?'Накладная ЛХДФ добавляет 3 мм к глубине.':'Задняя стенка отсутствует.'));
   if(this.fields.backThickness)this.form.append(jointPhotos('cam_dowel'));
   if(this.fields.back){const rear=el('section');rear.dataset.rearEditor='';this.form.append(rear);}
   }
  }else if(this.step===1){
   this.sectionTabs();this.shelfOverview();
   const division=el('details');division.className='shelf-division';division.append(el('summary','Деление и ширина секций'));
   sectionChoices(this,division);if(this.fields.sections>1)this.sectionPositions(division);
   this.form.append(division);
  }else if(this.step===2){
   this.sectionTabs();
   if(this.compactSteps){
    const division=el('details');division.className='shelf-division';
    division.append(el('summary','Секции и количество полок'));
    sectionChoices(this,division);if(this.fields.sections>1)this.sectionPositions(division);
    this.shelfOverview(division);this.form.append(division);
   }
   this.library?.sectionActions(this.form);
   const i=this.activeSection,count=this.fields.sectionShelves[i];
   this.nicheIndex=Math.min(this.nicheIndex??0,count);
   this.wardrobePanels.sectionPresetControls(this,this.form,activeCell(this));
   const context=el('p',openingLabel(this.nicheIndex,count));context.className='opening-context';this.form.append(context);
   const tabs=el('div');tabs.className='wardrobe-subsections';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Элемент наполнения');
   for(const [key,label] of [['cell','Ниша'],['shelf','Полки'],['rod','Штанги'],['fitting','Фурнитура AKS'],['drawer','Шуфляды'],['split','Перегородка']]){
    const b=button(label,()=>{this.interior=key;this.wholeWidth=false;this.render();});b.setAttribute('aria-pressed',String(this.interior===key));tabs.append(b);
   }
   this.form.append(tabs);
   if(this.interior==='cell')cellControls(this,this.form);
   else if(this.interior==='rod')rodControls(this,this.form,hardwareCell(this,activeCell(this)));
   else if(this.interior==='fitting')fittingControls(this,this.form,hardwareCell(this,activeCell(this)));
   else if(this.interior==='drawer')drawerControls(this,this.form,i);
   else if(this.interior==='split'||this.interior==='shelf'&&splitAt(this.fields,i,this.nicheIndex)?.kind==='shelves')this.wardrobePanels.splitControls(this,this.form,i);
   else{
    const group=el('fieldset');group.append(el('legend','Полки · секция '+(i+1)));this.form.append(group);
    this.select(group,'Полок в секции '+(i+1),Array.from({length:11},(_,n)=>[n,n?String(n):'Без полок']),count,v=>this.changeShelfCount(Number(v)));
    if(count){
     this.wardrobePanels.gapEditor(this,group,i);
     const hardware=el('details');hardware.append(el('summary','Материал и крепление полок'));this.wardrobePanels.shelfQuestionnaire(this,hardware,i);group.append(hardware);
    }
   }
   const fittings=el('details');fittings.append(el('summary','Крепёж полок, корпуса и стоек'));
   this.select(fittings,'Крепёж полок у шуфляд и заднего ребра',[['cam_dowel','Эксцентрик + шкант'],['confirmat','Конфирматы 7×50'],['confirmat_dowel','Конфирмат + шкант · 32 мм']],this.fields.drawerFixing,value=>{
    this.fields.drawerFixing=value;prepareDrawerCovers(this.fields);this.changed(true);
   });
   this.jointQuestionnaire(fittings);this.form.append(fittings);
  }else if(this.step===3){
   if(this.fields.surround?.upper)upperFrontTabs(this);
   if(!this.fields.liftFront&&!this.fields.front&&!this.fields.surround?.upper&&this.mode.value==='update'&&
      this.current?.metadata.name?.startsWith('Антресоль ')&&this.fields.elevation>0&&this.fields.thickness===18)
    upperFrontControls(this);
   if(this.fields.liftFront||this.view==='upper-fronts'&&this.fields.surround?.upper)upperFrontControls(this);
   else if(this.fields.coupeMS161)cabinetDoorControls(this);
   else{
    if(regularFronts)this.frontTabs();
    const hardware=this.frontPages&&['opening','handles'].includes(this.frontPage);
    if(hardware)articleSearch(this.form,this.form,()=>this.hardwareDirectory());
    doorControls(this,this.frontPages?this.frontPage:null);
    if(this.frontPages&&!hardware)articleSearch(this.form,this.form,()=>this.hardwareDirectory());
   }
   if(this.view!=='upper-fronts'&&this.fields.front){
    const warning=el('p');warning.className='front-choice-warning';warning.setAttribute('role','status');warning.hidden=true;this.form.append(warning);
   }
   if(this.view!=='upper-fronts'&&this.fields.front&&(!this.frontPages||this.frontPage==='opening')){
    const box=el('details');box.className='wardrobe-hinge';box.append(el('summary','Петли и присадка'));
    this.select(box,'Предпочтительный отступ петли',[[90,'90 мм сверху и снизу'],[130,'130 мм сверху и снизу']],this.fields.front.offset,v=>{this.fields.front.offset=Number(v);this.changed();});
    const lbl=el('label','Масса одной готовой створки, кг'),input=el('input');
    const framed=Object.values(this.fields.front.hinges??{}).some(h=>wardrobeHinges[h.article]?.frame);
    input.type='number';input.min='0.01';input.max='22';input.step='0.01';input.placeholder=framed?'Авто · по материалу каждой створки':'Авто · ЛДСП 700 кг/м³';input.value=this.fields.front.massKg??'';
    input.onchange=()=>this.render();input.oninput=()=>{if(input.value==='')delete this.fields.front.massKg;else this.fields.front.massKg=Number(input.value);this.changed();};lbl.append(input);box.append(lbl);
    const hint=el('details');hint.append(el('summary','Как рассчитаны петли'),el('p',framed?'Для рамки Z1 количество петель Blum зависит от высоты и массы створки. В расчёт входят стекло 4 мм и четыре алюминиевых профиля.':'Таблица AKS для чашки Ø35 учитывает высоту и массу одной двери шириной до 600 мм. Уточните массу, если известен вес готового фасада. Отступ 130 мм — схема мастерской.'));box.append(hint);this.form.append(box);
   }

  }else{
   if(this.mode.value==='update'){
    const label=el('label'),input=el('input');input.type='checkbox';input.checked=this.resetSideEdges;
    input.onchange=()=>{this.resetSideEdges=input.checked;this.changed();};
    label.append(input,document.createTextNode('Пересчитать кромку обеих стоек по конструкции'));this.form.append(label);
   }
   const deskDrawers=this.isDesk&&this.fields.desk!=='straight';
   if(this.isCoupe)insertCard(this);
   this.materialPicker('body','Материал корпуса',Number(this.fields.thickness));
   if(!this.isDresser&&!this.isDesk&&plinthFoot(this.fields)){
    const toe=el('fieldset');toe.append(el('legend','Цоколь'));this.form.append(toe);colorSetting(this,toe);
   }
   if(this.fields.drawerBanks?.some(Boolean)||this.fields.thickness!==18&&this.fields.nicheSplits?.some(z=>!z.postStock))
    this.drawerPicker(this.form);
   if(this.isDesk||this.fields.front||this.fields.liftFront||hasSurround(this.fields.surround)||this.fields.drawerBanks?.some(Boolean))
    this.materialPicker('front',this.isDesk?'Материал столешницы и фасадов':this.isCoupe?'Внутренние фасады и доборы':'Материал фасадов',18);
   if(this.fields.back)this.materialPicker('back','Задняя стенка',this.fields.backThickness??3);
   if((deskDrawers&&deskDrawerSystem(this.fields))||(!this.isDesk&&this.fields.drawerBanks?.some(b=>b?.faces.some(f=>f.system)))||this.fields.dresser?.bays.some(b=>b.drawerSystem))
    this.materialPicker('metal','Днища и задние стенки шуфляд',16);
   this.form.append(el('p','Материалы из вашего каталога. Толщина должна совпадать с деталями.'));
   if(this.mode.value==='update'&&!this.isDesk&&!this.isDresser){
     const body=this.current?.items.find(it=>it.item_id.endsWith(':left'))?.body_variant_id;
     const different=this.current?.items.filter(it=>it.item_id.includes(':shelf-')&&it.body_variant_id&&it.body_variant_id!==body)??[];
     if(different.length){
       const label=el('label','Заменить индивидуальные материалы полок на материал корпуса');
       const control=el('input');control.type='checkbox';control.checked=this.resetShelfMaterials;
       control.onchange=()=>{this.resetShelfMaterials=control.checked;this.changed();};
       label.prepend(control);
       this.form.append(el('small','Полок с отдельным декором — '+different.length+'. При смене материала корпуса их декор сохраняется, если подходит толщина.'),label);
     }
   }
  }
  if(this.step===0&&(this.isDesk||this.isDresser||this.view==='body'))
   edgingControls(this.form,this.fields.edging,value=>{this.fields.edging=value;this.changed();});
  if(this.step<=2&&(this.layoutUndo.length||this.layoutRedo?.length)){
   this.form.append(button('История чертежа',()=>layoutHistory(this)));
  }
  if(this.step<=2&&this.layoutUndo.length){
   const undo=button('Отменить изменение',()=>this.undoLayout());undo.className='cell-undo';this.form.append(undo);
  }
  if(this.step<=2&&this.layoutRedo?.length){
   const redo=button('Повторить изменение',()=>this.undoLayout(true));redo.className='cell-undo';this.form.append(redo);
  }
  this.dialog.querySelector('.partition-choice')?.remove();
  if(!this.isDesk&&!this.isDresser&&[0,1,4].includes(this.step)){
   const box=el('section');box.className='wardrobe-back-fit';this.form.append(box);
  }
  this.layoutAnchor=this.rememberLayout();this.draw(preview);this.controls();
  if(keep){
   for(const d of this.form.querySelectorAll('details'))if(expanded.includes(d.firstElementChild.textContent))d.open=true;
   if(focus){
     const target=[...this.form.querySelectorAll(focus.tag)].find(n=>(n.getAttribute('aria-label')||n.textContent)===focus.label);
     target?.focus({preventScroll:true});
   }
   this.dialog.scrollTop=scroll;
  }
 }
 footControls(){
  const box=el('section');box.className='foot-picker';
  const selected=feetCatalogue.find(leg=>leg.article===this.fields.feet?.article);
  const current=plinthFoot(this.fields);
  const summary=el('div'),caption=el('small',selected?selected.name.split(' · ')[0]+(selected.finish?' · '+selected.finish:'')+(selected.plinth?(selected.white?', белая':', чёрная'):'')+' · '+selected.height+' мм · арт. '+selected.article:'Без опор');
  summary.append(caption);box.append(summary);this.form.append(box);
  const refresh=focus=>{
   this.footOpen=true;this.render();this.form.querySelector(focus)?.focus({preventScroll:true});
  };
  for(const [id,title] of [['plinth','Накладные под цоколь'],['decor','Декоративные опоры'],['end','Торцевые опоры']]){
   const group=el('details');group.className='foot-group';group.setAttribute('name','wardrobe-foot-category');
   group.open=this.footGroup===id;
   group.ontoggle=()=>{
    if(!group.isConnected)return;
    if(group.open){
     this.footGroup=id;
     for(const sibling of box.querySelectorAll('.foot-group'))if(sibling!==group)sibling.open=false;
    }else if(this.footGroup===id)this.footGroup=null;
   };
   group.append(el('summary',title));box.append(group);
   const models=feetCatalogue.filter(leg=>leg.category===id&&(leg===selected||fitsFoot(this.fields,leg)));
   if(id==='decor'){
    this.decorChoices(group,models,selected,refresh);
    continue;
   }
   if(!models.length){group.append(el('p','Для этих размеров нет подходящих опор.'));continue;}
   if(id==='plinth'){
    const heights=[...new Set(models.map(leg=>leg.height))].sort((a,b)=>a-b);
    this.select(group,'Высота цокольных ножек, мм',[['all','Все высоты'],...heights.map(h=>[h,h+' мм'])],this.footFilter,v=>{
     this.footFilter=v;this.footGroup=id;refresh('.foot-group select');
    });
   }
   for(const leg of models){
    if(id==='plinth'&&this.footFilter!=='all'&&leg.height!==Number(this.footFilter))continue;
    const row=button('',()=>{
     this.fields.feet=wardrobeFootChoice(this.fields,leg);
     this.footGroup=id;this.invalidate();refresh('[data-foot="'+leg.article+'"]');
    });
    row.className='foot-row';row.dataset.foot=leg.article;row.setAttribute('aria-pressed',String(selected===leg));
    const image=fittingImage(leg.article,leg.name+' · '+leg.article);
    const text=el('span');text.append(el('strong',leg.name.split(' · ')[0]),el('small','Арт. '+leg.article+' · '+leg.height+' мм'+(leg.plinth?(leg.white?' · белая':' · чёрная'):'')));
    row.append(image,text);group.append(row);
   }
  }
  const none=button('Без опор',()=>{delete this.fields.feet;this.invalidate();refresh('.foot-clear');});
  none.className='foot-clear';none.setAttribute('aria-pressed',String(!selected));if(!this.isDresser)box.append(none);
  if(this.fields.feet){
   const decorative=selected?.category==='decor';
   for(const [key,title] of [['front',decorative?'Отступ опор от переднего края, мм':'От переднего края до оси, мм'],['rear',decorative?'Отступ опор от заднего края, мм':'От заднего края до оси, мм']]){
    const wrap=el('label',title),input=el('input');input.type='number';input.min=10;input.step=1;input.value=this.fields.feet[key];input.setAttribute('aria-label',title);
    input.step=.5;
    input.oninput=()=>{changeFootRow(this.fields.feet,key,input.valueAsNumber);this.changed();};wrap.append(input);box.append(wrap);
   }
   if(!current&&!decorative)box.append(el('small','Пятка Ø20 мм · муфта М6 (106466) · присадка Ø8 × 16 мм'));
   if(!this.isDresser&&!this.isDesk&&!this.isCoupe){
    const positions=el('fieldset');positions.dataset.footEditor='';positions.className='mf-floor-settings';this.form.append(positions);
   }
  }
  floorControls(this);
 }
 plinthControls(){
  const current=plinthFoot(this.fields),box=el('fieldset');box.append(el('legend','Примыкания цоколя'));
  this.form.append(box);
  if(!current){
   box.append(el('p','Цоколь появляется при установке накладных кухонных опор.'),button('Выбрать опоры',()=>{this.view='feet';this.render();}));return;
  }
    for(const [key,label] of [['left','Слева'],['right','Справа']])
     this.select(box,label,[['end','До края корпуса / стены'],['side','До стойки в пол',this.fields.bottomFit==='overlay']],this.fields.feet[key]??'end',value=>{
      if(value==='side')this.fields.feet[key]='side';else delete this.fields.feet[key];this.changed();this.render();
     });
    localToeChoices(this,box);
    plinthSettings(this,box);
    floorControls(this);
    if(plinthPanel(this.fields)||this.fields.feet.toeMode!=='none'&&this.fields.feet.toeSkipFront)box.append(el('small','Опора '+current.height+' мм · цоколь с кромкой '+plinthHeight(this.fields)+' мм · зазор сверху '+plinthGap(this.fields)+' мм · ПВХ по четырём торцам · '+current.screws+' самореза на опору'));
 }
 decorChoices(group,models,selected,refresh){
  const choose=(leg,focus)=>{
   this.fields.feet=wardrobeFootChoice(this.fields,leg);
   this.footGroup='decor';this.invalidate();refresh(focus);
  };
  for(const family of new Set(models.map(f=>f.name))){
   const variants=models.filter(f=>f.name===family);
   const active=selected?.name===family?selected:null;
   const shown=active??variants.find(f=>!f.issue)??variants[0];
   const section=el('div');section.className='decor-family';
   const focus='[data-series="'+family+'"]';
   const card=button('',()=>choose(shown,focus));card.dataset.series=family;card.className='foot-row';
   card.setAttribute('aria-pressed',String(!!active));
   const photo=fittingImage(shown.article,family+' · '+shown.finish);
   const text=el('span');text.append(el('strong',family));
   const heights=[...new Set(variants.map(f=>f.height))].sort((a,b)=>a-b);
   text.append(el('small',shown.issue?'Проверяется высота фрагмента':active?active.height+' мм · '+active.finish+' · арт. '+active.article:heights.join(' / ')+' мм'));
   if(shown.article==='85881')text.append(el('small','На фото HELLY 130 мм · арт. 112445. Выбрана опора 150 мм · арт. 85881.'));
   card.append(photo,text);section.append(card);group.append(section);
   if(shown.issue){card.dataset.unavailable='true';card.disabled=true;continue;}
   if(!active)continue;
   if(heights.length>1)this.select(section,'Высота '+family+', мм',heights.map(h=>[h,h+' мм']),active.height,value=>{
    const candidates=variants.filter(f=>!f.issue&&f.height===Number(value));
    choose(candidates.find(f=>f.finish===active.finish)??candidates[0],'.decor-family select');
   });
   const finishes=el('div');finishes.className='decor-finishes';finishes.setAttribute('aria-label','Цвет '+family);
   for(const variant of variants.filter(f=>f.height===active.height)){
    const b=button('',()=>choose(variant,'[data-finish="'+variant.article+'"]'));
    b.dataset.finish=variant.article;b.setAttribute('aria-pressed',String(variant===active));
    const chip=el('i');chip.style.background=({'брашированное золото':'#b79a60','матовый хром':'#bdc2c4','чёрный хром':'#55595d','чёрный муар':'#383837'})[variant.finish]??'#292a29';
    b.append(chip,document.createTextNode(variant.finish+(variant.issue?' · проверяется артикул':'')));
    if(variant.issue){b.dataset.unavailable='true';b.disabled=true;}
    finishes.append(b);
   }
   section.append(finishes);
  }
 }
 changeShelfCount(count){
  const section=this.activeSection;
  if(count===this.fields.sectionShelves[section])return;
  try{
   const draft=structuredClone(this.fields),changes=setSectionShelfCount(draft,section,count);
   wardrobeSpec(draft);
   let keys=this.sourceKeys,level=this.nicheIndex??0;
   for(const edit of changes){
    if(edit.delta<0&&keys){keys=new Map(keys);keys.delete('shelf-'+section+'-'+edit.level);}
    keys=keysAfterInsertion(keys,{section,level:edit.level},edit.delta);
    if(level>edit.level)level+=edit.delta;
   }
   this.sourceKeys=keys;this.fields=draft;this.nicheIndex=Math.max(0,Math.min(level,count));
   this.gapIndex=this.nicheIndex;this.levelIndex=Math.min(this.nicheIndex,Math.max(0,count-1));
   delete this.shelfScopes[section];delete this.shelfDrafts[section];this.changed(true);
  }catch(error){
   this.render();this.output.textContent=error.message;
   const feedback=this.form.querySelector('[data-count-feedback]');
   if(feedback){feedback.hidden=false;feedback.textContent=error.message;}
  }
 }
 shelfOverview(parent=this.form){
  const f=this.fields,section=this.activeSection,count=f.sectionShelves[section];
  const group=el('fieldset');group.className='shelf-overview';
  group.append(el('legend',f.sections===1?'Количество полок':'Количество полок в секции '+(section+1)));
  const choices=el('div');choices.className='shelf-count-options';choices.setAttribute('role','group');choices.setAttribute('aria-label','Количество полок');
  for(let n=0;n<=4;n++){
   const b=button(String(n),()=>this.changeShelfCount(n));b.dataset.shelfCount=String(n);b.setAttribute('aria-pressed',String(count===n));choices.append(b);
  }
  const more=el('select');more.setAttribute('aria-label','От пяти до десяти полок');
  const option=el('option','5–10');option.value='';option.disabled=true;more.append(option);
  for(let n=5;n<=10;n++){const o=el('option',String(n));o.value=n;more.append(o);}
  more.value=count>4?String(count):'';more.onchange=()=>this.changeShelfCount(Number(more.value));choices.append(more);
  const feedback=el('p');feedback.dataset.countFeedback='';feedback.setAttribute('role','status');feedback.hidden=true;
  group.append(choices,feedback);parent.append(group);
  const openings=el('fieldset');openings.className='shelf-openings';openings.append(el('legend','Куда поставить наполнение'));
  const list=el('div');list.className='shelf-opening-list';
  try{
   const rooms=measuredRooms(f,section,0,null,this.previewBuilt?.installedLevels);
   for(let level=rooms.length-1;level>=0;level--){
    const b=button('',()=>selectCell(this,{section,level}));b.dataset.openingLevel=level;
    b.append(el('span',openingLabel(level,count)),el('strong',(rooms[level].top-rooms[level].bottom)+' мм'));list.append(b);
   }
  }catch(error){list.append(el('p',error.message));}
  openings.append(list);parent.append(openings);
 }
 sectionPositions(parent){
  const f=this.fields;
  if(f.front?.widthMode&&f.sections>1&&f.dividerPositions){
   parent.append(el('p','Чистая ширина секций слева направо · '+sectionWidths(f).join(' / ')+' мм. Стык фасадов задаёт положение стойки.'),
    button('Перейти на ширины по секциям',()=>{delete f.front.widthMode;delete f.front.leafWidths;this.changed(true);}));
   return;
  }
  if(f.widthLocks){
   const sizes=sectionWidths(f);
   parent.append(el('p','Ширины слева направо · '+sizes.map((w,i)=>w+(f.widthLocks[i]!=null?' мм (зафиксировано)':' мм')).join(' / ')),
     button('Снять фиксацию всех ширин',()=>{
       delete f.widthLocks;let x=0;f.dividerPositions=sizes.slice(0,-1).map(w=>{x+=w+f.thickness;return x-f.thickness;});this.changed(true);
     }));
   return;
  }
  if(f.sections>1)this.select(parent,'Положение внутренних стоек',[['center','Равные секции'],['manual','Вручную, мм']],f.dividerPositions?'manual':'center',mode=>{
   if(mode==='manual'){
    let start=0;
    f.dividerPositions=sectionWidths(f).slice(0,-1).map(width=>{const end=start+width;start=end+f.thickness;return end;});
   }else delete f.dividerPositions;
   this.changed();this.render();
  });
  if(f.sections>1){
   const i=this.activeSection,wrap=el('label','Чистая ширина секции '+(i+1)+', мм'),input=el('input');
   input.type='number';input.min=minimumClearWidth(f);input.max=f.width-2*f.thickness;input.step=1;input.dataset.clearWidth='';input.value=sectionWidths(f)[i];
   input.setAttribute('aria-label','Чистая ширина секции '+(i+1)+', мм');
   input.onchange=()=>{
    try{const draft=structuredClone(f);setClearWidth(draft,{section:i,level:0},input.valueAsNumber);wardrobeSpec(draft);
      this.fields=draft;this.changed(true);
    }catch(e){this.output.textContent=e.message;input.value=sectionWidths(f)[i];}
   };
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
   wrap.append(input);parent.append(wrap);
  }
  const sizes=el('p');
  const update=()=>{if(f.dividerPositions?.some(n=>!Number.isInteger(n))){sizes.textContent='';return;}const widths=sectionWidths(f);sizes.textContent=widths.every(n=>Number.isInteger(n)&&n>0)?'Чистая ширина секций слева направо: '+widths.join(' / ')+' мм.':'';};
  if(f.dividerPositions){
   const advanced=el('details');advanced.append(el('summary','Положения стоек'));parent.append(advanced);
   advanced.append(el('p','От внутренней плоскости левой боковины до левой плоскости каждой стойки.'));
   f.dividerPositions.forEach((position,i)=>{
    const label='Положение стойки '+(i+1)+', мм',wrap=el('label',label),input=el('input');
    input.type='number';input.step='1';input.min='0';input.max=String(f.width-2*f.thickness);
    input.setAttribute('aria-label',label);input.value=Number.isFinite(position)?position:'';
    input.oninput=()=>{f.dividerPositions[i]=input.valueAsNumber;update();this.changed();};
    wrap.append(input);advanced.append(wrap);
   });
  }
  update();parent.append(sizes);
 }
 jointQuestionnaire(parent=this.form){
  const box=el('fieldset');box.append(el('legend','Крепёж корпуса'));parent.append(box);
  const f=this.fields;
  if(!supportsCarcassJoints(f)){box.append(el('p','Эти схемы доступны для плит 16, 18 и 25 мм.'));return;}
  const current=f.joints??{top:'none',bottom:'none'};
  const normalDepth=f.depth-backTrim(f.backMount);
  const levels=[['top',this.isDresser?'Крышка':'Крыша'],...(f.bottomFit==='none'?[]:[['bottom','Дно']])];
  for(const [key,label] of levels){
   const value=current[key];
   const depth=f.partFits?this.previewBuilt?.parts?.find(p=>p.key===key)?.item.depth??normalDepth:normalDepth;
   this.select(box,label+' · крепёж',Object.entries(jointOptions).map(([code,text])=>[code,text,code.endsWith('_dowel')&&depth<minimumCamDepth(f,key)]),value,v=>{
    f.joints={...current,[key]:v};this.changed(true);
   });
   if(value==='none')continue;
   box.append(jointPhotos(value));
   const ns='http://www.w3.org/2000/svg',diagram=document.createElementNS(ns,'svg');
   diagram.setAttribute('class','joint-layout');diagram.setAttribute('viewBox','0 0 500 28');diagram.setAttribute('aria-hidden','true');
   const scheme=f.assembly?.visibleLeft||f.assembly?.visibleRight?'cam_dowel':value;
   let points;
   try{points=jointRows(scheme,depth,false,false,this.isDresser&&key==='top'&&depth<276,f.assembly).sort((a,b)=>b.z-a.z);}
   catch(e){box.append(el('small',e.message));continue;}
   const positions=points.map(p=>Math.round((depth/2-p.z)*100)/100);
   for(const [i,z] of positions.entries()){
    const isDowel=points[i].kind==='dowel';
    const x=500*z/depth,dot=document.createElementNS(ns,'circle');
    dot.setAttribute('cx',x);dot.setAttribute('cy','14');dot.setAttribute('r',isDowel?'3.5':'5.5');
    dot.setAttribute('fill',isDowel?'#a57440':'#315e4d');diagram.append(dot);
   }
   const side=f.assembly?.visibleLeft||f.assembly?.visibleRight?'Видимая стойка':'На торец';
   box.append(diagram,el('small',side+' · '+jointOptions[scheme]+(scheme.endsWith('_dowel')?' · шаг пары 32 мм':'')),el('small','Оси от переднего края, мм: '+positions.join(' · ')));
  }
  const standings=Array.from({length:f.sections-1},(_,i)=>f.dividerJoints?.[i]??defaultDividerJoints(f));
  for(const [i,settings] of standings.entries()){
   const group=el('fieldset'),number=i+1;
   group.append(el('legend','Внутренняя стойка '+number+' · между секциями '+number+' и '+(number+1)));
   for(const [end,direction] of [['top','сверху'],...(f.bottomFit==='none'?[]:[['bottom','снизу']])]){
    const bearing=this.previewBuilt?.parts?.find(p=>p.key==='divider-'+i)?.item.depth??f.depth-1-rearClearance(f);
    const options=Object.entries(jointOptions).map(([code,text])=>[code,text,code.endsWith('_dowel')&&bearing<minimumDividerCamDepth(f)]);
    this.select(group,'Стойка '+number+' · крепление '+direction,options,settings[end],value=>{
     f.dividerJoints=standings.map((row,j)=>j===i?{...row,[end]:value}:row);this.changed(true);
    });
    if(settings[end]&&settings[end]!=='none')group.append(jointPhotos(settings[end]));
   }
   parent.append(group);
  }
 }
 builtInControls(){
  const f=this.fields,b=f.builtIn,box=el('details'),notice=el('small');
  notice.setAttribute('role','status');
  box.className='production-gaps';box.dataset.builtInFrame='';box.open=!!b||!!this.showBuiltIn;
  box.ontoggle=()=>{if(box.isConnected)this.showBuiltIn=box.open;};
  box.append(el('summary','Встроенный шкаф и опоры у стен'),el('small','Для секций без задней стенки. Оставьте обе боковины для распашных фасадов, дно и боковины для опор. Штанги можно поставить между двумя стойками. Исключённые детали не попадают в раскрой.'));
  const update=(edit,rollback)=>{
   const draft=structuredClone(f);
   try{
    edit(draft);
    if(draft.builtIn)wardrobeSpec(draft);
    this.showBuiltIn=true;this.fields=draft;this.changed(true);
   }catch(error){rollback?.();notice.textContent=error.message;}
  };
  if(f.back&&!f.backMount&&!f.backThickness&&!f.backPanels&&!f.backGrid&&f.backDivider==null&&
     ![f.partFits,f.cutouts,f.machining,f.lighting].some(map=>map?.back)){
   box.append(button('Снять накладную заднюю стенку',()=>update(d=>{d.back=false;})));
  }
  const titles={left:'Без левой боковины',right:'Без правой боковины',top:'Без крыши',bottom:'Без дна и заднего ребра'};
  for(const [key,title] of Object.entries(titles)){
   const input=el('input'),label=el('label');input.type='checkbox';input.checked=!!b?.omit.includes(key);
   input.setAttribute('aria-label',title);
   input.onchange=()=>update(d=>{
    const next=d.builtIn??={omit:[],mount:'manual'};
    if(input.checked)next.omit.push(key);else next.omit=next.omit.filter(k=>k!==key);
    if(!next.omit.some(k=>k==='left'||k==='right'))delete next.frontOffsets;
    if(!next.omit.length)delete d.builtIn;
   },()=>{input.checked=!input.checked;});
   label.append(input,el('span',title));box.append(label);
  }
  if(b?.omit.length!==4)box.append(button('Оставить только наполнение',()=>update(d=>{
   d.builtIn={mount:'manual',...d.builtIn,omit:Object.keys(titles)};
  })));
  if(b){
   this.select(box,'Крепление к стене',Object.entries(wallSupports),b.mount,v=>update(d=>{d.builtIn.mount=v;}));
   if(b.omit.includes('left')||b.omit.includes('right')){
    const title='Отметки опор от переднего края полки, мм';
    const label=el('label',title),marks=el('input');marks.type='text';marks.setAttribute('aria-label',title);
    marks.value=(b.frontOffsets??[]).join(' ');marks.placeholder='Через пробел, до 8 отметок';
    label.append(marks);
    const apply=()=>update(d=>{
     const value=marks.value.trim().replaceAll(',','.');
     if(!value)delete d.builtIn.frontOffsets;
     else d.builtIn.frontOffsets=value.split(/\s+/).map(Number);
    });
    marks.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply();}};
    box.append(label,button('Применить отметки',apply));
    try{
     const built=buildCarcass(wardrobeSpec(f),{idPrefix:'wall-schedule'});
     const list=el('details');list.append(el('summary','Опоры полок · высоты от пола'));
     for(const {item,key} of built.parts){
      const m=/^shelf-(\d+)-(\d+)$/.exec(key);
      if(!m||item.blank_binding)continue;
      const section=Number(m[1]);
      const sides=[section===0&&b.omit.includes('left')?'слева':'',section===f.sections-1&&b.omit.includes('right')?'справа':''].filter(Boolean).join(' и ');
      list.append(el('p','Секция '+(section+1)+' · полка '+(Number(m[2])+1)+' · '+sides+' · низ от пола '+item.elevation_mm+' мм · глубина '+item.depth+' мм'));
     }
     if(list.childElementCount>1)box.append(list);
    }catch(error){notice.textContent=error.message;}
   }
   box.append(el('small','Полки возле стен монтируются вручную. Проверьте прилегание стен и выберите крепёж по основанию. Отметки показываются в монтажных примечаниях без автоматического сверления и расчёта анкеров.'));
   box.append(button('Вернуть снятые панели корпуса',()=>update(d=>{delete d.builtIn;})));
  }
  box.append(notice);this.form.append(box);
 }
 drawerPicker(parent){
  const linked=this.fields.thickness===18&&this.drawerInheritsBody;
  const title=this.fields.thickness!==18&&this.fields.nicheSplits?.some(z=>!z.postStock)?'Новые перегородки ниш и короба шуфляд':'Короба и проставки шуфляд · 18 мм';
  this.materialPicker('drawer',title,18,parent,()=>{this.drawerInheritsBody=false;},drawerDecor(this));
  const card=parent.lastElementChild;
  if(this.fields.thickness===18){
   if(linked)card.querySelector('legend').append(' · В цвет корпуса');
   else card.append(button('В цвет корпуса',()=>{
    this.serial.drawer++;this.drawerInheritsBody=true;this.materialChanged.drawer=true;
    this.changed();this.render();
   }));
  }
  card.append(el('small','Для всех коробов 18 мм. Индивидуальные материалы деталей сохраняются.'));
 }
 materialPicker(role,title,thickness,parent=this.form,picked,selected=this.materials[role]){
  this.serial[role]??=0;
  const card=el('fieldset');const activate=()=>{
   if(role==='plinth'||role==='cap'||role.startsWith('leaf-'))return;
   if(this.isCoupe){if(this.coupePreview.mode==='doors')this.coupePreview.choose('inside');return;}
   const view={body:'body',back:'back',front:'fronts',drawer:'sections',metal:'sections'}[role];if(this.view!==view){this.view=view;this.draw();}};
  card.addEventListener('focusin',activate);card.addEventListener('click',activate);card.append(el('legend',title));const m=selected;card.append(el('p',m?m.name+' · '+m.thickness+' мм':role==='metal'?'Авто · по цвету комплекта':'Материал не выбран'));
  if(!this.isDesk){
   card.className='coupe-board';card.dataset.board=role;
   const name=card.querySelector('p');name.prepend(sample(m));
  }
  const tape=edgeCaption(m,role==='front'?1:role==='body'?this.fields.edgeThickness??1:null);
  if(tape)card.append(el('small',tape));
  const label=el('label','Поиск: '+title),input=el('input');input.type='search';input.placeholder='Название или артикул';input.setAttribute('aria-label','Поиск: '+title);label.append(input);card.append(label);
  const results=el('div'),step=this.step;results.className='assistant-material-results';
  const saved=button('Избранные материалы',()=>showMaterials(true));
  const pending=this.retryMaterial?.[role];
  if(!m&&pending?.serial===this.serial[role]&&pending?.id){
   card.append(button('Повторить загрузку материала',()=>this.loadMaterial(role,pending.id)));
  }
  const search=button('Найти материал',()=>showMaterials(false));
  const showMaterials=async onlySaved=>{const epoch=this.epoch,serial=++this.serial[role];search.disabled=saved.disabled=true;results.textContent='Поиск…';
   try{
    const matches=onlySaved?favourites('material'):await searchQuestionnaireMaterials(this.app.bridge,input.value,thickness);
    if(this.disposed||epoch!==this.epoch||serial!==this.serial[role]||this.step!==step||!card.isConnected)return;
    results.replaceChildren();
    for(const material of matches){
     if(onlySaved){
      const choose=button(material.label,async()=>{
       const current=++this.serial[role];choose.disabled=true;
       try{
        const m=await this.app.bridge.request('/catalogue/materials/'+encodeURIComponent(material.code));
        if(this.disposed||epoch!==this.epoch||current!==this.serial[role]||!choose.isConnected)return;
        if(String(m?.variant_id)!==material.code||Number(m.thickness)!==Number(thickness)){
         choose.textContent=material.label+' · требуется '+thickness+' мм';return;
        }
        this.materials[role]=m;
        picked?.(m);
        if(role==='plinth'){this.fields.feet.plinthMaterial=m.variant_id;this.customToe=false;}
        this.materialChanged[role]=true;this.app.bridge.cacheMaterial(m);this.changed();this.render();
       }catch{choose.textContent=material.label+' · проверьте доступность';}finally{choose.disabled=false;}
      });
      results.append(withStar(choose,'material',material.code,material.label,()=>showMaterials(true)));
      continue;
     }
     const choice=button(material.name+' · '+material.thickness+' мм',()=>{this.serial[role]++;this.materials[role]=material;picked?.(material);if(role==='plinth'){this.fields.feet.plinthMaterial=material.variant_id;this.customToe=false;}this.materialChanged[role]=true;this.app.bridge.cacheMaterial(material);this.changed();this.render();});
     if(!this.isDesk)choice.prepend(sample(material));
     results.append(withStar(choice,'material',material.variant_id,material.name+' · '+material.thickness+' мм'));
    }
    if(!matches.length)results.textContent=onlySaved?'Нажмите звезду рядом с найденным материалом, чтобы сохранить его в этом браузере.':'Нет подходящего материала '+thickness+' мм. Уточните название или артикул.';
   }catch{results.textContent='Поиск не выполнен. Попробуйте ещё раз.';}finally{search.disabled=saved.disabled=false;}
  };input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.click();}};card.append(search,saved,results);parent.append(card);
 }
 paintDrawing(svg){
  const fragment=document.createElement('template');fragment.innerHTML=svg;
  const next=fragment.content.firstElementChild,old=this.drawing.firstElementChild;
  if(next.dataset.view!=='sections'||old?.dataset.view!=='sections'){this.drawing.replaceChildren(next);this.dismissSheet?.();return;}
  if(old.getAttribute('viewBox')!==next.getAttribute('viewBox'))old.setAttribute('viewBox',next.getAttribute('viewBox'));
  const art=next.firstElementChild,sel=next.querySelector('[data-selected-niche]');
  if(!old.firstElementChild.isEqualNode(art))old.firstElementChild.replaceWith(art);
  this.dismissSheet?.();
  const outline=old.querySelector('[data-selected-niche]');
  if(!sel){outline?.remove();return;}
  if(!outline){old.append(sel);return;}
  for(const a of sel.attributes)if(outline.getAttribute(a.name)!==a.value)outline.setAttribute(a.name,a.value);
 }
 draw(preview=buildPreview(this)){
  this.draftEstimate?.(preview);
  this.drawing.parentElement?.querySelector('[data-body-edit]')?.remove();
  this.drawing.parentElement?.querySelector('[data-light-crossings]')?.remove();
  drawFloor(this,preview.built);
  if(this.coupePanel)this.coupePanel.hidden=true;
  const rearBox=this.form.querySelector('[data-rear-editor]');
  if(rearBox)rearEditor(this,rearBox,preview.built,throughControls);
  const backBox=this.form.querySelector('.wardrobe-back-fit');
  if(backBox?.className==='wardrobe-back-fit')backFitControls(backBox,this.fields,this.materials?.back,index=>{
   if(index==null)delete this.fields.backDivider;else this.fields.backDivider=index;
   this.view='back';this.changed(true);
  });
  const photoMeasures=this.photoPlan&&this.form.querySelector('[data-photo-measures]');
  if(photoMeasures){
   const measures=preview.built?sizeLines(furnitureMeasures(preview.built.spec,preview.built.envelope)):[];
   photoMeasures.replaceChildren(...measures.map(line=>el('li',line)));
  }
  if(this.isDesk){
   this.figureTitle.textContent='Вид спереди';this.drawing.replaceChildren(deskPicture(this.fields.desk,Boolean(this.fields.deskHutch),preview.built));
   this.dimensions.textContent=preview.error?'':'Ш '+preview.built.width+' · В '+preview.built.envelope.height+' · Г '+preview.built.depth+' мм';
   this.description.textContent=preview.error?.message??'';
   if(this.fields.desk==='center'){
    const built=preview.built,faces=built?.drawerBanks[1].faces;
    this.form.querySelectorAll('.desk-pedestal-heights input').forEach((input,i)=>{
     input.placeholder=faces?'Авто · '+faces[i].height+' мм':'Авто';
    });
    const clearance=this.form.querySelector('[data-desk-clearance]');
    if(clearance){
     const [left,,right]=built?sectionWidths(built.spec):[];
     clearance.textContent=preview.error?.message??'Проёмы для ног '+left+' и '+right+' мм.';
     this.description.textContent='';
    }
   }
   const drawerCards=this.form.querySelector('.drawer-system-cards');
   if(drawerCards)updateDrawerSystemFits(drawerCards,system=>deskDrawerFit(this.fields,system));
   if(preview.built)this.livePreview.sync(preview.built,null,this.current,this.materialChanged);
   else this.livePreview.hide();
   return;
  }
  if(this.isDresser){this.dresserUI.drawDresser(this,preview);return;}
  const view=this.isCoupe&&(this.step===4||this.step===3&&this.view==='fronts')?'sections':
   this.step===0&&this.view==='body'?(hasSurround(this.fields.surround)?'surround':'sections'):this.view;
  updateHeights(this,preview.built);
  if(this.livePreview)this.livePreview.onSide=this.step===0&&!this.isDresser&&!this.isDesk&&!this.isCoupe&&['body','surround'].includes(this.view)?side=>{
   if(this.busy)return;
   toggleVisiblePost(this,side);
   const name=side==='left'?'Левая':'Правая';
   this.output.textContent=name+' боковина '+(this.fields.assembly[side==='left'?'visibleLeft':'visibleRight']?'отмечена видимой.':'снята с видимых.');
  }:null;
  if(this.alignment)showAlignment(this,preview.issue?null:preview.built);
  const space=this.form.querySelector('[data-coupe-depth]');
  if(space)space.textContent='Двери и зазор · '+SLIDING_RESERVE+' мм. На наполнение до учёта задней стенки · '+Math.max(0,this.fields.depth-SLIDING_RESERVE)+' мм.';
  this.figureTitle.textContent=view==='machining'?'Выбор детали':view==='sections'?(this.sheetActions?'Вид спереди':'Вид спереди · размеры в свету'):drawingTitles[view];
  const warning=this.form.querySelector('.front-choice-warning');
  if(warning)warning.hidden=true;
  try{
   if(preview.error)throw preview.error;
   const {built,issue}=preview;
   this.previewBuilt=built;
   if(this.coupePanel)renderAccess(this,built);
   if(this.railNotice)this.updateRailNotice(built);this.refreshReady?.();
   if(view==='lighting')this.wardrobePanels.updateLightQuote(this,built,issue);
   const cell=activeCell(this),slot=cellSlot(this.fields,cell);
   const selected=this.step===2;
   const {svg,caption}=wardrobeDrawing(built,view,this.activeSection,this.fields.front,selected&&this.interior==='shelf'?this.levelIndex:null,
     {editFeet:view==='feet'&&this.step===0&&!issue,footKey:this.footKey,lighting:view==='lighting',lightIndex:this.lightIndex,partKey:this.partKey,showFronts:this.showMachiningFronts,rodId:this.interior==='rod'?this.rodId:null,editor:view==='sections',level:selected?cell.level:null,column:cell.column,opening:cell.opening,door:this.selectedDoor,internalFronts:!!this.inspectInternalFronts,
       editFronts:this.step===3&&view==='fronts',
       fameId:selected&&this.interior==='rod'&&this.rodFamily!=='classic'?this.fameId:null,
       hardwareBridge:selected&&['rod','fitting'].includes(this.interior)?this.hardwareBridge:null,
       hardwareMode:selected&&['rod','fitting'].includes(this.interior),
       doors:this.selectedDoors?.includes(this.selectedDoor)?this.selectedDoors:[],dimensions:view==='sections',splitLevel:selected?cell.level:null,drawerDetail:selected&&this.interior==='drawer',
       sheetActions:this.sheetActions&&!issue,dimensionMode:this.dimensionMode,activeDrawer:this.interior==='drawer'?this.activeDrawer:null,
       bodyParts:!this.isDesk&&!this.isDresser&&!this.isCoupe,
       bodySizing:!this.isDesk&&!this.isDresser&&(!this.isCoupe||this.sheetActions)&&!(this.current?.metadata.row?.arranged&&this.current.metadata.row.plinthGroup)});
   this.paintDrawing(svg);
   if(view==='feet')drawFootEditor(this,built.spec,issue);
   this.dimensions.textContent='Ш '+built.width+' · В '+(built.spec.overallHeight??built.envelope.height)+' · Г '+(built.depth+(issue?18:0))+' мм';
   const rodIssue=this.form.querySelector('[data-rod-issues]');if(rodIssue){rodIssue.textContent=built.rodIssues.join(' ');rodIssue.hidden=!built.rodIssues.length;}
   const splitAxes=built.drawerBanks?.some(b=>b?.internal)&&built.hingeLocations?.find((h,i,list)=>
    list.some(other=>other.target===h.target&&other.y!==h.y));
   const peer=splitAxes&&built.hingeLocations.find(h=>h.target===splitAxes.target&&h.y!==splitAxes.y);
   const hingeWarning=built.drawerBanks?.find(b=>b?.hingeWarning)?.hingeWarning;
   this.description.textContent=built.rodIssues.length?built.rodIssues.join(' '):built.drawerIssues.length?built.drawerIssues.join(' '):
    hingeWarning?hingeWarning:
    splitAxes?'Оси петель на высоте '+splitAxes.y+' и '+peer.y+' мм от пола. Разница '+Number(Math.abs(splitAxes.y-peer.y).toFixed(3))+' мм из-за шуфляд или встречного крепежа. Проверьте заглубление блока и отступ петель.':
    view==='sections'&&this.sheetActions?sheetHint:
    view==='sections'?(this.step===0&&!this.isCoupe?'Потяните боковину, крышу или дно. Нажмите на размер для ввода или на деталь для её настройки.':'Нажмите на нишу или размер. Полку, штангу и перегородку можно перетащить.'):caption;
   if(this.interior!=='rod'&&built.rods.length&&this.fields.depth<500)this.description.textContent+=' Глубина корпуса '+this.fields.depth+' мм. Проверьте место для плечиков перед фасадом.';
   updateNicheResult(this,built);
   if(issue&&warning){warning.textContent=issue;warning.hidden=false;}
   else if(issue)this.description.textContent=issue;
   if(this.livePreview){
    const previewSlot=this.isCoupe?-1:this.inspectInternalFronts?drawerFacadeKey(this.selectedDoor)?.slot??slot:slot;
    try{this.livePreview.sync(built,previewSlot,this.mode.value==='update'?this.current:null,{...this.materialChanged,resetShelfMaterials:this.resetShelfMaterials,previousPartKeys:this.sourceKeys,body:this.materialChanged.body||this.resetShelfMaterials});
     if(issue&&this.livePreview.tour)this.livePreview.tour.box.hidden=true;
    }
    catch{this.livePreview.release();}
   }
  }catch(e){
   this.previewBuilt=null;this.livePreview?.hide();this.refreshReady?.();
   if(view==='feet')drawFootEditor(this,null,e.message);
   if(this.railNotice)this.railNotice.hidden=true;
   if(view==='lighting')this.wardrobePanels.updateLightQuote(this,null,e.message);
   updateNicheResult(this,null,e.message);
   if(this.photoPlan?.fields){
    this.dimensions.textContent='Проверьте параметры';
    this.description.textContent=e.message;
    if(this.drawing.firstElementChild)this.dimensions.textContent+=' · последняя корректная схема';
    return;
   }
   try{
    const fields={...this.fields,rods:undefined,fittings:undefined,doorFittings:undefined,drawerBanks:undefined,front:null};
    const guide=buildCarcass(wardrobeSpec(fields),{idPrefix:'questionnaire-guide'});
    this.paintDrawing(wardrobeDrawing(guide,view,this.activeSection,null,null,{editor:view==='sections',dimensions:true,level:this.step===2?this.nicheIndex:null,column:this.column,opening:this.gapIndex}).svg);
   }catch{if(this.drawing.firstElementChild?.dataset.view!==view)this.drawing.replaceChildren();}
   this.dimensions.textContent='Проверьте параметры';this.description.textContent=e.message;
  }
 }
 updateRailNotice(built){
  const next=drawerRailSnapshot(built.drawerBanks);
  for(const [slot,change] of this.railUpdates){const now=next.get(slot);if(!now||now.family!==change.family||now.opening!==change.opening)this.railUpdates.delete(slot);}
  for(const change of drawerRailChanges(this.railSnapshot,next)){
   const previous=this.railUpdates.get(change.slot)?.previous??change.previous;
   if(previous===change.length)this.railUpdates.delete(change.slot);
   else this.railUpdates.set(change.slot,{...change,previous});
  }
  this.railSnapshot=next;
  const text=[...this.railUpdates.values()].map(r=>r.place+' · шуфляд '+r.count+'. Направляющие '+r.previous+' → '+r.length+' мм, арт. '+r.article+'. Глубина коробов пересчитана.').join(' ');
  if(this.railNotice.textContent!==text)this.railNotice.textContent=text;
  this.railNotice.hidden=!text;
 }
 controls(){
  const following=this.frontPages?.[this.frontPages.indexOf(this.frontPage)+1];
  this.next.textContent=!this.frontPages?'Далее':following?'Далее · '+facadeLabels[following]:'К материалам';
  this.next.classList.toggle('assistant-primary',!!this.frontPages);
  if(this.rowButton){this.rowButton.hidden=Boolean(this.fields.coupeMS161)||Boolean(this.photoPlan?.onDraftSave)||this.isDesk||this.isDresser||![0,4].includes(this.step);this.rowButton.disabled=this.busy;}
  this.manual.hidden=this.step!==4||Boolean(this.pending);this.manual.disabled=this.busy;
  this.previous.hidden=this.step===0;this.next.hidden=this.step===4;this.send.hidden=Boolean(this.fields.coupeMS161)||Boolean(this.photoPlan)||this.isDesk||this.isDresser||this.step!==4||Boolean(this.pending);this.send.disabled=this.busy||!this.available||this.remainingCount<=0;
  this.next.disabled=this.busy;this.previous.disabled=this.busy;this.mode.disabled=this.busy;this.steps.forEach(b=>b.disabled=this.busy);
  this.form.querySelectorAll('input,select,button').forEach(b=>b.disabled=this.busy||b.dataset.unavailable==='true');
  this.apply.hidden=!this.pending;this.apply.textContent=this.photoPlan?.onDraftSave?'Сохранить в черновике':this.mode.value==='update'?'Применить изменения':'Добавить в проект';
  this.remaining.hidden=Boolean(this.fields.coupeMS161)||Boolean(this.photoPlan)||this.isDesk||this.isDresser;this.remaining.textContent=this.remaining.hidden?'':'Проверка ИИ запускается только по кнопке. Пробных обращений на сайте осталось: '+this.remainingCount+'.';
  this.library?.sync();
 }
 materialOptions(){
  const selectedMaterials=Object.fromEntries(Object.entries(this.materials||{}).map(([role,m])=>[role,m?.variant_id]));
  selectedMaterials.drawer=drawerDecor(this)?.variant_id;
  const options={cabinetName:this.cabinetName,resetSideEdges:this.resetSideEdges,selectedMaterials,previousPartKeys:this.sourceKeys,resetShelfMaterials:this.resetShelfMaterials};
  if(this.sheetLabels?.size)options.partLabels=this.sheetLabels;
  if(!this.isDesk&&!this.isDresser&&this.widthAnchor)options.widthAnchor=this.widthAnchor;
  this.library?.configure(options);
  if(this.materials.metal)options.metalMaterialId=this.materials.metal.variant_id;
  if(this.isDesk||this.mode.value==='create'||this.materialChanged.front||!this.current?.items.some(i=>i.blank_axis==='front'||surroundFace(i.item_id.split(':').at(-1),i.assistant_carcass?.spec)))options.frontMaterialId=this.materials?.front?.variant_id;
  if(this.mode.value==='create'||this.materialChanged.body||this.resetShelfMaterials)options.bodyMaterialId=this.materials?.body?.variant_id||null;
  if((this.fields.thickness===18&&(this.materialChanged.body||!this.drawerInheritsBody)||this.mode.value==='create'||this.materialChanged.drawer||!this.current?.items.some(i=>i.blank_thickness_mm===18&&/:drawer-\d+-\d+-side-(?:left|right)$/.test(i.item_id))))options.drawerMaterialId=drawerDecor(this)?.variant_id;
  if(this.mode.value==='create'||this.materialChanged.back||!this.current?.items.some(i=>i.item_id.endsWith(':back')||(i.item_id.includes(':back-section-')||i.item_id.includes(':back-grid-'))&&i.blank_thickness_mm<10))options.backMaterialId=this.materials?.back?.variant_id||null;return options;
 }
 preparePlan(action,spec,fields,options){
  const adapter=this.app.adapter;
  if(action==='update'&&this.current?.metadata.row?.arranged&&this.current.metadata.row.plinthGroup){
   const old=this.current.metadata.spec;
   if(['width','depth','elevation','thickness','feet','surround','bottomFit'].some(k=>!sameAssistantSpec(old[k],spec[k])))
    throw Error('Изменится общий цоколь. Разъедините планки в разделе «Расстановка мебели» перед изменением корпуса.');
  }
  if(action!=='update'||!this.current?.metadata.row||this.current.metadata.row.arranged)return prepareAssistantPlan(adapter,{action,spec},options);
  const {group_id:id,row:position}=this.current.metadata,row=readWardrobeRow(adapter,position.wall);
  const entry=row.cabinets.find(c=>c.id===id);
  if(!entry)throw Error('Положение шкафа изменилось. Откройте ряд заново.');
  entry.fields=structuredClone(fields);entry.editOptions=options;
  anchorRowWidth(row,entry,options?.widthAnchor);
  if(!sameAssistantSpec(entry.fields.front,entry.originalFields.front))entry.autoFront=false;
  return prepareWardrobeRow(adapter,row,id);
 }
 applyWardrobeFilling(fields,sourceKeys,title,notes){
  const app=this.app,adapter=app.adapter;
  if(selectedCarcass(adapter)?.metadata.group_id!==this.current.metadata.group_id)throw Error('Выберите шкаф и откройте его наполнение заново.');
  const plan=this.preparePlan('update',wardrobeSpec(fields),fields,{...this.materialOptions(),previousPartKeys:sourceKeys});
  if(!app.interaction.change('Наполнение шкафа',()=>applyAssistantPlan(adapter,plan)))throw Error('Не удалось применить наполнение. Проверьте параметры шкафа.');
  this.pending=null;this.dialog.close();
  app.scene.wardrobeMotion?.reset();app.sync();
  if(app.scene.inspectWardrobe)app.scene.inspectWardrobe(adapter.selected,{immediate:true});
  else app.scene.fit('selected');
  adapter.status(['Наполнение «'+title+'» применено к шкафу.',...notes].join(' '));
 }
 async ask(withAI=true){
  if(this.busy||(withAI&&(!this.available||this.remainingCount<=0)))return;
  if(this.photoPlan?.basis==='finished'){
   try{
    const {width,height,depth,overallHeight}=this.fields;
    const current={width,height:overallHeight??height,depth};
    const fixed=Object.fromEntries(measureAxes.filter(key=>this.photoPlan.dimensions?.[key]!=null&&
     current[key]===this.photoBodyDimensions[key])
     .map(key=>[key,this.photoPlan.dimensions[key]]));
    const body=resizePhotoBody(this.fields,fixed,'finished');
    if(Object.keys(body).some(key=>body[key]!==this.fields[key])){
     if(this.fields.overallWidth!=null&&body.width!=null)this.fields.overallWidth+=body.width-width;
     if(overallHeight!=null&&body.height!=null)this.fields.overallHeight=overallHeight+body.height-height;
     Object.assign(this.fields,body);
     // Keep the new automatic size as the baseline for detecting manual edits.
     Object.assign(this.photoBodyDimensions,body);
     if(body.height!=null)this.photoBodyDimensions.height=this.fields.overallHeight??body.height;
     this.render();
    }
   }catch(error){this.output.textContent=error.message;return;}
  }
  if(this.previewBuilt?.parts.some(p=>p.item.drawer_kit?.system.startsWith('av-77'))){
   const epoch=this.epoch;
   try{await fetchThinFloors(this.app.bridge);}catch(error){this.output.textContent=error.message;return;}
   if(this.disposed||epoch!==this.epoch)return;
   this.draw();
  }
  if(!this.materials.metal&&this.previewBuilt?.parts.some(p=>p.item.drawer_kit)){
   const epoch=this.epoch;
   try{await fetchDrawerBoardDefaults(this.app.bridge);}catch(error){this.output.textContent=error.message;return;}
   if(this.disposed||epoch!==this.epoch)return;
   this.draw();
  }
  const error=this.error(4);if(error){this.output.textContent=error;return;}
  if(this.photoPlan?.onDraftSave){
   const preview=buildPreview(this);
   if(preview.error||preview.issue){this.output.textContent=preview.error?.message??preview.issue;return;}
   const built=preview.built;
   this.pending={draft:true};
   this.output.textContent='Параметры проверены. Сохраните изменения в карточке корпуса.';
   this.summary.replaceChildren(...[...sizeLines(furnitureMeasures(built.spec,built.envelope)),...fillingSummary(built)].map(line=>el('li',line)));
   this.summary.hidden=false;
   this.controls();return;
  }
  if(!this.app.interaction.editable()){this.output.textContent='Сначала задайте размеры помещения.';return;}
  this.invalidate();const epoch=this.epoch,stamp=assistantStamp(this.app.adapter);
  try{
   const spec=this.spec(),action=this.mode.value,options=this.materialOptions();
   const pending=this.preparePlan(action,spec,this.fields,options);
   this.busy=true;this.controls();this.output.textContent='Проверяю выбранные параметры…';
   const response=withAI?await this.app.bridge.request('/3d-assistant/questionnaire','POST',{request_id:crypto.randomUUID(),action,spec,fronts:spec.front?'overlay':'none',...(spec.front||spec.liftFront||hasSurround(spec.surround)||spec.drawerBanks?.some(Boolean)?{front_material_id:this.materials.front.variant_id}:{}),body_material_id:this.materials.body.variant_id,...(spec.drawerBanks?.some(Boolean)&&spec.thickness!==18?{drawer_material_id:this.materials.drawer.variant_id}:{}),back_material_id:spec.back?this.materials.back.variant_id:null,room_height:this.app.adapter.room.height}):{state:'ready',plan:{action,spec}};
   if(this.disposed||epoch!==this.epoch)return;if(response.remaining!=null)this.remainingCount=response.remaining;
   if(response.state!=='ready')throw Error(response.message||'Проверка пока не завершена.');
   if(assistantStamp(this.app.adapter)!==stamp)throw Error('Проект изменился. Проверьте анкету заново.');
   if(response.plan.action==='clarify'){this.output.textContent=response.plan.message;return;}
   if(response.plan.action!==action||Object.keys(spec).some(k=>!sameAssistantSpec(spec[k],response.plan.spec?.[k])))throw Error('Ответ не соответствует анкете. Проект не изменён.');
   const object=this.isDesk?'письменного стола':this.isDresser?'комода':'шкафа';
   this.output.textContent=action==='create'?'Проверьте состав нового '+object+' и добавьте его в проект.':'Проверьте изменения выбранного '+object+'.';
   this.pending=pending;this.summary.replaceChildren(...pending.summary.map(s=>el('li',s)),el('li','Корпус: '+this.materials.body.name));this.summary.hidden=false;
  }catch(e){if(!this.disposed&&epoch===this.epoch)this.output.textContent=e.message;}
  finally{if(!this.disposed&&epoch===this.epoch){this.busy=false;this.controls();}}
 }
 async saveFromKeyboard(){
  if(this.busy||this.savingFromKeyboard||!this.dialog.open)return;
  const epoch=this.epoch;
  this.savingFromKeyboard=true;
  try{
   const invalid=this.form.querySelector('input:invalid,select:invalid,textarea:invalid');
   if(invalid){invalid.reportValidity();return;}
   if(!this.pending){
    if(this.step!==4)this.go(4);
    if(this.step!==4||!this.dialog.open||this.busy||this.epoch!==epoch)return;
    await this.ask(false);
    if(!this.pending||!this.dialog.open||this.epoch!==epoch)return;
   }
   const draft=this.pending.draft;
   const prompt=draft?'Применить изменения в черновике?':this.mode.value==='update'?
    'Применить изменения к выбранному изделию и сохранить проект?':'Добавить изделие в проект и сохранить его?';
   if(!confirm(prompt+'\n\n'+[...this.summary.children].slice(0,8).map(n=>n.textContent).join('\n'))){
    this.apply.focus();return;
   }
   this.commit();
   if(!draft&&!this.dialog.open&&!this.pending)await this.app.bridge.save();
  }catch(error){
   if(this.dialog.open)this.output.textContent=error.message;
   else this.app.adapter.status('Проверьте сохранение проекта. '+error.message);
  }finally{this.savingFromKeyboard=false;}
 }
 commit(){
  if(!this.pending)return;
  if(this.pending.draft){
   this.photoPlan.onDraftSave(structuredClone(this.fields),{...this.materials},this.cabinetName);
   this.pending=null;this.dialog.close();return;
  }
  const label=this.isDesk?'Письменный стол':this.isDresser?'Комод':'Шкаф';const ok=this.app.interaction.change(label+' по анкете',()=>applyAssistantPlan(this.app.adapter,this.pending));
  if(ok){this.pending=null;this.dialog.close();this.app.scene.cabinetSelection=this.app.adapter.selected?.assistant_carcass?.group_id;this.app.sync();this.app.scene.fit('selected');this.app.adapter.status(label+' собран по анкете. Действие можно отменить одним шагом.');}
  else{this.invalidate();this.controls();this.output.textContent='Не удалось применить. Проверьте сообщение конструктора и повторите проверку анкеты.';}
 }
 dispose(){this.library?.dispose();this.rowEditor?.dispose();this.livePreview?.dispose();this.disposed=true;this.unsubscribe?.();this.hardware?.remove();this.button?.remove();this.photoButton?.remove();this.photo?.dispose();this.furniture?.dialog.remove();this.dialog?.remove();this.style?.remove();}
}
import {withStar,favourites} from './favourites.mjs';
