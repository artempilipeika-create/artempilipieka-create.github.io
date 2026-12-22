import catalogue from './modus-kitchen.json' with {type:'json'};
import photos from './modus-photos/sources.json' with {type:'json'};
import pulls from './modus-pulls.json' with {type:'json'};
import {sections} from './modus-frame-sections.mjs';
import {frameInfo} from './modus-frame.mjs';
import {pullPieces} from './modus-swing.mjs';
import {layoutModusKitchen} from './modus-kitchen.mjs';

export const mm=n=>String(Number(n.toFixed(2))).replace('.',',');
const rect=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h];
const shifted=(code,x=0,z=0)=>sections[code].map(loop=>loop.map((n,i)=>n+(i%2?z:x)));
const pointList=rings=>rings.map(path=>path.flat());
const groups={tw:'Врезные TW',rp:'Торцевые RP',rt:'Накладные RT',upper:'В дне верхнего шкафа',lower:'Горизонтальные KB',vertical:'Между пеналами',appliance:'У техники'};
export function bounds(loops){
 const all=loops.flat(),x=all.filter((_,i)=>!(i%2)),y=all.filter((_,i)=>i%2);
 const left=Math.min(...x),top=Math.min(...y);
 return {left,top,width:Math.max(...x)-left,height:Math.max(...y)-top};
}

// All paths share the native extrusion datum, in mm. Keep each extrusion's
// holes together, including the second contour at the height of a grip.
function frameSection(a,def){
 const {code}=a,stile=def.freeStile,sku=stile.sku;
 a.metal.push(shifted(sku));
 if(def.grip)a.metal.push(shifted(def.grip.sku));
 a.photoKey=sku;
 a.group=def.factory?({'MF 10':'Скрытые петли · MF 10','MF 20':'Встроенные петли · MF 20','MF 50':'Осевые петли · MF 50','MF 70':'Осевые петли · MF 70'})[def.factory]:
   code.startsWith('MZ')?(def.grip?'Со встроенной ручкой':stile.width<=19?'Узкие MZ':'Широкие MZ'):
   code==='MF 60'?'Разные стойки · MF 60':'Рамки MF 30–35';
 const inset=def.dx-def.gx;
 a.glass.push(rect(inset,def.gz,stile.width-inset+22,4));
 a.note.push('Стекло 4 мм · от края '+mm(inset)+' мм'+(def.factory==='MF 70'?' · закалённое':''));
 if(def.grip)a.note.push('Участок хвата 250 мм');
 a.note.push('Створка '+(def.minW??200)+'–'+def.maxW+' × '+def.minH+'–'+def.maxH+' мм');
 a.members=[['Свободная стойка',sku],['Со стороны петель',def.hingeStile.sku],['Поперечина',def.rail.sku]];
 if(sku!==code)a.label=code+' · '+sku;
}

function dividerSection(a,frame='MZ 13'){
 // Local section through the foot of the pull, as in the assembly mesh.
 a.group='На разделителе';
 a.metal.push(shifted('MZS 01'));
 if(a.code==='MZS'){
  a.metal.push(shifted('MZS 02',0,15.5));
  a.photoKey='MZS 01';a.label='MZS 01 + 02';
  a.note.push('Разделитель и накладка без ручки');
 }else{
  const pull={sku:a.code,x:0,y:9.65,z:19.5};
  for(const [x,y,z,w,h,d] of pullPieces(pull))if(x===0)a.metal.push([rect(y,z,h,d)]);
  a.note.push('Ручка 80 мм · '+(a.code==='MZR 01'?'скоба':'зацеп')+' · сечение у опоры');
 }
 const def=frameInfo(frame),z=def.gz-(def.depth-19.5);
 a.glass.push(rect(-16,z,20.65,4),rect(14.65,z,20.65,4));
 a.note.push('Стекло 4 мм с двух сторон · вычет по 5 мм от оси');
}

function panelSection(a,p,sku,opts){
 const {group:g,sub}=p;
 const tw=g==='tw',glass=p.glass;
 const t=opts.thickness??(tw?p.base:sku==='KB 94'?16:18);
 const {ops}=layoutModusKitchen(catalogue,sku,{thickness:t,...(opts.inside&&sku==='TW 06'?{mode:'inner',width:600,span:240}:{})});
 const groove=ops.find(op=>op.type==='groove');
 const origin=tw?({'TW 04':18.24,'TW 05':18.21,'TW 06':19.725,'TW 07':18.20,'TW 08':16.35,'TW 09':16.34})[sku]-t:((sku==='KB 94'?19.3:18.2)-t)/2;
 const axis=tw?t-groove.axis:groove.axis;
 const start=axis-groove.width/2,end=axis+groove.width/2,d=groove.depth;
 const map=loop=>loop.flatMap(([u,v])=>tw?[sub+u,origin+v]:[origin+v,p.depth-sub-u]);
 a.board.push(map([[0,0],[0,start],[d,start],[d,end],[0,end],[0,t],[32,t],[32,0]]));
 a.cuts.push(map([[0,start],[d,start],[d,end],[0,end]]));
 if(glass)a.glass.push(rect(sub+1.3,origin+t,30.7,4));
 a.note.push('ЛДСП '+t+' мм'+(glass?' + стекло 4 мм':'')+' · вычет '+mm(sub)+' мм',
  'Паз '+mm(groove.width)+' × '+mm(d)+' мм · ось '+mm(groove.axis)+' мм '+(tw?'от лица':'от пласти'));
 if(!tw)a.note.push('Фасад ниже корпуса на 20 мм');
 if(opts.inside&&sku==='TW 06')a.note[0]='ЛДСП '+t+' мм · внутренний вырез 28 мм';
}

