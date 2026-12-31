'use strict';
const StudioScene=(()=>{
 const {presets,tex,clamp}=StudioDesign;
 const WARD={x:270,r:1408,y:75,b:838,edges:[270,650,1023,1408],slice:[180,1450,55,856]};
 const KIT={x:395,r:1598,y:552,b:789,edges:[395,751,1150,1598],slice:[163,1610,49,819]};
 const images={};
 function asset(key,url){
  const img=new Image();images[key]=img;
  img.src='/ui/studio/'+url;return img.decode();
 }
 async function load(){
  const files=[['room','dressing.webp'],['kit','kitchen.webp'],['storage','storage.webp'],...tex.map(([url],i)=>[i,url])];
  await Promise.all(files.map(([k,url])=>asset(k,url)));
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
 function panels(c,q,sec,isKitchen,show,night){
  const mat=sec.mat<0?3:sec.mat;
  if(show<0.005)return;
  const w=sec.w,h=isKitchen?720:2160;
  map(c,q,w,h,(c,w,h)=>{
   c.globalAlpha*=show;
   c.fillStyle='#271f16';c.fillRect(0,0,w,h);
   const img=images[mat];
   const drawer=isKitchen&&sec.id===1;
   let rects=drawer?[[0,0,w,197],[0,197,w,220],[0,417,w,h-417]]:[[0,0,w*.5,h],[w*.5,0,w*.5,h]];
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
    if(!isKitchen){
     const hx=i===0?pw-42:28,hy=ph*.49,th=12,hh=ph*.39;
     c.shadowColor='#20140877';c.shadowBlur=6;c.shadowOffsetX=4;c.shadowOffsetY=3;
     c.fillStyle=gradient(c,hx,0,hx+th,0,[[0,'#6a482b'],[.19,'#ecd3a2'],[.65,'#bf9361'],[1,'#63442a']]);
     c.fillRect(hx,hy,th,hh);
    }else if(!i||!drawer){
     c.fillStyle='#241c15c9';c.fillRect(0,0,pw,13);
    }
    c.restore();
   }
   if(night){c.fillStyle='#2c1e2144';c.fillRect(0,0,w,h)}
  });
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
   if(!W||!H||!images.room?.naturalWidth)return;
   const kit=s.type==='kit',area=kit?KIT:WARD,P=presets[s.type];
   const {model,night,pitch,yaw,separate,drag,phase,offsets}=opts;
   let curr=0;boxes=[];edges=[];
   const offsetsById=offsets||[0,0,0];
   let cells=s.sections.map((sec,i)=>{
    const x=curr;curr+=sec.w;return{sec,i,x,inc:offsetsById[sec.id]||0,grab:drag?.id===sec.id}
   });
   const qf=(p,x,y,w,h,z)=>[p(x,y,z),p(x+w,y,z),p(x+w,y+h,z),p(x,y+h,z)];
   if(!model){
    const small=W<600;
    let scale=Math.min(kit?W/1516:W/(small?1230:1425),H/(kit?850:935));
    let sy=scale*clamp(H/(941*scale),.98,kit?1.1:1.04);
    let X=(W-1672*scale)/2+(kit?-35*scale:0),Y=(H-941*sy)/2;
    if(kit) X=Math.min(X,W-1598*scale-13);
    const t={s:scale,sY:sy,X,Y};
    if(!shadowBg||shadowBg.type!==s.type){
     const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;
     const bc=bg.getContext('2d',{alpha:false});bc.setTransform(dpr,0,0,dpr,0,0);
     bc.imageSmoothingQuality='high';background(bc,kit?images.kit:images.room,area,t,W,H);
     shadowBg={type:s.type,canvas:bg};
    }
    c.drawImage(shadowBg.canvas,0,0,W,H);
    sx=(area.r-area.x)*scale/3000;
    const origin=X+area.x*scale,top=Y+area.y*sy,boxH=(area.b-area.y)*sy;
    const bottom=top+boxH;
    c.fillStyle='#352216';c.fillRect(origin,top,sx*3000,boxH);
    const targetPos=drag?cells.find(a=>a.grab):null;
    if(targetPos){
     c.fillStyle='#f0ddba2f';c.fillRect(origin+targetPos.x*sx+3,top+3,targetPos.sec.w*sx-6,boxH-6);
    }
    for(const o of cells.slice().sort((a,b)=>a.grab-b.grab)){
     const {sec,i,x,inc,grab}=o, id=sec.id;
     let xx=origin+(x+inc)*sx,yy=top,ww=sec.w*sx,hh=boxH;
     if(grab){xx=clamp(drag.cx-ww*.5,2,W-ww-2);yy-=Math.min(10,hh*.055);c.save();c.shadowColor='#18140899';c.shadowBlur=26;c.shadowOffsetY=12;c.fillStyle='#372815';c.fillRect(xx,yy,ww,hh);c.restore()}
     const q=[[xx,yy],[xx+ww,yy],[xx+ww,yy+hh],[xx,yy+hh]];
     const source=kit?images.storage:images.room;
     const a=kit?[395,750,1190,1598]:area.edges;
     c.drawImage(source,a[id],area.y,a[id+1]-a[id],area.b-area.y,xx-.25,yy-.2,ww+.5,hh+.4);
     const f=phase[id];
     if(f>.002){
      if(kit&&sec.mat===-1){
       c.save();c.globalAlpha=f;c.drawImage(images.kit,area.edges[id],area.y,area.edges[id+1]-area.edges[id],area.b-area.y,xx-.15,yy,ww+.3,hh);c.restore()
      }else{
       const fq=kit?q:[[xx+1,yy+2],[xx+ww-1,yy+2],[xx+ww-1,yy+hh*.964],[xx+1,yy+hh*.964]];
       panels(c,fq,sec,kit,f,night);
      }
     }
     if(grab)stroke(c,q,'#fff6dc',2);
     sectionRect(q,sec,i,null,false,false);
    }
    if(night){
     c.save();c.fillStyle=gradient(c,0,0,0,H,[[0,'#16203494'],[.45,'#2d233182'],[1,'#141b2a95']]);c.fillRect(0,0,W,H);
     c.globalCompositeOperation='screen';
     if(kit){
      const x0=X+420*scale,x1=X+1550*scale,y=Y+333*sy;
      c.fillStyle=gradient(c,0,y,0,y+213*sy,[[0,'#ffd1829e'],[.2,'#ee9d474f'],[1,'#d37d2e00']]);c.fillRect(x0,y,x1-x0,215*sy);
      c.fillStyle='#ffdb8e';c.fillRect(x0,y-.8,x1-x0,2);
     }else{
      for(const b of boxes){
       const lines=[[98,230],[98,230,349,472],[98,230,520]][b.sec.id];
       c.globalAlpha=1-phase[b.sec.id];for(let y of lines){
        let t=b.q[0][1]+(y-75)*sy;
        const x=b.x0[0]+8*scale,w=b.x1[0]-b.x0[0]-16*scale;
        c.fillStyle=gradient(c,0,t,0,t+106*sy,[[0,'#ffb34e8f'],[1,'#d17d2b00']]);c.fillRect(x,t,w,105*sy);
        c.shadowBlur=9;c.shadowColor='#ffad45';c.fillStyle='#ffeab8';c.fillRect(x,t,w,1.35);c.shadowBlur=0;
       }
      }
     }
     c.restore();
    }
    for(const b of boxes){
     if(b.sec.id===s.selected&&opts.guides){
      c.save();c.shadowColor='#26190fc7';c.shadowBlur=4;stroke(c,b.q,'#fff2cbec',W<600?1.5:2);c.restore()
     }
    }
   }else{
    // Orbit a dimensioned assembly using an orthographic projection.
    // Surfaces remain in millimetres. This also runs without a GPU or WebGL.
    const rad=Math.PI/180,cos=Math.cos(yaw*rad),sin=Math.sin(yaw*rad),sp=Math.sin(pitch*rad),cp=Math.cos(pitch*rad);
    const gap=separate*168, width=3000+2*gap,height=P.height,depth=P.depth;
    const narrow=W<600,freeW=W*(kit?.91:narrow?.92:.84);
    const marginTop=(narrow?53:71),marginBottom=(narrow?87:113);
    const freeH=Math.max(80,H-marginTop-marginBottom);
    const projection=(width*Math.abs(sin)+depth*cos)*sp+height*cp;
    const faucet=kit?Math.max(0,395*cp-(sin>0?Math.abs(sin)*width*.8:0)*sp):0;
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
    const sorted=cells.slice().sort((a,b)=>(a.grab-b.grab)||((sin>=0?1:-1)*(a.i-b.i)));
    for(const {sec,i,x,inc,grab} of sorted){
     const id=sec.id;
     let a=x+i*gap+inc,b=a+sec.w,D=depth;
     const cy=grab?-30:0;
     if(grab){
      const middle=p(a+sec.w/2,height/2,0)[0];a+=clamp((drag.cx-middle)/sx,-a,width-b);b=a+sec.w;
     }
     const v=(xx,yy,zz)=>p(xx,yy+cy,zz-(grab?100:0));
     const side=sin>=0?b:a;
     const useMat=kit?1:2;
     const top=[v(a,0,D),v(b,0,D),v(b,0,0),v(a,0,0)];
     const wall=[v(side,0,0),v(side,0,D),v(side,height,D),v(side,height,0)];
     timber(c,wall,useMat,sin>0?'#28190757':'#fde0b42b');
     stroke(c,wall,'#2e1f145e',.7);
     timber(c,top,useMat,'#fceaac33');stroke(c,top,'#40271378',.65);
     const face=qf(v,a,0,sec.w,height,0);
     timber(c,face,useMat,'#2b1d1525');
     const m=18,kick=kit?100:82,doorH=height-kick;
     const edgeX=sin>0?a+m:b-m;
     const recess=clamp(72+Math.abs(sin)*110,52,180);
     const inner=qf(v,a+m,18,sec.w-36,doorH-36,recess);
     c.save();poly(c,qf(v,a+m,18,sec.w-36,doorH-36,0));c.clip();
     const src=kit?images.storage:images.room,edgesA=kit?[395,750,1190,1598]:area.edges;
     paint(c,face,'#402711');
     cut(c,inner,src,edgesA[id]+6,area.y+(kit?2:11),edgesA[id+1]-edgesA[id]-12,area.b-area.y-(kit?4:48));
     const jamb=[v(edgeX,18,0),v(edgeX,18,recess),v(edgeX,doorH-18,recess),v(edgeX,doorH-18,0)];
     timber(c,jamb,useMat,'#28130970');
     const base=[v(a+m,doorH-18,recess),v(b-m,doorH-18,recess),v(b-m,doorH-18,0),v(a+m,doorH-18,0)];
     timber(c,base,useMat,'#230f0e2b');
     const grids=kit?[[.523],[.34,.66],[]]:[[.18,.848],[.18,.355,.52,.684],[.18,.59]];
     for(const yy of grids[id]){
      const shelf=18+(doorH-36)*yy;
      const shelfTop=[v(a+m,shelf,recess),v(b-m,shelf,recess),v(b-m,shelf,0),v(a+m,shelf,0)];
      timber(c,shelfTop,useMat,'#4526174f');
      let lip=qf(v,a+m,shelf,sec.w-36,15,0);timber(c,lip,useMat,'#e8c69a2b');
      if(!kit&&yy!==.848){c.save();c.shadowColor='#ffb550';c.shadowBlur=night?9:5;paint(c,qf(v,a+24,shelf+15,sec.w-48,4.5,4),'#ffe3ab');c.restore()}
     }
     c.restore();
     const plinth=qf(v,a+3,doorH,sec.w-6,kick,0);
     timber(c,plinth,useMat,'#24140d82');
     const front=qf(v,a,1,sec.w,doorH-2,-2);
     if(phase[id]>.002){
      if(kit&&sec.mat===-1)cut(c,front,images.kit,KIT.edges[id],KIT.y,KIT.edges[id+1]-KIT.edges[id],KIT.b-KIT.y,phase[id]);
      else panels(c,front,sec,kit,phase[id],false);
     }
     stroke(c,face,'#2b1d1494',.85);
     if(kit){
      const plate=[v(a,-38,D),v(b,-38,D),v(b,-38,-55),v(a,-38,-55)];
      paint(c,[v(side,-38,D),v(side,0,D),v(side,0,-55),v(side,-38,-55)],'#99836d');
      paint(c,plate,'#e4d1ad');cut(c,plate,images.kit,790,355,380,150,.52);stroke(c,plate,'#8e775334',.5);
      paint(c,qf(v,a,-38,sec.w,38,-55),gradient(c,...plate[3],...v(a,0,-55),[[0,'#e1cfb5'],[1,'#b19a7e']]));
      if((separate&&id===1)||(!separate&&i===1)){
       const hob=[v(a+sec.w*.19,-40,445),v(b-sec.w*.19,-40,445),v(b-sec.w*.19,-40,44),v(a+sec.w*.19,-40,44)];
       paint(c,hob,gradient(c,...hob[0],...hob[2],[[0,'#362f29'],[.47,'#5d5750'],[1,'#2c2823']]));
       stroke(c,hob,'#b8a896',.85);
      }
      const qTop=(x1,y1,w1,d1)=>[v(x1,-41,y1+d1),v(x1+w1,-41,y1+d1),v(x1+w1,-41,y1),v(x1,-41,y1)];
      if(id===2){
       const sink=qTop(a+sec.w*.19,40,sec.w*.62,352);paint(c,sink,'#635646');stroke(c,sink,'#85765c',2);
       paint(c,qTop(a+sec.w*.215,54,sec.w*.57,301),'#3c3226');
       let t=v(a+sec.w*.5,-45,433),l=v(a+sec.w*.5,-297,435),end=v(a+sec.w*.5,-250,264);
       c.save();c.lineWidth=Math.max(1.7,scale*20);c.strokeStyle='#392d24';c.beginPath();c.moveTo(...t);c.lineTo(...l);c.bezierCurveTo(l[0],l[1]-scale*170,end[0],end[1]-scale*162,...end);c.stroke();c.translate(-scale*4,0);c.lineWidth=Math.max(.65,scale*5);c.strokeStyle='#ac8b65';c.stroke();c.restore();
      }
     }
     sectionRect(face,sec,i,null,sec.id===s.selected&&opts.guides,true)
    }
   }
   boxes.sort((a,b)=>a.slot-b.slot);
   for(let j=0;j<2;j++)edges.push(boxes[j].x1.map((v,i)=>(v+boxes[j+1].x0[i])/2));
   return {boxes,edges,sx,W,H};
  }
  return {size,render};
 }
 return {create,load};
})();
