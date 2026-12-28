import {bounds} from './furniture-core.mjs';
import {mountsFor,mountError} from './room-mounts.mjs';
import {contourWalls,rounded} from './room-contour.mjs';
import {featureBox,FEATURES} from './room-plan.mjs';
import {nicheEnvelope,nicheOutline,nicheWallPoint} from './room-niche.mjs';
const esc=value=>String(value??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c]);
const mm=v=>String(rounded(v)).replace('.',',');
function rect(x,y,w,h,fill='#dceae3',stroke='#245441'){
 return '<rect x="'+x+'" y="'+y+'" width="'+Math.max(1,w)+'" height="'+Math.max(1,h)+'" stroke="'+stroke+'" fill="'+fill+'" stroke-width="1.3"/>';
}
function text(x,y,value,size=14){
 return '<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#133f34" font-size="'+size+'" paint-order="stroke" stroke="#fff" stroke-width="3">'+esc(value)+'</text>';
}
function poly(points,color){
 return '<polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2"/>';
}
function table(headers,rows){
 if(!rows.length)return '';
 return '<table><thead><tr>'+headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
export function cabinetsForPlan(room,items){
 const groups=new Map();
 for(const item of items){
   const meta=item.assistant_carcass,id=meta?.group_id||item.item_id;
   const b=bounds(item,room);
   if(![b.minX,b.maxX,b.minY,b.maxY,b.minZ,b.maxZ].every(Number.isFinite))throw Error('Проверьте размеры изделия '+(item.name||'')+'.');
   if(!groups.has(id))groups.set(id,{name:meta?.name||item.name||'Модуль',tag:'М'+(groups.size+1),...b,notes:[]});
   const box=groups.get(id);
   for(const axis of ['X','Y','Z']){
     box['min'+axis]=Math.min(box['min'+axis],b['min'+axis]);
     box['max'+axis]=Math.max(box['max'+axis],b['max'+axis]);
   }
   for(const cut of item.blank_openings||item.blank_cutouts||[]){
     box.notes.push((item.name||'Деталь')+' · вырез '+mm(cut.w)+' × '+mm(cut.h)+' мм');
   }
   if(/закладн|фальшпланк/i.test(item.name||''))box.notes.push(item.name+' · '+mm(item.width)+' × '+mm(item.height)+' × '+mm(item.depth)+' мм');
 }
 return [...groups.values()].map(g=>({...g,minX:g.minX+room.width/2,maxX:g.maxX+room.width/2,minZ:g.minZ+room.depth/2,maxZ:g.maxZ+room.depth/2}));
}
function projected(box,edge){
 const corners=[box.minX,box.maxX].flatMap(x=>[box.minZ,box.maxZ].map(z=>[x-edge.a[0],z-edge.a[1]]));
 const u=corners.map(([x,z])=>x*edge.dx+z*edge.dz),n=corners.map(([x,z])=>z*edge.dx-x*edge.dz);
 const left=Math.min(...u),right=Math.max(...u),depth=Math.min(...n);
 return {...box,left,right,depth};
}
function elevation(room,e,units){
 const undrawn=room.measurements?.walls?.find(row=>row.wall===e.wall);
 const series=[...(undrawn?.levels||[])].sort((a,b)=>a.offset_mm-b.offset_mm);
 const H=room.height,max=H+Math.max(0,...series.map(p=>p.ceiling_delta_mm)),min=Math.min(0,...series.map(p=>p.floor_delta_mm));
 const k=Math.min(845/e.length,345/(max-min)),top=30+(max-H)*k,left=(950-e.length*k)/2;
 const X=u=>left+u*k,Y=h=>top+(H-h)*k;
 const axis=['a','c'].includes(e.wall)?0:1,sign=axis===0?e.dx:e.dz;
 const along=q=>(q-e.a[axis])*sign;
 const xwall=e.wall?' · '+e.wall.toUpperCase():'';
 const border='<h2>Стена '+(e.i+1)+xwall+' · '+mm(e.length)+' × '+H+' мм</h2>';
 let art=rect(left,top,e.length*k,H*k,'#fbfcfa','#78998e');
 const coordinates=point=>point.map(mm).join(' / ');
 const rows=[];
 for(const m of units){
   const g=projected(m,e);
   if(g.right<=0||g.left>=e.length||g.depth<-.5)continue;
   const a=Math.max(0,g.left),b=Math.min(e.length,g.right);
   art+=rect(X(a),Y(m.maxY),(b-a)*k,(m.maxY-m.minY)*k,'#d7e9e3');
   art+=text(X((a+b)/2),Y((m.maxY+m.minY)/2),m.tag);
   rows.push([m.tag,m.name,mm(g.left),mm(e.length-g.right),mm(g.depth),mm(g.minY),mm(H-g.maxY)]);
 }
 const features=[];
 (room.features||[]).forEach((f,i)=>{
   if(f.wall!==e.wall)return;
   const b=featureBox(f,room),center=(b.x+room.width/2-e.a[0])*e.dx+(b.z+room.depth/2-e.a[1])*e.dz;
   const size=Math.abs(e.dx)*b.w+Math.abs(e.dz)*b.d;
   if(center<0||center>e.length)return;
   const u=center-size/2;
   art+=rect(X(u),Y(f.elevation+f.height),size*k,f.height*k,'#fae2c6','#a35a19')+text(X(center),Y(f.elevation+f.height/2),'О'+(i+1),12);
   features.push(['О'+(i+1),f.label||FEATURES[f.kind][0],mm(u),f.elevation,f.width,f.height,f.projection,f.notes]);
 });
 const levels=series.filter(p=>along(p.offset_mm)>=0&&along(p.offset_mm)<=e.length);
 for(const key of ['floor_delta_mm','ceiling_delta_mm']){
   const floor=key==='floor_delta_mm',base=floor?0:H;
   art+=poly(levels.map(p=>[X(along(p.offset_mm)),Y(base+p[key])]),floor?'#12619a':'#aa6024');
   for(const p of levels)art+=text(X(along(p.offset_mm)),Y(base+p[key])+(floor?14:-14),(p[key]>0?'+':'')+p[key],12);
 }
 const marks=mountsFor(room,e);
 for(const p of marks){
   const x=X(p.offset_mm),y=Y(p.elevation_mm);
   art+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#673491"/>'+text(x+13,y-8,p.mark,12);
 }
 let notes=marks.length?'<h3>Места крепления по замеру</h3><p>Проверьте основание и скрытые коммуникации на месте. Для сверления нужна отдельная карта.</p>'+
   table(['№','Назначение','X от начала участка','Y от пола'],marks.map(p=>[p.mark,p.label||'Уточнить',mm(p.offset_mm),mm(p.elevation_mm)])):'';
 const n=undrawn?.niche;
 if(n&&along(n.offset_mm)>=0&&along(n.offset_mm)<=e.length){
   const f=nicheEnvelope(n),point=([x,y])=>[X(along(nicheWallPoint(n,e.wall,x))),Y(y)];
   art+=poly(nicheOutline(n).map(point),'#a8652a');
   art+=poly([[f.left,f.bottom],[f.left,f.top],[f.right,f.top],[f.right,f.bottom],[f.left,f.bottom]].map(point),'#236941');
   notes+='<h3>Ниша · свободный проём '+mm(f.width)+' × '+mm(f.height)+'</h3><p>Ширина снизу вверх '+n.widths_mm.join(' / ')+' мм. Высота слева направо '+n.heights_mm.join(' / ')+' мм.</p><p>Зазоры слева '+n.gaps.left+', справа '+n.gaps.right+', снизу '+n.gaps.bottom+', сверху '+n.gaps.top+', сзади '+n.gaps.rear+' мм.</p>';
 }
 return '<section>'+border+'<p>Вид из помещения. Начало X / Z — '+coordinates(e.a)+' мм, конец — '+coordinates(e.b)+' мм. Показаны проекции изделий перед стеной. Размеры в мм.</p><svg viewBox="0 0 950 408">'+art+'</svg>'+
 table(['№','Изделие','Слева','Справа','До стены','От пола','До потолка'],rows)+
 table(['№','Объект','Слева','От пола','Ширина','Высота','Выступ','Примечание'],features)+
 table(['Отступ слева','Перепад пола','Перепад потолка'],levels.map(p=>[mm(along(p.offset_mm)),p.floor_delta_mm,p.ceiling_delta_mm]))+notes+'</section>';
}
export function installationSheet(room,items){
 const invalid=mountError(room);
 if(invalid)throw Error(invalid);
 const w=room.width,d=room.depth,k=Math.min(816/w,414/d),X=x=>(950-w*k)/2+x*k,Y=z=>38+z*k;
 const edges=contourWalls(room),units=cabinetsForPlan(room,items);
 let plan='';
 for(const m of units)plan+=rect(X(m.minX),Y(m.minZ),(m.maxX-m.minX)*k,(m.maxZ-m.minZ)*k)+text(X((m.maxX+m.minX)/2),Y((m.maxZ+m.minZ)/2),m.tag);
 (room.features||[]).forEach((f,i)=>{
   const b=featureBox(f,room,8);
   plan+=rect(X((w-b.w)/2+b.x),Y((d-b.d)/2+b.z),b.w*k,b.d*k,'#f8e0c3','#a66629')+text(X(w/2+b.x),Y(d/2+b.z),'О'+(i+1),12);
 });
 for(const e of edges){
   plan+=poly([e.a,e.b].map(([x,z])=>[X(x),Y(z)]),'#224939');
   for(const p of mountsFor(room,e)){
     plan+='<circle cx="'+X(e.a[0]+p.offset_mm*e.dx)+'" cy="'+Y(e.a[1]+p.offset_mm*e.dz)+'" r="4" fill="#673491"/>';
   }
   plan+=text(X(w/2+e.x)+18*e.dz,Y(d/2+e.z)-18*e.dx,'С'+(e.i+1));
 }
 const page='<section><small>MARTIN FOREST · МОНТАЖ</small><h1>План помещения</h1><p>Габарит '+w+' × '+d+' мм, высота '+room.height+' мм. Отсчёт X / Z от верхнего левого угла плана. Координаты в мм.</p>'+
 '<svg viewBox="0 0 950 '+(d*k+82)+'">'+plan+'</svg>'+
 table(['Стена','Начало X / Z','Конец X / Z','Длина','Угол с предыдущей'],edges.map(e=>['С'+(e.i+1)+(e.wall?' · '+e.wall.toUpperCase():''),e.a.map(mm).join(' / '),e.b.map(mm).join(' / '),mm(e.length),e.angle==null?'—':mm(e.angle)+'°']))+
 table(['№','Изделие','X','Z','От пола','Габариты X × Z × H','Дополнительно'],units.map(m=>[m.tag,m.name,mm(m.minX),mm(m.minZ),mm(m.minY),[m.maxX-m.minX,m.maxZ-m.minZ,m.maxY-m.minY].map(mm).join(' × '),m.notes.join(' · ')]))+
 '<p>Проектные габариты с учётом выступов. Расположение крепежа и обработку сверить с рабочими чертежами. После изменения замера сохраните комнату и перепроверьте расстановку.</p></section>';
 return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Martin Forest · Монтажный план</title><style>body{margin:auto;max-width:1060px;font:15px/1.35 system-ui;color:#23483f;background:#f4f4ef}section{padding:25px;background:white;margin:20px auto}h1,h2{margin:8px 0}svg{display:block;width:100%;max-height:53vh}table{width:100%;border-collapse:collapse;font-size:13px;margin:12px 0}td,th{border-bottom:1px solid #c7d7cc;text-align:left;padding:5px;overflow-wrap:anywhere}th{background:#eef4f1}tr{break-inside:avoid}small{letter-spacing:2px}p{margin:5px 0 8px}button{padding:10px 24px;margin-top:12px} @page{size:A4 landscape;margin:10mm}@media print{body{background:white;font-size:10pt}section{padding:0;margin:0}section+section{break-before:page}button{display:none}svg{max-height:94mm}table{font-size:9pt}}</style><button onclick="window.print()">Печать / Сохранить PDF</button>'+page+edges.map(e=>elevation(room,e,units)).join('')+'</html>';
}
