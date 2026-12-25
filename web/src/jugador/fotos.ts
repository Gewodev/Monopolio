/** Una foto de lugar que no llega deja su color de barrio, sin el ícono de imagen rota. */
const VACIA = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

let vigilada = false
export function vigilarFotos(): void {
  if (vigilada || typeof document === 'undefined') return
  vigilada = true
  document.addEventListener('error', e => {
    const im = e.target
    if (im instanceof HTMLImageElement && im.src.includes('/impreso/foto-') && im.src !== VACIA) im.src = VACIA
  }, true)
}
