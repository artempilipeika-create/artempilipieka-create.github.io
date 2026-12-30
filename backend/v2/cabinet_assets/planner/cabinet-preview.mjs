import {drawKitchenSheet} from './kitchen-sheet-ui.mjs';
import {PreviewStage} from './preview-stage.mjs';
import {expandedControls,localOptions} from './cabinet-workspace.mjs';
import {CabinetInspection} from './cabinet-inspection.mjs';
import {sectionOf,levelOf,isRightBank,bankColumn} from './wardrobe-layout.mjs';
import {viewingDoor} from './wardrobe-clearance.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});
const id='questionnaire-preview';

// Retain the actual slot numbers, including a fourth section, an upper niche
// and two side-by-side banks. Holes in the array are meaningful.
export function previewDrawers(banks=[],preferred){
  const rows=[];
  banks.forEach((bank,slot)=>{
    if(!bank)return;
    const label='Секция '+(sectionOf(slot)+1)+(levelOf(slot)?' · ниша '+(levelOf(slot)+1):'')+
      (slot>=88?' · колонка '+(bankColumn(slot)+1):isRightBank(slot)?' · справа':'');
    bank.faces.forEach((_,i)=>rows.push({slot,key:slot+'-'+i,label:label+' · шуфляда '+(i+1)}));
  });
  return rows.sort((a,b)=>Number(b.slot===preferred)-Number(a.slot===preferred));
}

