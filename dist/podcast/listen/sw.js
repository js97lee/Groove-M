const scopePath = new URL(self.registration.scope).pathname;
const cachePrefix = "groove-daily-shell:" + scopePath + ":";
const CACHE = cachePrefix + "v1";
const shell = ["./","./audio.css","./player.js","./catalog.js","./catalog.json","./frequency.webp","./manifest.webmanifest","./icon-192.png","./icon-512.png","../../style.css","../../assets/groove-glasses.svg","../../assets/dm-sans-400-normal.ttf","../../assets/dm-sans-600-normal.ttf","../../assets/dm-sans-800-normal.ttf","../../assets/ibm-plex-mono-400-normal.ttf","../../assets/instrument-serif-400-normal.ttf","../../assets/instrument-serif-400-italic.ttf"];
const paths = new Set(shell.map(path=>new URL(path,self.location.href).pathname));
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(cachePrefix) && key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=="GET" || url.origin!==location.origin)return;
  if(req.mode==="navigate" && url.pathname.startsWith(scopePath)){
    event.respondWith(fetch(req).catch(()=>caches.match(new URL("./",self.location.href).href)));return;
  }
  if(paths.has(url.pathname))event.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>hit||fetch(req)));
});
