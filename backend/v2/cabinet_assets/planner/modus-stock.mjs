// Stock and premachined lengths from the Modus MZ and MF technical catalogues.
// Integer micrometres avoid a fit being accepted after decimal round-off.
const stocks={
 'MZ 13-01':2850,'MZS 01':3000,'MZS 02':3000,
 'MF 10':5500,'MF 11':3150,'MF 12':5500,'MF 20':5500,'MF 21':2850,'MF 22':5500,'MF 25':2850,
 'MF 30':5500,'MF 31':2850,'MF 32':5500,'MF 33':2850,'MF 34':5500,'MF 35':2850,
 'MF 50':6000,'MF 51':3000,'MF 52':2650,'MF 70':5500,'MF 71':3150,'MF 72':3150
};
export const stockLength=sku=>stocks[sku]??6000;
const um=v=>Math.round(v*1000),mm=v=>v/1000;
const code=p=>p.sku+' · '+p.finish;

export function stockPlan(parts,{kerf=4.4,trim=10,remnants=[]}={}){
 if(![kerf,trim].every(Number.isFinite)||kerf<0||kerf>20||trim<0||trim>100)
  throw Error('Проверьте ширину пропила и торцовку хлыста.');
 const bins=[],K=um(kerf),T=um(trim);
 function bar(p,length,used=false){
  if(!Number.isFinite(length)||length<=0||length>stockLength(p.sku))
   throw Error('Недопустимый остаток '+code(p));
  return {key:code(p),sku:p.sku,finish:p.finish,stock:length,used,free:um(length)-2*T,pieces:[]};
 }
 for(const p of remnants)bins.push(bar(p,p.length,true));
 // Best-fit decreasing, using compatible offcuts before opening another bar.
 for(const p of [...parts].sort((a,b)=>b.length-a.length)){
  const L=um(p.length),locked=p.center!=null||p.sku==='MF 52',stock=stockLength(p.sku);
  if(!Number.isFinite(p.length)||L<=0||L>um(stock)-2*T)throw Error('Профиль '+code(p)+' не помещается на хлыст.');
  if(locked){
   const b=bar(p,stock),start=um(stock/2-(p.center??p.length/2)),end=um(stock)-start-L;
   if(Math.min(start,end)<T)throw Error(p.sku+' · сместите хват или уменьшите торцовку.');
   b.pieces.push(p);b.reserved=true;b.free=0;
   // These ends lack a grip or factory slots. They cannot replace a new upright.
   b.ends=[start,end].map(n=>mm(Math.max(0,n-T-K)));
   b.trimAt=[mm(start),mm(end)];
   bins.push(b);continue;
  }
  let best;
  for(const b of bins){
   if(b.key!==code(p)||b.reserved||b.free<L+K)continue;
   if(!best||b.used&&!best.used||b.used===best.used&&b.free<best.free)best=b;
  }
  if(!best){
   if(L+K>um(stock)-2*T)throw Error(p.sku+' · недостаточно места с учётом пропила.');
   bins.push(best=bar(p,stock));
  }
  best.pieces.push(p);best.free-=L+K;
 }
 return bins.filter(b=>b.pieces.length).map(({free,...b})=>({...b,left:mm(free)}));
}
