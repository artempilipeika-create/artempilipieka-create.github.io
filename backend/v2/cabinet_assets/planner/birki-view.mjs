import {geometry,projection,show3d} from './birki-model.mjs';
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
  for(const cut of part.cuts)if(cut.length)svg+='<polyline points="'+cut.map(point).join(' ')+'" fill="none" stroke="#ad6b19" stroke-width="2"/>';
  for(const [x,y,z,d] of part.holes)svg+='<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="'+Math.max(2,d*k/2)+'" fill="white" stroke="#283d44" stroke-width="1.25" '+(z>.01?'stroke-dasharray="3 2"':'')+'/>';
  function txt(x,y,text,angle=0){svg+='<text x="'+x+'" y="'+y+'" transform="rotate('+angle+' '+x+' '+y+')" text-anchor="middle" fill="#1e3944" font-size="12">'+text+'</text>'}
  const yy=Y(0)+15,xx=X(w)+14;
  svg+='<path stroke="#607883" d="M'+x0+' '+yy+'h'+(k*w)+'m0 -5v10M'+x0+' '+(yy-5)+'v10M'+xx+' '+y0+'v'+(k*h)+'m-5 0h10M'+(xx-5)+' '+y0+'h10"/>';
  txt(W/2,yy+18,mm(w)+' мм');txt(xx+17,H/2,mm(h)+' мм',-90);
  txt(W/2,y0-14,'L2');
  txt(x0-17,H/2+4,'W1');
  return svg+'</svg>';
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
function sheet(p,g){
  const node=el('div','','docs');
  node.append(el('h3','Деталь · '+p.dim.map(mm).join(' × ')+' мм'));
  const detail=el('div','', 'figure');
  detail.innerHTML=diagram(p,498);node.append(detail);
  if(p.edges.length)node.append(table(['Торец','Покрытие','мм'],p.edges.map(e=>[side(p,e),e.material||'Кромка',mm(e.th)])));
  node.append(el('h3','Присадка и пазы'));
  if(p.holes.length){
    node.append(el('p','Координаты в мм от нижнего левого угла контура. Z от первой пласти. Пунктиром показан вход с другой стороны.','caption'));
    node.append(table(['Вход','X','Y','Z','Ø','Глуб.'],p.holes.map(([x,y,z,d,depth,axis,sign])=>[
      axis===2?(sign>0?'Пласть 1':'Пласть 2'):axis===0?(sign>0?'W1':'W2'):(sign>0?'L1':'L2'),...[x,y,z,d,depth].map(mm)
    ])));
  }else node.append(el('p','В модели не распознаны отверстия на этой панели.'));
  if(p.cuts.length)node.append(el('p','Траектории пазов и выборок показаны охрой. '+(p.cuts.some(s=>!s.length)?'Часть траекторий доступна только в БАЗИС.':'')));
  node.append(el('p','Схема для сборки. Показаны распознанные прямые сверления. Перед обработкой сверьте отверстия и выборки в БАЗИС.','caption'));
  node.append(el('h3','Узел и положение в изделии'));
  for(const mode of ['unit','front']){
    const figure=el('div','','figure');
    figure.innerHTML=projection(g,mode,500);
    node.append(figure);
  }
  node.append(table(['Поз.','Панели узла','Размеры, мм'],g.rows.filter(r=>r.p.unit===p.unit).map(({p:q})=>[q.pos||'—',q.kind+(q.selected?' ✓':''),q.dim.map(mm).join(' × ')])));
  return node;
}
export function viewScene(root,parts){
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
  body.append(headline,sub,menu,info,figure,moves,foot,docs);
  root.replaceChildren(body);root.hidden=false;
  function go(s){
    const stamp=++generation;
    cleanup();step=s;
    moves.replaceChildren();moves.hidden=step!==3;
    Array.from(menu.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s)));
    info.replaceChildren(el('h3',[
      'Кромка и расположение отверстий',unit,'Расположение в изделии',p.module+' · '+unit
    ][s]),el('p',[
      p.edges.map(e=>side(p,e)+' · '+mm(e.th)+' мм').join(' / ')||'Кромка не указана в модели',
      'Схема узла в разнесённом виде',
      'Вид спереди · '+g.position+' · внешние фасады скрыты',
      'Вращай модель пальцем или мышью. Сведи два пальца для уменьшения.'
    ][s],'caption'));
    next.textContent=['К узлу →','К чертежу →','Показать в 3D →','К детали'][s];
    key.textContent=s===0?(p.edges.length?'Кромка':'Контур детали'):p.kind+' · № '+(p.pos||'—');
    figure.replaceChildren();
    let yaw=-.48,pitch=.44,stop=()=>{};
    function draw(){
      if(stamp!==generation)return;
      figure.innerHTML=s===0?diagram(p,figure.clientWidth):projection(g,['','unit','front','spin'][s],figure.clientWidth,yaw,pitch);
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
    const controls={};
    if(s!==3)flat();
    else{
      moves.append(button('↶ Влево',()=>controls.move?.(-1)),button('Вправо ↷',()=>controls.move?.(1)),button('Исходный вид',()=>controls.reset?.()));
      figure.textContent='Готовим модель…';
      show3d(figure,g,controls,()=>stamp===generation).then(dispose=>{if(dispose){if(stamp===generation)stop=dispose;else dispose()}}).catch(()=>{if(stamp===generation)flat()});
    }
    cleanup=()=>{observer.disconnect();stop();figure.onpointerdown=figure.onpointermove=figure.onpointerup=figure.onpointercancel=figure.onlostpointercapture=null};
  }
  go(0);
  return ()=>{++generation;cleanup();root.replaceChildren();root.hidden=true};
}
