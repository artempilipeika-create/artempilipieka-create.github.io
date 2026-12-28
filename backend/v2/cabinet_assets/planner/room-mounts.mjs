import {contourWalls,rounded} from './room-contour.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,action)=>Object.assign(element('button',text),{type:'button',onclick:action});
const equal=(a,b)=>a?.length===2&&a.every((v,i)=>v===b?.[i]);
const key=({origin,end,offset_mm,elevation_mm})=>JSON.stringify([origin,end,offset_mm,elevation_mm]);
const mm=v=>String(rounded(v)).replace('.',',');
const pair=pt=>pt.map(mm).join(' / ');
const here=(p,e)=>equal(p.origin,e.a)&&equal(p.end,e.b);

export function mountsFor(room,edge){
 return (room.measurements?.mounts??[]).flatMap((p,i)=>here(p,edge)?[{...p,index:i,mark:'К'+(i+1)}]:[]);
}

export function mountError(room){
 const points=room.measurements?.mounts;
 if(!points?.length)return '';
 if(points.length>128)return 'Можно задать до 128 мест крепления в помещении.';
 const edges=contourWalls(room),seen=new Set();
 for(const [i,p] of points.entries()){
  const edge=edges.find(e=>here(p,e)),prefix='К'+(i+1)+' · ';
  if(!edge)return prefix+'Стена изменилась. Выберите участок для этой точки заново.';
  if([p.offset_mm,p.elevation_mm].some((v,j)=>!Number.isFinite(v)||v<0||v>(j?room.height:edge.length)||rounded(v)!==v))
   return prefix+'Проверьте отступ и высоту на стене. Укажите миллиметры с точностью до трёх знаков.';
  if(seen.has(key(p)))return prefix+'Такая точка уже есть.';
  seen.add(key(p));
 }
 return '';
}

export function renderMounts(editor,host,room){
 const box=element('details'),points=room.measurements.mounts??[],title=element('summary','Места крепления на стенах · '+points.length);
 box.append(title);host.append(box);
 if(![room.width,room.height,room.depth].every(v=>v>0))return;
 const edges=contourWalls(room).filter(e=>e.length>=1);
 if(!edges.length)return;
 const stale=points.map((p,i)=>edges.some(e=>here(p,e))?-1:i).filter(i=>i>=0);
 box.open=editor.mountsOpen??!!stale.length;
 box.ontoggle=()=>{if(box.isConnected)editor.mountsOpen=box.open;};
 const pick=element('select'),name=element('label','Участок крепления');
 for(const e of edges)pick.append(new Option((e.wall?'Стена '+e.wall.toUpperCase()+' · ':'')+'С'+(e.i+1)+' · '+mm(e.length)+' мм',e.i));
 let edge=edges.find(e=>e.i===editor.mountEdge)??edges.find(e=>e.wall===editor.wall)??edges[0];
 pick.value=edge.i;name.append(pick);
 const guide=element('small'),chart=document.createElementNS('http://www.w3.org/2000/svg','svg');
 chart.setAttribute('viewBox','0 0 360 200');chart.setAttribute('width','100%');
 chart.setAttribute('aria-label','Развёртка креплений · щелчок добавляет точку');
 const rows=element('div'),status=element('p');status.setAttribute('role','status');
 const buttonAdd=button('Указать место крепления',()=>add(null,null));
 box.append(name,guide,chart,element('small','Щёлкните на стене или введите размеры. X от начала участка, Y от пола. Сверьте основание, скрытые коммуникации и крепёж на месте. Эти отметки не задают присадку.'),rows,buttonAdd,status);
 function commit(){
  if(points.length)editor.data.mounts=points;else delete editor.data.mounts;
  editor.mountsOpen=true;editor.changed();title.textContent='Места крепления на стенах · '+points.length;
 }
 function add(x,y){
  if(points.length>=128)return;
  points.push({origin:[...edge.a],end:[...edge.b],offset_mm:x,elevation_mm:y,label:''});
  commit();draw();
  if(x==null)rows.lastElementChild?.querySelector('input')?.focus();
 }
 function picture(){
  chart.replaceChildren();buttonAdd.disabled=points.length>=128;
  status.textContent=mountError(room);
  const k=Math.min(328/edge.length,167/room.height),w=edge.length*k,h=room.height*k,x=(360-w)/2,y=183;
  function shape(tag,attrs,text=''){
   const v=document.createElementNS(chart.namespaceURI,tag);
   for(const [name,value] of Object.entries(attrs))v.setAttribute(name,value);
   v.textContent=text;chart.append(v);return v;
  }
  shape('rect',{x,y:y-h,width:w,height:h,fill:'#f0f6f7',stroke:'#50788b'});
  shape('text',{x,y:y+14,'font-size':11,fill:'#105c98'},'0');
  for(const p of mountsFor(room,edge)){
   if(!Number.isFinite(p.offset_mm)||!Number.isFinite(p.elevation_mm)||p.offset_mm>edge.length||p.elevation_mm>room.height)continue;
   const cx=x+p.offset_mm*k,cy=y-p.elevation_mm*k;
   shape('circle',{cx,cy,r:4,fill:'#673491','data-mount':p.index});
   shape('text',{x:cx+(cx>325?-24:6),y:cy-3,'font-size':11,fill:'#673491','data-mount':p.index},p.mark);
  }
  chart.onclick=e=>{
   const selected=e.target.getAttribute('data-mount');
   if(selected!=null){rows.querySelector('[data-id="'+selected+'"] input')?.focus();return;}
   const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse());
   const a=(point.x-x)/k,b=(y-point.y)/k;
   if(a>=0&&a<=edge.length&&b>=0&&b<=room.height)add(Math.min(Math.floor(edge.length),Math.round(a)),Math.round(b));
  };
 }
 function draw(){
  guide.textContent='На плане X / Z от ('+pair(edge.a)+') к ('+pair(edge.b)+'). Длина '+mm(edge.length)+' мм.';
  rows.replaceChildren();
  for(const [i,p] of points.entries()){
   const missing=!edges.some(e=>here(p,e));
   if(!missing&&!here(p,edge))continue;
   const row=element('fieldset');row.dataset.id=i;row.className='room-survey-card';
   row.append(element('legend','К'+(i+1)+(missing?' · стена изменилась':'')));
   if(missing){
    row.append(element('small','Было ('+pair(p.origin)+') — ('+pair(p.end)+')'),
     button('Перенести на выбранную стену',()=>{p.origin=[...edge.a];p.end=[...edge.b];commit();draw();}));
   }
   const grid=element('div');grid.className='room-feature-grid';row.append(grid);
   for(const [key,text,max] of [['offset_mm','X от начала, мм',edge.length],['elevation_mm','Y от пола, мм',room.height],['label','Назначение']]){
    const label=element('label',text),input=element('input');
    if(max)Object.assign(input,{type:'number',step:'0.001',min:0,max});else input.maxLength=60;
    input.value=p[key]??'';label.append(input);grid.append(label);
    input.oninput=()=>{p[key]=max?input.valueAsNumber:input.value;commit();picture();};
   }
   row.append(button('Удалить К'+(i+1),()=>{points.splice(i,1);commit();draw();}));rows.append(row);
  }
  picture();
 }
 pick.onchange=()=>{editor.mountEdge=Number(pick.value);edge=edges.find(e=>e.i===editor.mountEdge);draw();};
 draw();
}
