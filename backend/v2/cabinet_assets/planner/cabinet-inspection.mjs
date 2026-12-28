import * as THREE from './vendor/three.module.js';
import {lightPlacement} from './wardrobe-lira-native.mjs';

// No photometric data are present in the catalogue. This is a colour and
// direction preview. Only a few real-time sources are used on slower devices.
const beamColors={kit:'#fff1d9',warm:'#ffbf7e',cool:'#d2e8ff',k2700:'#ffad66',k3000:'#ffb46b',k4000:'#ffd1a3',k5000:'#ffe4ce',k6500:'#fffefa'};
// Guide arrows follow the milled strip and face normal. They indicate
// direction only. Neither throw nor brightness is fixture photometry.
export function lightGuide(it,cut,mode){
 if(!beamColors[mode])return;
 const {x,y,z,vertical,back,span,sign}=lightPlacement(it,cut);
 const normal=new THREE.Vector3(vertical?sign:0,back||vertical?0:sign,back?sign:0);
 const along=new THREE.Vector3(vertical?0:1,vertical?1:0,0);
 const points=[],count=Math.max(1,Math.min(16,Math.round(span/160)));
 for(let i=0;i<count;i++){
  const start=new THREE.Vector3(x,y,z).addScaledVector(along,span*(i+.5)/count).multiplyScalar(.001).addScaledVector(normal,.01);
  const tip=start.clone().addScaledVector(normal,.105);
  points.push(start,tip);
  for(const s of [-1,1])points.push(tip,tip.clone().addScaledVector(normal,-.025).addScaledVector(along,.011*s));
 }
 const style=new THREE.LineBasicMaterial({color:beamColors[mode],transparent:true,opacity:.94,depthWrite:false,toneMapped:false});
 const arrows=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),style);
 arrows.userData.visualOnly=true;arrows.raycast=()=>{};return arrows;
}
export function lightBeam(it,cut,mode){
 if(!beamColors[mode])return;
 const {x,y,z,vertical,back,span,sign}=lightPlacement(it,cut);
 const normal=new THREE.Vector3(vertical?sign:0,back||vertical?0:sign,back?sign:0);
 const lamp=new THREE.SpotLight(beamColors[mode],.18,.85,1.22,.82,1);
 lamp.position.set(x+(vertical?0:span/2),y+(vertical?span/2:0),z).multiplyScalar(.001).addScaledVector(normal,.009);
 lamp.target.position.copy(lamp.position).addScaledVector(normal,.45);
 lamp.userData.visualOnly=lamp.target.userData.visualOnly=true;
 return lamp;
}

// These transformations belong only to the questionnaire's private scene.
// The workshop items, cabinet placement and stored materials are never changed.
export const angles={
 front:[0,0],back:[Math.PI,0],left:[-Math.PI/2,0],right:[Math.PI/2,0],side:[Math.PI/2,0],
 top:[0,Math.PI/2-.0001],bottom:[0,-Math.PI/2+.0001]
};
const titles={front:'Фасады',back:'Задние стенки',drawer:'Шуфляды',shelf:'Полки',divider:'Перегородки',
 fixing:'Крепёж',hardware:'Фурнитура',feet:'Опоры',plinth:'Цоколи',light:'Подсветка',body:'Корпус',dimensions:'Размеры'};
