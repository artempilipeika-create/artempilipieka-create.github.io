import {footHeight,deferredFootLift} from './plinth-options.mjs';
import {panelThickness} from './wardrobe-layout.mjs';
import {drawerFacades} from './wardrobe-door-layout.mjs';
import {trimSides} from './wardrobe-surround.mjs';
import {bodyWidthEquation} from './wardrobe-trim-layout.mjs';

const fmt=v=>Number(v.toFixed(3));
const number=v=>fmt(v).toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:3});
const frame='#355a54',muted='#506762',leaves='#e2eeea',upper='#b9d7cc',cap='#d5c5b2';
const sideColor={left:'#e7bb75',right:'#9abbd5'};
const raisedPost='#5fa88e';
const rect=(x,y,w,h,fill,stroke=frame)=>'<rect x="'+fmt(x)+'" y="'+fmt(y)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="0.9"/>';
const line=(x1,y1,x2,y2,stroke=frame)=>'<line x1="'+fmt(x1)+'" y1="'+fmt(y1)+'" x2="'+fmt(x2)+'" y2="'+fmt(y2)+'" stroke="'+stroke+'"/>';
const label=(x,y,value,anchor='start',size=11)=>'<text x="'+fmt(x)+'" y="'+fmt(y)+'" text-anchor="'+anchor+'" fill="'+frame+'" font-size="'+size+'">'+value+'</text>';

function fillerPlan(parts,side,x,y){
 const board=key=>parts.find(p=>p.key===key).item;
 const face=board('trim-'+side+'-face'),spacer=board('trim-'+side+'-return'),wall=board(side);
 const left=side==='left',edge=wall.x+(left?-1:1)*wall.width/2;
 // Crop to the joint even when the face is much wider than this detail.
 const shown=Math.max(100,spacer.depth+18),span=Math.max(100,face.width+Math.abs(face.x-edge)-face.width/2);
 const view=[edge-(left?span+20:40),face.z+face.depth/2-shown-10,span+60,shown+16].map(fmt).join(' ');
 const plan=(it,fill)=>rect(it.x-it.width/2,it.z-it.depth/2,it.width,it.depth,fill);
 return '<svg x="'+x+'" y="'+y+'" width="80" height="58" viewBox="'+view+'" overflow="hidden" data-filler-plan="'+side+'">'+
  plan(wall,'#d5e2db')+plan(spacer,sideColor[side])+plan(face,sideColor[side])+'</svg>'+
  label(x+40,y+70,(left?'Слева':'Справа')+' · '+number(face.width)+' × '+number(spacer.depth),'middle',10);
}

function jointChoices(c,row){
 let art=label(33,row+3,'Стык верхней и боковых планок','start',11);
 for(const [fit,x,title] of [['over',32,'Верхняя целиком'],['body',188,'Между боковыми']]){
  const active=c.fit===fit,over=fit==='over',y=row+10;
  art+='<g role="button" tabindex="0" data-trim-joint="'+fit+'" aria-pressed="'+active+'" aria-label="'+title+'" cursor="pointer">'+
    '<title>'+title+'</title>'+rect(x,y,148,49,active?'#e1f4ec':'#fff',active?'#186c4c':'#a7b5af')+
    rect(x+32,y+(over?12:5),10,over?16:23,sideColor.left)+rect(x+106,y+(over?12:5),10,over?16:23,sideColor.right)+
    rect(x+(over?32:42),y+5,over?84:64,7,cap)+label(x+74,y+41,title,'middle',10)+'</g>';
 }
 return art;
}

