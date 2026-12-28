import {presetContour,nextPoint,segments,rounded,contourError,area} from './room-contour.mjs';
import {dimensionsError,roomError,featureBox,FEATURES,wallLength,featureError,socketSurface} from './room-plan.mjs';
import {floorEquipment} from './refrigerators.mjs';
import {installationSheet} from './room-installation.mjs';
import {measurementError} from './room-survey.mjs';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(caption,run)=>Object.assign(el('button',caption),{type:'button',onclick:run});
const svg=(tag,attrs,text='')=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);
 n.textContent=text;return n;
};
const pt=(p,w,d)=>[34+272*p[0]/w,24+147*p[1]/d];
function card(label,run,key){
 const b=button('',run),icon=svg('svg',{viewBox:'0 0 340 194','aria-hidden':'true'});
 const shape=presetContour({width:4500,depth:3400},key);
 icon.append(svg(shape.closed?'polygon':'polyline',{points:shape.points.map(p=>pt(p,4500,3400).join(',')).join(' '),fill:shape.closed?'#dceada':'none',stroke:'#39694c','stroke-width':12,'stroke-linejoin':'round','stroke-linecap':'round'}));
 b.append(icon,el('span',label));return b;
}
function field(parent,title,value,options={}){
 const label=el('label',title),input=Object.assign(el('input'),{type:'number',step:'any',value,...options});
 label.append(input);parent.append(label);return input;
}
function choose(parent,title,choices,current,changed){
 const label=el('label',title),select=el('select');
 for(const [key,name]of choices)select.add(new Option(name,key));
 select.value=current;select.onchange=()=>changed(select.value);label.append(select);parent.append(label);
 return select;
}
export function relativePosition(f,r,ref,dx,dy){
 if(!Number.isInteger(dx)||!Number.isInteger(dy))throw Error('Размеры указываются в целых мм.');
 if(ref&&!sameSurface(f,ref))throw Error('Для отсчёта выберите объект на той же поверхности.');
 const h=ref?ref.elevation+ref.height:r.height;
 const position={offset:(ref?ref.offset+ref.width:0)+dx,elevation:h-f.height-dy};
 if(f.kind==='door'||f.kind==='shaft'||floorEquipment(f.kind))position.elevation=0;
 return position;
}
export function sameSurface(a,b){
 return a.wall===b.wall&&(a.mount_id||null)===(b.mount_id||null)&&
  (!a.mount_id||(a.mount_face||'front')===(b.mount_face||'front'));
}
export function movementLimits(f,room){
 const surface=socketSurface(f,room);
 if(f.mount_id&&!surface)throw Error('Укажите грань в карточке розетки.');
 const base=surface?.host.elevation??0;
 return {width:surface?.length??wallLength(room,f.wall),base,top:surface?base+surface.host.height:room.height};
}
function featureMover(editor,room){
 const nodes=room.features||[],objects=nodes.filter(f=>!f.mount_id||socketSurface(f,room));
 if(!objects.length)return;
 const s=editor.setup,panel=el('details');panel.className='room-coordinate-edit';
 panel.append(el('summary','Объекты на развёртке стены'));s.previewRoot.append(panel);
 panel.open=!!editor.moverOpen;
 panel.ontoggle=()=>{if(panel.isConnected)editor.moverOpen=panel.open;};
 const surfaceName=f=>!f.mount_id?'':(f.mount_face==='start'?' · грань у начала':f.mount_face==='end'?' · грань у конца':' · передняя грань');
 const title=f=>(nodes.indexOf(f)+1)+'. '+(f.label||FEATURES[f.kind]?.[0])+' · '+f.wall.toUpperCase()+surfaceName(f);
 const selected=objects.find(f=>f.id===editor.featureId)||objects[0];
 const same=objects.filter(f=>sameSurface(f,selected));
 choose(panel,'Объект замера',objects.map(f=>[f.id,title(f)]),selected.id,id=>{
   editor.moverOpen=true;editor.featureId=id;editor.ref=null;s.preview();
 });
 const surface=socketSurface(selected,room);
 if(surface)panel.append(el('small',(surface.host.label||FEATURES[surface.host.kind]?.[0])+surfaceName(selected)+
  ' · '+surface.length+' мм. Отступ по боковой грани измеряется от стены. Высота считается от пола помещения.'));
 const anchored=selected.kind==='shaft'||selected.kind==='door'||floorEquipment(selected.kind);
 const {width:w,base,top}=movementLimits(selected,room),h=room.height,k=Math.min(448/w,252/h);
 if(!Number.isFinite(k)||k<=0||!Number.isFinite(top)||!Number.isFinite(base)||w<=0)return;
 const plan=svg('svg',{viewBox:'0 0 480 '+(h*k+32),role:'img','aria-label':'Развёртка стены '+selected.wall.toUpperCase()+' по ходу замера'});
 panel.append(plan);
 plan.append(svg('rect',{x:16,y:16,width:k*w,height:k*h,fill:surface?'#e7ebea':'white',stroke:'#324c3c'}));
 if(surface)plan.append(svg('rect',{x:16,y:16+(h-top)*k,width:k*w,height:(top-base)*k,fill:'white',stroke:'#324c3c'}));
 let marker;
 for(const f of [...same.filter(o=>o!==selected),selected]){
   if(![f.offset,f.width,f.elevation,f.height].every(Number.isFinite))continue;
   const active=f===selected,g=svg('g',active?{'data-target':'move'}:{});
   g.append(svg('rect',{x:0,y:0,width:Math.max(f.width*k,6),height:Math.max(f.height*k,6),fill:active?'#ba6832':'#bfd1c6',stroke:'#345342'}));
   g.setAttribute('transform','translate('+(16+f.offset*k)+' '+(16+(h-f.elevation-f.height)*k)+')');
   plan.append(g);if(active)marker=g;
 }
 const select=el('div'),target=el('div'),message=el('p');message.setAttribute('role','status');
 const ref=same.find(o=>o!==selected&&o.id===editor.ref);
 choose(select,'Отсчёт', [['',surface?'Начало грани и потолок':'Начало стены и потолок'],...same.filter(o=>o!==selected).map(o=>[o.id,title(o)])],ref?.id||'',v=>{
   editor.ref=v;editor.featureId=selected.id;editor.moverOpen=true;s.preview();
 });
 target.className='room-feature-grid';
 const x=field(target,ref?'От правого края, мм':surface?'От начала грани, мм':'От начала стены, мм',selected.offset-(ref?ref.offset+ref.width:0),{step:1});
 const right=field(target,ref?'До левого края, мм':surface?'До конца грани, мм':'До конца стены, мм',(ref?ref.offset:w)-selected.offset-selected.width,{step:1});
 const span=(ref?-ref.width:w)-selected.width;
 x.oninput=()=>{right.value=span-x.valueAsNumber;};
 right.oninput=()=>{x.value=span-right.valueAsNumber;};
 const y=field(target,ref?'Вниз от верха, мм':'От потолка, мм',(ref?ref.elevation+ref.height:h)-selected.elevation-selected.height,{step:1,disabled:anchored});
 const offset=field(target,'Нижний край от пола, мм',selected.elevation,{step:1,disabled:anchored});
 y.oninput=()=>{offset.value=(ref?ref.elevation+ref.height:h)-selected.height-y.valueAsNumber;};
 offset.oninput=()=>{y.value=(ref?ref.elevation+ref.height:h)-selected.height-offset.valueAsNumber;};
 function commit(value){
   const next={...selected,...value};
   const test={...room,features:nodes.map(f=>f===selected?next:f)};
   const err=featureError(next,test)||test.features.filter(f=>f.mount_id===selected.id).map(f=>featureError(f,test)).find(Boolean);
   if(err){message.textContent=err;marker?.setAttribute('transform','translate('+(16+selected.offset*k)+' '+(16+(h-selected.elevation-selected.height)*k)+')');return;}
   Object.assign(selected,value);editor.featureId=selected.id;editor.moverOpen=true;
   s.equipment.render();s.sockets.render();s.shafts.render();s.preview();
 }
 target.append(button('Установить',()=>{
   try{commit(relativePosition(selected,room,ref,x.valueAsNumber,y.valueAsNumber));}catch(e){message.textContent=e.message;}
 }));
 panel.append(el('small','Перетащите оранжевый объект или задайте привязки. Знак минус меняет направление отсчёта.'),select,target,message);
 let drag;
 plan.onpointerdown=e=>{
   if(e.button!==0||!marker||!marker.contains(e.target))return;
   const m=plan.getScreenCTM();if(!m?.a)return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,k:k*m.a};plan.setPointerCapture(e.pointerId);
 };
 plan.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=Math.round((e.clientX-drag.x)/drag.k),dy=Math.round((e.clientY-drag.y)/drag.k);
   const z=Math.max(0,Math.min(w-selected.width,selected.offset+dx));
   const up=anchored?0:Math.max(base,Math.min(top-selected.height,selected.elevation-dy));
   drag.value={offset:z,elevation:up};
   marker.setAttribute('transform','translate('+(16+z*k)+' '+(16+(h-up-selected.height)*k)+')');
   message.textContent='Отступ '+z+' мм · от пола '+up+' мм';
 };
 plan.onpointerup=e=>{if(drag?.id===e.pointerId){const value=drag.value;drag=null;if(value)commit(value);}};
 plan.onpointercancel=()=>{drag=null;s.preview();};
}
const row=(parent,cls='room-path-row')=>{
 const r=el('div');r.className=cls;parent.append(r);return r;
};
export class RoomContourEditor{
 constructor(setup){
   this.setup=setup;
   const root=this.root=el('details');root.id='room-contour-editor';
   root.append(el('summary','Форма помещения и построение стен'));
   setup.dimensions.append(root);
   this.download=button('План и развёртки для печати',()=>this.print());
 }
 open(){
   this.featureId=null;this.ref=null;this.moverOpen=false;this.history=[];this.index=0;this.key='';this.root.open=!!this.contour;
 }
 get contour(){return this.setup.surveyEditor.data.contour;}
 setContour(next,selected,remember=true){
   const old=this.contour,data=this.setup.surveyEditor.data;
   if(remember){this.history.push(old);if(this.history.length>50)this.history.shift();}
   if(next)data.contour=next;else delete data.contour;
   this.index=selected??Math.max(0,(next?.points.length||0)-1);
   this.setup.surveyEditor.changed();this.setup.surveyEditor.render();this.setup.error('');this.key='';this.setup.preview();
 }
 print(){
   const s=this.setup,r=s.readDimensions();
   try{
     r.measurements=s.surveyEditor.collect();
     const problem=roomError(r)||measurementError(r);
     if(problem)throw Error(problem);
     const url=URL.createObjectURL(new Blob([installationSheet(r,s.app.adapter.items)],{type:'text/html;charset=utf-8'}));
     const link=el('a');link.download='Martin_Forest_План_и_развёртки.html';link.href=url;
     document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
     s.error('');
   }catch(e){s.error(e.message);}
 }
 attach(room){
   this.setup.previewRoot.append(this.download);
   featureMover(this,room);
   this.draw(room);
 }
 draw(room){
   const s=this.setup,shape=this.contour||presetContour(room,'rectangle');
   const key=JSON.stringify([room.width,room.depth,room.height,shape,this.index,Boolean(this.contour),room.features]);
   if(this.key===key)return;
   this.key=key;
   const host=this.root;
   while(host.children.length>1)host.lastChild.remove();
   if(dimensionsError(room)){host.append(el('p','Заполните габариты помещения выше.'));return;}
   const {width:w,depth:d}=room;
   host.append(el('p','Точки отсчитываются от угла A–D. X идёт вправо, Z вниз. Габариты сверху задают границы построения. Для проёмов и инженерных объектов используйте участки A–D.'));
   const cards=row(host,'room-path-cards');
   for(const [id,title] of [['single','Одна стена'],['rectangle','Прямоугольник'],['corner','Угол'],['alcove','Три стены'],['l','Г-образное'],['u','П-образное'],['niche','Ниша']]){
     const b=card(title,()=>this.setContour(id==='rectangle'?null:presetContour(room,id)),id);
     b.setAttribute('aria-pressed',String(JSON.stringify(shape)===JSON.stringify(presetContour(room,id))));
     cards.append(b);
   }
   const actions=row(host);
   actions.append(button('По точкам',()=>this.setContour({points:[],closed:false})));
   const undo=button('Отменить шаг',()=>this.setContour(this.history.pop(),undefined,false));
   undo.disabled=!this.history.length;actions.append(undo);
   const close=button(shape.closed?'Разомкнуть':'Замкнуть',()=>save({...shape,closed:!shape.closed}));
   close.disabled=shape.points.length<3;actions.append(close);
   const scale=Math.min(436/w,280/d),x0=(520-w*scale)/2,y0=(350-d*scale)/2;
   const pos=([x,z])=>[x0+x*scale,y0+z*scale];
   const plan=svg('svg',{viewBox:'0 0 520 350',class:'room-contour-canvas',role:'img','aria-label':'Чертёж контура стен'});
   const message=el('p');message.setAttribute('role','status');
   const parts=segments(shape),selected=shape.points[this.index];
   const fail=text=>{message.textContent=text;message.className='room-contour-warning';};
   const save=(value,index)=>{
     const error=contourError(value,room);
     if(error&&value.points.length>1){fail(error);return;}
     this.setContour(value,index);
   };
   const show=(candidate=shape,over)=>{
     plan.replaceChildren(svg('rect',{x:x0,y:y0,width:w*scale,height:d*scale,fill:'#fff',stroke:'#bccaba','stroke-dasharray':'4 4'}));
     if(candidate.closed)plan.append(svg('polygon',{points:candidate.points.map(p=>pos(p).join(',')).join(' '),fill:'#eef5ee'}));
     const tag=(x,y,text,attrs={})=>plan.append(svg('text',{x,y,fill:'#355a41','text-anchor':'middle','font-size':14,...attrs},text));
     for(const [label,x,y]of [['A',260,18],['B',503,180],['C',260,342],['D',16,180]])tag(x,y,label);
     for(const f of room.features||[]){
       const q=featureBox(f,room,20),[x,y]=pos([q.x+(w-q.w)/2,q.z+(d-q.d)/2]);
       if(Number.isFinite(x+y))plan.append(svg('rect',{x,y,width:q.w*scale,height:q.d*scale,fill:'#d7b179'}));
     }
     for(const {a,b,length,i}of segments(candidate)){
       const [x,y]=pos(a),[u,v]=pos(b);
       plan.append(svg('line',{x1:x,y1:y,x2:u,y2:v,stroke:'#325a45','stroke-width':4}));
       if(length*scale>42)tag((x+u)/2+10*(v-y)/(length*scale),(y+v)/2+5-10*(u-x)/(length*scale),String(Math.round(length)),{stroke:'#fff','stroke-width':3,'paint-order':'stroke'});
     }
     if(over&&candidate.points.length&&!candidate.closed){
       const [x,y]=pos(candidate.points.at(-1)),[u,v]=pos(over);
       plan.append(svg('line',{x1:x,y1:y,x2:u,y2:v,stroke:'#92622e','stroke-width':2,'stroke-dasharray':'4 3'}));
     }
     candidate.points.forEach((p,i)=>{
       const [x,y]=pos(p),active=i===this.index;
       plan.append(svg('circle',{cx:x,cy:y,r:active?11:10,fill:active?'#ba6329':'#24563d',stroke:'white','stroke-width':2,'data-point':i}));
       tag(x,y+4,String(i+1),{fill:'white','pointer-events':'none','font-size':12});
     });
     const warning=contourError(candidate,room);
     message.className=warning?'room-contour-warning':'';
     message.textContent=warning||(candidate.closed?'Площадь '+Math.round(Math.abs(area(candidate))/10000)/100+' м² · ':'')+'Стен '+segments(candidate).length+' · '+(candidate.closed?'Контур замкнут':'Открытая линия');
     if(over)message.textContent='X '+over[0]+' · Z '+over[1]+' мм';
   };
   const point=e=>{
     const m=plan.getScreenCTM();if(!m)return;
     const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
     return [Math.max(0,Math.min(w,Math.round((q.x-x0)/scale))),Math.max(0,Math.min(d,Math.round((q.y-y0)/scale)))];
   };
   let drag;
   plan.onpointerdown=e=>{
     if(e.button!==0||drag)return;
     const i=e.target.getAttribute('data-point');
     drag={id:e.pointerId,index:i==null?null:Number(i),x:e.clientX,y:e.clientY};plan.setPointerCapture(e.pointerId);
   };
   const moved=e=>Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>3;
   const shifted=(index,p)=>({...shape,points:shape.points.map((q,j)=>index===j?p:q)});
   plan.onpointermove=e=>{
     if(!drag||drag.id!==e.pointerId||!moved(e))return;
     const p=point(e);if(!p)return;
     if(drag.index!=null)show(shifted(drag.index,p),p);else if(!shape.closed)show(shape,p);
   };
   plan.onpointercancel=()=>{drag=null;show();};
   plan.onpointerup=e=>{
     if(!drag||drag.id!==e.pointerId)return;
     const p=point(e),index=drag.index,move=moved(e);drag=null;show();
     if(!p)return;
     if(index!=null){
       if(move)save(shifted(index,p),index);
       else{this.index=index;this.draw(room);}
     }else if(!shape.closed)save({...shape,points:[...shape.points,p]});
   };
   host.append(plan,message);
   show();
   if(!shape.closed){
     host.append(el('small','Щёлкните в плане, чтобы поставить точку, или введите точные размеры. Угол между стенами измеряется от предыдущей стены в обратном направлении.'));
     const fields=row(host,'room-feature-grid room-path-fields');
     if(!shape.points.length){
       const x=field(fields,'Начало X, мм',0),z=field(fields,'Начало Z, мм',0);
       fields.append(button('Поставить начало',()=>{
         if([x,z].every(f=>Number.isFinite(f.valueAsNumber))&&x.valueAsNumber>=0&&x.valueAsNumber<=w&&z.valueAsNumber>=0&&z.valueAsNumber<=d)
           save({points:[[x.valueAsNumber,z.valueAsNumber]],closed:false});
         else fail('Проверьте координаты первой точки.');
       }));
     }else{
       const len=field(fields,'Длина новой стены, мм',1000),angle=field(fields,parts.length?'Угол между стенами, °':'Направление от X, °',parts.length?90:0);
       const turn=el('select');turn.setAttribute('aria-label','Поворот следующей стены');
       turn.append(new Option('Направо','right'),new Option('Налево','left'));if(parts.length)fields.append(turn);
       fields.append(button('Построить стену',()=>{
         try{save({points:[...shape.points,nextPoint(shape.points,len.valueAsNumber,angle.valueAsNumber,turn.value)],closed:false});}
         catch(e){fail(e.message);}
       }));
     }
   }
   if(selected){
     const edit=row(host,'room-feature-grid room-path-fields');
     const label=el('label','Точка'),choice=el('select');
     shape.points.forEach((p,i)=>choice.append(new Option(String(i+1),String(i))));
     choice.value=String(this.index);choice.onchange=()=>{this.index=Number(choice.value);this.draw(room);};
     label.append(choice);edit.append(label,el('small','Точку можно перетащить мышью.'));
     const x=field(edit,'X точки, мм',selected[0]),z=field(edit,'Z точки, мм',selected[1]);
     edit.append(button('Переместить точку',()=>{
       if(!Number.isFinite(x.valueAsNumber+z.valueAsNumber)){fail('Укажите обе координаты.');return;}
       save(shifted(this.index,[x.valueAsNumber,z.valueAsNumber]),this.index);
     }),button('Удалить точку',()=>{
       const points=shape.points.filter((_,i)=>i!==this.index);
       save({points,closed:shape.closed&&points.length>=3});
     }));
   }
   if(parts.length){
     const table=el('ol');table.className='room-path-segments';
     for(const {length,angle,turn} of parts)table.append(el('li',rounded(length)+' мм'+(angle==null?'':' · '+rounded(angle)+'° '+(turn==='left'?'влево':'вправо'))));
     host.append(table);
   }
 }
}
