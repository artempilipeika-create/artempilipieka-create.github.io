// Coordinates use the very same bottom-left basis as the workshop PDF.
const unit=v=>String(Number(v)).replace('.',',');
export function diagram({w,h,outlines,dots,bands,focus,ticks,crop}){
  const k=Math.min(298/w,162/h),x=209-w*k/2,y=121+h*k/2;
  const X=u=>x+u*k,Y=v=>y-v*k;
  let svg='<svg role="img" aria-label="Монтажная схема с размерами в миллиметрах" viewBox="0 0 420 242">';
  function line(a,b,c,d,ink='#678680',dash=false){
    return '<path d="M'+a+' '+b+'L'+c+' '+d+'" stroke="'+ink+'" stroke-width="1.2" '+(dash?'stroke-dasharray="4 3"':'')+'/>';
  }
  function text(a,b,value,anchor='middle',ink='#143a32'){
    return '<text x="'+a+'" y="'+b+'" fill="'+ink+'" font-size="16" font-family="Arial,sans-serif" font-weight="600" text-anchor="'+anchor+'">'+unit(value)+'</text>';
  }
  const path=(points,ink,fill)=>'<polygon stroke="'+ink+'" stroke-width="1.8" fill="'+fill+'" points="'+
    points.map(([u,v])=>X(u)+','+Y(v)).join(' ')+'"/>';
  outlines.forEach((p,i)=>{svg+=path(p,focus.includes(i)?'#1556af':'#295e52',focus.includes(i)?'#dceaff':'#f0f7f5')});
  for(const p of bands)svg+=path(p,'#935411','#f7ca78');
  if(crop){
    svg+=line(X(20),y+5,X(120),y+5)+text(209,y+25,100)+text(X(45),Y(h)-10,50)+text(X(95),Y(h)-10,50);
    for(const t of [20,70,120])svg+=line(X(t),Y(h)-5,X(t),y+9,'#285559',true);
  }else{
    svg+=line(x,y+5,X(w),y+5)+text(209,y+25,w);
    svg+=line(x-5,y,x-5,Y(h))+text(x-10,126,h,'end');
  }
  for(const v of ticks[0]){
    svg+=line(X(v),Y(h)-6,X(v),y,'#57808c',true)+text(X(v),Y(h)-13,v,'middle','#1556af');
  }
  for(const v of ticks[1]){
    svg+=line(x,Y(v),X(w)+6,Y(v),'#57808c',true)+text(X(w)+9,Y(v)+5,v,'start','#1556af');
  }
  for(const [u,v,d,depth] of dots){
    const a=X(u),b=Y(v);
    svg+=depth<=1.001?'<path d="M'+(a-5)+' '+b+'h10m-5 -5v10" stroke="#984a0c" stroke-width="2.5"/>':
      '<circle cx="'+a+'" cy="'+b+'" r="'+Math.max(3.2,d*k/2)+'" fill="#ffc169" stroke="#793b04" stroke-width="1.6"/>';
  }
  return svg+'</svg>';
}

export function mounts(root,cards,{el,button,downloadMount},label){
  const box=el('div','','guide-content');
  function open(index){
    const card=cards[index],intro=el('section','','mount-intro'),views=el('div','','mounts');
    intro.append(el('h3',card.title),el('strong',card.related?'Для выбранной детали':'Другой узел этого модуля','caption'));
    for(const note of card.notes)intro.append(el('p',note));
    if(card.link){
      const a=el('a',card.link.toLowerCase().endsWith('.pdf')?'Инструкция производителя · PDF ↗':'Материалы производителя ↗','controls');
      a.href=card.link;a.target='_blank';a.rel='noopener noreferrer';intro.append(a);
    }
    if(card.views.length){
      intro.append(el('p','Размеры в мм. Синие числа отсчитывайте слева и снизу. Ø × глубина. Крест обозначает только разметку.','caption'));
      if(downloadMount)intro.append(button('Скачать узел А3',()=>downloadMount(index),'green controls'));
    }
    for(const view of card.views){
      const panel=el('section','','mount-panel'),pic=el('div');
      pic.innerHTML=diagram(view);
      panel.append(el('strong',view.title),el('span',view.base,'caption'),pic);
      for(const row of view.notes)panel.append(el('p',row));
      views.append(panel);
    }
    box.replaceChildren(intro,views);
  }
  root.append(label('Монтажная схема',cards.map(c=>(c.related?'● ':'')+c.title),open)[0],box);
  open(0);
}
