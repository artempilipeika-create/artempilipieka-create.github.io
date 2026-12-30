import {edgingModes,standardEdging} from './edging.mjs';
const fmt=n=>String(Number((+n).toFixed(2))).replace('.',',');
const node=(tag,cls,label='')=>Object.assign(document.createElement(tag),{className:cls,textContent:label});
const button=(caption,run,active=false)=>{
 const b=node('button','',caption);b.type='button';b.onclick=run;
 b.setAttribute('aria-pressed',String(active));return b;
};
const keys={side:'side',bottom:'base',rail:'rail',shelf:'shelf',divider:'partition',drawer:'drawer',front:'front'};

export function workshop(entry,initial,common,bodies,cabinetOffsets,offsets){
 let type='lower',part='side',drawingMode='surface',tab=0,full=false;
 const rows={lower:structuredClone(initial.lowerEdging),upper:structuredClone(initial.upperEdging)};
const parts={side:'Боковины',bottom:'Дно и крыша',cap:'Дно и крыша',rail:'Царги',shelf:'Съёмные полки',divider:'Перегородки',drawer:'Стенки шуфляд',front:'Фасады ЛДСП',plinth:'Цоколь ЛДСП'}
const group=t=>t==='lower'?['side','bottom','rail','shelf','divider','drawer','front','plinth']:['side','bottom','shelf','divider','front']
const names=t=>t==='lower'?'Нижние тумбы':'Верхние шкафы'
const edges=k=>k==='front'||k==='plinth'?['Снизу','Сверху','Слева','Справа']:['side','divider','drawer'].includes(k)?['Спереди','Сзади','Снизу','Сверху']:['Спереди','Сзади','Слева','Справа']
const preset=(k,mode)=>['front','plinth','shelf'].includes(k)||mode==='premium'?'1111':mode==='economy'?'1000':['side','divider','bottom','cap'].includes(k)?'1011':'1000'
const needs=(r,k)=>['front','shelf','plinth'].includes(k)?'1111':((['side'].includes(k)&&['sides','quarter','perimeter'].includes(r.rear.layout))||(['bottom','cap','rail'].includes(k)&&r.rear.layout==='perimeter'))&&(r.edging.mode!=='economy'||r.rear.layout==='quarter')?'0100':'0000'
const text=(x,y,msg,cls='measure',anchor='middle')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" dominant-baseline="middle">${msg}</text>`
function art(contents){
 return `<svg class="blueprint" viewBox="0 0 540 376" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="oak05" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f8f2e7"/><stop offset="1" stop-color="#d5c6ae"/></linearGradient>
 <linearGradient id="face05" x2=".95" y2=".55"><stop stop-color="#f4f2e9"/><stop offset="1" stop-color="#c1c2b5"/></linearGradient>
 <pattern id="slice05" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#d9c6a9"/><path d="M2 0L0 2M0 8L8 0M6 11L11 6" stroke="#ae936d" stroke-width=".8"/></pattern>
 <filter id="sh05" x="-35%" y="-50%" width="180%" height="220%"><feDropShadow dx="3" dy="15" stdDeviation="11" flood-color="#3a2f1e" flood-opacity=".22"/></filter>
 </defs>${contents}</svg>`
}
const dim=(x,y,x2,y2,caption,offset=-14)=>{let v=x===x2,X=(x+x2)/2,Y=(y+y2)/2;return `<g class="dimline"><path d="M${x} ${y}L${x2} ${y2} M${x-4} ${y+4}l8 -8 M${x2-4} ${y2+4}l8 -8"/></g>${v?'<g transform="rotate(-90 '+X+' '+Y+')">':''}${text(X,Y+offset,caption)}${v?'</g>':''}`}
function chip(k){
 const hi=k===part
 const line=d=>`<path d="${d}" fill="${hi?'#266249':'#80958a'}" stroke="none"/>`
 return `<svg width="37" height="37" viewBox="0 0 40 40" fill="none" stroke="${hi?'#426859':'#869289'}" stroke-linejoin="round" stroke-width="1.2"><path d="M5 10L14 5L35 9V31L26 36L5 32Z M5 10L26 14L35 9M26 14V36 M5 32L14 27V5 M14 27L35 31"/>
 ${line(({side:'M5 10L14 5V27L5 32Z',bottom:'M5 32L14 27L35 31L26 36Z',cap:'M5 10L14 5L35 9L26 14Z',shelf:'M5 21L14 16L35 20L26 25Z',divider:'M15 12L24 7V29L15 34Z',drawer:'M5 19L14 14V22L5 27Z M26 23L35 18V26L26 31Z',rail:'M5 10L26 14V18L5 14Z',front:'M5 10L26 14V36L5 32Z',plinth:'M5 29L26 33V36L5 32Z'})[k])}</svg>`
}


function carcass(){
 const r=config(),bands=r.edging.groups,upper=type==='upper',h=207,d=upper?112:158,w=249
 let svg='',fronts=part==='front'
 const xy=([x,y,z])=>[82+x+.77*z,304-y+.147*x-.4*z]
 function panel(k,x,y,z,width,height,depth,vertical=false){
 let rule=bands[k],active=part===k
 const corners=[[x,y,z],[x+width,y,z],[x+width,y+height,z],[x,y+height,z],[x,y,z+depth],[x+width,y,z+depth],[x+width,y+height,z+depth],[x,y+height,z+depth]].map(xy)
 const points=a=>a.map(i=>corners[i].join(',')).join(' ')
 let bor=active?'#885925':'#837e70',fc=active?'url(#oak05)':'url(#face05)'
 const edge=i=>rule.edges[i]==='1'?'#216149':'url(#slice05)'
 const face=(arr,col)=>`<polygon points="${points(arr)}" fill="${col}" stroke="${bor}" stroke-width=".8" stroke-linejoin="round"/>`
 const line=(arr,on)=>`<polyline points="${points(arr)}" fill="none" stroke="${on?'#196248':'#ab946d'}" stroke-width="${active?3:1.75}" stroke-linecap="round"/>`
 svg+=`<g role="button" aria-label="Выбрать · ${parts[k]}" tabindex="0" data-do="part:${k}" class="w-iso">`
 if(k==='front'||k==='plinth'){
 svg+=face([1,5,6,2],edge(3))+face([2,6,7,3],edge(1))+face([0,1,2,3],fc)+line([0,1,2,3,0],true)
 }else{
 svg+=face([1,5,6,2],vertical?fc:edge(3))+face([2,6,7,3],vertical?edge(3):fc)+face([0,1,2,3],edge(0))
 if(vertical)svg+=line([5,6],rule.edges[1]==='1')+line([1,5],rule.edges[2]==='1')
 else svg+=line([6,7],rule.edges[1]==='1')+line([7,3],rule.edges[2]==='1')
 }
 svg+='</g>'
 }
 if(!upper)panel('plinth',0,-24,14,w,24,7)
 panel('side',0,0,0,8,h,d,true)
 panel('bottom',8,0,0,w-16,8,d)
 if(part==='divider')panel('divider',w/2,8,2,7,h-16,d-7,true)
 if(part==='drawer')for(let yy of [26,101]){
  panel('drawer',19,yy,5,6,49,d-14,true);panel('drawer',w-26,yy,5,6,49,d-14,true)
 }else if(part!=='divider')panel('shelf',8,97,5,w-16,6,d-9)
 if(upper)panel('bottom',8,h-8,0,w-16,8,d)
 else {panel('rail',8,h-8,d-26,w-16,8,26);panel('rail',8,h-8,0,w-16,8,26)}
 panel('side',w-8,0,0,8,h,d,true)
 if(fronts){panel('front',0,1,-9,w/2-1,h-2,7);panel('front',w/2+1,1,-9,w/2-1,h-2,7)}
 let x=upper?24:0
 return art(`<g transform="translate(${x} -6)" filter="url(#sh05)">${svg}</g>`)
}


function board(){
 const r=config(),z=r.edging.groups[part],labels=edges(part),lock=needs(r,part)
 const xys=[[204,252,174,320],[336,121,366,52],[139,147,82,91],[401,227,456,282]]
 const pts=[[73,211,335,293],[205,80,467,162],[73,211,205,80],[335,293,467,162]]
 let u=`<g filter="url(#sh05)"><path d="M73 211L205 80L467 162V181L335 312L73 230Z" fill="url(#slice05)" stroke="#ab9b81"/>
 <path d="M73 211L205 80L467 162L335 293Z" fill="url(#face05)" stroke="#a9a697"/></g>`
 for(let i=0;i<4;i++){
 let [x,y,a,b]=xys[i],[l,t,m,n]=pts[i],on=z.edges[i]==='1',fixed=lock[i]==='1'
 let col=on?'#196248':'#9f907b'
 u+=`<g class="pickEdge" role="button" aria-label="${labels[i]}" aria-pressed="${on}" aria-disabled="${fixed}" tabindex="${fixed?-1:0}" data-do="edge:${i}">
 ${on&&(i===0||i===3)?`<path d="M${l} ${t}L${m} ${n}v19L${l} ${t+19}Z" fill="${i===0?'#26664f':'#163f31'}" stroke="#1b4f3d"/>`:''}
 <path d="M${l} ${t}L${m} ${n}" stroke="${col}" stroke-width="${on?4:2}" stroke-dasharray="${on?'none':'6 5'}"/>
 <path d="M${l} ${t}L${m} ${n}" stroke="transparent" stroke-width="32"/>
 <path d="M${x} ${y}L${a} ${b}" fill="none" stroke="${col}"/>
 <circle cx="${x}" cy="${y}" r="5" fill="${col}" stroke="white" stroke-width="2"/>
 <rect class="edgebox" x="${a-52}" y="${b-16}" rx="16" width="104" height="32" fill="${on?'#1a4939':'white'}" stroke="${on?'#1a4939':'#c6c8c0'}"/>
 ${text(a,b+1,labels[i],on?'bright':'measure')}</g>`
 }
 return art(u)
}
function groove(){
 const b=config().rear,v=b.layout,g=['sides','perimeter','quarter'].includes(v),off=v==='quarter'?0:b.offset
 const q=g?Math.min(off*6.2,212):0,c=77+q,w=b.width*7,dep=b.depth*6,y=186,h=b.thickness*7
 const bx=g?c+w-h:77-h
 let d=`<path d="M77 186${g?' H'+c+' v'+dep+' h'+w+' V186':''} H480V294H77Z" fill="url(#slice05)" stroke="#a98a5f" stroke-width="1.3"/>
 <path d="M77 296H480" stroke="#897858" stroke-width="3"/>
 ${text(360,256,'Боковина')}
 ${text(77,330,'Задний торец','minor','start')+text(480,330,'К фасаду  →','minor','end')}`
 if(v==='module')return art(d+text(270,110,'Посадку задаёт сам модуль'))
 d+=`<rect x="${bx}" y="48" height="${g?138+dep:246}" width="${h}" fill="#29604c" stroke="#133b2d"/>
 <path d="M${bx+h} 70h56" stroke="#245440"/>${text(bx+h+64,70,'ХДФ  '+b.thickness+' мм','measure','start')}`
 if(g)d+=`<path d="M${c+w} ${186+dep}H${c+w+48} M${c+w} 186H${c+w+48} M${c} ${186+dep}V310 M${c+w} ${186+dep}V310 M77 186 V125" stroke="#7b9188" fill="none" stroke-dasharray="3 4"/>
 ${dim(c+w+39,186,c+w+39,186+dep,fmt(b.depth)+' мм',24)}
 ${dim(c,307,c+w,307,fmt(b.width)+' мм',-27)}
 ${off?dim(77,138,c,138,fmt(off)+' мм'):''}`
 return art(d)
}
function plinth(){
 const v=settings,cap=v[drawingMode],h=+v.plinthHeight*.53,x=356-Math.min(v.plinth*.9,209),edge=356+Math.min(126,cap*1.6),top=114-v.worktopThickness*.75
 return art(`<path d="M78 335H485" stroke="#9e9484"/><path d="M80 114H323V${335-h}H80Z" fill="url(#face05)" stroke="#928d82"/>
 <path d="M333 119H356V${333-h}H333Z" fill="#466856" stroke="#173c2c"/>
 <path d="M80 ${top}H${edge}V114H80Z" fill="url(#slice05)" stroke="#9c876b"/>
 <path d="M${x} ${335-h}h-13V335h13z" fill="#718375" stroke="#183e30"/>
 <path d="M${x-31} ${335-h}v${h}h-19v-${h}" fill="#484b48"/>
 <path d="M356 120V42 M${edge} ${top}V42 M356 ${335-h}V357 M${x} 334V357" stroke="#7a8178" stroke-dasharray="4 4"/>
 ${text(186,102,'Столешница '+v.worktopThickness+' мм')+text(198,180,'Корпус')+text(372,188,'Фасад','minor','start')}
 ${dim(356,48,edge,48,fmt(cap)+' мм')+dim(x,353,356,353,fmt(v.plinth)+' мм')+dim(56,335-h,56,335,v.plinthHeight+' мм')}
 ${drawingMode==='surface'?'<path d="M356 142h28v6h-28" stroke="#263b32" fill="#263b32"/>':''}`)
}

 const parent=entry.parentElement;
 const rearFields=Object.fromEntries(['lower','upper'].map(t=>[t,parent.querySelector('[data-rear-tier="'+t+'"]')]));
 const opt=(root,title)=>root?.querySelector('[aria-label="'+title+'"]');
 const numeric=(ctrl,fallback)=>ctrl?.value&&Number.isFinite(+ctrl.value)?+ctrl.value:fallback;
 const current=t=>rows[t]??common()??standardEdging;
 function config(t=type){
  const b=bodies[t],rearBox=rearFields[t],custom=rearBox?.querySelector('input[type=checkbox]')?.checked;
  const read=(name,n)=>custom?numeric(opt(rearBox,name),n):n;
  const rear={layout:b.back.value,offset:numeric(b.inset,0),thickness:read('Плита задней стенки',3),width:read('Ширина выборки, мм',4),depth:read('Глубина выборки, мм',5)};
  const rule=current(t),r={rear,edging:{...rule,groups:{}}};
  for(const k of group(t)){
   const native=rule.groups?.[keys[k]],mask=needs(r,k);
   const bits=native?.edges??preset(k,rule.mode);
   r.edging.groups[k]={edges:Array.from(bits,(b,i)=>mask[i]==='1'?'1':b).join(''),thickness:native?.thickness??1};
  }
  return r;
 }
 const settings={},modal=node('dialog','forest-workshop'),nav=node('nav','fw-tabs'),tiers=node('div','fw-tiers'),body=node('div','fw-body'),foot=node('footer','fw-foot');
 modal.setAttribute('aria-label','Моё производство · Кухни');
 const head=node('header','fw-title');
 head.append(node('b','','Моё производство'),tiers,button('Закрыть ×',()=>modal.close()));
 foot.append(node('small','','Изменения попадут в форму. Сохраните вариант или примените настройки кухни.'),button('К настройкам',()=>modal.close()));
 modal.append(head,nav,body,foot);
 // Move the existing inputs temporarily. Keep their event handlers, validation and catalogue lookups.
 let restores=[];
 function take(el,slot){
  if(!el)return;
  const marker=document.createComment('production-control');el.before(marker);
  restores.push(()=>marker.replaceWith(el));slot.append(el);
 }
 const restore=()=>{for(const back of restores)back();restores=[];};
 const refresh=()=>{
  entry.replaceChildren(node('strong','','Схемы обработки кухни'));
  for(const t of ['lower','upper']){
   const edit=button(names(t),()=>{type=t;part='side';tab=0;document.body.append(modal);render();modal.showModal();});
   edit.append(node('small','',edgingModes[current(t).mode]+' · '+current(t).adhesive.toUpperCase()+' · '+(rows[t]?'свой ряд':'общее правило')));
   entry.append(edit);
  }
  entry.append(node('small','','Кромление, пазы, отступы и ручки. Пеналы сохраняют общее правило кромления.'));
 };
 modal.onclose=()=>{restore();modal.remove();refresh();};
 parent.addEventListener('change',e=>{if(e.target.closest('.edging-settings'))refresh();});
 function change(next){
  rows[type]=next;
  entry.dispatchEvent(new Event('change',{bubbles:true}));
  render();
 }
 function override(delta){
  const rule=structuredClone(current(type)),groups=rule.groups??={};
  if(delta)groups[keys[part]]={...config().edging.groups[part],...delta};
  else delete groups[keys[part]];
  if(!Object.keys(groups).length)delete rule.groups;
  change(rule);
 }
 function toggle(i){
  const r=config();
  if(needs(r,part)[i]==='1')return;
  const bits=Array.from(r.edging.groups[part].edges);
  bits[i]=bits[i]==='1'?'0':'1';override({edges:bits.join('')});
 }
 function pick(k){if(group(type).includes(k)){part=k;render();}}
 function render(){
  restore();
  tiers.replaceChildren(...['lower','upper'].map(t=>button(names(t),()=>{type=t;if(!group(t).includes(part))part='side';if(t==='upper'&&tab===2)tab=0;render();},type===t)));
  nav.replaceChildren();
  ['Кромление','Пазы и ХДФ','Цоколь и столешница','Ручки и отступы'].forEach((label,i)=>{
   if(i!==2||type==='lower')nav.append(button(label,()=>{tab=i;render();},tab===i));
  });
  const panel=node('section','fw-panel'),graphic=node('div','fw-art'),toolbar=node('div','fw-tools'),preview=node('section','fw-preview'),hint=node('small','');
  preview.append(toolbar,graphic,hint);body.replaceChildren(panel,preview);
  const select=(title,choices,value,fn)=>{
   const l=node('label','',title),s=node('select','');
   for(const [id,name] of Object.entries(choices))s.add(new Option(name,id));
   s.value=value;s.onchange=()=>fn(s.value);l.append(s);panel.append(l);
  };
  const sketch=()=>{
   if(tab===2){
    for(const [key,input] of offsets)settings[key]=numeric(input,0);
    settings.plinthHeight=numeric(opt(parent,'Высота цоколя, мм'),initial.plinthHeight??100);
    settings.worktopThickness=numeric(opt(parent,'Толщина столешницы, мм'),initial.worktopThickness??38);
   }
   graphic.innerHTML=tab===0?(full?carcass():board()):tab===1?groove():tab===2?plinth():'';
  };
  panel.oninput=panel.onchange=()=>{sketch();entry.dispatchEvent(new Event('input',{bubbles:true}));};
  if(tab===0){
   const rule=current(type),r=config(),item=r.edging.groups[part],manual=!!rule.groups?.[keys[part]];
   select('Базовый режим',edgingModes,rule.mode,mode=>change({...rule,mode}));
   select('Клей',{eva:'EVA',pur:'PUR'},rule.adhesive,adhesive=>change({...rule,adhesive}));
   const list=node('div','fw-parts');panel.append(list);
   for(const k of group(type)){
    const b=button(parts[k],()=>pick(k),k===part);
    b.insertAdjacentHTML('afterbegin',chip(k));
    b.append(node('small','',k==='plinth'?'4 торца':rule.groups?.[keys[k]]?fmt(r.edging.groups[k].thickness)+' мм':'Авто'));
    list.append(b);
   }
   if(rows[type])panel.append(button('Вернуть общее правило',()=>change(undefined)));
   toolbar.append(button('Деталь',()=>{full=false;render();},!full),button('В сборе',()=>{full=true;render();},full));
   const control=node('div','fw-tools');graphic.after(control);
   if(part!=='plinth'){
    for(const n of part==='front'?[1,2]:[.4,.8,1,2,3])control.append(button(fmt(n)+' мм',()=>override({thickness:n}),manual&&item.thickness===n));
    control.append(button('Авто',()=>override(null),!manual));
   }
   hint.textContent=parts[part]+' · '+(manual?'Своя схема.':'Пример автоматической схемы. Расчёт зависит от конструкции.')+' Зелёным отмечена кромка. '+(full?'Выберите деталь на корпусе.':'Нажмите на торец, чтобы изменить обработку. Обязательные торцы защищены.');
   const act=e=>{
    const command=e.target.closest('[data-do]')?.dataset.do;if(!command)return;
    const [what,key]=command.split(':');if(what==='part')pick(key);else toggle(Number(key));
    body.querySelector('[data-do="'+command+'"]')?.focus();
   };
   graphic.onclick=act;graphic.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();act(e);}};
  }else if(tab===1){
   take(bodies[type].back.parentElement,panel);take(bodies[type].inset.parentElement,panel);take(rearFields[type],panel);
   toolbar.append(node('strong','','Разрез боковины'));
   hint.textContent='У каждого ряда своя ширина и глубина выборки. В библиотечных модулях с ХДФ 3 мм толщина стенки фиксирована. Схема условная.';
  }else if(tab===2){
   take(cabinetOffsets,panel);
   for(const [key,label] of [['surface','С ручкой'],['profile','Gola']])toolbar.append(button(label,()=>{drawingMode=key;render();},drawingMode===key));
   hint.textContent='Отступ цоколя измеряется от фасада. Выступ столешницы зависит от типа ручки.';
  }else{
   take(bodies[type].box,panel);preview.hidden=true;
   panel.classList.add('fw-wide');
  }
  sketch();
 }
 refresh();
 return ()=>{
  const result={lowerEdging:undefined,upperEdging:undefined};
  for(const t of ['lower','upper']){
   if(!rows[t])continue;
   const rule=structuredClone(rows[t]),shown=config(t);
   for(const k of group(t))if(rule.groups?.[keys[k]])rule.groups[keys[k]]=shown.edging.groups[k];
   if(rule.mode==='economy'){
    rule.groups??={};rule.groups.shelf??={edges:'1111',thickness:1};
   }
   result[t+'Edging']=rule;
  }
  return result;
 };
}

