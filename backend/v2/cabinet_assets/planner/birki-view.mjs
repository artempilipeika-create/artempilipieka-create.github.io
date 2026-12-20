import {geometry,projection,show3d,projectPick} from './birki-model.mjs';
import {workshop} from './birki-guide.mjs';
export const mm=v=>Number(v.toFixed(2)).toLocaleString('ru-RU',{useGrouping:false});
export function el(tag,text='',cls=''){
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
export function button(text,handler,cls=''){
  const b=el('button',text,cls);b.type='button';b.onclick=handler;return b;
}
export function side(part,band){
  const [w,h]=part.dim,eps=.06;
  return ['L1 · низ','W2 · справа','L2 · верх','W1 · слева'][[
     ([x,y])=>Math.abs(y)<eps,([x])=>Math.abs(x-w)<eps,([x,y])=>Math.abs(y-h)<eps,([x])=>Math.abs(x)<eps
  ].findIndex(f=>band.points.every(f))]||'По контуру';
}
function diagram(part,width){
  const [w,h]=part.dim,W=Math.max(230,width),H=Math.min(410,Math.max(216,W*.52));
  const k=Math.min((W-94)/w,(H-92)/h);
  const x0=(W-w*k)/2,y0=(H-h*k)/2,X=x=>x0+x*k,Y=y=>y0+(h-y)*k;
  const point=([x,y])=>X(x)+','+Y(y);
  const path=part.rings.map(r=>'M'+r.map(point).join('L')+'Z').join(' ');
  let svg='<svg role="img" aria-label="Контур, кромка и видимая присадка" viewBox="0 0 '+W+' '+H+'"><path fill-rule="evenodd" d="'+path+'" stroke="#59727f" fill="#e1e9ee"/>';
  for(const band of part.edges)svg+='<polyline points="'+band.points.map(point).join(' ')+'" fill="none" stroke="#155bd4" stroke-width="4"/>';
  for(const cut of part.cuts)if(cut.length)svg+='<polyline points="'+cut.map(point).join(' ')+'" fill="#ffb356" fill-opacity="0.72" stroke="#924509" stroke-width="1.7"/>';
  for(const [x,y,z,d,depth] of part.holes){
    if(depth<=1.001)svg+='<path d="M'+(X(x)-4)+' '+Y(y)+'h8m-4 -4v8" stroke="#ad5900" stroke-width="2"/>';
    else svg+='<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="'+Math.max(2,d*k/2)+'" fill="white" stroke="#283d44" stroke-width="1.25" '+(z>.01?'stroke-dasharray="3 2"':'')+'/>';
  }
  function txt(x,y,text,angle=0){svg+='<text x="'+x+'" y="'+y+'" transform="rotate('+angle+' '+x+' '+y+')" text-anchor="middle" fill="#1e3944" font-size="12">'+text+'</text>'}
  const yy=Y(0)+15,xx=X(w)+14;
  svg+='<path stroke="#607883" d="M'+x0+' '+yy+'h'+(k*w)+'m0 -5v10M'+x0+' '+(yy-5)+'v10M'+xx+' '+y0+'v'+(k*h)+'m-5 0h10M'+(xx-5)+' '+y0+'h10"/>';
  txt(W/2,yy+18,mm(w)+' мм');txt(xx+17,H/2,mm(h)+' мм',-90);
  txt(W/2,y0-14,'L2');
  txt(x0-17,H/2+4,'W1');
  txt(W/2,Y(0)+11,'L1');txt(X(w)+15,y0-10,'W2');
  svg+='<circle cx="'+x0+'" cy="'+Y(0)+'" r="4.3" fill="#08755a"/>';
  txt(x0-10,Y(0)+11,'0');
  if(part.grain&&Math.min(w,h)*k>18){
    const a=part.grain===1?Math.min(w*k*.31,48):0,b=a?0:Math.min(h*k*.31,48);
    svg+='<path d="M'+(W/2-a)+' '+(H/2+b)+'l'+(a*2)+' '+(-b*2)+(a?'l-7 -4m7 4l-7 4':'l-4 7m4 -7l4 7')+'" stroke="#126d56" stroke-width="2" fill="none"/>';
  }
  return svg+'</svg>';
}

function compass(p){
  const c=p.compass,wrap=el('section','','orientation');
  wrap.append(el('strong','Ориентация · текстура '+c.grain),
    el('p','Пласть 1 · '+c.faces[0]+'   /   Пласть 2 · '+c.faces[1]));
  const edges=el('div','','edge-list');
  for(const a of c.edges)edges.append(el('span',a.code+' · '+a.side+' · '+a.band));
  wrap.append(edges,el('p',c.basis,'caption'));
  if(c.curve.length)wrap.append(el('p','По контуру · '+c.curve.join(', ')));
  if(!c.aligned)wrap.append(el('p','Перед модуля не подтверждён. Горизонтальные оси даны в системе модели.','caption'));
  return wrap;
}

function flatPick(figure,pick){
  if(!pick)return;
  let down;
  figure.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY,Number(e.target.dataset.pick)]},{capture:true});
  figure.addEventListener('pointerup',e=>{
    if(down?.[2]&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)pick(down[2]);
    down=null;
  });
}
function table(headers,rows){
  const t=el('table');
  for(const [i,row] of [headers,...rows].entries()){
    const tr=el('tr');
    for(const v of row)tr.append(el(i?'td':'th',String(v)));
    t.append(tr);
  }
  return t;
}
function machiningNote(p,op){
  if(op.kind==='outline')return 'Фрезеровка контура насквозь · '+mm(p.dim[2])+' мм. Размеры и радиусы на листе обработки.';
  if(!op.box)return 'Сечение не подтверждено. До обработки сверьте исходную модель в БАЗИС.';
  const labels={edge:'Паз в торце',groove:'Паз в пласти',rebate:'Четверть',bevel:'Запил 45°',window:'Сквозной вырез'};
  const edges=[['W1','W2'],['L1','L2'],['Пласть 1','Пласть 2']];
  const {axis,along,box,sign}=op,cross=3-axis-along;
  const size=i=>mm(box[i][1]-box[i][0]);
  const gap=Math.min(box[cross][0],p.dim[cross]-box[cross][1]);
  const ref=box[cross][0]>p.dim[cross]-box[cross][1]?1:0;
  const base=cross===2?'пласти '+(ref+1):edges[cross][ref];
  const stops=edges[along][0]+' — '+mm(box[along][0])+' мм, от '+edges[along][1]+' — '+mm(p.dim[along]-box[along][1])+' мм';
  const axisNote=['edge','groove'].includes(op.kind)?', до оси '+mm(gap+(box[cross][1]-box[cross][0])/2)+' мм':'';
  return labels[op.kind]+' · '+edges[axis][sign<0?1:0]+'. Ширина '+size(cross)+' мм, '+
    (op.kind==='window'?'насквозь ':'глубина ')+size(axis)+' мм, длина '+size(along)+' мм. '+
    'Отступ от '+base+' — '+mm(gap)+' мм'+axisNote+'. По длине от '+stops+'.';
}
function sheet(p,g){
  const node=el('div','','docs');
  node.append(el('h3','Деталь · '+p.dim.map(mm).join(' × ')+' мм'));
  const detail=el('div','', 'figure');
  detail.innerHTML=diagram(p,498);node.append(detail);
  if(p.edges.length)node.append(table(['Торец','Покрытие','мм'],p.edges.map(e=>[side(p,e),e.material||'Кромка',mm(e.th)])));
  node.append(el('h3','Присадка и пазы'));
  if(p.holes.length){
    node.append(el('p','Координаты в мм от нижнего левого угла контура. Z от первой пласти. Пунктиром показан вход с другой стороны.','caption'));
    node.append(table(['Вход','X','Y','Z','Ø','Глуб.'],p.holes.map(([x,y,z,d,depth,axis,sign],i)=>[
      axis===2?(sign>0?'Пласть 1':'Пласть 2'):axis===0?(sign>0?'W1':'W2'):(sign>0?'L1':'L2'),...[x,y,z].map(mm),
      ...(p.marks?.[i]?['—','Метка']: [mm(d),mm(depth)])
    ])));
  }else node.append(el('p','В модели не распознаны отверстия на этой панели.'));
  if(p.machining?.length){
    node.append(el('h3','Пазы и фрезеровка'));
    for(const op of p.machining)node.append(el('p',machiningNote(p,op)));
    node.append(el('p','Чертёж с размерами доступен в разделе «Сборка и монтаж». Перед обработкой проверьте сторону входа.','caption'));
  }else if(p.cuts.length)node.append(el('p','Сверьте сечения и глубину в БАЗИС.'));
  node.append(el('p','Схема для сборки. Показаны распознанные прямые сверления. Перед обработкой сверьте отверстия и выборки в БАЗИС.','caption'));
  node.append(el('h3','Узел и положение в изделии'));
  for(const mode of ['unit','front']){
    const figure=el('div','','figure');
    figure.innerHTML=projection(g,mode,500);
    node.append(figure);
  }
  node.append(table(['Поз.','Панели узла','Размеры, мм'],g.rows.filter(r=>!r.p.guide&&r.p.unit===p.unit).map(({p:q})=>[q.pos||'—',q.kind+(q.selected?' ✓':''),q.dim.map(mm).join(' × ')])));
  return node;
}
export function viewScene(root,parts,actions={}){
  const g=geometry(parts),p=g.picked.p;
  let step=0,cleanup=()=>{},generation=0;
  const captions=['Деталь','Узел','Чертёж','3D'];
  const unit=(p.drawer?'Ящик':'Корпус')+' · '+g.position;
  const pos='Поз. '+(p.pos||'без номера')+(p.count>1?' · экземпляр '+p.copy+' из '+p.count:'');
  const menu=el('div','','steps'),info=el('div'),figure=el('div','','figure'),body=el('div','','box');
  const headline=el('div','','bar');
  headline.append(el('h2',p.module+' · '+p.kind),el('span',pos,'badge'));
  const sub=el('p',p.dim.map(mm).join(' × ')+' мм'+(p.material?' · '+p.material:''));
  const moves=el('div','','row controls'),foot=el('div','','bar controls');
  const next=button('',()=>go((step+1)%4),'green'),key=el('span','','legend');
  const docs=el('details');docs.append(el('summary','Документы · присадка и схемы'));
  docs.ontoggle=()=>{
    if(!docs.open||docs.children.length>1)return;
    const block=sheet(p,g);
    block.append(button('Печать схем / PDF',()=>{document.body.dataset.document='yes';window.print();delete document.body.dataset.document;}));
    docs.append(block);
  };
  foot.append(key,next);
  info.setAttribute('aria-live','polite');
  captions.forEach((v,i)=>menu.append(button(v,()=>go(i))));
  if(actions.whole)headline.append(button('Вся модель',actions.whole,'green open-scene'));
  body.append(headline,sub);
  if(p.guide)body.append(el('p','Условный контур наполнения. Не передавать в распил и присадку.','warning'));
  else if(p.technical)body.append(el('p','Служебных точек исключено — '+p.technical+'. По ним не сверлить.','warning'));
  const marks=p.marks?.filter(Boolean)||[];
  const markNote=el('p','','warning');
  if(marks.length){
    markNote.textContent='Крест без окружности — только разметка. '+[...new Set(marks)].map(x=>x+' × '+marks.filter(v=>v===x).length).join(' · ')+'. Диаметр и глубина сверления не заданы.';
    body.append(markNote);
  }
  const extra=el('section','','guide');
  extra.hidden=true;
  const guide=actions.guide;
  body.append(menu);
  if(guide&&!p.guide){
    const tabs=el('div','','guide-tabs controls');
    const choices=['Соединения','По шагам','Фурнитура'];
    if(guide.cards?.length){choices.push('Монтаж');tabs.classList.add('with-mounts')}
    for(const [i,title] of choices.entries()){
      const b=button(title,()=>go(4+i));
      tabs.append(b);
    }
    body.append(tabs);
  }
  const how=p.compass?compass(p):el('div');
  body.append(info,figure,moves,how,foot,extra);
  flatPick(figure,actions.pick);
  const cards=parts.flatMap(q=>q.frame?[q.frame]:[]);
  if(cards.length){
    const show=button(p.frame?'Чертёж рамки · '+p.frame.code:'Чертежи рамок модуля',async()=>{
      try{
        const {openProduction}=await import('./modus-production.mjs');
        openProduction(cards,{qr:true});
      }catch(e){show.after(el('p',e.message,'warning'));}
    },'green');
    show.dataset.modusCard='';body.append(show);
  }
  if(actions.sheets){
    const downloads=el('div','','row controls');
    downloads.append(el('span','Модуль · А3','caption'),button('Сборка и монтаж',()=>actions.sheets('assembly')),button('Рентген 2D',()=>actions.sheets('xray')));
    body.append(downloads);
  }
  body.append(docs);
  root.replaceChildren(body);root.hidden=false;
  function go(s){
    const stamp=++generation;
    cleanup();step=s;
    moves.replaceChildren();moves.hidden=step!==3;
    body.querySelectorAll('.steps button,.guide-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s)));
    info.hidden=figure.hidden=foot.hidden=s>=4;
    how.hidden=s>=4||!p.compass;
    markNote.hidden=s>=4;
    extra.hidden=s<4;extra.replaceChildren();
    if(s>=4){
      figure.replaceChildren();
      cleanup=workshop(extra,parts,guide,s-4,{el,button,table,mm,machiningNote,downloadMount:actions.downloadMount},()=>stamp===generation);
      return;
    }
    info.replaceChildren(el('h3',[
      'Кромка и расположение отверстий',unit,'Расположение в изделии',p.module+' · '+unit
    ][s]),el('p',[
      p.compass?'Синим показана кромка. Зелёная точка — начало измерений.':p.edges.map(e=>side(p,e)+' · '+mm(e.th)+' мм').join(' / ')||'Кромка не указана в модели',
      'Схема узла в разнесённом виде',
      'Вид спереди · '+g.position+' · внешние фасады скрыты',
      'Коснитесь панели, чтобы открыть чертёж. «П» — петля. Золотом показана кромка.'
    ][s],'caption'));
    next.textContent=['К узлу →','К чертежу →','Показать в 3D →','К детали'][s];
    key.classList.add('legend');
    key.textContent=s===0?(p.edges.length?'Кромка':'Контур детали')+(p.cuts.length?' · оранжевым показаны выборки':''):p.kind+' · № '+(p.pos||'—');
    figure.replaceChildren();
    let yaw=-.48,pitch=.44,stop=()=>{};
    function draw(){
      if(stamp!==generation)return;
      figure.innerHTML=s===0?diagram(p,figure.clientWidth):projection(g,['','unit','front',controls.mode][s],figure.clientWidth,yaw,pitch);
      if(s===3)figure.firstElementChild.classList.add('spin');
    }
    const observer=new ResizeObserver(draw);
    function flat(){
      draw();observer.observe(figure);
      if(s!==3)return;
      let drag;
      figure.onpointerdown=e=>{drag=[e.clientX,e.clientY];figure.setPointerCapture(e.pointerId)};
      figure.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch=Math.max(-1.3,Math.min(1.3,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];draw()};
      figure.onlostpointercapture=figure.onpointerup=figure.onpointercancel=()=>{drag=null};
      controls.move=n=>{yaw+=n*.37;draw()};
      controls.reset=()=>{yaw=-.48;pitch=.44;draw()};
      info.lastElementChild.textContent='Упрощённый режим · вращай модель пальцем или стрелками.';
    }
    const controls={mode:'xray',pick:actions.pick};
    if(s!==3)flat();
    else{
      const modes=switches(controls,()=>{
        key.textContent=controls.mode==='colour'?'Цвет материалов':p.kind+' · № '+(p.pos||'—');
        key.classList.toggle('legend',controls.mode!=='colour');
        if(figure.querySelector('svg'))draw();
      });
      moves.append(modes,button('↶ Влево',()=>controls.move?.(-1)),button('Вправо ↷',()=>controls.move?.(1)),button('Исходный вид',()=>controls.reset?.()));
      const faces=[1,2].map(n=>button('Пласть '+n,()=>controls.face?.(n)));
      if(p.compass)moves.append(...faces);
      figure.textContent='Готовим модель…';
      const prepared=actions.module?actions.module().then(sceneData).catch(()=>g):Promise.resolve(g);
      prepared.then(model=>{if(stamp===generation)return show3d(figure,model,controls,()=>stamp===generation)})
        .then(dispose=>{if(dispose){if(stamp===generation)stop=dispose;else dispose()}})
        .catch(()=>{if(stamp===generation){for(const b of faces)b.hidden=true;flat()}});
    }
    cleanup=()=>{observer.disconnect();stop();figure.onpointerdown=figure.onpointermove=figure.onpointerup=figure.onpointercancel=figure.onlostpointercapture=null};
  }
  if(actions.start==='hinge'&&guide?.cards?.length){
    go(7);
    const idx=guide.cards.findIndex(c=>c.kind==='hinge'&&c.primary);
    const sel=extra.querySelector('select');
    if(idx>=0&&sel){sel.selectedIndex=idx;sel.onchange()}
  }else go(actions.start==='steps'?5:actions.start==='hardware'?6:0);
  return ()=>{++generation;cleanup();root.replaceChildren();root.hidden=true};
}

function switches(controls,update){
  const bar=el('div','','scene-modes');
  bar.setAttribute('role','group');bar.setAttribute('aria-label','Вид модели');
  for(const [code,title] of [['colour','В цвете'],['xray','Рентген']]){
    const b=button(title,()=>{
      controls.mode=code;
      for(const q of bar.children)q.setAttribute('aria-pressed',String(q===b));
      controls.change?.(code);update();
    });
    b.setAttribute('aria-pressed',String(code===controls.mode));
    bar.append(b);
  }
  return bar;
}

function sceneData(data){
  const parts=data.parts.map(p=>({...p,finish:data.palette[p.surface]}));
  return {...geometry(parts),meshes:data.meshes,instances:data.instances,pins:data.pins};
}

export function wholeScene(root,data,guest=false,actions={}){
  let active=true,stop=()=>{};
  const g=sceneData(data);
  const parts=g.rows.map(r=>r.p);
  const controls={mode:g.picked||actions.unit?'xray':'colour',pick:projectPick(parts,actions.pick)};
  const bar=el('div','','scene-bar'),figure=el('div','Готовим модель…','figure full-figure');
  const help=el('p','','caption'),issue=el('p','','caption'),legend=el('div','','scene-materials');
  const main=el('section','','model-stage');
  const update=()=>{
    const x=controls.mode==='xray';
    help.textContent=x&&g.picked?(actions.highlightUnit?'Синим выделен выбранный модуль.':'Синим выделена выбранная деталь.'):'Вращайте модель пальцем или мышью. Разведите два пальца, чтобы приблизить.';
    legend.hidden=x;
  };
  controls.warning=t=>{issue.textContent=t};
  const modes=switches(controls,update);
  const rotate=el('div','','scene-buttons');
  rotate.append(button('Спереди',()=>controls.front?.()),button('Общий вид',()=>controls.reset?.()));
  if(g.picked&&!actions.highlightUnit)rotate.append(button('К детали',()=>{modes.lastChild.click();controls.focus?.()}));
  bar.append(modes,rotate);
  const used=new Set(parts.filter(p=>!p.guide).map(p=>p.finish).filter(Boolean));
  for(const f of used){
    const tag=el('span','','scene-sample');
    let swatch;
    if(f.image){
      swatch=el('img');swatch.alt='';swatch.src=f.image;
      swatch.onerror=()=>{swatch.hidden=true};
    }else{
      swatch=el('canvas');swatch.width=swatch.height=30;
      const ctx=swatch.getContext('2d');ctx.fillStyle=f.colour;ctx.fillRect(0,0,30,30);
    }
    const hint={sample:' · образец',tone:' · ориентир',missing:' · условно',colour:' · тон'}[f.source]||'';
    tag.append(swatch,document.createTextNode(f.label+hint));legend.append(tag);
  }
  if(guest)main.append(el('h1','Модель для согласования'));
  main.append(bar,figure,help,legend,issue);
  if(actions.pick){
    flatPick(figure,controls.pick);
    main.insertBefore(el('p','Коснитесь детали для её чертежа. '+(parts.some(p=>p.neighbor)?'Нажмите на соседний шкаф для его сборки. ':'')+'В рентгене нажмите «П» для схемы петли.','caption'),figure);
    if(data.modules?.length&&!actions.unit){
      const modules=el('select');
      modules.setAttribute('aria-label','Перейти к модулю');
      modules.add(new Option('Открыть другой модуль…',''));
      for(const q of data.modules)modules.add(new Option(q.code+' · '+q.count+' дет.',q.pick));
      modules.onchange=()=>{if(modules.value)actions.pick(Number(modules.value),'unit')};
      main.insertBefore(modules,bar);
    }
  }
  if(data.incomplete)issue.textContent='Часть данных о фурнитуре или направлении рисунка недоступна.';
  main.append(el('p','Тон на экране и масштаб рисунка могут отличаться от образца. Показана фурнитура с сохранённой 3D-геометрией.','caption'));
  if(guest)main.append(el('p','Пришлите ответ или замечания в тот же чат, где получили ссылку.','scene-answer'));
  root.hidden=false;root.replaceChildren(main);update();
  if(actions.highlightUnit)help.textContent='Синим показан весь выбранный модуль.';
  show3d(figure,g,controls,()=>active).then(f=>{if(f){if(active)stop=f;else f()}}).catch(()=>{
    if(!active)return;
    let yaw=-.34,pitch=.32,drag;
    const draw=()=>{
      if(!active)return;
      figure.innerHTML=projection(g,controls.mode,figure.clientWidth,yaw,pitch);
      figure.firstElementChild.classList.add('spin');
    };
    issue.textContent='Упрощённый вид без WebGL. Показаны основные цвета и контуры панелей.';
    controls.reset=()=>{yaw=-.34;pitch=.32;draw()};
    controls.front=()=>{yaw=0;pitch=0;draw()};
    controls.change=draw;
    if(g.picked&&!actions.highlightUnit)rotate.lastChild.hidden=true;
    figure.onpointerdown=e=>{drag=[e.clientX,e.clientY];figure.setPointerCapture(e.pointerId)};
    figure.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch=Math.max(-1.3,Math.min(1.3,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];draw()};
    figure.onlostpointercapture=figure.onpointerup=figure.onpointercancel=()=>{drag=null};
    const ro=new ResizeObserver(draw);ro.observe(figure);draw();stop=()=>ro.disconnect();
  });
  return ()=>{active=false;stop();root.replaceChildren();root.hidden=true};
}
