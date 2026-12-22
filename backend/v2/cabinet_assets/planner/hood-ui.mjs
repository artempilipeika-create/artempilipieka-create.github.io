import {screenModes,screenKey,fixing} from './hood-fixings.mjs';
import {hoodDimensions,hoodTypes,newHood} from './hood-case.mjs';
import {hoodRow,hoodOwners,ventTargets,routeIssue} from './hood-route.mjs';
import {proposals,commitHood,routeDraft} from './hood-project.mjs';
import {assistantStamp} from './assistant-model.mjs';

const el=(tag,text='',css='')=>{const e=document.createElement(tag);e.textContent=text;e.style.cssText=css;return e;};
const button=(caption,run)=>Object.assign(el('button',caption),{type:'button',onclick:run});
const sub='font-size:13px;line-height:1.55;color:#425e51;margin:4px 0';
const box='border:1px solid #cedbd2;border-radius:12px;padding:12px;background:#f7f9f5;min-width:0';
const styles=[['box','Зашить трубу по модулям'],['horizon','Опустить верхний горизонт']];
function select(parent,title,entries,selected,change){
 const f=el('label',title,'display:grid;min-width:0;gap:4px;font-size:13px;font-weight:600'),s=el('select');
 s.style.cssText='min-width:0;width:100%;padding:8px;font-size:14px';
 for(const [key,text] of entries)s.add(new Option(text,key));
 s.setAttribute('aria-label',title);s.value=selected;s.onchange=()=>change(s.value);
 f.append(s);parent.append(f);return s;
}
export function enableHood(f){
 f.kitchenHood={...newHood(f.width),shieldMount:'magnet4'};f.autoShelves=false;f.shelves=0;
 delete f.kitchenKB;delete f.kitchenModusFit;f.workLight=false;
 if(f.build?.bottomFit==='overlay')f.build={...f.build,bottomFit:'inset'};
}
export function hoodControls(ui,grid,field,number){
 const f=ui.fields,h=f.kitchenHood;
 const note=el('div','','grid-column:1/-1;'+box);note.dataset.hoodNote='';grid.append(note);
 field('hoodType','Исполнение вытяжки',h.kind,Object.entries(hoodTypes),v=>{
  h.kind=v;if(v!=='custom'){h.rise=v==='telescopic'?182:288;delete h.deviceDepth;}
 });
 if(h.kind==='custom'){
  const t=f.bodyThickness??18;
  number('hoodClear','Ширина ниши в свету, мм',h.bay-2*t,300-2*t,f.width-2*t,v=>h.bay=v+2*t);
  number('hoodDeviceDepth','Глубина прибора, мм',h.deviceDepth??f.depth-t-18,100,f.depth-t-18,v=>h.deviceDepth=v);
 }else number('hoodBay','Секция вытяжки, мм',h.bay,300,f.width,v=>h.bay=v);
 field('hoodAlign','Положение в шкафу',h.align,[['center','По центру'],['left','У левой стойки'],['right','У правой стойки'],['custom','Задать смещение']],v=>h.align=v);
 if(h.align==='custom')number('hoodOffset','От левого края, мм',h.offset,0,f.width,v=>h.offset=v);
 number('hoodRise','Высота ниши, мм',h.rise,120,2200,v=>h.rise=v);
 number('hoodDiameter','Вырез Ø, мм',h.diameter,80,315,v=>h.diameter=v);
 number('hoodChannel','Ширина канала внутри, мм',h.channel,90,1200,v=>h.channel=v);
 number('hoodDepth','Глубина зашивки от заднего края, мм',h.coverDepth,100,f.depth,v=>h.coverDepth=v);
 field('hoodLevels','Полки над вытяжкой',h.levels,[0,1,2,3,4].map(n=>[n,n||'Без полок']),v=>{h.levels=Number(v);delete h.openings;});
 const mounting=el('fieldset');mounting.className='ai-span';
 mounting.append(el('legend','Крепление щитов воздуховода'));
 const choices=el('div');choices.className='kitchen-picture-choices';
 for(const [key,title] of [['magnet4','Магниты AKS 38440'],['cam','Эксцентрики']]){
  const mag=key==='magnet4',active=mag?h.shieldMount?.startsWith('magnet'):h.shieldMount===key;
  const btn=button('',()=>{if(active)return;h.construction??='split';h.shieldMount=key;delete h.shieldOverrides;ui.render();});
  btn.dataset.hoodMount=key;btn.setAttribute('aria-pressed',String(!!active));
  btn.innerHTML='<svg viewBox="0 0 160 84" aria-hidden="true"><rect x="22" y="3" width="116" height="78" fill="#ecf1ea" stroke="#23513d" stroke-width="2"/>'+
    (mag?'<path stroke="#bca682" stroke-width="8" d="M24 10H136 M24 74H136"/>':'')+
    [20,64].flatMap(y=>(mag&&active&&h.shieldMount==='magnet2'?[80]:mag&&active&&h.shieldMount==='magnet6'?[44,80,116]:[44,116]).map(x=>mag?
     '<rect x="'+(x-12)+'" y="'+(y-5)+'" width="24" height="10" rx="2" fill="#fff" stroke="#246394"/><rect x="'+(x-7)+'" y="'+(y-2)+'" width="14" height="4" fill="#246394"/>':
     '<circle cx="'+x+'" cy="'+y+'" r="6" fill="#e1ae64" stroke="#954711"/>')).join('')+'</svg>';
  btn.append(el('span',title));choices.append(btn);
 }
 mounting.append(choices);
 if(h.shieldMount?.startsWith('magnet'))select(mounting,'Магнитов на щит',screenModes.slice(0,3),h.shieldMount,v=>{h.shieldMount=v;delete h.shieldOverrides;ui.render();});
 mounting.append(el('div',h.shieldMount?
  'Нижний короб свободно выдвигается. Верх и передний щит соединены сверху конфирматами 7×50. Зазор только сверху 1 мм.':
  'Сохранена прежняя конструкция. Выберите крепление, чтобы перейти на свободный нижний короб.',sub));
 if(h.shieldMount?.startsWith('magnet'))mounting.append(el('div','Щиты с ПВХ по кругу, зазор 1 мм с каждой стороны. Магниты на двух брусках, планки на щите. Настроить каждый щит можно на схеме канала.',sub));
 grid.append(mounting);
 const group=el('fieldset');group.className='ai-span';group.append(el('legend','Полки и короб · вид сверху'));
 const row=el('div');row.className='kitchen-picture-choices';
 const through=h.construction==='through',mode=through?'through':h.fullShelves?'full':'duct';
 for(const [key,title] of [['duct','До зашивки'],['full','Раздельные · −5 мм'],['through','Цельные с вырезом']]){
  const deep=key!=='duct',one=key==='through',depth=deep?75:52;
  const pick=button('',()=>{
   if(one&&h.openings?.right&&!confirm('Совместить уровни по левой стороне? Отдельные отметки справа будут сняты.'))return;
   h.fullShelves=deep;h.construction=one?'through':'split';
   if(one){h.independent=false;if(h.openings)delete h.openings.right;}
   ui.render();
  });
  pick.dataset.hoodShelf=key;pick.setAttribute('aria-pressed',String(key===mode&&!!h.construction));
  pick.innerHTML='<svg viewBox="0 0 160 100" aria-hidden="true"><g stroke="#265743" stroke-width="1.5"><path d="M7 90V8H153V90" fill="#f3f6f2"/>'+
   (one?'<rect x="11" y="12" width="138" height="75" fill="#b9ddc9"/>':
    '<path d="M11 12h43v'+depth+'H11z M106 12h43v'+depth+'H106z" fill="#b9ddc9"/>')+
   '<path d="M57 12v49h46V12" fill="none" stroke="#c27b3b" stroke-width="5" '+(one?'stroke-dasharray="5 3"':'')+'/>'+
   '<circle cx="80" cy="36" r="17" stroke="#347493" fill="#c6e5f5"/></g></svg>';
  pick.append(el('span',title));row.append(pick);
 }
 group.append(row,el('div',h.shieldMount?'Полки на конфирматах 7×50. Стойки канала на внутренних эксцентриках.':h.construction?'Полки · конфирматы 7×50. Эксцентрики открываются внутрь короба. '+(through?'Между полками отдельные вкладыши.':''):'Сохранённое крепление. Выберите вариант для перехода на эксцентрики.',sub));
 if(h.levels&&!through){
  const change=button(h.independent?'Совместить по левым полкам':'Настроить левую и правую стороны отдельно',()=>{
   if(h.independent&&h.openings?.right&&!confirm('Заменить правые отметки левыми?'))return;
   h.independent=!h.independent;
   if(h.independent&&h.openings?.left)h.openings.right=structuredClone(h.openings.left);
   else if(h.openings)delete h.openings.right;
   ui.render();
  });
  change.setAttribute('aria-pressed',String(!!h.independent));change.style.margin='4px 6px 4px 0';group.append(change);
 }
 if(h.openings)group.append(button('Сбросить размеры проёмов',()=>{delete h.openings;ui.render();}));
 grid.append(group);
 field('hoodHinge','Обход зашивки петлями',h.symmetric?'both':'each',[['both','Поднимать обе симметрично'],['each','Раздельно по сторонам']],v=>h.symmetric=v==='both');
 grid.append(el('div','Высоты 288 и 182 мм взяты из образцов. Проверьте нишу по монтажной карте прибора. Все детали зашивки с ПВХ по периметру. Выход и крепление полок показаны на следующем шаге.','grid-column:1/-1;'+sub));
}
export function hoodNote(form,built){
 const n=form.querySelector('[data-hood-note]');if(!n)return;
 const s=built.spec,h=s.kitchenHood,{gaps,x}=hoodDimensions(s);
 const axes=built.hingeLocations.filter(p=>p.side==='left'||s.front.swing==='right').map(p=>p.y-s.elevation);
 n.replaceChildren(el('strong','Ось вытяжки '+x+' мм от левого края'),
  el('div',gaps.some(Boolean)?'В свету · '+[gaps[0]?'слева '+gaps[0]+' мм':'',gaps[1]?'справа '+gaps[1]+' мм':''].filter(Boolean).join(' · '):'Секция во всю ширину шкафа',sub),
  el('div','Проход Ø'+h.diameter+' мм · '+(h.symmetric&&axes.length?'оси петель от низа '+axes.join(' / ')+' мм':'петли по свободным зонам'),sub));
}

