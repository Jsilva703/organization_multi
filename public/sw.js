const build = 'DEV_BUILD';
const prefix = 'ritmo-shell-';
const cacheName = prefix + build;
const files = ['./index.html'];
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cacheName).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin) return;
  if(request.mode==='navigate') {
    event.respondWith(fetch(request).catch(async()=> (await caches.open(cacheName)).match('./index.html')));
  } else if(files.includes('./'+url.pathname.replace(new URL(self.registration.scope).pathname,''))) {
    event.respondWith(caches.open(cacheName).then(async c=>(await c.match(request)) || fetch(request)));
  }
});
