// Service worker: guarda la app en el teléfono para que funcione sin internet.
// Al publicar cambios, incrementa VERSION para que los teléfonos descarguen la nueva versión.
const VERSION = 'aguinaldo-v6';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'favicon.svg',
  'css/app.css',
  'js/app.js', 'js/kit.js', 'js/calc.js', 'js/config.js', 'js/format.js', 'js/store.js', 'js/brand.js', 'js/pdf.js', 'js/pdf-i18n.js',
  'vendor/jspdf.umd.min.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Red primero para la página (siempre la versión más nueva si hay internet); caché primero para lo demás.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html')),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