function svg(tag,attrs={},text=''){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 e.textContent=text;return e;
}
function drawing(parent,row,model,panels,active,pick,conflict){
 const left=Math.min(...row.map(b=>b.l),model?.end??Infinity),right=Math.max(...row.map(b=>b.r),model?.end??-Infinity);
 const low=Math.min(...row.map(b=>b.base)),high=Math.max(...row.map(b=>b.top),model?.cy??0);
 const scale=Math.min(656/(right-left),300/(high-low));
 const X=x=>366+(x-(right+left)/2)*scale,Y=y=>38+(high-y)*scale;
 const g=svg('svg',{viewBox:'0 0 732 '+(Y(low)+45),role:'img','aria-label':'Схема модулей без фасадов и путь воздуховода',width:'100%'});
 const rect=(l,r,b,t,fill,stroke='#577365',size=1)=>g.append(svg('rect',{x:X(l),y:Y(t),width:(r-l)*scale,height:(t-b)*scale,fill,stroke,'stroke-width':size}));
 const label=(x,y,text,color='#224738')=>g.append(svg('text',{x,y,fill:color,'text-anchor':'middle','font-size':15,'font-weight':650},text));
 for(const b of row){
  const seg=model?.route.find(v=>v.box===b),t=b.spec.thickness;
  const color=b.code===active?'#12805d':conflict?.includes(b.code)?'#bb402b':'#758c80';
  rect(b.l,b.r,b.base,b.top,seg?'#f0f7f1':'#f6f7f4',color,b.code===active?3:1.3);
  const mid=(b.l+b.r)/2;
  for(const item of panels){
   if(item.assistant_carcass?.group_id!==b.id||item.blank_axis!=='horizontal')continue;
   const y=item.elevation_mm;
   if(y<b.base||y>=b.top)continue;
   const p=item.rotation===90?item.z:item.rotation===180?-item.x:item.rotation===270?-item.z:item.x;
   rect(p-item.width/2,p+item.width/2,y,y+item.height,'#d7e2da','#819488',.7);
  }
  if(b.spec.kitchenHood&&!b.loft){
   const {start}=hoodDimensions(b.spec),h=b.spec.kitchenHood;
   for(const at of [start,start+h.bay-t])rect(b.l+at,b.l+at+t,b.base,b.base+h.rise,'#baae93');
   rect(b.l+start+t,b.l+start+h.bay-t,b.base,b.base+h.rise,'#eadfc9','#94826a');
   if(h.bay*scale>93)label(X(b.l+start+h.bay/2),Y(b.base+h.rise/2)+5,'Вытяжка '+h.bay);
  }
  if(seg?.run.cover==='horizon'){
   const roof=b.base+seg.run.y-seg.run.diameter/2-8;
   rect(b.l+t,b.r-t,roof-t,roof,'#d7a351','#a2742f');
  }
  label(X(mid),b.loft?Y(b.top)-10:Y(b.base)+23,b.code,color);
 }
 if(model){
  const {origin,end,cy,source,selected}=model,base=source.base+source.spec.kitchenHood.rise;
  const target=selected?cy:cy+Math.min(75,20/scale),width=source.spec.kitchenHood.diameter*scale;
  const path='M '+X(origin)+' '+Y(base)+' V '+Y(target)+' H '+X(end);
  for(const [size,color] of [[width+9,'#b67a29'],[width+7,'#fff0d6'],[width,'#287bbd'],[width-2,'#b5ddff']])
   g.append(svg('path',{d:path,fill:'none',stroke:color,'stroke-width':Math.max(size,1),'stroke-linejoin':'round'}));
  if(selected)g.append(svg('circle',{cx:X(end),cy:Y(cy),r:Math.max(4,width/3),fill:'#fff',stroke:'#1774b9','stroke-width':2}));
  label(X(origin),Y((base+target)/2),'↑','#115e9a');
  if(Math.abs(origin-end)*scale>50)label(X((origin+end)/2),Y(cy)+5,end>origin?'→':'←','#115e9a');
  for(const {box:b} of model.route){
   const hit=svg('rect',{x:X(b.l),y:Y(b.top),width:(b.r-b.l)*scale,height:(b.top-b.base)*scale,fill:'transparent',cursor:'pointer'});
   hit.onclick=()=>pick(b.code);g.append(hit);
  }
 }
 parent.append(g);
}

