import * as THREE from './vendor/three.module.js';
import {arrangeInterior} from './interior-layout.mjs';
import {surveyInterior} from './interior-survey.mjs';
import {PROPS} from './interior-catalog.mjs';
import {loadInterior,interiorGeometry} from './interior-models.mjs';

// Outside the pick roots, parts tree, pricing, saved history and BAZIS payload.
export class InteriorScene {
  constructor(view){
    this.view=view;this.active=false;this.loading=false;this.stamp=0;
    this.root=new THREE.Group();this.root.name='Декор интерьера';this.root.userData.visualOnly=true;
    this.geometry=new Map();this.material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.72});
    view.scene.add(this.root);
  }
  notify(){this.view.onInteriorChange?.();this.view.renderer.shadowMap.needsUpdate=true;this.view.invalidate();}
  reset(){
    this.stamp++;this.active=false;this.loading=false;this.key=null;
    this.controller?.abort();this.controller=null;this.root.clear();this.root.visible=false;this.notify();
  }
  async toggle(){
    if(this.active||this.loading){this.reset();return;}
    const v=this.view,status=txt=>v.adapter.status(txt);
    if(!v.adapter.items.length){status('Добавьте кухню, шкаф, комод или стол.');return;}
    const stamp=++this.stamp;
    this.loading=true;this.notify();
    try{
      if(!this.pack){
        if(!arrangeInterior(surveyInterior(v)).length){
          status('Нет свободного места для декора. Проверьте столешницу, полки или штангу.');return;
        }
        this.controller=new AbortController();
        const pack=await loadInterior(this.controller.signal);
        if(stamp!==this.stamp)return;
        this.pack=pack;
      }
      if(stamp!==this.stamp||v.dead)return;
      this.active=true;this.sync();
      if(!this.root.children.length){
        this.reset();status('Нет подходящих свободных мест. Проверьте столешницу, полки или штангу.');return;
      }
      const inside=this.root.children.every(m=>['rack','shelf','glass','rail'].includes(m.userData.support));
      const selected=v.adapter.selected?.assistant_carcass;
      const coupe=selected?.spec?.coupeMS161&&v.mode==='3d'&&
        this.root.children.some(m=>m.userData.owner?.startsWith(selected.group_id+':'));
      const hint=coupe&&v.wardrobeMotion?.open&&v.wardrobeMotion.id===selected.group_id?''
        :coupe?'Нажмите «Показать наполнение», чтобы увидеть вещи в шкафу-купе. '
        :inside?'Откройте фасады, чтобы увидеть наполнение. ':'';
      status('Добавлено предметов — '+this.root.children.length+'. '+hint+'Стоимость и деталировка сохранены.');
    }catch(e){
      if(stamp===this.stamp){this.reset();status('Не удалось загрузить декор. Проверьте подключение и повторите.');}
    }finally{
      if(stamp===this.stamp){this.loading=false;this.controller=null;this.notify();}
    }
  }
  sync(){
    if(!this.active)return;
    let plan;
    try{plan=arrangeInterior(surveyInterior(this.view));}
    catch{
      // A partially edited cabinet must not block scene updates, save or undo.
      this.reset();this.view.adapter.status('Расстановка приостановлена. Проверьте размеры и наполнение мебели.');return;
    }
    const key=JSON.stringify(plan);
    if(key===this.key)return;
    this.key=key;this.root.clear();
    for(const item of plan){
      if(!this.geometry.has(item.id))this.geometry.set(item.id,interiorGeometry(this.pack.get(item.id)));
      const m=new THREE.Mesh(this.geometry.get(item.id),this.material);
      m.name=PROPS[item.id].label;m.userData={visualOnly:true,interiorModel:item.id,support:item.support,owner:item.owner};
      m.scale.set(item.w*.001,item.h*.001,item.d*.001);
      m.rotation.y=-item.angle*Math.PI/180;m.position.set(item.x*.001,item.y*.001,item.z*.001);
      m.castShadow=true;m.receiveShadow=true;this.root.add(m);
    }
    this.notify();
  }
  visibility(){
    const v=this.view;
    const show=this.active&&v.mode==='3d'&&!v.xrayEnabled&&!v.preview&&!v.previewItems&&!v.equipmentPreview;
    if(this.root.visible!==show){this.root.visible=show;v.renderer.shadowMap.needsUpdate=true;}
  }
  dispose(){
    this.reset();this.root.removeFromParent();this.material.dispose();
    for(const g of this.geometry.values())g.dispose();
    this.geometry.clear();this.pack=null;
  }
}