export function boardLayer(it){
 const key=it.item_id.split(':').at(-1);
 if(/plinth/.test(key)||it.blank_plinth_run)return 'plinth';
 if(/^drawer-|^spacer-/.test(key)||it.drawer_kit)return 'drawer';
 if(/divider|partition|^split-/.test(key))return 'divider';
 if(it.blank_shelf||key.includes('shelf-'))return 'shelf';
 if(/^back($|-)|^mezz-back/.test(key))return 'back';
 if(it.blank_axis==='front'||/^(?:mezz-)?door-/.test(key))return 'front';
 return 'body';
}
export function attachedLayer(data){
 const role=data.role||'';
 if(data.wardrobeLight||data.lightingSide||role==='led'||role==='lightProfile'||role==='lightAluminium')return 'light';
 if(role==='regulator'||/foot$/i.test(role)||data.geometryKey?.startsWith('plinth-foot:'))return 'feet';
 if(data.joint||data.shelfSupport||role==='shelfSupport'||/^(screw|dowel|bolt|confirmat)/i.test(role))return 'fixing';
 if(data.fittingId||data.rodId||data.article||data.hingePart||data.hingeComponent||data.drawerMetal||
   /^(hinge|handle|railSteel|slideSteel|pushPlastic|drawerMetal|pull-)/.test(role))return 'hardware';
 return null;
}
export function sectionPlane(bounds,axis,offset,flip=false){
 const n=new THREE.Vector3();n[axis]=flip?1:-1;
 const pos=THREE.MathUtils.clamp(bounds.min[axis]+offset/1000,bounds.min[axis],bounds.max[axis]);
 return new THREE.Plane(n,flip?-pos:pos);
}
const e=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(e('button',text),{type:'button',onclick});
const list=(parent,label,options,run)=>{
 const field=e('label',label),sel=e('select');
 for(const [key,name] of Object.entries(options))sel.add(new Option(name,key));
 sel.onchange=()=>run(sel.value);field.append(sel);parent.append(field);return sel;
};
const check=(box,label,run)=>{
 const field=e('label'),input=e('input');input.type='checkbox';
 input.onchange=()=>run(input.checked);field.append(input,document.createTextNode(label));box.append(field);return input;
};