export function showDuct(ui,draft,owner,previous=null,fromEditor=false){
 const a=ui.app.adapter,stamp=assistantStamp(a),targets=ventTargets(draft.room);
 const choice={target:previous?.target||(targets.length===1?targets[0].id:targets.length?'?':''),
  height:previous?.height??0,cover:previous?.cover??'box',overrides:{},shields:{}};
 if(choice.target&&choice.target!=='?'&&!targets.some(t=>t.id===choice.target))choice.target=targets.length?'?':'';
 const d=el('dialog','','width:min(820px,96vw);max-height:93dvh;padding:18px;border:1px solid #cbd9ce;border-radius:17px;background:#fff;color:#203e31;overflow:auto;box-shadow:0 12px 58px #18342735');
 d.style.maxWidth='min(820px,96vw)';d.style.boxSizing='border-box';
 d.id='hood-route-dialog';d.setAttribute('aria-label','Вытяжка и вентиляция');
 const header=el('div','','display:flex;align-items:center;justify-content:space-between;gap:8px');
 header.append(el('h2','Короб до вентиляции','font-size:21px;margin:0'),button('Закрыть',()=>d.close()));
 const controls=el('div','','display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px;margin:14px 0');
 const plot=el('section','',box),info=el('div','','padding:12px 0'),error=el('div','','color:#ab3926;font-size:14px;line-height:1.5');
 error.setAttribute('role','alert');
 const footer=el('div','','display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;margin-top:8px');
 const apply=button('Применить',()=>{
  try{
   if(!proposal||ui.app.adapter!==a)return;
   const id=ui.change('Короб вытяжки',()=>commitHood(a,proposal,stamp));
   if(!id)return;
   d.close();d.remove();if(fromEditor)ui.dialog.close();
   ui.app.scene.cabinetSelection=id;ui.app.sync();ui.app.scene.fit('selected');
   a.status('Короб построен. Вырезов Ø'+proposal.model.source.spec.kitchenHood.diameter+' мм — '+proposal.cuts+'.');
  }catch(e){error.textContent=e.message;}
 });
 apply.className='primary';apply.style.cssText='padding:10px 24px;border-radius:9px;background:#18533f;color:#fff';
 const more=button('Другие варианты',()=>{manual=!manual;more.textContent=manual?'Скрыть варианты':'Другие варианты';render();});
 footer.append(button(fromEditor?'К размерам':'Отмена',()=>d.close()),more,apply);d.append(header,controls,plot,info,error,footer);
 let manual=false,proposal,index=0,active,variants=[];
 const firstLayout=hoodRow(draft.items,owner);
 for(const b of firstLayout.row){
  const v=b.spec.kitchenVent??(b.id===owner?previous:null);
  const run=v?.owner===owner&&v.runs.find(a=>a.tier===b.tier);
  if(run&&run.cover!==choice.cover&&run.exit!=='top')choice.overrides[b.code]=run.cover;
 }
 function show(){
  plot.replaceChildren();info.replaceChildren();apply.disabled=!proposal;apply.style.opacity=proposal?'1':'.45';
  const m=proposal?.model,entry=m?.route.find(v=>v.box.code===active)??m?.route[0];
  more.hidden=!proposal||variants.length<2&&!m.route.some(e=>e.run.exit!=='top');
  const pick=code=>{active=code;show();};
  const text=!m?'Схема шкафов':!m.selected?'Вертикально вверх':m.outside?'Над шкафами':(m.route.at(-1).box.loft?'Через антресоль':'Через верхний ряд')+(m.end<m.origin?' влево':m.end>m.origin?' вправо':' в стену');
  plot.append(el('strong',text),el('p',m?'Ø'+m.source.spec.kitchenHood.diameter+' мм · '+(m.selected?'ось от пола '+m.cy+' мм':'без нижних и боковых выходов')+' · вырезов '+proposal.cuts:'Проверьте положение вентиляции.',sub));
  drawing(plot,m?.row??firstLayout.row,m,proposal?.items??draft.items,entry?.box.code,pick,error.textContent);
  if(!m)return;
  plot.append(el('div','Голубой — воздуховод · охра — зашивка · зелёная рамка — выбранный модуль',sub));
  const buttons=el('div','','display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:8px 0');
  for(const [i,{box:b}] of m.route.entries()){
   if(i)buttons.append(el('span',b.base>m.route[i-1].box.base?'↑':m.end<m.origin?'←':'→'));
   const btn=button(b.code,()=>pick(b.code));btn.setAttribute('aria-pressed',String(b===entry.box));
   btn.style.cssText='padding:6px 15px;border:1px solid #afc7ba;border-radius:8px;'+(b===entry.box?'background:#18533f;color:white':'background:white;color:#18533f');buttons.append(btn);
  }
  const b=entry.box;
  const rows=proposal.panels.filter(p=>p.assistant_carcass.group_id===b.id&&p.elevation_mm>=b.base&&p.elevation_mm<b.top);
  const holes=rows.filter(p=>p.blank_vent).map(p=>p.name.split(' · ').slice(1).join(' · ')||p.name);
  info.append(el('strong','Изменения по модулям'),buttons,el('div',b.code+' · '+b.name),el('div',holes.length?'Вырезы Ø'+entry.run.diameter+' мм — '+holes.join(', '):'Сквозных вырезов нет',sub));
  for(const panel of rows){
   const key=panel.item_id.slice(b.id.length+1),spec=panel.assistant_carcass.spec;
   if(!screenKey(key)||!fixing(spec,key))continue;
   const setting=spec.kitchenHood??spec.kitchenVent;
   select(info,'Щит '+(key.endsWith('screen')?'поворота':Number(key.slice(-1))+1)+' · '+panel.width+' × '+panel.height+' мм',
    [['','Как в карточке'],...screenModes],setting.shieldOverrides?.[key]??'',v=>{
     const custom={...setting.shieldOverrides};
     if(v)custom[key]=v;else delete custom[key];
     const before=choice.shields[b.id];
     choice.shields[b.id]=custom;render();
     if(!proposal){
      const reason=error.textContent;
      choice.shields[b.id]=before;render();error.textContent=reason;
     }
    });
  }
  const extra=b.spec.kitchenHood?.shieldMount&&!b.loft?'Нижний короб без крепления к шкафу. Зазор сверху 1 мм. ':b.spec.kitchenHood&&!b.loft?(b.spec.kitchenHood.construction?'Полки на конфирматах 7×50, короб на внутренних эксцентриках. ':'Сохранённая схема крепежа. '):'';
  info.append(el('div',extra+(entry.run.cover==='horizon'?'Верхний горизонт и навесы опущены.':'Глубина зашивки '+entry.run.coverDepth+' мм.'),sub));
  if(manual&&entry.run.exit!=='top')select(info,'Зашивка только в '+b.code,styles,entry.run.cover,v=>{choice.overrides[b.code]=v;render();});
 }
 function render(){
  controls.replaceChildren();error.textContent='';proposal=null;
  select(controls,'Подключение',[...(targets.length?[['?','Выберите точку вентиляции']]:[]),['','Вертикально вверх'],...targets.map(t=>[t.id,(t.kind==='shaft'?'Вентшахта':'Отверстие')+' · '+t.wall.toUpperCase()+' · '+(t.offset+t.width/2)+' мм'])],choice.target,v=>{choice.target=v;choice.height=0;choice.overrides={};index=0;render();});
  if(choice.target&&choice.target!=='?'){
   select(controls,'Как закрыть трубу',styles,choice.cover,v=>{choice.cover=v;choice.overrides={};index=0;render();});
   if(targets.find(t=>t.id===choice.target)?.kind==='shaft'){
    const l=el('label','Ось на шахте от пола, мм','display:grid;gap:4px;font-size:13px;font-weight:600');
    const field=Object.assign(el('input'),{type:'number',min:0,max:draft.room.height,step:1,value:choice.height||'',placeholder:'Автоматически'});
    field.onchange=()=>{choice.height=Number(field.value);index=0;render();};l.append(field);controls.append(l);
   }
  }
  try{
   if(choice.target==='?')throw Error('Укажите нужное отверстие или шахту.');
   variants=proposals(draft,owner,choice);index=Math.min(variants.length-1,index);proposal=variants[index];
   if(manual&&variants.length>1)select(controls,'Высота поворота',variants.map((v,i)=>[i,v.model.cy+' мм · '+v.cuts+' вырезов']),index,v=>{index=Number(v);proposal=variants[index];show();});
  }catch(e){error.textContent=e.message;}
  show();
 }
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});render();d.showModal();
}

