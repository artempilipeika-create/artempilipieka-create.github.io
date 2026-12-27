import {ORIGINS,wallLength} from './room-plan.mjs';

const gaps=[['left','Слева'],['right','Справа'],['top','Сверху'],['bottom','Снизу'],['rear','Сзади']];
const modes=[['upright','Вертикально'],['lift','Лёжа с подъёмом'],['sections','Отдельными корпусами'],['in_place','Внутри ниши']];
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const spread=values=>Math.max(...values)-Math.min(...values);
const reverse=wall=>wall==='c'||wall==='d';

export function newNiche(room,wall){
  return {offset_mm:0,widths_mm:Array(3).fill(wallLength(room,wall)),heights_mm:Array(3).fill(room.height),
    lean_side:'right',assembly:'upright',gaps:Object.fromEntries(gaps.map(([key])=>[key,0]))};
}

export function nicheError(room,wall,n){
  const span=wallLength(room,wall);
  if(!integer(n.offset_mm,0,span)||n.widths_mm?.length!==3||n.heights_mm?.length!==3||
      !n.widths_mm.every(v=>integer(v,1,span-n.offset_mm))||!n.heights_mm.every(v=>integer(v,1,room.height)))
    return 'Укажите отступ и шесть размеров ниши в пределах помещения.';
  if(!['left','right'].includes(n.lean_side)||!modes.some(([id])=>n.assembly===id))return 'Выберите сторону перепада и способ сборки.';
  if(gaps.some(([id])=>!integer(n.gaps?.[id],0,1000)))return 'Зазоры указываются от 0 до 1000 мм.';
  if(n.gaps.left+n.gaps.right>=Math.min(...n.widths_mm)||n.gaps.bottom+n.gaps.top>=Math.min(...n.heights_mm))
    return 'Монтажные зазоры превышают размер ниши.';
  return '';
}

// Widths run from floor to ceiling. Heights and the moving side are read
// looking at the wall. The offset always uses the existing floor plan origin.
export function nicheEnvelope(n){
  const w=Math.min(...n.widths_mm),h=Math.min(...n.heights_mm),W=Math.max(...n.widths_mm),H=Math.max(...n.heights_mm);
  const dw=spread(n.widths_mm),dh=spread(n.heights_mm),g=n.gaps;
  const start=n.lean_side==='left'?dw:0;
  const left=start+g.left,right=start+w-g.right,top=h-g.top,bottom=g.bottom;
  const cut=g[n.lean_side];
  return {W,H,dw,dh,left,right,top,bottom,width:right-left,height:top-bottom,
    trim:{blank:cut+dw,finished:cut,allowance:dw},rear:g.rear};
}

export function nicheOutline(n){
  const e=nicheEnvelope(n),left=n.widths_mm.map(w=>n.lean_side==='left'?e.W-w:0);
  const right=n.widths_mm.map((w,i)=>w+left[i]),[a,b,c]=n.heights_mm;
  return [[left[0],0],[left[1],a/2],[left[2],a],[(left[2]+right[2])/2,b],[right[2],c],
    [right[1],c/2],[right[0],0],[left[0],0]];
}

// Input can have a measured bow at mid-height. Keep it when changing the slope.
export function setSlope(values,delta){
  const bow=values[1]-Math.floor((values[0]+values[2])/2);
  values[2]=values[0]-delta;values[1]=Math.floor((values[0]+values[2])/2)+bow;
}

export function nicheWallPoint(n,wall,x){
  return n.offset_mm+(reverse(wall)?Math.max(...n.widths_mm)-x:x);
}

export function nichePlacement(room,wall,box){
  const row=room.measurements?.walls.find(w=>w.wall===wall),n=row?.niche;
  if(!n||nicheError(room,wall,n))return null;
  const horizontal=['a','c'].includes(wall),s=wallLength(room,wall)/2;
  const a=s+(horizontal?box.minX:box.minZ),b=s+(horizontal?box.maxX:box.maxZ);
  const rear={a:room.depth/2+box.minZ,b:room.width/2-box.maxX,c:room.depth/2-box.maxZ,d:room.width/2+box.minX}[wall];
  const e=nicheEnvelope(n);
  if(a>=n.offset_mm+e.W||b<=n.offset_mm||rear>Math.max(150,e.rear+50))return null;
  const L=reverse(wall)?n.offset_mm+e.W-b:a-n.offset_mm,R=L+b-a;
  const lift=Math.ceil(Math.hypot(box.maxY-box.minY,horizontal?box.maxZ-box.minZ:box.maxX-box.minX));
  const residual={left:L-e.left,right:e.right-R,top:e.top-box.maxY,bottom:box.minY-e.bottom,rear:rear-e.rear};
  const problems=gaps.filter(([id])=>residual[id]<-.001).map(([id,label])=>label.toLowerCase()+' '+(-residual[id])+' мм');
  if(n.assembly==='lift'&&lift>e.height)problems.push('для подъёма нужно '+lift+' мм, доступно '+e.height+' мм');
  return {residual,problems,lift,assembly:n.assembly};
}

