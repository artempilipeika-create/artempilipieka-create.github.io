import {cabinetId,heightTargets,matchCabinetHeight} from './cabinet-actions.mjs';
import {accessControl} from './room-access.mjs';
import {coverControls} from './wardrobe-common-cover.mjs';
import {installationMenu} from './installation-controls.mjs';
import {kitchenGroup,heights} from './furniture-core.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {isLoftFront} from './kitchen-loft-hardware.mjs';
import {liftSketch} from './opening-envelope.mjs';
import {liftPathDialog} from './lift-path.mjs';
import {swingSketch} from './swing-view.mjs';
import {straightModel,strokeName,strokeMessage} from './pullout-view.mjs';
import {slidingNotice} from './coupe-travel.mjs';
import {JointOpening} from './joint-opening-ui.mjs';
import {isVento} from './vento-preview.mjs';
import {leafKey,maxOpening,slidingKey,viewingDoor,viewingDoorLabel,angleLimit} from './wardrobe-clearance.mjs';
import {drawerFacadeKey} from './wardrobe-door-layout.mjs';
import {sectionOf,levelOf,isRightBank,splitAt} from './wardrobe-layout.mjs';

const node=(tag,text)=>Object.assign(document.createElement(tag),text?{textContent:text}:{});
function button(label,action){const b=node('button',label);b.type='button';b.className='secondary';b.onclick=action;return b;}
function countLabel(n){return n+' '+(n%10===1&&n%100!==11?'шкаф':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'шкафа':'шкафов');}

function selectOptions(select,rows,value){
 const stamp=JSON.stringify(rows);
 if(stamp!==select.dataset.options){
  select.replaceChildren(...rows.map(([id,text])=>new Option(text,id)));
  select.dataset.options=stamp;
 }
 if(value!=null)select.value=value;
}

