// Mude VERSAO a cada atualizacao publicada.
const VERSAO="tpfsi-7.1.1",ARQ=["./","app.css","app.js","manifest.webmanifest","logo.png","icone-192.png","icone-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(VERSAO).then(c=>c.addAll(ARQ.map(u=>new Request(u,{cache:"reload"}))))));
// Apaga so caches deste app: o endereco github.io e dividido com outros apps da mesma conta.
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("tpfsi-")&&x!=VERSAO).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("message",e=>{if(e.data=="troca")self.skipWaiting()});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!="GET"||!r.url.startsWith(self.registration.scope))return;e.respondWith(caches.open(VERSAO).then(async c=>{const h=await c.match(r.mode=="navigate"?"./":r,{ignoreSearch:true});if(h)return h;const n=await fetch(r);if(n.ok)c.put(r.mode=="navigate"?"./":r,n.clone());return n}))});
