import {paKinds,paDefault,paLevels,paGaps,paSetGap,paCopy,paEven,paShelves,paRods,paClothes,paGrips,paGuides,paWhite,paElement,paRunner} from './pa02-fill.mjs';

export const paEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(k,v,label,pressed=false,attr='')=>'<button type="button" data-pf="'+k+'" value="'+v+'" aria-pressed="'+pressed+'" '+attr+'>'+label+'</button>';
const choices=body=>'<div class="pa-choice">'+body+'</div>';
const opt=(k,v,title,selected)=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+paEscape(title)+'</option>';
const paths={
 board:'M5 19 16 10H52L41 19H5V23H41L52 14V10M41 19V23',
 glass:'M5 20 16 10H52L41 20H5V22H41L52 12V10M21 19 30 11M26 19 35 11',
 frame:'M5 19 16 10H52L41 19H5V25H41L52 16V10M41 19V25M13 17 18 12H44L39 17H13',
 shoe:'M6 22 17 8H52L41 22H6V25H41L52 11V8M12 19V15H39V19M12 19H39',
 oval:'M6 11V21C6 27 14 27 14 21V11C14 5 6 5 6 11ZM10 7H46Q51 7 51 12V21Q51 25 46 25H10',
 rect:'M7 9H16V25H7ZM7 9 12 5H50V21L45 25H16M16 9 21 5M45 25V9H16M45 9 50 5',
 box:'M8 5H48V28H8ZM8 16H48M24 9H32M24 20H32',
 trousers:'M7 5H49V9H7ZM16 9V14L8 19V22H26V19L16 14M34 9V13L26 18M34 13 43 18V22H30',
 basket:'M7 7V26H49V7M11 12H45L42 23H14ZM12 17H44M20 12V23M28 12V23M36 12V23',
 shoePull:'M5 5V27H51V5M9 10V24H47V10M9 19H47M13 18 17 13 25 18M30 18 34 13 42 18',
 lift:'M8 27V5H48V27M13 23V10H43V23M28 10V26M12 17V25M44 17V25'
};
const img=(url,alt)=>'<img src="/account/planner/'+url+'.webp" alt="'+alt+'">';
const picture=k=>k==='trousers'||k==='lift'?img('wardrobe-fitting-photos/'+(k==='lift'?'123794':'113941'),paKinds[k]):
  '<svg viewBox="0 0 56 32" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" d="'+paths[k]+'"/></svg>';
