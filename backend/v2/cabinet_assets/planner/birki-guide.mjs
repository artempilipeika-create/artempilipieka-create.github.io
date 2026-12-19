import {geometry,projection,show3d} from './birki-model.mjs';
import {mounts} from './birki-mounts.mjs';

const faces=[['W1','W2'],['L1','L2'],['Пласть 1','Пласть 2']];
const names={pin:'Установите держатель в стойку. Опустите полку на опору.',
  manual:'Связь указал технолог. Отверстия и количество крепежа от неё не меняются.',
  groove:'Заведите стенку в паз до закрытия корпуса.',
  hinge:'Совместите чашку на фасаде и ответное крепление на стойке.',
  confirmat:'Установите конфирмат через сквозное отверстие первой детали в ответное отверстие второй.',
  eccentric:'Установите шток в первую деталь. Совместите его с торцевым отверстием второй и зафиксируйте эксцентриком.',
  dowel:'Совместите отверстия под шкант и соедините детали по общей оси.'};
const ref=p=>'№ '+(p.pos||'—')+(p.count>1?' ('+p.copy+'/'+p.count+')':'')+' · '+p.kind;
const title=m=>[m.name,m.size,m.sku?'арт. '+m.sku:''].filter(Boolean).join(' · ');
const entries=(p,holes,mm)=>holes.map(h=>{
  const [,,,d,depth,axis,sign]=h;
  const dims=[0,1,2].filter(i=>i!==axis).map(i=>mm(h[i])+' от '+(i===2?'пласти 1':faces[i][0]));
  const bore=depth<=1.001?'Разметка центра':('Ø'+mm(d)+(depth>=p.dim[axis]-.001?' сквозное':' · глуб. '+mm(depth)));
  return faces[axis][Number(sign<0)]+' · '+bore+' · '+dims.join(', ');
});

function symbol(kind){
  const stroke='stroke="#754314" stroke-width="2" fill="#ffdb9c"';
  const paths={
    dowel:'M-24 -6h48v12h-48z M-21 -2h42M-21 2h42',
    pin:'M-21 -5h42v10h-42z M0 -10v20 M4 -8h19',
    eccentric:'M-29 -3h32v6h-32zM-24 -6v12M-19 -6v12 M3 0a12 12 0 1 0 24 0a12 12 0 1 0 -24 0 M10 -5l10 10M10 5l10 -10',
    hinge:'M-26 -13h11v7h29v-7h10v26H14V6h-29v7h-11z M-10 -6V6M8 -6V6',
    groove:'M-24 -21h14v14h-7V7h7v14h-14zM-5 -4h33v8H-5z',
    angle:'M-18 -14h7v21h29v7h-36z',
    screw:'M-24 -10h4l7 6h28l10 4l-10 4h-28l-7 6h-4z M-9 -5l3 10M-2 -5l3 10M5 -5l3 10M12 -5l3 10'
  };
  return '<path '+stroke+' d="'+(paths[kind]||(['confirmat','bolt','nail'].includes(kind)?paths.screw:'M-15 -8h30v16h-30z'))+'"/>';
}

