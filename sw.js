/* 里程本离线缓存：
   - 页面（HTML）走“网络优先”：每次启动先取最新页，取不到再用离线副本 → 以后改版一次就能生效
   - 图标/manifest 走“缓存优先”：省流量、离线可开
*/
var CACHE = 'lichengben-v4';
var FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(FILES) })
      .then(function () { return self.skipWaiting() })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE }).map(function (k) { return caches.delete(k) }));
    }).then(function () { return self.clients.claim() })
  );
});

function putInCache(req, res) {
  var copy = res.clone();
  caches.open(CACHE).then(function (c) { c.put(req, copy) }).catch(function () {});
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  var isPage = e.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.indexOf('/index.html') >= 0;

  if (isPage) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then(function (res) {
        if (res && res.status === 200) putInCache(e.request, res);
        return res;
      }).catch(function () {
        return caches.match(e.request).then(function (hit) {
          return hit || caches.match('./index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        if (res && res.status === 200) putInCache(e.request, res);
        return res;
      });
    }).catch(function () { return caches.match('./index.html') })
  );
});
