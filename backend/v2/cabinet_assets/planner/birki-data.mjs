// Files from БАЗИС-Раскрой never leave the browser. Work on an independent copy.
export const urlFor = (release,part) => release.origin+'/b#'+part.token;
const clean = v => String(v??'').trim().toUpperCase().replace(/[\s._-]+/g,'').replaceAll('М','M');
const num = s => Number(String(s??'').trim().replace(',','.'));
const near = (a,b) => Math.abs(a-b)<0.06;
function code(text){
  return clean(text).match(/[A-Z]?\d{3,5}(?:ST\d{1,2}|SM|WML|PE|PO|BS|PR|SU|MX|HG)/)?.[0];
}
function edgesAgree(part,row,rotated){
  if(!['L1','W2','L2','W1'].every(s=>Object.hasOwn(row,'Кромка '+s+' толщ.')))return false;
  const [w,h]=part.dim, gauges=[0,0,0,0], marks=['','','',''];
  for(const band of part.edges){
    const pts=band.points;
    const i=[p=>near(p[1],0),p=>near(p[0],w),p=>near(p[1],h),p=>near(p[0],0)].findIndex(f=>pts.every(f));
    if(i<0||gauges[i])return false;
    gauges[i]=band.th;marks[i]=code(band.material);
  }
  const sides=['L1','W2','L2','W1'];
  // Different exports can rotate the material. Never infer the sign of a
  // rotation from the lengths alone. Require a consistent complete pattern.
  return (rotated?[1,3]:[0,2]).some(shift=>sides.every((s,j)=>{
    const i=(j+shift)%4, tag=code(row['Кромка '+s+' поз.']||row['Кромка '+s+' обозн.']);
    return near(num(row['Кромка '+s+' толщ.']),gauges[i])&&(!tag||!marks[i]||tag===marks[i]);
  }));
}
function candidates(row,parts){
  const pos=clean(row['Позиция в изделии']),w=num(row['Длина детали']),h=num(row['Ширина детали']);
  const sku=clean(row['Артикул материала']),mat=clean(row['Материал']);
  if(!pos||!(w>0&&h>0)||(!sku&&!mat))return [];
  return parts.filter(p=>{
    if(!p.pos||pos!==clean(p.pos)||!near(num(row['Толщина']),p.dim[2]))return false;
    const [raw,article]=p.raw.split(/\r\n?|\n/);
    if(sku&&article&&clean(article)!==sku)return false;
    if(!(sku&&article&&clean(article)===sku)&&!(mat&&mat===clean(raw)))return false;
    const [a,b]=p.dim;
    return (near(a,w)&&near(b,h)&&edgesAgree(p,row,false))||
           (near(a,h)&&near(b,w)&&edgesAgree(p,row,true));
  });
}
export function readTable(text,parts){
  if(text.includes('\0'))throw Error('Для таблицы .bir выберите кодировку UTF-8.');
  const lines=text.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r\n|\n|\r/);
  const fields=lines.shift().split('\t');
  const required=['Примечание','Позиция в изделии','N п/п','Длина детали','Ширина детали','Толщина'];
  if(required.some(k=>fields.filter(v=>v===k).length!==1))throw Error('Проверьте таблицу БАЗИС. Нужны позиция в изделии, N п/п, размеры, толщина и поле «Примечание».');
  if(!lines.length||lines.length>5000)throw Error('Нужна таблица от 1 до 5000 строк.');
  const index=fields.indexOf('Примечание');
  const records=lines.map((s,i)=>{
    const values=s.split('\t');
    if(values.length!==fields.length)throw Error('Строка '+(i+2)+' не соответствует заголовку .bir.');
    const row=Object.fromEntries(fields.map((f,j)=>[f,values[j]]));
    if(values[index].trim())throw Error('В строке '+(i+2)+' поле «Примечание» занято. Экспортируйте копию со свободным полем. Данные не изменены.');
    if(num(row['Копий']||1)!==1)throw Error('В строке '+(i+2)+' несколько копий. Нужна отдельная строка на каждый экземпляр.');
    const choices=candidates(row,parts);
    let preferred=choices.filter(p=>clean(p.name)===clean(row['Наименование']));
    if(!preferred.length)preferred=choices;
    const matches=preferred.filter(p=>p.copy===num(row['N п/п']));
    const chosen=preferred.length===1?preferred[0]:matches.length===1?matches[0]:null;
    return {row,values,choices,chosen,review:choices.length!==1||chosen?.count>1||clean(row['Наименование'])!==clean(chosen?.name)};
  });
  return {fields,index,records};
}
export function linkedTable(table,release,confirmed){
  if(!release.published_at||release.revoked_at)throw Error('Сначала откройте доступ по QR для проверенного выпуска.');
  const seen=new Set(),rows=[table.fields.join('\t')];
  for(const rec of table.records){
    const part=rec.chosen;
    if(!part||!rec.choices.includes(part)||!release.parts.includes(part))throw Error('Для каждой строки нужно выбрать подходящую деталь.');
    if(seen.has(part.token))throw Error('Одна и та же панель выбрана дважды. Проверьте экземпляры.');
    if(rec.review&&!confirmed)throw Error('Подтвердите, что проверили совпадающие позиции и места установки.');
    seen.add(part.token);
    const copy=rec.values.slice();copy[table.index]=urlFor(release,part);
    rows.push(copy.join('\t'));
  }
  return '\uFEFF'+rows.join('\r\n')+'\r\n';
}
