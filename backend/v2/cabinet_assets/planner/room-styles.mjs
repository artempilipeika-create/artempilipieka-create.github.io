// The picker is shared by the editor and the album. No catalogue or part values.
export const ROOM_STYLES=Object.freeze({
  project:{name:'Как в проекте',description:'Исходные стены, пол и отделка'},
  modern:{name:'Современный',wall:'#839988',floor:'#eedac0',description:'Шалфей, тёплый дуб и орех'},
  japandi:{name:'Джапанди',wall:'#dac6a8',floor:'#fff4e0',description:'Песочная штукатурка, светлый дуб и лён'},
  loft:{name:'Лофт',wall:'#a66e54',floor:'#827773',description:'Кирпич, тёмное дерево и металл'},
  lux:{name:'Премиальный',wall:'#22443f',floor:'#a48775',description:'Изумрудный мрамор, бархат и латунь'},
  scandi:{name:'Скандинавский',wall:'#edf2f2',floor:'#fffef7',description:'Белые стены, светлое дерево и голубой текстиль'},
  classic:{name:'Неоклассика',wall:'#afc4c6',floor:'#f1ca97',description:'Серо-голубые стены, молдинги и медовый паркет'},
  minimal:{name:'Минимализм',wall:'#efe7da',floor:'#cbc5bd',description:'Тёплый белый, микроцемент и графит'}
});

export function roomStylePicker(host,choose,compact=false){
  const wrap=document.createElement('section');
  wrap.className='mf-room-styles';
  const heading=document.createElement(compact?'button':'div');
  heading.className='mf-room-caption';
  const label=document.createElement('strong'),value=document.createElement('span');
  label.textContent='Стиль комнаты';
  heading.append(label,value);
  const cards=document.createElement('div'),tip=document.createElement('small');
  cards.className='mf-room-samples';
  cards.setAttribute('role','group');
  cards.setAttribute('aria-label','Стиль комнаты');
  const buttons=[];
  for(const [key,option] of Object.entries(ROOM_STYLES)){
    const b=document.createElement('button'),text=document.createElement('span');
    b.type='button';b.dataset.roomStyle=key;b.title=option.description;
    if(key==='project'){
      const icon=document.createElement('span');icon.className='mf-room-original';
      icon.setAttribute('aria-hidden','true');b.append(icon);
    }else{
      const img=document.createElement('img');
      img.src='/account/planner/render-rooms/style-'+key+'.webp';
      img.alt='';img.decoding='async';img.loading='lazy';b.append(img);
    }
    text.textContent=option.name;b.append(text);
    b.onclick=()=>choose(key);
    cards.append(b);buttons.push(b);
  }
  tip.textContent=compact?'Примерка меняет вид комнаты до закрытия проекта. Отделка проекта сохраняется.':
    'В 3D меняется отделка. На карточках показаны примеры. Для обстановки и декора выберите «Живой интерьер».';
  const content=document.createElement('div');
  content.append(cards,tip);
  if(compact){
    heading.type='button';
    content.id='room-style-options';
    content.hidden=true;
    heading.setAttribute('aria-controls',content.id);
    heading.setAttribute('aria-expanded','false');
    heading.onclick=()=>{
      content.hidden=!content.hidden;
      heading.setAttribute('aria-expanded',String(!content.hidden));
    };
  }
  wrap.append(heading,content);host.append(wrap);
  return (key='project',disabled=false)=>{
    for(const button of buttons){
      button.disabled=disabled;
      button.setAttribute('aria-pressed',String(button.dataset.roomStyle===key));
    }
    value.textContent=compact?ROOM_STYLES[key].name:ROOM_STYLES[key].description;
  };
}
