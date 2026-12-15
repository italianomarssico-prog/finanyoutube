const C='rota-v5',F=['./','index.html','styles.css','app.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!=C).map(n=>caches.delete(n))))));
self.addEventListener('fetch',e=>{
  const u=e.request.url;
  if(u.includes('supabase.co'))return;
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(u.includes('fonts.g')||u.includes('cdn.jsdelivr.net')){const k=n.clone();caches.open(C).then(c=>c.put(e.request,k))}return n})));
});
