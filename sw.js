const V='jp6-14-12-0201';
const SHELL=['./','./index.html','./ruta.json','./guia.json','./comer.json','./trazados.json','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^jp[56]-/.test(k)&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(/arcgisonline\.com|tile\.openstreetmap\.org/.test(u.host)){ // calles: primero la caché
  e.respondWith(caches.open('jp-tiles').then(async c=>{const r=await c.match(e.request.url);if(r)return r;try{const n=await fetch(e.request);if(n.ok)c.put(e.request.url,n.clone());return n}catch(x){return new Response('',{status:504})}}));return}
 if(u.origin===location.origin){ // la app y sus datos: red primero (para recibir cambios) y, sin datos, la copia guardada
  e.respondWith(fetch(e.request).then(n=>{if(n.ok){const cp=n.clone();caches.open(V).then(c=>c.put(u.pathname.endsWith('/')?'./index.html':e.request,cp))}return n})
   .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):new Response('',{status:504})))))}});