import {contactAdvice} from './wardrobe-clearance.mjs';
export {contactAdvice};
export class OpeningControls{
 constructor(app){
  this.root=node('section');this.root.id='wardrobe-opening';this.root.hidden=true;
  this.root.setAttribute('aria-label','Открывание шкафа');
  const label=(text,id,el)=>{
   const row=node('label',text);row.htmlFor=id;el.id=id;row.append(el);this.root.append(row);return row;
  };
  this.leaf=node('select');this.leafRow=label('Дверь','wardrobe-opening-leaf',this.leaf);
  this.leaf.onchange=()=>app.scene.selectWardrobeDoor(this.leaf.value);
  this.range=node('input');this.range.type='range';this.range.min=0;this.range.max=maxOpening;this.range.step=.1;
  this.angleRow=label('Угол открывания','wardrobe-opening-angle',this.range);
  this.angle=node('output');this.angle.setAttribute('for',this.range.id);this.angleRow.append(this.angle);
  this.range.oninput=()=>app.scene.setWardrobeAngle(this.range.valueAsNumber);
  this.precise=node('div');this.precise.className='mf-manual-angle';
  this.degrees=node('input');Object.assign(this.degrees,{type:'number',min:0,max:maxOpening,step:.1,required:true});
  this.degrees.setAttribute('aria-label','Точный угол выбранной двери, °');
  this.degrees.title='Введите угол в градусах и нажмите Enter';
  this.degrees.onchange=()=>{
   if(this.degrees.reportValidity())app.scene.setWardrobeAngle(this.degrees.valueAsNumber);
   this.degrees.value=this.range.value;
  };
  this.degrees.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();this.degrees.blur();}
   if(e.key==='Escape'){e.stopPropagation();this.degrees.value=this.range.value;this.degrees.blur();}
  };
  const pose=(name,angle,title)=>{
   const b=button(name,()=>app.scene.setWardrobeAngle(angle??Number(this.range.max)));
   b.title=title;b.setAttribute('aria-label',title);return b;
  };
  this.precise.append(this.degrees,pose('0°',0,'Закрыть выбранную дверь'),pose('45°',45,'Открыть выбранную дверь на 45°'),
    pose('Макс.',null,'Открыть выбранную дверь до допустимого угла'));
  this.root.append(this.precise);
  this.down=button('Примерить открывание вниз',()=>{
   const scene=app.scene,m=scene.wardrobeMotion,id=m.leaf;
   if(!m.open||!id||this.down.hidden)return;
   const undo=m.downward.has(id);
   // First return through the existing sweep. Never switch axes across a
   // drawer, handle or another open front if the panel cannot close.
   scene.setWardrobeAngle(0);
   if(m.degrees(id)!==0)return;
   if(undo)m.downward.delete(id);else m.downward.add(id);
   scene.setWardrobeAngle(undo?0:90);
  });
  this.downNote=node('small','Примерка вниз от нижнего края. Только габарит полотна и ручки. Петли исходные. Эта примерка не меняет проект и присадку.');
  this.root.append(this.down,this.downNote);
  this.passport=button('Проверить ход по паспорту',()=>{
   const m=app.scene.wardrobeMotion;
   if(!m.open||m.joint||this.passport.hidden)return;
   liftPathDialog(app.adapter.items.find(p=>p.item_id===m.leaf),app.adapter.room);
  });
  this.passport.title='Blum AVENTOS и другие механизмы · примерка по вашим точкам';
  this.root.append(this.passport);
  this.drawer=node('select');this.drawerRow=label('Шуфляда','wardrobe-opening-drawer',this.drawer);
  this.drawer.onchange=()=>{app.scene.wardrobeMotion.drawer=this.drawer.value;app.cabinets?.sync();};
  this.extend=button('Выдвинуть шуфляду',()=>{
   if(this.magic){app.scene.toggleMagicCorner();return;}
   const id=app.scene.wardrobeMotion.id+':drawer-'+this.drawer.value+'-face';
   const face=app.adapter.items.find(it=>it.item_id===id)??app.adapter.items.find(it=>it.item_id===id.replace(/-face$/,'-bottom')&&it.drawer_kit);
   if(face)app.scene.clickDrawer(face);
  });
  this.extend.id='wardrobe-opening-slide';this.root.append(this.extend);
  this.ventoList=node('div');this.ventoList.hidden=true;this.root.append(this.ventoList);
  this.pulloutList=node('div');this.pulloutList.hidden=true;this.root.append(this.pulloutList);
  this.jointControl=new JointOpening(app);this.root.append(this.jointControl.root);
  this.pullClick=id=>{
   const scene=app.scene,m=scene.wardrobeMotion;
   if(!m.open)return;
   try{
    const state=m.pullouts.get(id);
    if(m.returnHardware(id)){
     scene.onWardrobeChanged?.();scene.invalidate();return;
    }else if(state?.target){
     state.target=0;m.changed=true;m.message='';m.contact=null;
    }else{
     if([...m.vento.values(),...m.pullouts.values()].some(s=>s.target!==s.current)||m.requested!==m.shown||
        m.requested&&m.extension!==m.limit)throw Error('Дождитесь остановки механизма.');
     const result=scene.wardrobeChecks().pullout(id);
     m.setPullout(result.fit,result.travel,result.coupeTarget);m.contact=result.contact;m.message=strokeMessage(result)+slidingNotice(result.coupeTarget);
    }
   }catch(error){m.contact=null;m.message=error.message;}
   scene.onWardrobeChanged?.();scene.invalidate();
  };
  this.ventoClick=id=>{
    const scene=app.scene,m=scene.wardrobeMotion;
    if(!m.open)return;
    const from=m.vento.get(id)?.target??0;
    try{
      if(m.returnHardware(id)){scene.onWardrobeChanged?.();scene.invalidate();return;}
      if([...m.vento.values(),...m.pullouts.values()].some(s=>s.target!==s.current))throw Error('Дождитесь остановки механизма.');
      if(m.requested!==m.shown)throw Error('Дождитесь остановки шуфляды.');
      const {degrees,contact,coupeTarget}=scene.wardrobeChecks().vento(id,from,from?0:90);
      m.setVento(id,degrees,coupeTarget);m.contact=contact;
      m.message=contact?'VENTO · на '+degrees.toFixed(1)+'° мешает '+contact.obstacle+'. Проверьте угол двери или положение соседних деталей.':'';
      if(coupeTarget)m.message=(m.message||'VENTO · '+degrees.toFixed(1)+'°')+slidingNotice(coupeTarget);
    }catch(error){m.contact=null;m.message=error.message;}
    scene.onWardrobeChanged?.();scene.invalidate();
  };
  this.pin=button('Оставить открытым',()=>{
    const {scene,adapter}=app;
    if(!scene.wardrobeMotion.pin(adapter.items,adapter.room))return;
    scene.wardrobeMotion.pose(scene.entries,adapter.items);
    scene.onWardrobeChanged?.();scene.invalidate();
    adapter.status('Выберите другой шкаф и откройте его. Повторный выбор открытого шкафа вернёт управление.');
  });
  this.pin.title='Оставить этот шкаф в текущем положении и проверить соседний';
  this.root.append(this.pin);
  this.liftDiagram=node('div');this.liftDiagram.hidden=true;this.root.append(this.liftDiagram);
  this.result=node('p');this.result.id='wardrobe-opening-result';this.result.setAttribute('role','status');this.root.append(this.result);
  document.getElementById('scene').parentElement.append(this.root);
 }
 sync(m,members,s){
  this.jointControl.sync(m,members);
  for(const el of [this.range,this.precise,this.leaf,this.down,this.drawer,this.extend,this.ventoList,this.pulloutList])
   el.inert=Boolean(m.joint);
  this.pin.hidden=Boolean(s.coupeMS161&&(!m.coupeTarget||m.coupeTarget.returning)||s.workshop?.magicCorner||s.kitchenBasket);
  const leaves=members.filter(viewingDoor),drawers=members.filter(it=>drawerFacadeKey(leafKey(it)));
  const ventos=(s.fittings??[]).filter(isVento);
  const pullouts=(s.fittings??[]).filter(straightModel);
  const parked=id=>m.coupeTarget?.hardwareId===id&&!m.coupeTarget?.returning;
  this.pulloutList.hidden=!pullouts.length;
  if(pullouts.length){
   this.pulloutList.replaceChildren(...pullouts.map((f,i)=>{
    const target=m.pullouts?.get(f.id)?.target??0;
    const b=button((target?'Задвинуть ':parked(f.id)?'Вернуть двери · ':'Выдвинуть ')+strokeName(f)+' № '+(i+1)+' · '+
     (f.travelMm?(target||f.travelMm).toLocaleString('ru-RU')+' мм':'Укажите ход по паспорту'),()=>this.pullClick(f.id));
    b.disabled=!f.travelMm;b.dataset.pullout=f.id;return b;
   }),node('small','Синий контур показывает ход по полному габариту. Сама модель с направляющими остаётся на месте.'));
  }
  this.ventoList.hidden=!ventos.length;
  if(ventos.length){
   const controls=ventos.map((v,i)=>{
    const degrees=m.vento?.get(v.id)?.target??0;
    const b=button((degrees?'Поднять':parked(v.id)?'Вернуть двери ·':'Опустить')+' VENTO № '+(i+1)+' · '+v.variant+(degrees?' · '+degrees.toFixed(1)+'°':''),()=>this.ventoClick(v.id));
    b.dataset.vento=v.id;return b;
   });
   this.ventoList.replaceChildren(...controls,node('small','Предварительный ход до 90° по модели AKS. Ось внутри корпуса механизма оценочная. Проверьте ход по паспорту.'));
  }
  this.leafRow.hidden=this.angleRow.hidden=this.precise.hidden=!leaves.length;
  this.magic=Boolean(s.workshop?.magicCorner);
  this.drawerRow.hidden=!drawers.length;this.extend.hidden=!drawers.length&&!this.magic;
  selectOptions(this.leaf,leaves.map(it=>[it.item_id,viewingDoorLabel(it)]),m.leaf);
  const selected=leaves.find(it=>it.item_id===m.leaf);
  const down=m.downward?.has(m.leaf);
  this.down.hidden=!selected||isLoftFront(selected)||!!selected.blank_front_frame||
    !!s.front?.hinges?.[leafKey(selected)]?.special||!!s.kitchenModel||!!s.workshop?.magicCorner||
    members.some(it=>it.item_id.includes(':fold-return-door-'));
  this.down.textContent=down?'Вернуть распашную дверь':'Примерить открывание вниз';
  this.downNote.hidden=!m.downward?.size;
  this.passport.hidden=!selected||selected.blank_axis!=='front'||!!selected.blank_front_frame||
   members.some(it=>it.item_id.includes(':fold-return-door-'));
  this.passport.inert=Boolean(m.joint);
  this.liftDiagram.hidden=!selected;
  if(!this.liftDiagram.hidden){
   const angle=Math.min(down?90:angleLimit(selected),Math.max(0,m.degrees(m.leaf)));
   const stamp=[m.leaf,selected.width,selected.height,selected.depth,angle,down,isLoftFront(selected),selected.blank_front_frame,s.front?.swing,JSON.stringify(s.front?.hinges?.[leafKey(selected)])].join('/');
   if(this.liftDiagram.dataset.pose!==stamp){
    this.liftDiagram.innerHTML=down||isLoftFront(selected)?liftSketch(selected.height,selected.depth,angle,down):swingSketch(selected,angle);this.liftDiagram.dataset.pose=stamp;
   }
  }
  if(m.leaf){
   const degrees=m.degrees(m.leaf),text=degrees.toLocaleString('ru-RU')+'°';
   this.range.max=down?90:angleLimit(selected);this.range.value=degrees;this.angle.value=text;this.range.setAttribute('aria-valuetext',text);
   this.degrees.max=this.range.max;
   if(document.activeElement!==this.degrees)this.degrees.value=this.range.value;
  }
  const options=drawers.map(it=>{
   const {slot,index}=drawerFacadeKey(leafKey(it)),section=sectionOf(slot),level=levelOf(slot);
   const side=splitAt(s,section,level)?.kind==='drawers'?(isRightBank(slot)?' справа':' слева'):'';
   return [slidingKey(it),'№ '+(index+1)+' · секция '+(section+1)+' · ниша '+(level+1)+side];
  });
  const hidden=s.drawerBanks?.[0]?.hidden;
  if(hidden)options.push(['0-2','Скрытая · за '+(hidden.behind?'верхним':'нижним')+' фасадом']);
  selectOptions(this.drawer,options,m.drawer);
  this.extend.textContent=this.magic?(m.requested==='magic'?'Задвинуть корзины':'Выдвинуть корзины'):m.drawer&&m.drawer===m.requested?'Задвинуть шуфляду':'Выдвинуть шуфляду';
  const advice=m.joint?'':contactAdvice(m.contact,m.requested||m.shown);
  this.result.textContent=m.message+advice;this.result.hidden=!m.message;this.result.dataset.contact=String(Boolean(m.contact));
 }
}

