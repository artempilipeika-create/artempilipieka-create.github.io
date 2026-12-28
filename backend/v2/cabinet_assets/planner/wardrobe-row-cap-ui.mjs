import {capTypes,rowTrimLabels} from './wardrobe-cap-link.mjs';
import {previewRowCap,previewRowTrim} from './wardrobe-row.mjs';
import {stockInput,stockResult} from './wardrobe-row-stock.mjs';
import {assemblyHeight,lowerBodyHeight} from './wardrobe-trim-layout.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {wireToeBreaks} from './wardrobe-row-toe-ui.mjs';

const el=(tag,title,cls)=>{const n=document.createElement(tag);if(title)n.textContent=title;if(cls)n.className=cls;return n;};
const btn=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;return b;};
const capOf=c=>c.fields.surround?.cap;
const mm=n=>n.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:2});

export function changeRowCaps(row,make){
 // A failed resize may not leave half the cabinets with a new height.
 const fields=row.cabinets.map(({fields},i)=>{
  try{
   const f=structuredClone(fields);
   f.overallHeight??=assemblyHeight(f);
   const a=f.surround??={};
   a.cap=make(a.cap,i);
   f.height=lowerBodyHeight(f);
   wardrobeSpec(f);
   return f;
  }catch(e){throw Error('Шкаф '+(i+1)+' · '+e.message);}
 });
 fields.forEach((f,i)=>row.cabinets[i].fields=f);
}
export function addRowCaps(row,shape){
 if(!Object.hasOwn(capTypes,shape))throw Error('Выберите конструкцию закладной.');
 const old=row.cabinets.map(capOf).find(Boolean);
 if(old&&(!Object.hasOwn(capTypes,old.shape)||old.seam||old.stripHeight||old.fixing))
  throw Error('Укажите конструкцию и крепёж отдельно в анкете каждого шкафа.');
 changeRowCaps(row,c=>c??(old?{...old,gapLeft:0,gapRight:0}:{
  shape,fit:'body',height:({flat:18,double:36})[shape]??80,inset:0,...shape==='vertical'?{}:{depth:100}
 }));
 row.commonCap=true;
}

export function rowCapDiagram(plan){
 const strip=plan.role&&rowTrimLabels[plan.role];
 const k=512/plan.width,X=x=>14+k*x;
 let art='',marks='';
 const text=(x,y,n,fill)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" font-size="12" fill="'+fill+'">'+mm(n)+'</text>';
 for(const [i,s] of plan.segments.entries()){
  const x=X(s.lo),w=k*(s.hi-s.lo);
  art+='<rect x="'+x+'" y="37" width="'+w+'" height="34" fill="#eff5ed" stroke="#718974"/>'+
   '<path d="M'+(x+3)+' 70V40h'+(w-6)+'v30" fill="none" stroke="#8ba493" stroke-width="2"/>';
  if(w>35)art+=text(x+w/2,61,s.spec.width,'#264e3e');
  if(i===plan.segments.length-1)continue;
  const active=plan.pieces.some(p=>p.ids.at(-1)===s.id),at=X(s.hi);
  const title=(strip?strip+' · стык':'Стык закладной')+' после шкафа '+(i+1);
  marks+='<g data-toe-break="'+i+'" data-at="'+at+'" role="button" tabindex="0" aria-label="'+title+'" aria-pressed="'+active+'" transform="translate('+at+' 0)" cursor="ew-resize">'+
   '<title>'+title+'</title><path d="M0 4V69" stroke="'+(active?'#ba6211':'#68869b')+'" stroke-dasharray="'+(active?'none':'3 2')+'" stroke-width="2"/>'+
   '<rect x="-10" y="24" width="20" height="17" rx="4" fill="'+(active?'#ffdb93':'#f3f8fe')+'" stroke="#43664d"/>'+
   '<path d="M-6 32h12m-3 -3 3 3 -3 3m-6 -6 -3 3 3 3" fill="none" stroke="#255347"/></g>';
 }
 for(const p of plan.pieces){
  const w=k*(p.hi-p.lo);
  art+='<rect x="'+X(p.lo)+'" y="6" width="'+w+'" height="28" fill="#23664c" stroke="white"/>';
  if(w>42)art+=text(X((p.lo+p.hi)/2),24,p.hi-p.lo,'white');
 }
 return '<svg viewBox="0 0 540 76" role="img" aria-label="'+(strip||'Длина закладных над шкафами')+'" xmlns="http://www.w3.org/2000/svg">'+art+marks+'</svg>';
}

