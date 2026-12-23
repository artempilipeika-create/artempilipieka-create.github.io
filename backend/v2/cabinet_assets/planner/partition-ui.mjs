import './partition-native.mjs';
import {partitionDefault,partitionPlan,partitionShift,partitionTypes,partitionSystems,partitionFills,partitionBill} from './modus-partition.mjs';
import {findSpace} from './placement.mjs';
import {partitionSections} from './partition-sections.mjs';

const fmt=v=>String(Number(v.toFixed(2))).replace('.',',');
const metal=r=>r.finish==='A26'?'#272f2e':'#ac864c';
const docs=L=>'https://modusline.by/site/files/1/'+(L?'modus_2026_tehnicheskoe-opisanie-sistemy-tsl.pdf':'teleskopicheskaya-sistema-t-910n-obnovlennaya.pdf');
const options=(values,current)=>Object.entries(values).map(([v,name])=>
  '<option value="'+v+'"'+(v===current?' selected':'')+'>'+name+'</option>').join('');
const field=(label,key,value)=>'<label>'+label+'<input type="number" step="1" name="'+key+'" value="'+(Number.isFinite(value)?value:'')+'"></label>';
const tile=(key,value,current,label)=>'<button type="button" data-ts="'+key+'" value="'+value+'" aria-pressed="'+(value===current)+'">'+label+'</button>';

export function partitionPicture(use){
  const c=document.createElement('canvas'),wardrobe=use==='dressing';
  c.width=c.height=420;c.setAttribute('aria-hidden','true');
  const g=c.getContext('2d');
  const rect=(x,y,w,h,tone)=>{g.fillStyle=tone;g.fillRect(x,y,w,h)};
  const color=(x,y,a,b)=>{const s=g.createLinearGradient(x,y,x+170,y+180);s.addColorStop(0,a);s.addColorStop(1,b);return s};
  rect(0,0,420,420,color(0,0,'#faf9f5','#eceae2'));
  rect(0,341,420,79,'#ded1bd');
  g.shadowColor='#43301e50';g.shadowBlur=22;g.shadowOffsetY=9;
  rect(32,55,356,287,'#beb4a3');g.shadowColor='transparent';
  rect(37,60,346,282,color(0,50,'#c7c7bc','#fbfaf1'));
  if(wardrobe){
    for(let i=0;i<3;i++){
      rect(49+i*106,78,7,256,'#946d49');rect(56+i*106,111,100,6,'#ac8359');
      rect(56+i*106,135,100,3,'#635a4c');
      for(let j=0;j<4;j++)rect(62+i*106+j*22,150,18,124-j*5,['#667864','#aca591','#c9ad8b','#675c4d'][j]);
    }
  }else{
    rect(60,102,90,132,'#f9fcff');rect(100,102,3,132,'#d7dcdf');
    rect(52,242,196,48,'#897964');rect(49,271,208,37,'#a9987f');
    rect(58,308,5,16,'#423932');rect(240,308,5,16,'#423932');
  }
  const dark='#2a3432';
  for(let i=0;i<3;i++){
    const x=38+i*(wardrobe?65:114);
    rect(x,60,117,282,dark);g.globalAlpha=.66;
    rect(x+4,67,109,267,color(x,120,wardrobe?'#5e7379':'#8faeb0','#ecf5f4'));g.globalAlpha=1;
    g.fillStyle='#ffffff36';g.beginPath();g.moveTo(x+4,200);g.lineTo(x+113,96);g.lineTo(x+113,130);g.lineTo(x+4,234);g.fill();
    if(!wardrobe)for(const y of [146,253])rect(x+4,y,109,3,dark);
    if(i===2)rect(x+99,188,5,35,dark);
  }
  rect(32,51,356,10,dark);
  return c;
}

