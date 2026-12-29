import {paintFill,fillClick,fillInput,moveLevel,paEscape} from './pa02-fill-ui.mjs';
import {paPlan,paFreeRun,paLayout,paDepth,paSpan,paShapes,paMounts,paColors,paMetal,paSetClear,paMove,paDistribute} from './pa02-plan.mjs';

export const paPhotos={
  straight:'dressing-pa02-straight',left:'dressing-pa02-l-left',right:'dressing-pa02-l-right',
  u:'dressing-pa02-u',parallel:'dressing-pa02-parallel'
};

export function paPicture(){
  const el=document.createElement('canvas');
  el.width=el.height=420;el.setAttribute('aria-hidden','true');
  const g=el.getContext('2d');
  const rect=(x,y,w,h,tone)=>{g.fillStyle=tone;g.fillRect(x,y,w,h)};
  const gradient=(x,w,a,b)=>{
    const l=g.createLinearGradient(x,0,x+w,0);l.addColorStop(0,a);l.addColorStop(1,b);return l;
  };
  rect(0,0,420,420,gradient(0,420,'#ece8e1','#f9f8f4'));
  rect(0,343,420,77,'#dbd3c7');
  for(const x of [68,211,354]){
    const fade=g.createLinearGradient(x,0,x+28,0);
    fade.addColorStop(0,'#1b2a231c');fade.addColorStop(1,'#1b2a2300');
    rect(x,57,28,286,fade);
    rect(x-12,44,23,4,'#363c39');rect(x-9,48,17,5,'#606962');
    rect(x-7,53,14,290,gradient(x-7,14,'#5d655e','#17221f'));
    rect(x-4,53,3,289,'#121b18');rect(x+3,53,1,289,'#969d93');
    rect(x-5,342,10,9,'#272e2b');rect(x-2,351,4,10,'#7c8079');
    g.fillStyle='#18261f25';g.beginPath();g.ellipse(x+9,363,26,4,0,0,2*Math.PI);g.fill();
    rect(x-9,360,18,4,'#212a26');
  }
  g.strokeStyle='#748879';g.lineWidth=1.5;
  for(const x of [68,211]){
    g.beginPath();g.moveTo(x+15,202);g.lineTo(x+128,202);g.moveTo(x+23,197);g.lineTo(x+15,202);
    g.lineTo(x+23,207);g.moveTo(x+120,197);g.lineTo(x+128,202);g.lineTo(x+120,207);g.stroke();
  }
  return el;
}

