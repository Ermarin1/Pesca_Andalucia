// Red primero; si no hay cobertura, la última copia de la app. La previsión la guarda app.js.
const C = 'pescand-1', F = ['./', 'index.html', 'estilo.css', 'app.js', 'modelo.js', 'mareas.js', 'zonas.js', 'datos.js', 'videos.js', 'dibujos.js', 'escena.js', 'manifest.webmanifest', 'letra/gabarito.woff2', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icono.svg', 'icono-180.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pescand-') && x !== C).map(x => caches.delete(x))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request)));
});
