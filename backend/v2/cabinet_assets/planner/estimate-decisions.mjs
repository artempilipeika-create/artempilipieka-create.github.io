export const reasons={price:'Отсутствует цена',edge:'Проверка кромления',drill:'Проверка присадки',cut:'Уточнение раскроя',other:'Конструкция и количество'};

export function reviewGroups(quote,{unresolvedOnly=false}={}){
  const groups=new Map();
  for(const section of Object.values(quote.groups))for(const row of section.rows){
    if(row.amount!=null&&(unresolvedOnly||!row.review))continue;
    const kind=row.review?.kind??'other';
    if(!groups.has(kind))groups.set(kind,[]);
    groups.get(kind).push(row);
  }
  return groups;
}

export function readMoney(value){
  const text=String(value).trim().replace(',','.');
  if(!/^\d+(?:\.\d{1,2})?$/.test(text))return null;
  const cents=Math.round(Number(text)*100);
  return cents>0&&cents<=999999999?cents:null;
}

export function updateDecisions(previous,rows,action,value,currency){
  const next={...previous};
  const amountCents=action==='included'?0:readMoney(value);
  if(!rows.length)throw Error('Отметьте позиции для изменения.');
  if(action==='amount'&&amountCents===null)throw Error('Введите положительную сумму с точностью до копейки.');
  for(const {review} of rows){
    if(!review?.editable)throw Error('Сначала проверьте конструкцию.');
    if(action==='reset')delete next[review.id];
    else next[review.id]={currency,amountCents,included:action==='included'};
  }
  return next;
}

export function budgetResult(before,after,budget,minimum){
  const price=quote=>quote.project_prices?.with_hardware==null?null:Math.round(quote.project_prices.with_hardware*100);
  const initial=price(before),total=price(after);
  const base=Number.isFinite(after.base)?Math.round(after.base*100):null;
  const complete=Boolean(before.complete&&after.complete&&before.currency===after.currency&&
    Number.isSafeInteger(initial)&&Number.isSafeInteger(total)&&total>0&&Number.isSafeInteger(base)&&base>=0);
  const missing=quote=>Object.values(quote.groups).flatMap(group=>group.rows.filter(row=>row.amount==null)
    .map(row=>row.review?.id??JSON.stringify([row.key,row.name,row.qty,row.reason]))).sort();
  const comparable=complete||initial!=null&&total!=null&&before.currency===after.currency&&
    JSON.stringify(missing(before))===JSON.stringify(missing(after));
  const saving=comparable?initial-total:null;
  // Compare integer cents and hundredths of a percent before rounding the displayed margin.
  const margin=complete?100*(total-base)/total:null;
  const profitable=complete&&(total-base)*10000>=total*minimum;
  return {total,saving,complete,margin,profitable,eligible:profitable&&saving>0&&total<=budget};
}

// Single-change prices only rank combinations. Reprice the selected set on the server.
export function suggestedChanges(entries,shortfall){
  if(shortfall<=0)return [];
  let sets=[{rows:[],saving:0}];
  for(const entry of entries){
    const {saving,profitable}=entry.result;
    if(!profitable||!(saving>0))continue;
    const compatible=sets.filter(set=>set.rows.every(row=>row.choice.kind!==entry.choice.kind));
    sets=sets.concat(compatible.map(set=>({rows:[...set.rows,entry],saving:set.saving+saving})));
  }
  const within=sets.filter(set=>set.saving>=shortfall);
  if(within.length)return within.sort((a,b)=>a.rows.length-b.rows.length||a.saving-b.saving)[0].rows;
  return sets.sort((a,b)=>b.saving-a.saving)[0].rows;
}
