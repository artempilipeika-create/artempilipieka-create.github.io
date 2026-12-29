import {OpeningTour} from './opening-tour.mjs';
import {previewAction,cameraHint} from './cabinet-workspace.mjs';
import {angles} from './cabinet-inspection.mjs';
import {poseDishwasher} from './kitchen-machines.mjs';
import * as THREE from './vendor/three.module.js';
import {MeshFactory} from './module-mesh.mjs?v=20261211-unified-upper';
import {WardrobeMotion,drawerKey} from './wardrobe-motion.mjs?v=20261210-loft-hardware';
import {clearanceSession,drawerStroke} from './wardrobe-clearance.mjs';
import {placeCarcass} from './carcass-model.mjs';
import {footHeight} from './plinth-options.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {levelOf,sectionOf,bankColumn} from './wardrobe-layout.mjs';
import {retainedBlankMaterial} from './blanks-model.mjs';
import {drawerBottom,drawerPanelFinish} from './wardrobe-drawers.mjs';
import {glueLayers} from './wardrobe-layout.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const groupId='questionnaire-preview';
const origin={x:0,z:0,elevation_mm:0,rotation:0};

// A second camera on the planner's existing WebGL renderer. Read back only a bounded
// thumbnail after a real change or while a door/drawer is moving.
export class WardrobePreview{
  constructor(app,onPick){
    this.app=app;this.onPick=onPick;this.entries=new Map();this.motion=new WardrobeMotion();
    this.root=element('section');this.root.className='wardrobe-live';this.root.hidden=true;
    const header=element('div'),title=element('h3','Шкаф в 3D');
    this.title=title;this.select=element('select');this.select.setAttribute('aria-label','Шуфляда для просмотра');
    this.drawerButton=element('button','Выдвинуть шуфляду');this.drawerButton.type='button';this.drawerButton.hidden=true;
    this.drawerButton.onclick=()=>this.showDrawer(this.motion.requested&&!this.coupe?.sliding?null:this.sink?'basket-1':this.magic?'magic':this.select.value||this.select.options[1]?.value);
    header.append(title,this.select,this.drawerButton);this.canvas=element('canvas');this.canvas.setAttribute('aria-label','Открытый шкаф с внутренними фасадами');
    this.travelNotice=element('output');this.travelNotice.hidden=true;this.root.append(header,this.canvas,this.travelNotice);
    this.select.onchange=()=>this.showDrawer(this.select.value||null);
    this.setupView();this.tour=new OpeningTour(this);
    this.resize=new ResizeObserver(()=>this.invalidate());this.resize.observe(this.canvas);
  }
  resetView(name='auto'){
    this.preset=name;this.zoom=1;this.panX=this.panY=0;
    this.yaw=angles[name]?.[0]??null;
    this.pitch=angles[name]?.[1]??0;
    this.invalidate();
  }
  setupView(){
    const bar=element('div');bar.className='mf-preview-views';this.root.insertBefore(bar,this.canvas);
    const action=(label,fn)=>{
      const b=element('button',label);b.type='button';b.onclick=fn;bar.append(b);return b;
    };
    for(const [id,label] of [['front','Спереди'],['side','Сбоку'],['top','Сверху'],['auto','Сброс']])
      action(label,()=>this.resetView(id)).dataset.view=id;
    this.toggleFaces=action('Скрыть фасады',()=>{
      this.facesHidden=!this.facesHidden;this.invalidate();
    });
    this.toggleFaces.setAttribute('aria-pressed','false');
    this.toggleFaces.hidden=true;
    const c=this.canvas;
    c.onpointerenter=()=>{c.title=cameraHint()+' Двойной щелчок по фону — сброс.';};
    c.style.touchAction='none';
    c.oncontextmenu=e=>e.preventDefault();
    c.ondblclick=e=>{if(!this.onInspect||!this.pick(e,true))this.resetView();};
    this.pointers=new Map();
    const scale=ratio=>{
      this.zoom=THREE.MathUtils.clamp(this.zoom*ratio,.45,6);
      this.invalidate();
    };
    c.addEventListener('wheel',e=>{
      e.preventDefault();e.stopPropagation();
      const before=this.zoom,rect=c.getBoundingClientRect();
      scale(Math.exp(-Math.sign(e.deltaY)*.12));
      if(rect.width&&rect.height){
        const amount=(1/before-1/this.zoom)*(this.panScale??1);
        this.panX+=((e.clientX-rect.left)/rect.width-.5)*amount;
        this.panY+=(.5-(e.clientY-rect.top)/rect.height)*amount;
      }
    },{passive:false});
    c.onpointerdown=e=>{
      const action=previewAction(e.button,e.pointerType==='touch');
      if(!action)return;
      if(e.button===1)e.preventDefault();
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:action==='PAN'});
      this.contextStart=e.button===2?{x:e.clientX,y:e.clientY}:null;
      this.dragged=this.pointers.size>1||e.button!==0;
      c.style.cursor='grabbing';
    };
    c.onpointermove=e=>{
      const p=this.pointers.get(e.pointerId);
      if(!p||!this.camera)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(!this.dragged&&Math.hypot(dx,dy)<5)return;
      this.dragged=true;
      const other=[...this.pointers.values()].find(q=>p!==q);
      if(other){
        const dist=Math.hypot(other.x-p.x,other.y-p.y);
        if(dist>5)scale(Math.hypot(other.x-e.clientX,other.y-e.clientY)/dist);
      }else if(p.pan){
        const amount=(this.panScale??1)/this.zoom;
        this.panX-=dx/c.clientWidth*amount;this.panY+=dy/c.clientHeight*amount;
      }else{
        this.yaw=(this.yaw??this.defaultYaw)-dx*.009;
        this.pitch=THREE.MathUtils.clamp((this.preset==='auto'?this.defaultPitch:this.pitch)+dy*.009,-1.5707,1.5707);
        this.preset='orbit';
      }
      p.x=e.clientX;p.y=e.clientY;this.invalidate();
    };
    c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
      this.pointers.delete(e.pointerId);
      if(!this.pointers.size)c.style.cursor='';
      const start=this.contextStart;this.contextStart=null;
      if(start&&this.onInspect&&e.type==='pointerup'&&e.button===2&&this.adapter&&Math.hypot(start.x-e.clientX,start.y-e.clientY)<4)this.pick(e,true);
    };
    c.onclick=e=>{if(!this.dragged&&this.adapter&&!this.root.hidden)this.pick(e);};
    this.resetView();
  }
  showDrawer(key){
    this.tour.stop();
    this.coupe?.drawer(key);this.studio?.drawer(key);
    if(key&&this.slidingKit)this.facesHidden=false;
    const motion=this.motion;if(key!==motion.requested)motion.toggleDrawer(key||motion.requested);
    this.updateTravel();this.invalidate();
  }
  updateTravel(){
    const key=this.motion.requested;let message='';
    if(key){
      const hit=clearanceSession(this.adapter.items,this.entries,null,this.motion).drawer(key);
      this.motion.limit=hit?.time??1;
      const travel=Math.round(drawerStroke(this.adapter.items,groupId,key)*this.motion.limit);
      message=key==='magic'?(hit?'Ход ограничен. Препятствие — '+hit.obstacle+'.':'Обе пары корзин выдвигаются свободно.'):'Ход в просмотре '+travel+' мм.'+(hit?' Препятствие — '+hit.obstacle+'.':'');
    }
    this.select.value=key||'';
    this.outline?.material.color.set(key&&this.motion.coupeTarget?.status==='error'?0xe33225:0x2376c5);
    const noun=this.coupe?'ящик':this.magic?'корзины':this.innerCount?'корзину':'шуфляду';
    this.drawerButton.textContent=(key?'Задвинуть ':'Выдвинуть ')+noun;
    if(this.coupe)message=message.replace(/\.\.$/,'.');
    this.travelNotice.textContent=message;this.travelNotice.hidden=!message;
  }
  init(owner){
    this.owner=owner;this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#e6ece5');
    this.scene.environment=owner.scene.environment;this.scene.environmentIntensity=.70;
    this.scene.add(new THREE.HemisphereLight('#fffaf0','#b6c4bc',1.05));
    const sun=this.sun=new THREE.DirectionalLight('#fff5df',1.75);sun.position.set(-3,4,4);this.scene.add(sun);
    const fill=new THREE.DirectionalLight('#e3f2ff',.58);fill.position.set(3,2,2);this.scene.add(fill);
    this.model=new THREE.Group();this.scene.add(this.model);
    this.outline=new THREE.Box3Helper(new THREE.Box3(),0x2376c5);
    Object.assign(this.outline.material,{transparent:true,opacity:.91,toneMapped:false,depthWrite:false});
    this.scene.add(this.outline);this.camera=new THREE.PerspectiveCamera(31,1,.015,40);
    const app=this.app;
    this.adapter={room:app.adapter.room,items:[],get state(){return app.adapter.state;},template:()=>null,material:id=>app.adapter.material(id)};
    this.factory=new MeshFactory(this.adapter,()=>this.invalidate());
    this.factory.onGeometryReady=()=>{
      if(this.lastPreview&&!this.root.hidden)this.sync(...this.lastPreview);
      else this.stamp=null;
    };
    this.target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,samples:Math.min(2,owner.renderer.capabilities.maxSamples)});
    this.target.texture.colorSpace=THREE.SRGBColorSpace;
    this.ray=new THREE.Raycaster();this.ctx=this.canvas.getContext('2d',{alpha:false});
  }
  sync(built,slot,current=null,changed={}){
    if(this.privateOverlay&&!this.privateOverlay.active())this.privateOverlay.dispose();
    (this.studio?.inspection??this.coupe?.ui?.cabinetPreview?.inspection)?.restore();
    this.tour.stop();
    const owner=this.app.scene;
    if(!built||!owner?.renderer||owner.dead){this.hide();return;}
    if(this.owner&&owner!==this.owner)this.release();
    if(!this.owner)this.init(owner);
    this.lastPreview=[built,slot,current,changed];
    const prior=new Map(current?.items.map(it=>[it.item_id.slice(current.metadata.group_id.length+1),it])||[]);
    const materials=new Map(built.parts.map(({key,item})=>{
      const source=changed.previousPartKeys?.get(key);
      const returned=changed.previousPartKeys?.returnedPanels?.[key];
      if(!source&&returned?.body_variant_id&&!changed.resetShelfMaterials&&!built.spec.partFits?.[key]?.material)
       return [item.item_id,returned.body_variant_id];
      const old=source?current?.items.find(i=>i.item_id===source):changed.previousPartKeys?undefined:prior.get(key);
      if(glueLayers(built.spec,key)?.face||old&&glueLayers(current.metadata.spec,old.item_id.slice(current.metadata.group_id.length+1))?.face)
       return [item.item_id,item.body_variant_id];
      if(built.spec.partFits?.[key]?.material||old&&current.metadata.spec?.partFits?.[old.item_id.slice(current.metadata.group_id.length+1)]?.material)
       return [item.item_id,item.body_variant_id];
      if(drawerPanelFinish(built.spec,key,item.blank_thickness_mm)?.material||
        old&&drawerPanelFinish(current.metadata.spec,old.item_id.slice(current.metadata.group_id.length+1),old.blank_thickness_mm)?.material)
       return [item.item_id,item.body_variant_id];
      const role=item.blank_axis==='front'||built.spec.desk&&key==='top'?'front':key==='back'||key==='back-right'||key==='mezz-back'&&built.spec.back?'back':
       item.blank_thickness_mm===16&&key.startsWith('sink-')?'metal':
       item.blank_thickness_mm===16&&/^drawer-\d+-\d+-(bottom|rear)$/.test(key)?'metal':
       key.startsWith('drawer-')&&built.spec.thickness!==18?'drawer':'body';
      const toe=/^plinth(?:-left|-right)?$/.test(key);
      const preserve=!(toe&&(changed.plinth||built.spec.feet?.plinthMaterial))&&!changed[role]&&!(drawerBottom(item.item_id)&&item.blank_thickness_mm===3)&&(!item.blank_shelf||item.blank_shelf.startsWith('board/'));
      const manual=role==='body'&&!changed.resetShelfMaterials&&key.startsWith('shelf-')&&
        !built.spec.kitchenModel&&!built.spec.dresser&&!built.spec.desk&&old?.body_variant_id&&old.body_variant_id!==prior.get('left')?.body_variant_id;
      return [item.item_id,preserve||manual?retainedBlankMaterial(item,old,id=>this.app.adapter.material(id)):item.body_variant_id];
    }));
    // A cached placeholder can become a textured catalogue card without
    // changing the variant ID, including during reopening of saved cabinets.
    const cards=[...new Set(materials.values())].filter(Boolean).map(id=>[
      id,this.app.adapter.material(id)?.visual,this.app.adapter.state?.displaySettings?.materialAppearance?.[id]]);
    const stamp=JSON.stringify([this.factory.meshRevision,built.spec,[...materials.values()],cards]);
    this.title.textContent=built.spec.desk?'Письменный стол в 3D':built.spec.dresser?'Комод в 3D':'Шкаф в 3D';
    const rebuilt=this.stamp!==stamp;
    if(rebuilt){
      if(this.coupe){this.motion.reset();this.motion.show(groupId);}
      const meta={group_id:groupId,spec:built.spec,position:origin};
      const items=placeCarcass(built,origin).map(it=>({...it,body_variant_id:materials.get(it.item_id),assistant_carcass:meta}));
      this.adapter.items=items;this.adapter.room=this.app.adapter.room;
      const ids=new Set(items.map(it=>it.item_id));
      for(const [id,e] of this.entries)if(!ids.has(id)){this.factory.release(e.group);this.entries.delete(id);}
      for(const it of items){
        const key=this.factory.signature(it);
        let e=this.entries.get(it.item_id);
        if(!e||e.key!==key){if(e)this.factory.release(e.group);e={key,group:this.factory.build(it)};this.entries.set(it.item_id,e);this.model.add(e.group);}
        this.factory.position(e.group,it);this.factory.updateAppearance(e.group,it);
      }
      if(this.motion.requested&&!items.some(it=>drawerKey(it)===this.motion.requested)&&
         !this.motion.requested.startsWith('inner-basket-')&&this.motion.requested!=='magic')this.motion.requested=null;
      this.stamp=stamp;this.bounds=new THREE.Box3().makeEmpty();
      for(const it of items){
        const v=new THREE.Vector3(it.x*.001,it.elevation_mm*.001,it.z*.001);
        this.bounds.expandByPoint(v.clone().add(new THREE.Vector3(-it.width/2000,0,-it.depth/2000)));
        this.bounds.expandByPoint(v.add(new THREE.Vector3(it.width/2000,it.height*.001,it.depth/2000)));
      }
      const dishwasher=this.entries.get(groupId+':dishwasher-face')?.group;
      if(dishwasher?.userData.dishwasherDoor){
        // The metal body and the opened door extend past the two furniture blanks.
        poseDishwasher(dishwasher,0);this.bounds.expandByObject(dishwasher);
        poseDishwasher(dishwasher,1);this.bounds.expandByObject(dishwasher);
        poseDishwasher(dishwasher,0);
      }
    }
    this.tour.sync(built,current);
    this.frontIds=new Set(this.adapter.items.filter(it=>it.blank_axis==='front'||/:(?:door-|mezz-door-|dishwasher-face|drawer-\d+-\d+-face)/.test(it.item_id)).map(it=>it.item_id));
    this.slidingKit=this.entries.get(groupId+':top')?.group.slidingKit;
    this.toggleFaces.hidden=(!this.frontIds.size&&!this.slidingKit)||Boolean(built.spec.desk);
    this.lifting=built.spec.kitchenModel==='wall-loft'&&slot!=null;
    const interior=slot!=null;
    if(this.root.hidden||interior!==(this.slot!=null)){
      this.motion.reset();
      if(interior)this.motion.show(groupId);
      this.canvas.setAttribute('aria-label',built.spec.dresser?'Комод с выбранным наполнением':interior?'Открытый шкаф с внутренними фасадами':'Шкаф с выбранной фурнитурой');
    }
    if(this.studio&&!this.studio.kitchen){
      this.slot=slot;
      this.studio.syncFurniture(built,slot,rebuilt);
      if(this.studio.ui.step===2&&this.studio.ui.interior==='drawer')this.markBank(built,slot,built.drawerBanks?.[slot]);
      this.root.hidden=false;this.invalidate();return;
    }
    if(this.coupe){
      this.slot=slot;this.outline.visible=false;
      this.innerCount=0;this.magic=this.sink=this.fromLeft=this.basket=this.rack=false;
      this.coupe.sync(built,rebuilt);
      if(!this.coupe.sliding)this.updateTravel();
      this.root.hidden=false;this.invalidate();return;
    }
    if(this.slot!==slot&&this.motion.requested?.split('-')[0]!==String(slot))this.motion.requested=null;
    this.slot=slot;
    const hidden=interior?built.spec.drawerBanks?.[slot]?.hidden:null;
    this.motion.bindHidden(hidden);
    if(built.spec.kitchenModel==='tall-cargo'&&interior&&this.motion.requested!=='cargo')this.motion.toggleDrawer('cargo');
    this.magic=interior&&Boolean(built.spec.workshop?.magicCorner);
    this.fromLeft=this.magic&&built.spec.front.swing==='right';
    this.sink=interior&&Boolean(built.spec.sinkDrawer);
    this.basket=Boolean(built.spec.kitchenBasket||built.spec.sinkDrawer);
    this.rack=interior&&built.spec.kitchenModel==='base-drawer-unit'&&built.spec.drawerBanks?.[0]?.faces.some(f=>f.dryer);
    this.innerCount=interior&&built.spec.kitchenBasket?.article==='115611'?built.spec.kitchenBasket.count:0;
    if(this.motion.requested?.startsWith('inner-basket-')&&Number(this.motion.requested.slice(13))>this.innerCount)this.motion.requested=null;
    if(this.basket&&interior&&!this.motion.requested){
      const faces=this.adapter.items.filter(it=>drawerKey(it)?.startsWith('basket-'));
      if(faces.length)this.motion.toggleDrawer(drawerKey(faces.at(-1)));
    }
    const bank=interior?built.drawerBanks?.[slot]:null,count=this.innerCount||bank?.faces.length||0;
    const bankId=(this.innerCount?'basket':slot)+':'+count+':'+(bank?.faces.map(f=>f.dryer??'').join(',')??'')+':'+(hidden?.behind??'');
    if(this.select.dataset.bank!==bankId){
      this.select.setAttribute('aria-label',this.innerCount?'Корзина для просмотра':'Шуфляда для просмотра');
      this.select.replaceChildren(new Option(this.innerCount?'Все корзины':'Все шуфляды',''),...Array.from({length:count},(_,i)=>
        this.innerCount?new Option('Корзина '+(i+1),'inner-basket-'+(i+1)):new Option(bank.faces[i].dryer?(i?'Верхняя':'Нижняя')+' сушка · '+bank.faces[i].dryer:'Шуфляда '+(i+1),slot+'-'+i)));
      if(hidden)this.select.add(new Option('Скрытая · за '+(hidden.behind?'верхним':'нижним')+' фасадом','0-2'));
      this.select.dataset.bank=bankId;
    }
    if(this.motion.requested&&!(this.magic&&this.motion.requested==='magic')&&!this.innerCount&&!this.adapter.items.some(it=>drawerKey(it)===this.motion.requested))this.motion.requested=null;
    this.select.hidden=!count;this.drawerButton.hidden=!count&&!this.magic&&!this.sink;this.updateTravel();
    this.markBank(built,slot,bank);
    this.root.hidden=false;this.invalidate();
  }
  markBank(built,slot,bank){
    this.outline.visible=Boolean(bank);
    if(bank){
      const definition=built.spec.drawerBanks[slot];
      const base=definition.bottomOffset+(bank.internal?built.spec.thickness:0);
      const room=definition.columnOpening==null?nicheOpenings(built.spec,bank.section)[levelOf(slot)]:
        {bottom:base,top:base+definition.height};
      const offset=footHeight(built.spec),bottom=room.bottom+offset,top=room.top+offset;
      const side=this.adapter.items.find(it=>it.item_id===groupId+':left');
      const front=(side.z+side.depth/2+1)*.001;
      this.outline.box.min.set(bank.left*.001,bottom*.001,front);
      this.outline.box.max.set(bank.right*.001,top*.001,front+.0003);
    }
  }
  // Overlay selection in the live preview only. Do not recolour model
  // materials, change drawer animation or add geometry to a saved project.
  highlightSelection(){
    const keys=this.sheetKeys?.selected()??[];
    const lines=this.keyLines??=[];
    lines.forEach(line=>{line.visible=false;});
    for(const [i,key] of keys.entries()){
      if(!lines[i]){
        const line=new THREE.Box3Helper(new THREE.Box3(),0x087bd6);
        Object.assign(line.material,{depthTest:false,depthWrite:false,transparent:true,opacity:.94,toneMapped:false});
        line.renderOrder=20;this.scene.add(line);lines.push(line);
      }
      const line=lines[i],box=line.box.makeEmpty();
      if(/^(rod|fitting):/.test(key)){
        this.model.traverseVisible(node=>{
          const {rodId,fittingId}=node.userData;
          if(rodId&&key==='rod:'+rodId||fittingId&&key==='fitting:'+fittingId)box.expandByObject(node);
        });
      }else{
        const group=this.entries.get(groupId+':'+key)?.group;
        if(group?.visible)box.setFromObject(group);
      }
      line.visible=!box.isEmpty();
    }
  }
  pick(e,inspect=false){
    if(!this.adapter||this.slot==null&&!this.onPart&&!this.onSide&&!this.onFacade&&!this.onInspect)return;
    const rect=this.canvas.getBoundingClientRect();
    this.ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},this.renderCamera??this.camera);
    const hit=this.ray.intersectObject(this.model,true).find(({object,point})=>{
      if(this.studio?.inspection?.plane?.distanceToPoint(point)<0)return false;
      if(!object.isMesh)return false;
      for(let node=object;node;node=node.parent)if(!node.visible)return false;
      return true;
    });
    const item=this.adapter.items.find(it=>it.item_id===hit?.object.userData.itemId);
    if(inspect)return item?this.onInspect?.(item.item_id.slice(groupId.length+1),e):false;
    const info=hit?.object.userData;
    const picked=info?.rodId?'rod:'+info.rodId:info?.fittingId?'fitting:'+info.fittingId:item?.item_id.slice(groupId.length+1);
    if(this.sheetKeys&&!drawerKey(item))this.sheetKeys.modelPick(picked,e);
    if(this.onSide&&item){
      const side=/^(?:mezz-)?(left|right)$/.exec(item.item_id.slice(groupId.length+1));
      if(side){this.onSide(side[1]);return;}
    }
    if(this.magic&&hit?.object.userData.magicCorner){this.showDrawer(this.motion.requested?null:'magic');return;}
    if(this.onPart&&item){this.onPart(item.item_id.slice(groupId.length+1));return;}
    if(this.onFacade&&item){
      const key=item.item_id.slice(groupId.length+1);
      if((/^door-/.test(key)||/^drawer-\d+-\d+-face$/.test(key))&&item.blank_axis==='front'&&this.onFacade(key,e.shiftKey))return;
    }
    const key=hit?.object.userData.innerBasket?.key??drawerKey(item);
    if(!key&&item&&!info.rodId&&!info.fittingId&&this.onInspect?.(item.item_id.slice(groupId.length+1),e))return;
    if(key?.startsWith('basket-')||key?.startsWith('inner-basket-')){this.showDrawer(this.motion.requested===key?null:key);return;}
    if(!key)return;
    if(!item.item_id.endsWith('-face')&&!item.drawer_kit){this.sheetKeys?.modelPick(picked,e);return;}
    if(key==='cargo'||key==='hutch'){this.showDrawer(this.motion.requested===key?null:key);return;}
    const slot=Number(key.split('-')[0]);
    this.showDrawer(this.motion.requested===key?null:key);this.onPick(sectionOf(slot),levelOf(slot),bankColumn(slot),slot);
    this.sheetKeys?.modelPick(picked,e);
  }
  invalidate(){
    if(!this.root.hidden&&!this.frame)this.frame=requestAnimationFrame(t=>this.draw(t));
  }
  draw(time){
    this.frame=0;const owner=this.owner;if(!owner||owner.dead||this.root.hidden)return;
    if(time<this.nextPaint){this.invalidate();return;}
    const rect=this.canvas.getBoundingClientRect();
    if(rect.width<1||rect.height<1)return;
    // Reading every supersampled frame back from the GPU is expensive while
    // changing the cabinet. Reserve the high-resolution target for close inspection.
    const detailed=this.coupe||this.studio?.big;
    const compactKitchen=this.studio?.kitchen&&!detailed;
    const limit=detailed?1440:this.studio&&!compactKitchen?820:640;
    const scale=Math.min(Math.max(detailed?1.25:1,devicePixelRatio||1),detailed?2:1.4,limit/Math.max(rect.width,rect.height));
    const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));
    if(this.target.width!==w||this.target.height!==h||!this.image){this.canvas.width=w;this.canvas.height=h;this.target.setSize(w,h);this.pixels=new Uint8Array(w*h*4);this.image=this.ctx.createImageData(w,h);}
    const inspection=this.studio?.inspection??this.coupe?.ui?.cabinetPreview?.inspection;
    inspection?.restore();
    if(this.privateOverlay&&!this.privateOverlay.active())this.privateOverlay.dispose();
    const trial=this.privateOverlay;
    if(trial)trial.group.visible=!this.tour.active&&inspection?.mode!=='spread';
    const pose=trial?.group.visible&&trial.pose||this.motion;
    const moving=this.tour.active||pose!==this.motion?false:this.motion.step(time,owner.reducedMotion?.matches);
    pose.pose(this.entries,this.adapter.items);
    this.toggleFaces.textContent=this.facesHidden?'Показать фасады':'Скрыть фасады';
    this.toggleFaces.setAttribute('aria-pressed',String(Boolean(this.facesHidden)));
    for(const id of this.frontIds)this.entries.get(id).group.visible=!this.facesHidden;
    if(this.slidingKit)this.slidingKit.visible=this.coupe?this.coupe.mode==='doors'||!!pose.coupeTarget:!this.facesHidden&&(this.slot==null||!!this.motion.coupeTarget);
    inspection?.apply();
    if(this.sheetKeys)this.highlightSelection();
    if(this.onPart){
      const selected=this.entries.get(groupId+':'+this.selectedPart);
      this.outline.visible=Boolean(selected?.group.visible);
      if(selected)this.outline.box.setFromObject(selected.group);
    }
    const sideView=this.basket||this.rack||this.magic;
    let bounds=this.lifting||sideView||inspection?.mode==='spread'?this.bounds.clone().expandByObject(this.model):this.bounds;
    if(trial?.group.visible)bounds=bounds.clone().expandByObject(trial.group);
    // Include raised lids, extended drawers and the objects above a dresser.
    if(this.studio){
      if(bounds===this.bounds&&(this.motion.door||this.motion.extension))bounds=bounds.clone().expandByObject(this.model);
      const props=this.studio.decor?.root;
      if(props?.visible&&props.children.some(m=>m.userData.support==='top'))
        bounds=bounds.clone().expandByObject(props);
    }
    const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
    const aspect=w/h,tan=Math.tan(this.camera.fov*Math.PI/360);
    const distance=Math.max(size.y/.85,(size.x+size.z*.55)/(.81*aspect))/(2*tan)+size.z*.82;
    this.camera.aspect=aspect;
    const base=new THREE.Vector3(this.fromLeft?-.89:sideView ? .89:.35,this.lifting?-.22:sideView ? .59:.16,1).normalize();
    this.defaultYaw=Math.atan2(base.x,base.z);this.defaultPitch=Math.asin(base.y);
    const yaw=this.yaw??this.defaultYaw,pitch=this.yaw==null?this.defaultPitch:this.pitch;
    const dir=new THREE.Vector3().setFromSphericalCoords(1,Math.PI/2-pitch,yaw);
    const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),up=dir.clone().cross(right);
    const sizeAlong=axis=>Math.abs(axis.x)*size.x+Math.abs(axis.y)*size.y+Math.abs(axis.z)*size.z;
    const span=Math.max(sizeAlong(up),sizeAlong(right)/aspect);
    const fit=span/(1.76*tan)+sizeAlong(dir)/2;
    const range=this.yaw==null?distance:this.preset==='orbit'?Math.max(distance,fit):fit;
    center.addScaledVector(right,this.panX*range*2*tan*aspect).addScaledVector(up,this.panY*range*2*tan);
    this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();
    this.camera.position.copy(center).addScaledVector(dir,range);
    this.camera.lookAt(center);this.camera.updateMatrixWorld();
    // Keep the front elevation parallel even when zooming into a shelf.
    let camera=this.camera;
    this.panScale=1;
    if((this.coupe||this.studio)&&angles[this.preset]){
      camera=this.parallel??=new THREE.OrthographicCamera();
      const half=span/1.76;
      this.panScale=half/(range*tan);
      Object.assign(camera,{top:half,bottom:-half,left:-half*aspect,right:half*aspect,near:.01,far:40,zoom:this.zoom});
      camera.position.copy(this.camera.position);camera.quaternion.copy(this.camera.quaternion);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    this.renderCamera=camera;
    const renderer=owner.renderer,old=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled,dirty=renderer.shadowMap.needsUpdate;
    const clips=renderer.clippingPlanes;
    try{
      if(inspection?.plane)renderer.clippingPlanes=[inspection.plane];
      renderer.shadowMap.enabled=Boolean(detailed||this.studio&&!compactKitchen);
      if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
      renderer.setRenderTarget(this.target);renderer.render(this.scene,camera);
      renderer.readRenderTargetPixels(this.target,0,0,w,h,this.pixels);
      const stride=w*4;
      for(let y=0;y<h;y++)this.image.data.set(this.pixels.subarray((h-1-y)*stride,(h-y)*stride),y*stride);
      this.ctx.putImageData(this.image,0,0);this.tour.paint(camera);
    }catch{this.hide();return;}
    finally{renderer.clippingPlanes=clips;renderer.setRenderTarget(old);renderer.shadowMap.enabled=shadows;renderer.shadowMap.needsUpdate=dirty;}
    this.nextPaint=time+(moving?1000/30:0);
    if(moving)this.invalidate();
  }
  hide(){
    this.privateOverlay?.dispose();
    this.tour.stop();this.root.hidden=true;cancelAnimationFrame(this.frame);this.frame=0;this.nextPaint=0;this.motion.reset();
  }
  release(){
    (this.studio?.inspection??this.coupe?.ui?.cabinetPreview?.inspection)?.release();
    for(const line of this.keyLines??[]){line.geometry.dispose();line.material.dispose();}
    this.keyLines=[];
    this.hide();this.resetView();this.facesHidden=false;this.pointers.clear();this.dragged=false;
    for(const e of this.entries.values())this.factory.release(e.group);this.entries.clear();
    this.factory?.dispose();this.outline?.geometry.dispose();this.outline?.material.dispose();this.target?.dispose();
    this.coupe?.release();this.studio?.release();this.renderCamera=null;
    this.scene?.clear();this.owner=null;this.stamp=null;this.lastPreview=null;
  }
  dispose(){this.release();this.resize.disconnect();this.root.remove();}
}
