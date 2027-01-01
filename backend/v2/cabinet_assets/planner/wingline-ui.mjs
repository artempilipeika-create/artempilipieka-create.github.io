import {wingLinePlan} from './wingline-l.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';

const mk=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const btn=(text,onclick,cls)=>Object.assign(mk('button',text,cls),{type:'button',onclick});
const format=n=>Number(n.toFixed(2)).toLocaleString('ru-RU',{maximumFractionDigits:2});
const base='https://ihnlver43yzmlyywutd270y.blob.core.windows.net/medias/addon/montage/MTA_';
const instructions={
 '9339477':'934583200_WL_L_PC_leicht_li','9339389':'934583500_WL_L_PC_leicht_re',
 '9339352':'933582300_WL_L_Basis_DHMFLI','9339344':'934583300_WL_L_PC_schwer_re'};
const sides={left:'слева',right:'справа'};
const names={'door-left':'Левая створка','door-right':'Правая створка',left:'Левая боковина',right:'Правая боковина'};
const profiles=[
 ['9339477','12 кг · слева'],['9339389','12 кг · справа'],
 ['9339352','25 кг · слева'],['9339344','25 кг · справа']];
function draw(canvas,p,opening){
 // Top view, two linked leaves. Fold joint follows a circle, carriage stays on its track.
 const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,420,272);
 const {width:w,depth}=p.input,k=340/w,start=p.side==='left'?40:380;
 const hand=p.sign,arm=(p.width+1.5)*k,theta=opening*.0142;
 const a=[start+hand*3*k,81],b=[a[0]+hand*arm*Math.cos(theta),81+arm*Math.sin(theta)],end=[2*b[0]-a[0],81];
 const line=(u,v,col,l=2)=>{c.strokeStyle=col;c.lineWidth=l;c.beginPath();c.moveTo(...u);c.lineTo(...v);c.stroke()};
 const dot=(u,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(...u,r,0,2*Math.PI);c.fill()};
 const label=(t,x,y)=>{c.fillStyle='#345749';c.font='17px system-ui';c.textAlign='center';c.fillText(t,x,y)};
 c.fillStyle='#e2e8e4';c.fillRect(40,14,340,58);
 line([40,14],[380,14],'#87968f');for(const x of [40,380])line([x,13],[x,73],'#87968f',5);
 label('Вид сверху  ·  '+w+' × '+depth+' мм',210,41);
 line([47,64],[373,64],'#a2b5ae',4);
 line([end[0],64],end,'#966321',3);dot([end[0],64],5,'#b27b32');
 const leaf=(l,r,col)=>{line(l,r,'#234c42',10);line(l,r,col,6)};
 leaf(a,b,'#407c6b');leaf(b,end,'#d7ad75');
 for(const [v,col] of [[a,'#17493b'],[b,'#17493b'],[end,'#b17d3a']]){dot(v,5.5,col);dot(v,2,'white')}
 const x=p.side==='left'?301:119;
 if(opening>68)label('Петли '+sides[p.side],x,173);
}
function download(p){
 const lines=[
  ['ПРОБА WingLine L',p.article,'Корпус',p.input.width,p.input.height,p.input.depth],
  ['Одна створка',p.width,p.height,18,'Масса, кг',format(p.weight)],
  ['Профиль, мм',p.rail,'Крепить по месту. Перед сверлением сверить образец.'],
  ['Артикул','Наименование','Количество'],...p.bom,[],
  ['Смотреть снаружи. X от левой кромки створки или спереди боковины. Y от низа детали. Сверление с внутренней стороны.'],
  ['Деталь','X, мм','Y, мм','Диаметр, мм','Глубина, мм','Узел'],
  ...p.holes.map(t=>[names[t.part],t.x,t.y,t.diameter,t.depth,t.group])];
 const csv=lines.map(r=>r.map(v=>'"'+(typeof v==='number'?String(v).replace('.',','):v.replaceAll('"','""'))+'"').join(';')).join('\r\n');
 const link=mk('a');link.download='WingLine-'+p.article+'-'+p.input.width+'x'+p.input.height+'.csv';
 link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
export function showWingLine(signal){
 if(document.getElementById('mf-wingline')||signal?.aborted)return;
 const dialog=mk('dialog'),style=mk('link'),controls=mk('div','','wl-controls'),body=mk('div','','wl-body');
 style.rel='stylesheet';style.href='/account/planner/wingline.css';document.head.append(style);
 dialog.id='mf-wingline';dialog.setAttribute('aria-labelledby','wl-title');
 const head=mk('header'),title=mk('h2','Hettich WingLine L'),foot=mk('footer');
 title.id='wl-title';head.append(title,btn('Назад',()=>dialog.close()));
 const presets=mk('div','','wl-presets'),summary=mk('div','','wl-summary'),fields=mk('div','','wl-fields');
 presets.append(btn('Верхний шкаф',()=>preset(false)),btn('Высокий шкаф',()=>preset(true)));
 const article=mk('select'),inputs={};
 for(const [sku,text] of profiles)article.add(new Option(sku+' · '+text,sku));
 function field(parent,name,x){const label=mk('label',name);label.append(x);parent.append(label)}
 controls.append(presets);field(controls,'Артикул · нагрузка на створку · петли',article);
 for(const [key,text] of [['width','Ширина, мм'],['height','Высота, мм'],['depth','Глубина, мм'],
  ['elevation','Под дном, мм'],['density','Плотность, кг/м³'],['extra','Ручка и отделка, кг']]){
  const x=mk('input');x.type='number';x.step=key==='extra'?'.01':'1';x.min='0';x.required=true;x.name=key;
  inputs[key]=x;field(fields,text,x);
 }
 const measured=mk('input');measured.type='number';measured.min='.01';measured.step='.01';measured.name='measured';
 measured.placeholder='По плотности и добавкам';
 controls.append(fields);field(controls,'Вес готовой створки с ручкой, кг',measured);
 controls.append(mk('p','За основу берём более тяжёлую створку. Введите её фактический вес, если он известен.','wl-note'));
 const preview=mk('div','','wl-preview'),canvas=mk('canvas'),slider=mk('input'),range=mk('label');
 canvas.width=840;canvas.height=544;canvas.setAttribute('role','img');
 slider.type='range';slider.min='0';slider.max='100';slider.value='61';slider.setAttribute('aria-label','Складывание дверей');
 range.append(mk('span','Закрыто'),slider,mk('span','Открыто'));
 preview.append(canvas,range);
 const info=mk('p','','wl-note'),bom=mk('div','','wl-bom'),output=mk('div','','wl-out'),manual=mk('a','Монтажная схема Hettich ↗');
 manual.target='_blank';manual.rel='noopener noreferrer';
 const error=mk('p','','wl-error');error.setAttribute('role','alert');
 const caution=mk('p','Отдельный образец из плиты 18 мм. Проект не меняется. На схеме показан принцип складывания. В БАЗИСе механизмы упрощены и закрыты. Сверьте ход и присадку на образце. Крепление профилей по месту. Опоры, навесы и ручка в сборку не входят.','wl-note');
 const status=mk('span','Проверочный модуль');
 let current;
 const csv=btn('Карта CSV',()=>{if(current)download(current)});
 const bazis=btn('В БАЗИС .b3d',async()=>{
  if(!current)return;
  const snapshot=current;
  try{
   const {openB3d}=await import('./b3d-ui.mjs');
   if(!dialog.open||current!==snapshot||!document.getElementById('b3d-download'))return;
   openB3d(async()=>JSON.stringify({wingline:snapshot.input}));
  }catch{status.textContent='Не удалось открыть сборку БАЗИС.'}
 },'wl-go');
 foot.append(status,csv);
 if(document.getElementById('b3d-download'))foot.append(bazis);
 else status.textContent='Для .b3d нужен доступ к БАЗИСу';
 function paint(){
  if(!current)return;
  canvas.setAttribute('aria-label','Складная дверь, петли '+sides[current.side]+', раскрытие '+slider.value+'%');
  draw(canvas,current,Number(slider.value));
 }
 slider.oninput=paint;
 function refresh(){
  manual.href=base+instructions[article.value]+'.pdf';
  for(const key of ['density','extra'])inputs[key].disabled=measured.value!=='';
  const values=Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.valueAsNumber]));
  if(measured.value!==''){values.density=750;values.extra=0}
  current=null;csv.disabled=bazis.disabled=true;summary.replaceChildren();bom.replaceChildren();info.textContent='';
  try{
   if(measured.validity.badInput)throw Error('Проверьте массу створки.');
   current=wingLinePlan({...values,article:article.value,measured:measured.value===''?null:measured.valueAsNumber});
  }catch(e){error.textContent=e.message;preview.hidden=true;status.textContent='Проверьте параметры шкафа ↓';return}
  status.textContent=bazis.isConnected?'Проверочный модуль':'Для .b3d нужен доступ к БАЗИСу';
  error.textContent='';preview.hidden=false;csv.disabled=bazis.disabled=false;
  const p=current;
  for(const [name,value] of [['Две створки',format(p.width)+' × '+p.height+' мм'],
   [measured.value?'По весам':'По расчёту',format(p.weight)+' / '+p.limit+' кг'],
   ['Профиль',p.rail+' мм'],['Отверстия',String(p.holes.length)]]){
   const mx=mk('div');mx.append(mk('small',name),mk('strong',value));summary.append(mx);
  }
  info.textContent='Петли '+sides[p.side]+'. Зазоры по бокам и в центре 3 мм. '+(p.bottom?
   'Два профиля. Фасады на 55 мм ниже дна. До пола '+p.floor+' мм. Освободите 40 мм спереди под дном.':
   'Только верхний профиль. Сверху и снизу по 2 мм.');
  for(const [sku,name,qty] of p.bom){
   const row=mk('div');row.append(mk('b',sku),mk('span',name),mk('strong','× '+qty));bom.append(row);
  }
  paint();
 }
 function preset(high){
  const values=high?[1000,2100,560,100,750,.35]:[900,720,330,1450,750,.35];
  Object.values(inputs).forEach((x,i)=>x.value=values[i]);
  article.value=high?'9339352':'9339477';measured.value='';refresh();
 }
 article.onchange=refresh;
 for(const el of [...Object.values(inputs),measured])el.oninput=refresh;
 const card=mk('div','','wl-hinge'),img=hingePhotoCard('9071205')?.querySelector('img');
 if(img){img.alt='Hettich Sensys 8645i';card.append(img)}
 card.append(mk('span','Sensys 8645i · 9071205. Для WingLine нужна планка 1,5 мм. На эту пару фасадов обычные распашные петли не добавляются.'));
 controls.append(card,manual);
 output.append(summary,preview,error,info,bom);
 const columns=mk('div','','wl-columns');columns.append(controls,output);
 body.append(columns,caution);dialog.append(head,body,foot);
 const close=()=>dialog.close();
 dialog.onclose=()=>{style.remove();dialog.remove();signal?.removeEventListener('abort',close)};
 signal?.addEventListener('abort',close,{once:true});document.body.append(dialog);preset(false);dialog.showModal();
}
