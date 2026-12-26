import {fitIssue} from './hardware-fit.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import {kbCodes,kbFit,kbProfiles,kbThickness} from './kitchen-upper-kb.mjs';

export const kbFinishes={A25:['Чёрный браш','#242829'],A00:['Серебро','#a7b0b3'],A11:['Белый матовый','#e4e6e1'],A16:['Белый глянец','#f1f3f5'],A18:['Титан','#787571'],A04:['Инокс','#929590'],A21:['Латунь','#b48b47']};
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const number=n=>String(n).replace('.',',');
export function kbChoices(parent,setting,change,{module=false,depth=317,span=600,plain=true,locked=false}={}){
 const group=el('fieldset');group.className='kitchen-kb';group.style.cssText='grid-column:1/-1;min-width:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px';
 group.append(el('legend','Modus · ручка в дне верхнего шкафа'));parent.append(group);
 const make=(title,rows,selected)=>{
  const label=el('label',title),select=el('select');select.setAttribute('aria-label',title);
  for(const [id,name] of rows)select.add(new Option(name,id));
  select.value=selected;label.append(select);group.append(label);return select;
 };
 const profile=make('Профиль дна',[
  ...(module?[['','Без профиля KB']]:[]),
  ...kbCodes.filter(code=>(plain||code!=='KB 94')&&(setting?.sku===code||
   !fitIssue(()=>kbFit({sku:code,mount:setting?.mount??'false',color:kbProfiles[code].colors[0]},kbThickness(code),span,depth)))).map(code=>[code,code+' · ЛДСП '+kbThickness(code)+' мм'])],setting?.sku??(module?'':'KB 93'));
 sectionPicker(profile,{title:'Ручка в дне',open:Boolean(setting)});
 const mount=make('Монтаж KB',[['false','Общее фальшдно'],['bottom','Врезка в дно шкафа']],setting?.mount??'false');
 const color=make('Отделка KB',[],''),light=make('Подсветка KB',[['off','Без подсветки'],['on','С лентой и экраном']],setting?.light?'on':'off');
 const feed=make('Вывод LED',[['left','У левого торца'],['right','У правого торца']],setting?.feed??'left');
 const view=el('div'),canvas=el('canvas'),note=el('div');
 view.style.cssText='grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap';
 note.style.cssText='flex:1 1 190px;font-size:13px;line-height:1.55';
 canvas.width=544;canvas.height=268;canvas.style.cssText='max-width:100%;width:272px;height:auto;background:#f6f7f2;border-radius:8px';
 canvas.setAttribute('role','img');view.append(canvas,note);group.append(view);
 const read=()=>profile.value?{sku:profile.value,mount:mount.value,color:color.value,light:light.value==='on',...(light.value==='on'&&feed.value==='right'?{feed:'right'}:{})}:null;
 function render(){
  const p=kbProfiles[profile.value];
  for(const select of [mount,color,light])select.closest('label').hidden=select.disabled=!p||select===light&&!p.led;
  feed.closest('label').hidden=feed.disabled=!p?.led||light.value!=='on';
  view.hidden=!p;view.style.display=p?'flex':'none';
  if(!p)return;
  const shade=color.value||setting?.color||'A25';
  color.replaceChildren(...p.colors.map(c=>new Option(c+' · '+kbFinishes[c][0],c)));
  color.value=p.colors.includes(shade)?shade:'A25';
  if(!p.led)light.value='off';
  const kb=read(),t=kbThickness(kb.sku),added=kb.mount==='false';
  const {layout,gap,origin,groove}=kbFit(kb,t,span,depth);
  const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,272,134);
  const x=172,y=70,k=2.1,base=y+k*(added?t+gap:0),stop=x-k*p.sub;
  const board=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(a,b,w,h);c.lineWidth=.8;c.strokeStyle='#806f57';c.strokeRect(a,b,w,h);};
  board(8,18,(added?x:stop)-8,y-18,'#eadfc9');
  if(added)board(8,base-t*k,stop-8,t*k,'#d7c09c');
  board(x+4,10,32,y+k*20-10,'#b4cebf');
  const paint=(piece,dy,dz,fill)=>{
   c.beginPath();
   for(const ring of piece.section){
    ring.forEach(([a,b],i)=>c[i?'lineTo':'moveTo'](x-k*(p.depth-dz-b),base-k*(dy+a-origin)));
    c.closePath();
   }
   c.fillStyle=fill;c.fill('evenodd');c.strokeStyle='#293733';c.lineWidth=.6;c.stroke();
  };
  paint(p,0,0,kbFinishes[kb.color][1]);
  if(kb.light)for(const diffuser of p.diffusers)paint(diffuser,...diffuser.at,'#ffd96a');
  c.font='11px sans-serif';c.fillStyle='#213e34';c.fillText('Дно '+t+' мм',14,36);
  if(added)c.fillText('Фальшдно',14,94);
  c.fillText('Фасад',214,28);c.fillText('20 мм',230,95);
  c.beginPath();c.moveTo(216,y);c.lineTo(226,y);c.lineTo(221,y);c.lineTo(221,y+42);c.lineTo(216,y+42);c.lineTo(226,y+42);c.stroke();
  c.fillText('Вид сбоку  ·  '+kb.sku+(kb.light?'  ·  LED × '+p.led:''),10,128);
  const title=added?'Фальшдно под соседними шкафами':'Дно между стойками';
  canvas.setAttribute('aria-label',title+' · фасад ниже корпуса на 20 мм');
  note.replaceChildren(el('strong',title),el('div','Фасад ниже корпуса на 20 мм. '+(added?'Глубина штатного дна сохраняется. Зазор под профиль '+number(gap)+' мм.':'')),
   el('div','Вычет '+number(p.sub)+' мм · '+(module?'деталь '+number(layout.panel.depth)+' мм по глубине.':'корпус '+t+' мм.')),
   el('div','Паз '+number(groove.width)+' × '+number(groove.depth)+' мм по центру торца.'),
   el('div',kb.light?'LED '+p.led+' × 8 мм · белый рассеиватель'+(added&&p.led===2?' · верхний канал закрыт дном':''):''));
  if(layout.ledPlan)note.append(el('div',layout.ledPlan.note));
  if(!module)note.append(el('div',t===16?'Только прямой распашной верх. Корпус 16 мм, фасад 18 мм.':'Прямые верхние шкафы и витрины. Сушки только со сплошным дном.'));
 }
 group.disabled=locked;group.onchange=()=>{render();change?.(read());};render();
 return {group,read};
}
