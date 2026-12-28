// A private catalogue is reference material only. No submitted model, price or
// drilling description can be passed through to the production catalogue.
export const hardwareTypes={
 lifts:'Пантографы',hangers:'Выдвижные штанги',trousers:'Брючницы',shoes:'Обувницы',baskets:'Выдвижные корзины',
 ties:'Галстучницы',belts:'Держатели ремней',mirrors:'Выдвижные зеркала',ironing:'Гладильные доски',
 mesh:'Сетчатые полки',organizers:'Органайзеры',other:'Другая фурнитура'
};
export const rules={single:'Одна штука на нишу',fixed:'Заданное количество',perWidth:'По ширине ниши',perHeight:'По высоте ниши'};
export const currencies=['BYN','RUB','USD','EUR','KZT'];
const MB=1024*1024;
export const maxBackup=32*MB;
const format='martin-forest.personal-hardware/1';
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
function text(v,n,required=false){
 requireValue(v==null||typeof v==='string','Некорректный формат текста.');
 const clean=(v??'').trim();
 requireValue((!required||clean)&&clean.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(clean),'Проверьте обязательные поля и длину текста.');
 return clean;
}
function numeric(v,min=0,max=20000,integer=false){
 requireValue(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v)),
  'Проверьте размеры и количество. Допустимо от '+min+' до '+max+'.');
 return v;
}
const indexValue=(v,set)=>{
 requireValue(typeof v==='string'&&Object.hasOwn(set,v),'Выберите тип фурнитуры и способ расчёта.');return v;
};
function photoType(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let width,height,type;
 if(bytes.length>24&&dv.getUint32(0)===0x89504e47&&dv.getUint32(4)===0x0d0a1a0a&&dv.getUint32(12)===0x49484452){
  type='image/png';width=dv.getUint32(16);height=dv.getUint32(20);
 }else if(bytes.length>12&&dv.getUint16(0)===0xffd8){
  type='image/jpeg';
  for(let i=2;i+9<bytes.length;){
   const marker=dv.getUint16(i),size=dv.getUint16(i+2);
   if([0xffc0,0xffc1,0xffc2].includes(marker)){
    height=dv.getUint16(i+5);width=dv.getUint16(i+7);break;
   }
   if(size<2||marker===0xffda||marker<0xff00)break;
   i+=2+size;
  }
 }
 requireValue(width>0&&height>0&&width<=10000&&height<=10000&&width*height<=24000000,
  'Используйте изображение JPEG или PNG до 24 мегапикселей.');
 return type;
}
export function binary(data){
 return Uint8Array.from(atob(data),c=>c.charCodeAt(0));
}
function attachment(v,model){
 if(v==null)return null;
 const name=text(v.name,220,true);
 requireValue(!/[\\/]/.test(name)&&(model?/\.(?:fr3d|b3d)$/i:/\.(?:jpe?g|png)$/i).test(name),
  model?'Нужна модель БАЗИС .fr3d или .b3d.':'Нужна фотография или схема JPEG либо PNG.');
 requireValue(typeof v.data==='string'&&v.data.length<=(model?16:4)*MB&&/^[A-Za-z0-9+/]+={0,2}$/.test(v.data),
  'Размер или формат вложения недопустим.');
 let bytes;try{bytes=binary(v.data);}catch{throw Error('Файл в архиве повреждён.');}
 requireValue(bytes.length>0&&bytes.length<=(model?12:3)*MB,'Вложение пустое или превышает ограничение размера.');
 return {name,data:v.data,type:model?'application/octet-stream':photoType(bytes)};
}
export async function readAttachment(file,model=false){
 if(!file)return null;
 requireValue(file.size>0&&file.size<=(model?12:3)*MB,'Допустимо до 3 МБ на изображение и до 12 МБ на фрагмент.');
 const bytes=new Uint8Array(await file.arrayBuffer());let str='';
 for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return attachment({name:file.name,data:btoa(str)},model);
}
export function hardwareCard(v){
 requireValue(v&&typeof v==='object','Некорректная карточка фурнитуры.');
 const item={category:indexValue(v.category,hardwareTypes),name:text(v.name,140,true),maker:text(v.maker,100,true),
  article:text(v.article,100,true),finish:text(v.finish,100),source:text(v.source,600),series:v.series===true,
  currency:v.currency??'BYN',price:v.price==null?null:numeric(v.price,0,99999999),
  scheme:text(v.scheme,2400),drilling:text(v.drilling,2400),notes:text(v.notes,2000),
  rule:indexValue(v.rule??'single',rules),clearance:numeric(v.clearance??0),
  photo:attachment(v.photo,false),drawing:attachment(v.drawing,false),fragment:attachment(v.fragment,true),
  archived:v.archived===true};
 requireValue(currencies.includes(item.currency)&&Math.abs(100*item.price-Math.round(100*item.price))<.00001,'Проверьте стоимость и валюту.');
 // Optional straight stroke supplied by the owner. Never infer it from the
 // model depth or the independently measured minimum clearance.
 if(v.travelMm!=null)item.travelMm=numeric(v.travelMm,1,3000,true);
 if(item.photo)requireValue(item.source,'Укажите источник фотографии, например адрес страницы поставщика или название мастерской.');
 if(item.rule==='fixed')item.qty=numeric(v.qty,1,1000,true);
 if(item.rule==='perWidth'||item.rule==='perHeight')item.step=numeric(v.step,1,20000);
 for(const axis of ['Width','Height','Depth']){
  const key=axis.toLowerCase(),size=item[key]=numeric(v[key],.1);
  const min=item['min'+axis]=numeric(v['min'+axis]??size);
  const max=item['max'+axis]=v['max'+axis]==null?null:numeric(v['max'+axis],.1);
  requireValue(min>=size&&(max==null||max>=min),'Ниша должна вмещать изделие. Максимальный размер не может быть меньше минимального.');
 }
 return item;
}
const identity=c=>JSON.stringify([c.maker,c.article,c.finish].map(v=>v.normalize('NFKC').toLocaleLowerCase('ru').replace(/\s+/g,' ')));
export function checkFit(c,room){
 const errors=[];
 for(const [key,label] of [['Width','Ширина'],['Height','Высота'],['Depth','Глубина']]){
  const n=room[key.toLowerCase()],min=c['min'+key],max=c['max'+key];
  if(!Number.isFinite(n)||n<min||max!=null&&n>max)errors.push(label+' ниши от '+min+(max!=null?' до '+max:'')+' мм');
 }
 if(c.clearance>0&&(!Number.isFinite(room.clearance)||room.clearance<c.clearance))
  errors.push('Для выдвижения перед шкафом нужно '+c.clearance+' мм');
 const qty=c.rule==='fixed'?c.qty:c.rule==='single'?1:Math.ceil((c.rule==='perWidth'?room.width:room.height)/c.step);
 return {errors,qty:errors.length?null:qty,total:c.price==null||errors.length?null:Math.round(c.price*100)*qty/100};
}
export function placementProblem(c,room,box,others=[]){
 if(checkFit(c,room).errors.length)return 'Размеры или место для выдвижения не подходят.';
 const axes=[['x','width'],['y','height'],['z','depth']];
 if(axes.some(([k,dim])=>!Number.isFinite(box[k])||box[k]<0||box[k]+c[dim]>room[dim]+.001))
  return 'Модель выходит за границу ниши.';
 for(const other of [...(room.occupied??[]),...others]){
  const overlap=([k,dim])=>box[k]<other[k]+other.card[dim]-.001&&box[k]+c[dim]>other[k]+.001;
  if(!axes.slice(0,2).every(overlap))continue;
  const installed=room.occupied?.includes(other);
  if(overlap(axes[2]))return installed?'Место занято установленной моделью '+other.card.article+'.':'В этом месте уже есть модель на схеме.';
  // A positive extension allowance means a straight exit toward the front.
  // Check that swept volume independently of the closed depth interval.
  if((c.clearance>0||c.travelMm>box.z-other.z-other.card.depth+.001)&&other.z+other.card.depth<=box.z+.001)
   return 'Выдвижению вперёд мешает модель '+other.card.article+'.';
  if((other.card.clearance>0||other.card.travelMm>other.z-box.z-c.depth+.001)&&box.z+c.depth<=other.z+.001)
   return 'Модель перекроет выдвижение '+other.card.article+'.';
 }
 return '';
}

