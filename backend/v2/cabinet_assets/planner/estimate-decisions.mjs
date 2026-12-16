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

// Inspection only. Never upload the workshop file, change a rate or enable export here.
export function compareBazis(quote,report){
  const parts=quote.bazisParts,panels=report?.panels;
  if(report?.schema!==1||!Array.isArray(panels)||!panels.length||panels.length>3500||!parts?.length)
    throw Error('Выберите карту присадки .mf-drilling.json из БАЗИС.');
  const byId=new Map(),marks=new Set(),holes=new Map(),priced=new Map(),issues=[];
  const dimension=a=>[...a.slice(0,2).sort((a,b)=>a-b),a[2]];
  const norm=s=>String(s??'').toUpperCase().replace(/\s+/gu,'');
  const tapes=list=>JSON.stringify(list.map(t=>[t.side,Math.round(t.thickness*100),t.clip]).sort());
  const add=(m,key,count)=>m.set(key,(m.get(key)??0)+count);
  // The seam price includes two pockets per tie, independent of hinge drilling.
  const ties=(quote.groups.hardware?.rows??[]).filter(r=>r.article==='13267')
    .reduce((n,r)=>n+(r.qty??0),0);
  const euro={estimate:2*ties,actual:0};
  let edgeChecks=0,matched=0,pilots=0,materials=0;
  for(const p of panels){
    if(!p?.mark||marks.has(p.mark)||!Array.isArray(p.size)||p.size.length!==3||
       !p.size.every(n=>Number.isFinite(n)&&n>0)||!Array.isArray(p.holes)||p.holes.length>2500||
       typeof p.material!=='string'||(p.item!=null&&typeof p.item!=='string'))
      throw Error('Некорректная или повторная позиция в карте БАЗИС.');
    marks.add(p.mark);
    if(!p.item||byId.has(p.item)){issues.push(p.mark+' · нет уникальной привязки к детали');continue;}
    byId.set(p.item,p);
  }
  for(const part of parts){
    const p=byId.get(part.id);
    if(!p){issues.push('Нет в карте · '+part.name);continue;}
    byId.delete(part.id);matched++;
    const label=p.mark+' · '+part.name+' · ';
    if(part.preview){issues.push(label+'специальный фасад требует карты обработки');continue;}
    const size=dimension(part.size);
    if(dimension(p.size).some((n,i)=>Math.abs(n-size[i])>.1))
      issues.push(label+'размеры в смете '+part.size.join(' × ')+', в БАЗИС '+p.size.join(' × ')+' мм');
    const actual=p.material.split(/[\r\n]/u).map(norm);
    const code=norm(part.article),name=norm(part.material);
    if(code&&actual.includes(code)||name&&actual.includes(name)||
       name==='СТЕКЛО'&&actual.some(v=>v.startsWith('СТЕКЛО')))materials++;
    else issues.push(label+'сверить материал · '+(part.article||part.material||'без артикула')+' / '+(p.material||'не указан'));
    if(part.edges&&Array.isArray(p.edges)){
      edgeChecks++;
      if(tapes(p.edges)!==tapes(part.edges))issues.push(label+'различаются стороны, толщина или вычет кромки');
    }
    for(const hole of p.holes){
      if(!Number.isFinite(hole?.diameter)||hole.diameter<=0)throw Error('Проверьте диаметры отверстий в карте.');
      if(hole.diameter===.1){pilots++;continue;}
      if(part.id.includes(':counter:')&&hole.diameter===35){
        if(Math.abs(hole.depth-20)<=.1)euro.actual++;
        else issues.push(label+'для стяжки Ø35 нужна глубина 20 мм. Проверьте карту.');
        continue;
      }
      add(holes,hole.diameter,1);
    }
  }
  for(const p of byId.values())issues.push(p.mark+' · нет в смете · '+p.name);
  if(!matched)throw Error('Нет общих деталей. Выберите карту из выгрузки именно этого проекта.');
  let frame=0;
  for(const row of quote.groups.work.rows){
    const match=/^drill:(z1:)?([\d.]+):/.exec(row.key);
    if(!match)continue;
    if(match[1])frame+=row.qty;else add(priced,Number(match[2]),row.qty);
  }
  const drills=[...new Set([...holes.keys(),...priced.keys()])].sort((a,b)=>a-b)
    .map(d=>({d,estimate:priced.get(d)??0,actual:holes.get(d)??0}));
  return {matched,materials,planned:parts.length,actual:panels.length,edgeChecks,issues,drills,pilots,frame,euro};
}
