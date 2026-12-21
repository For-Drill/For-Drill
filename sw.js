/* Service worker : l'appli marche sans réseau une fois ouverte une première fois.
   Pour publier une mise à jour, change le numéro de VERSION ci-dessous. */
var VERSION = 'v17';
var CACHE = 'devis-for-drill-' + VERSION;
var FICHIERS = ["./", "app.js", "apple-touch-icon.png", "assets-enedis.js", "assets.js", "carte-visite.png", "catalogue-enedis.js", "catalogue-prive.js", "catalogue.js", "draw.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html", "jspdf-autotable.min.js", "jspdf.min.js", "logo.jpg", "manifest.webmanifest", "pdf-annexe.js", "pdf-enedis.js", "pdf-prive.js", "pdf.js", "qr-yoann.svg", "sign.js", "style.css", "xlsx.min.js"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(FICHIERS.map(function (f) { return fetch(new Request(f, { cache: 'reload' })).then(function (r) { if (!r.ok) throw new Error(f); return c.put(f, r); }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('devis-for-drill-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (n) {
      var cp = n.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return n;
    }).catch(function () { return caches.match('index.html'); });
  }));
});
