// Native imports (Node, production calculations and unbundled development)
// are complete JSON objects. Only the browser build indexes large visuals.
const deferred=new WeakMap();
export function meshSource(url,index){
  const source={};
  deferred.set(source,{url,index});
  return source;
}
export function containsMesh(source,key,section){
  const data=deferred.get(source);
  if(data)return data.index.includes(key);
  return Object.hasOwn(section?source[section]:source,key);
}
async function download(source,url){
  const response=await fetch(url);
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  Object.assign(source,data);
  deferred.delete(source);
}
export function meshReady(factory,source){
  const data=deferred.get(source);
  if(!data)return true;
  if(!data.promise){
    if(Date.now()<(data.retryAfter||0))return false;
    data.promise=download(source,data.url).catch(error=>{
      data.retryAfter=Date.now()+5000;
      data.promise=null;
      throw error;
    });
  }
  // One fetch per file across all views. Rebuild from the latest state only,
  // never append late meshes to an edited or disposed object.
  const pending=factory.pendingGeometry??=new Set(),task=data.promise;
  // The scene can contain hundreds of unrelated panels. Only rebuild the
  // ones that actually requested this visual.
  const users=factory.geometryUsers??=new Map();
  if(!users.has(task))users.set(task,new Set());
  if(factory.buildingId)users.get(task).add(factory.buildingId);
  if(!pending.has(task)){
    pending.add(task);
    task.then(()=>{
      pending.delete(task);
      const ids=users.get(task);
      users.delete(task);
      if(factory.dead)return;
      factory.meshRevision=(factory.meshRevision||0)+1;
      factory.meshVersions??=new Map();
      for(const id of ids)factory.meshVersions.set(id,factory.meshRevision);
      factory.onGeometryReady?.();
      factory.invalidate?.();
    },error=>{
      users.delete(task);
      pending.delete(task);
      if(factory.dead)return;
      console.warn('3D hardware',error);
      factory.adapter?.status?.('Не удалось загрузить модель фурнитуры. Проверьте соединение и обновите страницу.');
    });
  }
  return false;
}
export async function finishGeometry(factory){
  while(factory?.pendingGeometry?.size)await Promise.all(factory.pendingGeometry);
}
