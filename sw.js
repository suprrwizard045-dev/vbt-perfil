// Guarda la aplicación en el dispositivo para que abra sin internet. No toca los datos.
const V='vbt-8274bc44d82c',FILES=["./", "fonts.css", "inter.woff2", "serif.woff2", "manifest.webmanifest", "icon-192.png", "icon-512.png", "maskable-512.png", "oauth.html", "privacidad.html"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('vbt-')&&k!==V)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data==='activar')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{const c=await caches.open(V),k=u.pathname.endsWith('/')||u.pathname.endsWith('/index.html')?'./':u.origin+u.pathname;
    return await c.match(k)||fetch(e.request)})());
});
