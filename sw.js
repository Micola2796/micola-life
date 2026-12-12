const CACHE='micola-life-pwa-v6-structured-2';
const ASSETS=['./','./index.html','./cloud.js','./timeline.js','./timeline.css','./manifest.webmanifest','./icons/micola.svg','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png'];
const exact=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{
 const resolved=ASSETS.map(a=>new Request(new URL(a,self.registration.scope),{cache:'reload'}));
 await cache.addAll(resolved);await self.skipWaiting();
})));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();await Promise.all(names.filter(k=>k.startsWith('micola-life-pwa-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data==='MICOLA_CACHE_VERSION')event.ports[0]?.postMessage(CACHE)});
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||req.headers.has('Authorization')||u.origin!==self.location.origin)return;
 const path=new URL(u.pathname,u.origin).href;
 const nav=req.mode==='navigate'&&(path===self.registration.scope||path===new URL('./index.html',self.registration.scope).href);
 if(!nav&&!exact.has(u.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),key=nav?new URL('./index.html',self.registration.scope):req;
  const hit=await cache.match(key);return hit||fetch(req);
 })());
});
