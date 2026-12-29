import {airProfiles,airSection,isAir} from './air-plan.mjs';
import './partition-native.mjs';
import {partitionDefault,partitionPlan,partitionShift,partitionTypes,partitionSystems,partitionFills,partitionBill} from './modus-partition.mjs';
import {findSpace} from './placement.mjs';
import {partitionSections} from './partition-sections.mjs';

const fmt=v=>String(Number(v.toFixed(2))).replace('.',',');
const metal=r=>r.finish==='A00'?'#777f83':r.finish!=='A21'?'#272f2e':'#ac864c';
const docs=(p,r)=>'https://modusline.by/site/files/1/'+(p.sync?'sistema-sinhronnogo-otkryvaniya-t-911n-obnovlennaya.pdf':
  r.system==='AIR'?'modus_2026_tehnicheskij-katalog.pdf#page=97':r.system==='AIR_SOFT'?'podvesnaya-sistema-air-soft-2024.pdf':
  r.system==='TSL'?'modus_2026_tehnicheskoe-opisanie-sistemy-tsl.pdf':'teleskopicheskaya-sistema-t-910n-obnovlennaya.pdf');
const bases={TS2:'TS · 2 + 1',TS3:'TS · 3 + 1',TSL:'TSL · 3',T911N:'T 911N',AIR:'AIR',AIR_SOFT:'AIR SOFT'};
export const partitionPhotos={
  TS2:'partition-ts-2-plus-1',TS3:'partition-ts-3-plus-1',TSL:'partition-tsl-3',
  T911N:'partition-t-911n',AIR:'partition-air',AIR_SOFT:'partition-air-soft'
};
const family=k=>({TS2W:'TS2',TS3W:'TS3',T911W:'T911N'})[k]||k;
const wallKey=k=>({TS2:'TS2W',TS3:'TS3W',T911N:'T911W'})[family(k)];
const airTones=(key,id)=>key==='AIR_SOFT'&&id!=='160'?{A00:'Серебро A00',A25:'Чёрный браш A25 · трек A26'}:{A00:'Серебро A00'};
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
  const loops=airProfiles[key]?airSection(key):partitionSections[key==='TSL'?'TSL 101':'TS 101N'];
  const d=loops.map(loop=>'M'+loop.map(a=>a.join(' ')).join('L')+'Z').join(' ');
  return '<svg viewBox="-1 -1 '+(airProfiles[key]?'42 36':'15 45')+'" aria-hidden="true"><path fill-rule="evenodd" d="'+d+'"/></svg>';
}
// Miniature front and motion diagram. Solid end bays are stationary.
function scheme(key){
  const sync=key==='T911N',air=isAir(key),n=air?2:sync||key==='TS3'?4:3;
  const w=86/n;
  let d='<path d="M4 4H94" stroke-width="2"/>';
  for(let i=0;i<n;i++){
    const fixed=sync?(i===0||i===3):!air&&key!=='TSL'&&i===0;
    const x=6+w*i;
    d+='<rect x="'+x+'" y="7" width="'+(w-1)+'" height="32" fill="currentColor" fill-opacity="'+(fixed?.46:.06)+'"/>';
    const rev=sync&&i===2?1:-1;
    if(!fixed)d+='<path transform="translate('+(x+w/2)+' 24) scale('+rev+' 1)" d="M-6 0H5M1 -4L5 0L1 4" fill="none" stroke-width="1.6"/>';
    if(key==='TSL'&&i!==1)d+='<circle cx="'+(x+5)+'" cy="41" r="1.6" fill="currentColor"/>';
  }
  if(key==='AIR_SOFT')d+='<path d="M12 10H39 M56 10H84" stroke-width="3"/>';
  return '<svg viewBox="0 0 98 45" stroke="currentColor" aria-hidden="true">'+d+'</svg>';
}
function view(p,r,t){
  const W=360,H=239,k=Math.min((W-24)/p.B,(H-19)/p.T),left=(W-k*p.B)/2,top=H-p.T*k,c=metal(r);
  const grad=(id,a,b)=>'<linearGradient id="tsp-'+id+'" x2="95%" y2="100%"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+b+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient>';
  let drawing='',lanes='';
  if(p.wall){
    for(const right of (p.sync?[false,true]:[r.park==='right'])){
      const x=left+(right?p.B-p.W:0)*k;
      drawing+=rect(x,top,p.W*k,H-top,'#c7beb0')+'<text x="'+(x+p.W*k/2)+'" y="'+((top+H)/2)+'" text-anchor="middle" fill="#534d42" font-size="10">Стена</text>';
      lanes+=rect(x,247,p.W*k,4,'#a69a87');
    }
  }
  function rect(x,y,w,h,fill){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'}
  for(const [i,l] of [...p.leaves.entries()].sort((a,b)=>a[1].zc-b[1].zc)){
    const x=left+(l.x+partitionShift(p,i,t))*k,w=p.W*k;
    drawing+=rect(x,top+(p.T-p.H-p.sill)*k,w,p.H*k,c);
    for(const a of l.panes)drawing+=rect(x+(a.x-l.x)*k+1,top+(p.T-a.y-a.h)*k+1,Math.max(1,a.w*k-2),Math.max(1,a.h*k-2),'url(#tsp-'+a.kind+')');
    if(l.handle&&r.pull!=='none'){
      const right=l.opensRight,knob=r.pull==='RTS 03'?(right?w:-3):(right?5:w-8);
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
  const L=r.system==='TSL',air=isAir(r.system);
  const boring=air?'Стойки MS '+r.profile+' · сверху 19 и '+p.offset+' мм, снизу '+p.offset+' мм. Только разметка осей. Сверло подбирается под комплект.':
    'Поперечины · от торцов '+(L?9:7)+' мм, между осями '+(L?26:32)+' мм. На каждой оси Ø8 и Ø4,5 в разных стенках.';
  return '<details><summary>Раскрой и комплектация</summary>'+
    partitionBill(p).map(b=>'<div class="ts-line"><span>'+b.name+'</span><b>'+fmt(b.qty)+' '+b.unit+'</b></div>').join('')+
    (L?'<p>Ремень из комплекта · 2 × '+fmt(p.belt)+' мм. Разметка направляющей от левого края проёма, мм — '+p.marks.map(fmt).join(', ')+'.</p>':'')+
    '</details><details><summary>Присадка профилей</summary><p>'+boring+'</p>'+
    (r.pull==='RTS 03'?'<p>'+(p.sync?'Скобы обеих центральных дверей':'Скоба на створке '+(p.lead+1))+' · оси от пола '+(r.center-96)+' и '+(r.center+96)+' мм, между ними 192 мм. Подрезку накладки проверьте до раскроя.</p>':
      r.pull==='RTS 04'?'<p>На каждое ведущее полотно наклеиваются две планки. Сверление не требуется.</p>':'')+
    '<p>Проектная схема. Перед изготовлением проверьте массу с фурнитурой, основание, ход и присадку на образце. Крепление трека к потолку по месту.</p>'+
    '<a href="'+docs(p,r)+'" target="_blank" rel="noopener noreferrer">Монтажная карта Modus ↗</a></details>';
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
      else if(key==='profile'){
        r.profile=val;
        if(val==='160')r.finish='A00';
      }else if(key==='system'){
        if(r.system===val||family(r.system)===val&&b.closest('.ts-systems'))return;
        if(val==='TSL'&&(r.finish==='A21'||r.leaves.some(row=>row.includes('wood')))){
          d.querySelector('[role=alert]').textContent='Для TSL выберите чёрный A26 и замените ЛДСП стеклом или зеркалом.';return;
        }
        const same=family(val)===family(r.system),sync=family(val)==='T911N';
        this.memory.set(r.system,structuredClone(r));
        if(same){
          const at=sync||r.park==='left'?0:r.leaves.length-1;
          if(val.endsWith('W')){
            if(sync)r.leaves.pop();
            r.leaves.splice(at,1);
          }else{
            const before=this.memory.get(val);
            const left=before?.leaves[0]||[...r.leaves[0]],right=before?.leaves.at(-1)||[...r.leaves.at(-1)];
            if(sync||r.park==='left')r.leaves.unshift(left);
            if(sync||r.park==='right')r.leaves.push(right);
          }
          r.system=val;
        }else{
          const air=isAir(val),count=air?2:sync||val==='TS3'?4:3;
          const rows=Array.from({length:count},(_,i)=>[...(r.leaves[i]||r.leaves.at(-1))]);
          const old=this.memory.get(val);
          this.recipe=old||{...r,system:val,leaves:rows};
          if(!old){
            const v=this.recipe;
            if(air){
              v.profile=isAir(r.system)&&!(val==='AIR'&&r.profile==='155')?r.profile:'140';
              v.pull='none';v.gap=4;v.finish='A00';
            }else{
              delete v.profile;
              if(isAir(r.system)){v.gap=10;v.finish='A26';v.pull='RTS 03'}
              v.gap=Math.max(v.gap,sync?5:8);
            }
          }
        }
        this.active=Math.min(this.active,this.recipe.leaves.length-1);this.slide=0;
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
    const goal=isAir(system)?1600:family(system)==='T911N'?3200:family(system)==='TS3'?3600:family(system)==='TS2'?2700:2400;
    return Math.min(goal,Math.floor(Math.max(space.width,space.depth)));
  }
  open(it,use){
    this.original=it;
    const r=this.recipe=it?structuredClone(it.modus_partition):partitionDefault(use);
    this.width=it?.width??this.defaultWidth(r.system);
    this.height=it?.height??Math.min(2400,Math.floor(this.app.adapter.room.height));
    this.active=0;this.slide=0;this.memory=new Map();this.customWidth=false;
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
    const focused=d.querySelector('.ts-systems button:focus')?.value;
    const scroll=d.querySelector('main')?.scrollTop||0;
    const base=family(r.system),air=isAir(base),sync=base==='T911N',wall=r.system.endsWith('W');
    const stationary=i=>!wall&&!L&&!air&&(sync?(i===0||i===3):i===(r.park==='left'?0:r.leaves.length-1));
    const advice=air?(base==='AIR'?'Две подвесные двери со стопорами.':'Две подвесные двери с двусторонними доводчиками.')+' Внизу только маячки. Ручки встроены в стойки.':
      sync?'Две центральные двери синхронно расходятся в стороны.':L?'Три подвижные створки. Нижние колёса крайних дверей идут по полу.':
      (base==='TS2'?'Две':'Три')+' двери сдвигаются каскадом в одну сторону.';
    const supports=wallKey(base)?'<h3>'+(sync?'Боковые секции':'Со стороны парковки')+'</h3><div class="ts-grid">'+
      tile('system',base,r.system,sync?'Две глухие створки':'Глухая створка')+tile('system',wallKey(base),r.system,sync?'Два простенка':'Готовая стена')+'</div>':'';
    const frames=air?'<h3>Вертикальный профиль</h3><div class="ts-grid ts-stiles">'+
      Object.entries(airProfiles).filter(([,v])=>!v.softOnly||base==='AIR_SOFT').map(([id])=>tile('profile',id,r.profile,sectionIcon(id)+'MS '+id)).join('')+'</div>':'';
    const fills={...partitionFills};if(L)delete fills.wood;
    d.innerHTML='<header><div><small>MODUS &nbsp; / &nbsp; '+partitionSystems[r.system]+'</small><h2 id="ts-heading">'+partitionTypes[r.use]+'</h2></div>'+
      '<button type="button" aria-label="Закрыть" data-ts="close">×</button></header>'+
      '<main><section><h3>Система</h3><div class="ts-grid ts-systems">'+
      Object.entries(bases).map(([v,label])=>tile('system',v,base,scheme(v)+'<span>'+label+'</span>')).join('')+'</div>'+
      '<p>'+advice+'</p>'+supports+frames+
      '<div class="ts-grid">'+field(wall?'Полная ширина со стеной, мм':'Ширина проёма, мм','width',this.width)+field('Высота проёма, мм','height',this.height)+'</div>'+
      (sync?'':'<h3>Куда сдвинуть двери</h3><div class="ts-grid">'+tile('park','left',r.park,'← Влево')+tile('park','right',r.park,'Вправо →')+'</div>')+
      '<div class="ts-grid"><label>Отделка<select name="finish">'+options(air?airTones(base,r.profile):L?{A26:'Чёрный матовый A26'}:{A26:'Чёрный матовый A26',A21:'Латунь A21'},r.finish)+'</select></label>'+
      (L?'':field(air?'Между треками, мм':'Между дверями, мм','gap',r.gap))+'</div>'+
      '<h3>Створки слева направо</h3><div class="ts-grid">'+r.leaves.map((_,i)=>tile('leaf',i,this.active,String(i+1)+(stationary(i)?' · фикс.':''))).join('')+'</div>'+
      '<label>Вставки снизу вверх</label><div class="ts-grid">'+[1,2,3,4].map(i=>tile('count',i,row.length,i===1?'Цельная':i+' шт.')).join('')+'</div>'+
      row.map((kind,j)=>'<label class="ts-insert">'+(j+1)+'<select name="fill" data-row="'+j+'">'+options(fills,kind)+'</select></label>').join('')+
      tile('copy','all',null,'Применить заполнение ко всем')+
      (air?'':'<h3>'+(sync?'Ручки двух створок':'Ручка ведущей створки')+'</h3><div class="ts-grid">'+tile('pull','RTS 03',r.pull,'<svg viewBox="0 0 80 28" aria-hidden="true"><path d="M8 22V8H72V22" stroke="currentColor" fill="none" stroke-width="5"/></svg>Скоба<br>RTS 03')+
      tile('pull','RTS 04',r.pull,'<svg viewBox="0 0 80 28" aria-hidden="true"><rect x="6" y="11" width="68" height="6" rx="1" fill="currentColor"/></svg>Планка<br>RTS 04')+tile('pull','none',r.pull,'Без ручки')+'</div>'+
      '<p><a target="_blank" rel="noopener noreferrer" href="https://modusline.by/site/files/1/modus_2026_tehnicheskoe-opisanie-nakladnyh-ruchek-serii-rts.pdf">Фото и размеры RTS ↗</a></p>'+
      (r.pull==='none'?'':field('До центра от пола, мм','center',r.center)))+'</section>'+
      '<section class="ts-results"><div class="ts-view"></div>'+slider+'<div class="ts-readout"></div></section></main>'+
      '<footer><span role="alert"></span><button type="button" data-ts="apply">'+(this.original?'Применить':'Добавить в 3D')+'</button></footer>';
    if(r.use==='room')globalThis.MF_CHOICE_CARDS.studioOptions(d.querySelector('.ts-systems'),partitionPhotos,focused);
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
        (p.wall?'<div class="ts-line"><span>Под стену'+(p.sync?' с каждой стороны':'')+'</span><b>'+fmt(p.W)+' мм</b></div>':'')+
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
