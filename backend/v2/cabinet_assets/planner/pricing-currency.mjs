export const estimateCurrencies=[
  ['BYN','BYN · Белорусский рубль'],
  ['USD','USD · Доллар США'],
  ['EUR','EUR · Евро'],
  ['PLN','PLN · Польский злотый'],
  ['RUB','RUB · Российский рубль'],
];

const moneyFormatter=new Intl.NumberFormat('ru-BY',{minimumFractionDigits:2,maximumFractionDigits:2});
const unitFormatter=new Intl.NumberFormat('ru-BY',{minimumFractionDigits:2,maximumFractionDigits:6});
export function estimateMoney(value,currency='BYN',{signed=false}={}){
  if(value==null||value===''||!Number.isFinite(Number(value)))return '—';
  const amount=Number(value);
  return (signed&&amount>0?'+':'')+moneyFormatter.format(amount)+' '+currency;
}

export function currencyOptions(select){
  for(const [code,name] of estimateCurrencies)select.add(new Option(name,code));
}

export const purchaseUnits={pcs:'за штуку',pair:'за пару',set:'за комплект',stock:'за хлыст',sheet:'за лист',m2:'за м²',m:'за пог. м'};
export const purchasePrice=(amount,currency,unit)=>unitFormatter.format(Number(amount))+' '+currency+' '+purchaseUnits[unit];

export function purchaseAmount(value){
  const amount=value.trim().replace(',','.');
  return /^\d{1,9}(?:\.\d{1,6})?$/.test(amount)?amount:null;
}
