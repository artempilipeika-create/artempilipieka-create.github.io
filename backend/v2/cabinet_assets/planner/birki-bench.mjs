import {el,button,mm,wholeScene} from './birki-view.mjs';

const size=values=>values.map(mm).join(' × ')+' мм';
const byPos=(a,b)=>a.pos.localeCompare(b.pos,'ru',{numeric:true})||a.copy-b.copy;
const title=p=>'№ '+(p.pos||'—')+(p.count>1?' · '+p.copy+'/'+p.count:'')+' · '+(p.role||p.kind);
const status=['Комплект определён','Уточнить перед печатью','Не хватает данных'];
function choices(label,rows){
  const sel=el('select');
  sel.setAttribute('aria-label',label);
  for(const [id,name] of rows)sel.add(new Option(name,String(id)));
  return sel;
}
function link(text,url){
  const a=el('a',text,'bench-link');a.href=url;return a;
}
function menu(list,pick,root){
  const sel=choices('Открыть модуль',list.map(q=>[q.pick,q.code+' · '+q.count+' дет.']));
  sel.value=String(list.find(q=>q.current)?.pick);
  sel.onchange=()=>pick(Number(sel.value),'unit');
  root.append(sel);
}

export function unitPage(root,data,list,act){
  const mod=list.find(q=>q.current),wrap=el('section','','box unit-page'),scene=el('div'),menuRow=el('div','','row controls');
  menu(list,act.pick,menuRow);
  menuRow.append(button('Место в проекте',act.whole,'green'),button('Карта помещения',act.room));
  const controls=el('div','','unit-actions');
  controls.append(button('Сборка по шагам',()=>act.pick(mod.pick,'steps')),button('Комплект фурнитуры',()=>act.pick(mod.pick,'hardware')),
    button('Сборочный чертёж А3',()=>act.download('unit'),'green'),button('Рентген А3',()=>act.download('xray')));
  wrap.append(el('h2',mod.code+' · Сборка модуля'),menuRow,controls,scene,el('h3','Детали по позициям'));
  const panels=el('div','','module-parts');
  for(const q of [...mod.parts].sort(byPos)){
    const b=button(title(q),()=>act.pick(q.pick));b.append(el('span',size(q.dim),'caption'));panels.append(b);
  }
  wrap.append(panels);root.replaceChildren(wrap);root.hidden=false;
  const stop=wholeScene(scene,data,false,{pick:act.pick,unit:true});
  return ()=>{stop();root.replaceChildren();root.hidden=true};
}

function scheme(plan,axis,selected,change){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const w=plan.size[0],h=plan.size[axis],k=Math.min(650/w,285/h);
  const x=v=>32+v*k,y=v=>20+(axis===1?h-v:v)*k;
  svg.setAttribute('viewBox','0 0 '+(w*k+64)+' '+(h*k+46));
  function tag(name,attrs,note=''){
    const a=document.createElementNS(svg.namespaceURI,name);
    for(const [key,value] of Object.entries(attrs))a.setAttribute(key,value);
    a.textContent=note;svg.append(a);return a;
  }
  const seq=[...plan.units].sort((a,b)=>Number(a===selected)-Number(b===selected));
  const labels=[];
  for(const q of seq){
    const u=x(q.at[0]),v=y(q.at[axis]+(axis===1?q.size[axis]:0));
    const a=q.size[0]*k,b=q.size[axis]*k,on=q===selected;
    const rect=tag('rect',{x:u,y:v,width:a,height:b,stroke:on?'#125ccb':'#5f8076',fill:on?'#cae2ff':'#e0efe8',
      'fill-opacity':on?.76:.26,'stroke-width':on?3:1.3});
    rect.onclick=()=>change(plan.units.indexOf(q));
    if(a>31&&b>17)labels.unshift({cx:u+a/2,cy:v+b/2,code:q.code,on,a});
  }
  const taken=[];
  for(const {cx,cy,code,on,a} of labels){
    const font=Math.min(19,a/code.length*1.5),half=font*code.length*.37;
    if(taken.some(([x,y,d])=>Math.abs(x-cx)<d+half&&Math.abs(y-cy)<21))continue;
    taken.push([cx,cy,half]);
    tag('text',{x:cx,y:cy+5,'font-size':font,'font-weight':on?'bold':'normal',
      'text-anchor':'middle','pointer-events':'none',fill:on?'#124e9e':'#184339'},code);
  }
  for(const q of seq)for(const r of q.rails)tag('circle',{cx:x(r.at[0]),cy:y(r.at[axis]),r:4,fill:'#b6700c','pointer-events':'none'});
  return svg;
}