function sectionIcon(key){
  const L=key==='TSL';
  const d=partitionSections[L?'TSL 101':'TS 101N'].map(loop=>'M'+loop.map(a=>a.join(' ')).join('L')+'Z').join(' ');
  return '<svg viewBox="-1 -1 15 45" aria-hidden="true"><path fill-rule="evenodd" d="'+d+'"/></svg>';
}
function view(p,r,t){
  const W=360,H=239,k=Math.min((W-24)/p.B,(H-19)/p.T),left=(W-k*p.B)/2,top=H-p.T*k,c=metal(r);
  const grad=(id,a,b)=>'<linearGradient id="tsp-'+id+'" x2="95%" y2="100%"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+b+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient>';
  let drawing='',lanes='';
  function rect(x,y,w,h,fill){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'}
  for(const [i,l] of [...p.leaves.entries()].sort((a,b)=>a[1].zc-b[1].zc)){
    const x=left+(l.x+partitionShift(p,i,t))*k,w=p.W*k;
    drawing+=rect(x,top+(p.T-p.H)*k,w,p.H*k,c);
    for(const a of l.panes)drawing+=rect(x+(a.x-l.x)*k+1,top+(p.T-a.y-a.h)*k+1,Math.max(1,a.w*k-2),Math.max(1,a.h*k-2),'url(#tsp-'+a.kind+')');
    if(i===p.lead&&r.pull!=='none'){
      const right=r.park==='right',knob=r.pull==='RTS 03'?(right?w:-3):(right?5:w-8);
      drawing+=rect(x+knob,H-(r.center+100)*k,3,200*k,'#1c2927');
    }
    if(t===0)drawing+='<circle cx="'+(x+w/2)+'" cy="219" r="10" fill="'+(l.stationary?'#63533f':'#194c3a')+'"/><text x="'+(x+w/2)+'" y="223" fill="white" text-anchor="middle" font-size="11">'+(i+1)+'</text>';
    lanes+=rect(x,253+(l.zc-p.leaves[p.first].zc)*.18,w,5,l.stationary?'#b59567':'#205b44');
  }
  return '<svg viewBox="0 0 360 299" role="img" aria-label="Вид спереди и план сверху"><defs>'+
    grad('glass','#98b6b9','#e6f4f3')+grad('mirror','#788c96','#f2f6f7')+grad('wood','#b17d4a','#d7b389')+'</defs>'+
    rect(left,top,p.B*k,H-top,'#ebe6dc')+drawing+rect(left,top,p.B*k,5,c)+lanes+'</svg>';
}

function details(p,r){
  const L=r.system==='TSL';
  return '<details><summary>Раскрой и комплектация</summary>'+
    partitionBill(p).map(b=>'<div class="ts-line"><span>'+b.name+'</span><b>'+fmt(b.qty)+' '+b.unit+'</b></div>').join('')+
    (L?'<p>Ремень из комплекта · 2 × '+fmt(p.belt)+' мм. Разметка направляющей от левого края проёма, мм — '+p.marks.map(fmt).join(', ')+'.</p>':'')+
    '</details><details><summary>Присадка профилей</summary><p>Поперечины · от торцов '+(L?9:7)+' мм, между осями '+(L?26:32)+' мм. На каждой оси Ø8 и Ø4,5 в разных стенках.</p>'+
    (r.pull==='RTS 03'?'<p>Скоба на створке '+(p.lead+1)+' · оси от пола '+(r.center-96)+' и '+(r.center+96)+' мм, между ними 192 мм. Подрезку накладки проверьте до раскроя.</p>':
      r.pull==='RTS 04'?'<p>Две планки наклеиваются на полотно. Сверление не требуется.</p>':'')+
    '<p>Проектная схема. Перед изготовлением проверьте массу с фурнитурой, основание, ход и присадку на образце. Крепление трека к потолку по месту.</p>'+
    '<a href="'+docs(L)+'" target="_blank" rel="noopener noreferrer">Монтажная карта Modus ↗</a></details>';
}
const slider='<label class="ts-slider">Закрыто<input type="range" min="0" max="100" value="0" aria-label="Открывание перегородки">Открыто</label>';
export class PartitionUI{
  constructor(app){
    this.app=app;
    const d=this.dialog=document.createElement('dialog');
    d.id='ts-doors';d.setAttribute('aria-labelledby','ts-heading');document.body.append(d);
    d.onclick=e=>{
      const b=e.target.closest('button[data-ts]');if(!b)return;
      const key=b.dataset.ts,val=b.value,r=this.recipe;
      if(key==='close')return d.close();
      if(key==='apply')return this.save();
      if(key==='leaf')this.active=Number(val);
      else if(key==='count'){
        const panes=r.leaves[this.active];
        while(panes.length<Number(val))panes.push(panes.at(-1));
        panes.length=Number(val);
      }else if(key==='copy')r.leaves=r.leaves.map(()=>[...r.leaves[this.active]]);
      else if(key==='system'){
        if(r.system===val)return;
        if(val==='TSL'&&(r.finish==='A21'||r.leaves.some(row=>row.includes('wood')))){
          d.querySelector('[role=alert]').textContent='Для TSL выберите чёрный A26 и замените ЛДСП стеклом или зеркалом.';return;
        }
        if(val==='TS3')r.leaves.push(this.extra||[...r.leaves.at(-1)]);
        else if(r.leaves.length===4)this.extra=r.leaves.pop();
        this.active=Math.min(this.active,r.leaves.length-1);r.system=val;
        if(!this.original&&!this.customWidth)this.width=this.defaultWidth(val);
      }else r[key]=val;
      this.paint();
    };
    d.oninput=e=>{
      const t=e.target;
      if(t.type==='range'){this.slide=t.valueAsNumber/100;return this.preview(true)}
      if(t.type!=='number')return;
      if(t.name==='width')this.customWidth=true;
      const target=['width','height'].includes(t.name)?this:this.recipe;
      target[t.name]=t.valueAsNumber;this.preview();
    };
    d.onchange=e=>{
      const t=e.target;if(t.tagName!=='SELECT')return;
      if(t.name==='fill')this.recipe.leaves[this.active][Number(t.dataset.row)]=t.value;
      else this.recipe[t.name]=t.value;
      this.paint();
    };
  }
  defaultWidth(system){
    const space=this.app.adapter.room;
    const goal=system==='TS3'?3600:system==='TS2'?2700:2400;
    return Math.min(goal,Math.floor(Math.max(space.width,space.depth)));
  }
  open(it,use){
    this.original=it;
    const r=this.recipe=it?structuredClone(it.modus_partition):partitionDefault(use);
    this.width=it?.width??this.defaultWidth(r.system);
    this.height=it?.height??Math.min(2400,Math.floor(this.app.adapter.room.height));
    this.active=0;this.slide=0;this.extra=null;this.customWidth=false;
    this.paint();this.dialog.showModal();
  }
  sync(card,it){
    const r=it.modus_partition,p=partitionPlan(it.width,it.height,r);
    const type=document.getElementById('studio-item-type');if(type)type.textContent='Перегородка';
    card.innerHTML='<strong>'+p.title+'</strong><p>Проём '+p.B+' × '+p.T+' мм · проход до '+fmt(p.passage)+' мм</p>'+
      '<button data-ms-open>Изменить перегородку</button>'+slider+'<button data-ms-b3d>БАЗИС .b3d</button>';
    const input=card.querySelector('input');
    const scene=this.app.scene,group=scene?.entries?.get(it.item_id)?.group;
    input.value=group?.userData.slide||0;
    input.oninput=()=>{
      const s=this.app.scene,g=s?.entries?.get(it.item_id)?.group;
      if(!g?.partitionOpen)return;
      g.userData.slide=input.valueAsNumber;g.partitionOpen(g.userData.slide/100);s.invalidate();
    };
  }
  paint(){
    const d=this.dialog,r=this.recipe,L=r.system==='TSL',row=r.leaves[this.active];
    const scroll=d.querySelector('main')?.scrollTop||0;
    const fills={...partitionFills};if(L)delete fills.wood;
    d.innerHTML='<header><div><small>MODUS &nbsp; / &nbsp; '+partitionSystems[r.system]+'</small><h2 id="ts-heading">'+partitionTypes[r.use]+'</h2></div>'+
      '<button type="button" aria-label="Закрыть" data-ts="close">×</button></header>'+
      '<main><section><h3>Система</h3><div class="ts-grid ts-systems">'+
      Object.entries(partitionSystems).map(([v,label])=>tile('system',v,r.system,sectionIcon(v)+'<span>'+(v==='TSL'?'TSL · 3':label)+'</span>')).join('')+'</div>'+
      '<p>'+(L?'Три подвижные створки. Нижние колёса крайних дверей идут по полу.':'Одна неподвижная створка со стороны парковки и '+(r.leaves.length-1)+' подвижные. Без нижнего трека.')+'</p>'+
      '<div class="ts-grid">'+field('Ширина проёма, мм','width',this.width)+field('Высота проёма, мм','height',this.height)+'</div>'+
      '<h3>Куда сдвинуть двери</h3><div class="ts-grid">'+tile('park','left',r.park,'← Влево')+tile('park','right',r.park,'Вправо →')+'</div>'+
      '<div class="ts-grid"><label>Отделка<select name="finish">'+options(L?{A26:'Чёрный матовый A26'}:{A26:'Чёрный матовый A26',A21:'Латунь A21'},r.finish)+'</select></label>'+
      (L?'':field('Между дверями, мм','gap',r.gap))+'</div>'+
      '<h3>Створки слева направо</h3><div class="ts-grid">'+r.leaves.map((_,i)=>tile('leaf',i,this.active,String(i+1)+(!L&&i===(r.park==='left'?0:r.leaves.length-1)?' · фикс.':''))).join('')+'</div>'+
      '<label>Вставки снизу вверх</label><div class="ts-grid">'+[1,2,3,4].map(i=>tile('count',i,row.length,i===1?'Цельная':i+' шт.')).join('')+'</div>'+
      row.map((kind,j)=>'<label class="ts-insert">'+(j+1)+'<select name="fill" data-row="'+j+'">'+options(fills,kind)+'</select></label>').join('')+
      tile('copy','all',null,'Применить заполнение ко всем')+
      '<h3>Ручка ведущей створки</h3><div class="ts-grid">'+tile('pull','RTS 03',r.pull,'<svg viewBox="0 0 80 28" aria-hidden="true"><path d="M8 22V8H72V22" stroke="currentColor" fill="none" stroke-width="5"/></svg>Скоба<br>RTS 03')+
      tile('pull','RTS 04',r.pull,'<svg viewBox="0 0 80 28" aria-hidden="true"><rect x="6" y="11" width="68" height="6" rx="1" fill="currentColor"/></svg>Планка<br>RTS 04')+tile('pull','none',r.pull,'Без ручки')+'</div>'+
      '<p><a target="_blank" rel="noopener noreferrer" href="https://modusline.by/site/files/1/modus_2026_tehnicheskoe-opisanie-nakladnyh-ruchek-serii-rts.pdf">Фото и размеры RTS ↗</a></p>'+
      (r.pull==='none'?'':field('До центра от пола, мм','center',r.center))+'</section>'+
      '<section class="ts-results"><div class="ts-view"></div>'+slider+'<div class="ts-readout"></div></section></main>'+
      '<footer><span role="alert"></span><button type="button" data-ts="apply">'+(this.original?'Применить':'Добавить в 3D')+'</button></footer>';
    d.querySelector('input[type=range]').value=this.slide*100;
    this.preview();d.querySelector('main').scrollTop=scroll;
  }
  preview(motion=false){
    const r=this.recipe,d=this.dialog,err=d.querySelector('[role=alert]'),b=d.querySelector('[data-ts=apply]');
    const drawing=d.querySelector('.ts-view'),out=d.querySelector('.ts-readout');
    try{
      const p=partitionPlan(this.width,this.height,r),l=p.leaves[this.active];
      drawing.innerHTML=view(p,r,this.slide);
      if(!motion)out.innerHTML='<div class="ts-data"><div class="ts-line"><span>Проход до</span><b>'+fmt(p.passage)+' мм</b></div>'+
        '<div class="ts-line"><span>Глубина системы</span><b>'+fmt(p.railDepth)+' мм</b></div>'+
        '<div class="ts-line"><span>Створка '+(this.active+1)+'</span><b>'+fmt(p.W)+' × '+p.H+' мм</b></div>'+
        '<p>≈ '+fmt(l.mass)+' кг без фурнитуры · '+(l.stationary?'неподвижная':'подвижная')+'</p>'+
        l.panes.map((v,i)=>'<div class="ts-line"><span>'+(i+1)+'. '+partitionFills[v.kind]+'</span><b>'+fmt(v.w)+' × '+fmt(v.h)+'</b></div>').join('')+'</div>'+
        p.warnings.map(x=>'<p class="ts-note">'+x+'</p>').join('')+details(p,r);
      if(p.T>this.app.adapter.room.height)throw Error('Высота проёма больше высоты помещения.');
      b.disabled=false;err.textContent='';
    }catch(e){b.disabled=true;err.textContent=e.message;drawing.textContent='Проверьте параметры проёма';out.replaceChildren()}
  }
  save(){
    const {app,recipe,original,width,height}=this,a=app.adapter;
    try{
      const p=partitionPlan(width,height,recipe);
      const draft={...original,item_id:original?.item_id||'ts-'+crypto.randomUUID(),module_type:'modus_partition',
        name:original?.name&&original.name!==partitionPlan(original.width,original.height,original.modus_partition).title?original.name:p.title,
        width,height,depth:p.D,body_height:height,base_height:0,base:'plinth',layout:'doors',drawers:0,shelves:[],handles:'handleless',
        countertopEnabled:false,worktop_thickness:0,x:original?.x??0,z:original?.z??0,rotation:original?.rotation??0,modus_partition:structuredClone(recipe)};
      if(original){
        for(const [axis,span] of [['x',a.room.width],['z',a.room.depth]]){
          const key=(axis==='x')===(original.rotation%180===0)?'width':'depth';
          if(Math.abs(Math.abs(original[axis])-(span-original[key])/2)<.5)
            draft[axis]=Math.sign(original[axis])*(span-draft[key])/2;
        }
      }
      const next=original?draft:findSpace(draft,a.items,a.room,a.selected,{enabled:true,alignment:'front',wallOffset:0,autoRotate:true});
      if(!next)throw Error('Проверьте свободное место и размеры проёма.');
      const issue=a.validate(next);if(issue)throw Error(issue);
      if(!app.interaction.change(p.title,()=>original?a.replace(next):a.insert(next)))throw Error('Завершите замер комнаты.');
      this.dialog.close();app.workspace?.panel('right',true,{focus:true});app.scene.fit('selected');
    }catch(e){this.dialog.querySelector('[role=alert]').textContent=e.message}
  }
}
