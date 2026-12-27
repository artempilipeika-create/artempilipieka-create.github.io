import {plinthFoot,plinthPanel,plinthBoards,trimWidth} from './plinth-options.mjs';
import {previewRowPlinth} from './wardrobe-row.mjs';
import {lowerBodyHeight,assemblyHeight} from './wardrobe-trim-layout.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {fittingImage} from './hardware-photos.mjs';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const mm=n=>n.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:2});
const btn=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=action;return b;};
const svg=(w,h,label,art)=>'<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'" xmlns="http://www.w3.org/2000/svg">'+art+'</svg>';
const rect=(x,y,w,h,fill,stroke='#426655')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".8"/>';
const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#204839" font-size="12">'+t+'</text>';

export function rowToeDiagram(row,plan){
 const parts=row.cabinets.map(c=>c.fields),sum=parts.reduce((s,f)=>s+f.width+trimWidth(f.surround?.left)+trimWidth(f.surround?.right),0);
 const scale=512/sum,shared=!!plan;
 let art='',x=14;
 const boards=[];
 for(const [i,s] of parts.entries()){
  const w=s.width*scale,t=Math.max(3,s.thickness*scale),p=plinthPanel(s);
  x+=scale*trimWidth(s.surround?.left);
  const post=(side,X)=>{
   const key=row.cabinets[i].id+':'+side,cut=plan?.cuts.has(key);
   const full=s.feet?.[side]==='side';
   art+=rect(X,4,t,full?64:38,cut?'#e7b970':'#d6e2d9');
   if(cut)art+='<path d="M'+(X+t/2)+' 35v8" stroke="#92541a" stroke-width="2"/>';
  };
  post('left',x);post('right',x+w-t);
  art+=rect(x+t,35,w-2*t,7,'#c9d9cf');
  if(w>48)art+=label(x+w/2,24,mm(s.width));
  for(const b of plinthBoards(s,p)){
   const left=x+scale*((s.width-b.width)/2+b.x),right=left+scale*b.width;
   boards.push({lo:left,hi:right});
  }
  x+=w+scale*trimWidth(s.surround?.right);
 }
 const lines=shared?plan.pieces.map(p=>({lo:14+p.lo*scale,hi:14+p.hi*scale})):boards;
 for(const {lo,hi} of lines){
  art+=rect(lo,45,hi-lo,23,'#23664c','#fff');
  if(hi-lo>46)art+=label((lo+hi)/2,61,mm((hi-lo)/scale)).replace('#204839','#fff');
 }
 art+='<path d="M6 69H534" stroke="#879b8e"/>';
 return svg(540,74,shared?'Планки общего цоколя под шкафами':'Цоколь и боковые стойки шкафов',art);
}
export function toeSection(cut,t){
 const {depth:d,height:h,radius:r}=cut,k=Math.min(105/h,118/d);
 const y=25,base=y+h*k,x=42,z=x+d*k;
 const shape='M7 5H'+z+'V'+y+'H'+(x+r*k)+'A'+r*k+' '+r*k+' 0 0 0 '+x+' '+(y+r*k)+'V'+base+'H7Z';
 const note='Глубина '+mm(d)+' мм, высота '+mm(h)+' мм, внутренний радиус R5';
 return svg(205,150,note,'<path d="'+shape+'" fill="#dae5dc" stroke="#345441"/>'+
   rect(x+k,y+3*k,t*k,(h-3)*k,'#216548')+
   '<path d="M'+(x+1.5*k)+' '+(y+1.5*k)+'L23 22H14M'+x+' '+(base+4)+'v7m0 -4H'+z+'m0 -3v7M'+(z+4)+' '+y+'h8m-4 0V'+base+'m-4 0h8" stroke="#98601e" fill="none"/>'+
   label(22,16,'R5')+label((x+z)/2,base+19,mm(d))+label(z+24,(y+base)/2+4,mm(h)));
}
function assignFeet(row,source){
 const ref=source?.fields.feet??{article:'86502',front:80,rear:60};
 const list=row.cabinets.map(c=>{
  const f=structuredClone(c.fields);
  if(!plinthFoot(f)&&f.feet)throw Error('Сначала проверьте декоративные или торцевые опоры в анкете шкафа.');
  if(f.bottomFit==='none')throw Error('Для накладных опор необходимо дно.');
  f.overallHeight??=assemblyHeight(f);
  f.feet={...f.feet,article:ref.article,front:ref.front,rear:ref.rear};
  f.height=lowerBodyHeight(f);
  wardrobeSpec(f);
  return f;
 });
 list.forEach((f,i)=>row.cabinets[i].fields=f);
}
export function rowToeControls(ui,body,select,number){
 const {row,selected}=ui,c=row.cabinets[selected];
 if(!c)return;
 const box=el('fieldset',null,'wardrobe-row-toe');
 box.append(el('legend','Цоколь ряда'));body.append(box);
 const change=fn=>ui.action(fn);
 const ref=plinthFoot(c.fields)?c:row.cabinets.find(x=>plinthFoot(x.fields));
 if(!ref||row.cabinets.some(entry=>!plinthFoot(entry.fields))){
  const eligible=row.cabinets.every(e=>!e.fields.feet||plinthFoot(e.fields));
  if(eligible){
   const leg=plinthFoot(ref?.fields)??plinthFoot({feet:{article:'86502'}});
   box.append(el('small','Установить одинаковые опоры на ряд с сохранением общей высоты шкафов'));
   const card=btn('',()=>change(()=>assignFeet(row,ref)));
   card.className='foot-row';card.dataset.rowFoot=leg.article;
   card.append(fittingImage(leg.article,leg.name),el('span',leg.name+' · арт. '+leg.article+' · '+leg.height+' мм'));box.append(card);
  }else box.append(el('small','Для общего цоколя выберите накладные опоры в каждом шкафу. Декоративные и торцевые опоры сохраняются.'));
  if(!ref)return;
 }
 const bar=el('div',null,'toe-modes');
 for(const [mode,title] of [['auto','Как в шкафах'],['shared','Общий цоколь'],['separate','Раздельные']]){
  const b=btn(title,()=>change(()=>{row.plinth=mode;}));b.dataset.rowToe=mode;
  b.setAttribute('aria-pressed',String(row.plinth===mode));
  b.disabled=mode==='shared'&&row.cabinets.length<2;
  bar.append(b);
 }
 box.append(bar);
 const fields=el('div',null,'wardrobe-row-fields');
 if(plinthFoot(c.fields)){
  for(const [key,title] of [['left','Стойка слева'],['right','Стойка справа']]){
   const choices=[['end','До дна'],...(c.fields.bottomFit==='overlay'?[]:[['side','До пола']])];
   select(fields,title,choices,c.fields.feet[key]??'end',v=>{
    if(v==='side')c.fields.feet[key]='side';else delete c.fields.feet[key];
   });
  }
  number(fields,'До оси опор, мм',c.fields.feet.front,30+c.fields.thickness,c.fields.depth-60,v=>{c.fields.feet.front=v;});
  box.append(el('small','Шкаф '+(selected+1)+' · передние опоры и примыкания'),fields);
 }
 if(row.cabinets.length===1){box.append(el('small','Добавьте второй шкаф для общего цоколя.'));return;}
 let plan;
 try{
  if(row.plinth==='shared')plan=previewRowPlinth(row,ui.app.adapter);
 }catch(e){
  box.append(el('p',e.message,'toe-warning'));
  if(ref&&row.cabinets.every(c=>plinthFoot(c.fields)))box.append(btn('Выровнять опоры по выбранному шкафу',()=>change(()=>assignFeet(row,ref))));
  return;
 }
 const art=el('div',null,'toe-elevation');
 art.innerHTML=rowToeDiagram(row,plan);box.append(art);
 if(!plan){
  box.append(el('small',row.plinth==='separate'?'У каждого шкафа своя планка. Вырезов под общий цоколь нет.':
   'Соседние планки могут объединяться до стойки в пол. Выберите «Общий цоколь», чтобы пройти через внутренние стойки.'));
  return;
 }
 const desc=el('div',null,'toe-result'),note=el('div');
 const h=plan.segments[0].height;
 note.append(el('strong',plan.pieces.map(p=>mm(p.hi-p.lo)+' × '+h).join(' + ')+' мм'));
 note.append(el('span','ПВХ по четырём торцам · сверху 3 мм'));
 if(plan.pieces.length>1)note.append(el('span','Стык по границе шкафов · заготовка до '+plan.limit+' мм'));
 if(plan.cuts.size){
  const n=plan.cuts.values().next().value;
  const section=el('div',null,'toe-section');section.innerHTML=toeSection(n,plan.segments[0].thickness);
  desc.append(section);
  note.append(el('strong','Вырезов во внутренних стойках — '+plan.cuts.size),
   el('span','Спереди снизу · '+mm(n.depth)+' × '+n.height+' мм · R5'),
   el('span','За планкой 1 мм. Крайние стойки сохраняются.'));
 }else note.append(el('span','Внутренние стойки не мешают планке. Вырезы не нужны.'));
 desc.append(note);box.append(desc);
}
