// Narrow commands can be recognised without a network request. Ambiguous changes
// are resolved in the review form, never by running transcribed text as code.
const numbers=new Map();
for(const [start,step,words] of [
 [1,1,'один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'],
 [20,10,'двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'],
 [100,100,'сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот']
])words.split(' ').forEach((word,index)=>numbers.set(word,start+step*index));
numbers.set('одна',1);numbers.set('две',2);
function spokenNumbers(text){
 const parts=text.match(/[а-я]+|\d+(?:[.,]\d+)?|[^а-я\d]+/gu)??[];
 let result='',sum=0,value=0;
 function flush(){
  if(sum+value)result+=String(sum+value);
  sum=value=0;
 }
 for(const word of parts){
  if(numbers.has(word))value+=numbers.get(word);
  else if(/^тысяч[аиу]?$/.test(word)){sum+=(value||1)*1000;value=0;}
  else if((sum||value)&&word.trim()==='')continue;
  else{flush();result+=word;}
 }
 flush();
 return result.replace(/(\d)\s+(\d{3})(?!\d)/g,'$1$2')
  .replace(/(\d+)\s*метр(?:а|ов)?\s+(\d{1,3})(?:\s*см)?/g,(_,m,n)=>String(+m*1000+Number(n)*(n.length===3?1:10)))
  .replace(/(\d+(?:[.,]\d+)?)\s*(миллиметр[а-я]*|сантиметр[а-я]*|метр[а-я]*|мм|см|м)(?![а-я])/g,
   (_,n,u)=>String(Number(n.replace(',','.'))*(u==='м'||u.startsWith('метр')?1000:u==='см'||u.startsWith('санти')?10:1)));
}
function size(raw){
 if(!raw)return null;
 const n=Number(raw.replace(',','.'));
 return Math.round(n<13?n*1000:n>=150&&n<1000?n*10:n);
}
function decor(text){
 const m=text.match(/(?:фасад[а-я]*|декор[а-я]*)\s*(?:(?:на|под|из|цвета?|декор)\s+)?[«"“]?([^,.;!?"»\n]+)/);
 if(!m)return '';
 const name=m[1].split(/\s+(?:ручк|слева|справа|потолок|верх|и\s+|посудомо|без\s+|мойк|холодил)/)[0].trim();
 return /^(?:все|друг|иной|новый|что-то|подешевле|дешевле|поменяй|замени)/.test(name)?'':name.slice(0,80);
}
export function localKitchenIntent(message){
 const t=spokenNumbers(message.toLowerCase().replaceAll('ё','е')).trim();
 const material=decor(t);
 const ask=message=>({action:'clarify',message});
 if(!t||/^(?:пожалуйста\s+)?(?:не |отмен|удал|закаж|отправ)/.test(t))return ask('Опишите кухню или одно изменение проекта.');
 if(/дешев|эконом|сниз[ьи]|бюджетн/.test(t))return {action:'cheaper',material};
 if(/мойк|раковин/.test(t)&&/передвин|сдвин|перенес|перестав|подвин|двиг/.test(t)){
  if(/\d/.test(t))return ask('Мойку можно поменять местами с соседней тумбой. Скажите «мойку вправо» или «мойку влево».');
  if(!/лев|прав/.test(t)||/лев/.test(t)&&/прав/.test(t))return ask('В какую сторону переместить мойку — влево или вправо?');
  return {action:/прав/.test(t)?'sink_right':'sink_left'};
 }
 if(/^(?:мойку|раковину)\s+(?:влево|вправо)/.test(t))return {action:t.includes('право')?'sink_right':'sink_left'};
 if(/(?:шуфля[дт]|шухля[дт]|ящик)/.test(t)&&/(?:добав|еще|больше|сделай 3)/.test(t)&&!t.includes('кухн'))return {action:'drawer'};
 if(!/кухн|стен[ауые]|планировк|углов[а-я]+/.test(t)){
  if(/фасад|декор/.test(t))return {action:'fronts',material};
  return ask('Например, «Прямая кухня 3000 мм» или «Добавь ещё одну шуфляду».');
 }
 if(/п[- ]?образн|остров|без мойки|без раковины|без плиты|без варочной|без духовки|газов[а-я]+ плит/.test(t))
  return ask('Для голосового черновика доступны прямая и угловая кухня с мойкой, духовкой и варочной. Другие варианты соберите вручную.');
 const pair=t.match(/(\d+(?:[.,]\d+)?)\s*(?:на|х|x|×|\*)\s*(\d+(?:[.,]\d+)?)/);
 const width=pair?.[1]??t.match(/(?:длин[а-я]*|стен[а-я]*|кухн[а-я]*)\s*(?:[аa]\s+|длиной\s+|в\s+)?[—:-]?\s*(\d+(?:[.,]\d+)?)/)?.[1];
 const depth=pair?.[2]??t.match(/(?:глубин[а-я]*|стен[а-я]*\s+[бвb])\s*[—:-]?\s*(\d+(?:[.,]\d+)?)/)?.[1];
 const height=t.match(/(?:потол(?:ок|ка|ки)|высот[а-я]*)\s*[—:-]?\s*(\d+(?:[.,]\d+)?)/)?.[1];
 const dw=t.match(/(?:посудомо[а-я]*|посудо[а-я ]*машин[а-я]*|пмм)\s*(?:на\s*)?(\d+)?/);
 let dishwasher=dw?.[1]?Number(dw[1]):null;
 if(dishwasher===45||dishwasher===60)dishwasher*=10;
 if(/(?:без|нет|не нужна) (?:посудомо|пмм)|(?:посудомо[а-я]*|пмм) (?:нет|не нужна)/.test(t))dishwasher=0;
 if(dishwasher!=null&&![0,450,600].includes(dishwasher))return ask('Уточните ширину посудомойки — 450 или 600 мм.');
 return {action:'create',shape:/углов|г[- ]?образн/.test(t)?'corner':'straight',width:size(width),depth:size(depth),height:size(height),
  fridge:/холодиль/.test(t)&&!/без холодиль/.test(t)?/справа.{0,14}холодиль|холодиль[а-я]* справа/.test(t)?'right':'left':'none',
  tower:/пенал|колонн|микроволнов|свч/.test(t)&&!/без пенал/.test(t),
  microwave:!/без (?:свч|микроволнов)/.test(t)&&/микроволнов|свч/.test(t),
  window:/окн|окошк/.test(t),dishwasher,ceiling:/до потолка|под потолок/.test(t)?true:null,
  gola:/накладн[а-я]* руч|ручк[а-я]* накладн|без (?:гола|gola)/.test(t)?false:/gola|гола|голла/.test(t)?true:null,material};
}

// A session exists only while the user is dictating, never on page load.
export function dictateKitchen(Recognition,{text,error,end}){
 const rec=new Recognition();
 rec.lang='ru-RU';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
 let active=true;
 const finish=()=>{if(active){active=false;end();}};
 rec.onresult=e=>{
  if(!active)return;
  text(Array.from(e.results,r=>r[0]?.transcript?.trim()).filter(Boolean).join(' ').slice(0,2000));
 };
 rec.onerror=e=>{
  if(!active)return;
  const messages={'not-allowed':'Разрешите доступ к микрофону или введите текст.',
   'audio-capture':'Микрофон не найден. Проверьте подключение или введите текст.',
   'no-speech':'Речь не слышна. Попробуйте ещё раз или введите текст.',
   network:'Распознавание речи недоступно. Проверьте соединение или введите текст.'};
  error(messages[e.error]??'Не удалось распознать речь. Введите команду текстом.');finish();
 };
 rec.onend=finish;
 rec.start();
 return {stop(){if(active)rec.stop();},cancel(){if(active){active=false;rec.abort();}}};
}
