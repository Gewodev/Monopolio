/** El código para volver al asiento desde otro navegador o celular: la mesa y el PIN de cada quien. */
export interface Regreso { sala: string; asiento: string | null; pin: string | null }

/** Lo secreto va después de `#`: esa parte del enlace no viaja al servidor ni queda en sus registros. */
export const enlaceDeRegreso = (sala: string, asiento: string, pin: string): string =>
  `${location.origin}/jugar?s=${sala}#volver=${asiento}.${pin}`

/** Entiende el enlace copiado (aunque venga dentro de un mensaje), «K7QM 4821» o solo «K7QM». */
export function leerRegreso(texto: string): Regreso | null {
  const enlace = /[?&]s=([a-z0-9]{4})(?![a-z0-9])(?:\S*#volver=(a\d{1,6})\.(\d{4})(?!\d))?/i.exec(texto)
  if (enlace) return { sala: enlace[1]!.toUpperCase(), asiento: enlace[2] ?? null, pin: enlace[3] ?? null }
  const corto = /^\s*([a-z0-9]{4})(?:[\s·.-]+(\d{4}))?\s*$/i.exec(texto)
  return corto ? { sala: corto[1]!.toUpperCase(), asiento: null, pin: corto[2] ?? null } : null
}

/** Va a la mesa con lo que se haya escrito o pegado. */
export function irAMesa({ sala, asiento, pin }: Regreso): void {
  const destino = `/jugar?s=${encodeURIComponent(sala)}`
  const misma = location.pathname + location.search === destino
  location.assign(destino + (pin ? `#volver=${asiento ?? ''}.${pin}` : ''))
  if (misma) location.reload() // cambiar solo lo que va tras `#` no recarga la página
}

/** Lo que traía el enlace al abrir la página. Se borra de la barra: si no, compartir la dirección regalaría el asiento. */
export function tomarRegreso(): { asiento: string | null; pin: string } | null {
  const m = /^#volver=(a\d{1,6})?\.(\d{4})$/.exec(location.hash)
  if (!location.hash.startsWith('#volver=')) return null
  history.replaceState(null, '', location.pathname + location.search)
  return m ? { asiento: m[1] ?? null, pin: m[2]! } : null
}

/** Copia al portapapeles. En casa se juega por http, donde el navegador no ofrece `navigator.clipboard`. */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch { /* sin permiso o sin https: se intenta a la antigua */ }
  const caja = document.createElement('textarea')
  caja.value = texto
  caja.readOnly = true
  caja.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'
  document.body.append(caja)
  caja.select()
  caja.setSelectionRange(0, texto.length)
  try { return document.execCommand('copy') } catch { return false } finally { caja.remove() }
}
