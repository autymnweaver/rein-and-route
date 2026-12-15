const name='rein-route-2'
self.onactivate=e=>e.waitUntil(caches.delete('rein-route-1'))
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['./','index.html','app.js','manifest.webmanifest','192.png','512.png'])))
self.onfetch=e=>e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))
