// Files from БАЗИС-Раскрой never leave the browser. Work on an independent copy.
export const urlFor = (release,part) => release.origin+'/b#'+part.token;
const clean = v => String(v??'').trim().toUpperCase().replace(/[\s._-]+/g,'').replaceAll('М','M');
const num = s => Number(String(s??'').trim().replace(',','.'));
// Punctuation in part numbers is significant. 1.2 and 12 are different parts.
const normalize=s=>String(s??'').normalize('NFC').trim().toUpperCase().replaceAll('М','M').replace(/\s+/g,' ');
const posKey=s=>normalize(s).replace(/^0+(?=\d+$)/,'');
const nameKey=s=>normalize(s).replace(/[ _·–—-]+/g,' ').trim();
const withoutModule=s=>s.replace(/^(?:M|СТ|Ц)\d{1,5} /,'');
function byName(panels,title){
  const key=nameKey(title);
  if(!key)return [];
  const named=panels.filter(p=>nameKey(p.name)===key||nameKey(p.label)===key);
  if(named.length||withoutModule(key)!==key)return named;
  return panels.filter(p=>withoutModule(nameKey(p.name))===key);
}
const near = (a,b) => Math.abs(a-b)<0.06;
function code(text){
  return clean(text).match(/[A-Z]?\d{3,5}(?:ST\d{1,2}|SM|WML|SWN|SWO|PE|PO|BS|PR|SU|MX|HG)/)?.[0];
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
  // A turned side panel may be shown from its back. Reflect the entire
  // pattern only when both the export flag and swapped dimensions agree.
  const directions=rotated&&!near(w,h)&&row['Повернута']?.trim()==='Повернута'?[1,-1]:[1];
  return directions.some(dir=>(rotated?[1,3]:[0,2]).some(shift=>sides.every((s,j)=>{
    const i=(4+dir*j+shift)%4, tag=code(row['Кромка '+s+' обозн.'])||code(row['Кромка '+s+' наим.'])||code(row['Кромка '+s+' поз.']);
    return near(num(row['Кромка '+s+' толщ.']),gauges[i])&&(!tag||!marks[i]||tag===marks[i]);
  })));
}
function candidates(row,parts){
  const w=num(row['Длина детали']),h=num(row['Ширина детали']);
  const sku=clean(row['Артикул материала']),mat=clean(row['Материал']);
  if(!(w>0&&h>0)||(!sku&&!mat))return [];
  return parts.filter(p=>{
    if(!near(num(row['Толщина']),p.dim[2]))return false;
    const [raw,article]=p.raw.split(/\r\n?|\n/);
    if(sku&&article&&clean(article)!==sku)return false;
    if(!(sku&&article&&clean(article)===sku)&&!(mat&&mat===clean(raw)))return false;
    const [a,b]=p.dim;
    return (near(a,w)&&near(b,h)&&edgesAgree(p,row,false))||
           (near(a,h)&&near(b,w)&&edgesAgree(p,row,true));
  });
}
// Native .xbir stores a tab-separated row under each XML Row. Do not allow
// external definitions or convert embedded newlines into extra print records.
function xbirText(text){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Объявления DTD и ENTITY в .xbir не поддерживаются.');
  const xml=new DOMParser().parseFromString(text,'application/xml');
  if(xml.documentElement.nodeName!=='Document'||xml.querySelector('parsererror'))throw Error('Проверьте формат .xbir.');
  const cols=Array.from(xml.querySelectorAll('Document > Cols > Col'),(el,i)=>{
    const key=el.getAttribute('Name');
    if(Number(el.getAttribute('Index'))!==i+1||!key||/[\r\n\t]/.test(key))throw Error('Проверьте столбцы .xbir.');
    return key;
  });
  const rows=Array.from(xml.querySelectorAll('Document > Rows > Row'),(el,i)=>{
    if(el.childElementCount||/[\r\n]/.test(el.textContent))throw Error('Перенос строки в записи '+(i+1)+' файла .xbir.');
    const v=el.textContent.split('\t');
    if(v.length===cols.length+1&&v.at(-1)==='')v.pop();
    return v.join('\t');
  });
  return [cols.join('\t'),...rows].join('\r\n');
}
export function readTable(text,parts,xml=false){
  if(xml)text=xbirText(text);
  if(text.includes('\0'))throw Error('Для таблицы .bir выберите кодировку UTF-8.');
  const lines=text.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r\n|\n|\r/);
  const fields=lines.shift().split('\t');
  const required=['Примечание','N п/п','Длина детали','Ширина детали','Толщина'];
  if(fields.length>350||new Set(fields).size!==fields.length||required.some(k=>!fields.includes(k))||
     !fields.some(k=>k==='Позиция в изделии'||k==='Позиция'))throw Error('Проверьте таблицу БАЗИС. Нужны позиция, N п/п, размеры, толщина и поле «Примечание».');
  if(!lines.length||lines.length>5000)throw Error('Нужна таблица от 1 до 5000 строк.');
  const index=fields.indexOf('Примечание'),aux=fields.indexOf('Доп. список');
  const byPosition=new Map();
  for(const p of parts){
    const key=posKey(p.pos);
    if(!key)continue;
    if(!byPosition.has(key))byPosition.set(key,[]);
    byPosition.get(key).push(p);
  }
  const records=lines.map((s,i)=>{
    const values=s.split('\t');
    if(values.length!==fields.length)throw Error('Строка '+(i+2)+' не соответствует заголовку .bir.');
    const row=Object.fromEntries(fields.map((f,j)=>[f,values[j]]));
    const note=values[index].trim(),extra=values[aux]?.trim()||'';
    if([note,extra].some(s=>/^(https?:\/\/|MFTEST-)/i.test(s)))throw Error('Строка '+(i+2)+' уже содержит ссылку или пробный QR. Выберите исходный раскрой.');
    const offcut=!!row['Обрезок']?.trim()&&row['Обрезок'].trim()!=='0';
    // Keep the printable name and all machining fields. Older prepared files
    // carry MFNAME|... in the auxiliary column and expect the URL in the note.
    const target=aux>=0&&!extra?aux:index;
    const position=row['Позиция в изделии']?.trim()||row['Позиция']?.trim()||'';
    const technical=row['Наименование']?.trim()||'';
    const title=note||(extra.startsWith('MFNAME|')?extra.slice(7).trim():'')||technical;
    // Keep the print queue in its original order, including remnants and
    // grouped blanks with no individual position. Never guess a panel for them.
    if(offcut||!position)return {row,values,position,title,choices:[],chosen:null,noQr:true,
      reason:offcut?'Обрезок.':'Нет позиции детали в раскрое.'};
    if(values[target].trim())throw Error('В строке '+(i+2)+' поле «Примечание» занято. Для ссылки нужно свободное поле «Доп. список».');
    if(num(row['Копий']||1)!==1)throw Error('В строке '+(i+2)+' несколько копий. Нужна отдельная строка на каждый экземпляр.');
    const pool=byPosition.get(posKey(position))||[];
    let named=byName(pool,title),fallback=false;
    if(!named.length&&technical&&nameKey(technical)!==nameKey(title)){
      named=byName(pool,technical);fallback=!!named.length;
    }
    const choices=candidates(row,named);
    const ordinal=num(row['N п/п']);
    const matches=choices.filter(p=>p.copy===ordinal);
    const chosen=matches.length===1?matches[0]:choices.length===1&&choices[0].count===1&&!ordinal?choices[0]:null;
    const reason=!pool.length?'В выпуске нет этой позиции.':
      !title?'Нет наименования детали.':!named.length?'Наименование не совпадает с моделью для этой позиции.':
      !choices.length?'Сверьте размеры, материал и кромку с моделью.':
      !chosen?'Уточните экземпляр этой позиции.':
      fallback?'Подобрано по полю «Наименование» — '+technical+'. Проверьте подпись из примечания.':'';
    return {row,values,target,choices,chosen,position,title,reason,
      review:!!reason||choices.length!==1||chosen?.count>1||!row['Позиция в изделии']?.trim()};
  });
  return {fields,index,records};
}
export function linkedTable(table,release,confirmed,keepUnlinked=false){
  if(!release.published_at||release.revoked_at)throw Error('Сначала откройте доступ по QR для проверенного выпуска.');
  const seen=new Set(),rows=[table.fields.join('\t')];
  for(const rec of table.records){
    if(rec.noQr){
      if(!keepUnlinked)throw Error('Подтвердите сохранение обрезков и строк без позиции без QR.');
      rows.push(rec.values.join('\t'));continue;
    }
    const part=rec.chosen;
    if(!part||!rec.choices.includes(part)||!release.parts.includes(part))throw Error('Для каждой строки нужно выбрать подходящую деталь.');
    if(seen.has(part.token))throw Error('Одна и та же панель выбрана дважды. Проверьте экземпляры.');
    if(rec.review&&!confirmed)throw Error('Подтвердите, что проверили совпадающие позиции и места установки.');
    seen.add(part.token);
    if(!/^[A-Za-z0-9_-]{22}$/.test(part.token))throw Error('У детали отсутствует действующая ссылка.');
    const copy=rec.values.slice();copy[rec.target]=urlFor(release,part);
    rows.push(copy.join('\t'));
  }
  if(!seen.size)throw Error('Нет деталей с позицией для привязки QR.');
  return '\uFEFF'+rows.join('\r\n')+'\r\n';
}