// Dimension the outer span above the cabinet and the individual parts below.
// Leaders keep even an 18 mm end panel legible on a tall, narrow wardrobe.
function widthDimensions(s,g,X,top,floor){
 const left=X(g.minX),right=X(g.maxX),bodyLeft=X(-s.width/2),bodyRight=X(s.width/2);
 const y=top-9,base=floor+11,mid=(left+right)/2;
 const tick=(x,at)=>line(x,at-4,x,at+4);
 let svg='<g data-width-dim="overall">'+line(left,y,right,y)+tick(left,y)+tick(right,y)+
  label(mid,y-7,'Общая ширина '+number(g.width)+' мм','middle',13)+'</g>';
 const center=Math.max(110,Math.min(245,(bodyLeft+bodyRight)/2));
 svg+='<g data-width-dim="body">'+line(bodyLeft,base,bodyRight,base)+tick(bodyLeft,base)+tick(bodyRight,base)+
  label(center,base+23,'Корпус '+number(s.width)+' мм','middle',13)+'</g>';
 for(const side of trimSides){
  const t=g.sides[side];if(!t)continue;
  const start=X(t.x-t.span/2),end=X(t.x+t.span/2),x=(start+end)/2;
  const tag=side==='left'?Math.max(30,Math.min(x,center-89)):Math.min(340,Math.max(x,center+89));
  svg+='<g data-width-dim="'+side+'">'+rect(start,base-2,end-start,4,sideColor[side])+
   tick(side==='left'?start:end,base)+line(x,base+2,tag,base+11,muted)+
   label(tag,base+23,number(t.span)+' мм','middle',12)+'</g>';
 }
 return svg;
}