export function freePosition(card,room,boxes=[]){
 const placed=[...(room.occupied??[]),...boxes].sort((a,b)=>a.z-b.z);
 const values=(axis,size,limit)=>{
  const list=new Set([0]);
  for(const other of placed){
   const end=other[axis]+other.card[size];
   if(end>0&&end+card[size]<=limit+.001)list.add(end);
  }
  return [...list].sort((a,b)=>a-b);
 };
 if(checkFit(card,room).errors.length)return;
 const xs=values('x','width',room.width),ys=values('y','height',room.height);
 // Scan the occupied depth intervals once per possible projection.
 // Sliding models require the entire straight path out to be clear.
 let best;
 for(const y of ys){
  const rows=placed.filter(v=>y+card.height>v.y+.001&&y<v.y+v.card.height-.001);
  for(const x of xs){
   const overlaps=rows.filter(v=>x+card.width>v.x+.001&&x<v.x+v.card.width-.001);
   let z=0;
   for(const v of overlaps)if(v.card.clearance>0)z=Math.max(z,v.z+v.card.depth);
   for(const v of overlaps){
    if(z+card.depth<=v.z-(v.card.travelMm??0)+.001)break;
    z=Math.max(z,v.z+v.card.depth+(card.travelMm??0));
   }
   if(z+card.depth>room.depth+.001||z>0&&card.clearance>0)continue;
   if(!z)return {x,y,z};
   if(!best||best.z>z)best={x,y,z};
  }
 }
 return best;
}
export function packCards(cards){
 const data=JSON.stringify({format,items:cards.map(row=>row.card)});
 requireValue(new Blob([data]).size<=maxBackup,'Размер резервной копии превысил 32 МБ.');
 return data;
}
export function unpackCards(data){
 requireValue(typeof data==='string'&&new Blob([data]).size<=maxBackup,'Размер архива не должен превышать 32 МБ.');
 let parsed;
 try{parsed=JSON.parse(data);}catch{throw Error('Не удалось прочитать архив JSON.');}
 requireValue(parsed?.format===format&&Array.isArray(parsed.items)&&parsed.items.length<=300,'Выберите архив личной фурнитуры Martin Forest.');
 return parsed.items.map(hardwareCard);
}
export function mergeCards(existing,items,edit=null){
 const byName=new Map(existing.map(row=>[identity(row.card),row.id]));
 const rows=[...existing],writes=[];
 const updated=edit&&rows.find(r=>r.id===edit.id);
 if(edit)requireValue(updated&&updated.revision===edit.revision,'Карточка изменилась в другой вкладке. Откройте каталог заново.');
 for(const card of items){
  const key=identity(card);
  if(byName.has(key)&&byName.get(key)!==updated?.id){
   if(edit)throw Error('Этот артикул, производитель и отделка уже есть в каталоге.');
   continue;
  }
  const row={id:updated?.id??crypto.randomUUID(),revision:(updated?.revision??0)+1,card,updated:Date.now()};
  if(updated)rows[rows.indexOf(updated)]=row;else rows.push(row);
  byName.set(key,row.id);writes.push(row);
 }
 requireValue(rows.length<=300,'В личном каталоге можно хранить до 300 карточек.');
 packCards(rows);
 return {writes,skipped:items.length-writes.length};
}
export function personalCatalogue(account){
 const owner=account?.();
 requireValue(typeof owner==='string'&&owner.length>0,'Войдите в свою учётную запись.');
 function access(items,edit){
  requireValue(owner===account(),'Учётная запись изменилась. Откройте каталог заново.');
  if(!globalThis.indexedDB)throw Error('Локальное хранилище недоступно в этом браузере.');
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('mf-private-hardware',1);
   open.onupgradeneeded=()=>{
    open.result.createObjectStore('cards',{keyPath:['owner','id']}).createIndex('owner','owner');
   };
   open.onerror=()=>reject(Error('Не удалось открыть хранилище браузера.'));
   open.onsuccess=()=>{
    const db=open.result;
    let result,reason;
    const tx=db.transaction('cards',items?'readwrite':'readonly'),store=tx.objectStore('cards');
    const req=store.index('owner').getAll(owner);
    req.onsuccess=()=>{
     try{
      requireValue(owner===account(),'Учётная запись изменилась.');
      const rows=req.result.map(({id,revision,updated,card})=>({id,revision,updated,card}));
      if(!items){result=rows.sort((a,b)=>b.updated-a.updated);return;}
      result=mergeCards(rows,items,edit);
      for(const row of result.writes)store.put({...row,owner});
     }catch(e){reason=e;tx.abort();}
    };
    tx.oncomplete=()=>{db.close();if(owner===account())resolve(result);else reject(Error('Учётная запись изменилась.'));};
    tx.onabort=()=>{db.close();reject(reason??Error('Карточки не сохранены. Проверьте свободное место в браузере.'));};
   };
  });
 }
 return {list:()=>access(),save:async(v,edit)=>{
  const result=await access([hardwareCard(v)],edit);
  requireValue(!result.skipped,'Такой артикул, производитель и отделка уже есть в каталоге.');
  return result.writes[0];
 },restore:data=>access(unpackCards(data))};
}
