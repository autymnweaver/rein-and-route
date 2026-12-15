const version='rein-route-9'
const assets=['./','index.html','paths.js?v=9','directed.js?v=9','map.js?v=9','app.js?v=9','stable.js?v=9','manifest.webmanifest','192.png','512.png']
self.oninstall=event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})())
self.onactivate=event=>event.waitUntil((async()=>{
 for(const old of ['rein-route-1','rein-route-2','rein-route-3','rein-route-4','rein-route-5','rein-route-6','rein-route-7','rein-route-8'])await caches.delete(old)
 await self.clients.claim()
})())
self.onfetch=event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return
 event.respondWith((async()=>{
  try{return await fetch(request,{cache:'no-cache'})}
  catch(error){
   const cache=await caches.open(version)
   const saved=await cache.match(request.mode==='navigate'?'./':request)
   if(saved)return saved
   throw error
  }
 })())
}
