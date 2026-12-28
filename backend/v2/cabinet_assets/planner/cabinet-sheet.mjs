import {handlePlacement} from './wardrobe-door-layout.mjs';
import {ductJoints} from './duct-joints.mjs';
import {ductSegments} from './hood-case.mjs';
import {openingPoints} from './panel-openings.mjs';
import {kitchenOpenings} from './cabinet-openings.mjs';
import {footHeight} from './plinth-options.mjs';

export const views={volume:'Объём',front:'Спереди',plan:'Сверху',side:'Сбоку'};
const ink='#294f44',grey='#708981',green='#156445',blue='#25688d',amber='#ae5920';
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const n=v=>Math.round(v*100)/100;
const xy=p=>p.map(n).join(',');
const line=(a,b,color=grey,style='')=>'<path d="M'+xy(a)+'L'+xy(b)+'" stroke="'+color+'" fill="none" '+style+'/>';
const label=(x,y,text,color=ink,size=13,anchor='middle')=>'<text x="'+n(x)+'" y="'+n(y)+'" text-anchor="'+anchor+'" dominant-baseline="central" font-size="'+size+'" fill="'+color+'" font-weight="600">'+esc(text)+'</text>';
const poly=(points,fill,stroke,attrs='')=>'<polygon points="'+points.map(xy).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-linejoin="round" '+attrs+'/>';
const round=(x,y,r,fill,stroke)=>'<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="'+fill+'" stroke="'+stroke+'"/>';
function badge(x,y,text,color=ink,control='',locked=false){
 const title=locked?'Закреплено · '+text:text,w=String(text).length*8+16+(locked?10:0);
 return '<g '+(control?'tabindex="0" role="button" aria-label="'+esc(title)+' мм" '+control:'')+' transform="translate('+xy([x,y])+')">'+
  '<rect x="'+(-w/2)+'" y="-11" width="'+w+'" height="22" rx="5" stroke="'+color+'" stroke-opacity="'+(control?.56:0)+'" fill="'+(locked?'#fff1d9':control?'#f0faf5':'white')+'"/>'+
  (locked?'<path d="M'+(-w/2+6)+' -1v-3a3 3 0 0 1 6 0v3m-7 0h8v6h-8z" fill="'+amber+'" stroke="'+amber+'"/>':'')+
  label(locked?6:0,0,text,locked?amber:color,14)+'</g>';
}
function measure(a,b,text,color,attrs='',locked=false,dx=0){
 const tick=([x,y])=>line([x-3,y+3],[x+3,y-3],color);
 return line(a,b,color,'stroke-width=".85"')+tick(a)+tick(b)+badge((a[0]+b[0])/2+dx,(a[1]+b[1])/2,text,color,attrs,locked);
}
function palette(key,active){
 if(active)return ['#fbdb87','#f6c75c','#dfae47','#a86614'];
 if(/^(vent-|hood-)|^shelf-vent-(?:hood-cap|floor|roof)/.test(key))return ['#f8e3cc','#ffefdf','#eab580',amber];
 if(key.startsWith('shelf-'))return ['#b2d8be','#d5eddd','#98c2aa',green];
 if(key.startsWith('door-'))return ['#e1e9e9','#eef4f3','#cedbda',grey];
 return ['#dbe6de','#f4f7f3','#bccfc5',ink];
}
export function cabinetSheet(built,{view='volume',xray=false,tab='inside',active,secondary=false}={}){
 const {spec:s,parts}=built,hood=s.kitchenHood,W=s.width,D=s.depth;
 const H=s.height+footHeight(s)+(s.surround?.upper?.height??0);
 const plan=view==='plan',side=view==='side',vol=view==='volume',straight=!plan&&!side;
 const dx=vol?.44:0,dy=vol?.23:0;
 const width=side?D:W+dx*D,height=plan?D:H+dy*D;
 const k=Math.min(408/width,304/height);
 const x0=303-k*width/2,y0=206+k*height/2;
 // Positive z is the front. X and Y in the module's installed reference frame.
 const point=(x,y,z=D/2)=>[x0+k*(side?z+D/2:x+W/2+dx*(D/2-z)),y0-k*(plan?D/2-z:y+dy*(D/2-z))];
 const y=item=>item.elevation_mm-s.elevation;
 let drawing='',over='',controls='',outline='';
 const rows=kitchenOpenings(built),drag=new Map();
 for(const [j,g] of rows.entries())g.keys.forEach((key,i)=>drag.set(key,' data-grab="'+j+':'+i+'" data-scale="'+k+'"'));
 const withDoors=tab==='handles'||tab==='materials';
 const detail=tab==='hardware'||tab==='light';
 const activeColor=detail?blue:ink;
 const ordered=parts.filter(({key,item})=>item.width>0&&item.depth>0&&item.height>0&&
  (withDoors||!/^door-/.test(key))).sort((a,b)=>{
  const rank=p=>p.key==='back'?-1e5:p.key.startsWith('door-')?1e5:plan?y(p.item):side?p.item.x:
    /^(left|right|mezz-left|mezz-right)$/.test(p.key)?p.item.x<0?-1e4:1e4:p.item.z+p.item.depth/2+y(p.item)/10;
  return rank(a)-rank(b);
 });
 for(const {item:p,key} of ordered){
  const lo=p.x-p.width/2,hi=p.x+p.width/2,a=y(p),b=a+p.height,z=p.z+p.depth/2,q=z-p.depth;
  const [front,top,right,edge]=palette(key,key===active);
  const corners=[point(lo,a,z),point(hi,a,z),point(hi,b,z),point(lo,b,z),point(lo,b,q),point(hi,b,q),point(hi,a,q)];
  const face=(idx,fill)=>poly(idx.map(i=>corners[i]),fill,edge,'fill-opacity="'+(xray?.22:key==='back'?.45:1)+'"');
  let art='';
  if(p.blank_ceiling_step){
   const {height,projection}=p.blank_ceiling_step,lip=z+projection,shoulder=b-height;
   corners.push(point(lo,shoulder,z),point(hi,shoulder,z),point(hi,shoulder,lip),point(lo,shoulder,lip),
    point(hi,b,lip),point(lo,b,lip));
   if(vol||plan)art+=face([12,11,5,4],top);
   if(vol||side)art+=face([1,6,5,11,9,8],right);
   if(straight)art+=face([0,1,8,7],front)+face([10,9,11,12],front);
  }else{
   if(vol||plan)art+=face([3,2,5,4],top);
   if(vol||side)art+=face([1,6,5,2],right);
   if(straight)art+=face([0,1,2,3],front);
  }
  const isDrag=straight&&drag.has(key);
  if(isDrag)art+='<path d="M'+xy(corners[0])+'L'+xy(corners[1])+'" stroke="transparent" stroke-width="12"/>';
  drawing+='<g data-panel="'+esc(key)+'" role="button" tabindex="0" aria-label="'+esc(p.name)+'"'+(isDrag?drag.get(key):'')+'><title>'+esc(p.name)+' · '+n(p.blank_length_mm??p.width)+' × '+n(p.blank_width_mm??p.height)+' мм</title>'+art+'</g>';
  if(key===active)outline='<g fill="none" stroke="#ad6b0d" stroke-width="2.2">'+art.replaceAll(/fill="#[a-f0-9]+"/g,'fill="none"').replaceAll(/stroke="#[a-f0-9]+"/g,'stroke="#ad6b0d"')+'</g>';
  if(tab==='handles'&&key.startsWith('door-')){
   const mount=handlePlacement(p,s.front?.handles?.[key],p.elevation_mm);
   if(mount){
    const {x,y:py,part,vertical}=mount;
    const pos=d=>point(lo+x+(vertical?0:d),a+py+(vertical?d:0),z);
    const length=part.length/2,step=(part.pitch??part.length)/2;
    over+=line(pos(-length),pos(length),ink,'stroke-linecap="round" stroke-width="4"');
    for(const d of [-step,step])over+=round(...pos(d),1.6,'white',ink);
    if(straight&&!secondary)controls+=badge(pos(0)[0],pos(0)[1]+(py>p.height/2?17:-17),n(p.elevation_mm+py),blue);
   }
  }
  if(tab==='light')for(const op of p.blank_machining??[])if(op.lightSystem){
   const start=op.start??0,finish=op.end??0,off=(op.offset??0)+op.width/2;
   const near=op.edge[1]==='0',axis=op.edge[0]==='x';
   const mark=(u,v)=>p.blank_axis==='side'?point(hi,a+v,q+u):point(lo+v,b,q+u);
   const u=near?off:p.blank_width_mm-off,v=near?off:p.blank_length_mm-off;
   const first=axis?mark(u,start):mark(start,v),last=axis?mark(u,p.blank_length_mm-finish):mark(p.blank_width_mm-finish,v);
   over+=line(first,last,'#e3a333','stroke-width="4"');
   if(!secondary)controls+=badge((first[0]+last[0])/2,(first[1]+last[1])/2-14,n((axis?p.blank_length_mm:p.blank_width_mm)-start-finish),amber);
  }
  const cut=p.blank_vent;
  for(const op of p.blank_cutouts??[]){
   if(!(vol||(p.blank_axis==='side'?side:p.blank_axis==='horizontal'?plan:straight)))continue;
   const pts=openingPoints(op,p.blank_width_mm,p.blank_length_mm).map(([u,v])=>
     p.blank_axis==='side'?point(hi,a+v,q+u):p.blank_axis==='back'?point(lo+v,b-u,z):
     p.blank_axis==='front'?point(lo+u,a+v,z):point(lo+v,b,q+u));
   over+=poly(pts,'#fff','#a04725','stroke-width="1.4"');
  }
  if(cut&&(p.blank_axis==='side'?(side||vol):p.blank_axis==='back'?straight:(plan||vol))){
   const pts=Array.from({length:48},(_,i)=>{
    const u=cut.u+Math.cos(i*Math.PI/24)*cut.diameter/2,v=cut.v+Math.sin(i*Math.PI/24)*cut.diameter/2;
    return p.blank_axis==='side'?point(hi,a+v,q+u):p.blank_axis==='back'?point(lo+v,b-u,z):point(lo+v,b,q+u);
   });
   over+=poly(pts,'#e1f3fc',blue,'fill-opacity=".55" stroke-dasharray="3 2"');
  }
 }
 if(hood||s.kitchenVent){
  for(const run of ductSegments(s)){
   const x=run.x-W/2,z=run.z-D/2,y=run.tier==='mezz'?s.height:0;
   const low=y+(run.entry==='hood'?hood.rise:0),high=y+(run.exit==='top'?(run.tier==='mezz'?s.surround.upper.height:s.height):run.y);
   const elbow=point(x,high,z),end=run.exit==='back'?point((run.outlet??run.x)-W/2,high,-D/2):
    run.exit==='top'?elbow:point((run.exit==='left'?-1:1)*W/2,high,z);
   const start=['left','right'].includes(run.entry)?point((run.entry==='left'?-1:1)*W/2,high,z):point(x,low,z);
   const path='M'+xy(start)+'L'+xy(elbow)+'L'+xy(end);
   over+='<path d="'+path+'" stroke="#63afd6" stroke-width="'+n(k*run.diameter)+'" opacity="'+(xray?.57:.25)+'" stroke-linejoin="round" fill="none"/>'+
    '<path d="'+path+'" stroke="'+blue+'" stroke-dasharray="6 4" fill="none"/>';
   if(plan&&['bottom','hood'].includes(run.entry))over+=round(...elbow,k*run.diameter/2,'#d2edfb',blue);
   if(run.entry==='hood'&&!withDoors){
    const [ex,ey]=plan?elbow:point(x,low+(high-low)*.68,z);
    const tx=Math.max(519,x0+width*k+15),ty=Math.max(60,Math.min(275,ey-23));
    over+=line([ex,ey],[tx-7,ty],blue)+round(ex,ey,2.4,blue,blue)+label(tx,ty-10,'Канал',blue,12,'start');
    controls+=badge(tx+24,ty+10,'Ø'+run.diameter,blue,'data-field="diameter"');
   }
  }
 }
 if(tab==='hardware'&&(hood||s.kitchenVent)){
  const group_id=parts[0].item.item_id.split(':')[0];
  const items=parts.map(({item})=>({...item,rotation:0,assistant_carcass:{spec:s,group_id}}));
  for(const joint of ductJoints(items,false)){
   const {x,y:cy,z}=joint.position,cam=joint.joint_part==='cam',r=joint.joint_roll_deg;
   if(joint.joint_part==='magnet'){
    const sign=r===180?-1:1;
    const a=point(x,cy-s.elevation+sign*6.75,z+17.6),b=point(x+sign*45,cy-s.elevation+sign*6.75,z+17.6);
    over+=line(a,b,blue,'stroke-width="5" stroke-linecap="round" data-aks="38440"');
    for(const offset of [6,39])over+=round(...point(x+sign*offset,cy-s.elevation+sign*6.75,z+17.6),1.25,'white',blue);
    continue;
   }
   const dy=Math.abs(r)===90?Math.sign(r):0,dx=dy?0:(joint.rotation===180||r===180?-1:1);
   const at=d=>point(x+d*dx,cy-s.elevation+d*dy,z);
   over+=line(at(-8),at(cam?34:28),cam?amber:ink,'stroke-width="1.5"')+
    round(...at(cam?34:0),cam?2.9:1.9,cam?'#fbd093':'#b8e3cc',cam?amber:ink);
  }
 }
 if(tab==='hardware'||xray){
  for(const bank of built.drawerBanks??[])for(const {points} of Object.values(bank?.returnFixings??{})){
   for(const p of points){
    const color=p.kind==='cam'?amber:p.kind==='dowel'?blue:ink;
    over+=round(...point(p.x,p.y-s.elevation,p.z),p.kind==='cam'?2.8:1.9,'#fff',color);
   }
  }
  for(const h of built.hingeLocations??[])over+=round(...point(h.x,h.y-s.elevation),3.7,'#fff',ink);
 }
 if(straight&&!secondary&&!withDoors&&!detail){
  for(const [j,g] of rows.entries()){
   const right=g.id==='right'||g.id==='above',left=g.id==='left';
   const cx=point(g.x,0)[0],small=g.width*k<69||g.keys[0].includes('-fixed-');
   const px=g.id==='dryerSide'?cx:small?(right?x0+width*k+32:x0-32):cx;
   const heightX=g.id==='dryer'&&s.kitchenDryer.side?point((s.kitchenDryer.side==='left'?1:-1)*W*.19,0)[0]:px;
   for(const [i,size] of g.sizes.entries()){
    if(size<1)continue;
    const a=point(g.x,g.a[i])[1],b=point(g.x,g.b[i])[1];
    if(small)over+=line([cx,a],[px,a],grey,'stroke-dasharray="3 3"')+line([cx,b],[px,b],grey,'stroke-dasharray="3 3"');
    controls+=measure([heightX,a],[heightX,b],n(size),green,'data-clear="'+j+':'+i+'"',g.locks.includes(i),a-b<24?(i%2?18:-18):0);
   }
   if((left||right)&&g.keys[0].match(/-(left|right)-/)){
    const v=y0+20;
    controls+=measure([cx-k*g.width/2,v],[cx+k*g.width/2,v],g.width,green,'data-bay="'+g.id+'"');
   }
  }
 }
 const x1=x0+width*k,y1=y0-height*k,fw=side?D:W;
 const rightX=x0+fw*k;
 const hh=plan?D:s.height;
 const hx=rows.some(g=>g.id==='left'&&(g.width*k<69||g.keys[0].includes('-fixed-')))&&straight?x0-85:x0-41;
 const hy=plan?y0:y0-k*footHeight(s);
 const verticalTop=hy-hh*k;
 const dim=tab==='size'?green:activeColor;
 over+=line([x0,hy],[hx,hy])+line([x0,verticalTop],[hx,verticalTop]);
 const datum=Math.max(18,y1-24);
 over+=line([x0,datum],[x0,y1+dy*D*k])+line([rightX,datum],[rightX,y1+dy*D*k]);
 controls+=measure([x0,datum],[rightX,datum],fw,dim,secondary?'':'data-field="'+(side?'depth':'width')+'"');
 controls+=measure([hx,hy],[hx,verticalTop],hh,dim,secondary?'':'data-field="'+(plan?'depth':'height')+'"');
 if(vol){
  const a=point(W/2,0),b=point(W/2,0,-D/2);
  controls+=measure([a[0]+8,a[1]+12],[b[0]+8,b[1]+12],D,dim,secondary?'':'data-field="depth"');
 }
 if(hood&&straight&&!secondary&&!withDoors&&!detail){
  const tip=point(0,hood.rise/2),tx=x1+24;
  over+=line(tip,[tx-5,tip[1]],amber)+round(...tip,2,amber,amber);
  controls+=label(tx,tip[1]-10,'Ниша',amber,12,'start')+badge(tx+18,tip[1]+11,hood.rise,amber,'data-field="rise"');
 }
 return '<svg class="mf-sheet" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 392" role="group" aria-label="'+views[view]+' · размеры в мм"><g stroke-width="1.15">'+drawing+'</g><g pointer-events="none">'+over+outline+'</g>'+controls+'</svg>';
}
