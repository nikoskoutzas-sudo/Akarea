const CACHE='akarea-v3';
const ASSETS=['./','index.html','model.js','vision.js','train.html','manifest.json','icon-192.png','icon-512.png','https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js','https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js'];
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith('http'))return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    try{const r=await fetch(e.request);if(r.status===200)c.put(e.request,r.clone());return r}
    catch(err){const hit=await c.match(e.request);if(hit)return hit;throw err}
  }));
});
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(ASSETS.map(u=>c.add(u)))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