const stripHeight=(c,role)=>role==='lower'?c.fields.surround?.lower?.height:
 capOf(c)?.shape==='strip'?capOf(c).height:capOf(c)?.stripHeight;

export function fillMissingStrips(row,role,height){
 if(!Object.hasOwn(rowTrimLabels,role)||!Number.isInteger(height)||height<40||height>1200)
  throw Error('Укажите высоту фальшпланки от 40 до 1200 мм.');
 const fields=row.cabinets.map((entry,i)=>{
  if(stripHeight(entry,role))return entry.fields;
  const f=structuredClone(entry.fields),a=f.surround??={};
  if(role==='upper'){
   if(a.cap)throw Error('Шкаф '+(i+1)+' · добавьте верхнюю планку к существующей закладной в анкете шкафа.');
   f.overallHeight??=assemblyHeight(f);
   a.cap={shape:'strip',height,inset:0,finish:'front',fit:'body'};
   f.height=lowerBodyHeight(f);
  }else a.lower={height};
  try{wardrobeSpec(f);}catch(e){throw Error('Шкаф '+(i+1)+' · '+e.message);}
  return f;
 });
 fields.forEach((f,i)=>row.cabinets[i].fields=f);
 (row.sharedTrims??={})[role]=true;
}

function rowStripControls(ui,body){
 const {row}=ui,change=fn=>ui.action(fn);
 const holder=el('details',null,'wardrobe-row-toe');
 holder.dataset.rowStrips='';
 holder.open=Object.values(row.sharedTrims??{}).some(Boolean);
 holder.append(el('summary','Общие фальшпланки ряда'),el('small','Сначала выберите планки в шкафах или укажите высоту для недостающих. Новые планки 18 мм идут в плоскости фасадов. Закладные и цоколи сохраняют отдельные стыки.'));
 body.append(holder);
 for(const [role,title] of Object.entries(rowTrimLabels)){
  const box=el('fieldset'),bar=el('div',null,'toe-modes');
  box.dataset.trimRole=role;box.append(el('legend',title),bar);holder.append(box);
  const enabled=!!row.sharedTrims?.[role];
  const heights=row.cabinets.map(c=>stripHeight(c,role));
  if(heights.some(h=>!h)){
   const label=el('label','Высота, мм'),input=el('input');
   input.setAttribute('aria-label',title+' · высота, мм');
   Object.assign(input,{type:'number',step:1,min:40,max:1200,value:heights.find(Boolean)??''});
   label.append(input);
   bar.append(label,btn('Добавить недостающие',()=>change(()=>fillMissingStrips(row,role,input.valueAsNumber))));
   box.append(el('small',role==='upper'?'Общая высота сохранится. Высота корпуса уменьшится на высоту планки.':'Под дном должно быть место для планки. Опоры и цоколь не меняются.'));
   if(!enabled)continue;
  }
  for(const [flag,name] of [[false,'Отдельные планки'],[true,'Общая планка']]){
   const b=btn(name,()=>change(()=>{(row.sharedTrims??={})[role]=flag;}));
   b.setAttribute('aria-pressed',String(enabled===flag));bar.append(b);
  }
  if(!enabled)continue;
  stockInput(box,row,role,change);
  let plan;
  try{plan=previewRowTrim(row,ui.app.adapter,role);}catch(e){box.append(el('p',e.message,'toe-warning'));continue;}
  const art=el('div',null,'toe-elevation');art.innerHTML=rowCapDiagram(plan);box.append(art);
  const save=breaks=>change(()=>{(row.trimBreaks??={})[role]=breaks;});
  wireToeBreaks(art,plan,row.trimBreaks?.[role]??[],save);
  stockResult(box,plan,save);
  if(row.trimBreaks?.[role]?.length)box.append(btn('Расставить стыки планки автоматически',()=>save([])));
  box.append(el('strong',plan.pieces.map(p=>mm(p.hi-p.lo)+' × '+mm(plan.segments[0].height)).join(' + ')+' мм'));
  box.append(el('small','Крепёж и присадку общей планки необходимо согласовать вручную.'));
 }
}

