/* =====================================================================
   RADAR OPERATIVO · Service Worker (PWA)
   - Permite instalar la app y usarla sin conexión.
   - Estrategia segura:
     · Solo intercepta GET del MISMO origen. Supabase y los CDN (otro
       origen) van siempre directo a la red, sin tocar el caché.
     · HTML y JS: "network-first" (prioriza la red para recibir las
       actualizaciones; usa el caché solo si no hay conexión). Así se
       evita quedar atascado en una versión vieja.
     · Imágenes / íconos / manifest: "cache-first" (rápido y offline).
   Para forzar una recarga total tras un cambio grande, sube el número
   de CACHE (airman-vN).
   ===================================================================== */
const CACHE = 'airman-v4';
const SHELL = [
  './', './index.html', './config.js', './ranks.js', './cuerpo.js',
  './batallon.js', './legal.js', './cloud.js', './privacidad.html', './manifest.json', './icon.svg', './logo-eofap.png',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                 // POST/PATCH (Supabase) nunca se tocan
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;       // Supabase y CDNs: directo a la red

  const esDinamico = req.mode === 'navigate' ||
    url.pathname.endsWith('.js') || url.pathname.endsWith('.html');

  if (esDinamico) {
    // network-first: intenta la red, guarda copia y cae al caché si no hay conexión
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }

  // cache-first para estáticos (imágenes, íconos, manifest, svg)
  e.respondWith(
    caches.match(req).then((m) => m || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    }))
  );
});
