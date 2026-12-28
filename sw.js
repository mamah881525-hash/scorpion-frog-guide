// 改版時把版本號加一，手機就會清掉舊快取。
const VERSION = 'sf-v3';
const FONTS = 'sf-fonts';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 同網域可能還有其他網站，只清自己的快取。
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('sf-v') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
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
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (font || url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(font ? FONTS : VERSION), hit = await cache.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
      return r;
    })());
  }
});