export function roomPage(root,plan,act,selected){
  const wrap=el('section','','box room-page'),tools=el('div','','row'),figure=el('div','','plan-view'),notes=el('div','','mount-intro');
  let axis=2;
  const sel=choices('Порядок установки',plan.units.map((q,i)=>[i,(i+1)+'. '+q.code+' · '+q.stage]));
  const top=button('План сверху',()=>{axis=2;paint()}),front=button('Вид спереди',()=>{axis=1;paint()});
  tools.append(top,front,button('Карта А3',act.download,'green'));
  if(act.done)tools.append(button('Назад',act.done));
  const help=el('p',plan.base?'Привязки от стен и пола по сохранённым отступам.':'Стены и пол не заданы. Отсчёт от габарита мебели.','caption');
  wrap.append(el('h2','Монтаж · '+size(plan.size)),help,tools,figure,el('p','Охра · точки установки шин, не места сверления стены.','caption'),sel,notes,el('p',plan.note,'caption'));
  function paint(index=Number(sel.value)){
    sel.value=String(index);
    const q=plan.units[index],base=plan.base||[0,0,0];
    top.setAttribute('aria-pressed',String(axis===2));front.setAttribute('aria-pressed',String(axis===1));
    figure.replaceChildren(scheme(plan,axis,q,paint));
    const at=p=>(plan.base?['от левой стены','от пола','от задней стены']:['слева','снизу','сзади']).map((v,i)=>v+' '+mm(p[i]+base[i])).join(' · ')+' мм';
    notes.replaceChildren(el('strong',q.code+' · '+size(q.size)),el('p',at(q.at)),el('p',q.tip));
    for(const r of q.rails)notes.append(el('p','Шина '+r.sku+' · '+at(r.at)));
    for(const s of [...q.joins,...q.notes])notes.append(el('p',s,'caption'));
    notes.append(button('Открыть '+q.code,()=>act.pick(q.pick,'unit'),'green'));
  }
  sel.onchange=()=>paint();
  root.replaceChildren(wrap);root.hidden=false;
  paint(Math.max(0,plan.units.findIndex(q=>q.pick===selected)));
  return ()=>{root.replaceChildren();root.hidden=true};
}