// Both outlines are in the same W1 / L1 basis as the label, even for rear entries.
// Leaders connect the *selected* hardware occurrence, never all holes on both boards.
export function jointDrawing(panels,mount){
  let drawing='<svg role="img" aria-label="Разнесённый узел. Точки одного крепления" viewBox="0 0 420 224">';
  panels.forEach((p,j)=>{
    const [w,h]=p.dim,scale=Math.min(129/w,151/h);
    const ox=90+j*240,oy=108,X=x=>ox+(x-w/2)*scale,Y=y=>oy+(h/2-y)*scale;
    const ring=p.rings.map(loop=>'M'+loop.map(([x,y])=>X(x)+','+Y(y)).join('L')+'Z').join(' ');
    const ink=p.selected?'#1458bb':'#32574b',tint=p.selected?'#e1edff':'#e2efe9';
    const pos=String(p.pos||'—').replace(/[^МMЦСТ0-9. —-]/g,'');
    drawing+='<path d="'+ring+'" fill-rule="evenodd" fill="'+tint+'" stroke="'+ink+'" stroke-width="1.8"/>';
    const holes=mount.ends[j];
    const groove=!j&&mount.groove?.box;
    if(groove){
      const [[a,b],[c,d]]=groove;
      drawing+='<rect x="'+X(a)+'" y="'+Y(d)+'" width="'+Math.max(3,(b-a)*scale)+'" height="'+Math.max(3,(d-c)*scale)+'" fill="#b8690b"/>';
    }
    const [x,y]=holes[0]||(groove?groove.slice(0,2).map(([a,b])=>(a+b)/2):[j?0:w,h/2]);
    drawing+='<path d="M'+X(x)+' '+Y(y)+'L'+(j?248:172)+' 108" fill="none" stroke="#996526" stroke-dasharray="4 3" stroke-width="1.7"/>';
    for(const [a,b,,d,depth] of holes){
      const cx=X(a),cy=Y(b);
      drawing+=depth<=1.001?'<path d="M'+(cx-5)+' '+cy+'h10m-5 -5v10" stroke="#ad5900" stroke-width="2.5"/>':
        '<circle cx="'+cx+'" cy="'+cy+'" r="'+Math.max(4,d*scale/2)+'" fill="#fcbd55" stroke="#703f13" stroke-width="1.8"/>';
    }
    drawing+='<g text-anchor="middle" fill="'+ink+'" font-size="16"><text x="'+ox+'" y="19" font-weight="700">'+(j?'Б':'А')+' · № '+pos+'</text>'+
      '<text x="'+ox+'" y="214" font-size="14">'+[w,h].map(n=>Number(n).toLocaleString('ru-RU',{useGrouping:false})).join(' × ')+'</text></g>';
  });
  const direction=mount.type==='pin'?'M210 130v25m-6 -6l6 6 6 -6':
    ['groove','eccentric'].includes(mount.type)?'M234 146h-48m7 -6l-7 6 7 6':
    ['confirmat','screw','bolt','nail'].includes(mount.type)?'M186 146h48m-7 -6l7 6 -7 6':
    'M176 146h26m-6 -6l6 6 -6 6M244 146h-26m6 -6l-6 6 6 6';
  return drawing+'<g transform="translate(210 108)">'+symbol(mount.type)+'</g><path stroke="#155644" stroke-width="2.6" d="'+direction+'" fill="none"/></svg>';
}