// Use the same profile coordinate system as wardrobe-door-mesh. Boards
// are short coupons, no model dimensions or stored placements change here.
function kitchenSection(a,p,sku,opts){
 a.group=groups[p.group];
 a.metal.push(pointList(p.section));
 if(p.group==='tw'||p.group==='upper')panelSection(a,p,sku,opts);
 if(p.group==='rp'){
  a.board.push(rect(1.27,1.35,29,18));
  a.cuts.push(rect(16.3-p.fromLip-1.5,1.35,3,3));
  a.note.push('Фасад 18 мм · от тыльной пласти вперёд '+mm(p.depth-1.35)+' мм','Пробная присадка с тыла Ø3 × 3 мм');
 }
 if(p.group==='rt'){
  a.board.push(rect(-11,-18,39.5,18));
  a.cuts.push(rect(6.25,-18,5,18));
  a.note.push('Фасад 18 мм · выступ ручки 23 мм','Пробная присадка Ø5 мм насквозь под М4');
 }
 if(p.group==='lower'){
  const [depth,height,radius]=p.recess;
  a.board.push(rect(p.width-height,-19,height,19));
  a.cuts.push(rect(p.width-height,0,height,depth));
  if(p.form==='L')a.board.push(rect(p.width,-19,18,depth+39));
  a.note.push('Выборка '+mm(depth)+' × '+mm(height)+' мм · R'+mm(radius),
   'Ось крепления '+mm(p.axis)+' мм от верха выборки');
 }
 if(p.group==='vertical'){
  const start=sku==='KB 81'?.5:30;
  a.board.push(rect(start,12,18,28));
  if(sku==='KB 81')a.board.push(rect(48.5,12,18,28));
  a.note.push('Зазор 30 мм · выступ 12 мм','Отступ фасада 20,5 мм · крепление по месту');
 }
 if(p.group==='appliance'){
  a.board.push(rect(13,-22,18,22));
  a.note.push('Компенсатор у духовки · прилегание проверить по технике');
 }
 if(p.led)a.note.push('Подсветка · '+p.led+' × 8 мм');
}

// One card per extrusion. The actual SKU (finish and length) remains the
// value of the host form, including disabled options and manual exceptions.
export function sectionData(value,opts={}){
 const pull=pulls[value],item=catalogue.items[value];
 const code=pull?.series??item?.baseCode??value;
 const photoKey=code==='RT'?(pull?.modus??(item?value:'RT 200')):code;
 const a={code,label:code,photoKey,metal:[],board:[],glass:[],cuts:[],note:[]};
 const def=frameInfo(code),p=catalogue.profiles[code];
 if(def)frameSection(a,def);
 else if(p)kitchenSection(a,p,code,opts);
 else if(['MZS','MZR 01','MZR 02'].includes(code))dividerSection(a,opts.frame);
 else return null;
 a.photo=photos[a.photoKey];
 a.size=bounds(a.metal.flat());
 a.length=pull?.length??(item&&['rp','rt'].includes(p.group)?item.sample:null);
 a.model=pull?.modus??(item?value:null);
 a.finish=pull?.color;
 a.shade=pull?.finish;
 if(pull?.pitch&&pull.mount==='surface')a.note.push('Варианты межосевого расстояния '+catalogue.items[pull.modus].pitch.join(' / ')+' мм');
 return a;
}
export function sectionChoices(entries,current,{frame,inside,thickness}={}){
 const rows=new Map();
 for(const {value,disabled} of entries){
  const entry=sectionData(value,value===current?{frame,inside,thickness}:{frame});
  if(!entry)continue;
  const {code}=entry;
  if(!rows.has(code))rows.set(code,[]);
  rows.get(code).push({...entry,value,disabled});
 }
 const selected=[...rows.values()].flat().find(r=>r.value===current);
 return [...rows.values()].map(choices=>{
  const usable=choices.filter(r=>!r.disabled);
  const preferred=usable.filter(r=>r.finish===selected?.finish);
  const row=choices.find(r=>r.value===current)??preferred.find(r=>r.length===selected?.length)??
    preferred[0]??usable.find(r=>r.length===selected?.length)??usable[0]??choices[0];
  return {...row,choices};
 });
}