export function rowCapControls(ui,body,select,number){
 const {row}=ui,entries=row.cabinets;
 if(entries.length<2)return;
 rowStripControls(ui,body);
 if(!row.commonCap&&entries.some(c=>capOf(c)?.shape==='strip'))return;
 const box=el('fieldset',null,'wardrobe-row-toe'),bar=el('div',null,'toe-modes');
 box.dataset.rowCaps='';box.append(el('legend','Закладная над рядом'),bar);body.append(box);
 const caps=entries.map(capOf),base=caps.find(Boolean);
 const action=fn=>ui.action(fn);
 if(caps.some(c=>!c)){
  if(!base)select(bar,'Конструкция закладной ряда',Object.entries(capTypes),row.newCapType??'flat',v=>row.newCapType=v);
  bar.append(btn(base?'Добавить недостающие закладные':'Добавить общую закладную',()=>action(()=>addRowCaps(row,row.newCapType??base?.shape??'flat'))));
  box.append(el('small','Высота шкафа сохранится. Корпус станет ниже на высоту добавленной закладной. Крепёж выбирается в анкете каждого шкафа.'));
  if(!row.commonCap)return;
 }
 for(const [mode,title] of [[false,'Отдельные закладные'],[true,'Общая закладная']]){
  const b=btn(title,()=>action(()=>{row.commonCap=mode;}));b.dataset.rowCap=String(mode);
  b.setAttribute('aria-pressed',String(!!row.commonCap===mode));bar.append(b);
 }
 if(!row.commonCap)return;
 stockInput(box,row,'cap',action);
 if(base&&caps.every(c=>c?.shape===base.shape&&Object.hasOwn(capTypes,c.shape))){
  box.append(el('small',capTypes[base.shape].replace('18 мм',(base.stock??18)+' мм')+' · размеры для всего ряда, мм'));
  const fields=el('div',null,'wardrobe-row-fields');box.append(fields);
  const field=(title,key,min,max,which=()=>true,i=0)=>{
   const values=caps.filter((_,idx)=>which(idx)).map(c=>c[key]??0);
   if(new Set(values).size>1)box.append(el('small',title+' · сейчас '+values.join(' / ')+' мм. Ввод изменит весь ряд.'));
   number(fields,title,caps[i][key]??0,min,max,n=>changeRowCaps(row,(c,idx)=>which(idx)?{...c,[key]:n}:c));
  };
  if(base.shape!=='vertical')field('Глубина закладной ряда','depth',base.shape==='angle'?40+(base.stock??18):40,1200);
  if(['vertical','angle'].includes(base.shape))field('Высота закладной ряда','height',40,1200);
  field('Отступ от фасада','inset',0,1200);
  field('Слева от края ряда','gapLeft',0,2400,i=>i===0);
  field('Справа от края ряда','gapRight',0,2400,i=>i===caps.length-1,caps.length-1);
  if(caps.some((c,i)=>i&&c.gapLeft||i<caps.length-1&&c.gapRight))
   box.append(btn('Убрать отступы между шкафами',()=>action(()=>changeRowCaps(row,(c,i)=>({...c,gapLeft:i?0:c.gapLeft,gapRight:i===caps.length-1?c.gapRight:0})))));
 }
 let plan;
 try{plan=previewRowCap(row,ui.app.adapter);}catch(e){box.append(el('p',e.message,'toe-warning'));return;}
 const art=el('div',null,'toe-elevation');art.dataset.capDiagram='';art.innerHTML=rowCapDiagram(plan);box.append(art);
 wireToeBreaks(art,plan,row.capBreaks??[],values=>action(()=>row.capBreaks=values));
 stockResult(box,plan,values=>action(()=>row.capBreaks=values));
 if(row.capBreaks?.length)box.append(btn('Расставить стыки закладной автоматически',()=>action(()=>row.capBreaks=[])));
 const result=el('div',null,'toe-result'),note=el('div');
 for(const {key,width} of plan.segments[0].faces){
  const role={vertical:'Вертикальная',flat:'Горизонтальная',upper:'Верхняя'}[key.split('-').at(-1)];
  note.append(el('strong',role+' · '+plan.pieces.map(p=>mm(p.hi-p.lo)+' × '+mm(width)).join(' + ')+' мм'));
 }
 note.append(el('span','Низ от пола '+mm(plan.segments[0].floor)+' мм · '+(base.stock??18)+' мм каждая плита. Стыки совпадают у всех слоёв.'));
 result.append(note);box.append(result);
}
