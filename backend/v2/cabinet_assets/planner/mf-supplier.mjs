export const exact=x=>String(x??'').normalize('NFKC').trim().toUpperCase();
const key=(brand,code)=>JSON.stringify([exact(brand),exact(code)]);
const storage=id=>'mf:workshop:hardware:1:'+id;
export function profile(id=globalThis.MF_FAVOURITES_OWNER){
 if(id)try{
  const v=JSON.parse(localStorage.getItem(storage(id)));
  if(v?.brands&&v.prices)return v;
 }catch{}
 return {brands:{},prices:{}};
}
export function saveProfile(id,value){
 if(!id)throw Error('Войдите в свою учётную запись.');
 try{localStorage.setItem(storage(id),JSON.stringify(value))}
 catch{throw Error('Не удалось сохранить данные в браузере. Проверьте свободное место.')}
}
export function priceFor(p,brand,sku){
 const row=p.prices[key(brand,sku)];
 if(!row)return '';
 return Number(row[0]).toLocaleString('ru',{minimumFractionDigits:2,maximumFractionDigits:4})+' '+row[1];
}
// The price belongs to a single article, never to a fragment containing that article.
export function matchSheet(catalogue,{rows,issues}){
 const index=new Map(),pending=new Map(),skipped=[...issues],prices={},accepted=[];
 for(const [brand,group,title,codes] of catalogue)for(const code of codes){
  const k=exact(code);
  if(!index.has(k))index.set(k,new Map());
  const m=index.get(k);
  if(!m.has(exact(brand)))m.set(exact(brand),{brand,singles:new Set()});
  if(codes.length===1)m.get(exact(brand)).singles.add(group+'|'+title);
 }
 for(const [sheet,n,maker,code,amount,currency] of rows){
  const m=index.get(exact(code)),hit=maker?m?.get(exact(maker)):m?.size===1?[...m.values()][0]:null;
  if(!hit||hit.brand==='Прочие'||hit.singles.size!==1){
   skipped.push([sheet,n,code+' · '+(!m?'Артикул не найден':!maker&&m.size>1?'Уточните производителя':!hit?'Другой производитель':!hit.singles.size?'Только в комплекте':'Неоднозначная позиция')]);continue;
  }
  const k=key(hit.brand,code);
  if(!pending.has(k))pending.set(k,[]);
  pending.get(k).push([sheet,n,hit.brand,code,amount,currency]);
 }
 for(const [k,list] of pending){
  if(list.length>1){for(const [sheet,n,,code] of list)skipped.push([sheet,n,code+' · Повтор артикула']);continue}
  prices[k]=list[0].slice(4);accepted.push(list[0]);
 }
 return {accepted,skipped,prices};
}
// Runner codes stay separate from the colour-specific sides in the cutting list.
export function kitSearchCodes(fit){
 const {kit}=fit;
 const codes=runnerInfo(fit).codes;
 if(!kit.fragment?.original){
  const sides=kit.hardware?.filter(p=>/^LEGRABOX pure царга/i.test(p.name)&&/^770[MCF]\d{3}2S(?:\s|$)/.test(p.article))
   .map(p=>p.article.split(/\s/)[0])??[];
  return [...new Set([...codes,...sides])];
 }
 const components=kit.hardware.flatMap(r=>[
  ...(/^Боковина (ящика|короба) AvanTech/i.test(r.name)&&r.article?[r.article]:[]),
  ...(r.also??[])
 ]);
 return [...new Set([...codes,...components])];
}
export function drawerBoardText(fit){
 const rear=fit.kit.boards?.rear,w=fit.mountWidth-rear?.deduction;
 const size=runnerInfo(fit).size;
 const back=Number.isFinite(w)&&Number.isFinite(rear?.h)?+w.toFixed(2)+' × '+rear.h+' мм':'';
 return {size,back};
}
export function runnerInfo(fit){
 const board=fit.kit.boards?.bottom;
 const codes=[...new Set((fit.kit.hardware||[]).filter(r=>r.article&&/^(направляющ|система ящиков|ящик )/i.test(r.name)).map(r=>r.article))];
 const size=board&&Number.isFinite(fit.mountWidth-board.deduction)&&Number.isFinite(board.d)?+(fit.mountWidth-board.deduction).toFixed(2)+' × '+board.d+' мм':'';
 return {size,codes:fit.kit.pilots?[fit.kit.hardware[0].article.split(/\s/)[0]]:codes};
}