export function routeActions(ui,actions){
 const row=el('div','','display:grid;gap:6px;grid-column:1/-1');actions.append(row);let signature;
 ui.syncDuct=()=>{
  const a=ui.app.adapter,owners=hoodOwners(a.items),ownerIds=new Set(owners.map(m=>m.group_id));
  const orphan=a.items.map(p=>p.assistant_carcass?.spec.kitchenVent?.owner).find(id=>id&&!ownerIds.has(id));
  row.hidden=!owners.length&&!orphan;row.style.display=row.hidden?'none':'grid';if(row.hidden){signature=null;return;}
  const stamp=JSON.stringify([owners.map(m=>[m.group_id,m.name]),orphan,routeIssue(a.items,a.room)]);
  if(signature===stamp)return;
  signature=stamp;row.replaceChildren();
  const issue=routeIssue(a.items,a.room);if(issue)row.append(el('strong',issue,'color:#a44920;font-size:13px'));
  if(orphan)row.append(button('Убрать короб удалённой вытяжки',()=>ui.change('Убрать короб',()=>{a.state.items=routeDraft(a,orphan).items;a.notify();return true;})));
  for(const m of owners){
   const btn=button((issue?'Пересчитать короб':'Построить короб до вентиляции')+(owners.length>1?' · '+m.name:''),()=>{
    try{
     if(ui.app.workspace?.isReadOnlyClient())ui.app.workspace.client();
     const current=hoodOwners(a.items).find(o=>o.group_id===m.group_id);
     if(current)showDuct(ui,a,m.group_id,current.spec.kitchenVent);
    }catch(e){a.status(e.message);}
   });
   btn.className='ai-project-materials';row.append(btn);
  }
 };
 ui.syncDuct();
}