export function surroundDrawing(built,view,selection){
 const s=built.spec,a=s.surround??{},g=built.envelope,floor=301,total=(s.elevation??0)+g.height;
 const k=Math.min(235/g.width,266/total),X=x=>156+(x-g.centerX)*k,Y=y=>floor-(y+s.elevation)*k;
 const board=(x,y,w,h,fill)=>rect(X(x),Y(y+h),w*k,h*k,fill);
 const feet=footHeight(s),w=s.width,lo=-w/2;
 let art=board(lo,feet,w,s.height,'#f0f4f1');
 for(const {item:p,key} of built.parts.filter(p=>p.key.startsWith('plinth'))){
  art+='<g data-plinth="'+key+'"><title>Цоколь '+number(p.width)+' × '+number(p.height)+' мм</title>'+
   board(p.x-p.width/2,0,p.width,p.height,'#d6ded5')+'</g>';
 }
 if(!s.front){
  for(const p of built.parts.filter(p=>p.key.startsWith('shelf-')||p.key.startsWith('divider-'))){
   const it=p.item;art+=board(it.x-it.width/2,it.elevation_mm-s.elevation+deferredFootLift(s),it.width,it.height,'#c4d2ca');
  }
 }
 if(g.lowerStrip){
  const b=g.lowerStrip;
  art+='<g data-lower-strip=""><title>Нижняя фальшпланка '+number(b.width)+' × '+number(b.height)+' мм</title>'+
    board(b.x-b.width/2,b.y,b.width,b.height,cap)+'</g>';
 }
 for(const f of [...(built.doors??[]),...drawerFacades(s,built.drawerBanks??[]).filter(f=>!f.internal)])
  {art+=board(lo+f.left,feet+f.bottom,f.width,f.height,leaves);
   if(f.frame)art+=board(lo+f.left+19,feet+f.bottom+19,f.width-38,f.height-38,'#d9eaf0');}
 if(a.upper?.sharedFront&&view!=='surround'){
  art+='<g data-shared-front=""><title>Общие створки шкафа и антресоли</title>'+line(X(lo),Y(g.bodyTop),X(-lo),Y(g.bodyTop),frame)+'</g>';
 }else if(a.upper){
  art+=board(lo,g.bodyTop,w,a.upper.height,upper);
  for(const p of built.parts.filter(p=>p.key.startsWith('mezz-door-'))){
   const it=p.item;art+=board(it.x-it.width/2,it.elevation_mm-s.elevation,it.width,it.height,upper);
   if(it.blank_front_frame)art+=board(it.x-it.width/2+19,it.elevation_mm-s.elevation+19,it.width-38,it.height-38,'#d9eaf0');
   const x=X(it.x),y=Y(g.bodyTop+a.upper.height/2),dir=p.key.endsWith('left')?-1:1;
   art+=a.upper.opening==='lift'?line(x-5,y+3,x,y-3)+line(x,y-3,x+5,y+3):line(x-dir*3,y-4,x+dir*3,y)+line(x+dir*3,y,x-dir*3,y+4);
  }
  for(const p of built.parts.filter(p=>p.key.startsWith('mezz-divider'))){
    const i=/^mezz-divider-own-(\d+)$/.exec(p.key)?.[1];
    if(view==='surround'&&i!=null&&a.upper.postOffsets?.[i]!=null&&!s.kitchenModel){
     const x=fmt(X(p.item.x)),top=Y(g.upperTop),bottom=Y(g.bodyTop);
     const title='Перегородка антресоли '+(Number(i)+1)+' · ось от левого края '+a.upper.postOffsets[i]+' мм';
     art+='<g data-upper-post="'+i+'" data-upper-drag="post-'+i+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="'+title+'" cursor="ew-resize">'+
       '<title>'+title+' · тяните влево или вправо</title>'+
       '<rect x="'+(x-4)+'" y="'+top+'" width="8" height="'+(bottom-top)+'" fill="transparent" pointer-events="all"/>'+
       '<path d="M'+x+' '+top+'V'+bottom+'" stroke="'+frame+'" stroke-dasharray="3 3"/>'+
       '<circle cx="'+x+'" cy="'+(top+bottom)/2+'" r="2.6" fill="#1769b5"/></g>';
     continue;
    }
    art+='<path d="M'+fmt(X(p.item.x))+' '+fmt(Y(g.upperTop))+'V'+fmt(Y(g.bodyTop))+'" stroke="'+frame+'" stroke-dasharray="3 3"/>';
  }
  for(const p of built.parts.filter(p=>p.key.startsWith('mezz-shelf-'))){
   const it=p.item;
   const offset=it.elevation_mm-s.elevation-g.bodyTop-18,xy=p.key.slice('mezz-shelf-'.length),drag=view==='surround'&&!s.kitchenModel;
   const attr=drag?' data-upper-drag="'+xy+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="Полка антресоли · '+number(offset)+' мм от дна" cursor="ns-resize"':'';
   art+='<g data-upper-shelf="'+p.key+'"'+attr+'><title>'+number(it.width)+' × '+number(it.depth)+' мм · от дна '+number(offset)+' мм</title>'+
    board(it.x-it.width/2,it.elevation_mm-s.elevation,it.width,it.height,'#f3f6ed')+
    (drag?'<rect x="'+X(it.x-it.width/2)+'" y="'+(Y(it.elevation_mm-s.elevation+it.height/2)-3)+'" width="'+(it.width*k)+'" height="6" fill="transparent" pointer-events="all"/>':'')+'</g>';
  }
  for(const r of built.upperRods??[]){
   const base=g.bodyTop+r.y-s.height,offset=r.y-s.height-18,h=r.product.family==='round'?25:30;
   const drag=view==='surround'&&!r.lockHeight?' data-upper-drag="rod-'+r.id+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="Штанга антресоли · ось '+number(offset)+' мм от дна" cursor="ns-resize"':'';
   art+='<g data-upper-rod="'+r.id+'"'+drag+'><title>Штанга AKS '+r.article+' · рез '+number(r.cut)+' мм · ось от дна '+number(offset)+' мм</title>'+
    board(r.left,base-h/2,r.width,h,'#8fa6b6')+'<rect x="'+X(r.left)+'" y="'+(Y(base)-4)+'" width="'+(r.width*k)+'" height="8" fill="transparent" pointer-events="all"/></g>';
  }
  if(a.upper.sharedSides){
   art+=board(lo+18,g.bodyTop-18,w-36,18,'#e5e9d8')+board(lo+18,g.bodyTop,w-36,18,'#f8f6df');
  }
 }
 for(const [side,t] of Object.entries(g.sides)){
  for(const [i,piece] of t.pieces.entries()){
   const x=t.x-t.span/2;
   art+='<g data-trim-side="'+side+'" data-piece="'+(i+1)+'"><title>'+number(piece.height)+' мм</title>'+board(x,piece.bottom,t.span,piece.height,sideColor[side]);
   if(t.lap)art+=board(t.sign===-1?x+t.span-18:x,piece.bottom,18,piece.height,'#ecdfba');
   if(i){
    const left=X(x),right=X(x+t.span),y=Y(piece.bottom);
    art+=line(left-3,y,right+3,y,'#543915');
   }
   art+='</g>';
  }
 }
 if(a.cap){
  for(const side of trimSides)if(g.extensions[side]){
   const t=a.upper?s.thickness:panelThickness(s,side),x=side==='left'?lo:w/2-t;
   art+='<g data-ceiling-side="'+side+'"><title>Стойка до потолка · +'+number(g.extensions[side])+' мм</title>'+board(x,g.upperTop,t,g.extensions[side],raisedPost)+'</g>';
  }
  const c=a.cap,start=g.capX-g.capLength/2,h={flat:c.stock??18,double:36}[c.shape]??c.height;
  art+=board(start,g.upperTop,g.capLength,h,cap);
  if(c.shape==='double')art+=line(X(start),Y(g.upperTop+18),X(start+g.capLength),Y(g.upperTop+18));
  if(c.seam)art+=line(X(start+c.seam),Y(g.upperTop),X(start+c.seam),Y(g.upperTop+h));
  if(c.stripHeight)art+='<g opacity="0.6">'+board(start-(c.gapLeft??0),g.upperTop,g.capLength+(c.gapLeft??0)+(c.gapRight??0),c.stripHeight,leaves)+'</g>';
 }
 const left=X(g.minX),right=X(g.maxX),top=Y(g.height);
 if(view==='surround'&&selection?.bodySizing){
  for(const [key,title] of [['left','Левая боковина'],['right','Правая боковина'],['top','Крыша'],['bottom','Дно']]){
   const part=built.parts.find(p=>p.key===key)?.item;
   if(!part)continue;
   const side=key==='left'||key==='right',y=part.elevation_mm-s.elevation+deferredFootLift(s);
   const center=side?X(part.x):X(0),cy=side?Y(feet+s.height/2):Y(y+part.height/2);
   const size=side?Math.min(90,s.height*k*.65):Math.min(70,w*k*.66);
   art+='<g data-body-part="'+key+'" data-body-drag="'+key+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="'+title+'" cursor="'+(side?'ew':'ns')+'-resize">'+
    '<title>'+title+' · потяните для изменения размера или нажмите для настройки</title>'+
    '<rect x="'+fmt(center-(side?2.5:size/2))+'" y="'+fmt(cy-(side?size/2:2.5))+'" width="'+fmt(side?5:size)+'" height="'+fmt(side?size:5)+'" rx="2" fill="#216349" opacity=".72"/></g>';
  }
 }
 art+=widthDimensions(s,g,X,top,floor);
 const dimX=right+14;
 art+=line(dimX,top,dimX,floor)+line(dimX-4,top,dimX+4,top)+line(dimX-4,floor,dimX+4,floor)+label(dimX+7,(top+floor)/2,number(total)+' мм');
 if(a.upper){
  const y=Y(g.bodyTop);
  art+=line(left-12,y,left,y,muted)+label(left-15,y+3,number(s.elevation+g.bodyTop),'end',10);
 }
 let row=356;
 if(g.lowerStrip){
  art+=rect(46,row-9,9,9,cap)+label(62,row,'Нижняя планка · '+number(g.lowerStrip.width)+' × '+number(g.lowerStrip.height)+' мм');row+=16;
 }
 if(a.cap?.shape==='strip'){
  art+=rect(46,row-9,9,9,cap)+label(62,row,'Верхняя планка · '+number(g.capLength)+' × '+number(a.cap.height)+' мм');row+=16;
 }
 if(view==='surround'&&!s.kitchenModel&&a.cap&&(a.left||a.right)){
  art+=jointChoices(a.cap,row);row+=76;
 }
 if(a.cap?.fit==='visible'){
  art+=rect(46,row-9,9,9,cap)+label(62,row,'Закладная · '+number(g.capLength)+' × '+number(a.cap.height)+' мм');row+=16;
  for(const side of trimSides)if(g.extensions[side]){
   const post=built.parts.find(p=>p.key===(a.upper&&!a.upper.sharedSides?'mezz-'+side:side)).item;
   const title=(a.upper?'Стойка антресоли':'Боковина')+(side==='left'?' слева':' справа');
   art+=rect(46,row-9,9,9,raisedPost)+label(62,row,title+' · '+number(post.height)+' мм (+'+number(g.extensions[side])+' мм)');row+=16;
  }
 }
 for(const side of trimSides){
  const t=g.sides[side];if(!t)continue;
  const lengths=t.pieces.map(p=>number(p.height)).join(' + ');
  art+=rect(46,row-9,9,9,sideColor[side])+label(62,row,(side==='left'?'Слева':'Справа')+' · высота '+lengths+' мм');row+=16;
 }
 const tab=Object.values(g.steps??{})[0];
 if(tab){
  // Enlarged section at the top corner. The tab ends above the door.
  const start=row+4,front=132,lip=Math.min(24,Math.max(8,tab.projection*.8)),shoulder=front-lip;
  art+='<g data-ceiling-step="'+tab.projection+'">'+
    '<path d="M46 '+start+'H'+front+'v28H'+shoulder+'v28H46Z" stroke="'+frame+'" fill="'+raisedPost+'"/>'+
    rect(shoulder,start+31,lip,25,leaves)+line(front+4,start,front+4,start+56,muted)+
    label(149,start+11,'Вровень с фасадом', 'start',12)+
    label(149,start+28,'Выступ '+number(tab.projection)+' × '+number(tab.height)+' мм')+
    label(149,start+45,'Вид сбоку · верх стойки','start',10)+'</g>';
  row+=75;
 }
 const fillers=trimSides.filter(side=>g.sides[side]&&!g.sides[side].end);
 if(fillers.length){
  art+=label(46,row+3,'Примыкание фальшпланки к боковине · вид сверху','start',10);
  for(const [i,side] of fillers.entries())art+=fillerPlan(built.parts,side,60+i*144,row+9);
  row+=89;
 }
 const end=trimSides.find(side=>g.sides[side]?.end);
 if(end){
  const t=a[end],y=row+14,span=Math.min(26,t.projection*.7),bodyX=end==='left'?72:56,postX=end==='left'?60:163;
  art+=label(46,y-5,'Торцевая стойка '+(end==='left'?'слева':'справа')+' · вид сверху','start',10)+rect(bodyX,y,107,14,'#ecf1ed')+rect(postX,y,12,14+span,sideColor[end]);
  art+=line(postX+12,y+14,193,y+14,muted)+line(postX+12,y+14+span,193,y+14+span,muted)+line(189,y+14,189,y+14+span,muted)+label(199,y+19,t.projection+' мм от боковины','start',10);
  row=y+20+span;
 }
 if(a.upper){
  const d=a.upper.bodyDepth??s.depth;
  art+=label(46,row,'Антресоль · '+number(a.upper.height)+' × '+number(d)+' мм'+(a.upper.sharedSides?' · стык 18 + 18 мм':''));row+=17;
 }
 if(view==='surround'&&!s.kitchenModel){
  const handle=(key,x,y,w,h,orientation)=>'<rect data-surround-edge="'+key+'" data-scale="'+k+'" x="'+fmt(x)+'" y="'+fmt(y)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" rx="3" fill="#126c50" opacity=".8" class="surround-edge-'+orientation+'"><title>Потяните для изменения размера</title></rect>';
  if(a.upper)art+=handle('upper',X(0)-15,Y(g.bodyTop)-3,30,6,'ns');
  for(const side of fillers){
   const p=g.sides[side];art+=handle(side,X(side==='left'?-w/2:w/2)-3,Y(p.bottom+p.h/2)-12,6,24,'ew');
  }
 }
 const widthText='Ширина корпуса '+bodyWidthEquation(s,g.width);
 return {svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 370 '+(row+5)+'" role="img" aria-label="Шкаф в сборе" data-view="'+view+'">'+art+'</svg>',
  caption:widthText+'. От пола до верха '+number(total)+' мм.'};
}