export class CabinetPreview extends PreviewStage{
  constructor(ui,visuals,kitchen=false){
    super(kitchen?ui.preview:ui.livePreview);
    this.ui=ui;this.visuals=visuals;this.kitchen=kitchen;
    this.note.removeAttribute('role');this.note.setAttribute('aria-live','polite');
    this.things.dataset.previewProps='';
    this.bar=element('div');this.bar.className='cabinet-modes';
    this.bar.setAttribute('role','group');this.bar.setAttribute('aria-label','Вид изделия');
    const modes=kitchen?[['model','3D'],['drawing','Чертёж']]:
      [['inside','3D'],['front','Фасады'],['drawing','Чертёж'],['both','Рядом']];
    this.buttons=new Map();
    for(const [key,text] of modes){
      const b=action(text,()=>this.choose(key,true));
      b.dataset.previewMode=key;this.buttons.set(key,b);this.bar.append(b);
    }
    this.enlarge=action('Развернуть',()=>this.expand(!this.big));
    this.enlarge.dataset.expandPreview='';this.bar.append(this.enlarge);
    if(!kitchen){expandedControls(this);this.inspection=new CabinetInspection(this);}
    visuals.prepend(this.bar);
    this.propCount=element('span');
    this.details=element('span');
    this.info.append(this.details,this.propCount);
    this.enable(kitchen);
    if(kitchen){
      ui.dialog.addEventListener('cancel',e=>{
        if(this.big){e.preventDefault();this.expand(false);}
      });
    }
  }
  enable(on){
    const p=this.live;
    p.studio=on?this:null;
    this.visuals.toggleAttribute('data-showroom',on);
    this.ui.dialog.toggleAttribute('data-showroom',on);
    this.bar.hidden=!on;this.mount(on);
    if(!this.kitchen)this.buttons.get('both').hidden=!!(this.ui.isDesk||this.ui.isDresser||this.ui.isCoupe);
    this.context=this.mode=this.lastStamp=null;this.wanted=true;this.note.textContent='';
    this.sheet=null;this.big=false;this.enlarge.textContent='Развернуть';this.enlarge.setAttribute('aria-expanded','false');
    delete this.visuals.dataset.previewMode;
    this.ui.dialog.removeAttribute('data-preview-expanded');
    this.expandFields?.(false);
    if(this.inspection){
      this.inspection.opener.hidden=!!(this.ui.isDesk||this.ui.isDresser||this.ui.isCoupe);
      this.inspection.release();
    }
    if(on&&!this.kitchen)this.bar.after(this.ui.railNotice);
  }
  expand(on){
    const dialog=this.ui.dialog;
    this.big=on;dialog.toggleAttribute('data-preview-expanded',on);
    this.enlarge.setAttribute('aria-expanded',String(on));
    this.zoomLabel();
    if(this.kitchen){
      const body=this.visuals.parentElement;
      if(on)this.scroll=body.scrollTop;
      body.scrollTop=on?0:this.scroll??0;
      if(this.mode==='drawing')this.makeDrawing?.();
    }else{this.ui.zoomDiagram(on);this.expandFields?.(on);}
    this.live.invalidate();
    if(dialog.open)this.enlarge.focus({preventScroll:true});
  }
  zoomLabel(){
    this.enlarge.textContent=!this.kitchen&&this.mode==='drawing'?
      (this.big?'Вернуться к анкете':'Развернуть схему'):(this.big?'Свернуть':'Развернуть');
  }
  choose(mode,manual=false){
    const p=this.live;
    if(manual)p.tour?.stop();
    this.mode=mode;this.visuals.dataset.previewMode=mode;this.zoomLabel();
    for(const [key,b] of this.buttons)b.setAttribute('aria-pressed',String(key===mode));
    if(this.kitchen){
      this.ui.drawing.hidden=mode!=='drawing'&&!p.root.hidden;
      if(!this.ui.drawing.hidden&&this.makeDrawing){
        this.makeDrawing();
      }
    }else if(mode!=='drawing'&&!this.ui.isDesk){
      p.toggleFaces.hidden=mode!=='inside'||!p.frontIds.size;
      if(mode==='front'||mode==='both'&&this.frontJoint)p.facesHidden=false;
      const m=p.motion;
      if(mode==='inside'||mode==='both'&&!this.frontJoint){
        if(!m.open)m.show(id);
        if(manual&&!this.hasLeaves&&this.rows?.length&&!m.requested)p.showDrawer(this.rows[0].key);
      }else if(m.open)m.close();
      p.updateTravel();
    }
    p.invalidate();
  }
  drawer(key){
    if(!key)return;
    if(this.kitchen){
      if(this.mode==='drawing')this.choose('model');
    }else{
      this.live.facesHidden=false;
      if(this.mode!=='inside'||!this.live.motion.open)this.choose('inside');
    }
  }
  syncFurniture(built,slot,changed){
    const p=this.live,ui=this.ui,dresser=!!built.spec.dresser;
    const inside=this.buttons.get('inside'),front=this.buttons.get('front');
    this.buttons.get('drawing').textContent=ui.isDesk?'Схема':'Чертёж';
    if(ui.isDesk){
      inside.textContent='3D';front.hidden=this.things.hidden=true;
      p.canvas.setAttribute('aria-label','Письменный стол в 3D');
      p.select.hidden=p.drawerButton.hidden=p.toggleFaces.hidden=true;
      p.outline.visible=false;
      this.sizes.textContent=ui.dimensions.textContent;
      this.details.textContent=this.propCount.textContent='';
      this.choose(this.mode??'inside');
      return;
    }
    const context=ui.step+'/'+ui.view+'/'+Boolean(ui.inspectInternalFronts);
    // A replacement layout can reuse the same slot number for a different drawer.
    // Repainting the same assembly must keep the user's current pose.
    if((changed||this.context!==context)&&(p.motion.requested||p.motion.shown))p.motion.reset();
    const technical=!dresser&&(ui.step===1||ui.step===0&&ui.view!=='body'||ui.view==='upper-fronts');
    this.hasLeaves=p.adapter.items.some(viewingDoor);
    this.rows=previewDrawers(built.drawerBanks,slot);
    const hasFront=this.hasLeaves||this.rows.length>0;
    front.hidden=!hasFront;
    inside.textContent=hasFront?'3D · Наполнение':'3D';
    if(changed||this.lastSlot!==slot||p.select.dataset.bank!=='cabinet'){
      p.select.replaceChildren(new Option('Выберите шуфляду',''),...this.rows.map(r=>new Option(r.label,r.key)));
      p.select.dataset.bank='cabinet';this.lastSlot=slot;
    }
    p.select.hidden=p.drawerButton.hidden=!this.rows.length;
    p.outline.visible=false;
    p.magic=p.sink=p.basket=p.rack=p.fromLeft=false;p.innerCount=0;
    const empty=!dresser&&!ui.isDesk&&!ui.isCoupe&&ui.mode.value==='create'&&!ui.photoPlan&&
      ui.step===0&&ui.view==='body'&&!hasFront&&!built.spec.sectionShelves?.some(Boolean)&&localOptions().drawing;
    // Keep the drawing visible while going from the case or shelves to the interior.
    const keepSheet=!dresser&&ui.step===2&&this.mode==='drawing';
    // Expose the joint immediately. Keep a user-selected view on subsequent
    // edits, including when a door is picked in the 3D preview.
    const hadJoint=this.frontJoint;
    this.frontJoint=ui.step===3&&ui.view==='fronts'&&!dresser&&!ui.isCoupe&&!ui.inspectInternalFronts&&
      !!ui.drawing?.querySelector?.('[data-front-height-seam],[data-front-seam]');
    const initial=this.frontJoint?'both':technical||empty||keepSheet||ui.sheetActions&&ui.step<=2&&localOptions().drawing?'drawing':hasFront&&!ui.inspectInternalFronts&&
      (ui.step===3||ui.step===4&&ui.view==='fronts'||dresser&&ui.step!==2)?'front':'inside';
    if(this.context!==context||this.mode==='front'&&!hasFront||this.mode!=='drawing'&&!this.hadFront&&hasFront&&ui.step===3||
       this.frontJoint&&!hadJoint&&this.mode!=='drawing'||hadJoint&&!this.frontJoint&&this.mode==='both')this.mode=initial;
    this.hadFront=hasFront;
    this.context=context;
    this.choose(this.mode);
    this.sizes.textContent=ui.dimensions.textContent;
    const parts=[built.spec.sections+' секц.',this.rows.length?'Шуфляды · '+this.rows.length:''];
    this.details.textContent=built.drawerIssues?.[0]||built.rodIssues?.[0]||parts.filter(Boolean).join(' · ');
    this.decorate(built,changed);
  }
  syncKitchen(built,open){
    const p=this.live;
    this.makeDrawing=()=>drawKitchenSheet(this,built);
    if(p.root.hidden){
      this.makeDrawing();this.ui.drawing.hidden=false;
      if(this.big)this.expand(false);
      return;
    }
    const s=built.spec;
    p.canvas.setAttribute('aria-label',open?'Наполнение кухонного модуля':'Кухонный модуль с фасадами');
    this.sizes.textContent='Ш '+built.width+' · В '+built.envelope.height+' · Г '+built.depth+' мм';
    this.details.textContent=open?'Наполнение':'Фасады';
    this.decorate(built,this.lastStamp!==p.stamp);
    this.lastStamp=p.stamp;
    this.choose(this.mode??'model');
  }
  decorate(built,changed){
    if(!this.decor)this.initScene();
    if(!changed&&this.decor.view.adapter.items===this.live.adapter.items)return;
    this.propText=this.kitchen?'С посудой':built.spec.dresser?'С декором':'С вещами';
    this.emptyText=this.kitchen?'Нет свободного места для посуды.':
      built.spec.dresser?'Для декора нужна свободная крышка.':'Проверьте глубину полок и высоту ниш.';
    this.things.textContent=this.propText;
    this.frameLight();this.decor.view.adapter.items=this.live.adapter.items;
    // Do not suggest placing dishes where the appliance or pull-out kit lives.
    const available=!this.kitchen||this.live.adapter.items.some(it=>
      it.item_id.includes(':shelf-')||it.item_id.endsWith(':bottom')&&
        (built.spec.kitchenDryer||/^(wall|base)-(swing|vitrine)$/.test(built.spec.kitchenModel)));
    this.things.hidden=!available;
    if(available)this.refreshThings();
    else{this.decor.reset();this.note.textContent='';}
  }
  release(){
    super.release();this.makeDrawing=null;this.lastStamp=null;this.context=null;this.mode=null;this.lastSlot=null;
  }
}
