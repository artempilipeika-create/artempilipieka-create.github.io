export const edgingModes=Object.freeze({
 economy:'Эконом',standard:'Средний',premium:'Премиум',
});
export const edgingAdhesives=Object.freeze({
 eva:'Обычный термоклей (EVA)',pur:'PUR',
});
export const standardEdging=Object.freeze({mode:'standard',adhesive:'eva'});
export const edgeSideNames=Object.freeze(['Перед','Зад','Лево','Право']);

// A missing tier inherits the legacy profile. Never mutate shared groups.
export function rowEdging(prefs,tier){
 const override=tier==='lower'?prefs.lowerEdging:tier==='upper'?prefs.upperEdging:null;
 return structuredClone(override??prefs.edging);
}

export function checkEdging(edging){
 if(edging&&(!Object.hasOwn(edgingModes,edging.mode)||!Object.hasOwn(edgingAdhesives,edging.adhesive)))
  throw Error('Выберите режим кромления и тип клея.');
}

export const bandNames={side:'Боковины',base:'Дно и крыша',partition:'Перегородки',rail:'Царги и рёбра',shelf:'Полки',drawer:'Стенки шуфляд',bottom:'Дно шуфляд из ЛДСП',back:'Задняя стенка из ЛДСП',front:'Фасады из ЛДСП',trim:'Доборы и фальшпланки'};
export function bandRule(s,key,axis){
 const groups=s.edging?.groups;if(!groups||key==='plinth'||key.startsWith('corner-strip-edge-'))return;
 const k=key.replace(/^mezz-/,'');
 const group=axis==='front'?'front':k.startsWith('drawer-')?k.endsWith('-bottom')?'bottom':'drawer':
  k.startsWith('shelf-')?'shelf':k.startsWith('trim-')?'trim':k.startsWith('rail-')||k.includes('brace')?'rail':
  k.startsWith('back')?'back':k.includes('divider')?'partition':axis==='side'?'side':'base';
 return groups[group];
}
export function carcassEdgingCode(s,key,axis,code){
 const mode=s.edging?.mode;
 if(!mode)return code;
 if(mode==='premium')return '1111';
 if(key.startsWith('shelf-')&&mode==='standard')return '1111';
 if(mode==='standard')return code;
 if(key==='rear-brace'||key.startsWith('rail-rear')||key.startsWith('corner-strip-edge-body'))return '0000';
 if(/^drawer-\d+-\d+-side-/.test(key))return '0001';
 if(/^drawer-\d+-\d+-(front|rear)$/.test(key))return '0100';
 if(/^drawer-\d+-\d+-bottom$/.test(key))return '0000';
 if(key==='top'&&(s.desk||s.top==='overlay'))return '1111';
 if(axis==='side'||key.startsWith('shelf-'))return '1000';
 return code;
}

export function edgeCaption(board,thickness){
 if(!board?.auto_edges||!thickness)return '';
 const tape=board.auto_edges[Number(thickness)];
 return tape?'Кромка автоматически · '+tape.name+(tape.article?' · арт. '+tape.article:'')+' · '+tape.width+' × '+tape.thickness+' мм':
  'Кромка '+thickness+' мм · точного совпадения нет. Сохраним толщину, декор нужно согласовать.';
}

export function edgingControls(parent,initial,onChange=()=>{}){
 const section=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='Кромление';section.className='edging-settings';section.append(summary);
 const makeSelect=(title,choices,key)=>{
  const label=document.createElement('label'),select=document.createElement('select');
  label.textContent=title;select.setAttribute('aria-label',title);
  for(const [id,name] of Object.entries(choices))select.add(new Option(name,id));
  select.value=(initial??standardEdging)[key];label.append(select);section.append(label);
  return select;
 };
 const mode=makeSelect('Режим кромления',edgingModes,'mode');
 const adhesive=makeSelect('Клей для кромки',edgingAdhesives,'adhesive');
 const box=document.createElement('details'),head=document.createElement('summary');
 head.textContent='Своя схема по группам деталей';box.append(head);
 const note=document.createElement('small');note.textContent='Торцы указаны по детали. Съёмные полки, фасады и обязательные торцы у пазов сохраняют защиту. Толщина действует на выбранные торцы группы.';box.append(note);
 const rows=[];
 for(const [key,title] of Object.entries(bandNames)){
  const value=initial?.groups?.[key],row=document.createElement('fieldset'),caption=document.createElement('legend'),on=document.createElement('input');
  on.type='checkbox';on.checked=!!value;on.setAttribute('aria-label','Своя схема · '+title);
  caption.append(on,' '+title);row.append(caption);row.className='rule-band';
  const face=key==='front',bits=edgeSideNames.map((text,i)=>{
   const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=face||(value?.edges??'1111')[i]==='1';
   c.disabled=face;l.append(c,' '+text);row.append(l);return c;
  });
  const size=document.createElement('select');size.setAttribute('aria-label','Толщина ПВХ · '+title);
  for(const t of face?[1,2]:[.4,.8,1,2,3])size.add(new Option(String(t).replace('.',',')+' мм',t));
  size.value=value?.thickness??1;row.append(size);box.append(row);
  on.onchange=()=>{row.disabled=!on.checked;};on.onchange();
  rows.push(()=>on.checked?[key,{edges:bits.map(v=>+v.checked).join(''),thickness:Number(size.value)}]:null);
 }
 section.append(box);
 const value=()=>{
  const groups=Object.fromEntries(rows.map(read=>read()).filter(Boolean));
  return {mode:mode.value,adhesive:adhesive.value,...(Object.keys(groups).length?{groups}:{})};
 };
 section.addEventListener('change',()=>onChange(value()));
 parent.append(section);
 return value;
}
