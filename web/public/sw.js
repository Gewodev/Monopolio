// Lo mínimo para que PERUPOLY abra como aplicación aunque no haya internet: guarda solo el aviso de «sin conexión».
// El juego nunca sale de aquí: siempre se pide la versión publicada.
const CAJA = 'perupoly-1', AVISO = '/sin-conexion.html'
self.addEventListener('install', e => { e.waitUntil(caches.open(CAJA).then(c => c.addAll([AVISO, '/icono-192.png'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CAJA).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(AVISO)))
  else if (new URL(e.request.url).pathname === '/icono-192.png') e.respondWith(fetch(e.request).catch(() => caches.match('/icono-192.png')))
})
