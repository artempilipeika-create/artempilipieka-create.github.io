import {rts,rtsColors} from './modus-opening.mjs';
function select(name,title,choices,current){
 return '<label>'+title+'<select name="'+name+'">'+Object.entries(choices).map(([v,label])=>
  '<option value="'+v+'"'+(v===current?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
}
export function trimFields(recipe){
 return '<details'+(recipe.returns?' open':'')+'><summary>Отбойники проёма · ЛДСП 18 мм</summary>'+
 '<small>Укажите размеры до установки планок. Верх и низ идут на всю ширину, боковые встают между ними.</small>'+
 '<div class="ms-fields">'+Object.entries({left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу'}).map(([k,label])=>
 select('trim-'+k,label,{none:'Без планки',strip:'Прямая 100 × 18 · −18 мм',angle:'Угол 100 × 100 · −100 мм'},recipe.returns?.[k])).join('')+'</div></details>';
}
export function pullFields(r,i,standalone){
 const p=r.pulls?.[i];
 const input=(k,name)=>'<label>'+name+'<input type="number" step="1" min="1" name="rts-'+k+'" value="'+(Number.isInteger(p[k])?p[k]:'')+'"></label>';
 return '<h3>Ручка створки '+(i+1)+'</h3><div class="ms-fields">'+
 select('rts-sku','Накладная ручка',{none:'Без накладной ручки',...Object.fromEntries(Object.entries(rts).filter(([,a])=>!a.special).map(([sku,a])=>[sku,sku+' · '+a.label]))},p?.sku)+
 (p?select('rts-color','Отделка',Object.fromEntries(rts[p.sku].colors.map(c=>[c,c+' · '+rtsColors[c]])),p.color)+
 select('rts-side','Сторона',{left:'Слева',right:'Справа'},p.side)+input('offset','От края до центра, мм')+
 input('height',standalone?'Центр от пола, мм':'Центр от низа проёма, мм'):'')+'</div>'+
 '<small>'+(p?rts[p.sku].fix+' · без сверления. ':'')+'RTS 03 и 04 — «Собрать мебель» → «Перегородки и гардеробные» (TS / TSL).</small>';
}
export function openingChange(r,i,t){
 if(t.name.startsWith('trim-')){
   r.returns??={};const side=t.name.slice(5);
   if(t.value==='none')delete r.returns[side];else r.returns[side]=t.value;
   if(!Object.keys(r.returns).length)delete r.returns;
 }else if(t.name==='rts-sku'){
   r.pulls??=r.leaves.map(()=>null);
   const p=r.pulls[i];
   r.pulls[i]=t.value==='none'?null:{side:i?'right':'left',height:1000,offset:110,...p,sku:t.value,
    color:rts[t.value].colors.includes(p?.color)?p.color:'A26'};
   if(!r.pulls.some(Boolean))delete r.pulls;
 }else if(t.name.startsWith('rts-'))r.pulls[i][t.name.slice(4)]=t.value;
 else return false;
 return true;
}
