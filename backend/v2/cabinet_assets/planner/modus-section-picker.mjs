import {sectionChoices,mm,bounds} from './modus-profile-art.mjs';
import {sections} from './modus-frame-sections.mjs';

const modes=[['cut','Сечение'],['assembly','В сборе'],['photo','Фото']];
const element=(name,cls,text)=>{const n=document.createElement(name);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
function action(cls,label,click){
 const b=element('button',cls,label);b.type='button';b.onclick=click;return b;
}
const size=a=>mm(a.size.width)+' × '+mm(a.size.height)+' мм';
const picture=(row,assembled,large=false)=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('aria-hidden','true');
 const {metal,board=[],glass=[],cuts=[]}=row;
 const solids=metal.flat();
 const {left,top,width,height}=bounds(assembled?[...solids,...board,...glass,...cuts]:solids);
 const k=Math.max(width,height),pad=large?k*.25:k*.055;
 svg.setAttribute('viewBox',[left-pad,top-pad,width+pad*2,height+pad*2].join(' '));
 const shape=(key,loops)=>loops.length?'<path class="mp-'+key+'" fill-rule="evenodd" d="'+loops.map(loop=>'M'+loop.join(' ')+'Z').join(' ')+'"/>':'';
 let art=assembled?board.map(s=>shape('board',[s])).join('')+glass.map(s=>shape('glass',[s])).join(''):'';
 art+=metal.map(s=>shape('metal',s)).join('');
 if(assembled)art+=shape('cuts',cuts);
 if(large){
  const r=row.size,d=pad*.48,cy=top-d,cx=left-d;
  const caption=(x,y,n,angle=0)=>'<text x="'+x+'" y="'+y+'" transform="rotate('+angle+' '+x+' '+y+')" text-anchor="middle" font-size="'+k*.062+'">'+mm(n)+'</text>';
  art+='<path class="mp-dim" d="M'+r.left+' '+top+'V'+cy+'h'+r.width+'V'+top+
   ' M'+left+' '+r.top+'H'+cx+'v'+r.height+'H'+left+'"/>'+
   caption(r.left+r.width/2,cy-k*.028,r.width)+caption(cx-k*.028,r.top+r.height/2,r.height,-90);
 }
 // All SVG coordinates above come from the bundled extrusion tables.
 svg.innerHTML=art;
 return svg;
};
function photo(row){
 const img=element('img');img.loading='lazy';img.alt='Modus '+row.photoKey;
 img.src='/account/planner/modus-photos/'+row.photo.file;
 img.onerror=()=>img.replaceWith(element('span','mp-unavailable','Фото недоступно'));
 return img;
}
function source(row){
 const link=element('a','mp-source','Фото серии · Modus '+row.photoKey+' ↗');
 link.href=row.photo.source;link.target='_blank';link.rel='noreferrer';return link;
}
function inspect(row){
 const dlg=element('dialog','mf-section-zoom');
 const title=element('strong','',row.label+' · '+size(row));
 dlg.setAttribute('aria-label','Сечение Modus '+row.code);
 const header=element('header');
 const close=action('mp-close','Закрыть',()=>dlg.close());header.append(title,close);dlg.append(header);
 const content=element('div','mp-sheet');
 const views=element('div','mp-views');
 views.append(picture(row,true,true),photo(row));
 content.append(views);
 const key=element('div','mp-legend');
 for(const [cls,text,visible] of [['metal','Профиль',true],['board','ЛДСП',row.board.length],['glass','Стекло',row.glass.length],['cuts','Обработка',row.cuts.length]])
  if(visible)key.append(element('span','mp-key-'+cls,text));
 content.append(key);
 for(const note of row.note)content.append(element('p','',note));
 const members=row.members;
 if(members&&new Set(members.map(r=>r[1])).size>1){
  const set=element('div','mp-members');
  for(const [label,sku] of members){
   const cell=element('div');
   cell.append(picture({metal:[sections[sku]]},false),element('b','',sku),element('small','',label));
   set.append(cell);
  }
  content.append(set);
 }
 content.append(source(row));dlg.append(content);
 document.body.append(dlg);
 dlg.onclose=()=>dlg.remove();
 dlg.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation();};
 dlg.showModal();
}
const pickers=new WeakMap(),sync=new WeakMap();
function styles(){
 if(document.head.querySelector('link[data-modus-sections]'))return;
 const link=element('link');link.rel='stylesheet';link.href='/account/planner/modus-section-picker.css';link.dataset.modusSections='';
 document.head.append(link);
}
const records=select=>Array.from(select.options,o=>({value:o.value,disabled:o.disabled||o.parentElement?.disabled===true}));
const keyFor=new WeakMap();
// Each trigger drives the existing select so search, model validation and
// the production/export paths see exactly the same article as before.
export function sectionPicker(select,options={}){
 const {title='Профиль Modus',open=true,slot=title}=options;
 const label=select.closest('label')??select;
 const rows=sectionChoices(records(select),select.value,options);
 const last=pickers.get(select);
 if(!rows.length||select.disabled){last?.remove();pickers.delete(select);return;}
 // Native selection and article search must also refresh the highlighted section.
 if(!sync.has(select))select.addEventListener('change',()=>queueMicrotask(()=>sync.get(select)?.()));
 const displayed=select.value;
 sync.set(select,()=>{
  if(select.isConnected&&pickers.has(select)&&select.value!==displayed)sectionPicker(select,options);
 });
 styles();
 const owner=select.closest('dialog')??select.getRootNode().host??select.form??document;
 if(!keyFor.has(owner))keyFor.set(owner,new Map());
 const cache=keyFor.get(owner);
 if(!cache.has(slot))cache.set(slot,{mode:'cut',open});
 const state=cache.get(slot);
 const area=element('details','mf-section-picker');
 area.dataset.sectionPicker=title;
 area.open=last?.open??state.open;
 area.ontoggle=()=>{if(area.isConnected)state.open=area.open;};
 pickers.set(select,area);last?.remove();label.after(area);
 const current=rows.find(row=>row.value===select.value);
 const first=current??rows.find(row=>!row.disabled)??rows[0];
 const summary=element('summary'),intro=element('span');
 intro.append(element('small','',title),element('b','',current?current.label+' · '+size(current):'Выбрать по сечению'));
 summary.append(picture(first,false),intro,element('span','mp-caret','Выбрать'));area.append(summary);
 const toolbar=element('div','mp-toolbar'),gallery=element('div','mp-gallery'),info=element('div','mp-info');
 area.append(toolbar,gallery,info);
 function pick(value){
  const target=Array.from(select.options).find(o=>o.value===value);
  if(!target||target.disabled||select.matches(':disabled')||value===select.value)return;
  state.open=area.open;
  select.value=value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  sync.get(select)?.();
 }
 function render(){
  for(const b of toolbar.children)b.setAttribute('aria-pressed',String(b.dataset.view===state.mode));
  gallery.replaceChildren();
  const groups=new Map();
  for(const r of rows){
   if(!groups.has(r.group)){
    const list=element('div','mp-list');
    gallery.append(element('b','mp-heading',r.group),list);groups.set(r.group,list);
   }
   const b=action('mp-tile',null,()=>pick(r.value));
   b.dataset.modusSection=r.code;
   b.setAttribute('aria-pressed',String(r===current));
   b.disabled=r.disabled;
   b.title=r.label+' · '+size(r)+(r.disabled?' · недоступно для этого фасада':'');
   b.append(state.mode==='photo'?photo(r):picture(r,state.mode==='assembly'),element('span','',r.code));
   groups.get(r.group).append(b);
  }
  info.replaceChildren();
  if(!current){
   info.append(element('small','','Выберите профиль. Неактивные варианты недоступны для этого фасада.'));
   return;
  }
  const r=current;
  const head=element('div','mp-current');
  head.append(element('strong','',current.label+' · '+size(r)),action('mp-enlarge','Увеличить',()=>inspect(r)));
  info.append(head);
  const variants=current.choices;
  function choices(label,key,allowed,format){
   const distinct=new Set(allowed.map(v=>v[key]).filter(Boolean));
   if(!distinct.size)return;
   const line=element('div','mp-options');
   line.append(element('span','',label));
   for(const v of distinct){
    const pool=allowed.filter(o=>o[key]===v);
    const exact=pool.find(o=>!o.disabled&&o.length===r.length);
    const chosen=exact??pool.find(o=>!o.disabled)??pool[0];
    const b=action('mp-chip',format(chosen),()=>pick(chosen.value));
    b.disabled=chosen.disabled||Boolean(key==='finish'&&r.length&&!exact);
    if(b.disabled&&key==='finish')b.title='Нет этой отделки для длины '+r.length+' мм. Сначала выберите другую длину.';
    b.dataset.modusVariant=key;
    b.setAttribute('aria-pressed',String(current[key]===v));
    line.append(b);
   }
   info.append(line);
  }
  choices('Цвет','finish',variants,v=>v.shade+' '+v.finish);
  choices(r.code==='RT'?'Модель и длина':r.code.startsWith('RP ')?'Серийные длины, мм':'Длина, мм','length',variants.filter(o=>o.finish===current.finish),v=>
   v.code==='RT'?v.model+' · '+v.length+' мм':String(v.length));
  if(info.querySelector('[data-modus-variant="finish"]:disabled'))
   info.append(element('small','','Недоступные цвета не выпускаются или не подходят для выбранной длины. Сначала выберите другую длину.'));
  info.append(element('small','',r.code==='TW 06'?'На весь торец · вычет 28 мм. В вырез · габарит плиты сохраняется.':r.note[0]));
  if(state.mode==='photo')info.append(source(r));
 }
 for(const [id,name] of modes){
  const b=action('mp-mode',name,()=>{state.mode=id;render();});b.dataset.view=id;
  toolbar.append(b);
 }
 render();
 return area;
}
