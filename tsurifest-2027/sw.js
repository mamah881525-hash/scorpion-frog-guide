// 改版時把版本號加一；data.js 有改，index.html 裡的 data.js?v= 也要一起加。
const VERSION = 'tf27-v3';
const FILES = ['./', 'data.js?v=1', 'audio.js?v=1', 'plan.js?v=1', 'barlow-condensed-700.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 同網域還有其他網站，只清自己的快取。
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('tf27-v') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // 頁面：先上網拿最新版，3 秒沒回應或離線就用存好的。
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION), saved = await cache.match('./');
      const net = fetch(req.url, {cache: 'no-cache'}).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
      if (!saved) return net;
      net.catch(() => {});
      return Promise.race([net, new Promise(ok => setTimeout(ok, 3000, saved))]).catch(() => saved);
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), hit = await cache.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) cache.put(req, r.clone());
    return r;
  })());
});
