import * as THREE from './vendor/three.module.js';
import {InteriorScene} from './interior-scene.mjs';
import {sectionAccess} from './coupe-options.mjs';
import {coupeReport,mmLabel} from './coupe-access.mjs';
import {msCabinetPlan,msOpening,inserts} from './modus-ms161.mjs';
import {materialVisual} from './material-visuals.mjs';

// The fixed 10 mm Modus recipe is independent of the selected 18 mm drawer front.
// Pinned to the actual BYSPAN image in materials/user-textures.json. Its scan scale is approximate.
export const oakInsert={
  article:'376 WML (10мм)',thickness:10,
  visual:{texture_url:'/account/planner/materials/user-4bee8fc831ca27665cfabb04.jpg',texture_size_mm:[1345.8574,1000]}
};
const oak=()=>inserts.wood[1]===oakInsert.article&&inserts.wood[2]===oakInsert.thickness;
const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(text,run){
  const b=element('button',text);
  b.type='button';b.onclick=run;
  return b;
}
export function sample(material){
  const {url,color}=materialVisual(material);
  const tile=element('span');tile.className='coupe-sample';tile.setAttribute('aria-hidden','true');
  if(color)tile.style.backgroundColor=color;
  if(url){
    const img=element('img');img.alt='';img.onerror=()=>img.remove();img.src=url;tile.append(img);
  }else if(!color)tile.textContent='—';
  return tile;
}

// The sheet used for internal fronts is independent of the Modus panel recipe.
export function insertCard(ui){
  const card=element('fieldset');card.className='coupe-inserts';
  const s=ui.fields,r=s.coupeMS161;
  card.append(element('legend','Двери купе · Modus MS '+(r.profile??'161')));
  try{
    const plan=msCabinetPlan(s);
    for(const [i,leaf] of plan.leaves.entries()){
      const line=element('p','Створка '+(i+1)+' · '+leaf.pieces.map(b=>b.name).join(' / '));
      for(const kind of new Set(leaf.pieces.map(b=>b.kind).reverse())){
        const tile=kind==='wood'&&oak()?sample(oakInsert):sample({color:{glass:'#cadbdc',mirror:'#bbc4cd',board:'#f0f0ec'}[kind]});
        tile.dataset.insert=kind;line.prepend(tile);
      }
      card.append(line);
    }
  }catch(e){card.append(element('p',e.message));}
  const edit=button('Настроить двери и вставки',()=>{
    ui.coupePreview.choose('doors');
    ui.app.modus.open({...msOpening(s),modus_ms161:r},recipe=>{
      s.coupeMS161=recipe;ui.changed(true);ui.form.querySelector('[data-inserts]')?.focus({preventScroll:true});
    });
  });
  edit.dataset.inserts='';card.append(edit);ui.form.append(card);
}