const tile=(k,v,chosen,content)=>'<button type="button" data-pa="'+k+'" value="'+v+'" aria-pressed="'+(v===chosen)+'">'+content+'</button>';
const input=(name,title,value,min,max,ro=false)=>'<label>'+title+'<input type="number" step="1" name="'+name+'" value="'+value+'" min="'+min+'" max="'+max+'"'+(ro?' readonly':'')+'></label>';
const fmt=v=>String(Number(v.toFixed(3))).replace('.',',');
function scheme(key){
  const paths={straight:'M8 11H62',left:'M8 35V9H62',right:'M8 9H62V35',u:'M8 35V9H62V35',parallel:'M8 9H62 M8 35H62',
    ceiling:'M9 38H61 M35 37V7 M27 6H43',adjust:'M9 38H61 M35 37V15 M27 15H43 M29 5H41 M35 6V12',
    wall:'M9 38H61 M35 37V10H11 M10 3V20'};
  return '<svg viewBox="0 0 70 45" aria-hidden="true"><rect x="3" y="3" width="64" height="38" rx="3" fill="none" stroke="currentColor" opacity=".22"/><path stroke="currentColor" stroke-width="'+(Object.hasOwn(paShapes,key)?6:3)+'" fill="none" stroke-linecap="round" stroke-linejoin="round" d="'+paths[key]+'"/></svg>';
}
function footprint(p,i,tone){
  const rect=q=>'<rect x="'+q.x+'" y="'+q.z+'" width="'+q.w+'" height="'+q.d+'" />';
  return '<svg class="pa-plan" role="img" aria-label="Расположение рядов в плане" viewBox="-12 -12 '+(p.W+24)+' '+(p.D+24)+'">'+
    '<rect width="'+p.W+'" height="'+p.D+'" fill="#fff" stroke="#718a80" vector-effect="non-scaling-stroke"/>'+
    p.runs.map(r=>'<g fill="'+(r.i===i?'#bad7c5':'#e0e5e0')+'">'+p.zones.filter(z=>z.row===r.i).map(rect).join('')+'</g>').join('')+
    p.posts.map(a=>'<circle cx="'+a.x+'" cy="'+a.z+'" r="20" fill="'+tone+'" stroke="#253d33" vector-effect="non-scaling-stroke"/>').join('')+'</svg>';
}
function elevation(run,p,tone){
  const x=v=>100*v/run.length+'%';
  const post=el=>{
    const fixed=!el.index||el.index===run.posts.length-1;
    const pos='data-x="'+x(el.u)+'"';
    return fixed?'<span class="pa-post" '+pos+'></span>':
      '<button class="pa-post" type="button" data-move="'+el.index+'" '+pos+' aria-label="Сместить стойку '+(el.index+1)+' стрелками"><span>↔</span></button>';
  };
  const cell=(b,i)=>{
    const left=x(b.start+b.clear/2);
    return '<div class="pa-cell" data-x="'+left+'" data-width="'+x(b.clear)+'"></div>'+
      '<div class="pa-inputs" data-x="'+left+'">'+
      '<label>В свету<input name="clear-'+i+'" aria-label="Просвет '+(i+1)+'" type="number" step="1" min="20" max="5731" value="'+b.clear+'"></label>'+
      '<label>Глубина<input name="depth-'+i+'" aria-label="Глубина '+(i+1)+'" type="number" step="1" min="400" max="600" value="'+b.depth+'"></label></div>';
  };
  return '<div class="pa-scroll"><div class="pa-elev">'+
    '<div class="pa-ruler"><span>'+run.length+' мм с опорами</span></div>'+
    '<div class="pa-front">'+run.bays.map(cell).join('')+run.posts.map(post).join('')+'</div>'+
    '<p class="pa-axis">'+(run.side==='left'?'От входа к задней стене':run.side==='right'?'От задней стены ко входу':run.side==='front'?'Справа налево на плане':'Слева направо на плане')+' · В '+p.H+' мм</p></div></div>';
}
const fit=(r,w,d,h,rotation,room,anchor)=>{
  const i=rotation/90,c=[1,0,-1,0][i],s=[0,1,0,-1][i];
  const dw=((i%2?room.depth:room.width)-w)/2,dd=((i%2?room.width:room.depth)-d)/2;
  const x=(r.shape==='left'?-1:r.shape==='right'?1:anchor)*dw;
  return {x:x*c+dd*s,z:x*s-dd*c,rotation,width:w,height:h,depth:d};
};
export class PA02UI{
  constructor(app){
    this.app=app;
    const d=this.dialog=document.createElement('dialog');
    d.id='pa02';d.setAttribute('aria-labelledby','pa-title');document.body.append(d);
    d.addEventListener('click',e=>this.click(e));
    d.addEventListener('input',e=>this.input(e.target));
    d.addEventListener('change',e=>{if(e.target instanceof HTMLInputElement)this.commitInput(e.target)});
    d.addEventListener('keydown',e=>{
      if(e.target.type==='search'&&e.key==='Enter'){e.preventDefault();d.querySelector('[data-pf=search]').click();return}
      const level=e.target.closest('[data-pf=level]');
      if(level&&['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();
        moveLevel(this,+level.value,(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1));
        d.querySelector('[data-pf=level][value="'+level.value+'"]')?.focus();return;
      }
      if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();e.target.blur()}
      const b=e.target.closest('[data-move]');
      if(b&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        const i=+b.dataset.move;
        this.edit(r=>paMove(r.rows[this.row],i,(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1)));
        d.querySelector('[data-move="'+i+'"]')?.focus();
      }
    });
    d.addEventListener('pointerdown',e=>this.drag(e));
    d.addEventListener('pointermove',e=>this.dragMove(e));
    d.addEventListener('pointerup',e=>this.drop(e));
    d.addEventListener('pointercancel',e=>this.drop(e,true));
    d.addEventListener('close',()=>{this.grab=null});
  }
  sync(card,it){
    const p=paPlan(it.width,it.height,it.depth,it.modus_pa02);
    const type=document.getElementById('studio-item-type');if(type)type.textContent='Гардеробная';
    const targets=p.contents.filter(e=>e.travel).flatMap(e=>Array.from({length:e.drawers||1},(_,i)=>
      '<option value="'+[e.row,e.bay,e.index].join('-')+':'+(i+1)+'">'+p.runs[e.row].name+' · № '+(e.bay+1)+' · '+
      (e.drawers?'Шуфляда '+(i+1):e.name)+' · '+e.y+' мм</option>'));
    card.innerHTML='<strong>'+p.title+'</strong><p>'+p.W+' × '+p.H+' × '+p.D+' мм · '+it.modus_pa02.finish+
      '</p><p>Секций '+p.bays+' · стоек '+p.posts.length+(p.contents.length?' · элементов '+p.contents.length:'')+'</p>'+
      (p.strokes.length?'<label>Проверить открывание<select>'+targets.join('')+'</select><input type="range" min="0" max="100" step="1"></label>':'')+'<button data-ms-open>Изменить гардеробную</button><button data-ms-b3d>БАЗИС .b3d</button>';
    const input=card.querySelector('input');
    if(input){
      const scene=this.app.scene,entry=()=>scene?.entries?.get(it.item_id)?.group;
      const target=card.querySelector('select');
      if(entry()?.userData.slot)target.value=entry().userData.slot;
      input.value=entry()?.userData.slide||0;
      input.oninput=()=>{
        const g=entry();if(!g?.paOpen)return;
        g.userData.slide=input.valueAsNumber;g.userData.slot=target.value;
        const [id,n]=target.value.split(':');
        g.paOpen(g.userData.slide/100,id,+n);scene.invalidate();
      };
      target.onchange=()=>input.oninput();
    }
  }
  open(it){
    this.tab='frame';this.bay=0;this.level=-1;this.boards=[];
    this.original=it;this.row=0;this.anchor=0;this.fixed=!!it;
    this.room=this.app.adapter.room;
    this.rotation=it?.rotation||0;
    this.id=it?.item_id||'pa-'+crypto.randomUUID();
    this.w=it?.width??this.maxW;this.h=it?.height??Math.min(3000,Math.floor(this.room.height));this.d=it?.depth??500;
    this.recipe=it?structuredClone(it.modus_pa02):paLayout('straight',this.w,this.d);
    if(!it&&this.room.height!==this.h)this.recipe.mount='wall';
    if(!it)this.fitStraight();
    this.paint();this.dialog.showModal();
  }
  get maxW(){return Math.min(5800,Math.floor(this.rotation%180?this.room.depth:this.room.width))}
  get maxD(){return Math.min(5800,Math.floor(this.rotation%180?this.room.width:this.room.depth))}
  fitStraight(){
    const {bounds,roomObstacles}=globalThis.MF_FURNITURE_CORE;
    const boxes=this.app.adapter.items.filter(it=>it.item_id!==this.id).map(it=>bounds(it,this.room));
    const gap=paFreeRun(this.room,this.rotation,this.d,this.h,boxes.concat(roomObstacles(this.room,true)));
    if(gap){
      this.w=gap.width;this.anchor=gap.anchor;
      this.recipe=paLayout('straight',this.w,this.d,500,this.recipe);
    }
  }
  draft(){
    const {w,d,h,recipe,room,rotation,original}=this;
    const p=paPlan(w,h,d,recipe),position=fit(recipe,w,d,h,rotation,room,this.anchor);
    if(this.fixed){position.x=original.x;position.z=original.z}
    const name=original&&original.name!==paPlan(original.width,original.height,original.depth,original.modus_pa02).title?original.name:p.title;
    return {p,next:{...original,...position,item_id:this.id,name,module_type:'modus_pa02',
      body_height:h,base_height:0,base:'plinth',layout:'doors',drawers:0,shelves:[],handles:'handleless',
      countertopEnabled:false,worktop_thickness:0,modus_pa02:structuredClone(recipe)}};
  }
  paint(){
    const {recipe:r,w,h,d,row,dialog}=this;
    const {p,next}=this.draft(),run=p.runs[row],tone=paMetal[r.finish];
    const tabs=(list,key,chosen)=>Object.entries(list).map(([v,n])=>tile(key,v,chosen,scheme(v)+n)).join('');
    const issue=this.app.adapter.validate(next);
    const cols=r.shape==='straight';
    if(!dialog.open)dialog.innerHTML='<header><div><small>MODUS　/　PA 02</small><h2 id="pa-title">Гардеробная</h2></div><button data-pa="close" aria-label="Закрыть">×</button></header>'+
      '<div class="pa-choice pf-tabs">'+tile('tab','frame','frame','Каркас')+tile('tab','fill','frame','Наполнение')+'</div>'+
      '<div class="pa-body"><section></section><section></section></div><footer><div role="alert"></div><button data-pa="apply"></button></footer>';
    const [left,right]=dialog.querySelectorAll('section');
    for(const tab of dialog.querySelectorAll('[data-pa=tab]'))tab.setAttribute('aria-pressed',String(tab.value===this.tab));
    if(this.tab==='fill')paintFill(this,left,right,p,tone);
    else{
    const scroll=right.querySelector('.pa-scroll')?.scrollLeft||0;
    const focused=left.querySelector('.pa-shapes button:focus')?.value;
    left.innerHTML='<h3>Форма в плане</h3><div class="pa-shapes">'+tabs(paShapes,'shape',r.shape)+'</div>'+
      '<div class="pa-between"><h3>Вдоль стены</h3><button data-pa="fit">По комнате</button></div>'+
      '<div class="pa-choice">'+[0,90,180,270].map((v,i)=>tile('wall',v,this.rotation,'ABCD'[i]+' · '+(v%180?this.room.depth:this.room.width))).join('')+'</div>'+
      '<div class="pa-dims">'+input('w','Ширина, мм',w,89,5800)+input('d','Глубина, мм',d,400,5800,cols)+input('h','Высота, мм',h,250,3000,!p.wall)+'</div>'+
      (cols?'<p>Глубина равна самой глубокой секции.</p>':'')+
      (w<this.maxW&&!['left','right'].includes(r.shape)?'<div class="pa-choice">'+['Слева','По центру','Справа'].map((n,i)=>tile('anchor',i-1,this.fixed?null:this.anchor,n)).join('')+'</div>':'')+
      '<h3>Крепление стоек</h3><div class="pa-mount">'+tabs(paMounts,'mount',r.mount)+'</div>'+
      '<p>KPP 01 внизу · '+p.top+(p.wall?' на стене · угол UPA 45°':' вверху')+'</p>'+
      '<h3>Отделка профиля</h3><div class="pa-choice">'+Object.entries(paColors).map(([v,n])=>
        tile('finish',v,r.finish,'<i></i>'+n+'<br>'+v)).join('')+'</div>';
    globalThis.MF_CHOICE_CARDS.studioOptions(left.querySelector('.pa-shapes'),paPhotos,focused);
    right.innerHTML='<div class="pa-overview">'+footprint(p,row,tone)+'<div><h3>План · '+p.bays+' секц.</h3><p>'+
      w+' × '+d+' мм'+(p.aisle!==null?'<br>Проход '+p.aisle+' мм':'')+'<br>Стоек '+p.posts.length+' · '+fmt(p.metres)+' м PA 02</p></div></div>'+
      '<div class="pa-choice">'+p.runs.map(v=>tile('row',v.i,row,v.name)).join('')+'</div>'+
      '<div class="pa-between"><h3>Просветы и глубины, мм</h3><div class="pa-step"><button data-pa="less" aria-label="Убрать секцию"'+(run.bays.length===1?' disabled':'')+'>−</button>'+
      '<strong>'+run.bays.length+'</strong><button data-pa="more" aria-label="Добавить секцию"'+(run.bays.length===12?' disabled':'')+'>+</button></div></div>'+
      elevation(run,p,tone)+'<p>Нажмите на размер или потяните стойку за ↔. Клавиши ← → смещают её на 1 мм, с Shift на 10 мм.</p>'+
      '<p>Зелёным на плане выделен выбранный ряд. Зона наполнения каждой секции отсчитывается от оси стоек.</p>'+
      (p.warnings.length?'<div class="pa-hints">'+p.warnings.join('<br>')+'</div>':'')+
      '<details><summary>Профили и крепёж</summary>'+p.bill.map(b=>'<div class="pa-between"><span>'+paEscape(b.name)+'</span><b>'+b.qty+' '+b.unit+'</b></div>').join('')+
      '<p>До изготовления проверьте опоры и основание по <a href="https://modusline.by/site/files/1/tehnichka_rb_web_2025_gs.pdf" target="_blank" rel="noopener">схеме Modus</a>. Проём рассчитан по пробной опоре Ø44 мм.</p></details>';
    for(const el of left.querySelectorAll('[data-pa=finish]'))el.querySelector('i').style.backgroundColor=paMetal[el.value];
    const front=right.querySelector('.pa-elev');
    front.style.setProperty('--metal',tone);
    const narrow=Math.min(...run.bays.map(b=>b.clear))/run.length;
    front.style.minWidth=Math.max(318,run.bays.length*88,Math.ceil(89/narrow)+34)+'px';
    // Keep an edited opening visible even when a short bay forces horizontal scrolling.
    if(this.lastField){
      const target=front.querySelector('[name="'+this.lastField+'"]');
      if(target)requestAnimationFrame(()=>{
        const view=front.parentElement;
        if(!target.isConnected||!view)return;
        const x=target.getBoundingClientRect().x-view.getBoundingClientRect().x;
        if(x<0||x+target.offsetWidth>view.clientWidth)view.scrollLeft+=x-view.clientWidth/2+target.offsetWidth/2;
      });
      this.lastField=null;
    }
    for(const el of front.querySelectorAll('[data-x]')){
      el.style.left=el.dataset.x;
      if(el.dataset.width)el.style.width=el.dataset.width;
    }
    right.querySelector('.pa-scroll').scrollLeft=scroll;
    }
    dialog.querySelector('[data-pa="apply"]').textContent=this.original?'Применить':'Добавить в 3D';
    this.status(issue);
  }
  status(issue){
    this.dialog.querySelector('[role=alert]').textContent=issue||'PA 02 · '+this.w+' × '+this.h+' × '+this.d+' мм';
    this.dialog.querySelector('[role=alert]').classList.toggle('pa-error',!!issue);
    this.dialog.querySelector('[data-pa=apply]').disabled=!!issue;
  }
  edit(fn){
    const {recipe,w,d,h,rotation,row,fixed,anchor,tab,bay,level}=this;
    try{
      this.recipe=structuredClone(recipe);
      fn(this.recipe);
      if(this.recipe.shape==='straight')this.d=paDepth(this.recipe.rows[0]);
      if(this.w!==w||this.d!==d||this.recipe.shape!==recipe.shape)this.fixed=false;
      this.paint();
    }catch(error){
      Object.assign(this,{recipe,w,d,h,rotation,row,fixed,anchor,tab,bay,level});
      this.paint();this.status(error.message);
    }
  }
  input(el){
    if(el.type==='number'&&!el.readOnly)this.status(el.checkValidity()&&el.value!==''?'Подтвердите размер клавишей Enter.':'Укажите целое число от '+el.min+' до '+el.max+' мм.');
  }
  commitInput(el){
    if(!el.isConnected||el.readOnly||el.type!=='number')return;
    const v=el.valueAsNumber;
    if(!Number.isInteger(v)||!el.checkValidity()){this.input(el);return}
    if(el.name.startsWith('pf-')){fillInput(this,el.name,v);return}
    this.edit(r=>{
      const [key,id]=el.name.split('-'),bays=r.rows[this.row];
      if(key==='clear'||key==='depth')this.lastField=el.name;
      if(key==='h'){this.h=v;return}
      if(key==='w'||key==='d'){
        this[key]=v;this.recipe=paLayout(r.shape,this.w,this.d,500,r);
      }else if(key==='depth'){
        bays[+id].depth=v;
        if(!this.row)this.recipe=paLayout(r.shape,this.w,this.d,500,r);
      }else if(key==='clear'){
        paSetClear(bays,+id,v);
        if(bays.length===1){
          if(!this.row||r.shape==='parallel')this.w=paSpan(bays);
          else this.d=paSpan(bays)+paDepth(r.rows[0]);
          this.recipe=paLayout(r.shape,this.w,this.d,500,r);
        }
      }
    });
  }
  click(e){
    const action=e.target.closest('button[data-pf]');
    if(action){if(!action.disabled)fillClick(this,action);return}
    const b=e.target.closest('button[data-pa]');if(!b||b.disabled)return;
    const {pa:key}=b.dataset,v=b.value;
    if(key==='close'){this.dialog.close();return}
    if(key==='apply'){this.save();return}
    this.edit(r=>{
      if(key==='tab'){
        this.tab=v;this.dialog.querySelector('.pa-body').scrollTop=0;return;
      }
      if(['fit','shape','wall'].includes(key)){
        if(key==='wall')this.rotation=+v;
        const shape=key==='shape'?v:r.shape;
        this.row=0;this.fixed=false;this.anchor=0;
        this.w=this.maxW;this.d=shape==='straight'?500:this.maxD;
        this.recipe=paLayout(shape,this.w,this.d,500,key==='fit'&&!r.rows.flat().some(a=>a.fill?.length)?null:r);
        this.recipe.mount=r.mount;this.recipe.finish=r.finish;
        if(shape==='straight'){
          this.d=paDepth(this.recipe.rows[0]);
          this.fitStraight();
        }
        if(r.mount!=='wall')this.h=Math.min(3000,Math.floor(this.room.height));
      }else if(key==='less'||key==='more'){
        const row=r.rows[this.row];
        r.rows[this.row]=paDistribute(paSpan(row),row.length+(key==='more'?1:-1),row);
        if(!this.row)this.recipe=paLayout(r.shape,this.w,this.d,500,r);
      }else if(key==='mount'){
        r.mount=v;this.fixed=false;
        if(v!=='wall')this.h=Math.min(3000,Math.floor(this.room.height));
      }else if(key==='finish')r.finish=v;
      else if(key==='row'){this.row=+v;this.bay=0;this.level=-1}
      else if(key==='anchor'){this.anchor=+v;this.fixed=false}
    });
  }
  drag(e){
    const lev=e.target.closest('[data-pf=level]');
    if(lev&&e.button===0&&!this.grab){
      this.grab={id:e.pointerId,lev,y:e.clientY,pixels:lev.parentElement.getBoundingClientRect().height,delta:0};
      lev.setPointerCapture(e.pointerId);return;
    }
    const b=e.target.closest('[data-move]');
    if(!b||e.button!==0||this.grab)return;
    const row=this.recipe.rows[this.row],i=+b.dataset.move;
    this.grab={id:e.pointerId,x:e.clientX,i,at:parseFloat(b.style.left),b,delta:0,span:paSpan(row),pixels:b.parentElement.getBoundingClientRect().width};
    b.setPointerCapture(e.pointerId);b.focus({preventScroll:true});
  }
  dragMove(e){
    const g=this.grab;if(!g||e.pointerId!==g.id)return;
    if(g.lev){
      g.delta=Math.round((g.y-e.clientY)*this.h/g.pixels);
      const y=this.recipe.rows[this.row][this.bay].fill[+g.lev.value].y;
      g.lev.style.transform='translateY('+(-g.delta*g.pixels/this.h)+'px)';
      g.lev.querySelector('b').textContent='↕ '+(y+g.delta)+' мм';return;
    }
    const row=this.recipe.rows[this.row],left=row[g.i-1].clear,right=row[g.i].clear;
    g.delta=Math.max(20-left,Math.min(right-20,Math.round((e.clientX-g.x)*g.span/g.pixels)));
    g.b.style.left=(g.at+100*g.delta/g.span)+'%';
    for(const [i,n] of [[g.i-1,left+g.delta],[g.i,right-g.delta]])
      this.dialog.querySelector('[name="clear-'+i+'"]').value=n;
  }
  drop(e,cancel=false){
    const g=this.grab;if(!g||e.pointerId!==g.id)return;
    this.grab=null;
    if(g.lev){
      if(g.delta||cancel||g.lev.style.transform)moveLevel(this,+g.lev.value,cancel?0:g.delta);
      return;
    }
    this.lastField='clear-'+(g.i-1);
    this.edit(r=>paMove(r.rows[this.row],g.i,cancel?0:g.delta));
  }
  save(){
    const {app,original}=this,a=app.adapter;
    try{
      const {p,next}=this.draft(),issue=a.validate(next);
      if(issue)throw Error(issue);
      if(!app.interaction.change(p.title,()=>original?a.replace(next):a.insert(next)))throw Error('Завершите замер комнаты.');
      this.dialog.close();app.workspace?.panel('right',true,{focus:true});app.scene.fit('selected');
    }catch(error){this.status(error.message)}
  }
}
