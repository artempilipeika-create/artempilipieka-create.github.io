// Each decision has an independent revision. A retry uses the very same operation ID.
export const empty=()=>({entries:{},queue:[],conflicts:[]});

export function projected(state){
  const values={...state.entries};
  for(const change of state.queue){
    values[change.target]={...values[change.target],...change,at:null};
  }
  return values;
}

export function stage(state,change){
  const current=projected(state)[change.target];
  if((current?.op??null)!==change.base||state.conflicts.includes(change.target))
    throw Error('Эта запись изменилась. Обновите журнал и проверьте отметку.');
  state.queue.push(change);
}

export const pending=state=>state.queue.filter(e=>!state.conflicts.includes(e.target)).slice(0,40);

export function reconcile(state,response){
  for(const row of response.entries){
    const was=state.entries[row.target];
    if(!was||BigInt(was.serial)<BigInt(row.serial))state.entries[row.target]=row;
  }
  const done=new Set(response.accepted),failed=new Set(response.conflicts);
  state.queue=state.queue.filter(e=>!done.has(e.op));
  const conflicts=new Set(state.conflicts);
  for(const change of state.queue)if(failed.has(change.op))conflicts.add(change.target);
  state.conflicts=[...conflicts].filter(key=>state.queue.some(e=>e.target===key));
}

export function resolveMark(state,key,expected,local,op){
  const mine=projected(state)[key],other=state.entries[key];
  if(!state.conflicts.includes(key)||expected!==other?.op||mine.op!==local)
    throw Error('Изменения уже обновлены. Сверьте журнал ещё раз.');
  state.queue=state.queue.filter(e=>e.target!==key);
  state.conflicts=state.conflicts.filter(k=>k!==key);
  if(op&&mine.value!==other.value)stage(state,{target:key,base:other.op,op,value:mine.value});
}

let opening;
function open(){
  if(!opening)opening=new Promise((yes,no)=>{
    const task=indexedDB.open('mf-assembly',1);
    task.onupgradeneeded=()=>{
      for(const store of ['packs','logs','aliases'])task.result.createObjectStore(store);
    };
    task.onerror=()=>no(task.error);
    task.onsuccess=()=>{
      task.result.onversionchange=()=>{task.result.close();opening=null};
      yes(task.result);
    };
  });
  return opening;
}

// Read, mutate and commit in one transaction so tabs cannot discard each other's pending edits.
async function update(stores,key,action){
  const db=await open();
  return new Promise((yes,no)=>{
    const tx=db.transaction(stores,action?'readwrite':'readonly');
    const first=tx.objectStore(stores[0]),request=first.get(key);
    let result;
    tx.oncomplete=()=>yes(result);
    tx.onabort=()=>no(tx.error||Error('Не удалось сохранить данные на устройстве.'));
    request.onsuccess=()=>{
      try{result=action?action(request.result,tx):request.result}
      catch(e){tx.abort();no(e)}
    };
  });
}

export async function journal(job,fn){
  if(!fn)return (await update(['logs'],job))||empty();
  return update(['logs'],job,(state=empty(),tx)=>{
    fn(state);
    tx.objectStore('logs').put(state,job);
    return state;
  });
}

export const saved=job=>update(['packs'],job);

export async function fromCode(token){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const key=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const alias=await update(['aliases'],key);
  if(!alias)return null;
  const pack=await saved(alias.job);
  return pack?.kit.aliases[alias.pick-1]===key?{...pack,pick:alias.pick}:null;
}

export function storePack(pack){
  const {job,aliases}=pack.kit;
  return update(['packs','aliases'],job,(old,tx)=>{
    const codes=tx.objectStore('aliases');
    old?.kit.aliases.forEach(k=>codes.delete(k));
    aliases.forEach((key,i)=>codes.put({job,pick:i+1},key));
    tx.objectStore('packs').put(pack,job);
  });
}

export function forget(job){
  return update(['logs','packs','aliases'],job,(state,tx)=>{
    if(state?.queue.length)throw Error('Сначала отправьте изменения и разберите расхождения.');
    const packs=tx.objectStore('packs'),request=packs.get(job);
    request.onsuccess=()=>request.result?.kit.aliases.forEach(key=>tx.objectStore('aliases').delete(key));
    packs.delete(job);
    tx.objectStore('logs').delete(job);
  });
}

export async function enableReader(){
  if(!navigator.serviceWorker)throw Error('Этот браузер не поддерживает автономный режим. Скачайте PDF.');
  const reg=await navigator.serviceWorker.register('/b/offline.js',{scope:'/b',updateViaCache:'none'});
  const check=navigator.serviceWorker.ready.then(ready=>{
    if(ready.scope!==reg.scope||!ready.active)return false;
    return new Promise(resolve=>{
      const pipe=new MessageChannel();
      pipe.port1.onmessage=e=>{pipe.port1.close();resolve(e.data===true)};
      ready.active.postMessage('check-shell',[pipe.port2]);
    });
  });
  if(!await Promise.race([check,new Promise(resolve=>setTimeout(()=>resolve(false),18000))]))
    throw Error('Не удалось сохранить программу просмотра. Скачайте PDF и повторите при устойчивой связи.');
}