export class CoupePreview{
  constructor(ui,visuals){
    this.ui=ui;this.live=ui.livePreview;this.visuals=visuals;
    this.bar=element('nav');this.bar.className='coupe-modes';this.bar.hidden=true;
    this.bar.setAttribute('aria-label','Вид шкафа-купе');
    for(const [id,title] of [['inside','Наполнение'],['doors','Двери'],['drawing','Чертёж']]){
      const b=button(title,()=>this.choose(id));b.dataset.coupeView=id;this.bar.append(b);
    }
    const p=this.live;
    this.enlarge=button('Развернуть',()=>ui.zoomDiagram(!ui.diagramExpanded));
    this.enlarge.dataset.expandCoupe='';this.bar.append(this.enlarge);
    visuals.prepend(this.bar);
    this.things=button('С вещами',()=>{
      this.wanted=!(this.decor?.loading||this.decor?.active);this.note.textContent='';this.refreshThings();
    });
    this.things.dataset.coupeThings='';
    this.things.title='Модели Tripo Studio для просмотра. Вещи не входят в заказ.';
    p.root.querySelector('.mf-preview-views').prepend(this.things);
    this.leaves=element('div');this.leaves.className='coupe-leaves';
    this.section=element('select');this.section.setAttribute('aria-label','Секция для доступа');
    this.section.onchange=()=>this.slide(true);
    this.shift=button('Сдвинуть двери',()=>this.slide(!this.sliding));
    this.shift.dataset.coupeSlide='';this.leaves.append(this.section,this.shift);
    this.note=element('small');this.note.className='coupe-note';this.note.setAttribute('role','status');
    this.sizes=element('p');this.sizes.className='coupe-size';
    this.info=element('small');this.info.className='coupe-info';
    p.root.insertBefore(this.leaves,p.canvas.nextSibling);
    p.root.append(this.note,this.sizes,this.info);
    this.enable(false);
  }
  enable(on){
    const p=this.live;
    if(p.owner)p.release();
    p.coupe=on?this:null;
    this.ui.dialog.toggleAttribute('data-coupe',on);
    this.bar.hidden=this.things.hidden=this.leaves.hidden=this.sizes.hidden=this.info.hidden=this.note.hidden=!on;
    this.context=null;this.mode='inside';this.sliding=false;this.wanted=true;this.note.textContent='';
    delete this.visuals.dataset.coupeMode;
    if(on)this.visuals.insertBefore(this.ui.railNotice,p.root);
    else this.ui.drawing.before(this.ui.railNotice);
  }
  expanded(on){
    this.enlarge.textContent=on?'Свернуть':'Развернуть';
    this.enlarge.setAttribute('aria-expanded',String(on));
  }
  choose(mode){
    const p=this.live;
    if(this.mode!==mode&&mode!=='doors'){
      this.sliding=false;p.motion.reset();p.motion.show('questionnaire-preview');
      p.updateTravel();
    }
    this.mode=mode;this.visuals.dataset.coupeMode=mode;
    for(const b of this.bar.querySelectorAll('[data-coupe-view]'))
      b.setAttribute('aria-pressed',String(b.dataset.coupeView===mode));
    this.leaves.hidden=mode!=='doors';this.updateSlide();
    p.canvas.setAttribute('aria-label',mode==='doors'?'Шкаф-купе с раздвижными дверями':'Наполнение шкафа-купе в 3D');
    p.invalidate();
  }
  updateSlide(){
    this.shift.textContent=this.sliding?'Закрыть двери':'Сдвинуть двери';
    this.shift.setAttribute('aria-pressed',String(this.sliding));
  }
  slide(open){
    const p=this.live,m=p.motion;
    this.sliding=open;
    p.select.value='';
    if(open){
      const i=this.section.selectedIndex,row=this.access[i];
      // The motion controller retracts any extended drawer before moving either track.
      m.coupeTarget={...row,key:'section-'+i,contacts:[]};
      m.requested=m.coupeTarget.key;m.limit=0;
      const clear=Math.max(0,Math.min(row.hi,row.right+1.5)-Math.max(row.lo,row.left-1.5));
      const label=clear?'Доступ к секции '+(i+1)+' · '+mmLabel(clear):'Ограничители не позволяют открыть секцию.';
      p.travelNotice.textContent=label;p.travelNotice.hidden=false;
      p.drawerButton.textContent='Выдвинуть ящик';
    }else{
      m.requested=null;p.updateTravel();
    }
    this.updateSlide();p.invalidate();
  }
  drawer(key){
    this.sliding=false;
    if(key){
      const drawer=this.drawers.find(row=>row.key===key);
      if(drawer)this.section.selectedIndex=drawer.section;
      this.choose('doors');
    }else this.updateSlide();
  }
  sync(built,changed){
    const p=this.live,ui=this.ui;
    if(!this.decor)this.initScene();
    if(changed){
      this.sliding=false;
      this.access=sectionAccess(built.spec);
      const old=this.section.selectedIndex;
      this.section.replaceChildren(...this.access.map((_,i)=>new Option('Секция '+(i+1),String(i))));
      if(old>=0&&old<this.access.length)this.section.selectedIndex=old;
      const drawers=this.drawers=coupeReport(built.spec,built.items,built.fittings).filter(row=>row.slot!=null);
      p.select.replaceChildren(new Option('Выберите ящик',''),...drawers.map(r=>new Option(r.label,r.key)));
      p.select.dataset.bank='coupe';
      p.select.hidden=p.drawerButton.hidden=!drawers.length;
      this.frameLight();this.textureInserts();this.decor.view.adapter.items=p.adapter.items;
      this.refreshThings();
    }
    p.toggleFaces.hidden=true;
    this.sizes.textContent=ui.dimensions.textContent;
    this.info.textContent=built.drawerIssues?.[0]||built.rodIssues?.[0]||
      [built.spec.sections+' секц.',built.spec.sectionShelves.reduce((a,b)=>a+b,0)+' полок',
        'плита '+built.spec.thickness+' мм'].join(' · ');
    const context=ui.step+(ui.step===0||ui.step===3?'/'+ui.view:'');
    if(this.context!==context){
      this.context=context;
      const technical=ui.step===1||ui.step===0&&ui.view!=='body'||ui.view==='upper-fronts';
      this.choose(ui.step===3&&ui.view==='fronts'?'doors':technical?'drawing':'inside');
    }else this.choose(this.mode);
  }
  initScene(){
    const p=this.live;
    p.scene.background.set('#f5f3ee');p.scene.environmentIntensity=.58;
    const sun=p.sun;sun.color.set('#fffaf3');sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00006;sun.shadow.normalBias=.0006;
    sun.shadow.intensity=.52;sun.shadow.radius=4;
    this.floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.ShadowMaterial({opacity:.34}));
    this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;
    p.scene.add(sun.target,this.floor);
    // Spatial probes use only the edited cabinet, never the room behind the dialog.
    const view={scene:p.scene,entries:p.entries,mode:'3d',renderer:{shadowMap:{}},invalidate:()=>p.invalidate(),
      adapter:{room:{width:20000,height:12000,depth:20000},items:[],status:message=>{
        if(this.decor?.active)return;
        this.note.textContent=message.startsWith('Нет ')?'Добавьте полки или штангу, чтобы разместить вещи.':message;
        if(!message.startsWith('Нет '))this.wanted=false;
        this.indicator();
      }},onInteriorChange:()=>this.indicator()};
    this.decor=new InteriorScene(view);this.decor.pack=p.owner.interior?.pack;
  }
  textureInserts(){
    const kit=this.live.slidingKit;
    if(!kit||!oak()||!kit.children.some(m=>m.userData.modus?.kind==='wood'))return;
    if(!this.oakMap){
      const {url,size}=materialVisual(oakInsert);
      const map=new THREE.TextureLoader().load(url,()=>{
        if(this.oakMap===map){this.textureInserts();this.live.invalidate();}
      },undefined,()=>{}); // Keep the existing warm fallback colour on failure.
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.repeat.set(1000/size[0],1000/size[1]);
      map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      this.oakMap=map;
    }
    if(!this.oakMap.image)return;
    for(const piece of kit.children){
      if(piece.userData.modus?.kind!=='wood'||piece.material.map===this.oakMap)continue;
      piece.material.map=this.oakMap;piece.material.color.set('#ffffff');piece.material.needsUpdate=true;
    }
  }
  frameLight(){
    const p=this.live,sun=p.sun,centre=p.bounds.getCenter(new THREE.Vector3());
    const half=p.bounds.getSize(new THREE.Vector3()).length()*.6;
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(new THREE.Vector3(-1.9,2.7,4.2),half);
    Object.assign(sun.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:.01,far:half*10});
    sun.shadow.camera.updateProjectionMatrix();this.floor.position.y=p.bounds.min.y-.001;
  }
  indicator(){
    const layer=this.decor;if(!layer)return;
    layer.visibility();
    // Thin metal hooks are incomplete on some of the compact Tripo meshes.
    // The top of each garment is registered 18 mm above its rail centre.
    for(const mesh of layer.root.children){
      if(mesh.userData.support!=='rail'||mesh.children.length)continue;
      if(!this.hook){
        const path=new THREE.CatmullRomCurve3([[-19,0],[-13,14],[0,18],[15,11],[17,-10],[0,-39],[0,-115]]
          .map(([z,y])=>new THREE.Vector3(0,y*.001,z*.001)));
        this.hook=new THREE.TubeGeometry(path,24,.0023,6,false);
        this.steel=new THREE.MeshStandardMaterial({color:'#817869',metalness:.48,roughness:.36});
      }
      const hook=new THREE.Mesh(this.hook,this.steel);
      hook.position.y=1-.018/mesh.scale.y;
      hook.scale.set(1,1,1).divide(mesh.scale);mesh.add(hook);
    }
    const count=layer.root.children.length;
    this.things.textContent=layer.loading?'Загрузка вещей…':'С вещами';
    this.things.setAttribute('aria-pressed',String(Boolean(layer.active&&count||layer.loading)));
    if(layer.loading||count)this.note.textContent='';
    else if(layer.active)this.note.textContent='Добавьте полки или штангу, чтобы разместить вещи.';
  }
  refreshThings(){
    const layer=this.decor;
    if(!this.wanted){layer.reset();this.note.textContent='';return;}
    if(layer.active){layer.sync();this.indicator();}
    else if(!layer.loading)layer.toggle();
  }
  release(){
    this.decor?.dispose();this.decor=null;
    this.floor?.geometry.dispose();this.floor?.material.dispose();this.floor=null;
    this.oakMap?.dispose();this.oakMap=null;
    this.hook?.dispose();this.steel?.dispose();this.hook=this.steel=null;
    this.live.sun?.shadow.dispose();this.live.sun=null;
  }
}
