// Lo mínimo para que PERUPOLY abra como aplicación aunque no haya internet: guarda solo el aviso de «sin conexión».
// El juego nunca sale de aquí: siempre se pide la versión publicada.
const CAJA = 'perupoly-2', AVISO = '/sin-conexion.html'
// Cloudflare redirige /sin-conexion.html a /sin-conexion, y el navegador no acepta una respuesta redirigida como página: se guarda una copia limpia.
async function guardar() {
  const caja = await caches.open(CAJA), r = await fetch(AVISO)
  if (!r.ok) throw new Error('No se pudo guardar el aviso')
  await Promise.all([caja.put(AVISO, new Response(await r.blob(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } })), caja.add('/icono-192.png')])
  await self.skipWaiting()
}
self.addEventListener('install', e => { e.waitUntil(guardar()) })
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CAJA).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(AVISO)))
  else if (new URL(e.request.url).pathname === '/icono-192.png') e.respondWith(fetch(e.request).catch(() => caches.match('/icono-192.png')))
})
