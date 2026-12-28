import {FEATURES,dimensionsError,roomError,roomReady,featureBox,floorOutline,roomDoorPose} from './room-plan.mjs';
import {kitchenRoomAdjustment,refitKitchenAfterRoomChange} from './ai-kitchen-project.mjs?v=20261212-smart-wall';
import {placementError} from './furniture-core.mjs';
import {ShaftEditor} from './shaft-editor.mjs';
import {SocketEditor} from './socket-editor.mjs';
import {EquipmentEditor,EQUIPMENT} from './room-equipment.mjs';
import {RoomSurveyEditor,measurementError} from './room-survey.mjs';
import {RoomContourEditor} from './room-contour-ui.mjs';
import {pipeIntersections,preparePipeCuts,showPipeCuts} from './room-pipe-cuts.mjs';
import {socketAccess,resolveSockets,showSocketAccess} from './room-socket-access.mjs';
const el=(tag,text,id)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(id)e.id=id;return e;};
const btn=(text,id,fn)=>{const b=el('button',text,id);b.type='button';b.onclick=fn;return b;};
const svg=(tag,attrs={},text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
const clone=x=>structuredClone(x);
export class RoomSetup{
  constructor(app){
    this.app=app;this.fields={};
    const d=this.dialog=el('dialog',undefined,'room-setup');d.setAttribute('aria-labelledby','room-setup-title');
    const head=el('header');head.append(el('p','ПЕРЕД ПРОЕКТИРОВАНИЕМ','room-setup-eyebrow'),el('h2','Комната','room-setup-title'));
    head.append(btn('Закрыть','room-setup-close',()=>d.close()));d.append(head);
    this.body=el('div');this.body.className='room-setup-body';d.append(this.body);
    this.dimensions=el('section',undefined,'room-dimensions-step');this.dimensions.append(el('h3','Какие размеры у помещения?'),el('p','Укажите внутренние размеры по основным чистовым стенам. Вентшахты и выступы добавьте ниже. Все размеры в миллиметрах.'));
    const grid=el('div');grid.className='room-dimension-grid';
    for(const [key,label,min,max]of [['width','Длина · стены A и C',1500,12000],['depth','Глубина · стены B и D',1500,12000],['height','Высота до потолка',2000,5000]]){
      const l=el('label',label),i=el('input',undefined,'room-setup-'+key);Object.assign(i,{type:'number',min:String(min),max:String(max),step:'1',placeholder:'Укажите, мм'});i.setAttribute('aria-label',label);i.oninput=()=>{if(key==='height')this.shafts?.resizeRoomHeight(Number(i.value));this.preview();};l.append(i,el('small',`${min}–${max} мм`));grid.append(l);this.fields[key]=i;
    }
    this.fitBox=el('label','Сохранить расстановку кухни','room-kitchen-fit');
    grid.addEventListener('input',()=>this.error(''));
    this.fitSide=el('select');this.fitSide.onchange=()=>{this.error('');this.preview();};
    for(const [key,text] of [['right','Сначала изменить правый добор'],['left','Сначала изменить левый добор'],['off','Только замер, без подгонки']])
      this.fitSide.add(new Option(text,key));
    this.fitNote=el('small');this.fitNote.setAttribute('aria-live','polite');
    this.fitBox.append(this.fitSide,this.fitNote);
    grid.append(this.fitBox);this.dimensions.append(grid);this.body.append(this.dimensions);
    this.contourEditor=new RoomContourEditor(this);
    this.equipment=new EquipmentEditor(this);this.sockets=new SocketEditor(this);this.shafts=new ShaftEditor(this);
    this.surveyEditor=new RoomSurveyEditor(this);
    this.previewRoot=el('aside',undefined,'room-measure-preview');this.body.append(this.previewRoot);
    this.alert=el('p',undefined,'room-setup-error');this.alert.setAttribute('role','alert');this.alert.hidden=true;d.append(this.alert);
    const foot=el('footer');this.projects=btn('Мои проекты','room-setup-projects',()=>{d.close();this.app.workspace.panel('left',true);window.MF3D_STUDIO.showPane('projects');});this.apply=btn('Начать проектирование','room-setup-apply',()=>this.commit());foot.append(this.projects,this.apply);d.append(foot);document.body.append(d);
    d.addEventListener('close',()=>{this.app.sync();});
    document.getElementById('planner-fit-room').onclick=()=>this.open();
    app.listen(document,'mf:room-required',()=>{if(!this.dialog.open)this.open();});
    app.listen(document,'mf:socket-add',()=>this.openSockets(true));
    app.listen(document,'mf:sockets-edit',()=>this.openSockets(false));
    app.listen(document,'mf:ventilation-add',()=>this.openShafts(true,'ventilation'));
    app.listen(document,'mf:ventilations-edit',()=>this.openShafts(false,'ventilation'));
    app.listen(document,'mf:shaft-add',()=>this.openShafts(true));
    app.listen(document,'mf:shafts-edit',()=>this.openShafts(false));
    app.listen(document,'mf:room-equipment-edit',()=>this.openEquipment());
    const start=document.getElementById('studio-first-module');start.onclick=()=>{if(!roomReady(app.adapter.room))this.open();else{app.workspace.panel('left',true);window.MF3D_STUDIO.showPane('catalog');}};
  }
  error(message){this.alert.textContent=message;this.alert.hidden=!message;if(message)this.alert.scrollIntoView({block:'nearest'});}
  open(){
    this.dialog.dataset.section='room';document.getElementById('room-setup-title').textContent='Комната';
    this.app.interaction?.cancel();this.app.workspace.closePanels();
    this.fitSide.value='right';
    this.draft=clone(this.app.adapter.room);this.draft.features??=[];this.wasReady=roomReady(this.draft);
    for(const [key,i]of Object.entries(this.fields))i.value=this.wasReady?String(this.draft[key]):'';
    this.apply.textContent=this.wasReady?'Сохранить комнату':'Начать проектирование';
    document.getElementById('room-setup-eyebrow').textContent=this.wasReady?'ЗАМЕР ПОМЕЩЕНИЯ':'ПЕРЕД ПРОЕКТИРОВАНИЕМ';
    this.equipment.render();this.sockets.render();this.shafts.render();this.surveyEditor.open(this.readDimensions());
    this.contourEditor.open();
    this.error('');this.preview();if(!this.dialog.open)this.dialog.showModal();this.fields.width.focus();
  }
  openSockets(add=false){
    this.open();
    if(!this.wasReady){this.error('Сначала укажите размеры комнаты, затем добавьте розетку ниже.');return;}
    this.dialog.dataset.section='sockets';document.getElementById('room-setup-title').textContent='Расположение розеток';
    document.getElementById('room-setup-eyebrow').textContent='КОММУНИКАЦИИ';this.apply.textContent='Сохранить расположение';
    if(add)this.sockets.add();
    else this.sockets.render(this.draft.features.find(f=>f.kind==='socket')?.id);
    this.sockets.list.querySelector('details[open] select')?.focus();this.dialog.scrollTop=0;
  }
  openEquipment(kind){
    this.open();
    if(!this.wasReady){this.error('Сначала укажите размеры комнаты, затем добавьте окно или оборудование ниже.');return;}
    this.dialog.dataset.section='equipment';document.getElementById('room-setup-title').textContent='Окна и оборудование';
    document.getElementById('room-setup-eyebrow').textContent='ЗАМЕР ПОМЕЩЕНИЯ';this.apply.textContent='Сохранить расположение';
    if(kind)this.equipment.add(kind);else this.equipment.render(this.draft.features.find(f=>Object.hasOwn(EQUIPMENT,f.kind))?.id);
    this.equipment.list.querySelector('details[open] select')?.focus();this.dialog.scrollTop=0;
  }
  openShafts(add=false,kind='shaft'){
    this.open();
    if(!this.wasReady){this.error('Сначала укажите размеры комнаты, затем добавьте вентиляцию ниже.');return;}
    this.dialog.dataset.section='shafts';document.getElementById('room-setup-title').textContent=kind==='shaft'?'Расположение вентшахт':'Отверстия вентиляции';
    document.getElementById('room-setup-eyebrow').textContent='КОММУНИКАЦИИ';this.apply.textContent='Сохранить расположение';
    if(add)this.shafts.add(kind);else this.shafts.render(this.draft.features.find(f=>f.kind===kind)?.id);
    this.shafts.list.querySelector('details[open] select')?.focus();this.dialog.scrollTop=0;
  }
  projectChanged(){if(this.dialog.open)this.dialog.close();if(!roomReady(this.app.adapter.room))this.open();}
  readDimensions(){return {...this.draft,...Object.fromEntries(Object.entries(this.fields).map(([key,i])=>[key,i.value===''?NaN:Number(i.value)]))};}
  commit(pipeMargins=null,socketChoices=null){
    const r={...this.readDimensions(),setup_complete:true};
    try{
      const measurements=this.surveyEditor.collect();
      if(measurements)r.measurements=measurements;else delete r.measurements;
    }catch(error){this.error(error.message);return;}
    const error=roomError(r)||measurementError(r);if(error){this.error(error);return;}
    let fitted,fit,productionNote;
    try{
      fit=this.fitSide.value==='off'?null:kitchenRoomAdjustment(this.app.adapter,r,this.fitSide.value);
      // Refit first. The exact pipe positions are validated against the
      // resulting parts below, after any confirmed machining is applied.
      const pipes=r.features?.some(f=>f.kind==='pipe');
      fitted=refitKitchenAfterRoomChange(this.app.adapter,pipes?{...r,features:r.features.filter(f=>f.kind!=='pipe')}:r,fit);
      if(pipes){
        const rows=pipeIntersections(fitted,r);
        if(rows.length&&!pipeMargins){
          this.error('');this.pipeEditor?.remove();
          showPipeCuts(this,fitted,r,rows);return;
        }
        if(rows.length)fitted=preparePipeCuts(fitted,r,rows,pipeMargins).items;
      }
      const sockets=socketAccess(fitted,r);
      if(sockets.length){
        if(!socketChoices){
          this.error('');this.pipeEditor?.remove();
          showSocketAccess(this,fitted,r,sockets,pipeMargins);return;
        }
        const plan=resolveSockets(this.app.adapter,fitted,r,socketChoices);
        fitted=plan.items;
        if(plan.notes.length){
          const prior=this.app.adapter.state.production_note||'';
          productionNote=[prior,...plan.notes.filter(t=>!prior.split('\n').includes(t))].filter(Boolean).join('\n');
          if(productionNote.length>2500)throw Error('Сократите задание перед добавлением пометки о розетке.');
        }
      }
    }catch(error){this.error(error.message);return;}
    const outside=fitted.find(it=>!it.kitchen_trim&&placementError(it,[],r));if(outside){this.error(outside.name+': '+placementError(outside,[],r)+'. Измените выступ или сначала переместите модуль.');return;}
    this.app.history.run('Замер комнаты',()=>{
      const state=this.app.adapter.state;
      state.room=clone(r);state.items=fitted;
      if(productionNote!==undefined)state.production_note=productionNote;
      if(fit&&state.kitchenRowMargins){
        const margins={...state.kitchenRowMargins};
        for(const tier of ['base','wall','mezzanine']){
          const key=fit.wall+'-'+tier,prior=margins[key];
          if(!prior)continue;
          for(const side of ['left','right'])if(prior[side]===fit.current[side])
            margins[key]={...margins[key],[side]:fit.next[side]};
        }
        state.kitchenRowMargins=margins;
      }
      this.app.bridge.refresh();
    });
    for(const k of ['width','depth','height'])document.getElementById('room-'+k).value=String(r[k]);
    this.dialog.close();this.app.scene.fit('room');this.app.adapter.status('Комната сохранена. Можно расставлять мебель.');
    if(!this.wasReady&&!this.dialog.hasAttribute('data-wardrobe-return')){this.app.workspace.panel('left',true);window.MF3D_STUDIO.showPane('catalog');}
  }
  preview(){
    this.pipeEditor?.remove();this.pipeEditor=null;
    if(!this.draft)return;const r=this.readDimensions();this.surveyEditor.update(r);this.previewRoot.replaceChildren(el('h3','План замера'));
    r.measurements=this.surveyEditor.data;this.contourEditor.draw(r);
    this.fitBox.hidden=true;
    if(dimensionsError(r)){this.previewRoot.append(el('p','Введите длину, глубину и высоту — здесь появится план со стенами A, B, C и D.'));return;}
    const side=this.fitSide.value,fit=kitchenRoomAdjustment(this.app.adapter,r,side==='off'?'right':side);
    if(fit){
      this.fitBox.hidden=false;
      const mm=key=>fit.current[key]===fit.next[key]?fit.next[key]:fit.current[key]+' → '+fit.next[key];
      this.fitNote.textContent=side==='off'?'Положение шкафов в сцене не изменится.':fit.error||
        'Стена '+fit.wall+' · Левый добор '+mm('left')+' мм · Правый добор '+mm('right')+' мм';
    }
    const features=r.features||[];
    const scale=Math.min(410/r.width,255/r.depth),w=r.width*scale,h=r.depth*scale,x=(520-w)/2,y=45;
    const plan=svg('svg',{viewBox:`0 0 520 ${h+105}`,role:'img','aria-label':'План комнаты сверху, стены A B C D'});
    plan.append(svg('rect',{x,y,width:w,height:h,rx:2,fill:'#f4f3ed',stroke:'none'}));
    for(const [text,tx,ty]of [[`A → · ${r.width} мм`,260,y-18],[`C →`,260,y+h+26],['D ↓',x-28,y+h/2],['B ↓',x+w+28,y+h/2]])plan.append(svg('text',{x:tx,y:ty,'text-anchor':'middle',fill:'#385849','font-size':14},text));
    plan.append(svg('text',{x:260,y:y+h+52,'text-anchor':'middle',fill:'#637367','font-size':13},`Глубина ${r.depth} мм · высота ${r.height} мм`));
    features.forEach((f,n)=>{const b=featureBox(f,r,['shaft','column'].includes(f.kind)?0:Math.max(70,8/scale));if(!Object.values(b).every(Number.isFinite))return;const color=FEATURES[f.kind]?.[1]||'#888';plan.append(svg('rect',{x:x+(b.x-b.w/2+r.width/2)*scale,y:y+(b.z-b.d/2+r.depth/2)*scale,width:Math.max(4,b.w*scale),height:Math.max(4,b.d*scale),fill:color}));const cx=x+(b.x+r.width/2)*scale,cy=y+(b.z+r.depth/2)*scale;plan.append(svg('circle',{cx,cy,r:10,fill:'#fff',stroke:color,'stroke-width':2}),svg('text',{x:cx,y:cy+4,'text-anchor':'middle',fill:'#243d32','font-size':11},String(n+1)));});
    for(const edge of floorOutline(r))plan.append(svg('line',{x1:x+(edge.x1+r.width/2)*scale,y1:y+(edge.z1+r.depth/2)*scale,x2:x+(edge.x2+r.width/2)*scale,y2:y+(edge.z2+r.depth/2)*scale,stroke:'#526c59','stroke-width':3}));
    for(const f of features)if(f.kind==='door'&&f.door_leaf){
      const leaf=roomDoorPose(f,r);
      if(!Number.isFinite(leaf.x)||!Number.isFinite(leaf.thickness))continue;
      const ox=x+w/2+leaf.x*scale,oy=y+h/2+leaf.z*scale,u=Math.cos(leaf.yaw)*scale*leaf.width/2,v=-Math.sin(leaf.yaw)*scale*leaf.width/2;
      plan.append(svg('line',{x1:ox-u,x2:ox+u,y1:oy-v,y2:oy+v,stroke:'#985b34','stroke-width':Math.max(3,leaf.thickness*scale)}));
    }
    this.previewRoot.append(plan);
    this.contourEditor.attach(r);
  }

  sync(){
    const ready=roomReady(this.app.adapter.room),empty=document.getElementById('studio-empty-scene');document.body.dataset.roomReady=String(ready);document.body.dataset.roomHasFeatures=String(Boolean(this.app.adapter.room.features?.length));
    empty.querySelector('h2').textContent=ready?'Начните с первого модуля':'Сначала — замер комнаты';
    empty.querySelector('p').textContent=ready?'Выберите шкаф в каталоге. Его размеры и материалы доступны справа.':'Укажите длину, глубину и высоту комнаты, затем выбирайте мебель.';
    document.getElementById('studio-first-module').textContent=ready?'Выбрать модуль':'Задать комнату';
  }
  dispose(){this.dialog.remove();}
}
