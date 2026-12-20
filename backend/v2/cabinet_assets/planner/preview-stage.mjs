import * as THREE from './vendor/three.module.js';
import {InteriorScene} from './interior-scene.mjs';
// Share the decoded vertex data while the same WebGL scene is alive.
// Meshes, materials, transforms and abort controllers stay local to each preview.
const loadedPacks=new WeakMap();
const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(text,run){
  const b=element('button',text);
  b.type='button';b.onclick=run;
  return b;
}

// Visuals live in a separate scene. The planner, the parts list and the saved
// project only see panels and hardware produced by buildCarcass.
export class PreviewStage{
  constructor(live){
    this.live=live;
    this.things=button('С вещами',()=>{
      this.wanted=!(this.decor?.loading||this.decor?.active);
      this.note.textContent='';this.refreshThings();
    });
    this.things.title='Модели Tripo Studio для просмотра. Предметы не входят в заказ.';
    this.note=element('small');this.note.className='coupe-note';this.note.setAttribute('role','status');
    this.sizes=element('p');this.sizes.className='coupe-size';
    this.info=element('small');this.info.className='coupe-info';
    this.emptyText='Добавьте полки или штангу, чтобы разместить вещи.';
    this.propText='С вещами';
  }
  // A single canvas serves the sliding and hinged questionnaires. Keep only the
  // active preview's captions and buttons in the DOM, including for screen readers.
  mount(on){
    const root=this.live.root;
    if(on){
      root.querySelector('.mf-preview-views').prepend(this.things);
      root.append(this.note,this.sizes,this.info);
      this.things.hidden=false;
    }else{
      for(const node of [this.things,this.note,this.sizes,this.info])node.remove();
    }
  }
  initScene(){
    const p=this.live;
    p.scene.background.set('#f5f3ee');p.scene.environmentIntensity=.58;
    const sun=p.sun;sun.color.set('#fffaf3');sun.castShadow=true;
    const mapSize=p.coupe?1024:512;sun.shadow.mapSize.set(mapSize,mapSize);sun.shadow.bias=-.00006;sun.shadow.normalBias=.0006;
    sun.shadow.intensity=.52;sun.shadow.radius=4;
    this.floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.ShadowMaterial({opacity:.34}));
    this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;
    p.scene.add(sun.target,this.floor);
    // Spatial probes use only the edited cabinet, never the room behind the dialog.
    const view={questionnaire:true,scene:p.scene,entries:p.entries,mode:'3d',renderer:{shadowMap:{}},invalidate:()=>p.invalidate(),
      adapter:{room:{width:20000,height:12000,depth:20000},items:[],status:message=>{
        if(this.decor?.active)return;
        this.note.textContent=message.startsWith('Нет ')?this.emptyText:message;
        if(!message.startsWith('Нет '))this.wanted=false;
        this.indicator();
      }},onInteriorChange:()=>this.indicator()};
    this.decor=new InteriorScene(view);this.decor.pack=p.owner.interior?.pack??loadedPacks.get(p.owner);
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
    if(layer.pack&&this.live.owner)loadedPacks.set(this.live.owner,layer.pack);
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
    if(this.propCount)this.propCount.textContent=count?'Декор · '+count+' шт.':'';
    this.things.textContent=layer.loading?'Загрузка…':this.propText;
    this.things.setAttribute('aria-pressed',String(Boolean(layer.active&&count||layer.loading)));
    if(layer.loading||count)this.note.textContent='';
    else if(layer.active)this.note.textContent=this.emptyText;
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
    this.hook?.dispose();this.steel?.dispose();this.hook=this.steel=null;
    this.live.sun?.shadow.dispose();this.live.sun=null;
  }
}