export class CabinetControls{
 constructor(app){
   this.app=app;
   const title=document.getElementById('item-title');
   this.choose=button('Выбрать шкаф целиком',()=>{
     app.scene.selectionScope='module';app.scene.cabinetSelection=cabinetId(app.adapter.selected);
     app.scene.pickedInterior=null;app.sync();app.scene.fit('selected');
   });
   this.choose.id='cabinet-select';title.after(this.choose);
   this.panel=node('section');this.panel.id='cabinet-actions';this.panel.className='mf3d-control-card';
   this.size=node('strong');const fields=node('div');fields.className='mf3d-grid';
   this.offsets=['X','Z'].map(axis=>{
     const label=node('label','Смещение '+axis+', мм'),input=node('input');
     input.type='number';input.value='0';input.step='0.5';label.append(input);fields.append(label);return input;
   });
   this.panel.append(this.size,fields,button('Переместить шкаф',()=>{
     const [dx,dz]=this.offsets.map(i=>i.valueAsNumber);
     if(app.interaction.nudge(dx,dz))this.offsets.forEach(i=>i.value='0');
   }));
   const edit=()=>app.adapter.selected?.draft_execution?app.readySolutions?.editSelected():app.assistant?.open('update');
   this.edit=button('Редактировать в конструкторе',edit);
   this.edit.id='cabinet-edit';this.edit.hidden=true;document.getElementById('planner-tools').append(this.edit);
   this.drawers=button('Шуфляды',()=>{app.scene.inspectWardrobe?.(app.adapter.selected);this.sync();});
   this.drawers.id='cabinet-drawers';this.drawers.hidden=true;document.getElementById('planner-tools').append(this.drawers);
   this.closeAll=button('Закрыть все',()=>{
     const {scene,adapter}=app;
     scene.wardrobeMotion.reset();scene.wardrobeMotion.pose(scene.entries,adapter.items);
     scene.onWardrobeChanged?.();scene.invalidate();
   });
   this.closeAll.hidden=true;this.drawers.after(this.closeAll);
   this.opening=new OpeningControls(app);this.openingChanged=()=>this.sync();
   this.panelEdit=button('Редактировать шкаф',edit);
   this.saveWardrobe=button('Сохранить шкаф',async()=>{
    const ui=app.assistant;
    await ui.open('update');
    if(ui.dialog.open&&ui.current)ui.library.save('wardrobe');
   });
   this.panel.append(this.saveWardrobe);
   this.panel.append(this.panelEdit);
   this.access=accessControl(app);this.panel.append(this.access.box);
   this.cover=coverControls(app);this.panel.append(this.cover.box);
   this.installation=installationMenu(app);this.panel.append(this.installation.box);
   this.panel.append(button('Удалить шкаф',()=>app.interaction.remove()),button('Выбрать деталь',()=>{
     app.scene.cabinetSelection=null;app.sync();
   }));
   title.closest('.mf3d-section-head').after(this.panel);
   this.xrayEnabled=false;
   this.xray=button('Рентген',()=>{
     this.xrayEnabled=!this.xrayEnabled;
     app.scene.pickedInterior=null;app.sync();
   });
   this.xray.title='Показать или скрыть наполнение всех шкафов';
   this.xray.id='cabinet-xray';document.getElementById('mode-3d').parentElement.append(this.xray);
   this.part=node('small');title.after(this.part);
   this.apply=button('',()=>{
     const it=app.adapter.selected;
     const ok=app.interaction.change('Высота кухонного ряда',()=>{
       const next=matchCabinetHeight(app.adapter,it);
       app.adapter.state.items=next.map(i=>app.adapter.persistent(i));app.adapter.notify();
     });
     if(ok){app.scene.heightOffer=null;app.sync();app.adapter.status('Высота применена. Действие можно отменить одним шагом.');}
   });
   this.apply.id='cabinet-row-height';document.getElementById('height').closest('.mf3d-control-card').append(this.apply);
 }
 sync(){
   const {adapter,scene}=this.app,it=adapter.selected,id=cabinetId(it);
   if(!id||scene.cabinetSelection!==id)scene.cabinetSelection=null;
   scene.xrayEnabled=this.xrayEnabled;
   if(scene.pickedInterior?.itemId!==it?.item_id)scene.pickedInterior=null;
   this.xray.setAttribute('aria-pressed',String(this.xrayEnabled));
   this.panel.hidden=!scene.cabinetSelection;this.choose.hidden=!id||!this.panel.hidden;
   this.part.hidden=!scene.xrayEnabled||!scene.pickedInterior;this.part.textContent=scene.pickedInterior?.name||'';
   const special=Boolean(it?.draft_execution&&this.app.readySolutions);
   this.edit.hidden=!id||!special&&(!this.app.assistant?.button||!it.assistant_carcass.spec.kitchenModel&&!['shelves','divided'].includes(it.assistant_carcass.spec.recipe));
   const hood=it?.assistant_carcass?.spec.kitchenHood;
   this.edit.textContent=special?'Размеры и исполнение':hood?'Параметры вытяжки':'Редактировать в конструкторе';
   this.panelEdit.hidden=this.edit.hidden;this.panelEdit.textContent=special||hood?this.edit.textContent:
    it?.assistant_carcass?.spec.desk?'Редактировать стол':it?.assistant_carcass?.spec.dresser?'Редактировать комод':'Редактировать шкаф';
   this.saveWardrobe.hidden=special||this.edit.hidden||!this.app.assistant?.library?.supports(it?.assistant_carcass?.spec);
   this.saveWardrobe.textContent=it?.assistant_carcass?.spec.desk?'Сохранить стол':it?.assistant_carcass?.spec.dresser?'Сохранить комод':'Сохранить шкаф';
   scene.onWardrobeChanged=this.openingChanged;
   const members=id?adapter.items.filter(part=>cabinetId(part)===id):[];
   const hasDrawer=members.some(part=>drawerFacadeKey(leafKey(part)));
   const coupe=Boolean(id&&it.assistant_carcass.spec.coupeMS161);
   this.drawers.hidden=!(coupe||hasDrawer||members.some(viewingDoor)||it?.assistant_carcass?.spec?.fittings?.some(f=>isVento(f)||straightModel(f)))||!scene.inspectWardrobe||scene.mode!=='3d';
   const open=Boolean(id&&scene.wardrobeMotion?.id===id&&scene.wardrobeMotion.open);
   const pinned=scene.wardrobeMotion?.pinned;
   this.closeAll.hidden=!pinned?.size;
   this.closeAll.textContent='Закрыть все · '+((pinned?.size??0)+Number(open));
   this.drawers.setAttribute('aria-pressed',String(open));
   if(coupe){
     this.drawers.textContent=open?'Показать двери':'Показать наполнение';
     this.drawers.title=open?'Вернуть двери купе':'Временно скрыть двери купе и показать все секции';
   }else{
     this.drawers.textContent=open?'Закрыть шкаф':pinned?.has(id)?'Управлять открытым':hasDrawer?'Шуфляды':'Открывание';
     this.drawers.title=open?'Закрыть шкаф':'Изменить угол открывания дверей'+(hasDrawer?' и проверить ход шуфляды':'');
   }
   const canMove=it?.assistant_carcass?.spec?.fittings?.some(f=>isVento(f)||straightModel(f));
   this.opening.root.hidden=!open||this.drawers.hidden||(coupe&&!hasDrawer&&!canMove);
   if(!this.opening.root.hidden)this.opening.sync(scene.wardrobeMotion,members,it.assistant_carcass.spec);
   document.getElementById('item-controls').classList.toggle('whole-cabinet',!this.panel.hidden);
   if(!this.panel.hidden){
     const s=it.assistant_carcass.spec,g=s.surround?surroundLayout(s):s;this.size.textContent=(s.desk?'Письменный стол':s.dresser?'Комод':'Шкаф')+' целиком · '+g.width+' × '+g.height+' × '+g.depth+' мм';
     if(this.lastGroup!==id)this.offsets.forEach(input=>input.value='0');
   }
   this.lastGroup=scene.cabinetSelection;
   this.access.clear();
   this.cover?.sync();
   this.installation.sync();
   if(!it||scene.heightOffer?.id!==it.item_id||scene.heightOffer.height!==it.height)scene.heightOffer=null;
   const targets=scene.heightOffer?heightTargets(adapter.items,it):[];
   this.apply.hidden=targets.length<2;
   scene.heightHighlights=new Set(this.apply.hidden?[]:targets.map(i=>i.item_id));
   if(!this.apply.hidden){
     const upper=kitchenGroup(it)==='upper';
     this.apply.textContent='Применить '+(upper?heights(it).body_height:it.height)+' мм ко всем '+(upper?'верхним':'нижним')+' · '+countLabel(targets.length);
   }
 }
}
