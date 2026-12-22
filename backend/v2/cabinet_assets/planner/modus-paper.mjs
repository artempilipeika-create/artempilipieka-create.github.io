import {colors} from './modus-options.mjs';

const mm=n=>Math.round(n*1000)/1000;
const fmt=n=>String(mm(n)).replace('.',',');
const size=(x,y)=>fmt(x)+' × '+fmt(y);
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
const ink='#142d39',blue='#1167ae',grey='#56717f',teal='#087764',amber='#9a5000';
const txt=(x,y,s,font=16,col=ink,weight=450,align='start')=>
 '<text x="'+x+'" y="'+y+'" font-size="'+font+'" font-weight="'+weight+'" text-anchor="'+align+'" fill="'+col+'">'+xml(s)+'</text>';
const line=(x,y,u,v,col=grey,width=1)=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+col+'" stroke-width="'+width+'"/>';
const rect=(x,y,w,h,fill='none',stroke='none',r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const dot=(x,y,r=4,c=blue)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const dim=(x,y,u,v,value)=>{
 const up=x===u,dx=up?5:0,dy=up?0:5;
 const a=(x+u)/2,b=(y+v)/2;
 return line(x,y,u,v)+line(x-dx,y-dy,x+dx,y+dy)+line(u-dx,v-dy,u+dx,v+dy)+
 '<g transform="translate('+a+' '+b+') rotate('+(up?-90:0)+')">'+txt(0,-7,value,15,ink,650,'middle')+'</g>';
};
const wrap=(s,max=62)=>{
 const lines=[''];
 for(const word of s.split(' ')){
  if((lines.at(-1)+' '+word).length>max)lines.push('');
  lines[lines.length-1]=(lines.at(-1)+' '+word).trim();
 }
 return lines;
};
function page(title,caption,content,ref){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1470" height="1039" viewBox="0 0 1470 1039" role="img" aria-label="'+xml(title)+'" font-family="Arial, sans-serif">'+
 rect(0,0,1470,1039,'white')+rect(36,34,8,66,teal)+txt(62,64,title,31,ink,700)+txt(62,93,caption,18,grey)+
 txt(1432,67,ref,24,teal,700,'end')+line(36,118,1434,118,ink,2)+content+line(36,976,1434,976)+
 txt(36,1004,'MODUS    /    Размеры в мм    ·    Без масштаба    ·    Вид с лицевой стороны    ·    База в левом нижнем углу',15,grey)+
 txt(1434,1004,'A3',17,teal,700,'end')+'</svg>';
}
const head=s=>[s.tag+'   /   '+s.code+'   ·   '+size(s.W,s.H)+' мм',(s.unit?'Модуль с рамкой № '+s.unit+'     /     ':'')+s.side+'     /     '+s.finish+'  '+colors[s.finish][0]+'     /     '+s.article];

export {mm,fmt,size,ink,blue,grey,teal,amber,txt,line,rect,dot,dim,wrap,page,head};
