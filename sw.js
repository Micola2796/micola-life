const CACHE='micola-life-pwa-v5-3';
const ASSETS=['./','./index.html','./cloud.js','./manifest.webmanifest','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png'];
const urls=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('micola-life-pwa-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||r.headers.has('Authorization')||u.origin!==self.location.origin)return;
 if(!urls.has(u.href)&&!(r.mode==='navigate'&&u.href.startsWith(self.registration.scope)))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(r);if(r.mode!=='navigate'&&cached)return cached;
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),3000);
 try{const res=await fetch(r,{signal:controller.signal});if(res.ok&&urls.has(u.href))await c.put(r,res.clone());return res.status>=500&&cached?cached:res;}catch{return cached||(r.mode==='navigate'?await c.match('./index.html'):null)||Response.error();}finally{clearTimeout(timeout);}})());
});