export function workshop(root,parts,guide,mode,ui,alive){
  const {el,button,table,mm,machiningNote}=ui;
  const selected=parts.find(p=>p.selected),pos=parts.indexOf(selected);
  const {items,steps,joints,notes}=guide;
  const add=(...nodes)=>root.append(...nodes);
  const caption=text=>el('p',text,'caption');
  const label=(title,choices,oninput)=>{
    const box=el('label',title,'controls'),sel=el('select');
    choices.forEach((name,i)=>{const o=el('option',name);o.value=String(i);sel.append(o)});
    sel.onchange=()=>oninput(Number(sel.value));box.append(sel);return [box,sel];
  };
  let release=()=>{};
  if(mode===0){
    add(el('h3','Соединения детали'));
    if(!joints.length)add(el('p','Парный узел не подтверждён. Сверьте присадку и крепление по чертежу.','warning'));
    const group=el('div','','guide-content');
    function open(index){
      const pair=joints[index],boards=pair.parts.map(i=>parts[i]);
      const content=el('div','','guide-content');
      group.replaceChildren();
      function render(num){
        const m=pair.mounts[num],pic=el('div','','figure');
        pic.innerHTML=jointDrawing(boards,m);
        const link=el('div','','guide-ends');
        boards.forEach((p,i)=>{
          const node=el('section','','guide-end'+(p.selected?' selected':''));
          node.append(el('strong',(i?'Б':'А')+' · '+ref(p)));
          for(const row of entries(p,m.ends[i],mm))node.append(el('p',row));
          if(m.groove)node.append(el('p',i?'Толщина стенки '+mm(p.dim[2])+' мм':machiningNote(p,m.groove)));
          if(i&&m.type==='pin')node.append(el('p','Опирается на держатель'));
          link.append(node);
        });
        content.replaceChildren(el('strong',(num+1)+' / '+pair.mounts.length+'   '+title(m)),pic,link,
          el('p',names[m.type]||'Совместите точки одного крепления. Проверьте сторону установки.'),
          caption('Схема условная. Синим показана деталь с бирки. Размеры в мм от W1 слева, L1 снизу и пласти 1. У крестов задан только центр.'));
      }
      if(pair.mounts.length>1)group.append(label('Место крепления',pair.mounts.map((m,i)=>(i+1)+' · '+title(m)),render)[0]);
      group.append(content);render(0);
    }
    if(joints.length){
      add(label('Ответная деталь',joints.map(j=>ref(parts[j.parts.find(i=>i!==pos)])),open)[0],group);open(0);
    }
  }else if(mode===1&&steps.length){
    const panels=parts.map(p=>({...p,finish:undefined}));
    const figure=el('div','','figure'),summary=el('div','','guide-content');
    const controls={mode:'xray'},bar=el('div','','bar controls');
    const back=button('← Назад',()=>move(index-1)),next=button('Далее →',()=>move(index+1),'green');
    const count=el('span','','badge');bar.append(back,count,next);
    const [selector,sel]=label('Порядок сборки',steps.map((s,i)=>(i+1)+' · '+s.title),move);
    const print=el('ol','','guide-paper');
    for(const step of steps)print.append(el('li',step.title+'. '+step.note+' '+step.parts.map(i=>ref(parts[i])).join(', ')));
    add(selector,bar,summary,figure,caption('Синим выделены детали этого шага. Сборку можно вращать пальцем.'),print);
    let index=0,flat=false,yaw=-.48;
    function draw(){
      const scene=geometry(panels);scene.picked=null;
      figure.innerHTML=projection(scene,'xray',figure.clientWidth,yaw);
    }
    function move(i){
      index=i;sel.value=String(i);
      const step=steps[i],wanted=new Set(step.parts);
      panels.forEach((p,j)=>{p.selected=wanted.has(j)});
      back.disabled=!i;next.disabled=i===steps.length-1;
      count.textContent='Шаг '+(i+1)+' из '+steps.length;
      summary.replaceChildren(el('h3',step.title),el('p',step.note),
        el('p',step.parts.map(j=>'№ '+(parts[j].pos||'—')+(parts[j].count>1?' ('+parts[j].copy+'/'+parts[j].count+')':'')).join(' · '),'legend'));
      if(flat)draw();else controls.change?.('xray');
    }
    move(0);
    show3d(figure,geometry(panels),controls,alive).then(stop=>{
      if(!alive())stop?.();else if(stop)release=stop;
    }).catch(()=>{
      if(!alive())return;
      flat=true;draw();let start;
      figure.onpointerdown=e=>{start=e.clientX;figure.setPointerCapture(e.pointerId)};
      figure.onpointermove=e=>{if(start!=null){yaw+=(e.clientX-start)*.01;start=e.clientX;draw()}};
      figure.onlostpointercapture=()=>{start=null};
    });
  }else if(mode===3){
    mounts(root,guide.cards,ui,label);
  }else if(mode===2){
    add(el('h3',selected.module+' · Фурнитура'),caption('По сохранённой модели. Единица учёта указана в последнем столбце.'));
    if(items.length)add(table(['Наименование','Артикул','Кол-во'],items.map(v=>[[v.name,v.size].filter(Boolean).join(' · '),v.sku||'—',v.qty+' '+v.unit])));
    else add(el('p','У этого модуля нет распознанной фурнитуры.'));
  }
  for(const note of notes)if(mode===2||!items.length||!steps.length)add(el('p',note,'warning'));
  if(mode||joints.length)add(button(mode===1?'Печать всех шагов':'Печать / PDF',()=>{
    document.body.dataset.document='guide';
    try{window.print()}finally{delete document.body.dataset.document}
  },'controls'));
  return ()=>release();
}
