// The manufacturer's existing photo and installation action belong to the same article.
export function productSelect(list, label, attribute, current, onChoose){
 const buttons=[...list.querySelectorAll('button['+attribute+']')];if(!buttons.length)return;
 const wrap=document.createElement('label'),select=document.createElement('select'),photo=document.createElement('div');
 wrap.textContent=label;select.setAttribute('aria-label',label);wrap.append(select);wrap.className='kitchen-product-field';photo.className='kitchen-current-product';
 const groups=new Map();
 for(const b of buttons){
  const value=b.getAttribute(attribute),name=b.dataset.productGroup;
  const text=b.querySelector('figcaption')?.textContent||b.getAttribute('aria-label')||b.textContent;
  const option=new Option(text,value);option.disabled=b.disabled;
  if(name&&!groups.has(name)){
   const group=document.createElement('optgroup');group.label=name;select.append(group);groups.set(name,group);
  }
  (groups.get(name)??select).append(option);
 }
 const selected=buttons.find(b=>b.getAttribute(attribute)===current);
 if(selected){select.value=current;const fig=selected.querySelector('figure');if(fig)photo.append(fig.cloneNode(true));else if(selected.querySelector('img')){const figure=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=selected.textContent;figure.append(selected.querySelector('img').cloneNode(),caption);photo.append(figure);}}
 else{select.prepend(new Option('Выберите модель',''));select.value='';}
 select.onchange=()=>{const b=buttons.find(x=>x.getAttribute(attribute)===select.value);if(b){b.click();onChoose?.();}};
 list.replaceWith(wrap,photo);
}
