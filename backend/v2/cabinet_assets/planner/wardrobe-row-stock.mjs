// Dimensions are factory sheet coordinates. Only an explicit user choice
// can reduce the available format. Never increase a catalogue dimension.
export function rowStock(material,axis='length',cross=0,thickness=null,sheet=null){
 if(thickness&&material?.thickness&&Number(material.thickness)!==thickness)
  throw Error('Для этой детали нужна плита '+thickness+' мм. Проверьте декор и толщину.');
 if(sheet&&(![sheet.length,sheet.width,sheet.trim].every(Number.isInteger)||
    sheet.length>12000||sheet.width>12000||sheet.trim<10||sheet.trim>1000||
    Math.min(sheet.length,sheet.width)<=2*sheet.trim))
  throw Error('Проверьте размеры листа и обрезку от 10 до 1000 мм с каждой стороны.');
 const trim=sheet?.trim??10;
 const dimension=key=>{
  const value=Number(material?.[key]);
  return value>0&&Number.isFinite(value)?Math.min(value,sheet?.[key]??value):sheet?.[key]??null;
 };
 const length=dimension('length'),width=dimension('width'),across=axis==='width';
 const along=across?width:length,other=across?length:width;
 if(across&&!along)throw Error('Для поперечной текстуры укажите материал с шириной листа или задайте доступный лист.');
 if(other&&cross>other-2*trim)throw Error('Поперечный размер '+cross+' мм не помещается на лист после обрезки по '+trim+' мм.');
 const limit=along?Math.min(2780,Math.floor(along)-2*trim):2780;
 if(limit<100)throw Error('После обрезки длина заготовки меньше 100 мм.');
 return {length,width,trim,across,known:!!length&&!!width,limit,cross};
}

// Find other minimum-piece layouts at actual post boundaries. A bounded list
// per suffix prevents a long wall of narrow cabinets from creating 2^n cases.
export function seamOptions(plan){
 const {segments,links,limit}=plan;
 const n=segments.length,choices=Array.from({length:n+1},()=>[]);
 choices[n].push({lengths:[],breaks:[],score:0});
 for(let i=n-1;i>=0;i--){
  const start=segments[i].lo-(links[i-1]?segments[i].left:0);
  for(let j=i;j<n;j++){
   if(j>i&&!links[j-1])break;
   const length=Math.round((segments[j].hi+(links[j]?segments[j].right:0)-start)*1000)/1000;
   if(length>limit+.001)break;
   for(const rest of choices[j+1])choices[i].push({
    lengths:[length,...rest.lengths],breaks:[...(j<n-1?[segments[j].id]:[]),...rest.breaks],
    score:length*length+rest.score
   });
  }
  choices[i].sort((a,b)=>a.lengths.length-b.lengths.length||a.score-b.score);
  const count=choices[i][0]?.lengths.length;
  choices[i]=choices[i].filter(p=>p.lengths.length===count).slice(0,5);
 }
 const current=plan.pieces.slice(0,-1).map(p=>p.ids.at(-1)).join('/');
 return choices[0].filter(p=>p.breaks.join('/')!==current).slice(0,4);
}

const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const action=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
export function stockInput(box,row,role,change){
 const sheet=row.sheets?.[role];
 const group=el('details');
 group.dataset.stockRole=role;
 group.append(el('summary',sheet?'Свой лист · '+sheet.length+' × '+sheet.width+' мм · обрезка по '+sheet.trim+' мм':'Доступный лист и обрезка'));
 group.append(el('small','Введите доступный формат до обрезки. Ограничения каталога и предел 2780 мм сохраняются. Размеры применяются ко всем участкам этой детали.'));
 const fields=el('div');fields.className='wardrobe-row-fields';group.append(fields);
 const values={};
 for(const [key,name] of [['length','Длина листа, мм'],['width','Ширина листа, мм'],['trim','Обрезка с каждой стороны, мм']]){
  const label=el('label',name),input=el('input');values[key]=input;
  Object.assign(input,{type:'number',step:1,min:key==='trim'?10:1,max:key==='trim'?1000:12000,value:sheet?.[key]??(key==='trim'?10:'')});
  input.setAttribute('aria-label',name);label.append(input);fields.append(label);
 }
 const hint=el('small');hint.setAttribute('role','status');
 group.append(action('Применить формат',()=>{
  const next=Object.fromEntries(Object.entries(values).map(([k,input])=>[k,input.valueAsNumber]));
  try{rowStock(null,'length',0,null,next);}catch(e){hint.textContent=e.message;return;}
  change(()=>{(row.sheets??={})[role]=next;});
 }),hint);
 if(sheet)group.append(action('Вернуть формат каталога',()=>change(()=>{delete row.sheets[role];})));
 box.append(group);
}

export function stockResult(box,plan,commit){
 const stocks=plan.segments.flatMap(s=>s.stock?[s.stock]:(s.faces??[]).map(f=>f.stock).filter(Boolean));
 const unique=new Set();
 for(const s of stocks){
  const line=(s.known?'Лист '+s.length+' × '+s.width+' мм':'Не все размеры листа известны. Уточните формат перед раскроем.')+
   ' · '+(s.across?'поперёк текстуры':'вдоль текстуры')+' · обрезка по '+s.trim+' мм · длина до '+s.limit+' мм';
  if(unique.has(line))continue;
  const note=el('small',line);if(!s.known)note.className='toe-warning';
  box.append(note);unique.add(line);
 }
 const options=seamOptions(plan);
 if(!options.length)return;
 const list=el('div');list.className='toe-modes';list.dataset.seamChoices='';
 list.append(el('small','Другие варианты по стойкам, мм'));
 for(const {lengths,breaks} of options)list.append(action(lengths.join(' + '),()=>commit(breaks)));
 box.append(list);
}
