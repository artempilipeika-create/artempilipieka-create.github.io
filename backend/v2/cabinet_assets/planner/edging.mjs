export const edgingModes=Object.freeze({
 economy:'Эконом',standard:'Средний',premium:'Премиум',
});
export const edgingAdhesives=Object.freeze({
 eva:'Обычный термоклей (EVA)',pur:'PUR',
});
export const standardEdging=Object.freeze({mode:'standard',adhesive:'eva'});
export const edgeSideNames=Object.freeze(['Перед','Зад','Лево','Право']);

export function checkEdging(edging){
 if(edging&&(!Object.hasOwn(edgingModes,edging.mode)||!Object.hasOwn(edgingAdhesives,edging.adhesive)))
  throw Error('Выберите режим кромления и тип клея.');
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
 const value=()=>({mode:mode.value,adhesive:adhesive.value});
 section.addEventListener('change',()=>onChange(value()));
 parent.append(section);
 return value;
}