export async function checks(root,r,act,selected){
  const base='/'+r.release_id;
  const body=el('div','','guide-content');
  root.replaceChildren(el('h2','Проверка перед печатью'),body);
  const live=r.published_at&&!r.revoked_at,active=()=>body.isConnected&&act.active();
  const url=act.api+base;
  const row=el('div','','row');
  const m=el('div','','guide-content'),statusLine=el('div','','check-note'),detail=el('div','','guide-content');
  const pack=button('Карта помещения',async()=>{
    try{
      const data=await act.request(base+'/room');
      if(!active())return;
      roomPage(m,data,{download:()=>{location.href=url+'/sheets/room'},pick:n=>act.pick(n),done:()=>m.replaceChildren()},Number(modules?.value));
    }catch(e){if(active())act.problem(e)}
  });
  row.append(pack,link('Карта А3',url+'/sheets/room'));
  if(live)row.append(link('Все бирки модулей · 100 × 70 мм',url+'/slips'));
  const hint=el('p','Сверяются позиции, обработка и крепления в модели. Ручные связи не добавляют отверстий.','caption');
  const picker=el('div','','row');
  body.append(el('p','Сверяем комплект…'));
  let modules,report;
  const fieldset=el('details','','datum');
  async function save(path,data){
    try{
      const next=await act.request(base+path,act.post(data));
      if(!active())return;
      render(next,Number(modules.value));
      hint.textContent=(path==='/datum'?(next.base?'Отступы сохранены.':'Привязка сброшена.'):
        data.method?'Связь сохранена.':'Связь удалена.')+' Ручные связи не добавляют отверстий.';
      act.refresh();
    }catch(e){if(active())act.problem(e)}
  }
  function render(next,num){
    report=next;
    statusLine.dataset.level=next.level;
    statusLine.textContent=status[next.level]+' · готовы '+next.counts[0]+' · уточнить '+next.counts[1]+' · нет данных '+next.counts[2];
    if(!next.modules.length){body.replaceChildren(statusLine);return}
    modules=choices('Выберите модуль',next.modules.map(q=>[q.pick,q.code+' · '+status[q.level]]));
    const initial=next.modules.find(q=>q.members.includes(num))||next.modules.find(q=>q.level===next.level)||next.modules[0];
    modules.value=String(initial.pick);
    modules.onchange=show;
    fieldset.replaceChildren(el('summary','Привязка габарита мебели к помещению'));
    const form=el('div','','row');
    const inputs=['От левой стены','От пола','От задней стены'].map((t,i)=>{
      const label=el('label',t+', мм'),inp=el('input');inp.type='number';inp.step='0.1';inp.min='0';inp.max='100000';inp.required=true;
      inp.value=next.base?.[i]??'';label.append(inp);form.append(label);return inp;
    });
    if(!r.revoked_at)form.append(button('Сохранить отступы',()=>{
      if(inputs.every(f=>f.reportValidity()))save('/datum',{offsets:inputs.map(f=>f.valueAsNumber)});
    }),button('Сбросить привязку',()=>save('/datum',{offsets:null})));
    fieldset.append(el('p','Укажите расстояния до крайних точек всей мебели, включая цоколь и столешницу.','caption'),form);
    body.replaceChildren(statusLine,hint,row,fieldset,picker,m,detail);
    show();
  }
  function show(){
    m.replaceChildren();
    const q=report.modules.find(v=>v.pick===Number(modules.value));
    const at=n=>r.parts[n-1];
    const label=n=>title(at(n))+' · '+size(at(n).dim);
    picker.replaceChildren(modules);
    if(live){
      picker.append(link('Бирка '+q.code,url+'/slips?panel='+q.pick));
      const a=link('Открыть сборку '+q.code,r.origin+'/b#unit.'+at(q.pick).token);a.target='_blank';a.rel='noopener noreferrer';picker.append(a);
    }
    const issues=el('details','','issue-list');
    issues.append(el('summary',q.code+' · '+(q.issues.length?'Проверить · '+q.issues.length:'Замечаний нет')));
    for(const i of q.issues){
      const b=button(title(at(i.pick))+' · '+i.reason,()=>{act.pick(i.pick);from.value=String(i.pick);rebuild()});
      b.dataset.level=i.level;issues.append(b);
    }
    const manual=el('details','','joint-edit');
    manual.append(el('summary','Связи технолога · '+q.manual.length));
    const from=choices('Деталь',q.members.map(n=>[n,label(n)]));
    if(q.members.includes(selected))from.value=String(selected);
    let to;
    const targets=el('label','Ответная деталь');
    function rebuild(){
      const available=q.members.filter(n=>n!==Number(from.value));
      to=choices('Ответная деталь',[['','Выберите ответную деталь…'],...available.map(n=>[n,label(n)])]);
      targets.replaceChildren(document.createTextNode('Ответная деталь'),to);
    }
    from.onchange=rebuild;rebuild();
    const how=choices('Способ соединения',[['','Выберите способ…'],...Object.entries(report.methods)]);
    const repeat=el('input');repeat.type='checkbox';
    const remember=el('label','','repeat');remember.append(repeat,document.createTextNode('Применять в новых загрузках при совпадении конструкции, присадки и фурнитуры'));
    const changes=el('div','','guide-content');
    for(const v of q.manual){
      const record=el('div','','row');
      record.append(el('span',title(at(v.a))+' ↔ '+title(at(v.b))+' · '+v.title+(v.inherited?' · из образца':v.reuse?' · образец':'')));
      if(!r.revoked_at)record.append(button('Убрать',()=>save('/joint',{a:v.a,b:v.b,method:'',reuse:false})));
      changes.append(record);
    }
    if(!r.revoked_at&&q.members.length>1){
      const a=el('label','Деталь');a.append(from);to.required=how.required=true;
      const run=button('Сохранить связь',()=>{
        to.required=true;
        if(!to.reportValidity()||!how.reportValidity())return;
        save('/joint',{a:Number(from.value),b:Number(to.value),method:how.value,reuse:repeat.checked});
      },'green');
      changes.append(a,targets,how,remember,run);
    }
    manual.append(changes);
    detail.replaceChildren(issues,manual);
  }
  try{
    const next=await act.request(base+'/check');
    if(active())render(next,selected);
  }catch(e){if(active())body.replaceChildren(el('p',e.message,'warning'),button('Повторить проверку',()=>checks(root,r,act,selected)))}
}
