import {hangerCodes,dresserCodes,hangerCode,hangerProduct,hangerCost} from './cabinet-hangers.mjs';

const amount=n=>n.toFixed(2).replace('.',',')+' BYN';
const node=(tag,text)=>{const a=document.createElement(tag);if(text)a.textContent=text;return a;};
export function hangerPicker(parent,f,onChoose){
 const wall=f.dresser?.installation==='wall',sku=hangerCode(f),p=hangerProduct(sku);
 const box=node('section');box.className='mf-hangers';box.dataset.hangers=wall?'dresser':'upper';
 box.append(node('strong',wall?'Навесы подвесного комода':'Навесы верхнего шкафа'));
 const choice=node('select');choice.name='hanger';choice.setAttribute('aria-label','Навесы');
 const auto='Автоматически · '+(wall?'VOLAT INSIDE 116404':f.backMount?.kind==='groove'&&f.backMount.offset>=18?'STARK 63467':'ABS PRIME 123813');
 if(!f.hanger)choice.add(new Option('Сохранить прежнее крепление',''));
 if(!wall)choice.add(new Option(auto,'auto'));
 for(const k of wall?dresserCodes:hangerCodes){
  const v=hangerProduct(k),o=new Option(v.label+' · '+k,k);
  o.disabled=v.price==null;choice.add(o);
 }
 choice.value=f.hanger??'';
 choice.onchange=()=>onChoose(choice.value);
 box.append(choice);box.dataset.current=String(sku??'');
 const price=node('p');price.className='mf-hanger-price';
 if(p){
  const rail=p.mount==='rail';
  price.textContent=[p.label+' · '+sku,amount(hangerCost(sku))+' за шкаф',
    rail?'Комплект '+amount(p.price)+' + две шины 123728 по '+amount(hangerProduct('123728').price):p.mount==='included'?'Планки входят в комплект':'Две штуки',
    sku==='63467'?'Боковины под евровинты, два окна 16 × 40 мм в ХДФ. Начало паза от 18 мм.':
    sku==='66754'?'Скрытый монтаж. ХДФ в пазу с отступом от 16 мм. Сверьте исполнение по схеме AKS.':
    sku==='84457'?'Только с накладной ХДФ. Подвес выступает над крышкой на 18,8 мм. Проверьте зазор сверху.':
    wall?'Выборка под корпус навеса. Проверьте ход верхней шуфляды.':''
   ].filter(Boolean).join(' · ');
  if(p.scheme){const a=node('a',' Схема AKS');a.href=p.scheme;a.target='_blank';a.rel='noopener noreferrer';price.append(a);}
 }else price.textContent='Сохранено исходное крепление. Выберите новый комплект для перерасчёта.';
 box.append(price);
 if(f.hanger==='auto'&&f.backMount?.kind==='groove'&&f.backMount.offset<18)
  box.append(node('p','Для STARK 63467 не хватает '+(18-f.backMount.offset)+' мм до паза. Сохранён отступ '+f.backMount.offset+' мм. Выберите STARK, чтобы установить 18 мм.'));
 for(const [name,keys] of wall?[['Для подвесных тумб',dresserCodes]]:[['Основные навесы',hangerCodes.slice(0,10)],['Дополнительные крепления',hangerCodes.slice(10)]]){
  const group=node('details');group.open=keys.includes(sku)||!sku&&keys[0]==='123813';
  group.append(node('summary',name));const list=node('div');
  for(const k of keys){
   const v=hangerProduct(k),b=node('button');b.type='button';b.dataset.hanger=k;
   b.setAttribute('aria-pressed',String(k===sku));if(v.price==null){b.dataset.unavailable='true';b.disabled=true;}
   if(v.photo){const img=node('img');img.src='/account/planner/'+v.photo;img.alt='';img.loading='lazy';b.append(img);}
   b.append(node('span',v.label+' · '+k));if(v.price!=null)b.onclick=()=>onChoose(k);list.append(b);
  }
  group.append(list);box.append(group);
 }
 if(wall)box.append(node('small','VOLAT 106040 пока недоступен. Не подтверждены артикул и цена AKS.'));
 parent.append(box);
 return box;
}
