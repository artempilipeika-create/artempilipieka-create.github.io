// The BAZIS file and its coordinates never leave this browser. Use only
// verifyBores' exact matches. The cost register itself remains server-issued.
const fields=['x','y','z','dx','dy','dz','diameter','depth'];
const heads=['Позиция','№','X','Y','Z','dX','dY','dZ','Ø, мм','Глубина, мм'];
const warning='Локальные оси БАЗИС, мм. Координаты и направления перенесены из открытого файла. Сверить с рабочей картой перед изготовлением.';
const status=(rows,map)=>'Совпало '+map.matched+' из '+rows.length+' · дополнительных строк в карте '+map.extra+'.';
const numberOf=map=>map.entries.reduce((n,r)=>n+(r.holes?.length??0),0);
const string=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function* coordinates(rows,map){
 for(const [i,row] of rows.entries()){
  const entry=map.entries[i];
  for(const [index,h] of (entry.holes??[]).entries())yield [row.position,index+1,...fields.map(f=>h[f])];
 }
}
function* parts(rows,map){
 yield ['Позиция','Деталь','Материал','Размер в проекте, мм','Артикул','Деталь в БАЗИС','Материал в БАЗИС','Отверстий','Проверка'];
 for(const [i,r] of rows.entries()){
  const m=map.entries[i];
  yield [r.position,r.name,r.material,r.finished,r.article,m.name,m.material,m.holes?.length,m.issue??'Код, позиция и размер совпали'];
 }
 yield [warning];
 yield [status(rows,map)];
}

// The workbook consists solely of inline text and numbers. No user-provided
// strings are ever treated as formulae, relationship targets or markup.
const doc='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function sheet(rows,widths){
 const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
 const blocks=['<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'];
 let page='',n=0;
 for(const values of rows){
  n++;
  page+='<row r="'+n+'">'+values.map((v,i)=>{
   const cell='<c r="'+String.fromCharCode(i+65)+n+'"';
   return typeof v==='number'?cell+'><v>'+v+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+string(v)+'</t></is></c>';
  }).join('')+'</row>';
  if(n%500===0){blocks.push(page);page='';}
 }
 return new Blob([...blocks,page,'</sheetData></worksheet>']);
}
function links(rows){
 return '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
 rows.map(([type,target],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+doc+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
}
// DEFLATE data, checksum and original size all come from the browser's
// standard gzip stream. ZIP uses the same payload with a directory per file.
async function archive(files){
 const data=[],directory=[];
 let at=0,length=0;
 for(const [name,content] of files){
  const filename=new TextEncoder().encode(name);
  const bytes=new Uint8Array(await new Response(new Blob([content]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  if(bytes[3]!==0||bytes[2]!==8)throw Error('Браузер не поддерживает эту упаковку отчёта.');
  const raw=bytes.subarray(10,-8),footer=bytes.subarray(-8);
  const header=new Uint8Array(30),local=new DataView(header.buffer);
  local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(8,8,true);
  local.setUint16(12,33,true);header.set(footer.subarray(0,4),14);
  local.setUint32(18,raw.length,true);header.set(footer.subarray(4),22);local.setUint16(26,filename.length,true);
  const record=new Uint8Array(46),entry=new DataView(record.buffer);
  entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);record.set(header.subarray(4),6);entry.setUint32(42,at,true);
  data.push(header,filename,raw);directory.push(record,filename);
  at+=header.length+filename.length+raw.length;length+=record.length+filename.length;
 }
 const tail=new DataView(new ArrayBuffer(22));
 tail.setUint32(0,0x06054b50,true);tail.setUint16(8,files.length,true);tail.setUint16(10,files.length,true);
 tail.setUint32(12,length,true);tail.setUint32(16,at,true);
 return new Blob([...data,...directory,tail],{type:mime+'sheet'});
}

export async function boreWorkbook(rows,map){
 if(!map.matched||rows.length!==map.entries.length||numberOf(map)>1048575)throw Error('Проверьте соответствие строк карты и деталировки.');
 const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/>'+
  '<Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/>'+
  [1,2].map(n=>'<Override PartName="/xl/worksheets/sheet'+n+'.xml" ContentType="'+mime+'worksheet+xml"/>').join('')+'</Types>';
 const book='<workbook xmlns="'+main+'" xmlns:r="'+doc+'"><sheets><sheet name="Сверка" sheetId="1" r:id="rId1"/>'+
  '<sheet name="Отверстия" sheetId="2" r:id="rId2"/></sheets></workbook>';
 function* holes(){yield heads;yield* coordinates(rows,map);}
 return archive([['[Content_Types].xml',types],['_rels/.rels',links([['officeDocument','xl/workbook.xml']])],
  ['xl/workbook.xml',book],['xl/_rels/workbook.xml.rels',links([['worksheet','worksheets/sheet1.xml'],['worksheet','worksheets/sheet2.xml']])],
  ['xl/worksheets/sheet1.xml',sheet(parts(rows,map),[17,36,32,28,21,32,32,14,39])],
  ['xl/worksheets/sheet2.xml',sheet(holes(),[17,9,16,16,16,16,16,16,14,17])]]);
}

export function printBores(target,rows,map){
 if(!target||target.closed)return;
 const page=target.document;
 page.title='БАЗИС · сверка отверстий';
 const css=node('link');css.rel='stylesheet';css.href=new URL('./register-bore-export.css',import.meta.url).href;
 const title=node('h1',page.title),start=node('button','Печать / Сохранить PDF');
 start.type='button';start.onclick=()=>target.print();
 page.body.replaceChildren(title,node('p',warning),node('p',status(rows,map)),start);
 function table(header,list){
  const t=node('table'),h=t.createTHead().insertRow(),body=t.createTBody();
  for(const s of header)h.append(node('th',s));
  for(const values of list){
   const tr=body.insertRow();
   for(const val of values)tr.insertCell().textContent=val??'';
  }
  page.body.append(t);
 }
 const entries=parts(rows,map);
 const head=entries.next().value;
 function* checked(){for(const row of entries)if(row.length>1)yield row;}
 table(head,checked());
 if(numberOf(map)>0){
  page.body.append(node('h2','Отверстия · '+numberOf(map)));
  table(heads,coordinates(rows,map));
 }
 css.onload=()=>{if(!target.closed)target.print();};
 page.head.append(css);
}