function node(tag,text){const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;}
function action(label,run){return Object.assign(node('button',label),{type:'button',onclick:run});}
function field(parent,text,attributes,change){
  const label=node('label',text),input=Object.assign(node('input'),attributes);
  input.oninput=()=>change(input.valueAsNumber);label.append(input);parent.append(label);return input;
}
function select(parent,text,entries,current,change){
  const label=node('label',text),input=node('select');
  for(const [id,title] of entries)input.add(new Option(title,id,false,id===current));
  input.onchange=()=>change(input.value);label.append(input);parent.append(label);
}
function grid(parent){const group=node('div');group.className='room-feature-grid';parent.append(group);return group;}
function sketch(n,e){
  const scale=Math.min(265/e.W,153/e.H),start=(390-e.W*scale)/2;
  const x=v=>start+v*scale,y=v=>179-v*scale;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 390 204');svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Ниша спереди. С учётом зазоров '+e.width+' на '+e.height+' мм');
  // All plotted values have passed the same integer checks as the server.
  const path=nicheOutline(n).map(([a,b])=>x(a)+','+y(b)).join(' ');
  svg.innerHTML='<polygon points="'+path+'" stroke="#b48144" stroke-width="2.5" fill="#fbf1db"/>'+
    '<rect x="'+x(e.left)+'" y="'+y(e.top)+'" width="'+e.width*scale+'" height="'+e.height*scale+'" fill="#dbe9d8" stroke="#347254" stroke-dasharray="4 2"/>'+
    '<g fill="#244333" font-size="12" text-anchor="middle"><text x="195" y="16">'+n.widths_mm[2]+' мм</text>'+
    '<text x="195" y="196">'+n.widths_mm[0]+' мм</text><text x="195" y="105">'+n.widths_mm[1]+' мм</text>'+
    '<text x="31" y="105">'+n.heights_mm[0]+'</text><text x="359" y="105">'+n.heights_mm[2]+'</text></g>';
  return svg;
}

export function renderNiche(editor,content,room,data){
  const wall=data.wall,n=data.niche,span=wallLength(room,wall);
  const rebuild=()=>{editor.changed();editor.render();};
  if(!n){
    const add=action('Добавить нишу и перепад стены',()=>{data.niche=newNiche(room,wall);rebuild();});
    add.disabled=!integer(span,1,12000)||!integer(room.height,1,5000);
    content.append(add);return;
  }
  const card=node('fieldset');card.className='room-survey-card room-niche';content.append(card);
  card.append(node('legend','Ниша · стена '+wall.toUpperCase()),node('p','Вид со стороны фасадов. Отступ до широкой части ниши от '+ORIGINS[wall]+'.'));
  const header=grid(card),results=node('div');results.className='room-niche-result';results.setAttribute('aria-live','polite');
  const slopes=[];
  function refresh(){
    for(const sync of slopes)sync();
    const error=nicheError(room,wall,n);
    if(error){results.replaceChildren(node('p',error));return;}
    const e=nicheEnvelope(n),t=e.trim;
    results.replaceChildren(sketch(n,e),node('strong','С учётом зазоров до '+e.width+' × '+e.height+' мм'),
      node('p','Перепад ширины '+e.dw+' мм · высоты '+e.dh+' мм. Отступ от задней стены '+e.rear+' мм.'));
    if(e.dw)results.append(node('p','Фальшпланка '+(n.lean_side==='left'?'слева':'справа')+' при максимальной ширине шкафа. Заготовка '+t.blank+' мм, в узкой точке '+t.finished+' мм. Подрезать по месту до '+t.allowance+' мм.'));
  }
  function changed(){editor.changed();refresh();}
  const numeric=(host,label,value,min,max,assign)=>field(host,label,{type:'number',step:1,min,max,value:Number.isInteger(value)?value:''},v=>{assign(v);changed();});
  numeric(header,'Отступ, мм',n.offset_mm,0,span,v=>n.offset_mm=v);
  select(header,'Сторона перепада',[['left','Слева'],['right','Справа']],n.lean_side,v=>{n.lean_side=v;changed();});
  for(const [key,caption,labels,max] of [
    ['widths_mm','Перепад стены',['Ширина снизу','Посередине','Сверху'],span],
    ['heights_mm','Перепад высоты',['Высота слева','По центру','Справа'],room.height],
  ]){
    const values=n[key],group=grid(card);
    const fields=labels.map((label,i)=>numeric(group,label+', мм',values[i],1,max,v=>{
      if(i===0&&values.every(x=>x===values[0])&&integer(v,1,max)){
        for(const j of [1,2]){values[j]=v;fields[j].value=v;}
      }
      values[i]=v;
    }));
    const label=node('output');group.append(label);
    const slide=field(card,caption+', мм',{type:'range',step:1},v=>{
      setSlope(values,v);fields[1].value=values[1];fields[2].value=values[2];changed();
    });
    slopes.push(()=>{
      const ready=values.every(v=>integer(v,1,max));
      slide.disabled=!ready;
      if(!ready){label.textContent='';return;}
      const delta=values[0]-values[2],radius=Math.max(100,Math.abs(delta));
      slide.min=Math.max(-radius,values[0]-max);slide.max=Math.min(radius,values[0]-1);slide.value=delta;
      const note=key==='widths_mm'?(delta>0?'уже сверху':'шире сверху'):(delta>0?'ниже справа':'выше справа');
      label.textContent=delta?Math.abs(delta)+' мм '+note:'Без наклона';
    });
  }
  card.append(node('p','Плюс сужает нишу кверху или опускает потолок справа. Точный размер можно ввести в полях.'),node('strong','Монтажные зазоры, мм'));
  const clear=grid(card);
  for(const [id,label] of gaps)numeric(clear,label,n.gaps[id],0,1000,v=>n.gaps[id]=v);
  select(clear,'Сборка',modes,n.assembly,v=>{n.assembly=v;changed();});
  card.append(results,action('Убрать замер ниши',()=>{delete data.niche;rebuild();}));refresh();
}