export class CabinetInspection{
 constructor(stage){
  this.stage=stage;this.p=stage.live;
  this.hidden=new Set();this.suppressed=new Set();this.undo=[];this.materials=new Map();
  this.mode='normal';this.axis='x';this.offset=null;
  const panel=this.panel=e('div'),opener=this.opener=button('Виды и состав',()=>{
   if(panel.matches(':popover-open'))panel.hidePopover();
   else{
    this.refresh();
    panel.showPopover();
    const r=opener.getBoundingClientRect(),b=panel.getBoundingClientRect();
    panel.style.left=Math.max(6,Math.min(innerWidth-b.width-6,r.right-b.width))+'px';
    panel.style.top=Math.max(6,Math.min(innerHeight-b.height-6,r.bottom+6))+'px';
   }
  });
  opener.setAttribute('aria-haspopup','dialog');opener.dataset.cabinetInspection='';
  panel.className='mf-inspection';panel.popover='auto';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Виды и состав');
  panel.ontoggle=event=>opener.setAttribute('aria-expanded',String(event.newState==='open'));
  const close=button('Закрыть',()=>panel.hidePopover());
  if(typeof panel.showPopover!=='function'){opener.hidden=true;}
  else{stage.bar.append(opener);stage.visuals.append(panel);}
  const title=e('div');title.append(e('strong','Виды и состав'),close);panel.append(title);
  this.angle=list(panel,'Ракурс',{auto:'3D',front:'Спереди',back:'Сзади',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу'},key=>{
   this.useModel();this.p.resetView(key);
  });
  this.effect=list(panel,'Вид',{normal:'Обычный',ghost:'Прозрачный корпус',cut:'Разрез',spread:'Разнесённый вид'},value=>{
   this.mode=value;this.useModel();this.refresh();
  });
  this.beams=[];
  this.beamMaterials=new Map();
  this.beam=list(panel,'Свет в 3D',{normal:'Обычный вид',off:'Выключить ленты',kit:'Включить · нейтральный',
   warm:'Пример · тёплый',cool:'Пример · холодный',k2700:'Пример · 2700 К',k3000:'Пример · 3000 К',
   k4000:'Пример · 4000 К',k5000:'Пример · 5000 К',k6500:'Пример · 6500 К'},()=>this.useModel());
  this.beamGuides=check(panel,'Показать направление светового потока',()=>{
   if(this.beamGuides.checked&&!beamColors[this.beam.value])this.beam.value='kit';
   this.useModel();
  });
  panel.append(e('small','Цвет и поток условны. Включаются до четырёх источников, светятся все выбранные ленты. Комплектация по прежним артикулам.'));
  const controls=this.cut=e('div');controls.className='mf-cut-controls';panel.append(controls);
  this.direction=list(controls,'Отсчёт',{x:'Слева',y:'От низа',z:'Сзади'},axis=>{
   this.axis=axis;this.offset=null;this.refresh();this.useModel();
  });
  const label=e('label','Сечение, мм'),input=this.number=e('input'),slider=this.slider=e('input');
  input.type='number';slider.type='range';slider.setAttribute('aria-label','Положение сечения');
  for(const node of [input,slider]){node.min='0';node.step='1';}
  const move=value=>{
    if(!Number.isFinite(value))return;
    this.offset=THREE.MathUtils.clamp(Math.round(value),0,Number(input.max));this.refresh();this.useModel();
  };
  input.onchange=()=>move(input.valueAsNumber);slider.oninput=()=>move(slider.valueAsNumber);
  label.append(input);controls.append(label,slider);
  this.reverse=check(controls,'Оставить другую сторону',()=>this.useModel());
  const spread=this.spread=e('label','Разнести, %');this.separate=e('input');
  Object.assign(this.separate,{type:'range',min:'5',max:'85',value:'28'});
  this.separate.oninput=()=>this.useModel();spread.append(this.separate);panel.append(spread);
  this.fields=new Map();
  const options=e('div');options.className='mf-inspection-layers';panel.append(e('strong','Показывать на чертеже и в 3D'),options);
  for(const [key,title] of Object.entries(titles)){
    const c=check(options,title,on=>{
     if(key==='front')this.p.facesHidden=!on;
     if(on)this.hidden.delete(key);else this.hidden.add(key);
     this.stage.visuals.toggleAttribute('data-no-measures',this.hidden.has('dimensions'));
     this.stage.ui?.refreshDrawingLayers?.();
     if(key!=='dimensions')this.p.invalidate();
    });
    this.fields.set(key,c);
  }
  panel.append(e('small','Размеры отключаются на чертеже. Изменения вида действуют только в просмотре этого изделия.'),
   button('Показать всё и сбросить вид',()=>{this.reset();this.p.resetView();}));
  this.refresh();
 }
 useModel(){
  this.p.tour?.stop();
  if(this.stage.mode==='drawing')this.stage.choose('both');
  this.p.invalidate();
 }
 refresh(){
  this.cut.hidden=this.mode!=='cut';this.spread.hidden=this.mode!=='spread';
  this.effect.value=this.mode;this.direction.value=this.axis;
  this.angle.value=this.p.preset==='side'?'right':angles[this.p.preset]?this.p.preset:'auto';
  const size=this.p.bounds?.getSize(new THREE.Vector3());
  const max=Math.max(1,Math.floor((size?.[this.axis]||1)*1000+.0001));
  if(size)this.offset=Math.min(this.offset??Math.round(max/2),max);
  for(const field of [this.number,this.slider]){field.max=String(max);field.value=String(this.offset??0);}
  for(const [key,c] of this.fields)c.checked=key==='front'?!this.p.facesHidden:!this.hidden.has(key);
 }
 restore(){
  for(const fn of this.undo.splice(0).reverse())fn();
  for(const light of this.beams??[]){light.removeFromParent();light.target.removeFromParent();light.dispose();}
  if(this.beams)this.beams.length=0;
  this.plane=null;
 }
 clearMaterials(){
  for(const mat of this.materials.values())mat.dispose();
  this.materials.clear();
 }
 reset(){
  this.restore();this.clearMaterials();
  this.beam.value='normal';
  this.beamGuides.checked=false;
  for(const mat of this.beamMaterials.values())mat.dispose();
  this.beamMaterials.clear();
  this.mode='normal';this.axis='x';this.reverse.checked=false;this.p.facesHidden=false;
  this.separate.value='28';this.hidden.clear();this.suppressed.clear();this.only=null;this.onlyGroup=null;
  this.stage.ui?.resetDrawingLayers?.();
  this.stage.visuals.removeAttribute('data-no-measures');this.refresh();this.offset=null;
  this.p.invalidate();
 }
 release(){
  if(this.panel.isConnected&&this.panel.matches(':popover-open'))this.panel.hidePopover();
  this.reset();
 }
 ghost(m){
  if(!this.materials.has(m)){
   const mat=m.clone();mat.transparent=true;mat.depthWrite=false;mat.opacity=Math.min(m.opacity,.2);
   this.materials.set(m,mat);
  }
  return this.materials.get(m);
 }
 apply(){
  const p=this.p;
  this.restore();
  if(this.mode!=='ghost'||this.stamp!==p.stamp)this.clearMaterials();
  this.stamp=p.stamp;
  const beam=this.beam?.value??'normal';
  const showLight=beam!=='normal'&&!this.hidden.has('light');
  if(!showLight&&this.mode==='normal'&&!this.hidden.size&&!this.suppressed.size&&!this.only&&!this.onlyGroup)return;
  const soloHardware=this.only&&/^(rod|fitting):/.test(this.only);
  const center=p.bounds.getCenter(new THREE.Vector3());
  if(this.mode==='cut'){
   const max=p.bounds.getSize(new THREE.Vector3())[this.axis]*1000;
   this.plane=sectionPlane(p.bounds,this.axis,this.offset??max/2,this.reverse.checked);
  }
  const hide=obj=>{if(obj.visible){this.undo.push(()=>{obj.visible=true;});obj.visible=false;}};
  for(const it of p.adapter.items){
   const group=p.entries.get(it.item_id)?.group;
   if(!group?.visible)continue;
   const layer=boardLayer(it),key=it.item_id.slice(it.item_id.indexOf(':')+1);
   if(this.hidden.has(layer)||this.suppressed.has(key)||this.only&&!soloHardware&&key!==this.only||
      this.onlyGroup&&!this.onlyGroup.has(key)){hide(group);continue;}
   if(this.mode==='spread'){
    const original=group.position.clone();
    this.undo.push(()=>group.position.copy(original));
    const offset=new THREE.Vector3(it.x*.001,(it.elevation_mm+it.height/2)*.001,it.z*.001).sub(center);
    group.position.addScaledVector(offset,Number(this.separate.value)/100);
   }
   const translucent=this.mode==='ghost'&&['body','back','front'].includes(layer);
   if(showLight&&!soloHardware&&it.blank_machining?.some(c=>c.lightSystem)){
    group.traverse(node=>{
     if(!node.isMesh||!node.userData.wardrobeLight||!['led','liraScreen'].includes(node.userData.role))return;
     const original=node.material,key=original.uuid+'/'+beam;
     if(!this.beamMaterials.has(key)){
      const mat=original.clone();
      mat.color.set(beamColors[beam]??'#b4b6b8');mat.emissive?.set(beamColors[beam]??'#000000');
      mat.emissiveIntensity=beam==='off'?0:1.35;
      this.beamMaterials.set(key,mat);
     }
     node.material=this.beamMaterials.get(key);this.undo.push(()=>{node.material=original;});
    });
    for(const cut of it.blank_machining){
     if(!cut.lightSystem||beam==='off')continue;
     if(this.beamGuides?.checked){
      const guide=lightGuide(it,cut,beam);
      if(guide){
       group.add(guide);
       this.undo.push(()=>{guide.removeFromParent();guide.geometry.dispose();guide.material.dispose();});
      }
     }
     if(this.beams.length>=4)continue;
     const lamp=lightBeam(it,cut,beam);
     if(lamp){group.add(lamp,lamp.target);this.beams.push(lamp);}
    }
   }
   if(translucent||this.hidden.size||this.suppressed.size||soloHardware)group.traverse(node=>{
    if(!node.isMesh)return;
    const type=attachedLayer(node.userData);
    const data=node.userData,equipment=data.rodId?'rod:'+data.rodId:data.fittingId?'fitting:'+data.fittingId:null;
    if(soloHardware&&this.only!==equipment||equipment&&this.suppressed.has(equipment)){hide(node);return;}
    if(type&&this.hidden.has(type))hide(node);
    if(!type&&translucent){
     const old=node.material,shadow=node.castShadow;
     this.undo.push(()=>{node.material=old;node.castShadow=shadow;});
     node.material=Array.isArray(old)?old.map(m=>this.ghost(m)):this.ghost(old);node.castShadow=false;
    }
   });
  }
 }
}
