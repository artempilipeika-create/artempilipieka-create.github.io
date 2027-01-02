'use strict';
const StudioScene=(()=>{
 const {presets,tex,clamp}=StudioDesign;
 const WARD={x:270,r:1408,y:75,b:838,edges:[270,650,1023,1408],slice:[180,1450,55,856]};
 const RACK={x:267,r:1406,y:81,b:852,edges:[267,650,1024,1406],slice:[180,1450,55,864]};
 const KIT={x:395,r:1598,y:552,b:789,edges:[395,751,1150,1598],slice:[163,1610,49,819]};
 const images={};
 function asset(key,url){
  if(images[key]?.naturalWidth)return Promise.resolve();
  const img=new Image();
  img.src='/ui/studio/'+url;return img.decode().then(()=>{images[key]=img});
 }
 async function load(type){
  // A missing unrelated room must never block the current product.
  const room=type==='rack'?[['rack','rack.png'],['room','dressing.webp']]:type==='kit'?[['kit','kitchen.webp'],['storage','storage.webp']]:[['room','dressing.webp']];
  const files=[...room,...tex.slice(0,type==='slide'?6:5).map(([url],i)=>[i,url])];
  await Promise.all(files.map(async ([key,url])=>{
   try{await asset(key,url)}
   catch{await asset(key,url)}
  }));
 }
 function gradient(c,x,y,xx,yy,colors){const g=c.createLinearGradient(x,y,xx,yy);colors.forEach(v=>g.addColorStop(v[0],v[1]));return g}
 function poly(c,p){c.beginPath();c.moveTo(...p[0]);for(const pt of p.slice(1))c.lineTo(...pt);c.closePath()}
 function paint(c,points,color){poly(c,points);c.fillStyle=color;c.fill()}
 function stroke(c,points,color,lineWidth=1){poly(c,points);c.lineWidth=lineWidth;c.strokeStyle=color;c.stroke()}
 function map(c,p,w,h,fn){
  const [a,b,,d]=p,ux=(b[0]-a[0])/w,uy=(b[1]-a[1])/w,vx=(d[0]-a[0])/h,vy=(d[1]-a[1])/h;
  if(Math.abs(ux*vy-uy*vx)<0.000001)return;
  c.save();c.transform(ux,uy,vx,vy,a[0],a[1]);fn(c,w,h);c.restore();
 }
 function cut(c,points,img,x,y,w,h,alpha=1){
  if(!img?.naturalWidth)return;
  map(c,points,w,h,(c,w,h)=>{c.globalAlpha*=alpha;c.drawImage(img,x,y,w,h,0,0,w,h)});
 }
 function timber(c,q,mat,shade,offset=0){
  const im=images[mat];
  if(im?.naturalWidth){let u=im.naturalWidth,h=im.naturalHeight;cut(c,q,im,offset*u,0,u*(1-offset),h)}
  else paint(c,q,'#946842');
  if(shade)paint(c,q,shade);
 }
 function background(c,img,area,t,W,H){
  const {s,sY,X,Y}=t;
  const [lf,rt,tp,bt]=area.slice;
  const xs=[0,lf,rt,img.width],ys=[0,tp,bt,img.height];
  const dx=[Math.min(0,X),X+lf*s,X+rt*s,Math.max(W,X+img.width*s)];
  const dy=[Math.min(0,Y),Y+tp*sY,Y+bt*sY,Math.max(H,Y+img.height*sY)];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const x0=dx[i],x1=dx[i+1],y0=dy[j],y1=dy[j+1];
   if(x1<0||x0>W||y1<0||y0>H)continue;
   c.drawImage(img,xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j],x0-.35,y0-.35,x1-x0+.7,y1-y0+.7);
  }
 }
 function panels(c,q,sec,isKitchen,show,night,h,p){
  const mat=sec.mat<0?3:sec.mat;
  if(show<0.005)return;
  const w=sec.w;
  map(c,q,w,h,(c,w,h)=>{
   c.globalAlpha*=show;
   c.fillStyle='#271f16';c.fillRect(0,0,w,h);
   const img=images[mat];
   const drawer=isKitchen&&sec.id===1;
   const upper=Math.round(h*197/720),joint=Math.round(h*417/720);
   let rects=drawer?[[0,0,w,upper],[0,upper,w,joint-upper],[0,joint,w,h-joint]]:[[0,0,w*.5,h],[w*.5,0,w*.5,h]];
   for(let i=0;i<rects.length;i++){
    const [x,y,ww,hh]=rects[i];let gap=2.3;
    c.save();c.translate(x+gap,y+gap);
    let pw=ww-2*gap,ph=hh-2*gap;
    if(img?.naturalWidth){
     const u=img.naturalWidth,v=img.naturalHeight,k=(sec.id*53+i*31)%95/100;
     let sh=Math.min(v,u*ph/pw),sw=Math.min(u,v*pw/ph);
     c.drawImage(img,(u-sw)*k,(v-sh)*k,sw,sh,0,0,pw,ph);
    }else{c.fillStyle='#947e61';c.fillRect(0,0,pw,ph)}
    c.fillStyle=gradient(c,0,-y,pw*.55,h-y,[[0,'#1b100d3d'],[.11,'#ffdea928'],[.52,'#d7a86615'],[1,'#29181139']]);c.fillRect(0,0,pw,ph);
    c.fillStyle=gradient(c,0,0,pw,0,[[0,'#ffe7c623'],[.24,'#ffdfb20c'],[1,'#180d0912']]);c.fillRect(0,0,pw,ph);
    c.lineWidth=2;c.strokeStyle='#ffead445';c.strokeRect(1,1,pw-2,ph-2);
    c.fillStyle=gradient(c,0,0,0,Math.min(90,ph),[[0,'#271b1245'],[1,'#24190c00']]);c.fillRect(0,0,pw,Math.min(90,ph));
    if(!isKitchen&&(!p||p.handle===1)){
     const hx=i===0?pw-42:28,hy=ph-1060,th=12,hh=800;
     c.shadowColor='#20140877';c.shadowBlur=6;c.shadowOffsetX=4;c.shadowOffsetY=3;
     c.fillStyle=gradient(c,hx,0,hx+th,0,[[0,'#6a482b'],[.19,'#ecd3a2'],[.65,'#bf9361'],[1,'#63442a']]);
     c.fillRect(hx,hy,th,hh);
    }else if(isKitchen&&(!i||!drawer)){
     c.fillStyle='#241c15c9';c.fillRect(0,0,pw,13);
    }
    c.restore();
   }
   if(night){c.fillStyle='#2c1e2144';c.fillRect(0,0,w,h)}
  });
 }
 // The room photograph is context. Fronts, profiles, leaves and the orbit view
 // are driven by the dimensions in the furniture design.
 function decor(c,quad,m,shade='',slot=0){
  const img=images[m];
  if(m===5){
   const a=666+slot*8;
   cut(c,quad,img,a,98,352,754);
   paint(c,quad,'#8e774330');
  }else if(m<5){
   const u=img.naturalWidth,v=img.naturalHeight,x=(slot*29%10)*.012*u;
   cut(c,quad,img,x,0,u*.87,v)
  }else paint(c,quad,Furniture.colors[m]);
  if(shade)paint(c,quad,shade)
 }
 function wardrobeDoors(c,s,x,y,k,h,guides){
  const frame=(x0,y0,w,d,side=false)=>{
   const dx=side?w:0,dy=side?0:d;
   c.fillStyle=gradient(c,x0,y0,x0+dx,y0+dy,[[0,'#1c130d'],[.11,'#805e3b'],[.27,'#c7a582'],[.36,'#755638'],[.65,'#352418'],[.93,'#48372b'],[1,'#100d0b']]);
   c.fillRect(x0,y0,w,d)
  };
  const full=StudioDesign.total(s)*k,w=StudioDesign.tracks(s).leaf*k,r=22*k,th=h/StudioDesign.dimensions(s).height;
  c.fillStyle='#140f09';c.fillRect(x,y,full,22*th);c.fillRect(x,y+h-22*th,full,22*th);
  frame(x,y,full,12*th);frame(x,y+h-17*th,full,17*th);
  for(let id of [0,2,1]){
   const left=x+k*s.offset[id],top=y+22*th,tall=h-44*th,m=s.doors[id];
   c.save();
   c.shadowColor='#160e06b0';c.shadowBlur=(id===1?52:24)*k;c.shadowOffsetX=16*k;
   c.fillStyle='#302317';c.fillRect(left,top,w,tall);c.restore();
   const lx=left+r,rx=left+w-r,ty=top+27*th,by=top+tall-27*th;
   const q=[[lx,ty],[rx,ty],[rx,by],[lx,by]];
   decor(c,q,m,'',id);
   if(m!==5){
    paint(c,q,gradient(c,lx,ty,rx-.12*w,by,[[0,'#3b251354'],[.12,'#fad89e26'],[.53,'#bf88402e'],[.9,'#30190640'],[1,'#331e1366']]));
    paint(c,q,gradient(c,lx,ty,rx,ty,[[0,'#2a190d57'],[.04,'#45280310'],[.7,'#150c0000'],[1,'#2a1a0e30']]));
    c.save();poly(c,q);c.clip();c.filter='blur('+Math.max(3,k*27)+'px)';
    for(let i=0;i<4;i++){
     let a=left+(i*.29-.1)*w,t=top+(.52-i*.08)*tall;
     paint(c,[[a,t],[a+w*.23,t-tall*.066],[a+w*.23,t+tall*.23],[a,t+tall*.296]],id===2?'#fff4d950':'#ffedd91e')
    }
    c.restore()
   }
   frame(lx,top,w-2*r,27*th);frame(lx,by,w-2*r,27*th);
   frame(left,top,r,tall,true);frame(left+w-r,top,r,tall,true);
   if(guides&&id===s.pick)stroke(c,[[left+1,top+1],[left+w-1,top+1],[left+w-1,top+tall-1],[left+1,top+tall-1]],'#ffefccde',1.45);
  }
 }
 function rackFront(c,sec,x,y,w,h){
  if(sec.mat===1)return;
  const lines=[[94,217,788],[94,217,337,462,579],[94,217,516]][sec.id];
  const rect=(t,hh,draw=false)=>{
   const dx=x+w*.016,rx=x+w*.984,ty=y+(t-81)*h/771,by=ty+hh*h/771;
   const q=[[dx,ty],[rx,ty],[rx,by],[dx,by]];
   decor(c,q,sec.mat,draw?'#70563920':'#60422539',sec.id);
   paint(c,q,gradient(c,dx,ty,dx,by,[[0,'#1f110746'],[.09,'#24130013'],[.85,'#ffc08513'],[1,'#180d0344']]));
   stroke(c,q,'#4425068c',.55)
  };
  for(let t of lines)rect(t,10);
  if(sec.id===1)for(let t of [596,663,731])rect(t,65,true)
 }
 // Photographic compartments use the original room images. Each board edge
 // follows its millimetre elevation, with the contents fitted inside the free bay.
 const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 function lightStrip(c,u,x,y,w,h){
  if(!u?.light)return;
  const color=['255,189,105','255,245,219','201,229,255'][u.temp];
  for(const [bit,dx,dir] of [[1,x,1],[2,x+w,-1]]){
   if(!(u.light&bit))continue;
   c.save();c.translate(dx,y);c.scale(dir,1);
   c.globalCompositeOperation='screen';
   c.fillStyle=gradient(c,0,0,w*.35,0,[[0,'rgba('+color+',.68)'],[.25,'rgba('+color+',.29)'],[1,'rgba('+color+',0)']]);
   c.fillRect(0,0,w*.35,h);
   c.shadowColor='rgb('+color+')';c.shadowBlur=10;c.fillStyle='#fffae5';c.fillRect(0,0,Math.max(1.4,w*.008),h);
   c.restore();
  }
 }
 function metalPull(c,p,x,y,w){
  if(!p?.handle)return;
  c.save();
  const colors=[['#101214','#8e8a7f'],['#71481f','#fce6b3'],['#2e2016','#aa8357']][p.metal];
  const h=Math.max(2,w*.018),l=p.handle===1?w*.24:h*1.65;
  c.shadowBlur=3;c.shadowOffsetY=2;c.shadowColor='#2218108f';
  c.fillStyle=gradient(c,x,y,x,y+h,[[0,colors[0]],[.35,colors[1]],[1,colors[0]]]);
  c.beginPath();c.roundRect(x+(w-l)/2,y,l,h,p.handle===1?1:h);c.fill();c.restore();
 }
 function bays(c,s,sec,u,x,y,w,h,top=false,fronts=false){
  const k=s.type==='kit',rack=s.type==='rack',p=s.plan,m=rack?sec.mat:p.body;
  const lo=top?0:k?100:0,cap=top?p.upperH:k?s.height-38:s.height,sy=h/(cap-lo),edge=Math.max(2,Math.min(w*.05,18*sy));
  const inside=x+edge,space=w-edge*2,base=y+h-(k?0:(rack?152:82)*sy),pos=a=>y+h-(a-lo)*sy;
  const bg=p.back?p.rear:0;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  decor(c,rect(x,y,w,h),m,'#24120555',sec.id);
  decor(c,rect(inside,y+edge,space,base-y-edge),bg,p.back?'#2714075e':'#48382e2d',sec.id);
  c.fillStyle=gradient(c,inside,0,inside+space,0,[[0,'#1c0c04a8'],[.1,'#180d0633'],[.83,'#180d0611'],[1,'#1c0c048c']]);c.fillRect(inside,y+edge,space,base-y-edge);
  const bay=(start,end,source,n)=>{
   const ht=end-start;
   if(ht<6)return;
   if(source){
    const [im,ix,iy,iw,ih]=source;
    const dh=Math.min(ht,space*ih/iw*1.25);
    c.drawImage(im,ix,iy,iw,ih,inside,end-dh,space,dh);
    if(p.back&&p.rear!==(k?1:2)||!p.back){
     c.save();c.globalAlpha=.22;decor(c,rect(inside,end-dh,space,dh),bg);c.restore();
    }
   }
   c.fillStyle=gradient(c,0,start,0,end,[[0,'#1107008c'],[.19,'#11070024'],[.75,'#14080100'],[1,'#17090140']]);
   c.fillRect(inside,start,space,ht);
  };
  let bottom=base-edge,n=0;
  const folded=[[images.room,661,476,352,98],[images.room,662,351,350,112],[images.room,662,227,350,110],[images.room,285,112,351,96]];
  const dishes=[[images.storage,404,687,337,93],[images.storage,404,567,337,100]];
  for(const a of u.items){
   const t=pos(a.y+a.h),b=pos(a.y),ht=b-t;
   if(a.k==='rail'){
    const [sx,sy,sw,sh]=sec.id===2?(n===0?[1035,540,356,268]:[1035,227,356,281]):[286,227,346,460];
    if(bottom>t+4)c.drawImage(images.room,sx,sy,sw,sh,inside,t,space,bottom-t);
    bottom=t;n++;continue;
   }
   if(a.k==='shelf'){
    const stacked=k?dishes[n%2]:folded[n%4];
    bay(b,bottom,bottom-b>space*.14?stacked:null,n++);
    const board=rect(inside,t,space,Math.max(2,ht));
    decor(c,board,m,'#2c120633',n);
    paint(c,board,gradient(c,0,t,0,b,[[0,'#fff3cd66'],[.48,'#ecb8891e'],[1,'#19090179']]));
    c.fillStyle='#ffe6b4bb';c.fillRect(inside+1,b,space-2,1.15);
   }else{
    bay(b,bottom,null);
    const left=fronts?x:inside,ww=fronts?w:space;
    c.fillStyle='#23170e';c.fillRect(left,t,ww,ht+1.5);
    const face=rect(left+1,t+1,ww-2,ht-1);
    if(!k&&m===2)cut(c,face,images.room,659,605,357,55);
    else if(k&&!fronts)cut(c,face,images.storage,759,556+72*(n++%3),423,69);
    else decor(c,face,fronts?sec.mat:m,'#2b1d0f22',n++);
    paint(c,face,gradient(c,0,t,0,b,[[0,'#10070375'],[.15,'#2a1c101c'],[.86,'#fff1c90d'],[1,'#1409004f']]));
    metalPull(c,p,left,t+ht*.2,ww);
   }
   bottom=t;
  }
  bay(y+edge,bottom,u.items.length&&bottom-y>space*.19?(k?dishes[n%2]:folded[3]):null);
  if(!k&&!rack)decor(c,rect(x,base,w,y+h-base),m,'#27150e88');
  stroke(c,rect(x,y,w,h),'#1a0d0766',1.8);
  c.restore();
 }
 function cooker(c,x,y,w,h,sy){
  const t=y-16*sy,th=17*sy;
  c.save();
  c.shadowColor='#160f07aa';c.shadowBlur=6;c.fillStyle='#201f1e';c.fillRect(x,t,w,h+16*sy);
  c.shadowBlur=0;
  c.drawImage(images.kit,199,330,188,207,x+1,y,w-2,h);
  c.fillStyle=gradient(c,x,0,x+w,0,[[0,'#1e1e1c'],[.38,'#716960'],[1,'#221f1c']]);c.fillRect(x,t,w,th);
  for(const row of [0,1])for(const col of [0,1]){
   const a=x+w*(.23+col*.45+row*.07),b=t+th*(.15+.52*row);
   for(const [r,color] of [[.155,'#10100f'],[.10,'#9b9180'],[.074,'#20201e']]){
    c.fillStyle=color;c.beginPath();c.ellipse(a,b,w*r,th*r*1.36,0,0,Math.PI*2);c.fill();
   }
   c.strokeStyle='#191715';c.lineWidth=2;c.beginPath();c.moveTo(a-w*.19,b);c.lineTo(a+w*.19,b);c.moveTo(a,b-th*.37);c.lineTo(a,b+th*.26);c.stroke();
  }
  for(let i=0;i<5;i++){
   const a=x+w*(.14+i*.18),b=y+h*.085;
   c.beginPath();c.arc(a,b,w*.032,0,Math.PI*2);c.fillStyle='#35312b';c.fill();c.strokeStyle='#b9ac98';c.lineWidth=.85;c.stroke();
  }
  c.restore();
 }
 function wallRow(c,s,opts,t,upper){
  const p=s.plan,{s:k,sY:sy,X,Y}=t;
  const x=X+409*k,span=1177*k,end=Y+(328-(p.gap-600)*.359)*sy;
  const h=Math.min(end-2,259*sy*p.upperH/720),y=end-h;
  const original=Y+69*sy,originalBottom=Y+329*sy;
  const startX=[409,731,1203,1586],run=StudioDesign.total(s);
  // Replace only the wall behind removed or resized wall cabinets.
  if(p.upperH!==720||p.gap!==600||p.upper.reduce((n,a)=>n+a.w,0)<run){
   c.drawImage(images.kit,802,353,360,154,x-1,original-1,span+2,originalBottom-original+3);
  }
  let xx=x;
  for(const [i,a] of p.upper.entries()){
   const w=span*a.w/run,id=a.id%3;
   upper.push({x:xx,y,w,h,i,sec:a});
   if(h<=0){xx+=w;continue}
   c.save();c.shadowColor='#1c0f0499';c.shadowBlur=9;c.shadowOffsetY=5;c.fillStyle='#563a24';c.fillRect(xx,y,w,h);c.restore();
   if(!a.show)bays(c,s,a,a,xx,y,w,h,true);
   else if(a.mat===1)c.drawImage(images.kit,startX[id],69,startX[id+1]-startX[id],259,xx-.2,y,w+.4,h);
   else panels(c,rect(xx,y,w,h),{...a,id:0},true,1,false,p.upperH);
   if(a.show&&p.handle)for(let j=0;j<(a.w>600?2:1);j++)metalPull(c,p,xx+j*w/2,end-14,w/(a.w>600?2:1));
   lightStrip(c,a,xx+w*.022,y+3,w*.956,h-6);
   if(opts.guides&&opts.upperId===a.id)stroke(c,rect(xx,y,w,h),'#fff2cbec',2);
   xx+=w;
  }
  if(s.sections.some(a=>a.id===5))c.drawImage(images.kit,1036,519,97,32,X+785*k,Y+519*sy,236*k,32*sy);
 }
 function drawModel(c,s,opts,p,scale,boxes,sectionRect,sx,W,H){
  const L=StudioDesign.dimensions(s),kit=s.type==='kit',rack=s.type==='rack';
  const {depth}=L,height=StudioDesign.fullHeight(s), {yaw,pitch,drag,offsets}=opts;
  const left=yaw<0,dist=opts.separate*168, width=StudioDesign.total(s)+dist*(s.sections.length-1);
  const prep=Furniture.build(s).filter(a=>!opts.inside||!['sliding','track','frame'].includes(a.kind));
  const parts=[],trans=[],pieces=[];
  let x=0;
  for(let i=0;i<s.sections.length;i++){
   const a=s.sections[i],active=drag?.id===a.id;
   let dx=i*dist+(offsets[a.id]||0),dy=0,dz=0;
   if(active){
    dx+=clamp((drag.cx-p(x+dx+a.w/2,height/2,0)[0])/sx,-x-dx,width-x-dx-a.w);dy=35;dz=90
   }
   trans.push({dx,dy,dz});let start=x+dx;
   const q=[p(start,height-s.height-dy,-dz),p(start+a.w,height-s.height-dy,-dz),p(start+a.w,height-dy,-dz),p(start,height-dy,-dz)];
   pieces.push([q,a,i,null,a.id===s.selected&&opts.upperId==null&&opts.guides&&(s.type!=='slide'||opts.inside),true]);
   x+=a.w
  }
  for(const a of prep){
   const t=trans[a.group]||{dx:dist,dy:0,dz:0};
   parts.push({...a,x:a.x+t.dx,y:a.y+t.dy,z:a.z+t.dz});
  }
  // Painter order from separating axes. A/B boxes separated in conflicting
  // directions can't occlude each other in this orthographic view.
  const sorted=[],deps=parts.map(()=>[]),seen=new Set();
  for(let i=0;i<parts.length;i++){
   const a=parts[i];for(let j=i+1;j<parts.length;j++){
    const b=parts[j];
    const ax=(a.x+a.w<=b.x?1:b.x+b.w<=a.x?-1:0)*(left?-1:1);
    const ay=a.y+a.h<=b.y?1:b.y+b.h<=a.y?-1:0;
    const az=a.z+a.d<=b.z?1:b.z+b.d<=a.z?-1:0;
    if(Math.max(ax,ay,az)===1&&Math.min(ax,ay,az)>=0)deps[j].push(i);
    if(Math.min(ax,ay,az)===-1&&Math.max(ax,ay,az)<=0)deps[i].push(j)
   }
  }
  const visit=i=>{if(seen.has(i))return;seen.add(i);deps[i].forEach(visit);sorted.push(parts[i])};parts.forEach((v,i)=>visit(i));
  for(let a of sorted){
   const v=(xx,yy,zz)=>p(a.x+xx*a.w,height-a.y-(1-yy)*a.h,depth-a.z-zz*a.d);
   const surf=(q,shade)=>{
    decor(c,q,a.m,shade,a.group);
    stroke(c,q,'#2919094f',Math.max(.38,scale*1.6))
   };
   const end=left?0:1;
   if(Math.abs(yaw)>.2)surf([v(end,0,1),v(end,0,0),v(end,1,0),v(end,1,1)],left?'#e7cda32b':'#23180f5b');
   if(pitch>.1)surf([v(0,0,0),v(1,0,0),v(1,0,1),v(0,0,1)],'#ffedbc2a');
   const f=[v(0,0,1),v(1,0,1),v(1,1,1),v(0,1,1)];
   surf(f,({back:'#21110684',frame:'#bd8c5534',post:'#25160511',rail:'#eecc8f55'})[a.kind]||'#2a170911');
   if(a.h>90){
    const g=gradient(c,...f[0],...f[3],[[0,'#130d064a'],[.09,'#1d150b0a'],[.85,'#f8eaca08'],[1,'#30170026']]);
    paint(c,f,g);
    if(a.kind==='sliding'&&a.door===s.pick&&opts.guides)stroke(c,f,'#f6dfb4dc',1.5)
   }
   if(a.h<=30&&a.d>300&&!kit){
    c.save();c.shadowColor='#ffad45';c.shadowBlur=opts.night?10:4;
    c.lineWidth=opts.night?2:1;c.strokeStyle=opts.night?'#ffdda0':'#ffefce99';
    c.beginPath();c.moveTo(...f[3]);c.lineTo(...f[2]);c.stroke();c.restore()
   }
  }
  pieces.forEach(params=>sectionRect(...params))
 }

 function create(canvas){
  const c=canvas.getContext('2d',{alpha:false});
  let W=0,H=0,dpr=1,boxes=[],edges=[],sx=0,shadowBg=null;
  function size(){
   W=canvas.clientWidth;H=canvas.clientHeight;dpr=Math.min(window.devicePixelRatio||1,2);
   if(W&&H&&(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr))){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);shadowBg=null}
   c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
  }
  function sectionRect(q,sec,slot,tag,pick,model){
   const [a,b,e,f]=q,mid=(p,r)=>[(p[0]+r[0])*.5,(p[1]+r[1])*.5];
   const middle=mid(a,e),bottom=mid(e,f);
   const badgeDrop=W<600?20:27;
   const pos=[bottom[0],Math.min(bottom[1]+badgeDrop,H-(model?(W<600?67:85):19))];
   const box={q,sec,slot,pos,mid:middle,x0:mid(a,f),x1:mid(b,e)};
   boxes.push(box);
   if(pick){
    c.save();c.shadowColor='#291f18a8';c.shadowBlur=3;
    stroke(c,q,model?'#aa7b43':'#fff3cfed',W<600?1.5:2);c.restore();
   }
   return box;
  }
  function render(s,opts){
   if(!W||!H)return;
   const kit=s.type==='kit',rack=s.type==='rack',doors=s.type==='slide'&&!opts.inside,area=kit?KIT:rack?RACK:WARD,P=StudioDesign.dimensions(s);
   const {model,night,pitch,yaw,separate,drag,phase,offsets}=opts;
   const upper=[];let curr=0;boxes=[];edges=[];
   const offsetsById=offsets||[0,0,0];
   let cells=s.sections.map((sec,i)=>{
    const x=curr;curr+=sec.w;return{sec,i,x,inc:offsetsById[sec.id]||0,grab:drag?.id===sec.id}
   });
   const qf=(p,x,y,w,h,z)=>[p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)];
   if(!model){
    const small=W<600;
    let scale=Math.min(kit?W/1516:W/(small?1230:1425),H/(kit?850:935));
    // Keep the side walls outside the opening while the furniture changes width.
    // The photo is a frontal view. Project the new front plane relative
    // to the original photo, while preserving the appliance/door proportions.
    const reference=presets[s.type];
    const perspective=4000/(4000+reference.depth-P.depth);
    let sy=scale*clamp(H/(941*scale),.98,kit?1.1:1.04)*P.height/reference.height*perspective;
    scale*=curr/3000*perspective;
    const reduce=Math.min(1,W/((kit?1516:small?1230:1425)*scale),kit?H/(825*sy):1);
    scale*=reduce;sy*=reduce;
    let X=(W-1672*scale)/2+(kit?-35*scale:0),Y=(H-941*sy)/2;
    if(kit) X=Math.min(X,W-1598*scale-13);
    // Keep the full top rail below both floating toolbars, also on short screens.
    if(!kit){
     const topRoom=Math.min(H*.20,W<=680?55:65),floorRoom=small?38:47;
     const fit=Math.min(1,(H-topRoom-floorRoom)/((area.b-area.y)*sy));
     if(fit>0){
      sy*=fit;scale*=fit;X=(W-1672*scale)/2;
      Y=Math.max(topRoom-area.y*sy,(H-941*sy)/2);
     }
    }
    const t={s:scale,sY:sy,X,Y};
    if(!shadowBg||shadowBg.type!==s.type||shadowBg.width!==curr||shadowBg.height!==P.height||shadowBg.depth!==P.depth){
     const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;
     const bc=bg.getContext('2d',{alpha:false});bc.setTransform(dpr,0,0,dpr,0,0);
     bc.imageSmoothingQuality='high';background(bc,kit?images.kit:rack?images.rack:images.room,area,t,W,H);
     shadowBg={type:s.type,width:curr,height:P.height,depth:P.depth,canvas:bg};
    }
    c.drawImage(shadowBg.canvas,0,0,W,H);
    sx=(area.r-area.x)*scale/curr;
    const origin=X+area.x*scale,top=Y+area.y*sy,boxH=(area.b-area.y)*sy;
    const bottom=top+boxH;
    if(kit&&s.plan)wallRow(c,s,opts,t,upper);
    c.fillStyle='#352216';c.fillRect(origin,top,sx*curr,boxH);
    const targetPos=drag?cells.find(a=>a.grab):null;
    if(targetPos){
     c.fillStyle='#f0ddba2f';c.fillRect(origin+targetPos.x*sx+3,top+3,targetPos.sec.w*sx-6,boxH-6);
    }
    for(const o of cells.slice().sort((a,b)=>a.grab-b.grab)){
     const {sec,i,x,inc,grab}=o, id=sec.id;
     let xx=origin+(x+inc)*sx,yy=top,ww=sec.w*sx,hh=boxH;
     if(grab){xx=clamp(drag.cx-ww*.5,2,W-ww-2);yy-=Math.min(10,hh*.055);c.save();c.shadowColor='#18140899';c.shadowBlur=26;c.shadowOffsetY=12;c.fillStyle='#372815';c.fillRect(xx,yy,ww,hh);c.restore()}
     const q=[[xx,yy],[xx+ww,yy],[xx+ww,yy+hh],[xx,yy+hh]];
     const source=kit?images.storage:rack?images.rack:images.room;
     const a=kit?[395,750,1190,1598]:area.edges;
     const unit=StudioDesign.lower(s,id),p=s.plan;
     const custom=unit&&(id>2||JSON.stringify(unit.items)!==JSON.stringify(StudioDesign.original(s,id).items)||
       p.body!==(rack||kit?1:2)||p.back!==(rack?0:4)||p.back&&p.rear!==(kit?1:2));
     const drawers=kit&&unit?.items.length&&unit.items.every(a=>a.k==='drawer');
     const f=rack||s.type==='slide'?0:phase[id]??Number(sec.show);
     if(StudioDesign.isGas(s,id))cooker(c,xx,yy,ww,hh,sy);
     else{
      if(custom&&!(kit&&id===2&&!unit.items.length))bays(c,s,sec,unit,xx,yy,ww,hh);
      else{
       c.drawImage(source,a[id],area.y,a[id+1]-a[id],area.b-area.y,xx-.25,yy-.2,ww+.5,hh+.4);
       if(rack)rackFront(c,sec,xx,yy,ww,hh);
       if(!kit&&unit&&p.handle)for(const d of unit.items.filter(a=>a.k==='drawer'))metalPull(c,p,xx,yy+hh*(1-(d.y+d.h*.75)/s.height),ww);
      }
      if(f>.002){
       if(kit&&(sec.mat===-1||sec.mat===3)&&id<3&&(!custom||id!==1&&!drawers)){
        c.save();c.globalAlpha=f;c.drawImage(images.kit,area.edges[id],area.y,area.edges[id+1]-area.edges[id],area.b-area.y,xx-.15,yy,ww+.3,hh);c.restore();
       }else if(drawers){
        c.save();c.globalAlpha=f;bays(c,s,sec,unit,xx,yy,ww,hh,false,true);c.restore();
       }else{
        const fq=kit?q:[[xx+1,yy+2],[xx+ww-1,yy+2],[xx+ww-1,yy+hh*(1-82/P.height)],[xx+1,yy+hh*(1-82/P.height)]];
        panels(c,fq,kit&&unit?{...sec,id:0}:sec,kit,f,night,P.height-(kit?138:82),p);
       }
       if(p?.handle&&(!drawers||!custom&&sec.mat===3)&&(kit||p.handle===2))if(drawers){
        for(const a of unit.items)metalPull(c,p,xx,yy+hh*(1-(a.y+a.h*.8-100)/(s.height-138)),ww);
       }else for(const j of [0,1])metalPull(c,p,xx+j*ww/2,yy+hh*(kit?.09:.54),ww/2);
      }
      lightStrip(c,unit,xx+ww*.025,yy+hh*.022,ww*.95,hh*(kit?.95:.924));
     }
     if(grab)stroke(c,q,'#fff6dc',2);
     sectionRect(q,sec,i,null,false,false);
    }
    if(doors)wardrobeDoors(c,s,origin,top,sx,boxH,opts.guides);
    if(night){
     c.save();c.fillStyle=gradient(c,0,0,0,H,[[0,'#16203494'],[.45,'#2d233182'],[1,'#141b2a95']]);c.fillRect(0,0,W,H);
     c.globalCompositeOperation='screen';
     if(kit){
      const x0=X+420*scale,x1=X+1550*scale,y=Y+333*sy;
      c.fillStyle=gradient(c,0,y,0,y+213*sy,[[0,'#ffd1829e'],[.2,'#ee9d474f'],[1,'#d37d2e00']]);c.fillRect(x0,y,x1-x0,215*sy);
      c.fillStyle='#ffdb8e';c.fillRect(x0,y-.8,x1-x0,2);
     }else{
      for(const b of boxes){
       const lines=(rack?[[106,231],[106,231,350,474],[106,231,524]]:[[98,230],[98,230,349,472],[98,230,520]])[b.sec.id];
       c.save();
       if(doors){
        // Only light the exposed portion between the leaves.
        c.beginPath();c.rect(origin,top,sx*curr,boxH);
        const spans=s.offset.map(a=>[a,a+StudioDesign.tracks(s).leaf]).sort((a,b)=>a[0]-b[0]);
        let end=0;
        for(const [a,b] of spans){
         if(b>end)c.rect(origin+Math.max(a,end)*sx,top,(b-Math.max(a,end))*sx,boxH);
         end=Math.max(end,b);
        }
        c.clip('evenodd');
       }
       c.globalAlpha=1-phase[b.sec.id];for(let y of lines||[]){
        let t=b.q[0][1]+(y-75)*sy;
        const x=b.x0[0]+8*scale,w=b.x1[0]-b.x0[0]-16*scale;
        c.fillStyle=gradient(c,0,t,0,t+106*sy,[[0,'#ffb34e8f'],[1,'#d17d2b00']]);c.fillRect(x,t,w,105*sy);
        c.shadowBlur=9;c.shadowColor='#ffad45';c.fillStyle='#ffeab8';c.fillRect(x,t,w,1.35);c.shadowBlur=0;
       }
       c.restore();
      }
     }
     c.restore();
    }
    for(const b of boxes){
     if(!doors&&opts.upperId==null&&b.sec.id===s.selected&&opts.guides){
      c.save();c.shadowColor='#26190fc7';c.shadowBlur=4;stroke(c,b.q,'#fff2cbec',W<600?1.5:2);c.restore()
     }
    }
   }else{
    // Orbit a dimensioned assembly using an orthographic projection.
    // Surfaces remain in millimetres. This also runs without a GPU or WebGL.
    const rad=Math.PI/180,cos=Math.cos(yaw*rad),sin=Math.sin(yaw*rad),sp=Math.sin(pitch*rad),cp=Math.cos(pitch*rad);
    const gap=separate*168, width=curr+(s.sections.length-1)*gap,height=StudioDesign.fullHeight(s),depth=P.depth;
    const narrow=W<600,freeW=W*(kit?.91:narrow?.92:.84);
    const marginTop=(narrow?53:71),marginBottom=(narrow?87:113);
    const freeH=Math.max(80,H-marginTop-marginBottom);
    const projection=(width*Math.abs(sin)+depth*cos)*sp+height*cp;
    const faucet=0;
    const scale=Math.min(freeW/Math.max(2520,width*cos+depth*Math.abs(sin)),freeH/(projection+faucet));
    const ox=W/2,oy=marginTop+(freeH+faucet*scale)/2;
    function p(x,y,z=0){
     const u=x-width/2,v=y-height/2,t=z-depth/2;
     return [ox+scale*(u*cos+t*sin),oy+scale*(v*cp+sp*(u*sin-t*cos))];
    }
    sx=scale*cos;
    c.fillStyle=gradient(c,0,0,W*.35,H,night?[[0,'#243831'],[.65,'#36443e'],[1,'#1c302c']]:[[0,'#f8f6ef'],[.56,'#ede9df'],[1,'#d3cfc6']]);c.fillRect(0,0,W,H);
    c.save();const wash=c.createRadialGradient(W*.36,H*.29,0,W*.36,H*.29,W*.6);wash.addColorStop(0,night?'#ffc77a22':'#fffef9b0');wash.addColorStop(1,'#ffffff00');c.fillStyle=wash;c.fillRect(0,0,W,H);c.restore();
    function shade(points,blur,color,offX,offY){
     c.save();c.shadowColor=color;c.shadowBlur=blur*dpr;c.shadowOffsetX=offX*dpr;c.shadowOffsetY=offY*dpr;paint(c,points,color);c.restore();
    }
    for(const o of cells){
     const a=o.x+o.i*gap+o.inc,b=a+o.sec.w;
     const foot=[p(a,height,0),p(b,height,0),p(b,height,depth),p(a,height,depth)];
     shade(foot,26,'#30261d3b',10,8);shade(foot,6,'#29191363',0,2);
    }
    drawModel(c,s,opts,p,scale,boxes,sectionRect,sx,W,H);
    let at=0;
    for(const [i,a] of (s.plan?.upper||[]).entries()){
     const q=qf(p,at,0,a.w,s.plan.upperH,depth-s.plan.upperD);
     upper.push({x:q[0][0],y:q[0][1],w:q[1][0]-q[0][0],h:q[3][1]-q[0][1],sec:a,i});
     if(opts.guides&&opts.upperId===a.id)stroke(c,q,'#aa7b43',2);
     at+=a.w;
    }
   }
   boxes.sort((a,b)=>a.slot-b.slot);
   for(let j=0;j<boxes.length-1;j++)edges.push(boxes[j].x1.map((v,i)=>(v+boxes[j+1].x0[i])/2));
   return {boxes,edges,sx,W,H,upper};
  }
  return {size,render};
 }
 return {create,load};
})();
