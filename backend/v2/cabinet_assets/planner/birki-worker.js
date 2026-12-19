// Cache only the anonymous reader. Never intercept API calls, cabinet pages or files.
const version='mf-birki-shell-1';
const shell=['/b',...['birki.css','birki.mjs','birki-view.mjs','birki-model.mjs','birki-data.mjs',
  'birki-guide.mjs','birki-mounts.mjs','birki-bench.mjs','birki-log.mjs','birki-field.mjs']
  .map(name=>'/account/planner/'+name)];

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(shell.map(path=>new Request(path,{credentials:'omit',cache:'reload',redirect:'error'})));
  await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('mf-birki-shell-')&&name!==version)await caches.delete(name);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.search||!shell.includes(url.pathname))return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.status<500)return response;
    }catch{}
    return await (await caches.open(version)).match(url.pathname)||Response.error();
  })());
});

self.addEventListener('message',event=>{
  if(event.data==='check-shell'&&event.ports[0])event.waitUntil((async()=>{
    const cache=await caches.open(version);
    event.ports[0].postMessage((await Promise.all(shell.map(path=>cache.match(path)))).every(Boolean));
  })());
});
