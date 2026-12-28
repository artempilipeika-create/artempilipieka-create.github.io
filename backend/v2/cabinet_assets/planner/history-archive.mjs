// A private, opt-in action log. The project and its normal undo stack are
// independent of browser storage. Loading the list never reads furniture data.
const stores=['descriptions','snapshots'];
export function archiveKey(bridge){
 const user=typeof bridge?.userId==='function'&&bridge.userId(),project=typeof bridge?.projectId==='function'&&bridge.projectId();
 return user&&project?'mf-history-1:'+JSON.stringify([String(user),String(project)]):null;
}
export function archiveEnabled(key){
 try{return Boolean(key&&localStorage.getItem(key)==='yes');}catch{return false;}
}
export function setArchiveEnabled(key,active){
 if(!key)throw Error('Сначала сохраните проект.');
 if(active)localStorage.setItem(key,'yes');else localStorage.removeItem(key);
}
function connect(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('mf-project-history',1);
  request.onupgradeneeded=()=>{for(const name of stores)request.result.createObjectStore(name);};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Закройте остальные вкладки конструктора и попробуйте ещё раз.'));
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
 });
}
async function request(mode,run){
 const db=await connect();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,mode);
  tx.onabort=()=>reject(tx.error||Error('Хранилище истории недоступно.'));
  const result=run(...stores.map(name=>tx.objectStore(name)));
  tx.oncomplete=()=>resolve(result?.result);
 });}finally{db.close();}
}
function range(key){
 if(!key)throw Error('Сначала сохраните проект.');
 return IDBKeyRange.bound([key],[key,[]]);
}
async function pack(doc){
 const blob=new Blob([JSON.stringify({format:1,doc})],{type:'application/json'});
 if(!globalThis.CompressionStream||!globalThis.DecompressionStream)return blob;
 return new Response(blob.stream().pipeThrough(new CompressionStream('gzip')),{headers:{'Content-Type':'application/gzip'}}).blob();
}
export async function readArchivedStep(key,id){
 if(!key||!id)throw Error('Укажите шаг.');
 const data=await request('readonly',(_,snapshots)=>snapshots.get([key,id]));
 if(!data)throw Error('Этого шага уже нет в памяти браузера.');
 const json=data.type==='application/gzip'?await new Response(data.stream().pipeThrough(new DecompressionStream('gzip'))).text():await data.text();
 const {format,doc}=JSON.parse(json);
 if(format!==1||!Array.isArray(doc?.scene?.items)||!doc.scene.room||typeof doc.name!=='string')throw Error('Не удалось прочитать шаг.');
 return doc;
}
export function listArchivedSteps(key){
 return request('readonly',info=>info.getAll(range(key)));
}
export function clearArchivedSteps(key){
 return request('readwrite',(info,snapshots)=>{const all=range(key);info.delete(all);snapshots.delete(all);});
}
export function stepSummary(label,doc,time,seq){
 return {id:crypto.randomUUID(),time,seq,label,name:doc.name,count:doc.scene.items.length};
}
export function sortedSteps(rows){
 return [...rows].sort((a,b)=>b.time-a.time||b.seq-a.seq);
}
async function append(key,label,doc,time,seq){
 if(!archiveEnabled(key))return;
 const row=stepSummary(label,doc,time,seq),data=await pack(doc);
 if(!archiveEnabled(key))return;
 await request('readwrite',(info,snapshots)=>{
  const id=[key,row.id];info.add({...row,bytes:data.size},id);snapshots.add(data,id);
 });
}
export class ActionArchive{
 constructor(bridge,save=append,enabled=archiveEnabled){
  this.bridge=bridge;this.save=save;this.enabled=enabled;this.writing=Promise.resolve();this.sequence=0;this.errors=new Set();
 }
 reset(){this.sessionKey=null;}
 record(label,doc,time=Date.now(),before){
  const key=archiveKey(this.bridge);
  if(!key||!this.enabled(key))return;
  if(this.sessionKey!==key){
   this.sessionKey=key;
   if(before)this.record('Перед первой правкой',before,time-1);
  }
  const seq=++this.sequence;
  this.writing=this.writing.then(()=>this.save(key,label,doc,time,seq)).catch(()=>{
   if(archiveKey(this.bridge)===key&&!this.errors.has(key)){
    this.bridge.status?.('Браузер не сохранил шаг в местной истории. Проверьте свободное место.');
   }
   this.errors.add(key);this.sessionKey=null;
  });
 }
 start(history){
  const values=history.timeline();
  if(!values.length)this.record('Начало записи',history.adapter.snapshot());
  else {
   this.record('Перед первым действием',values[0].before,values[0].time-1);
   for(const e of values)this.record(e.label,e.after,e.time);
   if(history.redoStack.length)this.record('Текущее положение',history.adapter.snapshot());
  }
 }
}
export function restoreArchivedStep(app,key,doc){
 if(!key||key!==archiveKey(app.bridge)||!app.interaction?.editable()||app.history.pending||app.safety?.engine?.conflict)
  throw Error('Проект изменился или недоступен для правки. Снова откройте историю.');
 app.history.run('Вернуть шаг с устройства',()=>app.adapter.restore(doc));
}