const tag=e=>e.elite?.sku||e.variant?.split('-')[0]||e.runner?.article||e.support;
function controls(e){
  if(!e)return '<p>Выберите элемент, чтобы добавить его в свободное место. Нажмите на него на чертеже для настройки.</p>';
  const list=(k,options)=>choices(Object.entries(options).map(([v,n])=>button(k,v,n,String(e[k])===v)).join(''));
  let s='<div class="pa-between"><strong>'+e.name+' · '+tag(e)+'</strong>'+button('remove','','Убрать')+'</div>'+
    '<label>От пола до '+(paRods.includes(e.kind)?'оси штанги':e.kind==='shoe'?'низа полки у стойки':'низа элемента')+', мм<input name="pf-y" type="number" step="1" min="0" max="3000" value="'+e.y+'"></label>';
  if(e.t){
    const ts=e.kind==='frame'?[6,8,16,18]:e.kind==='glass'?[6,8]:[16,18];
    s+=choices(ts.map(t=>button('t',t,(t<10?'Стекло ':'ЛДСП ')+t,t===e.t)).join(''))+
      '<p>Раскрой '+e.parts[0].length+' × '+e.parts[0].width+' мм'+(e.frameDepth?' · рамка 500 мм':'')+(e.stop?' · PO '+e.stop+' · 15°':'')+'</p>';
  }
  if(e.runner){
    s+='<h3>Шуфляды</h3>'+choices([1,2,3,4].map(n=>button('drawers',n,n,e.drawers===n)).join(''))+
      '<h3>Направляющие · '+e.runner.length+' мм</h3>'+choices(Object.entries(paGuides).map(([v,n])=>{
        const runner=paRunner(e.cabinet.cd+30,v),sample={ball:'114797',soft:'113647',push:'113663'}[v];
        return button('rail',v,img('hardware-photos/'+sample,n)+n+'<br>'+runner.article+' · '+runner.length+' мм<br>Фото серии',e.rail===v);
      }).join(''))+
      '<h3>Открывание</h3>'+choices(Object.entries(paGrips).map(([v,n])=>button('handle',v,(v==='79080'?img('door-photos/aks-79080','AKS'):v==='push'?'':'<img src="/account/planner/modus-photos/rt-200.jpg" alt="Modus RT 200">')+n,e.handle===v)).join(''));
  }
  if(e.t>=16||e.runner)s+='<h3>Материал · '+(e.t||18)+' мм</h3><p>'+paEscape((e.material||paWhite(e.t||18)).name)+'</p>'+
    '<div class="pa-between"><input type="search" aria-label="Декор или артикул" placeholder="Декор или артикул">'+button('search','','Найти')+'</div><div class="pf-results" aria-live="polite"></div>';
  if(paRods.includes(e.kind))s+='<h3>На плечиках, мм</h3>'+list('drop',paClothes)+'<p>Длина штанги '+e.span+' мм · оставьте 60 мм над штангой.</p>';
  if(e.variant)s+='<p>AKS · '+(e.kind==='lift'?'VENTO · крепление на боковины K 46':'GRIDLI · крепление под полкой PDD')+'</p>';
  if(e.elite)s+='<p>Внутри '+e.elite.width+' мм'+(e.elite.pad?' · проставки по '+e.elite.pad+' мм':'')+' · <a target="_blank" rel="noopener" href="https://gtv.com.pl/produkt/'+e.elite.sku+'/">Комплект GTV</a></p>';
  if(e.travel)s+='<p>Свободное место перед блоком для открывания · от '+Math.ceil(e.travel+e.projection)+' мм.</p>';
  return s;
}
function drawing(levels,b,H,index){
  const blocks=levels.map(e=>{
    const title=e.name+' · '+e.y+' мм';
    const items=e.drawers?'<span class="pf-faces">'+Array.from({length:e.drawers},()=>'<i></i>').join('')+'</span>':
      e.kind==='basket'||e.kind==='shoePull'||e.kind==='lift'||e.kind==='trousers'?picture(e.kind):'';
    const hanging=e.drop?'<span class="pf-shirts" data-hang="'+e.drop+'">'+[1,2,3].map(()=>'<i></i>').join('')+'</span>':'';
    return button('level',e.index,items+hanging+'<b>↕ '+(e.t?e.support:e.name)+'</b>',e.index===index,
      'class="pf-tier pf-'+e.kind+'" data-floor="'+e.lo+'" data-thick="'+(e.hi-e.lo)+'" aria-label="'+title+'" title="'+title+'"');
  });
  const gaps=paGaps(b,H).map((g,i)=>'<label class="pf-gap" data-at="'+((g.from+g.to)/2)+'"><input aria-label="В свету '+(i+1)+'" type="number" min="0" max="'+H+'" step="1" name="pf-gap-'+i+'" value="'+g.mm+'"></label>');
  return '<div class="pf-elevation"><div class="pf-floor">'+blocks.join('')+gaps.join('')+(levels.length?'':'<span>Выберите наполнение</span>')+'</div></div>';
}
export function paintFill(ui,left,right,p,tone){
  const run=p.runs[ui.row];
  ui.bay=Math.min(run.bays.length-1,ui.bay);
  const j=ui.bay,b=run.bays[j],levels=paLevels(b),e=levels.find(a=>a.index===ui.level);
  const targets=p.runs.flatMap(r=>r.bays.map((v,i)=>[r.i,i,r.name+' · '+(i+1)+' · '+v.clear+' мм'+(v.fill?.length?' · занята':'')])).filter(([i,k])=>i!==ui.row||k!==j);
  const palette=keys=>keys.map(k=>button('add',k,picture(k)+paKinds[k]+(k==='lift'?'<br>VENTO · фото серии':k==='trousers'?'<br>113941 · фото серии':''))).join('');
  left.innerHTML='<h3>Добавить в секцию '+(j+1)+'</h3><div class="pf-grid">'+palette(Object.keys(paKinds))+'</div>'+
    '<div class="pa-between">'+button('even','','Выровнять полки',false,levels.some(x=>paShelves.includes(x.kind))?'':'disabled')+
    button('clear','','Очистить секцию',false,levels.length?'':'disabled')+'</div>'+
    '<div class="pf-editor">'+controls(e)+'</div>';
  right.innerHTML=(p.runs.length>1?choices(p.runs.map(r=>button('row',r.i,r.name,ui.row===r.i)).join('')):'')+
    '<div class="pf-bays">'+run.bays.map((v,i)=>button('bay',i,'№ '+(i+1)+' · '+v.clear,i===j)).join('')+'</div>'+
    '<div class="pa-between"><h3>Секция '+(j+1)+' · '+b.clear+' × '+p.H+' × '+b.depth+' мм</h3><label>В свету, мм</label></div>'+
    drawing(levels,b,p.H,ui.level)+'<p>Потяните за ↕ или введите просвет на чертеже. Шаг стрелками 1 мм, с Shift 10 мм.</p>'+
    (levels.length&&targets.length?'<div class="pa-between"><select aria-label="Куда скопировать">'+targets.map(([i,k,title])=>opt('',i+'-'+k,title,null)).join('')+
      '</select>'+button('copy','','Копировать')+'</div>':'')+
    (p.warnings.length?'<div class="pa-hints">'+p.warnings.map(paEscape).join('<br>')+'</div>':'')+
    '<details><summary>Детали и крепёж · вся гардеробная</summary>'+p.bill.map(a=>'<div class="pa-between"><span>'+paEscape(a.name)+'</span><b>'+a.qty+'</b></div>').join('')+'</details>';
  const area=right.querySelector('.pf-floor'),px=Math.max(408,levels.length*42);
  area.style.setProperty('--metal',tone);area.style.height=px+'px';
  const pct=v=>100*v/p.H+'%';
  for(const el of area.querySelectorAll('.pf-tier')){
    el.style.bottom=pct(+el.dataset.floor);
    el.style.height=pct(+el.dataset.thick);
    const shirts=el.querySelector('.pf-shirts');
    if(shirts)shirts.style.height=px*(shirts.dataset.hang-15)/p.H+'px';
  }
  let prev=-15;
  for(const el of area.querySelectorAll('.pf-gap')){
    prev=Math.max(prev+31,+el.dataset.at*px/p.H);
    el.style.bottom=prev+'px';
  }
  prev=px+18;
  for(const el of [...area.querySelectorAll('.pf-gap')].reverse()){
    prev=Math.min(prev-31,px-13,parseFloat(el.style.bottom));
    el.style.bottom=prev+'px';
  }
}
function addEntry(b,H,k){
  const levels=paLevels(b);
  const a=paDefault(k,k==='lift'?620:0),e=paElement(b,a);
  for(const key of ['foot','head','hi','lo'])e[key]-=a.y;
  // Try the lowest available interval, leaving room for the post shoe.
  const preferred=paRods.includes(k)||k==='trousers'?Math.round(H*.72):k==='lift'?H-1100:paShelves.includes(k)?400:180;
  const target=paShelves.includes(k)&&levels.length?levels[levels.length-1].hi+340:preferred;
  const gaps=[];
  for(let i=0;i<=levels.length;i++){
    const prev=levels[i-1],next=levels[i];
    const l=Math.ceil(Math.max(k==='lift'?620:84,(prev?.hi??(e.drop||e.variant?0:84))-e.foot,(prev?.head||0)-e.lo));
    const h=Math.floor(Math.min((next?.foot??H-76)-e.hi,(next?.lo??H-76)-e.head));
    if(h>=l)gaps.push(Math.min(h,Math.max(l,target)));
  }
  checkSpace(gaps.length);
  a.y=gaps.sort((x,y)=>Math.abs(x-target)-Math.abs(y-target))[0];
  return (b.fill??=[]).push(a)-1;
}
function checkSpace(n){if(!n)throw Error('Не хватает места по высоте. Сдвиньте элементы на чертеже.')}
async function search(ui){
  const out=ui.dialog.querySelector('.pf-results'),q=ui.dialog.querySelector('input[type=search]').value;
  const a=ui.recipe.rows[ui.row][ui.bay].fill[ui.level],t=a.t||18;
  out.textContent='Поиск…';
  try{
    const data=await ui.app.bridge.request('/catalogue/materials?q='+encodeURIComponent(q)+'&thickness='+t+'&limit=60');
    if(!out.isConnected)return;
    for(const card of data.items||[])if(card.variant_id&&+card.thickness===t)ui.app.bridge.cacheMaterial(card);
    ui.boards=(data.items||[]).filter(m=>m.variant_id&&+m.thickness===t&&/лдсп|дсп|chipboard/i.test(m.name)).map(m=>({
      id:String(m.variant_id),t,name:m.name,sku:String(m.article||m.code||m.variant_id),
      color:[m.color_hex,m.hex,m.color].find(v=>/^#[0-9a-f]{6}$/i.test(v))||(/дуб|орех/i.test(m.name)?'#bc9468':'#dedbd3')
    }));
    out.innerHTML=ui.boards.map((m,i)=>button('board',i,paEscape(m.name))).join('')||'Подходящей ЛДСП нет. Уточните запрос.';
  }catch{out.textContent='Не удалось загрузить каталог. Повторите поиск.'}
}
export function fillClick(ui,button){
  const k=button.dataset.pf,v=button.value;
  if(k==='search'){search(ui);return}
  ui.edit(r=>{
    const b=r.rows[ui.row][ui.bay],a=b.fill?.[ui.level];
    if(k==='bay'||k==='row'){ui[k]=+v;ui.level=-1;if(k==='row')ui.bay=0}
    if(k==='level')ui.level=+v;
    if(k==='add')ui.level=addEntry(b,ui.h,v);
    if(k==='remove'){b.fill.splice(ui.level,1);if(!b.fill.length)delete b.fill;ui.level=-1}
    if(k==='clear'&&confirm('Убрать всё наполнение этой секции?')){delete b.fill;ui.level=-1}
    if(k==='even')paEven(b,ui.h);
    if(k==='copy'){
      const [i,j]=ui.dialog.querySelector('select').value.split('-').map(Number),to=r.rows[i][j];
      if(to.fill?.length&&!confirm('Заменить наполнение выбранной секции?'))return;
      paCopy(b,to);ui.row=i;ui.bay=j;ui.level=-1;
    }
    if(['drawers','drop','t'].includes(k)){a[k]=+v;if(k==='t'&&a.material?.t!==a.t)delete a.material}
    if(k==='board')a.material=ui.boards[+v];
    if(k==='handle'){
      a.handle=v;if(v==='push')a.rail='push';else if(a.rail==='push')a.rail='soft';
    }
    if(k==='rail'){
      a.rail=v;if(v==='push')a.handle='push';else if(a.handle==='push')a.handle='79080';
    }
  });
}
export function fillInput(ui,name,v){
  ui.edit(r=>{
    const b=r.rows[ui.row][ui.bay];
    if(name==='pf-y')b.fill[ui.level].y=v;
    else paSetGap(b,ui.h,+name.slice(7),v);
  });
}
export function moveLevel(ui,i,dy){
  ui.edit(r=>{r.rows[ui.row][ui.bay].fill[i].y+=dy;ui.level=i});
}
