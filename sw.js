self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith('http'))return;
  e.respondWith(caches.open('akarea-v1').then(async c=>{
    try{const r=await fetch(e.request);if(r.status===200)c.put(e.request,r.clone());return r}
    catch(err){const hit=await c.match(e.request);if(hit)return hit;throw err}
  }));
});
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open('akarea-v1').then(c=>c.addAll(['./','index.html','model.js','train.html','https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js','manifest.json','https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js'])))});
