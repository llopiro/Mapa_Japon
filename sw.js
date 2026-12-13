const V='jp5-13-12_2201';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('jp5-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(/arcgisonline\.com|tile\.openstreetmap\.org/.test(u.host)){ // teselas: primero la caché
  e.respondWith(caches.open('jp-tiles').then(async c=>{const r=await c.match(e.request.url);if(r)return r;try{const n=await fetch(e.request);if(n.ok)c.put(e.request.url,n.clone());return n}catch(x){return new Response('',{status:504})}}));return}
 if(/fonts\.(googleapis|gstatic)\.com/.test(u.host)){e.respondWith(caches.open('jp-fonts').then(async c=>{const r=await c.match(e.request);if(r)return r;try{const n=await fetch(e.request);c.put(e.request,n.clone());return n}catch(x){return new Response('',{status:504})}}));return}
 if(u.origin===location.origin){ // la app: red primero (para recibir cambios) y caché si no hay datos
  e.respondWith(fetch(e.request).then(n=>{const cp=n.clone();caches.open(V).then(c=>c.put(e.request,cp));return n}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))))}});
