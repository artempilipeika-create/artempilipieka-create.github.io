// Distances in the selected row's local X/Z frame, independent of room rotation.
export function upperMeasurements(base,plan){
 const {width,depth,height}=plan.box,x=plan.dx,z=plan.dz;
 return {width,depth,height,x,z,left:x,right:base.width-x-width,floor:plan.elevation,
  ceiling:plan.available-height,
  bases:base.units.map((unit,i)=>{
   const lo=unit.left-base.left,hi=unit.right-base.left,rear=unit.back-base.back,front=unit.face-base.back;
   return {index:i+1,left:lo,right:hi,rear,front,
    backGap:z-rear,frontGap:front-z-depth,coverage:Math.max(0,Math.min(x+width,hi)-Math.max(x,lo))};
  })};
}
const fmt=n=>n.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:2});
const signed=n=>n<0?'выступ '+fmt(-n):'отступ '+fmt(n);
export function upperDrawing(base,plan){
 const m=upperMeasurements(base,plan),{x,z,width,depth,height,left,right,ceiling,floor,bases}=m;
 const minX=Math.min(0,x),maxX=Math.max(base.width,x+width);
 const minZ=Math.min(z,...bases.map(u=>u.rear)),maxZ=Math.max(z+depth,...bases.map(u=>u.front));
 const k=Math.min(324/(maxX-minX),119/(maxZ-minZ));
 const X=v=>206+k*(v-(minX+maxX)/2),Z=v=>111+k*(v-(minZ+maxZ)/2);
 const ke=Math.min(246/(maxX-minX),132/(floor+height+ceiling));
 const E=v=>597+ke*(v-(minX+maxX)/2),Y=v=>177-ke*v;
 const text=(x,y,n,color='#2d4539',align='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+color+'">'+n+'</text>';
 const rect=(x,y,w,h,top=false)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" stroke="'+(top?'#17664f':'#8c826f')+'" stroke-width="'+(top?1.8:1)+'" fill="'+(top?'#5cb999':'#ded6c9')+'" fill-opacity="'+(top?.28:.65)+'"/>';
 const dim=(x,y,end,label)=>'<path d="M'+x+' '+y+'H'+end+'M'+x+' '+(y-4)+'v8M'+end+' '+(y-4)+'v8" fill="none" stroke="#456e5d"/>'+text((x+end)/2,y-5,label);
 let art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 226" role="img" aria-label="Габариты и смещения антресоли, мм" font-size="12" font-family="Arial, sans-serif">';
 art+=text(206,15,'Сверху · задняя стенка')+text(600,15,'Спереди · до потолка '+fmt(ceiling)+' мм');
 for(const b of bases){
  const w=b.right-b.left,mid=(b.left+b.right)/2;
  art+=rect(X(b.left),Z(b.rear),k*w,k*(b.front-b.rear))+rect(E(b.left),Y(floor),ke*w,ke*floor);
  if(w*k>24)art+=text(X(mid),Z((b.rear+b.front)/2)+4,b.index);
  if(w*ke>20)art+=text(E(mid),Y(floor/2),b.index);
 }
 art+=rect(X(x),Z(z),width*k,depth*k,true)+dim(X(x),39,X(x+width),fmt(width)+' × '+fmt(depth));
 art+=text(6,197,'Слева '+signed(left),'#17664f','start')+text(405,197,'Справа '+signed(right),'#17664f','end');
 art+=text(206,219,'Перед фасадов · ряд '+fmt(base.width)+' мм');
 art+=rect(E(x),Y(floor+height),width*ke,height*ke,true)+dim(E(x),37,E(x+width),fmt(width));
 art+='<path stroke="#777" stroke-dasharray="4 3" d="M430 45H780M430 178H780"/>';
 art+=text(432,198,'От пола '+fmt(floor)+' мм','#17664f','start')+text(806,198,'Высота '+fmt(height)+' мм','#17664f','end');
 art+=text(600,219,'Верх антресоли '+fmt(floor+height)+' мм')+'</svg>';
 return {svg:art,notes:bases.map(b=>'Шкаф '+b.index+' · сзади '+signed(b.backGap)+' мм · спереди '+signed(b.frontGap)+' мм · перекрытие по ширине '+fmt(b.coverage)+' мм')};
}
